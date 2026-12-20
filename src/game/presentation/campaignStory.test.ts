import { describe, expect, it, vi } from 'vitest';
import { LEVELS, REGION_ORDER } from '@/game/data/levels';
import { CAMPAIGN_ENDING, CAMPAIGN_FINAL_LEVEL, CAMPAIGN_STORY_KEY, getCampaignIntro,
  isCampaignSceneSeen, markCampaignSceneSeen } from './campaignStory';

describe('campaign chapters', () => {
  it('has a short unique scene only at each regional entrance and the final confrontation', () => {
    const regionalStarts = REGION_ORDER.map((r) => LEVELS.find((l) => l.regionId === r)?.arenaId);
    const scenes = LEVELS.filter((l) => getCampaignIntro(l.arenaId)).map((l) => l.arenaId);
    expect(scenes).toEqual([...regionalStarts, 'boss_6']);
    expect(LEVELS.at(-1)?.arenaId).toBe(CAMPAIGN_FINAL_LEVEL);
    const unique = new Set([CAMPAIGN_ENDING.id]);
    for (const arenaId of scenes) {
      const script = getCampaignIntro(arenaId)!;
      expect(unique.has(script.id)).toBe(false);
      expect(script.lines).toHaveLength(2);
      expect(script.lines.some(({ speaker }) => speaker === '{hero}')).toBe(true);
      unique.add(script.id);
    }
    expect(getCampaignIntro('constructor')).toBeUndefined();
  });

  it('persists scene ids without mutating or relying on campaign progress', () => {
    const saved = new Map([
      ['astra-artillery-save', '{"untouched":true}'],
      [CAMPAIGN_STORY_KEY, '["other", false]'],
    ]);
    const read = vi.mocked(window.localStorage.getItem);
    const write = vi.mocked(window.localStorage.setItem);
    read.mockImplementation((key) => saved.get(key) ?? null);
    write.mockImplementation((key, value) => { saved.set(key, value); });
    try {
      expect(isCampaignSceneSeen('other')).toBe(true);
      expect(isCampaignSceneSeen('story-test')).toBe(false);
      markCampaignSceneSeen('story-test');
      markCampaignSceneSeen('story-test');
      expect(isCampaignSceneSeen('story-test')).toBe(true);
      expect(saved.get(CAMPAIGN_STORY_KEY)).toBe('["other","story-test"]');
      expect(saved.get('astra-artillery-save')).toBe('{"untouched":true}');
    } finally {
      read.mockReset();
      write.mockReset();
    }
  });
});
