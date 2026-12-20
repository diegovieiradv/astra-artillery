'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useGameStore, useBattleStore } from '@/stores/gameStore';
import { getAllCharacters } from '@/game/characters/registry';
import type { LevelConfig } from '@/game/data/levels';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import WorldMapClient from './WorldMapClient';
import { audioManager } from '@/utils/audio';
import styles from './page.module.css';

const characters = getAllCharacters();

export default function MapPage() {
  const router = useRouter();
  const { unlockedLevels, completedLevels, selectedCharacterId } = useGameStore();
  const reduceMotion = useGameStore((state) => state.settings.reduceMotion);
  const setBattleConfig = useBattleStore((state) => state.setBattleConfig);
  const [hydrated, setHydrated] = useState(false);
  const [launching, setLaunching] = useState(false);
  const player = characters.find(({ id }) => id === selectedCharacterId);

  useEffect(() => {
    const stop = useGameStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useGameStore.persist.hasHydrated());
    return stop;
  }, []);

  useEffect(() => {
    if (hydrated && !player) router.replace('/characters');
  }, [hydrated, player, router]);

  function launch(level: LevelConfig) {
    if (!player) return;
    const cpu = characters.find(({ id }) => id === level.cpuCharacterId && id !== player.id) ??
      characters.find(({ id }) => id !== player.id);
    if (!cpu) return;
    setLaunching(true);
    void audioManager.play('sfx_ui_click', 'ui', { volume: 0.6 }).catch(() => {});
    setBattleConfig({
      playerCharacter: player,
      cpuCharacter: cpu,
      levelId: level.arenaId,
      difficulty: level.difficulty,
    });
    try {
      sessionStorage.setItem('astra-current-battle', JSON.stringify({
        playerId: player.id, cpuId: cpu.id, levelId: level.arenaId,
      }));
    } catch { /* Local storage may be unavailable in private contexts. */ }
    if (navigator.onLine) router.push('/game');
    else window.location.assign('/game');
  }

  return (
    <main className={styles.page}>
      {hydrated && player ? (
        <div className={styles.inner}>
          <header className={styles.header}>
            <Link href="/characters" className="astra-button astra-button-light">← Heróis</Link>
            <div>
              <p className="astra-kicker">Astra Artillery · Etapa 02</p>
              <h1>Mapa de Astra</h1>
            </div>
            <p className={styles.hero}>Herói: <strong>{player.name}</strong></p>
          </header>
          <WorldMapClient unlockedLevels={unlockedLevels} completedLevels={completedLevels} onStartBattle={launch} reduceMotion={reduceMotion} />
        </div>
      ) : <IllustratedLoading title="Abrindo o mapa" progress={0} />}
      {launching && <IllustratedLoading title="Preparando a arena" progress={0} reduceMotion={reduceMotion} />}
    </main>
  );
}
