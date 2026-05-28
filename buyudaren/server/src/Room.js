const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const { INITIAL_COINS, ROOM_MAX_PLAYERS } = require('./config');
const { applyFire, canFire, clampAimAngleForSeat, getCannonLevel, getSeatConfig } = require('./GameRules');

const configRoot = path.resolve(__dirname, '../../assets/resources/config');

function readConfigJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(configRoot, `${name}.json`), 'utf8'));
  } catch (error) {
    return fallback;
  }
}

const economyConfig = readConfigJson('economy', {});
const rewardRows = Array.isArray(economyConfig.taskRewards) ? economyConfig.taskRewards : [];
function getEconomyReward(source, fallback) {
  const row = rewardRows.find((item) => item.source === source);
  return Number.isFinite(row?.reward) ? row.reward : fallback;
}

const BOSS_NAMES = ['深海巨鲨', '沉船章鱼王', '熔光鲸王'];
const BASE_BOSS_HP = 260;
const TIDE_TARGET = 24;
const TIDE_REWARD = getEconomyReward('fish_tide_base', 45);
const BOSS_TEAM_REWARD = getEconomyReward('room_boss_team', 120);
const BOSS_MVP_BONUS = getEconomyReward('room_boss_mvp', 180);
const ROOM_TASK_REWARD = getEconomyReward('room_task_shared', 50);
const ROOM_TASK_DURATION_MS = 4 * 60 * 1000;
const COOP_SKILL_DURATION_MS = 12000;
const BULLET_MAX_LIFE = 1.2;
const BULLET_MAX_BOUNCES = 1;
const MULTI_FIELD_WIDTH = 1280;
const MULTI_FIELD_HEIGHT = 720;
const BULLET_BOUNDS = Object.freeze({
  left: -(MULTI_FIELD_WIDTH * 0.7),
  right: MULTI_FIELD_WIDTH * 0.7,
  top: MULTI_FIELD_HEIGHT * 0.7,
  bottom: -(MULTI_FIELD_HEIGHT * 0.7),
});
const QUICK_PHRASES = Object.freeze({
  focus_boss: '集火 Boss！',
  tide_ready: '鱼潮快来了，留金币！',
  need_help: '帮我压这条大鱼！',
  nice_catch: '漂亮捕获！',
});

function makeId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

class Room {
  constructor(roomId) {
    this.roomId = roomId;
    this.players = new Map();
    this.sockets = new Map();
    this.nextBulletId = 1;
    this.activeBullets = new Map();
    this.bossRound = 0;
    this.sharedBoss = this.createBoss();
    this.tideProgress = 0;
    this.roomTaskRound = 0;
    this.roomTasks = this.createRoomTasks();
    this.lastQuickPhraseAt = new Map();
    this.lastSettlement = null;
  }

  get size() {
    return this.players.size;
  }

  hasCapacity() {
    return this.size < ROOM_MAX_PLAYERS;
  }

  addPlayer(socket, name, options = {}) {
    if (!this.hasCapacity()) {
      return null;
    }

    const seat = this.getFreeSeat();
    const seatConfig = getSeatConfig(seat);
    const player = {
      playerId: makeId('p'),
      name: this.normalizePlayerName(name, seat),
      seat,
      connected: true,
      score: 0,
      coins: INITIAL_COINS,
      combo: 0,
      feverRatio: 0,
      feverActive: false,
      cannonLevel: 1,
      aimAngle: seatConfig.defaultAngle,
      nextFireAt: 0,
      contribution: 0,
      bossDamage: 0,
      tideContribution: 0,
      roomTaskContribution: 0,
      assistCount: 0,
      catchCount: 0,
      mvpCount: 0,
      roomPoints: 0,
      seasonRewardClaimed: false,
      coopSkillBoostUntil: 0,
      focusTarget: '',
      avatarId: this.normalizeCosmeticId(options.avatarId, 'rookie_fisher'),
      titleId: this.normalizeCosmeticId(options.titleId, 'newcomer'),
      rareSizeRecords: this.normalizeRareSizeRecords(options.rareSizeRecords),
    };

    socket.playerId = player.playerId;
    socket.roomId = this.roomId;
    this.players.set(player.playerId, player);
    this.sockets.set(player.playerId, socket);
    return player;
  }

  removePlayer(playerId) {
    const player = this.players.get(playerId);
    if (!player) {
      return null;
    }
    this.players.delete(playerId);
    this.sockets.delete(playerId);
    return player;
  }

  getFreeSeat() {
    const used = new Set([...this.players.values()].map((player) => player.seat));
    for (let seat = 0; seat < ROOM_MAX_PLAYERS; seat += 1) {
      if (!used.has(seat)) {
        return seat;
      }
    }
    return 0;
  }

  toPublicPlayer(player) {
    return {
      playerId: player.playerId,
      name: player.name,
      seat: player.seat,
      connected: player.connected,
      score: player.score,
      coins: player.coins,
      combo: player.combo,
      feverRatio: player.feverRatio,
      feverActive: player.feverActive,
      cannonLevel: player.cannonLevel,
      aimAngle: player.aimAngle,
      contribution: player.contribution,
      bossDamage: player.bossDamage,
      mvpCount: player.mvpCount,
      roomPoints: player.roomPoints,
      seasonRank: this.getSeasonRank(player.roomPoints),
      avatarId: player.avatarId,
      titleId: player.titleId,
    };
  }

  roomState() {
    return {
      type: 'room_state',
      roomId: this.roomId,
      serverTime: Date.now(),
      players: [...this.players.values()].map((player) => this.toPublicPlayer(player)),
      fish: [],
      roomGoal: this.roomGoal(),
      roomTasks: this.roomTasks,
      settlement: this.lastSettlement || undefined,
      rareSizeLeaderboard: this.roomRareSizeLeaderboard(),
    };
  }

  sendTo(playerId, message) {
    const socket = this.sockets.get(playerId);
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    }
  }

  broadcast(message, exceptPlayerId) {
    const payload = JSON.stringify(message);
    for (const [playerId, socket] of this.sockets) {
      if (playerId === exceptPlayerId || socket.readyState !== WebSocket.OPEN) {
        continue;
      }
      socket.send(payload);
    }
  }

  setAim(playerId, angle) {
    const player = this.players.get(playerId);
    if (!player) {
      return;
    }
    player.aimAngle = clampAimAngleForSeat(angle, player.seat);
    this.broadcast({
      type: 'player_aim',
      serverTime: Date.now(),
      playerId,
      angle: player.aimAngle,
    });
  }

  setLevel(playerId, level) {
    const player = this.players.get(playerId);
    if (!player) {
      return;
    }
    player.cannonLevel = getCannonLevel(level).level;
    this.broadcast({
      type: 'player_level',
      serverTime: Date.now(),
      playerId,
      level: player.cannonLevel,
    });
  }

  fire(playerId, requestedAngle, requestedLevel) {
    const player = this.players.get(playerId);
    if (!player) {
      return;
    }
    const now = Date.now();
    player.cannonLevel = getCannonLevel(requestedLevel || player.cannonLevel).level;
    player.aimAngle = clampAimAngleForSeat(requestedAngle ?? player.aimAngle, player.seat);
    if (!canFire(player, now)) {
      this.sendTo(playerId, {
        type: 'fire_rejected',
        serverTime: now,
        reason: player.coins < getCannonLevel(player.cannonLevel).fireCost ? 'NOT_ENOUGH_COINS' : 'COOLDOWN',
      });
      return;
    }

    const cannon = applyFire(player, now);
    const seat = getSeatConfig(player.seat);
    const angleRad = (player.aimAngle * Math.PI) / 180;
    const bullet = {
      bulletId: this.nextBulletId,
      playerId,
      seat: player.seat,
      x: seat.x + Math.cos(angleRad) * 80,
      y: seat.y + Math.sin(angleRad) * 80,
      angle: player.aimAngle,
      level: cannon.level,
      speed: cannon.bulletSpeed,
      radius: cannon.bulletRadius,
      netRadius: cannon.netRadius,
      damage: cannon.damage,
      captureBonus: cannon.captureBonus,
    };
    this.activeBullets.set(bullet.bulletId, {
      bulletId: bullet.bulletId,
      x: bullet.x,
      y: bullet.y,
      velocityX: Math.cos(angleRad) * cannon.bulletSpeed,
      velocityY: Math.sin(angleRad) * cannon.bulletSpeed,
      radius: cannon.bulletRadius,
      life: BULLET_MAX_LIFE,
      bounceCount: 0,
      maxBounces: BULLET_MAX_BOUNCES,
    });
    this.nextBulletId += 1;
    const roomGoalEvents = this.applyRoomGoals(player, cannon);
    const roomTaskEvents = this.applyRoomTasks(player, cannon);

    this.broadcast({
      type: 'bullet_fired',
      serverTime: now,
      ...bullet,
      coins: player.coins,
    });
    this.broadcastEconomy(player.playerId);
    for (const event of roomGoalEvents) {
      this.broadcastRoomGoal(event);
    }
    if (roomTaskEvents.length > 0) {
      this.broadcastRoomTasks();
    }
  }

  tickBullets(dt) {
    if (this.activeBullets.size === 0) {
      return;
    }
    for (const bullet of this.activeBullets.values()) {
      bullet.life -= dt;
      bullet.x += bullet.velocityX * dt;
      bullet.y += bullet.velocityY * dt;

      const minX = BULLET_BOUNDS.left + bullet.radius;
      const maxX = BULLET_BOUNDS.right - bullet.radius;
      const maxY = BULLET_BOUNDS.top - bullet.radius;
      const minY = BULLET_BOUNDS.bottom + bullet.radius;
      const hitLeft = bullet.x < minX;
      const hitRight = bullet.x > maxX;
      const hitTop = bullet.y > maxY;
      const hitBounceWall = hitLeft || hitRight || hitTop;

      if (hitBounceWall && bullet.bounceCount < bullet.maxBounces) {
        bullet.x = Math.max(minX, Math.min(maxX, bullet.x));
        if (hitTop) {
          bullet.y = maxY;
        }
        if (hitLeft || hitRight) {
          bullet.velocityX *= -1;
        }
        if (hitTop) {
          bullet.velocityY *= -1;
        }
        bullet.bounceCount += 1;
        bullet.life = Math.max(bullet.life, 0.45);
        this.broadcast({
          type: 'bullet_bounced',
          serverTime: Date.now(),
          bulletId: bullet.bulletId,
          x: bullet.x,
          y: bullet.y,
          velocityX: bullet.velocityX,
          velocityY: bullet.velocityY,
          bounceCount: bullet.bounceCount,
        });
        continue;
      }

      if ((bullet.life <= 0 && bullet.bounceCount > 0) || hitBounceWall || bullet.y < minY) {
        this.activeBullets.delete(bullet.bulletId);
      }
    }
  }

  applyRoomGoals(player, cannon) {
    const events = [];
    const boost = player.coopSkillBoostUntil > Date.now() ? 1.25 : 1;
    const contribution = Math.ceil(cannon.fireCost * boost);
    const bossDamage = Math.ceil((cannon.damage + Math.ceil(cannon.level * 0.6)) * boost);
    player.contribution += contribution;
    player.tideContribution += contribution;
    player.roomTaskContribution += contribution;
    player.bossDamage += bossDamage;
    player.catchCount += cannon.level >= 4 ? 2 : 1;
    player.assistCount += cannon.level >= 3 ? 1 : 0;
    player.score += bossDamage * 2;
    player.roomPoints += Math.max(1, Math.floor(contribution * 0.18 + bossDamage * 0.5));
    player.combo = Math.min(99, player.combo + 1);
    player.feverRatio = Math.min(1, player.feverRatio + cannon.level * 0.018);
    if (player.feverRatio >= 1) {
      player.feverActive = true;
      player.feverRatio = 0;
      player.coins += 35;
    }

    this.sharedBoss.hp = Math.max(0, this.sharedBoss.hp - bossDamage);
    this.tideProgress += 1;

    if (this.tideProgress >= TIDE_TARGET) {
      this.tideProgress = 0;
      for (const teammate of this.players.values()) {
        const activeBonus = teammate.tideContribution > 0 ? 15 : 0;
        teammate.coins += TIDE_REWARD + activeBonus;
        teammate.score += TIDE_REWARD;
        teammate.roomPoints += 12 + activeBonus;
        teammate.tideContribution = 0;
      }
      events.push({ event: 'tide_reward', reward: TIDE_REWARD });
    }

    if (this.sharedBoss.hp <= 0) {
      const mvp = this.getMvpPlayer();
      for (const teammate of this.players.values()) {
        teammate.coins += BOSS_TEAM_REWARD;
        teammate.score += BOSS_TEAM_REWARD * 2;
      }
      if (mvp) {
        mvp.coins += BOSS_MVP_BONUS;
        mvp.score += BOSS_MVP_BONUS * 2;
        mvp.roomPoints += 80;
        mvp.mvpCount += 1;
      }
      events.push({ event: 'boss_defeated', mvp: mvp ? this.toLeaderboardEntry(mvp) : undefined, reward: BOSS_TEAM_REWARD });
      this.bossRound += 1;
      this.sharedBoss = this.createBoss();
      for (const teammate of this.players.values()) {
        teammate.bossDamage = 0;
      }
    }

    return events;
  }

  broadcastEconomy(changedPlayerId) {
    for (const player of this.players.values()) {
      this.broadcast({
        type: 'economy_update',
        serverTime: Date.now(),
        playerId: player.playerId,
        score: player.score,
        coins: player.coins,
        combo: player.combo,
        feverRatio: player.feverRatio,
        feverActive: player.feverActive,
        contribution: player.contribution,
        bossDamage: player.bossDamage,
        mvpCount: player.mvpCount,
        roomPoints: player.roomPoints,
        seasonRank: this.getSeasonRank(player.roomPoints),
      });
    }
    if (changedPlayerId) {
      const player = this.players.get(changedPlayerId);
      if (player) {
        this.sendTo(changedPlayerId, {
          type: 'economy_update',
          serverTime: Date.now(),
          playerId: player.playerId,
          score: player.score,
          coins: player.coins,
          combo: player.combo,
          feverRatio: player.feverRatio,
          feverActive: player.feverActive,
          contribution: player.contribution,
          bossDamage: player.bossDamage,
          mvpCount: player.mvpCount,
          roomPoints: player.roomPoints,
          seasonRank: this.getSeasonRank(player.roomPoints),
        });
      }
    }
  }

  applyRoomTasks(player, cannon) {
    const events = [];
    const now = Date.now();
    let completedAny = false;
    for (const task of this.roomTasks) {
      if (task.completed) {
        continue;
      }
      if (now > task.expiresAt) {
        task.completed = true;
        events.push({ event: 'expired', taskId: task.id });
        continue;
      }
      const delta = task.id === 'shared_boss' ? cannon.damage : task.id === 'tide_push' ? 1 : Math.max(1, Math.floor(cannon.level / 2));
      task.progress = Math.min(task.target, task.progress + delta);
      if (task.progress >= task.target) {
        task.completed = true;
        completedAny = true;
        events.push({ event: 'completed', taskId: task.id });
      }
    }
    if (completedAny) {
      for (const teammate of this.players.values()) {
        const contributionBonus = Math.min(80, Math.floor(teammate.roomTaskContribution * 0.08));
        teammate.coins += ROOM_TASK_REWARD + contributionBonus;
        teammate.score += 80 + contributionBonus;
        teammate.roomPoints += 20 + Math.floor(contributionBonus * 0.5);
      }
      if (this.roomTasks.every((task) => task.completed)) {
        this.lastSettlement = this.createSettlement();
        this.broadcast({ type: 'room_settlement', serverTime: Date.now(), settlement: this.lastSettlement });
        this.roomTaskRound += 1;
        this.roomTasks = this.createRoomTasks();
        for (const teammate of this.players.values()) {
          teammate.roomTaskContribution = 0;
        }
      }
    }
    return events;
  }

  broadcastRoomGoal(eventPatch = {}) {
    this.broadcast({
      type: 'room_goal',
      serverTime: Date.now(),
      roomGoal: {
        ...this.roomGoal(),
        ...eventPatch,
      },
    });
  }

  broadcastRoomTasks() {
    this.broadcast({
      type: 'room_tasks',
      serverTime: Date.now(),
      roomTasks: this.roomTasks,
    });
  }

  roomGoal() {
    return {
      bossName: this.sharedBoss.name,
      bossHp: this.sharedBoss.hp,
      bossMaxHp: this.sharedBoss.maxHp,
      tideProgress: this.tideProgress,
      tideTarget: TIDE_TARGET,
      leaderboard: [...this.players.values()]
        .map((player) => this.toLeaderboardEntry(player))
        .sort((a, b) => b.contribution - a.contribution || b.score - a.score)
        .slice(0, ROOM_MAX_PLAYERS),
    };
  }

  roomRareSizeLeaderboard() {
    return [...this.players.values()]
      .flatMap((player) => Object.values(player.rareSizeRecords || {}).map((record) => ({
        playerId: player.playerId,
        name: player.name,
        fishId: record.fishId,
        size: record.size,
        caughtAt: record.caughtAt,
      })))
      .sort((left, right) => right.size - left.size || right.caughtAt - left.caughtAt)
      .slice(0, ROOM_MAX_PLAYERS * 3);
  }

  createRoomTasks() {
    const now = Date.now();
    const bonus = this.roomTaskRound * 8;
    return [
      {
        id: 'catch_count',
        title: '共同捕获',
        progress: 0,
        target: 28 + bonus,
        reward: getEconomyReward('room_task_catch_count', 80),
        expiresAt: now + ROOM_TASK_DURATION_MS,
        completed: false,
      },
      {
        id: 'shared_boss',
        title: '压制 Boss',
        progress: 0,
        target: 160 + bonus * 4,
        reward: getEconomyReward('room_task_shared_boss', 120),
        expiresAt: now + ROOM_TASK_DURATION_MS,
        completed: false,
      },
      {
        id: 'tide_push',
        title: '触发鱼潮',
        progress: 0,
        target: 18,
        reward: getEconomyReward('room_task_tide_push', 70),
        expiresAt: now + ROOM_TASK_DURATION_MS,
        completed: false,
      },
    ];
  }

  createBoss() {
    const maxHp = BASE_BOSS_HP + this.bossRound * 60;
    return {
      name: BOSS_NAMES[this.bossRound % BOSS_NAMES.length],
      hp: maxHp,
      maxHp,
    };
  }

  createSettlement() {
    const players = [...this.players.values()];
    const awards = players
      .map((player) => this.toSettlementAward(player, '协作奖励'))
      .sort((a, b) => b.contribution - a.contribution || b.score - a.score);
    const byBoss = [...players].sort((a, b) => b.bossDamage - a.bossDamage || b.contribution - a.contribution);
    const byCatch = [...players].sort((a, b) => b.catchCount - a.catchCount || b.contribution - a.contribution);
    const byAssist = [...players].sort((a, b) => b.assistCount - a.assistCount || b.contribution - a.contribution);
    return {
      mvp: byBoss[0] ? this.toSettlementAward(byBoss[0], 'MVP') : undefined,
      highestOutput: byBoss[0] ? this.toSettlementAward(byBoss[0], '最高输出') : undefined,
      mostCatch: byCatch[0] ? this.toSettlementAward(byCatch[0], '最多捕获') : undefined,
      bestAssist: byAssist[0] ? this.toSettlementAward(byAssist[0], '最佳助攻') : undefined,
      awards,
      sharedReward: ROOM_TASK_REWARD,
      createdAt: Date.now(),
    };
  }

  toSettlementAward(player, title) {
    return {
      playerId: player.playerId,
      name: player.name,
      title,
      score: player.score,
      contribution: player.contribution,
      reward: 50 + Math.min(120, Math.floor(player.contribution * 0.12)),
      roomPoints: player.roomPoints,
      seasonRank: this.getSeasonRank(player.roomPoints),
    };
  }

  handleFocusTarget(playerId, target) {
    const player = this.players.get(playerId);
    if (!player) {
      return;
    }
    player.focusTarget = String(target || 'boss').trim().slice(0, 32) || 'boss';
    this.broadcast({
      type: 'player_focus_target',
      serverTime: Date.now(),
      playerId,
      name: player.name,
      target: player.focusTarget,
    });
  }

  handleCoopSkill(playerId, skillId) {
    const player = this.players.get(playerId);
    if (!player || player.contribution < 80) {
      return;
    }
    player.coopSkillBoostUntil = Date.now() + COOP_SKILL_DURATION_MS;
    player.contribution = Math.max(0, player.contribution - 80);
    this.broadcast({
      type: 'room_coop_skill',
      serverTime: Date.now(),
      playerId,
      name: player.name,
      skillId: String(skillId || 'team_focus').slice(0, 32),
      boost: 1.25,
      expiresAt: player.coopSkillBoostUntil,
    });
    this.broadcastEconomy(playerId);
  }

  handleQuickPhrase(playerId, phraseId) {
    const player = this.players.get(playerId);
    const text = QUICK_PHRASES[phraseId];
    if (!player || !text) {
      return;
    }
    const now = Date.now();
    const last = this.lastQuickPhraseAt.get(playerId) || 0;
    if (now - last < 2500) {
      return;
    }
    this.lastQuickPhraseAt.set(playerId, now);
    this.broadcast({
      type: 'player_quick_phrase',
      serverTime: now,
      playerId,
      name: player.name,
      phraseId,
      text,
    });
  }

  sendSettlement(playerId) {
    this.lastSettlement = this.lastSettlement || this.createSettlement();
    this.sendTo(playerId, { type: 'room_settlement', serverTime: Date.now(), settlement: this.lastSettlement });
  }

  getMvpPlayer() {
    return [...this.players.values()].sort((a, b) => b.bossDamage - a.bossDamage || b.contribution - a.contribution)[0] || null;
  }

  toLeaderboardEntry(player) {
    return {
      playerId: player.playerId,
      name: player.name,
      score: player.score,
      coins: player.coins,
      contribution: player.contribution,
      bossDamage: player.bossDamage,
      mvpCount: player.mvpCount,
      roomPoints: player.roomPoints,
      seasonRank: this.getSeasonRank(player.roomPoints),
    };
  }

  getSeasonRank(points) {
    if (points >= 900) {
      return '深海王者';
    }
    if (points >= 520) {
      return '黄金渔王';
    }
    if (points >= 220) {
      return '白银猎手';
    }
    return '青铜船员';
  }

  normalizePlayerName(name, seat) {
    const value = String(name || '').trim().replace(/[\r\n\t]/g, ' ').slice(0, 20);
    return value || `Player ${seat + 1}`;
  }

  normalizeCosmeticId(value, fallback) {
    const normalized = String(value || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    return normalized || fallback;
  }

  normalizeRareSizeRecords(value) {
    const result = {};
    if (!value || typeof value !== 'object') {
      return result;
    }
    for (const [fishId, record] of Object.entries(value)) {
      if (!record || typeof record !== 'object') {
        continue;
      }
      const size = Number(record.size);
      const caughtAt = Number(record.caughtAt);
      if (!Number.isFinite(size) || size <= 0) {
        continue;
      }
      result[String(fishId).slice(0, 64)] = {
        fishId: String(record.fishId || fishId).slice(0, 64),
        size,
        caughtAt: Number.isFinite(caughtAt) && caughtAt > 0 ? Math.floor(caughtAt) : Date.now(),
      };
    }
    return result;
  }
}

module.exports = { Room };
