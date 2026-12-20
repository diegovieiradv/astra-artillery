import { dateSeed } from '@/utils/seeds';
import type { BattleEndEvent } from '@/types/battle';
import { LEVELS } from './levels';
import { MISSIONS, type MissionConfig, type MissionObjective, type MissionProgress } from './missions';

export interface MissionBattleStats {
  winsByHero: Record<string, number>;
  noItemWins: number;
  longestHit: number;
  winDay?: number;
  noItemWinDay?: number;
  specialDay?: number;
}
export const EMPTY_MISSION_BATTLES: MissionBattleStats = { winsByHero: {}, noItemWins: 0, longestHit: 0 };

interface MissionSnapshot {
  playerLevel: number;
  unlockedLevels: string[];
  completedLevels: Record<string, { stars: number }>;
  characterMastery: Record<string, { level: number }>;
  statistics: { totalWins: number; perfectWins: number; specialsUsed: number };
  missionBattleStats: MissionBattleStats;
  missions: Record<string, MissionProgress>;
  completedMissions: string[];
}

export const missionObjectiveKey = (objective: MissionObjective) =>
  objective.characterId ? `${objective.type}:${objective.characterId}` : objective.type;
export const missionObjectiveTarget = (objective: MissionObjective) =>
  objective.count ?? (['reach_mastery_level', 'long_range_hit'].includes(objective.type) ? Number(objective.target) : 1);

export function missionAvailable(mission: MissionConfig, state: MissionSnapshot): boolean {
  const requirement = mission.unlockRequirement;
  if (!requirement) return true;
  switch (requirement.type) {
    case 'level': {
      const level = LEVELS.find(level => level.id === Number(requirement.value));
      return state.playerLevel >= Number(requirement.value) || Boolean(level && state.unlockedLevels.includes(level.arenaId));
    }
    case 'region': return LEVELS.some(level => level.regionId === requirement.value &&
      (state.unlockedLevels.includes(level.arenaId) || Boolean(state.completedLevels[level.arenaId])));
    case 'character_mastery': {
      const [id, level] = String(requirement.value).split(':');
      return (state.characterMastery[id]?.level ?? 1) >= Number(level);
    }
    case 'mission': return state.completedMissions.includes(String(requirement.value));
  }
}

export function countMissionVictory(stats: MissionBattleStats, hero: string, result: BattleEndEvent, today = dateSeed()) {
  if (result.winner !== 'player') return stats;
  return {
    ...stats,
    winsByHero: { ...stats.winsByHero, [hero]: (stats.winsByHero[hero] ?? 0) + 1 },
    noItemWins: stats.noItemWins + 1, // Campaign BattleScene presently has no tactical-item action.
    longestHit: Math.max(stats.longestHit, ...(result.shots ?? []).filter(shot => shot.hit).map(shot => shot.range)),
    winDay: today,
    noItemWinDay: today,
  };
}

export function deriveMissions(state: MissionSnapshot, today = dateSeed()): Pick<MissionSnapshot, 'missions' | 'completedMissions'> {
  const missions = { ...state.missions };
  const completed = new Set(state.completedMissions);
  const stats = state.missionBattleStats;
  for (const mission of MISSIONS) {
    const previous = missions[mission.id];
    const day = mission.isRepeatable ? today : undefined;
    if (mission.isRepeatable && previous?.day !== day) completed.delete(mission.id);
    if (!missionAvailable(mission, state) && !previous?.completed) continue;
    const currentProgress = Object.fromEntries(mission.objectives.map(objective => {
      const level = LEVELS.find(level => level.id === objective.levelId);
      let value = 0;
      switch (objective.type) {
        case 'complete_level':
        case 'defeat_boss': value = level && state.completedLevels[level.arenaId] ? 1 : 0; break;
        case 'win_battle': value = mission.isRepeatable ? Number(stats.winDay === today) : state.statistics.totalWins; break;
        case 'perfect_win': value = state.statistics.perfectWins; break;
        case 'specific_character': value = stats.winsByHero[objective.characterId ?? ''] ?? 0; break;
        case 'reach_mastery_level': value = state.characterMastery[objective.characterId ?? '']?.level ?? 1; break;
        case 'no_tactical_items': value = mission.isRepeatable ? Number(stats.noItemWinDay === today) : stats.noItemWins; break;
        case 'use_special_ability': value = mission.isRepeatable ? Number(stats.specialDay === today) : state.statistics.specialsUsed; break;
        case 'long_range_hit': value = stats.longestHit; break;
        case 'collect_stars': value = Object.values(state.completedLevels).reduce((total, level) => total + level.stars, 0); break;
        case 'complete_region': {
          const levels = LEVELS.filter(level => level.regionId === objective.regionId);
          value = Number(levels.length > 0 && levels.every(level => state.completedLevels[level.arenaId]));
          break;
        }
      }
      const key = missionObjectiveKey(objective);
      const previousValue = previous && previous.day === day ? previous.currentProgress[key] ?? 0 : 0;
      return [key, Math.max(value, previousValue)];
    }));
    const isCompleted = (previous?.day === day && previous?.completed === true) ||
      mission.objectives.every(objective => (currentProgress[missionObjectiveKey(objective)] ?? 0) >= missionObjectiveTarget(objective));
    if (isCompleted) completed.add(mission.id);
    missions[mission.id] = {
      missionId: mission.id,
      currentProgress,
      completed: isCompleted,
      claimed: (previous?.day === day && previous?.claimed === true),
      startedAt: previous?.startedAt ?? Date.now(),
      day,
    };
  }
  return { missions, completedMissions: [...completed] };
}
