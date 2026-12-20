'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { CampaignScene } from '@/game/presentation/campaignStory';
import styles from './CampaignDialogue.module.css';

type Props = {
  scene: CampaignScene;
  heroName: string;
  heroId?: string;
  doneLabel: string;
  onDone: () => void;
};

export function CampaignDialogue({ scene, heroName, heroId, doneLabel, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const dialogue = useRef<HTMLDialogElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogue.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    next.current?.focus();
    return () => dialog.close();
  }, []);

  const line = scene.lines[index];
  const face = line.speaker === '{hero}' && heroId
    ? `/characters/avatar_${heroId}.svg`
    : line.speaker === 'Arconte do Vazio'
      ? '/characters/battle/boss_void_archon.webp?v=2'
      : '/icon-192.png';
  const final = index === scene.lines.length - 1;
  const advance = () => final ? onDone() : setIndex(index + 1);

  return (
    <dialog ref={dialogue} className={styles.dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); onDone(); }}>
      <header className={styles.header}>
        <p className={styles.kicker}>{scene.chapter}</p>
        <h2 id={titleId}>{scene.title}</h2>
      </header>
      <div className={styles.speech} id={descriptionId} aria-live="polite" aria-atomic="true">
        <img className={styles.portrait} src={face} alt="" width="50" height="50" />
        <div>
          <strong>{line.speaker.replace('{hero}', heroName)}</strong>
          <p>{line.text}</p>
        </div>
      </div>
      <footer className={styles.actions}>
        <small aria-label={`Fala ${index + 1} de ${scene.lines.length}`}>{index + 1} / {scene.lines.length}</small>
        <button type="button" className={styles.skip} onClick={onDone}>Pular diálogo</button>
        <button type="button" className={styles.next} ref={next} onClick={advance}>{final ? doneLabel : 'Continuar'}</button>
      </footer>
    </dialog>
  );
}
