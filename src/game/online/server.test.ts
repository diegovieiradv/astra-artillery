import { describe, expect, it, vi } from 'vitest';
import { applyAction, blank, runAction } from './server';
import { duelWinner, getWind, resolveShot, TURN_MS } from './duel';

describe('duelo privado', () => {
  const setup = () => {
    const state = blank();
    const act = (action: string, session?: string, data: Record<string, unknown> = {}, when = 10_000) =>
      applyAction(state, { action, ...data }, session, when);
    const a = act('save', undefined, { name: 'Jogadora A' });
    const b = act('save', undefined, { name: 'Jogador B' });
    const c = act('save', undefined, { name: 'Visitante' });
    const invite = act('invite', a.session, { code: b.view.me!.code }).view.invitations[0];
    act('accept', b.session, { id: invite.id });
    act('hero', a.session, { id: invite.id, hero: 'kai' });
    act('hero', b.session, { id: invite.id, hero: 'luna' });
    return { state, act, a, b, c, id: invite.id };
  };
  it('exige as duas confirmações e reaproveita apenas os jogadores da sala', () => {
    const { state, act, a, b, id } = setup();
    act('leave', a.session, { id });
    const old = structuredClone(state.duels[id]);
    act('rematch', a.session, { id });
    act('rematch', a.session, { id });
    expect(Object.keys(state.duels)).toEqual([id]);
    expect(act('snapshot', b.session).view.duels[0].rematch?.confirmed).toEqual([true, false]);
    act('cancel-rematch', a.session, { id });
    expect(state.duels[id].rematch).toBeUndefined();
    act('rematch', a.session, { id });
    act('rematch', b.session, { id });
    const nextId = state.duels[id].rematch?.nextId;
    expect(nextId).toBeTruthy();
    expect(nextId).not.toBe(id);
    expect(state.duels[nextId!]).toMatchObject({ members: old.members, hp: [100, 100], heroes: [null, null], shots: [0, 0], turn: 0, winner: null, rewardEligible: false });
    const { rematch: _rematch, ...preserved } = state.duels[id];
    expect(preserved).toEqual(old);
    act('rematch', b.session, { id });
    expect(Object.keys(state.duels)).toHaveLength(2);
    act('hero', a.session, { id: nextId, hero: 'bolt' });
    act('hero', b.session, { id: nextId, hero: 'nova' });
    expect(act('snapshot', a.session).view.duels[0].heroes).toEqual(['bolt', 'nova']);
  });

  it('não carrega a confirmação de uma revanche expirada', () => {
    const { state, act, a, b, id } = setup();
    act('leave', a.session, { id });
    act('rematch', a.session, { id });
    act('rematch', b.session, { id }, 190_001);
    expect(Object.keys(state.duels)).toEqual([id]);
    expect(state.duels[id].rematch?.confirmed).toEqual([false, true]);
  });

  it('reusa o código com sessão independente e publica somente o perfil', () => {
    const { act, a, b } = setup();
    expect(a.view.me?.code).toMatch(/^\d{6}$/);
    expect(a.view.me?.code).not.toEqual(b.view.me?.code);
    expect(act('save', a.session, { name: 'Piloto A' }).view.me).toMatchObject({ code: a.view.me?.code, name: 'Piloto A' });
    expect(act('snapshot').view.me).toBeNull();
    expect(Object.keys(act('identity', a.session).view.me!)).toEqual(['code', 'name', 'online', 'emblem']);
    expect(act('identity', a.session, {}, 100_000).view.me?.online).toBe(false);
  });
  it('mantém o código dos perfis antigos e aceita apenas emblemas do catálogo', () => {
    const { state, act, a } = setup();
    const code = a.view.me!.code;
    delete state.profiles[code].emblem;
    expect(act('identity', a.session).view.me?.emblem).toBe('sun');
    expect(act('save', a.session, { name: 'Pilota Astra', emblem: 'wing' }).view.me).toMatchObject({ code, emblem: 'wing' });
    expect(act('save', a.session, { name: 'Pilota Astra Dois' }).view.me).toMatchObject({ code, emblem: 'wing' });
    expect(() => act('save', a.session, { name: 'Pilota Astra', emblem: 'inventado' })).toThrow('Escolha um emblema válido');
    expect(act('identity', a.session).view.me?.emblem).toBe('wing');
  });
  it('previne acesso de terceiros, turnos fora de ordem e confirma resultado idêntico nas duas sessões', () => {
    const { state, act, a, b, c, id } = setup();
    expect(() => act('fire', c.session, { id, turn: 0, angle: 45, power: 67 })).toThrow('Duelo não encontrado');
    const sessions = [a.session, b.session];
    expect(() => act('fire', sessions[1 - state.duels[id].first], { id, turn: 0, angle: 45, power: 67 })).toThrow('Aguarde');
    for (let turn = 0; turn < 20 && state.duels[id].winner === null; turn++) {
      const d = state.duels[id];
      const side = ((d.first + turn) % 2) as 0 | 1;
      // A first pair of deliberate misses prevents an early KO before eligibility.
      const shots = Array.from({ length: 91 }, (_, i) => resolveShot(side, { angle: 45, power: i + 10 }, getWind(d.seed, turn), turn));
      const best = turn < 2 ? shots[0] : shots.reduce((x, y) => x.damage > y.damage ? x : y);
      act('fire', sessions[side], { id, turn, angle: best.angle, power: best.power });
      if (state.duels[id].winner === null) expect(() => act('fire', sessions[side], { id, turn, angle: 45, power: 67 })).toThrow('Aguarde');
    }
    const one = act('snapshot', a.session).view.duels[0];
    const two = act('snapshot', b.session).view.duels[0];
    expect(one.winner).not.toBeNull();
    expect(one.rewardEligible).toBe(true);
    expect(one.winner).toBe(duelWinner(one.hp, one.turn));
    expect(one).toEqual(two);
  });
  it('encerra turno abandonado no servidor sem premiar participação inexistente', () => {
    const { state, act, a, id } = setup();
    const first = state.duels[id].first;
    const duel = act('snapshot', a.session, {}, 10_001 + TURN_MS).view.duels[0];
    expect(duel.winner).toBe(1 - first);
    expect(duel.rewardEligible).toBe(false);
  });
});

describe('armazenamento do Supabase', () => {
  it('repete a transação quando outro servidor confirma primeiro', async () => {
    vi.stubEnv('ASTRA_ONLINE_SUPABASE_URL', 'https://fixture.example');
    vi.stubEnv('ASTRA_ONLINE_SUPABASE_SERVICE_ROLE_KEY', 'sb_secret_fixture_not_a_real_key');
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json([{ revision: 0, payload: blank() }]))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([{ revision: 1, payload: blank() }]))
      .mockResolvedValueOnce(Response.json([{ revision: 2 }]));
    vi.stubGlobal('fetch', fetcher);
    try {
      const result = await runAction({ action: 'save', name: 'Capitã C' });
      expect(result.view.me?.name).toBe('Capitã C');
      expect(result.session).toMatch(/^[a-f0-9]{64}$/);
      expect(fetcher).toHaveBeenCalledTimes(4);
      expect(fetcher.mock.calls[1][0]).toContain('revision=eq.0');
      expect(fetcher.mock.calls[3][0]).toContain('revision=eq.1');
      const committed = JSON.parse(fetcher.mock.calls[3][1].body);
      expect(committed.revision).toBe(2);
      expect(committed.payload.profiles[result.view.me!.code].session).not.toBe(result.session);
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });
});
