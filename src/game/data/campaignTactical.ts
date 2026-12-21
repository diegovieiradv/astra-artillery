export const CAMPAIGN_TACTICAL = {
  shield: { name: 'Escudo', icon: '◈', description: 'Reduz pela metade o dano do próximo ataque que acertar.' },
  repair: { name: 'Reparo', icon: '✚', description: 'Recupera até 15 PV. Só gasta a carga se você já sofreu dano.' },
  impulse: { name: 'Impulso', icon: '➜', description: 'Avança na direção em que o herói está olhando, sem atravessar coberturas.' },
} as const;

export type CampaignTactical = keyof typeof CAMPAIGN_TACTICAL;
export const TACTICAL_SNAPSHOT_EVENT = 'astra:campaign-tactical';
export const USE_TACTICAL_EVENT = 'astra:use-campaign-tactical';

export interface CampaignTacticalSnapshot {
  ready: boolean;
  used: boolean;
  message: string;
}

export function readCampaignTactical(choice: unknown): CampaignTactical | undefined {
  return typeof choice === 'string' && Object.hasOwn(CAMPAIGN_TACTICAL, choice) ? choice as CampaignTactical : undefined;
}

export function tacticalRepair(hp: number, maxHp: number): number {
  return Math.max(0, Math.min(15, maxHp - hp));
}

export function tacticalShieldDamage(damage: number, armed: boolean): { damage: number; absorbed: number } {
  const remaining = armed && damage > 0 ? Math.ceil(damage / 2) : damage;
  return { damage: remaining, absorbed: damage - remaining };
}

export function tacticalImpulse(
  position: number, facesRight: boolean, blocked: (x: number) => boolean,
): number {
  const direction = facesRight ? 1 : -1;
  let destination = position;
  for (let distance = 4; distance <= 140; distance += 4) {
    const x = Math.max(50, Math.min(1870, position + direction * distance));
    if (blocked(x)) break;
    destination = x;
  }
  return destination;
}
