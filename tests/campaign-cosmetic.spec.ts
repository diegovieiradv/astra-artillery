import { test, expect } from '@playwright/test';

test('rastro de campanha não pode ser comprado mesmo com saldo alto', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('astra-artillery-save', JSON.stringify({ version: 2, state: { currency: 5000 } }));
  });
  await page.goto('/workshop');
  await page.getByRole('tab', { name: 'Cosméticos' }).click();
  const trail = page.getByRole('button', { name: /Rastro Espiral do Cânion/ });
  await expect(trail).toBeDisabled();
  await expect(trail).toContainText('Meta: Volta por cima');
  await expect(trail).toHaveAttribute('aria-pressed', 'false');
});

test('rastro conquistado está disponível para equipar sem cobrança', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) localStorage.setItem('astra-artillery-save', JSON.stringify({
      version: 2, state: { currency: 5000, ownedCosmetics: ['trail_canyon'],
        completedLevels: { arena_2: { stars: 2, bestTurns: 6, bestDamage: 90, challengeCompleted: true } } },
    }));
  });
  await page.goto('/workshop');
  await page.getByRole('tab', { name: 'Cosméticos' }).click();
  const trail = page.getByRole('button', { name: /Rastro Espiral do Cânion/ });
  await expect(trail).toBeEnabled();
  await expect(trail).toHaveAttribute('aria-pressed', 'false');
  await trail.click();
  await expect(trail).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('astra-artillery-save')!));
  expect(save.state.currency).toBe(5000);
  expect(save.state.equippedCosmetics.trail).toBe('trail_canyon');
});
