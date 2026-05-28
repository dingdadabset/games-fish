const DEFAULT_SAVE = Object.freeze({
  version: 1,
  mode: 'account',
  selectedThemeId: 'reef_day',
  selectedInitialCannonLevel: 1,
  ownedCannonLevel: 3,
  score: 0,
  coins: 120,
  tutorialCompleted: false,
  tutorialRewardClaimed: false,
  firstBattleCompleted: false,
  audio: Object.freeze({
    bgmVolume: 0.42,
    sfxVolume: 0.86,
    muted: false,
  }),
  updatedAt: 0,
});

function toNonNegativeInteger(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function clampVolume(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
}

function toOptionalTimestamp(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined;
}

function toOptionalPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

function toThemeId(value, fallback) {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim().slice(0, 64);
  return trimmed || fallback;
}

function createDefaultSave(mode = 'account') {
  return {
    ...DEFAULT_SAVE,
    mode,
    dailyTasks: createDefaultDailyTasks(),
    weeklyTasks: createDefaultWeeklyTasks(),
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
    loadouts: createDefaultLoadouts(),
    activeLoadoutId: 'slot_1',
    showcaseCabinet: { featuredFishIds: [], featuredAchievementIds: [] },
    achievements: {},
    trackedGoal: undefined,
    growthPlanState: { startedAt: Date.now(), checkins: {} },
    qualityMode: 'high',
    audio: { ...DEFAULT_SAVE.audio },
    updatedAt: Date.now(),
  };
}

function normalizeSave(value, mode = 'account') {
  const fallback = createDefaultSave(mode);
  const data = value && typeof value === 'object' ? value : {};
  const audio = data.audio && typeof data.audio === 'object' ? data.audio : {};
  const selectedInitialCannonLevel = toNonNegativeInteger(data.selectedInitialCannonLevel, fallback.selectedInitialCannonLevel);
  const ownedCannonLevel = Math.max(fallback.ownedCannonLevel, toNonNegativeInteger(data.ownedCannonLevel, selectedInitialCannonLevel));
  return {
    version: 1,
    mode,
    selectedThemeId: toThemeId(data.selectedThemeId, fallback.selectedThemeId),
    selectedInitialCannonLevel: Math.min(selectedInitialCannonLevel, ownedCannonLevel),
    ownedCannonLevel,
    score: toNonNegativeInteger(data.score, fallback.score),
    coins: toNonNegativeInteger(data.coins, fallback.coins),
    tutorialCompleted: typeof data.tutorialCompleted === 'boolean' ? data.tutorialCompleted : fallback.tutorialCompleted,
    tutorialRewardClaimed: typeof data.tutorialRewardClaimed === 'boolean' ? data.tutorialRewardClaimed : fallback.tutorialRewardClaimed,
    firstBattleCompleted: typeof data.firstBattleCompleted === 'boolean' ? data.firstBattleCompleted : fallback.firstBattleCompleted,
    dailyTasks: normalizeDailyTasks(data.dailyTasks),
    weeklyTasks: normalizeWeeklyTasks(data.weeklyTasks),
    fishCollection: normalizeFishCollection(data.fishCollection),
    fishCollectionMilestones: normalizeBooleanRecord(data.fishCollectionMilestones),
    cannonStars: normalizeNumberRecord(data.cannonStars),
    ownedCannonSkins: normalizeStringList(data.ownedCannonSkins, fallback.ownedCannonSkins),
    equippedCannonSkinId: toStringValue(data.equippedCannonSkinId, fallback.equippedCannonSkinId),
    unlockedSkills: normalizeStringList(data.unlockedSkills, fallback.unlockedSkills),
    equippedSkillId: toStringValue(data.equippedSkillId, fallback.equippedSkillId),
    fishSetRewardsClaimed: normalizeBooleanRecord(data.fishSetRewardsClaimed),
    cannonMaterials: normalizeNumberRecord(data.cannonMaterials),
    materialDrops: normalizeNumberRecord(data.materialDrops),
    fishDisplayWall: normalizeStringList(data.fishDisplayWall, []),
    rareSizeRecords: normalizeRareSizeRecords(data.rareSizeRecords),
    roomPoints: toNonNegativeInteger(data.roomPoints, fallback.roomPoints),
    seasonRewardClaims: normalizeBooleanRecord(data.seasonRewardClaims),
    avatarId: toStringValue(data.avatarId, fallback.avatarId),
    titleId: toStringValue(data.titleId, fallback.titleId),
    unlockedTitleIds: normalizeStringList(data.unlockedTitleIds, fallback.unlockedTitleIds),
    ownedAvatarFrameIds: normalizeStringList(data.ownedAvatarFrameIds, fallback.ownedAvatarFrameIds),
    equippedAvatarFrameId: toStringValue(data.equippedAvatarFrameId, fallback.equippedAvatarFrameId),
    ownedFishCardIds: normalizeStringList(data.ownedFishCardIds, fallback.ownedFishCardIds),
    activityClaims: normalizeBooleanRecord(data.activityClaims),
    activityProgress: normalizeNumberRecord(data.activityProgress),
    activityAbVariants: normalizeStringRecord(data.activityAbVariants),
    challengeProgress: normalizeChallengeProgress(data.challengeProgress),
    challengeRewardClaims: normalizeBooleanRecord(data.challengeRewardClaims),
    precisionStats: normalizePrecisionStats(data.precisionStats),
    noBankruptcyStreak: toNonNegativeInteger(data.noBankruptcyStreak, fallback.noBankruptcyStreak),
    mapMastery: normalizeMapMastery(data.mapMastery),
    bossReports: normalizeBossReports(data.bossReports),
    specialComboRecords: normalizeSpecialComboRecords(data.specialComboRecords),
    seenTips: normalizeBooleanRecord(data.seenTips),
    cannonArchetypes: { balanced_core: true, ...normalizeBooleanRecord(data.cannonArchetypes) },
    activeCannonArchetypeId: toStringValue(data.activeCannonArchetypeId, fallback.activeCannonArchetypeId),
    loadouts: normalizeLoadouts(data.loadouts, fallback.loadouts),
    activeLoadoutId: toStringValue(data.activeLoadoutId, fallback.activeLoadoutId),
    showcaseCabinet: normalizeShowcaseCabinet(data.showcaseCabinet),
    achievements: normalizeAchievements(data.achievements),
    trackedGoal: normalizeTrackedGoal(data.trackedGoal),
    growthPlanState: normalizeGrowthPlanState(data.growthPlanState),
    qualityMode: data.qualityMode === 'low' ? 'low' : 'high',
    audio: {
      bgmVolume: clampVolume(audio.bgmVolume, fallback.audio.bgmVolume),
      sfxVolume: clampVolume(audio.sfxVolume, fallback.audio.sfxVolume),
      muted: typeof audio.muted === 'boolean' ? audio.muted : fallback.audio.muted,
    },
    updatedAt: toNonNegativeInteger(data.updatedAt, fallback.updatedAt),
  };
}

function mergeSaves(accountSave, guestSave) {
  const normalizedAccount = normalizeSave(accountSave, 'account');
  const normalizedGuest = normalizeSave(guestSave, 'account');
  return normalizeSave(
    normalizedGuest.updatedAt > normalizedAccount.updatedAt ? normalizedGuest : normalizedAccount,
    'account',
  );
}

function createDefaultDailyTasks() {
  return {
    date: getTodayKey(),
    tasks: {
      catch_30: { progress: 0, claimed: false },
      fever_1: { progress: 0, claimed: false },
      treasure_1: { progress: 0, claimed: false },
      high_level_hits_20: { progress: 0, claimed: false },
      tide_1: { progress: 0, claimed: false },
    },
  };
}

function createDefaultWeeklyTasks() {
  return {
    date: getWeekKey(),
    tasks: {
      weekly_catch_180: { progress: 0, claimed: false },
      weekly_rare_12: { progress: 0, claimed: false },
      weekly_tide_5: { progress: 0, claimed: false },
      weekly_active_chest: { progress: 0, claimed: false },
    },
  };
}

function createDefaultLoadouts() {
  return {
    slot_1: { cannonLevel: 1, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
    slot_2: { cannonLevel: 3, skinId: 'reef_guardian', skillId: '', archetypeId: 'balanced_core' },
  };
}

function normalizeDailyTasks(value) {
  const fallback = createDefaultDailyTasks();
  const data = value && typeof value === 'object' ? value : {};
  if (data.date !== fallback.date || !data.tasks || typeof data.tasks !== 'object') {
    return fallback;
  }
  const tasks = { ...fallback.tasks };
  for (const [id, task] of Object.entries(data.tasks)) {
    if (!tasks[id] || !task || typeof task !== 'object') {
      continue;
    }
    tasks[id] = {
      progress: toNonNegativeInteger(task.progress, tasks[id].progress),
      claimed: typeof task.claimed === 'boolean' ? task.claimed : tasks[id].claimed,
    };
  }
  return { date: fallback.date, tasks };
}

function normalizeWeeklyTasks(value) {
  const fallback = createDefaultWeeklyTasks();
  const data = value && typeof value === 'object' ? value : {};
  if (data.date !== fallback.date || !data.tasks || typeof data.tasks !== 'object') {
    return fallback;
  }
  const tasks = { ...fallback.tasks };
  for (const [id, task] of Object.entries(data.tasks)) {
    if (!tasks[id] || !task || typeof task !== 'object') {
      continue;
    }
    tasks[id] = {
      progress: toNonNegativeInteger(task.progress, tasks[id].progress),
      claimed: typeof task.claimed === 'boolean' ? task.claimed : tasks[id].claimed,
    };
  }
  return { date: fallback.date, tasks };
}

function normalizeFishCollection(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [fishId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const catchCount = toNonNegativeInteger(entry.catchCount, 0);
    if (catchCount <= 0) {
      continue;
    }
    result[fishId] = {
      catchCount,
      largestSize: toOptionalPositiveNumber(entry.largestSize),
      firstCaughtAt: toOptionalTimestamp(entry.firstCaughtAt),
      firstRewardClaimed: typeof entry.firstRewardClaimed === 'boolean' ? entry.firstRewardClaimed : false,
    };
  }
  return result;
}


function normalizeBooleanRecord(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [key, claimed] of Object.entries(value)) {
    if (claimed === true) {
      result[key] = true;
    }
  }
  return result;
}

function normalizeNumberRecord(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [key, numberValue] of Object.entries(value)) {
    const normalized = toNonNegativeInteger(numberValue, 0);
    if (normalized > 0) {
      result[key] = normalized;
    }
  }
  return result;
}

function normalizeStringRecord(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' && item) {
      result[key] = item.slice(0, 64);
    }
  }
  return result;
}

function normalizeTrackedGoal(value) {
  const validTypes = new Set(['challenge', 'fish_set', 'map_task', 'daily', 'weekly', 'activity', 'achievement']);
  if (!value || typeof value !== 'object' || !validTypes.has(value.type) || typeof value.id !== 'string' || !value.id) {
    return undefined;
  }
  return {
    type: value.type,
    id: value.id.slice(0, 80),
    targetId: typeof value.targetId === 'string' && value.targetId ? value.targetId.slice(0, 80) : undefined,
    updatedAt: toNonNegativeInteger(value.updatedAt, Date.now()),
  };
}

function normalizeGrowthPlanState(value) {
  const data = value && typeof value === 'object' ? value : {};
  return {
    startedAt: toNonNegativeInteger(data.startedAt, Date.now()),
    checkins: normalizeBooleanRecord(data.checkins),
  };
}

function normalizeChallengeProgress(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [challengeId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const bestStars = Math.min(3, toNonNegativeInteger(entry.bestStars, 0));
    const bestMetric = toNonNegativeInteger(entry.bestMetric, 0);
    if (bestStars <= 0 && bestMetric <= 0) {
      continue;
    }
    result[challengeId] = {
      bestStars,
      bestMetric,
      completedAt: toOptionalTimestamp(entry.completedAt),
    };
  }
  return result;
}

function normalizePrecisionStats(value) {
  const data = value && typeof value === 'object' ? value : {};
  const bestChallengeId = typeof data.bestChallengeId === 'string' && data.bestChallengeId ? data.bestChallengeId : undefined;
  return {
    bestScore: toNonNegativeInteger(data.bestScore, 0),
    totalScore: toNonNegativeInteger(data.totalScore, 0),
    bestChallengeId,
  };
}

function normalizeMapMastery(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [themeId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    result[themeId] = {
      xp: toNonNegativeInteger(entry.xp, 0),
      level: Math.max(1, toNonNegativeInteger(entry.level, 1)),
      weatherEvents: normalizeNumberRecord(entry.weatherEvents),
      zones: normalizeNumberRecord(entry.zones),
      tasks: normalizeNumberRecord(entry.tasks),
      bossDefeats: toNonNegativeInteger(entry.bossDefeats, 0),
      maxFishSize: toNonNegativeInteger(entry.maxFishSize, 0),
      rewardClaims: normalizeBooleanRecord(entry.rewardClaims),
    };
  }
  return result;
}

function normalizeBossReports(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [fishId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    result[fishId] = {
      defeatCount: toNonNegativeInteger(entry.defeatCount, 0),
      fastestSeconds: toNonNegativeInteger(entry.fastestSeconds, 0),
      highestContribution: toNonNegativeInteger(entry.highestContribution, 0),
      weakPointHits: toNonNegativeInteger(entry.weakPointHits, 0),
      maxSize: toNonNegativeInteger(entry.maxSize, 0),
      seenPhases: normalizeBooleanRecord(entry.seenPhases),
    };
  }
  return result;
}

function normalizeSpecialComboRecords(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [comboId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const triggerCount = toNonNegativeInteger(entry.triggerCount, 0);
    if (triggerCount <= 0) {
      continue;
    }
    result[comboId] = {
      triggerCount,
      lastTriggeredAt: toOptionalTimestamp(entry.lastTriggeredAt),
    };
  }
  return result;
}

function normalizeLoadouts(value, fallback) {
  const result = { ...fallback };
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [slotId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    result[slotId] = {
      cannonLevel: toNonNegativeInteger(entry.cannonLevel, 1),
      skinId: toStringValue(entry.skinId, 'reef_guardian'),
      skillId: toStringValue(entry.skillId, ''),
      archetypeId: toStringValue(entry.archetypeId, 'balanced_core'),
    };
  }
  return result;
}

function normalizeShowcaseCabinet(value) {
  const data = value && typeof value === 'object' ? value : {};
  return {
    featuredFishIds: normalizeStringList(data.featuredFishIds, []).slice(0, 5),
    featuredAchievementIds: normalizeStringList(data.featuredAchievementIds, []).slice(0, 6),
  };
}

function normalizeAchievements(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [id, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    result[id] = {
      progress: toNonNegativeInteger(entry.progress, 0),
      claimed: entry.claimed === true,
    };
  }
  return result;
}

function normalizeStringList(value, fallback) {
  if (!Array.isArray(value)) {
    return [...fallback];
  }
  const result = [];
  for (const item of value) {
    if (typeof item === 'string' && item && !result.includes(item)) {
      result.push(item);
    }
  }
  return result.length > 0 ? result : [...fallback];
}

function normalizeRareSizeRecords(value) {
  const result = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [fishId, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const size = toOptionalPositiveNumber(entry.size);
    if (!size) {
      continue;
    }
    result[fishId] = {
      fishId,
      size,
      caughtAt: toOptionalTimestamp(entry.caughtAt) || Date.now(),
    };
  }
  return result;
}

function toStringValue(value, fallback) {
  return typeof value === 'string' ? value : fallback;
}

function getTodayKey() {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function getWeekKey() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const dayOffset = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.floor((dayOffset + start.getDay()) / 7) + 1;
  return `${now.getFullYear()}-W${`${week}`.padStart(2, '0')}`;
}

module.exports = {
  createDefaultSave,
  normalizeSave,
  mergeSaves,
};
