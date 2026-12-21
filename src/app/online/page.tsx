'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { onlineRequest } from '@/components/game/OnlineProfile';
import { ProfileEmblem } from '@/components/game/ProfileEmblem';
import { DEFAULT_PROFILE_EMBLEM } from '@/game/online/emblems';
import { PlayerIdentityForm } from '@/components/game/PlayerIdentityForm';
import { readPlayerIdentity, savePlayerIdentity, type PlayerIdentity } from '@/game/online/playerIdentity';
import { usePlayerIdentity } from '@/hooks/usePlayerIdentity';
import { BATTLE_HERO_IDS, battleArtPath } from '@/game/characters/battleArt';
import { getCharacter } from '@/game/characters/registry';
import { LEVELS } from '@/game/data/levels';
import { useGameStore } from '@/stores/gameStore';
import { flight, getWind, GROUND, HEIGHT, START, WIDTH, type Duel, type OnlineView, type Profile, type Side } from '@/game/online/duel';
import styles from './page.module.css';

function Player({ player }: { player: Profile }) {
  return <span className={styles.player}><span aria-hidden="true" className={player.online ? styles.live : styles.offline} />
    <ProfileEmblem id={player.emblem} /> <strong>{player.name}</strong> <span>#{player.code}</span> <small>{player.online ? 'Online' : 'Offline'}</small></span>;
}

function Arena({ duel, reduceMotion }: { duel: Duel; reduceMotion: boolean }) {
  const last = duel.last;
  const points = last ? flight(last.side, last, getWind(duel.seed, last.offset)) : [];
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  return <svg className={styles.arena} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Arena dos dois heróis">
    <defs><linearGradient id="duel-sky" x2="0" y2="1"><stop stopColor="#291f64" /><stop offset="1" stopColor="#ed8a78" /></linearGradient></defs>
    <rect width={WIDTH} height={HEIGHT} fill="url(#duel-sky)" />
    <circle cx="546" cy="158" r="72" fill="#ffe9a7" opacity=".95" />
    <path d="M0 360L137 165 182 236 217 198 350 360 497 238 562 292 619 221 800 357V450H0Z" fill="#44316c" stroke="#35244f" strokeWidth="5" />
    <path d="M0 360L116 294 190 328 252 281 345 352 446 320 547 350 660 273 723 323 800 300V450H0Z" fill="#56416e" stroke="#35244f" strokeWidth="4" />
    <path d="M0 360H800V450H0Z" fill="#302149" stroke="#ffbf78" strokeWidth="7" />
    <path d="M30 390h72m49 31h80m42-24h98m15-19h67m58 47h84m54-27h95" stroke="#6e507b" strokeWidth="7" strokeLinecap="round" />
    {duel.heroes.map((hero, i) => hero && <image key={i} href={`/${battleArtPath(hero)}`} x={START[i] - 66} y={228} width={132} height={132} />)}
    {last && <g key={last.offset}>
      <path d={path} stroke="#ffe7a0" strokeWidth="3" strokeDasharray="7 9" opacity=".82" fill="none" />
      <circle cx={last.impact.x} cy={last.impact.y} r={last.damage ? 21 : 12} fill={last.damage ? '#ffd064' : '#b7a9ca'} opacity=".66" />
      {!reduceMotion && <circle r="8" fill="#ffed89"><animateMotion path={path} dur=".65s" fill="freeze" /></circle>}
    </g>}
  </svg>;
}

export default function OnlinePage() {
  const [view, setView] = useState<OnlineView>();
  const [found, setFound] = useState<Profile | null | undefined>();
  const [code, setCode] = useState('');
  const identity = usePlayerIdentity();
  const [lobbyTab, setLobbyTab] = useState<'search' | 'invitations' | 'history'>('search');
  const [lobbyIndex, setLobbyIndex] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [error, setError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [copy, setCopy] = useState('');
  const [busy, setBusy] = useState(false);
  const [angle, setAngle] = useState(45);
  const [power, setPower] = useState(67);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [inLobby, setInLobby] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [reward, setReward] = useState<number>();
  const pending = useRef(false);
  const triedLink = useRef(false);
  const generation = useRef(0);
  const reduceMotion = useGameStore((state) => state.settings.reduceMotion);
  const me = view?.me;
  const selected = view?.duels.find((duel) => duel.id === matchId);
  const activeMatch = view?.duels.find((duel) => duel.winner === null);
  const rematchRound = selected?.rematch?.nextId === activeMatch?.id ? activeMatch : undefined;
  const match = rematchRound ?? selected ?? activeMatch ??
    (inLobby ? undefined : view?.duels.find((duel) => duel.rematch && !duel.rematch.nextId && duel.rematch.confirmed.some(Boolean)));
  const side = (match?.players.findIndex((p) => p.code === me?.code) ?? 0) as Side;
  const result = match?.winner;
  const isMyTurn = !!match?.started && result === null && (match.first + match.turn) % 2 === side;

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      if (controller.signal.aborted) return;
      const revision = generation.current;
      if (!pending.current) {
        try {
          const payload = await onlineRequest('snapshot', {}, controller.signal);
          if (revision === generation.current && !pending.current && !controller.signal.aborted) {
            setView(payload);
            setConnectionError('');
          }
        } catch (err) {
          if (!controller.signal.aborted && revision === generation.current) setConnectionError((err as Error).message);
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, 1800);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!match || match.winner !== null) return;
    const timer = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(timer);
  }, [match?.id, match?.winner]);

  useEffect(() => {
    if (match?.id) {
      setMatchId(match.id);
      setReward(undefined);
      setConfirmExit(false);
    }
  }, [match?.id]);

  useEffect(() => {
    if (!match || !match.rewardEligible || match.winner === null) return;
    const game = useGameStore.getState();
    const highestBase = LEVELS.reduce((max, level) => game.completedLevels[level.arenaId]
      ? Math.max(max, level.rewards.baseCurrency) : max, 0);
    const amount = match.winner === side ? Math.max(225, Math.ceil(highestBase * 1.5)) : 75;
    const grant = () => {
      const current = useGameStore.getState();
      const already = current.onlineDuelRewards?.[match.id];
      if (already) { setReward(already); return; }
      // Guard against a second tab with a stale in-memory save.
      try {
        const saved = JSON.parse(localStorage.getItem('astra-artillery-save') ?? '{}').state;
        if (saved?.onlineDuelRewards?.[match.id]) { setReward(saved.onlineDuelRewards[match.id]); return; }
      } catch { /* The store will handle unavailable browser storage. */ }
      useGameStore.setState((state) => ({
        currency: state.currency + amount,
        onlineDuelRewards: { ...state.onlineDuelRewards, [match.id]: amount },
      }));
      setReward(amount);
    };
    if (navigator.locks) void navigator.locks.request('astra-online-duel-reward', grant);
    else grant();
  }, [match?.id, match?.winner, match?.rewardEligible, side]);

  async function act(action: string, data?: Record<string, unknown>) {
    if (pending.current) return false;
    pending.current = true;
    generation.current += 1;
    setBusy(true);
    setError('');
    try {
      const payload = await onlineRequest(action, data);
      setView(payload);
      if (action === 'lookup' || action === 'invite') setFound(payload.found ?? null);
      if (action === 'accept') setMatchId(payload.duels.find((duel) => duel.winner === null)?.id ?? null);
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally { pending.current = false; setBusy(false); }
  }

  async function save(profile: PlayerIdentity) {
    if (await act('save', { name: profile.name, emblem: profile.emblem })) setEditingName(false);
  }

  useEffect(() => {
    if (!me) return;
    const stored = readPlayerIdentity();
    if (stored?.name !== me.name || stored.emblem !== (me.emblem ?? DEFAULT_PROFILE_EMBLEM)) savePlayerIdentity(me);
  }, [me?.name, me?.emblem]);

  useEffect(() => {
    if (!view || me || !identity || triedLink.current) return;
    triedLink.current = true;
    // Use the same profile without a second form. In supporting browsers serialize
    // first-time registration across tabs, rechecking the shared session first.
    const link = async () => {
      if (pending.current) return;
      pending.current = true;
      generation.current += 1;
      setBusy(true);
      setError('');
      try {
        const fresh = await onlineRequest('snapshot');
        setView(fresh.me ? fresh : await onlineRequest('save', { ...identity }));
      } catch (err) { setError((err as Error).message); }
      finally { pending.current = false; setBusy(false); }
    };
    if (navigator.locks) void navigator.locks.request('astra-player-registration', link);
    else void link();
  }, [view, me, identity]);

  function selectLobby(tab: typeof lobbyTab) {
    setLobbyTab(tab);
    setLobbyIndex(0);
  }

  function pickMatch(id: string) {
    setReward(undefined); setConfirmExit(false); setMatchId(id);
  }

  const incomingId = view?.invitations.find((invitation) => invitation.to.code === me?.code)?.id;
  useEffect(() => {
    if (incomingId) {
      setLobbyTab('invitations');
      setLobbyIndex(view?.invitations.findIndex((invitation) => invitation.id === incomingId) ?? 0);
    }
  }, [incomingId]);

  const invitations = view?.invitations ?? [];
  const duels = view?.duels ?? [];
  const slotItems = lobbyTab === 'invitations' ? invitations : duels;
  const slotIndex = Math.min(lobbyIndex, Math.max(0, slotItems.length - 1));
  const invitation = invitations[slotIndex];
  const previous = duels[slotIndex];
  const lobbyMode = !match || editingName;
  const isSetup = Boolean(view && identity !== undefined && (!me || editingName));

  return <main className={`${styles.page} ${lobbyMode ? styles.compact : ''}`} data-reduce-motion={reduceMotion}>
    <header className={styles.title}><Link href="/">← Início</Link><h1>Duelo online</h1>
      <p>Convide um amigo pelo código e jogue em turnos, pela internet.</p></header>
    {error && !isSetup && <p className={styles.error} role="alert">{error}</p>}
    {connectionError && <p className={styles.error} role="alert">{connectionError}</p>}
    {(!view || identity === undefined) && !connectionError && <p role="status">Conectando à arena…</p>}
    {isSetup && (identity && !me ?
      <section className={styles.panel} aria-label="Ativar perfil no duelo">
        <p role="status">{error || 'Conectando seu perfil ao duelo…'}</p>
        {error && <button type="button" disabled={busy} onClick={() => void save(identity)}>Tentar de novo</button>}
      </section> :
      <PlayerIdentityForm initial={me ? { name: me.name, emblem: me.emblem ?? DEFAULT_PROFILE_EMBLEM } : undefined}
        busy={busy} error={error} onSave={save} onCancel={me ? () => { setError(''); setEditingName(false); } : undefined} />)}
    {me && !editingName && !match && <section className={styles.panel} aria-label="Seu perfil online">
      <Player player={me} />
      <div className={styles.actions}><button type="button" onClick={() => { setError(''); setEditingName(true); }}>Editar perfil</button>
        <button type="button" onClick={() => { void navigator.clipboard?.writeText(me.code).then(() => setCopy('Código copiado.')).catch(() => setCopy('Selecione o código para copiá-lo.')); }}>Copiar código</button>
        <span role="status">{copy}</span></div>
    </section>}

    {me && !match && !editingName && <section className={styles.panel} aria-label="Convites">
      <nav className={styles.lobbyTabs} aria-label="Seções da sala">
        <button type="button" aria-pressed={lobbyTab === 'search'} onClick={() => selectLobby('search')}>Buscar amigo</button>
        <button type="button" aria-pressed={lobbyTab === 'invitations'} onClick={() => selectLobby('invitations')}>Convites{invitations.length > 0 ? ` (${invitations.length})` : ''}</button>
        <button type="button" aria-pressed={lobbyTab === 'history'} onClick={() => selectLobby('history')}>Partidas anteriores</button>
      </nav>
      {lobbyTab === 'search' && <>
        <form className={styles.search} onSubmit={(e) => { e.preventDefault(); void act('lookup', { code }); }}>
          <label htmlFor="friend-code">Código do amigo</label>
          <div className={styles.searchRow}><input id="friend-code" inputMode="numeric" required pattern="[0-9]{6}" maxLength={6}
            value={code} onChange={(e) => { setCode(e.target.value.replace(/[^0-9]/g, '')); setFound(undefined); }} />
            <button disabled={busy || code.length !== 6}>Buscar</button></div>
        </form>
        {found === null && <p>Nenhum jogador encontrado.</p>}
        {found && <div className={styles.actions}><Player player={found} />
          <button disabled={busy} onClick={() => { void act('invite', { code: found.code }).then(ok => { if (ok) selectLobby('invitations'); }); }}>Convidar</button></div>}
      </>}
      {lobbyTab === 'invitations' && (invitation ? <div className={styles.invite} key={invitation.id}>
        {invitation.to.code === me.code ? <><Player player={invitation.from} />
          <button disabled={busy} onClick={() => void act('accept', { id: invitation.id })}>Aceitar convite</button>
          <button disabled={busy} onClick={() => void act('decline', { id: invitation.id })}>Recusar</button></>
          : <span>Convite enviado para {invitation.to.name}. Aguardando resposta.</span>}
      </div> : <p>Nenhum convite no momento.</p>)}
      {lobbyTab === 'history' && (previous ? <button type="button" onClick={() => pickMatch(previous.id)}>
        {previous.rematch && !previous.rematch.nextId && previous.rematch.confirmed.some(Boolean) ? 'Ver pedido de revanche de' : 'Ver resultado contra'} {previous.players.find((p) => p.code !== me.code)?.name}
      </button> : <p>Nenhuma partida ainda.</p>)}
      {lobbyTab !== 'search' && slotItems.length > 1 && <div className={styles.pagination}>
        <button type="button" disabled={slotIndex === 0} onClick={() => setLobbyIndex(slotIndex - 1)} aria-label="Anterior">‹</button>
        <span>{slotIndex + 1} / {slotItems.length}</span>
        <button type="button" disabled={slotIndex + 1 === slotItems.length} onClick={() => setLobbyIndex(slotIndex + 1)} aria-label="Próximo">›</button>
      </div>}
    </section>}
    {me && match && <section className={styles.panel} aria-label="Duelo privado">
      <div className={styles.score}>{match.players.map((player, i) => <div key={player.code}>
        <Player player={player} />
        {match.started && <><meter min={0} max={100} value={match.hp[i]} aria-label={`Vida de ${player.name}`} /> <strong>{match.hp[i]} PV</strong></>}
        {match.heroes[i] && <p>{getCharacter(match.heroes[i]!)?.name}</p>}
      </div>)}</div>
      {!match.started && <>
        <h2>Escolha seu herói</h2>
        <p>{match.heroes[side] ? 'Herói escolhido. Aguardando o outro jogador.' : 'A partida começa quando os dois estiverem prontos.'}</p>
        <div className={styles.heroes}>{BATTLE_HERO_IDS.map((hero) =>
          <button key={hero} aria-pressed={match.heroes[side] === hero} disabled={busy} onClick={() => void act('hero', { id: match.id, hero })}>
            <img src={`/${battleArtPath(hero)}`} alt="" loading="lazy" width="66" height="66" />{getCharacter(hero)?.name}</button>)}</div>
      </>}
      {match.started && <Arena duel={match} reduceMotion={reduceMotion} />}
      {match.started && result === null && <>
        <div aria-live="polite"><h2>{isMyTurn ? 'Seu turno' : `Turno de ${match.players[side === 0 ? 1 : 0].name}`}</h2></div>
        <p>Rodada {match.turn + 1} · Vento {getWind(match.seed, match.turn)} · {Math.max(0, Math.ceil((match.deadline - clock) / 1000))} s</p>
        {match.last && <p>{match.last.damage > 0 ? `Último disparo: ${match.last.damage} de dano.` : 'O último disparo não acertou.'}</p>}
        <div className={styles.controls}>
          <label>Ângulo: {angle}°<input type="range" min={10} max={80} value={angle} disabled={!isMyTurn || busy} onChange={(e) => setAngle(Number(e.target.value))} /></label>
          <label>Força: {power}%<input type="range" min={10} max={100} value={power} disabled={!isMyTurn || busy} onChange={(e) => setPower(Number(e.target.value))} /></label>
          <button disabled={!isMyTurn || busy} onClick={() => void act('fire', { id: match.id, turn: match.turn, angle, power })}>Disparar</button>
        </div>
      </>}
      {result !== null && <div role="status">
        <h2>{result === 'draw' ? 'Empate' : result === side ? 'Vitória!' : 'Derrota'}</h2>
        <p>{match.rewardEligible ? reward ? `Recompensa: ${reward} créditos no seu progresso local.` : 'Registrando recompensa…'
          : 'O duelo precisa de dois disparos de cada lado para premiar os jogadores.'}</p>
        <div className={styles.actions}>
          {match.started && !match.rematch?.nextId && (
            match.rematch?.confirmed[side] ? <>
              <span>Aguardando a confirmação de {match.players[side === 0 ? 1 : 0].name}.</span>
              <button disabled={busy} onClick={() => void act('cancel-rematch', { id: match.id })}>Retirar confirmação</button>
            </> : <>
              {match.rematch?.confirmed[side === 0 ? 1 : 0] && <span>Seu adversário pediu uma revanche.</span>}
              <button disabled={busy || Boolean(activeMatch)} onClick={() => void act('rematch', { id: match.id })}>
                {match.rematch?.confirmed[side === 0 ? 1 : 0] ? 'Confirmar revanche' : 'Pedir revanche'}
              </button>
            </>
          )}
          <button onClick={() => { setInLobby(true); setMatchId(null); setReward(undefined); }}>Voltar ao lobby</button>
        </div>
      </div>}
      {result === null && (confirmExit ? <div className={styles.actions}>
        <p>{match.started ? 'Abandonar encerra a partida e dá a vitória ao adversário.' : 'Sair cancela a sala.'}</p>
        <button disabled={busy} onClick={() => void act('leave', { id: match.id }).then((ok) => { if (ok) setConfirmExit(false); })}>Confirmar saída</button>
        <button onClick={() => setConfirmExit(false)}>Continuar no duelo</button>
      </div> : <button className={styles.exit} disabled={busy} onClick={() => setConfirmExit(true)}>Sair do duelo</button>)}
    </section>}
  </main>;
}
