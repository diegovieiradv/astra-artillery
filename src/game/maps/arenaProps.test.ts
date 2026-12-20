import { describe, expect, it } from 'vitest';
import { arenaProps, crystalImpulse } from './arenaProps';
import { getArena } from './arenas';
import { LEVELS } from '../data/levels';
import { arenaPropIllustration } from '../presentation/arenaPropArt';
import { carveTerrain, createTerrainGrid, terrainContainsPoint, terrainRuns } from '../physics/TerrainCutouts';
import { damagePlatform } from '../physics/ArenaTerrain';
import { calculateTrajectory, getProjectilePhysicsConfig } from '../physics/Ballistics';

describe('obstáculos das arenas', () => {
  const arena = getArena('arena_1');
  const props = arenaProps(arena.id);

  it('distribui exatamente três obstáculos distintos nas 30 arenas, incluindo chefes', () => {
    expect(props.map(p => p.kind)).toEqual(['crate', 'rubble', 'crystal']);
    expect(new Set(props.map(p => p.id)).size).toBe(3);
    expect(arenaProps('unknown')).toEqual([]);
    for (const { arenaId } of LEVELS) {
      const geometry = getArena(arenaId);
      const placed = arenaProps(arenaId);
      expect(placed.map(p => p.kind).sort(), arenaId).toEqual(['crate', 'crystal', 'rubble']);
      expect(new Set(placed.map(p => p.id)).size, arenaId).toBe(placed.length);
      for (const p of placed) {
        expect(Math.abs(p.x - geometry.playerStartX), p.id).toBeGreaterThan(p.width / 2 + 90);
        expect(Math.abs(p.x - geometry.cpuStartX), p.id).toBeGreaterThan(p.width / 2 + 90);
        const seat = p.support && geometry.platforms.find(q => q.x === p.support?.x && q.y === p.support?.y);
        expect(p.y + p.height / 2, p.id).toBe(seat ? seat.y - seat.height / 2 : Math.min(geometry.groundY, 940));
        for (const q of [...geometry.platforms, ...placed.filter(other => other.id !== p.id)]) {
          expect(Math.abs(p.x - q.x) >= (p.width + q.width) / 2 ||
            Math.abs(p.y - q.y) >= (p.height + q.height) / 2, p.id).toBe(true);
        }
      }
    }
  });

  it('usa 15 silhuetas regionais inéditas, sem mudar as ilustrações de Aether', () => {
    const forms = new Set<string>();
    const contours = new Set<string>();
    for (const level of LEVELS) for (const prop of arenaProps(level.arenaId)) {
      const art = arenaPropIllustration(level.arenaId, prop.kind);
      if (level.regionId === 'green_valley') expect(art).toBeUndefined();
      else {
        expect(art).toBeDefined();
        forms.add(art!.form);
        contours.add(JSON.stringify(art!.points));
        expect(art!.points.every(point => point.every(n => n >= 0 && n <= 1))).toBe(true);
      }
    }
    expect(forms.size).toBe(15);
    expect(contours.size).toBe(15);
  });

  it('registra colisão e permite destruir/desobstruir os 90 obstáculos', () => {
    let total = 0;
    for (const level of LEVELS) for (const prop of arenaProps(level.arenaId)) {
      const grid = createTerrainGrid(prop);
      expect(terrainContainsPoint(terrainRuns(grid), prop.x, prop.y), prop.id).toBe(true);
      let hp = prop.durability;
      while (hp > 0) hp = damagePlatform(hp, prop, prop.x, prop.y);
      carveTerrain(grid, prop.x, prop.y, Math.hypot(prop.width, prop.height));
      expect(terrainRuns(grid), prop.id).toHaveLength(0);
      total++;
    }
    expect(total).toBe(90);
  });

  it('assenta a cobertura no chão ou na plataforma, sem bloquear os pontos de entrada', () => {
    for (const prop of props) {
      expect(Math.abs(prop.x - arena.playerStartX)).toBeGreaterThan(prop.width / 2 + 50);
      expect(Math.abs(prop.x - arena.cpuStartX)).toBeGreaterThan(prop.width / 2 + 50);
      const support = prop.support && arena.platforms.find(
        p => p.x === prop.support?.x && p.y === prop.support?.y,
      );
      expect(prop.y + prop.height / 2).toBe(support ? support.y - support.height / 2 : 940);
      if (support) {
        expect(Math.abs(prop.x - support.x) + prop.width / 2).toBeLessThan(support.width / 2);
      }
    }
  });

  it('quebra madeira em um impacto, cristal em dois e pedra em três', () => {
    for(const prop of props) {
      let hit = prop.durability;
      for(let n = 1; n <= prop.durability; n++) {
        hit = damagePlatform(hit, prop, prop.x, prop.y);
        expect(hit).toBe(prop.durability - n);
      }
    }
  });

  it('permite atingir cada tipo de cobertura com a mira normal, sem outra caixa interceptar todos os tiros', () => {
    const shapes = [...arena.platforms.map(p => ({ ...p, kind: 'platform' })), ...props];
    const reachable = new Set<string>();
    for (let angle = 0; angle <= 86; angle += 2) {
      for (let power = 50; power <= 100; power += 2) {
        const path = calculateTrajectory({
          angle, power, wind: 0, gravity: 980, startX: arena.playerStartX, startY: 880,
        }, undefined, getProjectilePhysicsConfig('normal'));
        for (const { x, y } of path) {
          if (x > 1940 || y >= 940 || Math.hypot(x - arena.cpuStartX, y - 910) < 36) break;
          const hit = shapes.find(p => Math.abs(x - p.x) <= p.width / 2 && Math.abs(y - p.y) <= p.height / 2);
          if (hit) { reachable.add(hit.kind); break; }
        }
      }
    }
    expect([...reachable]).toEqual(expect.arrayContaining(['crate', 'rubble', 'crystal']));
  });

  it('empurra para longe só quem está no raio da estátua', () => {
    const statue = props.find(p => p.kind === 'crystal')!;
    expect(crystalImpulse(statue.x, statue.y, arena.cpuStartX, 940)?.x).toBeGreaterThan(0);
    expect(crystalImpulse(statue.x, statue.y, statue.x - 20, statue.y)?.x).toBeLessThan(0);
    expect(crystalImpulse(statue.x, statue.y, arena.playerStartX, 940)).toBeNull();
    expect(crystalImpulse(statue.x, statue.y, statue.x, statue.y)?.y).toBeLessThan(0);
  });
});
