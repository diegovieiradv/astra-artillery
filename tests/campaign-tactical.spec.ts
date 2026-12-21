import { expect, test, type Page } from '@playwright/test';

test.use({
  serviceWorkers: 'block',
});

async function start(page: Page, item: 'Impulso' | 'Reparo' | 'Escudo', touch = false) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) {
      localStorage.setItem('astra-artillery-save', JSON.stringify({
        version: 2, state: { selectedCharacterId: 'kai', unlockedLevels: ['arena_1'] },
      }));
    }
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Windowed test'));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, key: string, ...args: unknown[]) {
      return /webgl/i.test(key) ? null : Reflect.apply(get, this, [key,...args]);
    } as typeof get;
  });
  await page.goto('/map');
  const action = (item: ReturnType<Page['getByRole']>) => touch ? item.tap() : item.click();
  await action(page.getByRole('button', { name: 'Escolher apoio tático' }));
  const dialog = page.getByRole('dialog', { name: 'Apoio tático' });
  await action(dialog.getByRole('radio', { name: new RegExp(item) }));
  await action(dialog.getByRole('button', { name: 'Pronto' }));
  await action(page.getByRole('region', { name: 'Ficha da fase' }).getByRole('button', { name: 'Entrar na fase' }));
  await action(page.getByRole('button', { name: 'Pular diálogo' }));
  await expect(page.locator('[data-battle-ready=true]')).toBeVisible({ timeout: 35_000 });
}

test('apoio escolhido reaparece no reload e o atalho T move o herói só uma vez', async ({ page }) => {
  await start(page, 'Impulso');
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-current-battle')!));
  expect(saved.campaignTactical).toBe('impulse');
  await page.reload();
  const use = page.getByRole('button', { name: 'Usar apoio: Impulso' });
  await expect(use).toBeEnabled({ timeout: 35_000 });
  const playerX = () => page.evaluate(() => {
    const element = document.getElementById('game-container') as HTMLElement & Record<string, any>;
    let fiber = element[Object.keys(element).find(k => k.startsWith('__reactFiber'))!];
    while (fiber) {
      let hook = fiber.memoizedState;
      while (hook) {
        const scene = hook.memoizedState?.current?.scene?.getScene?.('BattleScene');
        if (scene) return scene.playerEntity.x as number;
        hook = hook.next;
      }
      fiber = fiber.return;
    }
    throw new Error('Cena Phaser não encontrada.');
  });
  const before = await playerX();
  await page.keyboard.press('t');
  await expect(page.getByText(/Impulso usado/)).toBeVisible();
  const after = await playerX();
  expect(after - before).toBeGreaterThan(0);
  expect(after - before).toBeLessThanOrEqual(140);
  await page.keyboard.press('t');
  expect(await playerX()).toBe(after);
  await expect(use).toBeDisabled();
});

test.describe('celular deitado', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
  test('botão de reparo preserva a carga se a vida está cheia', async ({ page }) => {
    await start(page, 'Reparo', true);
    const use = page.getByRole('button', { name: 'Usar apoio: Reparo' });
    await use.tap();
    await expect(page.getByText(/Vida cheia.*carga foi mantida/)).toBeVisible();
    await expect(use).toBeEnabled();
    const fire = page.getByRole('button', { name: 'Carregar e disparar' });
    await expect(fire).toBeInViewport();
    await expect(use).toBeInViewport();
  });
});
