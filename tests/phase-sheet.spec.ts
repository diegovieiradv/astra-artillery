import { expect, test } from '@playwright/test';

for (const viewport of [{ width: 568, height: 320 }, { width: 390, height: 844 }]) {
  test(`ficha mostra o projétil do preset e permite entrada em ${viewport.width}×${viewport.height}`, async ({ browser, baseURL }) => {
    test.setTimeout(100_000);
    const context = await browser.newContext({
      baseURL, viewport, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce',
      isMobile: true, hasTouch: true,
    });
    try {
      const page = await context.newPage();
      await page.addInitScript(() => {
        localStorage.setItem('astra-artillery-save', JSON.stringify({ state: { selectedCharacterId: 'kai' }, version: 2 }));
        localStorage.setItem('astra-artillery-loadouts', JSON.stringify([
          { id: 'ficha-teste', name: 'Treino', characterId: 'luna', projectile: 'bounce_shot', equipment: [], createdAt: '' },
        ]));
        localStorage.setItem('astra-campaign-preset', 'ficha-teste');
      });
      await page.goto('/map', { waitUntil: 'domcontentloaded' });
      const sheet = page.getByRole('region', { name: 'Ficha da fase' });
      await expect(sheet).toContainText('Projétil ativo: Saltitante', { timeout: 30_000 });
      await expect(sheet).toContainText('Por conta própria');
      await expect(sheet).toContainText('Bússola de Aether');
      await expect(sheet).toContainText(/ricochete|quicar|quique|rebote|rebater/i);
      await expect(page.getByText('Luna', { exact: true }).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toEqual(viewport.width);
      await sheet.getByRole('button', { name: 'Entrar na fase' }).tap();
      const skip = page.getByRole('button', { name: 'Pular diálogo' });
      await expect(skip).toBeVisible({ timeout: 30_000 });
      await skip.tap();
      await expect(page).toHaveURL(/\/game$/, { timeout: 30_000 });
      const battle = await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-current-battle') ?? 'null'));
      expect(battle).toMatchObject({ levelId: 'arena_1', playerId: 'luna', campaignProjectile: 'bounce_shot' });
    } finally {
      await context.close();
    }
  });
}

test('ficha do Guardião mostra o sinal do chefe e uma resposta prática', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.addInitScript(() => localStorage.setItem('astra-artillery-save', JSON.stringify({
    state: { selectedCharacterId: 'kai', unlockedLevels: ['arena_1', 'boss_1'] }, version: 2,
  })));
  await page.goto('/map', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /^Nível 5: Guardião Verdante/ }).click({ timeout: 30_000 });
  const sheet = page.getByRole('region', { name: 'Ficha da fase' });
  await expect(sheet).toContainText('Raízes vão romper o chão');
  await expect(sheet).toContainText('Saia da faixa marcada');
  await expect(sheet.getByRole('button', { name: 'Entrar na fase' })).toBeEnabled();
});
