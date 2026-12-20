'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useGameStore } from '@/stores/gameStore';
import { audioManager } from '@/utils/audio';
import styles from './GameVolume.module.css';

export function GameVolume() {
  const volume = useGameStore(state => state.settings.masterVolume ?? 1);
  const updateSettings = useGameStore(state => state.updateSettings);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timeout = useRef<number | undefined>(undefined);
  const dragging = useRef(false);
  const panelId = useId();

  useEffect(() => { audioManager.setMasterVolume(volume); }, [volume]);
  const cancelClose = useCallback(() => window.clearTimeout(timeout.current), []);
  const hide = useCallback((returnFocus = false) => {
    cancelClose();
    setOpen(false);
    if (returnFocus) trigger.current?.focus();
  }, [cancelClose]);
  const closeWhenIdle = useCallback(() => {
    cancelClose();
    if (!dragging.current) {
      timeout.current = window.setTimeout(() => {
        const panel = document.getElementById(panelId);
        hide(!!panel?.contains(document.activeElement));
      }, 2600);
    }
  }, [cancelClose, hide, panelId]);

  useEffect(() => () => cancelClose(), [cancelClose]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) hide();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) hide(true);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open, hide]);

  const percent = Math.round(volume * 100);
  function adjust(next: number) {
    updateSettings({ masterVolume: Math.max(0, Math.min(100, next)) / 100 });
    closeWhenIdle();
  }

  return (
    <div ref={root} className={styles.wrapper}>
      <button type="button" className={styles.trigger} aria-label="Volume do jogo" title="Volume do jogo"
        aria-controls={open ? panelId : undefined} aria-expanded={open}
        onClick={() => {
          if (open) hide();
          else { setOpen(true); closeWhenIdle(); }
        }}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true" stroke="currentColor"
          strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9v6h4l5 4V5L7 9H3Z" />
          {percent ? <><path d="M15 9a4 4 0 0 1 0 6" /><path d="M18 6a8 8 0 0 1 0 12" /></>
            : <path d="m16 9 5 6m0-6-5 6" />}
        </svg>
      </button>
      {open && <section id={panelId} className={styles.panel} aria-label="Ajuste do volume do Astra"
        onFocus={cancelClose} onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) closeWhenIdle();
        }}>
        <div className={styles.title}><strong>Volume do Astra</strong><span aria-hidden="true">{percent}%</span></div>
        <div className={styles.row}>
          <button type="button" aria-label="Diminuir volume" onClick={() => adjust(percent - 10)}>−</button>
          <input type="range" aria-label="Volume geral do jogo" aria-valuetext={`${percent}%`} min={0} max={100}
            step={1} value={percent}
            style={{ background: `linear-gradient(90deg, #e6a044 ${percent}%, #b27b80 ${percent}%)` }}
            onChange={event => adjust(Number(event.currentTarget.value))}
            onPointerDown={() => { dragging.current = true; cancelClose(); }}
            onPointerUp={() => { dragging.current = false; closeWhenIdle(); }}
            onPointerCancel={() => { dragging.current = false; closeWhenIdle(); }}
            onBlur={() => { dragging.current = false; closeWhenIdle(); }} />
          <button type="button" aria-label="Aumentar volume" onClick={() => adjust(percent + 10)}>+</button>
        </div>
      </section>}
    </div>
  );
}
