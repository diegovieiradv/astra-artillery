'use client';

import { useEffect, useState } from 'react';
import { PLAYER_IDENTITY_EVENT, readPlayerIdentity, type PlayerIdentity } from '@/game/online/playerIdentity';

export function usePlayerIdentity() {
  const [identity, setIdentity] = useState<PlayerIdentity | null | undefined>(undefined);
  useEffect(() => {
    const read = () => setIdentity(readPlayerIdentity());
    read();
    window.addEventListener(PLAYER_IDENTITY_EVENT, read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener(PLAYER_IDENTITY_EVENT, read);
      window.removeEventListener('storage', read);
    };
  }, []);
  return identity;
}
