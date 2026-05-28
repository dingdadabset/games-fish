const { execFileSync } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');

function run(name, command, args) {
  const startedAt = Date.now();
  try {
    execFileSync(command, args, { cwd: root, stdio: 'inherit' });
    return { name, ok: true, ms: Date.now() - startedAt };
  } catch (error) {
    return { name, ok: false, ms: Date.now() - startedAt, error: error.message, status: error.status ?? 1 };
  }
}

function getArgValue(name) {
  const prefix = `${name}=`;
  const arg = process.argv.find((item) => item.startsWith(prefix));
  return arg ? arg.slice(prefix.length) : '';
}

function previewArgs() {
  const args = ['--real-client'];
  const url = getArgValue('--url');
  const cdp = getArgValue('--cdp');
  if (url) {
    args.push(`--url=${url}`);
  }
  if (cdp) {
    args.push(`--cdp=${cdp}`);
  }
  return args;
}

function main() {
  const previewMode = process.argv.includes('--preview');
  const tscBin = require.resolve('typescript/bin/tsc');
  const checks = [
    run('typescript', process.execPath, [tscBin, '-p', 'tsconfig.json', '--noEmit', '--pretty', 'false']),
    run('server_room_syntax', process.execPath, ['--check', path.join(root, 'server/src/Room.js')]),
    run('server_schema_syntax', process.execPath, ['--check', path.join(root, 'server/src/SaveSchema.js')]),
    run('server_routes_syntax', process.execPath, ['--check', path.join(root, 'server/src/AnalyticsRoutes.js')]),
    run('preview_cdp_syntax', process.execPath, ['--check', path.join(root, 'scripts/preview-cdp.js')]),
    run('client_smoke_syntax', process.execPath, ['--check', path.join(root, 'scripts/client-smoke.js')]),
    run('preview_acceptance_syntax', process.execPath, ['--check', path.join(root, 'scripts/preview-acceptance.js')]),
    run('long_run_syntax', process.execPath, ['--check', path.join(root, 'scripts/long-run-check.js')]),
    run('balance_syntax', process.execPath, ['--check', path.join(root, 'scripts/balance-sim.js')]),
    run('core_runtime_config_gate', process.execPath, [path.join(root, 'scripts/core-check.js')]),
    run('client_logic_smoke', process.execPath, [path.join(root, 'scripts/client-smoke.js')]),
    run('long_run_stability', process.execPath, [path.join(root, 'scripts/long-run-check.js')]),
    run('balance_monte_carlo', process.execPath, [path.join(root, 'scripts/balance-sim.js')]),
  ];

  if (previewMode) {
    const realArgs = previewArgs();
    checks.push(run('client_real_smoke', process.execPath, [path.join(root, 'scripts/client-smoke.js'), ...realArgs]));
    checks.push(run('client_preview_acceptance', process.execPath, [path.join(root, 'scripts/preview-acceptance.js'), ...realArgs]));
    checks.push(run('client_real_long_run', process.execPath, [
      path.join(root, 'scripts/long-run-check.js'),
      ...realArgs,
      `--duration=${getArgValue('--duration') || process.env.PREVIEW_LONG_RUN_DURATION || '30m'}`,
    ]));
  }

  const ok = (name) => checks.find((check) => check.name === name)?.ok === true;
  const checklist = {
    gameplay: previewMode ? ok('client_real_smoke') : ok('client_logic_smoke'),
    ui: previewMode ? ok('client_preview_acceptance') : ok('typescript'),
    audio: ok('client_logic_smoke'),
    performance: previewMode ? ok('client_real_long_run') : ok('long_run_stability'),
    data: ok('core_runtime_config_gate'),
    save: ok('long_run_stability'),
    multiplayer: ok('client_logic_smoke'),
    activity: ok('client_logic_smoke'),
    balance: ok('balance_monte_carlo'),
  };
  const failed = checks.filter((check) => !check.ok);
  const blocked = checks.filter((check) => !check.ok && check.status === 2).map((check) => check.name);
  const strictPreviewChecks = ['client_real_smoke', 'client_preview_acceptance', 'client_real_long_run'];
  const missingStrictChecks = previewMode ? [] : strictPreviewChecks;
  const report = {
    mode: previewMode ? 'strict-preview' : 'logic-only',
    checks,
    checklist,
    failed: failed.map((check) => check.name),
    blocked,
    missingStrictChecks,
    releaseCandidateReady: previewMode && failed.length === 0,
  };
  if (failed.length > 0) {
    console.error(`release-check failed ${JSON.stringify(report)}`);
    process.exit(1);
  }
  console.log(`release-check ${previewMode ? 'preview ok' : 'logic ok'} ${JSON.stringify(report)}`);
}

main();
