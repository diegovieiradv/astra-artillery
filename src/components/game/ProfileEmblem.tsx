import { useId } from 'react';
import { profileEmblem } from '@/game/online/emblems';

export function ProfileEmblem({ id, size = 40 }: { id?: string; size?: number }) {
  const art = profileEmblem(id);
  const tint = useId().replace(/[^a-zA-Z0-9_-]/g,'');
  return <svg aria-hidden="true" focusable="false" data-profile-emblem={art.id}
    width={size} height={size} viewBox="0 0 64 64" style={{ display:'inline-block', flexShrink:0, verticalAlign:'middle' }}>
    <defs><linearGradient id={tint} x2="0" y2="1"><stop stopColor={art.light}/><stop offset="1" stopColor={art.dark}/></linearGradient></defs>
    <path d="M32 2 56 13l6 22-12 19-18 8-18-8L2 35l6-22Z" fill={art.dark} stroke="#351f32" strokeWidth="3"/>
    <path d="M32 5 54 15l5 19-11 18-16 7-16-7L5 34l5-19Z" fill={`url(#${tint})`} stroke="#e0ae72" strokeWidth="2.3"/>
    <path d="M12 19 32 9l20 10" fill="none" stroke="#ffedb9" strokeWidth="1.2" opacity=".72"/>
    <path d={art.mark} stroke="#392239" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(0 1)"/>
    <path d={art.mark} stroke={art.ink} strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
  </svg>;
}
