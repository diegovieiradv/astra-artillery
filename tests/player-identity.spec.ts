import { expect, test, type Page } from '@playwright/test';

async function fits(page: Page) {
  expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth,
    document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0]);
}

for (const [width, height] of [[1366, 768], [768, 1024], [1024, 768], [390, 844], [320, 568], [568, 320]]) {
  test(`perfil único e lobby sem rolagem em ${width} × ${height}`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width, height },
      hasTouch: width < 1100, reducedMotion: 'reduce' });
    try {
      const page = await ctx.newPage();
      await page.goto('/');
      const profile = page.getByRole('form', { name: 'Seu perfil de jogador' });
      await expect(profile).toBeVisible();
      await expect(page.getByRole('link', { name: /^jogar$/i })).toHaveCount(0);
      await expect(profile.getByRole('radio')).toHaveCount(10);
      await expect(profile.getByRole('button', { name: 'Salvar perfil' })).toBeDisabled();
      await expect(profile).toBeInViewport({ ratio: 1 });
      await fits(page);
      await profile.getByLabel('Nome de jogador').fill('Piloto de Astra');
      await profile.getByText('Lua Viajante', { exact: true }).click();
      await profile.getByRole('button', { name: 'Salvar perfil' }).click();
      await expect(page.getByRole('link', { name: /^jogar$/i })).toBeVisible();
      await page.reload();
      await expect(page.getByRole('link', { name: /^jogar$/i })).toBeVisible();
      await expect(profile).toHaveCount(0);
      await page.getByRole('link', { name: /Piloto de Astra · Duelo online/ }).click();
      const online = page.getByRole('region', { name: 'Seu perfil online' });
      await expect(online).toContainText('Piloto de Astra');
      const code = (await online.innerText()).match(/#\d{6}/)?.[0];
      expect(code).toBeTruthy();
      await expect(online.locator('[data-profile-emblem="moon"]')).toBeVisible();
      await expect(page.getByLabel('Código do amigo')).toBeInViewport({ ratio: 1 });
      await fits(page);
      await page.getByRole('link', { name: '← Início', exact: true }).click({ trial: true });
      await online.getByRole('button', { name: 'Editar perfil' }).click();
      await expect(page.getByRole('form', { name: 'Editar perfil' })).toBeInViewport({ ratio: 1 });
      await fits(page);
      await page.getByLabel('Nome de jogador').fill('Piloto Lunar');
      await page.getByRole('button', { name: 'Salvar perfil' }).click();
      await expect(online).toContainText(code!);
      await expect(online).toContainText('Piloto Lunar');
      await page.goto('/profile');
      await expect(page.getByRole('heading', { name: 'Piloto Lunar', exact: true })).toBeVisible();
    } finally { await ctx.close(); }
  });
}

test('perfil online anterior libera a abertura e preserva o código', async ({ page }) => {
  await page.goto('/online');
  await page.getByLabel('Nome de jogador').fill('Piloto Veterano');
  await page.getByText('Prisma Dourado', { exact: true }).click();
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  const online = page.getByRole('region', { name: 'Seu perfil online' });
  await expect(online).toContainText('Piloto Veterano');
  const code = (await online.innerText()).match(/#\d{6}/)?.[0];
  expect(code).toBeTruthy();
  await page.evaluate(() => localStorage.removeItem('astra-player-identity-v1'));
  await page.goto('/');
  await expect(page.getByRole('link', { name: /^jogar$/i })).toBeVisible();
  await expect(page.getByRole('form')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Piloto Veterano · ' + code })).toBeVisible();
});
