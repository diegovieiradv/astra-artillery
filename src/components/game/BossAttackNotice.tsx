import type { BossTelegraphSnapshot } from '@/game/data/bossTelegraphs';
import styles from './BossAttackNotice.module.css';

export function BossAttackNotice({ attack }: { attack: NonNullable<BossTelegraphSnapshot> }) {
  return (
    <aside className={styles.notice} aria-label="Golpe do chefe" data-state={attack.state}>
      <div role="status" aria-atomic="true">
        <strong>{attack.state === 'warning' ? '⚠ ' : ''}{attack.name}</strong>
        {attack.state === 'warning'
          ? <><span className={styles.when}>No próximo turno do chefe</span><p>{attack.counter}</p></>
          : <p>{attack.state === 'dodged' ? 'Você escapou da zona de impacto.'
            : attack.damage > 0 ? `Você foi atingido: −${attack.damage} PV.` : 'Você bloqueou todo o dano.'}</p>}
      </div>
    </aside>
  );
}
