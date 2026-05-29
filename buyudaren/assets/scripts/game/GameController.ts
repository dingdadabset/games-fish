import {
  _decorator,
  BlockInputEvents,
  Button,
  Color,
  Component,
  EditBox,
  EventKeyboard,
  Label,
  EventMouse,
  EventTouch,
  Graphics,
  HorizontalTextAlignment,
  Input,
  VerticalTextAlignment,
  KeyCode,
  Node,
  Sprite,
  SpriteFrame,
  UITransform,
  Vec3,
  input,
  profiler,
  view,
} from 'cc';
import { AudioManager } from '../core/AudioManager';
import { PoolManager } from '../core/PoolManager';
import { ActivityConfig, BossPhaseStepConfig, CannonLevelConfig, CannonUnlockConfig, ChallengeConfig, DifficultyPhaseConfig, EffectConfig, FishConfig, FishTideConfig, LoadoutSaveData, MapWeatherEventConfig, MapZoneConfig, SceneThemeConfig, SpecialComboConfig } from '../data/types';
import { ConfigService } from '../data/ConfigService';
import { AnalyticsService } from '../data/AnalyticsService';
import { AccountRareSizeLeaderboardEntry, AccountSaveData, AccountSaveService, AccountSession, AccountUser } from '../data/AccountSaveService';
import { FeedbackCategory, FeedbackService, FeedbackSource } from '../data/FeedbackService';
import { DailyTaskSaveData, FishCollectionEntry, GuestAudioSaveData, GuestSaveData, GuestSaveService } from '../data/GuestSaveService';
import { BulletController } from './BulletController';
import { CannonController } from './CannonController';
import { CollisionSystem } from './CollisionSystem';
import { FishController } from './FishController';
import { NetController } from './NetController';
import { ScoreSystem } from './ScoreSystem';
import { SpawnSystem } from './SpawnSystem';
import { FloatingTextController } from '../ui/FloatingTextController';
import { HUDController } from '../ui/HUDController';
import { ActivityView, CannonUnlockInfoView, CannonUnlockRequirementView, ChallengeView, DailyTaskView, FishCollectionMilestoneView, FishCollectionView, MainMenuController, SeasonRewardView, type TrackedGoalView } from '../ui/MainMenuController';
import { ResultPanelController, type ResultPanelMultiplayerAward, type ResultPanelStats } from '../ui/ResultPanelController';
import type { PublicPlayerState, RoomGoalState, RoomRareSizeLeaderboardEntry, RoomSettlementState, RoomTaskState } from '../net/Protocol';
import { WebSocketClient } from '../net/WebSocketClient';
import { InputManager } from './InputManager';
import { TutorialManager } from './TutorialManager';
import { BossManager } from './BossManager';
import { DailyTaskManager } from './DailyTaskManager';

const { ccclass } = _decorator;

type GameMode = 'single' | 'multi';
type SaveMode = 'guest' | 'account';
type TutorialStep = 'idle' | 'aim' | 'fire' | 'level' | 'catch' | 'complete';
type MenuModule = 'map' | 'challenge' | 'mapCollection' | 'fishbook' | 'leaderboard' | 'shop' | 'loadout' | 'showcase' | 'growthRoadmap' | 'rewardCenter' | 'contentPreview' | 'settings' | 'tasks' | 'events' | 'season' | 'ops' | 'economy';
type SavePatch = Partial<Omit<GuestSaveData, 'version' | 'mode' | 'audio'>> & {
  audio?: Partial<GuestAudioSaveData>;
};
type SpecialFishType = NonNullable<FishConfig['special']>;

type SessionStats = Omit<ResultPanelStats, 'durationSeconds'> & {
  highLevelHits: number;
};

type CannonUnlockEvaluation = CannonUnlockInfoView & {
  config: CannonUnlockConfig;
  issues: string[];
};

type DailyTaskDefinition = {
  id: string;
  title: string;
  target: number;
  reward: number;
};

type FishCollectionMilestoneDefinition = {
  id: string;
  title: string;
  target: number;
  reward: number;
};

type RewardCoinParticle = {
  node: Node;
  graphics: Graphics;
  life: number;
  duration: number;
  start: Vec3;
  target: Vec3;
  arc: number;
  delay: number;
};

type HitFeedback = {
  text: string;
  color: Color;
  intensity: number;
  heavy: boolean;
  effectId: string;
  effectLayer: NonNullable<EffectConfig['layer']>;
};

type HitImpactParticle = {
  node: Node;
  graphics: Graphics;
  life: number;
  duration: number;
  radius: number;
  ringCount: number;
  color: Color;
  layer: NonNullable<EffectConfig['layer']>;
};

const DAILY_TASK_DEFINITIONS: DailyTaskDefinition[] = [
  { id: 'catch_30', title: '捕获 30 条鱼', target: 30, reward: 80 },
  { id: 'fever_1', title: '触发 1 次狂热', target: 1, reward: 70 },
  { id: 'treasure_1', title: '捕获 1 条宝藏鱼', target: 1, reward: 90 },
  { id: 'high_level_hits_20', title: '3x 以上命中 20 次', target: 20, reward: 80 },
  { id: 'tide_1', title: '参与 1 次鱼潮', target: 1, reward: 60 },
];

const WEEKLY_TASK_DEFINITIONS: DailyTaskDefinition[] = [
  { id: 'weekly_catch_180', title: '本周捕获 180 条鱼', target: 180, reward: 420 },
  { id: 'weekly_rare_12', title: '本周捕获 12 条稀有鱼', target: 12, reward: 360 },
  { id: 'weekly_tide_5', title: '本周参与 5 次鱼潮', target: 5, reward: 320 },
  { id: 'weekly_active_chest', title: '周活跃宝箱', target: 3, reward: 520 },
];

const FISH_COLLECTION_MILESTONES: FishCollectionMilestoneDefinition[] = [
  { id: 'collect_5', title: '收集 5 种鱼', target: 5, reward: 160 },
  { id: 'collect_10', title: '收集 10 种鱼', target: 10, reward: 320 },
  { id: 'collect_20', title: '收集 20 种鱼', target: 20, reward: 720 },
  { id: 'collect_30', title: '收集 30 种鱼', target: 30, reward: 1200 },
];

const SEASON_REWARD_DEFINITIONS = [
  { id: 'season_bronze', title: '青铜协作奖', requiredPoints: 120, reward: 160, titleId: 'bronze_crew' },
  { id: 'season_silver', title: '白银炮手奖', requiredPoints: 320, reward: 360, titleId: 'silver_gunner' },
  { id: 'season_gold', title: '黄金猎手奖', requiredPoints: 680, reward: 720, titleId: 'gold_hunter' },
];

@ccclass('GameController')
export class GameController extends Component {
  private backgroundLayer!: Node;
  private backgroundImageNode?: Node;
  private backgroundSprite?: Sprite;
  private backgroundAtmosphereNode?: Node;
  private backgroundAtmosphereGraphics?: Graphics;
  private backgroundAtmosphereTime = 0;
  private menuLayer!: Node;
  private resultLayer!: Node;
  private fishLayer!: Node;
  private bulletLayer!: Node;
  private netLayer!: Node;
  private effectLayer!: Node;
  private uiLayer!: Node;
  private cannonAnchor!: Node;
  private cannon!: CannonController;
  private hud!: HUDController;
  private pool!: PoolManager;

  private readonly bullets: BulletController[] = [];
  private readonly fish: FishController[] = [];
  private readonly nets: NetController[] = [];
  private readonly floatingTexts: FloatingTextController[] = [];
  private readonly rewardCoins: RewardCoinParticle[] = [];
  private readonly hitImpactParticles: HitImpactParticle[] = [];
  private readonly catchPressure = new Map<FishController, number>();
  private readonly fishTideIdByFish = new Map<FishController, string>();
  private readonly pressureFeedbackAt = new Map<FishController, number>();
  private readonly rhythmStageByFish = new Map<FishController, number>();
  private readonly sceneLayerNodes: Node[] = [];
  private readonly sceneLayerSprites: Sprite[] = [];
  private readonly sceneLayerDriftSpeeds: number[] = [];

  private readonly scoreSystem = new ScoreSystem();
  private readonly spawnSystem = new SpawnSystem();
  private guestSave = GuestSaveService.createDefault();
  private saveMode: SaveMode = 'guest';
  private accountUser: AccountUser | null = null;
  private accountSave: AccountSaveData | null = null;
  private accountSaveTimer = 0;
  private accountSaveDirty = false;
  private accountSavePending: Promise<void> | null = null;
  private accountGateDismissed = false;

  private gameMode: GameMode = 'single';
  private network: WebSocketClient | null = null;
  private localPlayerId = '';
  private roomId = 'demo';
  private serverUrl = 'ws://localhost:8080';
  private inputSeq = 0;
  private lastAimSentAt = 0;
  private networkFeverRatio = 0;
  private networkFeverActive = false;
  private roomGoal: RoomGoalState | null = null;
  private roomTasks: RoomTaskState[] = [];
  private roomSettlement: RoomSettlementState | null = null;
  private roomRareSizeLeaderboard: RoomRareSizeLeaderboardEntry[] = [];
  private friendRareSizeLeaderboard: RoomRareSizeLeaderboardEntry[] = [];
  private quickPhraseIndex = 0;
  private multiplayerActionIndex = 0;
  private readonly multiplayerPlayers = new Map<string, PublicPlayerState>();
  private readonly networkBulletsById = new Map<number, BulletController>();

  private aimPoint = new Vec3(0, 140, 0);
  private currentLevel = 1;
  private fireCooldown = 0;
  private skillCooldown = 0;
  private skillActiveTime = 0;
  private skillEffectType = '';
  private holdingFire = false;
  private initialized = false;
  private backgroundFeverState: boolean | null = null;
  private selectedThemeId = 'reef_day';
  private currentThemeId = 'reef_day';
  private selectedInitialCannonLevel = 1;
  private activeChallenge: ChallengeConfig | null = null;
  private activeChallengeStartedAt = 0;
  private pendingMenuModule: MenuModule = 'map';
  private sessionStartedAt = 0;
  private sessionStats: SessionStats = this.createEmptySessionStats();
  private firstBattleGoalSessionActive = false;
  private tutorialStep: TutorialStep = 'idle';
  private tutorialStepTime = 0;
  private tutorialAimMoved = false;
  private inputManager: InputManager | null = null;
  private tutorialManager: TutorialManager | null = null;
  private bossManager: BossManager | null = null;
  private dailyTaskManager: DailyTaskManager | null = null;
  private reliefClaimedThisSession = false;
  private fishTideBgmTime = 0;
  private fishTideBgmActive = false;
  private fishTideRestoreBgmPath = '';
  private fishTideRestoreVolume = 0.68;
  private bossBgmActive = false;
  private bossRestoreBgmPath = '';
  private bossRestoreVolume = 0.68;
  private activeFishTideLabel = '';
  private activeMapWeather: MapWeatherEventConfig | null = null;
  private activeMapWeatherTime = 0;
  private activeMapZone: MapZoneConfig | null = null;
  private activeMapZoneTime = 0;
  private mapEventTriggeredThisSession = false;
  private mapZoneTriggeredThisSession = false;
  private fishTideStartEarned = 0;
  private fishTideStartCaught = 0;
  private fishTideVisualActive = false;
  private lastCenterNoticeAt = 0;
  private lastCenterNoticeKey = '';
  private feverRewardTracking = false;
  private feverStartEarned = 0;
  private feverStartCaught = 0;
  private readonly bossEscapeAt = new Map<FishController, number>();
  private readonly bossCountdownHintAt = new Map<FishController, number>();
  private readonly bossHitCountByFish = new Map<FishController, number>();
  private readonly bossPhaseByFish = new Map<FishController, string>();
  private readonly bossWeakPointUntil = new Map<FishController, number>();
  private readonly bossWeakPointHitsByFish = new Map<FishController, number>();
  private readonly frozenFishUntil = new Map<FishController, number>();
  private readonly shieldHitsRemaining = new Map<FishController, number>();
  private recentSpecialCapture: { special: SpecialFishType; at: number } | null = null;
  private readonly fishTideBgmPath = 'audio/bgm/wreck_treasure_tension_loop';
  private readonly bossBgmPath = 'audio/bgm/boss_tension_intense_loop';
  private lastCaptureAt = 0;
  private burstCaptureCount = 0;
  private shakeTime = 0;
  private shakePower = 0;
  private width = 1280;
  private height = 720;
  private orientationOverlay: Node | null = null;
  private orientationOverlayWidth = 0;
  private orientationOverlayHeight = 0;
  private fishArchiveOverlay: Node | null = null;
  private feedbackOverlay: Node | null = null;
  private feedbackInput: EditBox | null = null;
  private feedbackStatusLabel: Label | null = null;
  private feedbackSource: FeedbackSource = 'battle_hud';
  private feedbackCategory: FeedbackCategory = 'other';
  private feedbackSubmitting = false;
  private feedbackLastStatus = '';
  private readonly battleFishPreviewPromises = new Map<string, Promise<SpriteFrame | null>>();

  async start(): Promise<void> {
    try {
      this.updateCanvasMetrics();
      this.ensureCanvasRoot();
      await ConfigService.loadAll();
      AudioManager.init(this.node);
      this.resetGuestSave();
      this.configureGameMode();
      this.syncProfilerVisibility();
      AccountSaveService.setBaseUrl(this.resolveApiBaseUrl());
      AnalyticsService.setBaseUrl(this.resolveApiBaseUrl());
      FeedbackService.setBaseUrl(this.resolveApiBaseUrl());
      AnalyticsService.startSession();
      this.applyCurrentAudio();
      void this.preloadAudio().catch((error) => console.warn('Audio preload failed', error));
      this.resolveInitialMapSelection();
      this.resolveInitialCannonSelection();
      this.applyCurrentEconomy();
      this.showMainMenu();
      this.initManagers();
      this.registerSmokeBridge();
      this.updateOrientationOverlay();
      this.scheduleOnce(() => this.syncProfilerVisibility(), 0);
      void this.restoreAccountSession();
    } catch (error) {
      console.error('Game startup failed', error);
      AnalyticsService.logException(error, { area: 'game_start' });
      this.showStartupError(error);
    }
  }

  private initManagers(): void {
    this.inputManager = new InputManager({
      width: this.width,
      height: this.height,
      getWidth: () => this.width,
      getHeight: () => this.height,
    });
    this.inputManager.setCallbacks({
      onFire: () => this.tryFire(),
      onLevelChange: (delta) => this.setLevel(this.currentLevel + delta),
      onLevelDirect: (level) => this.setLevel(level),
      onResetGame: () => { this.resetGame(true); this.saveCurrentEconomy(); },
      onAimMoved: () => this.onTutorialAimMoved(),
    });

    this.tutorialManager = new TutorialManager({
      setHint: (msg) => this.hud?.setHint(msg),
      addReward: (coins) => this.scoreSystem?.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + coins),
      patchSave: (patch) => this.patchCurrentSave(patch as any),
      trackAnalytics: (event, data) => AnalyticsService.track(event, data),
      showFloatingText: (text) => this.showFloatingText(text, new Color(255, 232, 128, 255), new Vec3(0, 112, 0)),
    });

    this.bossManager = new BossManager({
      setHint: (msg) => this.hud?.setHint(msg),
      showFloatingText: (text, color, position) => this.showFloatingText(text, color ? new Color(color.r, color.g, color.b, color.a) : new Color(255, 255, 255, 255), position ? new Vec3(position.x, position.y, position.z) : new Vec3(0, 0, 0)),
      playSfx: (path, volume, priority) => AudioManager.playSfx(path, volume ?? 0.8, priority ?? 'normal'),
      playBgm: (path, volume) => AudioManager.playBgm(path, volume ?? 0.68),
      restoreBgm: () => this.resetBossBgm(true),
      getPhaseConfig: (fishConfigId) => ConfigService.getBossPhaseConfig(fishConfigId),
    });

    this.dailyTaskManager = new DailyTaskManager();
  }

  onEnable(): void {
    input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.on(Input.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
    input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
  }

  onDisable(): void {
    input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
    input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
    input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
    input.off(Input.EventType.MOUSE_WHEEL, this.onMouseWheel, this);
    input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
    input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
    input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
    input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    this.network?.close();
    this.network = null;
    void this.flushAccountSave();
  }

  update(dt: number): void {
    if (this.updateCanvasMetrics()) {
      this.onCanvasMetricsChanged();
    }
    this.updateOrientationOverlay();
    this.updateAccountSave(dt);
    if (!this.initialized || this.isPortraitBlocked()) {
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.skillActiveTime = Math.max(0, this.skillActiveTime - dt);
    if (this.skillActiveTime === 0) {
      this.skillEffectType = '';
    }
    if (this.gameMode === 'single') {
      const feverWasActive = this.scoreSystem.isFeverActive();
      this.scoreSystem.tick(dt);
      this.updateFeverEvent(feverWasActive);
    }
    this.cannon.aimAt(this.aimPoint);
    if (this.gameMode === 'multi') {
      this.sendAim(dt);
    }

    if (this.holdingFire) {
      this.tryFire();
    }

    if (this.updateChallengeTimer()) {
      return;
    }

    const difficulty = ConfigService.getDifficulty(this.scoreSystem.score);
    const spawnDifficulty = this.getSpawnDifficulty(difficulty);
    const waves = ConfigService.getSpawnWaves(difficulty.phase);
    const spawnResult = this.spawnSystem.tick(
      dt,
      spawnDifficulty,
      waves,
      this.getFishTidesForCurrentState(difficulty.phase),
      this.getSpawnFishPoolForCurrentTheme(),
      this.fish.length,
      this.width,
      this.height,
      this.getMaxActiveFish(),
    );

    if (spawnResult.tideWarning) {
      this.onFishTideWarning(spawnResult.tideWarning.label);
    }
    if (spawnResult.tideStarted) {
      this.onFishTideStarted(spawnResult.tideStarted.id, spawnResult.tideStarted.label, spawnResult.tideStarted.count);
    }

    for (const spawn of spawnResult.spawns) {
      const config = ConfigService.getFishById(spawn.fishId);
      this.spawnFish(config, spawn.startX, spawn.startY, spawn.endX, spawn.endY, spawn.facing, spawn.delay, spawn.tideId);
    }

    this.updateTutorial(dt);
    this.updateBullets(dt);
    this.updateFish(dt, difficulty);
    this.updateNets(dt);
    this.updateFloatingTexts(dt);
    this.updateHitImpactParticles(dt);
    this.updateRewardCoins(dt);
    this.updateFishTideBgm(dt);
    this.updateBossBgm();
    this.updateMapEcosystem(dt);
    this.updateSceneAtmosphere(dt);
    this.updateHud();
    this.updateScreenShake(dt);
  }

  private updateCanvasMetrics(): boolean {
    const visibleSize = view.getVisibleSize();
    const previousWidth = this.width;
    const previousHeight = this.height;
    if (visibleSize.width > 0 && visibleSize.height > 0) {
      this.width = Math.max(960, visibleSize.width);
      this.height = Math.max(540, visibleSize.height);
    }
    return previousWidth !== this.width || previousHeight !== this.height;
  }

  private getUiScale(): number {
    return Math.min(1, this.width / 1280, this.height / 720);
  }

  private applyAdaptiveUiScale(node: Node): void {
    const scale = this.getUiScale();
    node.setScale(scale, scale, 1);
  }

  private ensureCanvasRoot(): void {
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(this.width, this.height);
  }

  private onCanvasMetricsChanged(): void {
    this.ensureCanvasRoot();
    if (this.menuLayer?.isValid) {
      this.applyAdaptiveUiScale(this.menuLayer);
    }
    if (this.uiLayer?.isValid) {
      this.uiLayer.getChildByName('HUD')?.setScale(this.getUiScale(), this.getUiScale(), 1);
    }
    if (this.resultLayer?.isValid) {
      this.applyAdaptiveUiScale(this.resultLayer);
    }
    if (this.backgroundLayer?.isValid) {
      this.backgroundLayer.getComponent(UITransform)?.setContentSize(this.width, this.height);
      this.sceneLayerNodes.forEach((node) => node.getComponent(UITransform)?.setContentSize(this.width, this.height));
      this.drawBackground();
    }
    this.closeMapFishArchiveOverlay();
    this.closeFeedbackOverlay();
  }

  private syncProfilerVisibility(): void {
    if (this.isDebugLaunch()) {
      profiler.showStats();
      return;
    }
    profiler.hideStats();
  }

  private isPortraitBlocked(): boolean {
    const viewportWidth = window.visualViewport?.width || window.innerWidth || 0;
    const viewportHeight = window.visualViewport?.height || window.innerHeight || 0;
    if (viewportWidth > 0 && viewportHeight > 0) {
      return !this.isDebugLaunch() && viewportHeight > viewportWidth * 1.18;
    }
    const frameSize = view.getFrameSize();
    if (frameSize.width > 0 && frameSize.height > 0) {
      return !this.isDebugLaunch() && frameSize.height > frameSize.width * 1.18;
    }
    const visibleSize = view.getVisibleSize();
    const rawWidth = visibleSize.width > 0 ? visibleSize.width : this.width;
    const rawHeight = visibleSize.height > 0 ? visibleSize.height : this.height;
    return !this.isDebugLaunch() && rawHeight > rawWidth * 1.18;
  }

  private updateOrientationOverlay(): void {
    const blocked = this.isPortraitBlocked();
    if (!blocked) {
      if (this.orientationOverlay?.isValid) {
        this.orientationOverlay.active = false;
      }
      return;
    }

    const overlay = this.ensureOrientationOverlay();
    overlay.active = true;
    overlay.setSiblingIndex(this.node.children.length - 1);
    const transform = overlay.getComponent(UITransform) ?? overlay.addComponent(UITransform);
    transform.setContentSize(this.width, this.height);
    if (this.orientationOverlayWidth !== this.width || this.orientationOverlayHeight !== this.height || overlay.children.length === 0) {
      this.drawOrientationOverlay(overlay);
      this.orientationOverlayWidth = this.width;
      this.orientationOverlayHeight = this.height;
    }
  }

  private ensureOrientationOverlay(): Node {
    if (this.orientationOverlay?.isValid) {
      return this.orientationOverlay;
    }
    const node = this.ensureChild('OrientationOverlay');
    node.addComponent(BlockInputEvents);
    this.orientationOverlay = node;
    return node;
  }

  private drawOrientationOverlay(overlay: Node): void {
    overlay.removeAllChildren();
    const graphics = overlay.getComponent(Graphics) ?? overlay.addComponent(Graphics);
    graphics.clear();
    graphics.fillColor = new Color(0, 12, 26, 242);
    graphics.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    graphics.fill();
    graphics.fillColor = new Color(5, 50, 78, 242);
    graphics.roundRect(-310, -138, 620, 276, 30);
    graphics.fill();
    graphics.strokeColor = new Color(102, 232, 255, 235);
    graphics.lineWidth = 3;
    graphics.roundRect(-310, -138, 620, 276, 30);
    graphics.stroke();

    const title = this.createOverlayLabel('请横屏游玩', 0, 52, 46, new Color(255, 246, 196, 255), 520, 64, overlay);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const detail = this.createOverlayLabel('当前版本按横屏街机捕鱼设计。\n旋转设备后画面和按钮会恢复完整。', 0, -10, 20, new Color(214, 246, 255, 255), 500, 76, overlay);
    detail.horizontalAlign = HorizontalTextAlignment.CENTER;
    const hint = this.createOverlayLabel('桌面端可继续使用宽屏窗口体验。', 0, -78, 18, new Color(126, 238, 255, 255), 460, 34, overlay);
    hint.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createOverlayLabel(text: string, x: number, y: number, fontSize: number, color: Color, width: number, height: number, parent: Node): Label {
    const node = new Node('OrientationLabel');
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.color = color;
    label.fontSize = fontSize;
    label.lineHeight = fontSize + 8;
    label.enableWrapText = true;
    label.overflow = Label.Overflow.SHRINK;
    return label;
  }

  private registerSmokeBridge(): void {
    const scope = globalThis as unknown as {
      __captureFishSmokeBridge?: {
        getState: () => Record<string, unknown>;
        getFeedbackState: () => Record<string, unknown>;
        enterMap: (themeId?: string) => Record<string, unknown>;
        fire: (count?: number) => Record<string, unknown>;
        openMenu: (module?: MenuModule) => Record<string, unknown>;
        openProductLobby: (module?: MenuModule) => Record<string, unknown>;
        openFeedback: (source?: FeedbackSource) => Record<string, unknown>;
        submitFeedback: (message: string, category?: FeedbackCategory, source?: FeedbackSource) => Record<string, unknown>;
        exitBattle: () => Record<string, unknown>;
      };
    };
    const state = () => ({
      bridgeVersion: 4,
      initialized: this.initialized,
      themeId: this.currentThemeId,
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      fishCount: this.fish.length,
      bulletCount: this.bullets.length,
      netCount: this.nets.length,
      floatingTextCount: this.floatingTexts.length,
      resultVisible: this.resultLayer?.active === true,
      menuVisible: this.menuLayer?.active === true,
      portraitBlocked: this.isPortraitBlocked(),
      sceneReady: this.menuLayer?.active === true || this.resultLayer?.active === true || this.initialized,
      accountGateDismissed: this.accountGateDismissed,
      saveBytes: JSON.stringify(this.getCurrentSave()).length,
      trackedGoal: this.getCurrentSave().trackedGoal,
      feedbackOpen: this.feedbackOverlay?.active === true,
      feedbackSource: this.feedbackSource,
      feedbackCategory: this.feedbackCategory,
      feedbackStatus: this.feedbackLastStatus,
    });
    scope.__captureFishSmokeBridge = {
      getState: state,
      getFeedbackState: () => this.getFeedbackBridgeState(),
      enterMap: (themeId = this.selectedThemeId) => {
        if (this.isPortraitBlocked()) {
          return state();
        }
        if (!this.initialized) {
          this.startFishing(themeId);
        }
        return state();
      },
      fire: (count = 1) => {
        if (this.isPortraitBlocked()) {
          return state();
        }
        for (let index = 0; index < Math.max(1, Math.min(12, Math.floor(count))); index += 1) {
          this.fireCooldown = 0;
          this.tryFire();
        }
        return state();
      },
      openMenu: (module = 'map') => {
        if (this.initialized) {
          this.returnToMenu();
        }
        this.showMainMenu(module);
        return state();
      },
      openProductLobby: (module = 'map') => {
        if (this.initialized) {
          this.returnToMenu();
        }
        this.accountGateDismissed = true;
        this.showMainMenu(module);
        return state();
      },
      openFeedback: (source = 'battle_hud') => {
        this.openFeedbackOverlay(source);
        return this.getFeedbackBridgeState();
      },
      submitFeedback: (message: string, category: FeedbackCategory = 'other', source: FeedbackSource = 'battle_hud') => {
        this.openFeedbackOverlay(source, message, category, false);
        void this.submitFeedback();
        return this.getFeedbackBridgeState();
      },
      exitBattle: () => {
        if (this.initialized) {
          this.returnToMenu();
        }
        return state();
      },
    };
  }

  private showStartupError(error: unknown): void {
    const node = this.ensureChild('StartupError');
    node.removeAllChildren();
    node.setPosition(0, 0, 0);
    const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    graphics.clear();
    graphics.fillColor = new Color(24, 35, 55, 255);
    graphics.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    graphics.fill();

    const labelNode = new Node('StartupErrorLabel');
    labelNode.layer = node.layer;
    labelNode.setParent(node);
    labelNode.addComponent(UITransform).setContentSize(960, 180);
    const label = labelNode.addComponent(Label);
    label.string = `游戏启动失败：${error instanceof Error ? error.message : String(error)}`;
    label.color = new Color(255, 228, 160, 255);
    label.fontSize = 26;
    label.lineHeight = 34;
  }

  private async preloadAudio(): Promise<void> {
    await AudioManager.preload(this.collectAudioPaths());
  }

  private collectAudioPaths(): string[] {
    return [
      ...ConfigService.getSceneThemes().map((theme) => theme.bgm),
      this.fishTideBgmPath,
      this.bossBgmPath,
      ...ConfigService.getEffects().map((effect) => effect.sfx),
      ...ConfigService.getSceneThemes().flatMap((theme) => theme.ambientEffectIds.map((effectId) => ConfigService.getEffectById(effectId).sfx)),
      ...ConfigService.getCannonLevels().map((level) => level.visual?.fireSfx),
      'audio/sfx/combo_stage',
      'audio/sfx/combo_10_arcade',
      'audio/sfx/boss_entry_stinger',
      'audio/sfx/boss_capture',
      'audio/sfx/boss_phase_shift',
      'audio/sfx/boss_weakness_open',
      'audio/sfx/fish_tide_warning',
      'audio/sfx/fish_tide_start',
      'audio/sfx/ui_click_soft',
      'audio/sfx/ui_start_gold',
      'audio/sfx/coin_fly_loop',
      'audio/sfx/coins_insufficient',
      'audio/sfx/relief_coin',
      'audio/sfx/low_coin_risk',
      'audio/sfx/hit_shield',
      'audio/sfx/shield_break_bright',
      'audio/sfx/multiplier_up',
      'audio/sfx/multiplier_down',
      'audio/sfx/reward_claim_gold',
      'audio/sfx/rare_fish_appear',
      'audio/sfx/activity_target_tick',
      'audio/sfx/settlement_summary',
      'audio/sfx/special_freeze',
      'audio/sfx/special_lightning',
      'audio/sfx/special_multiplier',
    ].filter((path): path is string => Boolean(path));
  }

  private playSceneBgm(themeId = this.currentThemeId, force = false): void {
    if ((this.fishTideBgmActive || this.bossBgmActive) && !force) {
      return;
    }
    const theme = ConfigService.getSceneThemeById(themeId);
    AudioManager.playBgm(theme.bgm);
    const ambient = theme.ambientEffectIds.map((effectId) => ConfigService.getEffectById(effectId)).find((effect) => Boolean(effect.sfx));
    AudioManager.playSfx(ambient?.sfx, 0.26, 'ambient', 9);
  }

  private configureGameMode(): void {
    const params = this.getLaunchParams();
    this.gameMode = params.get('multi') === '1' ? 'multi' : 'single';
    this.roomId = params.get('room') || 'demo';
    this.serverUrl = params.get('server') || 'ws://localhost:8080';
  }

  private loadGuestSave(): void {
    this.guestSave = GuestSaveService.load();
  }

  private resetGuestSave(): void {
    const previous = this.guestSave ?? GuestSaveService.load();
    this.guestSave = GuestSaveService.save(GuestSaveService.createFreshGuestSave(previous));
  }

  private resolveApiBaseUrl(): string {
    const params = this.getLaunchParams();
    const requestedApi = params.get('api');
    if (requestedApi) {
      return requestedApi;
    }
    if (this.serverUrl.startsWith('wss://')) {
      return `https://${this.serverUrl.slice(6)}`;
    }
    if (this.serverUrl.startsWith('ws://')) {
      return `http://${this.serverUrl.slice(5)}`;
    }
    return 'http://localhost:8080';
  }

  private getCurrentSave(): GuestSaveData | AccountSaveData {
    return this.saveMode === 'account' && this.accountSave ? this.accountSave : this.guestSave;
  }

  private isNewPlayerProtectionActive(): boolean {
    if (this.gameMode !== 'single') {
      return false;
    }
    const save = this.getCurrentSave();
    return !save.tutorialCompleted || !save.firstBattleCompleted;
  }

  private isDebugLaunch(): boolean {
    const params = this.getLaunchParams();
    return params.get('debug') === '1' || params.get('dev') === '1';
  }

  private getNoviceThemeId(): string {
    const themes = ConfigService.getSceneThemes();
    return themes.find((theme) => theme.id === 'reef_day' && this.isThemeUnlocked(theme))?.id
      ?? themes.find((theme) => this.isThemeUnlocked(theme))?.id
      ?? themes[0]?.id
      ?? 'reef_day';
  }

  private getConfiguredCannonBounds(): { min: number; max: number } {
    const levels = ConfigService.getCannonLevels();
    const min = levels[0]?.level ?? 1;
    return { min, max: levels[levels.length - 1]?.level ?? min };
  }

  private getOwnedCannonLevel(): number {
    const { min, max } = this.getConfiguredCannonBounds();
    return Math.max(min, Math.min(max, this.getCurrentSave().ownedCannonLevel));
  }

  private getMaxAllowedCannonLevel(): number {
    const { min, max } = this.getConfiguredCannonBounds();
    const challengeCap = this.activeChallenge?.cannonLevelCap ?? max;
    const progressionMax = Math.min(max, challengeCap, this.getOwnedCannonLevel());
    return this.isNewPlayerProtectionActive() ? Math.min(progressionMax, Math.max(min, 3)) : progressionMax;
  }

  private clampCannonLevel(level: number): number {
    const { min } = this.getConfiguredCannonBounds();
    return Math.max(min, Math.min(this.getMaxAllowedCannonLevel(), level));
  }

  private getTotalChallengeStars(): number {
    return Object.values(this.getCurrentSave().challengeProgress).reduce((sum, progress) => sum + progress.bestStars, 0);
  }

  private getProgressScore(): number {
    return Math.max(this.scoreSystem.score, this.getCurrentSave().score);
  }

  private getCannonUnlockMaterialName(materialId: string): string {
    if (materialId === 'cannon_core') {
      return '炮台核心';
    }
    return materialId;
  }

  private evaluateNextCannonUnlock(): CannonUnlockEvaluation | null {
    const config = ConfigService.getNextCannonUnlockConfig(this.getOwnedCannonLevel());
    if (!config) {
      return null;
    }
    const score = this.getProgressScore();
    const coins = this.scoreSystem.coins;
    const totalChallengeStars = this.getTotalChallengeStars();
    const materials = this.getCurrentSave().cannonMaterials;
    const requirements: CannonUnlockRequirementView[] = [];
    const issues: string[] = [];

    const coinMet = coins >= config.unlockCoins;
    requirements.push({
      label: '金币',
      detail: `${coins}/${config.unlockCoins}`,
      met: coinMet,
    });
    if (!coinMet) {
      issues.push(`金币不足：升级到 ${config.level}x 需要 ${config.unlockCoins} 金币。`);
    }

    const scoreMet = score >= config.requireScore;
    requirements.push({
      label: '积分',
      detail: `${score}/${config.requireScore}`,
      met: scoreMet,
    });
    if (!scoreMet) {
      issues.push(`积分不足：升级到 ${config.level}x 需要 ${config.requireScore} 积分。`);
    }

    if (config.requireThemeId) {
      const theme = ConfigService.getSceneThemeById(config.requireThemeId);
      const themeMet = score >= (theme.unlockScore ?? 0);
      requirements.push({
        label: '海域',
        detail: `${theme.name} ${themeMet ? '已解锁' : '未解锁'}`,
        met: themeMet,
      });
      if (!themeMet) {
        issues.push(`海域进度不足：需要解锁 ${theme.name}。`);
      }
    }

    if (config.requireChallengeStars > 0) {
      const challengeStarsMet = totalChallengeStars >= config.requireChallengeStars;
      requirements.push({
        label: '星数',
        detail: `${totalChallengeStars}/${config.requireChallengeStars}`,
        met: challengeStarsMet,
      });
      if (!challengeStarsMet) {
        issues.push(`挑战星数不足：升级到 ${config.level}x 需要 ${config.requireChallengeStars} 星。`);
      }
    }

    for (const material of config.requireMaterials) {
      const owned = materials[material.materialId] ?? 0;
      const met = owned >= material.count;
      const materialName = this.getCannonUnlockMaterialName(material.materialId);
      requirements.push({
        label: materialName,
        detail: `${owned}/${material.count}`,
        met,
      });
      if (!met) {
        issues.push(`${materialName}不足：升级到 ${config.level}x 需要 ${material.count} 个。`);
      }
    }

    return {
      config,
      level: config.level,
      unlockCoins: config.unlockCoins,
      canUnlock: issues.length === 0,
      primaryIssue: issues[0],
      requirements,
      issues,
    };
  }

  private getNextCannonUnlockInfo(): CannonUnlockInfoView | null {
    const evaluation = this.evaluateNextCannonUnlock();
    if (!evaluation) {
      return null;
    }
    return {
      level: evaluation.level,
      unlockCoins: evaluation.unlockCoins,
      canUnlock: evaluation.canUnlock,
      primaryIssue: evaluation.primaryIssue,
      requirements: evaluation.requirements,
    };
  }

  private createEmptySessionStats(): SessionStats {
    return {
      fireCount: 0,
      spentCoins: 0,
      earnedCoins: 0,
      caughtFish: 0,
      rareFish: 0,
      highestCombo: 0,
      fishTideCount: 0,
      feverCount: 0,
      treasureCaught: 0,
      bombCaught: 0,
      bossCaught: 0,
      maxCannonLevelUsed: 1,
      averageSpendPerMinute: 0,
      averageEarnPerMinute: 0,
      highLevelHits: 0,
    };
  }

  private resetSessionStats(): void {
    this.sessionStartedAt = Date.now();
    this.sessionStats = this.createEmptySessionStats();
    this.lastCaptureAt = 0;
    this.burstCaptureCount = 0;
  }

  private collectResultStats(): ResultPanelStats {
    const durationSeconds = Math.max(0, Math.round((Date.now() - this.sessionStartedAt) / 1000));
    const minutes = Math.max(1 / 60, durationSeconds / 60);
    return {
      ...this.sessionStats,
      durationSeconds,
      averageSpendPerMinute: Math.round(this.sessionStats.spentCoins / minutes),
      averageEarnPerMinute: Math.round(this.sessionStats.earnedCoins / minutes),
      settlementTags: this.getSettlementTags(),
      nextStepRecommendation: this.getResultNextStepRecommendation(),
    };
  }

  private getFirstBattleGoals(): { title: string; progress: number; target: number; done: boolean }[] {
    if (!this.firstBattleGoalSessionActive) {
      return [];
    }
    const rewardClaimed = this.getCurrentSave().tutorialRewardClaimed || this.getCurrentSave().firstBattleCompleted;
    return [
      { title: '开火', progress: this.sessionStats.fireCount, target: 5, done: this.sessionStats.fireCount >= 5 },
      { title: '捕获', progress: this.sessionStats.caughtFish, target: 3, done: this.sessionStats.caughtFish >= 3 },
      { title: '奖励', progress: rewardClaimed ? 1 : 0, target: 1, done: rewardClaimed },
    ];
  }

  private getResultNextStepRecommendation(): string {
    const dailyRewardReady = this.getDailyTaskViews().some((task) => !task.claimed && task.progress >= task.target)
      || this.getWeeklyTaskViews().some((task) => !task.claimed && task.progress >= task.target);
    if (dailyRewardReady) {
      return '去奖励中心领取目标奖励，再开下一局。';
    }
    if (!this.getCurrentSave().firstBattleCompleted || this.sessionStats.caughtFish < 3) {
      return '再来一局浅海练手，完成 3 条捕获目标。';
    }
    if (this.evaluateNextCannonUnlock()?.canUnlock) {
      return '升级炮台后挑战更高价值鱼群。';
    }
    if (this.sessionStats.caughtFish > 0) {
      return '查看图鉴新鱼记录，追踪下一条成长目标。';
    }
    return '回到浅海继续练习，优先锁定小鱼和宝藏鱼。';
  }

  private getSettlementTags(): string[] {
    const tags: string[] = [];
    if (this.sessionStats.bossCaught > 0) {
      tags.push('Boss压制');
    }
    if (this.sessionStats.fishTideCount > 0) {
      tags.push('鱼潮收益');
    }
    if (this.activeChallenge) {
      tags.push('挑战推进');
    }
    if (this.getPrecisionScore({ ...this.sessionStats, durationSeconds: 0 }) >= 160) {
      tags.push('精准提升');
    }
    if (this.sessionStats.earnedCoins >= this.sessionStats.spentCoins) {
      tags.push('金币回稳');
    }
    if (this.mapEventTriggeredThisSession || this.mapZoneTriggeredThisSession) {
      tags.push('地图生态');
    }
    return tags.length > 0 ? tags : ['继续冲刺'];
  }

  private collectMultiplayerResultStats(stats: ResultPanelStats): ResultPanelStats {
    const multiplayerAwards = this.collectMultiplayerAwards();
    return multiplayerAwards.length > 0 ? { ...stats, multiplayerAwards } : stats;
  }

  private updateChallengeTimer(): boolean {
    if (!this.activeChallenge) {
      return false;
    }
    const elapsed = (Date.now() - this.activeChallengeStartedAt) / 1000;
    const remaining = Math.max(0, Math.ceil(this.activeChallenge.durationSeconds - elapsed));
    if (remaining > 0) {
      if (remaining <= 10) {
        this.hud.setHint(`挑战倒计时 ${remaining}s，冲刺更高星级！`);
      }
      return false;
    }
    this.hud.setHint('挑战时间到，正在结算星级。');
    this.returnToMenu();
    return true;
  }

  private applyMapMasterySettlement(stats: ResultPanelStats): void {
    if (this.gameMode !== 'single') {
      return;
    }
    const ecosystem = ConfigService.getMapEcosystem(this.currentThemeId);
    if (!ecosystem) {
      return;
    }
    const save = this.getCurrentSave();
    const current = save.mapMastery[this.currentThemeId] ?? {
      xp: 0,
      level: 1,
      weatherEvents: {},
      zones: {},
      tasks: {},
      bossDefeats: 0,
      maxFishSize: 0,
      rewardClaims: {},
    };
    const tasks = { ...current.tasks };
    let xp = current.xp + Math.max(10, Math.floor(stats.caughtFish * 3 + stats.earnedCoins / 12 + stats.bossCaught * 45));
    for (const task of ecosystem.tasks) {
      const progress = Math.min(task.target, (tasks[task.id] ?? 0) + this.getMapTaskProgress(task.source, stats));
      if (progress >= task.target && (tasks[task.id] ?? 0) < task.target) {
        xp += task.rewardXp;
      }
      tasks[task.id] = progress;
    }
    const level = Math.max(1, Math.floor(xp / 180) + 1);
    const rewardClaims = { ...current.rewardClaims };
    let coins = 0;
    for (const reward of ecosystem.masteryRewards) {
      const key = `${this.currentThemeId}:${reward.level}`;
      if (level >= reward.level && !rewardClaims[key]) {
        rewardClaims[key] = true;
        coins += reward.coins;
      }
    }
    if (coins > 0) {
      this.scoreSystem.setEconomy(this.scoreSystem.score + coins, this.scoreSystem.coins + coins);
    }
    const mapMastery = {
      ...save.mapMastery,
      [this.currentThemeId]: {
        xp,
        level,
        weatherEvents: this.activeMapWeather ? { ...current.weatherEvents, [this.activeMapWeather.id]: (current.weatherEvents[this.activeMapWeather.id] ?? 0) + 1 } : current.weatherEvents,
        zones: this.activeMapZone ? { ...current.zones, [this.activeMapZone.id]: (current.zones[this.activeMapZone.id] ?? 0) + 1 } : current.zones,
        tasks,
        bossDefeats: current.bossDefeats + stats.bossCaught,
        maxFishSize: Math.max(current.maxFishSize, ...Object.values(save.rareSizeRecords).map((record) => record.size), 0),
        rewardClaims,
      },
    };
    this.patchCurrentSave({ score: this.scoreSystem.score, coins: this.scoreSystem.coins, mapMastery });
  }

  private getMapTaskProgress(source: 'caughtFish' | 'earnedCoins' | 'fishTideCount' | 'bossCaught' | 'treasureCaught', stats: ResultPanelStats): number {
    return stats[source];
  }

  private applyChallengeSettlement(stats: ResultPanelStats): void {
    const challenge = this.activeChallenge;
    if (!challenge || this.gameMode !== 'single') {
      return;
    }
    const ruleResults = challenge.starRules.map((rule) => {
      const metricValue = this.getChallengeMetricValue(rule.metric, stats);
      return {
        stars: rule.stars,
        metricLabel: this.getChallengeMetricLabel(rule.metric),
        metricValue,
        target: rule.target,
        passed: metricValue >= rule.target,
      };
    });
    const stars = ruleResults.filter((rule) => rule.passed).reduce((value, rule) => Math.max(value, rule.stars), 0);
    const bestRuleValue = ruleResults.reduce((value, rule) => Math.max(value, rule.metricValue), 0);
    const precisionScore = this.getPrecisionScore(stats);
    const save = this.getCurrentSave();
    const previous = save.challengeProgress[challenge.id];
    const bestStars = Math.max(previous?.bestStars ?? 0, stars);
    const bestMetric = Math.max(previous?.bestMetric ?? 0, bestRuleValue);
    const challengeProgress = {
      ...save.challengeProgress,
      [challenge.id]: { bestStars, bestMetric, completedAt: Date.now() },
    };
    const challengeRewardClaims = { ...save.challengeRewardClaims };
    const cannonMaterials = { ...save.cannonMaterials };
    const unlockedTitleIds = [...save.unlockedTitleIds];
    let rewardCoins = 0;
    const messages: string[] = [];
    for (const reward of challenge.rewards.filter((item) => item.stars <= stars).sort((left, right) => left.stars - right.stars)) {
      const key = this.getChallengeRewardKey(challenge.id, reward.stars);
      if (challengeRewardClaims[key]) {
        continue;
      }
      challengeRewardClaims[key] = true;
      rewardCoins += reward.coins;
      if (reward.materialId && reward.materialCount) {
        cannonMaterials[reward.materialId] = (cannonMaterials[reward.materialId] ?? 0) + reward.materialCount;
        messages.push(`${reward.stars}星材料：${reward.materialId} x${reward.materialCount}`);
      }
      if (reward.titleId && !unlockedTitleIds.includes(reward.titleId)) {
        unlockedTitleIds.push(reward.titleId);
        messages.push(`${reward.stars}星称号解锁：${reward.titleId}`);
      }
    }
    const noBankruptcyStreak = this.updateChallengeNoBankruptcyStreak(challenge, stats);
    const precisionStats = this.updatePrecisionStats(challenge, precisionScore);
    if (rewardCoins > 0) {
      this.scoreSystem.setEconomy(this.scoreSystem.score + rewardCoins, this.scoreSystem.coins + rewardCoins);
      messages.unshift(`挑战奖励金币 +${rewardCoins}`);
    }
    if (stars > (previous?.bestStars ?? 0)) {
      messages.unshift(`新纪录：${challenge.title} ${stars}星`);
    }
    this.patchCurrentSave({
      score: this.scoreSystem.score,
      coins: this.scoreSystem.coins,
      challengeProgress,
      challengeRewardClaims,
      cannonMaterials,
      unlockedTitleIds,
      noBankruptcyStreak,
      precisionStats,
    });
    stats.challenge = {
      title: challenge.title,
      stars,
      metricLabel: ruleResults[0]?.metricLabel ?? this.getChallengeMetricLabel('caughtFish'),
      metricValue: ruleResults[0]?.metricValue ?? 0,
      bestStars,
      rewardCoins,
      messages: messages.length > 0 ? messages : ['挑战已记录，继续冲击更高星级。'],
      ruleResults,
    };
    AnalyticsService.track('challenge_completed', { challengeId: challenge.id, stars, bestRuleValue, precisionScore, rewardCoins });
  }

  private getChallengeMetricValue(metric: ChallengeConfig['starRules'][number]['metric'], stats: ResultPanelStats): number {
    if (metric === 'earnedCoins') {
      return stats.earnedCoins;
    }
    if (metric === 'bossCaught') {
      return stats.bossCaught;
    }
    if (metric === 'precisionScore') {
      return this.getPrecisionScore(stats);
    }
    if (metric === 'noBankruptcyStreak') {
      return this.scoreSystem.coins > 0 ? this.getCurrentSave().noBankruptcyStreak + 1 : 0;
    }
    return stats.caughtFish;
  }

  private getPrecisionScore(stats: ResultPanelStats): number {
    const netCoins = Math.max(0, stats.earnedCoins - stats.spentCoins);
    return Math.floor(stats.highestCombo * 6 + stats.highLevelHits * 4 + stats.rareFish * 12 + stats.bossCaught * 60 + netCoins / 10);
  }

  private getChallengeMetricLabel(metric: ChallengeConfig['starRules'][number]['metric']): string {
    const labels: Record<ChallengeConfig['starRules'][number]['metric'], string> = {
      caughtFish: '捕获数',
      earnedCoins: '获得金币',
      bossCaught: 'Boss 捕获',
      precisionScore: '技巧分',
      noBankruptcyStreak: '无破产连局',
    };
    return labels[metric];
  }

  private updateChallengeNoBankruptcyStreak(challenge: ChallengeConfig, stats: ResultPanelStats): number {
    const current = this.getCurrentSave().noBankruptcyStreak;
    if (challenge.mode !== 'survival_streak') {
      return current;
    }
    return this.scoreSystem.coins > 0 && stats.fireCount >= 10 ? current + 1 : 0;
  }

  private updatePrecisionStats(challenge: ChallengeConfig, metricValue: number): GuestSaveData['precisionStats'] {
    const current = this.getCurrentSave().precisionStats;
    if (!challenge.starRules.some((rule) => rule.metric === 'precisionScore')) {
      return current;
    }
    const bestScore = Math.max(current.bestScore, metricValue);
    return {
      bestScore,
      totalScore: current.totalScore + metricValue,
      bestChallengeId: bestScore > current.bestScore ? challenge.id : current.bestChallengeId,
    };
  }

  private getChallengeRewardKey(challengeId: string, stars: number): string {
    return `${challengeId}:${stars}`;
  }

  private collectMultiplayerAwards(): ResultPanelMultiplayerAward[] {
    if (this.roomSettlement) {
      return [this.roomSettlement.mvp, this.roomSettlement.highestOutput, this.roomSettlement.mostCatch, this.roomSettlement.bestAssist]
        .filter((award): award is NonNullable<typeof award> => Boolean(award))
        .map((award) => ({ title: award.title, name: award.name, reward: award.reward }));
    }
    return [...this.multiplayerPlayers.values()]
      .sort((a, b) => (b.contribution ?? 0) - (a.contribution ?? 0) || b.score - a.score)
      .slice(0, 4)
      .map((player, index) => ({
        title: index === 0 ? '贡献领先' : '协作奖励',
        name: player.name,
        reward: 50 + Math.min(120, Math.floor((player.contribution ?? 0) * 0.12)),
      }));
  }

  private getDailyTaskViews(): DailyTaskView[] {
    const save = this.getCurrentSave();
    return this.getTaskViews(DAILY_TASK_DEFINITIONS, save.dailyTasks.tasks);
  }

  private getWeeklyTaskViews(): DailyTaskView[] {
    const save = this.getCurrentSave();
    return this.getTaskViews(WEEKLY_TASK_DEFINITIONS, save.weeklyTasks.tasks);
  }

  private getTaskViews(definitions: DailyTaskDefinition[], tasks: DailyTaskSaveData['tasks']): DailyTaskView[] {
    return definitions.map((definition) => {
      const task = tasks[definition.id] ?? { progress: 0, claimed: false };
      return {
        id: definition.id,
        title: definition.title,
        progress: Math.min(definition.target, task.progress),
        target: definition.target,
        reward: definition.reward,
        claimed: task.claimed,
      };
    });
  }

  private getFishCollectionView(): FishCollectionView {
    const result: FishCollectionView = {};
    const collection = this.getCurrentSave().fishCollection;
    for (const [fishId, entry] of Object.entries(collection)) {
      result[fishId] = {
        catchCount: entry.catchCount,
        largestSize: entry.largestSize,
        firstRewardClaimed: entry.firstRewardClaimed === true,
      };
    }
    return result;
  }

  private getFishCollectionMilestoneViews(): FishCollectionMilestoneView[] {
    const save = this.getCurrentSave();
    const caughtKinds = Object.values(save.fishCollection).filter((entry) => entry.catchCount > 0).length;
    return FISH_COLLECTION_MILESTONES.map((definition) => ({
      id: definition.id,
      title: definition.title,
      progress: Math.min(definition.target, caughtKinds),
      target: definition.target,
      reward: definition.reward,
      claimed: save.fishCollectionMilestones[definition.id] === true,
    }));
  }

  private getSeasonRewardViews(): SeasonRewardView[] {
    const save = this.getCurrentSave();
    return SEASON_REWARD_DEFINITIONS.map((reward) => ({
      ...reward,
      claimed: save.seasonRewardClaims[reward.id] === true,
    }));
  }

  private getSeasonRank(points: number): string {
    if (points >= 900) {
      return '深海王者';
    }
    if (points >= 520) {
      return '黄金猎手';
    }
    if (points >= 220) {
      return '白银炮手';
    }
    return '青铜渔手';
  }

  private getConfigVersionText(): string {
    const flags = ConfigService.getFeatureFlags();
    return `client-v1.5 · remote:${flags.remoteConfig ? 'on' : 'off'}`;
  }

  private getChallengeViews(): ChallengeView[] {
    const save = this.getCurrentSave();
    return ConfigService.getChallenges().map((challenge) => {
      const progress = save.challengeProgress[challenge.id];
      return {
        ...challenge,
        unlocked: Math.max(save.score, this.scoreSystem.score) >= challenge.unlockScore,
        bestStars: progress?.bestStars ?? 0,
        bestMetric: progress?.bestMetric ?? 0,
        rewardClaimedStars: challenge.rewards.filter((reward) => save.challengeRewardClaims[this.getChallengeRewardKey(challenge.id, reward.stars)]).length,
      };
    });
  }

  private getActivityViews(): ActivityView[] {
    this.ensureActivityAbVariants();
    const save = this.getCurrentSave();
    return ConfigService.getActivities().map((activity) => {
      const targetValue = this.getActivityTargetValue(activity);
      const chainProgressText = this.getActivityChainProgressText(activity);
      return {
        ...activity,
        active: activity.active && this.isActivityInTimeWindow(activity),
        unlocked: Math.max(save.score, this.scoreSystem.score) >= (activity.unlockScore ?? 0),
        claimed: save.activityClaims[activity.id] === true,
        progress: Math.min(targetValue, this.getActivityProgress(activity.id)),
        targetValue,
        endsInText: this.formatActivityEndTime(activity.endAt),
        abVariant: save.activityAbVariants[activity.abTest?.experimentId ?? activity.id],
        chainProgressText,
        finalChestReady: Boolean(activity.chainSteps?.length && this.getActivityProgress(activity.id) >= targetValue && !save.activityClaims[activity.id]),
        exclusiveRewardText: this.getActivityExclusiveRewardText(activity),
      };
    });
  }

  private getActivityTargetValue(activity: ActivityConfig): number {
    if (activity.chainSteps?.length) {
      return activity.chainSteps.length;
    }
    return Math.max(1, activity.target ?? 1);
  }

  private getActivityProgress(activityId: string): number {
    const activity = ConfigService.getActivities().find((item) => item.id === activityId);
    if (activity?.chainSteps?.length) {
      return activity.chainSteps.filter((step) => this.getActivityChainStepProgress(activity.id, step.id, step.progressSource) >= Math.max(1, step.target)).length;
    }
    if (activity?.progressSource === 'login') {
      return Math.max(1, this.getCurrentSave().activityProgress[activityId] ?? 0);
    }
    if (activity?.progressSource === 'collection_count') {
      return Object.values(this.getCurrentSave().fishCollection).filter((entry) => entry.catchCount > 0).length;
    }
    return this.getCurrentSave().activityProgress[activityId] ?? 0;
  }

  private getActivityChainStepProgress(activityId: string, stepId: string, source?: ActivityConfig['progressSource']): number {
    if (source === 'collection_count') {
      return Object.values(this.getCurrentSave().fishCollection).filter((entry) => entry.catchCount > 0).length;
    }
    return this.getCurrentSave().activityProgress[`${activityId}:${stepId}`] ?? 0;
  }

  private getActivityChainProgressText(activity: ActivityConfig): string {
    if (!activity.chainSteps?.length) {
      return '';
    }
    return activity.chainSteps.map((step) => `${step.title}${Math.min(step.target, this.getActivityChainStepProgress(activity.id, step.id, step.progressSource))}/${step.target}`).join(' → ');
  }

  private getActivityExclusiveRewardText(activity: ActivityConfig): string {
    const reward = activity.exclusiveReward;
    if (!reward) {
      return '';
    }
    return [reward.avatarFrameId ? `头像框 ${reward.avatarFrameId}` : '', reward.cannonSkinId ? `炮台 ${reward.cannonSkinId}` : '', reward.fishCardId ? `鱼卡 ${reward.fishCardId}` : '', reward.titleId ? `称号 ${reward.titleId}` : ''].filter(Boolean).join(' · ');
  }

  private ensureActivityAbVariants(): void {
    const save = this.getCurrentSave();
    const variants = { ...save.activityAbVariants };
    let changed = false;
    for (const activity of ConfigService.getActivities()) {
      if (!activity.abTest?.experimentId || activity.abTest.variants.length === 0) {
        continue;
      }
      if (variants[activity.abTest.experimentId]) {
        continue;
      }
      const seed = `${this.accountUser?.username ?? this.saveMode}:${activity.id}:${activity.abTest.experimentId}`;
      const index = Math.abs([...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % activity.abTest.variants.length;
      variants[activity.abTest.experimentId] = activity.abTest.variants[index];
      changed = true;
    }
    if (changed) {
      this.patchCurrentSave({ activityAbVariants: variants });
    }
  }

  private isActivityInTimeWindow(activity: { startAt?: string; endAt?: string }): boolean {
    const now = Date.now();
    const startAt = activity.startAt ? Date.parse(activity.startAt) : 0;
    const endAt = activity.endAt ? Date.parse(activity.endAt) : Number.POSITIVE_INFINITY;
    return (Number.isNaN(startAt) || now >= startAt) && (Number.isNaN(endAt) || now <= endAt);
  }

  private getActiveActivities(): ActivityConfig[] {
    const save = this.getCurrentSave();
    const score = Math.max(save.score, this.scoreSystem.score);
    return ConfigService.getActivities().filter((activity) => activity.active && this.isActivityInTimeWindow(activity) && score >= (activity.unlockScore ?? 0));
  }

  private getActiveActivityBoostValue(key: 'coinMultiplier' | 'fishTideChanceBonus' | 'bossRewardBonus' | 'taskRewardMultiplier'): number {
    const values = this.getActiveActivities().map((activity) => activity.boosts?.[key]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
    if (key === 'coinMultiplier' || key === 'taskRewardMultiplier') {
      return values.reduce((multiplier, value) => multiplier * Math.max(0.1, value), 1);
    }
    return values.reduce((sum, value) => sum + value, 0);
  }

  private formatActivityEndTime(endAt?: string): string {
    if (!endAt) {
      return '长期开放';
    }
    const remaining = Date.parse(endAt) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) {
      return '已结束';
    }
    const days = Math.ceil(remaining / 86400000);
    return days > 1 ? `剩余 ${days} 天` : `剩余 ${Math.ceil(remaining / 3600000)} 小时`;
  }


  private applySessionDailyProgress(): string[] {
    if (this.gameMode !== 'single') {
      return [];
    }
    const increments: Record<string, number> = {
      catch_30: this.sessionStats.caughtFish,
      fever_1: this.sessionStats.feverCount,
      treasure_1: this.sessionStats.treasureCaught,
      high_level_hits_20: this.sessionStats.highLevelHits,
      tide_1: this.sessionStats.fishTideCount,
    };
    const save = this.getCurrentSave();
    const nextTasks = this.cloneDailyTasks(save.dailyTasks);
    let changed = false;
    for (const definition of DAILY_TASK_DEFINITIONS) {
      const amount = increments[definition.id] ?? 0;
      const current = nextTasks.tasks[definition.id];
      if (amount <= 0 || !current || current.claimed) {
        continue;
      }
      const progress = Math.min(definition.target, current.progress + amount);
      if (progress !== current.progress) {
        nextTasks.tasks[definition.id] = { ...current, progress };
        changed = true;
      }
    }
    const activityMessages = this.applySessionActivityProgress();
    activityMessages.push(...this.applySessionWeeklyProgress());
    const materialMessage = this.grantSessionMaterialDrops();
    if (materialMessage) {
      activityMessages.push(materialMessage);
    }
    if (changed) {
      this.patchCurrentSave({ dailyTasks: nextTasks });
    }
    return activityMessages;
  }

  private applySessionWeeklyProgress(): string[] {
    const save = this.getCurrentSave();
    const nextTasks = this.cloneDailyTasks(save.weeklyTasks);
    const messages: string[] = [];
    const increments: Record<string, number> = {
      weekly_catch_180: this.sessionStats.caughtFish,
      weekly_rare_12: this.sessionStats.rareFish,
      weekly_tide_5: this.sessionStats.fishTideCount,
      weekly_active_chest: this.sessionStats.fireCount > 0 ? 1 : 0,
    };
    let changed = false;
    for (const definition of WEEKLY_TASK_DEFINITIONS) {
      const amount = increments[definition.id] ?? 0;
      const current = nextTasks.tasks[definition.id];
      if (amount <= 0 || !current || current.claimed) {
        continue;
      }
      const progress = Math.min(definition.target, current.progress + amount);
      if (progress !== current.progress) {
        nextTasks.tasks[definition.id] = { ...current, progress };
        changed = true;
        if (progress >= definition.target) {
          messages.push(`${definition.title} 可领取`);
        }
      }
    }
    if (changed) {
      this.patchCurrentSave({ weeklyTasks: nextTasks });
    }
    return messages;
  }

  private grantSessionMaterialDrops(): string {
    if (this.gameMode !== 'single' || this.sessionStats.caughtFish <= 0) {
      return '';
    }
    const save = this.getCurrentSave();
    const coreDrop = Math.floor(this.sessionStats.caughtFish / 18) + this.sessionStats.rareFish + this.sessionStats.bossCaught * 3;
    if (coreDrop <= 0) {
      return '';
    }
    const cannonMaterials = { ...save.cannonMaterials, cannon_core: (save.cannonMaterials.cannon_core ?? 0) + coreDrop };
    const materialDrops = { ...save.materialDrops, cannon_core: (save.materialDrops.cannon_core ?? 0) + coreDrop };
    this.patchCurrentSave({ cannonMaterials, materialDrops });
    return `材料掉落：炮台核心 +${coreDrop}`;
  }

  private applySessionActivityProgress(): string[] {
    const save = this.getCurrentSave();
    const nextProgress = { ...save.activityProgress };
    const messages: string[] = [];
    const increments: Record<string, number> = {
      login: 1,
      battle_count: 1,
      caught_fish: this.sessionStats.caughtFish,
      fish_tide: this.sessionStats.fishTideCount,
      boss_caught: this.sessionStats.bossCaught,
      rare_caught: this.sessionStats.rareFish,
      collection_count: Object.values(save.fishCollection).filter((entry) => entry.catchCount > 0).length,
      score_earned: this.sessionStats.earnedCoins,
    };
    for (const activity of ConfigService.getActivities()) {
      if (!activity.active || !this.isActivityInTimeWindow(activity) || save.activityClaims[activity.id]) {
        continue;
      }
      const variant = save.activityAbVariants[activity.abTest?.experimentId ?? ''];
      if (activity.chainSteps?.length) {
        let completedSteps = 0;
        for (const step of activity.chainSteps) {
          const key = `${activity.id}:${step.id}`;
          const target = Math.max(1, step.target);
          const source = step.progressSource ?? activity.progressSource ?? 'battle_count';
          const current = source === 'collection_count' ? 0 : nextProgress[key] ?? 0;
          const next = Math.min(target, source === 'collection_count' ? increments.collection_count : current + (increments[source] ?? 0));
          if (next !== current) {
            nextProgress[key] = next;
            messages.push(`${activity.title}·${step.title} ${next}/${target}`);
            AnalyticsService.track('activity_chain_step_progress', { activityId: activity.id, stepId: step.id, source, progress: next, target, variant });
          }
          if ((nextProgress[key] ?? next) >= target) {
            completedSteps += 1;
          } else {
            break;
          }
        }
        nextProgress[activity.id] = completedSteps;
        if (completedSteps >= activity.chainSteps.length) {
          AnalyticsService.track('activity_completed', { activityId: activity.id, bonusType: activity.bonusType, variant, chain: true });
        }
        continue;
      }
      const target = Math.max(1, activity.target ?? 1);
      const source = activity.progressSource ?? 'battle_count';
      const current = source === 'collection_count' ? 0 : nextProgress[activity.id] ?? 0;
      const next = Math.min(target, source === 'collection_count' ? increments.collection_count : current + (increments[source] ?? 0));
      if (next !== current) {
        nextProgress[activity.id] = next;
        messages.push(`${activity.title} ${next}/${target}`);
        AnalyticsService.track('activity_progress', { activityId: activity.id, source, progress: next, target, variant });
        if (next >= target) {
          AnalyticsService.track('activity_completed', { activityId: activity.id, bonusType: activity.bonusType, variant });
        }
      }
    }
    if (messages.length > 0) {
      this.patchCurrentSave({ activityProgress: nextProgress });
    }
    return messages;
  }


  private claimDailyTask(taskId: string): void {
    const save = this.getCurrentSave();
    const definition = DAILY_TASK_DEFINITIONS.find((item) => item.id === taskId);
    const current = save.dailyTasks.tasks[taskId];
    if (!definition || !current || current.claimed || current.progress < definition.target) {
      return;
    }
    const nextTasks = this.cloneDailyTasks(save.dailyTasks);
    nextTasks.tasks[taskId] = { ...current, claimed: true };
    const reward = Math.max(1, Math.round(definition.reward * this.getActiveActivityBoostValue('taskRewardMultiplier')));
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    this.patchCurrentSave({ coins: this.scoreSystem.coins, score: this.scoreSystem.score, dailyTasks: nextTasks });
    AnalyticsService.track('daily_task_claimed', { taskId, reward, baseReward: definition.reward });
    this.showMainMenu('tasks');
  }

  private claimWeeklyTask(taskId: string): string {
    const save = this.getCurrentSave();
    const definition = WEEKLY_TASK_DEFINITIONS.find((item) => item.id === taskId);
    const current = save.weeklyTasks.tasks[taskId];
    if (!definition || !current || current.claimed || current.progress < definition.target) {
      return '周目标尚未完成。';
    }
    const nextTasks = this.cloneDailyTasks(save.weeklyTasks);
    nextTasks.tasks[taskId] = { ...current, claimed: true };
    const materialReward = taskId === 'weekly_active_chest' ? 6 : 2;
    const reward = Math.max(1, Math.round(definition.reward * this.getActiveActivityBoostValue('taskRewardMultiplier')));
    const cannonMaterials = { ...save.cannonMaterials, cannon_core: (save.cannonMaterials.cannon_core ?? 0) + materialReward };
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    this.patchCurrentSave({ coins: this.scoreSystem.coins, score: this.scoreSystem.score, weeklyTasks: nextTasks, cannonMaterials });
    AnalyticsService.track('weekly_task_claimed', { taskId, reward, baseReward: definition.reward, materialReward });
    return `${definition.title} 奖励 +${reward} 金币，炮台核心 +${materialReward}。`;
  }

  private claimSeasonReward(rewardId: string): string {
    const save = this.getCurrentSave();
    const reward = SEASON_REWARD_DEFINITIONS.find((item) => item.id === rewardId);
    if (!reward) {
      return '赛季奖励不存在。';
    }
    if (save.seasonRewardClaims[reward.id]) {
      return '赛季奖励已领取。';
    }
    if (save.roomPoints < reward.requiredPoints) {
      return `房间积分不足，还差 ${reward.requiredPoints - save.roomPoints}。`;
    }
    const unlockedTitleIds = Array.from(new Set([...save.unlockedTitleIds, reward.titleId]));
    const seasonRewardClaims = { ...save.seasonRewardClaims, [reward.id]: true };
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward.reward);
    this.patchCurrentSave({ coins: this.scoreSystem.coins, score: this.scoreSystem.score, titleId: reward.titleId, unlockedTitleIds, seasonRewardClaims });
    AnalyticsService.track('season_reward_claimed', { rewardId, reward: reward.reward, titleId: reward.titleId, roomPoints: save.roomPoints });
    return `${reward.title} 已领取：金币 +${reward.reward}，称号 ${reward.titleId} 已装备。`;
  }

  private upgradeCannonLevel(): string {
    const evaluation = this.evaluateNextCannonUnlock();
    if (!evaluation) {
      return '永久炮台已满级。';
    }
    if (!evaluation.canUnlock) {
      return evaluation.primaryIssue ?? `升级到 ${evaluation.level}x 的条件尚未满足。`;
    }
    const nextCoins = Math.max(0, this.scoreSystem.coins - evaluation.unlockCoins);
    const nextMaterials = { ...this.getCurrentSave().cannonMaterials };
    for (const material of evaluation.config.requireMaterials) {
      nextMaterials[material.materialId] = Math.max(0, (nextMaterials[material.materialId] ?? 0) - material.count);
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, nextCoins);
    this.selectedInitialCannonLevel = evaluation.level;
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      cannonMaterials: nextMaterials,
      ownedCannonLevel: evaluation.level,
      selectedInitialCannonLevel: this.selectedInitialCannonLevel,
    });
    this.updateAchievements();
    return `升级成功：永久炮台提升到 ${evaluation.level}x，可用倍率上限已提升。`;
  }

  private recordFishCollection(fishConfig: FishConfig): boolean {
    if (this.gameMode !== 'single') {
      return false;
    }
    const collection = this.cloneFishCollection(this.getCurrentSave().fishCollection);
    const current = collection[fishConfig.id] ?? { catchCount: 0, firstRewardClaimed: false };
    const firstCatch = current.catchCount === 0;
    const caughtAt = Date.now();
    collection[fishConfig.id] = {
      ...current,
      catchCount: current.catchCount + 1,
      largestSize: Math.max(current.largestSize ?? 0, fishConfig.radius),
      firstCaughtAt: current.firstCaughtAt ?? caughtAt,
      firstRewardClaimed: current.firstRewardClaimed === true,
    };
    const rareSizeRecords = { ...this.getCurrentSave().rareSizeRecords };
    const recordable = fishConfig.rareSizeShowcase || fishConfig.rarity === 'elite' || fishConfig.rarity === 'legend' || fishConfig.sizeBand === 'huge' || fishConfig.sizeBand === 'boss';
    if (recordable && fishConfig.radius > (rareSizeRecords[fishConfig.id]?.size ?? 0)) {
      rareSizeRecords[fishConfig.id] = { fishId: fishConfig.id, size: fishConfig.radius, caughtAt };
    }
    this.patchCurrentSave({ fishCollection: collection, rareSizeRecords });
    if (firstCatch) {
      AnalyticsService.track('first_fish_caught', { fishId: fishConfig.id, rarity: fishConfig.rarity, sizeBand: fishConfig.sizeBand });
    }
    return firstCatch;
  }

  private claimFishReward(fishId: string): void {
    const fishConfig = ConfigService.getFishById(fishId);
    const collection = this.cloneFishCollection(this.getCurrentSave().fishCollection);
    const entry = collection[fishId];
    if (!entry || entry.catchCount <= 0 || entry.firstRewardClaimed) {
      return;
    }
    const reward = Math.max(30, fishConfig.coinReward * 2);
    collection[fishId] = { ...entry, firstRewardClaimed: true };
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    this.patchCurrentSave({ coins: this.scoreSystem.coins, score: this.scoreSystem.score, fishCollection: collection });
    AnalyticsService.track('first_reward_claimed', { source: 'fishbook', fishId, reward });
    this.showMainMenu('fishbook');
  }

  private claimFishCollectionMilestone(milestoneId: string): void {
    const save = this.getCurrentSave();
    const definition = FISH_COLLECTION_MILESTONES.find((item) => item.id === milestoneId);
    const caughtKinds = Object.values(save.fishCollection).filter((entry) => entry.catchCount > 0).length;
    if (!definition || save.fishCollectionMilestones[milestoneId] || caughtKinds < definition.target) {
      return;
    }
    const reward = Math.max(1, Math.round(definition.reward * this.getActiveActivityBoostValue('taskRewardMultiplier')));
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      fishCollectionMilestones: {
        ...save.fishCollectionMilestones,
        [milestoneId]: true,
      },
    });
    this.showMainMenu('fishbook');
  }

  private setFishDisplayWall(fishId: string): string {
    const save = this.getCurrentSave();
    if ((save.fishCollection[fishId]?.catchCount ?? 0) <= 0) {
      return '先捕获该鱼后才能加入展示墙。';
    }
    const next = [fishId, ...save.fishDisplayWall.filter((id) => id !== fishId)].slice(0, 5);
    this.patchCurrentSave({ fishDisplayWall: next });
    return '已加入鱼类展示墙。';
  }

  private claimFishSetReward(setId: string): string {
    const save = this.getCurrentSave();
    const set = ConfigService.getFishSets().find((item) => item.id === setId);
    if (!set) {
      return '图鉴套装不存在。';
    }
    if (save.fishSetRewardsClaimed[set.id]) {
      return '该套装奖励已领取。';
    }
    const caught = set.fishIds.filter((fishId) => (save.fishCollection[fishId]?.catchCount ?? 0) > 0).length;
    if (caught < set.fishIds.length) {
      return `${set.title} 还差 ${set.fishIds.length - caught} 种鱼。`;
    }
    const reward = Math.max(1, Math.round(set.reward * this.getActiveActivityBoostValue('taskRewardMultiplier')));
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      fishSetRewardsClaimed: {
        ...save.fishSetRewardsClaimed,
        [set.id]: true,
      },
    });
    return `${set.title} 套装奖励 +${reward} 金币。`;
  }

  private upgradeCannonStar(level: number): string {
    const save = this.getCurrentSave();
    if (level > this.getOwnedCannonLevel()) {
      return `需要先升级永久炮台到 ${level}x。`;
    }
    const config = ConfigService.getCannonStarConfig(level);
    if (!config) {
      return '该炮台暂未开放升星。';
    }
    const key = String(level);
    const currentStars = save.cannonStars[key] ?? 0;
    if (currentStars >= config.maxStars) {
      return `${level}x 炮台已满星。`;
    }
    const materialCost = currentStars + 1;
    const ownedMaterials = save.cannonMaterials.cannon_core ?? 0;
    const cost = config.costs[currentStars] ?? config.costs[config.costs.length - 1] ?? 0;
    const patch: SavePatch = {
      cannonStars: {
        ...save.cannonStars,
        [key]: currentStars + 1,
      },
    };
    let payText = '';
    if (ownedMaterials >= materialCost) {
      patch.cannonMaterials = { ...save.cannonMaterials, cannon_core: ownedMaterials - materialCost };
      payText = `消耗炮台核心 ${materialCost}`;
    } else {
      if (this.scoreSystem.coins < cost) {
        return `金币不足：${level}x 炮台升星需要 ${cost} 金币，或炮台核心 ${materialCost}。`;
      }
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins - cost);
      patch.coins = this.scoreSystem.coins;
      patch.score = this.scoreSystem.score;
      payText = `消耗 ${cost} 金币`;
    }
    this.patchCurrentSave(patch);
    return `${level}x 炮台升至 ${currentStars + 1} 星，${payText}。`;
  }

  private unlockCannonSkin(skinId: string): string {
    const save = this.getCurrentSave();
    const skin = ConfigService.getCannonSkins().find((item) => item.id === skinId);
    if (!skin) {
      return '炮台皮肤不存在。';
    }
    if (save.ownedCannonSkins.includes(skin.id)) {
      this.equipCannonSkin(skin.id);
      return `已装备皮肤：${skin.name}`;
    }
    if (this.getOwnedCannonLevel() < skin.requiredLevel) {
      return `${skin.name} 需要永久炮台 ${skin.requiredLevel}x。`;
    }
    if (this.scoreSystem.coins < skin.unlockCost) {
      return `金币不足：解锁 ${skin.name} 需要 ${skin.unlockCost} 金币。`;
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins - skin.unlockCost);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      ownedCannonSkins: [...save.ownedCannonSkins, skin.id],
      equippedCannonSkinId: skin.id,
    });
    return `已解锁并装备皮肤：${skin.name}。`;
  }

  private equipCannonSkin(skinId: string): void {
    const save = this.getCurrentSave();
    if (!save.ownedCannonSkins.includes(skinId)) {
      return;
    }
    this.patchCurrentSave({ equippedCannonSkinId: skinId });
  }

  private unlockCannonSkill(skillId: string): string {
    const save = this.getCurrentSave();
    const skill = ConfigService.getCannonSkills().find((item) => item.id === skillId);
    if (!skill) {
      return '主动技能不存在。';
    }
    if (save.unlockedSkills.includes(skill.id)) {
      this.equipCannonSkill(skill.id);
      return `已装备技能：${skill.name}`;
    }
    if (this.getOwnedCannonLevel() < skill.requiredLevel) {
      return `${skill.name} 需要永久炮台 ${skill.requiredLevel}x。`;
    }
    if (this.scoreSystem.coins < skill.unlockCost) {
      return `金币不足：解锁 ${skill.name} 需要 ${skill.unlockCost} 金币。`;
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins - skill.unlockCost);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      unlockedSkills: [...save.unlockedSkills, skill.id],
      equippedSkillId: skill.id,
    });
    return `已解锁并装备技能：${skill.name}。`;
  }

  private equipCannonSkill(skillId: string): void {
    const save = this.getCurrentSave();
    if (!save.unlockedSkills.includes(skillId)) {
      return;
    }
    this.patchCurrentSave({ equippedSkillId: skillId });
  }

  private unlockCannonArchetype(archetypeId: string): string {
    const save = this.getCurrentSave();
    const archetype = ConfigService.getCannonArchetypeById(archetypeId);
    if (!archetype) {
      return '炮台流派不存在。';
    }
    if (save.cannonArchetypes[archetype.id]) {
      return this.equipCannonArchetype(archetype.id);
    }
    if (this.getOwnedCannonLevel() < archetype.requiredLevel) {
      return `${archetype.name} 需要永久炮台 ${archetype.requiredLevel}x。`;
    }
    if (this.scoreSystem.coins < archetype.unlockCost) {
      return `金币不足：解锁 ${archetype.name} 需要 ${archetype.unlockCost} 金币。`;
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins - archetype.unlockCost);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      cannonArchetypes: { ...save.cannonArchetypes, [archetype.id]: true },
      activeCannonArchetypeId: archetype.id,
    });
    return `已解锁并装备流派：${archetype.name}。`;
  }

  private equipCannonArchetype(archetypeId: string): string {
    const save = this.getCurrentSave();
    const archetype = ConfigService.getCannonArchetypeById(archetypeId);
    if (!archetype || !save.cannonArchetypes[archetypeId]) {
      return '该流派尚未解锁。';
    }
    this.patchCurrentSave({ activeCannonArchetypeId: archetypeId });
    return `已装备流派：${archetype.name}。`;
  }

  private saveLoadout(slotId: string): string {
    const save = this.getCurrentSave();
    const loadout: LoadoutSaveData = {
      cannonLevel: this.selectedInitialCannonLevel,
      skinId: save.equippedCannonSkinId,
      skillId: save.equippedSkillId,
      archetypeId: save.activeCannonArchetypeId,
    };
    this.patchCurrentSave({
      loadouts: { ...save.loadouts, [slotId]: loadout },
      activeLoadoutId: slotId,
    });
    return `${slotId} 已保存当前炮台配置。`;
  }

  private applyLoadout(slotId: string): string {
    const save = this.getCurrentSave();
    const loadout = save.loadouts[slotId];
    if (!loadout) {
      return '配置槽不存在。';
    }
    const skinId = save.ownedCannonSkins.includes(loadout.skinId) ? loadout.skinId : save.equippedCannonSkinId;
    const skillId = !loadout.skillId || save.unlockedSkills.includes(loadout.skillId) ? loadout.skillId : save.equippedSkillId;
    const archetypeId = save.cannonArchetypes[loadout.archetypeId] ? loadout.archetypeId : save.activeCannonArchetypeId;
    this.selectedInitialCannonLevel = this.clampCannonLevel(loadout.cannonLevel);
    this.patchCurrentSave({
      selectedInitialCannonLevel: this.selectedInitialCannonLevel,
      equippedCannonSkinId: skinId,
      equippedSkillId: skillId,
      activeCannonArchetypeId: archetypeId,
      activeLoadoutId: slotId,
    });
    return `${slotId} 已切换：${this.selectedInitialCannonLevel}x · ${archetypeId}。`;
  }

  private updateAchievements(): void {
    const save = this.getCurrentSave();
    const next = { ...save.achievements };
    let changed = false;
    for (const achievement of ConfigService.getAchievements()) {
      const current = next[achievement.id] ?? { progress: 0, claimed: false };
      const progress = Math.max(current.progress, this.getAchievementProgressValue(achievement.source));
      if (progress !== current.progress) {
        next[achievement.id] = { ...current, progress };
        changed = true;
      }
    }
    if (changed) {
      this.patchCurrentSave({ achievements: next });
    }
  }

  private getAchievementProgressValue(source: string): number {
    const save = this.getCurrentSave();
    if (source === 'caughtFish') {
      return Object.values(save.fishCollection).reduce((sum, entry) => sum + entry.catchCount, 0);
    }
    if (source === 'bossCaught') {
      return Object.values(save.bossReports).reduce((sum, report) => sum + report.defeatCount, 0);
    }
    if (source === 'challengeStars') {
      return this.getTotalChallengeStars();
    }
    if (source === 'mapMasteryLevel') {
      return Math.max(0, ...Object.values(save.mapMastery).map((entry) => entry.level));
    }
    if (source === 'specialCombo') {
      return Object.values(save.specialComboRecords).reduce((sum, combo) => sum + combo.triggerCount, 0);
    }
    if (source === 'cannonLevel') {
      return this.getOwnedCannonLevel();
    }
    if (source === 'collectionCount') {
      return Object.values(save.fishCollection).filter((entry) => entry.catchCount > 0).length;
    }
    return 0;
  }

  private claimAchievement(achievementId: string): string {
    this.updateAchievements();
    const save = this.getCurrentSave();
    const achievement = ConfigService.getAchievements().find((item) => item.id === achievementId);
    const progress = save.achievements[achievementId] ?? { progress: 0, claimed: false };
    if (!achievement) {
      return '成就不存在。';
    }
    if (progress.claimed) {
      return '成就奖励已领取。';
    }
    if (progress.progress < achievement.target) {
      return `${achievement.title} 尚未完成。`;
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + achievement.rewardCoins);
    this.patchCurrentSave({
      coins: this.scoreSystem.coins,
      score: this.scoreSystem.score,
      achievements: {
        ...save.achievements,
        [achievement.id]: { progress: progress.progress, claimed: true },
      },
    });
    AnalyticsService.track('achievement_claimed', { achievementId, reward: achievement.rewardCoins, source: achievement.source });
    return `${achievement.title} 已领取：金币 +${achievement.rewardCoins}。`;
  }

  private updateShowcase(featuredFishIds: string[], featuredAchievementIds: string[]): string {
    this.patchCurrentSave({
      showcaseCabinet: {
        featuredFishIds: featuredFishIds.filter((fishId) => (this.getCurrentSave().fishCollection[fishId]?.catchCount ?? 0) > 0).slice(0, 5),
        featuredAchievementIds: featuredAchievementIds.filter((achievementId) => this.getCurrentSave().achievements[achievementId]?.claimed).slice(0, 6),
      },
    });
    return '展示柜已更新。';
  }

  private claimActivityReward(activityId: string): string {
    const save = this.getCurrentSave();
    const activity = ConfigService.getActivities().find((item) => item.id === activityId);
    if (!activity || !activity.active) {
      return '活动暂未开启。';
    }
    if (!this.isActivityInTimeWindow(activity)) {
      return '活动不在开放时间内。';
    }
    if (save.activityClaims[activityId]) {
      return '该活动奖励已领取。';
    }
    if (Math.max(save.score, this.scoreSystem.score) < (activity.unlockScore ?? 0)) {
      return `${activity.title} 需要积分 ${activity.unlockScore ?? 0} 解锁。`;
    }
    const target = this.getActivityTargetValue(activity);
    if (this.getActivityProgress(activityId) < target) {
      return `${activity.title} 进度 ${this.getActivityProgress(activityId)}/${target}。`;
    }
    const reward = activity.reward + (activity.chainSteps?.length ? activity.finalChestReward ?? 0 : 0);
    const exclusive = activity.exclusiveReward;
    const patch: SavePatch = {
      coins: this.scoreSystem.coins + reward,
      score: this.scoreSystem.score,
      activityClaims: {
        ...save.activityClaims,
        [activityId]: true,
      },
    };
    if (exclusive?.avatarFrameId) {
      patch.ownedAvatarFrameIds = Array.from(new Set([...save.ownedAvatarFrameIds, exclusive.avatarFrameId]));
      patch.equippedAvatarFrameId = exclusive.avatarFrameId;
    }
    if (exclusive?.cannonSkinId) {
      patch.ownedCannonSkins = Array.from(new Set([...save.ownedCannonSkins, exclusive.cannonSkinId]));
      patch.equippedCannonSkinId = exclusive.cannonSkinId;
    }
    if (exclusive?.fishCardId) {
      patch.ownedFishCardIds = Array.from(new Set([...save.ownedFishCardIds, exclusive.fishCardId]));
    }
    if (exclusive?.titleId) {
      patch.unlockedTitleIds = Array.from(new Set([...save.unlockedTitleIds, exclusive.titleId]));
      patch.titleId = exclusive.titleId;
    }
    this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + reward);
    patch.coins = this.scoreSystem.coins;
    patch.score = this.scoreSystem.score;
    AnalyticsService.track('activity_reward_claimed', { activityId, bonusType: activity.bonusType, reward, baseReward: activity.reward, finalChestReward: activity.finalChestReward ?? 0, exclusiveReward: exclusive, variant: save.activityAbVariants[activity.abTest?.experimentId ?? ''] });
    this.patchCurrentSave(patch);
    const exclusiveText = this.getActivityExclusiveRewardText(activity);
    return `${activity.title} 奖励 +${reward} 金币${exclusiveText ? `，限定奖励：${exclusiveText}` : ''}。`;
  }


  private cloneFishCollection(collection: Record<string, FishCollectionEntry>): Record<string, FishCollectionEntry> {
    const result: Record<string, FishCollectionEntry> = {};
    for (const [fishId, entry] of Object.entries(collection)) {
      result[fishId] = { ...entry };
    }
    return result;
  }

  private cloneDailyTasks(dailyTasks: DailyTaskSaveData): DailyTaskSaveData {
    const tasks: DailyTaskSaveData['tasks'] = {};
    for (const [id, task] of Object.entries(dailyTasks.tasks)) {
      tasks[id] = { ...task };
    }
    return { date: dailyTasks.date, tasks };
  }


  private getTodayKey(): string {
    const now = new Date();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }


  private applyCurrentAudio(): void {
    const save = this.getCurrentSave();
    AudioManager.setBgmVolume(save.audio.bgmVolume);
    AudioManager.setSfxVolume(save.audio.sfxVolume);
    AudioManager.setMuted(save.audio.muted);
  }

  private resolveInitialMapSelection(): void {
    const themes = ConfigService.getSceneThemes();
    const requestedThemeId = this.getLaunchParams().get('map');
    if (this.isNewPlayerProtectionActive() && !this.isDebugLaunch()) {
      this.selectedThemeId = this.getNoviceThemeId();
      this.currentThemeId = this.selectedThemeId;
      return;
    }
    const selectedTheme =
      themes.find((theme) => theme.id === requestedThemeId && this.isThemeUnlocked(theme))
      ?? themes.find((theme) => theme.id === this.getCurrentSave().selectedThemeId && this.isThemeUnlocked(theme))
      ?? themes.find((theme) => this.isThemeUnlocked(theme))
      ?? themes[0];
    this.selectedThemeId = selectedTheme?.id ?? 'reef_day';
    this.currentThemeId = this.selectedThemeId;
  }

  private isThemeUnlocked(theme: SceneThemeConfig): boolean {
    return Math.max(this.scoreSystem.score, this.getCurrentSave().score) >= (theme.unlockScore ?? 0);
  }

  private resolveInitialCannonSelection(): void {
    const levels = ConfigService.getCannonLevels();
    if (this.isNewPlayerProtectionActive()) {
      this.selectedInitialCannonLevel = levels[0]?.level ?? 1;
      return;
    }
    const selectedCannon = levels.find((level) => level.level === this.getCurrentSave().selectedInitialCannonLevel) ?? levels[0];
    this.selectedInitialCannonLevel = this.clampCannonLevel(selectedCannon?.level ?? 1);
  }

  private applyCurrentEconomy(): void {
    if (this.gameMode !== 'single') {
      return;
    }
    const save = this.getCurrentSave();
    this.scoreSystem.setEconomy(save.score, save.coins);
  }

  private saveCurrentEconomy(): void {
    if (this.gameMode !== 'single') {
      return;
    }
    this.patchCurrentSave({ score: this.scoreSystem.score, coins: this.scoreSystem.coins });
  }

  private saveCurrentSelection(): void {
    this.patchCurrentSave({
      selectedThemeId: this.selectedThemeId,
      selectedInitialCannonLevel: this.selectedInitialCannonLevel,
    });
  }

  private saveCurrentSettings(settings: GuestAudioSaveData & { qualityMode: 'high' | 'low' }): void {
    this.patchCurrentSave({ audio: settings, qualityMode: settings.qualityMode });
  }

  private patchCurrentSave(patch: SavePatch): void {
    if (this.saveMode !== 'account') {
      this.guestSave = GuestSaveService.patch(patch as Partial<GuestSaveData>);
      return;
    }

    const current = this.accountSave ?? AccountSaveService.toAccountSave(this.guestSave);
    this.accountSave = {
      ...current,
      ...patch,
      version: 1,
      mode: 'account',
      audio: {
        ...current.audio,
        ...(patch.audio ?? {}),
      },
      updatedAt: Date.now(),
    };
    this.accountSaveDirty = true;
    this.accountSaveTimer = 0.8;
  }

  private async restoreAccountSession(): Promise<void> {
    if (!AccountSaveService.getStoredToken()) {
      return;
    }
    try {
      const session = await AccountSaveService.fetchSave();
      if (!this.initialized) {
        this.applyAccountSession(session);
      }
    } catch (error) {
      AccountSaveService.clearSession();
      console.warn('Failed to restore account session', error);
      AnalyticsService.logException(error, { area: 'account_restore' });
    }
  }

  private applyAccountSession(session: AccountSession): void {
    this.saveMode = 'account';
    this.accountUser = session.user;
    this.accountSave = session.save;
    this.accountSaveDirty = false;
    this.accountGateDismissed = true;
    this.resolveInitialMapSelection();
    this.resolveInitialCannonSelection();
    this.applyCurrentAudio();
    this.applyCurrentEconomy();
    void this.refreshFriendRareSizeLeaderboard();
    if (this.menuLayer?.isValid && this.menuLayer.active) {
      this.showMainMenu();
    }
  }

  private async refreshFriendRareSizeLeaderboard(): Promise<void> {
    if (this.saveMode !== 'account') {
      this.friendRareSizeLeaderboard = [];
      return;
    }
    try {
      const leaderboard = await AccountSaveService.fetchFriendRareSizeLeaderboard();
      this.friendRareSizeLeaderboard = leaderboard.map((entry: AccountRareSizeLeaderboardEntry, index) => ({ playerId: `friend_${index}`, ...entry }));
      if (this.menuLayer?.isValid && this.menuLayer.active && this.pendingMenuModule === 'leaderboard') {
        this.showMainMenu('leaderboard');
      }
    } catch (error) {
      this.friendRareSizeLeaderboard = [];
      console.warn('Failed to load friend rare size leaderboard', error);
    }
  }

  private async loginAccount(username: string, password: string): Promise<string> {
    const session = await AccountSaveService.login(username, password, this.guestSave);
    this.applyAccountSession(session);
    return `登录成功：${session.user.username}`;
  }

  private async registerAccount(username: string, password: string): Promise<string> {
    const session = await AccountSaveService.register(username, password, this.guestSave);
    this.applyAccountSession(session);
    return `注册成功：${session.user.username}`;
  }

  private async logoutAccount(): Promise<string> {
    await this.flushAccountSave();
    await AccountSaveService.logout();
    this.saveMode = 'guest';
    this.accountUser = null;
    this.accountSave = null;
    this.accountSaveDirty = false;
    this.friendRareSizeLeaderboard = [];
    this.resetGuestSave();
    this.resolveInitialMapSelection();
    this.resolveInitialCannonSelection();
    this.applyCurrentAudio();
    this.applyCurrentEconomy();
    this.showMainMenu();
    return '已退出登录，切回游客模式。';
  }

  private useGuestMode(): void {
    this.saveMode = 'guest';
    this.accountUser = null;
    this.accountSave = null;
    this.accountSaveDirty = false;
    this.accountGateDismissed = true;
    this.friendRareSizeLeaderboard = [];
    AccountSaveService.clearSession();
    this.resetGuestSave();
    this.resolveInitialMapSelection();
    this.resolveInitialCannonSelection();
    this.applyCurrentAudio();
    this.applyCurrentEconomy();
    this.showMainMenu();
  }

  private quickGuestStart(): void {
    this.useGuestMode();
    this.activeChallenge = null;
    this.activeChallengeStartedAt = 0;
    this.selectedThemeId = this.getNoviceThemeId();
    this.currentThemeId = this.selectedThemeId;
    this.selectedInitialCannonLevel = this.getConfiguredCannonBounds().min;
    this.saveCurrentSelection();
    this.startFishing(this.selectedThemeId);
  }

  private updateAccountSave(dt: number): void {
    if (this.saveMode !== 'account' || !this.accountSaveDirty || this.accountSavePending) {
      return;
    }
    this.accountSaveTimer = Math.max(0, this.accountSaveTimer - dt);
    if (this.accountSaveTimer === 0) {
      void this.flushAccountSave();
    }
  }

  private flushAccountSave(): Promise<void> {
    if (this.saveMode !== 'account' || !this.accountSave || !this.accountSaveDirty) {
      return this.accountSavePending ?? Promise.resolve();
    }
    if (this.accountSavePending) {
      return this.accountSavePending;
    }

    const save = this.accountSave;
    this.accountSaveDirty = false;
    this.accountSavePending = AccountSaveService.save(save)
      .then((saved) => {
        if (!this.accountSaveDirty) {
          this.accountSave = saved;
        }
      })
      .catch((error) => {
        this.accountSaveDirty = true;
        console.warn('Failed to save account data', error);
      })
      .finally(() => {
        this.accountSavePending = null;
      });
    return this.accountSavePending;
  }

  private showMainMenu(module: MenuModule = this.pendingMenuModule): void {
    this.pendingMenuModule = module;
    this.hideResultPanel();
    this.menuLayer = this.ensureChild('MenuLayer');
    this.menuLayer.active = true;
    this.menuLayer.removeAllChildren();
    const menu = this.menuLayer.getComponent(MainMenuController) ?? this.menuLayer.addComponent(MainMenuController);
    this.applyAdaptiveUiScale(this.menuLayer);
    menu.setup({
      initialModule: module,
      themes: ConfigService.getSceneThemes(),
      fish: ConfigService.getFish(),
      cannonLevels: ConfigService.getCannonLevels(),
      cannonStars: this.getCurrentSave().cannonStars,
      cannonSkins: ConfigService.getCannonSkins(),
      ownedCannonSkins: this.getCurrentSave().ownedCannonSkins,
      equippedCannonSkinId: this.getCurrentSave().equippedCannonSkinId,
      cannonSkills: ConfigService.getCannonSkills(),
      unlockedSkills: this.getCurrentSave().unlockedSkills,
      equippedSkillId: this.getCurrentSave().equippedSkillId,
      fishSets: ConfigService.getFishSets(),
      fishSetRewardsClaimed: this.getCurrentSave().fishSetRewardsClaimed,
      selectedThemeId: this.selectedThemeId,
      selectedCannonLevel: this.selectedInitialCannonLevel,
      ownedCannonLevel: this.getOwnedCannonLevel(),
      maxSelectableCannonLevel: this.getMaxAllowedCannonLevel(),
      currentCoins: this.scoreSystem.coins,
      currentScore: this.scoreSystem.score,
      getNextCannonUnlockInfo: () => this.getNextCannonUnlockInfo(),
      firstBattleCompleted: this.getCurrentSave().firstBattleCompleted,
      dailyTasks: this.getDailyTaskViews(),
      weeklyTasks: this.getWeeklyTaskViews(),
      cannonMaterials: this.getCurrentSave().cannonMaterials,
      materialDrops: this.getCurrentSave().materialDrops,
      fishDisplayWall: this.getCurrentSave().fishDisplayWall,
      fishCollection: this.getFishCollectionView(),
      fishCollectionMilestones: this.getFishCollectionMilestoneViews(),
      rareSizeRecords: this.getCurrentSave().rareSizeRecords,
      rareSizeLeaderboard: this.roomRareSizeLeaderboard,
      friendRareSizeLeaderboard: this.friendRareSizeLeaderboard,
      challenges: this.getChallengeViews(),
      mapMastery: this.getCurrentSave().mapMastery,
      bossReports: this.getCurrentSave().bossReports,
      specialComboRecords: this.getCurrentSave().specialComboRecords,
      seenTips: this.getCurrentSave().seenTips,
      cannonArchetypes: ConfigService.getCannonArchetypes(),
      unlockedCannonArchetypes: this.getCurrentSave().cannonArchetypes,
      activeCannonArchetypeId: this.getCurrentSave().activeCannonArchetypeId,
      loadouts: this.getCurrentSave().loadouts,
      activeLoadoutId: this.getCurrentSave().activeLoadoutId,
      showcaseCabinet: this.getCurrentSave().showcaseCabinet,
      achievements: ConfigService.getAchievements(),
      achievementProgress: this.getCurrentSave().achievements,
      activities: this.getActivityViews(),
      economy: ConfigService.getEconomy(),
      featureFlags: ConfigService.getFeatureFlags(),
      debugUiEnabled: this.isDebugLaunch(),
      seasonPoints: this.getCurrentSave().roomPoints,
      seasonRank: this.getSeasonRank(this.getCurrentSave().roomPoints),
      seasonRewards: this.getSeasonRewardViews(),
      trackedGoal: this.getCurrentSave().trackedGoal,
      growthPlanState: this.getCurrentSave().growthPlanState,
      avatarId: this.getCurrentSave().avatarId,
      titleId: this.getCurrentSave().titleId,
      roomId: this.roomId,
      serverUrl: this.serverUrl,
      configVersion: this.getConfigVersionText(),
      initialBgmVolume: AudioManager.getBgmVolume(),
      initialSfxVolume: AudioManager.getSfxVolume(),
      initialMuted: AudioManager.isMuted(),
      initialQualityMode: this.getCurrentSave().qualityMode,
      showAccountGate: !this.accountGateDismissed && this.saveMode !== 'account',
      accountMode: this.saveMode,
      accountUsername: this.accountUser?.username ?? '',
      onSelectTheme: (themeId) => {
        this.selectedThemeId = themeId;
        this.saveCurrentSelection();
      },
      onSelectCannonLevel: (level) => {
        this.selectedInitialCannonLevel = this.clampCannonLevel(level);
        this.saveCurrentSelection();
      },
      onUpgradeCannonLevel: () => this.upgradeCannonLevel(),
      onClaimDailyTask: (taskId) => this.claimDailyTask(taskId),
      onClaimWeeklyTask: (taskId) => this.claimWeeklyTask(taskId),
      onClaimFishReward: (fishId) => this.claimFishReward(fishId),
      onSetFishDisplayWall: (fishId) => this.setFishDisplayWall(fishId),
      onClaimFishCollectionMilestone: (milestoneId) => this.claimFishCollectionMilestone(milestoneId),
      onClaimFishSetReward: (setId) => this.claimFishSetReward(setId),
      onUpgradeCannonStar: (level) => this.upgradeCannonStar(level),
      onUnlockCannonSkin: (skinId) => this.unlockCannonSkin(skinId),
      onEquipCannonSkin: (skinId) => this.equipCannonSkin(skinId),
      onUnlockCannonSkill: (skillId) => this.unlockCannonSkill(skillId),
      onEquipCannonSkill: (skillId) => this.equipCannonSkill(skillId),
      onUnlockCannonArchetype: (archetypeId) => this.unlockCannonArchetype(archetypeId),
      onEquipCannonArchetype: (archetypeId) => this.equipCannonArchetype(archetypeId),
      onSaveLoadout: (slotId) => this.saveLoadout(slotId),
      onApplyLoadout: (slotId) => this.applyLoadout(slotId),
      onClaimAchievement: (achievementId) => this.claimAchievement(achievementId),
      onUpdateShowcase: (featuredFishIds, featuredAchievementIds) => this.updateShowcase(featuredFishIds, featuredAchievementIds),
      onClaimActivity: (activityId) => this.claimActivityReward(activityId),
      onClaimSeasonReward: (rewardId) => this.claimSeasonReward(rewardId),
      onTrackGoal: (goal) => this.trackGrowthGoal(goal),
      onStartChallenge: (challengeId) => this.startChallenge(challengeId),
      onTrackMenuEvent: (event, properties = {}) => AnalyticsService.track(event, properties),
      onSettingsViewChanged: (settings) => {
        this.saveCurrentSettings(settings);
      },
      onLogin: (username, password) => this.loginAccount(username, password),
      onRegister: (username, password) => this.registerAccount(username, password),
      onLogout: () => this.logoutAccount(),
      onUseGuest: () => this.useGuestMode(),
      onQuickGuestStart: () => this.quickGuestStart(),
      onStart: () => {
        this.activeChallenge = null;
        this.activeChallengeStartedAt = 0;
        this.startFishing(this.selectedThemeId);
      },
    });
  }

  private trackGrowthGoal(goal: TrackedGoalView): string {
    const growthPlanState = {
      ...this.getCurrentSave().growthPlanState,
      startedAt: this.getCurrentSave().growthPlanState.startedAt || Date.now(),
    };
    this.patchCurrentSave({ trackedGoal: { ...goal, updatedAt: Date.now() }, growthPlanState });
    AnalyticsService.track('growth_goal_tracked', { type: goal.type, id: goal.id, targetId: goal.targetId });
    return '已更新追踪目标。';
  }

  private startChallenge(challengeId: string): string | void {
    if (this.initialized) {
      return '当前对局尚未结束。';
    }
    const challenge = ConfigService.getChallengeById(challengeId);
    if (!challenge || !challenge.active) {
      return '挑战配置不可用。';
    }
    if (Math.max(this.getCurrentSave().score, this.scoreSystem.score) < challenge.unlockScore) {
      return `${challenge.title} 需要积分 ${challenge.unlockScore} 解锁。`;
    }
    this.activeChallenge = challenge;
    this.activeChallengeStartedAt = Date.now();
    this.selectedThemeId = challenge.themeId;
    this.selectedInitialCannonLevel = Math.min(this.selectedInitialCannonLevel, challenge.cannonLevelCap);
    this.startFishing(challenge.themeId);
  }

  private startFishing(themeId: string): void {
    if (this.initialized) {
      return;
    }
    const requestedTheme = ConfigService.getSceneThemeById(themeId);
    const resolvedThemeId = !this.activeChallenge && this.isNewPlayerProtectionActive() && !this.isDebugLaunch() ? this.getNoviceThemeId() : requestedTheme.id;
    const theme = ConfigService.getSceneThemeById(resolvedThemeId);
    this.selectedThemeId = theme.id;
    this.currentThemeId = theme.id;
    this.firstBattleGoalSessionActive = this.gameMode === 'single' && !this.getCurrentSave().firstBattleCompleted;
    this.selectedInitialCannonLevel = this.isNewPlayerProtectionActive() ? this.getConfiguredCannonBounds().min : this.clampCannonLevel(this.selectedInitialCannonLevel);
    this.saveCurrentSelection();
    if (this.gameMode === 'single') {
      this.applyCurrentEconomy();
    } else {
      this.scoreSystem.reset();
    }
    if (this.menuLayer?.isValid) {
      this.menuLayer.active = false;
    }
    this.hideResultPanel();
    AnalyticsService.track('battle_start', {
      mode: this.gameMode,
      themeId: theme.id,
      cannonLevel: this.selectedInitialCannonLevel,
      coins: this.scoreSystem.coins,
      firstBattleCompleted: this.getCurrentSave().firstBattleCompleted,
    });
    this.buildScene(theme.id);
    this.playSceneBgm(theme.id);
    this.resetGame(false);
    this.initialized = true;
    this.updateHud();
    if (this.gameMode === 'multi') {
      void this.connectMultiplayer();
    }
  }

  private getLaunchParams(): Map<string, string> {
    const location = (globalThis as unknown as { location?: { search?: string } }).location;
    const search = location?.search?.replace(/^\?/, '') ?? '';
    const params = new Map<string, string>();
    for (const part of search.split('&')) {
      if (!part) {
        continue;
      }
      const [rawKey, rawValue = ''] = part.split('=');
      params.set(decodeURIComponent(rawKey), decodeURIComponent(rawValue));
    }
    return params;
  }


  private buildScene(themeId: string): void {
    const theme = ConfigService.getSceneThemeById(themeId);
    this.backgroundLayer = this.ensureChild('BackgroundLayer');
    this.fishLayer = this.ensureChild('FishLayer');
    this.bulletLayer = this.ensureChild('BulletLayer');
    this.netLayer = this.ensureChild('NetLayer');
    this.effectLayer = this.ensureChild('EffectLayer');
    this.uiLayer = this.ensureChild('UILayer');
    this.cannonAnchor = this.ensureChild('CannonAnchor');
    [this.backgroundLayer, this.fishLayer, this.bulletLayer, this.netLayer, this.effectLayer, this.cannonAnchor, this.uiLayer].forEach((node, index) => {
      node.active = true;
      node.setSiblingIndex(index);
    });

    this.setupSceneBackground(theme);
    this.drawBackground();

    const poolNode = this.ensureChild('PoolRoot');
    this.pool = poolNode.getComponent(PoolManager) ?? poolNode.addComponent(PoolManager);
    this.pool.warm('bullet', 24, () => this.createBulletNode());
    this.pool.warm('fish', 36, () => this.createFishNode());
    this.pool.warm('net', 12, () => this.createNetNode());
    this.pool.warm('text', 16, () => this.createFloatingTextNode());
    this.pool.warm('reward_coin', 24, () => {
      const node = new Node('RewardCoin');
      node.addComponent(UITransform).setContentSize(18, 18);
      node.addComponent(Graphics);
      return node;
    });

    const cannonNode = this.ensureChildUnder(this.cannonAnchor, 'Cannon');
    cannonNode.setPosition(0, -246, 0);
    this.cannon = cannonNode.getComponent(CannonController) ?? cannonNode.addComponent(CannonController);
    this.cannon.setLevel(this.getEffectiveCannonConfig(this.currentLevel));

    const hudNode = this.ensureChildUnder(this.uiLayer, 'HUD');
    this.applyAdaptiveUiScale(hudNode);
    this.hud = hudNode.getComponent(HUDController) ?? hudNode.addComponent(HUDController);
    this.hud.setMultiplierControls(
      () => this.setLevel(this.currentLevel - 1),
      () => this.setLevel(this.currentLevel + 1),
    );
    this.hud.setSkillHandler(() => {
      if (this.gameMode === 'multi') {
        this.sendMultiplayerAction();
        return;
      }
      this.useEquippedSkill();
    });
    this.hud.setExitHandler(() => this.returnToMenu());
    this.hud.setFishArchiveHandler(() => this.showMapFishArchiveOverlay());
    this.hud.setFeedbackHandler(() => this.openFeedbackOverlay('battle_hud'));
  }

  private showMapFishArchiveOverlay(): void {
    if (!this.uiLayer?.isValid) {
      return;
    }
    this.closeMapFishArchiveOverlay();
    const theme = ConfigService.getSceneThemeById(this.currentThemeId);
    const fishList = ConfigService.getFishForTheme(this.currentThemeId);
    if (fishList.length === 0) {
      this.hud.setHint('当前地图暂无鱼类百科数据。');
      return;
    }

    this.uiLayer.setSiblingIndex(this.node.children.length - 1);
    const overlay = new Node('FishArchiveOverlay');
    overlay.layer = this.uiLayer.layer;
    overlay.setParent(this.uiLayer);
    overlay.setSiblingIndex(this.uiLayer.children.length - 1);
    overlay.addComponent(UITransform).setContentSize(this.width, this.height);
    overlay.addComponent(BlockInputEvents);
    const shade = overlay.addComponent(Graphics);
    shade.fillColor = new Color(0, 10, 22, 178);
    shade.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    shade.fill();
    this.fishArchiveOverlay = overlay;

    const panelWidth = Math.min(1080, this.width - 96);
    const panelHeight = Math.min(604, this.height - 72);
    const panel = new Node('FishArchivePanel');
    panel.layer = overlay.layer;
    panel.setParent(overlay);
    panel.addComponent(UITransform).setContentSize(panelWidth, panelHeight);
    const panelGraphics = panel.addComponent(Graphics);
    panelGraphics.fillColor = new Color(5, 35, 62, 246);
    panelGraphics.roundRect(-panelWidth / 2, -panelHeight / 2, panelWidth, panelHeight, 28);
    panelGraphics.fill();
    panelGraphics.fillColor = new Color(20, 118, 166, 46);
    panelGraphics.roundRect(-panelWidth / 2 + 16, -panelHeight / 2 + 16, panelWidth - 32, panelHeight - 32, 22);
    panelGraphics.fill();
    panelGraphics.strokeColor = new Color(112, 238, 255, 230);
    panelGraphics.lineWidth = 3;
    panelGraphics.roundRect(-panelWidth / 2, -panelHeight / 2, panelWidth, panelHeight, 28);
    panelGraphics.stroke();

    const title = this.createArchiveLabel(`${theme.name} · 鱼类百科`, 0, panelHeight / 2 - 42, 26, new Color(255, 246, 190, 255), panelWidth - 220, 42, panel);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const subtitleText = `${theme.tag ?? '常规海域'} · 推荐 ${theme.recommendedCannonLevel ?? 1}x · ${theme.specialOutput ?? '均衡鱼群'}`;
    const subtitle = this.createArchiveLabel(subtitleText, 0, panelHeight / 2 - 78, 15, new Color(174, 232, 255, 255), panelWidth - 170, 32, panel);
    subtitle.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.createArchiveButton(panel, '关闭', panelWidth / 2 - 70, panelHeight / 2 - 42, 104, 36, new Color(166, 68, 84, 224), () => this.closeMapFishArchiveOverlay());

    const content = new Node('FishArchiveContent');
    content.layer = panel.layer;
    content.setParent(panel);
    content.addComponent(UITransform).setContentSize(panelWidth, panelHeight - 130);

    let pageIndex = 0;
    let selectedIndex = 0;
    const pageSize = 8;
    const maxPage = Math.max(0, Math.ceil(fishList.length / pageSize) - 1);
    const render = () => {
      content.removeAllChildren();
      const start = pageIndex * pageSize;
      const pageFish = fishList.slice(start, start + pageSize);
      const listX = -panelWidth / 2 + 188;
      const listTop = panelHeight / 2 - 136;
      pageFish.forEach((fish, index) => {
        const actualIndex = start + index;
        this.createArchiveFishCard(fish, actualIndex === selectedIndex, listX, listTop - index * 52, 334, 44, content, () => {
          selectedIndex = actualIndex;
          render();
        });
      });
      this.createArchiveFishDetail(fishList[selectedIndex], panelWidth / 2 - 336, 4, 650, panelHeight - 192, content);
      this.createArchiveButton(content, '上一页', -112, -panelHeight / 2 + 44, 112, 34, new Color(34, 126, 174, pageIndex > 0 ? 226 : 118), () => {
        pageIndex = Math.max(0, pageIndex - 1);
        selectedIndex = pageIndex * pageSize;
        render();
      });
      this.createArchiveButton(content, '下一页', 112, -panelHeight / 2 + 44, 112, 34, new Color(34, 126, 174, pageIndex < maxPage ? 226 : 118), () => {
        pageIndex = Math.min(maxPage, pageIndex + 1);
        selectedIndex = pageIndex * pageSize;
        render();
      });
      const page = this.createArchiveLabel(`${pageIndex + 1}/${maxPage + 1} · ${fishList.length}种`, 0, -panelHeight / 2 + 44, 15, new Color(220, 244, 255, 255), 190, 28, content);
      page.horizontalAlign = HorizontalTextAlignment.CENTER;
    };
    render();
  }

  private closeMapFishArchiveOverlay(): void {
    if (this.fishArchiveOverlay?.isValid) {
      this.fishArchiveOverlay.destroy();
    }
    this.fishArchiveOverlay = null;
  }

  private isBlockingOverlayOpen(): boolean {
    return (this.fishArchiveOverlay?.isValid === true && this.fishArchiveOverlay.active)
      || (this.feedbackOverlay?.isValid === true && this.feedbackOverlay.active);
  }

  private getFeedbackOverlayHost(): Node | null {
    if (this.resultLayer?.isValid && this.resultLayer.active) {
      return this.resultLayer;
    }
    if (this.uiLayer?.isValid && this.uiLayer.active) {
      return this.uiLayer;
    }
    return null;
  }

  private openFeedbackOverlay(source: FeedbackSource = 'battle_hud', draftMessage = '', category: FeedbackCategory = this.feedbackCategory, trackOpen = true): void {
    const host = this.getFeedbackOverlayHost();
    if (!host) {
      return;
    }
    const preservedMessage = draftMessage || this.feedbackInput?.string || '';
    this.closeFeedbackOverlay();
    this.feedbackSource = source;
    this.feedbackCategory = category;
    this.feedbackLastStatus = '';

    host.setSiblingIndex(this.node.children.length - 1);
    const overlay = new Node('FeedbackOverlay');
    overlay.layer = host.layer;
    overlay.setParent(host);
    overlay.setSiblingIndex(host.children.length - 1);
    overlay.addComponent(UITransform).setContentSize(this.width, this.height);
    overlay.addComponent(BlockInputEvents);
    const shade = overlay.addComponent(Graphics);
    shade.fillColor = new Color(0, 10, 22, 192);
    shade.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    shade.fill();
    this.feedbackOverlay = overlay;

    const panelWidth = Math.min(820, this.width - 120);
    const panelHeight = Math.min(520, this.height - 96);
    const panel = new Node('FeedbackPanel');
    panel.layer = overlay.layer;
    panel.setParent(overlay);
    panel.addComponent(UITransform).setContentSize(panelWidth, panelHeight);
    const panelGraphics = panel.addComponent(Graphics);
    panelGraphics.fillColor = new Color(5, 35, 62, 246);
    panelGraphics.roundRect(-panelWidth / 2, -panelHeight / 2, panelWidth, panelHeight, 28);
    panelGraphics.fill();
    panelGraphics.fillColor = new Color(20, 118, 166, 46);
    panelGraphics.roundRect(-panelWidth / 2 + 16, -panelHeight / 2 + 16, panelWidth - 32, panelHeight - 32, 22);
    panelGraphics.fill();
    panelGraphics.strokeColor = new Color(112, 238, 255, 230);
    panelGraphics.lineWidth = 3;
    panelGraphics.roundRect(-panelWidth / 2, -panelHeight / 2, panelWidth, panelHeight, 28);
    panelGraphics.stroke();

    const title = this.createArchiveLabel('意见反馈', 0, panelHeight / 2 - 42, 28, new Color(255, 246, 190, 255), panelWidth - 220, 42, panel);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const subtitle = this.createArchiveLabel(source === 'result_panel' ? '结算页反馈会附带本局结果上下文。' : '战斗内反馈会附带当前海域与炮台上下文。', 0, panelHeight / 2 - 76, 15, new Color(174, 232, 255, 255), panelWidth - 180, 28, panel);
    subtitle.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.createArchiveButton(panel, '关闭', panelWidth / 2 - 72, panelHeight / 2 - 42, 112, 38, new Color(166, 68, 84, 224), () => this.closeFeedbackOverlay());

    const categories: Array<{ key: FeedbackCategory; label: string }> = [
      { key: 'bug', label: 'Bug' },
      { key: 'balance', label: '平衡' },
      { key: 'ui', label: '界面' },
      { key: 'account', label: '账号' },
      { key: 'other', label: '其他' },
    ];
    categories.forEach((item, index) => {
      const active = this.feedbackCategory === item.key;
      this.createArchiveButton(
        panel,
        item.label,
        -panelWidth / 2 + 116 + index * 146,
        panelHeight / 2 - 128,
        120,
        38,
        active ? new Color(244, 171, 44, 238) : new Color(28, 142, 192, 228),
        () => {
          if (this.feedbackSubmitting) {
            return;
          }
          this.openFeedbackOverlay(source, this.feedbackInput?.string ?? preservedMessage, item.key, false);
        },
      );
    });

    const textBox = new Node('FeedbackInputBox');
    textBox.layer = panel.layer;
    textBox.setParent(panel);
    textBox.setPosition(new Vec3(0, -6, 0));
    textBox.addComponent(UITransform).setContentSize(panelWidth - 96, 188);
    const textBoxGraphics = textBox.addComponent(Graphics);
    textBoxGraphics.fillColor = new Color(4, 28, 52, 235);
    textBoxGraphics.roundRect(-(panelWidth - 96) / 2, -94, panelWidth - 96, 188, 18);
    textBoxGraphics.fill();
    textBoxGraphics.strokeColor = new Color(108, 220, 255, 170);
    textBoxGraphics.lineWidth = 2;
    textBoxGraphics.roundRect(-(panelWidth - 96) / 2, -94, panelWidth - 96, 188, 18);
    textBoxGraphics.stroke();

    const editBox = textBox.addComponent(EditBox);
    editBox.placeholder = '请在这里输入反馈内容';
    editBox.maxLength = 500;
    editBox.inputMode = EditBox.InputMode.ANY;
    editBox.string = preservedMessage;
    this.feedbackInput = editBox;

    const helper = this.createArchiveLabel(`分类：${this.getFeedbackCategoryName(this.feedbackCategory)} · 最少 5 字，最多 500 字`, 0, -122, 14, new Color(176, 238, 255, 255), panelWidth - 120, 24, panel);
    helper.horizontalAlign = HorizontalTextAlignment.CENTER;
    const status = this.createArchiveLabel('提交后会自动附带当前对局与版本信息。', 0, -154, 14, new Color(214, 246, 255, 255), panelWidth - 120, 24, panel);
    status.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.feedbackStatusLabel = status;
    this.setFeedbackStatus('提交后会自动附带当前对局与版本信息。', new Color(214, 246, 255, 255));

    this.createArchiveButton(panel, '取消', -96, -panelHeight / 2 + 48, 136, 42, new Color(30, 112, 158, 228), () => this.closeFeedbackOverlay());
    this.createArchiveButton(panel, '提交反馈', 96, -panelHeight / 2 + 48, 168, 46, new Color(244, 171, 44, 238), () => {
      void this.submitFeedback();
    });

    if (trackOpen) {
      AnalyticsService.track('feedback_opened', {
        source,
        category: this.feedbackCategory,
        mode: this.gameMode,
        themeId: this.currentThemeId,
        resultVisible: this.resultLayer?.active === true,
      });
    }
  }

  private closeFeedbackOverlay(): void {
    if (this.feedbackOverlay?.isValid) {
      this.feedbackOverlay.destroy();
    }
    this.feedbackOverlay = null;
    this.feedbackInput = null;
    this.feedbackStatusLabel = null;
    this.feedbackSubmitting = false;
  }

  private setFeedbackStatus(text: string, color: Color): void {
    this.feedbackLastStatus = text;
    if (!this.feedbackStatusLabel) {
      return;
    }
    this.feedbackStatusLabel.string = text;
    this.feedbackStatusLabel.color = color;
  }

  private getFeedbackCategoryName(category: FeedbackCategory): string {
    const names: Record<FeedbackCategory, string> = {
      bug: 'Bug',
      balance: '平衡',
      ui: '界面',
      account: '账号',
      other: '其他',
    };
    return names[category];
  }

  private getFeedbackBridgeState(): Record<string, unknown> {
    return {
      open: this.feedbackOverlay?.active === true,
      source: this.feedbackSource,
      category: this.feedbackCategory,
      submitting: this.feedbackSubmitting,
      status: this.feedbackLastStatus,
      messageLength: (this.feedbackInput?.string ?? '').length,
    };
  }

  private async submitFeedback(): Promise<void> {
    if (this.feedbackSubmitting) {
      return;
    }
    const message = (this.feedbackInput?.string ?? '').replace(/[\r\n\t]+/g, ' ').trim();
    if (message.length < 5) {
      this.setFeedbackStatus('请至少输入 5 个字，再提交反馈。', new Color(255, 138, 104, 255));
      return;
    }
    this.feedbackSubmitting = true;
    this.setFeedbackStatus('反馈提交中...', new Color(255, 226, 142, 255));
    try {
      const response = await FeedbackService.submit({
        message,
        category: this.feedbackCategory,
        source: this.feedbackSource,
        guestId: this.saveMode === 'guest' ? this.guestSave.guestId : undefined,
        context: {
          gameMode: this.gameMode,
          themeId: this.currentThemeId || this.selectedThemeId,
          roomId: this.gameMode === 'multi' ? this.roomId : '',
          cannonLevel: this.initialized ? this.currentLevel : this.selectedInitialCannonLevel,
          coins: this.scoreSystem.coins,
          score: this.scoreSystem.score,
          configVersion: this.getConfigVersionText(),
        },
      });
      AnalyticsService.track('feedback_submitted', {
        feedbackId: response.feedbackId,
        source: this.feedbackSource,
        category: this.feedbackCategory,
        mode: this.gameMode,
        messageLength: message.length,
      });
      this.setFeedbackStatus('反馈已提交，感谢你的建议。', new Color(132, 238, 184, 255));
      if (this.initialized) {
        this.hud.setHint('反馈已提交，感谢你的建议。');
      }
      this.scheduleOnce(() => this.closeFeedbackOverlay(), 0.9);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '反馈提交失败，请稍后再试。';
      AnalyticsService.track('feedback_submit_failed', {
        source: this.feedbackSource,
        category: this.feedbackCategory,
        mode: this.gameMode,
        reason,
      });
      this.setFeedbackStatus(reason, new Color(255, 138, 104, 255));
    } finally {
      this.feedbackSubmitting = false;
    }
  }

  private createArchiveFishCard(fish: FishConfig, selected: boolean, x: number, y: number, width: number, height: number, parent: Node, onClick: () => void): void {
    const node = new Node(`ArchiveFish_${fish.id}`);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = selected ? new Color(31, 138, 184, 238) : new Color(7, 56, 88, 218);
    graphics.roundRect(-width / 2, -height / 2, width, height, 12);
    graphics.fill();
    graphics.strokeColor = selected ? new Color(255, 224, 116, 245) : new Color(91, 206, 242, 150);
    graphics.lineWidth = selected ? 3 : 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 12);
    graphics.stroke();
    this.createArchiveFishPreview(fish, -144, 0, 30, 30, node);
    const special = fish.special ? ` · ${this.getArchiveSpecialName(fish.special)}` : '';
    const title = this.createArchiveLabel(fish.name, -20, 8, 15, selected ? new Color(255, 246, 190, 255) : new Color(238, 250, 255, 255), 194, 20, node);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    const meta = this.createArchiveLabel(`${fish.rarity} · T${fish.tier}${special}`, -20, -11, 11, new Color(159, 232, 255, 255), 194, 16, node);
    meta.horizontalAlign = HorizontalTextAlignment.LEFT;
    const reward = this.createArchiveLabel(`${fish.coinReward}金`, 132, -1, 13, new Color(255, 226, 142, 255), 48, 20, node);
    reward.horizontalAlign = HorizontalTextAlignment.RIGHT;
    this.attachArchiveButton(node, onClick);
  }

  private createArchiveFishDetail(fish: FishConfig, x: number, y: number, width: number, height: number, parent: Node): void {
    const node = new Node(`ArchiveDetail_${fish.id}`);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(2, 24, 45, 208);
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.fill();
    graphics.strokeColor = new Color(88, 208, 244, 150);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.stroke();

    this.createArchiveFishPreview(fish, -262, height / 2 - 70, 76, 58, node);
    const title = this.createArchiveLabel(fish.name, -18, height / 2 - 48, 23, new Color(255, 246, 190, 255), 360, 32, node);
    title.horizontalAlign = HorizontalTextAlignment.LEFT;
    const meta = this.createArchiveLabel(`${fish.family} · ${fish.rarity} · T${fish.tier} · ${fish.sizeBand}`, -18, height / 2 - 82, 14, new Color(159, 232, 255, 255), 360, 22, node);
    meta.horizontalAlign = HorizontalTextAlignment.LEFT;

    const stats = [
      `分数 ${fish.score}`,
      `金币 ${fish.coinReward}`,
      `生命 ${fish.hp}`,
      `速度 ${fish.speed}`,
      `捕获 ${Math.round(fish.catchBase * 1000) / 10}%`,
      fish.special ? `特殊 ${this.getArchiveSpecialName(fish.special)}` : '普通鱼种',
    ].join('   ');
    const statsLabel = this.createArchiveLabel(stats, 0, height / 2 - 124, 14, new Color(255, 226, 142, 255), width - 56, 28, node);
    statsLabel.horizontalAlign = HorizontalTextAlignment.CENTER;

    const archive = fish.archive;
    const detailText = [
      `栖息地：${archive?.habitat ?? '待补充'}`,
      `鱼种特性：${this.getArchiveFishTraitText(fish)}`,
      `百科介绍：${archive?.story ?? this.getArchiveFishStoryFallback(fish)}`,
      `捕获建议：${archive?.collectorNote ?? '观察游速和体型，选择合适倍率持续追击。'}`,
    ].join('\n\n');
    const detail = this.createArchiveLabel(detailText, 0, -18, 15, new Color(220, 244, 255, 255), width - 72, height - 200, node);
    detail.horizontalAlign = HorizontalTextAlignment.LEFT;
  }

  private createArchiveFishPreview(fish: FishConfig, x: number, y: number, width: number, height: number, parent: Node): void {
    const holder = new Node(`ArchivePreview_${fish.id}`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(width, height);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void this.loadBattleFishPreviewFrame(fish).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
      }
    });
  }

  private loadBattleFishPreviewFrame(fish: FishConfig): Promise<SpriteFrame | null> {
    const cached = this.battleFishPreviewPromises.get(fish.id);
    if (cached) {
      return cached;
    }
    const swim = fish.visual?.swim;
    const firstFrame = swim ? `${swim.folder}/${swim.framePrefix}01` : '';
    const promise = (fish.visual?.icon ? ConfigService.loadSpriteFrame(fish.visual.icon) : Promise.resolve(null)).then((iconFrame) => {
      if (iconFrame || !firstFrame) {
        return iconFrame;
      }
      return ConfigService.loadSpriteFrame(firstFrame);
    });
    this.battleFishPreviewPromises.set(fish.id, promise);
    return promise;
  }

  private createArchiveButton(parent: Node, text: string, x: number, y: number, width: number, height: number, color: Color, onClick: () => void): void {
    const node = new Node(`${text}ArchiveButton`);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = color;
    graphics.roundRect(-width / 2, -height / 2, width, height, 16);
    graphics.fill();
    graphics.strokeColor = new Color(220, 248, 255, 210);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 16);
    graphics.stroke();
    this.attachArchiveButton(node, onClick);
    const label = this.createArchiveLabel(text, 0, 0, Math.min(18, height - 10), new Color(255, 252, 232, 255), width - 18, height - 8, node);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private attachArchiveButton(node: Node, onClick: () => void): void {
    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.94;
    node.on(Button.EventType.CLICK, () => {
      AudioManager.playSfx('audio/sfx/ui_click_soft', 0.54, 'normal', 0.08);
      onClick();
    }, this);
  }

  private createArchiveLabel(text: string, x: number, y: number, fontSize: number, color: Color, width: number, height: number, parent: Node): Label {
    const node = new Node('ArchiveLabel');
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.color = color;
    label.fontSize = fontSize;
    label.lineHeight = Math.min(fontSize + 5, Math.max(fontSize, height - 2));
    label.enableWrapText = true;
    label.overflow = Label.Overflow.SHRINK;
    return label;
  }

  private getArchiveFishTraitText(fish: FishConfig): string {
    if (fish.archive?.trait) {
      return fish.archive.trait;
    }
    const familyTraits: Record<FishConfig['family'], string> = {
      tropical: '热带珊瑚鱼，颜色鲜亮，常沿珊瑚边缘成群穿梭。',
      lantern: '发光鱼种，会用亮色身体在昏暗水层中保持辨识度。',
      puffer: '圆身体型，转向慢但轮廓明显，适合练习持续追击。',
      turtle: '甲壳厚实、移动沉稳，通常承担宝藏或高价值目标定位。',
      octopus: '软体目标，行动节奏不规则，容易穿插在鱼群之间。',
      shark: '掠食性鱼种，体型压迫感强，适合作为高价值或 Boss 目标。',
      ray: '扁平体型，游动轨迹平滑，容易贴近地图边缘滑行。',
      crab: '甲壳类目标，横向移动明显，适合用网径较大的炮台覆盖。',
      deepsea: '深海鱼种，色彩更冷、轮廓更硬，常在高阶段海域出现。',
      mythic: '传说鱼种，奖励高、压迫感强，通常需要集中火力应对。',
    };
    const sizeTraits: Record<FishConfig['sizeBand'], string> = {
      tiny: '体型很小，适合鱼潮中快速积累节奏。',
      small: '小型目标，出现频率高，适合新手稳定获取金币。',
      mid: '中型目标，收益和难度更均衡，是地图中的主要追击对象。',
      big: '大型目标，生命更高，需要更长时间压制。',
      huge: '巨型目标，移动沉重但奖励更高。',
      boss: 'Boss 目标，拥有更高生命和更强压迫感。',
    };
    const speedText = fish.speed >= 58 ? '游速偏快，容易从炮口前滑走。' : fish.speed <= 34 ? '游速较慢，适合瞄准后持续输出。' : '游速稳定，适合练习连续命中。';
    const specialText = fish.special ? `带有${this.getArchiveSpecialName(fish.special)}特性，捕获时会触发额外反馈。` : '没有额外特殊技能，主要考验基础瞄准和火力节奏。';
    return `${familyTraits[fish.family]}${sizeTraits[fish.sizeBand]}${speedText}${specialText}`;
  }

  private getArchiveFishStoryFallback(fish: FishConfig): string {
    const rarityText = fish.rarity === 'common' ? '常见目标' : fish.rarity === 'uncommon' ? '进阶收益目标' : fish.rarity === 'rare' ? '稀有高价值目标' : fish.rarity === 'elite' ? '精英鱼种' : '传说鱼种';
    return `${fish.name}是当前海域的${rarityText}，在猎场中承担${fish.sizeBand === 'boss' ? '阶段挑战和惊喜奖励' : '生态填充与收益节奏'}定位。`;
  }

  private getArchiveSpecialName(special: string): string {
    const names: Record<string, string> = {
      treasure: '宝藏',
      bomb: '炸弹',
      freeze: '冰冻',
      lightning: '闪电',
      multiplier: '倍率',
      shield: '护盾',
    };
    return names[special] ?? special;
  }

  private returnToMenu(): void {
    this.closeMapFishArchiveOverlay();
    this.closeFeedbackOverlay();
    if (!this.initialized) {
      return;
    }
    const isMultiplayer = this.gameMode === 'multi';
    const shouldShowResult = this.gameMode === 'single' || isMultiplayer;
    if (isMultiplayer && this.network?.connected && !this.roomSettlement) {
      this.network.send({ type: 'request_settlement' });
    }
    const resultStats = isMultiplayer ? this.collectMultiplayerResultStats(this.collectResultStats()) : this.collectResultStats();
    if (isMultiplayer) {
      this.applyMultiplayerSeasonProgress();
    }
    AnalyticsService.track('battle_end', {
      mode: this.gameMode,
      durationSeconds: resultStats.durationSeconds,
      fireCount: resultStats.fireCount,
      earnedCoins: resultStats.earnedCoins,
      spentCoins: resultStats.spentCoins,
      caughtFish: resultStats.caughtFish,
      fishTideCount: resultStats.fishTideCount,
      feverCount: resultStats.feverCount,
      netCoins: resultStats.earnedCoins - resultStats.spentCoins,
      averageSpendPerMinute: resultStats.averageSpendPerMinute,
      averageEarnPerMinute: resultStats.averageEarnPerMinute,
      maxCannonLevelUsed: resultStats.maxCannonLevelUsed,
      firstBattleCompleted: this.getCurrentSave().firstBattleCompleted,
      bankrupt: this.scoreSystem.coins <= 0,
    });
    this.saveCurrentEconomy();
    this.applyMapMasterySettlement(resultStats);
    this.applyChallengeSettlement(resultStats);
    this.updateAchievements();
    this.activeChallenge = null;
    this.activeChallengeStartedAt = 0;
    const activityMessages = this.applySessionDailyProgress();
    if (activityMessages.length > 0) {
      resultStats.activityMessages = activityMessages.slice(0, 4);
    }
    this.network?.close();
    this.network = null;
    this.multiplayerPlayers.clear();
    this.roomRareSizeLeaderboard = [];
    this.localPlayerId = '';
    this.holdingFire = false;
    this.resetFishTideBgm(true);
    this.resetBossBgm(true);
    [...this.bullets].forEach((item) => this.recycleBullet(item));
    [...this.fish].forEach((item) => this.recycleFish(item));
    [...this.nets].forEach((item) => this.recycleNet(item));
    [...this.floatingTexts].forEach((item) => this.recycleFloatingText(item));
    [...this.rewardCoins].forEach((item) => this.recycleRewardCoin(item));
    [...this.hitImpactParticles].forEach((item) => this.recycleHitImpactParticle(item));
    this.catchPressure.clear();
    this.fishTideIdByFish.clear();
    this.pressureFeedbackAt.clear();
    this.bossEscapeAt.clear();
    this.bossCountdownHintAt.clear();
    this.bossHitCountByFish.clear();
    this.bossPhaseByFish.clear();
    this.bossWeakPointUntil.clear();
    this.bossWeakPointHitsByFish.clear();
    this.frozenFishUntil.clear();
    this.shieldHitsRemaining.clear();
    this.recentSpecialCapture = null;
    this.feverRewardTracking = false;
    this.activeFishTideLabel = '';
    this.activeMapWeather = null;
    this.activeMapWeatherTime = 0;
    this.activeMapZone = null;
    this.activeMapZoneTime = 0;
    this.mapEventTriggeredThisSession = false;
    this.mapZoneTriggeredThisSession = false;
    this.spawnSystem.reset();
    if (this.gameMode === 'single') {
      this.scoreSystem.resetTransientState();
    } else {
      this.scoreSystem.reset();
    }
    this.fireCooldown = 0;
    this.skillCooldown = 0;
    this.skillActiveTime = 0;
    this.skillEffectType = '';
    this.initialized = false;
    this.clearSceneBackground();
    [this.backgroundLayer, this.fishLayer, this.bulletLayer, this.netLayer, this.effectLayer, this.uiLayer, this.cannonAnchor].forEach((node) => {
      if (node?.isValid) {
        node.active = false;
      }
    });
    if (shouldShowResult) {
      this.showResultPanel(resultStats, isMultiplayer ? [] : this.getDailyTaskViews());
    } else {
      this.showMainMenu();
    }
  }

  private applyMultiplayerSeasonProgress(): void {
    const local = this.localPlayerId ? this.multiplayerPlayers.get(this.localPlayerId) : null;
    const gained = Math.max(0, Math.floor(local?.roomPoints ?? 0));
    if (gained <= 0) {
      return;
    }
    const save = this.getCurrentSave();
    const roomPoints = save.roomPoints + gained;
    this.patchCurrentSave({ roomPoints });
    AnalyticsService.track('room_points_earned', { gained, total: roomPoints, rank: this.getSeasonRank(roomPoints), roomId: this.roomId });
  }

  private showResultPanel(stats: ResultPanelStats, dailyTasks: DailyTaskView[]): void {
    AudioManager.playSfx('audio/sfx/settlement_summary', 0.74, 'important', 1.2);
    this.resultLayer = this.ensureChild('ResultLayer');
    this.resultLayer.active = true;
    this.resultLayer.removeAllChildren();
    const result = this.resultLayer.getComponent(ResultPanelController) ?? this.resultLayer.addComponent(ResultPanelController);
    this.applyAdaptiveUiScale(this.resultLayer);
    result.setup(stats, {
      replay: () => {
        this.hideResultPanel();
        this.startFishing(this.currentThemeId);
      },
      upgradeCannon: () => this.showMainMenu('shop'),
      openTasks: () => this.showMainMenu('tasks'),
      openRewardCenter: () => this.showMainMenu('rewardCenter'),
      openFishBook: () => this.showMainMenu('fishbook'),
      openFeedback: () => this.openFeedbackOverlay('result_panel'),
      backToMenu: () => this.showMainMenu('map'),
    }, dailyTasks);
  }

  private hideResultPanel(): void {
    this.closeFeedbackOverlay();
    if (!this.resultLayer?.isValid) {
      return;
    }
    this.resultLayer.active = false;
    this.resultLayer.removeAllChildren();
  }

  private async connectMultiplayer(): Promise<void> {
    const network = new WebSocketClient();
    this.network = network;
    this.registerNetworkHandlers(network);
    this.hud.setRoomStatus(`连接中 ${this.roomId}`);
    this.hud.setHint('正在连接联网房间服务器。');

    try {
      await network.connect(this.serverUrl);
      const save = this.getCurrentSave();
      network.send({ type: 'join_room', roomId: this.roomId, name: this.getMultiplayerPlayerName(), avatarId: save.avatarId, titleId: save.titleId, rareSizeRecords: save.rareSizeRecords });
      this.hud.setRoomStatus(`已连接 ${this.roomId}`);
    } catch (error) {
      this.hud.setRoomStatus('联网连接失败');
      this.hud.setHint('无法连接 ws://localhost:8080，请先启动 buyudaren/server。');
      AnalyticsService.logException(error, { area: 'multiplayer_connect', roomId: this.roomId });
    }
  }

  private getMultiplayerPlayerName(): string {
    const requested = this.getLaunchParams().get('name')?.trim();
    const name = requested || this.accountUser?.username || '游客玩家';
    return name.replace(/[\r\n\t]/g, ' ').slice(0, 20) || '游客玩家';
  }

  private registerNetworkHandlers(network: WebSocketClient): void {
    network.on('welcome', (message) => {
      if (message.type !== 'welcome') {
        return;
      }
      this.localPlayerId = message.playerId;
      this.roomId = message.roomId;
      this.hud.setRoomStatus(`房间 ${message.roomId} · 座位 ${message.seat + 1}`);
      this.hud.setHint('已进入联网房间，开火将由服务器校验金币和冷却。');
    });

    network.on('room_state', (message) => {
      if (message.type !== 'room_state') {
        return;
      }
      this.roomId = message.roomId;
      this.multiplayerPlayers.clear();
      for (const player of message.players) {
        this.multiplayerPlayers.set(player.playerId, player);
        if (player.playerId === this.localPlayerId) {
          this.applyLocalPlayerState(player);
        }
      }
      this.roomGoal = message.roomGoal ?? null;
      this.roomTasks = message.roomTasks ?? [];
      this.roomSettlement = message.settlement ?? null;
      this.roomRareSizeLeaderboard = message.rareSizeLeaderboard ?? [];
      this.refreshMultiplayerHud();
    });

    network.on('player_joined', (message) => {
      if (message.type !== 'player_joined') {
        return;
      }
      this.multiplayerPlayers.set(message.player.playerId, message.player);
      this.refreshMultiplayerHud();
    });

    network.on('player_left', (message) => {
      if (message.type !== 'player_left') {
        return;
      }
      this.multiplayerPlayers.delete(message.playerId);
      this.refreshMultiplayerHud();
    });

    network.on('player_level', (message) => {
      if (message.type !== 'player_level') {
        return;
      }
      const player = this.multiplayerPlayers.get(message.playerId);
      if (player) {
        player.cannonLevel = message.level;
      }
      if (message.playerId === this.localPlayerId) {
        this.currentLevel = message.level;
        this.cannon.setLevel(this.getEffectiveCannonConfig(this.currentLevel));
      }
      this.refreshMultiplayerHud();
    });

    network.on('bullet_fired', (message) => {
      if (message.type !== 'bullet_fired') {
        return;
      }
      this.spawnNetworkBullet(message.bulletId, message.x, message.y, message.angle, message.level);
      if (message.playerId === this.localPlayerId) {
        this.scoreSystem.coins = message.coins;
        this.cannon.pulse();
        this.updateHud();
      }
    });

    network.on('bullet_bounced', (message) => {
      if (message.type !== 'bullet_bounced') {
        return;
      }
      const bullet = this.networkBulletsById.get(message.bulletId);
      if (!bullet) {
        return;
      }
      bullet.applyNetworkBounce(new Vec3(message.x, message.y, 0), message.velocityX, message.velocityY, message.bounceCount);
    });

    network.on('economy_update', (message) => {
      if (message.type !== 'economy_update') {
        return;
      }
      const player = this.multiplayerPlayers.get(message.playerId);
      if (player) {
        player.score = message.score;
        player.coins = message.coins;
        player.combo = message.combo;
        player.feverRatio = message.feverRatio;
        player.feverActive = message.feverActive;
        player.contribution = message.contribution ?? player.contribution;
        player.bossDamage = message.bossDamage ?? player.bossDamage;
        player.mvpCount = message.mvpCount ?? player.mvpCount;
        player.roomPoints = message.roomPoints ?? player.roomPoints;
        player.seasonRank = message.seasonRank ?? player.seasonRank;
      }
      if (message.playerId === this.localPlayerId) {
        this.scoreSystem.score = message.score;
        this.scoreSystem.coins = message.coins;
        this.scoreSystem.combo = message.combo;
        this.networkFeverRatio = message.feverRatio;
        this.networkFeverActive = message.feverActive;
        this.updateHud();
      }
      this.refreshMultiplayerHud();
    });

    network.on('fire_rejected', (message) => {
      if (message.type !== 'fire_rejected') {
        return;
      }
      this.hud.setHint(message.reason === 'NOT_ENOUGH_COINS' ? '服务器拒绝：金币不足。' : '服务器拒绝：开火冷却中。');
    });

    network.on('room_goal', (message) => {
      if (message.type !== 'room_goal') {
        return;
      }
      this.roomGoal = message.roomGoal;
      if (message.roomGoal.event === 'boss_defeated') {
        const mvp = message.roomGoal.mvp?.name ?? '队伍';
        this.hud.setHint(`共同 Boss 已击败，MVP：${mvp}，全员获得协作奖励。`);
      } else if (message.roomGoal.event === 'tide_reward') {
        this.hud.setHint('鱼潮协作完成，全员获得协作金币奖励。');
      }
      this.refreshMultiplayerHud();
    });

    network.on('room_tasks', (message) => {
      if (message.type !== 'room_tasks') {
        return;
      }
      this.roomTasks = message.roomTasks;
      const completed = this.roomTasks.filter((task) => task.completed).length;
      if (completed > 0) {
        this.hud.setHint(`房间共同任务进度更新：已完成 ${completed}/${this.roomTasks.length}。`);
      }
      this.refreshMultiplayerHud();
    });

    network.on('room_settlement', (message) => {
      if (message.type !== 'room_settlement') {
        return;
      }
      this.roomSettlement = message.settlement;
      const mvp = message.settlement.mvp?.name ?? '队伍';
      this.hud.setHint(`房间结算完成，MVP：${mvp}。`);
      this.refreshMultiplayerHud();
    });

    network.on('player_quick_phrase', (message) => {
      if (message.type !== 'player_quick_phrase') {
        return;
      }
      this.showFloatingText(message.text, new Color(176, 238, 255, 255), new Vec3(0, 120, 0));
      this.hud.setHint(`${message.name}：${message.text}`);
    });

    network.on('player_focus_target', (message) => {
      if (message.type !== 'player_focus_target') {
        return;
      }
      this.showFloatingText('集火标记', new Color(255, 226, 118, 255), new Vec3(0, 148, 0));
      this.hud.setHint(`${message.name} 标记目标：${message.target}`);
    });

    network.on('room_coop_skill', (message) => {
      if (message.type !== 'room_coop_skill') {
        return;
      }
      this.showFloatingText('协作技能', new Color(126, 238, 255, 255), new Vec3(0, 176, 0));
      this.hud.setHint(`${message.name} 启动协作技能，房间输出提升。`);
    });

    network.on('error', (message) => {
      if (message.type !== 'error') {
        return;
      }
      this.hud.setHint(`服务器错误：${message.message}`);
    });

    network.onClose(() => {
      this.hud.setRoomStatus('联网已断开');
    });

    network.onError((message) => {
      this.hud.setHint(message);
    });
  }

  private applyLocalPlayerState(player: PublicPlayerState): void {
    this.scoreSystem.score = player.score;
    this.scoreSystem.coins = player.coins;
    this.scoreSystem.combo = player.combo;
    this.currentLevel = player.cannonLevel;
    this.networkFeverRatio = player.feverRatio;
    this.networkFeverActive = player.feverActive;
    this.cannon.setLevel(this.getEffectiveCannonConfig(this.currentLevel));
  }

  private sendMultiplayerAction(): void {
    if (this.gameMode !== 'multi' || !this.network?.connected) {
      return;
    }
    const action = this.multiplayerActionIndex % 3;
    this.multiplayerActionIndex += 1;
    if (action === 0) {
      this.sendQuickPhrase();
      return;
    }
    if (action === 1) {
      const target = this.roomGoal?.bossName ?? 'boss';
      this.network.send({ type: 'focus_target', target });
      this.hud.setHint(`已标记集火目标：${target}`);
      AnalyticsService.track('room_focus_target_sent', { target, roomId: this.roomId });
      return;
    }
    const local = this.localPlayerId ? this.multiplayerPlayers.get(this.localPlayerId) : null;
    if ((local?.contribution ?? 0) < 80) {
      this.hud.setHint('协作技能需要 80 贡献，先参与 Boss 或共同任务。');
      return;
    }
    this.network.send({ type: 'coop_skill', skillId: 'team_focus' });
    this.hud.setHint('已请求启动房间协作技能。');
    AnalyticsService.track('room_coop_skill_sent', { roomId: this.roomId });
  }

  private sendQuickPhrase(): void {
    if (this.gameMode !== 'multi' || !this.network?.connected) {
      return;
    }
    const phraseIds = ['focus_boss', 'tide_ready', 'need_help', 'nice_catch'];
    const phraseId = phraseIds[this.quickPhraseIndex % phraseIds.length];
    this.quickPhraseIndex += 1;
    this.network.send({ type: 'quick_phrase', phraseId });
    AnalyticsService.track('quick_phrase_sent', { phraseId, roomId: this.roomId });
  }

  private refreshMultiplayerHud(): void {
    if (this.gameMode !== 'multi') {
      return;
    }
    const players = [...this.multiplayerPlayers.values()].sort((a, b) => a.seat - b.seat);
    const playerRows = players.map((player) => {
      const self = player.playerId === this.localPlayerId ? ' 我' : '';
      return `${player.seat + 1}号${self} ${player.name} ${player.cannonLevel}x 金币${player.coins} 贡献${player.contribution ?? 0} ${player.seasonRank ?? '青铜渔手'}${player.roomPoints ?? 0}`;
    });
    this.hud.setPlayers([...playerRows, this.formatRoomGoalSummary(), this.formatRoomTaskSummary(), this.formatRoomSettlementSummary()].filter(Boolean).join('\n'));
  }

  private formatRoomGoalSummary(): string {
    if (!this.roomGoal) {
      return '房间目标：共同 Boss 与鱼潮协作准备中';
    }
    const bossHp = `${Math.max(0, Math.ceil(this.roomGoal.bossHp))}/${Math.max(1, Math.ceil(this.roomGoal.bossMaxHp))}`;
    const tide = `${this.roomGoal.tideProgress}/${this.roomGoal.tideTarget}`;
    const leader = this.roomGoal.leaderboard[0];
    const leaderText = leader ? `榜首 ${leader.name} 贡献${leader.contribution}` : '暂无榜首';
    return `Boss ${this.roomGoal.bossName} ${bossHp} · 鱼潮协作 ${tide} · ${leaderText}`;
  }

  private formatRoomTaskSummary(): string {
    if (this.roomTasks.length === 0) {
      return '共同任务：等待服务器下发';
    }
    return `共同任务：${this.roomTasks.map((task) => `${task.title}${Math.min(task.progress, task.target)}/${task.target}`).join(' · ')}`;
  }

  private formatRoomSettlementSummary(): string {
    if (!this.roomSettlement) {
      return '';
    }
    const mvp = this.roomSettlement.mvp ? `MVP ${this.roomSettlement.mvp.name}` : 'MVP 待定';
    const reward = this.roomSettlement.awards.find((award) => award.playerId === this.localPlayerId)?.reward ?? this.roomSettlement.sharedReward;
    return `结算：${mvp} · 我的奖励 ${reward}`;
  }

  private sendAim(dt: number): void {
    this.lastAimSentAt += dt;
    if (this.lastAimSentAt < 0.08) {
      return;
    }
    this.lastAimSentAt = 0;
    const direction = this.cannon.getDirection();
    const angle = Math.atan2(direction.y, direction.x) * (180 / Math.PI);
    this.network?.send({ type: 'set_aim', angle });
  }

  private spawnNetworkBullet(bulletId: number, x: number, y: number, angle: number, level: number): void {
    const config = ConfigService.getCannonLevel(level);
    AudioManager.playSfx(config.visual?.fireSfx);
    const bulletNode = this.pool.spawn('bullet', () => this.createBulletNode(), this.bulletLayer);
    const bullet = bulletNode.getComponent(BulletController)!;
    const angleRad = angle * (Math.PI / 180);
    bullet.onSpawn(new Vec3(x, y, 0), new Vec3(Math.cos(angleRad), Math.sin(angleRad), 0), config);
    bullet.setBulletId(bulletId);
    this.networkBulletsById.set(bulletId, bullet);
    this.bullets.push(bullet);
  }

  private ensureChild(name: string): Node {
    const existing = this.node.getChildByName(name);
    if (existing) {
      existing.layer = this.node.layer;
      return existing;
    }
    const node = new Node(name);
    node.layer = this.node.layer;
    node.addComponent(UITransform).setContentSize(this.width, this.height);
    node.setParent(this.node);
    return node;
  }

  private ensureChildUnder(parent: Node, name: string): Node {
    const matches = parent.children.filter((child) => child.name === name);
    const existing = matches[0];
    matches.slice(1).forEach((child) => child.destroy());
    if (existing) {
      existing.layer = parent.layer;
      return existing;
    }
    const node = new Node(name);
    node.layer = parent.layer;
    node.addComponent(UITransform).setContentSize(this.width, this.height);
    node.setParent(parent);
    return node;
  }

  private setupSceneBackground(theme: SceneThemeConfig): void {
    this.clearSceneBackground();
    this.backgroundImageNode = undefined;
    this.backgroundSprite = undefined;
    this.backgroundAtmosphereNode = undefined;
    this.backgroundAtmosphereGraphics = undefined;
    this.backgroundFeverState = null;
    this.backgroundAtmosphereTime = 0;

    const layers = [...theme.layers]
      .filter((layer) => !layer.tiling)
      .sort((a, b) => a.zIndex - b.zIndex);
    layers.forEach((layer, index) => {
      this.sceneLayerDriftSpeeds.push(layer.speed);
      const node = new Node(`SceneLayer_${layer.name}`);
      node.layer = this.backgroundLayer.layer;
      node.setParent(this.backgroundLayer);
      node.setSiblingIndex(index);
      node.setPosition(0, 0, 0);
      node.addComponent(UITransform).setContentSize(this.width, this.height);
      const sprite = node.addComponent(Sprite);
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      node.active = false;
      this.sceneLayerNodes.push(node);
      this.sceneLayerSprites.push(sprite);

      void ConfigService.loadSpriteFrame(layer.sprite).then((spriteFrame) => {
        if (!spriteFrame || !node.isValid) {
          return;
        }
        sprite.spriteFrame = spriteFrame;
        node.active = true;
        this.drawBackground();
      });
    });

    this.backgroundAtmosphereNode = new Node('SceneAtmosphereLayer');
    this.backgroundAtmosphereNode.layer = this.backgroundLayer.layer;
    this.backgroundAtmosphereNode.setParent(this.backgroundLayer);
    this.backgroundAtmosphereNode.setSiblingIndex(layers.length + 1);
    this.backgroundAtmosphereNode.addComponent(UITransform).setContentSize(this.width, this.height);
    this.backgroundAtmosphereGraphics = this.backgroundAtmosphereNode.addComponent(Graphics);
    this.sceneLayerNodes.push(this.backgroundAtmosphereNode);
    this.drawSceneAtmosphere();
  }

  private clearSceneBackground(): void {
    for (const node of this.sceneLayerNodes) {
      if (node.isValid) {
        node.destroy();
      }
    }
    this.sceneLayerNodes.length = 0;
    this.sceneLayerSprites.length = 0;
    this.sceneLayerDriftSpeeds.length = 0;
  }

  private drawBackground(): void {
    const graphics = this.backgroundLayer.getComponent(Graphics) ?? this.backgroundLayer.addComponent(Graphics);
    const fever = this.scoreSystem.isFeverActive();
    const tide = this.fishTideVisualActive;
    graphics.clear();

    const loadedSceneSprites = this.sceneLayerSprites.filter((sprite) => sprite.node.active && sprite.spriteFrame);
    if (loadedSceneSprites.length > 0) {
      const tint = tide
        ? new Color(184, 244, 255, 255)
        : fever
          ? new Color(248, 232, 255, 255)
          : new Color(255, 255, 255, 255);
      for (const sprite of loadedSceneSprites) {
        sprite.color = tint;
      }
      this.backgroundFeverState = fever;
      return;
    }

    if (this.backgroundImageNode?.active && this.backgroundSprite?.spriteFrame) {
      this.backgroundSprite.color = tide
        ? new Color(184, 244, 255, 255)
        : fever
          ? new Color(248, 232, 255, 255)
          : new Color(255, 255, 255, 255);
      this.backgroundFeverState = fever;
      return;
    }

    const sand = tide ? new Color(62, 146, 158, 255) : fever ? new Color(61, 83, 88, 255) : new Color(79, 129, 125, 255);
    const sandLight = tide ? new Color(110, 218, 220, 255) : fever ? new Color(102, 104, 103, 255) : new Color(117, 168, 152, 255);
    const sandDark = tide ? new Color(22, 82, 102, 255) : fever ? new Color(33, 47, 65, 255) : new Color(30, 78, 89, 255);
    const reefDark = tide ? new Color(6, 48, 76, 255) : fever ? new Color(21, 23, 51, 255) : new Color(10, 33, 46, 255);
    const reefMid = tide ? new Color(20, 92, 118, 255) : fever ? new Color(42, 35, 76, 255) : new Color(23, 63, 72, 255);
    if (this.backgroundSprite) {
      this.backgroundSprite.color = fever ? new Color(214, 184, 255, 255) : new Color(255, 255, 255, 255);
    }

    graphics.fillColor = reefDark;
    graphics.rect(-this.width / 2, -this.height / 2, this.width, this.height);
    graphics.fill();

    graphics.fillColor = sand;
    graphics.roundRect(-520, -302, 1040, 604, 110);
    graphics.fill();
    graphics.fillColor = sandLight;
    graphics.ellipse(-95, -20, 365, 220);
    graphics.ellipse(235, 28, 260, 160);
    graphics.fill();
    graphics.fillColor = sandDark;
    graphics.ellipse(-350, 205, 170, 58);
    graphics.ellipse(386, -214, 210, 68);
    graphics.fill();

    this.drawSandSpeckles(graphics, fever || tide);
    this.drawReefBorder(graphics, reefDark, reefMid);
    this.drawLightPool(graphics, fever || tide);
    if (tide) {
      this.drawFishTideGlow(graphics);
    }

    this.drawPlateCoral(graphics, -472, 276, new Color(185, 129, 38, 225), 1.25);
    this.drawPlateCoral(graphics, -270, 314, new Color(169, 47, 158, 230), 1.1);
    this.drawPlateCoral(graphics, 58, 324, new Color(182, 128, 33, 225), 1.35);
    this.drawPlateCoral(graphics, 426, 286, new Color(177, 45, 161, 230), 1.25);
    this.drawPlateCoral(graphics, 526, -245, new Color(173, 128, 37, 235), 1.1);
    this.drawPlateCoral(graphics, -534, -258, new Color(183, 44, 74, 230), 0.95);

    this.drawAnemoneCluster(graphics, -560, 152, new Color(205, 56, 178, 230), 9, 1.0);
    this.drawAnemoneCluster(graphics, -390, 196, new Color(209, 60, 177, 230), 12, 0.82);
    this.drawAnemoneCluster(graphics, 505, 126, new Color(198, 50, 178, 230), 8, 0.9);
    this.drawAnemoneCluster(graphics, 398, -255, new Color(198, 64, 176, 230), 10, 0.78);
    this.drawAnemoneCluster(graphics, -496, -192, new Color(204, 56, 174, 230), 7, 0.8);

    this.drawBlueCoral(graphics, -150, -186, 0.9);
    this.drawBlueCoral(graphics, 146, 154, 0.72);
    this.drawBlueCoral(graphics, 292, -142, 0.7);
    this.drawSeaweed(graphics, -600, -76, 112, new Color(31, 103, 120, 245));
    this.drawSeaweed(graphics, 584, 64, 130, new Color(25, 81, 112, 245));
    this.drawSeaweed(graphics, 520, 254, 92, new Color(118, 103, 38, 235));

    this.drawRock(graphics, -40, -242, 38, 22, new Color(58, 71, 68, 255));
    this.drawRock(graphics, 318, -54, 70, 34, new Color(55, 75, 72, 255));
    this.drawRock(graphics, 405, 220, 76, 44, new Color(41, 56, 59, 255));
    this.drawRock(graphics, -388, -98, 42, 24, new Color(50, 74, 70, 255));
    this.drawStarfish(graphics, 210, -236, 32, new Color(168, 45, 58, 235));
    this.drawShell(graphics, -238, -242, 34, new Color(185, 210, 196, 230));

    this.backgroundFeverState = fever;
  }

  private updateSceneAtmosphere(dt: number): void {
    if (!this.backgroundAtmosphereGraphics) {
      return;
    }
    if (this.isLowQualityMode() && !this.fishTideVisualActive && !this.scoreSystem.isFeverActive()) {
      return;
    }
    this.backgroundAtmosphereTime += dt;
    this.sceneLayerNodes.forEach((node, index) => {
      if (!node.isValid || !node.name.startsWith('SceneLayer_')) {
        return;
      }
      const speed = this.sceneLayerDriftSpeeds[index] ?? 0;
      if (speed <= 0) {
        node.setPosition(0, 0, 0);
        return;
      }
      const offsetX = Math.sin(this.backgroundAtmosphereTime * (0.42 + speed * 0.9) + index * 0.55) * (4 + speed * 12);
      const offsetY = Math.cos(this.backgroundAtmosphereTime * (0.3 + speed * 0.4) + index * 0.35) * (1.2 + speed * 2.4);
      node.setPosition(offsetX, offsetY, 0);
    });
    this.drawSceneAtmosphere();
  }

  private drawSceneAtmosphere(): void {
    const graphics = this.backgroundAtmosphereGraphics;
    if (!graphics) {
      return;
    }
    const theme = ConfigService.getSceneThemeById(this.currentThemeId);
    const fever = this.scoreSystem.isFeverActive();
    const tide = this.fishTideVisualActive;
    const deep = theme.id.includes('deep') || theme.id.includes('wreck') || theme.name.includes('沉船') || theme.name.includes('深海');
    graphics.clear();
    this.drawSceneLightBeams(graphics, deep, fever, tide);
    this.drawSceneBubbles(graphics, deep);
    if (deep) {
      this.drawDeepSeaDrift(graphics);
    } else {
      this.drawShallowReefForeground(graphics);
    }
    if (fever) {
      this.drawFeverLocalHighlights(graphics);
    }
    this.drawMapEventVisuals(graphics);
  }

  private drawMapEventVisuals(graphics: Graphics): void {
    if (this.activeMapWeather) {
      const pulse = 0.72 + Math.sin(this.backgroundAtmosphereTime * 2.1) * 0.14;
      graphics.fillColor = new Color(82, 176, 226, Math.round(14 * pulse));
      graphics.rect(-this.width / 2, -this.height / 2, this.width, this.height);
      graphics.fill();
      graphics.fillColor = new Color(118, 214, 255, Math.round(18 * pulse));
      graphics.ellipse(-this.width * 0.22, this.height * 0.08, 168, 94);
      graphics.ellipse(this.width * 0.26, -this.height * 0.12, 196, 108);
      graphics.fill();
    }
    if (this.activeMapZone) {
      const reward = this.activeMapZone.type === 'reward';
      const alpha = 24 + Math.round(Math.sin(this.backgroundAtmosphereTime * 3) * 6);
      const x = reward ? -210 : 210;
      const y = reward ? -38 : 36;
      graphics.fillColor = reward ? new Color(255, 214, 92, alpha) : new Color(255, 98, 92, alpha);
      graphics.ellipse(x, y, 136, 82);
      graphics.fill();
      graphics.fillColor = reward ? new Color(255, 238, 142, 20) : new Color(176, 28, 38, 18);
      graphics.ellipse(x, y, 94, 54);
      graphics.fill();
    }
  }

  private drawSceneLightBeams(graphics: Graphics, deep: boolean, fever: boolean, tide: boolean): void {
    const baseAlpha = tide ? 62 : fever ? 42 : deep ? 26 : 38;
    graphics.fillColor = new Color(deep ? 84 : 146, tide ? 246 : 226, 255, baseAlpha);
    const drift = Math.sin(this.backgroundAtmosphereTime * 0.35) * 24;
    for (let index = 0; index < 4; index += 1) {
      const x = -520 + index * 330 + drift * (index % 2 === 0 ? 1 : -1);
      graphics.moveTo(x, this.height / 2);
      graphics.lineTo(x + 120, this.height / 2);
      graphics.lineTo(x + 22, -this.height / 2);
      graphics.lineTo(x - 130, -this.height / 2);
      graphics.fill();
    }
  }

  private drawSceneBubbles(graphics: Graphics, deep: boolean): void {
    const color = deep ? new Color(112, 200, 236, 66) : new Color(196, 246, 255, 82);
    graphics.strokeColor = color;
    graphics.lineWidth = 2;
    for (let index = 0; index < 26; index += 1) {
      const baseX = -590 + ((index * 89) % 1180);
      const speed = 18 + (index % 6) * 9;
      const y = -350 + ((index * 73 + this.backgroundAtmosphereTime * speed) % 720);
      const x = baseX + Math.sin(this.backgroundAtmosphereTime * 1.2 + index) * (deep ? 10 : 18);
      graphics.circle(x, y, 3 + (index % 4) * 1.8);
      graphics.stroke();
    }
  }

  private drawDeepSeaDrift(graphics: Graphics): void {
    const drift = Math.sin(this.backgroundAtmosphereTime * 0.22) * 18;
    graphics.fillColor = new Color(12, 30, 42, 118);
    graphics.roundRect(-590 + drift, 238, 168, 18, 8);
    graphics.fill();
    graphics.roundRect(374 - drift * 0.7, -246, 220, 20, 9);
    graphics.fill();
    graphics.strokeColor = new Color(74, 126, 148, 92);
    graphics.lineWidth = 2;
    graphics.moveTo(-504 + drift, 246);
    graphics.lineTo(-378 + drift, 254);
    graphics.stroke();
    graphics.moveTo(402 - drift * 0.7, -238);
    graphics.lineTo(570 - drift * 0.7, -232);
    graphics.stroke();
  }

  private drawShallowReefForeground(graphics: Graphics): void {
    graphics.fillColor = new Color(32, 142, 112, 86);
    for (let index = 0; index < 8; index += 1) {
      const x = -604 + index * 174;
      const height = 42 + (index % 3) * 18;
      graphics.roundRect(x, -this.height / 2, 18, height, 10);
      graphics.fill();
      graphics.roundRect(x + 18, -this.height / 2, 12, height * 0.65, 8);
      graphics.fill();
    }
    graphics.fillColor = new Color(238, 94, 148, 64);
    graphics.circle(-514, -306, 30);
    graphics.circle(506, -300, 34);
    graphics.fill();
  }

  private drawFeverLocalHighlights(graphics: Graphics): void {
    const pulse = 0.74 + Math.sin(this.backgroundAtmosphereTime * 3.2) * 0.18;
    graphics.fillColor = new Color(255, 180, 84, Math.round(44 * pulse));
    graphics.ellipse(-190, 42, 260, 150);
    graphics.ellipse(238, -58, 230, 130);
    graphics.fill();
    graphics.strokeColor = new Color(255, 226, 128, Math.round(92 * pulse));
    graphics.lineWidth = 3;
    graphics.circle(-190, 42, 78 + pulse * 8);
    graphics.stroke();
    graphics.circle(238, -58, 66 + pulse * 6);
    graphics.stroke();
  }

  private drawFishTideGlow(graphics: Graphics): void {
    graphics.fillColor = new Color(116, 236, 255, 34);
    graphics.roundRect(-610, -292, 1220, 584, 96);
    graphics.fill();
    graphics.fillColor = new Color(208, 252, 255, 44);
    graphics.moveTo(-620, 198);
    graphics.lineTo(620, 248);
    graphics.lineTo(620, 308);
    graphics.lineTo(-620, 258);
    graphics.fill();
    graphics.fillColor = new Color(76, 216, 255, 28);
    graphics.moveTo(-620, -104);
    graphics.lineTo(620, -44);
    graphics.lineTo(620, 16);
    graphics.lineTo(-620, -44);
    graphics.fill();
  }

  private drawSandSpeckles(graphics: Graphics, fever: boolean): void {
    const dotColor = fever ? new Color(130, 110, 126, 68) : new Color(43, 86, 84, 58);
    graphics.fillColor = dotColor;
    for (let index = 0; index < 120; index += 1) {
      const x = -500 + ((index * 97) % 1000);
      const y = -282 + ((index * 53) % 560);
      const radius = 1.2 + (index % 4) * 0.7;
      graphics.circle(x, y, radius);
      graphics.fill();
    }
  }

  private drawReefBorder(graphics: Graphics, dark: Color, mid: Color): void {
    graphics.fillColor = mid;
    graphics.moveTo(-this.width / 2, this.height / 2);
    graphics.lineTo(this.width / 2, this.height / 2);
    graphics.lineTo(this.width / 2, 220);
    graphics.bezierCurveTo(490, 258, 360, 210, 238, 242);
    graphics.bezierCurveTo(86, 284, -40, 226, -206, 252);
    graphics.bezierCurveTo(-374, 278, -472, 214, -this.width / 2, 244);
    graphics.close();
    graphics.fill();

    graphics.moveTo(-this.width / 2, -this.height / 2);
    graphics.lineTo(this.width / 2, -this.height / 2);
    graphics.lineTo(this.width / 2, -244);
    graphics.bezierCurveTo(494, -286, 388, -224, 248, -260);
    graphics.bezierCurveTo(90, -304, -52, -232, -202, -268);
    graphics.bezierCurveTo(-374, -312, -492, -242, -this.width / 2, -274);
    graphics.close();
    graphics.fill();

    graphics.moveTo(-this.width / 2, this.height / 2);
    graphics.lineTo(-520, this.height / 2);
    graphics.bezierCurveTo(-594, 236, -520, 112, -575, -22);
    graphics.bezierCurveTo(-628, -150, -520, -238, -this.width / 2, -this.height / 2);
    graphics.close();
    graphics.fill();

    graphics.moveTo(this.width / 2, this.height / 2);
    graphics.lineTo(522, this.height / 2);
    graphics.bezierCurveTo(596, 236, 518, 118, 578, -14);
    graphics.bezierCurveTo(628, -136, 526, -238, this.width / 2, -this.height / 2);
    graphics.close();
    graphics.fill();

    graphics.fillColor = dark;
    this.drawRock(graphics, -594, 276, 72, 52, dark);
    this.drawRock(graphics, 586, 252, 82, 58, dark);
    this.drawRock(graphics, 590, -276, 98, 64, dark);
    this.drawRock(graphics, -592, -264, 94, 60, dark);
  }

  private drawLightPool(graphics: Graphics, fever: boolean): void {
    graphics.fillColor = fever ? new Color(255, 166, 92, 18) : new Color(84, 214, 226, 20);
    graphics.ellipse(-245, 28, 300, 176);
    graphics.ellipse(140, -74, 360, 196);
    graphics.fill();
    graphics.fillColor = fever ? new Color(255, 215, 125, 22) : new Color(186, 250, 255, 26);
    graphics.moveTo(-76, this.height / 2);
    graphics.lineTo(74, this.height / 2);
    graphics.lineTo(-54, -282);
    graphics.lineTo(-174, -282);
    graphics.close();
    graphics.fill();
  }

  private drawSeaweed(graphics: Graphics, x: number, y: number, height: number, color: Color): void {
    graphics.strokeColor = color;
    graphics.lineWidth = 9;
    for (let index = 0; index < 5; index += 1) {
      const offset = (index - 2) * 12;
      graphics.moveTo(x + offset, y);
      graphics.bezierCurveTo(x + offset - 22, y + height * 0.32, x + offset + 22, y + height * 0.66, x + offset - 4, y + height);
      graphics.stroke();
    }
  }

  private drawPlateCoral(graphics: Graphics, x: number, y: number, color: Color, scale: number): void {
    graphics.fillColor = new Color(Math.max(0, color.r - 58), Math.max(0, color.g - 42), Math.max(0, color.b - 48), color.a);
    for (let index = 0; index < 4; index += 1) {
      graphics.ellipse(x + index * 18 * scale, y - index * 7 * scale, 52 * scale - index * 7, 23 * scale - index * 2);
      graphics.fill();
    }
    graphics.fillColor = color;
    for (let index = 0; index < 4; index += 1) {
      graphics.ellipse(x + index * 14 * scale, y - index * 6 * scale, 38 * scale - index * 4, 16 * scale - index);
      graphics.fill();
    }
  }

  private drawAnemoneCluster(graphics: Graphics, x: number, y: number, color: Color, count: number, scale: number): void {
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.17;
      const radius = 18 + (index % 4) * 15;
      this.drawAnemone(graphics, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * 0.62, color, scale * (0.75 + (index % 3) * 0.15));
    }
  }

  private drawAnemone(graphics: Graphics, x: number, y: number, color: Color, scale: number): void {
    graphics.fillColor = new Color(Math.max(0, color.r - 75), Math.max(0, color.g - 35), Math.max(0, color.b - 45), color.a);
    graphics.circle(x, y, 15 * scale);
    graphics.fill();
    graphics.fillColor = color;
    graphics.circle(x, y, 10 * scale);
    graphics.fill();
    graphics.fillColor = new Color(56, 21, 58, 190);
    graphics.circle(x, y, 5 * scale);
    graphics.fill();
  }

  private drawBlueCoral(graphics: Graphics, x: number, y: number, scale: number): void {
    const color = new Color(83, 86, 255, 230);
    graphics.strokeColor = color;
    graphics.lineWidth = 6 * scale;
    for (let index = 0; index < 8; index += 1) {
      const angle = -Math.PI / 2 + index * 0.42;
      graphics.moveTo(x, y);
      graphics.lineTo(x + Math.cos(angle) * 42 * scale, y + Math.sin(angle) * 42 * scale);
      graphics.stroke();
    }
    graphics.fillColor = new Color(116, 238, 255, 220);
    graphics.circle(x, y, 8 * scale);
    graphics.fill();
  }

  private drawRock(graphics: Graphics, x: number, y: number, width: number, height: number, color: Color): void {
    graphics.fillColor = color;
    graphics.ellipse(x, y, width, height);
    graphics.fill();
    graphics.fillColor = new Color(Math.min(255, color.r + 28), Math.min(255, color.g + 28), Math.min(255, color.b + 24), 118);
    graphics.ellipse(x - width * 0.16, y + height * 0.18, width * 0.45, height * 0.28);
    graphics.fill();
  }

  private drawStarfish(graphics: Graphics, x: number, y: number, radius: number, color: Color): void {
    const points: Vec3[] = [];
    for (let index = 0; index < 10; index += 1) {
      const length = index % 2 === 0 ? radius : radius * 0.42;
      const angle = -Math.PI / 2 + index * Math.PI / 5;
      points.push(new Vec3(x + Math.cos(angle) * length, y + Math.sin(angle) * length, 0));
    }
    graphics.fillColor = color;
    graphics.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      graphics.lineTo(points[index].x, points[index].y);
    }
    graphics.close();
    graphics.fill();
  }

  private drawShell(graphics: Graphics, x: number, y: number, size: number, color: Color): void {
    graphics.fillColor = color;
    graphics.ellipse(x, y, size, size * 0.55);
    graphics.fill();
    graphics.strokeColor = new Color(36, 120, 108, 150);
    graphics.lineWidth = 3;
    for (let index = -2; index <= 2; index += 1) {
      graphics.moveTo(x, y - size * 0.42);
      graphics.lineTo(x + index * size * 0.18, y + size * 0.35);
      graphics.stroke();
    }
  }

  private useEquippedSkill(): void {
    if (this.gameMode !== 'single') {
      this.hud.setHint('主动技能暂只支持单机模式。');
      return;
    }
    const save = this.getCurrentSave();
    const skill = ConfigService.getCannonSkills().find((item) => item.id === save.equippedSkillId && save.unlockedSkills.includes(item.id));
    if (!skill) {
      this.hud.setHint('在炮台成长中解锁并装备主动技能。');
      return;
    }
    if (this.skillCooldown > 0) {
      this.hud.setHint(`${skill.name} 冷却中：${Math.ceil(this.skillCooldown)} 秒。`);
      return;
    }
    this.skillCooldown = skill.cooldown;
    this.skillActiveTime = skill.duration;
    this.skillEffectType = skill.effectType;
    if (skill.effectType === 'freeze_wave') {
      const frozen = this.freezeNearbyFish(new Vec3(0, 0, 0), Math.max(this.width, this.height), skill.duration);
      this.hud.setHint(`冰封鱼群启动，冻结 ${frozen} 条鱼。`);
    } else if (skill.effectType === 'coin_focus') {
      this.scoreSystem.startRewardBoost(1.25, skill.duration);
      this.hud.setHint(`${skill.name} 启动，短时间提升收益。`);
    } else {
      this.hud.setHint(`${skill.name} 启动，持续 ${skill.duration} 秒。`);
    }
    this.showFloatingText(skill.name, new Color(255, 232, 128, 255), new Vec3(0, -120, 0));
    AnalyticsService.track('cannon_skill_used', { skillId: skill.id, effectType: skill.effectType });
  }

  private getEffectiveCannonConfig(level: number): CannonLevelConfig {
    const base = ConfigService.getCannonLevel(level);
    const save = this.getCurrentSave();
    const stars = save.cannonStars[String(level)] ?? 0;
    const starConfig = ConfigService.getCannonStarConfig(level);
    const skin = ConfigService.getCannonSkins().find((item) => item.id === save.equippedCannonSkinId && save.ownedCannonSkins.includes(item.id));
    const archetype = save.cannonArchetypes[save.activeCannonArchetypeId] ? ConfigService.getCannonArchetypeById(save.activeCannonArchetypeId) : null;
    const damageBonus = starConfig ? starConfig.damageBonusPerStar * stars : 0;
    const netBonus = starConfig ? starConfig.netRadiusBonusPerStar * stars : 0;
    const captureBonus = (starConfig ? starConfig.captureBonusPerStar * stars : 0)
      + (skin?.captureBonus ?? 0)
      + (archetype?.captureBonus ?? 0);
    const wideNetBonus = this.skillEffectType === 'wide_net' ? Math.round(base.netRadius * 0.35) : 0;
    const rapidFireMultiplier = this.skillEffectType === 'rapid_fire' ? 0.55 : 1;
    return {
      ...base,
      damage: base.damage * (1 + damageBonus) * (archetype?.damageMultiplier ?? 1),
      captureBonus: base.captureBonus + captureBonus,
      netRadius: Math.round((base.netRadius + netBonus + wideNetBonus) * (archetype?.netRadiusMultiplier ?? 1)),
      cooldown: base.cooldown * rapidFireMultiplier * (archetype?.cooldownMultiplier ?? 1),
      visual: skin?.visual ? { ...base.visual, ...skin.visual } : base.visual,
    };
  }

  private tryFire(): void {
    const config = this.getEffectiveCannonConfig(this.currentLevel);
    if (this.fireCooldown > 0) {
      return;
    }
    if (this.gameMode === 'multi') {
      if (!this.network?.connected) {
        this.hud.setHint('尚未连接服务器，无法联网开火。');
        return;
      }
      this.fireCooldown = config.cooldown;
      const direction = this.cannon.getDirection();
      const angle = Math.atan2(direction.y, direction.x) * (180 / Math.PI);
      this.network.send({ type: 'fire', angle, level: this.currentLevel, inputSeq: ++this.inputSeq });
      return;
    }
    if (!this.scoreSystem.canFire(config)) {
      this.handleInsufficientCoins();
      return;
    }

    this.onTutorialFire();
    const fireCost = this.scoreSystem.getFireCost(config);
    this.scoreSystem.onFire(config);
    this.sessionStats.fireCount += 1;
    this.sessionStats.spentCoins += fireCost;
    this.sessionStats.maxCannonLevelUsed = Math.max(this.sessionStats.maxCannonLevelUsed ?? 1, config.level);
    AnalyticsService.track('cannon_fire', { level: config.level, fireCost, coins: this.scoreSystem.coins });
    this.saveCurrentEconomy();
    AudioManager.playSfx(config.visual?.fireSfx);
    this.fireCooldown = config.cooldown * this.scoreSystem.getCooldownMultiplier();
    this.cannon.setLevel(config);
    const localMuzzle = this.bulletLayer.getComponent(UITransform)!.convertToNodeSpaceAR(this.cannon.getMuzzleWorldPosition());
    this.cannon.pulse();
    this.showCannonEnergyFeedback(config.level, localMuzzle);
    if (config.level >= 3) {
      this.shakeScreen(1.6 + config.level * 0.42, 0.08 + Math.min(0.04, config.level * 0.004));
    }

    const bulletNode = this.pool.spawn('bullet', () => this.createBulletNode(), this.bulletLayer);
    const bullet = bulletNode.getComponent(BulletController)!;
    bullet.onSpawn(localMuzzle, this.cannon.getDirection(), config);
    this.bullets.push(bullet);
  }

  private handleInsufficientCoins(): void {
    AnalyticsService.track('coins_insufficient', { level: this.currentLevel, coins: this.scoreSystem.coins });
    const affordableLevel = this.findAffordableCannonLevel();
    if (affordableLevel !== null && affordableLevel < this.currentLevel) {
      this.currentLevel = affordableLevel;
      const affordableConfig = this.getEffectiveCannonConfig(this.currentLevel);
      this.cannon.setLevel(affordableConfig);
      this.cannon.pulse();
      this.showCannonEnergyFeedback(affordableConfig.level, this.cannon.node.position.clone());
      AudioManager.playSfx('audio/sfx/coins_insufficient', 0.55);
      this.showFloatingText(`${this.currentLevel}x 继续`, new Color(255, 220, 140, 255), new Vec3(0, -210, 0));
      this.hud.setHint(`金币不足，已降到 ${this.currentLevel}x 继续捕鱼。`);
      this.updateHud();
      return;
    }

    if (!this.reliefClaimedThisSession) {
      this.reliefClaimedThisSession = true;
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + 60);
      AudioManager.playSfx('audio/sfx/relief_coin', 0.85);
      this.saveCurrentEconomy();
      this.showFloatingText('救济金币 +60', new Color(255, 228, 128, 255), new Vec3(0, -210, 0));
      this.hud.setHint('救济金币 +60，继续捕鱼。');
      this.updateHud();
      return;
    }

    AudioManager.playSfx('audio/sfx/low_coin_risk', 0.8, 'important', 0.8);
    this.showFloatingText('金币不足', new Color(255, 140, 140, 255), new Vec3(0, -210, 0));
    this.hud.setHint('金币不足，请返回菜单领取任务奖励。');
  }

  private findAffordableCannonLevel(): number | null {
    const levels = ConfigService.getCannonLevels()
      .map((level) => level.level)
      .filter((level) => level <= this.getMaxAllowedCannonLevel())
      .sort((a, b) => b - a);
    for (const level of levels) {
      if (this.scoreSystem.canFire(this.getEffectiveCannonConfig(level))) {
        return level;
      }
    }
    return null;
  }

  private updateBullets(dt: number): void {
    const bounds = this.getBulletBounds();
    for (const bullet of [...this.bullets]) {
      const expired = bullet.tick(dt);
      const bounced = this.tryBounceBullet(bullet, bounds);
      if (bounced) {
        continue;
      }
      const expiredAfterBounce = expired && bullet.getBounceCount() > 0;
      const outOfBounds = this.isBulletTerminalOutOfBounds(bullet, bounds);
      const hitFish = this.gameMode === 'single' ? this.findHitFish(bullet) : null;
      if (!expiredAfterBounce && !outOfBounds && !hitFish) {
        continue;
      }

      const impactPosition = bullet.node.position.clone();
      const damage = bullet.damage;
      const captureBonus = bullet.captureBonus;
      const netRadius = bullet.netRadius;
      const bulletLevel = bullet.getLevel();
      this.recycleBullet(bullet);
      this.spawnNet(impactPosition, netRadius, bulletLevel);
      this.shakeScreen(Math.min(7, netRadius * 0.032 + bulletLevel * 0.22), 0.06 + Math.min(0.06, bulletLevel * 0.006));
      if (this.gameMode === 'single') {
        this.resolveNetCatch(impactPosition, netRadius, damage, captureBonus, hitFish);
      }
      if (hitFish) {
        if (bulletLevel >= 3) {
          this.sessionStats.highLevelHits += 1;
        }
        const feedback = this.getLayeredHitFeedback(bulletLevel, hitFish.config);
        hitFish.playHit(feedback.intensity);
        this.spawnHitImpactEffect(impactPosition.clone(), feedback);
        this.showFloatingText(feedback.text, feedback.color, impactPosition.clone());
        if (feedback.heavy) {
          this.shakeScreen(2.8 + bulletLevel * 0.22, 0.08);
        }
      }
    }
  }

  private getBulletBounds(): { left: number; right: number; top: number; bottom: number } {
    if (this.gameMode === 'multi') {
      const theme = ConfigService.getSceneThemeById(this.currentThemeId);
      const width = Math.max(960, theme?.designResolution?.width ?? 1280);
      const height = Math.max(540, theme?.designResolution?.height ?? 720);
      return {
        left: -(width * 0.7),
        right: width * 0.7,
        top: height * 0.7,
        bottom: -(height * 0.7),
      };
    }

    return {
      left: -(this.width * 0.7),
      right: this.width * 0.7,
      top: this.height * 0.7,
      bottom: -(this.height * 0.7),
    };
  }

  private tryBounceBullet(bullet: BulletController, bounds: { left: number; right: number; top: number; bottom: number }): boolean {
    if (!bullet.canBounce()) {
      return false;
    }
    const minX = bounds.left + bullet.radius;
    const maxX = bounds.right - bullet.radius;
    const maxY = bounds.top - bullet.radius;
    const position = bullet.node.position.clone();
    const hitLeft = position.x < minX;
    const hitRight = position.x > maxX;
    const hitTop = position.y > maxY;
    if (!hitLeft && !hitRight && !hitTop) {
      return false;
    }

    position.x = Math.max(minX, Math.min(maxX, position.x));
    if (hitTop) {
      position.y = maxY;
    }
    bullet.node.setPosition(position);
    bullet.bounce(hitLeft || hitRight, hitTop);
    bullet.ensurePostBounceLife();
    return true;
  }

  private isBulletTerminalOutOfBounds(bullet: BulletController, bounds: { left: number; right: number; top: number; bottom: number }): boolean {
    const minX = bounds.left + bullet.radius;
    const maxX = bounds.right - bullet.radius;
    const maxY = bounds.top - bullet.radius;
    const minY = bounds.bottom + bullet.radius;
    const position = bullet.node.position;
    const hitBounceWalls = position.x < minX || position.x > maxX || position.y > maxY;
    if (hitBounceWalls) {
      return !bullet.canBounce();
    }
    return position.y < minY;
  }

  private getLayeredHitFeedback(level: number, fish: FishConfig): HitFeedback {
    const highValue = fish.sizeBand === 'big' || fish.sizeBand === 'huge' || fish.sizeBand === 'boss' || fish.rarity === 'elite' || fish.rarity === 'legend';
    if (fish.sizeBand === 'boss') {
      return { text: level >= 7 ? 'Boss 破甲' : 'Boss 压制', color: new Color(255, 226, 128, 255), intensity: 1.9, heavy: true, effectId: fish.visual?.hitEffectId ?? 'fx_hit_spark_gold', effectLayer: 'boss_hit' };
    }
    if (level >= 7 || (level >= 5 && highValue)) {
      return { text: highValue ? '重炮破甲' : '重炮命中', color: new Color(218, 150, 255, 255), intensity: 1.7, heavy: true, effectId: fish.visual?.hitEffectId ?? 'fx_hit_spark_white', effectLayer: 'rare_hit' };
    }
    if (level >= 3) {
      return { text: highValue ? '强力压制' : '强力命中', color: new Color(255, 218, 92, 255), intensity: 1.35, heavy: highValue, effectId: fish.visual?.hitEffectId ?? 'fx_hit_spark_orange', effectLayer: highValue ? 'rare_hit' : 'normal_hit' };
    }
    return { text: highValue ? '命中弱点' : '命中', color: new Color(255, 242, 172, 255), intensity: highValue ? 1.15 : 1, heavy: false, effectId: fish.visual?.hitEffectId ?? 'fx_hit_spark_blue', effectLayer: highValue ? 'rare_hit' : 'normal_hit' };
  }

  private getSpawnFishPoolForCurrentTheme(): FishConfig[] {
    const pool = ConfigService.getFishForTheme(this.currentThemeId);
    const bossActive = this.fish.some((fish) => fish.config.sizeBand === 'boss' && fish.isActiveInField());
    return bossActive ? pool.filter((fish) => fish.sizeBand !== 'boss') : pool;
  }

  private getMaxActiveFish(): number {
    const base = this.getCurrentSave().qualityMode === 'low' ? 16 : 24;
    if (this.fish.some((fish) => fish.config.sizeBand === 'boss' && fish.isActiveInField())) {
      return Math.max(12, base - 6);
    }
    if (this.fishTideVisualActive || this.scoreSystem.isFeverActive()) {
      return base + 4;
    }
    if (this.activeChallenge) {
      return base + 2;
    }
    return base;
  }

  private isLowQualityMode(): boolean {
    return this.getCurrentSave().qualityMode === 'low';
  }

  private getSpawnDifficulty(difficulty: DifficultyPhaseConfig): DifficultyPhaseConfig {
    const weather = this.activeMapWeather;
    const feverActive = this.scoreSystem.isFeverActive();
    if (!feverActive && !weather) {
      return difficulty;
    }
    return {
      ...difficulty,
      speedMultiplier: difficulty.speedMultiplier * (weather?.speedMultiplier ?? 1),
      rareFishWeight: difficulty.rareFishWeight * (feverActive ? 1.55 : 1) + (weather?.rareFishWeightBonus ?? 0),
      schoolChance: Math.min(1, difficulty.schoolChance + (feverActive ? 0.16 : 0)),
    };
  }

  private getFishTidesForCurrentState(phase: number): FishTideConfig[] {
    const tides = ConfigService.getFishTides(phase);
    const chanceBonus = this.getActiveActivityBoostValue('fishTideChanceBonus') + (this.activeMapWeather?.fishTideChanceBonus ?? 0);
    const feverMultiplier = this.scoreSystem.isFeverActive() ? 2.2 : 1;
    return tides.map((tide) => ({
      ...tide,
      chance: Math.min(1, (tide.chance + chanceBonus) * feverMultiplier),
    }));
  }

  private updateMapEcosystem(dt: number): void {
    const ecosystem = ConfigService.getMapEcosystem(this.currentThemeId);
    if (!ecosystem) {
      return;
    }
    if (this.activeMapWeather) {
      this.activeMapWeatherTime = Math.max(0, this.activeMapWeatherTime - dt);
      if (this.activeMapWeatherTime === 0) {
        this.hud.setHint(`${this.activeMapWeather.label} 已平息。`);
        this.activeMapWeather = null;
      }
    } else if (!this.mapEventTriggeredThisSession) {
      const event = ecosystem.weatherEvents[0];
      if (event && Math.random() < event.chance * dt / 18) {
        this.activeMapWeather = event;
        this.activeMapWeatherTime = event.durationSeconds;
        this.mapEventTriggeredThisSession = true;
        this.hud.setHint(`${event.label}：${event.hint}`);
        this.showFloatingText(event.label, new Color(126, 238, 255, 255), new Vec3(0, 132, 0));
      }
    }
    if (this.activeMapZone) {
      this.activeMapZoneTime = Math.max(0, this.activeMapZoneTime - dt);
      if (this.activeMapZoneTime === 0) {
        this.hud.setHint(`${this.activeMapZone.label} 已消散。`);
        this.activeMapZone = null;
      }
    } else if (!this.mapZoneTriggeredThisSession) {
      const zone = ecosystem.zones[0];
      if (zone && Math.random() < dt / 24) {
        this.activeMapZone = zone;
        this.activeMapZoneTime = zone.durationSeconds;
        this.mapZoneTriggeredThisSession = true;
        this.hud.setHint(`${zone.label}：${zone.hint}`);
        this.showFloatingText(zone.label, zone.type === 'reward' ? new Color(255, 226, 142, 255) : new Color(255, 144, 128, 255), new Vec3(0, 92, 0));
      }
    }
  }

  private recordBossHit(fish: FishController, cannonConfig: CannonLevelConfig): void {
    if (fish.config.sizeBand !== 'boss') {
      return;
    }
    const hits = (this.bossHitCountByFish.get(fish) ?? 0) + 1;
    this.bossHitCountByFish.set(fish, hits);
    const phase = ConfigService.getBossPhaseConfig(fish.config.id)?.phases
      .filter((item) => hits >= item.triggerHits)
      .sort((left, right) => right.triggerHits - left.triggerHits)[0] ?? null;
    this.enterBossPhase(fish, phase);
    if (this.bossWeakPointUntil.get(fish) && Date.now() <= (this.bossWeakPointUntil.get(fish) ?? 0)) {
      this.bossWeakPointHitsByFish.set(fish, (this.bossWeakPointHitsByFish.get(fish) ?? 0) + 1);
      if (cannonConfig.level >= 3) {
        this.showFloatingText('弱点命中', new Color(255, 232, 128, 255), new Vec3(fish.node.position.x, fish.node.position.y + 70, 0));
      }
    }
  }

  private enterBossPhase(fish: FishController, phase: BossPhaseStepConfig | null): void {
    if (!phase || this.bossPhaseByFish.get(fish) === phase.id) {
      return;
    }
    this.bossPhaseByFish.set(fish, phase.id);
    if (phase.captureBonus || phase.materialBonus) {
      this.bossWeakPointUntil.set(fish, Date.now() + phase.durationSeconds * 1000);
    }
    if (phase.shieldBonusHits) {
      this.shieldHitsRemaining.set(fish, (this.shieldHitsRemaining.get(fish) ?? 0) + phase.shieldBonusHits);
    }
    if (phase.speedMultiplier && phase.triggerHits > 0) {
      this.hud.setHint(`${phase.label}：${phase.hint}`);
    }
    if (phase.summonFishId && phase.summonCount) {
      this.summonBossGuards(fish, phase);
    }
    this.recordBossPhaseSeen(fish.config.id, phase.id);
    if (phase.triggerHits > 0) {
      AudioManager.playSfx(phase.captureBonus || phase.materialBonus ? 'audio/sfx/boss_weakness_open' : 'audio/sfx/boss_phase_shift', 0.9, 'critical', 0.8);
      this.hud.setHint(`${phase.label}：${phase.hint}`);
      this.showFloatingText(phase.label, phase.captureBonus ? new Color(255, 232, 128, 255) : new Color(255, 144, 118, 255), new Vec3(fish.node.position.x, fish.node.position.y + 92, 0));
    }
    AnalyticsService.track('boss_phase_seen', { fishId: fish.config.id, phaseId: phase.id, label: phase.label });
  }

  private summonBossGuards(fish: FishController, phase: BossPhaseStepConfig): void {
    if (!phase.summonFishId || !phase.summonCount) {
      return;
    }
    const guard = ConfigService.getFishById(phase.summonFishId);
    const facing = fish.node.position.x < 0 ? 1 : -1;
    for (let index = 0; index < phase.summonCount; index += 1) {
      const offset = (index - (phase.summonCount - 1) / 2) * 48;
      const startX = fish.node.position.x - facing * 72;
      const startY = fish.node.position.y + offset;
      this.spawnFish(guard, startX, startY, startX + facing * this.width * 1.4, startY + offset * 0.35, facing, index * 0.12);
    }
  }

  private recordBossPhaseSeen(fishId: string, phaseId: string): void {
    if (this.gameMode !== 'single') {
      return;
    }
    const save = this.getCurrentSave();
    const current = save.bossReports[fishId] ?? { defeatCount: 0, fastestSeconds: 0, highestContribution: 0, weakPointHits: 0, maxSize: 0, seenPhases: {} };
    this.patchCurrentSave({
      bossReports: {
        ...save.bossReports,
        [fishId]: {
          ...current,
          seenPhases: { ...current.seenPhases, [phaseId]: true },
        },
      },
    });
  }

  private getActiveBossPhase(fish: FishController): BossPhaseStepConfig | null {
    const phaseId = this.bossPhaseByFish.get(fish);
    if (!phaseId) {
      return null;
    }
    return ConfigService.getBossPhaseConfig(fish.config.id)?.phases.find((phase) => phase.id === phaseId) ?? null;
  }

  private updateBossEscape(fish: FishController, now: number): boolean {
    if (fish.config.sizeBand !== 'boss') {
      return false;
    }
    if ((this.bossWeakPointUntil.get(fish) ?? 0) > 0 && now > (this.bossWeakPointUntil.get(fish) ?? 0)) {
      this.bossWeakPointUntil.delete(fish);
    }
    const escapeAt = this.bossEscapeAt.get(fish);
    if (!escapeAt) {
      return false;
    }
    const remainingSeconds = Math.ceil((escapeAt - now) / 1000);
    if (remainingSeconds <= 0) {
      this.hud.setHint(`${fish.config.name} 已逃离深海。`);
      this.showFloatingText('Boss 逃离', new Color(160, 210, 255, 255), fish.node.position.clone());
      this.recycleFish(fish);
      return true;
    }
    const lastHint = this.bossCountdownHintAt.get(fish) ?? 0;
    const interval = remainingSeconds <= 5 ? 1000 : 8000;
    if (now - lastHint >= interval) {
      this.bossCountdownHintAt.set(fish, now);
      this.hud.setHint(`${fish.config.name} 逃离倒计时 ${remainingSeconds}s，集中火力破防！`);
    }
    return false;
  }

  private updateFish(dt: number, difficulty: DifficultyPhaseConfig): void {
    const now = Date.now();
    for (const fish of [...this.fish]) {
      if (!fish.node.active) {
        continue;
      }
      const frozenUntil = this.frozenFishUntil.get(fish) ?? 0;
      if (frozenUntil > now) {
        continue;
      }
      if (frozenUntil > 0) {
        this.frozenFishUntil.delete(fish);
      }
      const phaseSpeedMultiplier = fish.config.sizeBand === 'boss' ? (this.getActiveBossPhase(fish)?.speedMultiplier ?? 1) : 1;
      fish.tick(dt, difficulty.speedMultiplier * phaseSpeedMultiplier);
      if (this.updateBossEscape(fish, now)) {
        continue;
      }
      if (fish.isOutOfBounds(this.width, this.height)) {
        this.recycleFish(fish);
      }
    }
  }

  private updateNets(dt: number): void {
    for (const net of [...this.nets]) {
      if (!net.tick(dt)) {
        continue;
      }
      this.recycleNet(net);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const text of [...this.floatingTexts]) {
      if (!text.tick(dt)) {
        continue;
      }
      this.recycleFloatingText(text);
    }
  }

  private updateHitImpactParticles(dt: number): void {
    for (const particle of [...this.hitImpactParticles]) {
      particle.life -= dt;
      const progress = Math.max(0, Math.min(1, 1 - particle.life / particle.duration));
      this.drawHitImpactParticle(particle, progress);
      if (particle.life <= 0) {
        this.recycleHitImpactParticle(particle);
      }
    }
  }

  private spawnHitImpactEffect(position: Vec3, feedback: HitFeedback): void {
    const config = ConfigService.getEffectById(feedback.effectId);
    const node = new Node(`HitImpact_${feedback.effectLayer}`);
    node.layer = this.effectLayer.layer;
    node.setParent(this.effectLayer);
    node.setPosition(position);
    const graphics = node.addComponent(Graphics);
    const baseRadius = config.radius ?? (feedback.effectLayer === 'boss_hit' ? 54 : feedback.effectLayer === 'rare_hit' ? 40 : 28);
    const particle: HitImpactParticle = {
      node,
      graphics,
      life: config.duration ?? 0.28,
      duration: config.duration ?? 0.28,
      radius: baseRadius * feedback.intensity,
      ringCount: config.ringCount ?? (feedback.effectLayer === 'boss_hit' ? 3 : feedback.effectLayer === 'rare_hit' ? 2 : 1),
      color: this.parseHexColor(config.tint ?? '#f6fbff', feedback.color.a),
      layer: feedback.effectLayer,
    };
    this.drawHitImpactParticle(particle, 0);
    this.hitImpactParticles.push(particle);
    const shakePower = config.shakePower ?? 0;
    if (shakePower > 0) {
      this.shakeScreen(shakePower, 0.08);
    }
    this.playEffectSfx(feedback.effectId, feedback.effectLayer === 'boss_hit' ? 0.95 : feedback.effectLayer === 'rare_hit' ? 0.72 : 0.48);
  }

  private drawHitImpactParticle(particle: HitImpactParticle, progress: number): void {
    const graphics = particle.graphics;
    const alpha = Math.round(210 * (1 - progress));
    graphics.clear();
    graphics.strokeColor = new Color(particle.color.r, particle.color.g, particle.color.b, alpha);
    graphics.fillColor = new Color(particle.color.r, particle.color.g, particle.color.b, Math.round(alpha * 0.18));
    const flashRadius = particle.radius * (0.24 + progress * 0.36);
    graphics.circle(0, 0, flashRadius);
    graphics.fill();
    graphics.lineWidth = particle.layer === 'boss_hit' ? 4 : particle.layer === 'rare_hit' ? 3 : 2;
    for (let index = 0; index < particle.ringCount; index += 1) {
      const offset = index / Math.max(1, particle.ringCount);
      const ringProgress = Math.min(1, progress + offset * 0.18);
      graphics.circle(0, 0, particle.radius * (0.35 + ringProgress * 0.75));
      graphics.stroke();
    }
    const sparkCount = particle.layer === 'boss_hit' ? 10 : particle.layer === 'rare_hit' ? 7 : 4;
    for (let index = 0; index < sparkCount; index += 1) {
      const angle = (Math.PI * 2 * index) / sparkCount + progress * 0.8;
      const inner = particle.radius * (0.18 + progress * 0.28);
      const outer = particle.radius * (0.42 + progress * 0.62);
      graphics.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      graphics.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      graphics.stroke();
    }
  }

  private recycleHitImpactParticle(particle: HitImpactParticle): void {
    this.removeFromArray(this.hitImpactParticles, particle);
    if (particle.node.isValid) {
      particle.node.destroy();
    }
  }

  private parseHexColor(hex: string, alpha = 255): Color {
    const normalized = hex.replace('#', '');
    if (normalized.length !== 6) {
      return new Color(255, 255, 255, alpha);
    }
    return new Color(parseInt(normalized.slice(0, 2), 16), parseInt(normalized.slice(2, 4), 16), parseInt(normalized.slice(4, 6), 16), alpha);
  }

  private updateRewardCoins(dt: number): void {
    for (const coin of [...this.rewardCoins]) {
      if (coin.delay > 0) {
        coin.delay -= dt;
        continue;
      }
      coin.life -= dt;
      const progress = Math.max(0, Math.min(1, 1 - coin.life / coin.duration));
      const ease = 1 - Math.pow(1 - progress, 3);
      const x = coin.start.x + (coin.target.x - coin.start.x) * ease;
      const y = coin.start.y + (coin.target.y - coin.start.y) * ease + Math.sin(progress * Math.PI) * coin.arc;
      coin.node.setPosition(x, y, 0);
      const scale = 0.72 + Math.sin(progress * Math.PI) * 0.28;
      coin.node.setScale(scale, scale, 1);
      const alpha = Math.round(255 * Math.min(1, Math.max(0, coin.life / 0.18)));
      this.drawRewardCoin(coin.graphics, alpha);
      if (coin.life <= 0) {
        this.recycleRewardCoin(coin);
      }
    }
  }

  private shakeScreen(power: number, duration: number): void {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  private updateFeverEvent(feverWasActive: boolean): void {
    const feverActive = this.scoreSystem.isFeverActive();
    if (feverWasActive && !feverActive) {
      this.finishFeverEvent();
    }
  }

  private startFeverEvent(): void {
    AnalyticsService.track('fever_triggered', { score: this.scoreSystem.score, coins: this.scoreSystem.coins });
    this.feverRewardTracking = true;
    this.feverStartEarned = this.sessionStats.earnedCoins;
    this.feverStartCaught = this.sessionStats.caughtFish;
    this.hud.setHint('狂热启动：建议切高倍率，双倍奖励且炮费降低。');
  }

  private finishFeverEvent(): void {
    if (!this.feverRewardTracking) {
      this.hud.setHint('狂热结束，继续命中重新蓄能。');
      return;
    }
    const earned = this.sessionStats.earnedCoins - this.feverStartEarned;
    const caught = this.sessionStats.caughtFish - this.feverStartCaught;
    this.feverRewardTracking = false;
    this.hud.setHint(`狂热收益：捕获 ${caught} 条，金币 +${earned}。`);
    this.showFloatingText(`狂热收益 +${earned}`, new Color(255, 186, 92, 255), new Vec3(0, 192, 0));
    this.drawBackground();
  }

  private onFishTideWarning(label: string): void {
    this.fishTideVisualActive = true;
    this.drawBackground();
    this.hud.setHint(`${label} 2 秒后涌入，准备切高倍率。`);
    AudioManager.playSfx('audio/sfx/fish_tide_warning', 0.86, 'important', 1.2);
    this.showCenterNotice('fish_tide_warning', '鱼潮预警 · 2秒', new Color(255, 226, 118, 255), new Vec3(0, 198, 0));
    this.spawnHitImpactEffect(new Vec3(0, 118, 0), {
      text: '鱼潮预警',
      color: new Color(126, 238, 255, 255),
      intensity: 1.24,
      heavy: true,
      effectId: 'fx_hit_spark_blue',
      effectLayer: 'rare_hit',
    });
    this.shakeScreen(3.4, 0.14);
  }

  private onFishTideStarted(tideId: string, label: string, count: number): void {
    this.sessionStats.fishTideCount += 1;
    const rewardMultiplier = ConfigService.getFishTides(ConfigService.getDifficulty(this.scoreSystem.score).phase).find((tide) => tide.id === tideId)?.rewardMultiplier ?? 1;
    AnalyticsService.track('fish_tide_started', { tideId, label, count, themeId: this.currentThemeId, rewardMultiplier });
    this.activeFishTideLabel = label;
    this.fishTideStartEarned = this.sessionStats.earnedCoins;
    this.fishTideStartCaught = this.sessionStats.caughtFish;
    this.fishTideVisualActive = true;
    this.drawBackground();
    this.startFishTideBgm(count);
    AudioManager.playSfx('audio/sfx/fish_tide_start', 0.9, 'critical', 1.5);
    this.hud.setHint(`${label} 爆发！大量鱼群出现，把握机会连捕。`);
    this.showCenterNotice('fish_tide_started', '鱼潮爆发', new Color(126, 238, 255, 255), new Vec3(0, 160, 0), true);
    this.shakeScreen(Math.min(5, 2.2 + count * 0.08), 0.14);
  }

  private startFishTideBgm(count: number): void {
    if (!this.fishTideBgmActive) {
      this.fishTideRestoreBgmPath = AudioManager.getCurrentBgmPath() ?? ConfigService.getSceneThemeById(this.currentThemeId).bgm;
      this.fishTideRestoreVolume = AudioManager.getBgmVolume();
    }
    this.fishTideBgmActive = true;
    this.fishTideBgmTime = Math.max(this.fishTideBgmTime, Math.min(10, 4.5 + count * 0.18));
    if (!this.bossBgmActive) {
      AudioManager.playBgm(this.fishTideBgmPath, Math.min(0.72, this.fishTideRestoreVolume + 0.16));
    }
  }

  private updateFishTideBgm(dt: number): void {
    if (!this.fishTideBgmActive) {
      return;
    }
    this.fishTideBgmTime = Math.max(0, this.fishTideBgmTime - dt);
    if (this.fishTideBgmTime > 0) {
      return;
    }
    this.fishTideBgmActive = false;
    this.finishFishTideEvent();
    if (!this.bossBgmActive) {
      AudioManager.playBgm(this.fishTideRestoreBgmPath || ConfigService.getSceneThemeById(this.currentThemeId).bgm, this.fishTideRestoreVolume);
    }
  }

  private finishFishTideEvent(): void {
    if (!this.activeFishTideLabel) {
      return;
    }
    const earned = this.sessionStats.earnedCoins - this.fishTideStartEarned;
    const caught = this.sessionStats.caughtFish - this.fishTideStartCaught;
    this.hud.setHint(`${this.activeFishTideLabel} 收益：捕获 ${caught} 条，金币 +${earned}。`);
    this.showFloatingText(`鱼潮收益 +${earned}`, new Color(255, 232, 128, 255), new Vec3(0, 154, 0));
    this.activeFishTideLabel = '';
    this.fishTideVisualActive = false;
    this.drawBackground();
  }

  private resetFishTideBgm(restore: boolean): void {
    const shouldRestore = restore && this.fishTideBgmActive && !this.bossBgmActive;
    const restorePath = this.fishTideRestoreBgmPath || ConfigService.getSceneThemeById(this.currentThemeId).bgm;
    const restoreVolume = this.fishTideRestoreVolume;
    this.fishTideBgmTime = 0;
    this.fishTideBgmActive = false;
    this.fishTideRestoreBgmPath = '';
    this.activeFishTideLabel = '';
    this.fishTideVisualActive = false;
    this.drawBackground();
    if (shouldRestore) {
      AudioManager.playBgm(restorePath, restoreVolume);
    }
  }

  private startBossBgm(): void {
    if (!this.bossBgmActive) {
      this.bossRestoreBgmPath = AudioManager.getCurrentBgmPath() ?? ConfigService.getSceneThemeById(this.currentThemeId).bgm;
      this.bossRestoreVolume = AudioManager.getBgmVolume();
    }
    this.resetFishTideBgm(false);
    this.bossBgmActive = true;
    AudioManager.playBgm(this.bossBgmPath, Math.min(0.84, Math.max(0.62, this.bossRestoreVolume + 0.22)));
  }

  private updateBossBgm(): void {
    if (!this.bossBgmActive || this.fish.some((fish) => fish.config.sizeBand === 'boss' && fish.isActiveInField())) {
      return;
    }
    this.resetBossBgm(true);
  }

  private resetBossBgm(restore: boolean): void {
    const shouldRestore = restore && this.bossBgmActive;
    const restorePath = this.fishTideBgmActive
      ? this.fishTideBgmPath
      : this.bossRestoreBgmPath || ConfigService.getSceneThemeById(this.currentThemeId).bgm;
    const restoreVolume = this.fishTideBgmActive ? Math.min(0.72, this.fishTideRestoreVolume + 0.16) : this.bossRestoreVolume;
    this.bossBgmActive = false;
    this.bossRestoreBgmPath = '';
    if (shouldRestore) {
      AudioManager.playBgm(restorePath, restoreVolume);
    }
  }

  private updateScreenShake(dt: number): void {
    if (this.shakeTime <= 0) {
      this.node.setPosition(0, 0, 0);
      return;
    }
    this.shakeTime = Math.max(0, this.shakeTime - dt);
    const ratio = this.shakeTime / Math.max(0.001, this.shakeTime + dt);
    const strength = this.shakePower * ratio;
    this.node.setPosition((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength, 0);
    if (this.shakeTime <= 0) {
      this.shakePower = 0;
      this.node.setPosition(0, 0, 0);
    }
  }

  private findHitFish(bullet: BulletController): FishController | null {
    for (const fish of this.fish) {
      if (!fish.isActiveInField()) {
        continue;
      }
      if (
        CollisionSystem.circlesOverlap(
          bullet.node.position,
          bullet.radius,
          fish.node.position,
          this.getEffectiveFishHitRadius(fish),
        )
      ) {
        return fish;
      }
    }
    return null;
  }

  private getEffectiveFishHitRadius(fish: FishController): number {
    return Math.max(8, fish.getRadius() * this.getFishHitRadiusScale(fish.config.sizeBand));
  }

  private getFishHitRadiusScale(sizeBand: FishConfig['sizeBand']): number {
    switch (sizeBand) {
      case 'tiny':
      case 'small':
        return 0.68;
      case 'mid':
        return 0.62;
      case 'big':
        return 0.56;
      case 'huge':
        return 0.52;
      case 'boss':
        return 0.45;
    }
  }

  private playEffectSfx(effectId: string | undefined, volume = 1): void {
    if (!effectId) {
      return;
    }

    const effect = ConfigService.getEffectById(effectId);
    AudioManager.playSfx(effect.sfx, volume, effect.layer === 'boss_hit' ? 'important' : 'normal');
  }

  private playHitSfx(fish: FishConfig): void {
    const heavy = fish.sizeBand === 'big' || fish.sizeBand === 'huge' || fish.sizeBand === 'boss' || fish.rarity === 'elite' || fish.rarity === 'legend';
    AudioManager.playSfx(heavy ? 'audio/sfx/hit_big_fish' : 'audio/sfx/hit_normal', heavy ? 0.95 : 0.62, heavy ? 'important' : 'normal');
  }

  private playCatchRewardSfx(fish: FishConfig, reward: number): void {
    if (fish.sizeBand === 'boss') {
      AudioManager.playSfx('audio/sfx/catch_boss', 1, 'critical');
      return;
    }
    if (reward >= 90 || fish.special || fish.rarity === 'elite' || fish.rarity === 'legend') {
      AudioManager.playSfx('audio/sfx/catch_rare', 1, 'critical');
      return;
    }
    AudioManager.playSfx('audio/sfx/catch_normal', 0.62, 'normal');
  }

  private startTutorialIfNeeded(): void {
    if (this.gameMode !== 'single' || this.getCurrentSave().tutorialCompleted) {
      this.tutorialStep = 'idle';
      return;
    }
    this.tutorialStep = 'aim';
    this.tutorialStepTime = 0;
    this.tutorialAimMoved = false;
    this.hud.setHint('新手引导 1/4：拖动或移动鼠标瞄准小鱼。');
  }

  private updateTutorial(dt: number): void {
    if (this.tutorialStep === 'idle' || this.tutorialStep === 'complete') {
      return;
    }
    this.tutorialStepTime += dt;
    if (this.tutorialStep === 'aim' && (this.tutorialAimMoved || this.tutorialStepTime >= 8)) {
      this.advanceTutorial('fire');
      return;
    }
    if (this.tutorialStep === 'level' && this.tutorialStepTime >= 10) {
      this.advanceTutorial('catch');
    }
  }

  private advanceTutorial(step: TutorialStep): void {
    this.tutorialStep = step;
    this.tutorialStepTime = 0;
    if (step === 'fire') {
      this.hud.setHint('新手引导 2/4：按住发射，金币会按炮台消耗扣除。');
    } else if (step === 'level') {
      this.hud.setHint('新手引导 3/4：点击箭头或滚轮切换到 2x 炮台。');
    } else if (step === 'catch') {
      this.hud.setHint('新手引导 4/4：继续命中鱼，捕获后获得金币并蓄能狂热。');
    }
  }

  private onTutorialAimMoved(): void {
    if (this.tutorialStep !== 'aim') {
      return;
    }
    this.tutorialAimMoved = true;
  }

  private onTutorialFire(): void {
    if (this.tutorialStep === 'fire') {
      this.advanceTutorial('level');
    }
  }

  private onTutorialLevelChanged(level: number): void {
    if (this.tutorialStep === 'level' && level >= 2) {
      this.advanceTutorial('catch');
    }
  }

  private onTutorialCapture(): void {
    if (this.tutorialStep !== 'catch') {
      return;
    }
    this.tutorialStep = 'complete';
    const save = this.getCurrentSave();
    if (!save.tutorialRewardClaimed) {
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + 80);
      this.showFloatingText('新手奖励 +80', new Color(255, 232, 128, 255), new Vec3(0, 112, 0));
    }
    this.patchCurrentSave({
      score: this.scoreSystem.score,
      coins: this.scoreSystem.coins,
      tutorialCompleted: true,
      tutorialRewardClaimed: true,
      firstBattleCompleted: true,
    });
    AnalyticsService.track('tutorial_completed', { reward: save.tutorialRewardClaimed ? 0 : 80 });
    this.hud.setHint('新手引导完成，奖励已发放，开始自由捕鱼吧！');
    this.updateHud();
  }

  private resolveNetCatch(
    position: Vec3,
    radius: number,
    damage: number,
    captureBonus: number,
    hitFish: FishController | null,
  ): void {
    let caught = 0;
    let highlightedCatch = false;
    const cannonConfig = this.getEffectiveCannonConfig(this.currentLevel);
    for (const fish of [...this.fish]) {
      if (!fish.isActiveInField()) {
        continue;
      }
      if (!CollisionSystem.circlesOverlap(position, radius, fish.node.position, this.getEffectiveFishHitRadius(fish))) {
        continue;
      }
      this.recordBossHit(fish, cannonConfig);
      if (this.tryBreakShield(fish)) {
        continue;
      }
      const pressure = this.catchPressure.get(fish) ?? 0;
      const areaFactor = this.getNetAreaFactor(position, radius, fish, hitFish);
      const chance = CollisionSystem.getCatchChance(
        fish.config,
        damage,
        captureBonus,
        this.scoreSystem.combo,
        pressure,
        areaFactor,
      );
      if (Math.random() > chance) {
        const nextPressure = pressure + damage;
        const pressureRatio = nextPressure / Math.max(1, fish.config.hp);
        this.catchPressure.set(fish, nextPressure);
        fish.playPressureFeedback(pressureRatio);
        this.updateCatchRhythmStage(fish, pressureRatio, chance);
        if (this.shouldShowPressureFeedback(fish)) {
          const feedback = this.getPressureFeedback(fish.config, pressureRatio, chance);
          this.showFloatingText(feedback.text, feedback.color, new Vec3(fish.node.position.x, fish.node.position.y + 28, 0));
          this.hud.setHint(feedback.hint);
          if (feedback.urgent) {
            this.shakeScreen(3.6, 0.09);
            AnalyticsService.track('fish_pressure_stage', {
              fishId: fish.config.id,
              sizeBand: fish.config.sizeBand,
              rhythmStage: this.rhythmStageByFish.get(fish) ?? 0,
              pressureRatio: Math.round(pressureRatio * 100) / 100,
            });
          }
        }
        this.playHitSfx(fish.config);
        continue;
      }

      this.catchPressure.delete(fish);
      this.rhythmStageByFish.delete(fish);
      const result = this.captureFish(fish, cannonConfig, false);
      caught += 1;
      highlightedCatch = highlightedCatch || result.highlighted;
    }

    if (caught === 0 && this.scoreSystem.combo > 0) {
      this.hud.setHint('继续命中保持连击。');
    } else if (caught > 0 && !highlightedCatch) {
      const comboText = this.scoreSystem.combo >= 10 ? ` ${this.scoreSystem.combo} 连击` : '';
      this.hud.setHint(`捕获成功${comboText}`);
    }
  }

  private tryBreakShield(fish: FishController): boolean {
    if (fish.config.special !== 'shield') {
      return false;
    }
    const current = this.shieldHitsRemaining.get(fish) ?? fish.config.shieldHits ?? 2;
    if (current <= 0) {
      return false;
    }
    const next = current - 1;
    this.shieldHitsRemaining.set(fish, next);
    fish.playHit();
    this.showFloatingText(next > 0 ? `护盾 ${next}` : '破盾', new Color(118, 210, 255, 255), new Vec3(fish.node.position.x, fish.node.position.y + 42, 0));
    this.hud.setHint(next > 0 ? `${fish.config.name} 有护盾，需要先破盾。` : `${fish.config.name} 护盾已破，集中火力捕获！`);
    AudioManager.playSfx(next > 0 ? 'audio/sfx/hit_shield' : 'audio/sfx/shield_break_bright', 1.05);
    return true;
  }

  private updateCatchRhythmStage(fish: FishController, ratio: number, chance: number): void {
    const stage = chance >= 0.62 || ratio >= 1 ? 3 : ratio >= 0.66 ? 2 : ratio >= 0.32 ? 1 : 0;
    const previous = this.rhythmStageByFish.get(fish) ?? -1;
    if (stage <= previous) {
      return;
    }
    this.rhythmStageByFish.set(fish, stage);
    const position = new Vec3(fish.node.position.x, fish.node.position.y + 54, 0);
    if (stage === 3) {
      this.showFloatingText('临门一脚', new Color(255, 118, 78, 255), position);
      this.hud.setHint(`${fish.config.name} 已进入临门一脚，继续集火有机会爆金币！`);
      this.shakeScreen(4.2, 0.1);
      return;
    }
    if (stage === 2) {
      this.showFloatingText('锁定目标', new Color(255, 174, 86, 255), position);
      return;
    }
    if (stage === 1) {
      this.showFloatingText('破防推进', new Color(255, 218, 112, 255), position);
    }
  }

  private getPressureFeedback(fish: FishConfig, ratio: number, chance: number): { text: string; hint: string; color: Color; urgent: boolean } {
    const highValue = fish.sizeBand === 'boss' || fish.sizeBand === 'huge' || fish.rarity === 'elite' || fish.rarity === 'legend';
    if (chance >= 0.62 || ratio >= 1.05) {
      return {
        text: highValue ? '即将捕获' : '临门一脚',
        hint: `${fish.name} 已接近捕获窗口，保持命中节奏。`,
        color: new Color(255, 118, 78, 255),
        urgent: true,
      };
    }
    if (ratio >= 0.68) {
      return {
        text: highValue ? '目标警戒' : '强力压制',
        hint: `${fish.name} 正在警戒逃离，连续开火可提高捕获机会。`,
        color: new Color(255, 174, 86, 255),
        urgent: highValue,
      };
    }
    if (ratio >= 0.34) {
      return {
        text: '压制',
        hint: '连续命中正在累积捕获节奏，大鱼会越来越容易被捕获。',
        color: new Color(255, 218, 112, 255),
        urgent: false,
      };
    }
    return {
      text: '破防 +1',
      hint: '已命中破防，继续攻击同一目标可提升捕获机会。',
      color: new Color(255, 238, 150, 255),
      urgent: false,
    };
  }

  private shouldShowPressureFeedback(fish: FishController): boolean {
    const sizeBand = fish.config.sizeBand;
    if (sizeBand === 'tiny' || sizeBand === 'small') {
      return false;
    }
    const now = Date.now();
    const last = this.pressureFeedbackAt.get(fish) ?? 0;
    if (now - last < 450) {
      return false;
    }
    this.pressureFeedbackAt.set(fish, now);
    return true;
  }

  private getNetAreaFactor(position: Vec3, radius: number, fish: FishController, hitFish: FishController | null): number {
    if (fish === hitFish) {
      return fish.config.sizeBand === 'boss' ? 0.72 : fish.config.sizeBand === 'huge' ? 0.84 : 1;
    }
    const dx = position.x - fish.node.position.x;
    const dy = position.y - fish.node.position.y;
    const normalized = Math.min(1, Math.sqrt(dx * dx + dy * dy) / Math.max(1, radius));
    const splashFactor = 0.36 + (1 - normalized) * 0.32;
    return fish.config.sizeBand === 'boss' ? splashFactor * 0.68 : splashFactor;
  }

  private getFishRewardMultiplier(fish: FishController): number {
    const tideId = this.fishTideIdByFish.get(fish);
    const tideMultiplier = tideId ? ConfigService.getFishTides(ConfigService.getDifficulty(this.scoreSystem.score).phase).find((tide) => tide.id === tideId)?.rewardMultiplier ?? 1 : 1;
    const bossMultiplier = fish.config.sizeBand === 'boss' ? 1 + this.getActiveActivityBoostValue('bossRewardBonus') + (this.activeMapWeather?.bossRewardBonus ?? 0) + (this.activeMapZone?.bossRewardBonus ?? 0) : 1;
    const activityMultiplier = this.getActiveActivityBoostValue('coinMultiplier');
    const zoneMultiplier = this.activeMapZone?.rewardMultiplier ?? 1;
    return Math.max(0.1, tideMultiplier * bossMultiplier * activityMultiplier * zoneMultiplier);
  }

  private captureFish(fish: FishController, cannonConfig: CannonLevelConfig, chained: boolean): { highlighted: boolean } {
    if (!fish.isActiveInField()) {
      return { highlighted: false };
    }

    this.catchPressure.delete(fish);
    const fishPosition = fish.node.position.clone();
    const fishConfig = fish.config;
    const specialCombo = fishConfig.special ? this.findTriggeredSpecialCombo(fishConfig.special) : null;
    const activeBossPhase = fishConfig.sizeBand === 'boss' ? this.getActiveBossPhase(fish) : null;
    const weakPointActive = fishConfig.sizeBand === 'boss' && Date.now() <= (this.bossWeakPointUntil.get(fish) ?? 0);
    const feverWasActive = this.scoreSystem.isFeverActive();
    let highlighted = false;
    this.playEffectSfx(fishConfig.visual?.catchEffectId);
    let reward = this.scoreSystem.onCatch(fishConfig, cannonConfig);
    const rewardMultiplier = this.getFishRewardMultiplier(fish);
    const multiplierBonus = rewardMultiplier > 1 ? Math.round(reward * (rewardMultiplier - 1)) : 0;
    if (multiplierBonus > 0) {
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + multiplierBonus);
      reward += multiplierBonus;
    }
    const skin = ConfigService.getCannonSkins().find((item) => item.id === this.getCurrentSave().equippedCannonSkinId);
    const skinBonus = skin?.coinRewardBonus ? Math.round(reward * skin.coinRewardBonus) : 0;
    if (skinBonus > 0) {
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + skinBonus);
      reward += skinBonus;
    }
    const weakPointBonus = weakPointActive && activeBossPhase?.captureBonus ? Math.round(reward * activeBossPhase.captureBonus) : 0;
    if (weakPointBonus > 0) {
      this.scoreSystem.setEconomy(this.scoreSystem.score, this.scoreSystem.coins + weakPointBonus);
      reward += weakPointBonus;
      highlighted = true;
      this.showFloatingText(`弱点 +${weakPointBonus}`, new Color(255, 232, 128, 255), new Vec3(fishPosition.x, fishPosition.y + 116, 0));
    }
    this.playCatchRewardSfx(fishConfig, reward);
    this.updateBurstCaptureFeedback(fishPosition, fishConfig, reward, chained);
    this.sessionStats.earnedCoins += reward;
    this.sessionStats.caughtFish += 1;
    this.sessionStats.highestCombo = Math.max(this.sessionStats.highestCombo, this.scoreSystem.combo);
    if (fishConfig.rarity !== 'common' && fishConfig.rarity !== 'uncommon') {
      this.sessionStats.rareFish += 1;
    }
    if (fishConfig.sizeBand === 'boss') {
      this.sessionStats.bossCaught += 1;
      highlighted = true;
      AudioManager.playSfx('audio/sfx/boss_capture', 0.72, 'critical');
      this.hud.setHint(`Boss 捕获：${fishConfig.name}，大奖到手！`);
      this.showFloatingText('Boss 捕获', new Color(255, 232, 128, 255), new Vec3(fishPosition.x, fishPosition.y + 88, 0));
      this.spawnBossCoinRain(fishPosition, fishConfig.coinReward + fishConfig.score * cannonConfig.level);
      this.recordBossCapture(fish, Math.max(1, Math.round((Date.now() - this.sessionStartedAt) / 1000)), activeBossPhase);
      this.shakeScreen(8, 0.24);
    }
    if (this.recordFishCollection(fishConfig)) {
      this.showFloatingText(`新图鉴 ${fishConfig.name}`, new Color(126, 238, 255, 255), new Vec3(fishPosition.x, fishPosition.y + 64, 0));
      this.hud.setHint(`新图鉴解锁：${fishConfig.name}，返回图鉴可领奖。`);
    }
    this.saveCurrentEconomy();
    if (!chained) {
      this.onTutorialCapture();
    }
    if (!chained && this.scoreSystem.combo >= 3) {
      AudioManager.playSfx('audio/sfx/combo_stage', Math.min(1, 0.5 + this.scoreSystem.combo * 0.04), 'important', 0.6);
    }
    const rewardColor = chained ? new Color(255, 188, 120, 255) : new Color(255, 220, 120, 255);
    const rewardText = chained ? `连锁 +${reward}` : `金币 +${reward}`;
    this.showFloatingText(rewardText, rewardColor, fishPosition.clone());
    this.spawnRewardCoins(fishPosition, reward, fishConfig.rarity !== 'common' || fishConfig.special !== undefined || fishConfig.sizeBand === 'boss');
    if (reward >= 90 || fishConfig.rarity === 'elite' || fishConfig.rarity === 'legend') {
      this.showFloatingText(`暴击 +${reward}`, new Color(255, 122, 66, 255), new Vec3(fishPosition.x, fishPosition.y + 42, 0));
    }
    if (!chained && this.scoreSystem.combo >= 5) {
      this.showFloatingText(`${this.scoreSystem.combo} 连击`, new Color(126, 238, 255, 255), new Vec3(fishPosition.x, fishPosition.y + 36, 0));
    }
    this.shakeScreen(fishConfig.special ? 6 : 2.4, fishConfig.special ? 0.16 : 0.08);
    fish.playDie(() => this.recycleFish(fish));

    if (!feverWasActive && this.scoreSystem.isFeverActive()) {
      this.sessionStats.feverCount += 1;
      highlighted = true;
      this.startFeverEvent();
      this.drawBackground();
      this.showFloatingText('狂热启动', new Color(255, 186, 92, 255), new Vec3(0, 180, 0));
    }

    if (fishConfig.special === 'treasure') {
      highlighted = true;
      this.sessionStats.treasureCaught += 1;
      this.playEffectSfx('fx_treasure_open');
      const bonus = this.scoreSystem.onSpecialReward(fishConfig.specialReward ?? 40, Math.ceil(fishConfig.score * 0.6));
      this.sessionStats.earnedCoins += bonus;
      this.saveCurrentEconomy();
      this.showFloatingText(`宝藏 +${bonus}`, new Color(255, 238, 144, 255), fishPosition.clone());
      this.spawnRewardCoins(fishPosition, bonus, true);
      this.hud.setHint('宝箱海龟爆出额外金币。');
    }

    if (fishConfig.special === 'bomb') {
      highlighted = true;
      this.sessionStats.bombCaught += 1;
      this.playEffectSfx('fx_bomb_explode');
      const chainCount = this.burstCatchNearby(fishPosition, (fishConfig.specialRadius ?? 150) + (specialCombo?.id === 'shield_bomb_break' ? 45 : 0), cannonConfig);
      this.showFloatingText('爆裂', new Color(255, 144, 128, 255), fishPosition.clone());
      this.hud.setHint(chainCount > 0 ? `炸弹河豚引爆连锁 ${chainCount} 条鱼。` : '炸弹河豚爆开了，但附近没有鱼。');
    }

    if (fishConfig.special === 'freeze') {
      highlighted = true;
      AudioManager.playSfx('audio/sfx/special_freeze', 1.2, 'critical');
      const frozenCount = this.freezeNearbyFish(fishPosition, fishConfig.specialRadius ?? 170, 2.4);
      this.showFloatingText('冰冻', new Color(142, 232, 255, 255), fishPosition.clone());
      this.hud.setHint(frozenCount > 0 ? `冰冻鱼冻结周围 ${frozenCount} 条鱼，趁机集火。` : '冰冻鱼释放寒流，但附近没有鱼。');
    }

    if (fishConfig.special === 'lightning') {
      highlighted = true;
      AudioManager.playSfx('audio/sfx/special_lightning', 1.25, 'critical');
      const chainCount = this.lightningCatchNearby(fishPosition, (fishConfig.specialRadius ?? 190) + (specialCombo?.id === 'freeze_lightning_chain' ? 70 : 0), cannonConfig, specialCombo?.id === 'freeze_lightning_chain' ? 4 : 3);
      this.showFloatingText('闪电链', new Color(166, 226, 255, 255), fishPosition.clone());
      this.hud.setHint(chainCount > 0 ? `闪电鱼连锁命中 ${chainCount} 条鱼。` : '闪电鱼释放电弧，但附近没有目标。');
    }

    if (fishConfig.special === 'multiplier') {
      highlighted = true;
      AudioManager.playSfx('audio/sfx/special_multiplier', 1.2, 'critical');
      const multiplier = fishConfig.specialMultiplier ?? 1.5;
      const duration = fishConfig.specialDuration ?? 8;
      this.scoreSystem.startRewardBoost(multiplier, duration);
      this.showFloatingText(`奖励 x${multiplier}`, new Color(255, 210, 96, 255), fishPosition.clone());
      this.hud.setHint(`倍率鱼触发：${duration} 秒内金币奖励 x${multiplier}。`);
    }

    if (fishConfig.special === 'shield') {
      highlighted = true;
      this.playEffectSfx('fx_hit_spark_gold', 1.15);
      this.showFloatingText('护盾鱼捕获', new Color(118, 210, 255, 255), fishPosition.clone());
      this.hud.setHint(`${fishConfig.name} 护盾破裂后被捕获。`);
    }

    if (fishConfig.special) {
      highlighted = this.applySpecialCombo(fishConfig.special, specialCombo, fishPosition) || highlighted;
    }

    return { highlighted };
  }

  private recordBossCapture(fish: FishController, durationSeconds: number, activePhase: BossPhaseStepConfig | null): void {
    if (this.gameMode !== 'single') {
      return;
    }
    const save = this.getCurrentSave();
    const fishId = fish.config.id;
    const current = save.bossReports[fishId] ?? { defeatCount: 0, fastestSeconds: 0, highestContribution: 0, weakPointHits: 0, maxSize: 0, seenPhases: {} };
    const materialBonus = activePhase?.materialBonus ?? 0;
    const bossReports = {
      ...save.bossReports,
      [fishId]: {
        defeatCount: current.defeatCount + 1,
        fastestSeconds: current.fastestSeconds > 0 ? Math.min(current.fastestSeconds, durationSeconds) : durationSeconds,
        highestContribution: Math.max(current.highestContribution, this.sessionStats.earnedCoins),
        weakPointHits: current.weakPointHits + (this.bossWeakPointHitsByFish.get(fish) ?? 0),
        maxSize: Math.max(current.maxSize, fish.config.radius),
        seenPhases: { ...current.seenPhases, ...(activePhase ? { [activePhase.id]: true } : {}) },
      },
    };
    const patch: SavePatch = { bossReports };
    if (materialBonus > 0) {
      patch.cannonMaterials = {
        ...save.cannonMaterials,
        cannon_core: (save.cannonMaterials.cannon_core ?? 0) + materialBonus,
      };
      this.showFloatingText(`Boss材料 +${materialBonus}`, new Color(255, 232, 128, 255), new Vec3(fish.node.position.x, fish.node.position.y + 132, 0));
    }
    this.patchCurrentSave(patch);
  }

  private findTriggeredSpecialCombo(secondSpecial: SpecialFishType): SpecialComboConfig | null {
    const recent = this.recentSpecialCapture;
    if (!recent) {
      return null;
    }
    const now = Date.now();
    return ConfigService.getSpecialCombos().find((combo) => combo.firstSpecial === recent.special && combo.secondSpecial === secondSpecial && now - recent.at <= combo.windowSeconds * 1000) ?? null;
  }

  private applySpecialCombo(special: SpecialFishType, combo: SpecialComboConfig | null, position: Vec3): boolean {
    this.recentSpecialCapture = { special, at: Date.now() };
    if (!combo || this.gameMode !== 'single') {
      return false;
    }
    const save = this.getCurrentSave();
    const current = save.specialComboRecords[combo.id] ?? { triggerCount: 0 };
    const firstSeen = !save.seenTips[`combo:${combo.id}`];
    this.scoreSystem.setEconomy(this.scoreSystem.score + combo.rewardBonus, this.scoreSystem.coins + combo.rewardBonus);
    this.sessionStats.earnedCoins += combo.rewardBonus;
    this.patchCurrentSave({
      score: this.scoreSystem.score,
      coins: this.scoreSystem.coins,
      specialComboRecords: {
        ...save.specialComboRecords,
        [combo.id]: { triggerCount: current.triggerCount + 1, lastTriggeredAt: Date.now() },
      },
      seenTips: { ...save.seenTips, [`combo:${combo.id}`]: true },
    });
    this.showFloatingText(`${combo.title} +${combo.rewardBonus}`, new Color(255, 232, 128, 255), new Vec3(position.x, position.y + 96, 0));
    this.hud.setHint(firstSeen ? `${combo.title}：${combo.hint}` : `${combo.title} 触发，额外金币 +${combo.rewardBonus}。`);
    AnalyticsService.track('special_combo_triggered', { comboId: combo.id, rewardBonus: combo.rewardBonus, firstSeen });
    return true;
  }

  private updateBurstCaptureFeedback(position: Vec3, fish: FishConfig, reward: number, chained: boolean): void {
    const now = Date.now();
    this.burstCaptureCount = now - this.lastCaptureAt <= 1400 ? this.burstCaptureCount + 1 : 1;
    this.lastCaptureAt = now;
    const highValue = reward >= 90 || fish.sizeBand === 'huge' || fish.sizeBand === 'boss' || fish.rarity === 'elite' || fish.rarity === 'legend';
    this.playCaptureFeedback(fish.sizeBand === 'boss' ? 'boss' : highValue ? 'rare' : 'normal', fish, reward, position);
    const milestone = [3, 5, 10].includes(this.burstCaptureCount);
    if (!chained && (milestone || this.burstCaptureCount > 10)) {
      const label = this.burstCaptureCount >= 10 ? '十连爆机' : this.burstCaptureCount >= 5 ? '五连冲击' : '三连开张';
      const color = this.burstCaptureCount >= 10 ? new Color(255, 206, 88, 255) : this.burstCaptureCount >= 5 ? new Color(255, 132, 92, 255) : new Color(126, 238, 255, 255);
      this.showFloatingText(`${label} x${this.burstCaptureCount}`, color, new Vec3(position.x, position.y + 82, 0));
      this.hud.setHint(`${label}：连续捕获 ${this.burstCaptureCount} 条，保持节奏冲击狂热。`);
      AudioManager.playSfx(this.burstCaptureCount >= 10 ? 'audio/sfx/combo_10_arcade' : 'audio/sfx/combo_stage', Math.min(1, 0.62 + this.burstCaptureCount * 0.04), this.burstCaptureCount >= 10 ? 'critical' : 'important', 0.45);
      this.spawnHitImpactEffect(new Vec3(position.x, position.y + 8, 0), {
        text: label,
        color,
        intensity: this.burstCaptureCount >= 10 ? 1.45 : this.burstCaptureCount >= 5 ? 1.18 : 0.9,
        heavy: this.burstCaptureCount >= 5,
        effectId: this.burstCaptureCount >= 10 ? 'fx_hit_spark_gold' : this.burstCaptureCount >= 5 ? 'fx_hit_spark_orange' : 'fx_hit_spark_blue',
        effectLayer: this.burstCaptureCount >= 10 ? 'boss_hit' : this.burstCaptureCount >= 5 ? 'rare_hit' : 'normal_hit',
      });
      this.shakeScreen(3.2 + Math.min(5, this.burstCaptureCount * 0.34), this.burstCaptureCount >= 10 ? 0.18 : 0.1);
    }
  }

  private playCaptureFeedback(tier: 'normal' | 'rare' | 'boss', fish: FishConfig, reward: number, position: Vec3): void {
    if (tier === 'boss') {
      this.spawnHitImpactEffect(position, {
        text: 'Boss捕获',
        color: new Color(255, 218, 96, 255),
        intensity: 1.65,
        heavy: true,
        effectId: 'fx_hit_spark_gold',
        effectLayer: 'boss_hit',
      });
      this.spawnHitImpactEffect(new Vec3(0, 0, 0), {
        text: '全屏金光',
        color: new Color(255, 232, 128, 255),
        intensity: 2.2,
        heavy: true,
        effectId: 'fx_hit_spark_gold',
        effectLayer: 'boss_hit',
      });
      this.showFloatingText('Boss 战报已记录', new Color(255, 232, 128, 255), new Vec3(0, 230, 0));
      return;
    }
    if (tier === 'rare') {
      this.spawnHitImpactEffect(position, {
        text: '稀有捕获',
        color: new Color(255, 168, 88, 255),
        intensity: 1.2,
        heavy: true,
        effectId: fish.visual?.catchEffectId === 'fx_coin_burst_big' ? 'fx_hit_spark_gold' : 'fx_hit_spark_orange',
        effectLayer: 'rare_hit',
      });
      this.showFloatingText(`稀有捕获 +${reward}`, new Color(255, 232, 128, 255), new Vec3(position.x, position.y + 58, 0));
      this.shakeScreen(4.8, 0.13);
      return;
    }
    this.spawnHitImpactEffect(position, {
      text: '捕获',
      color: new Color(255, 222, 112, 255),
      intensity: 0.72,
      heavy: false,
      effectId: 'fx_hit_spark_yellow',
      effectLayer: 'normal_hit',
    });
  }

  private burstCatchNearby(position: Vec3, radius: number, cannonConfig: CannonLevelConfig): number {
    let chainCount = 0;
    for (const target of [...this.fish]) {
      if (!target.isActiveInField()) {
        continue;
      }
      if (!CollisionSystem.circlesOverlap(position, radius, target.node.position, this.getEffectiveFishHitRadius(target))) {
        continue;
      }
      const wasSpecial = target.config.special;
      this.captureFish(target, cannonConfig, true);
      chainCount += 1;
      if (wasSpecial === 'bomb') {
        break;
      }
    }
    return chainCount;
  }

  private lightningCatchNearby(position: Vec3, radius: number, cannonConfig: CannonLevelConfig, maxTargets: number): number {
    let chainCount = 0;
    const targets = [...this.fish]
      .filter((target) => target.isActiveInField())
      .filter((target) => CollisionSystem.circlesOverlap(position, radius, target.node.position, this.getEffectiveFishHitRadius(target)))
      .sort((left, right) => Vec3.distance(position, left.node.position) - Vec3.distance(position, right.node.position));
    for (const target of targets) {
      if (chainCount >= maxTargets) {
        break;
      }
      this.showFloatingText('电弧', new Color(166, 226, 255, 255), new Vec3(target.node.position.x, target.node.position.y + 32, 0));
      this.captureFish(target, cannonConfig, true);
      chainCount += 1;
    }
    return chainCount;
  }

  private freezeNearbyFish(position: Vec3, radius: number, duration: number): number {
    const freezeUntil = Date.now() + duration * 1000;
    let frozenCount = 0;
    for (const target of [...this.fish]) {
      if (!target.isActiveInField()) {
        continue;
      }
      if (!CollisionSystem.circlesOverlap(position, radius, target.node.position, this.getEffectiveFishHitRadius(target))) {
        continue;
      }
      this.frozenFishUntil.set(target, freezeUntil);
      target.playHit();
      this.showFloatingText('冻结', new Color(142, 232, 255, 255), new Vec3(target.node.position.x, target.node.position.y + 28, 0));
      frozenCount += 1;
    }
    return frozenCount;
  }

  private getFishValueHint(config: FishConfig): { text: string; color: Color } | null {
    if (config.sizeBand === 'boss') {
      return { text: 'Boss', color: new Color(255, 132, 112, 255) };
    }
    if (this.activeChallenge?.targetFishIds.includes(config.id)) {
      return { text: '目', color: new Color(255, 232, 128, 255) };
    }
    if (config.rarity === 'rare' || config.rarity === 'elite' || config.rarity === 'legend') {
      return { text: '稀', color: new Color(218, 150, 255, 255) };
    }
    return null;
  }

  private spawnFish(config: FishConfig, startX: number, startY: number, endX: number, endY: number, facing: 1 | -1, delay: number, tideId?: string): void {
    const fishNode = this.pool.spawn('fish', () => this.createFishNode(), this.fishLayer);
    const fish = fishNode.getComponent(FishController)!;
    fish.onSpawn(config, startX, startY, endX, endY, facing, delay);
    const valueHint = this.getFishValueHint(config);
    if (valueHint) {
      fish.setValueHintBadge(valueHint.text, valueHint.color);
    }
    this.catchPressure.set(fish, 0);
    if (tideId) {
      this.fishTideIdByFish.set(fish, tideId);
    }
    this.pressureFeedbackAt.delete(fish);
    this.rhythmStageByFish.delete(fish);
    if (config.sizeBand === 'boss') {
      this.bossEscapeAt.set(fish, Date.now() + 45000 + delay * 1000);
      this.bossCountdownHintAt.set(fish, 0);
      this.bossHitCountByFish.set(fish, 0);
      this.bossWeakPointHitsByFish.set(fish, 0);
      this.startBossBgm();
      AudioManager.playSfx('audio/sfx/boss_entry_stinger', 0.95, 'critical');
      this.hud.setHint(`${config.name} 登场！45 秒内集中火力捕获大奖。`);
      this.showCenterNotice(`boss_entry_${config.id}`, `${config.name} 登场`, new Color(255, 218, 96, 255), new Vec3(0, 198, 0), true);
      this.spawnHitImpactEffect(new Vec3(0, 132, 0), {
        text: 'Boss',
        color: new Color(255, 218, 96, 255),
        intensity: 2.05,
        heavy: true,
        effectId: 'fx_hit_spark_gold',
        effectLayer: 'boss_hit',
      });
      this.enterBossPhase(fish, ConfigService.getBossPhaseConfig(config.id)?.phases.find((phase) => phase.triggerHits === 0) ?? null);
      this.shakeScreen(8, 0.28);
    } else if (config.rarity === 'elite' || config.rarity === 'legend' || config.special) {
      AudioManager.playSfx('audio/sfx/rare_fish_appear', 0.62, 'important', 3.5);
    }
    this.fish.push(fish);
  }

  private spawnNet(position: Vec3, radius: number, level = 1): void {
    const netNode = this.pool.spawn('net', () => this.createNetNode(), this.netLayer);
    const net = netNode.getComponent(NetController)!;
    net.onSpawn(position, radius, level);
    this.nets.push(net);
  }

  private showCannonEnergyFeedback(level: number, position: Vec3): void {
    if (level < 2) {
      return;
    }
    const text = level >= 7 ? '超能炮击' : level >= 4 ? '能量炮击' : '炮口蓄能';
    const color = level >= 7 ? new Color(218, 150, 255, 255) : level >= 4 ? new Color(255, 222, 112, 255) : new Color(126, 238, 255, 255);
    this.showFloatingText(text, color, new Vec3(position.x, position.y + 34, 0));
  }

  private showCenterNotice(key: string, text: string, color: Color, position: Vec3, critical = false): void {
    const now = Date.now();
    const repeated = this.lastCenterNoticeKey === key && now - this.lastCenterNoticeAt < 1800;
    const crowded = now - this.lastCenterNoticeAt < 850;
    if (!critical && (repeated || crowded)) {
      return;
    }
    this.lastCenterNoticeKey = key;
    this.lastCenterNoticeAt = now;
    this.showFloatingText(text, color, position);
  }

  private showFloatingText(text: string, color: Color, position: Vec3): void {
    const textNode = this.pool.spawn('text', () => this.createFloatingTextNode(), this.effectLayer);
    const controller = textNode.getComponent(FloatingTextController)!;
    controller.onSpawn(text, color, position);
    this.floatingTexts.push(controller);
  }

  private spawnRewardCoins(position: Vec3, reward: number, emphasis: boolean): void {
    const maxCoins = this.isLowQualityMode() ? (emphasis ? 8 : 4) : (emphasis ? 16 : 9);
    const count = Math.min(maxCoins, Math.max(2, Math.ceil(reward / 18)));
    for (let index = 0; index < count; index += 1) {
      const start = new Vec3(position.x + (Math.random() - 0.5) * 44, position.y + (Math.random() - 0.5) * 28, 0);
      const target = this.getCoinHudTarget(index, count);
      this.createRewardCoin(start, target, index * 0.025, 0.62 + Math.random() * 0.22, 72 + Math.random() * 42);
    }
  }

  private spawnBossCoinRain(position: Vec3, reward: number): void {
    const count = this.isLowQualityMode() ? Math.min(14, Math.max(8, Math.ceil(reward / 54))) : Math.min(34, Math.max(20, Math.ceil(reward / 26)));
    for (let index = 0; index < count; index += 1) {
      const start = new Vec3(-560 + ((index * 67) % 1120), 330 - (index % 4) * 18, 0);
      const target = new Vec3(position.x - 260 + ((index * 43) % 520), position.y - 120 - (index % 5) * 18, 0);
      this.createRewardCoin(start, target, index * 0.018, 0.88 + (index % 5) * 0.04, -38);
    }
    this.showFloatingText('金币雨', new Color(255, 232, 128, 255), new Vec3(0, 214, 0));
  }

  private createRewardCoin(start: Vec3, target: Vec3, delay: number, duration: number, arc: number): void {
    const node = this.pool.spawn('reward_coin', () => {
      const coinNode = new Node('RewardCoin');
      coinNode.addComponent(UITransform).setContentSize(18, 18);
      coinNode.addComponent(Graphics);
      return coinNode;
    }, this.effectLayer);
    node.layer = this.effectLayer.layer;
    node.setPosition(start);
    const graphics = node.getComponent(Graphics)!;
    this.drawRewardCoin(graphics, 255);
    this.rewardCoins.push({ node, graphics, life: duration, duration, start, target, arc, delay });
  }

  private drawRewardCoin(graphics: Graphics, alpha: number): void {
    graphics.clear();
    graphics.fillColor = new Color(255, 202, 74, alpha);
    graphics.circle(0, 0, 8);
    graphics.fill();
    graphics.fillColor = new Color(255, 246, 172, Math.round(alpha * 0.86));
    graphics.circle(-2, 2, 4);
    graphics.fill();
    graphics.strokeColor = new Color(170, 92, 24, alpha);
    graphics.lineWidth = 2;
    graphics.circle(0, 0, 8);
    graphics.stroke();
  }

  private getCoinHudTarget(index: number, count: number): Vec3 {
    const spread = count <= 1 ? 0 : (index / (count - 1) - 0.5) * 62;
    return new Vec3(-562 + spread, 278 + (index % 3) * 6, 0);
  }

  private recycleRewardCoin(coin: RewardCoinParticle): void {
    this.removeFromArray(this.rewardCoins, coin);
    if (coin.node.isValid) {
      this.pool.despawn('reward_coin', coin.node);
    }
  }

  private recycleBullet(controller: BulletController): void {
    this.removeFromArray(this.bullets, controller);
    const bulletId = controller.getBulletId();
    if (bulletId > 0) {
      this.networkBulletsById.delete(bulletId);
    }
    this.pool.despawn('bullet', controller.node);
  }

  private recycleFish(controller: FishController): void {
    this.catchPressure.delete(controller);
    this.fishTideIdByFish.delete(controller);
    this.pressureFeedbackAt.delete(controller);
    this.rhythmStageByFish.delete(controller);
    this.bossEscapeAt.delete(controller);
    this.bossCountdownHintAt.delete(controller);
    this.bossHitCountByFish.delete(controller);
    this.bossPhaseByFish.delete(controller);
    this.bossWeakPointUntil.delete(controller);
    this.bossWeakPointHitsByFish.delete(controller);
    this.frozenFishUntil.delete(controller);
    this.shieldHitsRemaining.delete(controller);
    controller.onRecycle();
    this.removeFromArray(this.fish, controller);
    this.pool.despawn('fish', controller.node);
  }

  private recycleNet(controller: NetController): void {
    this.removeFromArray(this.nets, controller);
    this.pool.despawn('net', controller.node);
  }

  private recycleFloatingText(controller: FloatingTextController): void {
    this.removeFromArray(this.floatingTexts, controller);
    this.pool.despawn('text', controller.node);
  }

  private removeFromArray<T>(items: T[], target: T): void {
    const index = items.indexOf(target);
    if (index >= 0) {
      items.splice(index, 1);
    }
  }

  private getSessionMetricValue(source: string): number {
    const stats = this.sessionStats as unknown as Record<string, number | undefined>;
    return Math.max(0, Math.floor(stats[source] ?? 0));
  }

  private getChallengeStars(challenge: ChallengeConfig, stats: ResultPanelStats): number {
    return challenge.starRules
      .filter((rule) => this.getChallengeMetricValue(rule.metric, stats) >= rule.target)
      .reduce((value, rule) => Math.max(value, rule.stars), 0);
  }

  private getTrackedGoalProgress(goal: TrackedGoalView): { label: string; current: number; target: number; done: boolean } | null {
    if (goal.type === 'daily' || goal.type === 'weekly') {
      const task = (goal.type === 'daily' ? this.getDailyTaskViews() : this.getWeeklyTaskViews()).find((item) => item.id === goal.id);
      return task ? { label: task.title, current: task.progress, target: task.target, done: task.claimed || task.progress >= task.target } : null;
    }
    if (goal.type === 'challenge') {
      const challenge = this.getChallengeViews().find((item) => item.id === goal.id);
      if (!challenge) {
        return null;
      }
      const current = this.activeChallenge?.id === goal.id
        ? Math.max(challenge.bestStars, this.getChallengeStars(this.activeChallenge, { ...this.sessionStats, durationSeconds: 0 }))
        : challenge.bestStars;
      return { label: challenge.title, current, target: 3, done: current >= 3 };
    }
    if (goal.type === 'fish_set') {
      const set = ConfigService.getFishSets().find((item) => item.id === goal.id);
      const current = set ? set.fishIds.filter((fishId) => (this.getCurrentSave().fishCollection[fishId]?.catchCount ?? 0) > 0).length : 0;
      return set ? { label: set.title, current, target: set.fishIds.length, done: Boolean(this.getCurrentSave().fishSetRewardsClaimed[set.id]) } : null;
    }
    if (goal.type === 'map_task') {
      const ecosystem = ConfigService.getMapEcosystem(goal.id);
      const task = ecosystem?.tasks.find((item) => item.id === goal.targetId) ?? ecosystem?.tasks[0];
      if (!ecosystem || !task) {
        return null;
      }
      const mastery = this.getCurrentSave().mapMastery[ecosystem.themeId];
      const sessionProgress = ecosystem.themeId === this.currentThemeId ? this.getSessionMetricValue(task.source) : 0;
      const current = Math.min(task.target, (mastery?.tasks[task.id] ?? 0) + sessionProgress);
      return { label: task.title, current, target: task.target, done: current >= task.target };
    }
    if (goal.type === 'activity') {
      const activity = this.getActivityViews().find((item) => item.id === goal.id);
      return activity ? { label: activity.title, current: activity.progress, target: activity.targetValue, done: activity.claimed || activity.progress >= activity.targetValue } : null;
    }
    if (goal.type === 'achievement') {
      const achievement = ConfigService.getAchievements().find((item) => item.id === goal.id);
      const progress = achievement ? this.getCurrentSave().achievements[achievement.id] : null;
      return achievement ? { label: achievement.title, current: progress?.progress ?? 0, target: achievement.target, done: Boolean(progress?.claimed) } : null;
    }
    return null;
  }

  private getRuntimeStrategyHint(fireCost: number, feverActive: boolean): string {
    if (this.gameMode === 'multi') {
      return '协作目标：集火 Boss、共享鱼潮收益。';
    }
    if (this.scoreSystem.coins <= fireCost * 8) {
      return '能量偏低：降到低倍率，优先小鱼、宝藏鱼和可领奖目标。';
    }
    const activeBoss = this.fish.find((fish) => fish.config.sizeBand === 'boss' && fish.isActiveInField());
    if (activeBoss) {
      const phase = this.getActiveBossPhase(activeBoss);
      return phase?.captureBonus ? '目标：Boss 弱点窗口，集中火力争取高光捕获。' : '目标：Boss 在场，保持输出并留意阶段变化。';
    }
    if (this.activeChallenge) {
      const nextRule = this.activeChallenge.starRules.find((rule) => this.getChallengeMetricValue(rule.metric, { ...this.sessionStats, durationSeconds: 0 }) < rule.target);
      return nextRule ? `挑战：${this.getChallengeMetricLabel(nextRule.metric)} ${this.getChallengeMetricValue(nextRule.metric, { ...this.sessionStats, durationSeconds: 0 })}/${nextRule.target}` : '挑战：星级目标已达成，继续扩大收益。';
    }
    if (feverActive || this.fishTideVisualActive) {
      return '高光：鱼潮/狂热窗口，适合短时提高火力。';
    }
    if (this.activeMapZone) {
      return `地图：${this.activeMapZone.label} 生效，调整瞄准收集区域收益。`;
    }
    const trackedGoal = this.getCurrentSave().trackedGoal;
    if (trackedGoal) {
      const progress = this.getTrackedGoalProgress(trackedGoal);
      if (progress) {
        return `追踪：${progress.label} ${Math.min(progress.current, progress.target)}/${progress.target}${progress.done ? ' · 已达成' : ''}`;
      }
    }
    return this.activeMapWeather ? `海况：${this.activeMapWeather.label} 影响鱼群节奏。` : '目标：优先稀有鱼、宝藏鱼和地图任务目标。';
  }

  private updateHud(): void {
    const difficulty = ConfigService.getDifficulty(this.scoreSystem.score);
    const cannonConfig = this.getEffectiveCannonConfig(this.currentLevel);
    const feverActive = this.gameMode === 'multi' ? this.networkFeverActive : this.scoreSystem.isFeverActive();
    this.hud.setStats(
      this.scoreSystem.score,
      this.scoreSystem.coins,
      this.currentLevel,
      this.scoreSystem.combo,
      difficulty.phase,
      this.scoreSystem.getFireCost(cannonConfig),
      this.gameMode === 'multi' ? this.networkFeverRatio : this.scoreSystem.getFeverRatio(),
      feverActive,
    );
    this.hud.setStrategyHint(this.getRuntimeStrategyHint(this.scoreSystem.getFireCost(cannonConfig), feverActive));
    this.hud.setFirstBattleGoals(this.getFirstBattleGoals());
    const trackedGoal = this.getCurrentSave().trackedGoal;
    this.hud.setTrackedGoalProgress(trackedGoal ? this.getTrackedGoalProgress(trackedGoal) : null);
    const skill = this.gameMode === 'multi' ? null : ConfigService.getCannonSkills().find((item) => item.id === this.getCurrentSave().equippedSkillId);
    if (this.gameMode === 'multi') {
      this.hud.setSkillStatus('协作按钮\n短语/标记/技能', true);
    } else if (skill) {
      const text = this.skillActiveTime > 0
        ? `${skill.name}\n${Math.ceil(this.skillActiveTime)}秒`
        : this.skillCooldown > 0
          ? `${skill.name}\n冷却${Math.ceil(this.skillCooldown)}`
          : `${skill.name}\n可释放`;
      this.hud.setSkillStatus(text, this.skillCooldown <= 0);
    } else {
      this.hud.setSkillStatus('技能未装备', false);
    }
    if (this.backgroundFeverState !== feverActive) {
      this.drawBackground();
    }
  }

  private resetGame(resetEconomy = true): void {
    [...this.bullets].forEach((item) => this.recycleBullet(item));
    [...this.fish].forEach((item) => this.recycleFish(item));
    [...this.nets].forEach((item) => this.recycleNet(item));
    [...this.floatingTexts].forEach((item) => this.recycleFloatingText(item));
    [...this.rewardCoins].forEach((item) => this.recycleRewardCoin(item));
    [...this.hitImpactParticles].forEach((item) => this.recycleHitImpactParticle(item));
    this.catchPressure.clear();
    this.fishTideIdByFish.clear();
    this.pressureFeedbackAt.clear();
    if (resetEconomy) {
      this.scoreSystem.reset();
    } else {
      this.scoreSystem.resetTransientState();
    }
    this.spawnSystem.reset();
    this.resetFishTideBgm(true);
    this.resetBossBgm(true);
    this.resetSessionStats();
    const selectedCannon = ConfigService.getCannonLevels().find((level) => level.level === this.selectedInitialCannonLevel) ?? ConfigService.getCannonLevels()[0];
    this.currentLevel = this.clampCannonLevel(selectedCannon?.level ?? 1);
    this.fireCooldown = 0;
    this.holdingFire = false;
    this.reliefClaimedThisSession = false;
    this.activeMapWeather = null;
    this.activeMapWeatherTime = 0;
    this.activeMapZone = null;
    this.activeMapZoneTime = 0;
    this.mapEventTriggeredThisSession = false;
    this.mapZoneTriggeredThisSession = false;
    this.cannon.setLevel(this.getEffectiveCannonConfig(this.currentLevel));
    this.hud.setHint(this.activeChallenge ? `${this.activeChallenge.title} 开始：${this.activeChallenge.durationSeconds}s 内冲击三星。` : this.firstBattleGoalSessionActive ? '浅海练手：已配置低消耗炮台，先完成开火、捕获和奖励目标。' : '拖动瞄准，按住发射，点击能量箭头或滚轮切换倍率，高倍率扣费更高。');
    this.startTutorialIfNeeded();
    this.hud.setRoomStatus(this.gameMode === 'multi' ? `联网模式 · 房间 ${this.roomId}` : '单机模式');
    this.hud.setPlayers('');
    this.drawBackground();
  }

  private onMouseMove(event: EventMouse): void {
    if (this.isPortraitBlocked() || this.isBlockingOverlayOpen()) {
      return;
    }
    this.aimPoint = this.toLocal(event.getUILocationX(), event.getUILocationY());
    this.onTutorialAimMoved();
  }

  private onMouseDown(event: EventMouse): void {
    if (!this.initialized || this.isPortraitBlocked() || this.isBlockingOverlayOpen() || event.getButton() !== EventMouse.BUTTON_LEFT) {
      return;
    }
    const localPoint = this.toLocal(event.getUILocationX(), event.getUILocationY());
    if (this.isHudControlPoint(localPoint)) {
      return;
    }
    this.aimPoint = localPoint;
    this.onTutorialAimMoved();
    this.playSceneBgm();
    this.holdingFire = true;
    this.tryFire();
  }

  private onMouseUp(event: EventMouse): void {
    if (event.getButton() === EventMouse.BUTTON_LEFT) {
      this.holdingFire = false;
    }
  }

  private onMouseWheel(event: EventMouse): void {
    if (!this.initialized || this.isPortraitBlocked() || this.isBlockingOverlayOpen()) {
      return;
    }
    this.setLevel(this.currentLevel + (event.getScrollY() > 0 ? 1 : -1));
  }

  private onTouchStart(event: EventTouch): void {
    if (!this.initialized || this.isPortraitBlocked() || this.isBlockingOverlayOpen()) {
      return;
    }
    const location = event.getUILocation();
    const localPoint = this.toLocal(location.x, location.y);
    if (this.isHudControlPoint(localPoint)) {
      return;
    }
    this.aimPoint = localPoint;
    this.onTutorialAimMoved();
    this.playSceneBgm();
    this.holdingFire = true;
    this.tryFire();
  }

  private onTouchMove(event: EventTouch): void {
    if (this.isPortraitBlocked() || this.isBlockingOverlayOpen()) {
      return;
    }
    const location = event.getUILocation();
    this.aimPoint = this.toLocal(location.x, location.y);
    this.onTutorialAimMoved();
  }

  private onTouchEnd(): void {
    this.holdingFire = false;
  }

  private onKeyDown(event: EventKeyboard): void {
    if (!this.initialized || this.isPortraitBlocked() || this.isBlockingOverlayOpen()) {
      return;
    }
    if (event.keyCode === KeyCode.KEY_R) {
      this.resetGame(true);
      this.saveCurrentEconomy();
      return;
    }

    const levelByKey: Record<number, number> = {
      [KeyCode.DIGIT_1]: 1,
      [KeyCode.DIGIT_2]: 2,
      [KeyCode.DIGIT_3]: 3,
      [KeyCode.DIGIT_4]: 4,
      [KeyCode.DIGIT_5]: 5,
      [KeyCode.DIGIT_6]: 6,
      [KeyCode.DIGIT_7]: 7,
      [KeyCode.DIGIT_8]: 8,
      [KeyCode.DIGIT_9]: 9,
      [KeyCode.DIGIT_0]: 10,
    };

    if (levelByKey[event.keyCode]) {
      this.setLevel(levelByKey[event.keyCode]);
    }
  }

  private setLevel(nextLevel: number): void {
    if (!this.initialized) {
      return;
    }
    const previousLevel = this.currentLevel;
    const requestedLevel = nextLevel;
    this.currentLevel = this.clampCannonLevel(nextLevel);
    if (this.isNewPlayerProtectionActive() && requestedLevel > this.currentLevel) {
      this.hud.setHint('完成新手局后解锁已拥有的高倍率炮台。');
    } else if (requestedLevel > this.getOwnedCannonLevel()) {
      this.hud.setHint('在炮台成长里升级永久炮台后可用更高倍率。');
    }
    const config = this.getEffectiveCannonConfig(this.currentLevel);
    this.cannon.setLevel(config);
    if (this.currentLevel !== previousLevel) {
      AudioManager.playSfx(this.currentLevel > previousLevel ? 'audio/sfx/multiplier_up' : 'audio/sfx/multiplier_down', 0.72, 'normal', 0.12);
      this.cannon.pulse();
      this.onTutorialLevelChanged(this.currentLevel);
      if (this.tutorialStep !== 'catch') {
        this.hud.setHint(`已切换到 ${this.currentLevel}x 炮台：扣费 ${this.scoreSystem.getFireCost(config)}。`);
      }
      if (this.gameMode === 'multi') {
        this.network?.send({ type: 'set_level', level: this.currentLevel });
      }
    }
    this.updateHud();
  }

  private isHudControlPoint(point: Vec3): boolean {
    const bottomSafe = -this.height / 2 + 132;
    const topSafe = this.height / 2 - 174;
    const rightSafe = this.width / 2 - 188;
    const multiplierControls = point.y < bottomSafe && Math.abs(point.x) < 390;
    const skillButton = point.y < bottomSafe && point.x > 330;
    const topRightButtons = point.x > rightSafe && point.y > topSafe - 92;
    const missionPanel = Math.abs(point.x) < 400 && point.y > this.height / 2 - 170 && point.y < this.height / 2 - 90;
    return multiplierControls || skillButton || topRightButtons || missionPanel;
  }

  private toLocal(x: number, y: number): Vec3 {
    return new Vec3(x - this.width / 2, y - this.height / 2, 0);
  }

  private createBulletNode(): Node {
    const node = new Node('Bullet');
    node.layer = this.node.layer;
    node.addComponent(BulletController);
    return node;
  }

  private createFishNode(): Node {
    const node = new Node('Fish');
    node.layer = this.node.layer;
    node.addComponent(FishController);
    return node;
  }

  private createNetNode(): Node {
    const node = new Node('Net');
    node.layer = this.node.layer;
    node.addComponent(NetController);
    return node;
  }

  private createFloatingTextNode(): Node {
    const node = new Node('FloatingText');
    node.layer = this.node.layer;
    node.addComponent(FloatingTextController);
    return node;
  }
}
