import type * as Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { RocketFx } from './RocketFx';

function makeFx(limited = false) {
  const graphics = () => {
    const g = {
      clear: vi.fn(), setDepth: vi.fn(), setName: vi.fn(),
      fillStyle: vi.fn(), lineStyle: vi.fn(), fillEllipse: vi.fn(), fillCircle: vi.fn(),
      lineBetween: vi.fn(), strokeCircle: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
      lineTo: vi.fn(), closePath: vi.fn(), fillPath: vi.fn(), strokePath: vi.fn(),
    };
    for (const f of Object.values(g)) f.mockReturnValue(g);
    return g;
  };
  const smoke = graphics();
  const burst = graphics();
  const addGraphics = vi.fn().mockReturnValueOnce(smoke).mockReturnValueOnce(burst);
  const scene = { registry: { get: (key: string) => key === 'reducedBattleFx' ? limited : undefined },
    add: { graphics: addGraphics } } as unknown as Phaser.Scene;
  return { fx: new RocketFx(scene), smoke, burst };
}

describe('efeito de disparo', () => {
  it('desenha fumaça ao longo do voo e deixa as nuvens sumirem depois', () => {
    const { fx, smoke } = makeFx();
    fx.launch(100, 200, 0, 100);
    fx.travel(155, 200, 0, 140, 1.5);
    fx.travel(196, 200, 0, 185, 1.5);
    fx.update(200);
    expect(smoke.fillEllipse.mock.calls.length).toBeGreaterThan(15);
    smoke.fillEllipse.mockClear();
    fx.update(1000);
    expect(smoke.fillEllipse).not.toHaveBeenCalled();
  });

  it('mantém a explosão no impacto e reduz fumaça e faíscas no modo de movimento reduzido', () => {
    const normal = makeFx();
    const reduced = makeFx(true);
    for (const { fx } of [normal, reduced]) {
      fx.launch(120, 230, .3, 0);
      fx.travel(180, 260, .3, 55, 1.5);
      fx.impact(210, 300, 100, 'terrain');
      fx.update(190);
    }
    expect(normal.burst.strokeCircle).toHaveBeenCalledWith(210, 300, expect.any(Number));
    expect(normal.burst.lineBetween.mock.calls.length).toBeGreaterThan(5);
    expect(reduced.burst.strokeCircle).toHaveBeenCalledWith(210, 300, expect.any(Number));
    expect(reduced.smoke.fillEllipse).not.toHaveBeenCalled();
    expect(reduced.burst.lineBetween).not.toHaveBeenCalled();
  });
});
