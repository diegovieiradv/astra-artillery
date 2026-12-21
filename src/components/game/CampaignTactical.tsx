'use client';

import { useEffect, useRef } from 'react';
import { CAMPAIGN_TACTICAL, type CampaignTactical as Tactical, type CampaignTacticalSnapshot } from '@/game/data/campaignTactical';
import styles from './CampaignTactical.module.css';

export function CampaignTacticalPicker({ value, onChange }: { value?: Tactical; onChange: (choice?: Tactical) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} type="button" className={styles.setup} aria-label="Escolher apoio tático"
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <span aria-hidden="true">◈ </span>{value ? CAMPAIGN_TACTICAL[value].name : 'Apoio'}
    </button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="campaign-tactical-title"
      onClose={() => trigger.current?.focus()}>
      <h2 id="campaign-tactical-title">Apoio tático</h2>
      <p>Opcional. Escolha um apoio gratuito com uma carga por batalha.</p>
      <fieldset className={styles.options}>
        <legend>Escolha para a próxima batalha</legend>
        <label><input type="radio" name="campaign-tactical" checked={!value} onChange={() => onChange()} /> <strong>Sem apoio</strong></label>
        {(Object.entries(CAMPAIGN_TACTICAL) as [Tactical, (typeof CAMPAIGN_TACTICAL)[Tactical]][]).map(([id, option]) =>
          <label key={id}>
            <input type="radio" name="campaign-tactical" checked={value === id} onChange={() => onChange(id)} />
            <strong>{option.name}</strong><small>{option.description}</small>
          </label>)}
      </fieldset>
      <form method="dialog"><button type="submit" className="astra-button">Pronto</button></form>
    </dialog>
  </>;
}

export function CampaignTacticalControl({ choice, snapshot, blocked, onUse }: {
  choice: Tactical; snapshot?: CampaignTacticalSnapshot; blocked: boolean; onUse: () => void;
}) {
  const enabled = !!snapshot?.ready && !snapshot.used && !blocked;
  useEffect(() => {
    if (!enabled) return;
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 't' || event.repeat || event.defaultPrevented ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          document.querySelector('dialog:modal') ||
          (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]'))) return;
      event.preventDefault();
      onUse();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [enabled, onUse]);

  const item = CAMPAIGN_TACTICAL[choice];
  return <div className={styles.control}>
    <button type="button" disabled={!enabled} aria-label={`Usar apoio: ${item.name}`} aria-keyshortcuts="T"
      title={item.description} onClick={onUse}
      onKeyDown={event => { if (event.key === ' ') event.stopPropagation(); }}
      onKeyUp={event => { if (event.key === ' ') event.stopPropagation(); }}>
      <span aria-hidden="true">{item.icon}</span> {item.name} <small>{snapshot?.used ? '0/1' : '1/1'}</small>
    </button>
    <span className={styles.feedback} role="status">{snapshot?.message}</span>
  </div>;
}
