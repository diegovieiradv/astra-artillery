'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/stores/gameStore';
import { missionAvailable, missionObjectiveKey, missionObjectiveTarget } from '@/game/data/missionProgress';
import { MISSIONS, MISSION_CATEGORIES, MissionConfig, MissionProgress } from '@/game/data/missions';
import { LEVELS, type RegionId } from '@/game/data/levels';
import { CHARACTERS } from '@/game/characters/registry';
import styles from './page.module.css';

const REGION_LABELS: Record<RegionId, string> = {
  green_valley: 'Vale Verde', crystal_desert: 'Deserto de Cristal',
  frozen_peaks: 'Picos Gelados', ember_lands: 'Terras de Brasa',
  sky_kingdom: 'Reino Celeste', dark_citadel: 'Cidadela Sombria',
};

export default function MissionsPage() {
  const gameState = useGameStore();
  const {
    playerLevel,
    unlockedLevels,
    completedLevels,
    characterMastery,
    missions,
    completedMissions,
    claimMissionReward, refreshMissions,
  } = gameState;

  const [mounted, setMounted] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedMission, setSelectedMission] = useState<MissionConfig | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    refreshMissions();
    setMounted(true);
    const refresh = window.setInterval(refreshMissions, 60_000);
    return () => window.clearInterval(refresh);
  }, [refreshMissions]);
  useEffect(() => {
    if (!selectedMission) return;
    lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector('button')?.focus();
    return () => { lastFocus.current?.focus(); };
  }, [selectedMission]);

  if (!mounted) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Carregando missões...</p>
        </div>
      </div>
    );
  }

  const categories = ['all', ...new Set(MISSIONS.map(m => m.category))];

  const lockLabel = (mission: MissionConfig) => {
    const requirement = mission.unlockRequirement;
    if (!requirement || completedMissions.includes(mission.id) || missionAvailable(mission, gameState)) return '';
    const value = String(requirement.value);
    switch (requirement.type) {
      case 'level': return playerLevel >= Number(value) ? '' : `Nível ${value}`;
      case 'region': return LEVELS.some(level => level.regionId === value &&
        (!level.unlockRequirement || unlockedLevels.includes(level.arenaId) || completedLevels[level.arenaId]))
        ? '' : REGION_LABELS[value as RegionId] ?? 'Região bloqueada';
      case 'character_mastery': {
        const [id, level] = value.split(':');
        return (characterMastery[id]?.level ?? 1) >= Number(level) ? ''
          : `Maestria ${level}: ${CHARACTERS[id]?.name ?? id}`;
      }
      case 'mission': return completedMissions.includes(value) ? ''
        : MISSIONS.find(item => item.id === value)?.name ?? 'Missão anterior';
    }
  };

  const getProgress = (mission: MissionConfig): MissionProgress | undefined => {
    return missions[mission.id];
  };

  const isClaimable = (mission: MissionConfig) => {
    const progress = getProgress(mission);
    return progress && progress.completed && !progress.claimed;
  };

  const filteredMissions = selectedCategory === 'all'
    ? MISSIONS
    : MISSIONS.filter(m => m.category === selectedCategory);

  const totalCompleted = completedMissions.length;
  const totalMissions = MISSIONS.length;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </Link>
        <h1 className={styles.title}>MISSÕES</h1>
        <div className={styles.stats}>
          <span>{totalCompleted}/{totalMissions}</span>
        </div>
      </header>

      <main className={styles.main}>
        <p className={styles.notice}>Consulte os objetivos e acompanhe o progresso das missões. Quando concluir uma missão, abra o cartão para resgatar a recompensa.</p>
        <nav className={styles.tabs} role="tablist">
          {categories.map((cat) => {
            const info = cat === 'all'
              ? { label: 'Todas', icon: '📋', color: '#94a3b8' }
              : MISSION_CATEGORIES[cat as keyof typeof MISSION_CATEGORIES];
            return (
              <button
                key={cat}
                className={`${styles.tab} ${selectedCategory === cat ? styles.tabActive : ''}`}
                onClick={() => setSelectedCategory(cat)}
                role="tab"
                aria-selected={selectedCategory === cat}
              >
                <span aria-hidden="true">{info.icon}</span>
                {info.label}
              </button>
            );
          })}
        </nav>

        <div className={styles.list}>
          <AnimatePresence mode="wait">
            {filteredMissions.map((mission) => {
              const lock = lockLabel(mission);
              const unlocked = !lock;
              const progress = getProgress(mission);
              const claimable = isClaimable(mission);
              const completed = progress?.completed || false;
              const catInfo = MISSION_CATEGORIES[mission.category];

              return (
                <motion.div
                  key={mission.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className={`${styles.card} ${!unlocked ? styles.locked : ''} ${completed ? styles.completed : ''} ${claimable ? styles.claimable : ''}`}
                  onClick={() => unlocked && setSelectedMission(mission)}
                  onKeyDown={(event) => {
                    if (unlocked && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      setSelectedMission(mission);
                    }
                  }}
                  role="button"
                  tabIndex={unlocked ? 0 : -1}
                  aria-disabled={!unlocked}
                >
                  <div className={styles.cardLeft}>
                    <span className={styles.cardIcon}>{catInfo.icon}</span>
                  </div>
                  <div className={styles.cardBody}>
                    <div className={styles.cardHeader}>
                      <h3 className={styles.cardTitle}>{mission.name}</h3>
                      {completed && !progress?.claimed && (
                        <span className={styles.claimableBadge}>Resgatar</span>
                      )}
                      {progress?.claimed && (
                        <span className={styles.claimedBadge}>✓</span>
                      )}
                    </div>
                    <p className={styles.cardDesc}>{mission.description}</p>
                    <div className={styles.cardRewards}>
                      {mission.rewards.map((reward, i) => (
                        <span key={i} className={styles.rewardTag}>
                          {reward.type === 'currency' && `+${reward.quantity} créditos Astra`}
                          {reward.type === 'xp' && `+${reward.quantity} XP`}
                          {reward.type === 'lore' && 'História'}
                          {reward.type === 'cosmetic' && 'Cosmético'}
                          {reward.type === 'skin' && 'Visual'}
                          {reward.type === 'title' && 'Título'}
                        </span>
                      ))}
                    </div>
                  </div>
                  {!unlocked && (
                    <div className={styles.lockedLabel}>
                      🔒 {lock}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {selectedMission && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={styles.modal}
              onClick={() => setSelectedMission(null)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className={styles.modalContent}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-label={selectedMission.name}
                ref={dialogRef}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setSelectedMission(null);
                  if (event.key !== 'Tab') return;
                  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
                  if (!buttons.length) return;
                  const first = buttons[0];
                  const last = buttons[buttons.length - 1];
                  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
                }}
              >
                <h2>{selectedMission.name}</h2>
                <p>{selectedMission.description}</p>

                <div className={styles.objectivesList}>
                  <h3>Objetivos</h3>
                  {selectedMission.objectives.map((obj, i) => {
                    const progress = getProgress(selectedMission);
                    const current = progress?.currentProgress?.[missionObjectiveKey(obj)] || 0;
                    const target = missionObjectiveTarget(obj);
                    return (
                      <div key={i} className={styles.objective}>
                        <span className={styles.objectiveIcon}>
                          {current >= target ? '✅' : '⬜'}
                        </span>
                        <span>{obj.type.replace(/_/g, ' ')}</span>
                        <span className={styles.objectiveProgress}>
                          {Math.min(current, target)}/{target}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className={styles.rewardsList}>
                  <h3>Recompensas</h3>
                  {selectedMission.rewards.map((reward, i) => (
                    <span key={i} className={styles.rewardTag}>
                      {reward.type === 'currency' && `+${reward.quantity} créditos Astra`}
                      {reward.type === 'xp' && `+${reward.quantity} XP`}
                      {reward.type === 'lore' && 'História'}
                      {reward.type === 'cosmetic' && 'Cosmético'}
                      {reward.type === 'skin' && 'Visual'}
                      {reward.type === 'title' && 'Título'}
                    </span>
                  ))}
                </div>

                <div className={styles.modalActions}>
                  <button
                    onClick={() => setSelectedMission(null)}
                    className={styles.cancelBtn}
                  >
                    Fechar
                  </button>
                  {isClaimable(selectedMission) && (
                    <button
                      onClick={() => {
                        claimMissionReward(selectedMission.id);
                        setSelectedMission(null);
                      }}
                      className={styles.claimBtn}
                    >
                      Resgatar recompensa
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
