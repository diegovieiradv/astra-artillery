'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getAllCharacters } from '@/game/characters/registry';
import { useBattleStore } from '@/stores/gameStore';
import styles from './page.module.css';

type BracketSize = 4 | 8;
type TournamentState = 'setup' | 'bracket';

interface TournamentMatch {
  id: string;
  round: number;
  player1Id: string;
  player2Id: string;
}

function generateBracket(characters: string[], size: BracketSize): TournamentMatch[] {
  const selected = characters.slice(0, size);
  const matches: TournamentMatch[] = [];
  for (let i = 0; i < selected.length; i += 2) {
    matches.push({
      id: `r0-${i / 2}`,
      round: 0,
      player1Id: selected[i],
      player2Id: selected[i + 1] || selected[0],
    });
  }
  return matches;
}

export default function TournamentPage() {
  const router = useRouter();
  const { setBattleConfig } = useBattleStore();
  const characters = getAllCharacters();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [bracketSize, setBracketSize] = useState<BracketSize>(4);
  const [state, setState] = useState<TournamentState>('setup');
  const [matches, setMatches] = useState<TournamentMatch[]>([]);

  const handleStart = () => {
    const charIds = characters.map(c => c.id);
    const bracket = generateBracket(charIds, bracketSize);
    setMatches(bracket);
    setState('bracket');
  };

  const handleStartMatch = (match: TournamentMatch) => {
    const player = characters.find(c => c.id === match.player1Id)!;
    const enemy = characters.find(c => c.id === match.player2Id)!;
    setBattleConfig({
      playerCharacter: player,
      cpuCharacter: enemy,
      levelId: 'arena_1',
      difficulty: 'normal',
    });
    try { sessionStorage.setItem('astra-current-battle', JSON.stringify({ playerId: player.id, cpuId: enemy.id, levelId: 'arena_1' })); } catch {}
    router.push('/game?tournament=1');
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
        {state === 'setup' && (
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
              Personagens: {characters.slice(0, bracketSize).map(c => c.name).join(', ')}
            </p>
            <p className={styles.setupInfo}>Confrontos de exibição contra o computador. A classificação e o avanço de rodadas ainda não estão ativos.</p>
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

        {state === 'bracket' && (
          <section className={styles.bracketSection} aria-labelledby="tournament-bracket">
            <h2 id="tournament-bracket" className={styles.cardTitle}>Chave de exibição</h2>
            <p>Escolha um confronto contra o computador. Os resultados não alteram a chave.</p>
            <div className={styles.bracket}>
              {matches.map((match, index) => {
                const p1 = characters.find(c => c.id === match.player1Id);
                const p2 = characters.find(c => c.id === match.player2Id);
                return (
                  <div key={match.id} className={styles.matchCard}>
                    <div className={styles.matchRound}>Confronto {index + 1}</div>
                    <div className={styles.matchPlayers}>
                      <span className={styles.matchPlayer}>{p1?.name}</span>
                      <span className={styles.vs}>×</span>
                      <span className={styles.matchPlayer}>{p2?.name}</span>
                    </div>
                    <button className={styles.playBtn} onClick={() => handleStartMatch(match)}
                      aria-label={`Jogar confronto: ${p1?.name} contra ${p2?.name}`}>
                      Jogar confronto
                    </button>
                  </div>
                );
              })}
            </div>
            <button className={styles.startBtn} onClick={() => setState('setup')}>Montar outra chave</button>
          </section>
        )}
      </main>
    </div>
  );
}
