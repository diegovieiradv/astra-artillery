'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useGameStore, useBattleStore } from '@/stores/gameStore';
import { getAllCharacters } from '@/game/characters/registry';
import type { LevelConfig } from '@/game/data/levels';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import { CampaignDialogue } from '@/components/game/CampaignDialogue';
import { getCampaignIntro, isCampaignSceneSeen, markCampaignSceneSeen } from '@/game/presentation/campaignStory';
import WorldMapClient from './WorldMapClient';
import { audioManager } from '@/utils/audio';
import { enterBattleFullscreen } from '@/utils/fullscreen';
import { campaignProjectile, readActiveCampaignPreset, type CampaignPreset } from '@/game/data/campaignPresets';
import { CampaignTacticalPicker } from '@/components/game/CampaignTactical';
import type { CampaignTactical } from '@/game/data/campaignTactical';
import { ProfileEmblem } from '@/components/game/ProfileEmblem';
import { usePlayerIdentity } from '@/hooks/usePlayerIdentity';
import styles from './page.module.css';

const characters = getAllCharacters();

export default function MapPage() {
  const router = useRouter();
  const identity = usePlayerIdentity();
  const { unlockedLevels, completedLevels, selectedCharacterId } = useGameStore();
  const reduceMotion = useGameStore((state) => state.settings.reduceMotion);
  const setBattleConfig = useBattleStore((state) => state.setBattleConfig);
  const [hydrated, setHydrated] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [storyLevel, setStoryLevel] = useState<LevelConfig | null>(null);
  const [tactical, setTactical] = useState<CampaignTactical>();
  const [preset, setPreset] = useState<CampaignPreset>();
  const player = characters.find(({ id }) => id === (preset?.characterId ?? selectedCharacterId));
  const projectile = campaignProjectile(preset?.projectile);

  useEffect(() => {
    setPreset(readActiveCampaignPreset());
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
      campaignProjectile: projectile,
      campaignTactical: tactical,
    });
    try {
      sessionStorage.setItem('astra-current-battle', JSON.stringify({
        playerId: player.id, cpuId: cpu.id, levelId: level.arenaId, campaignProjectile: projectile, campaignTactical: tactical,
      }));
    } catch { /* Local storage may be unavailable in private contexts. */ }
    // Ask during the phase/dialog button gesture. Offline full-page navigation
    // may drop native fullscreen, but the arena still fills the viewport.
    void enterBattleFullscreen();
    if (navigator.onLine) router.push('/game');
    else window.location.assign('/game');
  }

  function selectLevel(level: LevelConfig) {
    if (launching || storyLevel) return;
    const intro = getCampaignIntro(level.arenaId);
    if (intro && !isCampaignSceneSeen(intro.id)) setStoryLevel(level);
    else launch(level);
  }

  const intro = storyLevel && getCampaignIntro(storyLevel.arenaId);

  return (
    <main className={styles.page}>
      {hydrated && player ? (
        <div className={styles.inner}>
          <header className={styles.header}>
            <Link href="/characters" className="astra-button astra-button-light">← Heróis</Link>
            <div>
              <p className="astra-kicker">Astra Artillery · Etapa 02</p>
              {identity && <span className={styles.pilot} aria-label="Perfil da campanha">
                <ProfileEmblem id={identity.emblem} size={19} /><span>{identity.name}</span>
              </span>}
              <h1>Mapa de Astra</h1>
            </div>
            <div className={styles.preparation}>
              <p className={styles.hero}>Herói: <strong>{player.name}</strong></p>
              <CampaignTacticalPicker value={tactical} onChange={setTactical} />
            </div>
          </header>
          <WorldMapClient unlockedLevels={unlockedLevels} completedLevels={completedLevels} onStartBattle={selectLevel} reduceMotion={reduceMotion} projectile={projectile} />
        </div>
      ) : <IllustratedLoading title="Abrindo o mapa" progress={0} />}
      {storyLevel && intro && player && (
        <CampaignDialogue key={intro.id} scene={intro} heroName={player.name} heroId={player.id} doneLabel="Entrar na batalha"
          onDone={() => {
            markCampaignSceneSeen(intro.id);
            setStoryLevel(null);
            launch(storyLevel);
          }} />
      )}
      {launching && <IllustratedLoading title="Preparando a arena" progress={0} reduceMotion={reduceMotion} />}
    </main>
  );
}
