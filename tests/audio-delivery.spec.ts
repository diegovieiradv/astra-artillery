import { expect, test } from '@playwright/test';
import { useCanvasBrowser } from './canvas-browser';
import { LEVELS } from '../src/game/data/levels';
import { arenaMusicUrl } from '../src/hooks/useArenaMusic';

test.use({ serviceWorkers: 'block' });

const heroes = ['kai', 'luna', 'torn', 'zephyr', 'pyra', 'bolt', 'mira', 'rook', 'nova', 'drax'];
const bossIds = ['verdant_guardian', 'crystal_titan', 'frost_wyrm', 'magma_lord', 'storm_sovereign', 'void_archon'];

test('browser decodes all 31 scores and all 26 spoken intros from the game origin', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const tracks = ['menu', ...LEVELS.map(({ arenaId }) => arenaId)].map((venue) => ({
    path: arenaMusicUrl(venue)!,
    channels: 2,
    min: 24,
    max: 43,
  }));
  const voices = [...heroes.flatMap((id) => [id, `${id}-rival`]), ...bossIds].map((id) => ({
    path: `/audio/voices/${id}.mp3?voice=3`,
    channels: 1,
    min: .60,
    max: 4.50,
  }));
  expect(new Set(tracks.map(({ path }) => path)).size).toBe(31);

  const results = await page.evaluate(async (files) => {
    const decoder = new OfflineAudioContext(2, 64, 32_000);
    const results = [];
    for (let offset = 0; offset < files.length; offset += 6) {
      results.push(...await Promise.all(files.slice(offset, offset + 6).map(async (file) => {
        const response = await fetch(file.path);
        if (!response.ok) return { issue: `${file.path}: HTTP ${response.status}`, stamp: '' };
        const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
        if (buffer.numberOfChannels !== file.channels || buffer.duration < file.min || buffer.duration > file.max) {
          return { issue: `${file.path}: ${buffer.numberOfChannels} canais, ${buffer.duration}s`, stamp: '' };
        }
        const samples = buffer.getChannelData(0);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        const stamp = `${buffer.length}:${[.13, .21, .39, .53, .74, .89].map((fraction) => samples[Math.floor(fraction * samples.length)]).join(':')}`;
        return { issue: peak >= .999 || peak < .025 ? `${file.path}: pico ${peak}` : '', stamp };
      })));
    }
    return results;
  }, [...tracks, ...voices]);
  expect(results.map(({ issue }) => issue).filter(Boolean)).toEqual([]);
  expect(new Set(results.slice(0, tracks.length).map(({ stamp }) => stamp)).size).toBe(31);
});

test('a abertura e a campanha começam a tocar a trilha e a fala do herói', async ({ page }) => {
  test.setTimeout(80_000);
  await useCanvasBrowser(page);
  await page.addInitScript(() => {
    const decoded: number[] = [];
    Object.assign(window, { __astraAudioStarts: decoded });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<typeof start>) {
      if (this.buffer) decoded.push(this.buffer.duration);
      return start.apply(this, args);
    };
  });
  const menu = page.waitForResponse(/\/audio\/music\/menu\.mp3\?music=2$/);
  await page.goto('/');
  await page.getByLabel('Nome de jogador').fill('Piloto de áudio');
  await page.getByText('Raio Boreal', { exact: true }).click(); // A real click unlocks audio.
  await page.getByRole('button', { name: 'Salvar perfil' }).click();
  expect((await menu).ok()).toBe(true);
  const played = () => page.evaluate(() => (window as Window & { __astraAudioStarts?: number[] }).__astraAudioStarts ?? []);
  await expect.poll(async () => (await played()).filter((value) => value > 24).length).toBeGreaterThanOrEqual(1);
  await page.getByRole('link', { name: /^jogar$/i }).click();
  await page.getByRole('option', { name: 'Personagem Luna' }).click();
  await page.getByRole('button', { name: 'Confirmar herói' }).click();
  const arena = page.waitForResponse(/\/audio\/music\/arena_1\.mp3\?music=2$/);
  const heroVoice = page.waitForResponse(/\/audio\/voices\/luna\.mp3\?voice=3$/);
  await page.getByRole('button', { name: /^Nível 1:/ }).first().click();
  await page.getByRole('button', { name: 'Pular diálogo' }).click();
  expect((await arena).ok()).toBe(true);
  expect((await heroVoice).ok()).toBe(true);
  await expect.poll(async () => (await played()).filter((value) => value > 24).length, { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
  await expect.poll(async () => (await played()).some((value) => value > 1 && value < 4.5), { timeout: 30_000 }).toBe(true);
});
