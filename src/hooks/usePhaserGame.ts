import type { CampaignTactical } from '@/game/data/campaignTactical';
import type { CampaignProjectile } from '@/game/data/campaignPresets';
import { useEffect, useRef, useCallback, useState } from 'react';
import * as Phaser from 'phaser';
import { createGameConfig } from '@/game/config/phaser';
import type { ModeRules } from '@/game/data/offlineModes';
import type { BattleEndEvent } from '@/types/battle';
import { LEVELS } from '@/game/data/levels';
import { getBossArchetype } from '@/game/systems/BossSystem';
import { BootScene } from '@/game/scenes/BootScene';
import { PreloadScene } from '@/game/scenes/PreloadScene';
import { WorldMapScene } from '@/game/scenes/WorldMapScene';
import { BattleScene } from '@/game/scenes/BattleScene';
import { UIScene } from '@/game/scenes/UIScene';

export type PhaserGameStatus = 'idle' | 'initializing' | 'ready' | 'error';

interface UsePhaserGameOptions {
  containerRef: React.RefObject<HTMLDivElement>;
  onGameReady?: (game: Phaser.Game) => void;
  onBattleEnd?: (result: BattleEndEvent) => void;
  onStartBattle?: (data: { levelId: string; levelNumber: number; difficulty: string; cpuCharacterId: string }) => void;
  playerCharacterId?: string;
  cpuCharacterId?: string;
  levelId?: string;
  modeRules?: ModeRules;
  campaignProjectile?: CampaignProjectile;
  campaignTactical?: CampaignTactical;
  enabled?: boolean;
  difficulty?: 'easy' | 'normal' | 'hard';
}

export interface MobileInputState {
  left: boolean;
  right: boolean;
  angleUp: boolean;
  angleDown: boolean;
  fire: boolean;
  ability: boolean;
}

export function usePhaserGame({
  containerRef,
  onGameReady,
  onBattleEnd,
  onStartBattle,
  playerCharacterId = 'kai',
  cpuCharacterId = 'luna',
  levelId = 'arena_1',
  difficulty = 'normal',
  modeRules,
  campaignProjectile,
  campaignTactical,
  enabled = true,
}: UsePhaserGameOptions) {
  const gameRef = useRef<Phaser.Game | null>(null);
  const [status, setStatus] = useState<PhaserGameStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const mobileInputRef = useRef<MobileInputState>({
    left: false,
    right: false,
    angleUp: false,
    angleDown: false,
    fire: false,
    ability: false,
  });

  const onGameReadyRef = useRef(onGameReady);
  const onBattleEndRef = useRef(onBattleEnd);
  const onStartBattleRef = useRef(onStartBattle);
  onGameReadyRef.current = onGameReady;
  onBattleEndRef.current = onBattleEnd;
  onStartBattleRef.current = onStartBattle;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !enabled) return;

    let engine: Phaser.Game | undefined;
    let active = true;
    let ready = false;

    // Strict Mode can replay effects before this frame. Cancel obsolete boots.
    const bootFrame = requestAnimationFrame(() => {
      if (!active) return;
      setStatus('initializing');
      setProgress(0);
      setError(null);
      try {
        const config = createGameConfig(container);
        config.scene = [BootScene, PreloadScene, WorldMapScene, BattleScene, UIScene];
        const game = new Phaser.Game(config);
        engine = game;
        gameRef.current = game;

        game.events.on('global-loading-progress', (info: { progress: number }) => {
          if (active) setProgress(Math.max(0, Math.min(95, info.progress)));
        });
        game.events.once('game-ready', () => {
          if (!active || ready) return;
          ready = true;
          setProgress(95);
          setStatus('ready');
          onGameReadyRef.current?.(game);
        });
        game.events.on('battle-end', (data: BattleEndEvent) => {
          if (active) onBattleEndRef.current?.(data);
        });
        game.events.on('start-battle', (data: { levelId: string; levelNumber: number; difficulty: string; cpuCharacterId: string }) => {
          if (active) onStartBattleRef.current?.(data);
        });
      } catch (err) {
        setError(err instanceof Error ? err : new Error(String(err)));
        setStatus('error');
      }
    });

    return () => {
      active = false;
      cancelAnimationFrame(bootFrame);
      if (gameRef.current === engine) gameRef.current = null;
      // Preserve Phaser's core plugins for a subsequent battle.
      engine?.destroy(true, false);
    };
  }, [containerRef, levelId, enabled]);

  const setMobileInput = useCallback((input: Partial<MobileInputState>) => {
    mobileInputRef.current = { ...mobileInputRef.current, ...input };
    
    const game = gameRef.current;
    if (game) {
      const battleScene = game.scene.getScene('BattleScene');
      if (battleScene && battleScene.scene.isActive()) {
        battleScene.events.emit('mobile-input', mobileInputRef.current);
      }
      const worldMapScene = game.scene.getScene('WorldMapScene');
      if (worldMapScene && worldMapScene.scene.isActive()) {
        worldMapScene.events.emit('mobile-input', mobileInputRef.current);
      }
    }
  }, []);

  const getMobileInput = useCallback(() => mobileInputRef.current, []);

  const startBattle = useCallback(async () => {
    const game = gameRef.current;
    if (!game) return;

    const boss = modeRules ? undefined : LEVELS.find((stage) => stage.arenaId === levelId)?.bossConfig;
    const spriteIds = [playerCharacterId, cpuCharacterId, ...(boss ? [getBossArchetype(boss.characterId).id] : [])];
    await Promise.all([...new Set(spriteIds)].map((id) => {
      const key = `char_${id}`;
      if (game.textures.exists(key)) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const img = new Image();
        const timeout = setTimeout(resolve, 4500);
        img.onload = () => {
          clearTimeout(timeout);
          if (gameRef.current === game && !game.textures.exists(key)) game.textures.addImage(key, img);
          resolve();
        };
        img.onerror = () => { clearTimeout(timeout); resolve(); };
        img.src = `/characters/${id}.svg`;
      });
    }));
    if (gameRef.current !== game) return;

    game.registry.set('playerCharacterId', playerCharacterId);
    game.registry.set('cpuCharacterId', cpuCharacterId);
    game.registry.set('levelId', levelId);
    game.registry.set('difficulty', difficulty);
    
    const battleScene = game.scene.getScene('BattleScene');
    if (battleScene && battleScene.scene.isSleeping()) {
      battleScene.scene.wake();
    } else if (battleScene && battleScene.scene.isActive()) {
      battleScene.events.emit('restart-battle', { levelId, difficulty, modeRules, campaignProjectile, campaignTactical });
    } else {
      game.scene.start('BattleScene', { levelId, difficulty, playerCharacterId, cpuCharacterId, modeRules, campaignProjectile, campaignTactical });
    }
  }, [playerCharacterId, cpuCharacterId, levelId, difficulty, modeRules, campaignProjectile, campaignTactical]);

  const startWorldMap = useCallback((data: { unlockedLevels: string[]; completedLevels: Record<string, { stars: number; bestTurns: number; bestDamage: number }>; currentLevelId?: string }) => {
    const game = gameRef.current;
    if (!game) return;

    game.registry.set('worldMapData', data);

    const worldMapScene = game.scene.getScene('WorldMapScene') as WorldMapScene | undefined;
    if (worldMapScene) {
      if (worldMapScene.scene.isSleeping()) {
        worldMapScene.scene.wake();
      } else if (worldMapScene.scene.isActive()) {
        worldMapScene.refreshData(data);
      } else {
        game.scene.start('WorldMapScene', data);
      }
    }
  }, []);

  const pauseGame = useCallback(() => {
    gameRef.current?.scene.pause('BattleScene');
    gameRef.current?.scene.pause('WorldMapScene');
  }, []);

  const resumeGame = useCallback(() => {
    gameRef.current?.scene.resume('BattleScene');
    gameRef.current?.scene.resume('WorldMapScene');
  }, []);

  const destroyGame = useCallback(() => {
    if (gameRef.current) {
      gameRef.current.destroy(true, false);
      gameRef.current = null;
      setStatus('idle');
    }
  }, []);

  return {
    game: gameRef.current,
    status,
    progress,
    isReady: status === 'ready',
    error,
    startBattle,
    startWorldMap,
    pauseGame,
    resumeGame,
    destroyGame,
    setMobileInput,
    getMobileInput,
  };
}

export function useGameControls() {
  const [controls, setControls] = useState<MobileInputState>({
    left: false,
    right: false,
    angleUp: false,
    angleDown: false,
    fire: false,
    ability: false,
  });

  const handleTouchStart = useCallback((action: keyof MobileInputState) => {
    setControls((prev) => ({ ...prev, [action]: true }));
  }, []);

  const handleTouchEnd = useCallback((action: keyof MobileInputState) => {
    setControls((prev) => ({ ...prev, [action]: false }));
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        setControls((prev) => ({ ...prev, left: true }));
        break;
      case 'ArrowRight':
      case 'KeyD':
        setControls((prev) => ({ ...prev, right: true }));
        break;
      case 'ArrowUp':
      case 'KeyW':
        setControls((prev) => ({ ...prev, angleUp: true }));
        break;
      case 'ArrowDown':
      case 'KeyS':
        setControls((prev) => ({ ...prev, angleDown: true }));
        break;
      case 'Space':
        e.preventDefault();
        setControls((prev) => ({ ...prev, fire: true }));
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        setControls((prev) => ({ ...prev, ability: true }));
        break;
    }
  }, []);

  const handleKeyUp = useCallback((e: KeyboardEvent) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        setControls((prev) => ({ ...prev, left: false }));
        break;
      case 'ArrowRight':
      case 'KeyD':
        setControls((prev) => ({ ...prev, right: false }));
        break;
      case 'ArrowUp':
      case 'KeyW':
        setControls((prev) => ({ ...prev, angleUp: false }));
        break;
      case 'ArrowDown':
      case 'KeyS':
        setControls((prev) => ({ ...prev, angleDown: false }));
        break;
      case 'Space':
        setControls((prev) => ({ ...prev, fire: false }));
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        setControls((prev) => ({ ...prev, ability: false }));
        break;
    }
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  return { controls, handleTouchStart, handleTouchEnd };
}
