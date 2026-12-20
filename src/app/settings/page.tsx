'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/stores/gameStore';
import { importSave } from '@/utils/storage';
import { audioManager } from '@/utils/audio';
import { useI18n } from '@/hooks/useI18n';
import { GraphicsQuality, resolveQuality, getQualityLabel, QUALITY_OPTIONS } from '@/utils/graphicsQuality';
import styles from './page.module.css';

export default function SettingsPage() {
  const { settings, updateSettings } = useGameStore();
  const [mounted, setMounted] = useState(false);
  const { t } = useI18n();
  const [dataAction, setDataAction] = useState<'export' | 'import' | 'clear' | 'reset' | null>(null);
  const [saveText, setSaveText] = useState('');
  const [dataError, setDataError] = useState('');
  const [notice, setNotice] = useState('');
  const dataDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (dataAction && !dataDialog.current?.open) dataDialog.current?.showModal();
    else if (!dataAction && dataDialog.current?.open) dataDialog.current.close();
  }, [dataAction]);

  const openData = (action: 'export' | 'import' | 'clear' | 'reset') => {
    setDataError('');
    setSaveText('');
    setNotice('');
    setDataAction(action);
  };

  const exportData = async () => {
    const saved = localStorage.getItem('astra-artillery-save');
    if (!saved) {
      setNotice(t('settings.noSaveFound'));
      return;
    }
    setNotice('');
    try {
      await navigator.clipboard.writeText(saved);
      setNotice(t('settings.exportSuccess'));
    } catch {
      // Browsers can deny clipboard access; retain a manual copy option.
      openData('export');
      setSaveText(saved);
    }
  };

  const confirmData = () => {
    if (dataAction === 'import') {
      const result = importSave(saveText.trim());
      if (!result.success) {
        setDataError('O texto não é um save válido. Confira se copiou o JSON inteiro.');
        return;
      }
      window.location.reload();
    } else if (dataAction === 'clear') {
      localStorage.removeItem('astra-artillery-save');
      window.location.reload();
    } else if (dataAction === 'reset') {
      useGameStore.getState().resetProgress();
      setDataAction(null);
      setNotice('Progresso restaurado para o início.');
    }
  };

  useEffect(() => { setMounted(true); }, []);

  const handleChange = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    updateSettings({ [key]: value });

    if (key === 'musicVolume' && typeof value === 'number') {
      audioManager.setVolume('music', value);
    } else if (key === 'sfxVolume' && typeof value === 'number') {
      audioManager.setVolume('sfx', value);
    } else if (key === 'musicEnabled' && typeof value === 'boolean') {
      audioManager.setEnabled('music', value);
    } else if (key === 'sfxEnabled' && typeof value === 'boolean') {
      audioManager.setEnabled('sfx', value);
    }
  };

  if (!mounted) {
    return (
      <div className={styles.page}>
        <div className={styles.loading} role="status"><div className={styles.spinner} />Carregando configurações…</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </Link>
        <h1 className={styles.title}>Configurações</h1>
      </header>

      <main className={styles.main}>
        <section className={styles.section} aria-labelledby="audio-heading">
          <h2 id="audio-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Áudio
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Música</span>
              <span className={styles.settingDesc}>Música de fundo do jogo</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.musicEnabled}
                onChange={(e) => handleChange('musicEnabled', e.target.checked)}
                aria-label="Ativar música"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Volume da Música</span>
              <span className={styles.settingDesc}>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={settings.musicVolume}
              onChange={(e) => handleChange('musicVolume', parseFloat(e.target.value))}
              className={styles.slider}
              disabled={!settings.musicEnabled}
              aria-label="Volume da música"
            />
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Efeitos Sonoros</span>
              <span className={styles.settingDesc}>Sons de tiros, explosões, interface</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.sfxEnabled}
                onChange={(e) => handleChange('sfxEnabled', e.target.checked)}
                aria-label="Ativar efeitos sonoros"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Volume dos Efeitos</span>
              <span className={styles.settingDesc}>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={settings.sfxVolume}
              onChange={(e) => handleChange('sfxVolume', parseFloat(e.target.value))}
              className={styles.slider}
              disabled={!settings.sfxEnabled}
              aria-label="Volume dos efeitos sonoros"
            />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="gameplay-heading">
          <h2 id="gameplay-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M6 3v14M14 3v14" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Jogabilidade
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Reduzir Animações</span>
              <span className={styles.settingDesc}>Desativa transições e efeitos visuais</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.reduceMotion}
                onChange={(e) => handleChange('reduceMotion', e.target.checked)}
                aria-label="Reduzir animações"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Mostrar Números de Dano</span>
              <span className={styles.settingDesc}>Exibe valores de dano durante a batalha</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.showDamageNumbers}
                onChange={(e) => handleChange('showDamageNumbers', e.target.checked)}
                aria-label="Mostrar números de dano"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Vibração (Mobile)</span>
              <span className={styles.settingDesc}>Feedback tátil em dispositivos móveis</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.vibrationEnabled}
                onChange={(e) => handleChange('vibrationEnabled', e.target.checked)}
                aria-label="Ativar vibração"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="effects-heading">
          <h2 id="effects-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Efeitos Visuais
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Tremor da câmera</span>
              <span className={styles.settingDesc}>Vibração da câmera em explosões</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.screenShake ?? true}
                onChange={(e) => handleChange('screenShake' as any, e.target.checked)}
                aria-label="Ativar tremor da câmera"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Clarões na tela</span>
              <span className={styles.settingDesc}>Flash de tela em eventos críticos</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.screenFlash ?? true}
                onChange={(e) => handleChange('screenFlash' as any, e.target.checked)}
                aria-label="Ativar clarões na tela"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Partículas</span>
              <span className={styles.settingDesc}>Efeitos de partículas no jogo</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.particles ?? true}
                onChange={(e) => handleChange('particles' as any, e.target.checked)}
                aria-label="Ativar partículas"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="accessibility-heading">
          <h2 id="accessibility-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="4" r="2" />
              <path d="M12 8v8M8 12l4 4 4-4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Acessibilidade
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Alto Contraste</span>
              <span className={styles.settingDesc}>Aumenta contraste para melhor visibilidade</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.highContrast ?? false}
                onChange={(e) => handleChange('highContrast' as any, e.target.checked)}
                aria-label="Ativar alto contraste"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Texto Grande</span>
              <span className={styles.settingDesc}>Aumenta o tamanho do texto</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.largeText ?? false}
                onChange={(e) => handleChange('largeText' as any, e.target.checked)}
                aria-label="Ativar texto grande"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Leitor de Tela</span>
              <span className={styles.settingDesc}>Anuncia eventos para leitores de tela</span>
            </div>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={settings.screenReader ?? false}
                onChange={(e) => handleChange('screenReader' as any, e.target.checked)}
                aria-label="Ativar leitor de tela"
              />
              <span className={styles.toggleSlider} />
            </label>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="graphics-heading">
          <h2 id="graphics-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <path d="M8 21h8M12 17v4" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            {t('settings.graphics')}
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>{t('settings.graphicsQuality')}</span>
              <span className={styles.settingDesc}>{t('settings.graphicsQualityDesc')}</span>
            </div>
            <select
              className={styles.select}
              value={settings.graphicsQuality ?? 'auto'}
              onChange={(e) => {
                const quality = e.target.value as GraphicsQuality;
                const profile = resolveQuality(quality);
                updateSettings({
                  graphicsQuality: quality,
                  particles: profile.particles,
                  screenShake: profile.screenShake,
                  screenFlash: profile.screenFlash,
                  reduceMotion: profile.reduceMotion,
                });
              }}
              aria-label={t('settings.graphicsQuality')}
            >
              {QUALITY_OPTIONS.map((q) => (
                <option key={q} value={q}>{getQualityLabel(q)}</option>
              ))}
            </select>
          </div>

        </section>

        <section className={styles.section} aria-labelledby="data-heading">
          <h2 id="data-heading" className={styles.sectionTitle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 12V7H5V7M14 7v5a2 2 0 0 1-2 2H7m0 0a2 2 0 0 0 0 4h3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            Dados
          </h2>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>{t('settings.exportSave')}</span>
              <span className={styles.settingDesc}>{t('settings.exportSaveDesc')}</span>
            </div>
            <button
              className={styles.actionBtn}
              onClick={exportData}
            >
              {t('common.export')}
            </button>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>{t('settings.importSave')}</span>
              <span className={styles.settingDesc}>{t('settings.importSaveDesc')}</span>
            </div>
            <button
              className={styles.actionBtn}
              onClick={() => openData('import')}
            >
              {t('settings.importSave')}
            </button>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>{t('settings.clearSave')}</span>
              <span className={styles.settingDesc}>Apaga o progresso salvo neste navegador.</span>
            </div>
            <button
              className={styles.dangerBtn}
              onClick={() => openData('clear')}
            >
              Limpar
            </button>
          </div>

          <div className={styles.settingRow}>
            <div className={styles.settingInfo}>
              <span className={styles.settingLabel}>Resetar Progresso</span>
              <span className={styles.settingDesc}>Volta às configurações e ao progresso inicial.</span>
            </div>
            <button
              className={styles.dangerBtn}
              onClick={() => openData('reset')}
            >
              Resetar
            </button>
          </div>
        </section>
      </main>
      <p className={styles.notice} role="status">{notice}</p>
      <dialog className={styles.dialog} ref={dataDialog} aria-labelledby="settings-data-dialog"
        onCancel={() => setDataAction(null)} onClose={() => setDataAction(null)}>
        {dataAction && <>
          <h2 id="settings-data-dialog" className={styles.sectionTitle}>
            {dataAction === 'export' ? 'Copiar save' : dataAction === 'import' ? 'Importar save' :
              dataAction === 'clear' ? 'Limpar save local?' : 'Reiniciar progresso?'}
          </h2>
          {dataAction === 'export' && <label>Selecione e copie o texto abaixo:
            <textarea readOnly value={saveText} onFocus={(event) => event.currentTarget.select()} />
          </label>}
          {dataAction === 'import' && <label>Cole aqui o texto do save exportado:
            <textarea value={saveText} onChange={(event) => { setSaveText(event.target.value); setDataError(''); }} />
          </label>}
          {dataAction === 'clear' && <p>Seu progresso salvo neste navegador será removido.</p>}
          {dataAction === 'reset' && <p>Isso restaura o jogo e suas configurações aos valores iniciais.</p>}
          {dataError && <p className={styles.dialogError} role="alert">{dataError}</p>}
          <div className={styles.dialogActions}>
            <button type="button" autoFocus className={styles.actionBtn} onClick={() => setDataAction(null)}>
              {dataAction === 'export' ? 'Fechar' : 'Cancelar'}
            </button>
            {dataAction !== 'export' && <button type="button" className={styles.dangerBtn} onClick={confirmData}>
              {dataAction === 'import' ? 'Importar' : dataAction === 'clear' ? 'Limpar save' : 'Reiniciar'}
            </button>}
          </div>
        </>}
      </dialog>
    </div>
  );
}
