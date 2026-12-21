import { isPlayerName, normalizePlayerName, PLAYER_NAME_ERROR } from './playerIdentity';
import { DEFAULT_PROFILE_EMBLEM, isProfileEmblem, type ProfileEmblemId } from './emblems';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import {
  TURN_MS, duelWinner, getWind, isHero, other, resolveShot, validAim,
  type Duel, type OnlineView, type Profile, type Side,
} from './duel';

type PrivateProfile = { code: string; name: string; seen: number; session: string; emblem?: ProfileEmblemId };
type PrivateInvite = { id: string; from: string; to: string; until: number };
type PrivateDuel = Omit<Duel, 'players'> & { members: [string, string]; created: number };
export type State = {
  profiles: Record<string, PrivateProfile>;
  invites: Record<string, PrivateInvite>;
  duels: Record<string, PrivateDuel>;
};
type Row = { revision: number; payload: State };
export const blank = (): State => ({ profiles: {}, invites: {}, duels: {} });
const SESSION_RE = /^[a-f0-9]{64}$/;
const CODE_RE = /^\d{6}$/;
const UUID_RE = /^[a-f0-9-]{36}$/;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const INVITE_LIFE = 3 * MINUTE;
const LOBBY_LIFE = 15 * MINUTE;
const PRESENCE = 25_000;
const profilePublic = ({ code, name, seen, emblem }: PrivateProfile, now: number): Profile =>
  ({ code, name, online: now - seen < PRESENCE, emblem: isProfileEmblem(emblem) ? emblem : DEFAULT_PROFILE_EMBLEM });
export class OnlineError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
const reject = (message: string, status?: number): never => { throw new OnlineError(message, status); };
const sessionHash = (value: string) => createHash('sha256').update(value).digest('hex');

export function applyAction(state: State, body: Record<string, unknown>, cookie: string | undefined, now: number) {
  const action = body.action;
  const hash = cookie && SESSION_RE.test(cookie) ? sessionHash(cookie) : '';
  let me = hash ? Object.values(state.profiles).find((profile) => profile.session === hash) : undefined;
  if (action === 'identity') return { view: { me: me ? profilePublic(me, now) : null, invitations: [], duels: [] } satisfies OnlineView, changed: false, session: undefined };
  let session: string | undefined;
  let changed = false;
  let found: Profile | null | undefined;
  if (action === 'save') {
    if (typeof body.name !== 'string') reject('Informe seu nome de jogador.');
    const name = normalizePlayerName(body.name as string);
    if (!isPlayerName(name)) reject(PLAYER_NAME_ERROR);
    const emblem = body.emblem;
    if (emblem !== undefined && !isProfileEmblem(emblem)) reject('Escolha um emblema válido.');
    if (me) {
      me.name = name;
      if (isProfileEmblem(emblem)) me.emblem = emblem;
    } else {
      if (Object.keys(state.profiles).length >= 5000) reject('O cadastro está temporariamente cheio.', 503);
      session = randomBytes(32).toString('hex');
      let code: string;
      do { code = randomInt(1_000_000).toString().padStart(6, '0'); } while (state.profiles[code]);
      me = { name, code, seen: now, session: sessionHash(session), emblem: isProfileEmblem(emblem) ? emblem : DEFAULT_PROFILE_EMBLEM };
      state.profiles[code] = me;
    }
    changed = true;
  }
  if (!me) {
    if (action !== 'snapshot') reject('Crie seu perfil para jogar.', 401);
    return { view: { me: null, invitations: [], duels: [] } satisfies OnlineView, changed, session };
  }
  const current = me;
  if (now - current.seen > 8_000) { current.seen = now; changed = true; }
  const mine = (d: PrivateDuel) => d.members.includes(current.code);
  const finish = (d: PrivateDuel, winner: Side | 'draw') => {
    d.winner = winner;
    d.endedAt = now;
    changed = true;
  };
  const inPlay = (code: string) => Object.values(state.duels).some((duel) => duel.winner === null && duel.members.includes(code));

  const makeDuel = (id: string, members: [string, string]): PrivateDuel => ({
    id, members, heroes: [null, null], hp: [100, 100],
    first: randomInt(2) as Side, seed: randomInt(1_000_000), turn: 0, created: now,
    started: false, deadline: 0, last: null, winner: null, shots: [0, 0], rewardEligible: false, endedAt: null,
  });
  const clearInvites = (members: [string, string]) => {
    for (const [id, invite] of Object.entries(state.invites)) {
      if (members.some(code => code === invite.from || code === invite.to)) delete state.invites[id];
    }
  };

  for (const [id, invite] of Object.entries(state.invites)) {
    if (invite.until < now) { delete state.invites[id]; changed = true; }
  }
  for (const [id, duel] of Object.entries(state.duels)) {
    if ((duel.endedAt !== null && duel.endedAt < now - 14 * DAY)
        || (!duel.started && duel.created < now - LOBBY_LIFE)) {
      delete state.duels[id]; changed = true;
    } else if (duel.rematch && !duel.rematch.nextId && duel.rematch.expiresAt <= now) {
      delete duel.rematch; changed = true;
    } else if (duel.started && duel.winner === null && duel.deadline < now) {
      const losingSide = ((duel.first + duel.turn) % 2) as Side;
      finish(duel, other(losingSide));
    }
  }

  const getId = () => typeof body.id === 'string' && UUID_RE.test(body.id) ? body.id : reject('Identificador inválido.');
  if (action === 'lookup' || action === 'invite') {
    const code = typeof body.code === 'string' && CODE_RE.test(body.code) ? body.code : reject('Digite os seis números.');
    const target = state.profiles[code];
    if (target?.code === current.code) reject('Este é o seu próprio código.');
    found = target ? profilePublic(target, now) : null;
    if (action === 'invite') {
      if (!target || !found?.online) reject('Seu amigo precisa abrir a tela Duelo online para receber o convite.', 409);
      if (inPlay(current.code) || inPlay(target.code)) reject('Já existe um duelo em andamento.', 409);
      const sent = Object.values(state.invites).filter((i) => i.from === current.code);
      if (sent.length >= 3 || sent.some((i) => i.to === code)) reject('Aguarde a resposta dos convites pendentes.', 409);
      const id = randomUUID();
      state.invites[id] = { id, from: current.code, to: code, until: now + INVITE_LIFE };
      changed = true;
    }
  } else if (action === 'accept' || action === 'decline') {
    const id = getId();
    const invite = state.invites[id];
    if (!invite || invite.to !== current.code) return reject('O convite expirou ou não é seu.', 404);
    if (action === 'accept') {
      if (inPlay(current.code) || inPlay(invite.from)) reject('Já existe um duelo em andamento.', 409);
      if (Object.keys(state.duels).length >= 2000) reject('A arena está temporariamente cheia.', 503);
      const members: [string, string] = [invite.from, current.code];
      state.duels[id] = makeDuel(id, members);
      clearInvites(members);
    } else { delete state.invites[id]; }
    changed = true;
  } else if (action === 'rematch' || action === 'cancel-rematch') {
    const duel = state.duels[getId()];
    if (!duel || !mine(duel)) return reject('Duelo não encontrado.', 404);
    if (!duel.started || duel.winner === null) return reject('A revanche só fica disponível após o resultado.', 409);
    if (!duel.rematch?.nextId) {
      const side = duel.members.indexOf(current.code) as Side;
      if (action === 'cancel-rematch') {
        if (duel.rematch?.confirmed[side]) {
          duel.rematch.confirmed[side] = false;
          if (!duel.rematch.confirmed.some(Boolean)) delete duel.rematch;
          changed = true;
        }
      } else {
        if (duel.members.some(inPlay)) return reject('Já existe um duelo em andamento.', 409);
        if (!duel.rematch || duel.rematch.expiresAt <= now) {
          duel.rematch = { confirmed: [false, false], expiresAt: now + INVITE_LIFE };
        }
        if (!duel.rematch.confirmed[side]) {
          duel.rematch.confirmed[side] = true;
          changed = true;
        }
        if (duel.rematch.confirmed.every(Boolean)) {
          if (Object.keys(state.duels).length >= 2000) return reject('A arena está temporariamente cheia.', 503);
          const nextId = randomUUID();
          state.duels[nextId] = makeDuel(nextId, duel.members);
          duel.rematch.nextId = nextId;
          clearInvites(duel.members);
        }
      }
    }
  } else if (action === 'hero' || action === 'fire' || action === 'leave') {
    const id = getId();
    const duel = state.duels[id];
    if (!duel || !mine(duel)) return reject('Duelo não encontrado.', 404);
    const side = duel.members.indexOf(current.code) as Side;
    if (duel.winner !== null) {
      if (action === 'hero') reject('O duelo já terminou.', 409);
    } else if (action === 'hero') {
      if (!isHero(body.hero)) return reject('Herói inválido.');
      if (duel.started) reject('A partida já começou.', 409);
      duel.heroes[side] = body.hero;
      if (duel.heroes[0] && duel.heroes[1]) { duel.started = true; duel.deadline = now + TURN_MS; }
      changed = true;
    } else if (action === 'leave') {
      if (!duel.started) { delete state.duels[id]; changed = true; }
      else finish(duel, other(side));
    } else {
      if (!duel.started || (duel.first + duel.turn) % 2 !== side || duel.turn !== body.turn) reject('Aguarde o seu turno.', 409);
      if (!validAim(body)) return reject('Escolha um ângulo e uma força válidos.');
      const shot = resolveShot(side, body, getWind(duel.seed, duel.turn), duel.turn);
      duel.last = shot;
      duel.shots[side]++;
      duel.hp[other(side)] = Math.max(0, duel.hp[other(side)] - shot.damage);
      duel.turn++;
      duel.deadline = now + TURN_MS;
      duel.rewardEligible = duel.shots.every((count) => count >= 2);
      const winner = duelWinner(duel.hp, duel.turn);
      if (winner !== null) finish(duel, winner);
      changed = true;
    }
  } else if (action !== 'snapshot' && action !== 'save') reject('Operação inválida.');

  const view: OnlineView = {
    me: profilePublic(current, now),
    found,
    invitations: Object.values(state.invites).filter((i) => i.from === current.code || i.to === current.code)
      .map((i) => ({ id: i.id, from: profilePublic(state.profiles[i.from], now), to: profilePublic(state.profiles[i.to], now) })),
    duels: Object.values(state.duels).filter(mine).sort((a, b) => Number(a.winner !== null) - Number(b.winner !== null) || b.created - a.created).slice(0, 10)
      .map(({ members, created: _created, ...rest }) => ({ ...rest,
        players: [profilePublic(state.profiles[members[0]], now), profilePublic(state.profiles[members[1]], now)],
      })),
  };
  return { view, changed, session };
}

declare global {
  var astraOnlineLocal: Row | undefined;
}

function connection() {
  const providedUrl = process.env.ASTRA_ONLINE_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.ASTRA_ONLINE_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!providedUrl || !key) {
    if (process.env.NODE_ENV !== 'production' || process.env.ASTRA_ONLINE_LOCAL_TEST === '1') return null;
    return reject('O servidor online ainda não está configurado.', 503);
  }
  const url = new URL(providedUrl);
  if (url.protocol !== 'https:') return reject('O servidor online deve usar HTTPS.', 503);
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' };
  if (!key.startsWith('sb_secret_')) headers.authorization = `Bearer ${key}`;
  return { endpoint: new URL('/rest/v1/astra_online_state', url), headers };
}
export async function runAction(body: Record<string, unknown>, cookie?: string) {
  const cfg = connection();
  if (!cfg) {
    const row = globalThis.astraOnlineLocal ??= { revision: 0, payload: blank() };
    const copy = structuredClone(row.payload);
    const result = applyAction(copy, body, cookie, Date.now());
    if (result.changed) globalThis.astraOnlineLocal = { revision: row.revision + 1, payload: copy };
    return result;
  }
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const read = await fetch(`${cfg.endpoint}?id=eq.1&select=revision,payload`,
      { headers: cfg.headers, cache: 'no-store', signal: AbortSignal.timeout(4500) });
    if (!read.ok) break;
    const [row] = await read.json() as Row[];
    if (!row) break;
    const result = applyAction(row.payload, body, cookie, Date.now());
    if (!result.changed) return result;
    const write = await fetch(`${cfg.endpoint}?id=eq.1&revision=eq.${row.revision}&select=revision`, {
      method: 'PATCH', headers: { ...cfg.headers, Prefer: 'return=representation' },
      body: JSON.stringify({ revision: row.revision + 1, payload: row.payload }),
      signal: AbortSignal.timeout(4500),
    });
    if (!write.ok) break;
    if ((await write.json() as { revision: number }[]).length === 1) return result;
  }
  return reject('A arena está indisponível. Tente novamente em instantes.', 503);
}
