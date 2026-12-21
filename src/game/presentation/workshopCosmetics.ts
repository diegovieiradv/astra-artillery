import { CANYON_TRAIL_ID } from '@/game/data/campaignChallenges';

type Palette = Readonly<{ main: number; light: number; edge: number; spiral?: true }>;

const GLACIER: Palette = { main: 0x52bbed, light: 0xdaf9ff, edge: 0x456cb0 };
const FIRE: Palette = { main: 0xf96544, light: 0xffdb87, edge: 0x913f5f };
const WIND: Palette = { main: 0x64d1aa, light: 0xd9fff3, edge: 0x247968 };
const VOID: Palette = { main: 0xaf7bed, light: 0xf1caff, edge: 0x643c9b };
const GOLD: Palette = { main: 0xffc846, light: 0xffefb8, edge: 0x9e5a2b };

const skins: Readonly<Record<string, Palette>> = {
  skin_frost: GLACIER, skin_ember: FIRE, skin_void: VOID, skin_gold: GOLD,
};
const trails: Readonly<Record<string, Palette>> = {
  trail_ice: GLACIER, trail_fire: FIRE, trail_wind: WIND, trail_void: VOID,
  [CANYON_TRAIL_ID]: { main: 0x8c6acb, light: 0xbdf9e5, edge: 0x4a3677, spiral: true },
};
const impacts: Readonly<Record<string, Palette>> = {
  explosion_ice: GLACIER, explosion_fire: FIRE, explosion_void: VOID,
};

function select(map: Readonly<Record<string, Palette>>, id?: string) {
  return id && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : undefined;
}

/** Display-only choices. Defaults deliberately keep the arena's original art. */
export function getWorkshopCosmetics(equipped: Readonly<Record<string, string>> = {}) {
  return {
    skin: select(skins, equipped.skin),
    trail: select(trails, equipped.trail),
    impact: select(impacts, equipped.explosion),
  };
}

export type WorkshopFxPalette = Palette;
