import { test, expect, type Page } from '@playwright/test';

async function seedBattle(page: Page, arenaId = 'arena_1') {
  await page.addInitScript((levelId) => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const addListener = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(addListener, window, [type, ...args]);
    } as typeof window.addEventListener;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      if (/webgl/i.test(name)) return null;
      return Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
    sessionStorage.setItem('astra-current-battle', JSON.stringify({
      levelId, playerId: 'luna', cpuId: 'kai',
    }));
  }, arenaId);
}

const devices = [
  { name: 'computador', viewport: { width: 1360, height: 860 }, hasTouch: false },
  { name: 'tablet deitado', viewport: { width: 1180, height: 820 }, hasTouch: true },
  { name: 'celular deitado', viewport: { width: 844, height: 390 }, hasTouch: true },
];

for (const { name, ...device } of devices) {
  test(`HUD: saúde e clima não se sobrepõem no ${name}`, async ({ browser, baseURL }) => {
    test.setTimeout(120000);
    const ctx = await browser.newContext({ ...device, baseURL, locale: 'pt-BR', serviceWorkers: 'block' });
    try {
      const page = await ctx.newPage();
      page.setDefaultTimeout(50_000);
      await seedBattle(page);
      await page.goto('/game');
      const health = page.getByRole('region', { name: 'Vida na batalha' });
      const weather = page.getByTestId('arena-weather-row');
      const rival = health.getByRole('progressbar', { name: /Vida do rival/ });
      await expect(rival).toBeVisible({ timeout: 50_000 });
      await expect(weather).toBeVisible();
      const h = await health.boundingBox();
      const w = await weather.boundingBox();
      expect(h && w).toBeTruthy();
      if (!h || !w) throw Error('HUD invisível');
      expect(h.y).toBeGreaterThanOrEqual(w.y + w.height);
      expect(h.x + h.width).toBeLessThanOrEqual(device.viewport.width);
      expect(await health.getByRole('progressbar').count()).toBe(2);
    } finally {
      await ctx.close();
    }
  });
}

for (const viewport of [{ width: 844, height: 390 }, { width: 568, height: 320 }]) {
  test(`tela cheia mantém controle por toque no celular ${viewport.width}×${viewport.height}`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({
      viewport, hasTouch: true, isMobile: true, baseURL, locale: 'pt-BR', serviceWorkers: 'block',
    });
    try {
      const page = await ctx.newPage();
      await seedBattle(page);
      await page.goto('/game');
      await expect(page.getByRole('application', { name: 'Area de jogo' }))
        .toHaveAttribute('data-battle-ready', 'true', { timeout: 45_000 });
      const controls = page.getByRole('group', { name: 'Controles do jogo' });
      const fire = controls.getByRole('button', { name: 'Carregar e disparar' });
      const left = controls.getByRole('button', { name: 'Mover para esquerda' });
      await expect(fire).toBeVisible();
      await page.getByRole('button', { name: 'Tela cheia', exact: true }).tap();
      await expect(page.getByRole('button', { name: 'Sair da tela cheia' })).toBeVisible();
      expect(await controls.evaluate(node => document.fullscreenElement?.contains(node))).toBe(true);
      await expect(controls.getByRole('button')).toHaveCount(6);
      for (const control of [left, fire]) {
        await control.evaluate(node => {
          node.addEventListener('pointerdown', event => {
            node.setAttribute('data-touch-type', (event as PointerEvent).pointerType);
          }, { once: true });
        });
        await control.tap({ timeout: 5000 });
        await expect(control).toHaveAttribute('data-touch-type', 'touch');
      }
      await page.getByRole('button', { name: 'Sair da tela cheia' }).tap();
      await expect(page.getByRole('button', { name: 'Tela cheia', exact: true })).toBeVisible();
      await expect(fire).toBeVisible();
      await fire.tap({ trial: true, timeout: 5000 });
    } finally {
      await ctx.close();
    }
  });
}

test('a atmosfera muda por fase e respeita a preferência por menos movimento', async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({
    baseURL, viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true,
    locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'no-preference',
  });
  try {
    for (const [id, motif] of [['arena_1', 'birds'], ['arena_12', 'snow'], ['boss_4', 'embers']]) {
      const page = await ctx.newPage();
      try {
        await seedBattle(page, id);
        await page.goto('/game');
        const layer = page.getByTestId('arena-ambience');
        await expect(layer).toBeVisible({ timeout: 45_000 });
        await expect(layer).toHaveAttribute('data-motif', motif);
        await expect(layer).toHaveCSS('pointer-events', 'none');
        const svg = await layer.elementHandle();
        expect(svg).not.toBeNull();
        await page.waitForFunction(node => node?.getAnimations({ subtree: true }).some(
          effect => effect.playState === 'running' && Number(effect.currentTime) > 20
        ), svg, { timeout: 5000 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(layer).toBeHidden();
      } finally {
        await page.close();
      }
    }
  } finally {
    await ctx.close();
  }
});

test('modo foto não cobre controles e deixa o jogador restaurar o HUD', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const ctx = await browser.newContext({
    baseURL, viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true,
    locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  try {
    const page = await ctx.newPage();
    await seedBattle(page);
    await page.goto('/game');
    const photo = page.getByRole('button', { name: 'Ativar modo foto' });
    const health = page.getByRole('region', { name: 'Vida na batalha' });
    const controls = page.getByRole('group', { name: 'Controles do jogo' });
    await expect(health).toBeVisible({ timeout: 45_000 });
    for (const control of await controls.getByRole('button').all()) {
      await control.tap({ trial: true, timeout: 5000 });
    }
    await photo.tap();
    await expect(page.getByRole('button', { name: 'Desativar modo foto' })).toHaveAttribute('aria-pressed', 'true');
    await expect(health).toBeHidden();
    await expect(controls).toBeHidden();
    await page.getByRole('button', { name: 'Desativar modo foto' }).tap();
    await expect(health).toBeVisible();
    await expect(controls).toBeVisible();
  } finally {
    await ctx.close();
  }
});

test('campanha mostra o adversário original da primeira fase, o retrato do chefe e mantém o HUD', async ({ page }) => {
  test.setTimeout(95_000);
  const cases = [
    ['arena_1', 'Broto Batedor', 'enemy_sprout_1'],
    ['boss_1', 'Verdant Guardian', 'boss_verdant_guardian'],
  ];
  for (const [levelId, rival, art] of cases) {
    // New page avoids accumulating earlier session seeds on the same navigation.
    const arena = await page.context().newPage();
    try {
      await seedBattle(arena, levelId);
      await arena.goto('/game');
      await expect(arena.getByRole('progressbar', { name: `Vida do rival: ${rival}` })).toBeVisible({ timeout: 45_000 });
      const portrait = arena.locator(`aside[role="status"] img[src*="/${art}.webp"]`);
      await expect(portrait).toBeVisible({ timeout: 15_000 });
      await expect.poll(() => portrait.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth === 256)).toBe(true);
    } finally {
      await arena.close();
    }
  }
});

test('painel da mira no celular atualiza ângulo e força e marca somente o último disparo', async ({ browser, baseURL }) => {
  test.setTimeout(110_000);
  const context = await browser.newContext({
    baseURL, viewport: { width: 568, height: 320 }, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await seedBattle(page);
    await page.goto('/game');
    const panel = page.getByRole('region', { name: 'Painel de disparo' });
    await expect(page.getByRole("application", { name: "Area de jogo" })).toHaveAttribute("data-battle-ready", "true", { timeout: 50_000 });
    await expect(panel).toBeVisible({ timeout: 55_000 });
    await expect(panel.getByText('Vento', { exact: true })).toHaveCount(1);
    await expect(page.getByTestId('arena-weather-row').getByText('Vento', { exact: true })).toHaveCount(0);
    await expect(panel.getByTestId('last-shot-power')).toHaveText('—');
    const angle = await panel.getByTestId('shot-angle').innerText();
    await page.keyboard.down('ArrowUp');
    await expect(panel.getByTestId('shot-angle')).not.toHaveText(angle);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.down('Space');
    await expect.poll(async () => parseInt(await panel.getByTestId('shot-power').innerText(), 10)).toBeGreaterThan(50);
    const controls = page.getByRole('group', { name: 'Controles do jogo' });
    const left = await controls.getByRole('button', { name: 'Mover para direita' }).boundingBox();
    const right = await controls.getByRole('button', { name: 'Aumentar ângulo' }).boundingBox();
    const aim = await panel.boundingBox();
    expect(left && right && aim).toBeTruthy();
    if (left && right && aim) {
      expect(aim.x).toBeGreaterThanOrEqual(left.x + left.width);
      expect(aim.x + aim.width).toBeLessThanOrEqual(right.x);
    }
    await page.keyboard.up('Space');
    await expect(panel.getByTestId('last-shot-power')).not.toHaveText('—');
    const firedPower = await panel.getByTestId('last-shot-power').innerText();
    await expect(panel.getByTestId('shot-power')).toHaveText(firedPower);
    await expect(panel.getByText(/Turno .* Rival/)).toBeVisible({ timeout: 20_000 });
    await expect(panel.getByTestId('last-shot-power')).toHaveText(firedPower);
  } finally {
    await context.close();
  }
});
