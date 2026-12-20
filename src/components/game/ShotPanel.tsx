import type { CSSProperties } from 'react';
import { formatWind, type ShotHudSnapshot } from '@/game/presentation/shotHud';
import styles from './ShotPanel.module.css';

export function ShotPanel({ shot }: { shot: ShotHudSnapshot }) {
  const wind = formatWind(shot.wind);
  return <section className={styles.panel} aria-label="Painel de disparo">
    <header className={styles.header}><strong>Mira</strong><span>Turno {shot.turn} · {shot.side === 'player' ? 'Você' : 'Rival'}</span></header>
    <dl className={styles.fields}>
      <div><dt>Força</dt><dd data-testid="shot-power">{shot.power}%</dd></div>
      <div><dt>Ângulo</dt><dd data-testid="shot-angle">{shot.angle}°</dd></div>
      <div><dt>Vento</dt><dd aria-label={`${wind.value}, ${wind.direction}`}><span aria-hidden="true">{wind.glyph} {wind.value}</span></dd></div>
    </dl>
    <div className={styles.track} aria-hidden="true" style={{ '--shot-power': `${shot.power}%`, '--last-power': `${shot.lastPower ?? 0}%` } as CSSProperties}>
      <span className={styles.fill} />
      {shot.lastPower !== null && <span className={styles.marker} />}
    </div>
    <p className={styles.previous}>Disparo anterior: <strong data-testid="last-shot-power">{shot.lastPower === null ? '—' : `${shot.lastPower}%`}</strong></p>
  </section>;
}
