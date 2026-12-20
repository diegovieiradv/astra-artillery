import { expect as defaultExpect, test, type Page } from '@playwright/test';

const expect = defaultExpect.configure({ timeout: 35_000 });

const screens = [
  { label: 'computador', width: 1360, height: 860, touch: false },
  { label: 'tablet', width: 1180, height: 820, touch: true },
  { label: 'celular', width: 844, height: 390, touch: true },
  { label: 'celular compacto', width: 568, height: 320, touch: true },
];

async function noPageScroll(page: Page) {
  const dimensions = await page.evaluate(() => {
    const root = document.scrollingElement!;
    return { height: root.scrollHeight - root.clientHeight, width: root.scrollWidth - root.clientWidth };
  });
  expect(dimensions.height).toBeLessThanOrEqual(1);
  expect(dimensions.width).toBeLessThanOrEqual(1);
}

for (const device of screens) {
  test(`campanha cabe na tela de ${device.label}`, async ({ browser, baseURL }) => {
    test.setTimeout(140_000);
    const ctx = await browser.newContext({
      baseURL, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce',
      viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch,
    });
    try {
      const page = await ctx.newPage();
      page.setDefaultTimeout(35_000);
      await page.addInitScript((declineFullscreen) => {
        if (declineFullscreen) {
          HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error('Fullscreen disabled for this test'));
        }
        Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
        const add = window.addEventListener.bind(window);
        window.addEventListener = function (type: string, ...args: unknown[]) {
          if (!type.startsWith('gamepad')) Reflect.apply(add, window, [type, ...args]);
        } as typeof window.addEventListener;
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
          if (/webgl/i.test(name)) return null;
          return Reflect.apply(get, this, [name, ...args]) as ReturnType<HTMLCanvasElement['getContext']>;
        } as typeof window.HTMLCanvasElement.prototype.getContext;
      }, device.label === 'celular compacto');
      const tapOrClick = (target: ReturnType<Page['getByRole']>) => device.touch ? target.tap() : target.click();
      await page.goto('/characters');
      const roster = page.getByRole('listbox', { name: 'Selecionar personagem' });
      await expect(roster.getByRole('option')).toHaveCount(10);
      for (const card of await roster.getByRole('option').all()) await expect(card).toBeInViewport({ ratio: .95 });
      await tapOrClick(roster.getByRole('option', { name: 'Personagem Luna' }));
      await expect(page.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible();
      const confirm = page.getByRole('button', { name: 'Confirmar herói' });
      await expect(confirm).toBeInViewport({ ratio: 1 });
      await noPageScroll(page);
      await tapOrClick(confirm);
      await expect(page.getByRole('heading', { name: 'Mapa de Astra' })).toBeVisible();
      await expect(page.getByRole('img', { name: 'Mapa ilustrado de Astra' })).toBeInViewport({ ratio: .97 });
      const stage = page.getByRole('button', { name: /^Nível 1:/ });
      await expect(stage).toBeInViewport({ ratio: 1 });
      await noPageScroll(page);
      const card = page.getByRole('region', { name: 'Ficha da fase' });
      await expect(card).toContainText('Derrotar o rival');
      await expect(card).toContainText('150 Créditos Astra');
      const entry = card.getByRole('button', { name: 'Entrar na fase' });
      await expect(entry).toBeInViewport({ ratio: 1 });
      await tapOrClick(entry);
      await tapOrClick(page.getByRole('button', { name: 'Pular diálogo' }));
      const arena = page.getByRole('application', { name: 'Area de jogo' });
      await expect(arena).toHaveAttribute('data-battle-ready', 'true', { timeout: 45_000 });
      const fullscreenDenied = device.label === 'celular compacto';
      await expect(page.getByRole('button', { name: fullscreenDenied ? 'Tela cheia' : 'Sair da tela cheia', exact: true })).toBeVisible();
      const coversViewport = await arena.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        return bounds.top <= 1 && bounds.left <= 1 && bounds.bottom >= window.innerHeight - 1 && bounds.right >= window.innerWidth - 1;
      });
      expect(coversViewport).toBe(true);
      await noPageScroll(page);
      if (device.touch) {
        const controls = page.getByRole('group', { name: 'Controles do jogo' });
        await expect(controls.getByRole('button')).toHaveCount(6);
        await controls.getByRole('button', { name: 'Carregar e disparar' }).tap({ timeout: 5000 });
      }
      if (!fullscreenDenied) {
        await tapOrClick(page.getByRole('button', { name: 'Sair da tela cheia' }));
        await expect(page.getByRole('button', { name: 'Tela cheia', exact: true })).toBeVisible();
        await noPageScroll(page);
      }
    } finally {
      await ctx.close();
    }
  });
}
