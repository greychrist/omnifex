// @vitest-environment node
import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getHandlerMap } from '../ipc/handlers';
import { INVOKE_CHANNELS } from '../ipc/channels';

const launches: string[][] = [];
const children: EventEmitter[] = [];
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  spawn: vi.fn((_bin: string, args: string[]) => {
    launches.push(args);
    const child = Object.assign(new EventEmitter(), {
      stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), kill: () => {}, pid: 4242,
    });
    child.stdin.resume();
    children.push(child);
    setImmediate(() => child.emit('spawn'));
    return child;
  }),
}));
vi.mock('../services/sessions/binary', () => ({
  findSystemClaudeBinary: () => '/bin/claude',
  findSystemCodexBinary: () => '/bin/codex',
}));

import { createSessionsService } from '../services/sessions';

const sessionsWith = (pagesMcpConfig: (tabId: string, configDir: string) => string | null) => createSessionsService(
  vi.fn(), null, null, null, null, null, null, null, null, null, null, null, null, null, null, pagesMcpConfig,
);
const flag = (args: string[], name: string) => args[args.indexOf(name) + 1];

beforeEach(() => { launches.length = 0; children.length = 0; });

describe('offering show_page to a session', () => {
  it('launches the CLI with the config made for that session and account, and no standing permission', () => {
    const cfg = mkdtempSync(join(tmpdir(), 'pw-'));
    const config = vi.fn(() => '/state/pages-mcp/abc.json');
    void sessionsWith(config).start({ tabId: 't1', projectPath: '/p', configDir: cfg, model: 'opus', permissionMode: 'default' });
    expect(config).toHaveBeenCalledWith('t1', cfg);
    expect(flag(launches[0], '--mcp-config')).toBe('/state/pages-mcp/abc.json');
    expect(launches[0]).not.toContain('--strict-mcp-config');
    expect(launches[0].join(' ')).not.toMatch(/allowed-?tools/i);
    rmSync(cfg, { recursive: true, force: true });
  });

  it('launches without it when there is no config, and when making one throws', () => {
    void sessionsWith(() => null).start({ tabId: 't1', projectPath: '/p', configDir: '/c', model: 'opus', permissionMode: 'default' });
    void sessionsWith(() => { throw new Error('disk full'); }).start({ tabId: 't2', projectPath: '/p', configDir: '/c', model: 'opus', permissionMode: 'default' });
    expect(launches).toHaveLength(2);
    for (const args of launches) expect(args).not.toContain('--mcp-config');
  });

  it('never makes one for a Codex session', () => {
    const config = vi.fn(() => '/x.json');
    void sessionsWith(config).start({ tabId: 't1', projectPath: '/p', configDir: '/c', model: 'm', permissionMode: 'default', agent: 'codex' });
    expect(config).not.toHaveBeenCalled();
  });
});

describe('page channels', () => {
  it('can list and get pages, and cannot register one', () => {
    expect(INVOKE_CHANNELS.filter((c) => /page/i.test(c))).toEqual(['pages_list', 'pages_get']);
  });

  it('gets by id only', async () => {
    const pages = { list: vi.fn(() => []), get: vi.fn(async () => null) };
    const handlers = getHandlerMap({ pages }) as Record<string, (e: unknown, p?: unknown) => Promise<unknown>>;
    await handlers.pages_get(null, { id: 'p1', path: '/etc/hosts' });
    expect(pages.get.mock.calls).toEqual([['p1']]);
    await expect(handlers.pages_get(null, { path: '/etc/hosts' })).rejects.toThrow(/id/);
    await expect(handlers.pages_list(null)).resolves.toEqual([]);
  });
});
