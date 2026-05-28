const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const configRoot = path.join(root, 'assets/resources/config');
const scenarioTypes = ['normal', 'fish_tide', 'boss', 'activity'];
const rewardPolicies = ['fishOnly', 'fishAndTasks', 'fishTasksActivity'];

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(configRoot, file), 'utf8'));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function percentile(values, ratio) {
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * ratio)));
  return sorted[index] ?? 0;
}

function average(values) {
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function weightedPick(items, weight, rng) {
  const total = items.reduce((sum, item) => sum + Math.max(1, weight(item)), 0);
  let cursor = rng() * total;
  for (const item of items) {
    cursor -= Math.max(1, weight(item));
    if (cursor <= 0) {
      return item;
    }
  }
  return items[items.length - 1];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getMetricValue(metric, stats, noBankruptcyStreak) {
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

function evaluateChallengeStars(challenge, stats, noBankruptcyStreak) {
  return challenge.starRules
    .filter((rule) => getMetricValue(rule.metric, stats, noBankruptcyStreak) >= rule.target)
    .reduce((value, rule) => Math.max(value, rule.stars), 0);
}

function buildFishPoolForTheme(theme, fish, phase, scenarioType = 'normal') {
  const phasePool = fish.filter((item) => item.minPhase <= phase && item.maxPhase >= phase);
  const exclusiveIds = Array.isArray(theme.exclusiveFishIds) ? theme.exclusiveFishIds : [];
  const exclusivePool = exclusiveIds
    .map((id) => phasePool.find((item) => item.id === id))
    .filter(Boolean);
  const basePool = exclusivePool.length > 0 ? exclusivePool : phasePool;
  if (scenarioType === 'boss') {
    const bossPool = basePool.filter((item) => item.sizeBand === 'boss');
    return bossPool.length > 0 ? bossPool : basePool;
  }
  if (scenarioType === 'activity') {
    const highValue = basePool.filter((item) => item.special || item.rarity === 'rare' || item.rarity === 'elite' || item.rarity === 'legend');
    return highValue.length > 0 ? highValue : basePool;
  }
  return basePool;
}

function buildScenarios(economy, cannon, themes, archetypes) {
  return economy.riskProfiles.map((profile, index) => {
    const levels = profile.cannonLevels.map((level) => cannon.find((row) => row.level === level)).filter(Boolean);
    return {
      id: profile.id,
      title: profile.title,
      phase: profile.phase,
      levels,
      theme: themes[index % themes.length],
      archetype: archetypes[index % archetypes.length] || { id: 'balanced_core', damageMultiplier: 1, cooldownMultiplier: 1, netRadiusMultiplier: 1 },
      startCoins: profile.phase === 1 ? 1000 : profile.phase === 2 ? 650 : 2200,
      minutes: profile.phase === 1 ? 4 : profile.phase === 2 ? 6 : 8,
    };
  });
}

function getTaskProgressValue(source, stats) {
  return Math.max(0, stats[source] || 0);
}

function getTaskRewardAndEfficiency(theme, ecosystems, stats, minutes) {
  const ecosystem = ecosystems.find((item) => item.themeId === theme.id);
  if (!ecosystem || !Array.isArray(ecosystem.tasks) || ecosystem.tasks.length === 0) {
    return { reward: 0, efficiency: 0, tasks: [] };
  }
  const tasks = ecosystem.tasks.map((task) => {
    const progress = getTaskProgressValue(task.source, stats);
    const completion = Math.min(1, progress / Math.max(1, task.target));
    return {
      id: task.id,
      title: task.title,
      progress,
      target: task.target,
      rewardXp: task.rewardXp || 0,
      completion,
    };
  });
  const reward = tasks.reduce((sum, task) => sum + Math.round(task.rewardXp * task.completion * 0.55), 0);
  const efficiency = tasks.reduce((sum, task) => sum + task.completion, 0) / Math.max(1, minutes);
  return { reward, efficiency: Number(efficiency.toFixed(3)), tasks };
}

function getActivityReward(activities, stats, scenarioType) {
  if (scenarioType !== 'activity') {
    return 0;
  }
  const active = activities.filter((activity) => activity.active !== false).slice(0, 4);
  if (active.length === 0) {
    return 0;
  }
  return active.reduce((sum, activity) => {
    const target = activity.target || activity.chainSteps?.reduce((value, step) => value + (step.target || 0), 0) || 1;
    const progress = Math.min(target, stats.caughtFish + stats.fishTideCount * 3 + stats.bossCaught * 8);
    const completion = progress / Math.max(1, target);
    return sum + Math.round((activity.reward || 0) * completion + (activity.finalChestReward || 0) * completion * 0.4);
  }, 0);
}

function simulateSession(scenario, fish, challenges, rng, options) {
  const scenarioType = options.scenarioType || 'normal';
  const rewardPolicy = options.rewardPolicy || 'fishOnly';
  const tides = options.tides || [];
  const activities = options.activities || [];
  const ecosystems = options.ecosystems || [];
  let coins = scenario.startCoins;
  let combo = 0;
  const stats = {
    spentCoins: 0,
    earnedCoins: 0,
    caughtFish: 0,
    rareFish: 0,
    bossCaught: 0,
    highestCombo: 0,
    highLevelHits: 0,
    fishTideCount: 0,
    treasureCaught: 0,
  };
  const pool = buildFishPoolForTheme(scenario.theme, fish, scenario.phase, scenarioType);
  const shotsPerMinute = 60 / average(scenario.levels.map((level) => level.cooldown * (scenario.archetype.cooldownMultiplier || 1)));
  const intensity = scenarioType === 'fish_tide' ? 0.78 : scenarioType === 'boss' ? 0.54 : scenarioType === 'activity' ? 0.66 : scenario.phase === 1 ? 0.45 : scenario.phase === 2 ? 0.58 : 0.68;
  const shots = Math.max(1, Math.round(shotsPerMinute * scenario.minutes * intensity));
  const tide = tides.find((item) => item.phase === scenario.phase) || tides[0] || { rewardMultiplier: 1.6 };
  const tideChance = scenarioType === 'fish_tide' ? 0.34 : 0.055;
  for (let index = 0; index < shots; index += 1) {
    const cannon = scenario.levels[index % scenario.levels.length];
    const target = weightedPick(pool, (item) => {
      const bossWeight = scenarioType === 'boss' && item.sizeBand === 'boss' ? 18 : 1;
      const activityWeight = scenarioType === 'activity' && (item.special || item.rarity === 'rare' || item.rarity === 'elite' || item.rarity === 'legend') ? 3 : 1;
      return (item.spawnWeight || 1) * bossWeight * activityWeight;
    }, rng);
    coins -= cannon.fireCost;
    stats.spentCoins += cannon.fireCost;
    if (cannon.level >= 6) {
      stats.highLevelHits += 1;
    }
    const archetypeDamage = scenario.archetype.damageMultiplier || 1;
    const scenarioBonus = scenarioType === 'boss' && target.sizeBand === 'boss' ? 0.06 : scenarioType === 'activity' && target.special ? 0.03 : 0;
    const rewardCatchScale = 1 / (1 + Math.log1p(Math.max(0, (target.coinReward || 0) - 1)) * 0.18);
    const rawCatchChance = (target.catchBase || 0.1)
      + (cannon.captureBonus || 0)
      + (archetypeDamage - 1) * 0.03
      + scenarioBonus
      - Math.max(0, target.tier - cannon.level) * 0.018;
    const catchChance = clamp(rawCatchChance * 0.62 * rewardCatchScale, 0.01, 0.5);
    if (rng() < catchChance) {
      const tideBoost = rng() < tideChance ? tide.rewardMultiplier || 1.6 : 1;
      if (tideBoost > 1) {
        stats.fishTideCount += 1;
      }
      const reward = Math.round(target.coinReward * tideBoost * (scenarioType === 'activity' ? 1.08 : 1));
      coins += reward;
      stats.earnedCoins += reward;
      stats.caughtFish += 1;
      combo += 1;
      stats.highestCombo = Math.max(stats.highestCombo, combo);
      if (target.rarity === 'rare' || target.rarity === 'elite' || target.rarity === 'legend') {
        stats.rareFish += 1;
      }
      if (target.sizeBand === 'boss') {
        stats.bossCaught += 1;
      }
      if (target.special === 'treasure') {
        stats.treasureCaught += 1;
      }
    } else {
      combo = 0;
    }
    if (coins <= 0) {
      break;
    }
  }
  const taskResult = getTaskRewardAndEfficiency(scenario.theme, ecosystems, stats, scenario.minutes);
  const taskReward = rewardPolicy === 'fishOnly' ? 0 : taskResult.reward;
  const activityReward = rewardPolicy === 'fishTasksActivity' ? getActivityReward(activities, stats, scenarioType) : 0;
  coins += taskReward + activityReward;
  stats.earnedCoins += taskReward + activityReward;
  const noBankruptcyStreak = coins > 0 ? 1 : 0;
  const challengeStars = challenges.map((challenge) => evaluateChallengeStars(challenge, stats, noBankruptcyStreak));
  return {
    netCoins: stats.earnedCoins - stats.spentCoins,
    endCoins: coins,
    bankrupt: coins <= 0,
    growthSpeed: stats.caughtFish + stats.rareFish * 3 + stats.bossCaught * 8 + stats.highestCombo + taskResult.efficiency * 10,
    stats,
    taskReward,
    activityReward,
    targetProgressEfficiency: taskResult.efficiency,
    taskProgress: taskResult.tasks,
    challengeStars,
    mapReturn: stats.earnedCoins / Math.max(1, scenario.minutes),
  };
}

function summarizeScenario(scenario, fish, challenges, iterations, seed, options) {
  const results = [];
  for (let index = 0; index < iterations; index += 1) {
    results.push(simulateSession(scenario, fish, challenges, createRng(seed + index * 97 + scenario.phase * 1009), options));
  }
  const nets = results.map((result) => result.netCoins);
  const starRates = [1, 2, 3].map((stars) => {
    const attempts = results.length * Math.max(1, challenges.length);
    const passed = results.reduce((sum, result) => sum + result.challengeStars.filter((value) => value >= stars).length, 0);
    return Number((passed / attempts).toFixed(3));
  });
  return {
    id: scenario.id,
    title: scenario.title,
    themeId: scenario.theme.id,
    archetypeId: scenario.archetype.id,
    scenarioType: options.scenarioType || 'normal',
    rewardPolicy: options.rewardPolicy || 'fishOnly',
    averageNetCoins: Math.round(average(nets)),
    p10: Math.round(percentile(nets, 0.1)),
    p50: Math.round(percentile(nets, 0.5)),
    p90: Math.round(percentile(nets, 0.9)),
    bankruptRate: Number((results.filter((result) => result.bankrupt).length / results.length).toFixed(3)),
    growthSpeed: Number(average(results.map((result) => result.growthSpeed)).toFixed(2)),
    averageReturnPerMinute: Math.round(average(results.map((result) => result.mapReturn))),
    taskRewardPerSession: Math.round(average(results.map((result) => result.taskReward))),
    activityRewardPerSession: Math.round(average(results.map((result) => result.activityReward))),
    targetProgressEfficiency: Number(average(results.map((result) => result.targetProgressEfficiency)).toFixed(3)),
    challengeStarRates: { one: starRates[0], two: starRates[1], three: starRates[2] },
  };
}

function summarizeMapScenarios(themes, baseScenario, fish, challenges, tides, activities, ecosystems, seed) {
  return themes.map((theme, themeIndex) => {
    const scenario = { ...baseScenario, theme };
    const returns = scenarioTypes.map((scenarioType, typeIndex) => summarizeScenario(scenario, fish, challenges, 120, seed + themeIndex * 10000 + typeIndex * 1700, {
      scenarioType,
      rewardPolicy: scenarioType === 'activity' ? 'fishTasksActivity' : 'fishAndTasks',
      tides,
      activities,
      ecosystems,
    }));
    return {
      themeId: theme.id,
      scenarios: returns.map((item) => ({
        scenarioType: item.scenarioType,
        returnPerMinute: item.averageReturnPerMinute,
        netCoins: item.averageNetCoins,
        bankruptRate: item.bankruptRate,
        targetProgressEfficiency: item.targetProgressEfficiency,
      })),
      dominanceScore: Math.round(average(returns.map((item) => item.averageReturnPerMinute))),
    };
  });
}

function main() {
  const economy = readJson('economy.json');
  const fish = readJson('fish.json');
  const cannon = readJson('cannon.json');
  const themes = readJson('scene_themes.json');
  const challenges = readJson('challenges.json');
  const archetypes = readJson('cannon_archetypes.json');
  const tides = readJson('fish_tides.json');
  const activities = readJson('event_activities.json');
  const ecosystems = readJson('map_ecosystems.json');
  assert(cannon.length >= 10, 'balance sim needs cannon rows');
  assert(fish.length >= 20, 'balance sim needs enough fish rows');
  assert(themes.length >= 3, 'balance sim needs map rows');
  assert(challenges.length >= 3, 'balance sim needs challenge rows');

  const scenarios = buildScenarios(economy, cannon, themes, archetypes);
  const scenarioReports = scenarios.map((scenario, index) => summarizeScenario(scenario, fish, challenges, 260, 260521000 + index * 10000, {
    scenarioType: 'normal',
    rewardPolicy: 'fishAndTasks',
    tides,
    activities,
    ecosystems,
  }));
  const rewardPolicyComparison = rewardPolicies.map((rewardPolicy, index) => summarizeScenario(scenarios[0], fish, challenges, 180, 260620000 + index * 1200, {
    scenarioType: rewardPolicy === 'fishTasksActivity' ? 'activity' : 'normal',
    rewardPolicy,
    tides,
    activities,
    ecosystems,
  }));
  const mapScenarioReturns = summarizeMapScenarios(themes, scenarios[1] || scenarios[0], fish, challenges, tides, activities, ecosystems, 260630000);
  const mapReturnComparison = mapScenarioReturns.map((report) => ({ themeId: report.themeId, returnPerMinute: report.dominanceScore }));
  const exclusiveFishPoolAudit = themes.map((theme) => {
    const exclusiveIds = Array.isArray(theme.exclusiveFishIds) ? theme.exclusiveFishIds : [];
    const pool = buildFishPoolForTheme(theme, fish, 1, 'normal');
    return { themeId: theme.id, exclusiveFishIds: exclusiveIds.length, simulatedPoolSize: pool.length, usesExclusivePool: exclusiveIds.length > 0 };
  });
  const challengeDifficulty = challenges.map((challenge) => {
    const syntheticStats = { spentCoins: 260, earnedCoins: 900, caughtFish: 38, rareFish: 4, bossCaught: challenge.mode === 'boss_hunt' ? 1 : 0, highestCombo: 16, highLevelHits: 22, fishTideCount: 1 };
    return { id: challenge.id, stars: evaluateChallengeStars(challenge, syntheticStats, 1), metrics: challenge.starRules.map((rule) => rule.metric) };
  });
  const dominanceValues = mapScenarioReturns.map((item) => item.dominanceScore);
  const mapDominanceRisk = {
    highestReturn: Math.max(...dominanceValues),
    lowestReturn: Math.min(...dominanceValues),
    spread: Math.max(...dominanceValues) - Math.min(...dominanceValues),
    singleBestRisk: Math.max(...dominanceValues) > average(dominanceValues) * 1.28,
  };
  const report = {
    seed: 260521000,
    iterationsPerScenario: 260,
    scenarios: scenarioReports,
    rewardPolicyComparison,
    mapScenarioReturns,
    mapReturnComparison,
    exclusiveFishPoolAudit,
    challengeDifficulty,
    mapDominanceRisk,
    beforeAfterTuning: scenarioReports.map((item) => ({ id: item.id, staticBaseline: economy.riskProfiles.find((profile) => profile.id === item.id)?.averageReturnPerMinute ?? 0, monteCarloReturn: item.averageReturnPerMinute })),
    retentionWatchlist: ['new_player_first_battle_complete', 'day1_goal_claim_rate', 'day3_challenge_star_rate', 'day7_map_return_rate', 'target_tracking_progress_rate', 'bankrupt_rate', 'challenge_star_distribution'],
  };

  assert(report.scenarios.every((scenario) => scenario.p10 <= scenario.p50 && scenario.p50 <= scenario.p90), 'balance percentiles invalid');
  assert(report.scenarios.every((scenario) => scenario.bankruptRate >= 0 && scenario.bankruptRate <= 1), 'balance bankruptcy rate invalid');
  assert(report.scenarios.some((scenario) => scenario.challengeStarRates.three > 0), 'challenge 3-star rate missing');
  assert(report.mapScenarioReturns.every((item) => scenarioTypes.every((type) => item.scenarios.some((scenario) => scenario.scenarioType === type))), 'map scenario returns missing split');
  assert(report.rewardPolicyComparison.length === rewardPolicies.length, 'reward policy comparison missing');
  assert(report.exclusiveFishPoolAudit.some((item) => item.usesExclusivePool), 'exclusive fish pool audit missing');
  console.log(`balance-sim ok ${JSON.stringify(report)}`);
}

main();
