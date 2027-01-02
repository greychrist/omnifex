#!/usr/bin/env node
// Everything runs on a throwaway HOME, port and database, in headless Chrome: a visible test window once took the user's typing.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { parseArgs } from 'node:util';

const { values: opt } = parseArgs({
  options: {
    transcript: { type: 'string' },
    prompt: { type: 'string' },
    hold: { type: 'boolean', default: false },
    page: { type: 'string' },
    'page-update': { type: 'string' },
    restart: { type: 'boolean', default: false },
    tokens: { type: 'string', default: '40000' },
    'cli-tokens': { type: 'string' },
    setting: { type: 'string', multiple: true, default: [] },
    click: { type: 'string', multiple: true, default: [] },
    repo: { type: 'boolean', default: false },
    clean: { type: 'boolean', default: false },
    eval: { type: 'string' },
    size: { type: 'string', default: '1440x900' },
    out: { type: 'string' },
  },
});

const HERE = import.meta.dirname;
const REPO = path.resolve(HERE, '../../../..');
const SERVER = path.join(REPO, '.vite/build/omnifex-server.js');
const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
for (const need of [SERVER, path.join(REPO, 'dist-web/index.html'), CHROME]) {
  if (!fs.existsSync(need)) throw new Error(`missing ${need}`);
}
const outDir = path.resolve(opt.out ?? fs.mkdtempSync(path.join(os.tmpdir(), 'ui-check-out-')));
fs.mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
async function until(what, fn, ms = 12_000) {
  const end = Date.now() + ms;
  let last;
  while (Date.now() < end) {
    try { const v = await fn(); if (v) return v; } catch (err) { last = err; }
    await sleep(100);
  }
  throw new Error(`timed out waiting for ${what}${last ? `: ${last.message}` : ''}`);
}
const freePort = () => new Promise((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => { resolve(port); }); });
});

const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ui-check-')));
const dir = (...p) => { const d = path.join(home, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
const bin = dir('.local', 'bin');
const stateDir = dir('state');
const userData = dir('userdata');
const configDir = dir('.claude-test');
const project = dir('demo-project');
if (opt.repo) {
  const git = (...args) => execFileSync('git', ['-C', project, '-c', 'user.name=ui-check', '-c', 'user.email=ui-check@example.com', ...args], { stdio: 'ignore' });
  git('init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(project, 'src'));
  fs.writeFileSync(path.join(project, 'src/greet.ts'), "export function greet(name: string): string {\n  return 'Hello ' + name;\n}\n");
  fs.writeFileSync(path.join(project, 'README.md'), '# demo\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'init');
  const origin = path.join(dir('example'), 'demo-project.git');
  git('init', '-q', '--bare', origin);
  git('remote', 'add', 'origin', origin);
  git('push', '-q', 'origin', 'main', 'main:refs/heads/claude/release-notes');
  if (!opt.clean) fs.writeFileSync(path.join(project, 'src/greet.ts'), "export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n");
  fs.writeFileSync(path.join(project, 'src/farewell.ts'), "export const farewell = 'Bye';\n");
}
fs.writeFileSync(path.join(configDir, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'ui-check@example.com' } }));
fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\nexec "${process.execPath}" "${path.join(HERE, 'fake-claude.mjs')}" "$@"\n`, { mode: 0o755 });

const projectId = project.replace(/[^a-zA-Z0-9]/g, '-');
const transcriptDir = dir('.claude-test', 'projects', projectId);
const sessionId = randomUUID();
const transcript = path.join(transcriptDir, `${sessionId}.jsonl`);
if (opt.transcript) {
  const lines = fs.readFileSync(opt.transcript, 'utf8').split('\n').filter(Boolean).map((l) => {
    const r = JSON.parse(l);
    if (r.sessionId) r.sessionId = sessionId;
    if (r.cwd) r.cwd = project;
    return JSON.stringify(r);
  });
  fs.writeFileSync(transcript, `${lines.join('\n')}\n`);
} else {
  const base = { sessionId, cwd: project, isSidechain: false, userType: 'external', timestamp: new Date().toISOString() };
  fs.writeFileSync(transcript, [
    { ...base, type: 'user', uuid: 'u1', parentUuid: null, origin: { kind: 'human' }, message: { role: 'user', content: 'Hello' } },
    { ...base, type: 'assistant', uuid: 'a1', parentUuid: 'u1', message: { id: 'msg_1', role: 'assistant', model: 'claude-opus-5-6', content: [{ type: 'text', text: 'Hi. This is sample text.' }], usage: { input_tokens: 2, cache_read_input_tokens: 20_000, cache_creation_input_tokens: 0, output_tokens: 20 } } },
  ].map((r) => JSON.stringify(r)).join('\n') + '\n');
}

if (opt.page) {
  fs.copyFileSync(opt.page, path.join(project, 'page.html'));
  opt.prompt = `Show ${path.join(project, 'page.html')}`;
}

const children = [];
let onFailure = async () => {};
const start = (cmd, args, env, log) => {
  const fd = fs.openSync(path.join(outDir, log), 'w');
  const child = spawn(cmd, args, { env, cwd: home, stdio: ['ignore', fd, fd] });
  children.push(child);
  return child;
};

async function main() {
  const [port, cdpPort] = [await freePort(), await freePort()];
  fs.writeFileSync(path.join(stateDir, 'server.json'), JSON.stringify({ host: '127.0.0.1', port }));
  const startDaemon = (log) => start(process.execPath, [SERVER, 'start'], {
    HOME: home, USER: os.userInfo().username, SHELL: '/bin/sh', TMPDIR: dir('tmp'), LANG: 'en_US.UTF-8',
    PATH: `${bin}:/usr/bin:/bin:/usr/sbin:/sbin`,
    OMNIFEX_STATE_DIR: stateDir, OMNIFEX_USER_DATA_DIR: userData, OMNIFEX_PORT: String(port), OMNIFEX_DEV_DAEMON: '1',
    UI_CHECK_CLI_VERSION: '2.1.357', UI_CHECK_TOKENS: opt.tokens, UI_CHECK_CLI_TOKENS: opt['cli-tokens'] ?? opt.tokens, UI_CHECK_HOLD: opt.hold ? '1' : '0',
  }, log);
  let daemon = startDaemon('daemon.log');
  const origin = `http://127.0.0.1:${port}`;
  await until('the daemon', async () => (await fetch(`${origin}/healthz`)).ok);

  const db = new DatabaseSync(path.join(userData, 'greychrist.db'));
  db.exec('PRAGMA busy_timeout=5000');
  const account = await until('the test account', () => db.prepare('SELECT name FROM accounts').get());
  const save = db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const kv of ['startup_intro_enabled=false', ...opt.setting]) save.run(kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1));
  db.close();

  const [width, height] = opt.size.split('x').map(Number);
  start(CHROME, ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${dir('chrome')}`, '--no-first-run', '--use-mock-keychain', `--window-size=${width},${height}`, 'about:blank'], process.env, 'chrome.log');
  const target = await until('Chrome', async () => (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).find((t) => t.type === 'page'));
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const waiting = new Map();
  const consoleErrors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  };
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, (m) => { if (m.error) reject(new Error(`${method}: ${m.error.message}`)); else resolve(m.result); });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  let shots = 0;
  const shoot = async (name) => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
    const file = path.join(outDir, `${++shots}-${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log(file);
  };

  onFailure = async () => { await shoot('failed'); console.log('page text:', (await evaluate('document.body.innerText')).slice(0, 600)); console.log('page errors:', consoleErrors.join('\n') || 'none'); };
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const now = new Date().toISOString();
  const tab = { id: 'ui-check-tab', type: 'chat', title: 'demo-project', agent: 'claude', sessionId, initialProjectPath: project, projectPath: project, accountName: account.name, status: 'idle', hasUnsavedChanges: false, order: 0, createdAt: now, updatedAt: now };
  const seeded = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('greychrist_tabs_v2', ${JSON.stringify(JSON.stringify([tab]))}); localStorage.setItem('greychrist_active_tab_v2', 'ui-check-tab'); localStorage.setItem('greychrist_session_${sessionId}', ${JSON.stringify(JSON.stringify({ sessionId, projectId, projectPath: project, timestamp: Date.now() }))}); localStorage.setItem('greychrist_session_index', ${JSON.stringify(JSON.stringify([sessionId]))});` });
  await cdp('Page.navigate', { url: origin });
  await until('the session to load', () => evaluate(`document.body.innerText.includes('demo-project')`));
  await sleep(1500);
  await shoot('loaded');

  if (opt.prompt) {
    const composer = `(document.querySelector('textarea') ?? document.querySelector('[contenteditable=true]'))`;
    await until('the prompt box', () => evaluate(`(() => { if (${composer}) return true; [...document.querySelectorAll('button')].find((b) => /^(Start|Resume) Session$/.test(b.innerText.trim()))?.click(); return false; })()`));
    await evaluate(`${composer}.focus()`);
    await cdp('Input.insertText', { text: opt.prompt });
    const enter = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' };
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', ...enter });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...enter });
    // A shown page takes the front, over the reply.
    await until('the reply', () => evaluate(opt.page ? `!!document.querySelector('iframe')` : `document.body.innerText.includes('Stand-in reply from ui-check.')`));
    await sleep(1000);
    await shoot('replied');
  }
  if (opt['page-update']) {
    // Another tab comes to the front first, and the file is replaced by a rename.
    await evaluate(`document.querySelector('[data-tab-id="ui-check-tab"]').click()`);
    fs.copyFileSync(opt['page-update'], path.join(project, 'page.tmp'));
    fs.renameSync(path.join(project, 'page.tmp'), path.join(project, 'page.html'));
    await until('the update dot', () => evaluate(`!!document.querySelector('[aria-label="Updated"]')`));
    await shoot('updated-behind');
    await evaluate(`[...document.querySelectorAll('[data-tab-id]')].at(-1).click()`);
    await sleep(600);
    await shoot('updated');
  }
  if (opt.restart) {
    daemon.kill('SIGTERM');
    await new Promise((resolve) => { daemon.once('exit', resolve); });
    daemon = startDaemon('daemon-restarted.log');
    await until('the restarted daemon', async () => (await fetch(`${origin}/healthz`)).ok);
    await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: seeded.identifier });
    await cdp('Page.reload');
    await until('the page to come back', () => evaluate(`!!document.querySelector('iframe')`));
    await sleep(1500);
    await shoot('restarted');
  }
  for (const selector of opt.click) {
    const box = await until(`something to click at ${selector}`, () => evaluate(`(() => { const want = ${JSON.stringify(selector)}; const e = want.startsWith('text=') ? [...document.querySelectorAll('button, a, [role=tab], [role=menuitem], [role=button]')].find((b) => b.innerText.trim() === want.slice(5)) : document.querySelector(want); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`));
    for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, ...box, button: 'left', clickCount: 1 });
    await sleep(600);
    await shoot('clicked');
  }
  if (opt.eval) console.log('eval:', JSON.stringify(await evaluate(opt.eval)));
  console.log(consoleErrors.length === 0 ? 'page errors: none' : `page errors:\n${consoleErrors.join('\n')}`);
  ws.close();
}

try {
  await main();
} catch (err) {
  await onFailure().catch(() => {});
  console.error(`ui-check failed: ${err.message}\nlogs: ${outDir}/daemon.log, ${outDir}/chrome.log`);
  process.exitCode = 1;
} finally {
  await Promise.all(children.map((c) => new Promise((resolve) => {
    if (c.exitCode !== null) { resolve(); return; }
    const force = setTimeout(() => c.kill('SIGKILL'), 5000);
    c.once('exit', () => { clearTimeout(force); resolve(); });
    c.kill('SIGTERM');
  })));
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
