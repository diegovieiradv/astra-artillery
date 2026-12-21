'use client';

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { warmSelectionArt } from './characters/selectionAssets';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import { OnlineProfile, onlineRequest } from '@/components/game/OnlineProfile';
import { PlayerIdentityForm } from '@/components/game/PlayerIdentityForm';
import { readPlayerIdentity, savePlayerIdentity } from '@/game/online/playerIdentity';
import { usePlayerIdentity } from '@/hooks/usePlayerIdentity';
import { InstallAstra } from '@/components/ui/InstallAstra';
import { useGameStore } from '@/stores/gameStore';
import { audioManager } from '@/utils/audio';
import { useArenaMusic } from '@/hooks/useArenaMusic';
import { useI18n } from '@/hooks/useI18n';
import styles from './page.module.css';

/** Positions (top%, left%) for the twinkling star particles */
const PARTICLE_POSITIONS = [
  { top: '8%', left: '12%', delay: '0s' },
  { top: '15%', left: '78%', delay: '0.8s' },
  { top: '22%', left: '45%', delay: '1.5s' },
  { top: '35%', left: '88%', delay: '0.3s' },
  { top: '12%', left: '55%', delay: '2.1s' },
  { top: '45%', left: '8%', delay: '1.0s' },
  { top: '55%', left: '92%', delay: '0.6s' },
  { top: '65%', left: '20%', delay: '1.8s' },
  { top: '30%', left: '30%', delay: '2.5s' },
  { top: '50%', left: '65%', delay: '0.2s' },
  { top: '18%', left: '95%', delay: '1.2s' },
  { top: '70%', left: '50%', delay: '0.9s' },
  { top: '40%', left: '72%', delay: '2.0s' },
  { top: '25%', left: '5%', delay: '1.4s' },
  { top: '60%', left: '38%', delay: '0.5s' },
];

export default function HomePage() {
  const { settings, selectedCharacterId } = useGameStore();
  const router = useRouter();
  const attempt = useRef(0);
  const inProgress = useRef(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const { t } = useI18n();
  const identity = usePlayerIdentity();
  const [legacyChecked, setLegacyChecked] = useState(false);
  useEffect(() => {
    if (identity !== null || legacyChecked) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => { controller.abort(); setLegacyChecked(true); }, 1500);
    void onlineRequest('identity', {}, controller.signal).then(({ me }) => {
      if (!controller.signal.aborted && me && !readPlayerIdentity()) savePlayerIdentity(me);
    }).catch(() => {}).finally(() => {
      if (!controller.signal.aborted) setLegacyChecked(true);
    });
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [identity, legacyChecked]);

  // Memoize particles to avoid re-renders
  const particles = useMemo(() => PARTICLE_POSITIONS, []);

  useArenaMusic('menu', settings);
  useEffect(() => {
    void audioManager.preloadAll().catch(() => {});
  }, []);

  useEffect(() => () => { attempt.current += 1; }, []);

  async function startGame(event?: MouseEvent<HTMLAnchorElement>) {
    if (event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey) return;
    event?.preventDefault();
    if (!identity || inProgress.current) return;
    inProgress.current = true;
    void audioManager.play('sfx_ui_click', 'ui', { volume: 0.6 }).catch(() => {});
    const current = ++attempt.current;
    setFailed(false);
    setProgress(0);
    setLoading(true);
    if (navigator.onLine) router.prefetch('/characters');
    try {
      await warmSelectionArt(selectedCharacterId, (value) => {
        if (current === attempt.current) setProgress(value);
      });
      // The last real progress update gets time to paint before changing routes.
      await new Promise((resolve) => setTimeout(resolve, settings.reduceMotion ? 35 : 320));
      if (current === attempt.current) {
        if (navigator.onLine) router.push('/characters');
        else window.location.assign('/characters');
      }
    } catch {
      if (current === attempt.current) {
        inProgress.current = false;
        setFailed(true);
      }
    }
  }

  return (
    <div className={`${styles.titleScreen} ${settings.reduceMotion ? styles.reduceMotion : ''}`}>
      {/* Subtle gradient overlay for readability */}
      <div className={styles.overlay} />

      {/* Twinkling star particles */}
      <div className={styles.particles}>
        {particles.map((p, i) => (
          <div
            key={i}
            className={styles.particle}
            style={{ top: p.top, left: p.left, animationDelay: p.delay }}
          />
        ))}
      </div>

      <div className={styles.keyArt} data-cover-frame>
        <div className={styles.coverImage} />
        <main className={styles.main}>
        <h1 className="sr-only">Astra Artillery</h1>
        {identity && <><Link
          href="/characters"
          className={styles.btnPlay}
          onClick={startGame}
          aria-label={t('common.play').toUpperCase()}
        >
          {t('common.play').toUpperCase()}
        </Link>
        <div className={styles.onlineProfile}><OnlineProfile /></div></>}
        </main>
      </div>

      {identity === null && legacyChecked && <div className={styles.firstAccess}>
        <span className={styles.wordmark} aria-hidden="true">ASTRA ARTILLERY</span>
        <PlayerIdentityForm onSave={savePlayerIdentity} />
      </div>}
      {!loading && identity && <InstallAstra />}

      {loading && (
        <IllustratedLoading
          title={failed ? 'Não foi possível carregar os heróis' : 'Carregando heróis'}
          progress={progress}
          error={failed}
          reduceMotion={settings.reduceMotion}
          onRetry={() => startGame()}
        />
      )}

      {/* Discreet footer */}
      <footer className={styles.footer}>
        <p>{t('home.version')}</p>
      </footer>
    </div>
  );
}
