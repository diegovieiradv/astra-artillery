import type * as Phaser from 'phaser';
import type { WorkshopFxPalette } from '../presentation/workshopCosmetics';

type Smoke = { x: number; y: number; born: number; size: number; driftX: number; driftY: number; exhaust: boolean; palette?: WorkshopFxPalette };
type Flare = { x: number; y: number; born: number; bearing: number };
type Burst = { x: number; y: number; born: number; radius: number; phase: number; terrain: boolean; limited: boolean; palette?: WorkshopFxPalette };

const TAU = Math.PI * 2;
const MAX_PUFFS = 34;
const PUFF_MS = 630;
const BURST_MS = 680;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const interval = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** World-space visuals only: the projectile sprite and collision samples are never modified. */
export class RocketFx {
  private smoke: Smoke[] = [];
  private bursts: Burst[] = [];
  private flares: Flare[] = [];
  private emittedAt = -Infinity;
  private lastX = 0;
  private lastY = 0;
  private phase = 0;
  private trailPalette?: WorkshopFxPalette;
  private readonly behind: Phaser.GameObjects.Graphics;
  private readonly inFront: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.behind = scene.add.graphics().setDepth(8).setName('rocketSmoke');
    this.inFront = scene.add.graphics().setDepth(11).setName('rocketBurst');
  }

  private get limited(): boolean {
    return this.scene.registry.get('reducedBattleFx') === true || this.scene.registry.get('battleParticles') === false;
  }

  launch(x: number, y: number, bearing: number, now: number, palette?: WorkshopFxPalette): void {
    this.trailPalette = palette;
    this.emittedAt = -Infinity;
    this.phase = (this.phase + .618) % 1;
    this.flares.push({ x, y, bearing, born: now });
    if (this.flares.length > 3) this.flares.shift();
    if (!this.limited) {
      for (let i = 0; i < 5; i++) {
        const along = i * 9;
        this.pushPuff({
          x: x - Math.cos(bearing) * along + Math.sin(bearing) * (i % 2 ? 11 : -8),
          y: y - Math.sin(bearing) * along, born: now - i * 27, size: 11 + along / 3,
          driftX: -Math.cos(bearing) * (15 + i * 3), driftY: -13 - i * 2, exhaust: true, palette: this.trailPalette,
        });
      }
    }
  }

  travel(x: number, y: number, bearing: number, now: number, scale: number): void {
    if (this.limited) return;
    const offset = interval(12 * scale, 19, 32);
    const tx = x - Math.cos(bearing) * offset;
    const ty = y - Math.sin(bearing) * offset;
    const distance = Math.hypot(tx - this.lastX, ty - this.lastY);
    const dt = now - this.emittedAt;
    if (dt < 33 || (dt < 85 && distance < 20)) return;
    const swirl = Math.sin(now * .019 + this.phase * TAU);
    const sweep = this.trailPalette?.spiral ? 13 : 4;
    this.pushPuff({
      x: tx + Math.sin(bearing) * swirl * sweep,
      y: ty - Math.cos(bearing) * swirl * sweep,
      born: now, size: 10 + scale * 3,
      driftX: -Math.cos(bearing) * 17 + swirl * 10,
      driftY: -13 - Math.sin(bearing) * 10,
      exhaust: true, palette: this.trailPalette,
    });
    this.lastX = tx;
    this.lastY = ty;
    this.emittedAt = now;
  }

  impact(x: number, y: number, now: number, kind: 'terrain' | 'hit' | 'heavy' | 'miss', palette?: WorkshopFxPalette): void {
    const radius = kind === 'heavy' ? 165 : kind === 'terrain' ? 132 : kind === 'hit' ? 145 : 108;
    const limited = this.limited;
    this.bursts.push({ x, y, born: now, radius: limited ? radius * .77 : radius, phase: this.phase, terrain: kind === 'terrain', limited, palette });
    if (this.bursts.length > 3) this.bursts.shift();
    if (limited) return;
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU + this.phase;
      const d = 24 + (i % 3) * 8;
      this.pushPuff({
        x: x + Math.cos(angle) * d,
        y: y + Math.sin(angle) * d * .5,
        born: now + i * 11, size: 15 + (i % 4) * 3,
        driftX: Math.cos(angle) * 57, driftY: -29 + Math.sin(angle) * 19, exhaust: false, palette,
      });
    }
  }

  update(now: number): void {
    this.smoke = this.smoke.filter(puff => now - puff.born < PUFF_MS);
    this.bursts = this.bursts.filter(burst => now - burst.born < BURST_MS);
    this.flares = this.flares.filter(flare => now - flare.born < 225);
    this.behind.clear();
    this.inFront.clear();
    for (const puff of this.smoke) this.drawSmoke(puff, now);
    for (const flare of this.flares) this.drawFlare(flare, now);
    for (const burst of this.bursts) this.drawBurst(burst, now);
  }

  private pushPuff(puff: Smoke) {
    this.smoke.push(puff);
    if (this.smoke.length > MAX_PUFFS) this.smoke.shift();
  }

  private drawSmoke(puff: Smoke, now: number) {
    const age = now - puff.born;
    if (age < 0) return;
    const t = age / PUFF_MS;
    const x = puff.x + puff.driftX * t;
    const y = puff.y + puff.driftY * t - t * t * 20;
    const size = puff.size * (0.62 + t * 1.55);
    const opacity = (1 - t) ** 1.55 * (puff.exhaust ? .7 : .56);
    const g = this.behind;
    g.fillStyle(puff.palette?.edge ?? 0x413b59, opacity * .67).fillEllipse(x + 1, y + 3, size * 2.13, size * 1.56);
    g.fillStyle(puff.palette?.main ?? (puff.exhaust ? 0xc7c5d7 : 0xbf9ca0), opacity).fillEllipse(x, y, size * 1.98, size * 1.5);
    g.fillStyle(puff.palette?.light ?? 0xfff2dc, opacity * .82).fillEllipse(x - size * .24, y - size * .31, size * 1.32, size * 1.07);
    g.fillStyle(0x9c8fae, opacity * .66).fillCircle(x + size * .48, y + size * .05, size * .51);
    if (puff.exhaust && puff.palette?.spiral && age < 280) {
      this.star(g, x - size * .43, y - size * .42, size * .58, 4, .39, t * TAU, puff.palette.light, puff.palette.edge, opacity);
    }
    if (puff.exhaust && age < 165) {
      g.fillStyle(0xffaa57, .72 * (1 - age / 165)).fillCircle(x + size * .14, y - 2, size * .29);
    }
  }

  private star(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number,
    points: number, inner: number, angle: number, fill: number, edge: number, alpha: number) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = angle + i * Math.PI / points;
      const r = radius * (i % 2 ? inner : 1);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle(fill, alpha).fillPath();
    g.lineStyle(3, edge, alpha * .9).strokePath();
  }

  private drawFlare(flare: Flare, now: number) {
    const t = (now - flare.born) / 225;
    const a = 1 - t;
    const g = this.inFront;
    const tipX = flare.x + Math.cos(flare.bearing) * 17;
    const tipY = flare.y + Math.sin(flare.bearing) * 17;
    g.fillStyle(0xf49261, a * .52).fillCircle(flare.x, flare.y, 15 + t * 19);
    this.star(g, tipX, tipY, 27 + 12 * t, 7, .43, flare.bearing, 0xffbf5a, 0x6c3b56, a);
    this.star(g, tipX, tipY, 15 + 8 * t, 5, .46, flare.bearing, 0xfff6d0, 0xffd38b, a);
  }

  private drawBurst(b: Burst, now: number) {
    const age = now - b.born;
    const t = age / BURST_MS;
    const grow = easeOut(t);
    const a = 1 - t;
    const g = this.inFront;
    const ring = b.radius * (.16 + grow * .84);
    const color = b.palette?.light ?? (b.terrain ? 0xffc178 : 0xffbb62);
    if (age > 28) {
      g.lineStyle(8 * a + 2, 0x56354e, a * .54).strokeCircle(b.x, b.y, ring);
      g.lineStyle(4 * a + 1, color, a * .87).strokeCircle(b.x, b.y, ring - 1);
    }

    const cloud = b.radius * (.26 + grow * .48);
    const lobes = b.limited ? 4 : 8;
    for (let i = 0; i < lobes; i++) {
      const angle = i / lobes * TAU + b.phase;
      const x = b.x + Math.cos(angle) * cloud * .58;
      const y = b.y + Math.sin(angle) * cloud * .61 - grow * 18;
      const radius = cloud * (.26 + (i % 3) * .055);
      const alpha = a * (i % 2 ? .84 : .76);
      g.fillStyle(b.palette?.edge ?? 0x62364f, alpha * .82).fillCircle(x + 3, y + 4, radius + 3);
      g.fillStyle(b.palette?.main ?? (i % 2 ? 0xf28c55 : 0xe66a4f), alpha).fillCircle(x, y, radius);
      g.fillStyle(b.palette?.light ?? 0xffbe70, alpha * .8).fillCircle(x - radius * .18, y - radius * .2, radius * .71);
    }

    if (t < .61) {
      const alpha = 1 - t / .61;
      this.star(g, b.x, b.y - 8, b.radius * (.29 + grow * .37), 9, .58, b.phase,
        b.palette?.main ?? 0xffbc55, b.palette?.edge ?? 0x9b5060, alpha);
      this.star(g, b.x, b.y - 7, b.radius * (.15 + grow * .23), 7, .46, b.phase + .13,
        b.palette?.light ?? 0xfff0b0, b.palette?.main ?? 0xffdf91, alpha);
    }

    if (!b.limited) {
      for (let i = 0; i < 15; i++) {
        const angle = (i / 15) * TAU + b.phase * 3;
        const distance = (30 + b.radius * (.56 + (i % 4) * .12)) * grow;
        const ex = b.x + Math.cos(angle) * distance;
        const ey = b.y + Math.sin(angle) * distance + t * t * 29;
        const length = (12 + i % 4 * 4) * a;
        g.lineStyle(3.6 * a + .5, i % 3 === 0 ? 0xfff1b7 : color, a * .9)
          .lineBetween(ex, ey, ex - Math.cos(angle) * length, ey - Math.sin(angle) * length);
      }
    }
  }
}
