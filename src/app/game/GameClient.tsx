'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { usePhaserGame } from '@/hooks/usePhaserGame';
import { useGameStore, useBattleStore } from '@/stores/gameStore';
import { MobileControls } from '@/components/game/MobileControls';
import { WeatherIndicator } from '@/components/game/WeatherIndicator';
import { PauseOverlay } from '@/components/game/PauseOverlay';
import { HeroEntrance } from '@/components/game/HeroEntrance';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import { ContextualTipToast } from '@/components/ui/ContextualTipToast';
import { PhotoMode } from '@/components/ui/PhotoMode';
import { CHARACTERS } from '@/game/characters/registry';
import { LEVELS } from '@/game/data/levels';
import type { BattleEndEvent } from '@/types/battle';
import { getArena } from '@/game/maps/arenas';
import { arenaArtworkUrl } from '@/game/presentation/arenaArtwork';
import { getRandomWeather } from '@/game/data/weather';
import { audioManager, initAudioFromSettings, vibrationManager } from '@/utils/audio';
import { toggleFullscreen, isFullscreen } from '@/utils/fullscreen';
import { incrementMissStreak, resetMissStreak, getMissStreak } from '@/game/data/tips';
import styles from './page.module.css';

export default function GameClient() {
  const router = useRouter();
  const { playerCharacter, cpuCharacter, levelId, difficulty, battleResult, setBattleResult, resetBattle, setBattleConfig } = useBattleStore();
  const { settings, unlockLevel, completeLevel } = useGameStore();
  
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const [result, setResult] = useState<BattleEndEvent | null>(null);
  const winner = result?.winner;
  const turnsPlayed = result?.turnsPlayed ?? 0;
  const playerDamageDealt = result?.playerDamageDealt ?? 0;
  const cpuDamageDealt = result?.cpuDamageDealt ?? 0;
  const [battleReady, setBattleReady] = useState(false);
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
  
  useEffect(() => {
    initAudioFromSettings(settings);
    audioManager.preloadAll().catch(console.warn);
    audioManager.play('bgm_battle', 'music', { loop: true, volume: 0.5 });
    
    const weather = getRandomWeather();
    setCurrentWeather(weather);
    
    return () => {
      audioManager.stopMusic();
    };
  }, [settings.musicVolume, settings.musicEnabled, settings.sfxVolume, settings.sfxEnabled]);
   
  const { isReady, status, progress, error, startBattle, destroyGame, setMobileInput, pauseGame, resumeGame, game } = usePhaserGame({
    containerRef: engineRef,
    onBattleEnd: (result) => {
      setResult(result);
      const isPlayerWin = result.winner === 'player';
      setBattleResult(isPlayerWin ? 'player_win' : result.winner === 'draw' ? 'draw' : 'cpu_win');
      if (isPlayerWin) {
        resetMissStreak();
      } else {
        incrementMissStreak();
      }
      
      if (isPlayerWin && levelId) {
        const levelIndex = LEVELS.findIndex(l => l.arenaId === levelId);
        if (levelIndex >= 0 && levelIndex < LEVELS.length - 1) {
          const nextLevel = LEVELS[levelIndex + 1];
          unlockLevel(nextLevel.arenaId);
        }
        completeLevel(levelId, {
          stars: result.turnsPlayed <= 5 ? 3 : result.turnsPlayed <= 10 ? 2 : 1,
          turns: result.turnsPlayed,
          damage: result.playerDamageDealt,
        });
      }

    },
    playerCharacterId: playerCharacter?.id ?? undefined,
    cpuCharacterId: cpuCharacter?.id ?? undefined,
    levelId: levelId ?? undefined,
    difficulty,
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
      game.events.off('pause-toggle', onPauseToggle);
    };
  }, [isReady, game, startBattle]);

  const handleResume = useCallback(() => {
    const battleScene = game?.scene.getScene('BattleScene');
    if (battleScene) {
      (battleScene as any).togglePause?.();
    }
  }, [game]);

  const leaveBattle = useCallback((destination: '/map' | '/characters') => {
    leaving.current = true;
    try { sessionStorage.removeItem('astra-current-battle'); } catch {}
    resetBattle();
    if (navigator.onLine) router.push(destination);
    else window.location.assign(destination);
  }, [router, resetBattle]);

  const handleQuitPause = useCallback(() => {
    resumeGame();
    setIsPaused(false);
    leaveBattle('/map');
  }, [leaveBattle, resumeGame]);

  const handleToggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    await toggleFullscreen(container || undefined);
    setIsFS(isFullscreen());
  }, []);

  useEffect(() => {
    const onFSChange = () => setIsFS(isFullscreen());
    document.addEventListener('fullscreenchange', onFSChange);
    document.addEventListener('webkitfullscreenchange', onFSChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFSChange);
      document.removeEventListener('webkitfullscreenchange', onFSChange);
    };
  }, []);

  useEffect(() => {
    if (leaving.current || (playerCharacter && cpuCharacter)) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem('astra-current-battle') ?? 'null');
      const player = typeof saved?.playerId === 'string' && Object.hasOwn(CHARACTERS, saved.playerId)
        ? CHARACTERS[saved.playerId] : null;
      const rival = typeof saved?.cpuId === 'string' && Object.hasOwn(CHARACTERS, saved.cpuId)
        ? CHARACTERS[saved.cpuId] : null;
      const selectedLevel = LEVELS.find((level) => level.arenaId === saved?.levelId);
      if (player && rival && selectedLevel) {
        setBattleConfig({ playerCharacter: player, cpuCharacter: rival,
          levelId: selectedLevel.arenaId, difficulty: selectedLevel.difficulty });
        return;
      }
    } catch { /* Fall back to selecting a hero again. */ }
    if (navigator.onLine) router.replace('/characters');
    else window.location.replace('/characters');
  }, [playerCharacter, cpuCharacter, router, setBattleConfig]);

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
    game.sound.volume = settings.sfxVolume;
  }, [game, settings.sfxEnabled, settings.sfxVolume]);

  const boss = LEVELS.find((level) => level.arenaId === levelId)?.bossConfig;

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
              <button type="button" className="astra-button astra-button-light" onClick={() => router.push('/map')}>
                Voltar ao mapa
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (result && winner) {
    const opponent = boss?.name ?? cpuCharacter?.name ?? 'O adversário';
  return (
      <div className={styles.page}>
        <div className={styles.resultsOverlay}>
          <div className={styles.resultsCard}>
            <div className={`${styles.resultIcon} ${winner === 'player' ? styles.victory : styles.defeat}`}>
              {winner === 'player' ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round"/>
                  <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round"/>
                  <line x1="15" y1="9" x2="9" y2="15" strokeLinecap="round" strokeLinejoin="round"/>
                  <line x1="9" y1="9" x2="15" y2="15" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </div>
            <h2 className={styles.resultTitle}>
              {winner === 'player' ? 'VITÓRIA!' : winner === 'draw' ? 'EMPATE' : 'DERROTA'}
            </h2>
            <p className={styles.resultSubtitle}>
              {winner === 'player' 
                ? `Você derrotou ${opponent} em ${turnsPlayed} turnos!`
                : winner === 'draw' ? 'A partida terminou empatada.' : `${opponent} foi mais forte desta vez.`}
            </p>
            
            <div className={styles.stats}>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Turnos</span>
                <span className={styles.statValue}>{turnsPlayed}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Seu Dano</span>
                <span className={styles.statValue}>{playerDamageDealt}</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Dano Inimigo</span>
                <span className={styles.statValue}>{cpuDamageDealt}</span>
              </div>
            </div>
            
            <div className={styles.actions}>
              <button 
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={() => leaveBattle('/map')}
              >
                {winner === 'player' ? 'PRÓXIMA FASE' : 'VOLTAR AO MAPA'}
              </button>
              <button 
                className={`${styles.btn} ${styles.btnSecondary}`}
                onClick={() => leaveBattle('/characters')}
              >
                MUDAR PERSONAGEM
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.gameContainer} ref={containerRef} role="application" aria-label="Area de jogo" data-battle-ready={arenaVisible} data-art-ready={artState === 'ready'} data-art-state={artState} data-engine-ready={battleReady}>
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
              {arena.platforms.map(({ x, y, width, height }, index) => (
                <rect key={index} x={x - width / 2} y={y - height / 2}
                  width={width} height={height} rx="5" fill="#805a4b" />
              ))}
            </svg>
          )}
          <img key={artUrl} className={styles.arenaArt} src={artUrl}
            style={{ opacity: artState === 'ready' ? 1 : 0 }} alt="" draggable={false}
            onLoad={() => setArt({ url: artUrl, state: 'ready' })}
            onError={() => setArt({ url: artUrl, state: 'fallback' })} />
          <div id="game-container" className={styles.canvas} ref={engineRef} />
        </div>
        
        {arenaVisible && playerCharacter && <HeroEntrance key={playerCharacter.id} hero={playerCharacter}
          enemy={cpuCharacter ?? undefined} boss={boss} reduceMotion={settings.reduceMotion} />}

        <div className={styles.hudOverlay}>
          <WeatherIndicator weather={currentWeather} wind={0} />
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
        
        <PauseOverlay isPaused={isPaused} onResume={handleResume} onQuit={handleQuitPause} />
      </div>

      <MobileControls 
        disabled={battleResult !== 'playing'} 
        setMobileInput={setMobileInput}
      />

      <ContextualTipToast
        context={{
          missStreak: getMissStreak(),
          battleTurns: turnsPlayed,
        }}
      />
      <PhotoMode />

      <div className={styles.debugInfo} aria-hidden="true">
        {process.env.NODE_ENV === 'development' && (
          <details>
            <summary>Debug</summary>
            <pre>{JSON.stringify({ playerCharacter: playerCharacter?.id, cpuCharacter: cpuCharacter?.id, levelId, difficulty, turnsPlayed, battleResult }, null, 2)}</pre>
          </details>
        )}
      </div>
    </div>
  );
}