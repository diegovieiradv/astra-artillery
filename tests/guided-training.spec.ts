import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', hasTouch: true, viewport: { width: 740, height: 415 } });
test.setTimeout(120_000);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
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
});

for (const [title, goal, hint] of [
  ['Primeiro arco', 1, /mira|ângulo/i],
  ['Perto e longe', 2, /carga/i],
  ['Vento de dois lados', 2, /seta/i],
] as const) {
  test(`${title}: um disparo real recebe retorno contextual`, async ({ page }) => {
    page.on('pageerror', error => console.error('Arena pageerror:', error));
    await page.goto('/training');
    await page.getByRole('button', { name: new RegExp(title) }).click();
    await page.getByRole('button', { name: 'Iniciar treino' }).click();
    await expect(page).toHaveURL(/mode=training/, { timeout: 25_000 });
    await expect(page.getByRole('application', { name: 'Area de jogo' }))
      .toHaveAttribute('data-battle-ready', 'true', { timeout: 60_000 });
    const coach = page.getByRole('complementary', { name: 'Instrutor da arena' });
    await expect(coach).toContainText(`Acertos: 0/${goal}`);
    const fire = page.getByRole('button', { name: 'Carregar e disparar' });
    await expect(fire).toBeEnabled();
    const button = (await fire.boundingBox())!;
    const x = Math.round(button.x + button.width / 2);
    const y = Math.round(button.y + button.height / 2);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(250);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const feedback = coach.getByRole('status');
    await expect(feedback).toContainText('Tiro 1:', { timeout: 20_000 });
    if (title === 'Perto e longe' && await feedback.getAttribute('data-kind') === 'hit') {
      await expect(feedback).toContainText('Agora carregue mais para o alvo distante.');
      await expect(coach).toContainText('Acertos: 1/2');
    } else {
      await expect(feedback).toHaveAttribute('data-kind', 'miss');
      await expect(feedback).toContainText(hint);
      await expect(coach).toContainText(`Acertos: 0/${goal}`);
    }
  });
}
