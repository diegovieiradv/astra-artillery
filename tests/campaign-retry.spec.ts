import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('resultado concede desafio uma vez e repete fase com o mesmo herói, tiro e apoio', async ({ page }) => {
  test.setTimeout(120_000);
  page.on('pageerror', error => console.error('Erro de execução no teste:', error));
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) localStorage.setItem('astra-artillery-save', JSON.stringify({
      version: 2, state: { selectedCharacterId: 'kai', unlockedLevels: ['arena_1'] },
    }));
    if (!localStorage.getItem('astra-artillery-loadouts')) localStorage.setItem('astra-artillery-loadouts', JSON.stringify([
      { id: 'qa', name: 'Expedição QA', characterId: 'luna', projectile: 'bounce_shot', equipment: [], createdAt: '2026-12-20' },
    ]));
    localStorage.setItem('astra-campaign-preset', 'qa');
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Windowed test'));
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, key: string, ...args: unknown[]) {
      return /webgl/i.test(key) ? null : Reflect.apply(get,this,[key,...args]);
    } as typeof get;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const add = window.addEventListener.bind(window);
    window.addEventListener = function(type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(add, window, [type, ...args]);
    } as typeof window.addEventListener;
  });
  await page.goto('/map');
  await page.getByRole('button', { name: /Apoio tático/i }).click();
  await page.getByRole('radio', { name: /Escudo/ }).check();
  await page.getByRole('button', { name: 'Pronto' }).click();
  const enter = page.getByRole('region', { name: 'Ficha da fase' }).getByRole('button', { name: 'Entrar na fase' });
  await enter.click();
  const skip = page.getByRole('button', { name: 'Pular diálogo' });
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page).toHaveURL(/\/game$/);
  const arena = page.locator('[data-battle-ready]');
  try { await expect(arena).toHaveAttribute('data-battle-ready', 'true', { timeout: 30_000 }); } catch (error) {
    console.error('Estado da arena:', page.url(), (await page.locator('body').innerText()).slice(0, 600));
    throw error;
  }
  await expect(page.getByRole('progressbar', { name: 'Sua vida: Luna' })).toBeVisible();
  const snapshot = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-current-battle')!));
  const before = await snapshot();
  expect(before).toMatchObject({ playerId: 'luna', levelId: 'arena_1', campaignProjectile: 'bounce_shot', campaignTactical: 'shield' });

  // A test-only victory fixture forces the terminal transition, not rewards or UI.
  await page.evaluate(() => {
    const root = document.querySelector('#game-container') as unknown as Record<string, any>;
    let fiber = root[Object.keys(root).find(key => key.startsWith('__reactFiber'))!];
    while (fiber) {
      for (let hook = fiber.memoizedState; hook; hook = hook.next) {
        const manager = hook.memoizedState?.current?.scene;
        if (typeof manager?.getScene !== 'function') continue;
        const battle = manager.getScene('BattleScene');
        if (battle?.scene?.isActive()) { battle.endBattle('player'); return; }
      }
      fiber = fiber.return;
    }
    throw new Error('A arena não está ativa');
  });
  await expect(page.getByRole('heading', { name: 'Vitória!' })).toBeVisible();
  await expect(page.getByText(/Bússola de Aether/)).toBeVisible();
  const completed = () => page.evaluate(() => JSON.parse(localStorage.getItem('astra-artillery-save')!).state.completedLevels.arena_1);
  const persisted = await completed();
  expect(persisted.challengeCompleted).toBe(true);
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  try { await expect(arena).toHaveAttribute('data-battle-ready', 'true', { timeout: 30_000 }); } catch (error) {
    console.error('Estado da arena:', page.url(), (await page.locator('body').innerText()).slice(0, 600));
    throw error;
  }
  await expect(page.getByRole('progressbar', { name: 'Sua vida: Luna' })).toBeVisible();
  expect(await snapshot()).toEqual(before);
  expect(await completed()).toEqual(persisted);
});
