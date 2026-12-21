import { test, expect } from '@playwright/test';

test.use({ serviceWorkers: 'block', hasTouch: true, viewport: { width: 740, height: 415 } });
test.setTimeout(100_000);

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

for (const [title, cue, hold] of [
  ['Por cima da barreira', /bateu na cobertura/i, 300],
  ['Novo ponto de mira', /marca dourada/i, 150],
  ['Quicada de mestre', /quicou|sem quicar/i, 150],
] as const) {
  test(`treino avançado: ${title} responde ao disparo de verdade`, async ({ page }) => {
    await page.goto('/training');
    await page.getByRole('button', { name: new RegExp(title) }).click();
    await page.getByRole('button', { name: 'Iniciar treino' }).click();
    await expect(page.getByRole('application', { name: 'Area de jogo' })).toHaveAttribute('data-battle-ready', 'true', { timeout: 60_000 });
    const fire = page.getByRole('button', { name: 'Carregar e disparar' });
    await expect(fire).toBeEnabled();
    const rect = (await fire.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }] });
    await page.waitForTimeout(hold);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const coach = page.getByRole('complementary', { name: 'Instrutor da arena' });
    const feedback = coach.getByRole('status');
    await expect(feedback).toHaveAttribute('data-kind', 'miss', { timeout: 20_000 });
    await expect(feedback).toContainText(cue);
    await expect(coach).toContainText('Acertos: 0/1');
  });
}

test('mostra os emblemas da campanha no perfil sem exigir conta online', async ({ page }) => {
  await page.goto('/profile');
  await page.getByRole('tab', { name: 'Medalhas' }).click();
  const emblems = page.getByRole('region', { name: 'Emblemas da campanha' });
  await expect(emblems).toBeVisible();
  await expect(emblems.getByText('Bússola de Aether')).toBeVisible();
  await expect(emblems.getByText('Espiral do Cânion')).toBeVisible();
  await expect(emblems.getByText('Não conquistado', { exact: true })).toHaveCount(2);
});
