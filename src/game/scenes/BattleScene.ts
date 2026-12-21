import * as Phaser from 'phaser';
import { SHOT_HUD_EVENT, type ShotHudSnapshot } from '../presentation/shotHud';
import { CHARACTERS } from '../characters/registry';
import { getWorkshopCosmetics } from '../presentation/workshopCosmetics';
import { CAMPAIGN_SPECIAL_EFFECTS, getCampaignUpgradeBonuses, type CampaignSpecialEffect } from '../data/campaignRewards';
import { useGameStore } from '../../stores/gameStore';
import { getCampaignEnemy } from '../characters/campaignEnemies';
import { battleArtTexture } from '../characters/battleArt';
import { 
  calculateTrajectory, 
  calculateDamage, 
  generateInitialWind,
  getProjectilePhysicsConfig
} from '../physics/Ballistics';
import {
  activeVariant, bounceTrajectory, fanTrajectories, mayBounce, terrainMaterial,
  CLUSTER_ARM_TIME, CLUSTER_DAMAGE_SCALE, CLUSTER_TERRAIN_SCALE,
} from '../physics/ProjectileVariants';
import { advanceProjectileCursor } from '../physics/ProjectilePlayback';
import type { PlatformBounds } from '../physics/ArenaTerrain';
import { createTerrainGrid, carveTerrain, isTerrainCellSolid, terrainCellCenter, terrainContainsPoint, terrainRuns, type TerrainGrid } from '../physics/TerrainCutouts';
import { PHYSICS_CONFIG, COMBAT_CONFIG, TURN_CONFIG } from '../config/game';
import { BATTLE_HEALTH_EVENT, BattleEndEvent, BattleHealthSnapshot, ShotParams, TrajectoryPoint, TurnPhase, BattleConfig, DamageEvent, CharacterEntity, ProjectileTypeId, ProjectilePhysicsConfig } from '../../types/battle';
import { GAME_EVENTS } from '../config/phaser';
import { getArena, ArenaDef } from '../maps/arenas';
import { arenaProps, crystalImpulse, CRYSTAL_PUSH_RADIUS, type ArenaProp } from '../maps/arenaProps';
import { drawArenaProp } from '../presentation/arenaPropArt';
import { GUIDED_TRAINING_EVENT, GUIDED_REPOSITION_DISTANCE, advancedGuidedSkill, guidedFeedback, guidedLessonHit } from '../data/guidedTraining';
import { trainingScenario, trainingTarget, type ModeRules, type ModeShot } from '../data/offlineModes';
import { getCampaignPlayerLevelBonus } from '../data/playerLevels';
import { battleCampaignProjectile, type CampaignProjectile } from '../data/campaignPresets';
import { readCampaignTactical, tacticalRepair, tacticalShieldDamage, tacticalImpulse,
  TACTICAL_SNAPSHOT_EVENT, USE_TACTICAL_EVENT, type CampaignTactical } from '../data/campaignTactical';
import { LEVELS } from '../data/levels';
import { BOSS_TELEGRAPH_EVENT, bossTelegraphAction, bossTelegraphKnockback, getBossTelegraph,
  isInBossDanger, prepareBossTelegraph, type BossTelegraphDefinition, type BossTelegraphSnapshot,
  type PendingBossTelegraph } from '../data/bossTelegraphs';
import { 
  BossEntity, 
  BossConfig, 
  BossPhase, 
  executeBossTurn, 
  updateBossCooldowns, 
  checkPhaseTransition, 
  applyEnvironmentChange,
  createBossEntity,
  getBossArchetype,
} from '../systems/BossSystem';
import { getProjectileType, PROJECTILE_TYPES, ProjectileTypeConfig } from '../data/projectiles';
import { CameraController, CameraShakeIntensity } from '../systems/CameraController';
import { ImpactEffects, ImpactSize, DamageType } from '../systems/ImpactEffects';
import { RocketFx } from '../systems/RocketFx';
import { ContextualFeedback, FeedbackData } from '../systems/ContextualFeedback';
import { RewardAnimations } from '../systems/RewardAnimations';
import { ScreenFlash } from '../systems/ScreenFlash';
import { PauseSystem } from '../systems/PauseSystem';
import { GamepadManager } from '../../utils/gamepad';

type ClusterTrack = {
  sprite: Phaser.GameObjects.Sprite;
  trajectory: TrajectoryPoint[];
  cursor: number;
  checked: number;
  impact?: TrajectoryPoint;
};

type BattleProjectile = Phaser.GameObjects.Sprite & {
  owner: 'player' | 'cpu';
  trajectory: TrajectoryPoint[];
  cursor: number;
  checkedSample: number;
  variant?: ReturnType<typeof activeVariant>;
  profile?: ProjectilePhysicsConfig;
  ignoredFragile?: ArenaTile;
  passedFragileExit?: boolean;
  bounced?: boolean;
  clusterTracks?: ClusterTrack[];
  clusterImpacts?: TrajectoryPoint[];
};

interface BattleSceneData {
  modeRules?: ModeRules;
  campaignProjectile?: CampaignProjectile;
  campaignTactical?: CampaignTactical;
  playerCharacterId: string;
  cpuCharacterId: string;
  levelId: string;
  difficulty: 'easy' | 'normal' | 'hard';
}

const PLATFORM_PALETTES: Record<string, readonly [number, number, number]> = {
  green_valley: [0x553849, 0xa16d4c, 0xa8cd67],
  crystal_desert: [0x634060, 0xc67d56, 0xffcd87],
  frozen_peaks: [0x315879, 0x749dc8, 0xd4fff7],
  ember_lands: [0x4a3148, 0x815067, 0xffa763],
  sky_kingdom: [0x514369, 0x8870bb, 0xfbdc9c],
  dark_citadel: [0x483248, 0x75536d, 0xe1a45d],
};

interface ArenaTile {
  texture: Phaser.GameObjects.Graphics;
  grid: TerrainGrid;
  solids: PlatformBounds[];
  colliders: Phaser.GameObjects.Rectangle[];
  palette: readonly [number, number, number];
  prop?: ArenaProp;
}

const TERRAIN_BLAST = { platform: 55, crate: 38, rubble: 33, crystal: 32 } as const;

const PROP_PALETTES = {
  crate: [0x57354a, 0xb27346, 0xffce7e],
  rubble: [0x454061, 0x85829c, 0xcbc0c7],
  crystal: [0x6444a4, 0xa478e6, 0xffe5fe],
} as const;

interface FighterVisual {
  art: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  groundRing: Phaser.GameObjects.Ellipse;
  recoilUntil: number;
  hitUntil: number;
  motionSeed: number;
  hasCannon: boolean;
}

export class BattleScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private cpu!: Phaser.GameObjects.Sprite;
  private projectile?: BattleProjectile;
  private playerVisual?: FighterVisual;
  private rivalVisual?: FighterVisual;
  private reduceFighterMotion = false;
  private ground!: Phaser.GameObjects.Rectangle;
  private terrainGroup!: Phaser.Physics.Arcade.StaticGroup;
  private terrainTiles: ArenaTile[] = [];
  
  private shop = getCampaignUpgradeBonuses();
  private cosmeticArt = getWorkshopCosmetics();
  private activeSpecial: CampaignSpecialEffect = {};
  private battleId = '';
  private modeRules?: ModeRules;
  private campaignProjectile: CampaignProjectile = 'normal';
  private tacticalChoice?: CampaignTactical;
  private tacticalUses = 0;
  private tacticalShieldArmed = false;
  private tacticalMessage = '';
  private tacticalSnapshotKey = '';
  private shots: ModeShot[] = [];
  private elapsedMillis = 0;

  private playerEntity!: CharacterEntity;
  private cpuEntity!: CharacterEntity;
  
  private currentWind = 0;
  private turnNumber = 1;
  private currentPhase: TurnPhase = 'idle';
  private currentTurn: 'player' | 'cpu' = 'player';
  
  private playerAngle = 45;
  private playerPower = 50;
  private lastShotPower: number | null = null;
  private shotHudKey = '';
  private isCharging = false;
  private chargeStartTime = 0;
  private playerProjectileType: ProjectileTypeId = 'normal';
  
  private trajectoryGraphics!: Phaser.GameObjects.Graphics;
  private rocketFx!: RocketFx;
  private explosionGraphics!: Phaser.GameObjects.Graphics;
  private damageNumbers: Phaser.GameObjects.Text[] = [];
  
  private config: BattleConfig = { 
    ...TURN_CONFIG, 
    gravity: PHYSICS_CONFIG.gravity,
    baseProjectileSpeed: PHYSICS_CONFIG.baseProjectileSpeed,
    explosionRadius: COMBAT_CONFIG.explosionRadius,
    maxPower: COMBAT_CONFIG.maxPower,
    minPower: COMBAT_CONFIG.minPower,
  } as BattleConfig;
  private difficulty: 'easy' | 'normal' | 'hard' = 'normal';
  private levelId = 'arena_1';
  
  private inputKeys!: Record<'left' | 'right' | 'up' | 'down' | 'space' | 'leftArrow' | 'rightArrow' | 'upArrow' | 'downArrow', Phaser.Input.Keyboard.Key>;
  private mobileControls: { left: boolean; right: boolean; angleUp: boolean; angleDown: boolean; fire: boolean; ability: boolean } = { left: false, right: false, angleUp: false, angleDown: false, fire: false, ability: false };
  
  private aiThinking = false;
  private turnTimer?: Phaser.Time.TimerEvent;
  private battleEnded = false;
  private playerDamageDealt = 0;
  private cpuDamageDealt = 0;
  private movementOrigin = 0;
  private mobileAbilityDown = false;
  
  private isBossBattle = false;
  private bossConfig?: BossConfig;
  private bossEntity?: BossEntity;
  private bossTelegraph?: BossTelegraphDefinition;
  private pendingBossTelegraph?: PendingBossTelegraph;
  private bossDangerArt?: Phaser.GameObjects.Graphics;
  private bossDangerLabels: Phaser.GameObjects.Text[] = [];
  private bossDialogueText?: Phaser.GameObjects.Text;
  private bossIntroShown = false;
  
  private cameraController!: CameraController;
  private impactEffects!: ImpactEffects;
  private contextualFeedback!: ContextualFeedback;
  private rewardAnimations!: RewardAnimations;
  private screenFlash!: ScreenFlash;
  private pauseSystem!: PauseSystem;
  private gamepadManager!: GamepadManager;

  constructor() {
    super({ key: 'BattleScene' });
  }

  init(data: BattleSceneData): void {
    const { equippedCosmetics, upgrades, playerLevel } = useGameStore.getState();
    this.cosmeticArt = getWorkshopCosmetics(equippedCosmetics);
    this.modeRules = data.modeRules;
    this.campaignProjectile = battleCampaignProjectile(data.levelId, Boolean(data.modeRules), data.campaignProjectile);
    this.tacticalChoice = !this.modeRules && LEVELS.some(level => level.arenaId === data.levelId)
      ? readCampaignTactical(data.campaignTactical) : undefined;
    this.tacticalUses = 0;
    this.tacticalShieldArmed = false;
    this.tacticalMessage = '';
    this.tacticalSnapshotKey = '';
    this.shots = [];
    this.lastShotPower = null;
    this.shotHudKey = '';
    this.elapsedMillis = 0;
    this.shop = getCampaignUpgradeBonuses(this.modeRules ? undefined : upgrades);
    if (!this.modeRules && LEVELS.some(level => level.arenaId === data.levelId)) {
      const bonus = getCampaignPlayerLevelBonus(playerLevel);
      this.shop.maxHp += bonus.hp;
      this.shop.shotDamage *= 1 + bonus.damagePercent / 100;
    }
    this.activeSpecial = {};
    this.battleId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    this.battleEnded = false;
    this.playerDamageDealt = 0;
    this.cpuDamageDealt = 0;
    this.turnNumber = 1;
    this.isCharging = false;
    this.bossEntity = undefined;
    this.levelId = data.levelId || 'arena_1';
    this.difficulty = data.difficulty || 'normal';
    
    const level = this.modeRules ? undefined : LEVELS.find(({ arenaId }) => arenaId === this.levelId);
    this.isBossBattle = !!level?.isBoss;
    this.bossTelegraph = this.isBossBattle ? getBossTelegraph(this.levelId) : undefined;
    this.pendingBossTelegraph = undefined;
    this.bossDangerArt = undefined;
    this.bossDangerLabels = [];
    this.bossConfig = level?.bossConfig ? {
      ...level.bossConfig,
      specialAttacks: {}, // Signature moves run through the announced turn sequence below.
    } : undefined;

    if (this.isBossBattle && this.bossConfig) {
      this.bossEntity = createBossEntity(this.bossConfig, getArena(this.levelId));
    }
  }

  create(): void {
    this.reduceFighterMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.createWorld();
    this.createCharacters();
    this.emitHealthSnapshot();
    this.createUI();
    this.createInput();
    this.setupSystems();
    
    this.cameraController = new CameraController(this);
    this.impactEffects = new ImpactEffects(this);
    this.contextualFeedback = new ContextualFeedback(this);
    this.rewardAnimations = new RewardAnimations(this);
    this.screenFlash = new ScreenFlash(this);
    this.pauseSystem = new PauseSystem(this);
    this.gamepadManager = new GamepadManager();
    this.gamepadManager.onInput((state) => {
      this.mobileControls = {
        left: state.left,
        right: state.right,
        angleUp: state.angleUp,
        angleDown: state.angleDown,
        fire: state.fire,
        ability: state.ability,
      };
      if (state.pause) {
        this.togglePause();
      }
    });
    
    this.currentWind = this.modeRules?.wind ?? generateInitialWind(this.config);
    this.positionTrainingTarget();
    this.emitEvent(GAME_EVENTS.WIND_CHANGE, { wind: this.currentWind });
    this.game.events.emit('battle-ready');
    this.startTurn('player');
  }

  // Keep the existing sprite as the physics body: art dimensions must not change combat.
  private createFighterVisual(
    body: Phaser.GameObjects.Sprite, id: string, boss: boolean, localPlayer: boolean
  ): FighterVisual | undefined {
    const texture = battleArtTexture(id);
    if (!this.textures.exists(texture)) return;

    const footWidth = boss ? 132 : 92;
    const facingColor = localPlayer ? 0xffd278 : 0xf1a5a2;
    const shadow = this.add.ellipse(body.x, body.y + 2, footWidth, footWidth * 0.24, 0x211725, 0.32).setDepth(2);
    const groundRing = this.add.ellipse(body.x, body.y + 2, footWidth + 11, footWidth * 0.31)
      .setStrokeStyle(3, facingColor, 0.75).setDepth(3).setVisible(false);
    const art = this.add.image(body.x, body.y, texture).setOrigin(0.5, (boss ? 235 : 238) / 256)
      .setFlipX(body.flipX).setDepth(4);
    art.setScale(Math.min((boss ? 215 : 153) / art.height, (boss ? 245 : 179) / art.width));
    body.setVisible(false);
    const motionSeed = [...id].reduce((sum, ch, index) => sum + ch.charCodeAt(0) * (index + 1), 0) % 17;
    return { art, shadow, groundRing, recoilUntil: 0, hitUntil: 0, motionSeed, hasCannon: !boss };
  }

  private updateFighterVisual(
    visual: FighterVisual | undefined,
    body: Phaser.GameObjects.Sprite,
    time: number,
    localPlayer: boolean,
  ): void {
    if (!visual) return;
    const { art, shadow, groundRing } = visual;
    const active = localPlayer ? this.currentTurn === 'player' : this.currentTurn === 'cpu';
    const facing = body.flipX ? -1 : 1;
    const moving = localPlayer && (
      this.inputKeys.left.isDown || this.inputKeys.leftArrow.isDown || this.mobileControls.left ||
      this.inputKeys.right.isDown || this.inputKeys.rightArrow.isDown || this.mobileControls.right
    );
    const sway = this.reduceFighterMotion ? 0 :
      Math.sin(time / (moving ? 74 + visual.motionSeed : 226 + visual.motionSeed * 4)) *
      (moving ? 4 : 2 + visual.motionSeed * .09);
    const recoil = this.reduceFighterMotion ? 0 : Math.max(0, (visual.recoilUntil - time) / 185);
    const hit = this.reduceFighterMotion ? 0 : Math.max(0, (visual.hitUntil - time) / 200);
    art.setPosition(body.x - facing * (12 * recoil + 7 * hit), body.y + Math.min(sway, 0));
    art.setFlipX(body.flipX);
    art.setAngle(facing * (-3.5 * recoil - 4 * hit));
    art.setAlpha(hit > 0.6 ? 0.72 : 1);
    shadow.setPosition(body.x, body.y + 2);
    groundRing.setPosition(body.x, body.y + 2).setVisible(active && this.currentPhase !== 'projectile_flying');
  }

  private createWorld(): void {
    const arena = getArena(this.levelId);
    
    this.cameras.main.setBounds(0, 0, 1920, 1080);
    
    this.ground = this.add.rectangle(960, Math.min(arena.groundY, 940), 1920, 200, 0x37474f).setOrigin(0.5, 0);
    this.physics.add.existing(this.ground, true);
    this.ground.setVisible(false);
    const ledge = this.add.graphics().setDepth(-1);
    ledge.lineStyle(4, 0x463749, .86).lineBetween(0, this.ground.y, 1920, this.ground.y);
    ledge.lineStyle(2, 0xf7e0a2, .9).lineBetween(0, this.ground.y - 1, 1920, this.ground.y - 1);
    
    const region = LEVELS.find(({ arenaId }) => arenaId === this.levelId)?.regionId ?? 'green_valley';
    const palette = PLATFORM_PALETTES[region] ?? PLATFORM_PALETTES.green_valley;
    this.terrainGroup = this.physics.add.staticGroup();
    this.terrainTiles = [];
    const addTile = (bounds: PlatformBounds, colors: ArenaTile['palette'], prop?: ArenaProp) => {
      const tile: ArenaTile = {
        texture: this.add.graphics().setDepth(prop ? 1 : -1),
        grid: createTerrainGrid(bounds),
        solids: [],
        colliders: [],
        palette: colors,
        prop,
      };
      this.terrainTiles.push(tile);
      this.syncTerrain(tile);
    };
    const guided = this.modeRules?.training?.guided;
    if (guided === 'cover') {
      addTile({ x: arena.playerStartX + 210, y: this.ground.y - 76, width: 82, height: 152 }, palette);
    }
    if (guided === 'reposition') {
      const x = arena.playerStartX + GUIDED_REPOSITION_DISTANCE;
      this.add.line(x, this.ground.y - 15, 0, 0, 60, 0, 0xfbd58c, .95).setLineWidth(4).setDepth(3);
      this.add.text(x, this.ground.y - 76, 'MARCA', {
        color: '#ffe09e', fontSize: '20px', fontStyle: 'bold', stroke: '#392637', strokeThickness: 5,
      }).setOrigin(.5).setDepth(3);
    }
    (this.modeRules?.training ? [] : arena.platforms).forEach(p => addTile(p, palette));
    (this.modeRules?.training ? [] : arenaProps(arena.id)).forEach(p => addTile(p, PROP_PALETTES[p.kind], p));
  }

  private syncTerrain(tile: ArenaTile): void {
    for (const collider of tile.colliders) {
      this.terrainGroup.remove(collider, true, true);
    }
    tile.solids = terrainRuns(tile.grid);
    tile.colliders = tile.solids.map(({ x, y, width, height }) => {
      const collider = this.add.rectangle(x, y, width, height).setVisible(false);
      this.terrainGroup.add(collider);
      return collider;
    });
    this.drawTerrain(tile);
  }

  private drawTerrain(tile: ArenaTile): void {
    const { texture: g, grid, palette: [outline, fill, rim] } = tile;
    const { x, y, width, height, cellWidth, cellHeight, rows, cols } = grid;
    const left = x - width / 2;
    const top = y - height / 2;
    g.clear();
    if (!grid.remaining) return;

    if (grid.remaining === rows * cols) {
      if (tile.prop) {
        drawArenaProp(g, tile.prop.kind, grid, tile.prop.durability, tile.prop.durability, this.levelId);
        this.paintMaterialBadge(tile, left, top);
        return;
      }
      g.fillStyle(outline, .28).fillRoundedRect(left + 4, top + 8, width, height, 8);
      g.fillStyle(fill, 1).fillRoundedRect(left, top, width, height, 8);
      g.fillStyle(rim, 1).fillRoundedRect(left + 2, top + 2, width - 4, Math.min(10, height / 3), 4);
      g.lineStyle(2, 0xffecab, .95).lineBetween(left + 6, top + 2, left + width - 6, top + 2);
      g.lineStyle(3, outline, 1).strokeRoundedRect(left, top, width, height, 8);
      const planks = Math.max(1, Math.floor(width / 68));
      g.lineStyle(2, outline, .43);
      for (let i = 1; i < planks; i++) {
        const seam = left + width * i / planks;
        g.lineBetween(seam, top + 11, seam - 4, top + height - 3);
      }
      return;
    }

    // Paint only the surviving material; the background remains visible through the holes.
    g.fillStyle(fill);
    for (const solid of tile.solids) {
      g.fillRect(solid.x - solid.width / 2, solid.y - solid.height / 2, solid.width, solid.height);
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (!isTerrainCellSolid(grid, col, row)) continue;
        const a = left + col * cellWidth;
        const b = top + row * cellHeight;
        const c = a + cellWidth;
        const d = b + cellHeight;
        g.lineStyle(2.5, outline, .95);
        if (!isTerrainCellSolid(grid, col - 1, row)) g.lineBetween(a, b, a, d);
        if (!isTerrainCellSolid(grid, col + 1, row)) g.lineBetween(c, b, c, d);
        if (!isTerrainCellSolid(grid, col, row + 1)) g.lineBetween(a, d, c, d);
        if (!isTerrainCellSolid(grid, col, row - 1)) {
          g.fillStyle(row === 0 ? rim : outline, row === 0 ? .95 : .52);
          g.fillRect(a, b, cellWidth, Math.min(4, cellHeight / 3));
          g.lineBetween(a, b, c, b);
          if (!tile.prop && row === 0) g.lineStyle(2, 0xffecab, .95).lineBetween(a, b, c, b);
        }
        if ((col * 7 + row * 5) % 4 === 0) {
          g.fillStyle(rim, .32).fillRect(a + cellWidth * .26, b + cellHeight * .55, cellWidth * .36, 2.2);
        }
      }
    }
    if (tile.prop) {
      const firstSolid = tile.solids[0];
      if (firstSolid) this.paintMaterialBadge(tile, firstSolid.x - firstSolid.width / 2, firstSolid.y - firstSolid.height / 2);
    }
  }

  private paintMaterialBadge(tile: ArenaTile, left: number, top: number) {
    const g = tile.texture;
    const x = left + 12;
    const y = top + 11;
    g.fillStyle(0x3d2a3b, .95).fillRoundedRect(x - 9, y - 8, 18, 16, 4);
    if (terrainMaterial(tile.prop?.kind) === 'fragile') {
      g.lineStyle(2, 0xffdc80, 1);
      g.lineBetween(x + 3, y - 5, x - 3, y);
      g.lineBetween(x - 3, y, x + 2, y + 1);
      g.lineBetween(x + 2, y + 1, x - 2, y + 5);
    } else {
      g.lineStyle(2, 0xeee6ff, 1).strokeRoundedRect(x - 5, y - 4, 10, 8, 2);
    }
  }

  private damageTerrain(x: number, y: number, distanceScale = 1): boolean {
    let terrainHit = false;
    for (const tile of this.terrainTiles) {
      const removed = carveTerrain(tile.grid, x, y, TERRAIN_BLAST[tile.prop?.kind ?? 'platform'] * distanceScale);
      if (!removed.length) continue;
      terrainHit = true;
      this.syncTerrain(tile);
      this.scatterDebris(removed, tile, x, y);
      if (tile.prop?.kind === 'crystal' && tile.grid.remaining === 0) {
        this.releaseCrystalPulse(tile.grid.x, tile.grid.y);
      }
    }

    if (terrainHit) {
      for (const tile of this.terrainTiles) {
        const seat = tile.prop?.support;
        if (!seat || !tile.grid.remaining) continue;
        const support = this.terrainTiles.find(t => !t.prop && t.grid.x === seat.x && t.grid.y === seat.y);
        if (!support) continue;
        const deckY = support.grid.y - support.grid.height / 2 + 3;
        if (![-13, 0, 13].some(dx => terrainContainsPoint(support.solids, tile.grid.x + dx, deckY))) {
          const removed = carveTerrain(tile.grid, tile.grid.x, tile.grid.y, Math.hypot(tile.grid.width, tile.grid.height));
          this.syncTerrain(tile);
          this.scatterDebris(removed, tile, x, y);
          this.releaseCrystalPulse(tile.grid.x, tile.grid.y);
        }
      }
    }
    return terrainHit;
  }

  private scatterDebris(removed: readonly { x: number; y: number }[], tile: ArenaTile, x: number, y: number): void {
    const max = Math.min(removed.length, this.reduceFighterMotion ? 3 : 9);
    for (let i = 0; i < max; i++) {
      const point = removed[Math.floor(i * removed.length / max)];
      const away = point.x < x ? -1 : 1;
      const piece = this.add.rectangle(point.x, point.y, 5 + i % 4 * 2, 4 + i % 3 * 2, tile.palette[i % 3])
        .setStrokeStyle(1, tile.palette[0]).setRotation(i * .65).setDepth(8);
      this.tweens.add({
        targets: piece, x: point.x + away * (25 + i * 5), y: Math.max(point.y, y) + 27 + i * 7,
        rotation: away * (1.8 + i * .17), alpha: 0, duration: 320 + i * 16,
        ease: 'Quad.in', onComplete: () => piece.destroy(),
      });
    }
  }

  private releaseCrystalPulse(x: number, y: number): void {
    const ring = this.add.circle(x, y, 25, 0xe1d1ff, .08)
      .setStrokeStyle(5, 0xe9c9ff, .9).setDepth(6);
    this.tweens.add({
      targets: ring, scale: this.reduceFighterMotion ? 4 : CRYSTAL_PUSH_RADIUS / 25,
      alpha: 0, duration: 470, onComplete: () => ring.destroy(),
    });
    for (const fighter of [this.player, this.cpu]) {
      const push = crystalImpulse(x, y, fighter.x, fighter.y);
      const body = fighter.body as Phaser.Physics.Arcade.Body | null;
      if (!push || !body?.enable) continue;
      const vx = body.velocity.x + push.x;
      body.setVelocity(vx, push.y);
      this.time.delayedCall(310, () => {
        if (fighter.active && body.enable && Math.abs(body.velocity.x - vx) < 1) {
          body.setVelocityX(0);
        }
      });
    }
  }

  private createCharacters(): void {
    const arena = getArena(this.levelId);
    const playerChar = CHARACTERS[this.registry.get('playerCharacterId') as string] || CHARACTERS.kai;
    
    this.playerEntity = {
      id: 'player',
      characterId: playerChar.id,
      name: playerChar.name,
      hp: Math.floor(playerChar.stats.health) + this.shop.maxHp,
      maxHp: Math.floor(playerChar.stats.health) + this.shop.maxHp,
      x: arena.playerStartX,
      y: arena.startY,
      facing: 'right',
      isPlayer: true,
      abilityCooldown: 0,
      projectileType: this.modeRules ? this.modeRules.projectile ?? 'normal' : this.campaignProjectile,
    };
    
    // Set player's selected projectile type from registry or store
    this.playerProjectileType = 'normal';
    
    this.player = this.add.sprite(this.playerEntity.x, this.playerEntity.y, `char_${playerChar.id}`)
      .setOrigin(0.5, 1)
      .setScale(2)
      .setFlipX(false);
    
    this.playerVisual = this.createFighterVisual(this.player, playerChar.id, false, true);
    const skin = this.cosmeticArt.skin;
    if (skin) {
      const figure = this.playerVisual?.art ?? this.player;
      figure.setTint(skin.light);
      this.playerVisual?.groundRing.setStrokeStyle(4, skin.main, .95);
    }
    this.physics.add.existing(this.player);
    (this.player.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.ground);
    this.physics.add.collider(this.player, this.terrainGroup);
    
    if (this.isBossBattle && this.bossEntity && this.bossConfig) {
      this.cpuEntity = {
        id: 'boss',
        characterId: this.bossEntity.characterId,
        name: this.bossEntity.name,
        hp: this.bossEntity.hp,
        maxHp: this.bossEntity.maxHp,
        x: this.bossEntity.x,
        y: this.bossEntity.y,
        facing: 'left',
        isPlayer: false,
        abilityCooldown: 0,
        isBoss: true,
        bossConfig: this.bossConfig,
        currentPhaseIndex: 0,
        phaseSpecialCooldowns: {},
      };
      
      this.cpu = this.add.sprite(this.cpuEntity.x, this.cpuEntity.y, `char_${getBossArchetype(this.bossEntity.characterId).id}`)
        .setOrigin(0.5, 1)
        .setScale(3)
        .setFlipX(true);
      
      this.rivalVisual = this.createFighterVisual(this.cpu, this.bossEntity.characterId, true, false);
      this.physics.add.existing(this.cpu);
      (this.cpu.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
      this.physics.add.collider(this.cpu, this.ground);
      this.physics.add.collider(this.cpu, this.terrainGroup);
      
      this.showBossIntro();
    } else {
      const cpuChar = CHARACTERS[this.registry.get('cpuCharacterId') as string] || CHARACTERS.luna;
      const opponent = this.modeRules ? undefined : getCampaignEnemy(this.levelId);
      
      this.cpuEntity = {
        id: 'cpu',
        characterId: cpuChar.id,
        name: opponent?.name ?? cpuChar.name,
        hp: Math.floor(cpuChar.stats.health),
        maxHp: Math.floor(cpuChar.stats.health),
        x: arena.cpuStartX,
        y: arena.startY,
        facing: 'left',
        isPlayer: false,
        abilityCooldown: 0,
      };
      
      this.cpu = this.add.sprite(this.cpuEntity.x, this.cpuEntity.y, `char_${cpuChar.id}`)
        .setOrigin(0.5, 1)
        .setScale(2)
        .setFlipX(true);
      
      this.rivalVisual = this.createFighterVisual(this.cpu, opponent?.id ?? cpuChar.id, false, false);
      this.physics.add.existing(this.cpu);
      (this.cpu.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
      this.physics.add.collider(this.cpu, this.ground);
      this.physics.add.collider(this.cpu, this.terrainGroup);
    }
  }

  private showBossIntro(): void {
    if (this.bossIntroShown || !this.bossConfig) return;
    
    this.bossIntroShown = true;
    const cam = this.cameras.main;
    
    const overlay = this.add.rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, 0x000000, 0.8).setScrollFactor(0).setDepth(100);
    
    const portraitKey = battleArtTexture(this.bossConfig.characterId);
    const hasPortrait = this.textures.exists(portraitKey);
    const crest = hasPortrait ? this.add.circle(cam.width / 2, cam.height / 2 - 108, 66, 0x492647, 0.92)
      .setStrokeStyle(5, 0xe8ad6c).setScrollFactor(0).setDepth(101) : undefined;
    const portrait = hasPortrait ? this.add.image(cam.width / 2, cam.height / 2 - 108, portraitKey)
      .setDisplaySize(136, 136).setScrollFactor(0).setDepth(102) : undefined;
    const bossName = this.add.text(cam.width / 2, cam.height / 2 + (hasPortrait ? 0 : -50), this.bossConfig.name, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '48px',
      color: '#f8fafc',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
    
    const dialogue = this.add.text(cam.width / 2, cam.height / 2 + (hasPortrait ? 69 : 30), this.bossConfig.introDialogue || '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '24px',
      color: '#fbbf24',
      wordWrap: { width: Math.min(600, cam.width - 48) },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
    
    this.bossDialogueText = dialogue;
    const introLayers = [overlay, bossName, dialogue, ...(crest && portrait ? [crest, portrait] : [])];
    const transition = this.reduceFighterMotion ? 0 : 500;
    
    this.tweens.add({
      targets: introLayers,
      alpha: { from: 0, to: 1 },
      duration: transition,
      ease: 'Power2',
      onComplete: () => {
        this.time.delayedCall(3000, () => {
          this.tweens.add({
            targets: introLayers,
            alpha: 0,
            duration: transition,
            ease: 'Power2',
            onComplete: () => {
              introLayers.forEach(layer => layer.destroy());
              this.bossDialogueText = undefined;
            },
          });
        });
      },
    });
  }

  private showBossVictory(): void {
    if (!this.bossConfig) return;
    
    const cam = this.cameras.main;
    
    const overlay = this.add.rectangle(cam.width / 2, cam.height / 2, cam.width, cam.height, 0x000000, 0.8).setScrollFactor(0).setDepth(100);
    
    const victoryText = this.add.text(cam.width / 2, cam.height / 2 - 50, 'VITÓRIA!', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '48px',
      color: '#ffd685',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
    
    const dialogue = this.add.text(cam.width / 2, cam.height / 2 + 30, this.bossConfig.victoryDialogue || '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '24px',
      color: '#fbbf24',
      wordWrap: { width: 600 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
    
    this.tweens.add({
      targets: [overlay, victoryText, dialogue],
      alpha: { from: 0, to: 1 },
      duration: 500,
      ease: 'Power2',
    });
  }

  private createUI(): void {
    this.trajectoryGraphics = this.add.graphics().setDepth(2);
    this.rocketFx = new RocketFx(this);
    this.explosionGraphics = this.add.graphics();

  }

  private playSfx(key: string, config: Phaser.Types.Sound.SoundConfig): void {
    // Optional audio placeholders must not prevent a turn or a shot from completing.
    if (this.cache.audio.exists(key)) this.sound.play(key, config);
  }

  private createInput(): void {
    this.inputKeys = this.input.keyboard!.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      leftArrow: Phaser.Input.Keyboard.KeyCodes.LEFT,
      rightArrow: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      upArrow: Phaser.Input.Keyboard.KeyCodes.UP,
      downArrow: Phaser.Input.Keyboard.KeyCodes.DOWN,
    }) as any;
    
    this.input.keyboard!.on('keydown-SHIFT', () => this.useAbility());
    this.input.keyboard!.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard!.on('keydown-P', () => this.togglePause());
    this.events.on(USE_TACTICAL_EVENT, this.useTactical, this);
    this.events.once('shutdown', () => this.events.off(USE_TACTICAL_EVENT, this.useTactical, this));
    
    this.events.on('mobile-input', (input: { left: boolean; right: boolean; angleUp: boolean; angleDown: boolean; fire: boolean; ability: boolean }) => {
      this.mobileControls = input;
    });
  }

  private setupSystems(): void {
    this.events.on(GAME_EVENTS.TURN_START, this.onTurnStart, this);
    this.events.on(GAME_EVENTS.TURN_END, this.onTurnEnd, this);
    this.events.on(GAME_EVENTS.PLAYER_SHOT, this.onPlayerShot, this);
    this.events.on(GAME_EVENTS.CPU_SHOT, this.onCPUShot, this);
    this.events.on(GAME_EVENTS.PROJECTILE_IMPACT, this.onProjectileImpact, this);
    this.events.on(GAME_EVENTS.CHARACTER_KO, this.onCharacterKO, this);
    this.events.on('shutdown', () => {
      this.pauseSystem.destroy();
      this.gamepadManager.destroy();
    });
  }

  private emitEvent(event: string, data?: any): void {
    this.events.emit(event, data);
    this.game.events.emit(event, data);
  }

  update(time: number, delta: number): void {
    if (this.battleEnded || this.pauseSystem.isPaused()) return;
    if (this.modeRules?.training) {
      this.elapsedMillis += delta;
      const exercise = this.modeRules.training.id;
      if (exercise === 'combined_challenge' && (this.currentPhase === 'aiming' || this.currentPhase === 'charging')) {
        const start = trainingScenario(this.modeRules.training, this.shots, this.turnNumber).distance;
        this.cpu.x = Phaser.Math.Clamp(this.player.x + start + 65 * Math.sin(this.elapsedMillis / 450), 260, 1680);
      }
    }
    this.playerEntity.x = this.player.x;
    this.playerEntity.y = this.player.y;
    this.cpuEntity.x = this.cpu.x;
    this.cpuEntity.y = this.cpu.y;
    if (this.bossEntity) { this.bossEntity.x = this.cpu.x; this.bossEntity.y = this.cpu.y; }
    
    if (this.isBossBattle && this.bossEntity) {
      updateBossCooldowns(this.bossEntity, delta);
      
      const phaseTransition = checkPhaseTransition(this.bossEntity);
      if (phaseTransition) {
        this.onBossPhaseChange(phaseTransition);
      }
    }
    
    this.handleInput(delta);
    this.emitTacticalSnapshot();
    this.updateFighterVisual(this.playerVisual, this.player, time, true);
    this.updateFighterVisual(this.rivalVisual, this.cpu, time, false);
    this.updateTrajectoryPreview();
    this.emitShotHud();
    this.updateProjectile(delta);
    this.rocketFx.update(time);
    this.updateDamageNumbers(delta);
    this.cameraController.update(delta);

  }

  private handleInput(delta: number): void {
    if (this.currentTurn !== 'player' || (this.currentPhase !== 'aiming' && this.currentPhase !== 'charging')) return;
    
    const moveSpeed = COMBAT_CONFIG.moveSpeed * (delta / 1000);
    const maxMove = COMBAT_CONFIG.maxMoveDistance + this.shop.moveDistance + (this.activeSpecial.reach ?? 0);
    let moved = false;
    
    const moveLeft = this.inputKeys.left.isDown || this.inputKeys.leftArrow.isDown || this.mobileControls.left;
    if (moveLeft) {
      this.moveCharacter(this.playerEntity, this.player, -moveSpeed, maxMove);
      moved = true;
    }
    if (this.inputKeys.right.isDown || this.inputKeys.rightArrow.isDown || this.mobileControls.right) {
      this.moveCharacter(this.playerEntity, this.player, moveSpeed, maxMove);
      moved = true;
    }
    if (moved) {
      this.playerEntity.facing = moveLeft ? 'left' : 'right';
      this.player.setFlipX(this.playerEntity.facing === 'left');
    }
    
    if (this.inputKeys.up.isDown || this.inputKeys.upArrow.isDown || this.mobileControls.angleUp) {
      this.playerAngle = Phaser.Math.Clamp(this.playerAngle + COMBAT_CONFIG.angleAdjustRate, 0, 180);
    }
    if (this.inputKeys.down.isDown || this.inputKeys.downArrow.isDown || this.mobileControls.angleDown) {
      this.playerAngle = Phaser.Math.Clamp(this.playerAngle - COMBAT_CONFIG.angleAdjustRate, 0, 180);
    }
    
    if (this.mobileControls.ability && !this.mobileAbilityDown) this.useAbility();
    this.mobileAbilityDown = this.mobileControls.ability;

    if (this.inputKeys.space.isDown || this.mobileControls.fire) {
      if (!this.isCharging && this.currentPhase === 'aiming') {
        this.startCharging();
      } else if (this.isCharging) {
        this.continueCharging(delta);
      }
    } else if (this.isCharging) {
      this.releaseShot();
    }
  }

  private moveCharacter(entity: CharacterEntity, sprite: Phaser.GameObjects.Sprite, deltaX: number, maxDistance: number): void {
    const newX = Phaser.Math.Clamp(entity.x + deltaX, Math.max(50, this.movementOrigin - maxDistance), Math.min(1870, this.movementOrigin + maxDistance));
    const distance = Math.abs(newX - entity.x);
    
    if (distance > 0) {
      entity.x = newX;
      sprite.x = newX;
    }
  }

  private startCharging(): void {
    this.isCharging = true;
    this.chargeStartTime = this.time.now;
    this.currentPhase = 'charging';
    this.emitEvent(GAME_EVENTS.PHASE_CHANGE, { phase: 'charging' });
    this.playSfx('sfx_power_charge', { volume: 0.3, loop: true });
  }

  private continueCharging(delta: number): void {
    const chargeRate = COMBAT_CONFIG.powerChargeRate * this.shop.chargeSpeed * (delta / 1000);
    this.playerPower = Phaser.Math.Clamp(this.playerPower + chargeRate, COMBAT_CONFIG.minPower, COMBAT_CONFIG.maxPower);
  }

  private releaseShot(): void {
    this.isCharging = false;
    this.currentPhase = 'firing';
    this.sound.stopByKey('sfx_power_charge');
    
    // Get projectile type and its physics config
    const projectileType = this.playerEntity.projectileType || 'normal';
    const projectileConfig = getProjectilePhysicsConfig(projectileType);
    const projectileTypeConfig = getProjectileType(this.playerEntity.projectileType || 'normal');
    
    // Play launch sound based on projectile type
    const launchSfx = projectileTypeConfig?.audio?.launchSfx;
    this.playSfx(launchSfx && this.cache.audio.exists(launchSfx) ? launchSfx : 'sfx_shot', { volume: 0.5 });
    
    const params: ShotParams = {
      angle: this.playerAngle,
      power: this.playerPower,
      wind: this.currentWind,
      gravity: PHYSICS_CONFIG.gravity,
      startX: this.playerEntity.x,
      startY: this.playerEntity.y - 60,
    };
    
    // Pass projectile physics config to trajectory calculation
    const trajectory = calculateTrajectory(params, {
      ...TURN_CONFIG,
      gravity: PHYSICS_CONFIG.gravity,
      baseProjectileSpeed: PHYSICS_CONFIG.baseProjectileSpeed,
      explosionRadius: COMBAT_CONFIG.explosionRadius,
      maxPower: COMBAT_CONFIG.maxPower,
      minPower: COMBAT_CONFIG.minPower,
    } as any, projectileConfig);
    
    this.lastShotPower = params.power;
    this.emitShotHud();
    this.shots.push({ projectile: projectileType, wind: this.currentWind, range: 0, hit: false, precise: false });
    this.launchProjectile(trajectory, 'player', projectileTypeConfig);
    this.emitEvent(GAME_EVENTS.PLAYER_SHOT, { params, trajectory, projectileType });
  }

  private launchProjectile(trajectory: TrajectoryPoint[], owner: 'player' | 'cpu', projectileTypeConfig?: ProjectileTypeConfig): void {
    this.currentPhase = 'projectile_flying';
    this.emitEvent(GAME_EVENTS.PHASE_CHANGE, { phase: 'projectile_flying' });
    
    const origin = trajectory[0];
    if (!origin) { this.currentPhase = 'aiming'; return; }
    const legacyKey = projectileTypeConfig?.visual?.spriteKey || 'projectile';
    const presetFallback = owner === 'player' && this.campaignProjectile !== 'normal' &&
      !this.textures.exists(legacyKey);
    const spriteKey = presetFallback || legacyKey === 'projectile'
      ? (this.textures.exists('astra_orb') ? 'astra_orb' : 'projectile')
      : legacyKey;
    const scale = projectileTypeConfig?.visual?.scale || 1.5;
    
    const visual = owner === 'player' ? this.playerVisual : this.rivalVisual;
    const displayMuzzleX = visual?.hasCannon
      ? visual.art.x + (visual.art.flipX ? -1 : 1) * visual.art.displayWidth * (106 / 256)
      : origin.x;
    this.rocketFx.launch(displayMuzzleX, origin.y, Math.atan2(origin.vy, origin.vx), this.time.now,
      owner === 'player' ? this.cosmeticArt.trail : undefined);
    const shot = this.add.sprite(origin.x, origin.y, spriteKey)
      .setScale(scale)
      .setDepth(10);
    const training = Boolean(this.modeRules?.training);
    const campaign = !this.modeRules && LEVELS.some(level => level.arenaId === this.levelId);
    const variant = activeVariant(projectileTypeConfig?.id ?? 'normal', owner === 'player', campaign || training);
    if (variant && !this.textures.exists(spriteKey)) shot.setTexture(this.textures.exists('astra_orb') ? 'astra_orb' : 'projectile');
    this.projectile = Object.assign(shot, {
      trajectory, owner, cursor: 0, checkedSample: -1, variant,
      profile: variant ? getProjectilePhysicsConfig(variant) : undefined,
    });
    this.cameraController.followProjectile(this.projectile);
  }

  private updateProjectile(delta: number): void {
    const proj = this.projectile;
    if (!proj || this.currentPhase !== 'projectile_flying') return;
    if (proj.clusterTracks) { this.updateCluster(proj, delta); return; }
    const { trajectory } = proj;
    const target = proj.owner === 'player' ? this.cpuEntity : this.playerEntity;
    const cursor = advanceProjectileCursor(proj.cursor, delta, PHYSICS_CONFIG.fixedTimeStep);
    const until = Math.min(trajectory.length - 1, Math.floor(cursor));
    // Test every crossed physics sample even when rendering misses a frame.
    for (let i = proj.checkedSample + 1; i <= until; i++) {
      const sample = trajectory[i];
      const hitActor = this.shotHitsActor(sample, target);
      const outside = sample.x < -20 || sample.x > 1940;
      const ground = sample.y >= this.ground.y;
      const previous = trajectory[i - 1];
      if (proj.ignoredFragile && !terrainContainsPoint([proj.ignoredFragile.grid], sample.x, sample.y)) {
        proj.passedFragileExit = true;
      }
      const tile = !hitActor && !outside && !ground ? this.terrainTiles.find(entry =>
        (entry !== proj.ignoredFragile || proj.passedFragileExit) &&
        terrainContainsPoint(entry.solids, sample.x, sample.y)) : undefined;
      if (proj.variant === 'piercing_shot' && tile && !proj.ignoredFragile &&
        i < trajectory.length - 1 && terrainMaterial(tile.prop?.kind) === 'fragile') {
        proj.ignoredFragile = tile;
        const shot = this.shots.at(-1);
        if (shot) shot.pierced = true;
        this.paintVariantPulse(sample, 0xffd786);
        continue;
      }
      if (!hitActor && !outside && proj.variant === 'bounce_shot' && proj.profile && (ground || tile)) {
        const surfaceY = ground ? this.ground.y : tile!.grid.y - tile!.grid.height / 2;
        if (mayBounce(ground ? 'ricochet' : terrainMaterial(tile?.prop?.kind), previous, sample, surfaceY, Boolean(proj.bounced))) {
          proj.bounced = true;
          const shot = this.shots.at(-1);
          if (shot) shot.bounced = true;
          proj.trajectory = bounceTrajectory(sample, surfaceY, this.currentWind, this.config, proj.profile);
          proj.cursor = 0;
          proj.checkedSample = -1;
          proj.setPosition(sample.x, surfaceY - 4);
          this.paintVariantPulse({ x: sample.x, y: surfaceY }, 0x9df4ff);
          return;
        }
      }
      if (hitActor || outside || ground || tile || i === trajectory.length - 1) {
        proj.setPosition(sample.x, sample.y);
        this.projectileImpact();
        return;
      }
      if (proj.variant === 'cluster_shot' && proj.profile && sample.t >= CLUSTER_ARM_TIME && sample.y >= 5) {
        this.splitProjectile(proj, sample);
        return;
      }
    }
    proj.checkedSample = until;
    proj.cursor = cursor;
    const current = trajectory[until];
    const next = trajectory[until + 1];
    const blend = cursor - until;
    const x = Phaser.Math.Linear(current.x, next.x, blend);
    const y = Phaser.Math.Linear(current.y, next.y, blend);
    proj.setPosition(x, y);
    proj.rotation = Math.atan2(
      Phaser.Math.Linear(current.vy, next.vy, blend),
      Phaser.Math.Linear(current.vx, next.vx, blend),
    );
    this.rocketFx.travel(x, y, proj.rotation, this.time.now, proj.scaleX);
  }

  private paintVariantPulse(point: { x: number; y: number }, color: number) {
    const ring = this.add.circle(point.x, point.y, 11, color, .12).setStrokeStyle(3, color, 1).setDepth(12);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
  }

  private splitProjectile(proj: BattleProjectile, origin: TrajectoryPoint) {
    const paths = fanTrajectories(origin, this.currentWind, this.config, proj.profile!);
    const shot = this.shots.at(-1);
    if (shot) shot.split = true;
    this.paintVariantPulse(origin, 0xffb578);
    const fragmentScale = proj.scaleX * .68;
    proj.clusterTracks = paths.map((trajectory, i) => {
      const sprite = i === 1 ? proj : this.add.sprite(origin.x, origin.y, proj.texture.key).setDepth(10);
      sprite.setPosition(origin.x, origin.y).setScale(fragmentScale);
      return { sprite, trajectory, cursor: 0, checked: -1 };
    });
  }

  private updateCluster(proj: BattleProjectile, delta: number) {
    const tracks = proj.clusterTracks!;
    for (const track of tracks) {
      if (track.impact) continue;
      const { trajectory } = track;
      track.cursor = advanceProjectileCursor(track.cursor, delta, PHYSICS_CONFIG.fixedTimeStep);
      const until = Math.min(trajectory.length - 1, Math.floor(track.cursor));
      for (let i = track.checked + 1; i <= until; i++) {
        const sample = trajectory[i];
        if (!this.shotHitsAt(sample, this.cpuEntity) && i < trajectory.length - 1) continue;
        track.impact = sample;
        track.sprite.setPosition(sample.x, sample.y).setVisible(false);
        this.paintVariantPulse(sample, 0xffb578);
        break;
      }
      track.checked = until;
      if (!track.impact) {
        const sample = trajectory[until];
        track.sprite.setPosition(sample.x, sample.y).setRotation(Math.atan2(sample.vy, sample.vx));
      }
    }
    if (!tracks.every(track => track.impact)) return;

    proj.clusterImpacts = tracks.map(track => track.impact!);
    const target = this.cpuEntity;
    const closest = proj.clusterImpacts.reduce((best, point) =>
      Math.hypot(point.x - target.x, point.y - (target.y - 22)) <
      Math.hypot(best.x - target.x, best.y - (target.y - 22)) ? point : best);
    for (const track of tracks) if (track.sprite !== proj) track.sprite.destroy();
    proj.setPosition(closest.x, closest.y);
    this.projectileImpact(); // One damage evaluation, one resolution event and one turn.
  }

  private shotHitsActor(point: TrajectoryPoint, target: CharacterEntity): boolean {
    return Phaser.Math.Distance.Between(point.x, point.y, target.x, target.y - 30) < 36;
  }

  private shotHitsAt(point: TrajectoryPoint, target: CharacterEntity): boolean {
    if (this.shotHitsActor(point, target) ||
        point.y >= this.ground.y || point.x < -20 || point.x > 1940) return true;
    return this.terrainTiles.some(tile => terrainContainsPoint(tile.solids, point.x, point.y));
  }

  private projectileImpact(): void {
    if (!this.projectile) return;
    
    const impactX = this.projectile.x;
    const impactY = this.projectile.y;
    const { owner, clusterImpacts, bounced } = this.projectile;
    
    const target = owner === 'player' ? this.cpuEntity : this.playerEntity;
    const attacker = owner === 'player' ? this.playerEntity : this.cpuEntity;
    const attackerChar = CHARACTERS[attacker.characterId] ?? getBossArchetype(attacker.characterId);
    const targetChar = CHARACTERS[target.characterId] ?? getBossArchetype(target.characterId);
    
    const distance = Phaser.Math.Distance.Between(impactX, impactY, target.x, target.y - 22);
    const playerShot = owner === 'player';
    const shot = playerShot ? this.shots.at(-1) : undefined;
    const training = this.modeRules?.training;
    if (shot) {
      shot.range = Math.abs(target.x - attacker.x);
      shot.precise = distance <= 36;
    }
    const profile = shot && (this.modeRules || this.campaignProjectile !== 'normal') ? getProjectilePhysicsConfig(shot.projectile) : undefined;
    const shotRadius = playerShot ? this.shop.blastRadius * (1 + (this.activeSpecial.radius ?? 0)) : 1;
    const shotDamage = playerShot ? this.shop.shotDamage * (1 + (this.activeSpecial.damage ?? 0)) : 1;
    const mitigation = playerShot ? 1 : this.shop.damageTaken * (1 - (this.activeSpecial.shield ?? 0));
    const damage = calculateDamage(
      (training?.id === 'precision_master' || training?.guided) && distance > (training?.guided === 'wind' ? 34 : 55) ? Infinity : distance,
      (profile?.explosionRadius ?? COMBAT_CONFIG.explosionRadius) * shotRadius,
      COMBAT_CONFIG.baseDamage,
      attackerChar.stats.attack,
      targetChar.stats.defense,
      shotDamage * mitigation * (profile?.damageMultiplier ?? 1) * (clusterImpacts ? CLUSTER_DAMAGE_SCALE : 1)
    );
    if (shot) {
      shot.hit = damage > 0;
      if (shot.hit && bounced) shot.ricochetHit = true;
    }
    if (playerShot) {
      delete this.activeSpecial.damage;
      delete this.activeSpecial.radius;
    } else if (damage > 0) {
      delete this.activeSpecial.shield;
    }
    
    const coverBlocked = training?.guided === 'cover'
      && this.terrainTiles.some(tile => terrainContainsPoint(tile.solids, impactX, impactY));
    let terrainHit = coverBlocked;
    if (clusterImpacts) {
      for (const point of clusterImpacts) {
        const hit = this.damageTerrain(point.x, point.y, CLUSTER_TERRAIN_SCALE);
        terrainHit = terrainHit || hit;
      }
    } else if (training?.guided !== 'cover') {
      terrainHit = this.damageTerrain(impactX, impactY);
    }
    const impactSize = this.impactEffects.getImpactSize(terrainHit ? Math.max(damage, 18) : damage, COMBAT_CONFIG.baseDamage * 2);
    const isCritical = damage > COMBAT_CONFIG.baseDamage * 1.5;
    const isMiss = damage === 0 && !terrainHit;
    
    this.rocketFx.impact(impactX, impactY, this.time.now,
      isCritical || impactSize === 'massive' ? 'heavy' : terrainHit ? 'terrain' : isMiss ? 'miss' : 'hit',
      playerShot ? this.cosmeticArt.impact : undefined);
    this.playSfx('sfx_explosion', { volume: 0.6 });
    if (this.registry.get('battleShake') !== false && this.registry.get('reducedBattleFx') !== true) {
      this.cameraController.shake(impactSize === 'massive' ? 'heavy' : impactSize === 'large' ? 'medium' : 'light');
    }
    
    if (damage > 0) {
      if (this.registry.get('battleFlash') !== false && this.registry.get('reducedBattleFx') !== true) {
        if (isCritical) this.screenFlash.flashCritical();
        else this.screenFlash.flashDamage();
      }
      
      const applied = training ? Math.min(target.hp - 1, damage) : this.applyDamage(target, damage, impactX, impactY);
      if (owner === 'player') this.playerDamageDealt += applied;
      else this.cpuDamageDealt += applied;
      
      const feedbackData: FeedbackData = {
        damage,
        distance,
        isCritical,
        isTerrainHit: terrainHit,
        targetHp: target.hp,
        targetMaxHp: target.maxHp,
        attackerHp: attacker.hp,
        attackerMaxHp: attacker.maxHp,
        turnNumber: this.turnNumber,
        comboCount: this.contextualFeedback.getComboCount(),
        isBoss: this.isBossBattle,
      };
      this.contextualFeedback.checkAndTrigger(feedbackData);
    } else if (!terrainHit) {
      this.impactEffects.createMissEffect(impactX, impactY);
      if (this.registry.get('battleFlash') !== false && this.registry.get('reducedBattleFx') !== true) this.screenFlash.flashMiss();
    }
    
    this.projectile.destroy();
    this.projectile = undefined;
    this.currentPhase = 'resolving';
    this.emitEvent(GAME_EVENTS.PROJECTILE_IMPACT, { x: impactX, y: impactY, damage, target: target.id });
    if (training?.guided && shot) {
      const towardTarget = Math.sign(target.x - attacker.x) || 1;
      const skill = training.guided;
      if (skill === 'reposition') {
        shot.repositioned = attacker.x >= getArena(this.levelId).playerStartX + GUIDED_REPOSITION_DISTANCE;
      }
      const ricochetShot: ModeShot & { bounced?: boolean } = shot;
      this.emitEvent(GUIDED_TRAINING_EVENT, guidedFeedback(skill, {
        attempt: this.shots.length,
        hits: this.shots.filter(attempt => guidedLessonHit(skill, attempt)).length,
        hit: guidedLessonHit(skill, shot),
        physicalHit: shot.hit,
        bounced: ricochetShot.bounced,
        covered: coverBlocked,
        repositioned: shot.repositioned,
        distance,
        wrongSide: (this.playerAngle < 90 && towardTarget < 0) || (this.playerAngle > 90 && towardTarget > 0),
        pastTarget: towardTarget * (impactX - target.x),
        angle: this.playerAngle,
      }));
    }
    if (target.hp === 0) this.emitEvent(GAME_EVENTS.CHARACTER_KO, { characterId: target.id });
    else if (training && trainingTarget(training, this.shots)) this.endBattle('player');
    
    this.time.delayedCall(500, () => {
      this.cameraController.returnToDefault();
    });
  }

  private createExplosion(x: number, y: number): void {
    this.explosionGraphics.clear();
    this.explosionGraphics.fillStyle(0xff6b35, 0.8);
    this.explosionGraphics.fillCircle(x, y, COMBAT_CONFIG.explosionRadius);
    
    this.tweens.add({
      targets: this.explosionGraphics,
      alpha: 0,
      scale: 1.5,
      duration: 300,
      onComplete: () => this.explosionGraphics.clear(),
    });
    
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 / 12) * i;
      const particle = this.add.circle(x, y, 4, 0xffaa00, 1);
      this.tweens.add({
        targets: particle,
        x: x + Math.cos(angle) * 80,
        y: y + Math.sin(angle) * 80,
        alpha: 0,
        scale: 0,
        duration: 500,
        onComplete: () => particle.destroy(),
      });
    }
  }

  private applyDamage(target: CharacterEntity, damage: number, x: number, y: number): number {
    if (target.id === 'player' && damage > 0 && this.tacticalShieldArmed) {
      const shield = tacticalShieldDamage(damage, true);
      damage = shield.damage;
      this.tacticalShieldArmed = false;
      this.tacticalMessage = shield.absorbed > 0 ? `Escudo protegeu ${shield.absorbed} PV.` : 'Escudo desfeito.';
      this.emitTacticalSnapshot();
    }
    const applied = Math.min(target.hp, damage);
    target.hp -= applied;
    const visual = target.id === 'player' ? this.playerVisual : this.rivalVisual;
    if (visual && applied > 0) visual.hitUntil = this.time.now + 200;
    if (target.id === 'boss' && this.bossEntity) this.bossEntity.hp = target.hp;
    
    if (applied > 0) this.emitHealthSnapshot();
    if (applied > 0 && this.registry.get('showDamageNumbers') !== false) {
      const textX = Phaser.Math.Clamp(target.x, 50, 1870);
      const textY = Math.max(105, target.y - 142);
      const damageText = this.add.text(textX, textY, `−${applied}`, {
        fontFamily: "'Trebuchet MS', system-ui, sans-serif",
        fontSize: applied >= 30 ? '64px' : '55px',
        color: applied >= 30 ? '#fff0a4' : '#fff2dd',
        fontStyle: 'bold',
        stroke: '#64334d',
        strokeThickness: 8,
        shadow: { offsetX: 2, offsetY: 5, color: '#3e253f', blur: 0, fill: true },
      }).setOrigin(0.5).setDepth(43).setName('battleDamageNumber');
      this.tweens.add({
        targets: damageText,
        y: Math.max(82, textY - (this.reduceFighterMotion ? 10 : 50)),
        alpha: { from: 1, to: 0 },
        delay: 380,
        duration: 710,
        onComplete: () => damageText.destroy(),
      });
      this.damageNumbers.push(damageText);
    }
    this.playSfx('sfx_hit', { volume: 0.5 });
    this.emitEvent(GAME_EVENTS.DAMAGE_DEALT, { target: target.id, damage: applied });
    
    return applied;
  }

  private emitHealthSnapshot(): void {
    const snapshot: BattleHealthSnapshot = {
      player: { name: this.playerEntity.name, hp: this.playerEntity.hp, max: this.playerEntity.maxHp },
      rival: { name: this.cpuEntity.name, hp: this.cpuEntity.hp, max: this.cpuEntity.maxHp },
    };
    this.game.events.emit(BATTLE_HEALTH_EVENT, snapshot);
  }

  private updateDamageNumbers(delta: number): void {
    this.damageNumbers = this.damageNumbers.filter(t => t.active);
  }

  private updateTrajectoryPreview(): void {
    this.trajectoryGraphics.clear();
    if (this.modeRules?.trajectory === false) return;
    
    if (this.currentTurn !== 'player' || this.currentPhase !== 'aiming' && this.currentPhase !== 'charging') return;
    
    const params: ShotParams = {
      angle: this.playerAngle,
      power: this.playerPower,
      wind: this.currentWind,
      gravity: PHYSICS_CONFIG.gravity,
      startX: this.playerEntity.x,
      startY: this.playerEntity.y - 60,
    };
    
    const projectileType = this.playerEntity.projectileType || 'normal';
    const trajectory = calculateTrajectory(params, this.config, getProjectilePhysicsConfig(projectileType));
    const g = this.trajectoryGraphics;
    let last = trajectory[0];
    let spacing = 0;
    let dots = 0;
    for (let i = 1; i < trajectory.length && dots < 30; i++) {
      const current = trajectory[i];
      spacing += Phaser.Math.Distance.Between(last.x, last.y, current.x, current.y);
      last = current;
      if (this.shotHitsAt(current, this.cpuEntity)) {
        if (current.x >= 0 && current.x <= 1920 && current.y >= 0) {
          g.lineStyle(5, 0x44223e, .88).strokeCircle(current.x, current.y, 14);
          g.lineStyle(2, 0xffe8ae, 1).strokeCircle(current.x, current.y, 14);
        }
        break;
      }
      if (current.y < 0 || spacing < (dots ? 32 : 45)) continue;
      spacing = 0;
      const radius = Math.max(4.9, 8.4 - dots * .12);
      g.fillStyle(0x452842, .96).fillCircle(current.x, current.y, radius + 2.3);
      g.fillStyle(this.isCharging ? 0xffae59 : 0xffdf86, 1).fillCircle(current.x, current.y, radius);
      g.fillStyle(0xfff8db, 1).fillCircle(current.x - 1.6, current.y - 1.7, radius * .39);
      dots++;
    }
  }

  private emitShotHud(): void {
    const snapshot: ShotHudSnapshot = {
      power: Math.round(this.playerPower), angle: Math.round(this.playerAngle),
      wind: this.currentWind, lastPower: this.lastShotPower === null ? null : Math.round(this.lastShotPower),
      turn: this.turnNumber, side: this.currentTurn,
    };
    const key = [snapshot.power, snapshot.angle, snapshot.wind, snapshot.lastPower, snapshot.turn, snapshot.side].join('|');
    if (key === this.shotHudKey) return;
    this.shotHudKey = key;
    this.game.events.emit(SHOT_HUD_EVENT, snapshot);
  }

  private startTurn(who: 'player' | 'cpu'): void {
    if (this.battleEnded) return;
    this.currentTurn = who;
    this.currentPhase = 'aiming';
    this.emitEvent(GAME_EVENTS.TURN_START, { turn: who, turnNumber: this.turnNumber });
    
    if (who === 'cpu') {
      this.aiThinking = true;
      const thinkTime = TURN_CONFIG.aiThinkingTime[this.difficulty];
      this.time.delayedCall(thinkTime, () => this.executeCPUTurn());
    } else {
      this.movementOrigin = this.playerEntity.x;
      this.playerEntity.abilityCooldown = Math.max(0, this.playerEntity.abilityCooldown - 1);
      this.playerPower = this.modeRules?.training?.guided ? 20 : 50;
      this.playerAngle = this.playerEntity.facing === 'right' ? 45 : 135;
    }
    
    this.emitShotHud();
    this.turnTimer = this.time.delayedCall(this.config.turnTimeLimit, () => this.forceEndTurn());
  }

  private onTurnStart(): void {
  }

  private positionTrainingTarget(): void {
    const exercise = this.modeRules?.training;
    if (!exercise) return;
    const lesson = trainingScenario(exercise, this.shots, this.turnNumber);
    const origin = advancedGuidedSkill(exercise.guided) ? getArena(this.levelId).playerStartX : this.player.x;
    const x = Phaser.Math.Clamp(origin + lesson.distance, 260, 1680);
    const body = this.cpu.body as Phaser.Physics.Arcade.Body;
    body.reset(x, this.ground.y);
    this.cpuEntity.x = x;
    this.cpuEntity.y = this.ground.y;
    this.playerEntity.projectileType = lesson.projectile;
    this.currentWind = lesson.wind;
    this.emitEvent(GAME_EVENTS.WIND_CHANGE, { wind: this.currentWind });
  }

  private onTurnEnd(): void {
    if (this.battleEnded) return;
    if (this.turnTimer) this.turnTimer.remove();
    if (this.modeRules?.training) {
      this.turnNumber++;
      this.positionTrainingTarget();
      this.time.delayedCall(350, () => this.startTurn('player'));
      return;
    }
    
    if (this.currentTurn === 'player') {
      delete this.activeSpecial.reach;
      this.currentTurn = 'cpu';
      this.currentWind = this.modeRules?.wind ?? calculateWindChange(this.currentWind, this.config);
      this.emitEvent(GAME_EVENTS.WIND_CHANGE, { wind: this.currentWind });
      this.time.delayedCall(1000, () => this.startTurn('cpu'));
    } else {
      if (this.turnNumber >= TURN_CONFIG.maxTurns) {
        const playerHealth = this.playerEntity.hp / this.playerEntity.maxHp;
        const rivalHealth = this.cpuEntity.hp / this.cpuEntity.maxHp;
        this.endBattle(playerHealth === rivalHealth ? 'draw' : playerHealth > rivalHealth ? 'player' : 'cpu');
        return;
      }
      this.turnNumber++;
      this.currentTurn = 'player';
      this.time.delayedCall(1000, () => this.startTurn('player'));
    }
  }

  private forceEndTurn(): void {
    if (this.battleEnded || this.currentPhase === 'projectile_flying' || this.currentPhase === 'resolving') return;
    if (this.currentTurn === 'player' && this.isCharging) {
      this.releaseShot();
    } else if (this.currentTurn === 'cpu' && this.aiThinking) {
      this.executeCPUTurn();
    } else {
      this.emitEvent(GAME_EVENTS.TURN_END);
    }
  }

  private executeCPUTurn(): void {
    if (this.battleEnded || this.currentTurn !== 'cpu' || !this.aiThinking) return;
    this.aiThinking = false;
    
    if (this.isBossBattle && this.bossEntity && this.bossConfig) {
      updateBossCooldowns(this.bossEntity, 1000 / 60);
      
      const phaseTransition = checkPhaseTransition(this.bossEntity);
      if (phaseTransition) {
        this.onBossPhaseChange(phaseTransition);
      }
      
      if (this.runBossTelegraphTurn()) return;

      const params = executeBossTurn(
        this.bossEntity,
        this.playerEntity.x,
        this.playerEntity.y,
        this.currentWind,
        this
      );
      
      if (params) {
        const trajectory = calculateTrajectory(params);
        this.launchProjectile(trajectory, 'cpu');
        this.emitEvent(GAME_EVENTS.CPU_SHOT, { params, trajectory });
      }
      return;
    }
    
    const accuracy = TURN_CONFIG.aiAccuracy[this.difficulty];
    
    const dx = this.playerEntity.x - this.cpuEntity.x;
    const baseAngle = dx >= 0 ? 45 : 135;
    const cpuAngle = baseAngle + (Math.random() - 0.5) * 48 * accuracy;
    const distancePower = Math.sqrt(Math.abs(dx) * PHYSICS_CONFIG.gravity) / PHYSICS_CONFIG.baseProjectileSpeed;
    const cpuPower = Phaser.Math.Clamp(distancePower + 4 + (Math.random() - 0.5) * 50 * accuracy, 10, 100);
    
    const params: ShotParams = {
      angle: Phaser.Math.Clamp(cpuAngle, 10, 170),
      power: cpuPower,
      wind: this.currentWind,
      gravity: PHYSICS_CONFIG.gravity,
      startX: this.cpuEntity.x,
      startY: this.cpuEntity.y - 60,
    };
    
    const trajectory = calculateTrajectory(params);
    this.launchProjectile(trajectory, 'cpu');
    this.emitEvent(GAME_EVENTS.CPU_SHOT, { params, trajectory });
  }

  private publishBossTelegraph(snapshot: BossTelegraphSnapshot): void {
    this.game.events.emit(BOSS_TELEGRAPH_EVENT, snapshot);
  }

  private runBossTelegraphTurn(): boolean {
    const definition = this.bossTelegraph;
    if (!definition) return false;
    const action = bossTelegraphAction(this.turnNumber, this.pendingBossTelegraph);
    if (action === 'none') {
      this.publishBossTelegraph(null);
      return false;
    }

    this.currentPhase = 'resolving';
    if (action === 'announce') {
      const pending = prepareBossTelegraph(definition, this.player.x, this.turnNumber);
      this.pendingBossTelegraph = pending;
      this.drawBossDanger(pending, true);
      this.playSfx('sfx_ability', { volume: 0.5 });
      this.publishBossTelegraph({ state: 'warning', name: definition.name, warning: definition.warning,
        counter: definition.counter, resolveTurn: pending.resolveTurn, zones: pending.zones });
      // Announcing consumes the boss's turn. The marker remains fixed while the player acts.
      this.emitEvent(GAME_EVENTS.TURN_END);
      return true;
    }

    const pending = this.pendingBossTelegraph!;
    this.pendingBossTelegraph = undefined;
    this.bossDangerArt?.destroy();
    this.bossDangerArt = undefined;
    for (const label of this.bossDangerLabels) label.destroy();
    this.bossDangerLabels = [];
    this.drawBossDanger(pending, false);
    const caught = isInBossDanger(pending, this.player.x);
    let applied = 0;
    if (caught) {
      const damage = Math.max(1, Math.round(definition.damage * this.shop.damageTaken * (1 - (this.activeSpecial.shield ?? 0))));
      delete this.activeSpecial.shield;
      applied = this.applyDamage(this.playerEntity, damage, this.player.x, this.player.y);
      this.cpuDamageDealt += applied;
      const pushed = bossTelegraphKnockback(pending, this.player.x);
      if (pushed !== this.player.x && this.playerEntity.hp > 0) {
        // Use Arcade velocity/collisions rather than teleporting the sprite through obstacles.
        const body = this.player.body as Phaser.Physics.Arcade.Body | null;
        if (body?.enable) {
          body.setVelocityX((pushed - this.player.x) / .3);
          this.time.delayedCall(300, () => { if (body.enable) body.setVelocityX(0); });
        }
      }
    }
    this.publishBossTelegraph({ state: caught ? 'hit' : 'dodged', name: definition.name, damage: applied });
    if (this.playerEntity.hp <= 0) this.emitEvent(GAME_EVENTS.CHARACTER_KO, { characterId: 'player' });
    else this.time.delayedCall(550, () => this.emitEvent(GAME_EVENTS.TURN_END));
    return true;
  }

  private drawBossDanger(pending: PendingBossTelegraph, warning: boolean): void {
    const { definition, zones } = pending;
    // Hashing, distinct glyphs and text communicate danger without relying on color.
    const graphics = this.add.graphics().setDepth(warning ? 7 : 14);
    const floor = this.ground.y;
    const top = warning ? 165 : 125;
    for (const { left, right } of zones) {
      const width = right - left;
      graphics.fillStyle(definition.color, warning ? .17 : .33).fillRect(left, top, width, floor - top + 20);
      graphics.lineStyle(4, 0xfff5dc, .88).strokeRect(left, top, width, floor - top + 20);
      graphics.fillStyle(0x261a32, .88).fillRect(left, floor - 36, width, 39);
      for (let x = left + 7; x < right - 2; x += 16) {
        graphics.lineStyle(3, 0xffecc5, .94).lineBetween(x, floor - 3, Math.min(x + 11, right - 2), floor - 32);
      }
      if (warning) {
        const label = this.add.text((left + right) / 2, floor - 57, definition.glyph === '❄' ? 'ZONA DE GELO' : definition.glyph, {
          fontFamily: "'Trebuchet MS', system-ui, sans-serif",
          fontSize: definition.glyph === '❄' ? '25px' : '40px', fontStyle: 'bold', color: '#fff5dc',
          stroke: '#291c33', strokeThickness: 6,
        }).setOrigin(.5).setDepth(15);
        this.bossDangerLabels.push(label);
      }
    }
    if (warning) this.bossDangerArt = graphics;
    else if (this.reduceFighterMotion || this.registry.get('reducedBattleFx') === true) {
      this.time.delayedCall(220, () => graphics.destroy());
    } else {
      this.tweens.add({ targets: graphics, alpha: 0, duration: 470, onComplete: () => graphics.destroy() });
    }
  }

  private onBossPhaseChange(phase: any): void {
    if (!this.bossConfig) return;
    
    const cam = this.cameras.main;
    
    this.playSfx('sfx_ability', { volume: 0.8 });
    this.cameraController.shake('boss');
    this.cameraController.zoomTo('special', 300);
    
    const phaseText = this.add.text(cam.width / 2, cam.height / 2, `FASE ${this.bossEntity!.currentPhaseIndex + 1}`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '48px',
      color: '#f87171',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setAlpha(0);
    
    if (phase.dialogue) {
      const dialogue = this.add.text(cam.width / 2, cam.height / 2 + 60, phase.dialogue, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '24px',
        color: '#fbbf24',
        wordWrap: { width: 600 },
      }).setOrigin(0.5).setScrollFactor(0).setDepth(100).setAlpha(0);
      
      this.tweens.add({
        targets: [phaseText, dialogue],
        alpha: 1,
        duration: 300,
        ease: 'Power2',
        onComplete: () => {
          this.time.delayedCall(2000, () => {
            this.tweens.add({
              targets: [phaseText, dialogue],
              alpha: 0,
              duration: 300,
              onComplete: () => {
                phaseText.destroy();
                dialogue.destroy();
              },
            });
          });
        },
      });
    } else {
      this.tweens.add({
        targets: phaseText,
        alpha: 1,
        duration: 300,
        onComplete: () => {
          this.time.delayedCall(1500, () => {
            this.tweens.add({
              targets: phaseText,
              alpha: 0,
              duration: 300,
              onComplete: () => phaseText.destroy(),
            });
          });
        },
      });
    }
    
    if (phase.environmentChanges) {
      phase.environmentChanges.forEach((change: import('../systems/BossSystem').EnvironmentChange) => applyEnvironmentChange(change, this));
    }
  }

  private onPlayerShot(): void {
    if (this.playerVisual) this.playerVisual.recoilUntil = this.time.now + 185;
  }

  private onCPUShot(): void {
    if (this.rivalVisual) this.rivalVisual.recoilUntil = this.time.now + 185;
  }

  private onProjectileImpact(): void {
    this.time.delayedCall(1500, () => {
      if (!this.battleEnded) {
        this.emitEvent(GAME_EVENTS.TURN_END);
      }
    });
  }

  private canUseTactical(): boolean {
    return !!this.tacticalChoice && !this.battleEnded && !this.pauseSystem?.isPaused() &&
      !this.tacticalUses && this.currentTurn === 'player' && this.currentPhase === 'aiming';
  }

  private emitTacticalSnapshot(): void {
    if (!this.tacticalChoice) return;
    const snapshot = { ready: this.canUseTactical(), used: this.tacticalUses === 1, message: this.tacticalMessage };
    const key = `${snapshot.ready}|${snapshot.used}|${snapshot.message}`;
    if (key === this.tacticalSnapshotKey) return;
    this.tacticalSnapshotKey = key;
    this.game.events.emit(TACTICAL_SNAPSHOT_EVENT, snapshot);
  }

  private useTactical(): void {
    if (!this.canUseTactical()) return;
    if (this.tacticalChoice === 'shield') {
      this.tacticalShieldArmed = true;
      this.tacticalMessage = 'Escudo armado para o próximo acerto.';
    } else if (this.tacticalChoice === 'repair') {
      const heal = tacticalRepair(this.playerEntity.hp, this.playerEntity.maxHp);
      if (!heal) {
        this.tacticalMessage = 'Vida cheia. A carga foi mantida.';
        this.emitTacticalSnapshot();
        return;
      }
      this.playerEntity.hp += heal;
      this.emitHealthSnapshot();
      this.tacticalMessage = `Reparo: +${heal} PV.`;
    } else {
      const { x, y, facing } = this.playerEntity;
      const direction = facing === 'right' ? 1 : -1;
      const destination = tacticalImpulse(x, direction > 0, (sample) =>
        Math.abs(sample - this.cpuEntity.x) < 64 || this.terrainTiles.some(tile =>
          [y - 28, y - 66].some(height => terrainContainsPoint(tile.solids, sample + 28 * direction, height))));
      if (Math.abs(destination - x) < 4) {
        this.tacticalMessage = 'Caminho bloqueado. A carga foi mantida.';
        this.emitTacticalSnapshot();
        return;
      }
      this.playerEntity.x = destination;
      (this.player.body as Phaser.Physics.Arcade.Body).reset(destination, y);
      // Keep the move already spent this turn; only the boost is free.
      this.movementOrigin += destination - x;
      this.tacticalMessage = 'Impulso usado. Mire da nova posição.';
    }
    this.tacticalUses = 1;
    this.playSfx('sfx_ability', { volume: 0.35 });
    this.emitTacticalSnapshot();
  }

  private useAbility(): void {
    if (this.modeRules?.allowSpecial === false || this.battleEnded || this.pauseSystem.isPaused() || this.currentTurn !== 'player' ||
      (this.currentPhase !== 'aiming' && this.currentPhase !== 'charging') || this.playerEntity.abilityCooldown > 0) return;

    const char = CHARACTERS[this.playerEntity.characterId];
    const ability = char.specialAbility;
    const effect: CampaignSpecialEffect | undefined = CAMPAIGN_SPECIAL_EFFECTS[ability.id as keyof typeof CAMPAIGN_SPECIAL_EFFECTS];
    if (!effect) return;
    const { specialCooldown, specialStrength } = this.shop;
    this.playerEntity.abilityCooldown = Math.max(1, ability.cooldown - specialCooldown);
    if (effect.damage) this.activeSpecial.damage = effect.damage * specialStrength;
    if (effect.radius) this.activeSpecial.radius = effect.radius * specialStrength;
    if (effect.shield) this.activeSpecial.shield = Math.min(.8, effect.shield * specialStrength);
    if (effect.reach) this.activeSpecial.reach = Math.round(effect.reach * specialStrength);
    if (effect.reverseWind && this.modeRules?.wind === undefined) {
      this.currentWind = -this.currentWind;
      this.emitEvent(GAME_EVENTS.WIND_CHANGE, { wind: this.currentWind });
    }
    if (!this.modeRules) useGameStore.getState().recordSpecialUse();
    this.playSfx('sfx_ability', { volume: 0.6 });
    this.emitEvent(GAME_EVENTS.ABILITY_USED, { abilityId: ability.id, characterId: char.id });
  }

  togglePause(): void {
    if (this.battleEnded) return;
    this.pauseSystem.toggle('manual');
    this.emitEvent('pause-toggle', { paused: this.pauseSystem.isPaused() });
  }

  isPaused(): boolean {
    return this.pauseSystem.isPaused();
  }

  private onCharacterKO({ characterId }: { characterId: string }): void {
    this.endBattle(characterId === 'player' ? 'cpu' : 'player');
  }

  private endBattle(winner: BattleEndEvent['winner']): void {
    if (this.battleEnded) return;
    this.battleEnded = true;
    this.turnTimer?.remove();
    this.sound.stopByKey('sfx_power_charge');
    if (winner === 'player') this.screenFlash.flashVictory();
    else if (winner === 'cpu') this.screenFlash.flashDefeat();

    const result: BattleEndEvent = {
      battleId: this.battleId,
      winner,
      turnsPlayed: this.turnNumber,
      playerDamageDealt: this.playerDamageDealt,
      cpuDamageDealt: this.cpuDamageDealt,
      shots: this.shots.slice(),
      tacticalUses: !this.modeRules && LEVELS.some(level => level.arenaId === this.levelId) ? this.tacticalUses : undefined,
      ricochetHit: this.shots.some(shot => shot.ricochetHit),
      remainingHpPercent: 100 * this.playerEntity.hp / this.playerEntity.maxHp,
      elapsedSeconds: Math.round(this.elapsedMillis / 1000),
    };
    // The scene publishes the terminal result only once, after showing the final impact.
    this.time.delayedCall(650, () => {
      this.scene.pause();
      this.game.events.emit(GAME_EVENTS.BATTLE_END, result);
    });
  }

}

function calculateWindChange(currentWind: number, config: BattleConfig): number {
  const change = (Math.random() - 0.5) * 2;
  const newWind = currentWind + change;
  return Phaser.Math.Clamp(newWind, config.windRange.min, config.windRange.max);
}