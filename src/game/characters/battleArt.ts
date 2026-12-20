import { CAMPAIGN_ENEMIES } from './campaignEnemies';

export const BATTLE_HERO_IDS = [
  'kai', 'luna', 'torn', 'zephyr', 'pyra', 'bolt', 'mira', 'rook', 'nova', 'drax',
] as const;

export const BATTLE_BOSS_IDS = [
  'boss_verdant_guardian',
  'boss_crystal_titan',
  'boss_frost_wyrm',
  'boss_magma_lord',
  'boss_storm_sovereign',
  'boss_void_archon',
] as const;

export const BATTLE_ART_IDS = [...BATTLE_HERO_IDS, ...BATTLE_BOSS_IDS, ...CAMPAIGN_ENEMIES.map(enemy => enemy.id)] as const;

export const battleArtTexture = (id: string) => `battle_art_${id}`;
export const battleArtPath = (id: string) => `characters/battle/${id}.webp?v=2`;
