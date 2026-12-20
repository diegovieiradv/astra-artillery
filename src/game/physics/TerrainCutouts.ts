import type { PlatformBounds } from './ArenaTerrain';

export interface TerrainGrid extends PlatformBounds {
  rows: number;
  cols: number;
  cellWidth: number;
  cellHeight: number;
  occupied: Uint8Array;
  remaining: number;
}

export function createTerrainGrid(bounds: PlatformBounds, size = 12): TerrainGrid {
  const cols = Math.max(1, Math.ceil(bounds.width / size));
  const rows = Math.max(1, Math.ceil(bounds.height / size));
  return { ...bounds, cols, rows, cellWidth: bounds.width / cols, cellHeight: bounds.height / rows,
    occupied: new Uint8Array(cols * rows).fill(1), remaining: cols * rows };
}

export function terrainCellCenter(grid: TerrainGrid, col: number, row: number) {
  return {
    x: grid.x - grid.width / 2 + (col + .5) * grid.cellWidth,
    y: grid.y - grid.height / 2 + (row + .5) * grid.cellHeight,
  };
}

export function isTerrainCellSolid(grid: TerrainGrid, col: number, row: number): boolean {
  return col >= 0 && col < grid.cols && row >= 0 && row < grid.rows &&
    grid.occupied[row * grid.cols + col] === 1;
}

/** Current collider rectangles, merged horizontally and vertically where possible. */
export function terrainRuns(grid: TerrainGrid): PlatformBounds[] {
  const solids: PlatformBounds[] = [];
  let previous = new Map<string, PlatformBounds>();
  for (let row = 0; row < grid.rows; row++) {
    const segments = new Map<string, PlatformBounds>();
    for (let col = 0; col < grid.cols;) {
      if (!isTerrainCellSolid(grid, col, row)) { col++; continue; }
      const start = col;
      while (isTerrainCellSolid(grid, col, row)) col++;
      const key = `${start}:${col}`;
      const last = previous.get(key);
      if (last) {
        last.height += grid.cellHeight;
        last.y += grid.cellHeight / 2;
        segments.set(key, last);
      } else {
        const box = {
          x: grid.x - grid.width / 2 + ((start + col) / 2) * grid.cellWidth,
          y: terrainCellCenter(grid, start, row).y,
          width: (col - start) * grid.cellWidth, height: grid.cellHeight,
        };
        solids.push(box);
        segments.set(key, box);
      }
    }
    previous = segments;
  }
  return solids;
}

/** Removes just the cells whose centers lie inside the blast. Already open space stays open. */
export function carveTerrain(grid: TerrainGrid, x: number, y: number, radius: number) {
  const removed: { x: number; y: number }[] = [];
  const edgeX = Math.max(0, Math.abs(x - grid.x) - grid.width / 2);
  const edgeY = Math.max(0, Math.abs(y - grid.y) - grid.height / 2);
  if (edgeX * edgeX + edgeY * edgeY > radius * radius || grid.remaining === 0) return removed;
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      if (!isTerrainCellSolid(grid, col, row)) continue;
      const center = terrainCellCenter(grid, col, row);
      if ((x - center.x) ** 2 + (y - center.y) ** 2 <= radius * radius) {
        grid.occupied[row * grid.cols + col] = 0;
        grid.remaining--;
        removed.push(center);
      }
    }
  }
  return removed;
}

export function terrainContainsPoint(solids: readonly PlatformBounds[], x: number, y: number): boolean {
  return solids.some(p => Math.abs(x - p.x) <= p.width / 2 && Math.abs(y - p.y) <= p.height / 2);
}
