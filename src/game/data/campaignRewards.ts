import { LEVELS } from './levels';

export type CampaignUpgradeType = 'cannon' | 'armor' | 'mobility' | 'special';
export type CampaignUpgradeLevels = Partial<Record<CampaignUpgradeType, { level: number }>>;
export const MAX_CAMPAIGN_UPGRADE = 10;

export function paidUpgradeLevels(level: number | undefined) {
  return Number.isFinite(level) ? Math.max(0, Math.min(MAX_CAMPAIGN_UPGRADE - 1, Math.floor(level!) - 1)) : 0;
}

export function getCampaignUpgradeBonuses(upgrades: CampaignUpgradeLevels = {}) {
  const cannon = paidUpgradeLevels(upgrades.cannon?.level);
  const armor = paidUpgradeLevels(upgrades.armor?.level);
  const mobility = paidUpgradeLevels(upgrades.mobility?.level);
  const special = paidUpgradeLevels(upgrades.special?.level);
  return {
    shotDamage: 1 + .15 * cannon,
    blastRadius: 1 + .10 * cannon,
    maxHp: 10 * armor,
    damageTaken: 1 - .05 * armor,
    moveDistance: 10 * mobility,
    chargeSpeed: 1 + .05 * mobility,
    specialStrength: 1 + .05 * special,
    specialCooldown: Math.floor(special / 3),
  };
}

export const CAMPAIGN_SPECIAL_EFFECTS = {
  focused_shot: { damage: .25 },
  eagle_eye: { radius: .35 },
  heavy_impact: { damage: .40, radius: .25 },
  barrier_field: { shield: .40 },
  wind_step: { reach: 80, shield: .20 },
  chain_detonation: { radius: .45 },
  frozen_shell: { shield: .55 },
  gale_force: { reverseWind: true, radius: .20 },
  burst_barrage: { radius: .30, damage: .25 },
  field_manipulation: { shield: .30, damage: .15 },
} satisfies Record<string, CampaignSpecialEffect>;

export type CampaignSpecialEffect = {
  damage?: number;
  radius?: number;
  shield?: number;
  reach?: number;
  reverseWind?: boolean;
};

export function campaignVictory(levelId: string, firstClear: boolean) {
  const index = LEVELS.findIndex(level => level.arenaId === levelId);
  if (index < 0) return null;
  const { baseCurrency, firstClearBonus } = LEVELS[index].rewards;
  return {
    credits: baseCurrency + (firstClear ? firstClearBonus : 0),
    baseCurrency,
    firstClearBonus: firstClear ? firstClearBonus : 0,
    nextLevelId: LEVELS[index + 1]?.arenaId,
  };
}
