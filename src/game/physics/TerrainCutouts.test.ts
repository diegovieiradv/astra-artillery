import { describe, it, expect } from 'vitest';
import { carveTerrain, createTerrainGrid, terrainContainsPoint, terrainRuns } from './TerrainCutouts';

describe('destruição localizada', () => {
  const bar = { x: 960, y: 500, width: 200, height: 40 };
  const solid = (grid: ReturnType<typeof createTerrainGrid>, x: number, y: number) =>
    terrainContainsPoint(terrainRuns(grid), x, y);

  it('tem uma superfície contínua antes do primeiro impacto', () => {
    expect(terrainRuns(createTerrainGrid(bar))).toEqual([bar]);
  });

  it('abre um vão atravessável e conserva sólidos dos dois lados', () => {
    const grid = createTerrainGrid(bar);
    expect(carveTerrain(grid, 960, 480, 55).length).toBeGreaterThan(0);
    for (let y = 480; y <= 520; y++) expect(solid(grid, 960, y)).toBe(false);
    expect(solid(grid, 875, 500)).toBe(true);
    expect(solid(grid, 1045, 500)).toBe(true);
    const previous = grid.remaining;
    expect(carveTerrain(grid, 960, 480, 55)).toHaveLength(0);
    expect(grid.remaining).toBe(previous);
  });

  it('impacto na borda arranca uma parte e impactos seguintes ampliam a falha', () => {
    const grid = createTerrainGrid(bar);
    expect(carveTerrain(grid, 870, 480, 49).length).toBeGreaterThan(0);
    const first = grid.remaining;
    expect(first).toBeGreaterThan(0);
    expect(solid(grid, 1025, 500)).toBe(true);
    expect(carveTerrain(grid, 1033, 490, 57).length).toBeGreaterThan(0);
    expect(grid.remaining).toBeLessThan(first);
    expect(solid(grid, 1033, 499)).toBe(false);
    expect(solid(grid, 954, 501)).toBe(true);
  });

  it('permite quebrar toda a peça sem resíduos de colisão', () => {
    const grid = createTerrainGrid({ x: 100, y: 100, width: 40, height: 42 });
    expect(carveTerrain(grid, 800, 800, 45)).toHaveLength(0);
    carveTerrain(grid, 100, 100, 45);
    expect(grid.remaining).toBe(0);
    expect(terrainRuns(grid)).toEqual([]);
  });
});
