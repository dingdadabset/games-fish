const fs = require('fs');
const path = require('path');
const { normalizeSave, createDefaultSave } = require('../server/src/SaveSchema');
const { Room } = require('../server/src/Room');
const {
  callBridge,
  captureRuntimeSample,
  installRuntimeMonitors,
  openPreviewPage,
  parseDuration,
  parsePreviewArgs,
  wait,
  waitForBridge,
} = require('./preview-cdp');

const root = path.resolve(__dirname, '..');

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function roughSize(value) {
  return Buffer.byteLength(JSON.stringify(value), 'utf8');
}

function simulateSaveLoop() {
  let save = normalizeSave(createDefaultSave('account'), 'account');
  const report = {
    loops: 120,
    maxRareSizeRecords: 0,
    maxFishCollection: 0,
    maxSaveBytes: 0,
    errors: 0,
    nodeEntityBudget: { fish: 24, bullets: 80, nets: 16, floatingTexts: 60 },
  };
  for (let index = 0; index < report.loops; index += 1) {
    const fishId = index % 10 === 0 ? 'whale_shark' : `fish_${index % 24}`;
    save.coins = Math.max(0, save.coins - ((index % 5) + 1));
    save.score += 12;
    save.trackedGoal = { type: index % 3 === 0 ? 'challenge' : 'map_task', id: index % 3 === 0 ? 'reef_combo_trial' : 'reef_day', targetId: index % 3 === 0 ? undefined : 'reef_catch', updatedAt: Date.now() + index };
    save.growthPlanState = { startedAt: save.growthPlanState.startedAt || Date.now(), checkins: { day1: index > 8, day3: index > 40, day7: index > 88 } };
    save.fishCollection[fishId] = {
      catchCount: (save.fishCollection[fishId]?.catchCount || 0) + 1,
      largestSize: Math.max(save.fishCollection[fishId]?.largestSize || 0, 80 + index),
      firstCaughtAt: save.fishCollection[fishId]?.firstCaughtAt || Date.now(),
      firstRewardClaimed: index % 7 === 0,
    };
    save.rareSizeRecords[fishId] = { fishId, size: 80 + index, caughtAt: Date.now() + index };
    save.mapMastery.reef_day = {
      xp: (save.mapMastery.reef_day?.xp || 0) + 8,
      level: Math.max(1, Math.floor(((save.mapMastery.reef_day?.xp || 0) + 8) / 180) + 1),
      weatherEvents: { calm_current: index },
      zones: { bonus_reef: index },
      tasks: { reef_catch: Math.min(30, index) },
      bossDefeats: Math.floor(index / 20),
      maxFishSize: 80 + index,
      rewardClaims: { 'reef_day:2': true },
    };
    save.specialComboRecords.freeze_lightning_chain = { triggerCount: Math.floor(index / 12) + 1, lastTriggeredAt: Date.now() };
    save.bossReports.whale_shark = {
      defeatCount: Math.floor(index / 16) + 1,
      fastestSeconds: 38,
      highestContribution: 500,
      weakPointHits: index,
      maxSize: 500,
      seenPhases: { entry: true, weakness: index > 30 },
    };
    save.achievements.catch_100 = { progress: index + 1, claimed: index > 60 };
    save.showcaseCabinet = { featuredFishIds: Object.keys(save.rareSizeRecords).slice(0, 5), featuredAchievementIds: ['catch_100'] };
    save = normalizeSave(save, 'account');
    report.maxRareSizeRecords = Math.max(report.maxRareSizeRecords, Object.keys(save.rareSizeRecords).length);
    report.maxFishCollection = Math.max(report.maxFishCollection, Object.keys(save.fishCollection).length);
    report.maxSaveBytes = Math.max(report.maxSaveBytes, roughSize(save));
    assert(save.coins >= 0 && save.score >= 0, 'long-run economy went negative');
    assert(Object.keys(save.rareSizeRecords).length <= 30, 'rare size records grew unexpectedly');
    assert(save.showcaseCabinet.featuredFishIds.length <= 5, 'showcase fish overflow');
    assert(save.trackedGoal && save.growthPlanState.startedAt > 0, 'growth tracking did not persist');
  }
  return report;
}

function simulateRoomLoop() {
  const report = { loops: 30, maxPlayers: 0, maxLeaderboard: 0, maxRoomTasks: 0, settlements: 0 };
  for (let round = 0; round < report.loops; round += 1) {
    const room = new Room(`long_${round}`);
    const sockets = Array.from({ length: 4 }, () => ({ readyState: 1, send: () => {} }));
    const players = sockets.map((socket, index) => room.addPlayer(socket, `P${index + 1}`, {
      rareSizeRecords: {
        whale_shark: { fishId: 'whale_shark', size: 400 + round + index, caughtAt: Date.now() + index },
      },
    }));
    players.forEach((player, index) => {
      room.fire(player.playerId, 80 + index * 10, (index % 3) + 1);
      room.handleQuickPhrase(player.playerId, 'focus_boss');
      room.handleCoopSkill(player.playerId, 'focus_fire');
      room.sendSettlement(player.playerId);
      report.settlements += 1;
    });
    const state = room.roomState();
    report.maxPlayers = Math.max(report.maxPlayers, state.players.length);
    report.maxLeaderboard = Math.max(report.maxLeaderboard, state.rareSizeLeaderboard.length);
    report.maxRoomTasks = Math.max(report.maxRoomTasks, state.roomTasks.length);
    assert(state.players.length === 4, 'long-run room player count invalid');
    assert(state.rareSizeLeaderboard.length <= 20, 'long-run room leaderboard overflow');
    assert(state.roomTasks.length > 0, 'long-run room tasks missing');
  }
  return report;
}

function getArgValue(name) {
  const prefix = `${name}=`;
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : '';
}

async function runRealClientLongRun() {
  const options = parsePreviewArgs(process.argv.slice(2));
  const durationMs = parseDuration(getArgValue('--duration'), 30 * 60 * 1000);
  const sampleIntervalMs = parseDuration(getArgValue('--sample-interval'), 5000);
  const screenshotIntervalMs = parseDuration(getArgValue('--screenshot-interval'), 5 * 60 * 1000);
  let session;
  try {
    session = await openPreviewPage(options);
    await installRuntimeMonitors(session.client);
    await waitForBridge(session.client, 45000);
    await callBridge(session.client, 'enterMap', ['reef_day']);

    const startedAt = Date.now();
    const samples = [];
    const screenshotPaths = [];
    const screenshotRoot = path.join(root, 'results', 'preview-long-run', String(startedAt));
    fs.mkdirSync(screenshotRoot, { recursive: true });
    let nextScreenshotAt = startedAt;
    let step = 0;
    while (Date.now() - startedAt < durationMs) {
      if (step % 12 === 11) {
        await callBridge(session.client, 'exitBattle');
        await wait(500);
        await callBridge(session.client, 'openMenu', ['rewardCenter']);
        await wait(300);
        await callBridge(session.client, 'enterMap', ['reef_day']);
      } else {
        await callBridge(session.client, 'fire', [4]);
      }
      await wait(Math.max(250, sampleIntervalMs));
      const sample = await captureRuntimeSample(session.client);
      samples.push(sample);
      if (Date.now() >= nextScreenshotAt) {
        const screenshot = await session.client.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
        const screenshotPath = path.join(screenshotRoot, `frame_${String(screenshotPaths.length + 1).padStart(3, '0')}.png`);
        fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, 'base64'));
        screenshotPaths.push(screenshotPath);
        nextScreenshotAt = Date.now() + screenshotIntervalMs;
      }
      step += 1;
    }

    const max = (field) => samples.reduce((value, sample) => Math.max(value, Number(sample[field]) || 0), 0);
    const last = samples[samples.length - 1] || {};
    const report = {
      mode: 'real-client-preview',
      url: session.url,
      cdpEndpoint: session.cdpEndpoint,
      durationMs,
      sampleIntervalMs,
      sampleCount: samples.length,
      maxFish: max('fishCount'),
      maxBullets: max('bulletCount'),
      maxNets: max('netCount'),
      maxFloatingTexts: max('floatingTextCount'),
      maxNodeCount: max('nodeCount'),
      maxHeapUsed: max('heapUsed'),
      maxErrors: max('errors'),
      maxUnhandledRejections: max('unhandledRejections'),
      screenshotRoot,
      screenshotPaths,
      last,
    };
    assert(samples.length > 0, 'real long-run produced no samples');
    assert(report.maxErrors === 0, 'real long-run captured window errors');
    assert(report.maxUnhandledRejections === 0, 'real long-run captured unhandled rejections');
    assert(last.canvasCount > 0, 'real long-run lost canvas');
    console.log(`long-run-check real ok ${JSON.stringify(report)}`);
  } catch (error) {
    const prefix = error.blocked ? 'long-run-check real BLOCKED' : 'long-run-check real failed';
    console.error(`${prefix} ${JSON.stringify({ reason: error.message, url: options.url, cdpEndpoint: options.cdpEndpoint, durationMs })}`);
    process.exit(error.blocked ? 2 : 1);
  } finally {
    session?.client.close();
  }
}

async function main() {
  if (process.argv.includes('--real-client')) {
    await runRealClientLongRun();
    return;
  }
  const save = simulateSaveLoop();
  const room = simulateRoomLoop();
  const report = {
    mode: 'node-stability-plus-client-checklist',
    save,
    room,
    clientChecklist: [
      'enter_map',
      'fire_and_catch',
      'boss_phase_speed',
      'fish_tide_audio_transition',
      'settlement_panel',
      'growth_roadmap',
      'reward_center',
      'target_tracking',
    ],
  };
  console.log(`long-run-check ok ${JSON.stringify(report)}`);
}

void main();
