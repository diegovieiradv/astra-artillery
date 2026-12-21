'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { MAX_CAMPAIGN_UPGRADE } from '@/game/data/campaignRewards';
import { useGameStore } from '@/stores/gameStore';
import { UpgradePanel } from './UpgradePanel';
import { CosmeticsPanel } from './CosmeticsPanel';
import { getChallengeForCosmetic } from '@/game/data/campaignChallenges';
import { COSMETICS_DATA, UPGRADE_CATEGORIES, type TabId, type UpgradeCategory } from './constants';
import { WorkshopIcon } from './WorkshopIcon';
import styles from './page.module.css';

const MAX_LEVEL = MAX_CAMPAIGN_UPGRADE;
const TABS: { id: TabId; label: string }[] = [
  ...Object.entries(UPGRADE_CATEGORIES).map(([id, { label }]) => ({ id: id as UpgradeCategory, label })),
  { id: 'cosmetics', label: 'Cosméticos' },
];

type Purchase =
  | { kind: 'upgrade'; id: UpgradeCategory; cost: number; label: string; level: number }
  | { kind: 'cosmetic'; id: string; cost: number; label: string };

export default function WorkshopPage() {
  const store = useGameStore();
  const [activeTab, setActiveTab] = useState<TabId>('cannon');
  const [mounted, setMounted] = useState(false);
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (purchase && !dialog.current?.open) dialog.current?.showModal();
    if (!purchase && dialog.current?.open) dialog.current.close();
  }, [purchase]);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 3200);
    return () => clearTimeout(timer);
  }, [feedback]);

  function changeTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % TABS.length :
      event.key === 'ArrowLeft' ? (index + TABS.length - 1) % TABS.length :
      event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : -1;
    if (next < 0) return;
    event.preventDefault();
    setActiveTab(TABS[next].id);
    document.getElementById(`tab-${TABS[next].id}`)?.focus();
  }

  const report = (message: string, error = false) => setFeedback({ message, error });

  function requestUpgrade(id: UpgradeCategory) {
    const level = store.getUpgradeLevel(id);
    const cost = store.getUpgradeCost(id);
    if (level >= MAX_LEVEL || !store.canAfford(cost)) return;
    setPurchase({ kind: 'upgrade', id, level, cost, label: `${UPGRADE_CATEGORIES[id].label} · Nível ${level + 1}` });
  }

  function handleCosmeticClick(id: string) {
    const item = COSMETICS_DATA.find((cosmetic) => cosmetic.id === id);
    if (!item || (getChallengeForCosmetic(id) && !store.isCosmeticUnlocked(id))) return;
    if (store.isCosmeticEquipped(id)) {
      store.unequipCosmetic(item.slot);
      report(`${item.name} removido.`);
    } else if (store.isCosmeticUnlocked(id) || item.cost === 0) {
      if (!store.isCosmeticUnlocked(id)) store.unlockCosmetic(id);
      store.equipCosmetic(item.slot, id);
      report(`${item.name} equipado.`);
    } else if (store.canAfford(item.cost)) {
      setPurchase({ kind: 'cosmetic', id, cost: item.cost, label: item.name });
    }
  }

  function confirmPurchase() {
    if (!purchase) return;
    const live = useGameStore.getState();
    setPurchase(null);
    if (!live.canAfford(purchase.cost)) {
      report('Saldo insuficiente.', true);
      return;
    }
    if (purchase.kind === 'upgrade') {
      if (live.getUpgradeLevel(purchase.id) !== purchase.level ||
          live.getUpgradeCost(purchase.id) !== purchase.cost || purchase.level >= MAX_LEVEL) {
        report('O nível foi atualizado. Confira o novo preço.', true);
        return;
      }
      const upgrade = {
        cannon: live.upgradeCannon, armor: live.upgradeArmor,
        mobility: live.upgradeMobility, special: live.upgradeSpecial,
      }[purchase.id];
      if (upgrade()) report(`${purchase.label} adquirido!`);
      else report('Não foi possível aplicar a melhoria.', true);
      return;
    }
    const item = COSMETICS_DATA.find((value) => value.id === purchase.id);
    if (!item || getChallengeForCosmetic(item.id)) return;
    if (!live.isCosmeticUnlocked(item.id)) {
      if (!live.spendCurrency(item.cost)) {
        report('Saldo insuficiente.', true);
        return;
      }
      live.unlockCosmetic(item.id);
    }
    live.equipCosmetic(item.slot, item.id);
    report(`${item.name} equipado!`);
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Voltar
        </Link>
        <div className={styles.brand}>
          <p>Astra Artillery</p>
          <h1>Oficina</h1>
        </div>
        <div className={styles.balance} aria-label={mounted ? `Saldo: ${store.currency} Astra Credits` : 'Carregando saldo'}>
          <WorkshopIcon kind="coin" />
          <span><small>Astra Credits</small><strong>{mounted ? store.currency.toLocaleString('pt-BR') : '…'}</strong></span>
        </div>
      </header>

      <main className={styles.main}>
        {!mounted ? <p role="status" className={styles.loading}>Carregando oficina…</p> : <>
          <div className={styles.tabs} role="tablist" aria-label="Categorias da oficina">
            {TABS.map(({ id, label }, index) => (
              <button key={id} id={`tab-${id}`} className={styles.tab} role="tab"
                aria-selected={activeTab === id} aria-controls={`panel-${id}`}
                tabIndex={activeTab === id ? 0 : -1} onClick={() => setActiveTab(id)}
                onKeyDown={(event) => changeTab(event, index)}>
                <WorkshopIcon kind={id} /><span>{label}</span>
              </button>
            ))}
          </div>
          {TABS.map(({ id }) => (
            <section key={id} hidden={activeTab !== id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`}>
              {activeTab === id && (id === 'cosmetics' ? (
                <CosmeticsPanel balance={store.currency} onCosmeticClick={handleCosmeticClick}
                  isUnlocked={store.isCosmeticUnlocked} isEquipped={store.isCosmeticEquipped} />
              ) : (
                <UpgradePanel category={id} balance={store.currency} currentLevel={store.getUpgradeLevel(id)}
                  nextCost={store.getUpgradeCost(id)}
                  onUpgrade={requestUpgrade} maxLevel={MAX_LEVEL} />
              ))}
            </section>
          ))}
          <p className={styles.note}>Ganhe Astra Credits na campanha para investir na sua oficina.</p>
        </>}
      </main>
      <div role="status" className={styles.announcer}>
        {feedback && <p className={styles.feedback} data-error={feedback.error}>{feedback.message}</p>}
      </div>
      <dialog className={styles.dialog} ref={dialog} aria-labelledby="purchase-title"
        onCancel={() => setPurchase(null)} onClose={() => setPurchase(null)}>
        {purchase && <>
          <p className={styles.eyebrow}>Balcão da oficina</p>
          <h2 id="purchase-title">Confirmar compra</h2>
          <p>{purchase.label}</p>
          <strong className={styles.price}><WorkshopIcon kind="coin" /> {purchase.cost.toLocaleString('pt-BR')} Astra Credits</strong>
          <div className={styles.dialogActions}>
            <button className={styles.secondaryButton} autoFocus onClick={() => setPurchase(null)}>Cancelar</button>
            <button className={styles.primaryButton} onClick={confirmPurchase}>Comprar</button>
          </div>
        </>}
      </dialog>
    </div>
  );
}
