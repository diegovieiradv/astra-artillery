import { describe, expect, it } from 'vitest';
import { COSMETICS_DATA } from '../../app/workshop/constants';
import { getWorkshopCosmetics } from './workshopCosmetics';

describe('cosméticos da Oficina na arena', () => {
  it('cada visual pago da Oficina tem uma paleta na arena', () => {
    for (const item of COSMETICS_DATA.filter(item => item.cost > 0)) {
      const visual = getWorkshopCosmetics({ [item.slot]: item.id });
      const slot = item.slot === 'explosion' ? 'impact' : item.slot === 'trail' ? 'trail' : 'skin';
      expect(visual[slot], item.id).toMatchObject({
        main: expect.any(Number), light: expect.any(Number), edge: expect.any(Number),
      });
    }
  });

  it('salvamentos sem cosmético, padrões e valores inválidos preservam a aparência', () => {
    const empty = getWorkshopCosmetics();
    expect(empty).toEqual({ skin: undefined, trail: undefined, impact: undefined });
    expect(getWorkshopCosmetics({ skin: 'skin_default', trail: 'constructor', explosion: 'trail_fire' })).toEqual(empty);
  });
});
