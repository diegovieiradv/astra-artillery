'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import styles from './LandscapeGate.module.css';

function lockLandscape() {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (mode: 'landscape') => Promise<void>;
  };
  return orientation?.lock?.('landscape') ?? Promise.resolve();
}

export function LandscapeGate() {
  const pathname = usePathname();
  const [needsRotation, setNeedsRotation] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = ['/', '/characters', '/map', '/game', '/training', '/sandbox'].includes(pathname);

  useEffect(() => {
    if (!active) return;
    const portrait = matchMedia('(orientation: portrait)');
    const coarse = matchMedia('(pointer: coarse)');
    const noHover = matchMedia('(hover: none)');
    const handheld = () => coarse.matches || (noHover.matches && navigator.maxTouchPoints > 0);
    const refresh = () => setNeedsRotation(handheld() && portrait.matches);
    refresh();
    if (handheld() && matchMedia('(display-mode: standalone)').matches) {
      void lockLandscape().catch(() => { /* The visible rotation hint remains available. */ });
    }
    window.addEventListener('resize', refresh);
    [portrait, coarse, noHover].forEach(query => query.addEventListener('change', refresh));
    return () => {
      window.removeEventListener('resize', refresh);
      [portrait, coarse, noHover].forEach(query => query.removeEventListener('change', refresh));
    };
  }, [active]);

  const visible = active && needsRotation;

  useEffect(() => {
    const element = dialog.current;
    if (visible && element && !element.open) element.showModal();
    if (!visible && element?.open) element.close();
  }, [visible]);

  async function openFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
      await lockLandscape();
    } catch { /* Some mobile browsers only support manual rotation. */ }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="landscape-title"
      onCancel={(event) => { if (visible) event.preventDefault(); }}>
      <img src="/icon-192.png" width="64" height="64" alt="" />
      <p className="astra-kicker">Astra Artillery</p>
      <h2 id="landscape-title">Vire a tela para jogar</h2>
      <p>Use o celular ou tablet deitado. O jogo continua assim que você virar o aparelho.</p>
      <button className="astra-button" onClick={openFullscreen}>Tentar tela cheia</button>
    </dialog>
  );
}
