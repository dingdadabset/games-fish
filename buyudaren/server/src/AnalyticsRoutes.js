const fs = require('fs');
const path = require('path');

const MAX_BODY_BYTES = 32 * 1024;

const ALERT_RULES = [
  { id: 'config_exception_spike', title: '配置加载异常', area: 'config', threshold: 1, target: 'ops:config' },
  { id: 'save_exception_spike', title: '存档异常', area: 'save', threshold: 1, target: 'ops:save' },
  { id: 'account_exception_spike', title: '账号接口异常', area: 'account', threshold: 1, target: 'ops:account' },
  { id: 'activity_exception_spike', title: '活动状态异常', area: 'activity', threshold: 1, target: 'ops:activity' },
  { id: 'multiplayer_exception_spike', title: '联网异常', area: 'multiplayer', threshold: 2, target: 'ops:multiplayer' },
];

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (Buffer.byteLength(raw) > MAX_BODY_BYTES) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

class AnalyticsStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async init() {
    await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  async append(event) {
    await fs.promises.appendFile(this.filePath, `${JSON.stringify(event)}\n`, 'utf8');
  }

  async summary() {
    let raw = '';
    try {
      raw = await fs.promises.readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
    const events = raw.split(/\r?\n/).filter(Boolean).map((line) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        return null;
      }
    }).filter(Boolean);
    const count = (name) => events.filter((event) => event.event === name).length;
    const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : 0;
    const sum = (items, field) => items.reduce((total, event) => total + (Number(event.properties?.[field]) || 0), 0);
    const battleEnds = events.filter((event) => event.event === 'battle_end');
    const exceptions = events.filter((event) => event.event === 'exception');
    const firstBattles = battleEnds.filter((event) => event.sessionCount === 1 || event.properties?.firstBattleCompleted === false);
    const averageBattleSeconds = Math.round(sum(battleEnds, 'durationSeconds') / Math.max(1, battleEnds.length));
    const averageFireCount = Math.round(sum(battleEnds, 'fireCount') / Math.max(1, battleEnds.length));
    const averageCaughtFish = Math.round(sum(battleEnds, 'caughtFish') / Math.max(1, battleEnds.length));
    const averageNetCoins = Math.round(sum(battleEnds, 'netCoins') / Math.max(1, battleEnds.length));
    const highMultiplierBattles = battleEnds.filter((event) => Number(event.properties?.maxCannonLevelUsed) >= 4).length;
    const firstBattleBankrupts = firstBattles.filter((event) => event.properties?.bankrupt === true).length;
    const installs = new Set(events.map((event) => event.installAt).filter(Boolean));
    const retained = new Set(events.filter((event) => event.installAt && event.receivedAt - event.installAt >= 86400000).map((event) => event.installAt));
    const activityShown = count('activity_entry_exposed');
    const activityClicks = events.filter((event) => event.event === 'menu_module_clicked' && event.properties?.module === 'events').length;
    const activityCompleted = count('activity_completed');
    const alerts = this.buildAlerts(exceptions);
    return {
      totalEvents: events.length,
      sessionStarts: count('session_start'),
      tutorialCompleted: count('tutorial_completed'),
      battles: battleEnds.length,
      firstBattleBankruptRate: ratio(firstBattleBankrupts, firstBattles.length),
      averageBattleSeconds,
      dailyTaskClaims: count('daily_task_claimed'),
      activityCompleted,
      activityClicks,
      exceptionCount: count('exception'),
      dayTwoRetentionProxy: installs.size > 0 ? retained.size / installs.size : 0,
      generatedAt: Date.now(),
      funnel: {
        sessionStarts: count('session_start'),
        firstBattleStarts: events.filter((event) => event.event === 'battle_start' && event.properties?.firstBattleCompleted === false).length,
        tutorialCompleted: count('tutorial_completed'),
        firstFishCaught: count('first_fish_caught'),
        firstBattleCompleted: firstBattles.length,
        firstRewardClaimed: count('first_reward_claimed') + count('daily_task_claimed') + count('activity_reward_claimed'),
      },
      battle: {
        battles: battleEnds.length,
        averageBattleSeconds,
        averageFireCount,
        averageCaughtFish,
        averageNetCoins,
        coinsInsufficient: count('coins_insufficient'),
        highMultiplierUseRate: ratio(highMultiplierBattles, battleEnds.length),
        firstBattleBankruptRate: ratio(firstBattleBankrupts, firstBattles.length),
      },
      activity: {
        exposed: activityShown,
        clicked: activityClicks,
        progressed: count('activity_progress'),
        completed: activityCompleted,
        claimed: count('activity_reward_claimed'),
        completionRate: ratio(activityCompleted, Math.max(1, activityShown)),
      },
      retention: {
        dailyTaskClaims: count('daily_task_claimed'),
        weeklyTaskClaims: count('weekly_task_claimed'),
        roomPointsEarned: count('room_points_earned'),
        dayTwoRetentionProxy: installs.size > 0 ? retained.size / installs.size : 0,
      },
      release: {
        exceptionCount: count('exception'),
        configFailures: this.countExceptions(exceptions, 'config'),
        saveFailures: this.countExceptions(exceptions, 'save'),
        accountFailures: this.countExceptions(exceptions, 'account'),
        activityFailures: this.countExceptions(exceptions, 'activity'),
        multiplayerFailures: this.countExceptions(exceptions, 'multiplayer'),
        activeAlerts: alerts.filter((alert) => alert.status === 'active').length,
      },
      alerts,
    };
  }

  alerts() {
    return this.summary().then((summary) => ({ generatedAt: summary.generatedAt, alerts: summary.alerts }));
  }

  countExceptions(exceptions, area) {
    return exceptions.filter((event) => String(event.properties?.area || event.properties?.system || '').includes(area)).length;
  }

  buildAlerts(exceptions) {
    return ALERT_RULES.map((rule) => {
      const count = this.countExceptions(exceptions, rule.area);
      return {
        id: rule.id,
        title: rule.title,
        status: count >= rule.threshold ? 'active' : 'ok',
        count,
        threshold: rule.threshold,
        target: rule.target,
        lastTriggeredAt: exceptions.filter((event) => String(event.properties?.area || event.properties?.system || '').includes(rule.area)).reduce((latest, event) => Math.max(latest, event.receivedAt || 0), 0),
      };
    });
  }
}

async function handleAnalyticsRequest(req, res, store) {
  const analyticsPath = req.url ? req.url.split('?')[0] : '';
  if (analyticsPath === '/api/analytics/summary' || analyticsPath === '/api/analytics/alerts') {
    if (req.method === 'OPTIONS') {
      sendJson(res, 204, {});
      return true;
    }
    if (req.method !== 'GET') {
      sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
      return true;
    }
    sendJson(res, 200, analyticsPath === '/api/analytics/alerts' ? await store.alerts() : await store.summary());
    return true;
  }
  if (!req.url || !req.url.startsWith('/api/analytics/events')) {
    return false;
  }
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return true;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return true;
  }

  try {
    const raw = await readBody(req);
    const payload = raw ? JSON.parse(raw) : {};
    const event = typeof payload.event === 'string' ? payload.event.slice(0, 80) : '';
    if (!event) {
      sendJson(res, 400, { code: 'INVALID_EVENT', message: 'Invalid analytics event' });
      return true;
    }
    await store.append({
      event,
      properties: payload.properties && typeof payload.properties === 'object' ? payload.properties : {},
      clientTime: typeof payload.clientTime === 'number' ? payload.clientTime : null,
      sessionCount: typeof payload.sessionCount === 'number' ? payload.sessionCount : null,
      installAt: typeof payload.installAt === 'number' ? payload.installAt : null,
      receivedAt: Date.now(),
    });
    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendJson(res, 400, { code: 'BAD_ANALYTICS_EVENT', message: 'Bad analytics event' });
  }
  return true;
}

module.exports = { AnalyticsStore, handleAnalyticsRequest };
