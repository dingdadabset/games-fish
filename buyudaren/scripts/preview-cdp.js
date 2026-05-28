const DEFAULT_CDP_ENDPOINT = 'http://127.0.0.1:9222';
const DEFAULT_PREVIEW_URL = 'http://localhost:7456/';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createBlockedError(message) {
  const error = new Error(message);
  error.blocked = true;
  return error;
}

function normalizeEndpoint(endpoint) {
  return (endpoint || DEFAULT_CDP_ENDPOINT).replace(/\/$/, '');
}

async function fetchJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    throw createBlockedError(`Chrome DevTools endpoint unavailable: ${url} (${error.message})`);
  }
  if (!response.ok) {
    throw createBlockedError(`Chrome DevTools endpoint returned ${response.status}: ${url}`);
  }
  return response.json();
}

async function createTarget(cdpEndpoint, url) {
  const targetUrl = `${cdpEndpoint}/json/new?${encodeURIComponent(url)}`;
  try {
    return await fetchJson(targetUrl, { method: 'PUT' });
  } catch (error) {
    if (!error.blocked) {
      throw error;
    }
    return fetchJson(targetUrl);
  }
}

function connectWebSocket(webSocketDebuggerUrl) {
  if (typeof WebSocket !== 'function') {
    throw createBlockedError('Node WebSocket API is unavailable; use Node 20+ or start the smoke from a runtime with global WebSocket.');
  }
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(webSocketDebuggerUrl);
    const pending = new Map();
    let nextId = 1;
    const fail = (error) => {
      for (const { reject: rejectCall } of pending.values()) {
        rejectCall(error);
      }
      pending.clear();
    };
    socket.addEventListener('open', () => {
      resolve({
        call(method, params = {}) {
          if (socket.readyState !== WebSocket.OPEN) {
            return Promise.reject(new Error(`CDP socket is not open for ${method}`));
          }
          const id = nextId++;
          socket.send(JSON.stringify({ id, method, params }));
          return new Promise((resolveCall, rejectCall) => {
            pending.set(id, { resolve: resolveCall, reject: rejectCall, method });
          });
        },
        close() {
          socket.close();
        },
      });
    });
    socket.addEventListener('message', (event) => {
      const payload = typeof event.data === 'string' ? event.data : event.data.toString();
      const message = JSON.parse(payload);
      if (!message.id || !pending.has(message.id)) {
        return;
      }
      const entry = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) {
        entry.reject(new Error(`${entry.method} failed: ${message.error.message}`));
      } else {
        entry.resolve(message.result);
      }
    });
    socket.addEventListener('error', () => reject(createBlockedError(`Unable to connect to CDP websocket: ${webSocketDebuggerUrl}`)));
    socket.addEventListener('close', () => fail(createBlockedError('CDP websocket closed')));
  });
}

async function openPreviewPage(options = {}) {
  const cdpEndpoint = normalizeEndpoint(options.cdpEndpoint);
  const url = options.url || DEFAULT_PREVIEW_URL;
  await fetchJson(`${cdpEndpoint}/json/version`);
  const targets = await fetchJson(`${cdpEndpoint}/json/list`);
  const existing = targets.find((target) => target.type === 'page' && target.url && target.url.startsWith(url));
  const target = existing || await createTarget(cdpEndpoint, url);
  if (!target.webSocketDebuggerUrl) {
    throw createBlockedError('Chrome target did not expose a websocket debugger URL.');
  }
  const client = await connectWebSocket(target.webSocketDebuggerUrl);
  await client.call('Page.enable');
  await client.call('Runtime.enable');
  await client.call('Emulation.clearDeviceMetricsOverride').catch(() => {});
  if (existing) {
    if (target.url !== url) {
      await client.call('Page.navigate', { url });
    } else {
      await client.call('Page.reload', { ignoreCache: true });
    }
    await wait(1800);
  } else {
    await wait(1200);
  }
  return { client, target, url, cdpEndpoint };
}

async function evaluateExpression(client, expression) {
  const result = await client.call('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Runtime.evaluate failed');
  }
  return result.result?.value;
}

async function installRuntimeMonitors(client) {
  await evaluateExpression(client, `(() => {
    if (!globalThis.__captureFishSmokeMonitorInstalled) {
      globalThis.__captureFishSmokeMonitorInstalled = true;
      globalThis.__captureFishSmokeErrors = 0;
      globalThis.__captureFishSmokeUnhandled = 0;
      globalThis.addEventListener('error', () => { globalThis.__captureFishSmokeErrors += 1; });
      globalThis.addEventListener('unhandledrejection', () => { globalThis.__captureFishSmokeUnhandled += 1; });
    }
    return true;
  })()`);
}

async function callBridge(client, method, args = []) {
  const payload = JSON.stringify(args);
  return evaluateExpression(client, `(async () => {
    const bridge = globalThis.__captureFishSmokeBridge;
    if (!bridge || typeof bridge.${method} !== 'function') {
      return {
        missingBridge: true,
        method: '${method}',
        bridgeMethods: bridge ? Object.keys(bridge).sort() : [],
        bridgeVersion: bridge?.getState ? bridge.getState().bridgeVersion : 0,
        canvasCount: document.querySelectorAll('canvas').length,
        readyState: document.readyState,
        url: location.href
      };
    }
    return bridge.${method}(...${payload});
  })()`);
}

async function waitForBridge(client, timeoutMs = 45000) {
  const startedAt = Date.now();
  let lastState = null;
  while (Date.now() - startedAt < timeoutMs) {
    lastState = await evaluateExpression(client, `(() => ({
      readyState: document.readyState,
      canvasCount: document.querySelectorAll('canvas').length,
      hasBridge: typeof globalThis.__captureFishSmokeBridge === 'object',
      bridgeMethods: globalThis.__captureFishSmokeBridge ? Object.keys(globalThis.__captureFishSmokeBridge).sort() : [],
      bridgeVersion: globalThis.__captureFishSmokeBridge?.getState ? globalThis.__captureFishSmokeBridge.getState().bridgeVersion : 0,
      title: document.title,
      url: location.href
    }))()`);
    if (lastState.canvasCount > 0 && lastState.hasBridge) {
      return lastState;
    }
    await wait(500);
  }
  throw createBlockedError(`Cocos preview did not expose smoke bridge in time: ${JSON.stringify(lastState)}`);
}

async function captureRuntimeSample(client) {
  return evaluateExpression(client, `(() => {
    const bridge = globalThis.__captureFishSmokeBridge;
    const state = bridge?.getState ? bridge.getState() : {};
    const scene = globalThis.cc?.director?.getScene?.();
    const countNodes = (node) => node?.children ? 1 + node.children.reduce((sum, child) => sum + countNodes(child), 0) : 0;
    return {
      ...state,
      readyState: document.readyState,
      canvasCount: document.querySelectorAll('canvas').length,
      nodeCount: scene ? countNodes(scene) : 0,
      heapUsed: performance.memory?.usedJSHeapSize || 0,
      fps: globalThis.cc?.game?.frameRate || globalThis.cc?.game?._frameRate || 0,
      errors: globalThis.__captureFishSmokeErrors || 0,
      unhandledRejections: globalThis.__captureFishSmokeUnhandled || 0,
      timestamp: Date.now()
    };
  })()`);
}

function parsePreviewArgs(argv) {
  const options = { url: DEFAULT_PREVIEW_URL, cdpEndpoint: DEFAULT_CDP_ENDPOINT };
  for (const arg of argv) {
    if (arg.startsWith('--url=')) {
      options.url = arg.slice('--url='.length);
    } else if (arg.startsWith('--cdp=')) {
      options.cdpEndpoint = arg.slice('--cdp='.length);
    }
  }
  return options;
}

function parseDuration(value, fallbackMs) {
  if (!value) {
    return fallbackMs;
  }
  const match = String(value).match(/^(\d+(?:\.\d+)?)(ms|s|m)?$/);
  if (!match) {
    throw new Error(`Invalid duration: ${value}`);
  }
  const amount = Number(match[1]);
  const unit = match[2] || 'ms';
  if (unit === 'm') {
    return Math.round(amount * 60 * 1000);
  }
  if (unit === 's') {
    return Math.round(amount * 1000);
  }
  return Math.round(amount);
}

module.exports = {
  DEFAULT_CDP_ENDPOINT,
  DEFAULT_PREVIEW_URL,
  wait,
  createBlockedError,
  openPreviewPage,
  evaluateExpression,
  installRuntimeMonitors,
  callBridge,
  waitForBridge,
  captureRuntimeSample,
  parsePreviewArgs,
  parseDuration,
};
