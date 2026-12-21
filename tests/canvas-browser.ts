import type { Page } from '@playwright/test';

/** Use the real Canvas renderer where the CI browser has no stable GPU. */
export async function useCanvasBrowser(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getGamepads', { value: () => [] });
    const addListener = window.addEventListener.bind(window);
    window.addEventListener = function (type: string, ...args: unknown[]) {
      if (!type.startsWith('gamepad')) Reflect.apply(addListener, window, [type, ...args]);
    } as typeof window.addEventListener;
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      return /webgl/i.test(name) ? null : Reflect.apply(getContext, this, [name, ...args]);
    } as typeof getContext;
  });
}
