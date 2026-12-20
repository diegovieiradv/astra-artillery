'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { battleArtPath } from '@/game/characters/battleArt';
import { cardArt } from '@/app/characters/selectionAssets';
import intros from '@/game/presentation/intros.json';
import bosses from '@/game/presentation/bossIntros.json';
import { audioManager } from '@/utils/audio';
import styles from './HeroEntrance.module.css';

interface Speaker { id: string; name: string; artId?: string; }
interface HeroEntranceProps {
  hero: Speaker;
  enemy?: Speaker;
  boss?: Speaker;
  reduceMotion: boolean;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function HeroEntrance({ hero, enemy, boss, reduceMotion }: HeroEntranceProps) {
  const [step, setStep] = useState(0);
  const dialogue = useMemo(() => {
    const player = intros[hero.id as keyof typeof intros];
    if (!player) return [];
    const lines: Array<{ name: string; id: string; artId?: string; voice: string; line: string; color: string; effect: string; side: string }> = [{ name: hero.name, id: hero.id, voice: hero.id, line: player.line,
      color: player.color, effect: player.effect, side: 'hero' }];
    const bossIntro = boss && bosses[boss.id as keyof typeof bosses];
    const rival = enemy && intros[enemy.id as keyof typeof intros];
    if (boss && bossIntro) {
      lines.push({ name: bossIntro.name, id: boss.id, artId: boss.artId, voice: boss.id, line: bossIntro.line,
        color: bossIntro.color, effect: bossIntro.effect, side: 'boss' });
    } else if (enemy && rival) {
      lines.push({ name: enemy.name, id: enemy.id, artId: enemy.artId, voice: `${enemy.id}-rival`, line: rival.rivalLine,
        color: rival.color, effect: rival.effect, side: 'enemy' });
    }
    return lines;
  }, [hero.id, hero.name, enemy?.id, enemy?.name, enemy?.artId, boss?.id, boss?.artId]);

  const active = dialogue[step];
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      const voice = audioManager.playDialogue(active.voice).catch(() => {});
      void Promise.all([wait(2400), Promise.race([voice, wait(4500)])]).then(() => {
        if (!cancelled) setStep((current) => current + 1);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      audioManager.stopDialogue();
    };
  }, [active]);

  if (!active) return null;

  return (
    <aside key={active.voice} className={styles.entrance} data-effect={active.effect} data-side={active.side}
      data-reduce-motion={reduceMotion} style={{ '--hero-accent': active.color } as CSSProperties} role="status">
      <div className={styles.portrait}>
        {active.artId ? <img className={styles.opponentArt} src={`/${battleArtPath(active.artId)}`} alt="" draggable={false} /> : <img {...cardArt(active.id)} draggable={false} />}
      </div>
      <div>
        <p className="astra-kicker">{active.side === 'hero' ? 'Herói' : active.side === 'boss' ? 'Chefe da fase' : 'Adversário'}</p>
        <strong>{active.name}</strong>
        <p className={styles.line}>{active.line}</p>
      </div>
    </aside>
  );
}
