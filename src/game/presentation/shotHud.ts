export const SHOT_HUD_EVENT = 'astra:shot-hud';

export interface ShotHudSnapshot {
  power: number;
  angle: number;
  wind: number;
  lastPower: number | null;
  turn: number;
  side: 'player' | 'cpu';
}

export function formatWind(wind: number) {
  const magnitude = Math.round(Math.abs(wind) * 10) / 10;
  if (magnitude === 0) return { glyph: '–', value: '0,0', direction: 'sem vento' };
  return { glyph: wind < 0 ? '←' : '→', value: magnitude.toFixed(1).replace('.', ','),
    direction: wind < 0 ? 'para a esquerda' : 'para a direita' };
}
