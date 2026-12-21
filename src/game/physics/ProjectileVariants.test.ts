import { describe, expect, it } from 'vitest';
import { DEFAULT_BATTLE_CONFIG, type TrajectoryPoint } from '@/types/battle';
import { calculateTrajectory, getProjectilePhysicsConfig } from './Ballistics';
import { activeVariant, bounceTrajectory, fanTrajectories, mayBounce, terrainMaterial, CLUSTER_DAMAGE_SCALE } from './ProjectileVariants';

const down: TrajectoryPoint = { x: 600, y: 942, vx: 540, vy: 400, t: 1 };
describe('projéteis de campanha e treino', () => {
  it('isola efeitos à campanha ou treino, nunca ao disparo do rival ou normal', () => {
    expect(activeVariant('bounce_shot', true, true)).toBe('bounce_shot');
    expect(activeVariant('cluster_shot', true, false)).toBeNull();
    expect(activeVariant('piercing_shot', false, true)).toBeNull();
    expect(activeVariant('normal', true, true)).toBeNull();
  });

  it('quica uma única vez ao tocar a borda em descida, nunca na lateral ou material sólido/frágil', () => {
    const previous = { ...down, y: 938 };
    expect(mayBounce('ricochet', previous, down, 940, false)).toBe(true);
    expect(mayBounce('ricochet', previous, down, 940, true)).toBe(false);
    expect(mayBounce('ricochet', down, down, 940, false)).toBe(false);
    expect(mayBounce('ricochet', previous, { ...down, vy: -50 }, 940, false)).toBe(false);
    expect(mayBounce('solid', previous, down, 940, false)).toBe(false);
    expect(mayBounce('fragile', previous, down, 940, false)).toBe(false);
    const points = bounceTrajectory(down, 940, 0, DEFAULT_BATTLE_CONFIG, getProjectilePhysicsConfig('bounce_shot')!);
    expect(points[0]).toMatchObject({ x: 600, y: 936, vx: 410.4, vy: -248 });
    expect(points.slice(1).some(p => p.y < 920)).toBe(true);
    expect(points.slice(1).some(p => p.y >= 940)).toBe(true);
  });

  it('gera três fragmentos físicos distintos do mesmo ponto sem multiplicar orçamento de dano', () => {
    const center = { ...down, y: 300, vy: -100 };
    const paths = fanTrajectories(center, 0, DEFAULT_BATTLE_CONFIG, getProjectilePhysicsConfig('cluster_shot')!);
    expect(paths).toHaveLength(3);
    expect(paths.every(path => path[0].x === center.x && path[0].y === center.y)).toBe(true);
    expect(new Set(paths.map(path => path[12].y)).size).toBe(3);
    expect(CLUSTER_DAMAGE_SCALE).toBeLessThan(1);
  });

  it('classifica caixote como frágil, pedra e cristal como sólidos e a plataforma como ricochete', () => {
    expect(terrainMaterial('crate')).toBe('fragile');
    expect(terrainMaterial('rubble')).toBe('solid');
    expect(terrainMaterial('crystal')).toBe('solid');
    expect(terrainMaterial()).toBe('ricochet');
  });

  it('mantém a fórmula de lançamento padrão', () => {
    const points = calculateTrajectory({ angle: 0, power: 50, wind: 0, gravity: 980, startX: 100, startY: 800 },
      DEFAULT_BATTLE_CONFIG, getProjectilePhysicsConfig('normal'));
    expect(points[0]).toMatchObject({ x:100, y:800, vx:900, t:0 });
    expect(points[1].x).toBeGreaterThan(114);
    expect(points[1].y).toBeCloseTo(800.27, 2);
  });
});
