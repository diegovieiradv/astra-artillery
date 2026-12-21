import { test } from './known-pilot';
import { expect as baseExpect } from '@playwright/test';

const expect = baseExpect.configure({ timeout: 30_000 });

test.use({
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  serviceWorkers: 'block',
});

test('celular em pé usa menus e preparação, mas a arena exige girar a tela', async ({ page, request }) => {
  test.setTimeout(160_000);
  expect((await (await request.get('/manifest.json')).json()).orientation).toBe('any');
  await page.addInitScript(() => {
    // Exercise manual rotation in browsers without the native orientation lock.
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Fullscreen unavailable in test'));
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      return /webgl/i.test(name) ? null : Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const add = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(add, window, [type, ...args]);
    } as typeof window.addEventListener;
  });
  const rotation = page.getByRole('dialog', { name: 'Vire a tela para jogar' });
  await page.goto('/');
  await expect(rotation).toBeHidden();
  await page.getByRole('link', { name: /^jogar$/i }).tap();
  await expect(page.getByRole('listbox', { name: 'Selecionar personagem' })).toBeVisible();
  await expect(rotation).toBeHidden();
  await page.getByRole('option', { name: 'Personagem Luna' }).tap();
  await expect(page.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar herói' }).tap();
  await expect(page.getByRole('region', { name: 'Ficha da fase' }).getByRole('button', { name: 'Entrar na fase' })).toBeInViewport();
  await expect(rotation).toBeHidden();

  await page.getByRole('link', { name: /Heróis/ }).tap();
  await page.getByRole('link', { name: 'Voltar', exact: true }).tap();
  await expect(page).toHaveURL(/\/$/);

  const menuButton = page.getByRole('button', { name: 'Abrir menu de navegação' });
  const menu = page.getByRole('navigation', { name: 'Abrir menu de navegação' });
  await menuButton.tap();
  await menu.locator('a[href="/sandbox"]').tap();
  await expect(page.getByRole('heading', { name: 'Sandbox' })).toBeVisible();
  const selection = page.getByRole('group', { name: 'Escolher seu personagem' });
  const hero = selection.getByRole('button').nth(1);
  await hero.tap();
  await expect(hero).toHaveAttribute('aria-pressed', 'true');
  await expect(rotation).toBeHidden();

  await menuButton.tap();
  await menu.locator('a[href="/training"]').tap();
  const firstArc = page.getByRole('button', { name: /Primeiro arco/ });
  await expect(firstArc).toHaveCount(1); // Wait for the previous animated page layer to leave.
  await firstArc.tap();
  await expect(rotation).toBeHidden();
  await page.getByRole('button', { name: 'Iniciar treino' }).tap();
  await expect(page).toHaveURL(/\/game\?mode=training$/);
  await expect(rotation).toBeVisible();
  const fire = page.getByRole('button', { name: 'Carregar e disparar' });
  // A modal blocks input to the arena without requiring the canvas to unmount.
  await expect(fire.tap({ trial: true, timeout: 750 })).rejects.toThrow();
  await rotation.getByRole('button', { name: 'Tentar tela cheia' }).tap();
  await expect(rotation).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(rotation).toBeHidden();
  await expect(page.getByRole('application', { name: 'Area de jogo' }))
    .toHaveAttribute('data-battle-ready', 'true', { timeout: 60_000 });
  await expect(fire).toBeInViewport();
  const target = (await fire.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(target.x + target.width / 2), y: Math.round(target.y + target.height / 2) }],
  });
  await page.waitForTimeout(250); // A real touch hold charges the shot.
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByRole('complementary', { name: 'Instrutor da arena' }).getByRole('status'))
    .toContainText('Tiro 1:', { timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rotation).toBeVisible();
  await rotation.getByRole('button', { name: 'Voltar', exact: true }).tap();
  await expect(page).toHaveURL(/\/training$/);
  await expect(page.getByRole('heading', { name: 'Treinamento', exact: true })).toBeVisible();
  await expect(rotation).toBeHidden();
});
