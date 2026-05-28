const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createDefaultSave, mergeSaves, normalizeSave } = require('./SaveSchema');

const PASSWORD_ALGORITHM = 'pbkdf2-sha256';
const PASSWORD_ITERATIONS = 210000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

class AccountError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

class AccountStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = { users: {}, sessions: {} };
  }

  async init() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      this.saveData();
      return;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      this.data = {
        users: parsed && typeof parsed.users === 'object' ? parsed.users : {},
        sessions: parsed && typeof parsed.sessions === 'object' ? parsed.sessions : {},
      };
      this.pruneExpiredSessions();
    } catch (error) {
      const backupPath = `${this.filePath}.broken.${Date.now()}`;
      fs.renameSync(this.filePath, backupPath);
      this.data = { users: {}, sessions: {} };
      this.saveData();
      console.warn(`Account store was invalid and was backed up to ${backupPath}`);
    }
  }

  async register(username, password, guestSave) {
    const usernameKey = this.normalizeUsername(username);
    this.validatePassword(password);
    if (this.data.users[usernameKey]) {
      throw new AccountError(409, 'USERNAME_EXISTS', 'Username already exists');
    }

    const now = Date.now();
    const user = {
      id: `user_${crypto.randomBytes(8).toString('hex')}`,
      username: username.trim(),
      password: this.hashPassword(password),
      save: normalizeSave(guestSave ?? createDefaultSave('account'), 'account'),
      createdAt: now,
      lastLoginAt: now,
    };
    user.save.updatedAt = toNonNegativeInteger(user.save.updatedAt, now);
    this.data.users[usernameKey] = user;
    const token = this.createSession(usernameKey, now);
    this.saveData();
    return this.toSessionResponse(token, usernameKey, user);
  }

  async login(username, password, guestSave, mergeGuest) {
    const usernameKey = this.normalizeUsername(username);
    const user = this.data.users[usernameKey];
    if (!user || !this.verifyPassword(password, user.password)) {
      throw new AccountError(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
    }

    const now = Date.now();
    if (mergeGuest && guestSave) {
      user.save = mergeSaves(user.save, guestSave);
    } else {
      user.save = normalizeSave(user.save, 'account');
    }
    user.lastLoginAt = now;
    const token = this.createSession(usernameKey, now);
    this.saveData();
    return this.toSessionResponse(token, usernameKey, user);
  }

  async getSave(rawToken) {
    const { usernameKey, user } = this.getUserByToken(rawToken);
    return this.toSessionResponse(rawToken, usernameKey, user);
  }

  async updateSave(rawToken, save) {
    const { user } = this.getUserByToken(rawToken);
    user.save = normalizeSave(save, 'account');
    this.saveData();
    return user.save;
  }

  async getFriendRareSizeLeaderboard(rawToken) {
    this.getUserByToken(rawToken);
    const entries = [];
    for (const [usernameKey, user] of Object.entries(this.data.users)) {
      const save = normalizeSave(user.save, 'account');
      for (const record of Object.values(save.rareSizeRecords || {})) {
        if (!record || typeof record.fishId !== 'string' || !Number.isFinite(record.size)) {
          continue;
        }
        entries.push({
          name: user.username || usernameKey,
          fishId: record.fishId,
          size: record.size,
          caughtAt: toNonNegativeInteger(record.caughtAt, 0),
        });
      }
    }
    return entries.sort((left, right) => right.size - left.size || right.caughtAt - left.caughtAt).slice(0, 20);
  }

  async logout(rawToken) {
    const tokenHash = this.hashToken(rawToken);
    delete this.data.sessions[tokenHash];
    this.saveData();
  }

  normalizeUsername(username) {
    if (typeof username !== 'string') {
      throw new AccountError(400, 'INVALID_USERNAME', 'Invalid username');
    }
    const trimmed = username.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(trimmed)) {
      throw new AccountError(400, 'INVALID_USERNAME', 'Username must be 3-20 letters, numbers, or underscores');
    }
    return trimmed.toLowerCase();
  }

  validatePassword(password) {
    if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
      throw new AccountError(400, 'INVALID_PASSWORD', 'Password must be 6-72 characters');
    }
  }

  hashPassword(password) {
    const salt = crypto.randomBytes(16);
    const hash = crypto.pbkdf2Sync(password, salt, PASSWORD_ITERATIONS, 32, 'sha256');
    return {
      algorithm: PASSWORD_ALGORITHM,
      iterations: PASSWORD_ITERATIONS,
      salt: salt.toString('base64'),
      hash: hash.toString('base64'),
    };
  }

  verifyPassword(password, passwordRecord) {
    if (!passwordRecord || passwordRecord.algorithm !== PASSWORD_ALGORITHM) {
      return false;
    }
    const salt = Buffer.from(passwordRecord.salt, 'base64');
    const expected = Buffer.from(passwordRecord.hash, 'base64');
    const actual = crypto.pbkdf2Sync(password, salt, passwordRecord.iterations, expected.length, 'sha256');
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }

  createSession(usernameKey, now) {
    const token = crypto.randomBytes(32).toString('base64url');
    this.data.sessions[this.hashToken(token)] = {
      usernameKey,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    };
    this.pruneExpiredSessions(now);
    return token;
  }

  getUserByToken(rawToken) {
    if (typeof rawToken !== 'string' || !rawToken) {
      throw new AccountError(401, 'MISSING_TOKEN', 'Missing session token');
    }
    const tokenHash = this.hashToken(rawToken);
    const session = this.data.sessions[tokenHash];
    if (!session || session.expiresAt <= Date.now()) {
      delete this.data.sessions[tokenHash];
      this.saveData();
      throw new AccountError(401, 'INVALID_TOKEN', 'Invalid session token');
    }
    const user = this.data.users[session.usernameKey];
    if (!user) {
      delete this.data.sessions[tokenHash];
      this.saveData();
      throw new AccountError(401, 'INVALID_TOKEN', 'Invalid session token');
    }
    return { usernameKey: session.usernameKey, user };
  }

  hashToken(rawToken) {
    return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
  }

  pruneExpiredSessions(now = Date.now()) {
    for (const [tokenHash, session] of Object.entries(this.data.sessions)) {
      if (!session || session.expiresAt <= now) {
        delete this.data.sessions[tokenHash];
      }
    }
  }

  toSessionResponse(token, usernameKey, user) {
    return {
      token,
      user: {
        id: user.id,
        username: user.username || usernameKey,
      },
      save: normalizeSave(user.save, 'account'),
    };
  }

  saveData() {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmpPath, this.filePath);
  }
}

function toNonNegativeInteger(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

module.exports = {
  AccountError,
  AccountStore,
};
