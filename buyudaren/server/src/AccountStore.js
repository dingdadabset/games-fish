const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { createDefaultSave, mergeSaves, normalizeSave } = require('./SaveSchema');

const PASSWORD_ALGORITHM = 'pbkdf2-sha256';
const PASSWORD_ITERATIONS = 210000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_ADMIN_ROLE = 'super_admin';
const DEFAULT_ADMIN_PERMISSIONS = [
  'dashboard:read',
  'feedback:read',
  'accounts:read',
  'config:read',
  'config:write',
  'audit:read',
];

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
    this.data = { users: {}, sessions: {}, admins: {}, adminSessions: {} };
  }

  async init() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      this.seedAdminFromEnv();
      this.saveData();
      return;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      this.data = {
        users: parsed && typeof parsed.users === 'object' ? parsed.users : {},
        sessions: parsed && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        admins: parsed && typeof parsed.admins === 'object' ? parsed.admins : {},
        adminSessions: parsed && typeof parsed.adminSessions === 'object' ? parsed.adminSessions : {},
      };
      this.pruneExpiredSessions();
      this.seedAdminFromEnv();
      this.saveData();
    } catch (error) {
      const backupPath = `${this.filePath}.broken.${Date.now()}`;
      fs.renameSync(this.filePath, backupPath);
      this.data = { users: {}, sessions: {}, admins: {}, adminSessions: {} };
      this.saveData();
      this.seedAdminFromEnv();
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

  hasAdmins() {
    return Object.keys(this.data.admins).length > 0;
  }

  async bootstrapAdmin(username, password, displayName) {
    if (this.hasAdmins()) {
      throw new AccountError(409, 'ADMIN_EXISTS', 'Admin account already exists');
    }
    this.validatePassword(password);
    const adminKey = this.normalizeUsername(username);
    const now = Date.now();
    const admin = this.createAdminRecord(adminKey, username, password, {
      displayName,
      role: DEFAULT_ADMIN_ROLE,
      permissions: DEFAULT_ADMIN_PERMISSIONS,
      createdAt: now,
      lastLoginAt: now,
    });
    this.data.admins[adminKey] = admin;
    const token = this.createAdminSession(adminKey, now);
    this.saveData();
    return this.toAdminSessionResponse(token, adminKey, admin);
  }

  async loginAdmin(username, password) {
    const adminKey = this.normalizeUsername(username);
    const admin = this.data.admins[adminKey];
    if (!admin || !this.verifyPassword(password, admin.password)) {
      throw new AccountError(401, 'INVALID_ADMIN_CREDENTIALS', 'Invalid admin username or password');
    }
    const now = Date.now();
    admin.lastLoginAt = now;
    const token = this.createAdminSession(adminKey, now);
    this.saveData();
    return this.toAdminSessionResponse(token, adminKey, admin);
  }

  async logoutAdmin(rawToken) {
    const tokenHash = this.hashToken(rawToken);
    delete this.data.adminSessions[tokenHash];
    this.saveData();
  }

  async getAdminSession(rawToken, requiredPermission) {
    const { adminKey, admin } = this.getAdminByToken(rawToken, requiredPermission);
    return this.toAdminSessionResponse(rawToken, adminKey, admin);
  }

  listAccounts(query = '', limit = 50) {
    const needle = typeof query === 'string' ? query.trim().toLowerCase() : '';
    const maxItems = Math.max(1, Math.min(200, toNonNegativeInteger(limit, 50)));
    return Object.entries(this.data.users)
      .map(([usernameKey, user]) => ({ usernameKey, user, save: normalizeSave(user.save, 'account') }))
      .filter(({ usernameKey, user }) => {
        if (!needle) {
          return true;
        }
        return usernameKey.includes(needle)
          || String(user.username || '').toLowerCase().includes(needle)
          || String(user.id || '').toLowerCase().includes(needle);
      })
      .sort((left, right) => (right.user.lastLoginAt || 0) - (left.user.lastLoginAt || 0))
      .slice(0, maxItems)
      .map(({ usernameKey, user, save }) => this.toAccountSummary(usernameKey, user, save));
  }

  getAccountDetail(userId) {
    if (typeof userId !== 'string' || !userId.trim()) {
      throw new AccountError(400, 'INVALID_ACCOUNT_ID', 'Invalid account id');
    }
    const target = userId.trim().toLowerCase();
    for (const [usernameKey, user] of Object.entries(this.data.users)) {
      if (String(user.id).toLowerCase() !== target && usernameKey !== target) {
        continue;
      }
      const save = normalizeSave(user.save, 'account');
      return {
        user: {
          id: user.id,
          username: user.username || usernameKey,
          createdAt: toNonNegativeInteger(user.createdAt, 0),
          lastLoginAt: toNonNegativeInteger(user.lastLoginAt, 0),
        },
        summary: this.toAccountSummary(usernameKey, user, save),
        save,
      };
    }
    throw new AccountError(404, 'ACCOUNT_NOT_FOUND', 'Account not found');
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

  createAdminSession(adminKey, now) {
    const token = crypto.randomBytes(32).toString('base64url');
    this.data.adminSessions[this.hashToken(token)] = {
      adminKey,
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

  getAdminByToken(rawToken, requiredPermission) {
    if (typeof rawToken !== 'string' || !rawToken) {
      throw new AccountError(401, 'MISSING_ADMIN_TOKEN', 'Missing admin session token');
    }
    const tokenHash = this.hashToken(rawToken);
    const session = this.data.adminSessions[tokenHash];
    if (!session || session.expiresAt <= Date.now()) {
      delete this.data.adminSessions[tokenHash];
      this.saveData();
      throw new AccountError(401, 'INVALID_ADMIN_TOKEN', 'Invalid admin session token');
    }
    const admin = this.data.admins[session.adminKey];
    if (!admin) {
      delete this.data.adminSessions[tokenHash];
      this.saveData();
      throw new AccountError(401, 'INVALID_ADMIN_TOKEN', 'Invalid admin session token');
    }
    if (requiredPermission && !this.adminHasPermission(admin, requiredPermission)) {
      throw new AccountError(403, 'ADMIN_FORBIDDEN', 'Admin permission denied');
    }
    return { adminKey: session.adminKey, admin };
  }

  adminHasPermission(admin, permission) {
    if (!admin || !permission) {
      return false;
    }
    const permissions = normalizePermissions(admin.permissions);
    return permissions.includes('*') || permissions.includes(permission) || admin.role === DEFAULT_ADMIN_ROLE;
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
    for (const [tokenHash, session] of Object.entries(this.data.adminSessions)) {
      if (!session || session.expiresAt <= now) {
        delete this.data.adminSessions[tokenHash];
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

  toAdminSessionResponse(token, adminKey, admin) {
    return {
      token,
      admin: {
        id: admin.id,
        username: admin.username || adminKey,
        displayName: admin.displayName || admin.username || adminKey,
        role: admin.role || DEFAULT_ADMIN_ROLE,
        permissions: normalizePermissions(admin.permissions),
        createdAt: toNonNegativeInteger(admin.createdAt, 0),
        lastLoginAt: toNonNegativeInteger(admin.lastLoginAt, 0),
      },
    };
  }

  toAccountSummary(usernameKey, user, save) {
    return {
      id: user.id,
      username: user.username || usernameKey,
      createdAt: toNonNegativeInteger(user.createdAt, 0),
      lastLoginAt: toNonNegativeInteger(user.lastLoginAt, 0),
      score: save.score,
      coins: save.coins,
      selectedThemeId: save.selectedThemeId,
      ownedCannonLevel: save.ownedCannonLevel,
      roomPoints: save.roomPoints,
      rareRecordCount: Object.keys(save.rareSizeRecords || {}).length,
      collectionCount: Object.keys(save.fishCollection || {}).length,
      tutorialCompleted: save.tutorialCompleted,
      firstBattleCompleted: save.firstBattleCompleted,
    };
  }

  createAdminRecord(adminKey, username, password, options = {}) {
    return {
      id: `admin_${crypto.randomBytes(8).toString('hex')}`,
      username: typeof username === 'string' ? username.trim() : adminKey,
      displayName: typeof options.displayName === 'string' && options.displayName.trim() ? options.displayName.trim().slice(0, 40) : (typeof username === 'string' ? username.trim() : adminKey),
      password: this.hashPassword(password),
      role: typeof options.role === 'string' && options.role ? options.role : DEFAULT_ADMIN_ROLE,
      permissions: normalizePermissions(options.permissions),
      createdAt: toNonNegativeInteger(options.createdAt, Date.now()),
      lastLoginAt: toNonNegativeInteger(options.lastLoginAt, Date.now()),
    };
  }

  seedAdminFromEnv() {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return false;
    }
    const adminKey = this.normalizeUsername(username);
    if (this.data.admins[adminKey]) {
      return false;
    }
    this.validatePassword(password);
    const now = Date.now();
    this.data.admins[adminKey] = this.createAdminRecord(adminKey, username, password, {
      displayName: process.env.ADMIN_DISPLAY_NAME || username,
      permissions: DEFAULT_ADMIN_PERMISSIONS,
      createdAt: now,
      lastLoginAt: now,
    });
    console.log(`Seeded admin account: ${username.trim()}`);
    return true;
  }

  saveData() {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmpPath, this.filePath);
  }
}

function normalizePermissions(value) {
  if (!Array.isArray(value)) {
    return [...DEFAULT_ADMIN_PERMISSIONS];
  }
  const permissions = [];
  for (const item of value) {
    if (typeof item === 'string' && item && !permissions.includes(item)) {
      permissions.push(item.slice(0, 64));
    }
  }
  return permissions.length > 0 ? permissions : [...DEFAULT_ADMIN_PERMISSIONS];
}

function toNonNegativeInteger(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

module.exports = {
  AccountError,
  AccountStore,
};
