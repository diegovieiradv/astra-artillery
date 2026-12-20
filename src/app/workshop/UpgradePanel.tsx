'use client';

import { getCampaignUpgradeBonuses } from '@/game/data/campaignRewards';
import { UPGRADE_CATEGORIES, type UpgradeCategory, type TabId } from './constants';
import { WorkshopIcon } from './WorkshopIcon';
import styles from './page.module.css';

interface UpgradePanelProps {
  category: UpgradeCategory;
  currentLevel: number;
  nextCost: number;
  balance: number;
  onUpgrade: (category: UpgradeCategory) => void;
  maxLevel: number;
}

function bonusRows(category: UpgradeCategory, level: number): [string, number, string][] {
  const b = getCampaignUpgradeBonuses({ [category]: { level } });
  switch (category) {
    case 'cannon': return [['Dano do disparo', (b.shotDamage - 1) * 100, '%'], ['Raio de impacto', (b.blastRadius - 1) * 100, '%']];
    case 'armor': return [['Vida máxima', b.maxHp, ' PV'], ['Proteção', (1 - b.damageTaken) * 100, '%']];
    case 'mobility': return [['Alcance por turno', b.moveDistance, ''], ['Velocidade de carga', (b.chargeSpeed - 1) * 100, '%']];
    case 'special': return [['Potência do especial', (b.specialStrength - 1) * 100, '%'], ['Recarga reduzida', b.specialCooldown, b.specialCooldown === 1 ? ' turno' : ' turnos']];
  }
}

export function UpgradePanel({
  category, currentLevel, nextCost, balance, onUpgrade, maxLevel,
}: UpgradePanelProps) {
  const cat = UPGRADE_CATEGORIES[category];
  const maxed = currentLevel >= maxLevel;
  const canBuy = balance >= nextCost && !maxed;
  const bonuses = bonusRows(category, currentLevel);

  return (
    <article className={styles.upgradePanel} data-category={category}>
      <div className={styles.illustration}>
        <span className={styles.serial}>PROJETO Nº {String((Object.keys(UPGRADE_CATEGORIES) as TabId[]).indexOf(category) + 1).padStart(2, '0')}</span>
        <WorkshopIcon kind={category} />
        <span className={styles.illustrationTag}>{cat.tag}</span>
      </div>
      <div className={styles.details}>
        <div className={styles.detailHead}>
          <div><p className={styles.eyebrow}>Melhoria de equipamento</p><h2>{cat.label}</h2></div>
          <span className={styles.levelBadge}>Nível {currentLevel} / {maxLevel}</span>
        </div>
        <p className={styles.description}>{cat.description}</p>
        <div className={styles.notches} aria-hidden="true">
          {Array.from({ length: maxLevel }, (_, index) => (
            <span key={index} data-filled={index < currentLevel} />
          ))}
        </div>
        <p className={styles.statsCaption}>Bônus atuais</p>
        <dl className={styles.statsGrid}>
          {bonuses.map(([label, value, suffix]) => (
            <div key={label}><dt>{label}</dt><dd>{value > 0 && label !== 'Recarga reduzida' ? '+' : ''}{value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}{suffix}</dd></div>
          ))}
        </dl>
        <div className={styles.actions}>
          {!maxed && <p>Próximo nível <strong><WorkshopIcon kind="coin" /> {nextCost.toLocaleString('pt-BR')}</strong></p>}
          <button className={styles.primaryButton} onClick={() => onUpgrade(category)} disabled={!canBuy}>
            {maxed ? 'Nível máximo atingido' : canBuy ? 'Melhorar' : 'Saldo insuficiente'}
          </button>
        </div>
      </div>
    </article>
  );
}
