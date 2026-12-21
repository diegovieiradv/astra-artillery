import { test } from './known-pilot';
import { expect } from '@playwright/test';

const expectReady = expect.configure({ timeout: 30_000 });

test('mobile atlas jumps to a region, preserves locked stages and starts the selected battle', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 412, height: 850 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  const path = page.getByRole('region', { name: 'Trilha de fases' });
  await expectReady(path).toBeVisible();
  await expect(path.getByRole('button')).toHaveCount(0); // touch selects from the sidebar
  await expect(page.getByText('0/30')).toBeVisible();
  const groups = page.getByRole('group', { name: /^Fases:/ });
  await expect(groups.getByRole('button', { name: /^Nível 2:/ })).toBeDisabled();
  const frozen = page.getByRole('button', { name: 'Picos Gelados' });
  await frozen.click();
  await expect(frozen).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Encosta Congelada', { exact: true })).toBeVisible();
  const card = page.getByRole('region', { name: 'Ficha da fase' });
  await expect(card.getByRole('button', { name: 'Fase bloqueada' })).toBeDisabled();
  await page.getByRole('button', { name: 'Vale Verde' }).click();
  const first = groups.getByRole('button', { name: /^Nível 1:/ });
  await first.focus();
  await expect(page.getByText('Pronta para jogar', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(412);
  await page.screenshot({ path: 'test-results/map-mobile.png', fullPage: true });
  await first.click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(card).toContainText('150 Créditos Astra');
  await card.getByRole('button', { name: 'Entrar na fase' }).click();
  await page.getByRole('button', { name: 'Pular diálogo' }).click();
  await expectReady(page).toHaveURL(/\/game$/);
});

test('desktop atlas keeps the artwork and shows all region controls', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  const regions = page.getByRole('group', { name: 'Explorar regiões do mapa' });
  await expectReady(regions.getByRole('button')).toHaveCount(6);
  const art = page.getByRole('img', { name: 'Mapa ilustrado de Astra' });
  await expect.poll(() => art.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1649);
  await page.screenshot({ path: 'test-results/map-desktop.png', fullPage: true });
});
