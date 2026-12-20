import { test, expect, type Page } from '@playwright/test';

async function arenaReady(page: Page) {
  await expect(page.getByRole('application', { name: 'Area de jogo' }))
    .toHaveAttribute('data-battle-ready', 'true', { timeout: 60_000 });
}

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      if (/webgl/i.test(name)) return null;
      return Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const addListener = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(addListener, window, [type, ...args]);
    } as typeof window.addEventListener;
  });
});

test('desafio diário abre a arena mostrada e preserva a configuração no recarregamento', async ({ page }) => {
  await page.goto('/daily');
  await page.getByRole('button', { name: 'Jogar desafio' }).click();
  await expect(page).toHaveURL(/mode=daily/, { timeout: 25_000 });
  await arenaReady(page);
  await page.reload();
  await arenaReady(page);
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-mode-battle')!));
  expect(saved.mode.kind).toBe('daily');
  expect(saved.levelId).toMatch(/^arena_/);
});

test('sandbox carrega vento extremo à esquerda, projétil e opções escolhidas', async ({ page }) => {
  await page.goto('/sandbox');
  await page.getByRole('button', { name: 'Extremo', exact: true }).click();
  await page.getByRole('button', { name: /Esquerda/ }).first().click();
  await page.getByRole('button', { name: 'Saltitante', exact: true }).click();
  await page.getByLabel('Mostrar prévia da trajetória').uncheck();
  await page.getByRole('button', { name: 'Iniciar Sandbox' }).click();
  await expect(page).toHaveURL(/mode=sandbox/, { timeout: 25_000 });
  await arenaReady(page);
  await expect(page.getByRole('region', { name: 'Painel de disparo' })).toContainText('← 5,0');
  const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('astra-mode-battle')!));
  expect(saved.mode).toEqual({ kind: 'sandbox', wind: -5, projectile: 'bounce_shot', trajectory: false });
});

test('torneio de oito abre o confronto e conserva a chave ao voltar', async ({ page }) => {
  await page.goto('/tournament');
  await page.getByRole('button', { name: '8 personagens' }).click();
  await page.getByRole('button', { name: 'Montar chave' }).click();
  await expect(page.getByText('Quartas de final')).toBeVisible();
  await page.getByRole('button', { name: 'Jogar confronto' }).click();
  await expect(page).toHaveURL(/mode=tournament/, { timeout: 25_000 });
  await arenaReady(page);
  await page.goto('/tournament');
  await expect(page.getByText('Quartas de final')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jogar confronto' })).toHaveCount(1);
});

test('treino de projéteis termina com tiros reais e não libera fases da campanha', async ({ page }) => {
  await page.goto('/training');
  await page.getByRole('button', { name: /Tipos de Projetil/ }).click();
  await page.getByRole('button', { name: 'Iniciar treino' }).click();
  await expect(page).toHaveURL(/mode=training/, { timeout: 25_000 });
  await arenaReady(page);
  // Phaser slows the visible projectile to 60% of simulated time; wait for impact and reset.
  for (let i = 0; i < 3 && !(await page.getByRole('heading', { name: 'Vitória!' }).isVisible()); i++) {
    await page.keyboard.down('Space');
    await page.waitForTimeout(120);
    await page.keyboard.up('Space');
    await page.waitForTimeout(6_500);
  }
  await expect(page.getByText('Exercício concluído: Tipos de Projetil.')).toBeVisible({ timeout: 15_000 });
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('astra-artillery-save')!));
  expect(save.state.completedLevels).toEqual({});
  expect(save.state.training.completedModes).toContain('projectile_types');
  await page.getByRole('button', { name: /Voltar: Treinamento/ }).click();
  await expect(page).toHaveURL(/training$/, { timeout: 25_000 });
});

test('missões retroativas registram a campanha e a recompensa é resgatável só uma vez', async ({ page }) => {
  // Start from a fixture with one previously completed campaign stage.
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) localStorage.setItem('astra-artillery-save', JSON.stringify({
      version: 2, state: { completedLevels: { arena_1: { stars: 3, bestTurns: 3, bestDamage: 130 } }, currency: 50 },
    }));
  });
  await page.goto('/missions');
  const firstBattle = page.getByRole('button', { name: /Primeiro Disparo/i }).first();
  await firstBattle.click();
  await page.getByRole('button', { name: 'Resgatar recompensa' }).click();
  await firstBattle.click();
  await expect(page.getByRole('button', { name: 'Resgatar recompensa' })).toHaveCount(0);
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('astra-artillery-save')!));
  expect(save.state.currency).toBe(150);
  expect(save.state.missions.story_first_battle.claimed).toBe(true);
});
