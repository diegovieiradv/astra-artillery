import { expect, test } from '@playwright/test';

for (const [width, height] of [[1366, 900], [820, 1180], [375, 812], [568, 320]]) {
  test(`Perfil do Astra mantém o livro ilustrado e as quatro abas em ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: /Perfil/ })).toBeVisible();
    const nav = page.getByRole('tablist', { name: 'Seções do perfil' });
    await expect(nav.getByRole('tab')).toHaveCount(4);
    const overflows = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(await overflows()).toBe(false);
    await expect(page.getByRole('heading', { name: 'ESTATÍSTICAS GERAIS' })).toBeVisible();
    await expect(page.getByText('Taxa de vitória', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Luna/ }).click();
    await expect(page.getByText(/Personagem favorito:.*Luna/)).toBeVisible();
    for (const [label, title] of [
      ['Ranking', 'MELHORES RESULTADOS'],
      ['Histórico', 'HISTÓRICO DE PARTIDAS'],
      ['Medalhas', 'MEDALHAS DE COMBATE'],
    ]) {
      const tab = nav.getByRole('tab', { name: label, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      expect(await overflows()).toBe(false);
    }
  });
}
