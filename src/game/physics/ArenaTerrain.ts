export interface PlatformBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const PLATFORM_DURABILITY = 2;
const FRACTURE_RADIUS = 54;

export function blastTouchesPlatform(bounds: PlatformBounds, x: number, y: number): boolean {
  const dx = Math.max(0, Math.abs(x - bounds.x) - bounds.width / 2);
  const dy = Math.max(0, Math.abs(y - bounds.y) - bounds.height / 2);
  return dx * dx + dy * dy <= FRACTURE_RADIUS * FRACTURE_RADIUS;
}

export function damagePlatform(durability: number, bounds: PlatformBounds, x: number, y: number): number {
  if (!durability || !blastTouchesPlatform(bounds, x, y)) return durability;
  return durability - 1;
}
