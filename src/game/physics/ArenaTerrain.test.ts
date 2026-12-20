import { describe, expect, it } from 'vitest';
import { damagePlatform, PLATFORM_DURABILITY } from './ArenaTerrain';

const platform = { x: 400, y: 750, width: 300, height: 40 };

describe('destruição de plataformas', () => {
  it('racha no primeiro impacto e quebra no segundo, sem recriar terreno', () => {
    const cracked = damagePlatform(PLATFORM_DURABILITY, platform, 400, 730);
    expect(cracked).toBe(1);
    expect(damagePlatform(cracked, platform, 400, 730)).toBe(0);
    expect(damagePlatform(0, platform, 400, 730)).toBe(0);
  });

  it('considera a superfície real e não o centro da plataforma', () => {
    expect(damagePlatform(2, platform, 245, 752)).toBe(1);
    expect(damagePlatform(2, platform, 190, 752)).toBe(2);
    expect(damagePlatform(2, platform, 400, 600)).toBe(2);
  });
});
