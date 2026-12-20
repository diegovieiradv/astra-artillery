// UI-only timing: samples, impact positions and damage are unchanged.
export const PROJECTILE_PLAYBACK_RATE = 0.68;

export function advanceProjectileCursor(cursor: number, deltaMs: number, stepSeconds: number): number {
  return cursor + Math.max(0, Math.min(deltaMs, 100)) * PROJECTILE_PLAYBACK_RATE / (stepSeconds * 1000);
}
