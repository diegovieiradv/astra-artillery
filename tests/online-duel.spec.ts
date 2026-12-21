import { expect, test } from '@playwright/test';

test('dois navegadores privados terminam um duelo e recebem créditos uma vez', async ({ browser, baseURL }) => {
  test.setTimeout(130_000);
  const desktop = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
  const mobile = await browser.newContext({ baseURL, serviceWorkers: 'block', viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  try {
    const one = await desktop.newPage();
    const two = await mobile.newPage();
    for (const [page, name] of [[one, 'Capitã Astra'], [two, 'Comandante Luna']] as const) {
      await page.goto('/online');
      await page.getByLabel('Nome de jogador').fill(name);
      await page.getByText('Sol de Astra', { exact: true }).click();
      await page.getByRole('button', { name: 'Salvar perfil' }).click();
      await expect(page.getByLabel('Seu perfil online')).toContainText(name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth + 1));
    }
    const profile = await two.getByLabel('Seu perfil online').innerText();
    const target = profile.match(/#([0-9]{6})/)![1];
    await one.getByLabel('Código do amigo').fill(target);
    await one.getByRole('button', { name: 'Buscar', exact: true }).click();
    await one.getByRole('button', { name: 'Convidar', exact: true }).click();
    await two.getByRole('button', { name: 'Aceitar convite' }).click();
    await one.getByRole('button', { name: 'Kai', exact: true }).click();
    await two.getByRole('button', { name: 'Luna', exact: true }).click();
    await expect(one.getByRole('img', { name: 'Arena dos dois heróis' })).toBeVisible();
    await expect(two.getByRole('img', { name: 'Arena dos dois heróis' })).toBeVisible();
    await two.reload();
    await expect(two.getByRole('img', { name: 'Arena dos dois heróis' })).toBeVisible();
    await expect(two.getByLabel('Duelo privado')).toContainText(`#${target}`);
    const ended = async () => (await Promise.all([one, two].map((p) =>
      p.getByRole('heading', { name: /Vitória|Derrota|Empate/ }).count()))).some(Boolean);
    for (let turn = 0; turn < 20; turn++) {
      if (await ended()) break;
      await expect.poll(async () => (await Promise.all([one, two].map((p) => p
        .getByRole('heading', { name: /Seu turno|Vitória|Derrota|Empate/ }).count()))).some(Boolean),
        { timeout: 12_000, message: `Turno ${turn + 1} deve sincronizar nos dois navegadores` }).toBe(true);
      if (await ended()) break;
      const active = await one.getByRole('heading', { name: 'Seu turno' }).count() ? one : two;
      await active.getByRole('slider', { name: /Força/ }).fill(turn < 2 ? '30' : '75');
      await active.getByRole('button', { name: 'Disparar', exact: true }).click();
      await expect(active.getByRole('heading', { name: 'Seu turno' })).toHaveCount(0);
    }
    for (const page of [one, two]) {
      await expect(page.getByRole('heading', { name: /Vitória|Derrota|Empate/ })).toBeVisible();
      await expect(page.getByText(/Recompensa: \d+ créditos/)).toBeVisible();
      const receipt = () => page.evaluate(() => {
        const {state} = JSON.parse(localStorage.getItem('astra-artillery-save')!);
        return { currency: state.currency, rewards: state.onlineDuelRewards, campaign: state.completedLevels };
      });
      const before = await receipt();
      expect(Object.keys(before.rewards)).toHaveLength(1);
      expect(before.campaign).toEqual({});
      await page.reload();
      await page.getByText('Partidas anteriores').click();
      await page.getByRole('button', { name: /Ver resultado contra/ }).click();
      await expect(page.getByText(/Recompensa: \d+ créditos/)).toBeVisible();
      expect(await receipt()).toEqual(before);
    }
    await one.getByRole('button', { name: 'Pedir revanche' }).click();
    await expect(one.getByText(/Aguardando a confirmação/)).toBeVisible();
    await expect(one.getByRole('heading', { name: 'Escolha seu herói' })).toHaveCount(0);
    await two.reload();
    await expect(two.getByRole('button', { name: 'Confirmar revanche' })).toBeVisible();
    await expect(two.getByRole('heading', { name: 'Escolha seu herói' })).toHaveCount(0);
    await two.getByRole('button', { name: 'Confirmar revanche' }).click();
    await one.getByRole('button', { name: 'Bolt', exact: true }).click();
    await two.getByRole('button', { name: 'Nova', exact: true }).click();
    await expect(one.getByText('Nova', { exact: true })).toBeVisible();
    await expect(two.getByText('Bolt', { exact: true })).toBeVisible();
    await two.reload();
    await expect(two.getByRole('img', { name: 'Arena dos dois heróis' })).toBeVisible();
    await two.getByRole('button', { name: 'Sair do duelo' }).click();
    await two.getByRole('button', { name: 'Confirmar saída' }).click();
    await expect(two.getByRole('heading', { name: 'Derrota' })).toBeVisible();
    await two.getByRole('button', { name: 'Voltar ao lobby' }).click();
    await two.getByText('Partidas anteriores').click();
    await expect(two.getByText('1 / 2', { exact: true })).toBeVisible();
    await two.getByRole('button', { name: 'Próximo' }).click();
    await two.getByRole('button', { name: /Ver resultado contra/ }).click();
    await expect(two.getByText(/Recompensa: \d+ créditos/)).toBeVisible();
    expect(await two.evaluate(() => {
      const { state } = JSON.parse(localStorage.getItem('astra-artillery-save')!);
      return [Object.keys(state.onlineDuelRewards).length, state.completedLevels];
    })).toEqual([1, {}]);
    await two.goto('/profile');
    await expect(two.getByRole('link', { name: new RegExp(`Comandante Luna · #${target}`) })).toBeVisible();
  } finally {
    await desktop.close();
    await mobile.close();
  }
});
