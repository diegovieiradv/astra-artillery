'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getDailyChallenge, type DailyChallenge } from '@/game/data/ranking';
import { useGameStore } from '@/stores/gameStore';
import { getAllCharacters } from '@/game/characters/registry';
import { DAILY_REWARD, saveModeBattle } from '@/game/data/offlineModes';
import styles from './page.module.css';

export default function DailyChallengePage() {
  const router = useRouter();
  const selectedCharacterId = useGameStore(state => state.selectedCharacterId);
  const [error, setError] = useState('');
  const [challenge, setChallenge] = useState<DailyChallenge | null>(null);
  const [completed, setCompleted] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const daily = getDailyChallenge();
    setChallenge(daily);
    try { setCompleted(Boolean(localStorage.getItem(`daily-completed-${daily.date}`))); } catch {}
  }, []);

  const handleStart = () => {
    if (!challenge) return;
    const characters = getAllCharacters();
    const player = characters.find(c => c.id === selectedCharacterId) ?? characters[0];
    const rival = characters.find(c => c.id !== player.id)!;
    if (!saveModeBattle({ playerId: player.id, cpuId: rival.id, levelId: challenge.levelId, difficulty: 'normal',
      mode: { kind: 'daily', date: challenge.date } })) {
      setError('Não foi possível salvar a configuração neste navegador.');
      return;
    }
    router.push('/game?mode=daily');
  };

  if (!mounted || !challenge) {
    return (
      <div className={styles.page}>
        <div className={styles.loading}><div className={styles.spinner} /></div>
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
        <h1 className={styles.title}>Desafio diário</h1>
        <div style={{ width: 40 }} />
      </header>

      <main className={styles.main}>
        <motion.div
          className={styles.challengeCard}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <img className={styles.cover} src={`/maps/${challenge.levelId}_bg.svg`} alt="" />
          <div className={styles.dateBadge}>{challenge.date}</div>
          <h2 className={styles.challengeName}>{challenge.title}</h2>
          <p className={styles.challengeDesc}>{challenge.description}</p>

          <div className={styles.challengeInfo}>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Fase</span>
              <span className={styles.infoValue}>{challenge.levelId.replace('arena_', 'Arena ')}</span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Regra do desafio</span>
              <span className={styles.infoValue}>
                {challenge.modifierType === 'wind' && `Vento ${(challenge.modifierValue * 100).toFixed(0)}%`}
                {challenge.modifierType === 'hp' && `Vida mínima ${challenge.modifierValue}%`}
                {challenge.modifierType === 'turns' && `Até ${challenge.modifierValue} turnos`}
                {challenge.modifierType === 'accuracy' && `Precisão ${challenge.modifierValue}%+`}
                {challenge.modifierType === 'projectile' && 'Projéteis normais apenas'}
              </span>
            </div>
            <div className={styles.infoItem}>
              <span className={styles.infoLabel}>Estrelas-alvo</span>
              <span className={styles.infoValue}>{'⭐'.repeat(challenge.targetStars)}</span>
            </div>
          </div>

          {completed ? (
            <div className={styles.completedBadge}>
              <span>Desafio concluído hoje</span>
            </div>
          ) : (
            <motion.button
              className={styles.startBtn}
              onClick={handleStart}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              Jogar desafio
            </motion.button>
          )}
        </motion.div>

        {error && <p role="alert">{error}</p>}
        <div className={styles.legend}>
          <h3 className={styles.legendTitle}>Como funciona</h3>
          <p className={styles.legendText}>
            Vença na arena indicada, cumpra a regra e alcance as estrelas-alvo.
            A primeira conclusão do dia vale {DAILY_REWARD} créditos Astra e não desbloqueia fases da campanha.
          </p>
        </div>
      </main>
    </div>
  );
}
