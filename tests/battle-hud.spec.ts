import { test, expect, type Page } from '@playwright/test';

async function seedBattle(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const addListener = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(addListener, window, [type, ...args]);
    } as typeof window.addEventListener;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      if (/webgl/i.test(name)) return null;
      return Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
    sessionStorage.setItem('astra-current-battle', JSON.stringify({
      levelId: 'arena_1', playerId: 'luna', cpuId: 'kai',
    }));
  });
}

const devices = [
  { name: 'computador', viewport: { width: 1360, height: 860 }, hasTouch: false },
  { name: 'tablet deitado', viewport: { width: 1180, height: 820 }, hasTouch: true },
  { name: 'celular deitado', viewport: { width: 844, height: 390 }, hasTouch: true },
];

for (const { name, ...device } of devices) {
  test(`HUD: saúde e clima não se sobrepõem no ${name}`, async ({ browser, baseURL }) => {
    test.setTimeout(120000);
    const ctx = await browser.newContext({ ...device, baseURL, locale: 'pt-BR', serviceWorkers: 'block' });
    try {
      const page = await ctx.newPage();
      page.setDefaultTimeout(50_000);
      await seedBattle(page);
      await page.goto('/game');
      const health = page.getByRole('region', { name: 'Vida na batalha' });
      const weather = page.getByTestId('arena-weather-row');
      const rival = health.getByRole('progressbar', { name: /Vida do rival/ });
      await expect(rival).toBeVisible({ timeout: 50_000 });
      await expect(weather).toBeVisible();
      const h = await health.boundingBox();
      const w = await weather.boundingBox();
      expect(h && w).toBeTruthy();
      if (!h || !w) throw Error('HUD invisível');
      expect(h.y).toBeGreaterThanOrEqual(w.y + w.height);
      expect(h.x + h.width).toBeLessThanOrEqual(device.viewport.width);
      expect(await health.getByRole('progressbar').count()).toBe(2);
    } finally {
      await ctx.close();
    }
  });
}

for (const viewport of [{ width: 844, height: 390 }, { width: 568, height: 320 }]) {
  test(`tela cheia mantém controle por toque no celular ${viewport.width}×${viewport.height}`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({
      viewport, hasTouch: true, isMobile: true, baseURL, locale: 'pt-BR', serviceWorkers: 'block',
    });
    try {
      const page = await ctx.newPage();
      await seedBattle(page);
      await page.goto('/game');
      await expect(page.getByRole('application', { name: 'Area de jogo' }))
        .toHaveAttribute('data-battle-ready', 'true', { timeout: 45_000 });
      const controls = page.getByRole('group', { name: 'Controles do jogo' });
      const fire = controls.getByRole('button', { name: 'Carregar e disparar' });
      const left = controls.getByRole('button', { name: 'Mover para esquerda' });
      await expect(fire).toBeVisible();
      await page.getByRole('button', { name: 'Tela cheia', exact: true }).tap();
      await expect(page.getByRole('button', { name: 'Sair da tela cheia' })).toBeVisible();
      expect(await controls.evaluate(node => document.fullscreenElement?.contains(node))).toBe(true);
      await expect(controls.getByRole('button')).toHaveCount(6);
      for (const control of [left, fire]) {
        await control.evaluate(node => {
          node.addEventListener('pointerdown', event => {
            node.setAttribute('data-touch-type', (event as PointerEvent).pointerType);
          }, { once: true });
        });
        await control.tap({ timeout: 5000 });
        await expect(control).toHaveAttribute('data-touch-type', 'touch');
      }
      await page.getByRole('button', { name: 'Sair da tela cheia' }).tap();
      await expect(page.getByRole('button', { name: 'Tela cheia', exact: true })).toBeVisible();
      await expect(fire).toBeVisible();
      await fire.tap({ trial: true, timeout: 5000 });
    } finally {
      await ctx.close();
    }
  });
}
