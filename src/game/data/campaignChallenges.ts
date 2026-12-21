import type { BattleEndEvent } from '@/types/battle';

export interface CampaignChallenge {
  id: 'solo' | 'ricochet';
  arenaId: string;
  title: string;
  description: string;
  emblemId: string;
  emblemName: string;
  cosmeticId?: string;
  cosmeticName?: string;
}

export const CANYON_TRAIL_ID = 'trail_canyon';
export const CANYON_TRAIL_NAME = 'Rastro Espiral do Cânion';

export const CAMPAIGN_CHALLENGES: readonly CampaignChallenge[] = [
  { id: 'solo', arenaId: 'arena_1', title: 'Por conta própria',
    description: 'Vença a fase sem acionar nenhum apoio tático.',
    emblemId: 'campanha-aether', emblemName: 'Bússola de Aether' },
  { id: 'ricochet', arenaId: 'arena_2', title: 'Volta por cima',
    description: 'Equipe Saltitante, cause dano depois de um ricochete e vença a fase.',
    emblemId: 'campanha-canion', emblemName: 'Espiral do Cânion', cosmeticId: CANYON_TRAIL_ID, cosmeticName: CANYON_TRAIL_NAME },
];

export function getCampaignChallenge(arenaId: string | undefined) {
  return CAMPAIGN_CHALLENGES.find(challenge => challenge.arenaId === arenaId);
}

type ChallengeResult = Pick<BattleEndEvent, 'winner'> & { ricochetHit?: boolean; tacticalUses?: number };

export function campaignChallengePassed(challenge: CampaignChallenge | undefined, result: ChallengeResult): boolean {
  if (!challenge || result.winner !== 'player') return false;
  return challenge.id === 'ricochet' ? result.ricochetHit === true : result.tacticalUses === 0;
}

export function getChallengeForCosmetic(cosmeticId: string) {
  return CAMPAIGN_CHALLENGES.find(challenge => challenge.cosmeticId === cosmeticId);
}
