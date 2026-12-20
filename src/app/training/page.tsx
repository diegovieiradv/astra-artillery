'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/stores/gameStore';
import { TRAINING_MODES, type TrainingModeConfig } from '@/game/data/trainingMode';
import styles from './page.module.css';

const CATEGORIES: Record<string, { label: string; icon: string }> = {
  all: { label: 'Todos', icon: '✦' },
  angle: { label: 'Ângulo', icon: '◺' },
  power: { label: 'Potência', icon: '⚡' },
  wind: { label: 'Vento', icon: '≋' },
  projectile: { label: 'Projéteis', icon: '◎' },
  combined: { label: 'Combinado', icon: '✧' },
};

const DIFFICULTIES: Record<string, string> = {
  beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado',
};

function ModeDetails({ mode, close }: { mode: TrainingModeConfig; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const item = dialog.current;
    item?.showModal();
    return () => item?.close();
  }, []);

  function dismiss() {
    // Close while still in the DOM so the browser restores the invoking button's focus.
    dialog.current?.close();
    close();
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="training-mode-title"
      onCancel={(event) => { event.preventDefault(); dismiss(); }}>
      <p className={styles.dialogKicker}>Ficha de treinamento</p>
      <h2 id="training-mode-title">{mode.name}</h2>
      <p>{mode.description}</p>
      <section>
        <h3>Objetivos</h3>
        <ul className={styles.objectives}>
          {mode.objectives.map((obj) => <li key={obj.id}>{obj.description}{obj.optional && <small> · Opcional</small>}</li>)}
        </ul>
      </section>
      <section>
        <h3>Recompensas</h3>
        <ul className={styles.rewards}>
          {mode.rewards.map((reward, i) => (
            <li key={i}>+{reward.value} {reward.type === 'xp' ? 'XP' : reward.type === 'currency' ? 'Créditos' : 'Maestria'}</li>
          ))}
        </ul>
      </section>
      <p className={styles.integration}>A integração dos exercícios com a arena ainda está em desenvolvimento.</p>
      <footer className={styles.actions}>
        <button autoFocus className="astra-button astra-button-light" type="button" onClick={dismiss}>Fechar</button>
        <Link href={`/game?mode=training&level=${mode.id}`} className="astra-button" onClick={dismiss}>Iniciar treino</Link>
      </footer>
    </dialog>
  );
}

export default function TrainingPage() {
  const { playerLevel, training } = useGameStore();
  const [mounted, setMounted] = useState(false);
  const [category, setCategory] = useState('all');
  const [selectedMode, setSelectedMode] = useState<TrainingModeConfig | null>(null);
  useEffect(() => { setMounted(true); }, []);

  const completedModes = training?.completedModes || [];
  const categories = ['all', ...new Set(TRAINING_MODES.map((mode) => mode.category))];
  const modes = category === 'all' ? TRAINING_MODES : TRAINING_MODES.filter((mode) => mode.category === category);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className="astra-button astra-button-light" aria-label="Voltar ao menu">← Menu</Link>
        <div>
          <p className="astra-kicker">Astra Artillery · Aprendizado</p>
          <h1>Treinamento</h1>
          <p>Conheça os exercícios para treinar pontaria, potência e vento.</p>
        </div>
        {mounted && <span className={styles.progress}>{completedModes.length} / {TRAINING_MODES.length}<small>Concluídos</small></span>}
      </header>
      <main className={styles.main}>
        {!mounted ? <p className={styles.loading} role="status">Carregando treinamento…</p> : (
          <>
            <div className={styles.filters} role="group" aria-label="Categorias de treino">
              {categories.map((item) => (
                <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>
                  <span aria-hidden="true">{CATEGORIES[item].icon}</span> {CATEGORIES[item].label}
                </button>
              ))}
            </div>
            <ul className={styles.grid} aria-label="Modos de treinamento">
              {modes.map((mode) => {
                const unlocked = mode.unlockRequirement?.type !== 'level' || playerLevel >= Number(mode.unlockRequirement.value);
                const complete = completedModes.includes(mode.id);
                return (
                  <li key={mode.id}>
                    <button type="button" disabled={!unlocked} className={styles.card}
                      onClick={() => setSelectedMode(mode)}
                      aria-label={`${mode.name} - ${unlocked ? (complete ? 'Concluído' : 'Disponível') : 'Bloqueado'}`}>
                      <span className={styles.cardHeader}>
                        <span className={styles.icon} aria-hidden="true">{CATEGORIES[mode.category].icon}</span>
                        <span className={styles.difficulty} data-difficulty={mode.difficulty}>{DIFFICULTIES[mode.difficulty]}</span>
                      </span>
                      <strong>{mode.name}</strong>
                      <span className={styles.description}>{mode.description}</span>
                      <span className={styles.meta}>{mode.duration} min · {mode.objectives.length} objetivos</span>
                      {!unlocked ? <span className={styles.locked}>Bloqueado · Nível {mode.unlockRequirement?.value}</span>
                        : complete && <span className={styles.completed}>✓ Concluído</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
      {selectedMode && <ModeDetails mode={selectedMode} close={() => setSelectedMode(null)} />}
    </div>
  );
}
