import { test, expect as baseExpect } from '@playwright/test';

const expect = baseExpect.configure({ timeout: 25_000 });

test.use({ serviceWorkers: 'block', hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

test('Dragão de Gelo marca a arena, dá um turno inteiro e respeita a esquiva por toque', async ({ page }) => {
  test.setTimeout(150_000);
  page.on('pageerror', error => console.error('Battle error:', error));
  await page.addInitScript(() => {
    if (!localStorage.getItem('astra-artillery-save')) {
      // Expose the campaign stage without replaying the fourteen preceding battles.
      localStorage.setItem('astra-artillery-save', JSON.stringify({
        version: 2,
        state: { selectedCharacterId: 'kai', unlockedLevels: ['arena_1', 'boss_3'] },
      }));
    }
    HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Use viewport rotation for this test'));
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const add = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(add, window, [type, ...args]);
    } as typeof window.addEventListener;
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      return /webgl/i.test(name) ? null : Reflect.apply(get, this, [name, ...args]);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

  await page.goto('/map');
  await page.bringToFront();
  await page.getByRole('button', { name: 'Picos Gelados' }).tap();
  const card = page.getByRole('region', { name: 'Ficha da fase' });
  await expect(card).toContainText('Dragão de Gelo Eterno');
  await card.getByRole('button', { name: 'Entrar na fase' }).tap();
  const skip = page.getByRole('button', { name: 'Pular diálogo' });
  await expect.poll(async () => (await skip.isVisible()) || page.url().endsWith('/game')).toBe(true);
  if (await skip.isVisible()) await skip.tap();

  // Next's floating development badge overlaps the left-hand touch controls.
  // It never ships in production; remove only that developer portal from the test.
  await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
  const arena = page.getByRole('application', { name: 'Area de jogo' });
  await expect(arena).toHaveAttribute('data-battle-ready', 'true', { timeout: 45_000 });
  const hud = page.getByRole('region', { name: 'Painel de disparo' });
  const life = page.getByRole('progressbar', { name: 'Sua vida: Kai' });
  const previous = await life.getAttribute('aria-valuenow');
  const notice = page.getByRole('complementary', { name: 'Golpe do chefe' });
  const touch = await page.context().newCDPSession(page);
  async function hold(name: string, timeMs: number) {
    const button = page.getByRole('button', { name });
    await expect(button).toBeInViewport();
    await button.tap({ trial: true });
    const rect = (await button.boundingBox())!;
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) }],
    });
    await page.waitForTimeout(timeMs);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await expect(hud).toContainText('Turno 1 · Você');
  await expect(notice).toHaveCount(0);
  await hold('Carregar e disparar', 250);
  await expect(page.getByTestId('last-shot-power')).not.toHaveText('—');
  await expect(notice).toContainText('Sopro Glacial', { timeout: 45_000 });
  await expect(notice).toContainText('ZONA DE GELO');
  await expect(notice).toHaveAttribute('data-state', 'warning');
  await expect(notice).toBeInViewport({ ratio: 1 });
  await expect(hud).toContainText('Turno 2 · Você');
  await expect(life).toHaveAttribute('aria-valuenow', previous!);
  await page.screenshot({ path: 'test-results/ice-warning-landscape.png' });
  await hold('Mover para direita', 1550);
  await expect(notice).toHaveAttribute('data-state', 'warning');
  await expect(life).toHaveAttribute('aria-valuenow', previous!);
  await hold('Carregar e disparar', 250);
  await expect(notice).toContainText('Você escapou da zona de impacto.');
  await expect(life).toHaveAttribute('aria-valuenow', previous!);
  await expect(hud).toContainText('Turno 3 · Você');
});
