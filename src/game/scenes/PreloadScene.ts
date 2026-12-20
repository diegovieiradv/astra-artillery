import * as Phaser from 'phaser';
import { BATTLE_ART_IDS, battleArtPath, battleArtTexture } from '../characters/battleArt';

export class PreloadScene extends Phaser.Scene {
  private progressBar!: Phaser.GameObjects.Graphics;
  private progressBox!: Phaser.GameObjects.Graphics;
  private loadingText!: Phaser.GameObjects.Text;
  private percentText!: Phaser.GameObjects.Text;
  private assetText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    this.createLoadingUI();

    this.load.on('progress', (value: number) => {
      const progress = Math.round(value * 100);
      this.progressBar.clear();
      this.progressBar.fillStyle(0xffcf73, 1);
      this.progressBar.fillRect(
        this.cameras.main.width / 2 - 160,
        this.cameras.main.height / 2 - 10,
        320 * value,
        20
      );
      this.percentText.setText(`${progress}%`);
      
      this.game.events.emit('global-loading-progress', { progress, phase: 'initial' });
    });

    this.load.on('fileprogress', (file: Phaser.Loader.File) => {
      this.assetText.setText(`Carregando: ${file.key}`);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn(`[PreloadScene] Failed to load: ${file.key} (${file.url})`);
    });

    this.load.on('complete', () => {
      this.loadingText.setText('Pronto!');
      this.assetText.setText('');
      this.game.events.emit('global-loading-complete', { phase: 'initial' });
    });

    this.loadAssets();
  }

  private createLoadingUI(): void {
    const { width, height } = this.cameras.main;

    this.progressBox = this.add.graphics();
    this.progressBox.fillStyle(0x4b2b3b, 0.9);
    this.progressBox.fillRoundedRect(width / 2 - 170, height / 2 - 50, 340, 100, 12);

    this.progressBar = this.add.graphics();

    this.loadingText = this.add.text(width / 2, height / 2 - 70, 'Preparando arena...', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '20px',
      color: '#f8fafc',
    }).setOrigin(0.5);

    this.percentText = this.add.text(width / 2, height / 2 - 15, '0%', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '18px',
      color: '#ffcf73',
    }).setOrigin(0.5);

    this.assetText = this.add.text(width / 2, height / 2 + 25, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '14px',
      color: '#94a3b8',
    }).setOrigin(0.5);
  }

  private loadAssets(): void {
    this.load.setPath('/');

    // World map backgrounds (all exist in public/maps/)
    this.load.image('world_bg_sky', 'maps/world_sky.svg');
    this.load.image('world_bg_mountains', 'maps/world_mountains.svg');
    this.load.image('world_bg_trees', 'maps/world_trees.svg');
    this.load.image('world_bg_crystals', 'maps/world_crystals.svg');

    // Illustrated battle sprites are optional; legacy textures below remain the fallback.
    for (const id of BATTLE_ART_IDS) this.load.image(battleArtTexture(id), battleArtPath(id));

    // Character sprites (all exist in public/characters/)
    this.load.image('char_kai', 'characters/kai.svg');
    this.load.image('char_luna', 'characters/luna.svg');
    this.load.image('char_bolt', 'characters/bolt.svg');
    this.load.image('char_nova', 'characters/nova.svg');
    this.load.image('char_pyra', 'characters/pyra.svg');
    this.load.image('char_mira', 'characters/mira.svg');
    this.load.image('char_rook', 'characters/rook.svg');
    this.load.image('char_drax', 'characters/drax.svg');

    // Character avatars (all exist in public/characters/)
    this.load.image('avatar_kai', 'characters/avatar_kai.svg');
    this.load.image('avatar_luna', 'characters/avatar_luna.svg');
    this.load.image('avatar_bolt', 'characters/avatar_bolt.svg');
    this.load.image('avatar_nova', 'characters/avatar_nova.svg');
    this.load.image('avatar_zephyr', 'characters/avatar_zephyr.svg');
    this.load.image('avatar_torn', 'characters/avatar_torn.svg');
    this.load.image('avatar_pyra', 'characters/avatar_pyra.svg');
    this.load.image('avatar_mira', 'characters/avatar_mira.svg');
    this.load.image('avatar_rook', 'characters/avatar_rook.svg');
    this.load.image('avatar_drax', 'characters/avatar_drax.svg');

    // Spritesheets (check if files exist before loading)
    this.load.on('loaderror', () => {});
    this.load.aseprite('char_zephyr', 'characters/spritesheets/zephyr.png', 'characters/spritesheets/zephyr.json');
    this.load.aseprite('char_torn', 'characters/spritesheets/torn.png', 'characters/spritesheets/torn.json');

    // Effects (only load files that exist in public/effects/)
    this.load.image('projectile', 'effects/projectile.svg');
    this.load.image('astra_orb', 'effects/astra_orb.svg');
    this.load.image('projectile_heavy', 'effects/projectile_heavy.svg');
    this.load.image('explosion', 'effects/explosion.svg');
    this.load.image('explosion_heavy', 'effects/explosion_heavy.svg');
    this.load.image('particle_smoke', 'effects/smoke.svg');
    this.load.image('particle_spark', 'effects/spark.svg');
    this.load.image('particle_star', 'effects/star.svg');
    this.load.image('particle_leaf', 'effects/leaf.svg');

    // UI elements (loaded from public/ui/ - already cached by WorldMapScene preload)
    this.load.image('node_locked', 'ui/node_locked.svg');
    this.load.image('node_available', 'ui/node_available.svg');
    this.load.image('node_completed', 'ui/node_completed.svg');
    this.load.image('node_perfect', 'ui/node_perfect.svg');
    this.load.image('node_boss', 'ui/node_boss.svg');
    this.load.image('node_boss_completed', 'ui/node_boss_completed.svg');
    this.load.image('node_boss_perfect', 'ui/node_boss_perfect.svg');
    this.load.image('ui_panel', 'ui/panel.svg');

  }

  private preloadOptionalAudio(): void {
    const sound = this.sound as Phaser.Sound.WebAudioSoundManager;
    if (!sound.context) return;
    const game = this.game;
    const keys = ['bgm_menu', 'bgm_battle', 'sfx_shot', 'sfx_explosion', 'sfx_hit',
      'sfx_wind', 'sfx_ui_click', 'sfx_power_charge', 'sfx_ability'];
    for (const key of keys) {
      void fetch(`/audio/${key}.mp3`)
        .then((response) => response.ok ? response.arrayBuffer() : null)
        .then(async (bytes) => {
          if (!bytes?.byteLength) return; // The repository has empty audio placeholders.
          const audio = await sound.context.decodeAudioData(bytes);
          if (game.isRunning) game.cache.audio.add(key, audio);
        })
        .catch(() => { /* Optional sound must not block the arena. */ });
    }
  }

  create(): void {
    // Emit after sprites and effects finish loading.
    this.game.events.emit('game-ready');
    this.preloadOptionalAudio();
    this.scene.stop();
  }
}
