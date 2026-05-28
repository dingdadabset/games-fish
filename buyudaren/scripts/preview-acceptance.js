const fs = require('fs');
const path = require('path');
const {
  callBridge,
  captureRuntimeSample,
  createBlockedError,
  evaluateExpression,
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

function getArgValue(name) {
  const prefix = `${name}=`;
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : '';
}

async function setViewport(client, width, height, mobile = false) {
  await client.call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  await wait(350);
  await evaluateExpression(client, `(() => {
    globalThis.dispatchEvent(new Event('resize'));
    globalThis.cc?.view?.resizeWithBrowserSize?.(true);
    return true;
  })()`).catch(() => {});
  await wait(250);
}

async function captureScreenshot(client, outputRoot, name) {
  const screenshot = await client.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const filePath = path.join(outputRoot, `${name}.png`);
  fs.writeFileSync(filePath, Buffer.from(screenshot.data, 'base64'));
  return filePath;
}

async function assertNoTextOverflowRisk(client, label) {
  const risks = await evaluateExpression(client, `(() => {
    const scene = globalThis.cc?.director?.getScene?.();
    const estimateWidth = (text, fontSize) => {
      let units = 0;
      for (const character of String(text || '')) {
        const code = character.codePointAt(0) || 0;
        if (code > 0x2e80) {
          units += 1;
        } else if (/[A-Z0-9]/.test(character)) {
          units += 0.62;
        } else if (/[a-z]/.test(character)) {
          units += 0.55;
        } else if (/\\s/.test(character)) {
          units += 0.32;
        } else {
          units += 0.5;
        }
      }
      return units * fontSize;
    };
    const component = (node, className) => (node.components || node._components || []).find((item) => item.__classname__ === className || item.constructor?.name === className.replace('cc.', ''));
    const risks = [];
    const walk = (node, pathName) => {
      if (!node?.isValid) {
        return;
      }
      const labelComponent = component(node, 'cc.Label');
      const transform = component(node, 'cc.UITransform');
      if (labelComponent && transform) {
        const text = labelComponent.string ?? '';
        const fontSize = labelComponent.fontSize ?? 0;
        const width = transform.width ?? transform._contentSize?.width ?? 0;
        const height = transform.height ?? transform._contentSize?.height ?? 0;
        const lineHeight = labelComponent.lineHeight ?? fontSize;
        const ratio = estimateWidth(text, fontSize) / Math.max(1, width);
        const isButton = pathName.includes('Button/');
        const widthLimit = isButton ? 1.08 : 1.25;
        const singleLineHeight = height <= lineHeight * 1.45;
        const tooCompressed = ratio > widthLimit && (singleLineHeight || ratio > 2);
        const glyphClipRisk = fontSize >= 28 && lineHeight < fontSize * 1.16;
        if (text && (tooCompressed || glyphClipRisk)) {
          risks.push({
            path: pathName,
            text,
            fontSize,
            lineHeight,
            width: Math.round(width),
            height: Math.round(height),
            ratio: Number(ratio.toFixed(2)),
            reason: glyphClipRisk ? 'line-height' : 'width',
          });
        }
      }
      for (const child of node.children || []) {
        walk(child, pathName + '/' + child.name);
      }
    };
    walk(scene, scene?.name || 'scene');
    return risks.slice(0, 12);
  })()`);
  assert(risks.length === 0, `${label}: text overflow risk ${JSON.stringify(risks)}`);
  return { label, risks: 0 };
}

async function assertHealthySample(client, label) {
  const sample = await captureRuntimeSample(client);
  assert(sample.canvasCount > 0, `${label}: canvas missing`);
  assert(sample.errors === 0, `${label}: window errors captured`);
  assert(sample.unhandledRejections === 0, `${label}: unhandled rejections captured`);
  return sample;
}

async function captureDesktopFlow(session, outputRoot, experienceOptions) {
  const { client } = session;
  await setViewport(client, 1280, 720, false);
  await openProductLobby(client, 'desktop lobby');
  await wait(900);
  const lobbyState = await callBridge(client, 'getState');
  assert(lobbyState.menuVisible === true, 'desktop lobby is not visible');
  const textChecks = [];
  textChecks.push(await assertNoTextOverflowRisk(client, 'desktop lobby'));
  const lobby = await captureScreenshot(client, outputRoot, 'desktop_lobby_home_1280x720');

  await callBridge(client, 'openMenu', ['growthRoadmap']);
  await wait(500);
  textChecks.push(await assertNoTextOverflowRisk(client, 'desktop growth'));
  const growth = await captureScreenshot(client, outputRoot, 'desktop_lobby_growth_tab_1280x720');

  await callBridge(client, 'openMenu', ['rewardCenter']);
  await wait(500);
  textChecks.push(await assertNoTextOverflowRisk(client, 'desktop reward'));
  const reward = await captureScreenshot(client, outputRoot, 'desktop_lobby_reward_tab_1280x720');

  const openStartedAt = Date.now();
  const battleState = await callBridge(client, 'enterMap', ['reef_day']);
  const firstBattleMs = Date.now() - openStartedAt;
  assert(firstBattleMs <= experienceOptions.firstBattleLimitMs, `desktop first battle took ${firstBattleMs}ms`);
  assert(battleState.initialized === true && battleState.menuVisible === false, 'desktop battle did not start');

  const momentStartedAt = Date.now();
  let momentSample = null;
  let shotBursts = 0;
  while (Date.now() - momentStartedAt < experienceOptions.momentMs) {
    await callBridge(client, 'fire', [4]);
    shotBursts += 1;
    await wait(700);
    momentSample = await assertHealthySample(client, 'desktop 30 second moment');
  }
  assert(momentSample && (momentSample.bulletCount > 0 || momentSample.floatingTextCount > 0 || momentSample.coins !== battleState.coins), 'desktop 30 second moment did not show firing, rewards or progress');
  textChecks.push(await assertNoTextOverflowRisk(client, 'desktop battle'));
  const battle = await captureScreenshot(client, outputRoot, 'desktop_battle_hud_1280x720');

  const loopStartedAt = Date.now();
  while (Date.now() - loopStartedAt < experienceOptions.loopMs) {
    await callBridge(client, 'fire', [4]);
    shotBursts += 1;
    await wait(900);
    await assertHealthySample(client, 'desktop 3 minute loop');
  }
  const exitState = await callBridge(client, 'exitBattle');
  assert(exitState.menuVisible === true || exitState.resultVisible === true, 'desktop settlement/menu state missing after exit');
  await wait(700);
  textChecks.push(await assertNoTextOverflowRisk(client, 'desktop settlement/menu'));
  const settlement = await captureScreenshot(client, outputRoot, 'desktop_settlement_or_menu_1280x720');
  return { lobby, growth, reward, battle, settlement, firstBattleMs, shotBursts, momentMs: experienceOptions.momentMs, loopMs: experienceOptions.loopMs, textChecks };
}

async function captureMobileFlow(session, outputRoot, width, height) {
  const { client } = session;
  await setViewport(client, width, height, true);
  await openProductLobby(client, `mobile ${width}x${height} lobby`);
  await wait(800);
  const lobbyState = await callBridge(client, 'getState');
  assert(lobbyState.menuVisible === true, `mobile ${width}x${height}: lobby is not visible`);
  assert(lobbyState.portraitBlocked === true, `mobile ${width}x${height}: portrait orientation hint is not active`);
  await assertNoTextOverflowRisk(client, `mobile ${width}x${height} lobby`);
  const lobby = await captureScreenshot(client, outputRoot, `mobile_lobby_${width}x${height}`);

  const battleState = await callBridge(client, 'enterMap', ['reef_day']);
  assert(battleState.portraitBlocked === true, `mobile ${width}x${height}: portrait battle was not blocked`);
  await wait(700);
  const sample = await assertHealthySample(client, `mobile ${width}x${height} battle`);
  assert(sample.portraitBlocked === true, `mobile ${width}x${height}: portrait overlay state missing`);
  assert(sample.canvasCount > 0, `mobile ${width}x${height}: canvas is not readable`);
  await assertNoTextOverflowRisk(client, `mobile ${width}x${height} battle`);
  const battle = await captureScreenshot(client, outputRoot, `mobile_battle_${width}x${height}`);
  await callBridge(client, 'exitBattle');
  return { lobby, battle };
}

async function openProductLobby(client, label) {
  const state = await callBridge(client, 'openProductLobby', ['map']);
  assert(!state.missingBridge, `${label}: product lobby bridge missing; reload or restart the Cocos preview so the latest GameController bridge is active`);
  assert(state.menuVisible === true, `${label}: product lobby is not visible`);
  assert(state.resultVisible !== true, `${label}: result overlay still visible`);
  return state;
}

async function captureFirstImpression(session, outputRoot) {
  const { client } = session;
  await setViewport(client, 1280, 720, false);
  await openProductLobby(client, 'desktop first impression');
  await wait(3000);
  await assertHealthySample(client, 'desktop first impression');
  return captureScreenshot(client, outputRoot, 'first_impression_3s_1280x720');
}

function writeAcceptanceReports(outputRoot, report) {
  const jsonPath = path.join(outputRoot, 'report.json');
  const mdPath = path.join(outputRoot, 'report.md');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  fs.writeFileSync(mdPath, [
    '# Preview Acceptance Report',
    '',
    `- Mode: ${report.mode}`,
    `- URL: ${report.url}`,
    `- CDP: ${report.cdpEndpoint}`,
    `- First battle: ${report.desktop.firstBattleMs}ms / limit ${report.experienceOptions.firstBattleLimitMs}ms`,
    `- 30 second moment: ${report.desktop.momentMs}ms`,
    `- 3 minute loop: ${report.desktop.loopMs}ms`,
    `- Manual visual review required: ${report.manualReviewRequired ? 'yes' : 'no'}`,
    '',
    '## Screenshots',
    `- First impression: ${report.firstImpression}`,
    `- Desktop lobby: ${report.desktop.lobby}`,
    `- Desktop growth: ${report.desktop.growth}`,
    `- Desktop rewards: ${report.desktop.reward}`,
    `- Desktop battle: ${report.desktop.battle}`,
    `- Desktop settlement/menu: ${report.desktop.settlement}`,
    `- Mobile 390 lobby: ${report.mobile390.lobby}`,
    `- Mobile 390 battle: ${report.mobile390.battle}`,
    `- Mobile 360 lobby: ${report.mobile360.lobby}`,
    `- Mobile 360 battle: ${report.mobile360.battle}`,
    '',
    '## Manual Review Checklist',
    '- Lobby has product-mode first impression, golden CTA, no debug entry leakage.',
    '- Battle HUD coin icon, multiplier, tracked goal, fish group, and risk light are readable.',
    '- Settlement/menu screenshot clearly shows outcome or next action.',
    '- Mobile screenshots do not overlap core CTA, coins, multiplier, goal, or risk state.',
    '',
  ].join('\n'));
  return { jsonPath, mdPath };
}

async function main() {
  const options = parsePreviewArgs(process.argv.slice(2));
  const outputRoot = path.join(root, 'results', 'preview-acceptance', String(Date.now()));
  fs.mkdirSync(outputRoot, { recursive: true });
  let session;
  try {
    if (!process.argv.includes('--real-client')) {
      throw createBlockedError('preview acceptance requires --real-client and a running Cocos preview with Chrome DevTools enabled.');
    }
    session = await openPreviewPage(options);
    await installRuntimeMonitors(session.client);
    await waitForBridge(session.client, 45000);

    const experienceOptions = {
      firstBattleLimitMs: parseDuration(getArgValue('--first-battle-limit'), 10000),
      momentMs: parseDuration(getArgValue('--moment-duration'), 30000),
      loopMs: parseDuration(getArgValue('--loop-duration'), 180000),
    };
    const firstImpression = await captureFirstImpression(session, outputRoot);
    const desktop = await captureDesktopFlow(session, outputRoot, experienceOptions);
    const mobile390 = await captureMobileFlow(session, outputRoot, 390, 844);
    const mobile360 = await captureMobileFlow(session, outputRoot, 360, 720);
    const finalSample = await assertHealthySample(session.client, 'preview acceptance final');
    const report = {
      mode: 'real-client-preview-acceptance',
      url: session.url,
      cdpEndpoint: session.cdpEndpoint,
      outputRoot,
      firstImpression,
      desktop,
      mobile390,
      mobile360,
      checks: [
        'desktop_first_impression_3s',
        'desktop_lobby_product_home',
        'desktop_growth_and_reward_tabs',
        'desktop_battle_hud_readable',
        'desktop_settlement_or_menu_readable',
        'experience_10_second_first_battle',
        'experience_30_second_reward_moment',
        'experience_3_minute_loop_closure',
        'mobile_390x844_lobby_and_battle',
        'mobile_360x720_lobby_and_battle',
      ],
      experienceOptions,
      finalSample,
      manualReviewRequired: true,
    };
    const reportPaths = writeAcceptanceReports(outputRoot, report);
    console.log(`preview-acceptance ok ${JSON.stringify({ ...report, reportPaths })}`);
  } catch (error) {
    const prefix = error.blocked ? 'preview-acceptance BLOCKED' : 'preview-acceptance failed';
    console.error(`${prefix} ${JSON.stringify({ reason: error.message, url: options.url, cdpEndpoint: options.cdpEndpoint, outputRoot })}`);
    process.exit(error.blocked ? 2 : 1);
  } finally {
    session?.client.close();
  }
}

void main();
