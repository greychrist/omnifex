import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AccountsService } from './accounts';
import type { RateLimitsService } from './rate-limits';
import { usageFromReply, type UsageData } from './usage-runner/reply';
import type { LoggingService } from './logging';
import { buildClaudeEnv } from './util/claude-env';

export interface UsageProcess {
  write(data: string): void;
  end(): void;
  kill(): void;
  onStdout(cb: (chunk: string) => void): void;
  onExit(cb: (code: number | null) => void): void;
  onError(cb: (err: Error) => void): void;
}

export type UsageSpawner = (
  command: string,
  args: string[],
  opts: { cwd: string; env: NodeJS.ProcessEnv },
) => UsageProcess;

export type UsageRunResult =
  | { ok: true; observed_at: number; parsed: UsageData }
  | { ok: false; observed_at: number; error: string };

export interface UsageRunnerService {
  run(accountName: string): Promise<UsageRunResult>;
  getLast(accountName: string): UsageRunResult | null;
}

export interface UsageRunnerDeps {
  accounts: AccountsService;
  rateLimits: RateLimitsService;
  spawnCli?: UsageSpawner;
  findClaudeBinary: () => string | null;
  now?: () => number;
  logging?: LoggingService | null;
  /** A directory of OmniFex's own: the CLI loads project settings and hooks from its cwd. */
  ensureCwd?: (accountKey: string) => string;
  userDataDir?: string;
  timeoutMs?: number;
  killGraceMs?: number;
}

// No MCP servers: each would spawn by bare name only to be killed (PATH-probe storm).
// --mcp-config alone merges; only --strict-mcp-config makes the empty set authoritative.
const CLI_ARGS = [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
  '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
];

type Reply = { ok: true; response: unknown } | { ok: false; error: string };

export function createUsageRunnerService(deps: UsageRunnerDeps): UsageRunnerService {
  const spawnCli = deps.spawnCli ?? defaultSpawnCli;
  const now = deps.now ?? Date.now;
  const timeoutMs = deps.timeoutMs ?? 20000;
  const killGraceMs = deps.killGraceMs ?? 2000;
  const ensureCwd: (accountKey: string) => string =
    deps.ensureCwd ?? ((accountKey) => {
      if (!deps.userDataDir) {
        throw new Error('usage-runner: either `ensureCwd` or `userDataDir` must be provided');
      }
      const dir = path.join(deps.userDataDir, 'usage-cwd', accountKey.replace(/[^A-Za-z0-9_-]/g, '_'));
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    });

  const inFlight = new Map<string, Promise<UsageRunResult>>();
  const cache = new Map<string, UsageRunResult>();

  function logAt(level: 'info' | 'warn', msg: string, ctx?: Record<string, unknown>): void {
    if (!deps.logging) return;
    try {
      deps.logging.writeBatch([
        {
          timestamp: new Date().toISOString(),
          level,
          source: 'usage-runner',
          message: msg,
          metadata: ctx ? JSON.stringify(ctx) : undefined,
        },
      ]);
    } catch {
      // never let logging failures escape
    }
  }

  async function run(accountName: string): Promise<UsageRunResult> {
    const existing = inFlight.get(accountName);
    if (existing) return existing;

    const account = deps.accounts.listAccounts().find((a) => a.name === accountName);
    if (!account) return fail(accountName, now(), `Unknown account: ${accountName}`);

    const binary = account.cli_path && account.cli_path.length > 0
      ? account.cli_path
      : deps.findClaudeBinary();
    if (!binary) return fail(accountName, now(), 'claude binary not found');

    const promise = doRun(accountName, account.config_dir, binary)
      .finally(() => { inFlight.delete(accountName); });
    inFlight.set(accountName, promise);
    return promise;
  }

  async function doRun(accountName: string, configDir: string, binary: string): Promise<UsageRunResult> {
    const observedAt = now();

    let proc: UsageProcess;
    try {
      proc = spawnCli(binary, CLI_ARGS, { cwd: ensureCwd(accountName), env: buildClaudeEnv(configDir) });
    } catch (err) {
      return fail(accountName, observedAt, `spawn failed: ${err instanceof Error ? err.message : String(err)}`);
    }

    const reply = await askGetUsage(proc);
    if (!reply.ok) return fail(accountName, observedAt, reply.error);

    const parsed = usageFromReply(reply.response);
    logAt('info', 'get_usage ok', {
      account: accountName,
      windows: parsed.windows.map((w) => ({ type: w.type, pct: w.pct_used, resets_at: w.resets_at })),
    });
    for (const w of parsed.windows) {
      deps.rateLimits.recordUtilization(configDir, w.type, w.pct_used, w.resets_at);
    }
    const result: UsageRunResult = { ok: true, observed_at: observedAt, parsed };
    cache.set(accountName, result);
    return result;
  }

  function askGetUsage(proc: UsageProcess): Promise<Reply> {
    return new Promise((resolve) => {
      const requestId = randomUUID();
      let buffer = '';
      let settled = false;
      let exited = false;

      const settle = (reply: Reply): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        // stdin EOF ends a `-p` stream-json process that has no turn running.
        try { proc.end(); } catch { /* already gone */ }
        if (reply.ok) {
          setTimeout(() => { if (!exited) kill(); }, killGraceMs).unref();
        } else {
          kill();
        }
        resolve(reply);
      };
      const kill = (): void => { try { proc.kill(); } catch { /* already gone */ } };
      const timer = setTimeout(() => {
        settle({ ok: false, error: `no get_usage reply within ${timeoutMs}ms` });
      }, timeoutMs);

      proc.onStdout((chunk) => {
        buffer += chunk;
        let nl: number;
        while ((nl = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          const reply = replyIn(line, requestId);
          if (reply) settle(reply);
        }
      });
      proc.onExit((code) => {
        exited = true;
        settle({ ok: false, error: `claude exited (${code ?? 'signal'}) before replying` });
      });
      proc.onError((err) => { settle({ ok: false, error: `spawn failed: ${err.message}` }); });

      try {
        proc.write(`${JSON.stringify({ type: 'control_request', request_id: requestId, request: { subtype: 'get_usage' } })}\n`);
      } catch (err) {
        settle({ ok: false, error: `write failed: ${err instanceof Error ? err.message : String(err)}` });
      }
    });
  }

  /** A failure never replaces a good cached result: the popover keeps showing the last reading. */
  function fail(accountName: string, observedAt: number, error: string): UsageRunResult {
    logAt('warn', 'get_usage failed', { account: accountName, error });
    const result: UsageRunResult = { ok: false, observed_at: observedAt, error };
    if (!cache.get(accountName)?.ok) cache.set(accountName, result);
    return result;
  }

  function getLast(accountName: string): UsageRunResult | null {
    return cache.get(accountName) ?? null;
  }

  return { run, getLast };
}

function replyIn(line: string, requestId: string): Reply | null {
  let frame: unknown;
  try {
    frame = JSON.parse(line);
  } catch {
    return null;
  }
  if (!frame || typeof frame !== 'object') return null;
  const { type, response } = frame as { type?: unknown; response?: Record<string, unknown> | null };
  if (type !== 'control_response' || response?.request_id !== requestId) return null;
  if (response.subtype === 'success') return { ok: true, response: response.response };
  const error = typeof response.error === 'string' ? response.error : 'unknown error';
  return { ok: false, error: `get_usage failed: ${error}` };
}

function defaultSpawnCli(
  command: string,
  args: string[],
  opts: { cwd: string; env: NodeJS.ProcessEnv },
): UsageProcess {
  const child = spawn(command, args, { ...opts, stdio: ['pipe', 'pipe', 'ignore'] });
  child.stdout.setEncoding('utf8');
  // An EPIPE on a process that died first must not become an uncaught exception.
  child.stdin.on('error', () => {});
  return {
    write: (data) => { child.stdin.write(data); },
    end: () => { child.stdin.end(); },
    kill: () => { child.kill(); },
    onStdout: (cb) => { child.stdout.on('data', cb); },
    onExit: (cb) => { child.on('exit', (code) => { cb(code); }); },
    onError: (cb) => { child.on('error', cb); },
  };
}
