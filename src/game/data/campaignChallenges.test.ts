import { describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/gameStore';
import { CANYON_TRAIL_ID, campaignChallengePassed, getCampaignChallenge } from './campaignChallenges';

describe('metas opcionais da campanha', () => {
  it('não presume métricas ausentes, não recompensa derrota e só aceita o ricochete real', () => {
    const solo = getCampaignChallenge('arena_1');
    const ricochet = getCampaignChallenge('arena_2');
    expect(getCampaignChallenge('arena_25')).toBeUndefined();
    expect(campaignChallengePassed(solo, { winner: 'player' })).toBe(false);
    expect(campaignChallengePassed(solo, { winner: 'cpu', tacticalUses: 0 })).toBe(false);
    expect(campaignChallengePassed(solo, { winner: 'player', tacticalUses: 1 })).toBe(false);
    expect(campaignChallengePassed(solo, { winner: 'player', tacticalUses: 0 })).toBe(true);
    expect(campaignChallengePassed(ricochet, { winner: 'player', ricochetHit: false })).toBe(false);
    expect(campaignChallengePassed(ricochet, { winner: 'player', ricochetHit: true })).toBe(true);
  });

  it('passa a fase sem meta e preserva o emblema ganho numa revanche posterior', () => {
    const previous = useGameStore.getState();
    try {
      useGameStore.setState({ currency: 0, completedLevels: {}, unlockedLevels: ['arena_1'], rewardedCampaignBattles: [] });
      const win = { battleId: 'normal', stars: 3, turns: 4, damage: 83, damageTaken: 15 };
      expect(useGameStore.getState().completeCampaignBattle('arena_1', win)).toBe(150);
      expect(useGameStore.getState().unlockedLevels).toContain('arena_2');
      expect(useGameStore.getState().completedLevels.arena_1.challengeCompleted).toBeUndefined();
      useGameStore.getState().completeCampaignBattle('arena_1', { ...win, battleId: 'retry', challengePassed: true });
      expect(useGameStore.getState().completedLevels.arena_1.challengeCompleted).toBe(true);
      const credits = useGameStore.getState().currency;
      expect(useGameStore.getState().completeCampaignBattle('arena_1', { ...win, battleId: 'retry', challengePassed: true })).toBe(0);
      expect(useGameStore.getState().currency).toBe(credits);
      useGameStore.getState().completeCampaignBattle('arena_1', { ...win, battleId: 'again' });
      useGameStore.getState().completeLevel('arena_1', { stars: 1, turns: 12, damage: 27 });
      expect(useGameStore.getState().completedLevels.arena_1.challengeCompleted).toBe(true);
    } finally {
      useGameStore.setState(previous);
    }
  });

  it('entrega o rastro no primeiro cumprimento, preservando créditos, inventário e equipamento', () => {
    const previous = useGameStore.getState();
    try {
      useGameStore.setState({ currency: 1000, completedLevels: {}, unlockedLevels: ['arena_1', 'arena_2'],
        rewardedCampaignBattles: [], ownedCosmetics: ['trail_ice'], equippedCosmetics: { trail: 'trail_ice' } });
      const state = useGameStore.getState;
      const win = { battleId: 'ordinary', stars: 2, turns: 6, damage: 89, damageTaken: 18 };
      state().unlockCosmetic(CANYON_TRAIL_ID);
      expect(state().ownedCosmetics).not.toContain(CANYON_TRAIL_ID);
      state().completeCampaignBattle('arena_2', win);
      expect(state().ownedCosmetics).not.toContain(CANYON_TRAIL_ID);
      const balance = state().currency;
      const credits = state().completeCampaignBattle('arena_2', { ...win, battleId: 'challenge', challengePassed: true });
      expect(state().currency).toBe(balance + credits);
      expect(state().ownedCosmetics).toEqual(['trail_ice', CANYON_TRAIL_ID]);
      expect(state().equippedCosmetics).toEqual({ trail: 'trail_ice' });
      state().completeCampaignBattle('arena_2', { ...win, battleId: 'again', challengePassed: true });
      expect(state().ownedCosmetics).toEqual(['trail_ice', CANYON_TRAIL_ID]);
      state().equipCosmetic('trail', CANYON_TRAIL_ID);
      expect(state().equippedCosmetics.trail).toBe(CANYON_TRAIL_ID);
    } finally {
      useGameStore.setState(previous);
    }
  });
  it('restaura configurações parciais sem perder fases, recompensas ou volumes padrão', async () => {
    const previous = useGameStore.getState();
    try {
      vi.mocked(localStorage.getItem).mockReturnValueOnce(JSON.stringify({ version: 2, state: {
        selectedCharacterId: 'luna', settings: { reduceMotion: true },
        completedLevels: { arena_1: { stars: 3, bestTurns: 3, bestDamage: 50, challengeCompleted: true } },
      } }));
      await useGameStore.persist.rehydrate();
      expect(useGameStore.getState().settings).toMatchObject({
        reduceMotion: true, musicVolume: previous.settings.musicVolume, sfxVolume: previous.settings.sfxVolume,
      });
      expect(useGameStore.getState().selectedCharacterId).toBe('luna');
      expect(useGameStore.getState().completedLevels.arena_1.challengeCompleted).toBe(true);
    } finally {
      useGameStore.setState(previous);
    }
  });

});
