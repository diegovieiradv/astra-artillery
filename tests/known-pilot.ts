import { test as base } from '@playwright/test';

export const test = base.extend<{ knownPilot: void }>({
  knownPilot: [async ({ page }, use) => {
    await page.addInitScript(() => {
      const key = 'astra-player-identity-v1';
      if (!localStorage.getItem(key)) {
        localStorage.setItem(key, JSON.stringify({ name: 'Piloto de teste', emblem: 'sun' }));
      }
    });
    await use();
  }, { auto: true }],
});
