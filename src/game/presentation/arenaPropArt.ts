import type * as Phaser from 'phaser';

type PropKind = 'crate' | 'rubble' | 'crystal';
type PropBounds = { x: number; y: number; width: number; height: number };
type Point = readonly [number, number];

/** Paints into a caller-owned layer without clearing its other props. Coordinates use a center AABB. */
export function drawArenaProp(
  graphics: Phaser.GameObjects.Graphics,
  kind: PropKind,
  bounds: PropBounds,
  durability: number,
  maxDurability: number,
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

  if (kind === 'crate') {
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
