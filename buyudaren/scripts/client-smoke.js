const fs = require('fs');
const path = require('path');
const { createDefaultSave, normalizeSave } = require('../server/src/SaveSchema');
const { Room } = require('../server/src/Room');

const root = path.resolve(__dirname, '..');
const configRoot = path.join(root, 'assets/resources/config');
const {
  callBridge,
  installRuntimeMonitors,
  openPreviewPage,
  parsePreviewArgs,
  wait,
  waitForBridge,
} = require('./preview-cdp');

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(configRoot, file), 'utf8'));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function countMatches(source, pattern) {
  const matches = source.match(pattern);
  return matches ? matches.length : 0;
}

function getChallengeMetricValue(metric, stats, noBankruptcyStreak = 0) {
  if (metric === 'earnedCoins') {
    return stats.earnedCoins;
  }
  if (metric === 'bossCaught') {
    return stats.bossCaught;
  }
  if (metric === 'precisionScore') {
    const netCoins = Math.max(0, stats.earnedCoins - stats.spentCoins);
    return Math.floor(stats.highestCombo * 6 + stats.highLevelHits * 4 + stats.rareFish * 12 + stats.bossCaught * 60 + netCoins / 10);
  }
  if (metric === 'noBankruptcyStreak') {
    return noBankruptcyStreak;
  }
  return stats.caughtFish;
}

function evaluateChallengeStars(challenge, stats, noBankruptcyStreak = 0) {
  return challenge.starRules
    .filter((rule) => getChallengeMetricValue(rule.metric, stats, noBankruptcyStreak) >= rule.target)
    .reduce((value, rule) => Math.max(value, rule.stars), 0);
}

function claimTask(save, taskId, reward) {
  const task = save.dailyTasks.tasks[taskId] || save.weeklyTasks.tasks[taskId];
  assert(task && task.progress >= 1 && !task.claimed, `task not claimable: ${taskId}`);
  task.claimed = true;
  save.coins += reward;
  save.score += reward;
}

function applyCollection(save, fishId, size) {
  const current = save.fishCollection[fishId] || { catchCount: 0, firstRewardClaimed: false };
  save.fishCollection[fishId] = {
    ...current,
    catchCount: current.catchCount + 1,
    largestSize: Math.max(size, current.largestSize || 0),
    firstCaughtAt: current.firstCaughtAt || Date.now(),
    firstRewardClaimed: current.firstRewardClaimed === true,
  };
  save.rareSizeRecords[fishId] = { fishId, size, caughtAt: Date.now() };
}

function applyActivityProgress(save, activity, amount) {
  if (activity.chainSteps?.length) {
    for (const step of activity.chainSteps) {
      const key = `${activity.id}:${step.id}`;
      save.activityProgress[key] = Math.min(step.target, (save.activityProgress[key] || 0) + amount);
    }
    save.activityProgress[activity.id] = activity.chainSteps.filter((step) => save.activityProgress[`${activity.id}:${step.id}`] >= step.target).length;
    return;
  }
  save.activityProgress[activity.id] = Math.min(activity.target || 1, (save.activityProgress[activity.id] || 0) + amount);
}

function claimActivity(save, activity) {
  const progress = save.activityProgress[activity.id] || 0;
  const target = activity.chainSteps?.length || activity.target || 1;
  assert(progress >= target, `activity not claimable: ${activity.id}`);
  save.activityClaims[activity.id] = true;
  save.coins += activity.reward + (activity.finalChestReward || 0);
  if (activity.exclusiveReward?.avatarFrameId) {
    save.ownedAvatarFrameIds = Array.from(new Set([...save.ownedAvatarFrameIds, activity.exclusiveReward.avatarFrameId]));
  }
  if (activity.exclusiveReward?.fishCardId) {
    save.ownedFishCardIds = Array.from(new Set([...save.ownedFishCardIds, activity.exclusiveReward.fishCardId]));
  }
}

function checkConfigToMenuToBattleFlow() {
  const fish = readJson('fish.json');
  const cannon = readJson('cannon.json');
  const themes = readJson('scene_themes.json');
  const tides = readJson('fish_tides.json');
  const activities = readJson('event_activities.json');
  const economy = readJson('economy.json');
  const effects = readJson('effects.json');
  const featureFlags = readJson('feature_flags.json');
  const challenges = readJson('challenges.json');
  const ecosystems = readJson('map_ecosystems.json');
  const bossPhases = readJson('boss_phases.json');
  const specialCombos = readJson('special_combos.json');
  const cannonArchetypes = readJson('cannon_archetypes.json');
  const achievements = readJson('achievements.json');
  const gameControllerSource = fs.readFileSync(path.join(root, 'assets/scripts/game/GameController.ts'), 'utf8');
  const collisionSystemSource = fs.readFileSync(path.join(root, 'assets/scripts/game/CollisionSystem.ts'), 'utf8');
  const guestSaveServiceSource = fs.readFileSync(path.join(root, 'assets/scripts/data/GuestSaveService.ts'), 'utf8');
  const feedbackServiceSource = fs.readFileSync(path.join(root, 'assets/scripts/data/FeedbackService.ts'), 'utf8');
  const customTextInputSource = fs.readFileSync(path.join(root, 'assets/scripts/ui/CustomTextInput.ts'), 'utf8');
  const hudControllerSource = fs.readFileSync(path.join(root, 'assets/scripts/ui/HUDController.ts'), 'utf8');
  const resultPanelSource = fs.readFileSync(path.join(root, 'assets/scripts/ui/ResultPanelController.ts'), 'utf8');
  const feedbackRoutesSource = fs.readFileSync(path.join(root, 'server/src/FeedbackRoutes.js'), 'utf8');

  assert(themes.length > 0 && fish.length > 0 && cannon.length > 0, 'menu config missing maps, fish or cannon');
  assert(gameControllerSource.includes('__captureFishSmokeBridge') && gameControllerSource.includes('enterMap') && gameControllerSource.includes('exitBattle'), 'Cocos smoke bridge missing');
  assert(customTextInputSource.includes('export class CustomTextInput') && customTextInputSource.includes('getValue(): string') && customTextInputSource.includes('setValue(value: string): void'), 'custom input component contract missing');
  assert(gameControllerSource.includes("this.hud.setFeedbackHandler(() => this.openFeedbackOverlay('battle_hud'))"), 'battle feedback entry missing');
  assert(gameControllerSource.includes("getAccountGateState: () => this.getAccountGateBridgeState()") && gameControllerSource.includes('setAccountGateDraft: (username: string, password: string) => this.setAccountGateDraft(username, password)') && gameControllerSource.includes("openFeedback: (source = 'battle_hud') =>") && gameControllerSource.includes('setFeedbackDraft: (message: string, category: FeedbackCategory = this.feedbackCategory, source: FeedbackSource = \'battle_hud\') =>') && gameControllerSource.includes('submitFeedback: (message: string, category: FeedbackCategory = \'other\', source: FeedbackSource = \'battle_hud\') =>'), 'feedback/account smoke bridge methods missing');
  assert(feedbackServiceSource.includes("fetch(`${this.baseUrl}/api/feedback`") && feedbackServiceSource.includes("...(token ? { Authorization: `Bearer ${token}` } : {})"), 'feedback service request contract missing');
  assert(hudControllerSource.includes("this.createFeedbackButton();") && hudControllerSource.includes("this.createTopRightButton('FeedbackButton', '意见反馈'"), 'HUD feedback button missing');
  assert(resultPanelSource.includes("{ text: '意见反馈', onClick: () => this.actions.openFeedback() }"), 'result panel feedback button missing');
  assert(feedbackRoutesSource.includes("const VALID_SOURCES = new Set(['battle_hud', 'result_panel']);") && feedbackRoutesSource.includes("if (feedbackPath !== '/api/feedback')"), 'feedback route contract missing');
  assert(collisionSystemSource.includes('private static readonly economyCatchScale = 0.62;'), 'catch-rate economy scale missing');
  assert(collisionSystemSource.includes('private static getRewardCatchScale'), 'reward-sensitive catch-rate scaling missing');
  assert(gameControllerSource.includes('captureBonus: base.captureBonus + captureBonus'), 'single-player capture bonus should stay enabled');
  assert(guestSaveServiceSource.includes("const GUEST_ID_STORAGE_KEY = 'capture_fish_guest_id_v1';"), 'guest id storage key missing');
  assert(guestSaveServiceSource.includes("guestId: this.getOrCreateGuestId()"), 'guest default id missing');
  assert(guestSaveServiceSource.includes('coins: 1000'), 'guest default coins should be 1000');
  assert(guestSaveServiceSource.includes('static createFreshGuestSave'), 'guest fresh reset helper missing');
  assert(guestSaveServiceSource.includes("guestId: previous?.guestId || this.getOrCreateGuestId()"), 'guest reset should preserve guest id');
  assert(countMatches(gameControllerSource, /this\.resetGuestSave\(\);/g) >= 3, 'guest reset should run on launch, guest mode and logout');
  assert(!Object.keys(featureFlags).some((key) => /commercial|offer/i.test(key)), 'feature flags should be gameplay-only');
  assert(effects.some((effect) => effect.layer === 'boss_hit'), 'boss hit effect missing');
  assert(economy.activityRewards.length > 0, 'activity rewards missing');

  const save = normalizeSave(createDefaultSave('account'), 'account');
  const selectedTheme = themes.find((theme) => Array.isArray(theme.layers) && theme.layers.length > 0) || themes[0];
  const selectedCannon = cannon.find((item) => item.level === save.selectedInitialCannonLevel) || cannon[0];
  assert(selectedTheme.designResolution?.width > 0 && selectedTheme.bgm, 'selected map config invalid');
  assert(selectedCannon.fireCost > 0 && selectedCannon.damage > 0, 'selected cannon invalid');

  const tide = tides[0];
  const normalFish = fish.find((item) => item.sizeBand !== 'boss') || fish[0];
  const bossFish = fish.find((item) => item.sizeBand === 'boss') || fish[fish.length - 1];
  const battle = {
    fireCount: 12,
    caughtFish: 0,
    fishTideCount: 0,
    earnedCoins: 0,
    spentCoins: 0,
    bossCaught: 0,
  };

  battle.spentCoins += selectedCannon.fireCost * battle.fireCount;
  save.coins = Math.max(0, save.coins - battle.spentCoins);
  battle.caughtFish += 1;
  battle.earnedCoins += normalFish.coinReward * (tide.rewardMultiplier || 1);
  battle.fishTideCount += 1;
  battle.bossCaught += 1;
  battle.earnedCoins += bossFish.coinReward;
  save.coins += Math.round(battle.earnedCoins);
  save.score += Math.round(battle.earnedCoins);
  applyCollection(save, normalFish.id, normalFish.radius * 1.22);
  applyCollection(save, bossFish.id, bossFish.radius * 1.18);

  save.dailyTasks.tasks.catch_30.progress = 1;
  claimTask(save, 'catch_30', 80);
  const chain = activities.find((activity) => activity.templateType === 'task_chain');
  assert(chain, 'task-chain activity missing');
  applyActivityProgress(save, chain, 1000);
  claimActivity(save, chain);

  const normalized = normalizeSave(save, 'account');
  assert(normalized.coins >= 0 && normalized.score >= 0, 'settlement economy invalid');
  assert(Object.keys(normalized.fishCollection).length >= 2, 'fish collection did not update');
  assert(Object.keys(normalized.rareSizeRecords).length >= 2, 'rare size records did not update');
  assert(normalized.activityClaims[chain.id] === true, 'activity claim did not persist');

  const challenge = challenges[0];
  assert(challenge && themes.some((theme) => theme.id === challenge.themeId), 'challenge config missing valid theme');
  const bestStars = evaluateChallengeStars(challenge, { ...battle, caughtFish: battle.caughtFish + 30 });
  normalized.challengeProgress[challenge.id] = { bestStars, bestMetric: battle.caughtFish + 30, completedAt: Date.now() };
  for (const reward of challenge.rewards.filter((item) => item.stars <= bestStars)) {
    normalized.challengeRewardClaims[`${challenge.id}:${reward.stars}`] = true;
    normalized.coins += reward.coins;
  }
  const challengeNormalized = normalizeSave(normalized, 'account');
  assert(challengeNormalized.challengeProgress[challenge.id].bestStars >= 1, 'challenge progress did not persist');
  assert(Object.keys(challengeNormalized.challengeRewardClaims).length > 0, 'challenge reward chain did not persist');

  const mixedMetricChallenge = challenges.find((item) => new Set(item.starRules.map((rule) => rule.metric)).size > 1);
  if (mixedMetricChallenge) {
    const partialMixedStars = evaluateChallengeStars(mixedMetricChallenge, {
      ...battle,
      bossCaught: 1,
      earnedCoins: 0,
      spentCoins: 0,
      highestCombo: 0,
      highLevelHits: 0,
      rareFish: 0,
    });
    const fullMixedStars = evaluateChallengeStars(mixedMetricChallenge, {
      ...battle,
      bossCaught: 1,
      earnedCoins: 2000,
      spentCoins: 200,
      highestCombo: 20,
      highLevelHits: 20,
      rareFish: 4,
    });
    assert(partialMixedStars === 1, 'mixed metric challenge should not reuse first metric for all stars');
    assert(fullMixedStars >= 3, 'mixed metric challenge should award stars per metric');
  }

  const ecosystem = ecosystems.find((item) => item.themeId === selectedTheme.id) || ecosystems[0];
  assert(ecosystem && themes.some((theme) => theme.id === ecosystem.themeId), 'map ecosystem missing valid theme');
  challengeNormalized.mapMastery[ecosystem.themeId] = {
    xp: 220,
    level: 2,
    weatherEvents: { [ecosystem.weatherEvents[0].id]: 1 },
    zones: { [ecosystem.zones[0].id]: 1 },
    tasks: { [ecosystem.tasks[0].id]: ecosystem.tasks[0].target },
    bossDefeats: battle.bossCaught,
    maxFishSize: 520,
    rewardClaims: { [`${ecosystem.themeId}:2`]: true },
  };
  const mapNormalized = normalizeSave(challengeNormalized, 'account');
  assert(mapNormalized.mapMastery[ecosystem.themeId].level >= 2, 'map mastery did not persist');
  assert(Object.keys(mapNormalized.mapMastery[ecosystem.themeId].tasks).length > 0, 'map task progress did not persist');

  const bossPhase = bossPhases.find((config) => config.fishId === bossFish.id) || bossPhases[0];
  assert(bossPhase && fish.find((item) => item.id === bossPhase.fishId)?.sizeBand === 'boss', 'boss phase config missing valid boss');
  const speedPhase = bossPhase.phases.find((phase) => phase.speedMultiplier && phase.speedMultiplier !== 1);
  if (speedPhase) {
    const bossConfig = fish.find((item) => item.id === bossPhase.fishId);
    const normalDistance = bossConfig.speed * 1 * 1;
    const phaseDistance = bossConfig.speed * speedPhase.speedMultiplier * 1;
    assert(phaseDistance !== normalDistance, 'boss phase speed multiplier must affect movement distance');
  }
  mapNormalized.bossReports[bossPhase.fishId] = {
    defeatCount: 1,
    fastestSeconds: 38,
    highestContribution: battle.earnedCoins,
    weakPointHits: 3,
    maxSize: bossFish.radius,
    seenPhases: { [bossPhase.phases[0].id]: true },
  };
  const combo = specialCombos[0];
  assert(combo && combo.windowSeconds > 0 && combo.rewardBonus >= 0, 'special combo config invalid');
  mapNormalized.specialComboRecords[combo.id] = { triggerCount: 1, lastTriggeredAt: Date.now() };
  mapNormalized.seenTips[`combo:${combo.id}`] = true;
  const strategyNormalized = normalizeSave(mapNormalized, 'account');
  assert(strategyNormalized.bossReports[bossPhase.fishId].defeatCount === 1, 'boss report did not persist');
  assert(strategyNormalized.specialComboRecords[combo.id].triggerCount === 1, 'special combo record did not persist');
  assert(strategyNormalized.seenTips[`combo:${combo.id}`] === true, 'combo tip state did not persist');

  const archetype = cannonArchetypes.find((item) => item.id !== 'balanced_core') || cannonArchetypes[0];
  assert(archetype && themes.some((theme) => archetype.recommendedThemeIds.includes(theme.id)), 'archetype config missing valid theme');
  strategyNormalized.cannonArchetypes[archetype.id] = true;
  strategyNormalized.activeCannonArchetypeId = archetype.id;
  strategyNormalized.loadouts.slot_2 = { cannonLevel: Math.min(strategyNormalized.ownedCannonLevel, Math.max(1, archetype.requiredLevel)), skinId: strategyNormalized.equippedCannonSkinId, skillId: strategyNormalized.equippedSkillId, archetypeId: archetype.id };
  strategyNormalized.activeLoadoutId = 'slot_2';
  const achievement = achievements.find((item) => item.source === 'bossCaught') || achievements[0];
  strategyNormalized.achievements[achievement.id] = { progress: achievement.target, claimed: true };
  strategyNormalized.showcaseCabinet = { featuredFishIds: [bossFish.id], featuredAchievementIds: [achievement.id] };
  const loadoutNormalized = normalizeSave(strategyNormalized, 'account');
  assert(loadoutNormalized.activeCannonArchetypeId === archetype.id, 'active cannon archetype did not persist');
  assert(loadoutNormalized.loadouts.slot_2.archetypeId === archetype.id, 'loadout archetype did not persist');
  assert(loadoutNormalized.achievements[achievement.id].claimed === true, 'achievement claim did not persist');
  assert(loadoutNormalized.showcaseCabinet.featuredFishIds[0] === bossFish.id, 'showcase cabinet did not persist');
  loadoutNormalized.trackedGoal = { type: 'map_task', id: ecosystem.themeId, targetId: ecosystem.tasks[0].id, updatedAt: Date.now() };
  loadoutNormalized.growthPlanState = { startedAt: Date.now(), checkins: { day1: true, day3: true } };
  const growthNormalized = normalizeSave(loadoutNormalized, 'account');
  assert(growthNormalized.trackedGoal.id === ecosystem.themeId, 'tracked goal did not persist');
  assert(growthNormalized.growthPlanState.checkins.day3 === true, 'growth plan did not persist');
}

function checkMultiplayerSettlementFlow() {
  const room = new Room('smoke');
  const socket = { readyState: 1, send: () => {} };
  const player = room.addPlayer(socket, 'Smoke', {
    avatarId: 'rookie_fisher',
    titleId: 'newcomer',
    rareSizeRecords: {
      whale_shark: { fishId: 'whale_shark', size: 520, caughtAt: Date.now() },
    },
  });
  room.fire(player.playerId, 90, 2);
  room.handleQuickPhrase(player.playerId, 'focus_boss');
  room.handleCoopSkill(player.playerId, 'focus_fire');
  room.sendSettlement(player.playerId);
  const state = room.roomState();
  assert(state.players.length === 1, 'room state missing player');
  assert(state.rareSizeLeaderboard?.length > 0, 'room rare-size leaderboard missing');
  assert(state.roomTasks.length > 0, 'room tasks missing');
}

async function runRealClientSmoke() {
  const options = parsePreviewArgs(process.argv.slice(2));
  let session;
  try {
    session = await openPreviewPage(options);
    await installRuntimeMonitors(session.client);
    const ready = await waitForBridge(session.client, 45000);
    assert(ready.canvasCount > 0, 'real preview canvas missing');

    const initial = await callBridge(session.client, 'getState');
    assert(!initial.missingBridge, 'real preview smoke bridge missing');
    assert(initial.bridgeVersion >= 4, `real preview smoke bridge is stale: ${JSON.stringify(initial)}`);

    const lobby = await callBridge(session.client, 'openProductLobby', ['map']);
    assert(!lobby.missingBridge, `real preview product lobby bridge missing: ${JSON.stringify(lobby)}`);
    assert(lobby.menuVisible === true && lobby.resultVisible !== true, `real preview product lobby did not open cleanly: ${JSON.stringify(lobby)}`);

    const battle = await callBridge(session.client, 'enterMap', ['reef_day']);
    assert(battle.initialized === true, 'real preview did not enter battle');
    assert(battle.menuVisible === false, 'real preview menu still visible after enterMap');

    const beforeFireCoins = battle.coins;
    const fired = await callBridge(session.client, 'fire', [6]);
    assert(fired.initialized === true, 'real preview left battle while firing');
    assert(fired.bulletCount > 0 || fired.coins < beforeFireCoins || fired.floatingTextCount > 0, 'real preview fire did not change battle state');

    await wait(900);
    const settled = await callBridge(session.client, 'exitBattle');
    assert(settled.menuVisible === true || settled.resultVisible === true, 'real preview did not exit battle to menu/result state');

    const rewardCenter = await callBridge(session.client, 'openMenu', ['rewardCenter']);
    assert(rewardCenter.menuVisible === true, 'real preview could not open reward center menu');

    console.log(`client-smoke real ok ${JSON.stringify({ url: session.url, cdpEndpoint: session.cdpEndpoint, initial, lobby, battle, fired, settled, rewardCenter })}`);
  } catch (error) {
    const prefix = error.blocked ? 'client-smoke real BLOCKED' : 'client-smoke real failed';
    console.error(`${prefix} ${JSON.stringify({ reason: error.message, url: options.url, cdpEndpoint: options.cdpEndpoint })}`);
    process.exit(error.blocked ? 2 : 1);
  } finally {
    session?.client.close();
  }
}

async function main() {
  if (process.argv.includes('--real-client')) {
    await runRealClientSmoke();
    return;
  }
  checkConfigToMenuToBattleFlow();
  checkMultiplayerSettlementFlow();
  console.log('client-smoke ok');
}

void main();
