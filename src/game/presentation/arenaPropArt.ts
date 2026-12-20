import type * as Phaser from 'phaser';
import { LEVELS } from '../data/levels';

type PropKind = 'crate' | 'rubble' | 'crystal';
type PropBounds = { x: number; y: number; width: number; height: number };
type Point = readonly [number, number];

// Silhouettes are normalized inside the same physical envelope. Each region has
// its own lightweight, heavy and pulse obstacle, not a texture recolor.
const THEMES = {
  crystal_desert: { forms: ['urn', 'dune', 'obelisk'], colors: [0xc48856, 0xc5a568, 0x8edbd7] },
  frozen_peaks: { forms: ['chest', 'ice', 'spire'], colors: [0x80a8b9, 0xa0deee, 0x9ebaee] },
  ember_lands: { forms: ['drum', 'basalt', 'vent'], colors: [0xb06349, 0x95645b, 0xfb965d] },
  sky_kingdom: { forms: ['basket', 'pillar', 'orb'], colors: [0xcfaa7c, 0xc6abd8, 0xc8b6fc] },
  dark_citadel: { forms: ['coffer', 'ruin', 'idol'], colors: [0x857184, 0x766b8b, 0xbc8df4] },
} as const;
type Theme = keyof typeof THEMES;
type PropForm = (typeof THEMES)[Theme]['forms'][number];
const SILHOUETTES: Record<PropForm, readonly Point[]> = {
  urn: [[.25,.10],[.74,.10],[.69,.25],[.90,.52],[.84,.83],[.68,.96],[.33,.96],[.16,.82],[.11,.53],[.30,.26]],
  chest: [[.05,.37],[.19,.11],[.78,.11],[.95,.37],[.92,.93],[.07,.93]],
  drum: [[.17,.10],[.83,.10],[.94,.26],[.89,.75],[.79,.95],[.21,.95],[.11,.75],[.06,.26]],
  basket: [[.08,.27],[.29,.27],[.33,.08],[.68,.08],[.73,.27],[.92,.27],[.81,.94],[.18,.94]],
  coffer: [[.06,.31],[.18,.31],[.31,.10],[.69,.10],[.82,.31],[.94,.31],[.94,.94],[.06,.94]],
  dune: [[.04,.92],[.03,.63],[.25,.49],[.42,.49],[.51,.26],[.78,.21],[.93,.42],[.97,.91]],
  ice: [[.04,.93],[.07,.61],[.27,.38],[.49,.47],[.64,.10],[.87,.21],[.96,.49],[.89,.93]],
  basalt: [[.03,.94],[.11,.54],[.26,.55],[.29,.18],[.54,.11],[.61,.28],[.79,.24],[.82,.54],[.96,.59],[.96,.93]],
  pillar: [[.07,.94],[.03,.79],[.19,.62],[.34,.57],[.46,.32],[.69,.11],[.88,.19],[.95,.33],[.72,.73],[.93,.80],[.95,.95]],
  ruin: [[.04,.94],[.06,.47],[.19,.48],[.21,.33],[.35,.35],[.39,.15],[.64,.18],[.64,.37],[.85,.34],[.95,.94]],
  obelisk: [[.09,.95],[.16,.79],[.35,.73],[.28,.31],[.47,.07],[.70,.25],[.63,.72],[.87,.80],[.94,.95]],
  spire: [[.06,.94],[.19,.59],[.36,.68],[.44,.29],[.64,.05],[.78,.48],[.93,.61],[.95,.95]],
  vent: [[.04,.93],[.22,.66],[.33,.62],[.32,.42],[.49,.13],[.57,.38],[.70,.23],[.75,.60],[.93,.70],[.95,.93]],
  orb: [[.08,.93],[.15,.77],[.43,.71],[.14,.58],[.06,.38],[.28,.16],[.55,.10],[.83,.25],[.95,.44],[.78,.60],[.57,.71],[.88,.77],[.94,.93]],
  idol: [[.09,.95],[.14,.83],[.34,.76],[.23,.61],[.25,.22],[.36,.10],[.67,.10],[.79,.24],[.77,.62],[.65,.76],[.87,.85],[.94,.95]],
};

const regions = new Map(LEVELS.map(level => [level.arenaId, level.regionId]));
export function arenaPropIllustration(arenaId: string, kind: PropKind) {
  const region = regions.get(arenaId) as Theme | undefined;
  if (!region || !Object.hasOwn(THEMES, region)) return undefined;
  const theme = THEMES[region];
  const i = kind === 'crate' ? 0 : kind === 'rubble' ? 1 : 2;
  return { form: theme.forms[i], points: SILHOUETTES[theme.forms[i]], color: theme.colors[i] };
}

/** Paints into a caller-owned layer without clearing its other props. Coordinates use a center AABB. */
export function drawArenaProp(
  graphics: Phaser.GameObjects.Graphics,
  kind: PropKind,
  bounds: PropBounds,
  durability: number,
  maxDurability: number,
  arenaId = 'arena_1',
): void {
  const { x, y, width: w, height: h } = bounds;
  if (w <= 0 || h <= 0 || durability <= 0) return;
  const left = x - w / 2;
  const top = y - h / 2;
  const thickness = Math.min(w, h);
  const outline = Math.min(2.5, thickness * 0.035);
  const ink = kind === 'crate' ? 0x503034 : kind === 'rubble' ? 0x464052 : 0x413355;
  const xx = (u: number) => left + u * w;
  const yy = (v: number) => top + v * h;

  function poly(fill: number, pts: readonly Point[], border: number | null = ink) {
    graphics.beginPath();
    pts.forEach(([u, v], i) => {
      if (i === 0) graphics.moveTo(xx(u), yy(v));
      else graphics.lineTo(xx(u), yy(v));
    });
    graphics.closePath();
    graphics.fillStyle(fill).fillPath();
    if (border !== null) graphics.lineStyle(outline, border).strokePath();
  }

  function line(color: number, thicknessFactor: number, pts: readonly Point[]) {
    graphics.lineStyle(outline * thicknessFactor, color).beginPath();
    pts.forEach(([u, v], i) => {
      if (i === 0) graphics.moveTo(xx(u), yy(v));
      else graphics.lineTo(xx(u), yy(v));
    });
    graphics.strokePath();
  }

  function dot(color: number, u: number, v: number, r: number, alpha = 1) {
    graphics.fillStyle(color, alpha).fillCircle(xx(u), yy(v), thickness * r);
  }

  const illustration = arenaPropIllustration(arenaId, kind);
  if (illustration) {
    if (kind === 'crystal') dot(illustration.color,.50,.40,.41,.15);
    poly(illustration.color, illustration.points);
    if (kind === 'crate') {
      line(0x513748,1.5,[[.20,.54],[.80,.54]]);
      line(0xffdf9d, .75,[[.28,.36],[.64,.34],[.72,.40]]);
      poly(0xe7c496, [[.44,.48],[.57,.48],[.57,.69],[.44,.69]]);
      dot(ink,.51,.57,.025);
    } else if (kind === 'rubble') {
      poly(0xffd9b6,[[.19,.67],[.35,.51],[.52,.50],[.60,.31],[.76,.37],[.64,.60],[.41,.64],[.29,.78]],null);
      line(ink,.70,[[.22,.77],[.42,.64],[.48,.73],[.70,.60],[.81,.74]]);
      dot(ink,.67,.80,.023);
    } else {
      poly(0xffedcd,[[.51,.25],[.67,.43],[.53,.62],[.39,.46]]);
      line(0xffffff,.80,[[.51,.33],[.46,.43],[.53,.53]]);
      line(ink,.95,[[.28,.84],[.48,.79],[.72,.85]]);
      dot(0xffedcd,.80,.19,.02);
    }
  } else if (kind === 'crate') {
    poly(0x966048, [[.05,.13],[.90,.10],[.95,.18],[.95,.92],[.89,.96],[.09,.96],[.05,.88]]);
    poly(0xb67c52, [[.13,.22],[.86,.19],[.87,.86],[.13,.88]]);
    line(0x825044, .65, [[.14,.43],[.86,.41]]);
    line(0x825044, .65, [[.14,.66],[.86,.64]]);
    line(0xdda26a, .6, [[.19,.35],[.37,.33],[.42,.35],[.51,.33]]);
    line(0xdda26a, .6, [[.58,.71],[.74,.70],[.81,.72]]);
    poly(0xd79759, [[.14,.86],[.20,.91],[.87,.29],[.82,.21]]);
    poly(0xe3a866, [[.14,.23],[.19,.18],[.88,.83],[.83,.90]]);
    for (const [u,v] of [[.12,.20],[.87,.17],[.12,.88],[.88,.88]] as const) {
      dot(ink,u,v,.033);
      dot(0xffd294,u-.008,v-.015,.012);
    }
    line(0xe5a86a,.8,[[.11,.14],[.85,.12]]);
  } else if (kind === 'rubble') {
    poly(0x796278, [[.05,.74],[.18,.55],[.37,.57],[.50,.73],[.47,.94],[.09,.94]]);
    poly(0x8a7282, [[.39,.74],[.55,.54],[.84,.57],[.95,.75],[.88,.94],[.49,.94]]);
    poly(0x9d828b, [[.22,.55],[.29,.27],[.48,.13],[.70,.17],[.81,.42],[.70,.66],[.43,.75]]);
    poly(0xc7a69e, [[.30,.29],[.49,.16],[.69,.20],[.72,.28],[.55,.34],[.42,.53],[.25,.53]], null);
    poly(0x705a72, [[.49,.64],[.70,.57],[.79,.43],[.69,.64],[.44,.73]], null);
    poly(0xb99697, [[.08,.73],[.19,.59],[.32,.60],[.34,.70],[.18,.80]], null);
    line(0xc5a2a0,.6,[[.60,.72],[.78,.67],[.87,.72]]);
    dot(0xe0b7a5,.48,.40,.033);
    dot(0x584859,.20,.83,.025);
    dot(0xc5a2a0,.73,.82,.026);
  } else {
    dot(0xcbaeff,.50,.38,.34,.10);
    dot(0xcbaeff,.50,.38,.27,.14);
    poly(0x857085, [[.16,.75],[.28,.67],[.73,.67],[.85,.75],[.91,.90],[.84,.95],[.16,.95],[.09,.90]]);
    poly(0xb7a2a0, [[.18,.77],[.30,.70],[.70,.70],[.83,.77],[.71,.84],[.29,.84]], null);
    poly(0x9a7cc0, [[.28,.58],[.20,.45],[.27,.28],[.38,.38],[.65,.37],[.74,.25],[.81,.42],[.71,.65],[.49,.77]]);
    poly(0xc9a3f2, [[.32,.44],[.37,.19],[.52,.06],[.65,.18],[.71,.41],[.61,.62],[.48,.75],[.37,.64]]);
    poly(0xffdafa, [[.39,.21],[.52,.09],[.55,.33],[.48,.66],[.34,.43]], null);
    poly(0x9674c3, [[.55,.33],[.68,.40],[.59,.61],[.49,.71]], null);
    line(0xfff0dc,1.15,[[.52,.14],[.54,.31],[.48,.57]]);
    dot(0xffebfb,.29,.17,.018);
    dot(0xffebfb,.75,.14,.024);
    dot(0xdbbaff,.77,.55,.016);
  }

  const damage = 1 - Math.max(0, Math.min(1, durability / Math.max(maxDurability, 1)));
  if (damage > 0) {
    const cracks: Record<PropKind, readonly Point[]> = {
      crate: [[.81,.34],[.64,.43],[.62,.53],[.54,.57],[.56,.70],[.48,.76]],
      rubble: [[.67,.31],[.54,.40],[.56,.49],[.45,.55],[.47,.62],[.39,.68]],
      crystal: [[.61,.26],[.52,.35],[.56,.44],[.46,.49],[.48,.58],[.44,.65]],
    };
    const trace = cracks[kind];
    const crack = kind === 'crystal' ? 0x60498a : ink;
    line(crack, damage > .65 ? 1.3 : .85, trace.slice(0, damage > .4 ? 6 : 4));
    if (damage > .5) line(crack,.75,[trace[2],[.70,.51],[.73,.62]]);
    if (damage > .7 && kind !== 'crystal') {
      line(ink,.68,[[.23,.74],[.29,.79],[.27,.86]]);
    }
  }
}
