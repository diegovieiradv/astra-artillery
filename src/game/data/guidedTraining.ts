export type GuidedSkill = 'angle' | 'power' | 'wind' | 'cover' | 'ricochet' | 'reposition';

export const GUIDED_TRAINING_EVENT = 'guided-training-impact';

export const GUIDED_TRAINING = {
  angle: {
    distance: 490,
    hits: 1,
    instruction: 'Mude a inclinação da mira antes de disparar. Mantenha a força parecida para comparar a curva.',
  },
  power: {
    distance: 330,
    hits: 2,
    instruction: 'Acerte primeiro o alvo perto, depois o distante. Mantenha o ângulo e varie o tempo de carga.',
  },
  wind: {
    distance: 500,
    hits: 2,
    instruction: 'Acerte com o vento em cada sentido. Observe a seta antes de repetir força e ângulo.',
  },
  cover: {
    distance: 510, hits: 1,
    instruction: 'Acerte o alvo do outro lado da barreira. Levante a mira para passar por cima da cobertura.',
  },
  ricochet: {
    distance: 650, hits: 1,
    instruction: 'Com o Saltitante, faça a bola quicar no chão e só depois acertar o alvo. Acerto direto não conta.',
  },
  reposition: {
    distance: 540, hits: 1,
    instruction: 'Avance até a marca dourada à direita antes de carregar. Ajuste a mira à nova distância e acerte.',
  },
} satisfies Record<GuidedSkill, { distance: number; hits: number; instruction: string }>;

export const GUIDED_REPOSITION_DISTANCE = 105;

export function advancedGuidedSkill(skill?: GuidedSkill) {
  return skill === 'cover' || skill === 'ricochet' || skill === 'reposition';
}

export function guidedLessonHit(skill: GuidedSkill, shot: { hit: boolean; ricochetHit?: boolean; repositioned?: boolean }) {
  return shot.hit && (skill !== 'ricochet' || shot.ricochetHit === true)
    && (skill !== 'reposition' || shot.repositioned === true);
}

export interface GuidedFeedback {
  attempt: number;
  hits: number;
  hit: boolean;
  message: string;
}

export function guidedScenario(skill: GuidedSkill, hits: number) {
  return {
    distance: skill === 'power' && hits > 0 ? 650 : GUIDED_TRAINING[skill].distance,
    wind: skill === 'wind' ? (hits > 0 ? -3.7 : 3.7) : 0,
  };
}

export function guidedFeedback(
  skill: GuidedSkill,
  input: { attempt: number; hits: number; hit: boolean; pastTarget: number; angle: number;
    covered?: boolean; bounced?: boolean; repositioned?: boolean; physicalHit?: boolean; distance?: number; wrongSide?: boolean },
): GuidedFeedback {
  const { attempt, hits, hit, pastTarget, angle } = input;
  let message: string;
  if (hit) {
    const remaining = GUIDED_TRAINING[skill].hits - hits;
    message = remaining <= 0 ? 'Na mosca! Exercício concluído.'
      : skill === 'power' ? 'Acertou o alvo perto! Agora carregue mais para o alvo distante.'
      : 'Acertou! O vento mudou de lado. Veja a seta e ajuste o próximo tiro.';
  } else if (advancedGuidedSkill(skill)) {
    if (input.wrongSide) message = 'O tiro saiu para o lado oposto. Vire a mira para o alvo antes de carregar.';
    else if (input.covered) message = 'O tiro bateu na cobertura. Suba a mira e use a linha de prévia para passar por cima da barreira.';
    else if (skill === 'reposition' && !input.repositioned) message = input.physicalHit
      ? 'Acertou, mas ainda não conta. Avance até a marca dourada e acerte de lá.'
      : 'Você ainda não chegou à marca dourada. Avance para a direita antes de tentar de novo.';
    else if (skill === 'ricochet' && input.physicalHit) message = 'Acertou sem quicar. Encurte o primeiro arco para fazer a bola tocar o chão antes do alvo.';
    else {
      const bounceNote = skill === 'ricochet' ? (input.bounced ? 'Quicou! ' : 'Não quicou. ') : '';
      if ((input.distance ?? Infinity) < 88) message = bounceNote + 'Passou perto. Ajuste um pouco a mira ou a carga.';
      else if (Math.abs(pastTarget) < 24) message = bounceNote + 'Caiu na linha do alvo, mas longe na altura. Ajuste a inclinação da mira.';
      else if (pastTarget > 0) message = bounceNote + 'Passou do alvo. Solte a carga um pouco antes.';
      else message = bounceNote + 'O tiro ficou curto. Segure a carga um pouco mais.';
    }
  } else if (Math.abs(pastTarget) < 24) {
    message = 'Caiu quase na mesma linha do alvo. Ajuste pouco a mira ou a força e tente de novo.';
  } else if (pastTarget > 0) {
    message = skill === 'angle'
      ? 'Passou do alvo. Com força parecida, experimente uma curva mais alta para cair mais perto.'
      : skill === 'wind' ? 'O tiro passou. Mantenha a mira e solte a carga um pouco antes.'
      : 'Passou do alvo. Solte a carga um pouco antes, mantendo o mesmo ângulo.';
  } else {
    message = skill === 'angle'
      ? Math.min(angle, 180 - angle) < 38
        ? 'O tiro ficou curto. Suba um pouco a mira em direção a 45° e compare com a mesma força.'
        : 'O tiro ficou curto. Tente um ângulo mais próximo de 45°; se já estiver perto dele, carregue um pouco mais.'
      : skill === 'wind' ? 'O tiro ficou curto. Observe a seta e segure um pouco mais a carga.'
      : 'O tiro ficou curto. Segure a carga um pouco mais sem mudar o ângulo.';
  }
  return { attempt, hits, hit, message };
}
