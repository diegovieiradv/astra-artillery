'use client';

import { LandscapeGate } from '@/components/ui/LandscapeGate';
import * as ExpeditionChallenges from '@/game/data/campaignChallenges';
import { campaignProjectile } from '@/game/data/campaignPresets';
import { CampaignTacticalControl } from '@/components/game/CampaignTactical';
import { readCampaignTactical, TACTICAL_SNAPSHOT_EVENT, USE_TACTICAL_EVENT, type CampaignTacticalSnapshot } from '@/game/data/campaignTactical';
import { useEffect, useId, useMemo, useRef, useState, useCallback, type Ref } from 'react';
import { useRouter } from 'next/navigation';
import { usePhaserGame } from '@/hooks/usePhaserGame';
import { useGameStore, useBattleStore } from '@/stores/gameStore';
import { MobileControls } from '@/components/game/MobileControls';
import { BattleHealth } from '@/components/game/BattleHealth';
import { WeatherIndicator } from '@/components/game/WeatherIndicator';
import { PauseOverlay } from '@/components/game/PauseOverlay';
import { CampaignDialogue } from '@/components/game/CampaignDialogue';
import { CAMPAIGN_ENDING, CAMPAIGN_FINAL_LEVEL, isCampaignSceneSeen, markCampaignSceneSeen } from '@/game/presentation/campaignStory';
import { getCampaignEnemy } from '@/game/characters/campaignEnemies';
import { HeroEntrance } from '@/components/game/HeroEntrance';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import { ContextualTipToast } from '@/components/ui/ContextualTipToast';
import { PhotoMode } from '@/components/ui/PhotoMode';
import { CHARACTERS } from '@/game/characters/registry';
import { LEVELS } from '@/game/data/levels';
import { BATTLE_HEALTH_EVENT, type BattleEndEvent, type BattleHealthSnapshot } from '@/types/battle';
import { getArena } from '@/game/maps/arenas';
import { ArenaAmbience } from '@/components/game/ArenaAmbience';
import { arenaArtworkUrl } from '@/game/presentation/arenaArtwork';
import { BOSS_TELEGRAPH_EVENT, type BossTelegraphSnapshot } from '@/game/data/bossTelegraphs';
import { BossAttackNotice } from '@/components/game/BossAttackNotice';
import { SHOT_HUD_EVENT, type ShotHudSnapshot } from '@/game/presentation/shotHud';
import { ShotPanel } from '@/components/game/ShotPanel';
import { dailyFor, DAILY_REWARD, fulfillsDaily, getTournament, advanceTournament, saveTournament,
  loadModeBattle, modeRules, MODE_RETURN, MODE_TITLES } from '@/game/data/offlineModes';
import { getXpReward } from '@/game/data/playerLevels';
import { getMasteryXpReward } from '@/game/data/characterMastery';
import { campaignChallengePassed, getCampaignChallenge } from '@/game/data/campaignChallenges';
import { getTrainingMode } from '@/game/data/trainingMode';
import { GUIDED_TRAINING_EVENT, type GuidedFeedback } from '@/game/data/guidedTraining';
import { GuidedPractice } from '@/components/game/GuidedPractice';
import { earnMedal } from '@/game/data/ranking';
import { getRandomWeather } from '@/game/data/weather';
import { audioManager, vibrationManager } from '@/utils/audio';
import { useArenaMusic } from '@/hooks/useArenaMusic';
import { enterBattleFullscreen, exitFullscreen, isFullscreen, leaveBattleFullscreen } from '@/utils/fullscreen';
import { incrementMissStreak, resetMissStreak, getMissStreak } from '@/game/data/tips';
import styles from './page.module.css';

type ResultsPosterProps = {
  winner: BattleEndEvent['winner'];
  turns: number;
  damageDealt: number;
  damageTaken: number;
  creditsEarned?: number;
  opponent: string;
  stageNumber?: number;
  stageName: string;
  finalStage: boolean;
  backdrop?: string;
  reduceMotion: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
  onMap: () => void;
  onRetry?: () => void;
  modeName?: string;
  modeNote?: string;
  challenge?: { title: string; status: string; emblem: string; earned: boolean };
  onCharacters: () => void;
};

export function BattleResultsPoster({
  winner, turns, damageDealt, damageTaken, creditsEarned = 0, opponent, stageNumber, stageName, finalStage,
  backdrop, reduceMotion, headingRef, onMap, onCharacters, onRetry, modeName, modeNote, challenge,
}: ResultsPosterProps) {
  const heading = useId();
  const publishedWin = winner === 'player';
  const draw = winner === 'draw';
  const outcome = publishedWin ? 'victory' : draw ? 'draw' : 'defeat';
  const resultTitle = publishedWin ? 'Vitória!' : draw ? 'Empate' : 'Derrota';
  const rating = turns <= 5 ? 3 : turns <= 10 ? 2 : 1;
  const stage = stageNumber ? `Fase ${String(stageNumber).padStart(2, '0')} · ${stageName}` : stageName;
  const stats = [
    ['Turnos', turns, '▤'], ['Dano causado', damageDealt, '✦'], ['Dano recebido', damageTaken, '◆'],
  ] as const;

  return (
    <main className={styles.resultsOverlay} data-outcome={outcome} data-reduced-motion={reduceMotion} aria-labelledby={heading}>
      {backdrop && <img className={styles.resultsBackdrop} src={backdrop} alt="" draggable={false} />}
      <article className={styles.resultsCard} aria-label="Resultado da batalha">
        <header className={styles.posterRibbon}>
          <span aria-hidden="true">✦</span> {modeName ?? 'Diário de expedição'} <span aria-hidden="true">✦</span>
        </header>
        <div className={styles.posterBody}>
          <div className={styles.posterSide}>
            <svg className={styles.resultSeal} viewBox="0 0 250 220" aria-hidden="true" focusable="false">
              <path fill="#ad794f" opacity=".22" d="M82 174h87l30 30-33-4-9 15-29-22-37 22-7-17-32 3z" />
              <path fill="var(--seal-ribbon)" stroke="#503047" strokeWidth="4" strokeLinejoin="round"
                d="m86 165-35 38 30-6 10 15 34-27m40-20 35 38-31-6-10 15-34-27" />
              <path fill="var(--seal-shadow)" d="M57 105c0-42 27-74 69-74 42 0 72 34 72 74s-28 77-72 77c-42 0-69-35-69-77Z" />
              <path fill="var(--seal-paper)" stroke="#503047" strokeWidth="5"
                d="M55 100c0-42 28-75 69-75s72 35 72 75-28 75-72 75-69-33-69-75Z" />
              <path d="M64 101c0-36 24-66 60-66 34 0 63 29 63 65s-26 66-63 66c-35 0-60-30-60-65Z"
                fill="none" stroke="var(--seal-deep)" strokeWidth="2.8" strokeDasharray="4 5" strokeLinecap="round" />
              <path d="M58 150q-22-8-30-29m30 28q-20 6-33-2m13-9q-15-6-16-17m12-19q-5 15 2 24m10 22q-15 5-24-8m170 11q22-8 30-29m-30 28q20 6 33-2m-13-9q15-6 16-17m-12-19q5 15-2 24m-10 22q15 5 24-8"
                fill="none" stroke="var(--seal-deep)" strokeWidth="3" strokeLinecap="round" />
              <path fill="var(--seal-ribbon)" stroke="var(--seal-deep)" strokeWidth="2.7" strokeLinejoin="round"
                d="m25 65 6 10 11 5-11 5-6 11-6-11-11-5 11-5Zm198-9 5 8 9 4-9 5-5 8-5-8-9-5 9-4Z" />
              {publishedWin ? (
                <g stroke="#503047" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  <path fill="#edaa50" d="M109 84H92v10c0 15 8 23 25 23l-2-10c-10-1-14-6-14-14h8Zm31 0h17v10c0 15-8 23-25 23l2-10c10-1 14-6 14-14h-8Z" />
                  <path fill="#ffcb67" d="M103 75h43v18c0 17-8 30-21 32-14-2-22-15-22-32Zm17 48h10v12h13v11h-36v-11h13Z" />
                  <path fill="#fff0b9" d="m125 82 4 7 8 1-6 5 1 8-7-4-7 4 1-8-6-5 8-1Z" strokeWidth="2" />
                </g>
              ) : draw ? (
                <g stroke="#503047" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  <path fill="none" d="M124 68v68m-16 6h32M91 83h66m-63 1-14 27h29l-15-27Zm60 0-14 27h29l-15-27Z" />
                  <path fill="#a8d3bf" d="M80 111h29q-3 13-15 13t-14-13Zm60 0h29q-3 13-15 13t-14-13Z" />
                  <circle cx="124" cy="70" r="6" fill="#fff0cf" />
                </g>
              ) : (
                <g stroke="#503047" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                  <path fill="#b9a3c6" d="M124 65q15 11 32 13v27c0 21-11 34-32 43-20-9-33-24-33-43V78q23-5 33-13Z" />
                  <path fill="#dbc3db" d="M123 75q14 9 23 9v22c0 17-8 28-22 35-14-7-24-20-24-35V84q15-3 23-9Z" strokeWidth="2.5" />
                  <path d="m128 78-9 20 11 4-12 15 6 20" fill="none" />
                </g>
              )}
              <path d="M71 50l-10-9m124 6 8-11M38 101l-10 2m182-8 10-2" fill="none"
                stroke="var(--seal-deep)" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            {publishedWin ? (
              <div className={styles.resultsStars} role="img" aria-label={`${rating} de 3 estrelas`}>
                <span aria-hidden="true">{'★'.repeat(rating)}{'☆'.repeat(3 - rating)}</span>
              </div>
            ) : <span className={styles.resultMotto}>{draw ? 'Forças em equilíbrio' : 'Uma nova chance espera'}</span>}
          </div>
          <div className={styles.posterStory}>
            <p className={styles.resultStage}>{stage}</p>
            <h1 ref={headingRef} id={heading} tabIndex={-1} className={styles.resultTitle}>{resultTitle}</h1>
            <p className={styles.resultSubtitle}>
              {modeNote ?? (publishedWin ? `Você derrotou ${opponent} em ${turns} ${turns === 1 ? 'turno' : 'turnos'}!`
                : draw ? 'A partida terminou empatada.' : `${opponent} foi mais forte desta vez.`)}
            </p>
            {publishedWin && creditsEarned > 0 && <p>+{creditsEarned.toLocaleString('pt-BR')} créditos Astra</p>}
            {challenge && (
              <p className={styles.challengeResult}>
                <strong>Desafio opcional: {challenge.title}.</strong> {challenge.status}{' '}
                {challenge.earned ? 'Recompensa conquistada:' : 'Recompensa:'} {challenge.emblem}.
              </p>
            )}
            <dl className={styles.stats}>
              {stats.map(([label, value, icon]) => (
                <div className={styles.stat} key={label}>
                  <dt className={styles.statLabel}><span aria-hidden="true">{icon}</span>{label}</dt>
                  <dd className={styles.statValue}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <footer className={styles.actions}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={onMap}>
            {modeName ? `Voltar: ${modeName}` : publishedWin && !finalStage ? 'Próxima fase' : 'Voltar ao mapa'} <span aria-hidden="true">→</span>
          </button>
          {onRetry && <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onRetry}>
            {modeName ? 'Jogar novamente' : 'Tentar de novo'}
          </button>}
          {!modeName && <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCharacters}>
            Mudar personagem
          </button>}
        </footer>
      </article>
    </main>
  );
}

export default function GameClient() {
  const router = useRouter();
  const battle = useBattleStore();
  const { battleResult, setBattleResult, resetBattle, setBattleConfig } = battle;
  const [modeKind] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    return query.get('mode') || (['daily', 'tournament', 'sandbox'].find(key => query.has(key)) ?? null);
  });
  const [modeBattle] = useState(() => modeKind ? loadModeBattle(modeKind) : null);
  const mode = modeBattle?.mode ?? null;
  const rules = useMemo(() => modeRules(mode), [mode]);
  const modeName = mode ? MODE_TITLES[mode.kind] : undefined;
  const modeReturn = mode ? MODE_RETURN[mode.kind] : '/map';
  const playerCharacter = modeBattle ? CHARACTERS[modeBattle.playerId] : battle.playerCharacter;
  const cpuCharacter = modeBattle ? CHARACTERS[modeBattle.cpuId] : battle.cpuCharacter;
  const levelId = modeBattle?.levelId ?? battle.levelId;
  const campaignOpponent = modeKind ? undefined : getCampaignEnemy(levelId);
  const difficulty = modeBattle?.difficulty ?? battle.difficulty;
  const guidedExercise = mode?.kind === 'training' ? getTrainingMode(mode.exercise) : undefined;
  const [guidedAttempt, setGuidedAttempt] = useState<GuidedFeedback>();
  const [modeNote, setModeNote] = useState<string>();
  const [bossAttack, setBossAttack] = useState<BossTelegraphSnapshot>(null);
  const [tacticalHud, setTacticalHud] = useState<CampaignTacticalSnapshot>();
  const [shotHud, setShotHud] = useState<ShotHudSnapshot>();
  const { settings, completeCampaignBattle } = useGameStore();
  const handledResults = useRef(new Set<string>());
  const [creditsEarned, setCreditsEarned] = useState(0);
  
  const engineRef = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const [showEnding, setShowEnding] = useState(false);
  const [result, setResult] = useState<BattleEndEvent | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const winner = result?.winner;
  const turnsPlayed = result?.turnsPlayed ?? 0;
  const playerDamageDealt = result?.playerDamageDealt ?? 0;
  const cpuDamageDealt = result?.cpuDamageDealt ?? 0;
  const [battleReady, setBattleReady] = useState(false);
  const [battleHealth, setBattleHealth] = useState<BattleHealthSnapshot | null>(null);
  const arena = getArena(levelId ?? 'arena_1');
  const artUrl = arenaArtworkUrl(arena.id);
  const [art, setArt] = useState<{ url: string; state: 'ready' | 'fallback' }>();
  const artState = art?.url === artUrl ? art.state : 'loading';
  const arenaArtSettled = artState !== 'loading';
  const [arenaVisible, setArenaVisible] = useState(false);
  const [engineError, setEngineError] = useState(false);
  const [currentWeather, setCurrentWeather] = useState<ReturnType<typeof getRandomWeather>>('clear');
  const [isPaused, setIsPaused] = useState(false);
  const [isFS, setIsFS] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const togglePhoto = useCallback(() => setPhotoMode(active => !active), []);
  
  useArenaMusic(levelId ?? null, settings);

  useEffect(() => {
    void audioManager.preloadAll().catch(console.warn);
  }, []);

  useEffect(() => {
    if (levelId) setCurrentWeather(getRandomWeather());
  }, [levelId]);
   
  const { isReady, status, progress, error, startBattle, destroyGame, setMobileInput, pauseGame, resumeGame, game } = usePhaserGame({
    containerRef: engineRef,
    onBattleEnd: (result) => {
      if (handledResults.current.has(result.battleId)) return;
      handledResults.current.add(result.battleId);
      setResult(result);
      const isPlayerWin = result.winner === 'player';
      if (mode) {
        const state = useGameStore.getState();
        if (mode.kind === 'daily') {
          const challenge = dailyFor(mode.date);
          let earned = false;
          if (challenge && fulfillsDaily(challenge, result)) {
            try {
              const key = `daily-completed-${mode.date}`;
              if (!localStorage.getItem(key)) {
                localStorage.setItem(key, result.battleId);
                state.earnCurrency(DAILY_REWARD);
                earnMedal('daily_complete');
                setCreditsEarned(DAILY_REWARD);
              }
              earned = true;
            } catch { setModeNote('Não foi possível salvar o desafio neste navegador.'); }
          }
          if (earned) setModeNote('Meta diária cumprida!');
          else if (!challenge || !fulfillsDaily(challenge, result)) setModeNote('Meta diária não atingida. Você pode tentar de novo.');
        } else if (mode.kind === 'tournament') {
          const run = getTournament();
          const next = run?.id === mode.runId ? advanceTournament(run, mode.round, result.winner) : null;
          if (next && next !== run && saveTournament(next)) {
            setModeNote(next.status === 'champion' ? 'Você venceu o torneio!' :
              next.status === 'eliminated' ? 'Você foi eliminado da chave.' : 'Você avançou de rodada!');
          } else if (result.winner === 'draw') setModeNote('Empate. Volte à chave para repetir o confronto.');
          else setModeNote('Este confronto não está mais ativo na chave atual.');
        } else if (mode.kind === 'training') {
          const exercise = getTrainingMode(mode.exercise);
          const shots = result.shots ?? [];
          if (exercise && isPlayerWin) {
            const first = !state.training.completedModes.includes(exercise.id);
            state.completeTraining(exercise.id, { shots: shots.length, hits: shots.filter(shot => shot.hit).length,
              time: result.elapsedSeconds ?? 0, damage: result.playerDamageDealt });
            let credits = 0;
            if (first) for (const reward of exercise.rewards) {
              if (reward.type === 'currency') { state.earnCurrency(reward.value); credits += reward.value; }
              if (reward.type === 'xp') state.earnXp(reward.value);
              if (reward.type === 'mastery') state.earnCharacterXp(reward.target ?? playerCharacter?.id ?? 'kai', reward.value);
            }
            setCreditsEarned(credits);
            setModeNote(`Exercício concluído: ${exercise.name}.`);
          }
        }
        return;
      }
      setBattleResult(isPlayerWin ? 'player_win' : result.winner === 'draw' ? 'draw' : 'cpu_win');
      if (isPlayerWin) {
        resetMissStreak();
      } else {
        incrementMissStreak();
      }
      
      if (isPlayerWin && levelId) {
        if (levelId === CAMPAIGN_FINAL_LEVEL && !isCampaignSceneSeen(CAMPAIGN_ENDING.id)) {
          setShowEnding(true);
        }
        const credits = completeCampaignBattle(levelId, {
          battleId: result.battleId,
          challengePassed: campaignChallengePassed(getCampaignChallenge(levelId), result),
          damageTaken: result.cpuDamageDealt,
          stars: result.turnsPlayed <= 5 ? 3 : result.turnsPlayed <= 10 ? 2 : 1,
          turns: result.turnsPlayed,
          damage: result.playerDamageDealt,
        });
        setCreditsEarned(credits);
        if (credits > 0 && playerCharacter) {
          const state = useGameStore.getState();
          const bossWin = Boolean(LEVELS.find(level => level.arenaId === levelId)?.isBoss);
          const source = bossWin ? 'boss_win' : 'battle_win';
          const perfect = bossWin ? 'boss_perfect_bonus' : 'battle_perfect_bonus';
          state.earnXp(getXpReward(source) + (result.cpuDamageDealt === 0 ? getXpReward(perfect) : 0));
          state.earnCharacterXp(playerCharacter.id, getMasteryXpReward(source) +
            (result.cpuDamageDealt === 0 ? getMasteryXpReward(perfect) : 0));
          state.recordMissionVictory(playerCharacter.id, result);
        }
      }

    },
    playerCharacterId: playerCharacter?.id ?? undefined,
    cpuCharacterId: cpuCharacter?.id ?? undefined,
    levelId: levelId ?? undefined,
    difficulty,
    modeRules: rules,
    campaignProjectile: battle.campaignProjectile,
    campaignTactical: modeKind ? undefined : battle.campaignTactical,
    enabled: Boolean(playerCharacter && cpuCharacter),
  });

  useEffect(() => {
    if (status === 'error') {
      setEngineError(true);
    }
  }, [status, error]);

  useEffect(() => {
    if (!isReady || !game) return;

    const onBattleReady = () => {
      setBattleReady(true);
    };
    game.events.once('battle-ready', onBattleReady);
    game.events.on(BATTLE_HEALTH_EVENT, setBattleHealth);
    game.events.on(SHOT_HUD_EVENT, setShotHud);
    game.events.on(BOSS_TELEGRAPH_EVENT, setBossAttack);
    game.events.on(TACTICAL_SNAPSHOT_EVENT, setTacticalHud);
    game.events.on(GUIDED_TRAINING_EVENT, setGuidedAttempt);

    const onPauseToggle = (data: { paused: boolean }) => {
      setIsPaused(data.paused);
      if (data.paused) {
        audioManager.setVolume('music', useGameStore.getState().settings.musicVolume * 0.3);
      } else {
        audioManager.setVolume('music', useGameStore.getState().settings.musicVolume);
      }
    };
    game.events.on('pause-toggle', onPauseToggle);

    startBattle();

    return () => {
      game.events.off('battle-ready', onBattleReady);
      game.events.off(BATTLE_HEALTH_EVENT, setBattleHealth);
      game.events.off(SHOT_HUD_EVENT, setShotHud);
      game.events.off(BOSS_TELEGRAPH_EVENT, setBossAttack);
      game.events.off(TACTICAL_SNAPSHOT_EVENT, setTacticalHud);
      game.events.off(GUIDED_TRAINING_EVENT, setGuidedAttempt);
      game.events.off('pause-toggle', onPauseToggle);
    };
  }, [isReady, game, startBattle]);

  const useCampaignTactical = useCallback(() => {
    game?.scene.getScene('BattleScene')?.events.emit(USE_TACTICAL_EVENT);
  }, [game]);

  const handleResume = useCallback(() => {
    const battleScene = game?.scene.getScene('BattleScene');
    if (battleScene) {
      (battleScene as any).togglePause?.();
    }
  }, [game]);

  const leaveBattle = useCallback((destination: '/map' | '/characters' | typeof modeReturn) => {
    leaving.current = true;
    leaveBattleFullscreen();
    if (mode?.kind === 'training') useGameStore.getState().cancelTraining();
    try { sessionStorage.removeItem(mode ? 'astra-mode-battle' : 'astra-current-battle'); } catch {}
    resetBattle();
    if (navigator.onLine) router.push(destination);
    else window.location.assign(destination);
  }, [router, resetBattle, mode]);

  const handleQuitPause = useCallback(() => {
    resumeGame();
    setIsPaused(false);
    leaveBattle(modeReturn);
  }, [leaveBattle, modeReturn, resumeGame]);

  const handleToggleFullscreen = useCallback(async () => {
    if (isFullscreen()) await exitFullscreen();
    else await enterBattleFullscreen();
    setIsFS(isFullscreen());
  }, []);

  useEffect(() => {
    const onFSChange = () => setIsFS(isFullscreen());
    onFSChange();
    document.addEventListener('fullscreenchange', onFSChange);
    document.addEventListener('webkitfullscreenchange', onFSChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFSChange);
      document.removeEventListener('webkitfullscreenchange', onFSChange);
      if (window.location.pathname !== '/game') leaveBattleFullscreen();
    };
  }, []);

  useEffect(() => {
    if (leaving.current) return;
    if (modeKind && !modeBattle) {
      const fallback = Object.hasOwn(MODE_RETURN, modeKind) ? MODE_RETURN[modeKind as keyof typeof MODE_RETURN] : '/';
      router.replace(fallback);
      return;
    }
    if (playerCharacter && cpuCharacter) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem('astra-current-battle') ?? 'null');
      const player = typeof saved?.playerId === 'string' && Object.hasOwn(CHARACTERS, saved.playerId)
        ? CHARACTERS[saved.playerId] : null;
      const rival = typeof saved?.cpuId === 'string' && Object.hasOwn(CHARACTERS, saved.cpuId)
        ? CHARACTERS[saved.cpuId] : null;
      const selectedLevel = LEVELS.find((level) => level.arenaId === saved?.levelId);
      if (player && rival && selectedLevel) {
        setBattleConfig({ playerCharacter: player, cpuCharacter: rival,
          levelId: selectedLevel.arenaId, difficulty: selectedLevel.difficulty,
          campaignProjectile: campaignProjectile(saved?.campaignProjectile),
          campaignTactical: readCampaignTactical(saved?.campaignTactical) });
        return;
      }
    } catch { /* Fall back to selecting a hero again. */ }
    if (navigator.onLine) router.replace('/characters');
    else window.location.replace('/characters');
  }, [playerCharacter, cpuCharacter, router, setBattleConfig, modeBattle, modeKind]);

  useEffect(() => {
    if (!battleReady || !arenaArtSettled) return;
    const timer = setTimeout(() => setArenaVisible(true), settings.reduceMotion ? 35 : 320);
    return () => clearTimeout(timer);
  }, [battleReady, arenaArtSettled, settings.reduceMotion]);

  useEffect(() => {
    if (arenaArtSettled) return;
    const timer = window.setTimeout(() => setArt({ url: artUrl, state: 'fallback' }), 6500);
    return () => window.clearTimeout(timer);
  }, [artUrl, arenaArtSettled]);

  useEffect(() => {
    if (!game?.sound) return;
    game.sound.mute = !settings.sfxEnabled;
    game.sound.volume = settings.sfxVolume * (settings.masterVolume ?? 1);
  }, [game, settings.sfxEnabled, settings.sfxVolume, settings.masterVolume]);

  useEffect(() => {
    if (!game) return;
    game.registry.set('showDamageNumbers', settings.showDamageNumbers);
    game.registry.set('battleParticles', settings.particles);
    game.registry.set('battleFlash', settings.screenFlash);
    game.registry.set('battleShake', settings.screenShake);
    game.registry.set('reducedBattleFx', settings.reduceMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, [game, settings.showDamageNumbers, settings.particles, settings.screenFlash, settings.screenShake, settings.reduceMotion]);

  const playedLevel = mode ? undefined : LEVELS.find((level) => level.arenaId === levelId);
  const boss = playedLevel?.bossConfig;
  const optionalChallenge = playedLevel ? ExpeditionChallenges.getCampaignChallenge(playedLevel.arenaId) : undefined;
  const challengeEarned = Boolean(playedLevel && useGameStore.getState().completedLevels[playedLevel.arenaId]?.challengeCompleted);
  const challengePassed = Boolean(optionalChallenge && result && winner === 'player' && ExpeditionChallenges.campaignChallengePassed(optionalChallenge, result));

  useEffect(() => {
    if (result && !showEnding) resultsHeading.current?.focus({ preventScroll: true });
  }, [result, showEnding]);

  if (engineError) {
    return (
      <div className={styles.page}>
        <div className={styles.gameContainer}>
          <div className={styles.loaderContainer}>
            <div className={styles.engineCard} role="alert">
              <h1>A arena não abriu</h1>
              <p>{error?.message || 'Não foi possível iniciar o motor do jogo.'}</p>
              <button type="button" className="astra-button" onClick={() => window.location.reload()}>
                Tentar novamente
              </button>
              <button type="button" className="astra-button astra-button-light" onClick={() => leaveBattle(modeReturn)}>
                {modeName ? `Voltar: ${modeName}` : 'Voltar ao mapa'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (result && winner) {
    return (
      <div className={styles.page}>
        <BattleResultsPoster
          winner={winner}
          turns={turnsPlayed}
          damageDealt={playerDamageDealt}
          damageTaken={cpuDamageDealt}
          opponent={boss?.name ?? campaignOpponent?.name ?? cpuCharacter?.name ?? 'O adversário'}
          stageNumber={playedLevel?.id}
          stageName={playedLevel?.name ?? arena.name}
          finalStage={!mode && levelId === CAMPAIGN_FINAL_LEVEL}
          modeName={modeName}
          modeNote={modeNote}
          challenge={optionalChallenge ? {
            title: optionalChallenge.title,
            status: challengePassed && challengeEarned ? 'Concluído nesta tentativa.' : challengeEarned ? 'Já concluído.' : 'Não concluído.',
            emblem: optionalChallenge.cosmeticName ? `${optionalChallenge.emblemName} + ${optionalChallenge.cosmeticName} (Oficina)` : optionalChallenge.emblemName,
            earned: challengeEarned,
          } : undefined}
          onRetry={playedLevel || mode?.kind === 'sandbox' || mode?.kind === 'training' ? () => window.location.reload() : undefined}
          creditsEarned={creditsEarned}
          backdrop={artState === 'ready' ? artUrl : undefined}
          reduceMotion={settings.reduceMotion}
          headingRef={resultsHeading}
          onMap={() => leaveBattle(modeReturn)}
          onCharacters={() => leaveBattle('/characters')}
        />
        {showEnding && (
          <CampaignDialogue scene={CAMPAIGN_ENDING} heroName={playerCharacter?.name ?? 'Aventureiro'} heroId={playerCharacter?.id}
            doneLabel="Ver resultado" onDone={() => {
              markCampaignSceneSeen(CAMPAIGN_ENDING.id);
              setShowEnding(false);
            }} />
        )}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <LandscapeGate onBack={() => leaveBattle(modeReturn)} />
      <div className={styles.gameContainer} role="application" aria-label="Area de jogo" data-battle-ready={arenaVisible} data-art-ready={artState === 'ready'} data-art-state={artState} data-engine-ready={battleReady}>
        {!arenaVisible && (
          <IllustratedLoading title="Preparando a arena" reduceMotion={settings.reduceMotion}
            progress={battleReady && arenaArtSettled ? 100 : Math.min(progress, 95)} />
        )}
        <div className={styles.canvasWrapper} style={{ visibility: arenaVisible ? 'visible' : 'hidden' }}>
          {artState === 'fallback' && (
            <svg className={styles.arenaArt} viewBox="0 0 1920 1080" aria-hidden="true">
              <rect width="1920" height="1080" fill="#9acfe3" />
              <circle cx="1620" cy="180" r="96" fill="#ffe3a0" />
              <rect y={Math.min(arena.groundY, 940)} width="1920" height="200" fill="#806052" />
            </svg>
          )}
          {artState === 'ready' && (
            <div className={styles.arenaBleed} aria-hidden="true" style={{ backgroundImage: `url("${artUrl}")` }} />
          )}
          <img key={artUrl} className={styles.arenaArt} src={artUrl}
            style={{ opacity: artState === 'ready' ? 1 : 0 }} alt="" draggable={false}
            onLoad={() => setArt({ url: artUrl, state: 'ready' })}
            onError={() => setArt({ url: artUrl, state: 'fallback' })} />
          {arenaVisible && artState === 'ready' && settings.particles && !settings.reduceMotion && (
            <ArenaAmbience key={arena.id} arenaId={arena.id} />
          )}
          <div id="game-container" className={styles.canvas} ref={engineRef} />
        </div>
        
        <div className={styles.gameTopHud}>
          <div className={styles.hudOverlay} data-testid="arena-weather-row">
          {arenaVisible && !photoMode && !modeKind && battle.campaignTactical &&
            <CampaignTacticalControl choice={battle.campaignTactical} snapshot={tacticalHud}
              blocked={isPaused || Boolean(result)} onUse={useCampaignTactical} />}
          {!photoMode && <WeatherIndicator weather={currentWeather} />}
          {arenaVisible && <PhotoMode active={photoMode} onToggle={togglePhoto} />}
          <button
            className={styles.fullscreenBtn}
            onClick={handleToggleFullscreen}
            aria-label={isFS ? 'Sair da tela cheia' : 'Tela cheia'}
            title={isFS ? 'Sair da tela cheia' : 'Tela cheia'}
          >
            {isFS ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m20 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </button>
          </div>
          <div className={styles.photoOverlays} hidden={photoMode}>
            {arenaVisible && battleHealth && <BattleHealth health={battleHealth} />}
            {arenaVisible && playerCharacter && <HeroEntrance key={playerCharacter.id} hero={playerCharacter}
              enemy={cpuCharacter && campaignOpponent ? { id: cpuCharacter.id, name: campaignOpponent.name, artId: campaignOpponent.id } : cpuCharacter ?? undefined} boss={boss ? { ...boss, artId: boss.characterId } : undefined} reduceMotion={settings.reduceMotion} />}
          </div>
        </div>

        {arenaVisible && !photoMode && bossAttack && <BossAttackNotice attack={bossAttack} />}
        {arenaVisible && !photoMode && !result && shotHud && <ShotPanel shot={shotHud} />}
        {arenaVisible && !photoMode && !result && guidedExercise?.guided &&
          <GuidedPractice skill={guidedExercise.guided} title={guidedExercise.name} feedback={guidedAttempt} />}
        {/* Keep the controls inside the playable stage, above the canvas. */}
        {!photoMode && <MobileControls
          disabled={Boolean(result) || (!mode && battleResult !== 'playing')}
          setMobileInput={setMobileInput}
        />}
        <PauseOverlay isPaused={isPaused} onResume={handleResume} onQuit={handleQuitPause} />
      </div>

      {!photoMode && <ContextualTipToast
        context={{
          missStreak: getMissStreak(),
          battleTurns: turnsPlayed,
        }}
      />}

    </div>
  );
}
