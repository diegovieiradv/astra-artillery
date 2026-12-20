import { describe, expect, it } from 'vitest';
import type { BattleEndEvent } from '@/types/battle';
import { advanceTournament, createTournament, dailyFor, fulfillsDaily, modeRules, trainingScenario, trainingTarget, type ModeShot } from './offlineModes';
import { countMissionVictory, deriveMissions, EMPTY_MISSION_BATTLES } from './missionProgress';
import { getTrainingMode } from './trainingMode';
import { getAllCharacters } from '../characters/registry';

const shot: ModeShot = { projectile: 'normal', wind: 0, range: 650, hit: true, precise: true };
const win: BattleEndEvent = {
  battleId: 'battle-a', winner: 'player', turnsPlayed: 4, playerDamageDealt: 90, cpuDamageDealt: 2,
  remainingHpPercent: 95, shots: [shot],
};

describe('modos de arena isolados da campanha', () => {
  it('aplica vento, projétil e trajetória do sandbox, preservando vento zero e falso', () => {
    expect(modeRules({ kind: 'sandbox', wind: 0, projectile: 'bounce_shot', trajectory: false }))
      .toEqual({ wind: 0, projectile: 'bounce_shot', trajectory: false });
    expect(modeRules(null)).toBeUndefined();
  });

  it('valida vitória, estrelas e todos os modificadores diários', () => {
    const daily = dailyFor('2026-12-20')!;
    expect(daily.date).toBe('2026-12-20');
    expect(fulfillsDaily({ ...daily, modifierType: 'hp', modifierValue: 96 }, win)).toBe(false);
    expect(fulfillsDaily({ ...daily, modifierType: 'wind', modifierValue: 0.8 },
      { ...win, shots: [{ ...shot, wind: -4 }] })).toBe(true);
    expect(fulfillsDaily({ ...daily, modifierType: 'accuracy', modifierValue: 70 },
      { ...win, shots: [shot, { ...shot, hit: false }] })).toBe(false);
    expect(fulfillsDaily({ ...daily, modifierType: 'turns', modifierValue: 4 }, win)).toBe(true);
    expect(fulfillsDaily({ ...daily, modifierType: 'projectile' }, win)).toBe(true);
    expect(fulfillsDaily({ ...daily, modifierType: 'projectile' }, { ...win, winner: 'draw' })).toBe(false);
    expect(fulfillsDaily({ ...daily, modifierType: 'projectile' }, { ...win, turnsPlayed: 20 })).toBe(false);
  });

  it('avança 4 e 8 jogadores, elimina em derrota e permite repetir empate sem pular rodadas', () => {
    const roster = getAllCharacters().map(hero => hero.id);
    for (const size of [4, 8] as const) {
      const run = createTournament('kai', roster, size, 'test');
      expect(run.opponents).toHaveLength(Math.log2(size));
      expect(advanceTournament(run, 1, 'player')).toBe(run);
      expect(advanceTournament(run, 0, 'draw')).toBe(run);
      expect(advanceTournament(run, 0, 'cpu').status).toBe('eliminated');
      let next = run;
      for (let round = 0; round < run.opponents.length; round++) next = advanceTournament(next, round, 'player');
      expect(next.status).toBe('champion');
      expect(advanceTournament(next, 0, 'player')).toBe(next);
    }
  });

  it('altera distância, vento e projétil na sequência dos exercícios', () => {
    const distance = getTrainingMode('power_control')!;
    expect(trainingScenario(distance, [], 1).distance).toBe(370);
    const near = { ...shot, range: 370 };
    expect(trainingScenario(distance, [near], 2).distance).toBe(760);
    expect(trainingTarget(distance, [shot, near])).toBe(true);
    const wind = getTrainingMode('wind_mastery')!;
    expect(trainingScenario(wind, [], 1).wind).toBe(0);
    expect(Math.abs(trainingScenario(wind, [shot, shot], 3).wind)).toBe(3.7);
    expect(trainingTarget(wind, [shot, shot, ...Array.from({ length: 3 }, () => ({ ...shot, wind: 3.7 }))])).toBe(true);
    const projectiles = getTrainingMode('projectile_types')!;
    expect(trainingScenario(projectiles, [shot], 2).projectile).toBe('heavy_bomb');
    expect(trainingTarget(projectiles, [shot, { ...shot, projectile: 'heavy_bomb', hit: false }])).toBe(true);
  });
});

describe('progresso de missões', () => {
  const today = 20261220;
  const start = {
    playerLevel: 1, unlockedLevels: ['arena_1'], completedLevels: { arena_1: { stars: 3 } },
    characterMastery: {}, statistics: { totalWins: 1, perfectWins: 0, specialsUsed: 0 },
    missionBattleStats: countMissionVictory(EMPTY_MISSION_BATTLES, 'kai', win, today),
    missions: {}, completedMissions: [],
  };
  it('deriva os objetivos e mantém as metas de cada herói separadas', () => {
    const { missions, completedMissions } = deriveMissions(start, today);
    expect(completedMissions).toContain('story_first_battle');
    expect(completedMissions).toContain('daily_win');
    expect(completedMissions).not.toContain('precision_long_range');
    expect(missions.character_all_5.currentProgress['specific_character:kai']).toBe(1);
    expect(missions.character_all_5.currentProgress['specific_character:luna']).toBe(0);
  });
  it('renova missões do próximo dia e preserva missões de campanha resgatadas', () => {
    const previous = deriveMissions(start, today);
    previous.missions.daily_win.claimed = true;
    previous.missions.story_first_battle.claimed = true;
    const next = deriveMissions({ ...start, ...previous }, 20261221);
    expect(next.missions.daily_win).toMatchObject({ claimed: false, completed: false });
    expect(next.missions.story_first_battle).toMatchObject({ claimed: true, completed: true });
    expect(next.completedMissions).not.toContain('daily_win');
  });
});
