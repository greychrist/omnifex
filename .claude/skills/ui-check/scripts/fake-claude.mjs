#!/usr/bin/env node
// Stands in for `claude` in ui-check: no network, no tokens. Speaks just enough stream-json to look live.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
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
const record = (type, message) => {
  const uuid = randomUUID();
  fs.mkdirSync(path.dirname(transcript), { recursive: true });
  fs.appendFileSync(transcript, `${JSON.stringify({
    type, message, uuid, parentUuid, sessionId, cwd, timestamp: new Date().toISOString(),
    version: process.env.UI_CHECK_CLI_VERSION, isSidechain: false, userType: 'external',
    ...(type === 'user' ? { origin: { kind: 'human' } } : {}),
  })}\n`);
  parentUuid = uuid;
  return uuid;
};

const REPLIES = {
  initialize: () => ({ commands: [], agents: [], models: [{ value: 'default', displayName: 'Default', resolvedModel: model }], account: { email: 'ui-check@example.com' } }),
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

let sentInit = false;
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const frame = JSON.parse(line);
  if (frame.type === 'control_request') {
    const reply = REPLIES[frame.request.subtype]?.() ?? {};
    out({ type: 'control_response', response: { subtype: 'success', request_id: frame.request_id, response: reply } });
    return;
  }
  if (frame.type !== 'user') return;
  if (!sentInit) {
    sentInit = true;
    out({ type: 'system', subtype: 'init', cwd, model, tools: [], mcp_servers: [], permissionMode: 'auto', slash_commands: [], uuid: randomUUID() });
  }
  record('user', frame.message);
  const usage = { input_tokens: 2, cache_read_input_tokens: turnTokens - 502, cache_creation_input_tokens: 0, output_tokens: 500 };
  const message = { id: `msg_${randomUUID()}`, type: 'message', role: 'assistant', model, content: [{ type: 'text', text: 'Stand-in reply from ui-check.' }], stop_reason: holdTurn ? null : 'end_turn', usage };
  const uuid = record('assistant', message);
  out({ type: 'assistant', message, parent_tool_use_id: null, uuid });
  if (!holdTurn) out({ type: 'result', subtype: 'success', is_error: false, duration_ms: 10, num_turns: 1, result: 'ok', total_cost_usd: 0, usage, modelUsage: {}, uuid: randomUUID() });
}).on('close', () => process.exit(0));
