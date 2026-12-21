import type { TabId } from './constants';

export function WorkshopIcon({ kind }: { kind: TabId | 'coin' }) {
  return (
    <svg viewBox="0 0 120 100" fill="none" aria-hidden="true" focusable="false">
      {kind !== 'coin' && (
        <g stroke="#ffdfa1" strokeWidth="2.3" strokeLinecap="round">
          <path d="M9 29h11m-5-6v12M100 72h11m-5-5v10M84 12h6m-3-3v6" />
          <ellipse cx="61" cy="88" rx="42" ry="6" fill="#24172a" stroke="none" opacity=".45" />
        </g>
      )}
      <g stroke="#291d27" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'cannon' && <>
          <path d="M24 66 67 47l15 23-44 14z" fill="#a05844" />
          <path d="M22 42 86 20l14 34-67 20q-19-3-11-32Z" fill="#625773" />
          <path d="m26 44 59-20 3 8-65 22z" fill="#c5a7b4" stroke="none" />
          <path d="m46 34 10-3 13 27-11 5z" fill="#f1b960" />
          <ellipse cx="91" cy="37" rx="13" ry="19" transform="rotate(-21 91 37)" fill="#e29a4a" />
          <ellipse cx="94" cy="36" rx="6" ry="11" transform="rotate(-21 94 36)" fill="#2c2035" strokeWidth="2.5" />
          <circle cx="52" cy="76" r="14" fill="#d48453" /><circle cx="52" cy="76" r="5" fill="#ffc96b" />
        </>}
        {kind === 'armor' && <>
          <path d="M60 14 92 29l-3 24Q85 73 60 87 35 73 31 53l-3-24z" fill="#d49657" />
          <path d="m60 24 22 10-2 19Q76 69 60 76q-16-7-20-23l-2-19Z" fill="#5d9a91" />
          <path d="M60 25v50q-16-7-20-23l-2-18z" fill="#9ed3b4" stroke="none" />
          <path d="m60 32 5 12 13 4-13 6-5 12-5-12-13-6 13-4Z" fill="#ffe58c" strokeWidth="3" />
        </>}
        {kind === 'mobility' && <>
          <path d="M47 22h34l-5 27 22 11 1 19q-35 12-69 1l-1-15 16-13Z" fill="#557697" />
          <path d="M48 23h33l-3 11H47zM45 45l33 6-3 9-33-7z" fill="#efb35c" />
          <path d="m77 60 22 4 1 15q-40 11-69 1l-2-10q22 5 48-10Z" fill="#875046" />
          <path d="M45 38Q30 34 23 20l-2 18-7-3q5 17 24 23z" fill="#f5dfac" />
          <path d="m48 71 8-1m9-1 7-2" stroke="#f8c674" strokeWidth="3" />
        </>}
        {kind === 'special' && <>
          <path d="M51 71 39 48l21-34 19 10 10 27-19 22z" fill="#af78d3" />
          <path d="m60 14 7 35-16 22-12-23z" fill="#e7bdeb" />
          <path d="m67 49 22 2-19 22-19-2z" fill="#805694" />
          <path d="m39 48 28 1 12-25" />
          <path d="m32 63 14 4 17 13 16-12 14-4-6 18-23 10-25-10z" fill="#ecb35a" />
          <path d="m60 37 4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fff3be" strokeWidth="2.5" />
        </>}
        {kind === 'cosmetics' && <>
          <path d="M24 37q12-7 17-20l18 8 21-8q3 11 16 18L86 81q-25-13-52 2z" fill="#a45670" />
          <path d="m42 19 17 18 20-19-7 34H49z" fill="#fdba67" />
          <path d="m62 50 4 8 10 1-8 6 2 10-9-5-8 5 2-9-8-7 10-2z" fill="#ffe298" strokeWidth="2.5" />
        </>}
        {kind === 'coin' && <>
          <ellipse cx="61" cy="50" rx="34" ry="36" fill="#d08b46" strokeWidth="6" />
          <ellipse cx="56" cy="46" rx="29" ry="32" fill="#ffc86e" strokeWidth="5" /><path d="m56 24 6 14 15 7-15 7-6 15-6-15-15-7 15-7z" fill="#fff0b3" />
        </>}
      </g>
    </svg>
  );
}

const finishColor = {
  default: ['#efc271', '#a06344'],
  frost: ['#a3dbe5', '#608aa7'],
  ice: ['#a3dbe5', '#608aa7'],
  ember: ['#ffc276', '#b74940'],
  fire: ['#ffc276', '#b74940'],
  wind: ['#cae2a8', '#6b9b86'],
  canyon: ['#bdf9e5', '#8861c6'],
  gold: ['#ffe797', '#b98342'],
  void: ['#d0a3e4', '#775184'],
} as const;

export function CosmeticMark({ id, slot }: { id: string; slot: string }) {
  const finish = id.split('_')[1] as keyof typeof finishColor;
  const [light, dark] = finishColor[finish] ?? finishColor.default;
  return (
    <svg viewBox="0 0 70 54" aria-hidden="true" focusable="false" stroke="#3b2937" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      {slot === 'skin' ? <>
        <path d="M11 42c0-9 9-10 14-12l-1-9Q23 6 37 7q15 1 14 16l-3 8q12 3 14 12-25 10-51-1Z" fill={dark} />
        <path d="M23 23q0-14 13-16 15 0 16 13l-5 4-9-4-8 6z" fill={light} />
        <path d="m32 27 4 1m7-1h4m-7 9 8 4-8 4-8-4z" fill={light} />
      </> : finish === 'canyon' ? <>
        <path d="M8 39c12-12 26 8 43-6 11-9 6-23-5-23-8 0-13 7-10 13 2 5 10 6 14 1" fill="none" stroke={dark} strokeWidth="9" />
        <path d="M8 39c12-12 26 8 43-6 11-9 6-23-5-23-8 0-13 7-10 13 2 5 10 6 14 1" fill="none" stroke={light} strokeWidth="3" />
        <path d="m20 16 2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill={light} />
      </> : slot === 'trail' ? <>
        <path d="M7 43c8-13 16-11 25-11-6-3-10-3-16-1 10-15 22-9 40-22 6 16-2 27-14 31-17 7-24-4-35 3Z" fill={dark} />
        <path d="M16 39q9-3 21-5 12-4 17-15" fill="none" stroke={light} strokeWidth="4" />
        <path d="m33 14 3-4m-11 9 2-2m32 22 4-2" stroke={dark} />
      </> : <>
        <path d="m35 5 7 12 12-5-3 11 14 6-13 5 4 12-14-4-7 8-5-11-14 5 5-12-13-5 14-5-1-12 10 7z" fill={dark} />
        <path d="m35 14 4 10 11 4-11 4-4 10-5-10-10-4 10-4z" fill={light} />
      </>}
    </svg>
  );
}
