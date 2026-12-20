import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACTIVE_PRESET_KEY, PRESETS_KEY, readCampaignPresets, readActiveCampaignPreset, setActiveCampaignPreset,
  campaignProjectile, battleCampaignProjectile,
} from './campaignPresets';

describe('presets da campanha', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('reconhece os identificadores antigos sem alterar os dados salvos', () => {
    expect(['normal','piercing','bouncing','cluster','invalid'].map(campaignProjectile))
      .toEqual(['normal','piercing_shot','bounce_shot','cluster_shot','normal']);
    const raw = JSON.stringify([{ id:'legacy', name:'Original', characterId:'luna',
      projectile:'piercing', equipment:['reserved'], createdAt:'2026-01-01' }]);
    localStorage.setItem(PRESETS_KEY, raw);
    const [legacy] = readCampaignPresets();
    expect(setActiveCampaignPreset(legacy)).toBe(true);
    expect(readActiveCampaignPreset()).toEqual(legacy);
    expect(localStorage.getItem(PRESETS_KEY)).toBe(raw);
    expect(setActiveCampaignPreset()).toBe(true);
    expect(readActiveCampaignPreset()).toBeUndefined();
  });

  it('ignora referências inválidas e só resolve projéteis em fases da campanha sem regras de outro modo', () => {
    localStorage.setItem(ACTIVE_PRESET_KEY, 'deleted');
    localStorage.setItem(PRESETS_KEY, JSON.stringify([{id:'deleted', name:'Inválido', characterId:'none'}]));
    expect(readCampaignPresets()).toEqual([]);
    expect(readActiveCampaignPreset()).toBeUndefined();
    expect(battleCampaignProjectile('arena_1', false, 'cluster')).toBe('cluster_shot');
    expect(battleCampaignProjectile('boss_1', false, 'bouncing')).toBe('bounce_shot');
    expect(battleCampaignProjectile('arena_1', true, 'cluster')).toBe('normal');
    expect(battleCampaignProjectile('online', false, 'cluster')).toBe('normal');
  });
});
