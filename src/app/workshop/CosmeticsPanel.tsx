'use client';

import { getChallengeForCosmetic } from '@/game/data/campaignChallenges';
import { COSMETIC_SLOTS, COSMETICS_DATA } from './constants';
import { WorkshopIcon, CosmeticMark } from './WorkshopIcon';
import styles from './page.module.css';

interface CosmeticsPanelProps {
  balance: number;
  onCosmeticClick: (id: string) => void;
  isUnlocked: (id: string) => boolean;
  isEquipped: (id: string) => boolean;
}

const rarityLabel: Record<string, string> = { common: 'Comum', rare: 'Raro', epic: 'Épico', legendary: 'Lendário' } as const;

export function CosmeticsPanel({ balance, onCosmeticClick, isUnlocked, isEquipped }: CosmeticsPanelProps) {
  return (
    <article className={styles.cosmeticsPanel}>
      <p className={styles.eyebrow}>Coleção da oficina</p>
      <h2>Cosméticos</h2>
      <p className={styles.description}>Mudam o visual, sem alterar os atributos de combate.</p>
      {COSMETIC_SLOTS.map((slot) => {
        const items = COSMETICS_DATA.filter((item) => item.slot === slot.id);
        if (!items.length) return null;
        return (
          <section key={slot.id} className={styles.cosmeticSlot}>
            <h3>{slot.id === 'skin' ? 'Trajes' : slot.label}</h3>
            <div className={styles.cosmeticGrid}>
              {items.map((item) => {
                const owned = isUnlocked(item.id);
                const equipped = isEquipped(item.id);
                const challenge = getChallengeForCosmetic(item.id);
                const canBuy = !challenge && balance >= item.cost;
                return (
                  <button key={item.id} className={styles.cosmeticCard} data-rarity={item.rarity}
                    aria-pressed={equipped} disabled={!owned && !canBuy}
                    onClick={() => onCosmeticClick(item.id)}>
                    <span className={styles.cosmeticPreview} aria-hidden="true"><CosmeticMark id={item.id} slot={item.slot} /></span>
                    <strong>{item.name}</strong>
                    <small>{rarityLabel[item.rarity] ?? item.rarity}</small>
                    <span className={styles.cosmeticAction}>
                      {equipped ? 'Equipado · Remover' : owned ? 'Equipar' : challenge ? `Meta: ${challenge.title}` : item.cost === 0 ? 'Grátis' : (
                        <><WorkshopIcon kind="coin" /> {item.cost.toLocaleString('pt-BR')}{!canBuy && ' · Sem saldo'}</>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </article>
  );
}
