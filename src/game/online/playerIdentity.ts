import { DEFAULT_PROFILE_EMBLEM, isProfileEmblem, type ProfileEmblemId } from './emblems';

export interface PlayerIdentity {
  name: string;
  emblem: ProfileEmblemId;
}

export const PLAYER_IDENTITY_KEY = 'astra-player-identity-v1';
export const PLAYER_IDENTITY_EVENT = 'astra-player-identity';
export const PLAYER_NAME_ERROR = 'Use de 2 a 22 caracteres: letras, números, espaços, ponto, hífen ou sublinhado.';

export function normalizePlayerName(name: string) {
  return name.trim().normalize('NFC');
}

export function isPlayerName(name: string) {
  return /^[\p{L}\p{N} _.\-]{2,22}$/u.test(normalizePlayerName(name));
}

let memory: PlayerIdentity | null = null;

export function readPlayerIdentity(): PlayerIdentity | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PLAYER_IDENTITY_KEY);
    if (!raw) return memory;
    const data = JSON.parse(raw);
    return typeof data.name === 'string' && isPlayerName(data.name) && isProfileEmblem(data.emblem) ? data : null;
  } catch { return memory; }
}

export function savePlayerIdentity(data: { name: string; emblem?: ProfileEmblemId }) {
  const value = { name: normalizePlayerName(data.name), emblem: data.emblem ?? DEFAULT_PROFILE_EMBLEM };
  memory = value;
  try { window.localStorage.setItem(PLAYER_IDENTITY_KEY, JSON.stringify(value)); } catch { /* Keep playing for this tab. */ }
  window.dispatchEvent(new Event(PLAYER_IDENTITY_EVENT));
  return value;
}
