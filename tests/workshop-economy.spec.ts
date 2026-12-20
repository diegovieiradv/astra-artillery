import { expect, test } from '@playwright/test';

const sizes = [
  ['desktop', 1366, 900],
  ['tablet', 820, 1180],
  ['celular', 375, 812],
  ['celular deitado', 568, 320],
] as const;

for (const [label, width, height] of sizes) {
  test(`Oficina: compra única, cosmético e confirmação dentro da tela no ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      if (!localStorage.getItem('astra-artillery-save')) {
        localStorage.setItem('astra-artillery-save', JSON.stringify({ version: 2, state: { currency: 1000 } }));
      }
    });
    await page.goto('/workshop');
    const balance = (n: number) => page.locator(`[aria-label="Saldo: ${n} Astra Credits"]`);
    const dialog = page.getByRole('dialog', { name: 'Confirmar compra' });
    await expect(page.getByRole('heading', { name: 'Oficina' })).toBeVisible();
    await expect(balance(1000)).toBeVisible();
    for (const tab of ['Canhão', 'Armadura', 'Mobilidade', 'Especial', 'Cosméticos']) {
      await expect(page.getByRole('tab', { name: tab })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Melhorar', exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(balance(1000)).toBeVisible();
    await page.getByRole('button', { name: 'Melhorar', exact: true }).click();
    await dialog.getByRole('button', { name: 'Comprar' }).click();
    await expect(dialog).toBeHidden();
    await expect(balance(900)).toBeVisible();
    await expect(page.getByText('Nível 2 / 10')).toBeVisible();
    await expect(page.getByText('+15%', { exact: true })).toBeVisible();

    await page.getByRole('tab', { name: 'Cosméticos' }).click();
    const cosmetic = page.getByRole('button', { name: /^Congelado/ });
    await cosmetic.click();
    await expect(dialog).toBeInViewport({ ratio: 1 });
    await dialog.getByRole('button', { name: 'Comprar' }).click();
    await expect(balance(400)).toBeVisible();
    await expect(cosmetic).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(balance(400)).toBeVisible();
    await expect(page.getByText('Nível 2 / 10')).toBeVisible();
    await page.getByRole('tab', { name: 'Cosméticos' }).click();
    await expect(cosmetic).toHaveAttribute('aria-pressed', 'true');
    await cosmetic.click();
    await expect(cosmetic).toHaveAttribute('aria-pressed', 'false');
    await cosmetic.click();
    await expect(cosmetic).toHaveAttribute('aria-pressed', 'true');
    await expect(balance(400)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Dourado/ })).toBeDisabled();
  });
}

test('a armadura da Oficina aumenta a vida na arena da campanha', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) {
      localStorage.setItem('astra-artillery-save', JSON.stringify({ version: 2, state: { currency: 100 } }));
    }
    sessionStorage.setItem('astra-current-battle', JSON.stringify({ levelId: 'arena_1', playerId: 'kai', cpuId: 'luna' }));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      return /webgl/i.test(name) ? null : Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const health = page.getByRole('progressbar', { name: /Sua vida: Kai/i });
  await page.goto('/game');
  await expect(health).toBeVisible({ timeout: 40_000 });
  const before = Number(await health.getAttribute('aria-valuemax'));
  expect(before).toBeGreaterThan(0);
  await page.goto('/workshop');
  await page.getByRole('tab', { name: 'Armadura' }).click();
  await page.getByRole('button', { name: 'Melhorar', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Comprar' }).click();
  await expect(page.locator('[aria-label="Saldo: 0 Astra Credits"]')).toBeVisible();
  await page.goto('/game');
  await expect(health).toHaveAttribute('aria-valuemax', String(before + 10), { timeout: 40_000 });
});
