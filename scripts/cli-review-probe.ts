/**
 * A compiled CLI binary lists no stream-json frame types, and stdout-only frames never reach a transcript
 * (`command_lifecycle` drew an Unrecognized card while every check read clean). This runs a short real
 * session the way OmniFex spawns one and reads what it printed.
 */
import { spawn as nodeSpawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { encodeProjectId } from '../daemon/services/project-paths';
import { resolvePricing } from '../src/lib/pricing';
import { UNDRAWN_STREAM_TYPES, UNDRAWN_SYSTEM_SUBTYPES, type Inventory } from './cli-review-diff';

export type ProbeFrame = Record<string, unknown> & { type?: unknown; subtype?: unknown };

export const PROBE_PROMPTS = [
  'Run the shell command `echo omnifex-probe` with the Bash tool, then reply with one word: done.',
  'Use the Agent tool to start one general-purpose subagent whose only task is to run these six commands one at a time, each as its own separate Bash call in the foreground (not in the background), waiting for each to finish before the next: ' +
    [1, 2, 3, 4, 5, 6].map((n) => `\`node -e "setTimeout(() => console.log('omnifex-step${n}'), 8000)"\``).join(', ') +
    '. Then report the outputs. After the subagent finishes, reply with one word: done.',
] as const;

export const PROBE_BUDGET_USD = '1';

export function probeArgs(model: string): string[] {
  return [
    '--output-format', 'stream-json',
    '--input-format', 'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--forward-subagent-text',
    '--permission-prompt-tool', 'stdio',
    '--setting-sources', 'user,project,local',
    '--no-session-persistence',
    '--max-budget-usd', PROBE_BUDGET_USD,
    '--model', model,
    // Ask beats allow, so the can_use_tool path runs even where the user's settings allow echo.
    '--settings', JSON.stringify({ permissions: { ask: ['Bash(echo omnifex-probe)'] } }),
  ];
}

/** The CLI -> host requests `claude-cli-engine.ts` answers; anything else it fails with an error. */
export function handledCliRequests(repoRoot: string): string[] {
  const src = fs.readFileSync(path.join(repoRoot, 'daemon/services/agents/claude-cli-engine.ts'), 'utf8');
  const found = [...src.matchAll(/type === 'control_request' && p\?\.request\?\.subtype === '([a-z_]+)'/g)].map((m) => m[1]);
  return [...new Set(found)].sort();
}

type Child = Pick<ChildProcessWithoutNullStreams, 'stdin' | 'stdout' | 'stderr' | 'kill'> & NodeJS.EventEmitter;

export interface ProbeOptions {
  spawn: () => Child;
  timeoutMs: number;
}

export interface ProbeRun {
  frames: ProbeFrame[];
  stderr: string;
  error?: string;
}

export function runProbe({ spawn, timeoutMs }: ProbeOptions): Promise<ProbeRun> {
  const child = spawn();
  const frames: ProbeFrame[] = [];
  let stderr = '';
  let nextPrompt = 0;
  let requestSeq = 0;
  let error: string | undefined;
  const write = (o: unknown) => { if (child.stdin.writable) child.stdin.write(JSON.stringify(o) + '\n'); };
  const request = (subtype: string, body: Record<string, unknown>) =>
    write({ type: 'control_request', request_id: `probe-${++requestSeq}`, request: { subtype, ...body } });
  const sendPrompt = () => {
    if (nextPrompt >= PROBE_PROMPTS.length) { child.stdin.end(); return; }
    const text = PROBE_PROMPTS[nextPrompt++];
    write({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] }, parent_tool_use_id: null, session_id: '', origin: { kind: 'human' } });
  };

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      error = `timed out after ${timeoutMs} ms`;
      child.kill('SIGTERM');
    }, timeoutMs);
    let buf = '';
    child.stdout.on('data', (d: Buffer) => {
      buf += d.toString('utf8');
      let i: number;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let f: ProbeFrame;
        try { f = JSON.parse(line); } catch { continue; }
        frames.push(f);
        if (f.type === 'control_request') {
          const req = f.request as { subtype?: string; input?: unknown } | undefined;
          const response = req?.subtype === 'can_use_tool'
            ? { subtype: 'success', request_id: f.request_id, response: { behavior: 'allow', updatedInput: req.input ?? {} } }
            : { subtype: 'error', request_id: f.request_id, error: `probe does not handle ${req?.subtype}` };
          write({ type: 'control_response', response });
        } else if (f.type === 'result') {
          sendPrompt();
        }
      }
    });
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString('utf8'); });
    child.on('error', (e: Error) => { error ??= e.message; });
    child.on('close', () => {
      clearTimeout(timer);
      resolve({ frames, stderr, ...(error ? { error } : {}) });
    });
    request('initialize', { agentProgressSummaries: true, askWhenAutoModeCannotCheck: true });
    request('set_max_thinking_tokens', { thinking_display: 'summarized' });
    sendPrompt();
  });
}

export function spawnClaude(binary: string, model: string, configDir: string | undefined): () => Child {
  // The CLI names the project folder after the resolved path; macOS's tmpdir is a symlink.
  const cwd = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cli-review-probe-')));
  return () => {
    const env: NodeJS.ProcessEnv = { ...process.env, CLAUDE_CODE_ARTIFACT: '1' };
    if (configDir) env.CLAUDE_CONFIG_DIR = configDir;
    const c = nodeSpawn(binary, probeArgs(model), { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    c.on('close', () => {
      fs.rmSync(cwd, { recursive: true, force: true });
      // `--no-session-persistence` still leaves subagent metadata here, which lists as a missing project.
      if (env.CLAUDE_CONFIG_DIR) {
        fs.rmSync(path.join(env.CLAUDE_CONFIG_DIR, 'projects', encodeProjectId(cwd)), { recursive: true, force: true });
      }
    });
    return c;
  };
}

export interface ProbeAnalysis {
  kinds: string[];
  keys: string[];
  unrecognized: string[];
  cliRequests: string[];
  unhandledCliRequests: string[];
  taskProgress: { frames: number; withSummary: number };
  costUsd: number;
  newKinds: string[];
  goneKinds: string[];
  newKeys: string[];
}

function kindOf(f: ProbeFrame): string {
  const t = String(f.type);
  if (t === 'control_request') return `control_request/${(f.request as { subtype?: string } | undefined)?.subtype}`;
  if (t === 'control_response') return 'control_response';
  return typeof f.subtype === 'string' ? `${t}/${f.subtype}` : t;
}

/** Frames the engine consumes before anything forwards them to a renderer. */
const ENGINE_CONSUMED = new Set(['control_request', 'control_response', 'control_cancel_request']);

export function analyzeProbe(frames: ProbeFrame[], inv: Inventory, handled: string[], before: Pick<ProbeAnalysis, 'kinds' | 'keys'> | null): ProbeAnalysis {
  const kinds = new Set<string>();
  const keys = new Set<string>();
  const unrecognized = new Set<string>();
  const cliRequests = new Set<string>();
  const taskProgress = { frames: 0, withSummary: 0 };
  let costUsd = 0;
  for (const f of frames) {
    const kind = kindOf(f);
    kinds.add(kind);
    for (const k of Object.keys(f)) keys.add(`${kind}.${k}`);
    const type = String(f.type);
    if (type === 'control_request') cliRequests.add(String((f.request as { subtype?: string } | undefined)?.subtype));
    if (type === 'result' && typeof f.total_cost_usd === 'number') costUsd += f.total_cost_usd;
    if (type === 'system' && f.subtype === 'task_progress') {
      taskProgress.frames++;
      if (typeof f.summary === 'string' && f.summary) taskProgress.withSummary++;
    }
    if (ENGINE_CONSUMED.has(type) || type in UNDRAWN_STREAM_TYPES) continue;
    if (type === 'system' && typeof f.subtype === 'string'
      && (f.subtype.startsWith('task_') || f.subtype in UNDRAWN_SYSTEM_SUBTYPES)) continue;
    if (inv.isUnrecognizedLine(f)) unrecognized.add(kind);
  }
  const sorted = (s: Iterable<string>) => [...s].sort();
  const requests = sorted(cliRequests);
  return {
    kinds: sorted(kinds),
    keys: sorted(keys),
    unrecognized: sorted(unrecognized),
    cliRequests: requests,
    unhandledCliRequests: requests.filter((r) => !handled.includes(r)),
    taskProgress,
    costUsd,
    newKinds: before ? sorted([...kinds].filter((k) => !before.kinds.includes(k))) : [],
    goneKinds: before ? before.kinds.filter((k) => !kinds.has(k)) : [],
    newKeys: before
      ? sorted([...keys].filter((k) => !before.keys.includes(k) && before.kinds.includes(k.slice(0, k.lastIndexOf('.')))))
      : [],
  };
}

/** Longest-substring matching silently prices a new version as the one before it. Null: no frame carried a catalog. */
export function catalogModelsWithoutPriceRow(frames: ProbeFrame[]): string[] | null {
  let ids: Set<string> | null = null;
  for (const f of frames) {
    const reply = (f.response as { response?: { models?: { resolvedModel?: unknown }[] } } | undefined)?.response;
    if (!Array.isArray(reply?.models)) continue;
    ids ??= new Set();
    for (const m of reply.models) {
      if (typeof m.resolvedModel === 'string') ids.add(m.resolvedModel.replace(/\[1m\]$/i, ''));
    }
  }
  if (!ids) return null;
  return [...ids].sort().flatMap((id) => {
    const { pattern } = resolvePricing(id, new Date().toISOString().slice(0, 10)).row;
    if (pattern === id.replace(/^claude-/, '').replace(/-\d{8}$/, '')) return [];
    return [`${id} (${pattern ? `priced by ${pattern}` : 'no row'})`];
  });
}

export function saveProbe(dir: string, version: string, a: ProbeAnalysis, frames: ProbeFrame[]): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${version}.json`), JSON.stringify(a, null, 2));
  fs.writeFileSync(path.join(dir, `${version}.frames.jsonl`), frames.map((f) => JSON.stringify(f)).join('\n') + '\n');
}

export function loadProbe(dir: string, version: string): ProbeAnalysis | null {
  try { return JSON.parse(fs.readFileSync(path.join(dir, `${version}.json`), 'utf8')) as ProbeAnalysis; } catch { return null; }
}

function versionParts(v: string): number[] {
  return v.split('.').map(Number);
}

function isEarlier(a: string, b: string): boolean {
  const x = versionParts(a);
  const y = versionParts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  }
  return false;
}

export function loadProbeBaseline(dir: string, version: string): Pick<ProbeAnalysis, 'kinds' | 'keys'> | null {
  let names: string[];
  try { names = fs.readdirSync(dir); } catch { return null; }
  const kinds = new Set<string>();
  const keys = new Set<string>();
  let found = false;
  for (const name of names) {
    const m = /^(\d+(?:\.\d+)*)\.json$/.exec(name);
    if (!m || !isEarlier(m[1], version)) continue;
    const a = loadProbe(dir, m[1]);
    if (!a) continue;
    found = true;
    for (const k of a.kinds) kinds.add(k);
    for (const k of a.keys) keys.add(k);
  }
  return found ? { kinds: [...kinds].sort(), keys: [...keys].sort() } : null;
}
