import { describe, expect, it } from 'vitest';
import { formatWind } from './shotHud';

describe('painel de disparo', () => {
  it('indica direção e intensidade uma única vez, segundo a notação local', () => {
    expect(formatWind(-1.25)).toEqual({glyph: '←', value: '1,3', direction: 'para a esquerda'});
    expect(formatWind(2.1)).toEqual({glyph: '→', value: '2,1', direction: 'para a direita'});
    expect(formatWind(-0.01)).toEqual({glyph: '–', value: '0,0', direction: 'sem vento'});
  });
});
