import { describe, expect, it } from 'vitest';
import { advanceProjectileCursor } from './ProjectilePlayback';

describe('reprodução visual do projétil', () => {
  it('avança na mesma velocidade visual em 30, 60 e 120 fps', () => {
    for (const fps of [30, 60, 120]) {
      let cursor = 0;
      for (let i = 0; i < fps; i++) cursor = advanceProjectileCursor(cursor, 1000 / fps, 1 / 60);
      expect(cursor).toBeCloseTo(40.8, 6);
    }
  });

  it('não pula o voo depois de um grande atraso da aba', () => {
    expect(advanceProjectileCursor(0, 5000, 1 / 60)).toBeCloseTo(4.08, 6);
    expect(advanceProjectileCursor(8, -1, 1 / 60)).toBe(8);
  });
});
