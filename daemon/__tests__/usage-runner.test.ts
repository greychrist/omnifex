import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import {
  createUsageRunnerService,
  type UsageProcess,
  type UsageSpawner,
  type UsageRunnerDeps,
} from '../services/usage-runner';

const REPLY = {
  subscription_type: 'max',
  rate_limits: {
    limits: [
      { kind: 'weekly_all', percent: 2, resets_at: '2026-12-28T23:00:00+00:00', scope: null },
      {
        kind: 'weekly_scoped', percent: 0, resets_at: '2026-12-28T23:00:00+00:00',
        scope: { model: { display_name: 'Fable' } }, scope_key: 'fable',
      },
    ],
  },
  behaviors: { day: { recommendations: [{ key: 'long_context', pct: 68, title: 'Start fresh', detail: 'run /clear' }] } },
};

function accountsWith(cliPath: string | null = null) {
  return {
    listAccounts: () => [{ id: 1, name: 'personal', config_dir: '/cfg/personal', cli_path: cliPath }],
  } as unknown as import('../services/accounts').AccountsService;
}

function rateLimits() {
  return { recordUtilization: vi.fn() } as unknown as import('../services/rate-limits').RateLimitsService;
}

interface Spawned {
  command: string;
  args: string[];
  opts: { cwd: string; env: NodeJS.ProcessEnv };
  written: string[];
  ended: boolean;
  killed: boolean;
  emit(text: string): void;
  exit(code: number | null): void;
}

/** `respond` gets each control request the runner writes and returns the stdout text to send back. */
function spawner(respond: (request: { request_id: string; request: { subtype: string } }) => string | null) {
  const spawned: Spawned[] = [];
  const spawn: UsageSpawner = (command, args, opts) => {
    const out: ((c: string) => void)[] = [];
    const exits: ((code: number | null) => void)[] = [];
    const record: Spawned = {
      command, args, opts, written: [], ended: false, killed: false,
      emit: (text) => { for (const h of out) h(text); },
      exit: (code) => { for (const h of exits) h(code); },
    };
    spawned.push(record);
    const proc: UsageProcess = {
      write: (data) => {
        record.written.push(data);
        const reply = respond(JSON.parse(data) as never);
        if (reply != null) setTimeout(() => { record.emit(reply); }, 0);
      },
      end: () => { record.ended = true; },
      kill: () => { record.killed = true; },
      onStdout: (cb) => { out.push(cb); },
      onExit: (cb) => { exits.push(cb); },
      onError: () => {},
    };
    return proc;
  };
  return { spawn, spawned };
}

const success = (response: unknown) => (req: { request_id: string }): string =>
  `${JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: req.request_id, response } })}\n`;

function runner(over: Partial<UsageRunnerDeps> & Pick<UsageRunnerDeps, 'spawnCli'>) {
  const limits = rateLimits();
  const service = createUsageRunnerService({
    accounts: accountsWith(),
    rateLimits: limits,
    findClaudeBinary: () => '/fake/claude',
    ensureCwd: () => '/tmp/usage-cwd',
    now: () => 1_800_000_000_000,
    timeoutMs: 200,
    ...over,
  });
  return { service, limits };
}

describe('usage-runner', () => {
  it('asks the CLI for get_usage over stream-json and returns the mapped reply', async () => {
    const { spawn, spawned } = spawner(success(REPLY));
    const { service } = runner({ spawnCli: spawn });

    const result = await service.run('personal');

    expect(result).toEqual({
      ok: true,
      observed_at: 1_800_000_000_000,
      parsed: {
        subscription_type: 'max',
        windows: [
          { type: 'seven_day', label: 'Current week (all models)', pct_used: 2, resets_at: 1798498800 },
          { type: 'seven_day_fable', label: 'Current week (Fable)', pct_used: 0, resets_at: 1798498800 },
        ],
        contributing: [{ pct: 68, title: 'Start fresh', detail: 'run /clear' }],
        skills: [], subagents: [], plugins: [], mcp_servers: [],
      },
    });
    expect(spawned).toHaveLength(1);
    expect(spawned[0].command).toBe('/fake/claude');
    expect(spawned[0].args).toEqual([
      '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose',
      '--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}',
    ]);
    expect(spawned[0].opts.cwd).toBe('/tmp/usage-cwd');
    expect(spawned[0].opts.env.CLAUDE_CONFIG_DIR).toBe('/cfg/personal');
    const sent = JSON.parse(spawned[0].written[0]) as { type: string; request: unknown };
    expect(sent.type).toBe('control_request');
    expect(sent.request).toEqual({ subtype: 'get_usage' });
    expect(spawned[0].written[0].endsWith('\n')).toBe(true);
  });

  it('closes stdin once the reply is in, so the CLI exits', async () => {
    const { spawn, spawned } = spawner(success(REPLY));
    const { service } = runner({ spawnCli: spawn });
    await service.run('personal');
    expect(spawned[0].ended).toBe(true);
  });

  it('records each window as that account’s utilization', async () => {
    const { spawn } = spawner(success(REPLY));
    const { service, limits } = runner({ spawnCli: spawn });
    await service.run('personal');
    expect(vi.mocked(limits.recordUtilization).mock.calls).toEqual([
      ['/cfg/personal', 'seven_day', 2, 1798498800],
      ['/cfg/personal', 'seven_day_fable', 0, 1798498800],
    ]);
  });

  it('reads a reply split across chunks and ignores the other frames', async () => {
    const { spawn } = spawner((req) => {
      const line = success(REPLY)(req);
      return `{"type":"system","subtype":"hook_started"}\nnot json\n${line}`;
    });
    const split: UsageSpawner = (c, a, o) => {
      const proc = spawn(c, a, o);
      return {
        ...proc,
        onStdout: (cb) => {
          proc.onStdout((text) => {
            const mid = Math.floor(text.length / 2);
            cb(text.slice(0, mid));
            cb(text.slice(mid));
          });
        },
      };
    };
    const { service } = runner({ spawnCli: split });
    const result = await service.run('personal');
    expect(result.ok).toBe(true);
  });

  it('ignores a control response for another request', async () => {
    const { spawn } = spawner((req) =>
      `${JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: 'other', response: {} } })}\n${success(REPLY)(req)}`);
    const { service } = runner({ spawnCli: spawn });
    const result = await service.run('personal');
    expect(result.ok && result.parsed.windows).toHaveLength(2);
  });

  it('uses the account’s own CLI path when it has one', async () => {
    const { spawn, spawned } = spawner(success(REPLY));
    const { service } = runner({ spawnCli: spawn, accounts: accountsWith('/custom/claude') });
    await service.run('personal');
    expect(spawned[0].command).toBe('/custom/claude');
  });

  it('reports the CLI’s error and records nothing', async () => {
    const { spawn } = spawner((req) =>
      `${JSON.stringify({ type: 'control_response', response: { subtype: 'error', request_id: req.request_id, error: 'not signed in' } })}\n`);
    const { service, limits } = runner({ spawnCli: spawn });
    const result = await service.run('personal');
    expect(result).toEqual({ ok: false, observed_at: 1_800_000_000_000, error: 'get_usage failed: not signed in' });
    expect(limits.recordUtilization).not.toHaveBeenCalled();
  });

  it('fails and kills the process when no reply comes in time', async () => {
    const { spawn, spawned } = spawner(() => null);
    const { service } = runner({ spawnCli: spawn, timeoutMs: 20 });
    const result = await service.run('personal');
    expect(result).toMatchObject({ ok: false, error: 'no get_usage reply within 20ms' });
    expect(spawned[0].killed).toBe(true);
  });

  it('fails when the CLI exits before replying', async () => {
    const { spawn, spawned } = spawner(() => null);
    const { service } = runner({ spawnCli: spawn });
    const pending = service.run('personal');
    spawned[0].exit(1);
    expect(await pending).toMatchObject({ ok: false, error: 'claude exited (1) before replying' });
  });

  it('fails when the process cannot be spawned', async () => {
    const { service } = runner({ spawnCli: () => { throw new Error('ENOENT'); } });
    expect(await service.run('personal')).toMatchObject({ ok: false, error: 'spawn failed: ENOENT' });
  });

  it('fails for an unknown account or a missing binary without spawning', async () => {
    const { spawn, spawned } = spawner(success(REPLY));
    const { service } = runner({ spawnCli: spawn, findClaudeBinary: () => null });
    expect(await service.run('nobody')).toMatchObject({ ok: false, error: 'Unknown account: nobody' });
    expect(await service.run('personal')).toMatchObject({ ok: false, error: 'claude binary not found' });
    expect(spawned).toHaveLength(0);
  });

  it('shares one process between concurrent runs for an account', async () => {
    const { spawn, spawned } = spawner(success(REPLY));
    const { service } = runner({ spawnCli: spawn });
    const [a, b] = await Promise.all([service.run('personal'), service.run('personal')]);
    expect(a).toBe(b);
    expect(spawned).toHaveLength(1);
  });

  it('keeps the last good result when a later run fails', async () => {
    let fail = false;
    const { spawn } = spawner((req) => (fail ? null : success(REPLY)(req)));
    const { service } = runner({ spawnCli: spawn, timeoutMs: 20 });
    const good = await service.run('personal');
    fail = true;
    const bad = await service.run('personal');
    expect(bad.ok).toBe(false);
    expect(service.getLast('personal')).toBe(good);
  });

  it('has no last result before the first run', () => {
    const { spawn } = spawner(success(REPLY));
    expect(runner({ spawnCli: spawn }).service.getLast('personal')).toBeNull();
  });

  it('fails when the request cannot be written', async () => {
    const { spawn } = spawner(() => null);
    const broken: UsageSpawner = (c, a, o) => ({ ...spawn(c, a, o), write: () => { throw new Error('EPIPE'); } });
    const { service } = runner({ spawnCli: broken });
    expect(await service.run('personal')).toMatchObject({ ok: false, error: 'write failed: EPIPE' });
  });
});

describe('usage-runner — a real process', () => {
  // Stands in for `claude`: answers the one control request it is sent, then exits on stdin EOF.
  const STAND_IN = `#!${process.execPath}
let buf = '';
process.stdin.on('data', (d) => {
  buf += d;
  const nl = buf.indexOf('\\n');
  if (nl === -1) return;
  const req = JSON.parse(buf.slice(0, nl));
  console.log(JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: req.request_id, response: { subscription_type: process.cwd() } } }));
});
`;

  it('spawns the CLI in a folder of its own under userDataDir and reads its reply', async () => {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'omnifex-usage-')));
    const binary = path.join(dir, 'claude');
    fs.writeFileSync(binary, STAND_IN, { mode: 0o755 });
    const service = createUsageRunnerService({
      accounts: accountsWith(binary),
      rateLimits: rateLimits(),
      findClaudeBinary: () => null,
      userDataDir: dir,
    });

    const result = await service.run('personal');

    expect(result).toMatchObject({ ok: true, parsed: { subscription_type: path.join(dir, 'usage-cwd', 'personal') } });
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('reports a binary that does not exist', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnifex-usage-'));
    const service = createUsageRunnerService({
      accounts: accountsWith(path.join(dir, 'missing')),
      rateLimits: rateLimits(),
      findClaudeBinary: () => null,
      userDataDir: dir,
    });
    const result = await service.run('personal');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/^spawn failed: .*ENOENT/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
