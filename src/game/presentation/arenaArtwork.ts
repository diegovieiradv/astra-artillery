// Keep this revision in sync with the offline assets in public/sw.js.
export const ARENA_ART_REVISION = '2';

export function arenaArtworkUrl(arenaId: string): string {
  return `/maps/${arenaId}_bg.svg?art=${ARENA_ART_REVISION}`;
}
