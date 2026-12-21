const CACHE_NAME = 'astra-artillery-v25';
const ARENA_ART_REVISION = '5';
const ARENA_MUSIC_REVISION = '2';
const HEROES = ['kai', 'luna', 'torn', 'zephyr', 'pyra', 'bolt', 'mira', 'rook', 'nova', 'drax'];
const BOSSES = ['verdant_guardian', 'crystal_titan', 'frost_wyrm', 'magma_lord', 'storm_sovereign', 'void_archon'];
const BATTLE_BOSSES = BOSSES.map((id) => `boss_${id}`);
const ENEMIES = ['sprout','prism','rime','ember','gale','shade'].flatMap((region) =>
  [1,2,3,4].map((rank) => `enemy_${region}_${rank}`));
const SOUNDS = ['bgm_menu', 'bgm_battle', 'sfx_shot', 'sfx_explosion', 'sfx_hit', 'sfx_wind', 'sfx_ui_click', 'sfx_power_charge', 'sfx_ability'];
const ROUTES = ['/', '/characters', '/map', '/game'];

const ASSETS = [
  '/favicon.ico?astra=1',
  '/manifest.json', '/icon-192.png', '/icon-512.png', '/icon-maskable.png', '/apple-touch-icon.png',
  '/images/branding/astra-artillery-cover.png', '/images/maps/mapa.png',
  ...[1, 2, 3].map((id) => `/images/maps/compact/nuvem-${id}.webp`),
  ...HEROES.flatMap((id) => [
    `/images/character-select/compact/cards/personagem-${id}.webp`,
    `/images/character-select/compact/backgrounds/fundo-personagem-${id}.webp`,
    `/characters/${id}.svg`, `/characters/avatar_${id}.svg`,
    `/audio/voices/${id}.mp3?voice=3`, `/audio/voices/${id}-rival.mp3?voice=3`,
  ]),
  ...BOSSES.map((id) => `/audio/voices/${id}.mp3?voice=3`),
  ...[...HEROES, ...BATTLE_BOSSES, ...ENEMIES].map((id) => `/characters/battle/${id}.webp?v=2`),
  ...SOUNDS.map((id) => `/audio/${id}.mp3`),
  `/audio/music/menu.mp3?music=${ARENA_MUSIC_REVISION}`,
  ...Array.from({ length: 24 }, (_, i) => `/audio/music/arena_${i + 1}.mp3?music=${ARENA_MUSIC_REVISION}`),
  ...Array.from({ length: 6 }, (_, i) => `/audio/music/boss_${i + 1}.mp3?music=${ARENA_MUSIC_REVISION}`),
  ...Array.from({ length: 24 }, (_, index) => `/maps/arena_${index + 1}_bg.svg?art=${ARENA_ART_REVISION}`),
  ...Array.from({ length: 6 }, (_, index) => `/maps/boss_${index + 1}_bg.svg?art=${ARENA_ART_REVISION}`),
  ...['projectile', 'astra_orb', 'projectile_heavy', 'explosion', 'explosion_heavy', 'spark', 'smoke', 'leaf', 'star'].map((id) => `/effects/${id}.svg`),
  '/characters/spritesheets/torn.png', '/characters/spritesheets/torn.json',
  '/characters/spritesheets/zephyr.png', '/characters/spritesheets/zephyr.json',
];

const isStaticGameAsset = (pathname) => /^\/(images|maps|characters|audio|effects|brand|ui)\//.test(pathname)
  || pathname.startsWith('/_next/static/') || pathname === '/favicon.ico' || ASSETS.includes(pathname);

async function store(cache, request) {
  const response = await fetch(request);
  if (response.ok) {
    try { await cache.put(request, response.clone()); } catch { /* Storage limits must not hide a valid response. */ }
  }
  return response;
}

async function prepare() {
  const cache = await caches.open(CACHE_NAME);
  const pages = await Promise.allSettled(ROUTES.map((route) => store(cache, route)));
  const chunks = new Set();
  for (const page of pages) {
    if (page.status !== 'fulfilled' || !page.value.ok) continue;
    const html = await page.value.text();
    for (const match of html.matchAll(/(?:src|href)=["'](\/_next\/static\/[^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)) {
      chunks.add(match[1].replaceAll('&amp;', '&'));
    }
  }
  const targets = [...ASSETS, ...chunks];
  for (let offset = 0; offset < targets.length; offset += 12) {
    await Promise.allSettled(targets.slice(offset, offset + 12).map((path) => store(cache, path)));
  }
}

self.addEventListener('install', (event) => event.waitUntil(prepare()));
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('astra-artillery-') && key !== CACHE_NAME) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const page = request.mode === 'navigate';
  const routePayload = request.headers.get('RSC') === '1';
  if (!page && !routePayload && !isStaticGameAsset(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (!page && !routePayload) {
      const hit = await cache.match(request);
      if (hit) return hit;
      return store(cache, request);
    }
    try {
      return await store(cache, request);
    } catch {
      const hit = await cache.match(request);
      if (hit) return hit;
      if (page) {
        return (await cache.match(url.pathname)) ?? (await cache.match('/')) ??
          new Response('Abra o Astra Artillery com internet pela primeira vez para preparar o jogo.', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
      }
      return new Response(null, { status: 503 });
    }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
