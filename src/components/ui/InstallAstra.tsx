'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './InstallAstra.module.css';

interface InstallPrompt extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallAstra() {
  const pending = useRef<InstallPrompt | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [installed, setInstalled] = useState(false);
  const [appleMobile, setAppleMobile] = useState(false);

  useEffect(() => {
    const standalone = () => window.matchMedia('(display-mode: standalone)').matches
      || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    setInstalled(standalone());
    setAppleMobile(/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (/Mac/i.test(navigator.platform) && navigator.maxTouchPoints > 1));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      pending.current = event as InstallPrompt;
    };
    const onInstalled = () => {
      pending.current = null;
      setInstalled(true);
      dialog.current?.close();
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function install() {
    const prompt = pending.current;
    if (!prompt) {
      dialog.current?.showModal();
      return;
    }
    pending.current = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
    } catch {
      dialog.current?.showModal();
    }
  }

  if (installed) return null;

  return (
    <>
      <button type="button" ref={trigger} className={styles.install} onClick={install}>
        <img src="/icon-192.png" width="32" height="32" alt="" />
        <span>Instalar jogo</span>
      </button>
      <dialog className={styles.dialog} ref={dialog} aria-labelledby="install-title" onClose={() => trigger.current?.focus()}>
        <img src="/icon-192.png" width="64" height="64" alt="Ícone do Astra Artillery" />
        <h2 id="install-title">Instale o Astra Artillery</h2>
        <p>{appleMobile
          ? 'Abra o menu Compartilhar do navegador e toque em Adicionar à Tela de Início.'
          : 'Abra o menu do navegador e procure Instalar app ou Adicionar à tela inicial. Se a opção não aparecer, você pode jogar normalmente aqui.'}</p>
        <form method="dialog"><button className="astra-button">Entendi</button></form>
      </dialog>
    </>
  );
}
