import { test } from './known-pilot';
import { expect } from '@playwright/test';

test('intro on the campaign path can be read, skipped and does not repeat', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar' }).click();
  await page.getByRole('option', { name: 'Personagem Luna' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  const first = page.getByRole('region', { name: 'Ficha da fase' }).getByRole('button', { name: 'Entrar na fase' });
  await first.click();
  const dialogue = page.getByRole('dialog', { name: 'Quando o céu rachou' });
  await expect(dialogue).toBeVisible();
  await expect(dialogue.getByRole('button', { name: 'Continuar' })).toBeFocused();
  await expect(page).toHaveURL(/\/map$/);
  await page.keyboard.press('Enter');
  await expect(dialogue.getByText('Luna', { exact: true })).toBeVisible();
  const box = await dialogue.boundingBox();
  expect(box && box.x >= 0 && box.y >= 0 && box.height <= 390 && box.width <= 844).toBeTruthy();
  await dialogue.getByRole('button', { name: 'Entrar na batalha' }).click();
  await expect(page).toHaveURL(/\/game$/, { timeout: 45000 });
  await page.goto('/map');
  await first.click();
  await expect(page).toHaveURL(/\/game$/, { timeout: 45000 });
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.evaluate(() => localStorage.removeItem('astra-campaign-dialogues-v1'));
  await page.goto('/map');
  await first.click();
  await expect(dialogue).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/game$/, { timeout: 45000 });
  expect(await page.evaluate(() => localStorage.getItem('astra-campaign-dialogues-v1')))
    .toContain('chapter-1');
});
