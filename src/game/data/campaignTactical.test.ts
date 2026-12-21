import { describe, expect, it } from 'vitest';
import { readCampaignTactical, tacticalImpulse, tacticalRepair, tacticalShieldDamage } from './campaignTactical';

describe('campaign tactical support rules', () => {
  it('accepts only explicit choices and handles an old or corrupted session', () => {
    expect(['shield', 'repair', 'impulse'].map(readCampaignTactical)).toEqual(['shield', 'repair', 'impulse']);
    expect([undefined, '__proto__', 'normal', {}].map(readCampaignTactical)).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('repairs at most 15 PV and never exceeds maximum health', () => {
    expect(tacticalRepair(60, 100)).toBe(15);
    expect(tacticalRepair(94, 100)).toBe(6);
    expect(tacticalRepair(100, 100)).toBe(0);
  });
  it('halves one positive incoming attack when armed, without affecting disarmed damage', () => {
    expect(tacticalShieldDamage(41, true)).toEqual({ damage: 21, absorbed: 20 });
    expect(tacticalShieldDamage(0, true)).toEqual({ damage: 0, absorbed: 0 });
    expect(tacticalShieldDamage(41, false)).toEqual({ damage: 41, absorbed: 0 });
  });
  it('stops the boost at the first solid obstruction or world edge', () => {
    expect(tacticalImpulse(450, true, x => x >= 475)).toBe(474);
    expect(tacticalImpulse(450, true, () => true)).toBe(450);
    expect(tacticalImpulse(105, false, () => false)).toBe(50);
    expect(tacticalImpulse(450, true, () => false)).toBe(590);
  });
});
