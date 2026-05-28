import { sys } from 'cc';
import type { LoadoutSaveData } from './types';

export type GuestAudioSaveData = {
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
};

export type DailyTaskSaveData = {
  date: string;
  tasks: Record<string, {
    progress: number;
    claimed: boolean;
  }>;
};

export type FishCollectionEntry = {
  firstCaughtAt?: number;
  catchCount: number;
  largestSize?: number;
  firstRewardClaimed?: boolean;
};

export type RareSizeRecord = {
  fishId: string;
  size: number;
  caughtAt: number;
};

export type ActivityAbVariantSaveData = Record<string, string>;

export type ChallengeProgressSaveData = Record<string, {
  bestStars: number;
  bestMetric: number;
  completedAt?: number;
}>;

export type PrecisionStatsSaveData = {
  bestScore: number;
  totalScore: number;
  bestChallengeId?: string;
};

export type MapMasterySaveData = Record<string, {
  xp: number;
  level: number;
  weatherEvents: Record<string, number>;
  zones: Record<string, number>;
  tasks: Record<string, number>;
  bossDefeats: number;
  maxFishSize: number;
  rewardClaims: Record<string, boolean>;
}>;

export type BossReportSaveData = Record<string, {
  defeatCount: number;
  fastestSeconds: number;
  highestContribution: number;
  weakPointHits: number;
  maxSize: number;
  seenPhases: Record<string, boolean>;
}>;

export type SpecialComboSaveData = Record<string, {
  triggerCount: number;
  lastTriggeredAt?: number;
}>;

export type AchievementSaveData = Record<string, {
  progress: number;
  claimed: boolean;
}>;

export type ShowcaseCabinetSaveData = {
  featuredFishIds: string[];
  featuredAchievementIds: string[];
};

export type TrackedGoalSaveData = {
  type: 'challenge' | 'fish_set' | 'map_task' | 'daily' | 'weekly' | 'activity' | 'achievement';
  id: string;
  targetId?: string;
  updatedAt: number;
};

export type GrowthPlanSaveData = {
  startedAt: number;
  checkins: Record<string, boolean>;
};

export type GuestSaveData = {
  version: 1;
  mode: 'guest';
  guestId: string;
  selectedThemeId: string;
  selectedInitialCannonLevel: number;
  ownedCannonLevel: number;
  score: number;
  coins: number;
  tutorialCompleted: boolean;
  tutorialRewardClaimed: boolean;
  firstBattleCompleted: boolean;
  dailyTasks: DailyTaskSaveData;
  weeklyTasks: DailyTaskSaveData;
  fishCollection: Record<string, FishCollectionEntry>;
  fishCollectionMilestones: Record<string, boolean>;
  cannonStars: Record<string, number>;
  ownedCannonSkins: string[];
  equippedCannonSkinId: string;
  unlockedSkills: string[];
  equippedSkillId: string;
  fishSetRewardsClaimed: Record<string, boolean>;
  cannonMaterials: Record<string, number>;
  materialDrops: Record<string, number>;
  fishDisplayWall: string[];
  rareSizeRecords: Record<string, RareSizeRecord>;
  roomPoints: number;
  seasonRewardClaims: Record<string, boolean>;
  avatarId: string;
  titleId: string;
  unlockedTitleIds: string[];
  ownedAvatarFrameIds: string[];
  equippedAvatarFrameId: string;
  ownedFishCardIds: string[];
  activityClaims: Record<string, boolean>;
  activityProgress: Record<string, number>;
  activityAbVariants: ActivityAbVariantSaveData;
  challengeProgress: ChallengeProgressSaveData;
  challengeRewardClaims: Record<string, boolean>;
  precisionStats: PrecisionStatsSaveData;
  noBankruptcyStreak: number;
  mapMastery: MapMasterySaveData;
  bossReports: BossReportSaveData;
  specialComboRecords: SpecialComboSaveData;
  seenTips: Record<string, boolean>;
  cannonArchetypes: Record<string, boolean>;
  activeCannonArchetypeId: string;
  loadouts: Record<string, LoadoutSaveData>;
  activeLoadoutId: string;
  showcaseCabinet: ShowcaseCabinetSaveData;
  achievements: AchievementSaveData;
  trackedGoal?: TrackedGoalSaveData;
  growthPlanState: GrowthPlanSaveData;
  qualityMode: 'high' | 'low';
  audio: GuestAudioSaveData;
  updatedAt: number;
};

const STORAGE_KEY = 'capture_fish_guest_save_v1';
const GUEST_ID_STORAGE_KEY = 'capture_fish_guest_id_v1';

export class GuestSaveService {
  static createDefault(): GuestSaveData {
    return {
      version: 1,
      mode: 'guest',
      guestId: this.getOrCreateGuestId(),
      selectedThemeId: 'reef_day',
      selectedInitialCannonLevel: 1,
      ownedCannonLevel: 3,
      score: 0,
      coins: 1000,
      tutorialCompleted: false,
      tutorialRewardClaimed: false,
      firstBattleCompleted: false,
      dailyTasks: this.createDefaultDailyTasks(),
      weeklyTasks: this.createDefaultWeeklyTasks(),
      fishCollection: {},
      fishCollectionMilestones: {},
      cannonStars: {},
      ownedCannonSkins: ['reef_guardian'],
      equippedCannonSkinId: 'reef_guardian',
      unlockedSkills: [],
      equippedSkillId: '',
      fishSetRewardsClaimed: {},
      cannonMaterials: {},
      materialDrops: {},
      fishDisplayWall: [],
      rareSizeRecords: {},
      roomPoints: 0,
      seasonRewardClaims: {},
      avatarId: 'rookie_fisher',
      titleId: 'newcomer',
      unlockedTitleIds: ['newcomer'],
      ownedAvatarFrameIds: ['default_frame'],
      equippedAvatarFrameId: 'default_frame',
      ownedFishCardIds: [],
      activityClaims: {},
      activityProgress: {},
      activityAbVariants: {},
      challengeProgress: {},
      challengeRewardClaims: {},
      precisionStats: { bestScore: 0, totalScore: 0 },
      noBankruptcyStreak: 0,
      mapMastery: {},
      bossReports: {},
      specialComboRecords: {},
      seenTips: {},
      cannonArchetypes: { balanced_core: true },
      activeCannonArchetypeId: 'balanced_core',
      loadouts: {
        slot_1: { cannonLevel: 1, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
        slot_2: { cannonLevel: 3, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
      },
      activeLoadoutId: 'slot_1',
      showcaseCabinet: { featuredFishIds: [], featuredAchievementIds: [] },
      achievements: {},
      trackedGoal: undefined,
      growthPlanState: { startedAt: Date.now(), checkins: {} },
      qualityMode: 'high',
      audio: {
        bgmVolume: 0.68,
        sfxVolume: 0.86,
        muted: false,
      },
      updatedAt: Date.now(),
    };
  }

  static load(): GuestSaveData {
    try {
      const raw = sys.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return this.createDefault();
      }
      return this.normalize(JSON.parse(raw));
    } catch (error) {
      console.warn('Failed to load guest save', error);
      return this.createDefault();
    }
  }

  static createFreshGuestSave(previous?: Partial<GuestSaveData>): GuestSaveData {
    const next = this.createDefault();
    return {
      ...next,
      guestId: previous?.guestId || this.getOrCreateGuestId(),
      qualityMode: previous?.qualityMode === 'low' ? 'low' : next.qualityMode,
      audio: previous?.audio ? {
        bgmVolume: this.clampVolume(previous.audio.bgmVolume, next.audio.bgmVolume),
        sfxVolume: this.clampVolume(previous.audio.sfxVolume, next.audio.sfxVolume),
        muted: typeof previous.audio.muted === 'boolean' ? previous.audio.muted : next.audio.muted,
      } : next.audio,
      updatedAt: Date.now(),
    };
  }

  static save(data: GuestSaveData): GuestSaveData {
    const normalized = this.normalize({ ...data, updatedAt: Date.now() });
    try {
      sys.localStorage.setItem(GUEST_ID_STORAGE_KEY, normalized.guestId);
      sys.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch (error) {
      console.warn('Failed to save guest data', error);
    }
    return normalized;
  }

  static patch(patch: Partial<GuestSaveData>): GuestSaveData {
    const current = this.load();
    return this.save({
      ...current,
      ...patch,
      audio: {
        ...current.audio,
        ...(patch.audio ?? {}),
      },
    });
  }

  static saveSelection(themeId: string, cannonLevel: number): GuestSaveData {
    return this.patch({
      selectedThemeId: themeId,
      selectedInitialCannonLevel: cannonLevel,
    });
  }

  static saveEconomy(score: number, coins: number): GuestSaveData {
    return this.patch({ score, coins });
  }

  static saveAudio(audio: GuestAudioSaveData): GuestSaveData {
    return this.patch({ audio });
  }

  private static createGuestId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `guest_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  private static getOrCreateGuestId(): string {
    const existing = sys.localStorage.getItem(GUEST_ID_STORAGE_KEY);
    if (existing) {
      return existing;
    }
    const guestId = this.createGuestId();
    try {
      sys.localStorage.setItem(GUEST_ID_STORAGE_KEY, guestId);
    } catch (error) {
      console.warn('Failed to persist guest id', error);
    }
    return guestId;
  }

  private static normalize(value: unknown): GuestSaveData {
    const fallback = this.createDefault();
    const data = (value && typeof value === 'object' ? value : {}) as Partial<GuestSaveData>;
    const audio = (data.audio && typeof data.audio === 'object' ? data.audio : {}) as Partial<GuestAudioSaveData>;
    const selectedInitialCannonLevel = this.toNonNegativeInteger(data.selectedInitialCannonLevel, fallback.selectedInitialCannonLevel);
    const ownedCannonLevel = Math.max(fallback.ownedCannonLevel, this.toNonNegativeInteger(data.ownedCannonLevel, selectedInitialCannonLevel));
    return {
      version: 1,
      mode: 'guest',
      guestId: typeof data.guestId === 'string' && data.guestId ? data.guestId : this.getOrCreateGuestId(),
      selectedThemeId: typeof data.selectedThemeId === 'string' && data.selectedThemeId ? data.selectedThemeId : fallback.selectedThemeId,
      selectedInitialCannonLevel: Math.min(selectedInitialCannonLevel, ownedCannonLevel),
      ownedCannonLevel,
      score: this.toNonNegativeInteger(data.score, fallback.score),
      coins: this.toNonNegativeInteger(data.coins, fallback.coins),
      tutorialCompleted: typeof data.tutorialCompleted === 'boolean' ? data.tutorialCompleted : fallback.tutorialCompleted,
      tutorialRewardClaimed: typeof data.tutorialRewardClaimed === 'boolean' ? data.tutorialRewardClaimed : fallback.tutorialRewardClaimed,
      firstBattleCompleted: typeof data.firstBattleCompleted === 'boolean' ? data.firstBattleCompleted : fallback.firstBattleCompleted,
      dailyTasks: this.normalizeDailyTasks(data.dailyTasks),
      weeklyTasks: this.normalizeWeeklyTasks(data.weeklyTasks),
      fishCollection: this.normalizeFishCollection(data.fishCollection),
      fishCollectionMilestones: this.normalizeBooleanRecord(data.fishCollectionMilestones),
      cannonStars: this.normalizeNumberRecord(data.cannonStars),
      ownedCannonSkins: this.normalizeStringList(data.ownedCannonSkins, fallback.ownedCannonSkins),
      equippedCannonSkinId: this.toStringValue(data.equippedCannonSkinId, fallback.equippedCannonSkinId),
      unlockedSkills: this.normalizeStringList(data.unlockedSkills, fallback.unlockedSkills),
      equippedSkillId: this.toStringValue(data.equippedSkillId, fallback.equippedSkillId),
      fishSetRewardsClaimed: this.normalizeBooleanRecord(data.fishSetRewardsClaimed),
      cannonMaterials: this.normalizeNumberRecord(data.cannonMaterials),
      materialDrops: this.normalizeNumberRecord(data.materialDrops),
      fishDisplayWall: this.normalizeStringList(data.fishDisplayWall, []),
      rareSizeRecords: this.normalizeRareSizeRecords(data.rareSizeRecords),
      roomPoints: this.toNonNegativeInteger(data.roomPoints, fallback.roomPoints),
      seasonRewardClaims: this.normalizeBooleanRecord(data.seasonRewardClaims),
      avatarId: this.toStringValue(data.avatarId, fallback.avatarId),
      titleId: this.toStringValue(data.titleId, fallback.titleId),
      unlockedTitleIds: this.normalizeStringList(data.unlockedTitleIds, fallback.unlockedTitleIds),
      ownedAvatarFrameIds: this.normalizeStringList(data.ownedAvatarFrameIds, fallback.ownedAvatarFrameIds),
      equippedAvatarFrameId: this.toStringValue(data.equippedAvatarFrameId, fallback.equippedAvatarFrameId),
      ownedFishCardIds: this.normalizeStringList(data.ownedFishCardIds, fallback.ownedFishCardIds),
      activityClaims: this.normalizeBooleanRecord(data.activityClaims),
      activityProgress: this.normalizeNumberRecord(data.activityProgress),
      activityAbVariants: this.normalizeStringRecord(data.activityAbVariants),
      challengeProgress: this.normalizeChallengeProgress(data.challengeProgress),
      challengeRewardClaims: this.normalizeBooleanRecord(data.challengeRewardClaims),
      precisionStats: this.normalizePrecisionStats(data.precisionStats),
      noBankruptcyStreak: this.toNonNegativeInteger(data.noBankruptcyStreak, fallback.noBankruptcyStreak),
      mapMastery: this.normalizeMapMastery(data.mapMastery),
      bossReports: this.normalizeBossReports(data.bossReports),
      specialComboRecords: this.normalizeSpecialComboRecords(data.specialComboRecords),
      seenTips: this.normalizeBooleanRecord(data.seenTips),
      cannonArchetypes: { balanced_core: true, ...this.normalizeBooleanRecord(data.cannonArchetypes) },
      activeCannonArchetypeId: this.toStringValue(data.activeCannonArchetypeId, fallback.activeCannonArchetypeId),
      loadouts: this.normalizeLoadouts(data.loadouts, fallback.loadouts),
      activeLoadoutId: this.toStringValue(data.activeLoadoutId, fallback.activeLoadoutId),
      showcaseCabinet: this.normalizeShowcaseCabinet(data.showcaseCabinet),
      achievements: this.normalizeAchievements(data.achievements),
      trackedGoal: this.normalizeTrackedGoal(data.trackedGoal),
      growthPlanState: this.normalizeGrowthPlanState(data.growthPlanState),
      qualityMode: data.qualityMode === 'low' ? 'low' : 'high',
      audio: {
        bgmVolume: audio.bgmVolume === 0.42 ? 0.68 : this.clampVolume(audio.bgmVolume, fallback.audio.bgmVolume),
        sfxVolume: this.clampVolume(audio.sfxVolume, fallback.audio.sfxVolume),
        muted: typeof audio.muted === 'boolean' ? audio.muted : fallback.audio.muted,
      },
      updatedAt: this.toNonNegativeInteger(data.updatedAt, fallback.updatedAt),
    };
  }

  private static createDefaultDailyTasks(): DailyTaskSaveData {
    return {
      date: this.getTodayKey(),
      tasks: {
        catch_30: { progress: 0, claimed: false },
        fever_1: { progress: 0, claimed: false },
        treasure_1: { progress: 0, claimed: false },
        high_level_hits_20: { progress: 0, claimed: false },
        tide_1: { progress: 0, claimed: false },
      },
    };
  }

  private static createDefaultWeeklyTasks(): DailyTaskSaveData {
    return {
      date: this.getWeekKey(),
      tasks: {
        weekly_catch_180: { progress: 0, claimed: false },
        weekly_rare_12: { progress: 0, claimed: false },
        weekly_tide_5: { progress: 0, claimed: false },
        weekly_active_chest: { progress: 0, claimed: false },
      },
    };
  }


  private static normalizeDailyTasks(value: unknown): DailyTaskSaveData {
    const fallback = this.createDefaultDailyTasks();
    const data = value && typeof value === 'object' ? value as Partial<DailyTaskSaveData> : {};
    if (data.date !== fallback.date || !data.tasks || typeof data.tasks !== 'object') {
      return fallback;
    }
    const tasks = { ...fallback.tasks };
    for (const [id, task] of Object.entries(data.tasks)) {
      if (!tasks[id] || !task || typeof task !== 'object') {
        continue;
      }
      const entry = task as { progress?: unknown; claimed?: unknown };
      tasks[id] = {
        progress: this.toNonNegativeInteger(entry.progress, tasks[id].progress),
        claimed: typeof entry.claimed === 'boolean' ? entry.claimed : tasks[id].claimed,
      };
    }
    return { date: fallback.date, tasks };
  }

  private static normalizeWeeklyTasks(value: unknown): DailyTaskSaveData {
    const fallback = this.createDefaultWeeklyTasks();
    const data = value && typeof value === 'object' ? value as Partial<DailyTaskSaveData> : {};
    if (data.date !== fallback.date || !data.tasks || typeof data.tasks !== 'object') {
      return fallback;
    }
    const tasks = { ...fallback.tasks };
    for (const [id, task] of Object.entries(data.tasks)) {
      if (!tasks[id] || !task || typeof task !== 'object') {
        continue;
      }
      const entry = task as { progress?: unknown; claimed?: unknown };
      tasks[id] = {
        progress: this.toNonNegativeInteger(entry.progress, tasks[id].progress),
        claimed: typeof entry.claimed === 'boolean' ? entry.claimed : tasks[id].claimed,
      };
    }
    return { date: fallback.date, tasks };
  }

  private static normalizeFishCollection(value: unknown): Record<string, FishCollectionEntry> {
    const result: Record<string, FishCollectionEntry> = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [fishId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const data = entry as Partial<FishCollectionEntry>;
      const catchCount = this.toNonNegativeInteger(data.catchCount, 0);
      if (catchCount <= 0) {
        continue;
      }
      result[fishId] = {
        catchCount,
        largestSize: this.toOptionalPositiveNumber(data.largestSize),
        firstCaughtAt: this.toOptionalTimestamp(data.firstCaughtAt),
        firstRewardClaimed: typeof data.firstRewardClaimed === 'boolean' ? data.firstRewardClaimed : false,
      };
    }
    return result;
  }


  private static normalizeBooleanRecord(value: unknown): Record<string, boolean> {
    const result: Record<string, boolean> = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [key, claimed] of Object.entries(value as Record<string, unknown>)) {
      if (claimed === true) {
        result[key] = true;
      }
    }
    return result;
  }

  private static normalizeNumberRecord(value: unknown): Record<string, number> {
    const result: Record<string, number> = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [key, numberValue] of Object.entries(value as Record<string, unknown>)) {
      const normalized = this.toNonNegativeInteger(numberValue, 0);
      if (normalized > 0) {
        result[key] = normalized;
      }
    }
    return result;
  }

  private static normalizeStringRecord(value: unknown): Record<string, string> {
    const result: Record<string, string> = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (typeof item === 'string' && item) {
        result[key] = item.slice(0, 64);
      }
    }
    return result;
  }

  private static normalizeTrackedGoal(value: unknown): TrackedGoalSaveData | undefined {
    const data = value && typeof value === 'object' ? value as Partial<TrackedGoalSaveData> : undefined;
    const validTypes: TrackedGoalSaveData['type'][] = ['challenge', 'fish_set', 'map_task', 'daily', 'weekly', 'activity', 'achievement'];
    if (!data || !validTypes.includes(data.type as TrackedGoalSaveData['type']) || typeof data.id !== 'string' || !data.id) {
      return undefined;
    }
    return {
      type: data.type as TrackedGoalSaveData['type'],
      id: data.id.slice(0, 80),
      targetId: typeof data.targetId === 'string' && data.targetId ? data.targetId.slice(0, 80) : undefined,
      updatedAt: this.toNonNegativeInteger(data.updatedAt, Date.now()),
    };
  }

  private static normalizeGrowthPlanState(value: unknown): GrowthPlanSaveData {
    const data = value && typeof value === 'object' ? value as Partial<GrowthPlanSaveData> : {};
    return {
      startedAt: this.toNonNegativeInteger(data.startedAt, Date.now()),
      checkins: this.normalizeBooleanRecord(data.checkins),
    };
  }

  private static normalizeChallengeProgress(value: unknown): ChallengeProgressSaveData {
    const result: ChallengeProgressSaveData = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [challengeId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const data = entry as { bestStars?: unknown; bestMetric?: unknown; completedAt?: unknown };
      const bestStars = Math.min(3, this.toNonNegativeInteger(data.bestStars, 0));
      const bestMetric = this.toNonNegativeInteger(data.bestMetric, 0);
      if (bestStars <= 0 && bestMetric <= 0) {
        continue;
      }
      result[challengeId] = {
        bestStars,
        bestMetric,
        completedAt: this.toOptionalTimestamp(data.completedAt),
      };
    }
    return result;
  }

  private static normalizePrecisionStats(value: unknown): PrecisionStatsSaveData {
    const data = value && typeof value === 'object' ? value as Partial<PrecisionStatsSaveData> : {};
    const bestChallengeId = typeof data.bestChallengeId === 'string' && data.bestChallengeId ? data.bestChallengeId : undefined;
    return {
      bestScore: this.toNonNegativeInteger(data.bestScore, 0),
      totalScore: this.toNonNegativeInteger(data.totalScore, 0),
      bestChallengeId,
    };
  }

  private static normalizeBossReports(value: unknown): BossReportSaveData {
    const result: BossReportSaveData = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [fishId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const data = entry as BossReportSaveData[string];
      result[fishId] = {
        defeatCount: this.toNonNegativeInteger(data.defeatCount, 0),
        fastestSeconds: this.toNonNegativeInteger(data.fastestSeconds, 0),
        highestContribution: this.toNonNegativeInteger(data.highestContribution, 0),
        weakPointHits: this.toNonNegativeInteger(data.weakPointHits, 0),
        maxSize: this.toNonNegativeInteger(data.maxSize, 0),
        seenPhases: this.normalizeBooleanRecord(data.seenPhases),
      };
    }
    return result;
  }

  private static normalizeSpecialComboRecords(value: unknown): SpecialComboSaveData {
    const result: SpecialComboSaveData = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [comboId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const data = entry as SpecialComboSaveData[string];
      const triggerCount = this.toNonNegativeInteger(data.triggerCount, 0);
      if (triggerCount <= 0) {
        continue;
      }
      result[comboId] = {
        triggerCount,
        lastTriggeredAt: this.toOptionalTimestamp(data.lastTriggeredAt),
      };
    }
    return result;
  }

  private static normalizeLoadouts(value: unknown, fallback: Record<string, LoadoutSaveData>): Record<string, LoadoutSaveData> {
    const result: Record<string, LoadoutSaveData> = { ...fallback };
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [slotId, entry] of Object.entries(value as Record<string, Partial<LoadoutSaveData>>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      result[slotId] = {
        cannonLevel: this.toNonNegativeInteger(entry.cannonLevel, 1),
        skinId: this.toStringValue(entry.skinId, 'reef_guardian'),
        skillId: this.toStringValue(entry.skillId, ''),
        archetypeId: this.toStringValue(entry.archetypeId, 'balanced_core'),
      };
    }
    return result;
  }

  private static normalizeShowcaseCabinet(value: unknown): ShowcaseCabinetSaveData {
    const data = value && typeof value === 'object' ? value as Partial<ShowcaseCabinetSaveData> : {};
    return {
      featuredFishIds: this.normalizeStringList(data.featuredFishIds, []).slice(0, 5),
      featuredAchievementIds: this.normalizeStringList(data.featuredAchievementIds, []).slice(0, 6),
    };
  }

  private static normalizeAchievements(value: unknown): AchievementSaveData {
    const result: AchievementSaveData = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [id, entry] of Object.entries(value as Record<string, Partial<AchievementSaveData[string]>>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      result[id] = {
        progress: this.toNonNegativeInteger(entry.progress, 0),
        claimed: entry.claimed === true,
      };
    }
    return result;
  }

  private static normalizeMapMastery(value: unknown): MapMasterySaveData {
    const result: MapMasterySaveData = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [themeId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const data = entry as MapMasterySaveData[string];
      result[themeId] = {
        xp: this.toNonNegativeInteger(data.xp, 0),
        level: Math.max(1, this.toNonNegativeInteger(data.level, 1)),
        weatherEvents: this.normalizeNumberRecord(data.weatherEvents),
        zones: this.normalizeNumberRecord(data.zones),
        tasks: this.normalizeNumberRecord(data.tasks),
        bossDefeats: this.toNonNegativeInteger(data.bossDefeats, 0),
        maxFishSize: this.toNonNegativeInteger(data.maxFishSize, 0),
        rewardClaims: this.normalizeBooleanRecord(data.rewardClaims),
      };
    }
    return result;
  }

  private static normalizeStringList(value: unknown, fallback: string[]): string[] {
    if (!Array.isArray(value)) {
      return [...fallback];
    }
    const result: string[] = [];
    for (const item of value) {
      if (typeof item === 'string' && item && !result.includes(item)) {
        result.push(item);
      }
    }
    return result.length > 0 ? result : [...fallback];
  }

  private static normalizeRareSizeRecords(value: unknown): Record<string, RareSizeRecord> {
    const result: Record<string, RareSizeRecord> = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [fishId, entry] of Object.entries(value as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const record = entry as Partial<RareSizeRecord>;
      const size = this.toOptionalPositiveNumber(record.size);
      if (!size) {
        continue;
      }
      result[fishId] = {
        fishId,
        size,
        caughtAt: this.toOptionalTimestamp(record.caughtAt) ?? Date.now(),
      };
    }
    return result;
  }

  private static toStringValue(value: unknown, fallback: string): string {
    return typeof value === 'string' ? value : fallback;
  }

  private static getTodayKey(): string {
    const now = new Date();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }

  private static getWeekKey(): string {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1);
    const dayOffset = Math.floor((now.getTime() - start.getTime()) / 86400000);
    const week = Math.floor((dayOffset + start.getDay()) / 7) + 1;
    return `${now.getFullYear()}-W${`${week}`.padStart(2, '0')}`;
  }

  private static toOptionalTimestamp(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined;
  }

  private static toOptionalPositiveNumber(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
  }

  private static toNonNegativeInteger(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
  }

  private static clampVolume(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
  }
}
