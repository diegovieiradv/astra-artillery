import { test, expect } from '@playwright/test';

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
