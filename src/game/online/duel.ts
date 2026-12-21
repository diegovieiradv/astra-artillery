import { BATTLE_HERO_IDS } from '@/game/characters/battleArt';
import type { ProfileEmblemId } from './emblems';
import { calculateTrajectory } from '@/game/physics/Ballistics';

export type Hero = typeof BATTLE_HERO_IDS[number];
export type Side = 0 | 1;
export const WIDTH = 800;
export const HEIGHT = 450;
export const GROUND = 360;
export const START = [160, 640] as const;
export const MAX_TURNS = 20;
export const TURN_MS = 60_000;
export const other = (side: Side): Side => side === 0 ? 1 : 0;
export type Aim = { angle: number; power: number };
export type Shot = Aim & { side: Side; offset: number; impact: {x: number; y: number}; damage: number };

// Synchronized arena rules are independent of campaign upgrades.
export function getWind(seed: number, turn: number) {
  return ((seed + turn * 7) % 11 - 5) / 2;
}
export function isHero(value: unknown): value is Hero {
  return BATTLE_HERO_IDS.some((hero) => hero === value);
}
export function validAim(value: Partial<Aim>): value is Aim {
  return typeof value.angle === 'number' && Number.isInteger(value.angle) && value.angle >= 10 && value.angle <= 80
    && typeof value.power === 'number' && Number.isInteger(value.power) && value.power >= 10 && value.power <= 100;
}
export function flight(side: Side, aim: Aim, wind: number) {
  const startX = START[side] + (side === 0 ? 20 : -20);
  const path = calculateTrajectory({ startX, startY: GROUND - 40,
    angle: side === 0 ? aim.angle : 180 - aim.angle, power: aim.power / 2, gravity: 980, wind });
  const stop = path.findIndex((point) => point.y >= GROUND || point.x < 0 || point.x > WIDTH);
  return stop < 0 ? path : path.slice(0, stop + 1);
}
export function resolveShot(side: Side, aim: Aim, wind: number, turn: number): Shot {
  const path = flight(side, aim, wind);
  const last = path[path.length - 1];
  const distance = Math.abs(last.x - START[other(side)]);
  const damage = last.y >= GROUND && distance <= 90 ? Math.round(52 * (1 - distance / 95)) : 0;
  return { side, ...aim, offset: turn, impact: {x: Math.round(last.x), y: Math.round(last.y)}, damage };
}
export function duelWinner(hp: [number, number], turn: number): Side | 'draw' | null {
  if (hp[0] > 0 && hp[1] > 0 && turn < MAX_TURNS) return null;
  return hp[0] === hp[1] ? 'draw' : hp[0] > hp[1] ? 0 : 1;
}

export type Profile = { code: string; name: string; online: boolean; emblem?: ProfileEmblemId };
export type Invitation = { id: string; from: Profile; to: Profile };
export type Duel = {
  id: string; players: [Profile, Profile]; heroes: [Hero | null, Hero | null];
  hp: [number, number]; turn: number; first: Side; seed: number;
  started: boolean; deadline: number; last: Shot | null;
  winner: Side | 'draw' | null; shots: [number, number]; rewardEligible: boolean;
  endedAt: number | null;
  rematch?: { confirmed: [boolean, boolean]; expiresAt: number; nextId?: string };
};
export type OnlineView = { me: Profile | null; found?: Profile | null; invitations: Invitation[]; duels: Duel[] };
