'use client';

import { useState } from 'react';
import { campaignVictory } from '@/game/data/campaignRewards';
import { LEVELS, REGION_ORDER, type LevelConfig, type RegionId } from '@/game/data/levels';
import { getCampaignEnemy } from '@/game/characters/campaignEnemies';
import { battleArtPath } from '@/game/characters/battleArt';
import { CAMPAIGN_PROJECTILES, getCampaignProjectileEffect, type CampaignProjectile } from '@/game/data/campaignPresets';
import { getBossTelegraph } from '@/game/data/bossTelegraphs';
import { getCampaignChallenge } from '@/game/data/campaignChallenges';
import styles from './WorldMapClient.module.css';

interface WorldMapClientProps {
  unlockedLevels: string[];
  completedLevels: Record<string, { stars: number; bestTurns: number; bestDamage: number; challengeCompleted?: boolean }>;
  reduceMotion: boolean;
  projectile: CampaignProjectile;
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

export default function WorldMapClient({ unlockedLevels, completedLevels, onStartBattle, reduceMotion, projectile }: WorldMapClientProps) {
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
  const featuredUnlocked = isUnlocked(featured);
  const firstClear = !completedLevels[featured.arenaId];
  const reward = campaignVictory(featured.arenaId, firstClear);
  const bossTelegraph = getBossTelegraph(featured.arenaId);
  const challenge = getCampaignChallenge(featured.arenaId);
  const challengeCompleted = Boolean(completedLevels[featured.arenaId]?.challengeCompleted);
  const fieldEnemy = featured.bossConfig
    ? { id: featured.bossConfig.characterId, name: featured.bossConfig.name }
    : getCampaignEnemy(featured.arenaId);
  const stars = LEVELS.reduce((total, level) => total + (completedLevels[level.arenaId]?.stars ?? 0), 0);
  const done = LEVELS.filter((level) => !!completedLevels[level.arenaId]).length;

  function explore(id: RegionId) {
    setRegionId(id);
    setPreviewId(null);
  }

  function preview(level: LevelConfig) {
    setRegionId(level.regionId);
    setPreviewId(level.id);
  }

  function stageButton(level: LevelConfig, trail: boolean) {
    const unlocked = isUnlocked(level);
    const completed = completedLevels[level.arenaId];
    const status = completed ? `${completed.stars} estrelas` : unlocked ? 'disponível' : 'bloqueada';
    const [x, y] = PATH[level.id - 1];
    return (
      <button type="button" key={level.arenaId}
        className={trail ? styles.marker : styles.phase}
        style={trail ? { left: `${x}%`, top: `${y}%` } : undefined}
        data-boss={level.isBoss} data-region={level.regionId}
        data-highlight={level.regionId === regionId} data-completed={!!completed}
        aria-label={`Nível ${level.id}: ${level.name} (${status})`}
        title={`${level.name} · ${status}`}
        disabled={!unlocked}
        aria-pressed={trail ? undefined : featured.id === level.id}
        onFocus={() => preview(level)}
        onMouseEnter={() => preview(level)}
        onClick={() => trail ? onStartBattle(level) : preview(level)}>
        {level.isBoss && <span aria-hidden="true">★ </span>}{level.id}
      </button>
    );
  }

  return (
    <div className={styles.atlas}>
      <div id="astra-map-trail" className={styles.frame} role="region" aria-label="Trilha de fases">
        <div className={styles.worldMap} data-reduce-motion={reduceMotion}>
          <img src="/images/maps/mapa.png" alt="Mapa ilustrado de Astra" className={styles.mapImage} draggable={false} />
          {[1, 2, 3].map((number) => (
            <img key={number} src={`/images/maps/compact/nuvem-${number}.webp`} alt="" draggable={false}
              className={styles.cloud} data-layer={number} />
          ))}
          {LEVELS.map((level) => stageButton(level, true))}
          {LEVELS.map((level) => {
            const [x, y] = PATH[level.id - 1];
            return <span aria-hidden="true" key={level.arenaId} className={styles.point}
              style={{ left: `${x}%`, top: `${y}%` }}
              data-boss={level.isBoss} data-highlight={level.regionId === regionId}
              data-unlocked={isUnlocked(level)} data-completed={!!completedLevels[level.arenaId]} />;
          })}
        </div>
      </div>
      <aside className={styles.notes} aria-label="Diário de expedição">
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
        <div className={styles.phaseList} role="group" aria-label={`Fases: ${region.name}`}>
          {regionalLevels.map((level) => stageButton(level, false))}
        </div>
        <section className={styles.fieldCard} aria-label="Ficha da fase">
          <span className={styles.fieldGlyph} style={{ backgroundColor: region.color }} aria-hidden="true">{fieldEnemy ? <img className={styles.fieldEnemy} src={`/${battleArtPath(fieldEnemy.id)}`} alt="" /> : region.glyph}</span>
          <div className={styles.fieldBody}>
            <p className={styles.fieldRegion}>{region.name} <span>· {regionalLevels.filter(isUnlocked).length} de {regionalLevels.length} disponíveis</span></p>
            <p className={styles.fieldStage}><strong>{featured.name}</strong> <span>{fieldEnemy ? `· ${fieldEnemy.name} ` : ''}· {DIFFICULTY[featured.difficulty]} · {firstClear ? (featuredUnlocked ? 'Pronta para jogar' : 'Bloqueada') : 'Concluída'}</span></p>
          </div>
          <div className={styles.fieldDetails}>
            <p><strong>Objetivo:</strong> {featured.isBoss ? 'Derrotar o chefe' : 'Derrotar o rival'}</p>
            {reward && <p><strong>Vitória:</strong> {reward.credits.toLocaleString('pt-BR')} Créditos Astra
              {reward.firstClearBonus > 0 && <small> (inclui bônus da primeira vitória)</small>}</p>}
            <p><strong>Projétil ativo: {CAMPAIGN_PROJECTILES[projectile]}.</strong> {getCampaignProjectileEffect(projectile)}</p>
            {bossTelegraph && <p><strong>Aviso do chefe:</strong> {bossTelegraph.warning} {bossTelegraph.counter}</p>}
            {challenge && <p><strong>Desafio opcional: {challenge.title}.</strong> {challenge.description}{' '}
              <strong>{challengeCompleted ? 'Emblema conquistado:' : 'Emblema:'}</strong> {challenge.emblemName}{challenge.cosmeticName ? ` + ${challenge.cosmeticName} (Oficina)` : ''}.</p>}
          </div>
          <button type="button" className={styles.enter} disabled={!featuredUnlocked}
            onClick={() => featuredUnlocked && onStartBattle(featured)}>
            {featuredUnlocked ? 'Entrar na fase' : 'Fase bloqueada'}
          </button>
        </section>
        <p className={styles.legend}><span>◆ Disponível</span><span>★ Chefe</span><span>◌ Bloqueada</span></p>
      </aside>
    </div>
  );
}
