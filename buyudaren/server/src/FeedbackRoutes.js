const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { AccountError } = require('./AccountStore');

const MAX_BODY_BYTES = 32 * 1024;
const VALID_CATEGORIES = new Set(['bug', 'balance', 'ui', 'account', 'other']);
const VALID_SOURCES = new Set(['battle_hud', 'result_panel']);

class FeedbackStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async init() {
    await fs.promises.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  async append(entry) {
    await fs.promises.appendFile(this.filePath, `${JSON.stringify(entry)}\n`, 'utf8');
  }

  async readEntries() {
    let raw = '';
    try {
      raw = await fs.promises.readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
    return raw.split(/\r?\n/).filter(Boolean).map((line) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        return null;
      }
    }).filter(Boolean);
  }

  async list(options = {}) {
    const entries = await this.readEntries();
    const keyword = typeof options.keyword === 'string' ? options.keyword.trim().toLowerCase() : '';
    const category = typeof options.category === 'string' ? options.category.trim() : '';
    const source = typeof options.source === 'string' ? options.source.trim() : '';
    const limit = Math.max(1, Math.min(200, toNonNegativeInteger(options.limit, 50)));
    return entries
      .filter((entry) => {
        if (category && entry.category !== category) {
          return false;
        }
        if (source && entry.source !== source) {
          return false;
        }
        if (!keyword) {
          return true;
        }
        const haystack = [entry.feedbackId, entry.message, entry.username, entry.userId, entry.guestId, entry.context?.themeId]
          .map((item) => String(item || '').toLowerCase())
          .join(' ');
        return haystack.includes(keyword);
      })
      .sort((left, right) => (right.receivedAt || 0) - (left.receivedAt || 0))
      .slice(0, limit);
  }

  async summary() {
    const entries = await this.readEntries();
    const byCategory = {};
    const bySource = {};
    for (const entry of entries) {
      const category = typeof entry.category === 'string' && entry.category ? entry.category : 'other';
      const source = typeof entry.source === 'string' && entry.source ? entry.source : 'unknown';
      byCategory[category] = (byCategory[category] || 0) + 1;
      bySource[source] = (bySource[source] || 0) + 1;
    }
    return {
      total: entries.length,
      latestReceivedAt: entries.reduce((latest, entry) => Math.max(latest, toNonNegativeInteger(entry.receivedAt, 0)), 0),
      byCategory,
      bySource,
    };
  }
}

async function handleFeedbackRequest(req, res, store, accountStore) {
  const feedbackPath = req.url ? req.url.split('?')[0] : '';
  if (feedbackPath !== '/api/feedback') {
    return false;
  }
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed' });
    return true;
  }

  try {
    const body = await readJsonBody(req);
    const normalized = normalizeFeedbackPayload(body);
    const token = getBearerToken(req);
    let accountInfo = null;
    if (token) {
      const session = accountStore.getUserByToken(token);
      accountInfo = { userId: session.user.id, username: session.user.username || session.usernameKey };
    }
    const entry = {
      feedbackId: createFeedbackId(),
      message: normalized.message,
      category: normalized.category,
      source: normalized.source,
      guestId: normalized.guestId,
      context: normalized.context,
      clientTime: normalized.clientTime,
      receivedAt: Date.now(),
      ...(accountInfo ?? {}),
    };
    await store.append(entry);
    sendJson(res, 200, { ok: true, feedbackId: entry.feedbackId, receivedAt: entry.receivedAt });
    return true;
  } catch (error) {
    if (error instanceof AccountError) {
      sendJson(res, error.status, { ok: false, code: error.code, message: error.message });
      return true;
    }
    if (error && error.code === 'BAD_JSON') {
      sendJson(res, 400, { ok: false, code: 'BAD_JSON', message: 'Invalid JSON body' });
      return true;
    }
    if (error && error.code === 'BODY_TOO_LARGE') {
      sendJson(res, 413, { ok: false, code: 'BODY_TOO_LARGE', message: 'Request body too large' });
      return true;
    }
    if (error && error.code === 'INVALID_FEEDBACK') {
      sendJson(res, 400, { ok: false, code: error.code, message: error.message });
      return true;
    }
    console.error('Feedback API error', error);
    sendJson(res, 500, { ok: false, code: 'SERVER_ERROR', message: 'Server error' });
    return true;
  }
}

function normalizeFeedbackPayload(value) {
  const payload = value && typeof value === 'object' ? value : {};
  const message = sanitizeText(payload.message, 500).trim();
  if (message.length < 5) {
    const error = new Error('Feedback message must be 5-500 characters');
    error.code = 'INVALID_FEEDBACK';
    throw error;
  }
  const category = VALID_CATEGORIES.has(payload.category) ? payload.category : 'other';
  const source = VALID_SOURCES.has(payload.source) ? payload.source : '';
  if (!source) {
    const error = new Error('Feedback source is required');
    error.code = 'INVALID_FEEDBACK';
    throw error;
  }
  return {
    message,
    category,
    source,
    guestId: typeof payload.guestId === 'string' && payload.guestId ? payload.guestId.slice(0, 80) : undefined,
    clientTime: typeof payload.clientTime === 'number' ? payload.clientTime : null,
    context: normalizeContext(payload.context),
  };
}

function normalizeContext(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    gameMode: source.gameMode === 'multi' ? 'multi' : 'single',
    themeId: sanitizeText(source.themeId, 64),
    roomId: sanitizeText(source.roomId, 64),
    cannonLevel: toNonNegativeInteger(source.cannonLevel),
    coins: toNonNegativeInteger(source.coins),
    score: toNonNegativeInteger(source.score),
    configVersion: sanitizeText(source.configVersion, 80),
  };
}

function createFeedbackId() {
  return `fb_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeText(value, maxLength) {
  return typeof value === 'string' ? value.replace(/[\r\n\t]+/g, ' ').slice(0, maxLength) : '';
}

function toNonNegativeInteger(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
}

function sendJson(res, status, payload) {
  setCorsHeaders(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function getBearerToken(req) {
  const authorization = req.headers.authorization || '';
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  return match ? match[1] : '';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
      if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
        const error = new Error('Request body too large');
        error.code = 'BODY_TOO_LARGE';
        reject(error);
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        const badJson = new Error('Invalid JSON body');
        badJson.code = 'BAD_JSON';
        reject(badJson);
      }
    });
    req.on('error', reject);
  });
}

module.exports = {
  FeedbackStore,
  handleFeedbackRequest,
};
