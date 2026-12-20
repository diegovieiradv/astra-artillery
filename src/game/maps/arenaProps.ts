import type { PlatformBounds } from '../physics/ArenaTerrain';

export type ArenaPropKind = 'crate' | 'rubble' | 'crystal';

export interface ArenaProp extends PlatformBounds {
  id: string;
  kind: ArenaPropKind;
  durability: number;
  support?: Readonly<{ x: number; y: number }>;
}

export const CRYSTAL_PUSH_RADIUS = 350;

const AETHER_PROPS: readonly ArenaProp[] = [
  { id: 'aether-west-crate', kind: 'crate', x: 470, y: 920, width: 72, height: 40, durability: 1 },
  { id: 'aether-east-crate', kind: 'crate', x: 1450, y: 920, width: 72, height: 40, durability: 1 },
  { id: 'aether-stone-stack', kind: 'rubble', x: 1090, y: 911, width: 100, height: 58, durability: 3 },
  // The side deck places the statue close enough for a grounded rival to feel the pulse.
  { id: 'aether-crystal-statue', kind: 'crystal', x: 1508, y: 698, width: 56, height: 64,
    durability: 2, support: { x: 1520, y: 750 } },
];

export function arenaProps(arenaId: string): readonly ArenaProp[] {
  return arenaId === 'arena_1' ? AETHER_PROPS : [];
}

export function crystalImpulse(sourceX: number, sourceY: number, targetX: number, targetY: number) {
  const dx = targetX - sourceX;
  const distance = Math.hypot(dx, targetY - sourceY);
  if (distance > CRYSTAL_PUSH_RADIUS) return null;
  const strength = 1 - distance / CRYSTAL_PUSH_RADIUS;
  return {
    x: (dx < 0 ? -1 : 1) * (180 + 235 * strength),
    y: -(145 + 90 * strength),
  };
}
