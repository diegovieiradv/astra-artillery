import { test } from './known-pilot';
import { expect } from '@playwright/test';

test('volume do Astra aparece só ao abrir, muda e fecha depois', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Volume do jogo' });
  const volume = page.getByRole('slider', { name: 'Volume geral do jogo' });
  await expect(volume).toHaveCount(0);
  await toggle.click();
  await expect(volume).toHaveValue('100');
  await page.getByRole('button', { name: 'Diminuir volume' }).click();
  await expect(volume).toHaveValue('90');
  await expect(volume).toHaveCount(0, { timeout: 6000 });

  for (const [width, height] of [[844, 390], [1024, 768], [1366, 800]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await toggle.click();
    await expect(volume).toHaveValue('90');
    await expect(volume).toBeVisible();
    const rect = await volume.boundingBox();
    expect(rect?.x).toBeGreaterThanOrEqual(0);
    expect((rect?.x ?? 0) + (rect?.width ?? 0)).toBeLessThan(width);
    await page.keyboard.press('Escape');
    await expect(volume).toHaveCount(0);
  }
});
