export const PROFILE_EMBLEMS = [
  { id: 'sun', name: 'Sol de Astra', light: '#ad6846', dark: '#623c56', ink: '#ffe1a0', mark: 'M32 12v10m0 20v10M12 32h10m20 0h10M18 18l7 7m14 14 7 7m0-28-7 7M25 39l-7 7 M32 23a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z' },
  { id: 'moon', name: 'Lua Viajante', light: '#78638c', dark: '#433a66', ink: '#f1d5ff', mark: 'M39 15a17 17 0 1 0 11 23c-11 3-22-7-18-18 1-2 4-4 7-5Z M47 15v10m-5-5h10' },
  { id: 'leaf', name: 'Folha do Vale', light: '#7d975b', dark: '#3d604e', ink: '#e9eba4', mark: 'M15 45c1-17 10-24 33-28-1 25-15 37-30 30m-2 4 21-21m-12 12v-9m0 9h10' },
  { id: 'flame', name: 'Chama da Forja', light: '#c86742', dark: '#7c3d4b', ink: '#ffe196', mark: 'M31 14c13 7 7 14 14 16 2 1 4-1 5-3 7 17-7 25-18 25-17 0-22-14-13-24 1 6 5 7 8 5 4-3 0-13 4-19Z M28 46c6-3 0-8 7-12 0 6 6 7 3 12' },
  { id: 'snow', name: 'Cristal de Geada', light: '#5a8f9d', dark: '#35576c', ink: '#cffaff', mark: 'M32 12v40M15 22l34 20M15 42l34-20m-23-4 6 6 6-6m-12 28 6-6 6 6M23 22l2 8-8 2m30 0-8 2 2 8m-24-10 8 2-2 8m18-20-2 8 8 2' },
  { id: 'wing', name: 'Asa dos Ventos', light: '#7d75a4', dark: '#51476f', ink: '#f8de8b', mark: 'M15 36c8 0 20-17 36-18-1 11-7 20-17 25l-3 6-16 2 9-12m5-3 15-7m-8 10 9-5' },
  { id: 'shield', name: 'Escudo do Guardião', light: '#548b83', dark: '#325951', ink: '#ffdfa0', mark: 'M18 20c6 0 10-2 14-5 4 3 8 5 14 5v12c0 10-6 15-14 20-8-5-14-10-14-20V20Z M25 32l5 6 10-12' },
  { id: 'gem', name: 'Prisma Dourado', light: '#a67b51', dark: '#694357', ink: '#fff0a1', mark: 'M22 19h20l8 12-18 20-18-20 8-12Z M14 31h36m-28-12 5 12 5 20 5-20 5-12' },
  { id: 'bolt', name: 'Raio Boreal', light: '#64769e', dark: '#414b6e', ink: '#ffe4a8', mark: 'm38 13-20 24h15l-7 15 22-25H34l4-14Z' },
  { id: 'star', name: 'Estrela da Cidadela', light: '#9a668e', dark: '#583858', ink: '#ffe5bc', mark: 'M32 13l5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1 5-12Z M15 13v6m-3-3h6m32 31v6m-3-3h6' },
] as const;
export type ProfileEmblemId = typeof PROFILE_EMBLEMS[number]['id'];
export const DEFAULT_PROFILE_EMBLEM: ProfileEmblemId = 'sun';
export function isProfileEmblem(input: unknown): input is ProfileEmblemId {
  return PROFILE_EMBLEMS.some(({ id }) => id === input);
}
export function profileEmblem(input: unknown) {
  return PROFILE_EMBLEMS.find(({ id }) => id === input) ?? PROFILE_EMBLEMS[0];
}
