/** Presentation identity only: gameplay continues to use the configured archetype. */
const encounters = [
  { species: 'sprout', names: ['Broto Batedor', 'Vigia Cascudo', 'Espinho da Mata', 'Capitão Raiz'] },
  { species: 'prism', names: ['Estilhaço Errante', 'Duna de Vidro', 'Sentinela Prisma', 'Marechal Rubi'] },
  { species: 'rime', names: ['Geada Miúda', 'Pata de Neve', 'Muralha Glacial', 'Capitã Aurora'] },
  { species: 'ember', names: ['Faísca Brava', 'Braseiro Andarilho', 'Chifre de Cinza', 'Forjador Escarlate'] },
  { species: 'gale', names: ['Asa Batedora', 'Vigia das Nuvens', 'Aríete dos Ventos', 'Almirante Boreal'] },
  { species: 'shade', names: ['Vulto Miúdo', 'Lanterna Sombria', 'Sentinela do Eclipse', 'Marechal Umbra'] },
] as const;

export const CAMPAIGN_ENEMIES = encounters.flatMap(({ species, names }, region) => names.map((name, rank) => ({
  id: `enemy_${species}_${rank + 1}`,
  levelId: `arena_${region * 4 + rank + 1}`,
  name,
})));

export function getCampaignEnemy(levelId: string | null | undefined) {
  return CAMPAIGN_ENEMIES.find(enemy => enemy.levelId === levelId);
}
