export const BOSS_TELEGRAPH_EVENT = 'astra:boss-telegraph';
export const BOSS_TELEGRAPH_INTERVAL = 4;
export const BOSS_MOVE_BOUNDS = [50, 1870] as const;

// Offsets are measured from the player's position when the warning appears.
// The directional patterns point into the arena, so there is room to react at its edges.
export interface BossTelegraphDefinition {
  name: string;
  warning: string;
  counter: string;
  glyph: string;
  color: number;
  damage: number;
  bands: readonly (readonly [number, number])[];
  directional?: boolean;
  knocksBack?: boolean;
}

const TELEGRAPHS: Readonly<Record<string, BossTelegraphDefinition>> = {
  boss_1: {
    name: 'Raízes do Guardião', warning: 'Raízes vão romper o chão no próximo turno do chefe.',
    counter: 'Saia da faixa marcada pelos galhos.', glyph: 'Y', color: 0x6d914c, damage: 24,
    bands: [[-65, 65]],
  },
  boss_2: {
    name: 'Jaula de Cristal', warning: 'Dois pilares vão fechar os lados no próximo turno do chefe.',
    counter: 'Fique no vão entre os dois pilares marcados.', glyph: '◇', color: 0xb683ce, damage: 27,
    bands: [[-157, -46], [46, 157]],
  },
  boss_3: {
    name: 'Sopro Glacial', warning: 'Seu ponto atual está no centro da zona de gelo do próximo turno.',
    counter: 'Desloque-se até ficar fora da faixa listrada “ZONA DE GELO”.', glyph: '❄', color: 0x68c4ed, damage: 32,
    bands: [[-128, 128]],
  },
  boss_4: {
    name: 'Fendas de Magma', warning: 'Três poças vão irromper nas fendas no próximo turno do chefe.',
    counter: 'Pare num dos vãos entre as três faixas.', glyph: '▲', color: 0xf2834e, damage: 33,
    bands: [[-25, 25], [-126, -79], [79, 126]],
  },
  boss_5: {
    name: 'Coluna da Tempestade', warning: 'Uma rajada varrerá a faixa das setas e empurrará quem ficar nela.',
    counter: 'Atravesse uma borda da faixa de setas antes da rajada.', glyph: '➜', color: 0xf9ca69, damage: 34,
    bands: [[-76, 126]], directional: true, knocksBack: true,
  },
  boss_6: {
    name: 'Fenda do Eclipse', warning: 'Duas sombras vão fechar o terreno no próximo turno do chefe.',
    counter: 'Dê um passo para o lado mais aberto da arena, pelo vão entre as sombras.', glyph: '✦', color: 0xaf78cf, damage: 38,
    bands: [[-120, 37], [112, 185]], directional: true,
  },
};

export function getBossTelegraph(arenaId: string): BossTelegraphDefinition | undefined {
  return Object.prototype.hasOwnProperty.call(TELEGRAPHS, arenaId) ? TELEGRAPHS[arenaId] : undefined;
}

export interface BossDangerBand { left: number; right: number }
export interface PendingBossTelegraph {
  definition: BossTelegraphDefinition;
  zones: readonly BossDangerBand[];
  resolveTurn: number;
  direction: -1 | 1;
}

const clampX = (x: number) => Math.max(BOSS_MOVE_BOUNDS[0], Math.min(BOSS_MOVE_BOUNDS[1], x));

export function prepareBossTelegraph(definition: BossTelegraphDefinition, playerX: number, bossTurn: number): PendingBossTelegraph {
  const anchor = clampX(playerX);
  const direction = anchor < (BOSS_MOVE_BOUNDS[0] + BOSS_MOVE_BOUNDS[1]) / 2 ? 1 : -1;
  const sign = definition.directional ? direction : 1;
  const zones = definition.bands.map(([from, to]) => {
    const a = clampX(anchor + from * sign);
    const b = clampX(anchor + to * sign);
    return { left: Math.min(a, b), right: Math.max(a, b) };
  }).filter(({ left, right }) => left < right).sort((a, b) => a.left - b.left);
  return { definition, zones, resolveTurn: bossTurn + 1, direction };
}

export function bossTelegraphAction(bossTurn: number, pending?: PendingBossTelegraph): 'announce' | 'resolve' | 'none' {
  if (pending) return bossTurn >= pending.resolveTurn ? 'resolve' : 'none';
  return bossTurn > 0 && (bossTurn - 1) % BOSS_TELEGRAPH_INTERVAL === 0 ? 'announce' : 'none';
}

export function isInBossDanger(telegraph: PendingBossTelegraph, playerX: number): boolean {
  return telegraph.zones.some(({ left, right }) => playerX >= left && playerX <= right);
}

export function bossTelegraphKnockback(telegraph: PendingBossTelegraph, playerX: number): number {
  return telegraph.definition.knocksBack ? clampX(playerX + 58 * telegraph.direction) : playerX;
}

export type BossTelegraphSnapshot =
  | { state: 'warning'; name: string; warning: string; counter: string; resolveTurn: number; zones: readonly BossDangerBand[] }
  | { state: 'hit' | 'dodged'; name: string; damage: number }
  | null;
