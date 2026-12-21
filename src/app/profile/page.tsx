'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CampaignEmblems } from '@/components/game/CampaignEmblems';
import { usePlayerIdentity } from '@/hooks/usePlayerIdentity';
import { OnlineProfile } from '@/components/game/OnlineProfile';
import { motion } from 'framer-motion';
import { useGameStore } from '@/stores/gameStore';
import { getAllCharacters } from '@/game/characters/registry';
import { getAllAchievements, getUnlockedAchievements, getTotalAchievementPoints } from '@/game/data/achievements';
import { getCampaignPlayerLevelBonus, getPlayerLevelConfig, getXpProgress } from '@/game/data/playerLevels';
import { MAX_MASTERY_LEVEL, getMasteryLevelConfig, getMasteryXpProgress } from '@/game/data/characterMastery';
import { getLevelsByRegion, REGIONS, REGION_ORDER } from '@/game/data/levels';
import { getRankings, getMatchHistory, getMedals, type MatchHistoryEntry, type CombatMedal } from '@/game/data/ranking';
import { WorkshopIcon } from '../workshop/WorkshopIcon';
import styles from './page.module.css';

type ProfileTab = 'stats' | 'rankings' | 'history' | 'medals';

export default function ProfilePage() {
  const identity = usePlayerIdentity();
  const {
    playerXp,
    playerLevel,
    currency,
    unlockedCharacters,
    ownedCosmetics,
    characterMastery,
    statistics,
    completedLevels,
    unlockedLevels,
    achievements,
  } = useGameStore();

  const [mounted, setMounted] = useState(false);
  const [favoriteCharacter, setFavoriteCharacter] = useState<string>('kai');
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
  const [rankings, setRankings] = useState<Record<string, { bestScore: number; bestAccuracy: number; fewestTurns: number; totalPlays: number }>>({});
  const [matchHistory, setMatchHistory] = useState<MatchHistoryEntry[]>([]);
  const [medals, setMedals] = useState<CombatMedal[]>([]);

  useEffect(() => {
    setMounted(true);
    setRankings(getRankings());
    setMatchHistory(getMatchHistory());
    setMedals(getMedals());
  }, []);

  const characters = getAllCharacters();
  const allAchievements = getAllAchievements();
  const unlockedAchievementIds = getUnlockedAchievements(achievements);
  const totalAchievementPoints = getTotalAchievementPoints();

  const xpProgress = getXpProgress(playerLevel, playerXp);
  const levelBonus = getCampaignPlayerLevelBonus(playerLevel);
  const nextBonus = getCampaignPlayerLevelBonus(playerLevel + 1);
  const nextLevel = getPlayerLevelConfig(playerLevel + 1);
  const formatDamage = (value: number) => value.toLocaleString('pt-BR');

  const totalStars = Object.values(completedLevels).reduce((sum, l) => sum + l.stars, 0);
  const maxStars = 30 * 3;

  const bossLevels = Object.values(completedLevels).filter((_, key) => 
    Object.keys(completedLevels)[Object.values(completedLevels).indexOf(_)]?.includes('boss')
  );
  const bossesDefeated = Object.entries(completedLevels).filter(([id, data]) => 
    id.includes('boss') && data.stars > 0
  ).length;

  const totalBattles = statistics.totalWins + statistics.totalLosses;
  const accuracy = totalBattles > 0 
    ? Math.round((statistics.totalWins / totalBattles) * 100) 
    : 0;

  const campaignProgress = REGION_ORDER.filter(regionId => {
    const regionLevels = getLevelsByRegion(regionId as any);
    return regionLevels.every(l => completedLevels[l.arenaId]?.stars > 0);
  }).length;

  const favoriteCharMastery = characterMastery[favoriteCharacter] || { level: 1, xp: 0 };
  const favoriteCharConfig = characters.find(c => c.id === favoriteCharacter);

  if (!mounted) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Carregando perfil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </Link>
        <motion.h1 
          className={styles.title}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <small>ASTRA ARTILLERY</small>
          Perfil
        </motion.h1>
        <div className={styles.currencyDisplay}>
          <WorkshopIcon kind="coin" />
          <span><small>ASTRA CREDITS</small><strong>{currency.toLocaleString('pt-BR')}</strong></span>
        </div>
      </header>

      <nav className={styles.tabs} role="tablist" aria-label="Seções do perfil">
        {([
          ['stats', 'Estatísticas'],
          ['rankings', 'Ranking'],
          ['history', 'Histórico'],
          ['medals', 'Medalhas'],
        ] as [ProfileTab, string][]).map(([tab, label]) => (
          <button
            key={tab}
            className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
            onClick={() => setActiveTab(tab)}
            role="tab"
            aria-selected={activeTab === tab}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className={styles.main}>
        <aside className={styles.onlineLink}><span>SALA ONLINE</span><OnlineProfile /></aside>
        {activeTab === 'stats' && (
          <>
        <section className={styles.section} aria-labelledby="profile-header">
          <motion.div 
            className={styles.profileHeader}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className={styles.avatarContainer}>
              <div className={styles.avatar}>
                <img src={`/images/character-select/compact/cards/personagem-${favoriteCharacter}.webp`} alt="" />
              </div>
              <motion.div 
                className={styles.levelBadge}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              >
                NÍVEL {playerLevel}
              </motion.div>
            </div>
            <div className={styles.profileInfo}>
              <motion.h2 
                id="profile-header"
                className={styles.playerName}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 }}
              >
                {identity?.name ?? 'COMANDANTE'}
              </motion.h2>
              <motion.p 
                className={styles.favoriteCharacter}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                Personagem favorito: <strong>{favoriteCharConfig?.name || 'Kai'}</strong> (Maestria {favoriteCharMastery.level}/{MAX_MASTERY_LEVEL})
              </motion.p>
            </div>
          </motion.div>

          <motion.div 
            className={styles.xpBar}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className={styles.xpLabels}>
              <span>XP: {playerXp.toLocaleString()} / {nextLevel?.requiredXp.toLocaleString() ?? 'MAX'}</span>
              <span>{Math.round(xpProgress.percent)}%</span>
            </div>
            <div className={styles.progressBarWrapper}>
              <motion.div 
                className={styles.progressBar}
                role="progressbar"
                aria-valuenow={Math.round(xpProgress.percent)}
                aria-valuemin={0}
                aria-valuemax={100}
                initial={{ width: 0 }}
                animate={{ width: `${xpProgress.percent}%` }}
                transition={{ duration: 0.8, ease: 'easeOut', delay: 0.4 }}
              />
            </div>
            <p className={styles.nextReward}>
              <strong>Bônus de nível na campanha:</strong>{' '}
              +{levelBonus.hp} PV e +{formatDamage(levelBonus.damagePercent)}% de dano por disparo.
            </p>
            <p className={styles.nextReward}>
              {nextBonus.hp > levelBonus.hp
                ? `Nível ${playerLevel + 1}: +${nextBonus.hp} PV e +${formatDamage(nextBonus.damagePercent)}% de dano no total.`
                : 'Bônus de combate no máximo. O XP continua valendo para as recompensas de nível.'}
            </p>
            <p className={styles.nextReward}>
              Esses bônus somam com a Oficina e não valem nos outros modos.
            </p>
            <p className={styles.nextReward}>
              {playerLevel < 30 
                ? `Próxima recompensa no nível ${playerLevel + 1}: ${nextLevel?.rewards.map(r => r.id).join(', ') || '—'}`
                : 'Nível máximo atingido!'}
            </p>
          </motion.div>
        </section>

        <section className={styles.section} aria-labelledby="stats-header">
          <motion.h2 
            id="stats-header"
            className={styles.sectionTitle}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            ESTATÍSTICAS GERAIS
          </motion.h2>
          <div className={styles.statsGrid}>
            {[
              { label: 'Vitórias', value: statistics.totalWins.toLocaleString(), icon: '🏆' },
              { label: 'Derrotas', value: statistics.totalLosses.toLocaleString(), icon: '💀' },
              { label: 'Taxa de vitória', value: `${accuracy}%`, icon: '🎯' },
              { label: 'Batalhas', value: totalBattles.toLocaleString(), icon: '⚔️' },
              { label: 'Estrelas', value: `${totalStars}/${maxStars}`, icon: '⭐' },
              { label: 'Chefes', value: `${bossesDefeated}/6`, icon: '👑' },
              { label: 'Dano Causado', value: statistics.totalDamageDealt.toLocaleString(), icon: '💥' },
              { label: 'Dano Recebido', value: statistics.totalDamageReceived.toLocaleString(), icon: '🛡️' },
              { label: 'Especiais', value: statistics.specialsUsed.toLocaleString(), icon: '✨' },
              { label: 'Vitórias Perfeitas', value: statistics.perfectWins.toLocaleString(), icon: '💎' },
            ].map((stat, i) => (
              <motion.div 
                key={stat.label}
                className={styles.statCard}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 + i * 0.05 }}
              >
                <span className={styles.statIcon}>{stat.icon}</span>
                <span className={styles.statValue}>{stat.value}</span>
                <span className={styles.statLabel}>{stat.label}</span>
              </motion.div>
            ))}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="campaign-header">
          <motion.h2 
            id="campaign-header"
            className={styles.sectionTitle}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            PROGRESSO DA CAMPANHA
          </motion.h2>
          <div className={styles.regionProgress}>
            {REGION_ORDER.map((regionId, i) => {
              const region = REGIONS[regionId];
              const regionLevels = getLevelsByRegion(regionId);
              const completedCount = regionLevels.filter(l => completedLevels[l.arenaId]?.stars > 0).length;
              const totalCount = regionLevels.length;
              const regionStars = regionLevels.reduce((sum, l) => sum + (completedLevels[l.arenaId]?.stars || 0), 0);
              const maxRegionStars = totalCount * 3;
              const isCompleted = completedCount === totalCount;
              
              return (
                <motion.div 
                  key={regionId}
                  className={styles.regionCard}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 + i * 0.08 }}
                >
                  <div className={styles.regionHeader}>
                    <span className={styles.regionIcon} style={{ color: region.color }}>{region.theme === 'nature' ? '🌿' : region.theme === 'desert' ? '🏜️' : region.theme === 'ice' ? '❄️' : region.theme === 'fire' ? '🔥' : region.theme === 'sky' ? '☁️' : '🌑'}</span>
                    <span className={styles.regionName}>{region.name}</span>
                    <span className={styles.regionProgressText}>{completedCount}/{totalCount}</span>
                  </div>
                  <div className={styles.regionProgressBar}>
                    <motion.div 
                      className={styles.regionProgressFill}
                      initial={{ width: 0 }}
                      animate={{ width: `${(completedCount / totalCount) * 100}%` }}
                      transition={{ duration: 0.6, delay: 0.2 + i * 0.08, ease: 'easeOut' }}
                      style={{ backgroundColor: region.color }}
                    />
                  </div>
                  <div className={styles.regionStars}>
                    <span>⭐ {regionStars}/{maxRegionStars}</span>
                    {isCompleted && <span className={styles.completedBadge}>COMPLETO</span>}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="achievements-header">
          <motion.h2 
            id="achievements-header"
            className={styles.sectionTitle}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            CONQUISTAS
          </motion.h2>
          <div className={styles.achievementSummary}>
            <motion.div 
              className={styles.achievementStat}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <span className={styles.achievementValue}>{unlockedAchievementIds.length}/{allAchievements.length}</span>
              <span className={styles.achievementLabel}>Desbloqueadas</span>
            </motion.div>
            <motion.div 
              className={styles.achievementStat}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <span className={styles.achievementValue}>{totalAchievementPoints}</span>
              <span className={styles.achievementLabel}>Pontos Totais</span>
            </motion.div>
            <motion.div 
              className={styles.achievementStat}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <span className={styles.achievementValue}>{Math.round((unlockedAchievementIds.length / allAchievements.length) * 100)}%</span>
              <span className={styles.achievementLabel}>Completude</span>
            </motion.div>
          </div>
          <div className={styles.achievementCategories}>
            {['progression', 'combat', 'precision', 'exploration', 'mastery', 'collection', 'special'].map((cat, i) => {
              const catAchievements = allAchievements.filter(a => a.category === cat);
              const catUnlocked = catAchievements.filter(a => unlockedAchievementIds.includes(a.id)).length;
              
              return (
                <motion.div 
                  key={cat}
                  className={styles.achievementCategory}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 + i * 0.05 }}
                >
                  <div className={styles.categoryHeader}>
                    <span className={styles.categoryIcon}>{cat === 'progression' ? '📈' : cat === 'combat' ? '⚔️' : cat === 'precision' ? '🎯' : cat === 'exploration' ? '🌍' : cat === 'mastery' ? '🏆' : cat === 'collection' ? '🎨' : '✨'}</span>
                    <span className={styles.categoryName}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</span>
                    <span className={styles.categoryProgress}>{catUnlocked}/{catAchievements.length}</span>
                  </div>
                  <div className={styles.categoryProgressBar}>
                    <motion.div 
                      className={styles.categoryProgressFill}
                      initial={{ width: 0 }}
                      animate={{ width: `${(catUnlocked / catAchievements.length) * 100}%` }}
                      transition={{ duration: 0.5, delay: 0.2 + i * 0.05 }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="mastery-header">
          <motion.h2 
            id="mastery-header"
            className={styles.sectionTitle}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            MAESTRIA DOS PERSONAGENS
          </motion.h2>
          <div className={styles.masteryGrid}>
            {characters.map((char, i) => {
              const mastery = characterMastery[char.id] || { level: 1, xp: 0 };
              const masteryConfig = getMasteryLevelConfig(mastery.level);
              const progress = mastery.level >= MAX_MASTERY_LEVEL ? 100 : getMasteryXpProgress(mastery.level, mastery.xp).percent;
              
              return (
                <motion.button
                  type="button"
                  aria-pressed={favoriteCharacter === char.id}
                  key={char.id}
                  className={styles.masteryCard}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 + i * 0.05 }}
                  onClick={() => setFavoriteCharacter(char.id)}
                >
                  <div className={styles.masteryAvatar}>
                    <img src={`/images/character-select/compact/cards/personagem-${char.id}.webp`} alt="" loading="lazy" />
                  </div>
                  <div className={styles.masteryInfo}>
                    <span className={styles.masteryName}>{char.name}</span>
                    <span className={styles.masteryLevel}>Nível {mastery.level}/{MAX_MASTERY_LEVEL}</span>
                  </div>
                  <div className={styles.masteryProgress}>
                    <motion.div 
                      className={styles.masteryProgressFill}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, progress)}%` }}
                      transition={{ duration: 0.6, delay: 0.2 + i * 0.05 }}
                    />
                  </div>
                  {favoriteCharacter === char.id && <span className={styles.favoriteBadge}>★ FAVORITO</span>}
                </motion.button>
              );
            })}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="cosmetics-header">
          <motion.h2 
            id="cosmetics-header"
            className={styles.sectionTitle}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
          >
            COSMÉTICOS
          </motion.h2>
          <div className={styles.cosmeticSummary}>
            <motion.div 
              className={styles.cosmeticStat}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <span className={styles.cosmeticValue}>{ownedCosmetics.length}</span>
              <span className={styles.cosmeticLabel}>Desbloqueados</span>
            </motion.div>
            <motion.div 
              className={styles.cosmeticStat}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <span className={styles.cosmeticValue}>{unlockedCharacters.length}/10</span>
              <span className={styles.cosmeticLabel}>Personagens</span>
            </motion.div>
          </div>
        </section>
          </>
        )}

        {activeTab === 'rankings' && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>MELHORES RESULTADOS</h2>
            {Object.keys(rankings).length === 0 ? (
              <p className={styles.emptyText}>Nenhum ranking ainda. Jogue para registrar!</p>
            ) : (
              <div className={styles.rankingList}>
                {Object.entries(rankings).sort(([,a], [,b]) => b.bestScore - a.bestScore).map(([levelId, data]) => (
                  <div key={levelId} className={styles.rankingItem}>
                    <div className={styles.rankingLevel}>{levelId.replace('arena_', 'Arena ')}</div>
                    <div className={styles.rankingStats}>
                      <span>Pts: {data.bestScore}</span>
                      <span>Prec: {data.bestAccuracy.toFixed(0)}%</span>
                      <span>Turnos: {data.fewestTurns === Infinity ? '-' : data.fewestTurns}</span>
                      <span>Jogos: {data.totalPlays}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'history' && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>HISTÓRICO DE PARTIDAS</h2>
            {matchHistory.length === 0 ? (
              <p className={styles.emptyText}>Nenhuma partida registrada ainda.</p>
            ) : (
              <div className={styles.historyList}>
                {matchHistory.slice(0, 20).map((entry) => (
                  <div key={entry.id} className={`${styles.historyItem} ${entry.result === 'victory' ? styles.historyWin : styles.historyLoss}`}>
                    <div className={styles.historyMain}>
                      <span className={styles.historyMode}>{entry.mode}</span>
                      <span className={styles.historyLevel}>{entry.levelId}</span>
                      <span className={styles.historyResult}>{entry.result === 'victory' ? '✅' : '❌'}</span>
                    </div>
                    <div className={styles.historyDetails}>
                      <span>{entry.score} pts</span>
                      <span>{entry.accuracy.toFixed(0)}% prec</span>
                      <span>{entry.turns} turnos</span>
                      <span>{entry.stars} ⭐</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'medals' && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>MEDALHAS DE COMBATE</h2>
            <CampaignEmblems completed={completedLevels} />
            <div className={styles.medalsGrid}>
              {medals.map((medal) => (
                <div key={medal.id} className={`${styles.medalItem} ${medal.earned ? styles.medalEarned : styles.medalLocked}`}>
                  <span className={styles.medalIcon}>{medal.icon}</span>
                  <span className={styles.medalName}>{medal.name}</span>
                  <span className={styles.medalDesc}>{medal.description}</span>
                  {medal.earned && medal.date && (
                    <span className={styles.medalDate}>{new Date(medal.date).toLocaleDateString('pt-BR')}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}