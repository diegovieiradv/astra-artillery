import { test } from './known-pilot';
import { expect, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

const expectReady = expect.configure({ timeout: 25000 });

async function configureCanvasBrowser(page: Page) {
  // Verify that a browser without WebGL still reaches the playable arena.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const addListener = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(addListener, window, [type, ...args]);
    } as typeof window.addEventListener;
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      if (/webgl/i.test(name)) return null;
      return Reflect.apply(getContext, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
}

test('Abertura → trocar herói → mapa ilustrado → batalha Canvas', async ({ page }) => {
  test.setTimeout(120000);
  await configureCanvasBrowser(page);
  await page.goto('/');
  await expectReady(page.getByRole('heading', { name: 'Astra Artillery' })).toBeAttached();
  await page.getByRole('link', { name: 'Jogar' }).click();
  await expectReady(page.getByRole('listbox')).toBeVisible();
  await expectReady(page.getByRole('option')).toHaveCount(10);
  await expectReady(page.getByRole('img', { name: 'Ilustração de Kai' })).toBeVisible();
  const kaiCard = page.getByRole('option', { name: 'Personagem Kai' });
  await expectReady(kaiCard.getByText('Kai', { exact: true })).toBeVisible();
  await expectReady(kaiCard.getByText('Tiro Focado', { exact: true })).toBeVisible();

  await page.getByRole('option', { name: 'Personagem Luna' }).click();
  await expectReady(page.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible();
  await expectReady(page.getByRole('img', { name: 'Ilustração de Luna' })).toBeVisible();
  await expectReady(page.getByText('Olho de Águia')).toBeVisible();
  await page.getByRole('option', { name: 'Personagem Luna' }).press('ArrowRight');
  await expectReady(page.getByRole('option', { name: 'Personagem Torn' })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  await expectReady(page.getByRole('heading', { name: 'Mapa de Astra' })).toBeVisible();
  await expectReady(page.getByText('Torn', { exact: true })).toBeVisible();
  await page.reload();
  await expectReady(page.getByText('Torn', { exact: true })).toBeVisible();
  await expectReady(page.getByRole('button', { name: /^Nível 2:/ })).toBeDisabled();

  await page.getByRole('button', { name: /^Nível 1:/ }).click();
  await page.getByRole('button', { name: 'Pular diálogo' }).click();
  await expectReady(page).toHaveURL(/\/game$/);
  await expectReady(page.getByRole('application', { name: 'Area de jogo' })).toHaveAttribute('data-battle-ready', 'true');
  const canvas = page.locator('#game-container canvas');
  await expect(canvas).toBeVisible({ timeout: 30000 });
  await expectReady(page.getByRole('progressbar', { name: 'Preparando a arena' })).toHaveCount(0, { timeout: 30000 });
  await expectReady(page.getByRole('application', { name: 'Area de jogo' })).toHaveAttribute('data-art-state', 'ready');
  await expectReady(page.getByRole('heading', { name: 'A arena não abriu' })).toHaveCount(0);
});

test('Seleção de herói cabe na tela estreita', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 850 });
  await page.goto('/characters');
  await page.getByRole('option', { name: 'Personagem Luna' }).click();
  await expectReady(page.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible();
  await expectReady(page.getByRole('img', { name: 'Ilustração de Luna' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test('Carregamento no tablet exibe o progresso e abre a seleção', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.route('**/character-select/compact/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar' }).click();
  await expectReady(page.getByRole('progressbar', { name: 'Carregando heróis' })).toBeVisible();
  await expectReady(page.getByRole('listbox')).toBeVisible();
  await expectReady(page.getByRole('progressbar')).toHaveCount(0);
});

test('Jogar fica entre o slogan e a faixa de heróis em todos os formatos', async ({ page }) => {
  await page.goto('/');
  await expectReady(page.getByRole('link', { name: 'Jogar' })).toBeVisible();
  for (const [width, height] of [[1366, 900], [820, 1180], [412, 846], [320, 720], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const cover = await page.locator('[data-cover-frame]').boundingBox();
    const play = await page.getByRole('link', { name: 'Jogar' }).boundingBox();
    expect(cover && play, `${width} × ${height}`).toBeTruthy();
    if (!cover || !play) throw new Error('Abertura sem capa ou botão');
    expect((play.y - cover.y) / cover.height).toBeGreaterThan(0.70);
    expect((play.y + play.height - cover.y) / cover.height).toBeLessThan(0.88);
  }
});


test('Arte danificada não impede o início da batalha', async ({ page }) => {
  test.setTimeout(120000);
  await configureCanvasBrowser(page);
  await page.route(/\/maps\/arena_1_bg\.svg\?art=5$/, route =>
    route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg><bad xml></svg>' }));
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar' }).click();
  await page.getByRole('option', { name: 'Personagem Luna' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  await page.getByRole('button', { name: /^Nível 1:/ }).click();
  await page.getByRole('button', { name: 'Pular diálogo' }).click();
  const battle = page.getByRole('application', { name: 'Area de jogo' });
  await expectReady(battle).toHaveAttribute('data-art-state', 'fallback');
  await expectReady(battle).toHaveAttribute('data-battle-ready', 'true');
  await expectReady(page.locator('#game-container canvas')).toBeVisible();
  await expectReady(page.getByRole('heading', { name: 'A arena não abriu' })).toHaveCount(0);
});
