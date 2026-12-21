import { expect, test, type Locator, type Page } from '@playwright/test';
import { LEVELS, type RegionId } from '../src/game/data/levels';

const devices = [
  { label: 'computador', width: 1360, height: 860, touch: false },
  { label: 'tablet', width: 1180, height: 820, touch: true },
  { label: 'celular', width: 844, height: 390, touch: true },
] as const;
const names: Record<RegionId, string> = {
  green_valley: 'Vale Verde',
  crystal_desert: 'Deserto de Cristal',
  frozen_peaks: 'Picos Gelados',
  ember_lands: 'Terras de Brasa',
  sky_kingdom: 'Reino Celeste',
  dark_citadel: 'Cidadela Sombria',
};

async function fits(page: Page) {
  const [width, height] = await page.evaluate(() => {
    const root = document.scrollingElement!;
    return [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight];
  });
  expect(width).toBeLessThanOrEqual(1);
  expect(height).toBeLessThanOrEqual(1);
}

for (const level of LEVELS) {
  const device = devices[(level.id - 1) % devices.length];
  test(`fase ${level.id} · ${level.name} · ${device.label}: abre e resolve o primeiro disparo`, async ({ browser, baseURL }) => {
    test.setTimeout(125_000);
    const context = await browser.newContext({
      baseURL, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce',
      viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch,
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      await page.addInitScript(({ id, player, touch }) => {
        // The only gameplay fixture is campaign access: earlier victories are not simulated.
        // Every phase is entered through its map card, using the real scene and inputs.
        localStorage.setItem('astra-artillery-save', JSON.stringify({
          version: 2, state: { selectedCharacterId: player, unlockedLevels: [id] },
        }));
        localStorage.setItem('astra-player-identity-v1', JSON.stringify({ name: 'Piloto QA', emblem: 'sun' }));
        if (touch) HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Windowed device emulation'));
        Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
        const add = window.addEventListener.bind(window);
        window.addEventListener = function (type: string, ...args: unknown[]) {
          if (!type.startsWith('gamepad')) Reflect.apply(add, window, [type, ...args]);
        } as typeof window.addEventListener;
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
          return /webgl/i.test(name) ? null : Reflect.apply(get, this, [name, ...args]);
        } as typeof get;
      }, { id: level.arenaId, player: level.cpuCharacterId === 'kai' ? 'luna' : 'kai', touch: device.touch });
      const press = (target: Locator) => device.touch ? target.tap() : target.click();
      await page.goto('/map');
      const region = names[level.regionId];
      await press(page.getByRole('group', { name: 'Explorar regiões do mapa' }).getByRole('button', { name: region }));
      const name = new RegExp(`^Nível ${level.id}:`);
      if (device.touch) await press(page.getByRole('group', { name: `Fases: ${region}` }).getByRole('button', { name }));
      else await page.getByRole('region', { name: 'Trilha de fases' }).getByRole('button', { name }).focus();
      const card = page.getByRole('region', { name: 'Ficha da fase' });
      await expect(card).toContainText(level.name);
      if (level.isBoss) await expect(card).toContainText('Aviso do chefe');
      const enter = card.getByRole('button', { name: 'Entrar na fase' });
      await expect(enter).toBeInViewport({ ratio: 1 });
      await fits(page);
      await press(enter);
      const skip = page.getByRole('button', { name: 'Pular diálogo' });
      await expect.poll(async () => (await skip.isVisible()) || new URL(page.url()).pathname === '/game', { timeout: 25_000 }).toBe(true);
      if (await skip.isVisible()) await press(skip);
      await expect(page).toHaveURL(/\/game$/);
      expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-current-battle') ?? 'null')?.levelId)).toBe(level.arenaId);
      const arena = page.getByRole('application', { name: 'Area de jogo' });
      await expect(arena).toHaveAttribute('data-battle-ready', 'true', { timeout: 42_000 });
      await expect(arena).toHaveAttribute('data-art-state', 'ready');
      await expect(page.locator('#game-container canvas')).toBeVisible();
      const health = page.getByRole('region', { name: 'Vida na batalha' });
      const playerHealth = health.getByRole('progressbar', { name: /^Sua vida:/ });
      const rivalHealth = health.getByRole('progressbar', { name: /^Vida do rival:/ });
      await expect(playerHealth).toBeInViewport({ ratio: 1 });
      await expect(rivalHealth).toBeInViewport({ ratio: 1 });
      await fits(page);
      const hud = page.getByRole('region', { name: 'Painel de disparo' });
      await expect(hud).toContainText('Turno 1 · Você');
      if (device.touch) {
        const fire = page.getByRole('button', { name: 'Carregar e disparar' });
        await expect(fire).toBeInViewport({ ratio: 1 });
        await fire.tap({ trial: true });
        const rect = (await fire.boundingBox())!;
        const cdp = await context.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart', touchPoints: [{ x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }],
        });
        await page.waitForTimeout(250);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.keyboard.down('Space');
        await page.waitForTimeout(250);
        await page.keyboard.up('Space');
      }
      await expect(page.getByTestId('last-shot-power')).not.toHaveText('—');
      // A second player turn proves the scene resolved the player's shot and the rival's turn.
      await expect(hud).toContainText('Turno 2 · Você', { timeout: 32_000 });
    } finally {
      await context.close();
    }
  });
}
