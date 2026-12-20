import { readFileSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { LEVELS } from '@/game/data/levels';
import { getArena } from '@/game/maps/arenas';
import heroes from './intros.json';
import bosses from './bossIntros.json';

describe('Arte e áudio da campanha', () => {
  test('As 30 fases do mapa têm cenário SVG legível pelo navegador', () => {
    expect(new Set(LEVELS.map(({ arenaId }) => arenaId)).size).toBe(30);
    for (const { arenaId } of LEVELS) {
      const raw = readFileSync(`public/maps/${arenaId}_bg.svg`, 'utf8');
      const svg = new DOMParser().parseFromString(raw, 'image/svg+xml');
      expect(svg.querySelector('parsererror'), arenaId).toBeNull();
      expect(svg.documentElement.localName, arenaId).toBe('svg');
      expect(svg.querySelector('[data-solid-ground]')?.getAttribute('y'), arenaId)
        .toBe(String(Math.min(getArena(arenaId).groundY, 940)));
    }
  });

  test('Heróis, rivais e todos os chefes têm fala e arquivo de voz', () => {
    expect(Object.keys(heroes)).toHaveLength(10);
    expect(Object.keys(bosses)).toHaveLength(6);
    const ids = [...Object.keys(heroes), ...Object.keys(heroes).map(id => `${id}-rival`), ...Object.keys(bosses)];
    expect(new Set(ids).size).toBe(26);
    for (const id of ids) expect(statSync(`public/audio/voices/${id}.mp3`).size, id).toBeGreaterThan(1024);
    for (const level of LEVELS.filter(({ isBoss }) => isBoss)) {
      expect(bosses).toHaveProperty(level.bossConfig!.id);
    }
  });
});
