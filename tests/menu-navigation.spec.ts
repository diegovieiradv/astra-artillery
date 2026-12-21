import { test } from './known-pilot';
import { expect as baseExpect } from '@playwright/test';

const expect = baseExpect.configure({ timeout: 30_000 });
const routes = [
  '/', '/map', '/characters', '/workshop', '/arsenal', '/training', '/sandbox',
  '/online', '/daily', '/tournament', '/loadouts', '/missions', '/profile', '/how-to-play', '/settings',
];
const screens = [
  { name: 'computador', viewport: { width: 1360, height: 860 }, touch: false },
  { name: 'celular deitado', viewport: { width: 568, height: 320 }, touch: true },
];

for (const device of screens) {
  test(`menu mostra as 15 opções e fecha corretamente no ${device.name}`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL, viewport: device.viewport, hasTouch: device.touch,
      isMobile: device.touch, locale: 'pt-BR', reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    try {
      const page = await context.newPage();
      await page.goto('/');
      const menuButton = page.getByRole('button', { name: 'Abrir menu de navegação' });
      if (device.touch) await menuButton.tap();
      else await menuButton.click();
      const menu = page.getByRole('navigation', { name: 'Abrir menu de navegação' });
      expect(await menu.getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('href'))))
        .toEqual(routes);
      for (const link of await menu.getByRole('link').all()) await expect(link).toBeInViewport({ ratio: .94 });
      const over = await menu.evaluate(node => node.scrollHeight - node.clientHeight);
      expect(over).toBeLessThanOrEqual(1);
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(menuButton).toBeFocused();
    } finally {
      await context.close();
    }
  });
}

for (const path of routes) {
  test(`menu leva à opção ${path}`, async ({ browser, baseURL }) => {
    test.setTimeout(80_000);
    const context = await browser.newContext({
      baseURL, viewport: { width: 1360, height: 860 }, locale: 'pt-BR',
      reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        if (!localStorage.getItem('astra-artillery-save')) {
          localStorage.setItem('astra-artillery-save', JSON.stringify({ state: { selectedCharacterId: 'kai' }, version: 2 }));
        }
      });
      await page.goto('/');
      await page.getByRole('button', { name: 'Abrir menu de navegação' }).click();
      const menu = page.getByRole('navigation', { name: 'Abrir menu de navegação' });
      await menu.locator(`a[href="${path}"]`).click();
      await expect.poll(() => new URL(page.url()).pathname).toBe(path);
      await expect(menu).toBeHidden();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      await expect(page.getByRole('heading', { name: '404' })).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}
