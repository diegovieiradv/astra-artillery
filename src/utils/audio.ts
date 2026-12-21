type AudioCategory = 'music' | 'sfx' | 'ui';

interface AudioConfig {
  volume: number;
  enabled: boolean;
}

class AudioManager {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 1;
  private gainNodes: Map<AudioCategory, GainNode> = new Map();
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private musicSource: AudioBufferSourceNode | null = null;
  private musicSequence = 0;
  private recentMusicBuffers = new Set<string>();
  private fadingMusic = new Map<AudioBufferSourceNode, GainNode>();
  private dialogueSource: AudioBufferSourceNode | null = null;
  private dialogueSequence = 0;
  private musicGain: GainNode | null = null;
  private configs: Map<AudioCategory, AudioConfig> = new Map([
    ['music', { volume: 0.5, enabled: true }],
    ['sfx', { volume: 0.7, enabled: true }],
    ['ui', { volume: 0.5, enabled: true }],
  ]);
  private loadingPromises: Map<string, Promise<void>> = new Map();

  private async getAudioContext(): Promise<AudioContext> {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();

      const context = this.audioContext;
      if (context.state === 'suspended') {
        // A resume requested on mount can stay pending until a trusted gesture.
        // Unlock during that gesture rather than making the player start a battle.
        const unlock = (event: Event) => {
          if (event.isTrusted && context.state === 'suspended') void context.resume().catch(() => {});
        };
        const stopListening = () => {
          if (context.state === 'suspended') return;
          window.removeEventListener('click', unlock, true);
          window.removeEventListener('touchend', unlock, true);
          window.removeEventListener('keydown', unlock, true);
          context.removeEventListener('statechange', stopListening);
        };
        window.addEventListener('click', unlock, true);
        window.addEventListener('touchend', unlock, true);
        window.addEventListener('keydown', unlock, true);
        context.addEventListener('statechange', stopListening);
      }
      
      const masterGain = this.audioContext.createGain();
      masterGain.gain.value = this.masterVolume;
      masterGain.connect(this.audioContext.destination);
      this.masterGain = masterGain;
      const categories: AudioCategory[] = ['music', 'sfx', 'ui'];
      categories.forEach(cat => {
        const gainNode = this.audioContext!.createGain();
        const config = this.configs.get(cat)!;
        gainNode.gain.value = config.enabled ? config.volume : 0;
        gainNode.connect(masterGain);
        this.gainNodes.set(cat, gainNode);
      });
    }
    
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    
    return this.audioContext;
  }

  async loadAudio(key: string, url: string, category: AudioCategory = 'sfx'): Promise<void> {
    if (this.audioBuffers.has(key)) return;
    
    if (this.loadingPromises.has(key)) {
      return this.loadingPromises.get(key)!;
    }
    
    const promise = this.loadAudioInternal(key, url, category);
    this.loadingPromises.set(key, promise);
    
    try {
      await promise;
    } finally {
      this.loadingPromises.delete(key);
    }
  }

  private async loadAudioInternal(key: string, url: string, category: AudioCategory): Promise<void> {
    const ctx = await this.getAudioContext();
    
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Audio response ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = arrayBuffer.byteLength
        ? await ctx.decodeAudioData(arrayBuffer)
        : ctx.createBuffer(1, 1, ctx.sampleRate);
      this.audioBuffers.set(key, audioBuffer);
      if (category === 'music') {
        this.recentMusicBuffers.delete(key);
        this.recentMusicBuffers.add(key);
        while (this.recentMusicBuffers.size > 4) {
          const oldest = this.recentMusicBuffers.values().next().value;
          if (!oldest) break;
          this.recentMusicBuffers.delete(oldest);
          this.audioBuffers.delete(oldest);
        }
      }
    } catch (error) {
      console.warn(`Failed to load audio: ${key}`, error);
      if (category !== 'music') this.audioBuffers.set(key, ctx.createBuffer(1, 1, ctx.sampleRate));
    }
  }

  async play(key: string, category: AudioCategory = 'sfx', options: { loop?: boolean; volume?: number; fadeMs?: number; url?: string } = {}): Promise<void> {
    if (!this.configs.get(category)?.enabled) return;
    const revision = category === 'music' ? ++this.musicSequence : null;
    const isCurrent = () => (revision === null || revision === this.musicSequence) &&
      this.configs.get(category)?.enabled;
    
    let buffer = this.audioBuffers.get(key);
    
    if (!buffer) {
      await this.loadAudio(key, options.url ?? `/audio/${key}.mp3`, category);
      buffer = this.audioBuffers.get(key);
    }
    
    if (!buffer || !isCurrent()) return;
    
    const ctx = await this.getAudioContext();
    if (!isCurrent()) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = options.loop ?? false;
    
    const gainNode = this.gainNodes.get(category)!;
    const localGain = ctx.createGain();
    localGain.connect(gainNode);
    source.connect(localGain);
    
    if (category === 'music') {
      const fadeMs = options.fadeMs ?? 1000;
      const targetVolume = options.volume ?? 1;

      if (this.musicSource && this.musicGain) {
        const oldSource = this.musicSource;
        const oldGain = this.musicGain;
        const now = ctx.currentTime;
        oldGain.gain.setValueAtTime(oldGain.gain.value, now);
        oldGain.gain.linearRampToValueAtTime(0, now + fadeMs / 1000);
        this.fadingMusic.set(oldSource, oldGain);
        setTimeout(() => {
          if (this.fadingMusic.delete(oldSource)) this.disposeMusic(oldSource, oldGain);
        }, fadeMs + 50);
      }

      localGain.gain.setValueAtTime(0, ctx.currentTime);
      localGain.gain.linearRampToValueAtTime(targetVolume, ctx.currentTime + fadeMs / 1000);

      this.musicSource = source;
      this.musicGain = localGain;
    } else {
      localGain.gain.value = options.volume ?? 1;
    }
    
    source.start(0);
  }

  async playDialogue(id: string): Promise<void> {
    this.stopDialogue();
    if (!this.configs.get('sfx')?.enabled) return;
    const revision = this.dialogueSequence;
    const key = `intro_${id}`;
    await this.loadAudio(key, `/audio/voices/${id}.mp3?voice=3`, 'sfx');
    const buffer = this.audioBuffers.get(key);
    if (!buffer || revision !== this.dialogueSequence) return;
    const ctx = await this.getAudioContext();
    if (revision !== this.dialogueSequence) return;
    const gain = this.gainNodes.get('sfx');
    if (!gain) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    this.dialogueSource = source;
    await new Promise<void>((resolve) => {
      source.onended = () => {
        if (this.dialogueSource === source) this.dialogueSource = null;
        resolve();
      };
      source.start();
    });
  }

  stopDialogue(): void {
    this.dialogueSequence += 1;
    const previous = this.dialogueSource;
    this.dialogueSource = null;
    if (previous) previous.stop();
  }

  stop(key: string, category: AudioCategory = 'sfx'): void {
    // Web Audio API doesn't support stopping specific buffer sources easily without tracking them
    // This is a simplified implementation
  }

  private disposeMusic(source: AudioBufferSourceNode, gain: GainNode | null): void {
    try { source.stop(); } catch { /* already stopped */ }
    source.disconnect();
    gain?.disconnect();
  }

  stopMusic(): void {
    this.musicSequence += 1;
    if (this.musicSource) this.disposeMusic(this.musicSource, this.musicGain);
    this.musicSource = null;
    this.musicGain = null;
    for (const [source, gain] of this.fadingMusic) this.disposeMusic(source, gain);
    this.fadingMusic.clear();
  }

  async fadeOutMusic(fadeMs: number = 1000): Promise<void> {
    if (!this.musicSource || !this.musicGain) return;
    const revision = ++this.musicSequence;
    const ctx = await this.getAudioContext();
    if (revision !== this.musicSequence || !this.musicSource || !this.musicGain) return;
    const now = ctx.currentTime;
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(0, now + fadeMs / 1000);
    const oldSource = this.musicSource;
    const oldGain = this.musicGain;
    this.musicSource = null;
    this.musicGain = null;
    this.fadingMusic.set(oldSource, oldGain);
    setTimeout(() => {
      if (this.fadingMusic.delete(oldSource)) this.disposeMusic(oldSource, oldGain);
    }, fadeMs + 50);
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 1));
    if (this.audioContext && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.audioContext.currentTime, .025);
    }
  }

  setVolume(category: AudioCategory, volume: number): void {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    const config = this.configs.get(category)!;
    config.volume = clampedVolume;
    
    const gainNode = this.gainNodes.get(category);
    if (gainNode && config.enabled) {
      gainNode.gain.value = clampedVolume;
    }
  }

  setEnabled(category: AudioCategory, enabled: boolean): void {
    const config = this.configs.get(category)!;
    config.enabled = enabled;
    
    const gainNode = this.gainNodes.get(category);
    if (gainNode) {
      gainNode.gain.value = enabled ? config.volume : 0;
    }
    
    if (category === 'music' && !enabled) {
      this.stopMusic();
    }
  }

  getConfig(category: AudioCategory): AudioConfig {
    return { ...this.configs.get(category)! };
  }

  async preloadAll(): Promise<void> {
    const audioFiles = [
      { key: 'sfx_shot', url: '/audio/sfx_shot.mp3', category: 'sfx' as AudioCategory },
      { key: 'sfx_explosion', url: '/audio/sfx_explosion.mp3', category: 'sfx' as AudioCategory },
      { key: 'sfx_hit', url: '/audio/sfx_hit.mp3', category: 'sfx' as AudioCategory },
      { key: 'sfx_wind', url: '/audio/sfx_wind.mp3', category: 'sfx' as AudioCategory },
      { key: 'sfx_ui_click', url: '/audio/sfx_ui_click.mp3', category: 'ui' as AudioCategory },
      { key: 'sfx_power_charge', url: '/audio/sfx_power_charge.mp3', category: 'sfx' as AudioCategory },
      { key: 'sfx_ability', url: '/audio/sfx_ability.mp3', category: 'sfx' as AudioCategory },
    ];
    
    await Promise.all(audioFiles.map(f => this.loadAudio(f.key, f.url, f.category)));
  }
}

export const audioManager = new AudioManager();

class VibrationManager {
  private enabled = true;
  private supported = 'vibrate' in navigator;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  vibrate(pattern: number | number[]): void {
    if (!this.enabled || !this.supported) return;
    
    try {
      navigator.vibrate(pattern);
    } catch {
      // Vibration API may throw in some browsers
    }
  }

  shot(): void {
    this.vibrate([50, 30, 50]);
  }

  explosion(): void {
    this.vibrate([100, 50, 100, 50, 200]);
  }

  hit(): void {
    this.vibrate([30, 20, 30]);
  }

  ability(): void {
    this.vibrate([40, 20, 40, 20, 40]);
  }

  uiClick(): void {
    this.vibrate(10);
  }
}

export const vibrationManager = new VibrationManager();

export function initAudioFromSettings(settings: { 
  musicVolume: number; 
  sfxVolume: number; 
  musicEnabled: boolean; 
  sfxEnabled: boolean; 
  vibrationEnabled: boolean;
}): void {
  audioManager.setVolume('music', settings.musicVolume);
  audioManager.setVolume('sfx', settings.sfxVolume);
  audioManager.setEnabled('music', settings.musicEnabled);
  audioManager.setEnabled('sfx', settings.sfxEnabled);
  vibrationManager.setEnabled(settings.vibrationEnabled);
}