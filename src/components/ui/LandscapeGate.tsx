'use client';

import { useEffect, useRef, useState } from 'react';
import { enterBattleFullscreen } from '@/utils/fullscreen';
import styles from './LandscapeGate.module.css';

type LockableOrientation = ScreenOrientation & { lock?: (mode: 'landscape') => Promise<void> };

// Mount only while an arena is in progress, never on the preparation screens.
export function LandscapeGate({ onBack }: { onBack: () => void }) {
  const [needsRotation, setNeedsRotation] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const hasLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const portrait = matchMedia('(orientation: portrait)');
    const coarse = matchMedia('(pointer: coarse)');
    const noHover = matchMedia('(hover: none)');
    const handheld = () => coarse.matches || (noHover.matches && navigator.maxTouchPoints > 0);
    const refresh = () => setNeedsRotation(handheld() && portrait.matches);
    refresh();
    window.addEventListener('resize', refresh);
    [portrait, coarse, noHover].forEach(query => query.addEventListener('change', refresh));
    return () => {
      mounted.current = false;
      if (hasLock.current) screen.orientation?.unlock?.();
      window.removeEventListener('resize', refresh);
      [portrait, coarse, noHover].forEach(query => query.removeEventListener('change', refresh));
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    if (needsRotation && element && !element.open) element.showModal();
    if (!needsRotation && element?.open) element.close();
  }, [needsRotation]);

  async function openFullscreen() {
    try {
      await enterBattleFullscreen();
      const orientation = screen.orientation as LockableOrientation | undefined;
      if (!mounted.current || !orientation?.lock) return;
      await orientation.lock('landscape');
      if (mounted.current) hasLock.current = true;
      else orientation.unlock?.();
    } catch { /* Some mobile browsers only support manual rotation. */ }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="landscape-title"
      onCancel={(event) => { if (needsRotation) event.preventDefault(); }}>
      <img src="/icon-192.png" width="64" height="64" alt="" />
      <p className="astra-kicker">Astra Artillery</p>
      <h2 id="landscape-title">Vire a tela para jogar</h2>
      <p>Use o celular ou tablet deitado para abrir os controles da arena.</p>
      <div className={styles.actions}>
        <button type="button" className="astra-button" onClick={openFullscreen}>Tentar tela cheia</button>
        <button type="button" className="astra-button astra-button-light" onClick={onBack}>Voltar</button>
      </div>
    </dialog>
  );
}
