'use client';

import Link from 'next/link';
import { ProfileEmblem } from './ProfileEmblem';
import { useEffect, useState } from 'react';
import { usePlayerIdentity } from '@/hooks/usePlayerIdentity';
import type { OnlineView, Profile } from '@/game/online/duel';

export async function onlineRequest(action: string, data: Record<string, unknown> = {}, signal?: AbortSignal): Promise<OnlineView> {
  const response = await fetch('/api/online', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, action }), cache: 'no-store', signal,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? 'Falha de conexão com a arena.');
  return payload;
}

export function OnlineProfile() {
  const identity = usePlayerIdentity();
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void onlineRequest('identity', {}, controller.signal).then(({ me }) => setProfile(me)).catch(() => {});
    return () => controller.abort();
  }, []);
  const visual = identity ?? profile;
  return <Link href="/online">{visual && <><ProfileEmblem id={visual.emblem} size={28} />{' '}</>}
    {visual ? <>{visual.name}{profile ? ' · #' + profile.code : ' · Duelo online'}</> : 'Duelo online'}</Link>;
}
