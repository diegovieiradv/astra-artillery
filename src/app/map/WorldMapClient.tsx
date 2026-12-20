'use client';

import { LEVELS, type LevelConfig } from '@/game/data/levels';
import styles from './WorldMapClient.module.css';

interface WorldMapClientProps {
  unlockedLevels: string[];
  completedLevels: Record<string, { stars: number; bestTurns: number; bestDamage: number }>;
  reduceMotion: boolean;
  onStartBattle: (level: LevelConfig) => void;
}

// Coordinates follow the trail in the original 1649 × 954 illustration.
const PATH: ReadonlyArray<readonly [number, number]> = [
  [16.2, 23.2], [20.4, 27.7], [25.2, 31.0], [30.5, 35.5], [36.5, 34.3],
  [41.5, 32.0], [46.7, 28.2], [52.3, 26.5], [57.4, 26.1], [62.3, 23.8],
  [66.1, 20.3], [69.8, 18.9], [74.5, 20.9], [78.8, 24.2], [82.3, 30.6],
  [83.0, 35.9], [81.4, 39.0], [77.2, 44.0], [75.1, 50.2], [78.0, 56.6],
  [81.8, 62.9], [83.5, 70.0], [77.9, 74.8], [71.8, 75.1], [63.2, 70.0],
  [58.0, 62.3], [56.8, 55.7], [50.9, 51.1], [39.4, 56.6], [27.6, 59.9],
];

export default function WorldMapClient({ unlockedLevels, completedLevels, onStartBattle, reduceMotion }: WorldMapClientProps) {
  function isUnlocked(level: LevelConfig) {
    if (!level.unlockRequirement) return true;
    const previous = LEVELS.find(({ id }) => id === level.unlockRequirement);
    return unlockedLevels.includes(level.arenaId) || !!completedLevels[level.arenaId] ||
      (!!previous && !!completedLevels[previous.arenaId]);
  }

  return (
    <>
      <p id="map-hint" className={styles.hint}>Escolha um ponto disponível para entrar na batalha. No celular, deslize para explorar o mapa.</p>
      <div className={styles.scroll} role="region" aria-label="Trilha de fases" aria-describedby="map-hint" tabIndex={0}>
        <div className={styles.worldMap} data-reduce-motion={reduceMotion}>
          <img src="/images/maps/mapa.png" alt="Mapa ilustrado de Astra" className={styles.mapImage} draggable={false} />
          {[1, 2, 3].map((number) => (
            <img key={number} src={`/images/maps/compact/nuvem-${number}.webp`} alt="" draggable={false}
              className={styles.cloud} data-layer={number} />
          ))}
          {LEVELS.map((level) => {
            const position = PATH[level.id - 1];
            if (!position) return null;
            const [x, y] = position;
            const unlocked = isUnlocked(level);
            const completed = completedLevels[level.arenaId];
            const status = completed ? `${completed.stars} estrelas` : unlocked ? 'disponível' : 'bloqueada';
            return (
              <button
                type="button"
                key={level.arenaId}
                className={styles.marker}
                style={{ left: `${x}%`, top: `${y}%` }}
                data-boss={level.isBoss}
                data-region={level.regionId}
                data-completed={!!completed}
                aria-label={`Nível ${level.id}: ${level.name} (${status})`}
                title={`${level.name} · ${status}`}
                disabled={!unlocked}
                onClick={() => onStartBattle(level)}
              >
                {level.isBoss && <span aria-hidden="true">★ </span>}{level.id}
              </button>
            );
          })}
        </div>
      </div>
      <p className={styles.legend}><span>◆ Disponível</span><span>★ Chefe</span><span>◌ Bloqueada</span></p>
    </>
  );
}
