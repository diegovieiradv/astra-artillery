import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '@/game/data/levels';
import { BATTLE_ART_IDS, BATTLE_BOSS_IDS, BATTLE_HERO_IDS, battleArtPath, battleArtTexture } from './battleArt';
import { CAMPAIGN_ENEMIES, getCampaignEnemy } from './campaignEnemies';
import { CHARACTERS } from './registry';

describe('battle artwork', () => {
  it('covers the entire playable roster and each distinct campaign boss', () => {
    expect([...BATTLE_HERO_IDS].sort()).toEqual(Object.keys(CHARACTERS).sort());
    expect([...BATTLE_BOSS_IDS].sort()).toEqual(LEVELS.flatMap(level => (
      level.bossConfig ? [level.bossConfig.characterId] : []
    )).sort());
    expect(new Set(BATTLE_ART_IDS.map(battleArtTexture)).size).toBe(BATTLE_ART_IDS.length);
  });

  it('maps all 24 regular campaign stages to original non-playable opponents', () => {
    const stages = LEVELS.filter(level => !level.bossConfig);
    expect(CAMPAIGN_ENEMIES).toHaveLength(24);
    expect(stages.map(level => getCampaignEnemy(level.arenaId)?.id)).toEqual(CAMPAIGN_ENEMIES.map(enemy => enemy.id));
    expect(new Set(CAMPAIGN_ENEMIES.map(enemy => enemy.name)).size).toBe(24);
    expect(CAMPAIGN_ENEMIES.every(enemy => !Object.hasOwn(CHARACTERS, enemy.id))).toBe(true);
    for (const boss of LEVELS.filter(level => level.bossConfig)) expect(getCampaignEnemy(boss.arenaId)).toBeUndefined();
  });

  it.each(BATTLE_ART_IDS)('keeps a genuine lightweight WebP for %s', id => {
    const bytes = readFileSync(join(process.cwd(), 'public', battleArtPath(id).split('?')[0]));
    expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
    expect(bytes.subarray(8, 12).toString()).toBe('WEBP');
    expect(bytes.length).toBeGreaterThan(1000);
    expect(bytes.length).toBeLessThan(48000);
  });
});
