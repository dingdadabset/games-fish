const { AccountError } = require('./AccountStore');

const MAX_BODY_BYTES = 32 * 1024;

async function handleAccountRequest(req, res, accountStore) {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return true;
  }

  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/api/')) {
    return false;
  }

  try {
    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const body = await readJsonBody(req);
      const session = await accountStore.register(body.username, body.password, body.guestSave);
      sendJson(res, 201, { ok: true, ...session });
      return true;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const body = await readJsonBody(req);
      const session = await accountStore.login(body.username, body.password, body.guestSave, body.mergeGuest !== false);
      sendJson(res, 200, { ok: true, ...session });
      return true;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      await accountStore.logout(getBearerToken(req));
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (req.method === 'GET' && url.pathname === '/api/account/save') {
      const session = await accountStore.getSave(getBearerToken(req));
      sendJson(res, 200, { ok: true, user: session.user, save: session.save });
      return true;
    }

    if (req.method === 'GET' && url.pathname === '/api/account/friends/rare-size-leaderboard') {
      const leaderboard = await accountStore.getFriendRareSizeLeaderboard(getBearerToken(req));
      sendJson(res, 200, { ok: true, leaderboard });
      return true;
    }

    if (req.method === 'PUT' && url.pathname === '/api/account/save') {
      const body = await readJsonBody(req);
      const save = await accountStore.updateSave(getBearerToken(req), body.save);
      sendJson(res, 200, { ok: true, save });
      return true;
    }

    sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'API route not found' });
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
    console.error('Account API error', error);
    sendJson(res, 500, { ok: false, code: 'SERVER_ERROR', message: 'Server error' });
    return true;
  }
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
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
  handleAccountRequest,
};
