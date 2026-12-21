import { CHARACTERS } from '@/game/characters/registry';
import { LEVELS } from './levels';

export const PRESETS_KEY = 'astra-artillery-loadouts';
export const ACTIVE_PRESET_KEY = 'astra-campaign-preset';
export const CAMPAIGN_PROJECTILES = {
  normal: 'Normal', piercing_shot: 'Perfurante', bounce_shot: 'Saltitante', cluster_shot: 'Explosivo',
} as const;
export type CampaignProjectile = keyof typeof CAMPAIGN_PROJECTILES;
export interface CampaignPreset {
  id: string;
  name: string;
  characterId: string;
  projectile: string;
  equipment: string[];
  createdAt: string;
}

export function campaignProjectile(value: unknown): CampaignProjectile {
  switch (value) {
    case 'piercing': case 'piercing_shot': return 'piercing_shot';
    case 'bouncing': case 'bounce_shot': return 'bounce_shot';
    case 'cluster': case 'cluster_shot': return 'cluster_shot';
    default: return 'normal';
  }
}

export function battleCampaignProjectile(levelId: string | undefined, isolated: boolean, value: unknown) {
  return !isolated && LEVELS.some(level => level.arenaId === levelId) ? campaignProjectile(value) : 'normal';
}

export function readCampaignPresets(): CampaignPreset[] {
  try {
    const value = JSON.parse(localStorage.getItem(PRESETS_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((preset): preset is CampaignPreset =>
      preset && typeof preset.id === 'string' && typeof preset.name === 'string' &&
      typeof preset.characterId === 'string' && Object.hasOwn(CHARACTERS, preset.characterId)) : [];
  } catch { return []; }
}

export function readActiveCampaignPreset(presets = readCampaignPresets()): CampaignPreset | undefined {
  try {
    const id = localStorage.getItem(ACTIVE_PRESET_KEY);
    return presets.find(preset => preset.id === id);
  } catch { return undefined; }
}

export function setActiveCampaignPreset(preset?: CampaignPreset): boolean {
  try {
    if (preset) localStorage.setItem(ACTIVE_PRESET_KEY, preset.id);
    else localStorage.removeItem(ACTIVE_PRESET_KEY);
    return true;
  } catch { return false; }
}

export function getCampaignProjectileEffect(projectile: string): string {
  switch (campaignProjectile(projectile)) {
    case 'bounce_shot': return 'Quica uma vez no chão ou no topo de uma plataforma. Depois do quique, ainda pode acertar o rival.';
    case 'piercing_shot': return 'Atravessa uma cobertura frágil (caixote) por disparo. Para em pedra, cristal ou plataforma.';
    case 'cluster_shot': return 'Se ficar tempo suficiente no ar, se divide em três. Os fragmentos não somam dano no mesmo alvo.';
    default: return 'Trajetória padrão, sem quique, divisão ou perfuração.';
  }
}
