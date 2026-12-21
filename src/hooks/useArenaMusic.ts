'use client';

import { useEffect } from 'react';
import { audioManager, initAudioFromSettings } from '@/utils/audio';

type AudioSettings = Parameters<typeof initAudioFromSettings>[0] & { masterVolume?: number };

export function arenaMusicUrl(venue: string | null): string | null {
  if (!venue || (venue !== 'menu' && !/^(arena_([1-9]|1[0-9]|2[0-4])|boss_[1-6])$/.test(venue))) {
    return null;
  }
  return `/audio/music/${venue}.mp3?music=2`;
}

export function useArenaMusic(venue: string | null, settings: AudioSettings): void {
  const { musicVolume, sfxVolume, musicEnabled, sfxEnabled, vibrationEnabled, masterVolume } = settings;

  useEffect(() => {
    const next = { musicVolume, sfxVolume, musicEnabled, sfxEnabled, vibrationEnabled, masterVolume };
    initAudioFromSettings(next);
  }, [musicVolume, sfxVolume, musicEnabled, sfxEnabled, vibrationEnabled, masterVolume]);

  useEffect(() => {
    const url = arenaMusicUrl(venue);
    if (!url || !musicEnabled) return;
    void audioManager.play(`venue_music_${venue}`, 'music', {
      url, loop: true, volume: venue === 'menu' ? 0.42 : 0.37, fadeMs: 420,
    }).catch(() => {
      // Sound should never block startup or a transition if unavailable.
    });
    return () => audioManager.stopMusic();
  }, [venue, musicEnabled]);
}
