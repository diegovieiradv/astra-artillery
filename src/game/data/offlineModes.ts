import { guidedLessonHit, guidedScenario, GUIDED_TRAINING } from './guidedTraining';
import { CHARACTERS } from '@/game/characters/registry';
import { LEVELS } from '@/game/data/levels';
import { getTrainingMode, type TrainingModeConfig } from '@/game/data/trainingMode';
import { getDailyChallenge, type DailyChallenge } from '@/utils/seeds';
import type { BattleEndEvent, ProjectileTypeId } from '@/types/battle';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type OfflineMode =
  | { kind: 'daily'; date: string }
  | { kind: 'tournament'; runId: string; round: number }
  | { kind: 'sandbox'; wind: number; projectile: ProjectileTypeId; trajectory: boolean }
  | { kind: 'training'; exercise: string };

export const SANDBOX_PROJECTILES = ['normal', 'piercing_shot', 'bounce_shot', 'cluster_shot'] as const;
export const MODE_RETURN = { daily: '/daily', tournament: '/tournament', sandbox: '/sandbox', training: '/training' } as const;
export const MODE_TITLES = { daily: 'Desafio diário', tournament: 'Torneio local', sandbox: 'Sandbox', training: 'Treinamento' };
export const DAILY_REWARD = 150;

export interface ModeRules {
  wind?: number;
  projectile?: ProjectileTypeId;
  trajectory?: boolean;
  allowSpecial?: boolean;
  training?: TrainingModeConfig;
}
export interface ModeShot {
  bounced?: boolean;
  ricochetHit?: boolean;
  pierced?: boolean;
  split?: boolean;
  projectile: ProjectileTypeId;
  wind: number;
  range: number;
  hit: boolean;
  precise: boolean;
  repositioned?: boolean;
}

export function dailyFor(date: string): DailyChallenge | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const value = new Date(`${date}T12:00:00`);
  if (!Number.isNaN(value.getTime())) return getDailyChallenge(value);
}

export function modeRules(mode: OfflineMode | null): ModeRules | undefined {
  if (!mode) return;
  switch (mode.kind) {
    case 'sandbox': return { wind: mode.wind, projectile: mode.projectile, trajectory: mode.trajectory };
    case 'daily': {
      const daily = dailyFor(mode.date);
      return {
        wind: daily?.modifierType === 'wind' ? daily.modifierValue * 5 * (daily.seed % 2 ? -1 : 1) : undefined,
        projectile: 'normal',
        allowSpecial: daily?.modifierType !== 'projectile',
      };
    }
    case 'training': {
      const training = getTrainingMode(mode.exercise);
      return { training, allowSpecial: false, trajectory: training?.difficulty !== 'advanced' };
    }
    case 'tournament': return {};
  }
}

export function battleStars(turns: number) { return turns <= 5 ? 3 : turns <= 10 ? 2 : 1; }

export function fulfillsDaily(challenge: DailyChallenge, result: BattleEndEvent) {
  if (result.winner !== 'player' || battleStars(result.turnsPlayed) < challenge.targetStars) return false;
  const shots = result.shots ?? [];
  switch (challenge.modifierType) {
    case 'wind': return shots.some(shot => shot.hit && Math.abs(shot.wind) >= challenge.modifierValue * 5);
    case 'accuracy': return shots.length > 0 && 100 * shots.filter(shot => shot.hit).length / shots.length >= challenge.modifierValue;
    case 'hp': return (result.remainingHpPercent ?? 0) >= challenge.modifierValue;
    case 'turns': return result.turnsPlayed <= challenge.modifierValue;
    case 'projectile': return shots.length > 0 && shots.every(shot => shot.projectile === 'normal');
  }
}

interface SavedBattle {
  playerId: string;
  cpuId: string;
  levelId: string;
  difficulty: Difficulty;
  mode: OfflineMode;
}
function validMode(mode: OfflineMode | undefined): mode is OfflineMode {
  if (!mode) return false;
  switch (mode.kind) {
    case 'daily': return typeof mode.date === 'string' && Boolean(dailyFor(mode.date));
    case 'tournament': return typeof mode.runId === 'string' && Number.isInteger(mode.round) && mode.round >= 0 && mode.round < 3;
    case 'training': return Boolean(getTrainingMode(mode.exercise));
    case 'sandbox': return Number.isFinite(mode.wind) && Math.abs(mode.wind) <= 5 &&
      SANDBOX_PROJECTILES.some(id => id === mode.projectile) && typeof mode.trajectory === 'boolean';
    default: return false;
  }
}

export function saveModeBattle(battle: SavedBattle) {
  try { sessionStorage.setItem('astra-mode-battle', JSON.stringify(battle)); return true; } catch { return false; }
}

export function loadModeBattle(kind: string): SavedBattle | null {
  try {
    const battle = JSON.parse(sessionStorage.getItem('astra-mode-battle') ?? 'null') as SavedBattle | null;
    if (!battle || !validMode(battle.mode) || battle.mode.kind !== kind ||
      !Object.hasOwn(CHARACTERS, battle.playerId) || !Object.hasOwn(CHARACTERS, battle.cpuId) ||
      !LEVELS.some(level => level.arenaId === battle.levelId) ||
      !['easy', 'normal', 'hard'].includes(battle.difficulty)) return null;
    return battle;
  } catch { return null; }
}

export interface TournamentRun {
  id: string;
  player: string;
  entrants: string[];
  opponents: string[];
  matchWinners: string[];
  status: 'playing' | 'eliminated' | 'champion';
}

export function createTournament(player: string, heroes: string[], size: 4 | 8, id: string): TournamentRun {
  const entrants = [player, ...new Set(heroes.filter(hero => hero !== player))].slice(0, size);
  if (entrants.length !== size) throw new Error('Torneio sem personagens suficientes');
  // The remaining brackets are played by the computer. The user plays one match per round.
  const opponents = size === 8 ? [entrants[1], entrants[2], entrants[4]] : [entrants[1], entrants[2]];
  return { id, player, entrants, opponents, matchWinners: [], status: 'playing' };
}

export function advanceTournament(run: TournamentRun, round: number, winner: BattleEndEvent['winner']): TournamentRun {
  if (run.status !== 'playing' || round !== run.matchWinners.length || winner === 'draw') return run;
  const matchWinners = [...run.matchWinners, winner === 'player' ? run.player : run.opponents[round]];
  return { ...run, matchWinners, status: winner === 'cpu' ? 'eliminated' :
    matchWinners.length === run.opponents.length ? 'champion' : 'playing' };
}

const TOURNAMENT_KEY = 'astra-tournament-v1';
export function getTournament(): TournamentRun | null {
  try {
    const run = JSON.parse(localStorage.getItem(TOURNAMENT_KEY) ?? 'null') as TournamentRun | null;
    if (!run || !Object.hasOwn(CHARACTERS, run.player) || !Array.isArray(run.opponents) ||
        !Array.isArray(run.entrants) || !Array.isArray(run.matchWinners)) return null;
    return run;
  } catch { return null; }
}
export function saveTournament(run: TournamentRun) {
  try { localStorage.setItem(TOURNAMENT_KEY, JSON.stringify(run)); return true; }
  catch { return false; }
}

export function trainingTarget(config: TrainingModeConfig, shots: ModeShot[]) {
  const hits = shots.filter(shot => shot.hit);
  if (config.guided) return hits.filter(shot => guidedLessonHit(config.guided!, shot)).length >= GUIDED_TRAINING[config.guided].hits;
  const safeWind = hits.filter(shot => Math.abs(shot.wind) < 0.01).length;
  const windHits = hits.length - safeWind;
  const value = {
    angle_basics: hits.length >= 3,
    power_control: hits.some(shot => shot.range < 550) && hits.some(shot => shot.range >= 550),
    wind_mastery: safeWind >= 2 && windHits >= 3,
    projectile_types: shots.some(shot => shot.projectile === 'normal') && shots.some(shot => shot.projectile === 'heavy_bomb'),
    combined_challenge: hits.length >= 3,
    precision_master: hits.length >= 5,
  };
  return value[config.id as keyof typeof value] ?? false;
}

export function trainingScenario(config: TrainingModeConfig, shots: ModeShot[], tick: number) {
  const hits = shots.filter(shot => shot.hit);
  if (config.guided) return { ...guidedScenario(config.guided, hits.length), projectile: config.guided === 'ricochet' ? 'bounce_shot' as const : 'normal' as const };
  let wind = 0;
  let projectile: ProjectileTypeId = 'normal';
  let distance = 550;
  if (config.id === 'power_control') distance = hits.some(shot => shot.range < 550) ? 760 : 370;
  if (config.id === 'wind_mastery' && hits.length >= 2) wind = hits.length % 2 === 0 ? 3.7 : -3.7;
  if (config.id === 'projectile_types' && shots.length > 0) projectile = 'heavy_bomb';
  if (config.id === 'combined_challenge') {
    wind = tick % 2 === 0 ? 3 : -3;
    distance = 450 + ((tick * 67) % 245);
  }
  if (config.id === 'precision_master') {
    wind = tick % 2 === 0 ? 4.5 : -4.5;
    distance = 600 + ((tick * 73) % 200);
  }
  return { wind, projectile, distance };
}
