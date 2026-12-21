import { describe, expect, it } from 'vitest';
import { guidedFeedback } from './guidedTraining';
import { trainingScenario, trainingTarget, type ModeShot } from './offlineModes';
import { getTrainingMode } from './trainingMode';
import { calculateTrajectory } from '../physics/Ballistics';

const miss: ModeShot = { hit: false, precise: false, wind: 0, range: 190, projectile: 'normal' };
const hit: ModeShot = { ...miss, hit: true };

describe('treinos guiados', () => {
  it('exige o impacto no alvo para concluir ângulo e não avança com erro', () => {
    const config = getTrainingMode('guided_angle')!;
    expect(trainingScenario(config, [miss], 5)).toEqual({ distance: 490, wind: 0, projectile: 'normal' });
    expect(trainingTarget(config, [miss])).toBe(false);
    expect(trainingTarget(config, [miss, hit])).toBe(true);
  });

  it('move o alvo após o acerto perto e exige o segundo acerto', () => {
    const config = getTrainingMode('guided_power')!;
    expect(trainingScenario(config, [miss], 1).distance).toBe(330);
    expect(trainingScenario(config, [miss, hit], 2).distance).toBe(650);
    expect(trainingTarget(config, [hit, miss])).toBe(false);
    expect(trainingTarget(config, [hit, miss, hit])).toBe(true);
  });

  it('inverte o vento apenas após acertar e exige acertar nas duas direções', () => {
    const config = getTrainingMode('guided_wind')!;
    expect(trainingScenario(config, [miss], 1).wind).toBe(3.7);
    expect(trainingScenario(config, [hit, miss], 2).wind).toBe(-3.7);
    expect(trainingTarget(config, [hit, miss])).toBe(false);
    expect(trainingTarget(config, [hit, miss, hit])).toBe(true);
  });

  it('tem soluções no jogo com a mesma mira e forças de carga diferentes', () => {
    const solutions = (distance: number, wind: number, radius: number) =>
      Array.from({ length: 81 }, (_, step) => step + 20).filter(power => {
        const flight = calculateTrajectory({ angle: 45, power, wind, gravity: 980, startX: 400, startY: 840 });
        return flight.some(({ x, y }) => y <= 900 && Math.hypot(x - (400 + distance), y - 878) <= radius);
      });
    const near = solutions(330, 0, 45);
    const far = solutions(650, 0, 45);
    expect(near.length).toBeGreaterThan(0);
    expect(far.length).toBeGreaterThan(0);
    expect(Math.max(...near)).toBeLessThan(Math.min(...far));
    expect(solutions(490, 0, 45).length).toBeGreaterThan(0);
    expect(solutions(500, 3.7, 30).length).toBeGreaterThan(0);
    expect(solutions(500, -3.7, 30).length).toBeGreaterThan(0);
  });

  it('distingue um tiro curto de um longo e orienta a próxima ação', () => {
    const impact = { attempt: 1, hits: 0, hit: false, angle: 158, pastTarget: -125 };
    expect(guidedFeedback('angle', impact).message).toContain('Suba um pouco a mira');
    expect(guidedFeedback('power', impact).message).toContain('Segure a carga');
    expect(guidedFeedback('power', { ...impact, pastTarget: 125 }).message).toContain('Solte a carga');
    expect(guidedFeedback('wind', impact).message).toContain('Observe a seta');
    expect(guidedFeedback('wind', { ...impact, hits: 1, hit: true }).message).toContain('vento mudou de lado');
  });
});

describe('lições avançadas', () => {
  it('não aprova acerto direto no treino de ricochete', () => {
    const config = getTrainingMode('guided_ricochet')!;
    expect(trainingScenario(config, [], 1).projectile).toBe('bounce_shot');
    expect(trainingTarget(config, [hit])).toBe(false);
    const bounced = { ...hit, ricochetHit: true };
    expect(trainingTarget(config, [bounced])).toBe(true);
  });

  it('exige um acerto desde a nova posição', () => {
    const config = getTrainingMode('guided_reposition')!;
    expect(trainingTarget(config, [hit])).toBe(false);
    expect(trainingTarget(config, [{ ...miss, repositioned: true }, hit])).toBe(false);
    expect(trainingTarget(config, [{ ...hit, repositioned: true }])).toBe(true);
  });

  it('distingue a barreira e a distância sem chamar todo erro de quase acerto', () => {
    const common = { attempt: 1, hits: 0, hit: false, angle: 45, pastTarget: -220, distance: 220 };
    expect(guidedFeedback('cover', { ...common, covered: true }).message).toContain('bateu na cobertura');
    expect(guidedFeedback('cover', common).message).toContain('ficou curto');
    expect(guidedFeedback('cover', { ...common, pastTarget: 200 }).message).toContain('Passou do alvo');
    expect(guidedFeedback('cover', { ...common, pastTarget: -35, distance: 63 }).message).toContain('Passou perto');
    expect(guidedFeedback('ricochet', { ...common, physicalHit: true }).message).toContain('sem quicar');
  });
});
