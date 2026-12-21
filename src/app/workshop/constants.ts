import { CANYON_TRAIL_ID, CANYON_TRAIL_NAME } from '@/game/data/campaignChallenges';

export const UPGRADE_CATEGORIES = {
  cannon: { label: 'Canhão', tag: 'Artilharia', description: 'Direcione a força da oficina para seus disparos.' },
  armor: { label: 'Armadura', tag: 'Proteção', description: 'Prepare seu herói para resistir aos impactos da arena.' },
  mobility: { label: 'Mobilidade', tag: 'Engrenagens', description: 'Melhore o deslocamento e a preparação para atacar.' },
  special: { label: 'Especial', tag: 'Cristais', description: 'Reforce as habilidades especiais do seu herói.' },
} as const;

export type UpgradeCategory = keyof typeof UPGRADE_CATEGORIES;
export type TabId = UpgradeCategory | 'cosmetics';

export const COSMETIC_SLOTS = [
  { id: 'skin', label: 'Skin', icon: '👤' },
  { id: 'trail', label: 'Trilha', icon: '🌈' },
  { id: 'explosion', label: 'Explosão', icon: '💥' },
  { id: 'banner', label: 'Banner', icon: '🏳️' },
  { id: 'frame', label: 'Moldura', icon: '🖼️' },
] as const;

export const COSMETICS_DATA = [
  { id: 'skin_default', slot: 'skin', name: 'Padrão', cost: 0, rarity: 'common', preview: '👤' },
  { id: 'skin_frost', slot: 'skin', name: 'Congelado', cost: 500, rarity: 'rare', preview: '❄️' },
  { id: 'skin_ember', slot: 'skin', name: 'Brasa', cost: 500, rarity: 'rare', preview: '🔥' },
  { id: 'skin_void', slot: 'skin', name: 'Vazio', cost: 1000, rarity: 'epic', preview: '🌑' },
  { id: 'skin_gold', slot: 'skin', name: 'Dourado', cost: 2000, rarity: 'legendary', preview: '✨' },
  { id: 'trail_default', slot: 'trail', name: 'Nenhuma', cost: 0, rarity: 'common', preview: '➖' },
  { id: 'trail_ice', slot: 'trail', name: 'Gelo', cost: 300, rarity: 'rare', preview: '🧊' },
  { id: 'trail_fire', slot: 'trail', name: 'Fogo', cost: 300, rarity: 'rare', preview: '🔥' },
  { id: 'trail_wind', slot: 'trail', name: 'Vento', cost: 300, rarity: 'rare', preview: '💨' },
  { id: CANYON_TRAIL_ID, slot: 'trail', name: CANYON_TRAIL_NAME, cost: 0, rarity: 'epic', preview: '🌀' },
  { id: 'trail_void', slot: 'trail', name: 'Vazio', cost: 600, rarity: 'epic', preview: '🌌' },
  { id: 'explosion_default', slot: 'explosion', name: 'Padrão', cost: 0, rarity: 'common', preview: '💥' },
  { id: 'explosion_ice', slot: 'explosion', name: 'Congelante', cost: 400, rarity: 'rare', preview: '❄️' },
  { id: 'explosion_fire', slot: 'explosion', name: 'Incendiária', cost: 400, rarity: 'rare', preview: '🌋' },
  { id: 'explosion_void', slot: 'explosion', name: 'Caos', cost: 800, rarity: 'epic', preview: '🕳️' },
];
