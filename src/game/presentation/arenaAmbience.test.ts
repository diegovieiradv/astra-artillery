import { describe, expect, it } from 'vitest';
import { ARENAS } from '../maps/arenas';
import { getArenaAmbience } from './arenaAmbience';

describe('atmosfera das arenas', () => {
  it('dá às 24 fases e aos seis chefes uma combinação visual própria', () => {
    const recipes = Object.values(ARENAS).map(({ id }) => {
      const scene = getArenaAmbience(id);
      expect(scene, id).not.toBeNull();
      if (!scene) throw new Error(id);
      const { seed, ...recipe } = scene;
      expect(seed).toBeGreaterThan(0);
      expect(recipe.density).toBeLessThanOrEqual(8);
      expect(recipe.pace).toBeGreaterThanOrEqual(.65);
      return JSON.stringify(recipe);
    });
    expect(recipes).toHaveLength(30);
    expect(new Set(recipes).size).toBe(30);
  });

  it('distingue ambientes abertos, cavernas, gelo e magma', () => {
    expect(getArenaAmbience('arena_1')).toMatchObject({ sky: 'clouds', motif: 'birds' });
    expect(getArenaAmbience('arena_11')).toMatchObject({ sky: 'none', motif: 'sparkle' });
    expect(getArenaAmbience('arena_12')).toMatchObject({ sky: 'aurora', motif: 'snow' });
    expect(getArenaAmbience('boss_4')).toMatchObject({ sky: 'smoke', motif: 'embers' });
    expect(getArenaAmbience('missing')).toBeNull();
    expect(getArenaAmbience('__proto__')).toBeNull();
  });
});
