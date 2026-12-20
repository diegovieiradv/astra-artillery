import { memo, type CSSProperties } from 'react';
import { getArenaAmbience } from '@/game/presentation/arenaAmbience';
import styles from './ArenaAmbience.module.css';

const cloud = 'M6 63 Q-5 48 18 42 Q29 21 57 32 Q76 1 109 14 Q126 -3 151 15 Q181 13 193 33 Q234 26 248 52 Q273 54 267 67 Q255 80 200 78 H63 Q18 77 6 63Z';
const horizon = 'M0 16 Q90 4 190 18 T440 21 Q510 24 572 12 Q520 42 438 39 Q345 33 254 39 Q86 45 0 16Z';
type Ambience = NonNullable<ReturnType<typeof getArenaAmbience>>;

function Detail({ motif }: { motif: Ambience['motif'] }) {
  switch (motif) {
    case 'birds':
      return <path d="M-18 3Q-9 -9 0 1Q9 -9 18 3M22 1Q28 -5 34 1Q39 -5 45 1" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />;
    case 'leaves':
      return <path d="M-12 1Q-6 -10 13 -4Q10 9 -3 9Q-10 7 -12 1Z" fill="currentColor" />;
    case 'sparkle':
    case 'cinders':
      return <path d="M0 -11Q1 -2 9 0Q1 2 0 10Q-1 2 -9 0Q-1 -2 0 -11Z" fill="currentColor" />;
    case 'sand':
      return <path d="M-21 1Q0 -6 26 1M-10 7Q3 3 15 6" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />;
    case 'snow':
      return <path d="M-5 0H5M0 -5V5M-4 -4L4 4M-4 4L4 -4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />;
    case 'embers':
      return <path d="M0 -9Q9 4 2 7Q-5 10 -4 3Z" fill="currentColor" />;
    case 'ash':
      return <ellipse rx="5" ry="3" fill="currentColor" />;
    case 'wind':
      return <path d="M-45 3Q-24 -5 -7 0T30 -4M-19 12Q-7 8 2 9" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />;
    case 'motes':
      return <><circle r="9" fill="currentColor" opacity=".25" /><circle r="3.4" fill="currentColor" /></>;
  }
}

export const ArenaAmbience = memo(function ArenaAmbience({ arenaId }: { arenaId: string }) {
  const scene = getArenaAmbience(arenaId);
  if (!scene) return null;
  const openSky = scene.sky === 'clouds';
  const aurora = scene.sky === 'aurora';
  const drifting = scene.motif === 'birds' || scene.motif === 'wind' || scene.motif === 'sand';
  const descending = scene.motif === 'snow' || scene.motif === 'ash' || scene.motif === 'leaves';

  return (
    <svg className={styles.layer} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid meet"
      aria-hidden="true" focusable="false" data-testid="arena-ambience" data-motif={scene.motif}
      style={{ color: scene.ink }}>
      {scene.sky !== 'none' && [0, 1].map((index) => {
        const seconds = (openSky ? 78 : 65) * scene.pace + index * 17;
        const y = (openSky ? 165 : aurora ? 190 : 315) + index * 102 + (scene.seed * 19 % 45);
        return (
          <g key={index} transform={`translate(0 ${y})`} fill={scene.skyInk}
            opacity={openSky ? .49 - index * .13 : aurora ? .23 : .25}>
            <g className={aurora ? styles.ribbon : styles.sky}
              style={{ '--tempo': `${seconds}s`, '--phase': `-${seconds * (.28 + index * .37)}s`,
                '--from': openSky ? '-380px' : '-950px' } as CSSProperties}>
              <path d={openSky ? cloud : horizon}
                transform={`scale(${openSky ? .92 + index * .32 : 1.55}, ${aurora ? 2.3 : 1})`} />
            </g>
          </g>
        );
      })}
      {Array.from({ length: scene.density }, (_, index) => {
        const x = 75 + ((scene.seed * 71 + index * 293) % 1700);
        const y = (scene.motif === 'birds' ? 190 : 236) + ((scene.seed * 47 + index * 131) % (scene.motif === 'birds' ? 185 : 385));
        const seconds = (drifting ? 16 + index * 1.7 : 8 + (index % 4) * 1.9) * scene.pace;
        const dx = drifting ? 250 : descending ? 73 : 35;
        const dy = descending ? 185 : drifting ? -24 : -100;
        const peak = drifting || scene.motif === 'snow' ? .63 : .73;
        return (
          <g key={index} transform={`translate(${x} ${y}) scale(${.75 + ((scene.seed + index) % 5) * .13})`}>
            <g className={styles.detail}
              style={{ '--tempo': `${seconds}s`, '--phase': `-${seconds * ((scene.seed + index * 3) % 11) / 11}s`,
                '--drift-x': `${dx}px`, '--drift-y': `${dy}px`, '--peak': peak,
              } as CSSProperties}>
              <Detail motif={scene.motif} />
            </g>
          </g>
        );
      })}
    </svg>
  );
});
