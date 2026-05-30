const fs = require('fs/promises');
const http = require('http');
const path = require('path');
const WebSocket = require('ws');
const { AccountStore } = require('./AccountStore');
const { handleAccountRequest } = require('./AccountRoutes');
const { AnalyticsStore, handleAnalyticsRequest } = require('./AnalyticsRoutes');
const { FeedbackStore, handleFeedbackRequest } = require('./FeedbackRoutes');
const { handleAdminRequest } = require('./AdminRoutes');
const { AdminAuditStore } = require('./AdminAuditStore');
const { AdminConfigStore } = require('./AdminConfigStore');
const { Room } = require('./Room');

const PORT = Number(process.env.PORT || 8080);
const rooms = new Map();
const accountStore = new AccountStore(path.resolve(__dirname, '../data/accounts.json'));
const analyticsStore = new AnalyticsStore(path.resolve(__dirname, '../data/analytics_events.jsonl'));
const feedbackStore = new FeedbackStore(path.resolve(__dirname, '../data/feedback_events.jsonl'));
const auditStore = new AdminAuditStore(path.resolve(__dirname, '../data/admin_audit_log.jsonl'));
const configOverrideStore = new AdminConfigStore(path.resolve(__dirname, '../data/admin_config_overrides.json'));
const configRoot = path.resolve(__dirname, '../../assets/resources/config');
const adminRoot = path.resolve(__dirname, '../admin');

async function readConfigJson(name) {
  const raw = await fs.readFile(path.join(configRoot, `${name}.json`), 'utf8');
  return JSON.parse(raw);
}

async function handleConfigRequest(req, res, overrideStore) {
  if (req.method !== 'GET' || req.url.split('?')[0] !== '/api/config') {
    return false;
  }
  const [activities, fishTides, economy, featureFlags, adminOverrides] = await Promise.all([
    readConfigJson('event_activities'),
    readConfigJson('fish_tides'),
    readConfigJson('economy'),
    readConfigJson('feature_flags'),
    overrideStore.get(),
  ]);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({
    activities,
    fishTides,
    economy,
    featureFlags: { ...(featureFlags || {}), ...(adminOverrides.featureFlags || {}) },
    liveOps: adminOverrides.liveOps || {},
    adminOverridesUpdatedAt: adminOverrides.updatedAt || 0,
    serverTime: Date.now(),
  }));
  return true;
}

async function handleAdminStaticRequest(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/admin')) {
    return false;
  }
  if (req.method !== 'GET') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return true;
  }

  const relativePath = url.pathname === '/admin' || url.pathname === '/admin/'
    ? 'index.html'
    : url.pathname.slice('/admin/'.length);
  const normalizedPath = path.normalize(relativePath).replace(/^([.][.][/\\])+/, '');
  const targetPath = path.resolve(adminRoot, normalizedPath);
  if (!targetPath.startsWith(adminRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return true;
  }

  try {
    const body = await fs.readFile(targetPath);
    res.writeHead(200, { 'Content-Type': getContentType(targetPath), 'Cache-Control': 'no-store' });
    res.end(body);
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Admin asset not found');
      return true;
    }
    throw error;
  }
  return true;
}

function getOrCreateRoom(roomId) {
  const normalized = String(roomId || 'demo').slice(0, 32) || 'demo';
  let room = rooms.get(normalized);
  if (!room) {
    room = new Room(normalized);
    rooms.set(normalized, room);
  }
  return room;
}

function send(socket, message) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

function parseMessage(raw) {
  try {
    return JSON.parse(raw.toString());
  } catch (error) {
    return null;
  }
}

function handleJoin(socket, message) {
  const room = getOrCreateRoom(message.roomId);
  if (!room.hasCapacity()) {
    send(socket, { type: 'error', code: 'ROOM_FULL', message: 'Room is full', serverTime: Date.now() });
    return;
  }

  const player = room.addPlayer(socket, message.name, {
    avatarId: message.avatarId,
    titleId: message.titleId,
    rareSizeRecords: message.rareSizeRecords,
  });
  send(socket, {
    type: 'welcome',
    playerId: player.playerId,
    roomId: room.roomId,
    seat: player.seat,
    serverTime: Date.now(),
  });
  send(socket, room.roomState());
  room.broadcast({
    type: 'player_joined',
    serverTime: Date.now(),
    player: room.toPublicPlayer(player),
  }, player.playerId);
}

function handleMessage(socket, raw) {
  const message = parseMessage(raw);
  if (!message || typeof message.type !== 'string') {
    send(socket, { type: 'error', code: 'BAD_MESSAGE', message: 'Invalid JSON message', serverTime: Date.now() });
    return;
  }

  if (message.type === 'join_room') {
    handleJoin(socket, message);
    return;
  }

  const room = rooms.get(socket.roomId);
  if (!room || !socket.playerId) {
    send(socket, { type: 'error', code: 'NOT_JOINED', message: 'Join a room first', serverTime: Date.now() });
    return;
  }

  if (message.type === 'set_aim') {
    room.setAim(socket.playerId, message.angle);
    return;
  }

  if (message.type === 'set_level') {
    room.setLevel(socket.playerId, message.level);
    return;
  }

  if (message.type === 'fire') {
    room.fire(socket.playerId, message.angle, message.level);
    return;
  }

  if (message.type === 'quick_phrase') {
    room.handleQuickPhrase(socket.playerId, message.phraseId);
    return;
  }

  if (message.type === 'focus_target') {
    room.handleFocusTarget(socket.playerId, message.target);
    return;
  }

  if (message.type === 'coop_skill') {
    room.handleCoopSkill(socket.playerId, message.skillId);
    return;
  }

  if (message.type === 'request_settlement') {
    room.sendSettlement(socket.playerId);
    return;
  }

  if (message.type === 'ping') {
    send(socket, { type: 'pong', clientTime: message.clientTime, serverTime: Date.now() });
    return;
  }

  send(socket, { type: 'error', code: 'UNKNOWN_TYPE', message: `Unknown message type: ${message.type}`, serverTime: Date.now() });
}

function handleClose(socket) {
  const room = rooms.get(socket.roomId);
  if (!room || !socket.playerId) {
    return;
  }
  const player = room.removePlayer(socket.playerId);
  if (player) {
    room.broadcast({ type: 'player_left', playerId: player.playerId, serverTime: Date.now() });
  }
  if (room.size === 0) {
    rooms.delete(room.roomId);
  }
}

function getContentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === '.html') {
    return 'text/html; charset=utf-8';
  }
  if (extension === '.css') {
    return 'text/css; charset=utf-8';
  }
  if (extension === '.js') {
    return 'application/javascript; charset=utf-8';
  }
  if (extension === '.json') {
    return 'application/json; charset=utf-8';
  }
  return 'application/octet-stream';
}

async function main() {
  await accountStore.init();
  await analyticsStore.init();
  await feedbackStore.init();
  await auditStore.init();
  await configOverrideStore.init();

  const server = http.createServer(async (req, res) => {
    const configHandled = await handleConfigRequest(req, res, configOverrideStore);
    if (configHandled) {
      return;
    }
    const analyticsHandled = await handleAnalyticsRequest(req, res, analyticsStore);
    if (analyticsHandled) {
      return;
    }
    const feedbackHandled = await handleFeedbackRequest(req, res, feedbackStore, accountStore);
    if (feedbackHandled) {
      return;
    }
    const adminHandled = await handleAdminRequest(req, res, {
      accountStore,
      analyticsStore,
      feedbackStore,
      auditStore,
      configStore: configOverrideStore,
    });
    if (adminHandled) {
      return;
    }
    const handled = await handleAccountRequest(req, res, accountStore);
    if (handled) {
      return;
    }
    const adminStaticHandled = await handleAdminStaticRequest(req, res);
    if (adminStaticHandled) {
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Buyudaren server');
  });

  const wss = new WebSocket.Server({ server });
  wss.on('connection', (socket) => {
    socket.on('message', (raw) => handleMessage(socket, raw));
    socket.on('close', () => handleClose(socket));
    socket.on('error', () => handleClose(socket));
  });

  const bulletTickMs = 1000 / 30;
  setInterval(() => {
    const dt = bulletTickMs / 1000;
    for (const room of rooms.values()) {
      room.tickBullets(dt);
    }
  }, bulletTickMs);

  server.listen(PORT, () => {
    console.log(`Buyudaren server listening on http://localhost:${PORT}`);
    console.log(`Buyudaren room server listening on ws://localhost:${PORT}`);
    console.log(`Buyudaren admin console listening on http://localhost:${PORT}/admin`);
  });
}

void main().catch((error) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
