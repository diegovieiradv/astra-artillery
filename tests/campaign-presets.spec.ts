import { test, expect, type Page } from '@playwright/test';
import { calculateTrajectory, getProjectilePhysicsConfig } from '../src/game/physics/Ballistics';
import { COMBAT_CONFIG, PHYSICS_CONFIG, TURN_CONFIG } from '../src/game/config/game';
import type { BattleConfig, ShotParams, TrajectoryPoint, ProjectileTypeId } from '../src/types/battle';

test.use({
  serviceWorkers: 'block',
  ...(process.env.ASTRA_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.ASTRA_CHROMIUM_PATH,
    args: ['--disable-gpu', '--no-zygote', '--single-process'] } } : {}),
});

async function loadStage(page: Page, hero: string, projectile: string) {
  await expect(page.getByRole('heading', { name: 'Mapa de Astra' })).toBeVisible({ timeout: 30_000 });
  const stage = page.getByRole('button', { name: /^Nível 1:/ }).first();
  await stage.click();
  const skip = page.getByRole('button', { name: 'Pular diálogo' });
  await Promise.race([skip.waitFor({ state: 'visible' }), page.waitForURL('**/game')]);
  if (await skip.isVisible()) await skip.click();
  await expect(page.locator('[data-battle-ready=true]')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('progressbar', { name: `Sua vida: ${hero}` })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-current-battle')!));
  expect(saved.campaignProjectile).toBe(projectile);
}

test('preset legado equipa campanha de verdade, sobrevive ao reload e dá lugar ao herói manual', async ({ page }) => {
  test.setTimeout(145_000);
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-loadouts')) localStorage.setItem('astra-artillery-loadouts', JSON.stringify([
      { id:'legacy', name:'Legado', characterId:'luna', projectile:'piercing', equipment:['reserved'], createdAt:'2026-01-01' },
    ]));
    if (!localStorage.getItem('astra-artillery-save')) localStorage.setItem('astra-artillery-save', JSON.stringify({
      version:2, state:{ selectedCharacterId:'kai', unlockedLevels:['arena_1'] },
    }));
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Windowed test'));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, key: string, ...args: unknown[]) {
      return /webgl/i.test(key) ? null : Reflect.apply(get,this,[key,...args]);
    } as typeof get;
  });
  await page.goto('/loadouts');
  await expect(page.getByText('Perfurante', { exact: true }).last()).toBeVisible();
  await page.getByRole('button', { name: 'Equipar', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Legado · Equipado')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Usar na campanha' })).toBeVisible();
  await page.goto('/characters');
  await expect(page.getByRole('option', { name: 'Personagem Luna' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  await loadStage(page, 'Luna', 'piercing_shot');
  await page.reload();
  await expect(page.locator('[data-battle-ready=true]')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('progressbar', { name: 'Sua vida: Luna' })).toBeVisible();
  await page.evaluate(() => {
    // Read-only React/Phaser test observer; input still goes through the real keyboard.
    const container = document.querySelector('#game-container')!;
    const objects = container as unknown as Record<string, any>;
    let fiber = objects[Object.keys(objects).find(k => k.startsWith('__reactFiber'))!];
    let scene;
    for (; fiber && !scene; fiber = fiber.return) {
      let hook = fiber.memoizedState;
      for (; hook; hook = hook.next) {
        const game = hook.memoizedState?.current;
        if (typeof game?.scene?.getScene === 'function') {
          scene = game.scene.getScene('BattleScene');
          break;
        }
      }
    }
    if (!scene) throw new Error('Não foi possível observar o tiro do Phaser.');
    scene.game.events.once('player-shot', (shot: Record<string, unknown>) => {
      (window as any).__presetShot = { ...shot, texture: scene.projectile?.texture?.key };
    });
  });
  await page.keyboard.down('Space'); await page.waitForTimeout(200); await page.keyboard.up('Space');
  await expect.poll(() => page.evaluate(() => Boolean((window as any).__presetShot))).toBe(true);
  const shot = await page.evaluate(() => (window as any).__presetShot) as {
    projectileType: ProjectileTypeId; params: ShotParams; trajectory: TrajectoryPoint[]; texture: string;
  };
  expect(shot.projectileType).toBe('piercing_shot');
  expect(['astra_orb', 'projectile', 'projectile_piercing']).toContain(shot.texture);
  const config = { ...TURN_CONFIG, ...PHYSICS_CONFIG, explosionRadius: COMBAT_CONFIG.explosionRadius,
    maxPower: COMBAT_CONFIG.maxPower, minPower: COMBAT_CONFIG.minPower } as BattleConfig;
  const piercing = calculateTrajectory(shot.params, config, getProjectilePhysicsConfig('piercing_shot'));
  const normal = calculateTrajectory(shot.params, config, getProjectilePhysicsConfig('normal'));
  expect(shot.trajectory[5].x).toBeCloseTo(piercing[5].x, 6);
  expect(Math.abs(shot.trajectory[5].x - normal[5].x)).toBeGreaterThan(1);
  await page.goto('/loadouts');
  await page.getByRole('button', { name: 'Desequipar' }).click();
  await page.goto('/map');
  await loadStage(page, 'Kai', 'normal');
  await page.goto('/loadouts');
  await page.getByRole('button', { name: 'Equipar', exact: true }).click();
  await page.goto('/characters');
  await page.getByRole('option', { name: 'Personagem Bolt' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  await loadStage(page, 'Bolt', 'normal');
});
