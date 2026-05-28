const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const { normalizeSave, createDefaultSave } = require('../server/src/SaveSchema');
const { Room } = require('../server/src/Room');
const { AnalyticsStore } = require('../server/src/AnalyticsRoutes');
const { FeedbackStore, handleFeedbackRequest } = require('../server/src/FeedbackRoutes');
const { AccountStore } = require('../server/src/AccountStore');

const root = path.resolve(__dirname, '..');
const configRoot = path.join(root, 'assets/resources/config');

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(configRoot, file), 'utf8'));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function walkFiles(dir, result = []) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      walkFiles(fullPath, result);
    } else {
      result.push(fullPath);
    }
  }
  return result;
}

function createMockRequest(method, url, body, headers = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = headers;
  req.setEncoding = () => {};
  req.destroy = () => {};
  process.nextTick(() => {
    if (body !== undefined) {
      req.emit('data', typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.emit('end');
  });
  return req;
}

function createMockResponse() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name] = value;
    },
    writeHead(status, headers = {}) {
      this.statusCode = status;
      this.headers = { ...this.headers, ...headers };
    },
    end(chunk = '') {
      this.body += chunk;
    },
  };
}

function checkNoCommercialRuntimeResidue() {
  const roots = ['assets/scripts', 'server/src', 'assets/resources/config'].map((item) => path.join(root, item));
  const blocked = [/commercial/i, /\boffers?\b/i, /monthly_card/i, /season_pass/i, /doubleSettlementCoupons/, /礼包/, /福利/, /充值/, /特惠/, /优惠/];
  for (const file of roots.flatMap((dir) => walkFiles(dir))) {
    if (!/\.(ts|js|json)$/.test(file)) {
      continue;
    }
    const raw = fs.readFileSync(file, 'utf8');
    const found = blocked.find((pattern) => pattern.test(raw));
    assert(!found, `commercial runtime residue found in ${path.relative(root, file)}: ${found}`);
  }
}

function checkJsonConfigs() {
  const files = fs.readdirSync(configRoot).filter((file) => file.endsWith('.json'));
  for (const file of files) {
    readJson(file);
  }
  const fish = readJson('fish.json');
  const fishIds = new Set(fish.map((entry) => entry.id));
  const fishById = new Map(fish.map((entry) => [entry.id, entry]));
  const fishCoinRewards = new Set(fish.map((entry) => entry.coinReward));
  const featureFlags = readJson('feature_flags.json');
  assert(featureFlags.contentPreview === true, 'content preview flag must be enabled for V2.0 review builds');
  assert(fishIds.size === fish.length, 'fish ids must be unique');
  assert(fishCoinRewards.size === fish.length, 'fish coin rewards must be unique');
  assert(fish.every((entry) => entry.archive?.story && entry.archive?.habitat && entry.archive?.collectorNote), 'fish archives must include story, habitat and collector note');
  const effects = readJson('effects.json');
  for (const effectId of ['fx_hit_spark_blue', 'fx_hit_spark_orange', 'fx_hit_spark_gold']) {
    const effect = effects.find((entry) => entry.id === effectId);
    assert(effect?.layer && effect.radius && effect.ringCount, `hit effect layering missing: ${effectId}`);
  }
  const economy = readJson('economy.json');
  assert(economy.cannonRows.length >= 10, 'economy cannon rows missing');
  assert(economy.fishRows.every((row) => fishIds.has(row.fishId)), 'economy fish rows must reference known fish');
  assert(!Object.prototype.hasOwnProperty.call(economy, 'commercialRewards'), 'economy should not include commercialRewards');
  assert(Array.isArray(economy.activityRewards) && economy.activityRewards.length > 0, 'economy activity rewards missing');
  assert(economy.riskProfiles.length >= 3, 'economy risk profiles missing');
  const cannonLevels = readJson('cannon.json');
  const cannonLevelIds = new Set(cannonLevels.map((entry) => entry.level));
  const cannonUnlocks = readJson('cannon_unlocks.json');
  assert(Array.isArray(cannonUnlocks) && cannonUnlocks.length >= 1, 'cannon unlock config missing');
  assert(readJson('fish_tides.json').every((tide) => Number.isFinite(tide.rewardMultiplier)), 'fish tide reward multipliers missing');
  const activities = readJson('event_activities.json');
  const chain = activities.find((activity) => activity.templateType === 'task_chain');
  assert(chain?.chainSteps?.length >= 3 && chain.finalChestReward > 0, 'activity task chain final chest missing');
  assert(activities.some((activity) => activity.exclusiveReward?.avatarFrameId || activity.exclusiveReward?.cannonSkinId || activity.exclusiveReward?.fishCardId), 'activity exclusive rewards missing');
  assert(chain?.abTest?.variants?.length >= 2, 'activity ab test variants missing');
  for (const set of readJson('fish_sets.json')) {
    for (const fishId of set.fishIds) {
      assert(fishIds.has(fishId), `unknown fish id in fish_sets: ${fishId}`);
    }
  }
  const themeIds = new Set(readJson('scene_themes.json').map((theme) => theme.id));
  const ecosystems = readJson('map_ecosystems.json');
  assert(ecosystems.length >= 3, 'map ecosystems missing');
  for (const ecosystem of ecosystems) {
    assert(themeIds.has(ecosystem.themeId), `unknown map ecosystem theme id: ${ecosystem.themeId}`);
    assert(ecosystem.weatherEvents.every((event) => event.chance >= 0 && event.chance <= 1 && event.durationSeconds > 0), `invalid map weather event: ${ecosystem.themeId}`);
    assert(ecosystem.zones.every((zone) => zone.durationSeconds > 0 && zone.radius > 0), `invalid map zone: ${ecosystem.themeId}`);
    assert(ecosystem.tasks.every((task) => task.target > 0 && task.rewardXp > 0), `invalid map task: ${ecosystem.themeId}`);
  }
  const challenges = readJson('challenges.json');
  const challengeIds = new Set(challenges.map((challenge) => challenge.id));
  assert(challengeIds.size === challenges.length && challenges.length >= 3, 'challenge ids must be unique and populated');
  for (const challenge of challenges) {
    assert(themeIds.has(challenge.themeId), `unknown challenge theme id: ${challenge.themeId}`);
    assert(challenge.durationSeconds > 0 && challenge.cannonLevelCap > 0, `invalid challenge limits: ${challenge.id}`);
    for (const fishId of challenge.targetFishIds || []) {
      assert(fishIds.has(fishId), `unknown challenge target fish id: ${fishId}`);
    }
    const stars = challenge.starRules.map((rule) => rule.stars);
    assert(new Set(stars).size === stars.length && stars.every((star) => star >= 1 && star <= 3), `invalid challenge stars: ${challenge.id}`);
    assert(challenge.starRules.every((rule) => rule.target > 0), `invalid challenge targets: ${challenge.id}`);
    assert(challenge.rewards.every((reward) => stars.includes(reward.stars) && reward.coins >= 0), `invalid challenge rewards: ${challenge.id}`);
  }
  const bossPhases = readJson('boss_phases.json');
  const bossPhaseIds = new Set();
  for (const config of bossPhases) {
    const boss = fishById.get(config.fishId);
    assert(boss?.sizeBand === 'boss', `boss phase config must target boss fish: ${config.fishId}`);
    assert(!bossPhaseIds.has(config.fishId), `duplicate boss phase config: ${config.fishId}`);
    bossPhaseIds.add(config.fishId);
    assert(Array.isArray(config.phases) && config.phases.length >= 2, `boss phases missing: ${config.fishId}`);
    for (const phase of config.phases) {
      assert(phase.id && phase.label && phase.hint, `invalid boss phase text: ${config.fishId}`);
      assert(phase.triggerHits >= 0 && phase.durationSeconds > 0, `invalid boss phase limits: ${config.fishId}/${phase.id}`);
      assert(!phase.summonFishId || fishIds.has(phase.summonFishId), `unknown boss summon fish: ${phase.summonFishId}`);
    }
  }
  const specialCombos = readJson('special_combos.json');
  const comboIds = new Set(specialCombos.map((combo) => combo.id));
  assert(comboIds.size === specialCombos.length && specialCombos.length >= 3, 'special combo ids must be unique and populated');
  for (const combo of specialCombos) {
    assert(combo.firstSpecial && combo.secondSpecial && combo.firstSpecial !== combo.secondSpecial, `invalid special combo pair: ${combo.id}`);
    assert(combo.windowSeconds > 0 && combo.rewardBonus >= 0 && combo.hint, `invalid special combo reward: ${combo.id}`);
  }
  const cannonArchetypes = readJson('cannon_archetypes.json');
  const archetypeIds = new Set(cannonArchetypes.map((archetype) => archetype.id));
  assert(archetypeIds.size === cannonArchetypes.length && cannonArchetypes.length >= 4, 'cannon archetype ids must be unique and populated');
  for (const archetype of cannonArchetypes) {
    assert(archetype.requiredLevel > 0 && archetype.unlockCost >= 0, `invalid cannon archetype unlock: ${archetype.id}`);
    assert(archetype.damageMultiplier > 0 && archetype.cooldownMultiplier > 0 && archetype.netRadiusMultiplier > 0, `invalid cannon archetype modifier: ${archetype.id}`);
    for (const themeId of archetype.recommendedThemeIds) {
      assert(themeIds.has(themeId), `unknown archetype theme id: ${themeId}`);
    }
    if (archetype.trialChallengeId) {
      assert(challengeIds.has(archetype.trialChallengeId), `unknown archetype trial challenge id: ${archetype.trialChallengeId}`);
    }
  }
  const seenCannonUnlockLevels = new Set();
  let previousCannonUnlockLevel = 3;
  for (const unlock of cannonUnlocks) {
    assert(!seenCannonUnlockLevels.has(unlock.level), `duplicate cannon unlock level: ${unlock.level}`);
    assert(cannonLevelIds.has(unlock.level), `unknown cannon unlock level: ${unlock.level}`);
    assert(unlock.level > previousCannonUnlockLevel, `cannon unlock levels must be ascending: ${unlock.level}`);
    assert(unlock.unlockCoins >= 0 && unlock.requireScore >= 0 && unlock.requireChallengeStars >= 0, `invalid cannon unlock costs: ${unlock.level}`);
    if (unlock.requireThemeId) {
      assert(themeIds.has(unlock.requireThemeId), `unknown cannon unlock theme id: ${unlock.requireThemeId}`);
    }
    for (const material of unlock.requireMaterials || []) {
      assert(typeof material.materialId === 'string' && material.materialId.length > 0, `invalid cannon unlock material id: ${unlock.level}`);
      assert(material.count >= 0, `invalid cannon unlock material count: ${unlock.level}/${material.materialId}`);
    }
    seenCannonUnlockLevels.add(unlock.level);
    previousCannonUnlockLevel = unlock.level;
  }
  assert(cannonUnlocks[0]?.level > 3, 'cannon unlock chain must start above the default owned level');
  const achievements = readJson('achievements.json');
  const achievementIds = new Set(achievements.map((achievement) => achievement.id));
  const achievementSources = new Set(['caughtFish', 'bossCaught', 'challengeStars', 'mapMasteryLevel', 'specialCombo', 'cannonLevel', 'collectionCount']);
  assert(achievementIds.size === achievements.length && achievements.length >= 6, 'achievement ids must be unique and populated');
  for (const achievement of achievements) {
    assert(achievementSources.has(achievement.source), `unsupported achievement source: ${achievement.id}/${achievement.source}`);
    assert(achievement.target > 0 && achievement.rewardCoins >= 0 && achievement.badgeId, `invalid achievement reward: ${achievement.id}`);
  }
}

function checkSaveSchema() {
  const save = normalizeSave(createDefaultSave('account'), 'account');
  assert(save.qualityMode === 'high', 'default quality mode should be high');
  assert(save.ownedCannonSkins.includes('reef_guardian'), 'default cannon skin missing');
  assert(typeof save.activityProgress === 'object', 'activity progress missing');
  assert(typeof save.activityAbVariants === 'object', 'activity ab variants missing');
  assert(typeof save.challengeProgress === 'object' && typeof save.challengeRewardClaims === 'object', 'challenge progress fields missing');
  assert(typeof save.precisionStats === 'object' && typeof save.noBankruptcyStreak === 'number', 'challenge skill fields missing');
  assert(typeof save.mapMastery === 'object', 'map mastery missing');
  assert(typeof save.bossReports === 'object' && typeof save.specialComboRecords === 'object' && typeof save.seenTips === 'object', 'boss and combo save fields missing');
  assert(save.cannonArchetypes?.balanced_core === true && save.activeCannonArchetypeId === 'balanced_core', 'cannon archetype save fields missing');
  assert(save.loadouts?.slot_1?.archetypeId === 'balanced_core' && save.activeLoadoutId === 'slot_1', 'loadout save fields missing');
  assert(typeof save.showcaseCabinet === 'object' && typeof save.achievements === 'object', 'showcase and achievements save fields missing');
  assert(Array.isArray(save.ownedAvatarFrameIds) && Array.isArray(save.ownedFishCardIds), 'activity cosmetic reward fields missing');
  assert(typeof save.rareSizeRecords === 'object', 'rare size records missing');
}

function checkGuestSaveContract() {
  const source = fs.readFileSync(path.join(root, 'assets/scripts/data/GuestSaveService.ts'), 'utf8');
  assert(source.includes("const GUEST_ID_STORAGE_KEY = 'capture_fish_guest_id_v1';"), 'guest id storage key missing');
  assert(source.includes("guestId: this.getOrCreateGuestId()"), 'guest id default missing');
  assert(source.includes('coins: 1000'), 'guest baseline coins should be 1000');
  assert(source.includes('static createFreshGuestSave'), 'guest fresh save helper missing');
  assert(source.includes("guestId: previous?.guestId || this.getOrCreateGuestId()"), 'guest fresh save should preserve guest id');
}

function checkRoomFlow() {
  const room = new Room('check');
  const socket = { readyState: 1, send: () => {} };
  const player = room.addPlayer(socket, 'Checker', {
    rareSizeRecords: {
      whale: { fishId: 'whale_shark', size: 520, caughtAt: Date.now() },
    },
  });
  assert(player && player.playerId, 'room player should join');
  room.fire(player.playerId, 90, 1);
  room.handleQuickPhrase(player.playerId, 'focus_boss');
  room.sendSettlement(player.playerId);
  const state = room.roomState();
  assert(state.players.length === 1, 'room state should include player');
  assert(state.rareSizeLeaderboard?.[0]?.fishId === 'whale_shark', 'room rare size leaderboard should include joined records');
}

async function checkAccountFriendRareSizeLeaderboard() {
  const filePath = path.join(root, 'server/data/core_check_accounts.json');
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  const store = new AccountStore(filePath);
  await store.init();
  const first = await store.register('rare_one', 'password1', {
    rareSizeRecords: {
      whale_shark: { fishId: 'whale_shark', size: 520, caughtAt: Date.now() - 1000 },
    },
  });
  await store.register('rare_two', 'password2', {
    rareSizeRecords: {
      hammerhead_shark: { fishId: 'hammerhead_shark', size: 460, caughtAt: Date.now() },
    },
  });
  const leaderboard = await store.getFriendRareSizeLeaderboard(first.token);
  assert(leaderboard.length >= 2, 'friend rare size leaderboard should include account records');
  assert(leaderboard[0].fishId === 'whale_shark' && leaderboard[0].name === 'rare_one', 'friend rare size leaderboard should sort by size');
  fs.unlinkSync(filePath);
}

async function checkFeedbackRoutes() {
  const filePath = path.join(root, 'server/data/core_check_feedback.jsonl');
  const accountsPath = path.join(root, 'server/data/core_check_feedback_accounts.json');
  for (const target of [filePath, accountsPath]) {
    try {
      fs.unlinkSync(target);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }
  const store = new FeedbackStore(filePath);
  await store.init();
  const accountStore = new AccountStore(accountsPath);
  await accountStore.init();
  const account = await accountStore.register('feedback_user', 'password1');

  const guestResponse = createMockResponse();
  const guestHandled = await handleFeedbackRequest(createMockRequest('POST', '/api/feedback', {
    message: '游客反馈内容校验通过',
    category: 'bug',
    source: 'battle_hud',
    guestId: 'guest_feedback_1',
    clientTime: 123,
    context: { gameMode: 'single', themeId: 'reef_day', cannonLevel: 3, coins: 860, score: 420, configVersion: 'test' },
  }), guestResponse, store, accountStore);
  assert(guestHandled === true, 'guest feedback route should handle /api/feedback');
  assert(guestResponse.statusCode === 200, 'guest feedback should succeed');

  const accountResponse = createMockResponse();
  const accountHandled = await handleFeedbackRequest(createMockRequest('POST', '/api/feedback', {
    message: '账号反馈内容同样可以落盘',
    category: 'ui',
    source: 'result_panel',
    clientTime: 456,
    context: { gameMode: 'single', themeId: 'reef_day', cannonLevel: 4, coins: 920, score: 500, configVersion: 'test' },
  }, { authorization: `Bearer ${account.token}` }), accountResponse, store, accountStore);
  assert(accountHandled === true, 'account feedback route should handle bearer feedback');
  assert(accountResponse.statusCode === 200, 'account feedback should succeed');

  const invalidResponse = createMockResponse();
  await handleFeedbackRequest(createMockRequest('POST', '/api/feedback', {
    message: '差',
    category: 'bug',
    source: 'battle_hud',
    context: { gameMode: 'single' },
  }), invalidResponse, store, accountStore);
  assert(invalidResponse.statusCode === 400, 'invalid feedback should be rejected');

  const invalidSourceResponse = createMockResponse();
  await handleFeedbackRequest(createMockRequest('POST', '/api/feedback', {
    message: '来源非法时要拒绝提交',
    category: 'bug',
    source: 'menu_popup',
    context: { gameMode: 'single' },
  }), invalidSourceResponse, store, accountStore);
  assert(invalidSourceResponse.statusCode === 400, 'invalid feedback source should be rejected');

  const rows = fs.readFileSync(filePath, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line));
  assert(rows.length === 2, 'feedback route should append only successful entries');
  assert(rows[0].guestId === 'guest_feedback_1' && !rows[0].userId, 'guest feedback row should preserve guest id only');
  assert(rows[1].userId && rows[1].username === 'feedback_user', 'account feedback row should append account identity');

  fs.unlinkSync(filePath);
  fs.unlinkSync(accountsPath);
}

async function checkAnalyticsDashboardAndAlerts() {
  const filePath = path.join(root, 'server/data/core_check_analytics.jsonl');
  try {
    fs.unlinkSync(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
  const store = new AnalyticsStore(filePath);
  await store.init();
  const now = Date.now();
  const base = { installAt: now - 90000000, sessionCount: 1, receivedAt: now };
  for (const event of [
    { event: 'session_start', ...base },
    { event: 'battle_start', properties: { firstBattleCompleted: false }, ...base },
    { event: 'tutorial_completed', ...base },
    { event: 'first_fish_caught', ...base },
    { event: 'battle_end', properties: { firstBattleCompleted: false, durationSeconds: 95, fireCount: 80, caughtFish: 16, netCoins: 42, maxCannonLevelUsed: 4, bankrupt: false }, ...base },
    { event: 'daily_task_claimed', ...base },
    { event: 'activity_entry_exposed', ...base },
    { event: 'menu_module_clicked', properties: { module: 'events' }, ...base },
    { event: 'activity_progress', ...base },
    { event: 'activity_completed', ...base },
    { event: 'activity_reward_claimed', ...base },
    { event: 'exception', properties: { area: 'config', message: 'config load failed' }, ...base },
  ]) {
    await store.append(event);
  }
  const summary = await store.summary();
  assert(summary.funnel.firstBattleStarts === 1 && summary.funnel.firstFishCaught === 1, 'analytics funnel summary broken');
  assert(summary.battle.averageBattleSeconds === 95 && summary.battle.highMultiplierUseRate === 1, 'analytics battle summary broken');
  assert(summary.activity.exposed === 1 && summary.activity.clicked === 1 && summary.activity.claimed === 1, 'analytics activity summary broken');
  assert(!Object.prototype.hasOwnProperty.call(summary, 'commercialShown'), 'analytics summary should not expose commercial dashboard metrics');
  assert(summary.alerts.some((alert) => alert.id === 'config_exception_spike' && alert.status === 'active'), 'analytics alerts should activate by threshold');
  const alertState = await store.alerts();
  assert(alertState.alerts.length >= 5, 'analytics alert endpoint state missing');
  fs.unlinkSync(filePath);
}

async function main() {
  checkNoCommercialRuntimeResidue();
  checkJsonConfigs();
  checkSaveSchema();
  checkGuestSaveContract();
  checkRoomFlow();
  await checkAccountFriendRareSizeLeaderboard();
  await checkFeedbackRoutes();
  await checkAnalyticsDashboardAndAlerts();
  console.log('core-check ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
