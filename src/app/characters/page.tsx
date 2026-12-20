'use client';

import { readActiveCampaignPreset, setActiveCampaignPreset, type CampaignPreset } from '@/game/data/campaignPresets';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/stores/gameStore';
import { getAllCharacters } from '@/game/characters/registry';
import { CHARACTER_ROLES } from '@/types/character';
import { cardArt, heroArt, HERO_ORDER, warmMapArt } from './selectionAssets';
import { IllustratedLoading } from '@/components/loading/IllustratedLoading';
import { audioManager } from '@/utils/audio';
import styles from './page.module.css';

const registry = getAllCharacters();
const characters = HERO_ORDER.flatMap((id) => registry.filter((character) => character.id === id));
const ATTRIBUTES = [
  ['health', 'Vida'],
  ['attack', 'Ataque'],
  ['defense', 'Defesa'],
  ['mobility', 'Mobilidade'],
] as const;

export default function CharactersPage() {
  const router = useRouter();
  const savedId = useGameStore((state) => state.selectedCharacterId);
  const selectCharacter = useGameStore((state) => state.selectCharacter);
  const reduceMotion = useGameStore((state) => state.settings.reduceMotion);
  const [activePreset, setActivePreset] = useState<CampaignPreset>();
  const [selectedId, setSelectedId] = useState<string | null>(savedId);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [mapPercent, setMapPercent] = useState(0);
  const mapAttempt = useRef(0);

  useEffect(() => {
    const preset = readActiveCampaignPreset();
    setActivePreset(preset);
    setSelectedId(preset?.characterId ?? savedId);
  }, [savedId]);
  useEffect(() => () => { mapAttempt.current += 1; }, []);

  const selected = characters.find((character) => character.id === selectedId) ?? characters[0];

  async function openMap() {
    const current = ++mapAttempt.current;
    void audioManager.play('sfx_ui_click', 'ui', { volume: 0.6 }).catch(() => {});
    setMapError(false);
    setMapPercent(0);
    setMapLoading(true);
    if (navigator.onLine) router.prefetch('/map');
    try {
      await warmMapArt((value) => {
        if (current === mapAttempt.current) setMapPercent(value);
      });
      await new Promise((resolve) => setTimeout(resolve, reduceMotion ? 35 : 320));
      if (current === mapAttempt.current) {
        const preset = readActiveCampaignPreset();
        if (preset?.characterId !== selected.id) {
          if (preset && !setActiveCampaignPreset()) {
            setMapError(true);
            return;
          }
          selectCharacter(selected.id);
        }
        if (navigator.onLine) router.push('/map');
        else window.location.assign('/map');
      }
    } catch {
      if (current === mapAttempt.current) setMapError(true);
    }
  }

  function navigateOptions(event: KeyboardEvent<HTMLDivElement>) {
    const current = characters.findIndex(({ id }) => id === selected.id);
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown': next = (current + 1) % characters.length; break;
      case 'ArrowLeft':
      case 'ArrowUp': next = (current + characters.length - 1) % characters.length; break;
      case 'Home': next = 0; break;
      case 'End': next = characters.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setSelectedId(characters[next].id);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')[next]?.focus();
  }

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.header}>
          <Link href="/" className="astra-button astra-button-light" aria-label="Voltar">← Início</Link>
          <div>
            <p className="astra-kicker">Astra Artillery · Etapa 01</p>
            <h1>Escolha seu herói</h1>
          </div>
        </header>

        <div className={styles.layout}>
          <section className={styles.roster} aria-labelledby="heroes-heading">
            <h2 id="heroes-heading">Heróis de Astra</h2>
            <p>Toque em um card para ver o herói e seus atributos.</p>
            <div className={styles.cards} role="listbox" aria-label="Selecionar personagem" onKeyDown={navigateOptions}>
              {characters.map(({ id, name, specialAbility }) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={selected.id === id}
                  aria-label={`Personagem ${name}`}
                  aria-description={specialAbility.name}
                  title={`${name} · ${specialAbility.name}`}
                  tabIndex={selected.id === id ? 0 : -1}
                  key={id}
                  className={styles.card}
                  onClick={() => setSelectedId(id)}
                >
                  <img {...cardArt(id)} draggable={false} />
                  {/* Kai's original art does not include the name and ability badge. */}
                  {id === 'kai' && (
                    <span className={styles.kaiCaption} aria-hidden="true">
                      <strong>{name}</strong>
                      <span>{specialAbility.name}</span>
                    </span>
                  )}
                  {selected.id === id && <span className={styles.tick} aria-hidden="true">✓</span>}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.preview} aria-labelledby="hero-name" data-character={selected.id}>
            <div className={styles.art}>
              <img
                key={selected.id}
                {...heroArt(selected.id, `Ilustração de ${selected.name}`)}
                draggable={false}
              />
            </div>
            <div className={styles.details}>
              <div aria-live="polite">
                <p className="astra-kicker">{CHARACTER_ROLES[selected.role].label}</p>
                <h2 id="hero-name">{selected.name}</h2>
                <dl className={styles.attributes}>
                  {ATTRIBUTES.map(([key, label]) => (
                    <div key={key}><dt>{label}</dt><dd>{selected.stats[key]}</dd></div>
                  ))}
                </dl>
                <p className={styles.ability}><strong>{selected.specialAbility.name}</strong>{selected.specialAbility.description}</p>
                {activePreset && <p className={styles.ability} id="campaign-preset-choice">
                  {selected.id === activePreset.characterId ? `Preset equipado: ${activePreset.name}.`
                    : 'Confirmar outro herói desequipa o preset da campanha.'}
                </p>}
              </div>
              <button
                type="button"
                className="astra-button"
                aria-label="Confirmar herói"
                aria-describedby={activePreset ? "campaign-preset-choice" : undefined}
                disabled={mapLoading}
                onClick={openMap}
              >
                Ir para o mapa →
              </button>
            </div>
          </section>
        </div>
      </div>
      {mapLoading && (
        <IllustratedLoading title={mapError ? 'Não foi possível carregar o mapa' : 'Carregando o mapa'}
          progress={mapPercent} error={mapError} onRetry={openMap} reduceMotion={reduceMotion} />
      )}
    </main>
  );
}
