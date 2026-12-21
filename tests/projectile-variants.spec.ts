import { test, expect } from '@playwright/test';
import { calculateTrajectory, getProjectilePhysicsConfig } from '../src/game/physics/Ballistics';
import { CLUSTER_ARM_TIME, mayBounce, terrainMaterial } from '../src/game/physics/ProjectileVariants';
import { terrainContainsPoint } from '../src/game/physics/TerrainCutouts';
import type { ArenaPropKind } from '../src/game/maps/arenaProps';
import type { PlatformBounds } from '../src/game/physics/ArenaTerrain';
import type { BattleConfig } from '../src/types/battle';

const cases = [
  { type: 'piercing_shot', name: 'Perfurante', flag: 'pierced' },
  { type: 'bounce_shot', name: 'Saltitante', flag: 'bounced' },
  { type: 'cluster_shot', name: 'Explosivo', flag: 'split' },
] as const;

for (const variant of cases) test(`${variant.name}: ativa efeito físico real e resolve só um turno`, async ({ playwright, baseURL }) => {
  test.setTimeout(100_000);
  const touch = variant.type === 'cluster_shot';
  const browser = await playwright.chromium.launch(process.env.ASTRA_CHROMIUM_PATH ? {
    executablePath: process.env.ASTRA_CHROMIUM_PATH,
    args: ['--disable-gpu', '--no-zygote', '--single-process'],
  } : {});
  try {
    const page = await browser.newPage({ baseURL, serviceWorkers: 'block', reducedMotion: 'reduce',
      viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 740 }, hasTouch: touch, isMobile: touch });
    await page.addInitScript(projectile => {
      if (!localStorage.getItem('astra-artillery-loadouts')) localStorage.setItem('astra-artillery-loadouts',
        JSON.stringify([{ id:'qa', name:'Aventura QA', characterId:'kai', projectile, equipment:[], createdAt:'2026-12-20' }]));
      HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Windowed test'));
      Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...rest: unknown[]) {
        return /webgl/i.test(name) ? null : Reflect.apply(get, this, [name, ...rest]);
      } as typeof get;
    }, variant.type);
    page.setDefaultTimeout(14_000);
    await page.goto('/loadouts');
    await page.getByRole('button', { name: 'Equipar', exact: true }).click();
    console.log(variant.name + ' equipped');
    await page.getByRole('link', { name: 'Usar na campanha' }).click();
    const stage = touch ? page.getByRole('button', { name: 'Entrar na fase' }) :
      page.getByRole('button', { name: /^Nível 1:/ }).first();
    const skip = page.getByRole('button', { name: 'Pular diálogo' });
    if (touch) await stage.tap();
    else await stage.click();
    await Promise.race([skip.waitFor({ state: 'visible', timeout: 12000 }), page.waitForURL('**/game', { timeout: 12000 })]);
    if (await skip.isVisible()) {
      if (touch) await skip.tap(); else await skip.click();
    }
    await expect(page.locator('[data-battle-ready=true]')).toBeVisible({ timeout: 30_000 });
    console.log(variant.name + ' arena ready');
    await page.evaluate(() => {
      const node = document.querySelector('#game-container') as any;
      let fiber = node[Object.keys(node).find(key => key.startsWith('__reactFiber'))!];
      for (; fiber; fiber = fiber.return) {
        for (let hook = fiber.memoizedState; hook; hook = hook.next) {
          const game = hook.memoizedState?.current;
          if (typeof game?.scene?.getScene !== 'function') continue;
          const scene = game.scene.getScene('BattleScene');
          (window as any).__variantScene = scene;
          (window as any).__variantImpacts = 0;
          game.events.on('projectile-impact', () => {
            (window as any).__variantFirstShot = { ...scene.shots[0] };
            (window as any).__variantImpacts++;
          });
          return;
        }
      }
      throw new Error('Phaser scene not found');
    });
    await expect.poll(() => page.evaluate(() => (window as any).__variantScene.player.y)).toBeGreaterThan(923);
    if (variant.flag === 'pierced') {
      // Deterministic geometry fixture: raise the existing fragile box into a low flight path.
      // The original scene physics and the real movement/charge inputs are untouched.
      await page.evaluate(() => {
        const scene = (window as any).__variantScene;
        const box = scene.terrainTiles.find((tile: any) => tile.prop?.kind === 'crate');
        if (!box) throw new Error('The fixture requires the existing fragile box');
        box.grid.y = scene.playerEntity.y - 60;
        scene.syncTerrain(box);
      });
    }
    const world = await page.evaluate(() => {
      const scene = (window as any).__variantScene;
      return {
        player: { x: scene.playerEntity.x, y: scene.playerEntity.y },
        rival: { x: scene.cpuEntity.x, y: scene.cpuEntity.y },
        wind: scene.currentWind as number, floor: scene.ground.y as number, config: scene.config as BattleConfig,
        tiles: scene.terrainTiles.map((tile: any) => ({ kind: tile.prop?.kind, solids: tile.solids,
          top: tile.grid.y - tile.grid.height / 2 })) as { kind?: ArenaPropKind; solids: PlatformBounds[]; top: number }[],
      };
    });
    const profile = getProjectilePhysicsConfig(variant.type);
    const usefulAim = (angle: number, power: number) => {
      const path = calculateTrajectory({ angle, power, wind: world.wind, gravity: world.config.gravity,
        startX: world.player.x, startY: world.player.y - 60 }, world.config, profile);
      for (let i = 1; i < path.length; i++) {
        const point = path[i];
        const prev = path[i-1];
        if (point.x < -20 || point.x > 1940 || Math.hypot(point.x-world.rival.x, point.y-(world.rival.y-30)) < 36) return false;
        if (point.y >= world.floor) return variant.flag === 'bounced' && mayBounce('ricochet', prev, point, world.floor, false);
        const tile = world.tiles.find(entry => terrainContainsPoint(entry.solids, point.x, point.y));
        if (tile) {
          if (variant.flag === 'pierced') return terrainMaterial(tile.kind) === 'fragile';
          return variant.flag === 'bounced' && mayBounce(terrainMaterial(tile.kind), prev, point, tile.top, false);
        }
        if (variant.flag === 'split' && point.t >= CLUSTER_ARM_TIME && point.y >= 5) return true;
      }
      return false;
    };
    const angles = [45, ...Array.from({ length: 45 }, (_, i) => i * 2)]
      .sort((a,b) => Math.abs(a-45)-Math.abs(b-45));
    const frames = (a: number) => [-3,0,3].flatMap(diff => [50,52,54].map(power => usefulAim(Math.max(0,a+diff),power)));
    const aim = angles.find(angle => frames(angle).every(Boolean)) ??
      angles.find(angle => [50,52,54].every(power => usefulAim(angle,power)));
    console.log(variant.name, { aim, x: world.player.x, y: world.player.y, wind: world.wind });
    expect(aim, 'arena has a reachable material or open shot').toBeDefined();
    if (aim === undefined) throw new Error('A mira de teste não encontrou uma trajetória disponível.');
    const key = aim < 45 ? 'ArrowDown' : 'ArrowUp';
    if (aim !== 45) {
      await page.keyboard.down(key);
      await page.waitForFunction(({ aim, key }) => {
        const scene = (window as any).__variantScene;
        return key === 'ArrowDown' ? scene.playerAngle <= aim : scene.playerAngle >= aim;
      }, { aim, key }, { timeout: 4000 });
      await page.keyboard.up(key);
    }
    if (touch) {
      const fire = page.getByRole('button', { name: 'Carregar e disparar' });
      const bounds = await fire.boundingBox();
      expect(bounds).not.toBeNull();
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart',
        touchPoints: [{ x: bounds!.x + bounds!.width / 2, y: bounds!.y + bounds!.height / 2 }] });
      await page.waitForTimeout(44);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.keyboard.down('Space');
      await page.waitForTimeout(44);
      await page.keyboard.up('Space');
    }
    await expect.poll(() => page.evaluate(flag => (window as any).__variantFirstShot?.[flag], variant.flag),
      { timeout: 15_000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__variantScene.currentTurn)).toBe('cpu');
    const done = await page.evaluate(() => ({ impacts: (window as any).__variantImpacts, shot: (window as any).__variantFirstShot }));
    expect(done.impacts).toBe(1);
    expect(done.shot.projectile).toBe(variant.type);
    if (done.shot.ricochetHit) expect(done.shot.hit && done.shot.bounced).toBe(true);
  } finally { await browser.close(); }
});
