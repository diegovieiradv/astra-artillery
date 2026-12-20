'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { getAllCharacters } from '@/game/characters/registry';
import styles from './page.module.css';

import { PRESETS_KEY, CAMPAIGN_PROJECTILES as PROJECTILE_LABELS, campaignProjectile,
  readCampaignPresets, readActiveCampaignPreset, setActiveCampaignPreset, type CampaignPreset } from '@/game/data/campaignPresets';

const PROJECTILE_OPTIONS = Object.keys(PROJECTILE_LABELS) as (keyof typeof PROJECTILE_LABELS)[];

export default function LoadoutsPage() {
  const characters = getAllCharacters();
  const [loadouts, setLoadouts] = useState<CampaignPreset[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [status, setStatus] = useState('');
  const [mounted, setMounted] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formCharacter, setFormCharacter] = useState('kai');
  const [formProjectile, setFormProjectile] = useState<keyof typeof PROJECTILE_LABELS>('normal');

  useEffect(() => {
    setMounted(true);
    const presets = readCampaignPresets();
    setLoadouts(presets);
    setActiveId(readActiveCampaignPreset(presets)?.id);
  }, []);

  const persist = (presets: CampaignPreset[]) => {
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
      setLoadouts(presets);
      return true;
    } catch {
      setStatus('Não foi possível salvar neste navegador.');
      return false;
    }
  };
  const equip = (preset?: CampaignPreset) => {
    if (!setActiveCampaignPreset(preset)) {
      setStatus('Não foi possível alterar o preset equipado.');
      return;
    }
    setActiveId(preset?.id);
    setStatus(preset ? `${preset.name} equipado na campanha.` : 'Preset desequipado.');
  };

  const handleSave = () => {
    if (!formName.trim()) return;
    const updated = loadouts.filter(l => l.id !== editingId);
    const previous = loadouts.find(l => l.id === editingId);
    const newLoadout: CampaignPreset = {
      id: editingId || `loadout-${Date.now()}`,
      name: formName.trim(),
      characterId: formCharacter,
      projectile: formProjectile,
      equipment: previous?.equipment ?? [],
      createdAt: previous?.createdAt ?? new Date().toISOString(),
    };
    updated.push(newLoadout);
    if (!persist(updated)) return;
    setEditingId(null);
    setFormName('');
    setFormCharacter('kai');
    setFormProjectile('normal');
  };

  const handleEdit = (loadout: CampaignPreset) => {
    setEditingId(loadout.id);
    setFormName(loadout.name);
    setFormCharacter(loadout.characterId);
    setFormProjectile(campaignProjectile(loadout.projectile));
  };

  const handleDelete = (id: string) => {
    const updated = loadouts.filter(l => l.id !== id);
    if (!persist(updated)) return;
    if (id === activeId) equip();
    if (editingId === id) setEditingId(null);
  };

  if (!mounted) return <div className={styles.loading}><div className={styles.spinner} /></div>;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.backBtn} aria-label="Voltar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
            <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </Link>
        <h1 className={styles.title}>PRESET DE EQUIPE</h1>
        <div style={{ width: 40 }} />
      </header>

      <main className={styles.main}>
        <motion.div
          className={styles.formCard}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h2 className={styles.cardTitle}>{editingId ? 'EDITAR PRESET' : 'NOVO PRESET'}</h2>
          <input
            className={styles.input}
            type="text"
            placeholder="Nome do preset"
            aria-label="Nome do preset"
            value={formName}
            onChange={e => setFormName(e.target.value)}
            maxLength={30}
          />
          <div className={styles.charSelect}>
            {characters.map(c => (
              <button
                key={c.id}
                className={`${styles.charBtn} ${formCharacter === c.id ? styles.charBtnActive : ''}`}
                aria-pressed={formCharacter === c.id}
                onClick={() => setFormCharacter(c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className={styles.projSelect}>
            {PROJECTILE_OPTIONS.map(p => (
              <button
                key={p}
                className={`${styles.projBtn} ${formProjectile === p ? styles.projBtnActive : ''}`}
                aria-pressed={formProjectile === p}
                onClick={() => setFormProjectile(p)}
              >
                {PROJECTILE_LABELS[p]}
              </button>
            ))}
          </div>
          <motion.button
            className={styles.saveBtn}
            onClick={handleSave}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {editingId ? 'SALVAR ALTERACOES' : 'CRIAR PRESET'}
          </motion.button>
          {editingId && (
            <button className={styles.cancelBtn} onClick={() => { setEditingId(null); setFormName(''); setFormCharacter('kai'); setFormProjectile('normal'); }}>
              Cancelar
            </button>
          )}
        </motion.div>

        <p className={styles.emptyText}>O preset equipa herói e projétil só na campanha. Cada projétil tem parâmetros próprios de trajetória e impacto. Não altera a Oficina nem os outros modos.</p>
        <p role="status">{status}</p>
        <div className={styles.loadoutList}>
          {loadouts.length === 0 ? (
            <p className={styles.emptyText}>Nenhum preset criado ainda.</p>
          ) : (
            loadouts.map((loadout) => {
              const char = characters.find(c => c.id === loadout.characterId);
              return (
                <div key={loadout.id} className={styles.loadoutItem}>
                  <div className={styles.loadoutInfo}>
                    <span className={styles.loadoutName}>{loadout.name}{activeId === loadout.id && <span> · Equipado</span>}</span>
                    <span className={styles.loadoutChar}>{char?.name || loadout.characterId}</span>
                    <span className={styles.loadoutProj}>{PROJECTILE_LABELS[campaignProjectile(loadout.projectile)]}</span>
                  </div>
                  <div className={styles.loadoutActions}>
                    <button className={styles.editBtn} type="button" onClick={() => equip(activeId === loadout.id ? undefined : loadout)}>
                      {activeId === loadout.id ? 'Desequipar' : 'Equipar'}
                    </button>
                    {activeId === loadout.id && <Link className={styles.editBtn} href="/map">Usar na campanha</Link>}
                    <button className={styles.editBtn} onClick={() => handleEdit(loadout)}>Editar</button>
                    <button className={styles.deleteBtn} onClick={() => handleDelete(loadout.id)}>Excluir</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}
