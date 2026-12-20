import type { PlatformBounds } from '../physics/ArenaTerrain';
import { LEVELS } from '../data/levels';
import { getArena, type ArenaDef } from './arenas';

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

const PROP_ART = {
  crate: { width: 72, height: 40, durability: 1 },
  rubble: { width: 100, height: 58, durability: 3 },
  crystal: { width: 56, height: 64, durability: 2 },
} as const;
const GROUND_MIXES: readonly (readonly [ArenaPropKind, ArenaPropKind])[] = [
  ['crate', 'rubble'], ['rubble', 'crate'], ['crate', 'crate'],
  ['rubble', 'rubble'], ['crate', 'rubble'], ['rubble', 'crate'],
];

function overlap(p: PlatformBounds, q: PlatformBounds, gap = 0) {
  return Math.abs(p.x - q.x) < (p.width + q.width) / 2 + gap &&
    Math.abs(p.y - q.y) < (p.height + q.height) / 2 + gap;
}

function placeInArena(arena: ArenaDef, stage: number, isBoss: boolean): readonly ArenaProp[] {
  const props: ArenaProp[] = [];
  const floor = Math.min(arena.groundY, 940);
  const west = Math.min(arena.playerStartX, arena.cpuStartX);
  const east = Math.max(arena.playerStartX, arena.cpuStartX);
  const safe = (p: ArenaProp, seat?: PlatformBounds) =>
    p.x - p.width / 2 >= 90 && p.x + p.width / 2 <= 1830 &&
    Math.abs(p.x - west) >= 118 + p.width / 2 && Math.abs(p.x - east) >= 118 + p.width / 2 &&
    !arena.platforms.some(platform => platform !== seat && overlap(p, platform, 4)) &&
    !props.some(previous => overlap(p, previous, 25));

  function onFloor(kind: ArenaPropKind, targetX: number) {
    const shape = PROP_ART[kind];
    const candidates = [targetX, ...Array.from({ length: 14 }, (_, i) => [
      targetX + (i + 1) * 42, targetX - (i + 1) * 42,
    ]).flat()];
    for (const x of candidates) {
      const p = { ...shape, x: Math.round(x), y: floor - shape.height / 2, kind,
        id: `${arena.id}-cover-${props.length + 1}` };
      if (safe(p)) { props.push(p); return; }
    }
  }

  const region = Math.floor((stage - 1) / 5);
  const mixed = GROUND_MIXES[region];
  const bend = (stage % 4 - 1.5) * 40;
  onFloor(mixed[0], west + (east - west) * .28 + bend);
  onFloor(mixed[1], west + (east - west) * .72 + bend);

  const deck = [...arena.platforms].filter(p => p.width >= 108 && floor - (p.y - p.height / 2) <= 292)
    .sort((a, b) => Math.abs(a.x - east + 210) - Math.abs(b.x - east + 210))
    .find(p => {
      const pWithCrystal: ArenaProp = { ...PROP_ART.crystal, x: p.x,
        y: p.y - p.height / 2 - PROP_ART.crystal.height / 2, kind: 'crystal', id: '' };
      return safe(pWithCrystal, p);
    });
  if (deck) {
    const crystal = PROP_ART.crystal;
    props.push({ ...crystal, x: deck.x, y: deck.y - deck.height / 2 - crystal.height / 2, kind: 'crystal',
      id: `${arena.id}-crystal`, support: { x: deck.x, y: deck.y } });
  } else {
    onFloor('crystal', west + (east - west) * (stage % 2 ? .58 : .44));
  }
  if (isBoss) onFloor('rubble', (west + east) / 2 + (stage % 2 ? -95 : 95));
  return props;
}

const PROPS_BY_ARENA = new Map(LEVELS.map(level => [level.arenaId, level.arenaId === 'arena_1'
  ? AETHER_PROPS : placeInArena(getArena(level.arenaId), level.id, level.isBoss)]));

export function arenaProps(arenaId: string): readonly ArenaProp[] {
  return PROPS_BY_ARENA.get(arenaId) ?? [];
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
