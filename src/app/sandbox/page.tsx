'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getAllCharacters } from '@/game/characters/registry';
import { saveModeBattle, SANDBOX_PROJECTILES } from '@/game/data/offlineModes';
import styles from './page.module.css';

const WIND_OPTIONS = [
  { label: 'Sem vento', value: 0 },
  { label: 'Leve', value: 0.3 },
  { label: 'Moderado', value: 0.6 },
  { label: 'Forte', value: 0.9 },
  { label: 'Extremo', value: 1.0 },
];

const DIFFICULTY_OPTIONS = ['easy', 'normal', 'hard'] as const;
const labels = { normal: 'Normal', piercing_shot: 'Perfurante', bounce_shot: 'Saltitante', cluster_shot: 'Fragmentado' };

export default function SandboxPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const characters = getAllCharacters();

  const [playerId, setPlayerId] = useState('kai');
  const [enemyId, setEnemyId] = useState('luna');
  const [windSpeed, setWindSpeed] = useState(0.3);
  const [windDirection, setWindDirection] = useState(1);
  const [difficulty, setDifficulty] = useState<'easy' | 'normal' | 'hard'>('normal');
  const [projectile, setProjectile] = useState<(typeof SANDBOX_PROJECTILES)[number]>('normal');
  const [showTrajectory, setShowTrajectory] = useState(true);

  const handleStart = () => {
    if (!saveModeBattle({ playerId, cpuId: enemyId, levelId: 'arena_1', difficulty,
      mode: { kind: 'sandbox', projectile, trajectory: showTrajectory, wind: windSpeed * windDirection * 5 } })) {
      setError('Não foi possível salvar a configuração neste navegador.');
      return;
    }
    router.push('/game?mode=sandbox');
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className="astra-button astra-button-light" aria-label="Voltar ao menu">← Menu</Link>
        <div>
          <p className="astra-kicker">Astra Artillery · Prática livre</p>
          <h1>Sandbox</h1>
          <p>Monte um duelo e experimente combinações de heróis.</p>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.configGrid}>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Seu personagem</h2>
            <div className={styles.charSelect} role="group" aria-label="Escolher seu personagem">
              {characters.map((c) => (
                <button
                  key={c.id}
                  type="button" className={styles.charBtn} aria-pressed={playerId === c.id}
                  onClick={() => setPlayerId(c.id)}
                >
                  <span className={styles.portrait} aria-hidden="true" style={{ backgroundImage: `url(/characters/battle/${c.id}.webp?v=2)` }} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Adversário</h2>
            <div className={styles.charSelect} role="group" aria-label="Escolher adversário">
              {characters.map((c) => (
                <button
                  key={c.id}
                  type="button" className={styles.charBtn} aria-pressed={enemyId === c.id}
                  onClick={() => setEnemyId(c.id)}
                >
                  <span className={styles.portrait} aria-hidden="true" style={{ backgroundImage: `url(/characters/battle/${c.id}.webp?v=2)` }} />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Vento</h2>
            <div className={styles.optionRow} role="group" aria-label="Intensidade do vento">
              {WIND_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button" className={styles.optBtn} aria-pressed={Math.abs(windSpeed - opt.value) < 0.05}
                  onClick={() => setWindSpeed(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className={styles.optionRow} role="group" aria-label="Direção do vento">
              <button
                type="button" className={styles.optBtn} aria-pressed={windDirection === -1}
                onClick={() => setWindDirection(-1)}
              >
                ← Esquerda
              </button>
              <button
                type="button" className={styles.optBtn} aria-pressed={windDirection === 1}
                onClick={() => setWindDirection(1)}
              >
                Direita →
              </button>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Dificuldade</h2>
            <div className={styles.optionRow} role="group" aria-label="Dificuldade da partida">
              {DIFFICULTY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button" className={styles.optBtn} aria-pressed={difficulty === d}
                  onClick={() => setDifficulty(d)}
                >
                  {d === 'easy' ? 'Fácil' : d === 'normal' ? 'Normal' : 'Difícil'}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Projétil</h2>
            <div className={styles.optionRow} role="group" aria-label="Tipo de projétil">
              {SANDBOX_PROJECTILES.map((p) => (
                <button
                  key={p}
                  type="button" className={styles.optBtn} aria-pressed={projectile === p}
                  onClick={() => setProjectile(p)}
                >
                  {labels[p]}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Opções</h2>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={showTrajectory}
                onChange={(e) => setShowTrajectory(e.target.checked)}
              />
              <span>Mostrar prévia da trajetória</span>
            </label>
          </section>
        </div>

        <p className={styles.notice}>O duelo usa suas escolhas de heróis, dificuldade, vento, projétil e prévia da trajetória. Seu progresso da campanha não é alterado.</p>
        {error && <p role="alert">{error}</p>}
        <footer className={styles.actions}>
          <button type="button" className="astra-button" onClick={handleStart}>Iniciar Sandbox</button>
        </footer>
      </main>
    </div>
  );
}
