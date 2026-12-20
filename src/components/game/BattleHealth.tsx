import type { BattleHealthSnapshot } from '@/types/battle';
import styles from './BattleHealth.module.css';

export function BattleHealth({ health }: { health: BattleHealthSnapshot }) {
  return (
    <section className={styles.hud} aria-label="Vida na batalha">
      {[health.player, health.rival].map((fighter, index) => {
        const percent = fighter.max > 0 ? Math.max(0, Math.min(1, fighter.hp / fighter.max)) : 0;
        return (
          <div className={styles.badge} data-rival={index === 1} data-low={percent <= .25} key={index}>
            <div className={styles.name}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
                <path d="M12 21 3.9 13.4C.3 9.8 3.1 4 7.6 4c2 0 3.4 1 4.4 2.2C13 5 14.4 4 16.4 4c4.5 0 7.3 5.8 3.7 9.4Z"
                  fill="#e96769" stroke="#5b334a" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M5.5 8.4c.4-.8 1.1-1.2 2-1.2" fill="none" stroke="#fff0c8" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <strong title={fighter.name}>{fighter.name}</strong>
              <span aria-hidden="true">{fighter.hp}/{fighter.max}</span>
            </div>
            <div className={styles.track} role="progressbar" aria-label={index ? `Vida do rival: ${fighter.name}` : `Sua vida: ${fighter.name}`}
              aria-valuemin={0} aria-valuemax={fighter.max} aria-valuenow={fighter.hp}>
              <div className={styles.fill} style={{ width: `${percent * 100}%` }} />
            </div>
          </div>
        );
      })}
    </section>
  );
}
