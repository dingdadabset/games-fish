export type FishSizeBand = 'tiny' | 'small' | 'mid' | 'big' | 'huge' | 'boss';
export type FishRarity = 'common' | 'uncommon' | 'rare' | 'elite' | 'legend';
export type FishFamily =
  | 'tropical'
  | 'lantern'
  | 'puffer'
  | 'turtle'
  | 'octopus'
  | 'shark'
  | 'ray'
  | 'crab'
  | 'deepsea'
  | 'mythic';

export type FishBehaviorTag = 'fast_escape' | 'circle' | 'dash' | 'split' | 'summon' | 'guard' | 'tide_runner';

export interface FishArchiveConfig {
  story: string;
  habitat: string;
  collectorNote: string;
  trait?: string;
}

export interface FishConfig {
  id: string;
  name: string;
  family: FishFamily;
  tier: number;
  rarity: FishRarity;
  sizeBand: FishSizeBand;
  color: string;
  radius: number;
  speed: number;
  hp: number;
  score: number;
  coinReward: number;
  amplitude: number;
  frequency: number;
  spawnWeight: number;
  minPhase: number;
  maxPhase: number;
  catchBase: number;
  special?: 'treasure' | 'bomb' | 'freeze' | 'lightning' | 'multiplier' | 'shield';
  specialRadius?: number;
  specialReward?: number;
  specialMultiplier?: number;
  specialDuration?: number;
  shieldHits?: number;
  behaviorTags?: FishBehaviorTag[];
  exclusiveThemes?: string[];
  collectionSetIds?: string[];
  rareSizeShowcase?: boolean;
  archive?: FishArchiveConfig;
  visual?: FishVisualConfig;
}

export interface CannonLevelConfig {
  level: number;
  fireCost: number;
  bulletSpeed: number;
  cooldown: number;
  bulletRadius: number;
  damage: number;
  netRadius: number;
  captureBonus: number;
  visual?: CannonVisualConfig;
}

export interface CannonUnlockMaterialCost {
  materialId: string;
  count: number;
}

export interface CannonUnlockConfig {
  level: number;
  unlockCoins: number;
  requireScore: number;
  requireThemeId?: string;
  requireChallengeStars: number;
  requireMaterials: CannonUnlockMaterialCost[];
}

export interface DifficultyPhaseConfig {
  phase: number;
  minScore: number;
  maxScore: number;
  spawnInterval: number;
  speedMultiplier: number;
  rareFishWeight: number;
  schoolChance: number;
}

export interface SpawnWaveConfig {
  phase: number;
  fishIds?: string[];
  families?: FishFamily[];
  rarities?: FishRarity[];
  sizeBands?: FishSizeBand[];
  minTier?: number;
  maxTier?: number;
  schoolMin: number;
  schoolMax: number;
  gap: number;
}

export interface FishTideConfig {
  id: string;
  phase: number;
  label: string;
  chance: number;
  cooldown: number;
  maxActiveFish: number;
  countMin: number;
  countMax: number;
  gap: number;
  laneCount: number;
  fishIds?: string[];
  families?: FishFamily[];
  rarities?: FishRarity[];
  sizeBands?: FishSizeBand[];
  minTier?: number;
  maxTier?: number;
  formation?: 'parallel' | 'fan' | 'staggered';
  rewardMultiplier?: number;
}

export interface RuntimeSpawn {
  fishId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  facing: 1 | -1;
  delay: number;
  tideId?: string;
}

export interface SpawnTickResult {
  spawns: RuntimeSpawn[];
  tideWarning?: {
    id: string;
    label: string;
  };
  tideStarted?: {
    id: string;
    label: string;
    count: number;
  };
}

export interface SequenceClipConfig {
  folder: string;
  framePrefix: string;
  frameCount: number;
  fps: number;
  loop?: boolean;
}

export interface FishSkeletonConfig {
  folder: string;
  motionProfile?: 'swim' | 'armored';
  parts: {
    body: string;
    head?: string;
    tail?: string;
    topFin?: string;
    bottomFin?: string;
    sideFin?: string;
  };
  headPivot?: {
    x: number;
    y: number;
  };
  tailPivot?: {
    x: number;
    y: number;
  };
  topFinPivot?: {
    x: number;
    y: number;
  };
  bottomFinPivot?: {
    x: number;
    y: number;
  };
  sideFinPivot?: {
    x: number;
    y: number;
  };
  tailSwingDeg?: number;
  finSwingDeg?: number;
  bodyBob?: number;
  bodyRollDeg?: number;
  swimRate?: number;
}

export interface FishVisualConfig {
  size: FishSizeBand;
  icon: string;
  shadow?: string;
  shadowScale?: number;
  swim: SequenceClipConfig;
  hit?: SequenceClipConfig;
  die?: SequenceClipConfig;
  skeleton?: FishSkeletonConfig;
  hitEffectId: string;
  catchEffectId: string;
  deathEffectId: string;
  facing?: 'left' | 'right';
}

export interface CannonVisualConfig {
  fullSprite?: string;
  baseSprite: string;
  barrelSprite: string;
  bulletSprite: string;
  netSprite: string;
  muzzleEffectId: string;
  bulletTrailEffectId?: string;
  upgradeIcon: string;
  fireSfx: string;
}

export interface CannonStarConfig {
  level: number;
  maxStars: number;
  costs: number[];
  damageBonusPerStar: number;
  captureBonusPerStar: number;
  netRadiusBonusPerStar: number;
}

export interface CannonSkinConfig {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  unlockCost: number;
  visual: Partial<CannonVisualConfig>;
  coinRewardBonus?: number;
  captureBonus?: number;
}

export interface CannonSkillConfig {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  unlockCost: number;
  cooldown: number;
  duration: number;
  effectType: 'wide_net' | 'rapid_fire' | 'freeze_wave' | 'coin_focus';
  icon?: string;
}

export interface CannonArchetypeConfig {
  id: string;
  name: string;
  description: string;
  requiredLevel: number;
  unlockCost: number;
  damageMultiplier: number;
  cooldownMultiplier: number;
  netRadiusMultiplier: number;
  captureBonus: number;
  recommendedThemeIds: string[];
  trialChallengeId?: string;
}

export interface LoadoutSaveData {
  cannonLevel: number;
  skinId: string;
  skillId: string;
  archetypeId: string;
}

export type AchievementSource = 'caughtFish' | 'bossCaught' | 'challengeStars' | 'mapMasteryLevel' | 'specialCombo' | 'cannonLevel' | 'collectionCount';

export interface AchievementConfig {
  id: string;
  title: string;
  description: string;
  source: AchievementSource;
  target: number;
  rewardCoins: number;
  badgeId: string;
}

export interface FishSetConfig {
  id: string;
  title: string;
  description: string;
  fishIds: string[];
  reward: number;
}

export interface FeatureFlagsConfig {
  cannonStars: boolean;
  cannonSkins: boolean;
  cannonSkills: boolean;
  fishSetRewards: boolean;
  activityCenter: boolean;
  multiplayerSeason: boolean;
  analyticsDashboard: boolean;
  remoteConfig: boolean;
  cannonArchetypes?: boolean;
  showcaseCabinet?: boolean;
  achievements?: boolean;
  contentPreview?: boolean;
}

export interface EconomyFishRowConfig {
  fishId: string;
  multiplier: number;
  catchBase: number;
  coinReward: number;
  expectedReturn1x: number;
  riskBand: 'stable' | 'swing' | 'jackpot';
}

export interface EconomyCannonRowConfig {
  level: number;
  fireCost: number;
  cooldown: number;
  spendPerMinute: number;
}

export interface EconomyRewardRowConfig {
  source: string;
  reward: number;
  dailyLimit?: number;
}

export interface EconomyRiskProfileConfig {
  id: string;
  title: string;
  phase: number;
  cannonLevels: number[];
  averageSpendPerMinute: number;
  averageReturnPerMinute: number;
  bankruptRisk: 'low' | 'medium' | 'high';
  highMultiplierVolatility: 'low' | 'medium' | 'high';
  tuningNote: string;
}

export interface EconomyConfig {
  version: number;
  notes: string;
  cannonRows: EconomyCannonRowConfig[];
  fishRows: EconomyFishRowConfig[];
  taskRewards: EconomyRewardRowConfig[];
  reliefRewards: EconomyRewardRowConfig[];
  activityRewards: EconomyRewardRowConfig[];
  riskProfiles: EconomyRiskProfileConfig[];
}

export interface EffectConfig {
  id: string;
  name: string;
  type: 'sequence' | 'particle' | 'overlay';
  folder?: string;
  framePrefix?: string;
  frameCount?: number;
  fps?: number;
  loop?: boolean;
  sprite?: string;
  duration?: number;
  tint?: string;
  sfx?: string;
  layer?: 'normal_hit' | 'rare_hit' | 'boss_hit' | 'catch' | 'muzzle' | 'bullet' | 'ambient';
  radius?: number;
  ringCount?: number;
  shakePower?: number;
}

export interface UIButtonSkinConfig {
  id: string;
  normal: string;
  pressed?: string;
  disabled?: string;
}

export interface UIHudConfig {
  coinIcon: string;
  autoIcon: string;
  lockIcon: string;
  skillIcon: string;
  cannonUpgradeIcon: string;
  bitmapFont: string;
}

export interface UIConfig {
  hud: UIHudConfig;
  buttons: UIButtonSkinConfig[];
  panels: Record<string, string>;
  lobbyHero?: string;
  tabIcons?: Record<string, string>;
  fishIcons: Record<string, string>;
}

export interface SceneLayerConfig {
  name: string;
  sprite: string;
  zIndex: number;
  speed: number;
  tiling?: boolean;
}

export interface SceneThemeConfig {
  id: string;
  name: string;
  designResolution: {
    width: number;
    height: number;
  };
  bgm: string;
  layers: SceneLayerConfig[];
  ambientEffectIds: string[];
  tag?: string;
  recommendedCannonLevel?: number;
  specialOutput?: string;
  unlockScore?: number;
  exclusiveFishIds?: string[];
  previewSprite?: string;
}

export interface MapWeatherEventConfig {
  id: string;
  label: string;
  chance: number;
  durationSeconds: number;
  speedMultiplier?: number;
  rareFishWeightBonus?: number;
  fishTideChanceBonus?: number;
  bossRewardBonus?: number;
  hint: string;
}

export interface MapZoneConfig {
  id: string;
  label: string;
  type: 'reward' | 'danger';
  durationSeconds: number;
  rewardMultiplier?: number;
  bossRewardBonus?: number;
  radius: number;
  hint: string;
}

export interface MapTaskConfig {
  id: string;
  title: string;
  target: number;
  source: 'caughtFish' | 'earnedCoins' | 'fishTideCount' | 'bossCaught' | 'treasureCaught';
  rewardXp: number;
}

export interface MapMasteryRewardConfig {
  level: number;
  title: string;
  coins: number;
}

export interface MapEcosystemConfig {
  themeId: string;
  weatherEvents: MapWeatherEventConfig[];
  zones: MapZoneConfig[];
  tasks: MapTaskConfig[];
  masteryRewards: MapMasteryRewardConfig[];
}

export type ActivityProgressSource = 'login' | 'battle_count' | 'caught_fish' | 'fish_tide' | 'boss_caught' | 'rare_caught' | 'collection_count' | 'score_earned';

export interface ActivityBoostConfig {
  sceneThemeId?: string;
  coinMultiplier?: number;
  fishTideChanceBonus?: number;
  bossRewardBonus?: number;
  taskRewardMultiplier?: number;
}

export interface ActivityChainStepConfig {
  id: string;
  title: string;
  progressSource: ActivityProgressSource;
  target: number;
}

export interface ActivityExclusiveRewardConfig {
  avatarFrameId?: string;
  cannonSkinId?: string;
  fishCardId?: string;
  titleId?: string;
}

export interface ActivityAbTestConfig {
  experimentId: string;
  variants: string[];
}

export interface ActivityConfig {
  id: string;
  title: string;
  tag: string;
  description: string;
  reward: number;
  active: boolean;
  unlockScore?: number;
  bonusType: 'weekend_tide' | 'boss_day' | 'festival_skin' | 'limited_collection';
  templateType?: 'login' | 'cumulative' | 'limited_boss' | 'limited_collection' | 'map_boost' | 'task_chain';
  startAt?: string;
  endAt?: string;
  progressSource?: ActivityProgressSource;
  target?: number;
  chainSteps?: ActivityChainStepConfig[];
  finalChestReward?: number;
  exclusiveReward?: ActivityExclusiveRewardConfig;
  abTest?: ActivityAbTestConfig;
  boosts?: ActivityBoostConfig;
  settlementMessage?: string;
}

export type ChallengeMode = 'timed_catch' | 'boss_hunt' | 'precision_trial' | 'survival_streak';
export type ChallengeMetric = 'caughtFish' | 'earnedCoins' | 'bossCaught' | 'precisionScore' | 'noBankruptcyStreak';

export interface ChallengeStarRuleConfig {
  stars: number;
  metric: ChallengeMetric;
  target: number;
}

export interface ChallengeRewardConfig {
  stars: number;
  coins: number;
  materialId?: string;
  materialCount?: number;
  titleId?: string;
}

export interface ChallengeConfig {
  id: string;
  title: string;
  description: string;
  mode: ChallengeMode;
  active: boolean;
  themeId: string;
  unlockScore: number;
  durationSeconds: number;
  cannonLevelCap: number;
  targetFishIds?: string[];
  starRules: ChallengeStarRuleConfig[];
  rewards: ChallengeRewardConfig[];
  trialArchetypeId?: string;
}

export interface BossPhaseStepConfig {
  id: string;
  label: string;
  triggerHits: number;
  durationSeconds: number;
  captureBonus?: number;
  materialBonus?: number;
  shieldBonusHits?: number;
  speedMultiplier?: number;
  summonFishId?: string;
  summonCount?: number;
  hint: string;
}

export interface BossPhaseConfig {
  fishId: string;
  phases: BossPhaseStepConfig[];
}

export interface SpecialComboConfig {
  id: string;
  title: string;
  firstSpecial: NonNullable<FishConfig['special']>;
  secondSpecial: NonNullable<FishConfig['special']>;
  windowSeconds: number;
  rewardBonus: number;
  hint: string;
}
