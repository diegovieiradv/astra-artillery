'use client';

import { useRef, useState } from 'react';
import { LEVELS, REGION_ORDER, type LevelConfig, type RegionId } from '@/game/data/levels';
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

const REGION_ART: Record<RegionId, { name: string; glyph: string; color: string }> = {
  green_valley: { name: 'Vale Verde', glyph: '❧', color: '#657442' },
  crystal_desert: { name: 'Deserto de Cristal', glyph: '◆', color: '#a2592f' },
  frozen_peaks: { name: 'Picos Gelados', glyph: '❄', color: '#47758a' },
  ember_lands: { name: 'Terras de Brasa', glyph: '✦', color: '#a44940' },
  sky_kingdom: { name: 'Reino Celeste', glyph: '☁', color: '#73568a' },
  dark_citadel: { name: 'Cidadela Sombria', glyph: '✧', color: '#824859' },
};

const DIFFICULTY = { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' } as const;

export default function WorldMapClient({ unlockedLevels, completedLevels, onStartBattle, reduceMotion }: WorldMapClientProps) {
  const trail = useRef<HTMLDivElement>(null);
  const [regionId, setRegionId] = useState<RegionId>('green_valley');
  const [previewId, setPreviewId] = useState<number | null>(null);

  function isUnlocked(level: LevelConfig) {
    if (!level.unlockRequirement) return true;
    const previous = LEVELS.find(({ id }) => id === level.unlockRequirement);
    return unlockedLevels.includes(level.arenaId) || !!completedLevels[level.arenaId] ||
      (!!previous && !!completedLevels[previous.arenaId]);
  }

  const region = REGION_ART[regionId];
  const regionalLevels = LEVELS.filter((level) => level.regionId === regionId);
  const featured = regionalLevels.find((level) => level.id === previewId) ??
    regionalLevels.find((level) => isUnlocked(level) && !completedLevels[level.arenaId]) ??
    regionalLevels[0];
  const stars = LEVELS.reduce((total, level) => total + (completedLevels[level.arenaId]?.stars ?? 0), 0);
  const done = LEVELS.filter((level) => !!completedLevels[level.arenaId]).length;

  function explore(id: RegionId) {
    setRegionId(id);
    setPreviewId(null);
    const viewport = trail.current;
    const stages = LEVELS.filter((level) => level.regionId === id);
    if (!viewport || !stages.length) return;
    const points = stages.map((level) => PATH[level.id - 1][0]);
    const centerX = (Math.min(...points) + Math.max(...points)) / 2;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewport.scrollTo({
      left: viewport.scrollWidth * centerX / 100 - viewport.clientWidth / 2,
      behavior: reduceMotion || prefersReducedMotion ? 'instant' : 'smooth',
    });
  }

  function preview(level: LevelConfig) {
    setRegionId(level.regionId);
    setPreviewId(level.id);
  }

  return (
    <div className={styles.atlas}>
      <div className={styles.fieldNotes}>
        <p className={styles.stamp}>Diário de expedição</p>
        <p className={styles.progress}><strong>{done}/{LEVELS.length}</strong> fases concluídas <i aria-hidden="true">·</i> <span aria-hidden="true">★</span> <strong>{stars}</strong> estrelas</p>
      </div>
      <div className={styles.regions} role="group" aria-label="Explorar regiões do mapa">
        {REGION_ORDER.map((id) => (
          <button key={id} type="button" className={styles.region}
            aria-controls="astra-map-trail" aria-pressed={id === regionId}
            onClick={() => explore(id)}>
            <span className={styles.regionGlyph} aria-hidden="true" style={{ backgroundColor: REGION_ART[id].color }}>{REGION_ART[id].glyph}</span>
            <span>{REGION_ART[id].name}</span>
          </button>
        ))}
      </div>
      <p id="map-hint" className={styles.hint}>Toque em uma região para explorar. Escolha uma fase disponível para entrar na batalha.</p>
      <div ref={trail} id="astra-map-trail" className={styles.scroll} role="region" aria-label="Trilha de fases" aria-describedby="map-hint" tabIndex={0}>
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
                data-highlight={level.regionId === regionId}
                data-completed={!!completed}
                aria-label={`Nível ${level.id}: ${level.name} (${status})`}
                title={`${level.name} · ${status}`}
                disabled={!unlocked}
                onFocus={() => preview(level)}
                onMouseEnter={() => preview(level)}
                onClick={() => onStartBattle(level)}
              >
                {level.isBoss && <span aria-hidden="true">★ </span>}{level.id}
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.fieldCard}>
        <span className={styles.fieldGlyph} style={{ backgroundColor: region.color }} aria-hidden="true">{region.glyph}</span>
        <div className={styles.fieldBody}>
          <p className={styles.fieldRegion}>{region.name} <span>· {regionalLevels.filter(isUnlocked).length} de {regionalLevels.length} disponíveis</span></p>
          <p className={styles.fieldStage}><strong>{featured.name}</strong> <span>· {DIFFICULTY[featured.difficulty]} · {completedLevels[featured.arenaId] ? 'Concluída' : isUnlocked(featured) ? 'Pronta para jogar' : 'Bloqueada'}</span></p>
        </div>
        <p className={styles.legend}><span>◆ Disponível</span><span>★ Chefe</span><span>◌ Bloqueada</span></p>
      </div>
    </div>
  );
}
