type Motif = 'birds' | 'leaves' | 'sparkle' | 'sand' | 'snow' | 'embers' | 'ash' | 'wind' | 'motes' | 'cinders';
type Sky = 'clouds' | 'dust' | 'haze' | 'aurora' | 'smoke' | 'none';
type Ambience = readonly [motif: Motif, sky: Sky, ink: string, skyInk: string, pace: number, density: number];

// Authored per stage: motif, sky treatment, colors, tempo, and density.
const scenes = {
  arena_1: ['birds', 'clouds', '#5d6d62', '#fff1ce', 1.15, 4],
  arena_2: ['leaves', 'dust', '#c59457', '#ffddab', .87, 5],
  arena_3: ['wind', 'clouds', '#fff5dc', '#ffdcd1', 1.27, 4],
  arena_4: ['sparkle', 'haze', '#caffe9', '#d6f6fd', 1.28, 6],
  arena_5: ['sand', 'dust', '#ffd399', '#ffe2bb', 1.07, 5],
  arena_6: ['motes', 'clouds', '#fff4a8', '#fff4d8', 1.44, 6],
  arena_7: ['sparkle', 'none', '#ffdcfa', '#fbe1ff', 1.19, 6],
  arena_8: ['sand', 'dust', '#f6d2a4', '#ebbd82', .74, 8],
  arena_9: ['snow', 'clouds', '#e6f8ff', '#e6f2ff', 1.23, 7],
  arena_10: ['snow', 'haze', '#ecfcff', '#b9d6fa', .8, 8],
  arena_11: ['sparkle', 'none', '#d3f8ff', '#d3f8ff', 1.2, 7],
  arena_12: ['snow', 'aurora', '#eafffa', '#9cf8d2', 1.38, 6],
  arena_13: ['ash', 'smoke', '#f2cec0', '#69536b', 1.38, 6],
  arena_14: ['embers', 'smoke', '#ffd090', '#ac655f', 1.13, 7],
  arena_15: ['cinders', 'haze', '#ffc38e', '#a96d76', .98, 6],
  arena_16: ['embers', 'smoke', '#ffc4a1', '#aa6262', .84, 8],
  arena_17: ['birds', 'clouds', '#7985a6', '#fff7ff', 1.42, 4],
  arena_18: ['wind', 'clouds', '#cae7ff', '#b7bbdf', .72, 7],
  arena_19: ['wind', 'haze', '#fff1eb', '#ebd4fa', 1.23, 5],
  arena_20: ['wind', 'clouds', '#e5fbff', '#d0e9ff', .88, 6],
  arena_21: ['motes', 'haze', '#d6baff', '#9e80bc', 1.31, 6],
  arena_22: ['motes', 'none', '#e6b5f6', '#9f73bd', 1.03, 8],
  arena_23: ['cinders', 'none', '#ffe29c', '#9e70a6', .88, 7],
  arena_24: ['sparkle', 'aurora', '#f7b7ff', '#c987e6', .8, 8],
  boss_1: ['leaves', 'haze', '#e5f595', '#a7cdb2', .88, 8],
  boss_2: ['sparkle', 'haze', '#efe0ff', '#d0a4ec', .92, 8],
  boss_3: ['snow', 'aurora', '#edfbff', '#a6cffb', .7, 8],
  boss_4: ['embers', 'smoke', '#ffce8f', '#c66a63', .65, 8],
  boss_5: ['wind', 'clouds', '#e5edff', '#c1b5e4', .68, 8],
  boss_6: ['motes', 'aurora', '#ffb6f7', '#a477db', 1.18, 8],
} as const satisfies Record<string, Ambience>;

export function getArenaAmbience(id: string) {
  if (!Object.hasOwn(scenes, id)) return null;
  const [motif, sky, ink, skyInk, pace, density] = scenes[id as keyof typeof scenes];
  const seed = Number(id.slice(id.indexOf('_') + 1)) + (id.startsWith('boss_') ? 37 : 0);
  return { motif, sky, ink, skyInk, pace, density, seed };
}
