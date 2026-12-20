'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getAllCharacters } from '@/game/characters/registry';
import { useGameStore } from '@/stores/gameStore';
import { createTournament, getTournament, saveModeBattle, saveTournament, type TournamentRun } from '@/game/data/offlineModes';
import styles from './page.module.css';

type BracketSize = 4 | 8;
const roundLabel = (round: number, total: number) => ['Final', 'Semifinal', 'Quartas de final'][total - round - 1];

export default function TournamentPage() {
  const router = useRouter();
  const characters = getAllCharacters();
  const selectedCharacterId = useGameStore(state => state.selectedCharacterId);
  const playerId = characters.find(c => c.id === selectedCharacterId)?.id ?? characters[0].id;
  const [mounted, setMounted] = useState(false);
  const [run, setRun] = useState<TournamentRun | null>(null);
  const [bracketSize, setBracketSize] = useState<BracketSize>(4);
  const [error, setError] = useState('');
  useEffect(() => {
    setMounted(true);
    setRun(getTournament());
  }, []);

  const handleStart = () => {
    const generated = createTournament(playerId, characters.map(c => c.id), bracketSize, crypto.randomUUID());
    if (saveTournament(generated)) setRun(generated);
    else setError('Não foi possível salvar a chave neste navegador.');
  };

  const handleStartMatch = (active: TournamentRun) => {
    const round = active.matchWinners.length;
    if (!saveModeBattle({ playerId: active.player, cpuId: active.opponents[round], levelId: 'arena_1',
      difficulty: round === active.opponents.length - 1 ? 'hard' : 'normal',
      mode: { kind: 'tournament', runId: active.id, round } })) {
      setError('Não foi possível abrir o confronto neste navegador.');
      return;
    }
    router.push('/game?mode=tournament');
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </Link>
        <h1 className={styles.title}>Torneio local</h1>
        <div style={{ width: 40 }} />
      </header>

      <main className={styles.main}>
        {!run && (
          <motion.div
            className={styles.setupCard}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <img className={styles.cover} src="/maps/arena_4_bg.svg" alt="" />
            <h2 className={styles.cardTitle}>Monte a chave</h2>
            <div className={styles.sizeSelect}>
              <button
                className={`${styles.sizeBtn} ${bracketSize === 4 ? styles.sizeBtnActive : ''}`}
                onClick={() => setBracketSize(4)} disabled={!mounted} aria-pressed={bracketSize === 4}
              >
                4 personagens
              </button>
              <button
                className={`${styles.sizeBtn} ${bracketSize === 8 ? styles.sizeBtnActive : ''}`}
                onClick={() => setBracketSize(8)} disabled={!mounted} aria-pressed={bracketSize === 8}
              >
                8 personagens
              </button>
            </div>
            <p className={styles.setupInfo}>
              Seu personagem: {characters.find(c => c.id === playerId)?.name}
            </p>
            <p className={styles.setupInfo}>Vença seus confrontos para chegar à final. Os outros confrontos são resolvidos pela chave do computador.</p>
            <motion.button
              className={styles.startBtn}
              onClick={handleStart}
              disabled={!mounted}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              Montar chave
            </motion.button>
          </motion.div>
        )}

        {run && (
          <section className={styles.bracketSection} aria-labelledby="tournament-bracket">
            <h2 id="tournament-bracket" className={styles.cardTitle}>Chave de eliminação</h2>
            <p>{run.status === 'champion' ? 'Campeão do torneio!' : run.status === 'eliminated' ? 'Eliminado' : 'Vença para avançar. Em caso de empate, repita o confronto.'}</p>
            <div className={styles.bracket}>
              {run.opponents.map((opponent, round) => {
                const matchWinner = run.matchWinners[round];
                const next = run.status === 'playing' && round === run.matchWinners.length;
                return (
                  <div key={round} className={styles.matchCard}>
                    <div className={styles.matchRound}>{roundLabel(round, run.opponents.length)}</div>
                    <div className={styles.matchPlayers}>
                      <span className={styles.matchPlayer}>{characters.find(c => c.id === run.player)?.name}</span>
                      <span className={styles.vs}>×</span>
                      <span className={styles.matchPlayer}>{matchWinner || next ? characters.find(c => c.id === opponent)?.name : 'A definir'}</span>
                    </div>
                    {matchWinner && <strong>Vencedor: {characters.find(c => c.id === matchWinner)?.name}</strong>}
                    {next && <button className={styles.playBtn} type="button" onClick={() => handleStartMatch(run)}>Jogar confronto</button>}
                  </div>
                );
              })}
            </div>
            <button className={styles.startBtn} type="button" onClick={() => setRun(null)}>Montar outra chave</button>
          </section>
        )}
        {error && <p role="alert">{error}</p>}
      </main>
    </div>
  );
}
