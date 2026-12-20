import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CHARACTERS } from '../characters/registry';
import { calculateDamage } from '../physics/Ballistics';
import { useGameStore } from '@/stores/gameStore';
import { CAMPAIGN_SPECIAL_EFFECTS, campaignVictory, getCampaignUpgradeBonuses } from './campaignRewards';

describe('campaign economy', () => {
  beforeEach(() => useGameStore.getState().resetProgress());
  afterEach(() => useGameStore.getState().resetProgress());
  const win = { battleId: 'first', stars: 3, turns: 4, damage: 83, damageTaken: 20 };

  it('pays initial bonus once, base on replay and ignores duplicate results', () => {
    expect(useGameStore.getState().completeCampaignBattle('arena_1', win)).toBe(150);
    expect(useGameStore.getState().completeCampaignBattle('arena_1', win)).toBe(0);
    expect(useGameStore.getState().unlockedLevels).toContain('arena_2');
    expect(useGameStore.getState().completeCampaignBattle('arena_1', {
      ...win, battleId: 'replay', stars: 1, turns: 12, damage: 30,
    })).toBe(50);
    expect(useGameStore.getState().currency).toBe(200);
    expect(useGameStore.getState().completedLevels.arena_1).toEqual({ stars: 3, bestTurns: 4, bestDamage: 83 });
    expect(useGameStore.getState().statistics.totalWins).toBe(2);
  });

  it('does not pay unknown stages, and the final boss has no next phase', () => {
    expect(useGameStore.getState().completeCampaignBattle('non-campaign', win)).toBe(0);
    expect(campaignVictory('boss_6', true)?.nextLevelId).toBeUndefined();
    expect(useGameStore.getState().currency).toBe(0);
  });

  it('charges each purchase once and refuses insufficient funds / levels past the maximum', () => {
    expect(useGameStore.getState().upgradeCannon()).toBe(false);
    useGameStore.getState().completeCampaignBattle('arena_1', win);
    expect(useGameStore.getState().upgradeCannon()).toBe(true);
    expect(useGameStore.getState().getUpgradeLevel('cannon')).toBe(2);
    expect(useGameStore.getState().currency).toBe(50);
    const state = useGameStore.getState();
    useGameStore.setState({ upgrades: { ...state.upgrades, cannon: { level: 10, stats: {} } } });
    expect(useGameStore.getState().upgradeCannon()).toBe(false);
    expect(useGameStore.getState().getUpgradeLevel('cannon')).toBe(10);
    expect(useGameStore.getState().currency).toBe(50);
  });

  it('derives actual combat bonuses from levels even on legacy saves with stale stats', () => {
    const oldSave = { cannon: { level: 2, stats: { power: 0 } }, armor: { level: 2 },
      mobility: { level: 2 }, special: { level: 4 } };
    const effects = getCampaignUpgradeBonuses(oldSave);
    expect(effects).toMatchObject({ maxHp: 10, moveDistance: 10, chargeSpeed: 1.05, specialCooldown: 1 });
    expect(effects.specialStrength).toBeCloseTo(1.15);
    const direct = calculateDamage(0, 120, 35, 1, 1);
    expect(calculateDamage(0, 120 * effects.blastRadius, 35, 1, 1, effects.shotDamage)).toBeGreaterThan(direct);
    expect(calculateDamage(0, 120, 35, 1, 1, effects.damageTaken)).toBeLessThan(direct);
    expect(getCampaignUpgradeBonuses({ cannon: { level: 1 } }).shotDamage).toBe(1);
    expect(Object.keys(CAMPAIGN_SPECIAL_EFFECTS).sort())
      .toEqual(Object.values(CHARACTERS).map(hero => hero.specialAbility.id).sort());
  });
});
