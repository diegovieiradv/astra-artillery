import type { BattleConfig, ProjectilePhysicsConfig, ProjectileTypeId, TrajectoryPoint } from '@/types/battle';
import { calculateTrajectoryFromVelocity } from './Ballistics';
import type { ArenaPropKind } from '../maps/arenaProps';

export type TerrainMaterial = 'fragile' | 'solid' | 'ricochet';

export const terrainMaterial = (kind?: ArenaPropKind): TerrainMaterial =>
  kind === 'crate' ? 'fragile' : kind ? 'solid' : 'ricochet';

export function activeVariant(type: ProjectileTypeId, player: boolean, campaignOrTraining: boolean) {
  if (!player || !campaignOrTraining) return null;
  return type === 'bounce_shot' || type === 'cluster_shot' || type === 'piercing_shot' ? type : null;
}

export const CLUSTER_ARM_TIME = 0.37;
export const CLUSTER_DAMAGE_SCALE = .78;
export const CLUSTER_TERRAIN_SCALE = .58;

export function mayBounce(material: TerrainMaterial, previous: TrajectoryPoint | undefined, point: TrajectoryPoint,
  surfaceY: number, alreadyBounced: boolean) {
  return material === 'ricochet' && !alreadyBounced && previous !== undefined &&
    point.vy > 45 && previous.y < surfaceY && point.y >= surfaceY;
}

export function bounceTrajectory(point: TrajectoryPoint, surfaceY: number, wind: number, config: BattleConfig,
  profile: ProjectilePhysicsConfig) {
  return calculateTrajectoryFromVelocity(
    { x: point.x, y: surfaceY - 4, vx: point.vx * .76, vy: -Math.max(155, point.vy * .62), t: 0 }, wind, config, profile,
  );
}

export function fanTrajectories(point: TrajectoryPoint, wind: number, config: BattleConfig, profile: ProjectilePhysicsConfig) {
  return [-.23, 0, .23].map(angle => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return calculateTrajectoryFromVelocity({
      x: point.x, y: point.y, vx: (point.vx * c - point.vy * s) * .82,
      vy: (point.vx * s + point.vy * c) * .82, t: 0,
    }, wind, config, profile);
  });
}
