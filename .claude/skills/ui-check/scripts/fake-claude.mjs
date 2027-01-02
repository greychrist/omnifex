#!/usr/bin/env node
// Stands in for `claude` in ui-check: no network, no tokens. Speaks just enough stream-json to look live.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const argv = process.argv.slice(2);
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);

if (argv.includes('--version')) {
  console.log(`${process.env.UI_CHECK_CLI_VERSION} (Claude Code)`);
  process.exit(0);
}
if (flag('--input-format') !== 'stream-json') {
  console.log(argv[0] === 'auth' ? JSON.stringify({ loggedIn: true, authMethod: 'claude.ai', email: 'ui-check@example.com' }) : '{}');
  process.exit(0);
}

const sessionId = flag('--resume') ?? flag('--session-id');
const cwd = fs.realpathSync(process.cwd());
const transcript = path.join(process.env.CLAUDE_CONFIG_DIR, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'), `${sessionId}.jsonl`);
const model = 'claude-opus-5-6';
const turnTokens = Number(process.env.UI_CHECK_TOKENS);
const settledTokens = Number(process.env.UI_CHECK_CLI_TOKENS);
const holdTurn = process.env.UI_CHECK_HOLD === '1';

const out = (frame) => { process.stdout.write(`${JSON.stringify({ session_id: sessionId, ...frame })}\n`); };
let parentUuid = null;
const record = (type, message, extra = {}) => {
  const uuid = randomUUID();
  fs.mkdirSync(path.dirname(transcript), { recursive: true });
  fs.appendFileSync(transcript, `${JSON.stringify({
    type, message, uuid, parentUuid, sessionId, cwd, timestamp: new Date().toISOString(),
    version: process.env.UI_CHECK_CLI_VERSION, isSidechain: false, userType: 'external',
    ...(type === 'user' ? { origin: { kind: 'human' } } : {}), ...extra,
  })}\n`);
  parentUuid = uuid;
  return uuid;
};

const cloudRow = (id, title, minutes, over = {}) => ({
  id, title, status: 'idle', lifecycle_status: 'active', environment_kind: 'anthropic_cloud',
  last_event_at: new Date(Date.now() - minutes * 60_000).toISOString(), ...over,
});
const CLOUD_ROWS = [
  cloudRow('session_01Working', 'Tidy up the release notes', 0, { status: 'running', repository: { owner: 'example', name: 'demo-project' }, current_branch: 'claude/release-notes', summary: { status_detail: 'Running tests' } }),
  cloudRow('session_01Asks', 'Compare two retry strategies', 20, { repository: { owner: 'example', name: 'elsewhere' }, current_branch: 'claude/retry', summary: { status_category: 'need_input', status_detail: 'Asked which approach you prefer' } }),
  cloudRow('session_01NoRepo', 'Session connection from laptop', 60),
  cloudRow('session_01Ready', 'Fix the flaky greeting test', 180, { repository: { owner: 'example', name: 'demo-project' }, current_branch: 'claude/fix-greeting', summary: { status_category: 'completed', status_detail: 'Test passes 50 of 50 runs; branch pushed' } }),
];

const REPLIES = {
  list_cloud_sessions: () => ({ status: 'ok', sessions: CLOUD_ROWS }),
  update_cloud_session: () => ({ status: 'ok' }),
  get_cloud_session: (r) => ({ status: 'ok', session: CLOUD_ROWS.find((c) => c.id === r.session_id) ?? cloudRow(r.session_id, 'Pasted session', 5) }),
  initialize: () => ({ commands: [{ name: 'rename', description: 'Rename the current conversation', argumentHint: '[name]', builtin: true }], agents: [], models: [{ value: 'default', displayName: 'Default', resolvedModel: model }], account: { email: 'ui-check@example.com' } }),
  get_usage: () => ({
    session: { model_usage: {} },
    subscription_type: 'max',
    rate_limits: {
      limits: [
        { kind: 'weekly_all', percent: 42, resets_at: '2027-01-04T23:00:00+00:00', scope: null },
        { kind: 'weekly_scoped', percent: 7, resets_at: '2027-01-04T23:00:00+00:00', scope: { model: { display_name: 'Fable' } }, scope_key: 'fable' },
      ],
    },
    behaviors: {
      day: {
        recommendations: [{ key: 'long_context', pct: 68, title: 'Start fresh when you switch tasks', detail: 'run /clear' }],
        skills: [{ name: 'ui-check', pct: 12 }],
        agents: [],
        plugins: [],
        mcp_servers: [{ name: 'omnifex-brain', pct: 3 }],
      },
    },
  }),
  get_context_usage: () => ({ categories: [], totalTokens: settledTokens, maxTokens: 1_000_000, rawMaxTokens: 1_000_000, percentage: Math.round(settledTokens / 10_000), model }),
};

/** Calls the real show_page server the way the CLI does, over the --mcp-config this session was launched with. */
async function showPage(file) {
  const { mcpServers } = JSON.parse(fs.readFileSync(flag('--mcp-config'), 'utf8'));
  const { command, args, env } = mcpServers['omnifex-pages'];
  const server = spawn(command, args, { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] });
  const replies = readline.createInterface({ input: server.stdout });
  const send = (m) => { server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`); };
  const title = /<title>([^<]+)/.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? 'Page';
  send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'ui-check', version: '1' } } });
  for await (const line of replies) {
    const m = JSON.parse(line);
    if (m.id === 1) {
      send({ method: 'notifications/initialized' });
      send({ id: 2, method: 'tools/call', params: { name: 'show_page', arguments: { path: file, title, icon: 'map' } } });
    }
    if (m.id === 2) {
      if (m.error ?? m.result.isError) console.error(`show_page: ${JSON.stringify(m.error ?? m.result)}`);
      break;
    }
  }
  server.kill();
}

let sentInit = false;
readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  const frame = JSON.parse(line);
  if (frame.type === 'control_request') {
    const reply = REPLIES[frame.request.subtype]?.(frame.request) ?? {};
    out({ type: 'control_response', response: { subtype: 'success', request_id: frame.request_id, response: reply } });
    return;
  }
  if (frame.type !== 'user') return;
  if (flag('--teleport')) {
    const say = (type, text, extra) => record(type, { role: type, content: [{ type: 'text', text }], ...extra });
    say('user', 'The greeting test fails now and then. Find out why and fix it.');
    say('assistant', 'Fixed. It passes 50 of 50 runs, and the change is pushed.', { id: 'msg_cloud', type: 'message', model, stop_reason: 'end_turn', usage: { input_tokens: 2, output_tokens: 20 } });
    record('attachment', undefined, { attachment: { type: 'remote_session_change', url: `https://claude.ai/code/${flag('--teleport')}` } });
    record('user', { role: 'user', content: `This session is being continued from another machine. Application state may have changed. The updated working directory is ${cwd}` }, { isMeta: true, gitBranch: 'main' });
    record('system', undefined, { subtype: 'informational', content: flag('--teleport') === 'session_01NoRepo' ? 'Session resumed' : "Session resumed without branch: Couldn't check out branch 'claude/fix-greeting'" });
    const title = frame.message.content[0].text.replace('/rename ', '');
    record('user', { role: 'user', content: `<command-name>/rename</command-name>\n<command-message>rename</command-message>\n<command-args>${title}</command-args>` });
    record('system', undefined, { subtype: 'local_command', content: `<local-command-stdout>Session renamed to: ${title}</local-command-stdout>` });
    fs.appendFileSync(transcript, `${JSON.stringify({ type: 'custom-title', customTitle: title, sessionId })}\n`);
    out({ type: 'result', subtype: 'success', is_error: false, num_turns: 0, result: `Session renamed to: ${title}`, total_cost_usd: 0 });
    return;
  }
  if (!sentInit) {
    sentInit = true;
    out({ type: 'system', subtype: 'init', cwd, model, tools: [], mcp_servers: [], permissionMode: 'auto', slash_commands: [], uuid: randomUUID() });
  }
  record('user', frame.message);
  const page = /^Show (.+\.html)$/.exec(frame.message.content?.[0]?.text ?? frame.message.content)?.[1];
  if (page) await showPage(page);
  const usage = { input_tokens: 2, cache_read_input_tokens: turnTokens - 502, cache_creation_input_tokens: 0, output_tokens: 500 };
  const message = { id: `msg_${randomUUID()}`, type: 'message', role: 'assistant', model, content: [{ type: 'text', text: 'Stand-in reply from ui-check.' }], stop_reason: holdTurn ? null : 'end_turn', usage };
  const uuid = record('assistant', message);
  out({ type: 'assistant', message, parent_tool_use_id: null, uuid });
  if (!holdTurn) out({ type: 'result', subtype: 'success', is_error: false, duration_ms: 10, num_turns: 1, result: 'ok', total_cost_usd: 0, usage, modelUsage: {}, uuid: randomUUID() });
}).on('close', () => process.exit(0));
