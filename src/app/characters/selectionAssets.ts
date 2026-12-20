export const HERO_ORDER = ['kai', 'luna', 'torn', 'zephyr', 'pyra', 'bolt', 'mira', 'rook', 'nova', 'drax'];

export function cardArt(id: string) {
  return { src: `/images/character-select/compact/cards/personagem-${id}.webp`, alt: '' };
}

export function heroArt(id: string, alt = '') {
  return { src: `/images/character-select/compact/backgrounds/fundo-personagem-${id}.webp`, alt };
}

export function warmSelectionArt(savedId: string | null, onProgress: (value: number) => void) {
  const id = savedId && HERO_ORDER.includes(savedId) ? savedId : HERO_ORDER[0];
  const assets = [...HERO_ORDER.map(cardArt), heroArt(id)];
  let loaded = 0;
  return Promise.all(assets.map((asset) => new Promise<void>((resolve, reject) => {
    const image = new Image();
    const timer = window.setTimeout(() => reject(new Error('Tempo de carregamento excedido')), 20000);
    image.onload = () => {
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      onProgress(Math.round(++loaded / assets.length * 100));
      resolve();
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Arte não carregada'));
    };
    image.src = asset.src;
  })));
}

export async function warmMapArt(onProgress: (value: number) => void) {
  const url = '/images/maps/mapa.png';
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('Mapa indisponível');
    const length = Number(response.headers.get('content-length'));
    if (response.body) {
      const reader = response.body.getReader();
      let received = 0;
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        received += chunk.value.byteLength;
        if (length > 0) onProgress(Math.min(95, Math.round(received / length * 95)));
      }
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    onProgress(100);
  } finally {
    window.clearTimeout(timeout);
  }
}
