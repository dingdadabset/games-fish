import { _decorator, Button, Color, Component, Graphics, HorizontalTextAlignment, Label, Node, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { AudioManager } from '../core/AudioManager';
import { CustomTextInput } from './CustomTextInput';
import { ConfigService } from '../data/ConfigService';
import type { AchievementConfig, ActivityConfig, CannonArchetypeConfig, CannonLevelConfig, CannonSkillConfig, CannonSkinConfig, ChallengeConfig, EconomyConfig, FeatureFlagsConfig, FishConfig, FishSetConfig, LoadoutSaveData, SceneThemeConfig } from '../data/types';
import type { AchievementSaveData, BossReportSaveData, MapMasterySaveData, RareSizeRecord, ShowcaseCabinetSaveData, SpecialComboSaveData } from '../data/GuestSaveService';
import type { RoomRareSizeLeaderboardEntry } from '../net/Protocol';

const { ccclass } = _decorator;

type MenuModule = 'map' | 'challenge' | 'mapCollection' | 'fishbook' | 'leaderboard' | 'shop' | 'loadout' | 'showcase' | 'growthRoadmap' | 'rewardCenter' | 'contentPreview' | 'settings' | 'tasks' | 'events' | 'season' | 'ops' | 'economy';
type AccountMode = 'guest' | 'account';

export type TrackedGoalView = {
  type: 'challenge' | 'fish_set' | 'map_task' | 'daily' | 'weekly' | 'activity' | 'achievement';
  id: string;
  targetId?: string;
  updatedAt: number;
};

export type GrowthPlanView = {
  startedAt: number;
  checkins: Record<string, boolean>;
};

type GrowthGoalView = {
  type: TrackedGoalView['type'];
  id: string;
  targetId?: string;
  title: string;
  detail: string;
  progress: number;
  target: number;
  rewardText: string;
  priority: number;
};

type SettingsView = {
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  qualityMode: 'high' | 'low';
};

export type DailyTaskView = {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
};

export type FishCollectionView = Record<string, {
  catchCount: number;
  largestSize?: number;
  firstRewardClaimed: boolean;
}>;

export type FishCollectionMilestoneView = {
  id: string;
  title: string;
  progress: number;
  target: number;
  reward: number;
  claimed: boolean;
};

export type ActivityView = ActivityConfig & {
  unlocked: boolean;
  claimed: boolean;
  progress: number;
  targetValue: number;
  endsInText: string;
  abVariant?: string;
  chainProgressText?: string;
  finalChestReady?: boolean;
  exclusiveRewardText?: string;
};

export type ChallengeView = ChallengeConfig & {
  unlocked: boolean;
  bestStars: number;
  bestMetric: number;
  rewardClaimedStars: number;
};

export type CannonUnlockRequirementView = {
  label: string;
  detail: string;
  met: boolean;
};

export type CannonUnlockInfoView = {
  level: number;
  unlockCoins: number;
  canUnlock: boolean;
  primaryIssue?: string;
  requirements: CannonUnlockRequirementView[];
};

export type SeasonRewardView = {
  id: string;
  title: string;
  requiredPoints: number;
  reward: number;
  claimed: boolean;
  titleId: string;
};

type MainMenuOptions = {
  initialModule: MenuModule;
  themes: SceneThemeConfig[];
  fish: FishConfig[];
  cannonLevels: CannonLevelConfig[];
  cannonStars: Record<string, number>;
  cannonSkins: CannonSkinConfig[];
  ownedCannonSkins: string[];
  equippedCannonSkinId: string;
  cannonSkills: CannonSkillConfig[];
  unlockedSkills: string[];
  equippedSkillId: string;
  fishSets: FishSetConfig[];
  fishSetRewardsClaimed: Record<string, boolean>;
  selectedThemeId: string;
  selectedCannonLevel: number;
  ownedCannonLevel: number;
  maxSelectableCannonLevel: number;
  currentCoins: number;
  currentScore: number;
  getNextCannonUnlockInfo: () => CannonUnlockInfoView | null;
  firstBattleCompleted: boolean;
  dailyTasks: DailyTaskView[];
  weeklyTasks: DailyTaskView[];
  cannonMaterials: Record<string, number>;
  materialDrops: Record<string, number>;
  fishDisplayWall: string[];
  fishCollection: FishCollectionView;
  fishCollectionMilestones: FishCollectionMilestoneView[];
  rareSizeRecords: Record<string, RareSizeRecord>;
  rareSizeLeaderboard: RoomRareSizeLeaderboardEntry[];
  friendRareSizeLeaderboard: RoomRareSizeLeaderboardEntry[];
  challenges: ChallengeView[];
  mapMastery: MapMasterySaveData;
  bossReports: BossReportSaveData;
  specialComboRecords: SpecialComboSaveData;
  seenTips: Record<string, boolean>;
  cannonArchetypes: CannonArchetypeConfig[];
  unlockedCannonArchetypes: Record<string, boolean>;
  activeCannonArchetypeId: string;
  loadouts: Record<string, LoadoutSaveData>;
  activeLoadoutId: string;
  showcaseCabinet: ShowcaseCabinetSaveData;
  achievements: AchievementConfig[];
  achievementProgress: AchievementSaveData;
  activities: ActivityView[];
  economy: EconomyConfig;
  featureFlags: FeatureFlagsConfig;
  debugUiEnabled: boolean;
  seasonPoints: number;
  seasonRank: string;
  seasonRewards: SeasonRewardView[];
  trackedGoal?: TrackedGoalView;
  growthPlanState: GrowthPlanView;
  avatarId: string;
  titleId: string;
  roomId: string;
  serverUrl: string;
  configVersion: string;
  initialBgmVolume: number;
  initialSfxVolume: number;
  initialMuted: boolean;
  initialQualityMode: 'high' | 'low';
  showAccountGate: boolean;
  accountMode: AccountMode;
  accountUsername: string;
  onSelectTheme: (themeId: string) => void;
  onSelectCannonLevel: (level: number) => void;
  onUpgradeCannonLevel: () => string | void;
  onClaimDailyTask: (taskId: string) => void;
  onClaimWeeklyTask: (taskId: string) => string | void;
  onClaimFishReward: (fishId: string) => void;
  onSetFishDisplayWall: (fishId: string) => string | void;
  onClaimFishCollectionMilestone: (milestoneId: string) => void;
  onClaimFishSetReward: (setId: string) => string | void;
  onUpgradeCannonStar: (level: number) => string | void;
  onUnlockCannonSkin: (skinId: string) => string | void;
  onEquipCannonSkin: (skinId: string) => void;
  onUnlockCannonSkill: (skillId: string) => string | void;
  onEquipCannonSkill: (skillId: string) => void;
  onUnlockCannonArchetype: (archetypeId: string) => string | void;
  onEquipCannonArchetype: (archetypeId: string) => string | void;
  onSaveLoadout: (slotId: string) => string | void;
  onApplyLoadout: (slotId: string) => string | void;
  onClaimAchievement: (achievementId: string) => string | void;
  onUpdateShowcase: (featuredFishIds: string[], featuredAchievementIds: string[]) => string | void;
  onClaimActivity: (activityId: string) => string | void;
  onClaimSeasonReward: (rewardId: string) => string | void;
  onTrackGoal: (goal: TrackedGoalView) => string | void;
  onStartChallenge: (challengeId: string) => string | void;
  onTrackMenuEvent: (event: string, properties?: Record<string, unknown>) => void;
  onSettingsViewChanged: (settings: SettingsView) => void;
  onLogin: (username: string, password: string) => Promise<string | void>;
  onRegister: (username: string, password: string) => Promise<string | void>;
  onLogout: () => Promise<string | void>;
  onUseGuest: () => void;
  onQuickGuestStart: () => void;
  onStart: () => void;
};

@ccclass('MainMenuController')
export class MainMenuController extends Component {
  private options!: MainMenuOptions;
  private selectedThemeId = '';
  private selectedCannonLevel = 1;
  private activeModule: MenuModule = 'map';
  private fishPage = 0;
  private cannonPage = 0;
  private bgmVolume = 0.42;
  private sfxVolume = 0.86;
  private muted = false;
  private qualityMode: 'high' | 'low' = 'high';
  private readonly fishPreviewPromises = new Map<string, Promise<SpriteFrame | null>>();
  private readonly cannonPreviewPromises = new Map<number, Promise<SpriteFrame | null>>();
  private readonly scenePreviewPromises = new Map<string, Promise<SpriteFrame | null>>();
  private readonly decorativeFish: { node: Node; speed: number; direction: 1 | -1; baseY: number; amplitude: number; phase: number }[] = [];
  private readonly decorativeBubbles: { node: Node; speed: number; baseX: number; phase: number }[] = [];
  private readonly decorativeFloaters: { node: Node; baseY: number; amplitude: number; phase: number; speed: number }[] = [];
  private menuTime = 0;
  private contentNode!: Node;
  private contentTitleLabel!: Label;
  private statusLabel!: Label;
  private usernameInput: CustomTextInput | null = null;
  private passwordInput: CustomTextInput | null = null;

  setup(options: MainMenuOptions): void {
    this.options = options;
    this.selectedThemeId = options.selectedThemeId;
    this.usernameInput = null;
    this.passwordInput = null;
    this.selectedCannonLevel = options.selectedCannonLevel;
    this.activeModule = !options.debugUiEnabled && (options.initialModule === 'ops' || options.initialModule === 'economy' || options.initialModule === 'contentPreview') ? 'map' : options.initialModule;
    this.bgmVolume = options.initialBgmVolume;
    this.sfxVolume = options.initialSfxVolume;
    this.muted = options.initialMuted;
    this.qualityMode = options.initialQualityMode;
    this.node.removeAllChildren();
    this.decorativeFish.length = 0;
    this.decorativeBubbles.length = 0;
    this.decorativeFloaters.length = 0;
    this.menuTime = 0;
    const transform = this.node.getComponent(UITransform) ?? this.node.addComponent(UITransform);
    transform.setContentSize(1280, 720);
    this.drawBackground();
    this.createMenuAtmosphere();
    this.createTitle();
    this.createHeroCannonPreview();
    if (options.showAccountGate) {
      this.createAccountGatePage();
      return;
    }
    this.createModulePanel();
    this.createContentPanel();
    this.createStartButton();
    this.showModule(this.activeModule);
  }

  update(dt: number): void {
    this.menuTime += dt;
    for (const item of this.decorativeFish) {
      const position = item.node.position;
      const nextX = position.x + item.direction * item.speed * dt;
      const wrappedX = item.direction === 1 && nextX > 700 ? -700 : item.direction === -1 && nextX < -700 ? 700 : nextX;
      item.node.setPosition(wrappedX, item.baseY + Math.sin(this.menuTime * 1.5 + item.phase) * item.amplitude, 0);
    }
    for (const item of this.decorativeBubbles) {
      const position = item.node.position;
      const nextY = position.y + item.speed * dt;
      const wrappedY = nextY > 360 ? -360 : nextY;
      item.node.setPosition(item.baseX + Math.sin(this.menuTime * 1.2 + item.phase) * 16, wrappedY, 0);
    }
    for (const item of this.decorativeFloaters) {
      const position = item.node.position;
      item.node.setPosition(position.x, item.baseY + Math.sin(this.menuTime * item.speed + item.phase) * item.amplitude, 0);
    }
  }

  private drawBackground(): void {
    const graphics = this.node.getComponent(Graphics) ?? this.node.addComponent(Graphics);
    graphics.clear();
    graphics.fillColor = new Color(1, 15, 34, 255);
    graphics.rect(-640, -360, 1280, 720);
    graphics.fill();
    graphics.fillColor = new Color(4, 42, 76, 255);
    graphics.roundRect(-624, -344, 1248, 688, 52);
    graphics.fill();
    graphics.fillColor = new Color(22, 118, 150, 78);
    graphics.roundRect(-596, -316, 1192, 632, 46);
    graphics.fill();
    graphics.fillColor = new Color(124, 228, 255, 28);
    graphics.moveTo(-380, 344);
    graphics.lineTo(-130, 344);
    graphics.lineTo(-264, -316);
    graphics.lineTo(-536, -316);
    graphics.fill();
    graphics.fillColor = new Color(102, 214, 255, 24);
    graphics.moveTo(108, 344);
    graphics.lineTo(328, 344);
    graphics.lineTo(506, -316);
    graphics.lineTo(236, -316);
    graphics.fill();
    graphics.fillColor = new Color(10, 78, 96, 205);
    graphics.roundRect(-560, -302, 1120, 604, 38);
    graphics.fill();
    graphics.strokeColor = new Color(102, 232, 255, 210);
    graphics.lineWidth = 3;
    graphics.roundRect(-560, -302, 1120, 604, 38);
    graphics.stroke();
    this.drawMenuReef(graphics);
  }

  private drawMenuReef(graphics: Graphics): void {
    graphics.fillColor = new Color(4, 46, 58, 230);
    graphics.roundRect(-640, -360, 1280, 80, 36);
    graphics.fill();
    graphics.fillColor = new Color(28, 126, 106, 190);
    for (let index = 0; index < 9; index += 1) {
      const x = -570 + index * 142;
      const height = 38 + (index % 3) * 18;
      graphics.roundRect(x, -338, 22, height, 12);
      graphics.fill();
      graphics.roundRect(x + 18, -338, 14, height * 0.68, 9);
      graphics.fill();
    }
    graphics.fillColor = new Color(186, 88, 132, 150);
    graphics.circle(-474, -302, 34);
    graphics.circle(438, -310, 42);
    graphics.fill();
    graphics.fillColor = new Color(255, 186, 104, 120);
    graphics.circle(-418, -318, 20);
    graphics.circle(510, -318, 24);
    graphics.fill();
  }

  private createMenuAtmosphere(): void {
    const selectedTheme = this.options.themes.find((theme) => theme.id === this.selectedThemeId) ?? this.options.themes.find((theme) => theme.id === 'reef_day') ?? this.options.themes[0];
    const themeFish = selectedTheme ? ConfigService.getFishForTheme(selectedTheme.id) : this.options.fish;
    const showcaseFish = this.pickLobbyFish(themeFish.length > 0 ? themeFish : this.options.fish);
    const fishSpecs = [
      { x: -548, y: 204, speed: 28, direction: 1 as const, scale: 1.08, width: 86, height: 58 },
      { x: 520, y: 184, speed: 22, direction: -1 as const, scale: 0.92, width: 78, height: 50 },
      { x: -92, y: -286, speed: 18, direction: 1 as const, scale: 0.98, width: 82, height: 54 },
      { x: 610, y: -264, speed: 32, direction: -1 as const, scale: 0.78, width: 72, height: 46 },
      { x: -620, y: 224, speed: 24, direction: 1 as const, scale: 0.86, width: 74, height: 48 },
    ];
    fishSpecs.forEach((spec, index) => {
      const fish = showcaseFish[index % showcaseFish.length];
      const node = fish
        ? this.createDecorativeFishPreview(fish, `MenuFish_${index}`, spec.direction, spec.scale, spec.width, spec.height)
        : this.createFishSilhouette(`MenuFish_${index}`, new Color(76, 190, 220, 88), spec.direction, spec.scale);
      node.setPosition(spec.x, spec.y, 0);
      this.decorativeFish.push({ node, speed: spec.speed, direction: spec.direction, baseY: spec.y, amplitude: 10 + index * 3, phase: index * 1.7 });
    });

    for (let index = 0; index < 18; index += 1) {
      const node = this.createBubble(`MenuBubble_${index}`, 5 + (index % 4) * 2, 36 + (index % 5) * 12);
      const x = -590 + ((index * 73) % 1180);
      const y = -340 + ((index * 97) % 660);
      node.setPosition(x, y, 0);
      this.decorativeBubbles.push({ node, speed: 12 + (index % 5) * 7, baseX: x, phase: index * 0.9 });
    }
  }

  private createTitle(): void {
    const title = this.createLabel('捕鱼达人', 0, 266, 44, new Color(247, 252, 255, 255), 680, 66);
    title.horizontalAlign = HorizontalTextAlignment.CENTER;
    const subtitle = this.createLabel('海底电玩城 · 金币爆机 · 鱼潮 Boss 追击', 0, 226, 19, new Color(174, 236, 255, 255), 760, 34);
    subtitle.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createHeroCannonPreview(): void {
    const selected = this.options.cannonLevels.find((config) => config.level === this.selectedCannonLevel) ?? this.options.cannonLevels[0];
    const frameNode = new Node('HeroCannonFrame');
    frameNode.layer = this.node.layer;
    frameNode.setParent(this.node);
    frameNode.setPosition(-374, -58, 0);
    frameNode.addComponent(UITransform).setContentSize(318, 236);
    const graphics = frameNode.addComponent(Graphics);
    graphics.fillColor = new Color(4, 26, 48, 172);
    graphics.roundRect(-159, -118, 318, 236, 28);
    graphics.fill();
    graphics.fillColor = new Color(255, 202, 80, 30);
    graphics.circle(0, -10, 104);
    graphics.fill();
    graphics.fillColor = new Color(84, 226, 255, 28);
    graphics.circle(0, -12, 76);
    graphics.fill();
    graphics.strokeColor = new Color(255, 226, 128, 188);
    graphics.lineWidth = 3;
    graphics.circle(0, -12, 88);
    graphics.stroke();
    graphics.strokeColor = new Color(92, 232, 255, 175);
    graphics.lineWidth = 2;
    graphics.roundRect(-159, -118, 318, 236, 28);
    graphics.stroke();
    this.createLobbyHeroIllustration(frameNode);
    graphics.fillColor = new Color(8, 54, 82, 212);
    graphics.roundRect(-112, -94, 224, 34, 15);
    graphics.fill();
    const label = this.createLabel(`当前主炮台 · ${selected?.level ?? 1}x 火力`, 0, -80, 15, new Color(255, 232, 136, 255), 218, 24, frameNode);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    const hint = this.createLabel('升级倍数提升收益', 0, -104, 12, new Color(170, 238, 255, 255), 230, 18, frameNode);
    hint.horizontalAlign = HorizontalTextAlignment.CENTER;
    if (selected) {
      this.createCannonPreview(selected, 0, 8, 218, 146, frameNode);
    }
    this.decorativeFloaters.push({ node: frameNode, baseY: -58, amplitude: 6, phase: 0.4, speed: 1.35 });
  }

  private createLobbyHeroIllustration(parent: Node): void {
    const heroPath = ConfigService.getUI().lobbyHero;
    if (!heroPath) {
      return;
    }
    const holder = new Node('LobbyHeroIllustration');
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(0, 10, 0));
    holder.addComponent(UITransform).setContentSize(286, 174);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void ConfigService.loadSpriteFrame(heroPath).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
      }
    });
  }

  private createModulePanel(): void {
    const claimableRewards = this.getRewardCenterItems().filter((item) => item.ready).length;
    const modules: { id: MenuModule; title: string; hint: string }[] = [
      { id: 'map', title: '出海', hint: '推荐浅海，一键开始捕鱼' },
      { id: 'growthRoadmap', title: '成长', hint: '1/3/7 日路线与追踪目标' },
      { id: 'rewardCenter', title: claimableRewards > 0 ? `奖励 ${claimableRewards}` : '奖励', hint: '统一领取每日、活动、图鉴和成就奖励' },
      { id: 'fishbook', title: '收藏', hint: '鱼类图鉴、地图收藏和展示柜' },
      { id: 'season', title: '社交', hint: '房间积分、赛季奖励和玩家名片' },
    ];
    modules.forEach((item, index) => {
      this.createModuleButton(item.id, titleWithIcon(index, item.title), item.hint, -300 + index * 150, 202);
    });
    if (this.options.debugUiEnabled) {
      const debugModules: { id: MenuModule; title: string; hint: string }[] = [
        { id: 'settings', title: '设置', hint: '调整音乐、音效和画质' },
        { id: 'ops', title: '运营数据', hint: '调试活动验证、漏斗指标和灰度开关' },
        { id: 'economy', title: '经济表', hint: '调试基础经济和破产风险' },
      ];
      if (this.options.featureFlags.contentPreview) {
        debugModules.push({ id: 'contentPreview', title: '内容预览', hint: '调试鱼、炮台、挑战、Boss、地图和活动配置' });
      }
      debugModules.forEach((item, index) => {
        this.createModuleButton(item.id, item.title, item.hint, 360 + index * 78, -306);
      });
    }

    function titleWithIcon(index: number, title: string): string {
      const icons = ['出海', '成长', '奖励', '收藏', '社交'];
      return icons[index] ?? title;
    }
  }

  private createContentPanel(): void {
    this.createPanel('', 276, 0, 568, 350);
    this.contentTitleLabel = this.createLabel('', 276, 138, 30, new Color(244, 252, 255, 255), 520, 42);
    this.contentTitleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;

    this.contentNode = new Node('ContentRoot');
    this.contentNode.layer = this.node.layer;
    this.contentNode.setParent(this.node);
    this.contentNode.setPosition(276, -6, 0);
    this.contentNode.addComponent(UITransform).setContentSize(520, 244);

    this.statusLabel = this.createLabel('', 276, -206, 15, new Color(255, 226, 142, 255), 520, 32);
    this.statusLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private createStartButton(): void {
    const selected = this.options.themes.find((theme) => theme.id === this.selectedThemeId) ?? this.options.themes.find((theme) => theme.id === 'reef_day') ?? this.options.themes[0];
    const goal = this.getGrowthGoals()[0];
    const context = selected
      ? `${selected.name} · 推荐 ${selected.recommendedCannonLevel ?? 1}x · ${goal ? `今日目标 ${Math.min(goal.progress, goal.target)}/${goal.target}` : '今日目标 0/3'}`
      : '珊瑚浅海 · 推荐 1x · 今日目标 0/3';
    const hint = this.createLabel(context, -304, -158, 16, new Color(255, 238, 156, 255), 390, 28);
    hint.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.createActionButton(this.options.accountMode === 'guest' ? '游客快速开始' : '开始捕鱼', -304, -212, 330, 78, new Color(255, 184, 58, 245), () => this.options.onStart());
  }

  private showModule(module: MenuModule): void {
    if (!this.options.debugUiEnabled && (module === 'ops' || module === 'economy' || module === 'contentPreview')) {
      module = 'map';
    }
    this.activeModule = module;
    this.contentNode.removeAllChildren();
    switch (module) {
      case 'map':
        this.showMapPanel();
        break;
      case 'challenge':
        this.showChallengePanel();
        break;
      case 'mapCollection':
        this.showMapCollectionPanel();
        break;
      case 'fishbook':
        this.showFishBookPanel();
        break;
      case 'leaderboard':
        this.showLeaderboardPanel();
        break;
      case 'shop':
        this.showShopPanel();
        break;
      case 'loadout':
        this.showLoadoutPanel();
        break;
      case 'showcase':
        this.showShowcasePanel();
        break;
      case 'growthRoadmap':
        this.showGrowthRoadmapPanel();
        break;
      case 'rewardCenter':
        this.showRewardCenterPanel();
        break;
      case 'contentPreview':
        this.showContentPreviewPanel();
        break;
      case 'tasks':
        this.showTasksPanel();
        break;
      case 'events':
        this.showEventsPanel();
        break;
      case 'season':
        this.showSeasonPanel();
        break;
      case 'ops':
        this.showOpsPanel();
        break;
      case 'economy':
        this.showEconomyPanel();
        break;
      case 'settings':
        this.showSettingsPanel();
        break;
      default:
        break;
    }
  }

  private createAccountGatePage(): void {
    const panelX = 248;
    const panelY = -54;
    this.createPanel('', panelX, panelY, 560, 388);
    this.contentTitleLabel = this.createLabel('马上出海捕鱼', panelX, 120, 32, new Color(244, 252, 255, 255), 488, 44);
    this.contentTitleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;

    this.contentNode = new Node('AccountGateRoot');
    this.contentNode.layer = this.node.layer;
    this.contentNode.setParent(this.node);
    this.contentNode.setPosition(panelX, -42, 0);
    this.contentNode.addComponent(UITransform).setContentSize(488, 278);

    const quickHint = this.createLabel('推荐新手：游客快速开始 · 默认浅海 · 低消耗炮台', 0, 70, 16, new Color(176, 238, 255, 255), 450, 28, this.contentNode);
    quickHint.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.createActionButton('游客快速开始', 0, 16, 344, 58, new Color(255, 184, 72, 238), () => {
      this.options.onQuickGuestStart();
    }, this.contentNode);

    this.usernameInput = this.createInput('用户名', '请输入用户名', -28, -58, 300, 34, false);
    this.passwordInput = this.createInput('密码', '请输入密码', -28, -102, 300, 34, true);
    this.createActionButton('登录', -126, -146, 104, 34, new Color(34, 156, 206, 225), () => {
      void this.runAccountAction(() => this.options.onLogin(this.usernameInput?.getValue() ?? '', this.passwordInput?.getValue() ?? ''));
    }, this.contentNode);
    this.createActionButton('注册', 0, -146, 104, 34, new Color(255, 172, 76, 225), () => {
      void this.runAccountAction(() => this.options.onRegister(this.usernameInput?.getValue() ?? '', this.passwordInput?.getValue() ?? ''));
    }, this.contentNode);
    this.createActionButton('进大厅', 126, -146, 104, 34, new Color(34, 126, 174, 225), () => {
      this.options.onUseGuest();
    }, this.contentNode);

    this.statusLabel = this.createLabel('也可以登录账号同步存档。', 0, -188, 14, new Color(255, 226, 142, 255), 458, 26, this.contentNode);
    this.statusLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private showMapPanel(): void {
    this.contentTitleLabel.string = '出海大厅';
    this.refreshMapCards();
  }

  private refreshMapCards(): void {
    this.contentNode.removeAllChildren();
    const themes = this.options.themes;
    const selected = themes.find((theme) => theme.id === this.selectedThemeId) ?? themes.find((theme) => theme.id === 'reef_day') ?? themes[0];
    const reward = this.getRewardCenterItems().find((item) => item.ready) ?? this.getRewardCenterItems()[0];
    const goal = this.getGrowthGoals()[0];
    if (selected) {
      this.createHomeRecommendationCard('今日推荐海域', `${selected.name} · ${selected.tag ?? '新手低风险'}`, `推荐 ${selected.recommendedCannonLevel ?? 1}x · ${this.formatThemeSummary(selected, true)}`, -52, 70, new Color(255, 184, 58, 238), () => this.options.onStart(), (node) => {
        this.createMapThumbnail(selected, -184, 0, 86, 56, false, node);
      });
    }
    this.createHomeRecommendationCard(reward?.ready ? '可领取奖励' : '奖励中心', reward?.title ?? '每日金币', reward?.detail ?? '完成目标可领取金币', -52, -8, reward?.ready ? new Color(255, 132, 72, 236) : new Color(34, 156, 206, 222), () => {
      this.showRewardCenterPanel();
    });
    this.createHomeRecommendationCard('成长目标', goal ? goal.title : '完成第一局', goal ? `${Math.min(goal.progress, goal.target)}/${goal.target} · ${goal.rewardText}` : '开火捕鱼 0/5 · 新手金币', -52, -86, new Color(34, 156, 206, 222), () => {
      this.showGrowthRoadmapPanel();
    });
    themes.filter((theme) => this.options.currentScore >= (theme.unlockScore ?? 0)).slice(0, 3).forEach((theme, index) => {
      this.createActionButton(theme.id === this.selectedThemeId ? `${this.formatCompactThemeName(theme)} ✓` : this.formatCompactThemeName(theme), -96 + index * 96, -132, 88, 28, theme.id === this.selectedThemeId ? new Color(255, 184, 58, 225) : new Color(34, 126, 174, 205), () => {
        this.selectedThemeId = theme.id;
        this.options.onSelectTheme(theme.id);
        this.refreshMapCards();
      }, this.contentNode);
    });
    this.statusLabel.string = selected ? this.formatMapDetail(selected) : '请选择海域';
  }

  private createHomeRecommendationCard(title: string, headline: string, detail: string, x: number, y: number, accent: Color, onClick: () => void, decorate?: (node: Node) => void): void {
    const node = this.createCardNode(`HomeCard_${title}`, x, y, 438, 68, accent.r > 200, this.contentNode);
    const graphics = node.getComponent(Graphics);
    if (graphics) {
      graphics.fillColor = new Color(accent.r, accent.g, accent.b, 34);
      graphics.roundRect(-211, -25, 422, 50, 12);
      graphics.fill();
      graphics.fillColor = accent;
      graphics.roundRect(138, -20, 72, 40, 14);
      graphics.fill();
    }
    decorate?.(node);
    const textLeft = decorate ? -132 : -198;
    const titleWidth = decorate ? 168 : 176;
    const bodyWidth = decorate ? 250 : 300;
    this.createLeftLabel(title, textLeft, 18, 14, new Color(255, 232, 128, 255), titleWidth, 20, node);
    this.createLeftLabel(headline, textLeft, -2, 18, new Color(244, 252, 255, 255), bodyWidth, 26, node);
    this.createLeftLabel(detail, textLeft, -24, 13, new Color(176, 238, 255, 255), bodyWidth, 20, node);
    const action = this.createLabel(accent.r > 200 ? '开始' : '查看', 174, 0, 16, new Color(255, 252, 232, 255), 62, 26, node);
    action.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.attachButton(node, onClick);
  }

  private createTodayRecommendationPanel(): void {
    const selected = this.options.themes.find((theme) => theme.id === this.selectedThemeId) ?? this.options.themes.find((theme) => theme.id === 'reef_day') ?? this.options.themes[0];
    const goal = this.getGrowthGoals()[0];
    const reward = this.getRewardCenterItems().find((item) => item.ready) ?? this.getRewardCenterItems()[0];
    const node = this.createCardNode('TodayRecommendation', 0, -108, 520, 58, false, this.contentNode);
    this.createLeftLabel('今日推荐', -238, 16, 16, new Color(255, 232, 128, 255), 110, 24, node);
    this.createLeftLabel(`海域 ${selected?.name ?? '浅海'} · ${selected?.tag ?? '推荐新手'}`, -122, 16, 13, new Color(214, 246, 255, 255), 180, 20, node);
    this.createLeftLabel(goal ? `目标 ${goal.title} ${Math.min(goal.progress, goal.target)}/${goal.target}` : '目标 开火练手 0/5', -122, -10, 13, new Color(176, 238, 255, 255), 230, 20, node);
    this.createActionButton(reward?.ready ? '领奖' : '奖励', 204, 0, 82, 30, reward?.ready ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 190), () => {
      this.showRewardCenterPanel();
    }, node);
  }

  private showChallengePanel(): void {
    this.contentTitleLabel.string = '高手挑战';
    this.contentNode.removeAllChildren();
    const challenges = this.options.challenges;
    challenges.slice(0, 3).forEach((challenge, index) => {
      this.createChallengeCard(challenge, 0, 62 - index * 78, 500, 68);
    });
    const openCount = challenges.filter((challenge) => challenge.unlocked).length;
    const best = challenges.reduce((value, challenge) => Math.max(value, challenge.bestStars), 0);
    this.statusLabel.string = openCount > 0 ? `挑战：已开放 ${openCount} 个，最高 ${best} 星。` : '挑战：提升积分后解锁高手目标。';
  }

  private showMapCollectionPanel(): void {
    this.contentTitleLabel.string = '地图收藏';
    this.contentNode.removeAllChildren();
    this.options.themes.slice(0, 3).forEach((theme, index) => {
      const mastery = this.options.mapMastery[theme.id];
      const ecosystem = ConfigService.getMapEcosystem(theme.id);
      const eventCount = Object.values(mastery?.weatherEvents ?? {}).reduce((sum, count) => sum + count, 0);
      const zoneCount = Object.values(mastery?.zones ?? {}).reduce((sum, count) => sum + count, 0);
      const taskDone = ecosystem?.tasks.filter((task) => (mastery?.tasks[task.id] ?? 0) >= task.target).length ?? 0;
      const node = this.createCardNode(`MapCollection_${theme.id}`, 0, 62 - index * 78, 500, 68, false, this.contentNode);
      this.createLeftLabel(`${theme.name} Lv.${mastery?.level ?? 1}`, -190, 18, 16, new Color(244, 252, 255, 255), 190, 22, node);
      this.createLeftLabel(`XP ${mastery?.xp ?? 0} · 事件 ${eventCount} · 区域 ${zoneCount}`, -190, -4, 12, new Color(168, 230, 255, 255), 260, 18, node);
      this.createLeftLabel(`任务 ${taskDone}/${ecosystem?.tasks.length ?? 0} · Boss ${mastery?.bossDefeats ?? 0} · 最大 ${mastery?.maxFishSize ?? 0}cm`, -190, -24, 12, new Color(255, 226, 142, 255), 320, 18, node);
      this.attachButton(node, () => {
        this.statusLabel.string = ecosystem ? `${theme.name}：${ecosystem.weatherEvents[0]?.label ?? '生态稳定'}，${ecosystem.tasks[0]?.title ?? '暂无专属任务'}。` : `${theme.name} 暂无生态配置。`;
      });
    });
    this.statusLabel.string = '地图收藏：展示熟练度、生态参与、任务、Boss 和最大鱼王。';
  }

  private showFishBookPanel(): void {
    this.contentTitleLabel.string = '鱼类图鉴';
    this.contentNode.removeAllChildren();
    const pageSize = 4;
    const fish = this.options.fish;
    const maxPage = Math.max(0, Math.ceil(fish.length / pageSize) - 1);
    this.fishPage = Math.max(0, Math.min(maxPage, this.fishPage));
    this.createFishCollectionMilestoneRow();
    this.createFishSetRewardRow();
    this.createFishDisplayWallRow();
    const pageFish = fish.slice(this.fishPage * pageSize, this.fishPage * pageSize + pageSize);
    pageFish.forEach((item, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      this.createFishCard(item, -138 + col * 276, 22 - row * 72, 256, 60);
    });
    if (maxPage > 0) {
      this.createActionButton('上一页', 82, -124, 116, 30, new Color(34, 126, 174, 225), () => {
        this.fishPage = Math.max(0, this.fishPage - 1);
        this.showFishBookPanel();
      }, this.contentNode);
      this.createActionButton('下一页', 218, -124, 116, 30, new Color(34, 126, 174, 225), () => {
        this.fishPage = Math.min(maxPage, this.fishPage + 1);
        this.showFishBookPanel();
      }, this.contentNode);
      const page = this.createLabel(`${this.fishPage + 1}/${maxPage + 1}`, -214, -124, 16, new Color(220, 244, 255, 255), 110, 26, this.contentNode);
      page.horizontalAlign = HorizontalTextAlignment.CENTER;
    }
    const claimable = fish.filter((item) => {
      const entry = this.options.fishCollection[item.id];
      return entry && entry.catchCount > 0 && !entry.firstRewardClaimed;
    }).length;
    const milestoneClaimable = this.options.fishCollectionMilestones.filter((item) => !item.claimed && item.progress >= item.target).length;
    const setClaimable = this.options.fishSets.filter((set) => !this.options.fishSetRewardsClaimed[set.id] && this.getFishSetProgress(set) >= set.fishIds.length).length;
    const totalClaimable = claimable + milestoneClaimable + setClaimable;
    this.statusLabel.string = totalClaimable > 0 ? `图鉴：有 ${totalClaimable} 个奖励可领取。` : '图鉴：点击鱼类查看星级、套装、尺寸记录和奖励。';
  }

  private createFishCollectionMilestoneRow(): void {
    const milestone = this.options.fishCollectionMilestones.find((item) => !item.claimed) ?? this.options.fishCollectionMilestones[this.options.fishCollectionMilestones.length - 1];
    if (!milestone) {
      return;
    }
    const done = milestone.progress >= milestone.target;
    this.createLeftLabel(`阶段奖励：${milestone.title}`, -232, 116, 15, done && !milestone.claimed ? new Color(255, 232, 128, 255) : new Color(214, 246, 255, 255), 260, 22, this.contentNode);
    const progress = this.createLabel(`${Math.min(milestone.progress, milestone.target)}/${milestone.target} · +${milestone.reward}`, 54, 116, 14, new Color(176, 238, 255, 255), 150, 20, this.contentNode);
    progress.horizontalAlign = HorizontalTextAlignment.CENTER;
    const state = milestone.claimed ? '已领' : done ? '领取' : '收集中';
    this.createActionButton(state, 220, 116, 88, 28, milestone.claimed ? new Color(66, 86, 104, 210) : done ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
      if (!milestone.claimed && done) {
        this.options.onClaimFishCollectionMilestone(milestone.id);
      }
    }, this.contentNode);
  }

  private createFishDisplayWallRow(): void {
    const names = this.options.fishDisplayWall
      .map((fishId) => this.options.fish.find((fish) => fish.id === fishId)?.name)
      .filter((name): name is string => Boolean(name));
    const text = names.length > 0 ? names.join(' · ') : '点击已捕获鱼加入展示墙';
    this.createLeftLabel(`展示墙：${text}`, -232, 62, 13, new Color(255, 226, 142, 255), 470, 20, this.contentNode);
  }

  private createFishSetRewardRow(): void {
    const set = this.options.fishSets.find((item) => !this.options.fishSetRewardsClaimed[item.id]) ?? this.options.fishSets[0];
    if (!set) {
      return;
    }
    const progressValue = this.getFishSetProgress(set);
    const done = progressValue >= set.fishIds.length;
    const claimed = this.options.fishSetRewardsClaimed[set.id] === true;
    this.createLeftLabel(`套装：${set.title}`, -232, 88, 14, done && !claimed ? new Color(255, 232, 128, 255) : new Color(176, 226, 238, 255), 260, 20, this.contentNode);
    const progress = this.createLabel(`${progressValue}/${set.fishIds.length} · +${set.reward}`, 54, 88, 13, new Color(159, 232, 255, 255), 150, 19, this.contentNode);
    progress.horizontalAlign = HorizontalTextAlignment.CENTER;
    const state = claimed ? '已领' : done ? '领取' : '收集中';
    this.createActionButton(state, 220, 88, 88, 26, claimed ? new Color(66, 86, 104, 210) : done ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
      const message = this.options.onClaimFishSetReward(set.id);
      this.showFishBookPanel();
      if (message) {
        this.statusLabel.string = message;
      }
    }, this.contentNode);
  }

  private showLeaderboardPanel(): void {
    this.contentTitleLabel.string = '稀有尺寸排行榜';
    this.contentNode.removeAllChildren();
    const todayKey = this.formatDateKey(Date.now());
    const records = Object.values(this.options.rareSizeRecords)
      .map((record) => ({ record, fish: this.options.fish.find((item) => item.id === record.fishId) }))
      .filter((entry): entry is { record: RareSizeRecord; fish: FishConfig } => Boolean(entry.fish))
      .sort((left, right) => right.record.size - left.record.size);
    const todayRecords = records.filter((entry) => this.formatDateKey(entry.record.caughtAt) === todayKey);
    const topRecords = records.slice(0, 4);
    const roomRecords = this.options.rareSizeLeaderboard.slice(0, 2);
    const friendRecords = this.options.friendRareSizeLeaderboard.slice(0, 3);
    this.createLeftLabel(`今日 ${todayRecords.length} · 本地 ${records.length} · 好友 ${friendRecords.length} · 房间 ${roomRecords.length}`, -210, 112, 16, new Color(255, 232, 128, 255), 500, 24, this.contentNode);
    topRecords.forEach((entry, index) => {
      const y = 76 - index * 30;
      const rankColor = index === 0 ? new Color(255, 222, 112, 255) : new Color(214, 246, 255, 255);
      this.createLeftLabel(`#${index + 1}`, -212, y, 15, rankColor, 42, 22, this.contentNode);
      this.createLeftLabel(entry.fish.name, -166, y, 15, rankColor, 130, 22, this.contentNode);
      this.createLabel(`${entry.record.size.toFixed(1)}cm`, -28, y, 15, new Color(255, 226, 142, 255), 92, 22, this.contentNode).horizontalAlign = HorizontalTextAlignment.CENTER;
      this.createLabel(this.formatDateKey(entry.record.caughtAt), 78, y, 13, new Color(159, 232, 255, 255), 120, 20, this.contentNode).horizontalAlign = HorizontalTextAlignment.CENTER;
      this.createRightLabel(this.getLeaderboardCompareText(entry.record.size, entry.fish.radius), 262, y, 13, new Color(176, 238, 255, 255), 116, 20, this.contentNode);
    });
    if (topRecords.length === 0) {
      this.createLeftLabel('捕获精英、传奇、大型鱼或 Boss 后会记录最大尺寸。', -210, 20, 16, new Color(176, 238, 255, 255), 460, 28, this.contentNode);
    }
    friendRecords.forEach((entry, index) => {
      const y = -54 - index * 22;
      const fishName = this.options.fish.find((fish) => fish.id === entry.fishId)?.name ?? entry.fishId;
      this.createLeftLabel(`好友#${index + 1} ${entry.name}`, -210, y, 13, new Color(255, 226, 142, 255), 160, 20, this.contentNode);
      this.createLeftLabel(`${fishName} ${entry.size.toFixed(1)}cm`, -40, y, 13, new Color(176, 238, 255, 255), 220, 20, this.contentNode);
      this.createRightLabel(this.formatDateKey(entry.caughtAt), 252, y, 12, new Color(159, 232, 255, 255), 110, 18, this.contentNode);
    });
    roomRecords.forEach((entry, index) => {
      const y = -122 - index * 22;
      const fishName = this.options.fish.find((fish) => fish.id === entry.fishId)?.name ?? entry.fishId;
      this.createLeftLabel(`房间#${index + 1} ${entry.name}`, -210, y, 13, new Color(190, 238, 255, 255), 160, 20, this.contentNode);
      this.createLeftLabel(`${fishName} ${entry.size.toFixed(1)}cm`, -40, y, 13, new Color(176, 238, 255, 255), 220, 20, this.contentNode);
      this.createRightLabel(this.formatDateKey(entry.caughtAt), 252, y, 12, new Color(159, 232, 255, 255), 110, 18, this.contentNode);
    });
    this.statusLabel.string = friendRecords.length > 0
      ? `好友尺寸榜已同步：${friendRecords[0].name} 的 ${this.options.fish.find((fish) => fish.id === friendRecords[0].fishId)?.name ?? friendRecords[0].fishId} ${friendRecords[0].size.toFixed(1)}cm。`
      : roomRecords.length > 0
        ? `房间尺寸榜已同步：${roomRecords[0].name} 的 ${this.options.fish.find((fish) => fish.id === roomRecords[0].fishId)?.name ?? roomRecords[0].fishId} ${roomRecords[0].size.toFixed(1)}cm。`
        : todayRecords.length > 0 ? `今日最大尺寸：${todayRecords[0].fish.name} ${todayRecords[0].record.size.toFixed(1)}cm。` : '尺寸榜：先去深海捕获稀有大鱼刷新今日纪录。';
  }

  private showShopPanel(): void {
    this.contentTitleLabel.string = '炮台成长';
    this.contentNode.removeAllChildren();
    const pageSize = 4;
    const cannonLevels = this.options.cannonLevels;
    const maxLevel = cannonLevels[cannonLevels.length - 1]?.level ?? this.options.ownedCannonLevel;
    const nextUnlockInfo = this.options.getNextCannonUnlockInfo();
    const nextLevel = nextUnlockInfo
      ? cannonLevels.find((config) => config.level === nextUnlockInfo.level) ?? null
      : null;
    const starCount = this.options.cannonStars[String(this.selectedCannonLevel)] ?? 0;
    const skinName = this.options.cannonSkins.find((skin) => skin.id === this.options.equippedCannonSkinId)?.name ?? '默认外观';
    const skillName = this.options.cannonSkills.find((skill) => skill.id === this.options.equippedSkillId)?.name ?? '未装备技能';
    this.createLeftLabel(`永久 ${this.options.ownedCannonLevel}x · ${this.selectedCannonLevel}x ${'★'.repeat(starCount)} · 金币 ${this.options.currentCoins}`, -206, 116, 16, new Color(255, 232, 136, 255), 350, 26, this.contentNode);
    this.createLeftLabel(`${skinName} · ${skillName}`, -206, 94, 13, new Color(176, 238, 255, 255), 350, 20, this.contentNode);
    this.createActionButton(nextLevel ? `升级到 ${nextLevel.level}x` : '已满级', 226, 112, 116, 32, nextUnlockInfo?.canUnlock ? new Color(255, 172, 76, 225) : nextLevel ? new Color(160, 112, 72, 225) : new Color(66, 86, 104, 210), () => {
      const message = this.options.onUpgradeCannonLevel();
      if (typeof message === 'string' && message.startsWith('升级成功') && nextUnlockInfo) {
        this.options.ownedCannonLevel = nextUnlockInfo.level;
        this.options.currentCoins = Math.max(0, this.options.currentCoins - nextUnlockInfo.unlockCoins);
        this.options.selectedCannonLevel = nextUnlockInfo.level;
        this.selectedCannonLevel = nextUnlockInfo.level;
      }
      this.showShopPanel();
      if (message) {
        this.statusLabel.string = message;
      }
    }, this.contentNode);

    const maxPage = Math.max(0, Math.ceil(cannonLevels.length / pageSize) - 1);
    this.cannonPage = Math.max(0, Math.min(maxPage, this.cannonPage));
    const pageLevels = cannonLevels.slice(this.cannonPage * pageSize, this.cannonPage * pageSize + pageSize);
    pageLevels.forEach((config, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      this.createCannonCard(config, -138 + col * 276, 26 - row * 70, 256, 60);
    });
    this.createCannonGrowthRows();
    if (maxPage > 0) {
      this.createActionButton('上一页', 82, -150, 116, 30, new Color(34, 126, 174, 225), () => {
        this.cannonPage = Math.max(0, this.cannonPage - 1);
        this.showShopPanel();
      }, this.contentNode);
      this.createActionButton('下一页', 218, -150, 116, 30, new Color(34, 126, 174, 225), () => {
        this.cannonPage = Math.min(maxPage, this.cannonPage + 1);
        this.showShopPanel();
      }, this.contentNode);
      const page = this.createLabel(`${this.cannonPage + 1}/${maxPage + 1}`, -214, -150, 16, new Color(220, 244, 255, 255), 110, 26, this.contentNode);
      page.horizontalAlign = HorizontalTextAlignment.CENTER;
    }
    const selected = this.options.cannonLevels.find((config) => config.level === this.selectedCannonLevel);
    const lockedHint = this.options.maxSelectableCannonLevel < this.options.ownedCannonLevel
      ? `\n新手局暂开放到 ${this.options.maxSelectableCannonLevel}x。`
      : '';
    const requirementHint = nextUnlockInfo
      ? nextUnlockInfo.requirements.map((requirement) => `${requirement.label} ${requirement.detail}${requirement.met ? ' ✓' : ' ✕'}`).join('\n')
      : `已达到最高 ${maxLevel}x。`;
    this.statusLabel.string = selected
      ? `${selected.level}x 炮台已选 · 升级解锁更高倍率。${lockedHint}\n${requirementHint}`
      : `商城：升级炮台并选择本局倍率。${lockedHint}\n${requirementHint}`;
  }

  private createCannonGrowthRows(): void {
    const selected = this.options.cannonLevels.find((config) => config.level === this.selectedCannonLevel) ?? this.options.cannonLevels[0];
    if (!selected) {
      return;
    }
    const currentStars = this.options.cannonStars[String(selected.level)] ?? 0;
    this.createLeftLabel(`升星：${selected.level}x ${'★'.repeat(currentStars)}${'☆'.repeat(Math.max(0, 5 - currentStars))}`, -206, -88, 13, new Color(255, 226, 142, 255), 142, 20, this.contentNode);
    this.createActionButton('升星', -18, -88, 64, 25, new Color(255, 172, 76, 225), () => {
      const message = this.options.onUpgradeCannonStar(selected.level);
      this.showShopPanel();
      if (message) {
        this.statusLabel.string = message;
      }
    }, this.contentNode);

    const nextSkin = this.options.cannonSkins.find((skin) => !this.options.ownedCannonSkins.includes(skin.id) && skin.requiredLevel <= this.options.ownedCannonLevel)
      ?? this.options.cannonSkins.find((skin) => this.options.ownedCannonSkins.includes(skin.id) && skin.id !== this.options.equippedCannonSkinId);
    const skinText = nextSkin ? `${nextSkin.name} · ${this.options.ownedCannonSkins.includes(nextSkin.id) ? '可装备' : `${nextSkin.unlockCost}金币`}` : '皮肤已就绪';
    this.createLeftLabel(`皮肤：${skinText}`, 34, -88, 13, new Color(176, 238, 255, 255), 178, 20, this.contentNode);
    this.createActionButton(nextSkin && this.options.ownedCannonSkins.includes(nextSkin.id) ? '装备' : '解锁', 256, -88, 64, 25, new Color(34, 126, 174, 225), () => {
      if (!nextSkin) {
        this.statusLabel.string = '没有可操作的炮台皮肤。';
        return;
      }
      if (this.options.ownedCannonSkins.includes(nextSkin.id)) {
        this.options.onEquipCannonSkin(nextSkin.id);
        this.statusLabel.string = `已装备皮肤：${nextSkin.name}`;
      } else {
        const message = this.options.onUnlockCannonSkin(nextSkin.id);
        if (message) {
          this.statusLabel.string = message;
        }
      }
      this.showShopPanel();
    }, this.contentNode);

    const nextSkill = this.options.cannonSkills.find((skill) => !this.options.unlockedSkills.includes(skill.id) && skill.requiredLevel <= this.options.ownedCannonLevel)
      ?? this.options.cannonSkills.find((skill) => this.options.unlockedSkills.includes(skill.id) && skill.id !== this.options.equippedSkillId);
    const skillText = nextSkill ? `${nextSkill.name} · ${this.options.unlockedSkills.includes(nextSkill.id) ? '可装备' : `${nextSkill.unlockCost}金币`}` : '技能已就绪';
    this.createLeftLabel(`技能：${skillText}`, -206, -114, 13, new Color(176, 238, 255, 255), 300, 20, this.contentNode);
    this.createActionButton(nextSkill && this.options.unlockedSkills.includes(nextSkill.id) ? '装备' : '解锁', 148, -114, 72, 25, new Color(34, 126, 174, 225), () => {
      if (!nextSkill) {
        this.statusLabel.string = '没有可操作的主动技能。';
        return;
      }
      if (this.options.unlockedSkills.includes(nextSkill.id)) {
        this.options.onEquipCannonSkill(nextSkill.id);
        this.statusLabel.string = `已装备技能：${nextSkill.name}`;
      } else {
        const message = this.options.onUnlockCannonSkill(nextSkill.id);
        if (message) {
          this.statusLabel.string = message;
        }
      }
      this.showShopPanel();
    }, this.contentNode);
  }

  private showLoadoutPanel(): void {
    this.contentTitleLabel.string = '流派配置';
    this.contentNode.removeAllChildren();
    const active = this.options.cannonArchetypes.find((item) => item.id === this.options.activeCannonArchetypeId) ?? this.options.cannonArchetypes[0];
    const activeName = active?.name ?? '均衡核心';
    this.createLeftLabel(`当前：${this.selectedCannonLevel}x · ${this.options.equippedCannonSkinId} · ${this.options.equippedSkillId || '无技能'} · ${activeName}`, -210, 112, 15, new Color(255, 232, 128, 255), 500, 22, this.contentNode);
    this.options.cannonArchetypes.slice(0, 3).forEach((archetype, index) => {
      const unlocked = this.options.unlockedCannonArchetypes[archetype.id] === true;
      const selected = archetype.id === this.options.activeCannonArchetypeId;
      const y = 76 - index * 44;
      this.createLeftLabel(`${selected ? '◆ ' : ''}${archetype.name} Lv.${archetype.requiredLevel}`, -210, y + 10, 14, selected ? new Color(255, 232, 128, 255) : new Color(214, 246, 255, 255), 210, 20, this.contentNode);
      const recommended = archetype.recommendedThemeIds.map((themeId) => this.options.themes.find((theme) => theme.id === themeId)?.name ?? themeId).join('/');
      this.createLeftLabel(`伤害x${archetype.damageMultiplier} 冷却x${archetype.cooldownMultiplier} 网x${archetype.netRadiusMultiplier} · ${recommended}`, -210, y - 10, 12, new Color(176, 238, 255, 255), 360, 18, this.contentNode);
      this.createActionButton(selected ? '已装备' : unlocked ? '装备' : `${archetype.unlockCost}`, 224, y, 86, 28, selected ? new Color(66, 86, 104, 210) : unlocked ? new Color(34, 156, 206, 225) : new Color(255, 172, 76, 225), () => {
        const message = unlocked ? this.options.onEquipCannonArchetype(archetype.id) : this.options.onUnlockCannonArchetype(archetype.id);
        this.showLoadoutPanel();
        this.statusLabel.string = message || `${archetype.name} 已更新。`;
      }, this.contentNode);
      if (archetype.trialChallengeId) {
        this.createActionButton('试炼', 316, y, 68, 28, new Color(34, 126, 174, 210), () => {
          const message = this.options.onStartChallenge(archetype.trialChallengeId!);
          if (message) {
            this.statusLabel.string = message;
          }
        }, this.contentNode);
      }
    });
    ['slot_1', 'slot_2'].forEach((slotId, index) => {
      const loadout = this.options.loadouts[slotId];
      const y = -66 - index * 34;
      this.createLeftLabel(`${slotId === this.options.activeLoadoutId ? '◆ ' : ''}${slotId}：${loadout?.cannonLevel ?? 1}x · ${loadout?.skinId ?? 'reef_guardian'} · ${loadout?.archetypeId ?? 'balanced_core'}`, -210, y, 13, new Color(255, 226, 142, 255), 330, 20, this.contentNode);
      this.createActionButton('保存', 150, y, 72, 26, new Color(34, 156, 206, 220), () => {
        const message = this.options.onSaveLoadout(slotId);
        this.showLoadoutPanel();
        this.statusLabel.string = message || `${slotId} 已保存。`;
      }, this.contentNode);
      this.createActionButton('切换', 234, y, 72, 26, new Color(255, 172, 76, 220), () => {
        const message = this.options.onApplyLoadout(slotId);
        this.showLoadoutPanel();
        this.statusLabel.string = message || `${slotId} 已切换。`;
      }, this.contentNode);
    });
    this.statusLabel.string = active ? `${active.name}：${active.description}` : '流派配置：解锁流派并保存 2 套常用配置。';
  }

  private showShowcasePanel(): void {
    this.contentTitleLabel.string = '展示柜与成就';
    this.contentNode.removeAllChildren();
    const topFish = Object.values(this.options.rareSizeRecords).sort((a, b) => b.size - a.size)[0];
    const topFishName = topFish ? this.options.fish.find((fish) => fish.id === topFish.fishId)?.name ?? topFish.fishId : '暂无鱼王';
    const bossReport = Object.entries(this.options.bossReports).sort((a, b) => b[1].defeatCount - a[1].defeatCount)[0];
    const bossName = bossReport ? this.options.fish.find((fish) => fish.id === bossReport[0])?.name ?? bossReport[0] : '暂无 Boss 徽章';
    const challengeStars = this.options.challenges.reduce((sum, challenge) => sum + challenge.bestStars, 0);
    const mapLevel = Math.max(1, ...Object.values(this.options.mapMastery).map((entry) => entry.level));
    const claimedAchievements = this.options.achievements.filter((achievement) => this.options.achievementProgress[achievement.id]?.claimed).length;
    this.createLeftLabel(`鱼王：${topFish ? `${topFishName} ${topFish.size.toFixed(1)}cm` : topFishName}`, -210, 112, 15, new Color(255, 232, 128, 255), 500, 22, this.contentNode);
    this.createLeftLabel(`Boss：${bossReport ? `${bossName} 击败${bossReport[1].defeatCount}次 弱点${bossReport[1].weakPointHits}` : bossName} · 挑战 ${challengeStars}星 · 地图 Lv.${mapLevel}`, -210, 86, 13, new Color(176, 238, 255, 255), 500, 20, this.contentNode);
    this.createLeftLabel(`展示位：鱼 ${this.options.showcaseCabinet.featuredFishIds.length}/5 · 成就 ${this.options.showcaseCabinet.featuredAchievementIds.length}/6 · 已领 ${claimedAchievements}/${this.options.achievements.length}`, -210, 60, 13, new Color(255, 226, 142, 255), 500, 20, this.contentNode);
    this.options.achievements.slice(0, 4).forEach((achievement, index) => {
      const progress = this.options.achievementProgress[achievement.id] ?? { progress: 0, claimed: false };
      const ready = progress.progress >= achievement.target && !progress.claimed;
      const y = 22 - index * 34;
      this.createLeftLabel(`${achievement.title} ${Math.min(progress.progress, achievement.target)}/${achievement.target}`, -210, y, 13, ready ? new Color(255, 232, 128, 255) : new Color(214, 246, 255, 255), 300, 20, this.contentNode);
      this.createActionButton(progress.claimed ? '已领' : ready ? `领+${achievement.rewardCoins}` : '进行中', 190, y, 100, 28, ready ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
        const message = this.options.onClaimAchievement(achievement.id);
        this.showShowcasePanel();
        this.statusLabel.string = message || this.statusLabel.string;
      }, this.contentNode);
    });
    this.createActionButton('自动精选展示', 0, -126, 148, 30, new Color(34, 156, 206, 225), () => {
      const fishIds = Object.values(this.options.rareSizeRecords).sort((a, b) => b.size - a.size).map((record) => record.fishId).slice(0, 5);
      const achievementIds = this.options.achievements.filter((achievement) => this.options.achievementProgress[achievement.id]?.claimed).map((achievement) => achievement.id).slice(0, 6);
      const message = this.options.onUpdateShowcase(fishIds, achievementIds);
      this.showShowcasePanel();
      this.statusLabel.string = message || '展示柜已自动精选。';
    }, this.contentNode);
    this.statusLabel.string = '展示柜：集中展示炮台、鱼王、Boss 战报、挑战星级和成就。';
  }

  private showGrowthRoadmapPanel(): void {
    this.contentTitleLabel.string = '成长路线';
    this.contentNode.removeAllChildren();
    const goals = this.getGrowthGoals().slice(0, 4);
    const tracked = this.getTrackedGoalTitle();
    const dayGoals = [
      { key: 'day1', title: '1日：完成新手局与每日目标', done: this.options.growthPlanState.checkins.day1 === true || this.options.firstBattleCompleted || this.options.dailyTasks.some((task) => task.claimed) },
      { key: 'day3', title: '3日：解锁流派/挑战星级', done: this.options.growthPlanState.checkins.day3 === true || this.options.cannonArchetypes.some((item) => this.options.unlockedCannonArchetypes[item.id] && item.id !== 'balanced_core') || this.options.challenges.some((challenge) => challenge.bestStars > 0) },
      { key: 'day7', title: '7日：地图熟练度与Boss战报', done: this.options.growthPlanState.checkins.day7 === true || Object.values(this.options.mapMastery).some((entry) => entry.level >= 2) || Object.values(this.options.bossReports).some((entry) => entry.defeatCount > 0) },
    ];
    this.createLeftLabel(`当前追踪：${tracked}`, -210, 112, 15, new Color(255, 232, 128, 255), 500, 22, this.contentNode);
    dayGoals.forEach((goal, index) => {
      this.createLeftLabel(`${goal.done ? '◆' : '◇'} ${goal.title}`, -210, 84 - index * 24, 13, goal.done ? new Color(255, 232, 128, 255) : new Color(176, 238, 255, 255), 430, 20, this.contentNode);
    });
    goals.forEach((goal, index) => {
      const y = 2 - index * 34;
      const ready = goal.progress >= goal.target;
      this.createLeftLabel(`${goal.title} ${Math.min(goal.progress, goal.target)}/${goal.target}`, -210, y, 13, ready ? new Color(255, 232, 128, 255) : new Color(214, 246, 255, 255), 270, 20, this.contentNode);
      this.createLeftLabel(goal.detail, 44, y, 12, new Color(168, 232, 255, 255), 160, 18, this.contentNode);
      this.createActionButton('追踪', 238, y, 76, 26, new Color(34, 156, 206, 220), () => {
        const message = this.options.onTrackGoal({ type: goal.type, id: goal.id, targetId: goal.targetId, updatedAt: Date.now() });
        this.options.trackedGoal = { type: goal.type, id: goal.id, targetId: goal.targetId, updatedAt: Date.now() };
        this.showGrowthRoadmapPanel();
        this.statusLabel.string = message || `已追踪：${goal.title}`;
      }, this.contentNode);
    });
    this.statusLabel.string = '成长路线：优先推荐当前最短可达成目标，并保留低阶地图回流理由。';
  }

  private showRewardCenterPanel(): void {
    this.contentTitleLabel.string = '奖励中心';
    this.contentNode.removeAllChildren();
    const rewards = this.getRewardCenterItems().slice(0, 6);
    const readyCount = rewards.filter((item) => item.ready).length;
    this.createLeftLabel(`可领取 ${readyCount} · 金币 ${this.options.currentCoins} · 目标奖励集中入口`, -210, 112, 15, new Color(255, 232, 128, 255), 500, 22, this.contentNode);
    rewards.forEach((item, index) => {
      const y = 76 - index * 34;
      this.createLeftLabel(item.title, -210, y, 14, item.ready ? new Color(255, 232, 128, 255) : new Color(214, 246, 255, 255), 250, 20, this.contentNode);
      this.createLeftLabel(item.detail, 54, y, 12, new Color(168, 232, 255, 255), 150, 18, this.contentNode);
      this.createActionButton(item.ready ? '领取' : '前往', 238, y, 76, 26, item.ready ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
        item.action();
      }, this.contentNode);
    });
    if (rewards.length === 0) {
      this.createLeftLabel('暂无可展示奖励，先完成今日目标、挑战星级、图鉴套装或活动链。', -210, 24, 15, new Color(176, 238, 255, 255), 500, 24, this.contentNode);
    }
    this.statusLabel.string = readyCount > 0 ? `奖励中心：有 ${readyCount} 个目标奖励可领取。` : '奖励中心：聚合每日、每周、活动、挑战、图鉴、成就和赛季奖励。';
  }

  private showContentPreviewPanel(): void {
    this.contentTitleLabel.string = '内容预览';
    this.contentNode.removeAllChildren();
    const bossPhases = ConfigService.getBossPhaseConfigs();
    const specialCombos = ConfigService.getSpecialCombos();
    const ecosystems = ConfigService.getMapEcosystems();
    const previewFish = [
      ...this.options.fish.filter((fish) => fish.sizeBand === 'boss').slice(0, 1),
      ...this.options.fish.filter((fish) => fish.rarity === 'legend' || fish.rarity === 'elite' || fish.rarity === 'rare').slice(0, 3),
    ].slice(0, 4);
    previewFish.forEach((fish, index) => {
      const node = this.createCardNode(`ContentFish_${fish.id}`, -192 + index * 128, 78, 112, 72, fish.sizeBand === 'boss', this.contentNode);
      this.createFishPreview(fish, 0, 12, 70, 42, node);
      this.createLabel(fish.sizeBand === 'boss' ? `${fish.name} Boss` : fish.name, 0, -20, 12, new Color(244, 252, 255, 255), 100, 18, node).horizontalAlign = HorizontalTextAlignment.CENTER;
      this.createLabel(`${fish.rarity} · +${fish.coinReward}`, 0, -36, 10, new Color(255, 226, 142, 255), 100, 16, node).horizontalAlign = HorizontalTextAlignment.CENTER;
    });
    this.options.cannonLevels.slice(0, 3).forEach((cannon, index) => {
      const node = this.createCardNode(`ContentCannon_${cannon.level}`, -176 + index * 176, -12, 148, 68, cannon.level === this.options.selectedCannonLevel, this.contentNode);
      this.createCannonPreview(cannon, -42, 2, 48, 48, node);
      this.createLeftLabel(`${cannon.level}x 炮台`, 28, 14, 14, new Color(244, 252, 255, 255), 88, 20, node);
      this.createLeftLabel(`扣费 ${cannon.fireCost} · 网 ${cannon.netRadius}`, 28, -10, 11, new Color(176, 238, 255, 255), 96, 18, node);
    });
    ecosystems.slice(0, 3).forEach((ecosystem, index) => {
      const theme = this.options.themes.find((item) => item.id === ecosystem.themeId) ?? this.options.themes[index];
      if (!theme) {
        return;
      }
      const node = this.createCardNode(`ContentMap_${theme.id}`, -176 + index * 176, -98, 148, 66, theme.id === this.options.selectedThemeId, this.contentNode);
      this.createMapThumbnail(theme, -42, 0, 54, 42, false, node);
      this.createLeftLabel(theme.name, 28, 12, 13, new Color(244, 252, 255, 255), 88, 18, node);
      this.createLeftLabel(`${ecosystem.weatherEvents.length}海况 · ${ecosystem.zones.length}区域`, 28, -10, 11, new Color(176, 238, 255, 255), 96, 16, node);
    });
    const challengePreview = this.options.challenges.slice(0, 2).map((challenge) => `${challenge.title}${challenge.unlocked ? '' : '(锁)'}`).join(' · ');
    const bossPreview = bossPhases.slice(0, 2).map((config) => `${this.options.fish.find((fish) => fish.id === config.fishId)?.name ?? config.fishId}:${config.phases.length}阶段`).join(' · ');
    const activityPreview = this.options.activities.slice(0, 2).map((activity) => `${activity.title}:${activity.tag}`).join(' · ');
    this.createLeftLabel(`挑战：${challengePreview || '等待配置'} · Boss：${bossPreview || '等待配置'}`, -210, -142, 12, new Color(255, 226, 142, 255), 500, 18, this.contentNode);
    this.createLeftLabel(`活动：${activityPreview || '等待配置'} · 组合：${specialCombos.map((combo) => combo.title).slice(0, 2).join(' · ') || '等待配置'}`, -210, -160, 12, new Color(176, 238, 255, 255), 500, 18, this.contentNode);
    this.statusLabel.string = '内容预览：展示真实鱼、炮台和地图资源，便于不进对局校对内容链路。';
  }

  private showTasksPanel(): void {
    this.contentTitleLabel.string = '目标与材料';
    this.contentNode.removeAllChildren();
    const materialCount = this.options.cannonMaterials.cannon_core ?? 0;
    const dropped = this.options.materialDrops.cannon_core ?? 0;
    this.createLeftLabel(`炮台核心 ${materialCount} · 本期掉落 ${dropped} · 可替代金币升星`, -198, 112, 15, new Color(255, 232, 128, 255), 430, 22, this.contentNode);
    const tasks = [...this.options.dailyTasks.slice(0, 3), ...this.options.weeklyTasks.slice(0, 3)];
    tasks.forEach((task, index) => {
      const y = 76 - index * 34;
      const done = task.progress >= task.target;
      const titleColor = task.claimed ? new Color(136, 164, 176, 255) : done ? new Color(255, 232, 128, 255) : new Color(244, 252, 255, 255);
      this.createLeftLabel(task.title, -190, y, 16, titleColor, 230, 24, this.contentNode);
      const progress = this.createLabel(`${task.progress}/${task.target}`, 50, y, 16, new Color(168, 232, 255, 255), 80, 24, this.contentNode);
      progress.horizontalAlign = HorizontalTextAlignment.CENTER;
      const reward = this.createLabel(`+${task.reward}`, 122, y, 16, new Color(255, 226, 142, 255), 58, 24, this.contentNode);
      reward.horizontalAlign = HorizontalTextAlignment.CENTER;
      const state = task.claimed ? '已领' : done ? '领取' : '进行中';
      this.createActionButton(state, 218, y, 88, 30, task.claimed ? new Color(66, 86, 104, 210) : done ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
        if (!task.claimed && done) {
          if (!task.id.startsWith('weekly_')) {
            this.options.onClaimDailyTask(task.id);
            return;
          }
          const message = this.options.onClaimWeeklyTask(task.id);
          this.showTasksPanel();
          if (message) {
            this.statusLabel.string = message;
          }
        }
      }, this.contentNode);
    });
    const claimable = tasks.filter((task) => !task.claimed && task.progress >= task.target).length;
    this.statusLabel.string = claimable > 0 ? `目标：有 ${claimable} 个奖励可领取。` : '目标：每日、每周、材料掉落都在局后同步。';
  }

  private showEventsPanel(): void {
    this.contentTitleLabel.string = '活动中心';
    this.contentNode.removeAllChildren();
    this.options.onTrackMenuEvent('activity_entry_exposed', { entrance: 'main_menu_events', variant: this.getActivityEntryVariant() });
    const activities = this.options.activities;
    const calendar = activities.slice(0, 3).map((activity, index) => `D+${index + 1} ${activity.tag}`).join(' · ');
    this.createLeftLabel(`7日活动日历：${calendar || '等待配置'}`, -198, 116, 14, new Color(255, 232, 128, 255), 420, 20, this.contentNode);
    activities.slice(0, 4).forEach((activity, index) => {
      const y = 82 - index * 46;
      const titleColor = activity.claimed ? new Color(136, 164, 176, 255) : activity.unlocked && activity.active ? new Color(255, 232, 128, 255) : new Color(164, 196, 208, 255);
      this.createLeftLabel(`${activity.title} · ${activity.tag}`, -198, y + 10, 16, titleColor, 300, 22, this.contentNode);
      const progressText = activity.chainProgressText || `${Math.min(activity.progress, activity.targetValue)}/${activity.targetValue}`;
      const variantText = activity.abVariant ? ` · ${activity.abVariant}` : '';
      const exclusiveText = activity.exclusiveRewardText ? ` · ${activity.exclusiveRewardText}` : '';
      this.createLeftLabel(this.formatActivityDetail(activity.description, progressText, activity.endsInText, variantText, exclusiveText), -198, y - 10, 12, new Color(176, 226, 238, 255), 340, 22, this.contentNode);
      const completed = activity.progress >= activity.targetValue;
      const totalReward = activity.reward + (activity.finalChestReady ? activity.finalChestReward ?? 0 : 0);
      const state = activity.claimed ? '已领' : activity.unlocked && activity.active && completed ? `领 +${totalReward}` : activity.unlocked ? `${activity.progress}/${activity.targetValue}` : `积分 ${activity.unlockScore ?? 0}`;
      this.createActionButton(state, 214, y, 108, 32, activity.claimed ? new Color(66, 86, 104, 210) : activity.unlocked && activity.active && completed ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
        const message = this.options.onClaimActivity(activity.id);
        if (typeof message === 'string' && message.includes('奖励 +')) {
          activity.claimed = true;
        }
        this.showEventsPanel();
        this.statusLabel.string = message || this.statusLabel.string;
      }, this.contentNode);
    });
    const chain = activities.find((activity) => activity.chainSteps?.length) ?? activities[0];
    if (chain) {
      const chest = chain.finalChestReady ? `最终宝箱 +${chain.finalChestReward ?? 0} 可领` : `最终宝箱 +${chain.finalChestReward ?? 0}`;
      this.createLeftLabel(`任务链：${chain.chainProgressText || '等待配置'} · ${chest}`, -198, -122, 13, new Color(255, 226, 142, 255), 440, 20, this.contentNode);
    }
    const claimable = activities.filter((activity) => activity.active && activity.unlocked && !activity.claimed && activity.progress >= activity.targetValue).length;
    this.statusLabel.string = claimable > 0 ? `活动中心：有 ${claimable} 个活动奖励可领取，提醒已做频控。` : '活动中心：日历、任务链、限定奖励和新手成长活动由配置驱动。';
  }


  private showSeasonPanel(): void {
    this.contentTitleLabel.string = '赛季社交';
    this.contentNode.removeAllChildren();
    this.options.onTrackMenuEvent('season_panel_opened', { rank: this.options.seasonRank, points: this.options.seasonPoints });
    this.createLeftLabel(`房间积分 ${this.options.seasonPoints} · ${this.options.seasonRank}`, -206, 112, 17, new Color(255, 232, 128, 255), 420, 24, this.contentNode);
    this.createLeftLabel(`名片：${this.options.avatarId} · ${this.options.titleId} · 最高炮台 ${this.options.ownedCannonLevel}x`, -206, 84, 14, new Color(214, 246, 255, 255), 430, 22, this.contentNode);
    const topFish = Object.values(this.options.rareSizeRecords).sort((a, b) => b.size - a.size)[0];
    const topFishName = topFish ? this.options.fish.find((fish) => fish.id === topFish.fishId)?.name ?? topFish.fishId : '暂无鱼王';
    this.createLeftLabel(`鱼王展示：${topFish ? `${topFishName} ${topFish.size.toFixed(1)}cm` : topFishName}`, -206, 58, 14, new Color(176, 238, 255, 255), 430, 22, this.contentNode);
    this.createLeftLabel(`分享卡：房间 ${this.options.roomId} · Boss 协作 · ${this.formatCompactServerUrl(this.options.serverUrl)}`, -206, 32, 13, new Color(255, 226, 142, 255), 440, 22, this.contentNode);
    this.options.seasonRewards.slice(0, 3).forEach((reward, index) => {
      const y = -8 - index * 34;
      const ready = this.options.seasonPoints >= reward.requiredPoints && !reward.claimed;
      this.createLeftLabel(`${reward.title} · ${reward.requiredPoints}分 · 称号 ${reward.titleId}`, -206, y, 13, ready ? new Color(255, 232, 128, 255) : new Color(176, 226, 238, 255), 330, 20, this.contentNode);
      this.createActionButton(reward.claimed ? '已领' : ready ? '领取' : '冲刺', 224, y, 88, 28, ready ? new Color(255, 172, 76, 225) : new Color(34, 126, 174, 180), () => {
        const message = this.options.onClaimSeasonReward(reward.id);
        this.showSeasonPanel();
        this.statusLabel.string = message || this.statusLabel.string;
      }, this.contentNode);
    });
    this.statusLabel.string = '赛季社交：多人房间结算会累计积分，奖励称号可展示在房间内。';
  }

  private showOpsPanel(): void {
    this.contentTitleLabel.string = '运营数据';
    this.contentNode.removeAllChildren();
    this.options.onTrackMenuEvent('ops_panel_opened', { configVersion: this.options.configVersion });
    const activityReady = this.options.activities.filter((activity) => activity.unlocked && activity.active).length;
    const flags = Object.entries(this.options.featureFlags).map(([key, enabled]) => `${key}:${enabled ? '开' : '关'}`).slice(0, 4).join(' · ');
    this.createLeftLabel(`版本 ${this.options.configVersion} · 活动可见 ${activityReady}`, -210, 112, 16, new Color(255, 232, 128, 255), 430, 24, this.contentNode);
    this.createLeftLabel(`新手漏斗：启动 → 首局 → 引导 → 首捕 → 结算 → 首奖`, -210, 80, 14, new Color(214, 246, 255, 255), 500, 22, this.contentNode);
    this.createLeftLabel(`战斗看板：局长、开炮、捕获、净收益、金币不足、高倍率占比`, -210, 50, 14, new Color(176, 238, 255, 255), 500, 22, this.contentNode);
    this.createLeftLabel(`活动看板：曝光、点击、参与、完成、领奖、次日回访`, -210, 20, 14, new Color(176, 238, 255, 255), 500, 22, this.contentNode);
    this.createLeftLabel(`灰度开关：${flags}`, -210, -10, 13, new Color(255, 226, 142, 255), 500, 22, this.contentNode);
    this.createLeftLabel('回滚策略：活动、多人、远程配置均可由 feature_flags 快速关闭。', -210, -40, 13, new Color(255, 226, 142, 255), 500, 22, this.contentNode);
    this.createLeftLabel('异常告警：/api/analytics/alerts 按配置、存档、账号、联网、活动阈值输出 active/ok 状态。', -210, -70, 13, new Color(255, 172, 142, 255), 500, 22, this.contentNode);
    this.statusLabel.string = '运营数据：服务端 /api/analytics/summary 聚合纯玩法漏斗、战斗、活动和留存指标。';
  }

  private showEconomyPanel(): void {
    this.contentTitleLabel.string = '基础经济表';
    this.contentNode.removeAllChildren();
    const economy = this.options.economy;
    const profile = economy.riskProfiles.find((item) => item.cannonLevels.includes(this.selectedCannonLevel)) ?? economy.riskProfiles[0];
    const cannon = economy.cannonRows.find((item) => item.level === this.selectedCannonLevel) ?? economy.cannonRows[0];
    const fishRows = economy.fishRows.slice(0, 4);
    this.createLeftLabel(`当前 ${this.selectedCannonLevel}x · 每分消耗 ${cannon?.spendPerMinute ?? 0}`, -210, 104, 16, new Color(255, 232, 128, 255), 420, 24, this.contentNode);
    if (profile) {
      this.createLeftLabel(`${profile.title} · 返奖 ${profile.averageReturnPerMinute}/分 · 破产风险 ${this.formatRisk(profile.bankruptRisk)} · 波动 ${this.formatRisk(profile.highMultiplierVolatility)}`, -210, 78, 13, new Color(176, 238, 255, 255), 500, 22, this.contentNode);
      this.createLeftLabel(profile.tuningNote, -210, 54, 12, new Color(255, 226, 142, 255), 500, 22, this.contentNode);
    }
    fishRows.forEach((row, index) => {
      const y = 18 - index * 30;
      const fish = this.options.fish.find((item) => item.id === row.fishId);
      this.createLeftLabel(fish?.name ?? row.fishId, -210, y, 13, new Color(244, 252, 255, 255), 150, 20, this.contentNode);
      this.createLeftLabel(`倍率 ${row.multiplier} · 基础收益 ${row.expectedReturn1x} · 金币 ${row.coinReward}`, -52, y, 13, new Color(176, 226, 238, 255), 270, 20, this.contentNode);
      this.createRightLabel(this.formatRisk(row.riskBand), 264, y, 13, row.riskBand === 'jackpot' ? new Color(255, 172, 76, 255) : new Color(126, 238, 255, 255), 80, 20, this.contentNode);
    });
    const taskTotal = economy.taskRewards.reduce((sum, item) => sum + item.reward, 0);
    const reliefTotal = economy.reliefRewards.reduce((sum, item) => sum + item.reward * Math.max(1, item.dailyLimit ?? 1), 0);
    const activityTotal = economy.activityRewards.reduce((sum, item) => sum + item.reward * Math.max(1, item.dailyLimit ?? 1), 0);
    this.createLeftLabel(`任务池 ${taskTotal} · 救济池 ${reliefTotal} · 活动池 ${activityTotal}`, -210, -116, 14, new Color(255, 232, 128, 255), 500, 22, this.contentNode);
    this.statusLabel.string = economy.notes;
  }

  private showSettingsPanel(): void {
    this.contentTitleLabel.string = '声音设置';
    this.contentNode.removeAllChildren();
    const bgmText = this.createLabel(`音乐 ${Math.round(this.bgmVolume * 100)}%`, -132, 70, 22, new Color(236, 250, 255, 255), 220, 34, this.contentNode);
    bgmText.horizontalAlign = HorizontalTextAlignment.CENTER;
    const sfxText = this.createLabel(`音效 ${Math.round(this.sfxVolume * 100)}%`, -132, 16, 22, new Color(236, 250, 255, 255), 220, 34, this.contentNode);
    sfxText.horizontalAlign = HorizontalTextAlignment.CENTER;
    const mutedText = this.createLabel(`静音 ${this.muted ? '开' : '关'}`, -132, -38, 22, new Color(236, 250, 255, 255), 220, 34, this.contentNode);
    mutedText.horizontalAlign = HorizontalTextAlignment.CENTER;
    const qualityText = this.createLabel(`性能 ${this.qualityMode === 'low' ? '低性能' : '高清'}`, -132, -92, 22, new Color(236, 250, 255, 255), 220, 34, this.contentNode);
    qualityText.horizontalAlign = HorizontalTextAlignment.CENTER;

    this.createActionButton('音乐 -', 78, 70, 96, 36, new Color(34, 126, 174, 225), () => this.changeBgmVolume(-0.1), this.contentNode);
    this.createActionButton('音乐 +', 190, 70, 96, 36, new Color(34, 156, 206, 225), () => this.changeBgmVolume(0.1), this.contentNode);
    this.createActionButton('音效 -', 78, 16, 96, 36, new Color(34, 126, 174, 225), () => this.changeSfxVolume(-0.1), this.contentNode);
    this.createActionButton('音效 +', 190, 16, 96, 36, new Color(34, 156, 206, 225), () => this.changeSfxVolume(0.1), this.contentNode);
    this.createActionButton(this.muted ? '取消静音' : '静音', 78, -42, 96, 36, new Color(132, 92, 196, 225), () => this.toggleMuted(), this.contentNode);
    this.createActionButton('试听音效', 190, -42, 96, 36, new Color(255, 172, 76, 225), () => this.playTestSfx(), this.contentNode);
    this.createActionButton(this.qualityMode === 'low' ? '切高清' : '低性能', 78, -96, 96, 36, new Color(34, 126, 174, 225), () => this.toggleQualityMode(), this.contentNode);
    this.statusLabel.string = this.options.accountMode === 'account'
      ? '设置：声音调整会保存到账号存档。'
      : '设置：声音调整会保存在本机游客存档。';
  }

  private pickLobbyFish(fish: FishConfig[]): FishConfig[] {
    const priority = ['boss', 'huge', 'big', 'mid', 'small', 'tiny'];
    return [...fish]
      .sort((left, right) => priority.indexOf(left.sizeBand) - priority.indexOf(right.sizeBand))
      .slice(0, 5);
  }

  private createDecorativeFishPreview(fish: FishConfig, name: string, direction: 1 | -1, scale: number, width: number, height: number): Node {
    const holder = new Node(name);
    holder.layer = this.node.layer;
    holder.setParent(this.node);
    holder.addComponent(UITransform).setContentSize(width, height);
    const sourceFacing = fish.visual?.facing ?? 'right';
    const scaleX = sourceFacing === 'right' ? direction : -direction;
    holder.setScale(scaleX * scale, scale, 1);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void this.loadFishPreviewFrame(fish).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
      }
    });
    return holder;
  }

  private createModuleSpriteIcon(module: MenuModule, x: number, y: number, size: number, selected: boolean, parent: Node): void {
    const iconPath = ConfigService.getUI().tabIcons?.[module];
    if (!iconPath) {
      this.createModuleFallbackIcon(module, x, y, size, selected, parent);
      return;
    }
    const holder = new Node(`${module}Icon`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(size, size);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void ConfigService.loadSpriteFrame(iconPath).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
        return;
      }
      if (holder.isValid) {
        holder.removeFromParent();
        this.createModuleFallbackIcon(module, x, y, size, selected, parent);
      }
    });
  }

  private createModuleFallbackIcon(module: MenuModule, x: number, y: number, size: number, selected: boolean, parent: Node): void {
    const holder = new Node(`${module}FallbackIcon`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(size, size);
    const graphics = holder.addComponent(Graphics);
    this.drawTabIcon(graphics, 0, 0, module, selected);
  }

  private drawTabIcon(graphics: Graphics, x: number, y: number, module: MenuModule, selected: boolean): void {
    graphics.fillColor = selected ? new Color(92, 54, 12, 255) : new Color(148, 236, 255, 230);
    graphics.strokeColor = selected ? new Color(92, 54, 12, 255) : new Color(148, 236, 255, 230);
    graphics.lineWidth = 2;
    if (module === 'map') {
      graphics.moveTo(x - 12, y - 4);
      graphics.lineTo(x + 2, y + 10);
      graphics.lineTo(x + 14, y - 8);
      graphics.close();
      graphics.fill();
      return;
    }
    if (module === 'growthRoadmap') {
      graphics.rect(x - 13, y - 10, 7, 20);
      graphics.rect(x - 2, y - 4, 7, 14);
      graphics.rect(x + 9, y - 15, 7, 25);
      graphics.fill();
      return;
    }
    if (module === 'rewardCenter') {
      graphics.roundRect(x - 14, y - 8, 28, 18, 5);
      graphics.fill();
      graphics.rect(x - 2, y - 12, 4, 26);
      graphics.fill();
      return;
    }
    if (module === 'fishbook') {
      graphics.ellipse(x, y, 15, 8);
      graphics.fill();
      graphics.moveTo(x - 12, y);
      graphics.lineTo(x - 24, y + 9);
      graphics.lineTo(x - 20, y);
      graphics.lineTo(x - 24, y - 9);
      graphics.close();
      graphics.fill();
      return;
    }
    graphics.circle(x - 8, y + 5, 6);
    graphics.circle(x + 8, y + 5, 6);
    graphics.roundRect(x - 18, y - 13, 36, 16, 8);
    graphics.fill();
  }

  private createFishSilhouette(name: string, color: Color, direction: 1 | -1, scale: number): Node {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setScale(direction * scale, scale, 1);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = color;
    graphics.ellipse(0, 0, 42, 18);
    graphics.fill();
    graphics.moveTo(-38, 0);
    graphics.lineTo(-72, 20);
    graphics.lineTo(-64, 0);
    graphics.lineTo(-72, -20);
    graphics.fill();
    graphics.fillColor = new Color(color.r, color.g, color.b, Math.min(255, color.a + 28));
    graphics.moveTo(10, 14);
    graphics.lineTo(-12, 34);
    graphics.lineTo(-8, 10);
    graphics.fill();
    graphics.circle(28, 5, 4);
    graphics.fill();
    return node;
  }

  private createBubble(name: string, radius: number, alpha: number): Node {
    const node = new Node(name);
    node.layer = this.node.layer;
    node.setParent(this.node);
    const graphics = node.addComponent(Graphics);
    graphics.strokeColor = new Color(184, 242, 255, alpha);
    graphics.lineWidth = 2;
    graphics.circle(0, 0, radius);
    graphics.stroke();
    graphics.fillColor = new Color(220, 252, 255, Math.round(alpha * 0.24));
    graphics.circle(-radius * 0.28, radius * 0.28, Math.max(2, radius * 0.32));
    graphics.fill();
    return node;
  }

  getAccountGateState(): { visible: boolean; usernameLength: number; passwordLength: number } {
    return {
      visible: this.options.showAccountGate === true,
      usernameLength: this.usernameInput?.getValue().length ?? 0,
      passwordLength: this.passwordInput?.getValue().length ?? 0,
    };
  }

  setAccountGateDraft(username: string, password: string): { visible: boolean; usernameLength: number; passwordLength: number } {
    this.usernameInput?.setValue(username);
    this.passwordInput?.setValue(password);
    return this.getAccountGateState();
  }

  private createInput(labelText: string, placeholder: string, x: number, y: number, width: number, height: number, password: boolean): CustomTextInput {
    const label = this.createLabel(labelText, x - width / 2 - 42, y, 17, new Color(184, 236, 255, 255), 72, height, this.contentNode);
    label.horizontalAlign = HorizontalTextAlignment.RIGHT;
    return CustomTextInput.create({
      parent: this.contentNode,
      name: `${labelText}Input`,
      x: x + 28,
      y,
      width,
      height,
      mode: 'single-line',
      placeholder,
      maxLength: password ? 72 : 20,
      password,
      fontSize: 16,
      lineHeight: 20,
      paddingX: 14,
      paddingY: 7,
      backgroundColor: new Color(4, 34, 62, 235),
      borderColor: new Color(108, 220, 255, 170),
      focusBorderColor: new Color(174, 236, 255, 228),
      placeholderColor: new Color(145, 196, 220, 255),
      radius: 12,
    });
  }

  private async runAccountAction(action: () => Promise<string | void>): Promise<void> {
    this.statusLabel.string = '账号请求处理中...';
    try {
      const message = await action();
      if (message) {
        this.statusLabel.string = message;
      }
    } catch (error) {
      this.statusLabel.string = error instanceof Error ? error.message : String(error);
    }
  }

  private getTrackedGoalTitle(): string {
    const goal = this.options.trackedGoal;
    if (!goal) {
      return '暂未追踪，建议从成长路线选择一个目标';
    }
    return this.getGrowthGoals().find((item) => item.type === goal.type && item.id === goal.id && item.targetId === goal.targetId)?.title ?? `${goal.type}:${goal.id}`;
  }

  private getGrowthGoals(): GrowthGoalView[] {
    const goals: GrowthGoalView[] = [];
    const nextDaily = this.options.dailyTasks.find((task) => !task.claimed);
    if (nextDaily) {
      goals.push({ type: 'daily', id: nextDaily.id, title: nextDaily.title, detail: '今日节奏', progress: nextDaily.progress, target: nextDaily.target, rewardText: `+${nextDaily.reward}`, priority: nextDaily.progress / Math.max(1, nextDaily.target) + 0.6 });
    }
    const nextChallenge = this.options.challenges.find((challenge) => challenge.unlocked && challenge.bestStars < 3) ?? this.options.challenges.find((challenge) => challenge.unlocked);
    if (nextChallenge) {
      goals.push({ type: 'challenge', id: nextChallenge.id, title: nextChallenge.title, detail: `${this.getChallengeModeText(nextChallenge.mode)} · 最佳${nextChallenge.bestStars}星`, progress: nextChallenge.bestStars, target: 3, rewardText: '星级奖励', priority: 0.9 - nextChallenge.bestStars * 0.12 });
    }
    const nextSet = this.options.fishSets.find((set) => !this.options.fishSetRewardsClaimed[set.id] && this.getFishSetProgress(set) < set.fishIds.length) ?? this.options.fishSets.find((set) => !this.options.fishSetRewardsClaimed[set.id]);
    if (nextSet) {
      goals.push({ type: 'fish_set', id: nextSet.id, title: nextSet.title, detail: '图鉴套装', progress: this.getFishSetProgress(nextSet), target: nextSet.fishIds.length, rewardText: `+${nextSet.reward}`, priority: 0.72 });
    }
    const ecosystem = ConfigService.getMapEcosystems().find((item) => {
      const mastery = this.options.mapMastery[item.themeId];
      return !mastery || mastery.level < 2 || item.tasks.some((task) => (mastery.tasks[task.id] ?? 0) < task.target);
    }) ?? ConfigService.getMapEcosystems()[0];
    if (ecosystem) {
      const theme = this.options.themes.find((item) => item.id === ecosystem.themeId);
      const task = ecosystem.tasks[0];
      const mastery = this.options.mapMastery[ecosystem.themeId];
      goals.push({ type: 'map_task', id: ecosystem.themeId, targetId: task?.id, title: `${theme?.name ?? ecosystem.themeId}回流`, detail: task ? task.title : '地图熟练度', progress: task ? mastery?.tasks[task.id] ?? 0 : mastery?.level ?? 1, target: task?.target ?? 2, rewardText: '熟练度', priority: 0.64 });
    }
    const achievement = this.options.achievements.find((item) => {
      const progress = this.options.achievementProgress[item.id];
      return !progress?.claimed && (progress?.progress ?? 0) < item.target;
    });
    if (achievement) {
      const progress = this.options.achievementProgress[achievement.id] ?? { progress: 0, claimed: false };
      goals.push({ type: 'achievement', id: achievement.id, title: achievement.title, detail: '成就徽章', progress: progress.progress, target: achievement.target, rewardText: `+${achievement.rewardCoins}`, priority: 0.58 });
    }
    return goals.sort((left, right) => right.priority - left.priority);
  }

  private getRewardCenterItems(): { title: string; detail: string; ready: boolean; action: () => void }[] {
    const items: { title: string; detail: string; ready: boolean; action: () => void }[] = [];
    for (const task of this.options.dailyTasks) {
      const ready = !task.claimed && task.progress >= task.target;
      items.push({ title: task.title, detail: `每日 ${Math.min(task.progress, task.target)}/${task.target} · +${task.reward}`, ready, action: () => ready ? this.options.onClaimDailyTask(task.id) : this.showTasksPanel() });
    }
    for (const task of this.options.weeklyTasks) {
      const ready = !task.claimed && task.progress >= task.target;
      items.push({ title: task.title, detail: `每周 ${Math.min(task.progress, task.target)}/${task.target} · +${task.reward}`, ready, action: () => {
        if (ready) {
          const message = this.options.onClaimWeeklyTask(task.id);
          this.showRewardCenterPanel();
          this.statusLabel.string = message || this.statusLabel.string;
        } else {
          this.showTasksPanel();
        }
      } });
    }
    for (const activity of this.options.activities.slice(0, 4)) {
      const ready = activity.active && activity.unlocked && !activity.claimed && activity.progress >= activity.targetValue;
      items.push({ title: activity.title, detail: `活动 ${Math.min(activity.progress, activity.targetValue)}/${activity.targetValue} · +${activity.reward}`, ready, action: () => {
        if (ready) {
          const message = this.options.onClaimActivity(activity.id);
          this.showRewardCenterPanel();
          this.statusLabel.string = message || this.statusLabel.string;
        } else {
          this.showEventsPanel();
        }
      } });
    }
    for (const challenge of this.options.challenges.slice(0, 4)) {
      const nextReward = challenge.rewards.find((reward) => reward.stars <= challenge.bestStars && reward.stars > challenge.rewardClaimedStars);
      items.push({ title: challenge.title, detail: `挑战 ${challenge.bestStars}/3星${nextReward ? ` · +${nextReward.coins}` : ''}`, ready: Boolean(nextReward), action: () => {
        this.showChallengePanel();
        this.statusLabel.string = nextReward ? `${challenge.title} 有星级奖励待领取。` : `${challenge.title} 可继续冲击星级。`;
      } });
    }
    const fishReward = this.options.fish.find((fish) => {
      const entry = this.options.fishCollection[fish.id];
      return entry && entry.catchCount > 0 && !entry.firstRewardClaimed;
    });
    if (fishReward) {
      items.push({ title: fishReward.name, detail: `图鉴首捕 · +${Math.max(30, fishReward.coinReward * 2)}`, ready: true, action: () => this.options.onClaimFishReward(fishReward.id) });
    }
    for (const milestone of this.options.fishCollectionMilestones) {
      const ready = !milestone.claimed && milestone.progress >= milestone.target;
      items.push({ title: milestone.title, detail: `图鉴里程碑 ${Math.min(milestone.progress, milestone.target)}/${milestone.target} · +${milestone.reward}`, ready, action: () => ready ? this.options.onClaimFishCollectionMilestone(milestone.id) : this.showFishBookPanel() });
    }
    for (const set of this.options.fishSets.slice(0, 4)) {
      const progress = this.getFishSetProgress(set);
      const ready = !this.options.fishSetRewardsClaimed[set.id] && progress >= set.fishIds.length;
      items.push({ title: set.title, detail: `图鉴套装 ${Math.min(progress, set.fishIds.length)}/${set.fishIds.length} · +${set.reward}`, ready, action: () => {
        if (ready) {
          const message = this.options.onClaimFishSetReward(set.id);
          this.showRewardCenterPanel();
          this.statusLabel.string = message || this.statusLabel.string;
        } else {
          this.showFishBookPanel();
        }
      } });
    }
    for (const reward of this.options.seasonRewards) {
      const ready = !reward.claimed && this.options.seasonPoints >= reward.requiredPoints;
      items.push({ title: reward.title, detail: `赛季 ${Math.min(this.options.seasonPoints, reward.requiredPoints)}/${reward.requiredPoints} · +${reward.reward}`, ready, action: () => {
        if (ready) {
          const message = this.options.onClaimSeasonReward(reward.id);
          this.showRewardCenterPanel();
          this.statusLabel.string = message || this.statusLabel.string;
        } else {
          this.showSeasonPanel();
        }
      } });
    }
    const achievement = this.options.achievements.find((item) => {
      const progress = this.options.achievementProgress[item.id];
      return progress && progress.progress >= item.target && !progress.claimed;
    });
    if (achievement) {
      items.push({ title: achievement.title, detail: `成就 · +${achievement.rewardCoins}`, ready: true, action: () => {
        const message = this.options.onClaimAchievement(achievement.id);
        this.showRewardCenterPanel();
        this.statusLabel.string = message || this.statusLabel.string;
      } });
    }
    return items.sort((left, right) => Number(right.ready) - Number(left.ready));
  }

  private formatRisk(value: string): string {
    const labels: Record<string, string> = {
      stable: '稳定',
      swing: '波动',
      jackpot: '爆发',
      low: '低',
      medium: '中',
      high: '高',
    };
    return labels[value] ?? value;
  }

  private getActivityEntryVariant(): string {
    const variants = ['主菜单入口', '局后推荐', '地图标签'];
    return variants[Math.abs(this.options.accountUsername.length + this.options.currentScore) % variants.length];
  }

  private getChallengeModeText(mode: ChallengeConfig['mode']): string {
    const labels: Record<ChallengeConfig['mode'], string> = {
      timed_catch: '限时捕获',
      boss_hunt: 'Boss 追猎',
      precision_trial: '精准试炼',
      survival_streak: '稳健连局',
    };
    return labels[mode];
  }

  private createPanel(title: string, x: number, y: number, width: number, height: number): void {
    const node = new Node(`${title}Panel`);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(x, y, 0);
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = new Color(3, 28, 54, 205);
    graphics.roundRect(-width / 2, -height / 2, width, height, 24);
    graphics.fill();
    graphics.strokeColor = new Color(92, 210, 255, 155);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 24);
    graphics.stroke();
    if (title) {
      const label = this.createLabel(title, x, y + height / 2 - 38, 24, new Color(234, 250, 255, 255), width - 40, 36);
      label.horizontalAlign = HorizontalTextAlignment.CENTER;
    }
  }

  private createModuleButton(module: MenuModule, title: string, hint: string, x: number, y: number): void {
    const selected = module === this.activeModule;
    const width = this.options.debugUiEnabled && y < -250 ? 72 : 132;
    const height = this.options.debugUiEnabled && y < -250 ? 34 : 46;
    const node = new Node(`${title}Tab`);
    node.layer = this.node.layer;
    node.setParent(this.node);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = selected ? new Color(255, 184, 58, 236) : new Color(6, 54, 88, 224);
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.fill();
    graphics.fillColor = selected ? new Color(255, 245, 186, 44) : new Color(78, 220, 255, 28);
    graphics.roundRect(-width / 2 + 8, -height / 2 + 8, width - 16, height - 16, 14);
    graphics.fill();
    graphics.strokeColor = selected ? new Color(255, 238, 144, 255) : new Color(112, 232, 255, 178);
    graphics.lineWidth = selected ? 3 : 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.stroke();
    if (height > 40) {
      this.createModuleSpriteIcon(module, -42, 0, 34, selected, node);
    }
    const label = this.createLabel(title, height > 40 ? 16 : 0, 0, height > 40 ? 18 : 13, selected ? new Color(64, 34, 8, 255) : new Color(232, 250, 255, 255), height > 40 ? 76 : width - 10, height - 10, node);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
    this.attachButton(node, () => {
      this.options.onTrackMenuEvent('menu_module_clicked', { module });
      this.statusLabel.string = hint;
      this.showModule(module);
    });
  }

  private createMapCard(theme: SceneThemeConfig, x: number, y: number, width: number, height: number): void {
    const selected = theme.id === this.selectedThemeId;
    const unlockScore = theme.unlockScore ?? 0;
    const locked = this.options.currentScore < unlockScore;
    const node = this.createCardNode(`MapCard_${theme.id}`, x, y, width, height, selected, this.contentNode);
    this.createMapThumbnail(theme, -48, 2, 62, 48, locked, node);
    const nameColor = selected ? new Color(255, 232, 128, 255) : locked ? new Color(128, 158, 172, 255) : new Color(244, 252, 255, 255);
    this.createLeftLabel(theme.name, 26, 18, 16, nameColor, width - 86, 24, node);
    this.createLeftLabel(locked ? `积分 ${unlockScore} 解锁` : theme.tag ?? theme.id, 26, -4, 12, new Color(168, 230, 255, 255), width - 86, 20, node);
    this.createLeftLabel(`推荐 ${theme.recommendedCannonLevel ?? 1}x · ${theme.specialOutput ?? '均衡鱼群'}`, 26, -24, 11, new Color(255, 226, 142, 255), width - 82, 18, node);
    this.attachButton(node, () => {
      if (locked) {
        this.statusLabel.string = `${theme.name} 需要积分 ${unlockScore} 解锁。`;
        return;
      }
      this.selectedThemeId = theme.id;
      this.options.onSelectTheme(theme.id);
      this.refreshMapCards();
    });
  }

  private createMapThumbnail(theme: SceneThemeConfig, x: number, y: number, width: number, height: number, locked: boolean, parent: Node): void {
    const holder = new Node(`MapThumbnail_${theme.id}`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(width, height);
    const graphics = holder.addComponent(Graphics);
    const deep = theme.id.includes('deep') || theme.id.includes('wreck');
    graphics.fillColor = locked ? new Color(10, 32, 46, 235) : deep ? new Color(4, 28, 62, 235) : new Color(16, 108, 136, 235);
    graphics.roundRect(-width / 2, -height / 2, width, height, 10);
    graphics.fill();
    graphics.fillColor = locked ? new Color(64, 82, 96, 170) : deep ? new Color(16, 90, 126, 160) : new Color(94, 206, 178, 150);
    graphics.circle(-width * 0.22, -height * 0.2, 16);
    graphics.circle(width * 0.22, -height * 0.16, 20);
    graphics.fill();
    graphics.fillColor = locked ? new Color(98, 112, 124, 110) : new Color(220, 248, 255, 38);
    graphics.moveTo(-width / 2 + 8, height / 2 - 8);
    graphics.lineTo(width / 2 - 8, height / 2 - 3);
    graphics.lineTo(width / 2 - 8, height / 2 - 14);
    graphics.lineTo(-width / 2 + 8, height / 2 - 20);
    graphics.fill();
    graphics.strokeColor = locked ? new Color(120, 140, 150, 160) : new Color(118, 232, 255, 190);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 10);
    graphics.stroke();
    void this.loadScenePreviewFrame(theme).then((frame) => {
      if (!frame || !holder.isValid) {
        return;
      }
      const sprite = holder.addComponent(Sprite);
      sprite.spriteFrame = frame;
      sprite.sizeMode = Sprite.SizeMode.CUSTOM;
      sprite.color = locked ? new Color(112, 128, 138, 170) : new Color(255, 255, 255, 190);
    });
  }

  private createChallengeCard(challenge: ChallengeView, x: number, y: number, width: number, height: number): void {
    const node = this.createCardNode(`ChallengeCard_${challenge.id}`, x, y, width, height, challenge.unlocked, this.contentNode);
    const titleColor = challenge.unlocked ? new Color(244, 252, 255, 255) : new Color(128, 158, 172, 255);
    this.createLeftLabel(challenge.title, -190, 18, 16, titleColor, 210, 22, node);
    this.createLeftLabel(`${this.getChallengeModeText(challenge.mode)} · ${challenge.durationSeconds}s · ${challenge.cannonLevelCap}x 封顶`, -190, -4, 12, new Color(168, 230, 255, 255), 250, 18, node);
    this.createLeftLabel(`最佳 ${'★'.repeat(challenge.bestStars)}${'☆'.repeat(3 - challenge.bestStars)} · 已领奖 ${challenge.rewardClaimedStars}/3`, -190, -24, 12, new Color(255, 226, 142, 255), 280, 18, node);
    this.createRightLabel(challenge.unlocked ? '开始' : `积分 ${challenge.unlockScore}`, 223, 0, 16, challenge.unlocked ? new Color(255, 232, 128, 255) : new Color(132, 162, 178, 255), 90, 30, node);
    this.attachButton(node, () => {
      if (!challenge.unlocked) {
        this.statusLabel.string = `${challenge.title} 需要积分 ${challenge.unlockScore} 解锁。`;
        return;
      }
      const message = this.options.onStartChallenge(challenge.id);
      if (message) {
        this.statusLabel.string = message;
      }
    });
  }

  private createFishCard(fish: FishConfig, x: number, y: number, width: number, height: number): void {
    const collection = this.options.fishCollection[fish.id];
    const caught = (collection?.catchCount ?? 0) > 0;
    const claimable = caught && !collection?.firstRewardClaimed;
    const node = this.createCardNode(`FishCard_${fish.id}`, x, y, width, height, claimable, this.contentNode);
    this.createFishPreview(fish, -108, 0, 42, 34, node);
    const stars = this.getFishStars(collection?.catchCount ?? 0);
    this.createLeftLabel(fish.sizeBand === 'boss' ? `${fish.name} Boss` : fish.name, -80, 14, 14, caught ? new Color(244, 252, 255, 255) : new Color(128, 158, 172, 255), 110, 20, node);
    this.createLeftLabel(caught ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · ${collection?.catchCount ?? 0}次` : `${fish.rarity} · 未捕获`, -80, -8, 12, new Color(159, 232, 255, 255), 120, 18, node);
    this.createLeftLabel(fish.archive?.habitat ? `档案：${fish.archive.habitat}` : '档案待解锁', -80, -27, 11, caught ? new Color(178, 224, 214, 255) : new Color(116, 148, 158, 255), 132, 16, node);
    const rewardText = claimable ? '领奖' : collection?.firstRewardClaimed ? '已领' : `金币 ${fish.coinReward}`;
    this.createRightLabel(rewardText, 120, -1, 12, claimable ? new Color(255, 232, 128, 255) : new Color(255, 226, 142, 255), 66, 19, node);
    if (fish.special) {
      this.createRightLabel(this.getSpecialBadgeText(fish.special), 116, 17, 12, new Color(255, 238, 142, 255), 58, 18, node);
    }
    this.attachButton(node, () => {
      if (claimable) {
        this.options.onClaimFishReward(fish.id);
        return;
      }
      if (caught && !this.options.fishDisplayWall.includes(fish.id)) {
        const message = this.options.onSetFishDisplayWall(fish.id);
        this.showFishBookPanel();
        this.statusLabel.string = message || this.formatFishDetail(fish);
        return;
      }
      this.statusLabel.string = this.formatFishDetail(fish);
    });
  }

  private createFishPreview(fish: FishConfig, x: number, y: number, width: number, height: number, parent: Node): void {
    const holder = new Node(`FishPreview_${fish.id}`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(width, height);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void this.loadFishPreviewFrame(fish).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
      }
    });
  }

  private loadFishPreviewFrame(fish: FishConfig): Promise<SpriteFrame | null> {
    const cached = this.fishPreviewPromises.get(fish.id);
    if (cached) {
      return cached;
    }
    const iconPath = fish.visual?.icon;
    const swim = fish.visual?.swim;
    const firstFrame = swim ? `${swim.folder}/${swim.framePrefix}01` : '';
    const promise = (iconPath ? ConfigService.loadSpriteFrame(iconPath) : Promise.resolve(null)).then((iconFrame) => {
      if (iconFrame || !firstFrame) {
        return iconFrame;
      }
      return ConfigService.loadSpriteFrame(firstFrame);
    });
    this.fishPreviewPromises.set(fish.id, promise);
    return promise;
  }

  private loadScenePreviewFrame(theme: SceneThemeConfig): Promise<SpriteFrame | null> {
    const cached = this.scenePreviewPromises.get(theme.id);
    if (cached) {
      return cached;
    }
    const preferredLayer = theme.layers.find((layer) => layer.name.includes('mid'))
      ?? theme.layers.find((layer) => layer.name.includes('front'))
      ?? theme.layers.find((layer) => layer.sprite);
    const path = theme.previewSprite ?? preferredLayer?.sprite;
    const promise = path ? ConfigService.loadSpriteFrame(path) : Promise.resolve(null);
    this.scenePreviewPromises.set(theme.id, promise);
    return promise;
  }

  private createCannonCard(config: CannonLevelConfig, x: number, y: number, width: number, height: number): void {
    const selected = config.level === this.selectedCannonLevel;
    const owned = config.level <= this.options.ownedCannonLevel;
    const capped = owned && config.level > this.options.maxSelectableCannonLevel;
    const locked = !owned || capped;
    const node = this.createCardNode(`CannonCard_${config.level}`, x, y, width, height, selected, this.contentNode);
    this.createCannonPreview(config, -104, 0, 46, 46, node);
    const titleColor = selected ? new Color(255, 232, 128, 255) : locked ? new Color(128, 158, 172, 255) : new Color(244, 252, 255, 255);
    const stars = this.options.cannonStars[String(config.level)] ?? 0;
    this.createLeftLabel(`${config.level}x 炮台 ${stars > 0 ? '★'.repeat(stars) : ''}`, -70, 15, 16, titleColor, 104, 22, node);
    this.createLeftLabel(`扣费 ${config.fireCost}`, -70, -8, 13, new Color(168, 232, 255, 255), 96, 18, node);
    this.createLeftLabel(`伤害 ${config.damage}`, -70, -26, 12, new Color(128, 212, 238, 255), 96, 17, node);
    this.createRightLabel(`网 ${config.netRadius}`, 112, 12, 13, new Color(255, 226, 142, 255), 68, 20, node);
    const stateText = !owned ? '待升级' : capped ? '新手锁' : selected ? '已选' : '选择';
    const stateColor = locked ? new Color(130, 162, 176, 255) : selected ? new Color(255, 246, 190, 255) : new Color(139, 229, 255, 255);
    this.createRightLabel(stateText, 112, -17, 14, stateColor, 68, 22, node);
    this.attachButton(node, () => {
      if (!owned) {
        this.statusLabel.string = `需要先升级永久炮台到 ${config.level}x。`;
        return;
      }
      if (capped) {
        this.statusLabel.string = '完成新手局后解锁已拥有的高倍率炮台。';
        return;
      }
      this.selectedCannonLevel = config.level;
      this.options.onSelectCannonLevel(config.level);
      this.showShopPanel();
      this.statusLabel.string = this.formatCannonDetail(config);
    });
  }

  private createCannonPreview(config: CannonLevelConfig, x: number, y: number, width: number, height: number, parent: Node): void {
    const holder = new Node(`CannonPreview_${config.level}`);
    holder.layer = parent.layer;
    holder.setParent(parent);
    holder.setPosition(new Vec3(x, y, 0));
    holder.addComponent(UITransform).setContentSize(width, height);
    const sprite = holder.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM;
    void this.loadCannonPreviewFrame(config).then((frame) => {
      if (frame && holder.isValid) {
        sprite.spriteFrame = frame;
      }
    });
  }

  private loadCannonPreviewFrame(config: CannonLevelConfig): Promise<SpriteFrame | null> {
    const cached = this.cannonPreviewPromises.get(config.level);
    if (cached) {
      return cached;
    }
    const path = config.visual?.upgradeIcon ?? config.visual?.fullSprite ?? config.visual?.baseSprite;
    const promise = path ? ConfigService.loadSpriteFrame(path) : Promise.resolve(null);
    this.cannonPreviewPromises.set(config.level, promise);
    return promise;
  }

  private createCardNode(name: string, x: number, y: number, width: number, height: number, selected: boolean, parent: Node): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = selected ? new Color(28, 118, 168, 242) : new Color(6, 48, 82, 220);
    graphics.roundRect(-width / 2, -height / 2, width, height, 14);
    graphics.fill();
    if (selected) {
      graphics.fillColor = new Color(255, 222, 96, 36);
      graphics.roundRect(-width / 2 + 8, -height / 2 + 8, width - 16, height - 16, 10);
      graphics.fill();
    }
    graphics.strokeColor = selected ? new Color(255, 224, 116, 255) : new Color(92, 214, 255, 160);
    graphics.lineWidth = selected ? 3 : 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 14);
    graphics.stroke();
    return node;
  }

  private createActionButton(text: string, x: number, y: number, width: number, height: number, color: Color, onClick: () => void, parent = this.node): void {
    const node = new Node(`${text}Button`);
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const graphics = node.addComponent(Graphics);
    graphics.fillColor = color;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.fill();
    graphics.strokeColor = new Color(220, 248, 255, 210);
    graphics.lineWidth = 2;
    graphics.roundRect(-width / 2, -height / 2, width, height, 18);
    graphics.stroke();
    this.attachButton(node, () => {
      const sfx = text.includes('开始') || text.includes('出海') ? 'audio/sfx/ui_start_gold' : text.includes('领') ? 'audio/sfx/reward_claim_gold' : 'audio/sfx/ui_click_soft';
      AudioManager.playSfx(sfx, sfx === 'audio/sfx/ui_click_soft' ? 0.58 : 0.78, sfx === 'audio/sfx/ui_click_soft' ? 'normal' : 'important', 0.08);
      onClick();
    });
    const labelWidth = Math.max(12, width - 10);
    const labelHeight = Math.max(12, height - 8);
    const label = this.createLabel(text, 0, 0, this.getButtonFontSize(text, labelWidth, labelHeight), new Color(255, 252, 232, 255), labelWidth, labelHeight, node);
    label.horizontalAlign = HorizontalTextAlignment.CENTER;
  }

  private attachButton(node: Node, onClick: () => void): void {
    const button = node.addComponent(Button);
    button.transition = Button.Transition.SCALE;
    button.zoomScale = 0.94;
    node.on(Button.EventType.CLICK, onClick, this);
  }

  private createLabel(text: string, x: number, y: number, fontSize: number, color: Color, width: number, height: number, parent = this.node): Label {
    const node = new Node('Label');
    node.layer = parent.layer;
    node.setParent(parent);
    node.setPosition(new Vec3(x, y, 0));
    node.addComponent(UITransform).setContentSize(width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.color = color;
    label.fontSize = fontSize;
    label.lineHeight = this.getSafeLineHeight(fontSize, height);
    label.enableWrapText = true;
    label.overflow = Label.Overflow.SHRINK;
    return label;
  }

  private createLeftLabel(text: string, left: number, y: number, fontSize: number, color: Color, width: number, height: number, parent = this.node): Label {
    const label = this.createLabel(text, left + width / 2, y, fontSize, color, width, height, parent);
    label.horizontalAlign = HorizontalTextAlignment.LEFT;
    return label;
  }

  private createRightLabel(text: string, right: number, y: number, fontSize: number, color: Color, width: number, height: number, parent = this.node): Label {
    const label = this.createLabel(text, right - width / 2, y, fontSize, color, width, height, parent);
    label.horizontalAlign = HorizontalTextAlignment.RIGHT;
    return label;
  }

  private getButtonFontSize(text: string, width: number, height: number): number {
    const maxByHeight = Math.min(24, Math.max(12, height - 5));
    const units = this.measureTextUnits(text);
    const maxByWidth = units > 0 ? Math.floor((width * 0.94) / units) : maxByHeight;
    return Math.max(12, Math.min(maxByHeight, maxByWidth));
  }

  private getSafeLineHeight(fontSize: number, height: number): number {
    const safeForGlyph = Math.ceil(fontSize * 1.25);
    return Math.min(Math.max(fontSize + 4, height - 2), safeForGlyph);
  }

  private getSpecialBadgeText(special: string): string {
    const badges: Record<string, string> = {
      treasure: '宝',
      bomb: '爆',
      freeze: '冰',
      lightning: '电',
      multiplier: '倍',
      shield: '盾',
    };
    return badges[special] ?? special.slice(0, 1);
  }

  private getFishSetProgress(set: FishSetConfig): number {
    return set.fishIds.filter((fishId) => (this.options.fishCollection[fishId]?.catchCount ?? 0) > 0).length;
  }

  private formatDateKey(timestamp: number): string {
    const date = new Date(timestamp);
    const month = `${date.getMonth() + 1}`.padStart(2, '0');
    const day = `${date.getDate()}`.padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }

  private getLeaderboardCompareText(size: number, baseSize: number): string {
    const ratio = baseSize > 0 ? size / baseSize : 1;
    if (ratio >= 1.18) {
      return '好友领先';
    }
    if (ratio >= 1.08) {
      return '房间前列';
    }
    return '个人纪录';
  }

  private formatMapDetail(theme: SceneThemeConfig): string {
    const unlock = theme.unlockScore && theme.unlockScore > 0 ? ` | 解锁积分 ${theme.unlockScore}` : '';
    return `当前：${theme.name} · 推荐 ${theme.recommendedCannonLevel ?? 1}x · ${this.formatThemeSummary(theme, true)}${unlock}`;
  }

  private formatThemeSummary(theme: SceneThemeConfig, compact = false): string {
    if (theme.id === 'reef_day') {
      return compact ? '小鱼成群 · 海龟/Boss奖励' : '浅海小鱼成群，海龟/Boss 惊喜奖励';
    }
    return this.shortenText(theme.specialOutput ?? '均衡鱼群收益', compact ? 15 : 24);
  }

  private formatCompactThemeName(theme: SceneThemeConfig): string {
    if (theme.id === 'deep_shipwreck_01') {
      return '深海一';
    }
    if (theme.id === 'deep_shipwreck_02') {
      return '深海二';
    }
    if (theme.id === 'deep_shipwreck_03') {
      return '深海三';
    }
    return theme.name.replace('海域', '');
  }

  private formatActivityDetail(description: string, progressText: string, endsInText: string, variantText: string, exclusiveText: string): string {
    const shortEnds = endsInText.replace(/^剩余\s*/, '余').replace(/\s+/g, '');
    const shortExclusive = exclusiveText ? this.shortenText(exclusiveText.replace(/^ · /, ''), 8) : '';
    return [this.shortenText(description, 10), progressText, shortEnds, shortExclusive].filter(Boolean).join(' · ');
  }

  private formatCompactServerUrl(url: string): string {
    return url.replace(/^wss?:\/\//, '').replace(/^https?:\/\//, '');
  }

  private shortenText(text: string, maxUnits: number): string {
    let units = 0;
    let result = '';
    for (const character of text) {
      const nextUnits = units + this.measureTextUnits(character);
      if (nextUnits > maxUnits) {
        return `${result}…`;
      }
      result += character;
      units = nextUnits;
    }
    return result;
  }

  private measureTextUnits(text: string): number {
    return Array.from(text).reduce((total, character) => {
      const code = character.codePointAt(0) ?? 0;
      if (code > 0x2e80) {
        return total + 1;
      }
      if (/[A-Z0-9]/.test(character)) {
        return total + 0.62;
      }
      if (/[a-z]/.test(character)) {
        return total + 0.55;
      }
      if (/\s/.test(character)) {
        return total + 0.32;
      }
      return total + 0.5;
    }, 0);
  }

  private formatFishDetail(fish: FishConfig): string {
    const specialNames: Record<string, string> = {
      treasure: '宝藏',
      bomb: '炸弹',
      freeze: '冰冻',
      lightning: '闪电',
      multiplier: '倍率',
      shield: '护盾',
    };
    const special = fish.special ? ` | ${specialNames[fish.special] ?? fish.special}` : '';
    const collection = this.options.fishCollection[fish.id];
    const stars = this.getFishStars(collection?.catchCount ?? 0);
    const sizeRecord = collection?.largestSize ? ` | 尺寸记录 ${collection.largestSize.toFixed(1)}` : '';
    const bossReport = this.options.bossReports[fish.id];
    const boss = fish.sizeBand === 'boss' ? ` | Boss 战报 ${bossReport ? `击败${bossReport.defeatCount}次/弱点${bossReport.weakPointHits}次/最快${bossReport.fastestSeconds || '-'}s` : '待解锁'}` : '';
    const comboTips = fish.special ? ConfigService.getSpecialCombos()
      .filter((combo) => combo.firstSpecial === fish.special || combo.secondSpecial === fish.special)
      .map((combo) => `${combo.title}${this.options.specialComboRecords[combo.id] ? `x${this.options.specialComboRecords[combo.id].triggerCount}` : this.options.seenTips[`combo:${combo.id}`] ? '已见' : '未触发'}`)
      .join(' / ') : '';
    const combo = comboTips ? ` | 组合 ${comboTips}` : '';
    const caught = collection ? ` | ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} | 已捕 ${collection.catchCount} 次${sizeRecord}${collection.firstRewardClaimed ? ' | 奖励已领' : ' | 首捕奖励可领'}` : ' | 未捕获';
    const archive = fish.archive ? ` | ${fish.archive.habitat} | ${fish.archive.collectorNote}` : '';
    return `${fish.name}${boss} | ${fish.rarity} | T${fish.tier} | 体型 ${fish.sizeBand} | 分数 ${fish.score} | 金币 ${fish.coinReward}${special}${combo}${caught}${archive}`;
  }

  private getFishStars(catchCount: number): number {
    if (catchCount >= 30) {
      return 3;
    }
    if (catchCount >= 10) {
      return 2;
    }
    if (catchCount > 0) {
      return 1;
    }
    return 0;
  }

  private formatCannonDetail(config: CannonLevelConfig): string {
    const owned = config.level <= this.options.ownedCannonLevel ? '已拥有' : `升级到 ${config.level}x 后可用`;
    return `${owned}：扣费 ${config.fireCost}，伤害 ${config.damage}，网半径 ${config.netRadius}，开始捕鱼后生效。`;
  }

  private changeBgmVolume(delta: number): void {
    this.bgmVolume = this.clampVolume(this.bgmVolume + delta);
    AudioManager.setBgmVolume(this.bgmVolume);
    this.notifySettingsViewChanged();
    this.showSettingsPanel();
  }

  private changeSfxVolume(delta: number): void {
    this.sfxVolume = this.clampVolume(this.sfxVolume + delta);
    AudioManager.setSfxVolume(this.sfxVolume);
    this.notifySettingsViewChanged();
    this.showSettingsPanel();
  }

  private toggleMuted(): void {
    this.muted = !this.muted;
    AudioManager.setMuted(this.muted);
    this.notifySettingsViewChanged();
    this.showSettingsPanel();
  }

  private toggleQualityMode(): void {
    this.qualityMode = this.qualityMode === 'low' ? 'high' : 'low';
    this.notifySettingsViewChanged();
    this.showSettingsPanel();
  }

  private notifySettingsViewChanged(): void {
    this.options.onSettingsViewChanged({
      bgmVolume: this.bgmVolume,
      sfxVolume: this.sfxVolume,
      muted: this.muted,
      qualityMode: this.qualityMode,
    });
  }

  private playTestSfx(): void {
    const fireSfx = this.options.cannonLevels[0]?.visual?.fireSfx;
    AudioManager.playSfx(fireSfx);
    this.statusLabel.string = fireSfx ? '已播放试听音效。' : '没有配置可试听的音效。';
  }

  private clampVolume(value: number): number {
    return Math.max(0, Math.min(1, Math.round(value * 10) / 10));
  }
}
