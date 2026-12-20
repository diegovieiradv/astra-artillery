export type CampaignLine = { speaker: string; text: string };
export type CampaignScene = {
  id: string;
  chapter: string;
  title: string;
  lines: readonly CampaignLine[];
};

const chapters = {
  arena_1: {
    id: 'chapter-1', chapter: 'Capítulo I · Vale Verde', title: 'Quando o céu rachou',
    lines: [
      { speaker: 'Narrador', text: 'Quando os Núcleos Astrais se partiram, as ilhas começaram a descer. Nas Planícies de Aether, já dá para ver o fundo do vale de lugares onde antes só havia nuvens.' },
      { speaker: '{hero}', text: 'Achei luz entre as raízes. O Guardião Verdante deve saber de onde ela vem. Vamos atrás dele antes que outra ilha perca altura.' },
    ],
  },
  arena_5: {
    id: 'chapter-2', chapter: 'Capítulo II · Deserto de Cristal', title: 'A areia tem memória',
    lines: [
      { speaker: '{hero}', text: 'O fragmento do Guardião voltou a brilhar quando cheguei às dunas. A luz aponta para baixo. O que será que a areia está escondendo?' },
      { speaker: 'Vigia do oásis', text: 'Uma oficina antiga. O Titã guarda a entrada, e o sino de lá tocou sozinho na noite da Ruptura. Se ele tocar de novo, não siga o som. Siga a luz.' },
    ],
  },
  arena_9: {
    id: 'chapter-3', chapter: 'Capítulo III · Picos Gelados', title: 'O último registro',
    lines: [
      { speaker: 'Registro da oficina', text: 'O Arconte desviou energia dos Núcleos para a Cidadela. Desliguei o conduto do deserto, mas tarde demais: a Ruptura já tinha começado.' },
      { speaker: '{hero}', text: 'Esse registro termina no Pico da Aurora. Se encontrarmos o próximo fragmento antes do Arconte, ainda dá para tirar as ilhas do caminho da Cidadela.' },
    ],
  },
  arena_13: {
    id: 'chapter-4', chapter: 'Capítulo IV · Terras de Brasa', title: 'A forja sob as cinzas',
    lines: [
      { speaker: '{hero}', text: 'O Dragão de Gelo Eterno guardava mais que um fragmento. Este molde é da forja onde os Núcleos foram feitos. Talvez ainda funcione.' },
      { speaker: 'Ferreira das Terras de Brasa', text: 'Funciona, mas o Senhor do Magma tomou a fornalha. Abra caminho até ela. Não precisamos de um Núcleo novo; precisamos que os que sobraram voltem a se falar.' },
    ],
  },
  arena_17: {
    id: 'chapter-5', chapter: 'Capítulo V · Reino Celeste', title: 'A rota além do trovão',
    lines: [
      { speaker: '{hero}', text: 'Os fragmentos responderam na forja! Agora preciso chegar à Cidadela antes que o Arconte volte a ligar os condutos.' },
      { speaker: 'Sentinela dos Ventos', text: 'A tempestade fechou a passagem. O Soberano dos Ventos ainda mantém as ilhas de pé, mas não pode proteger todas. Mostre a ele que os fragmentos podem dividir esse peso.' },
    ],
  },
  arena_21: {
    id: 'chapter-6', chapter: 'Capítulo VI · Cidadela Sombria', title: 'A ilha que puxa as outras',
    lines: [
      { speaker: 'Narrador', text: 'A Cidadela já não flutua: ela puxa as outras ilhas para cima de si. Sob o salão do Arconte, um Núcleo corrompido mantém os condutos abertos.' },
      { speaker: '{hero}', text: 'Se eu só quebrar o Núcleo, as ilhas caem. Primeiro eu interrompo o Arconte. Depois, os fragmentos levam a energia de volta para casa.' },
    ],
  },
  boss_6: {
    id: 'final-confrontation', chapter: 'Confronto final · Fase 30', title: 'Quem sustenta Astra?',
    lines: [
      { speaker: 'Arconte do Vazio', text: 'Passei a vida vendo ilhas disputarem migalhas. Liguei todos os Núcleos à Cidadela para que um só comando mantivesse o céu de pé.' },
      { speaker: '{hero}', text: 'Você não manteve o céu de pé. Fez todo mundo depender de uma ilha só. Hoje a energia volta para casa.' },
    ],
  },
} satisfies Record<string, CampaignScene>;

export const CAMPAIGN_FINAL_LEVEL = 'boss_6';
export const CAMPAIGN_STORY_KEY = 'astra-campaign-dialogues-v1';
export const CAMPAIGN_ENDING: CampaignScene = {
  id: 'ending', chapter: 'Epílogo · Astra', title: 'Luzes na altura das janelas',
  lines: [
    { speaker: 'Narrador', text: 'Quando o Arconte caiu, os fragmentos acenderam um de cada vez. A luz correu pelos condutos no sentido de casa. Devagar, as ilhas voltaram a subir.' },
    { speaker: '{hero}', text: 'Olha o vale. Até a menor ilha acendeu as luzes. Amanhã a gente vai lá saber o nome de quem mora nela.' },
  ],
};

export function getCampaignIntro(arenaId: string): CampaignScene | undefined {
  return Object.hasOwn(chapters, arenaId) ? chapters[arenaId as keyof typeof chapters] : undefined;
}

export function isCampaignSceneSeen(id: string): boolean {
  return seenThisSession.has(id) || readSeenIds().includes(id);
}

const seenThisSession = new Set<string>();

function readSeenIds(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(CAMPAIGN_STORY_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function markCampaignSceneSeen(id: string): void {
  seenThisSession.add(id);
  try {
    window.localStorage.setItem(CAMPAIGN_STORY_KEY, JSON.stringify([...new Set([...readSeenIds(), id])]));
  } catch { /* Storage denied; skipping or continuing still starts the battle. */ }
}
