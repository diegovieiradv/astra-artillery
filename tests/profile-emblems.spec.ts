import { expect, test } from '@playwright/test';

test('perfil online oferece 10 emblemas e mantém o código ao trocar de emblema', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/online');
  await page.getByLabel('Nome de jogador').fill('Jogador de teste');
  const emblems = page.getByRole('group', { name: 'Emblema do perfil' });
  await expect(emblems.getByRole('radio')).toHaveCount(10);
  const pick = async (label: string) => {
    const radio = emblems.getByRole('radio', { name: label });

    await emblems.getByText(label, { exact: true }).click();
    await expect(radio).toBeChecked();
  };
  await pick('Cristal de Geada');
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  const profile = page.getByRole('region', { name:'Seu perfil online' });
  await expect(profile).toContainText('Jogador de teste');
  const code = (await profile.innerText()).match(/#\d{6}/)?.[0];
  expect(code).toBeTruthy();
  await expect(profile.locator('[data-profile-emblem="snow"]')).toBeVisible();
  await page.getByRole('button', { name: 'Editar perfil' }).click();
  await expect(emblems.getByRole('radio', { name:'Cristal de Geada' })).toBeChecked();
  await pick('Estrela da Cidadela');
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  await page.reload();
  await expect(profile).toContainText(code!);
  await expect(profile.locator('[data-profile-emblem="star"]')).toBeVisible();
  await page.goto('/profile');
  const link = page.getByRole('link', { name: new RegExp(`Jogador de teste · ${code}`) });
  await expect(link.locator('[data-profile-emblem="star"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
