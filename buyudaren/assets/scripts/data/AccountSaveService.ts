import { sys } from 'cc';
import type { ActivityAbVariantSaveData, AchievementSaveData, BossReportSaveData, ChallengeProgressSaveData, DailyTaskSaveData, FishCollectionEntry, GrowthPlanSaveData, GuestAudioSaveData, GuestSaveData, MapMasterySaveData, PrecisionStatsSaveData, RareSizeRecord, ShowcaseCabinetSaveData, SpecialComboSaveData, TrackedGoalSaveData } from './GuestSaveService';
import type { LoadoutSaveData } from './types';

export type AccountUser = {
  id: string;
  username: string;
};

export type AccountSaveData = {
  version: 1;
  mode: 'account';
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

export type AccountSession = {
  token: string;
  user: AccountUser;
  save: AccountSaveData;
};

export type AccountRareSizeLeaderboardEntry = {
  name: string;
  fishId: string;
  size: number;
  caughtAt: number;
};

const ACCOUNT_TOKEN_KEY = 'capture_fish_account_token_v1';
const ACCOUNT_USER_KEY = 'capture_fish_account_user_v1';

export class AccountSaveService {
  private static baseUrl = 'http://localhost:8080';

  static setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl.replace(/\/+$/, '') || 'http://localhost:8080';
  }

  static getStoredToken(): string | null {
    return sys.localStorage.getItem(ACCOUNT_TOKEN_KEY);
  }

  static getStoredUser(): AccountUser | null {
    try {
      const raw = sys.localStorage.getItem(ACCOUNT_USER_KEY);
      if (!raw) {
        return null;
      }
      const user = JSON.parse(raw) as Partial<AccountUser>;
      return typeof user.id === 'string' && typeof user.username === 'string'
        ? { id: user.id, username: user.username }
        : null;
    } catch (error) {
      return null;
    }
  }

  static clearSession(): void {
    sys.localStorage.removeItem(ACCOUNT_TOKEN_KEY);
    sys.localStorage.removeItem(ACCOUNT_USER_KEY);
  }

  static async register(username: string, password: string, guestSave: GuestSaveData): Promise<AccountSession> {
    const session = await this.requestSession('/api/auth/register', { username, password, guestSave });
    this.storeSession(session);
    return session;
  }

  static async login(username: string, password: string, guestSave: GuestSaveData): Promise<AccountSession> {
    const session = await this.requestSession('/api/auth/login', { username, password, guestSave, mergeGuest: true });
    this.storeSession(session);
    return session;
  }

  static async fetchSave(): Promise<AccountSession> {
    const token = this.requireToken();
    const response = await this.request('/api/account/save', {
      method: 'GET',
      headers: this.authHeaders(token),
    });
    const session = this.normalizeSession({
      token,
      user: response.user,
      save: response.save,
    });
    this.storeSession(session);
    return session;
  }

  static async save(save: AccountSaveData): Promise<AccountSaveData> {
    const token = this.requireToken();
    const response = await this.request('/api/account/save', {
      method: 'PUT',
      headers: this.jsonHeaders(token),
      body: JSON.stringify({ save }),
    });
    return this.normalizeSave(response.save);
  }

  static async fetchFriendRareSizeLeaderboard(): Promise<AccountRareSizeLeaderboardEntry[]> {
    const token = this.requireToken();
    const response = await this.request('/api/account/friends/rare-size-leaderboard', {
      method: 'GET',
      headers: this.authHeaders(token),
    });
    return this.normalizeRareSizeLeaderboard(response.leaderboard);
  }

  static async logout(): Promise<void> {
    const token = this.getStoredToken();
    if (!token) {
      this.clearSession();
      return;
    }
    try {
      await this.request('/api/auth/logout', {
        method: 'POST',
        headers: this.authHeaders(token),
      });
    } finally {
      this.clearSession();
    }
  }

  static toAccountSave(guestSave: GuestSaveData): AccountSaveData {
    return this.normalizeSave({ ...guestSave, mode: 'account', updatedAt: Date.now() });
  }

  private static async requestSession(path: string, body: unknown): Promise<AccountSession> {
    const response = await this.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const session = this.normalizeSession(response);
    this.storeSession(session);
    return session;
  }

  private static async request(path: string, init: RequestInit): Promise<Record<string, unknown>> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, init);
    } catch (error) {
      throw new Error('账号服务器不可用，请确认服务端已启动。');
    }

    let payload: Record<string, unknown> = {};
    try {
      payload = await response.json() as Record<string, unknown>;
    } catch (error) {
      payload = {};
    }

    if (!response.ok) {
      throw new Error(this.formatError(payload, response.status));
    }
    return payload;
  }

  private static formatError(payload: Record<string, unknown>, status: number): string {
    const code = typeof payload.code === 'string' ? payload.code : '';
    if (code === 'USERNAME_EXISTS') {
      return '用户名已存在。';
    }
    if (code === 'INVALID_CREDENTIALS') {
      return '用户名或密码错误。';
    }
    if (code === 'INVALID_USERNAME') {
      return '用户名需为 3-20 位字母、数字或下划线。';
    }
    if (code === 'INVALID_PASSWORD') {
      return '密码需为 6-72 位。';
    }
    if (status === 401) {
      return '登录状态已失效，请重新登录。';
    }
    return typeof payload.message === 'string' ? payload.message : '账号请求失败。';
  }

  private static normalizeSession(value: Record<string, unknown>): AccountSession {
    const user = value.user && typeof value.user === 'object' ? value.user as Partial<AccountUser> : {};
    const token = typeof value.token === 'string' ? value.token : this.getStoredToken();
    if (!token || typeof user.id !== 'string' || typeof user.username !== 'string') {
      throw new Error('账号响应无效。');
    }
    return {
      token,
      user: { id: user.id, username: user.username },
      save: this.normalizeSave(value.save),
    };
  }

  private static normalizeRareSizeLeaderboard(value: unknown): AccountRareSizeLeaderboardEntry[] {
    if (!Array.isArray(value)) {
      return [];
    }
    return value.map((entry) => {
      const data = entry && typeof entry === 'object' ? entry as Partial<AccountRareSizeLeaderboardEntry> : {};
      return {
        name: this.toStringValue(data.name, '玩家'),
        fishId: this.toStringValue(data.fishId, ''),
        size: typeof data.size === 'number' && Number.isFinite(data.size) ? data.size : 0,
        caughtAt: this.toNonNegativeInteger(data.caughtAt, 0),
      };
    }).filter((entry) => entry.fishId && entry.size > 0).slice(0, 20);
  }

  private static normalizeSave(value: unknown): AccountSaveData {
    const data = value && typeof value === 'object' ? value as Partial<AccountSaveData> : {};
    const audio = data.audio && typeof data.audio === 'object' ? data.audio : {} as Partial<GuestAudioSaveData>;
    const selectedInitialCannonLevel = this.toNonNegativeInteger(data.selectedInitialCannonLevel, 1);
    const ownedCannonLevel = Math.max(3, this.toNonNegativeInteger(data.ownedCannonLevel, selectedInitialCannonLevel));
    const defaultLoadouts = this.createDefaultLoadouts();
    return {
      version: 1,
      mode: 'account',
      selectedThemeId: typeof data.selectedThemeId === 'string' && data.selectedThemeId ? data.selectedThemeId : 'reef_day',
      selectedInitialCannonLevel: Math.min(selectedInitialCannonLevel, ownedCannonLevel),
      ownedCannonLevel,
      score: this.toNonNegativeInteger(data.score, 0),
      coins: this.toNonNegativeInteger(data.coins, 120),
      tutorialCompleted: typeof data.tutorialCompleted === 'boolean' ? data.tutorialCompleted : false,
      tutorialRewardClaimed: typeof data.tutorialRewardClaimed === 'boolean' ? data.tutorialRewardClaimed : false,
      firstBattleCompleted: typeof data.firstBattleCompleted === 'boolean' ? data.firstBattleCompleted : false,
      dailyTasks: this.normalizeDailyTasks(data.dailyTasks),
      weeklyTasks: this.normalizeWeeklyTasks(data.weeklyTasks),
      fishCollection: this.normalizeFishCollection(data.fishCollection),
      fishCollectionMilestones: this.normalizeBooleanRecord(data.fishCollectionMilestones),
      cannonStars: this.normalizeNumberRecord(data.cannonStars),
      ownedCannonSkins: this.normalizeStringList(data.ownedCannonSkins, ['reef_guardian']),
      equippedCannonSkinId: this.toStringValue(data.equippedCannonSkinId, 'reef_guardian'),
      unlockedSkills: this.normalizeStringList(data.unlockedSkills, []),
      equippedSkillId: this.toStringValue(data.equippedSkillId, ''),
      fishSetRewardsClaimed: this.normalizeBooleanRecord(data.fishSetRewardsClaimed),
      cannonMaterials: this.normalizeNumberRecord(data.cannonMaterials),
      materialDrops: this.normalizeNumberRecord(data.materialDrops),
      fishDisplayWall: this.normalizeStringList(data.fishDisplayWall, []),
      rareSizeRecords: this.normalizeRareSizeRecords(data.rareSizeRecords),
      roomPoints: this.toNonNegativeInteger(data.roomPoints, 0),
      seasonRewardClaims: this.normalizeBooleanRecord(data.seasonRewardClaims),
      avatarId: this.toStringValue(data.avatarId, 'rookie_fisher'),
      titleId: this.toStringValue(data.titleId, 'newcomer'),
      unlockedTitleIds: this.normalizeStringList(data.unlockedTitleIds, ['newcomer']),
      ownedAvatarFrameIds: this.normalizeStringList(data.ownedAvatarFrameIds, ['default_frame']),
      equippedAvatarFrameId: this.toStringValue(data.equippedAvatarFrameId, 'default_frame'),
      ownedFishCardIds: this.normalizeStringList(data.ownedFishCardIds, []),
      activityClaims: this.normalizeBooleanRecord(data.activityClaims),
      activityProgress: this.normalizeNumberRecord(data.activityProgress),
      activityAbVariants: this.normalizeStringRecord(data.activityAbVariants),
      challengeProgress: this.normalizeChallengeProgress(data.challengeProgress),
      challengeRewardClaims: this.normalizeBooleanRecord(data.challengeRewardClaims),
      precisionStats: this.normalizePrecisionStats(data.precisionStats),
      noBankruptcyStreak: this.toNonNegativeInteger(data.noBankruptcyStreak, 0),
      mapMastery: this.normalizeMapMastery(data.mapMastery),
      bossReports: this.normalizeBossReports(data.bossReports),
      specialComboRecords: this.normalizeSpecialComboRecords(data.specialComboRecords),
      seenTips: this.normalizeBooleanRecord(data.seenTips),
      cannonArchetypes: { balanced_core: true, ...this.normalizeBooleanRecord(data.cannonArchetypes) },
      activeCannonArchetypeId: this.toStringValue(data.activeCannonArchetypeId, 'balanced_core'),
      loadouts: this.normalizeLoadouts(data.loadouts, defaultLoadouts),
      activeLoadoutId: this.toStringValue(data.activeLoadoutId, 'slot_1'),
      showcaseCabinet: this.normalizeShowcaseCabinet(data.showcaseCabinet),
      achievements: this.normalizeAchievements(data.achievements),
      trackedGoal: this.normalizeTrackedGoal(data.trackedGoal),
      growthPlanState: this.normalizeGrowthPlanState(data.growthPlanState),
      qualityMode: data.qualityMode === 'low' ? 'low' : 'high',
      audio: {
        bgmVolume: audio.bgmVolume === 0.42 ? 0.68 : this.clampVolume(audio.bgmVolume, 0.68),
        sfxVolume: this.clampVolume(audio.sfxVolume, 0.86),
        muted: typeof audio.muted === 'boolean' ? audio.muted : false,
      },
      updatedAt: this.toNonNegativeInteger(data.updatedAt, Date.now()),
    };
  }

  private static storeSession(session: AccountSession): void {
    sys.localStorage.setItem(ACCOUNT_TOKEN_KEY, session.token);
    sys.localStorage.setItem(ACCOUNT_USER_KEY, JSON.stringify(session.user));
  }

  private static requireToken(): string {
    const token = this.getStoredToken();
    if (!token) {
      throw new Error('请先登录账号。');
    }
    return token;
  }

  private static authHeaders(token: string): Record<string, string> {
    return { Authorization: `Bearer ${token}` };
  }

  private static jsonHeaders(token: string): Record<string, string> {
    return { ...this.authHeaders(token), 'Content-Type': 'application/json' };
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

  private static createDefaultLoadouts(): Record<string, LoadoutSaveData> {
    return {
      slot_1: { cannonLevel: 1, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
      slot_2: { cannonLevel: 3, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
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
