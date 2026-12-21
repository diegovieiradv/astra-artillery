import { describe, expect, it } from 'vitest';
import { COMBAT_CONFIG } from '../config/game';
import { LEVELS } from './levels';
import { bossTelegraphAction, bossTelegraphKnockback, BOSS_MOVE_BOUNDS, getBossTelegraph,
  isInBossDanger, prepareBossTelegraph } from './bossTelegraphs';

const bosses = LEVELS.filter(level => level.isBoss);

describe('campaign boss telegraphs', () => {
  it('gives precisely the six campaign bosses unique names, symbols and geometry', () => {
    const profiles = bosses.map(level => getBossTelegraph(level.arenaId)!);
    expect(bosses).toHaveLength(6);
    expect(new Set(profiles.map(profile => profile.name)).size).toBe(6);
    expect(new Set(profiles.map(profile => profile.glyph)).size).toBe(6);
    expect(new Set(profiles.map(profile => JSON.stringify(profile.bands))).size).toBe(6);
    for (const level of LEVELS.filter(level => !level.isBoss)) expect(getBossTelegraph(level.arenaId)).toBeUndefined();
    expect(getBossTelegraph('constructor')).toBeUndefined();
  });

  it.each(bosses)('$name always reserves a full reaction turn before resolving', ({ arenaId }) => {
    const pending = prepareBossTelegraph(getBossTelegraph(arenaId)!, 315, 1);
    expect(bossTelegraphAction(1)).toBe('announce');
    expect(bossTelegraphAction(1, pending)).toBe('none');
    expect(pending.resolveTurn).toBe(2);
    expect(bossTelegraphAction(2, pending)).toBe('resolve');
    expect(bossTelegraphAction(3)).toBe('none');
    expect(bossTelegraphAction(4)).toBe('none');
    expect(bossTelegraphAction(5)).toBe('announce');
  });

  it.each(bosses)('$name has a reachable safe spot from every starting position', ({ arenaId }) => {
    const definition = getBossTelegraph(arenaId)!;
    const [min, max] = BOSS_MOVE_BOUNDS;
    for (let x = min; x <= max; x += 5) {
      const pending = prepareBossTelegraph(definition, x, 1);
      expect(pending.zones.every(z => z.left >= min && z.right <= max && z.left < z.right)).toBe(true);
      const range = COMBAT_CONFIG.maxMoveDistance;
      let safe = false;
      for (let move = Math.max(min, x - range); move <= Math.min(max, x + range); move += 5) {
        // Require an actual gap, not merely a safe pixel at the band boundary.
        if (!isInBossDanger(pending, move) && !isInBossDanger(pending, move - 7) && !isInBossDanger(pending, move + 7)) {
          safe = true;
          break;
        }
      }
      expect(safe, `${arenaId} start ${x}`).toBe(true);
    }
  });

  it('keeps the Ice danger zone fixed through the reaction and includes its marked edges', () => {
    const pending = prepareBossTelegraph(getBossTelegraph('boss_3')!, 350, 9);
    expect(pending.definition.name).toBe('Sopro Glacial');
    expect(pending.definition.counter).toContain('ZONA DE GELO');
    expect(pending.zones).toEqual([{ left: 222, right: 478 }]);
    expect(isInBossDanger(pending, 478)).toBe(true);
    expect(isInBossDanger(pending, 479)).toBe(false);
  });

  it('pushes inward for storm, not the other five patterns', () => {
    expect(bossTelegraphKnockback(prepareBossTelegraph(getBossTelegraph('boss_5')!, 1750, 1), 1750)).toBe(1692);
    expect(bossTelegraphKnockback(prepareBossTelegraph(getBossTelegraph('boss_5')!, 200, 1), 200)).toBe(258);
    expect(bossTelegraphKnockback(prepareBossTelegraph(getBossTelegraph('boss_3')!, 200, 1), 200)).toBe(200);
  });
});
