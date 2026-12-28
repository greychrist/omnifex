// @vitest-environment node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AgentEngineExit, AgentMessage, AgentStartParams } from '../services/agents/types';
import { createCloudSessionsService, repositoryOfRemote, type CloudEngine, type CloudSessionsDeps } from '../services/cloud-sessions';
import { encodeProjectId } from '../services/project-paths';

type Reply = Record<string, unknown> | ((params: Record<string, unknown>) => unknown);

interface Script {
  replies?: Record<string, Reply>;
  commands?: unknown[];
  onSend?: (emit: { message(p: unknown): void; error(t: string): void; exit(code: number): void }, text: string) => void;
  exitOnStart?: string;
}

const RENAME = [{ name: 'rename', builtin: true }];
const row = (over: Record<string, unknown> = {}) => ({
  id: 'session_01A', title: 'Fix it', status: 'idle', lifecycle_status: 'active', environment_kind: 'anthropic_cloud',
  last_event_at: '2026-12-28T00:27:12Z', updated_at: '2026-12-28T00:27:14Z', ...over,
});

let tmp: string;
let projectPath: string;
const configDir = () => path.join(tmp, 'personal');
const git = (cwd: string, ...args: string[]) => execFileSync('/usr/bin/git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' });

beforeEach(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'cloud-sessions-')));
  projectPath = path.join(tmp, 'repo');
  fs.mkdirSync(projectPath);
});
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

function writeTranscript(sessionId: string): void {
  const dir = path.join(configDir(), 'projects', encodeProjectId(projectPath));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${sessionId}.jsonl`), '{"type":"user"}\n');
}

function setup(scripts: Record<string, Script> | Script, over: Partial<CloudSessionsDeps> = {}) {
  const started: AgentStartParams[] = [];
  const sent: string[] = [];
  const settings = new Map<string, string>();
  const requests: { subtype: string; params?: Record<string, unknown> }[] = [];
  const createEngine = (): CloudEngine => {
    const messages: ((m: AgentMessage) => void)[] = [];
    const errors: ((e: Error) => void)[] = [];
    const exits: ((i: AgentEngineExit) => void)[] = [];
    let script: Script = {};
    const emit = {
      message: (payload: unknown) => { messages.forEach((cb) => { cb({ payload } as AgentMessage); }); },
      error: (t: string) => { errors.forEach((cb) => { cb(new Error(t)); }); },
      exit: (code: number) => { exits.forEach((cb) => { cb({ code }); }); },
    };
    return {
      start: async (p) => {
        started.push(p);
        script = 'replies' in scripts || 'onSend' in scripts || 'exitOnStart' in scripts || 'commands' in scripts
          ? scripts : (scripts as Record<string, Script>)[path.basename(p.configDir)] ?? {};
        if (script.exitOnStart) { emit.error(script.exitOnStart); emit.exit(1); }
      },
      send: async (text) => { sent.push(text); script.onSend?.(emit, text); },
      sendControlRequest: (async (subtype: string, params: Record<string, unknown> = {}) => {
        requests.push({ subtype, params });
        const reply = script.replies?.[subtype];
        if (reply === undefined) throw new Error(`Unsupported control request subtype: ${subtype}`);
        return typeof reply === 'function' ? reply(params) : reply;
      }) as CloudEngine['sendControlRequest'],
      whenInitialized: async () => ({ commands: script.commands ?? RENAME }),
      close: async () => { emit.exit(0); },
      onMessage: (cb) => { messages.push(cb); return { dispose() {} }; },
      onError: (cb) => { errors.push(cb); return { dispose() {} }; },
      onExit: (cb) => { exits.push(cb); return { dispose() {} }; },
    };
  };
  const service = createCloudSessionsService({
    accounts: () => [
      { name: 'Personal', configDir: configDir(), engine: 'claude' },
      { name: 'Codex', configDir: path.join(tmp, 'codex'), engine: 'codex' },
    ],
    ownerOf: () => configDir(),
    projectPaths: async () => [projectPath],
    createEngine,
    getSetting: (k) => settings.get(k) ?? null,
    saveSetting: (k, v) => { settings.set(k, v); },
    ...over,
  });
  return { service, started, sent, settings, requests };
}

describe('list', () => {
  it('keeps sessions that live only in the cloud and are still open', async () => {
    const { service } = setup({ replies: { list_cloud_sessions: { status: 'ok', sessions: [
      row(),
      row({ id: 'session_01B', environment_kind: 'bridge' }),
      row({ id: 'session_01C', lifecycle_status: 'archived', status: 'archived' }),
    ] } } });
    const [account, ...rest] = await service.list();
    expect(rest).toEqual([]);
    expect(account).toMatchObject({ account: 'Personal', unavailable: null });
    expect(account.sessions.map((s) => s.id)).toEqual(['session_01A']);
  });

  it('maps a row, and calls any status it does not know "working"', async () => {
    const { service } = setup({ replies: { list_cloud_sessions: { status: 'ok', sessions: [
      row({ repository: { owner: 'o', name: 'r' }, current_branch: 'claude/x', branch: 'main', summary: { status_category: 'completed', status_detail: 'Tests pass' } }),
      row({ id: 'session_01B', summary: { status_category: 'need_input' } }),
      row({ id: 'session_01C', status: 'running', summary: { status_category: 'need_input' } }),
      row({ id: 'session_01D', status: 'brand_new', title: '' }),
    ] } } });
    const [{ sessions }] = await service.list();
    expect(sessions[0]).toEqual({
      id: 'session_01A', title: 'Fix it', detail: 'Tests pass', status: 'ready', repository: { owner: 'o', name: 'r' },
      branch: 'claude/x', lastActivityAt: '2026-12-28T00:27:12Z', pickedUp: null,
    });
    expect(sessions.map((s) => s.status)).toEqual(['ready', 'needs_you', 'working', 'working']);
    expect(sessions[3].title).toBe('Untitled');
  });

  it('follows next_cursor and stops when a cursor repeats', async () => {
    const { service, requests } = setup({ replies: { list_cloud_sessions: (p: Record<string, unknown>) => ({
      status: 'ok', next_cursor: 'c1', sessions: [row({ id: p.cursor ? 'session_01B' : 'session_01A' })],
    }) } });
    const [{ sessions }] = await service.list();
    expect(sessions.map((s) => s.id)).toEqual(['session_01A', 'session_01B']);
    expect(requests).toHaveLength(2);
  });

  it("reports one account's refusal without hiding the other", async () => {
    const { service } = setup(
      { personal: { replies: { list_cloud_sessions: { status: 'ok', sessions: [row()] } } }, work: { replies: { list_cloud_sessions: { status: 'unavailable', reason: 'policy', message: 'Blocked by your organization.' } } } },
      { accounts: () => [{ name: 'Personal', configDir: configDir(), engine: 'claude' }, { name: 'Work', configDir: path.join(tmp, 'work'), engine: 'claude' }] },
    );
    const [personal, work] = await service.list();
    expect(personal.sessions).toHaveLength(1);
    expect(work).toMatchObject({ sessions: [], unavailable: 'Blocked by your organization.' });
  });

  it('reports a CLI that does not know the request', async () => {
    const { service } = setup({ replies: {} });
    expect((await service.list())[0].unavailable).toContain('list_cloud_sessions');
  });
});

describe('find', () => {
  it('finds a pasted link, and refuses one that already runs on a Mac', async () => {
    const { service } = setup({ replies: { get_cloud_session: (p: Record<string, unknown>) => ({
      status: 'ok', session: row({ id: p.session_id, ...(p.session_id === 'session_01B' ? { environment_kind: 'bridge' } : {}) }),
    }) } });
    await expect(service.find('https://claude.ai/code/session_01A')).resolves.toMatchObject({ account: 'Personal', session: { id: 'session_01A' } });
    await expect(service.find('session_01B')).rejects.toThrow(/Remote Control/);
    await expect(service.find('hello')).rejects.toThrow(/link/);
  });

  it('says so when no account can open it', async () => {
    const { service } = setup({ replies: { get_cloud_session: { status: 'unavailable', message: 'Not found.' } } });
    await expect(service.find('session_01A')).rejects.toThrow('Personal: Not found.');
  });
});

describe('folders and check', () => {
  it.each([
    ['git@github.com:Owner/repo.git', { owner: 'Owner', name: 'repo' }],
    ['https://github.com/owner/my.repo', { owner: 'owner', name: 'my.repo' }],
    ['ssh://git@github.com:22/owner/repo.git/', { owner: 'owner', name: 'repo' }],
    ['/srv', null],
  ])('reads the repository from %s', (url, expected) => { expect(repositoryOfRemote(url)).toEqual(expected); });

  it("offers only the account's own folders, matching repositories first", async () => {
    const other = path.join(tmp, 'a-other');
    const foreign = path.join(tmp, 'foreign');
    fs.mkdirSync(other); fs.mkdirSync(foreign);
    git(projectPath, 'init', '-q');
    git(projectPath, 'remote', 'add', 'origin', 'git@github.com:OWNER/Repo.git');
    const { service } = setup({}, {
      projectPaths: async () => [other, projectPath, foreign, path.join(tmp, 'gone')],
      ownerOf: (p) => (p === foreign ? path.join(tmp, 'work') : configDir()),
    });
    expect(await service.folders(configDir(), { owner: 'owner', name: 'repo' })).toEqual([
      { path: projectPath, matches: true }, { path: other, matches: false },
    ]);
  });

  it('counts tracked changes only', async () => {
    git(projectPath, 'init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(projectPath, 'a'), '1');
    git(projectPath, 'add', 'a'); git(projectPath, 'commit', '-qm', 'a');
    fs.writeFileSync(path.join(projectPath, 'new'), '1');
    const { service } = setup({});
    expect(await service.check(projectPath)).toEqual({ branch: 'main', changes: [], branchPushed: null });
    fs.writeFileSync(path.join(projectPath, 'a'), '2');
    expect((await service.check(projectPath)).changes).toEqual([{ path: 'a', status: 'modified' }]);
  });

  it('says whether the session branch was pushed, and admits when it cannot tell', async () => {
    const remote = path.join(tmp, 'remote.git');
    git(tmp, 'init', '-q', '--bare', remote);
    git(projectPath, 'init', '-q', '-b', 'main');
    git(projectPath, 'commit', '-q', '--allow-empty', '-m', 'a');
    git(projectPath, 'remote', 'add', 'origin', remote);
    git(projectPath, 'push', '-q', 'origin', 'main:refs/heads/claude/pushed');
    const { service } = setup({});
    expect((await service.check(projectPath, 'claude/pushed')).branchPushed).toBe(true);
    expect((await service.check(projectPath, 'pushed')).branchPushed).toBe(false);
    expect((await service.check(projectPath)).branchPushed).toBeNull();
    fs.rmSync(remote, { recursive: true });
    expect((await service.check(projectPath, 'claude/pushed')).branchPushed).toBeNull();
  });

  it('answers for a folder that is not a repository', async () => {
    expect(await setup({}).service.check(projectPath)).toEqual({ branch: null, changes: [], branchPushed: null });
  });
});

describe('pickUp', () => {
  const args = () => ({ configDir: configDir(), cloudSessionId: 'session_01A', projectPath, title: 'Fix\n it' });
  const succeed: Script['onSend'] = (emit) => {
    writeTranscript('local-1');
    emit.message({ type: 'result', is_error: false, session_id: 'local-1' });
  };

  it('teleports in the folder, renames to persist the transcript, and remembers the pickup', async () => {
    const { service, started, sent, settings } = setup({ onSend: succeed });
    await expect(service.pickUp(args())).resolves.toEqual({ sessionId: 'local-1', projectPath, projectId: encodeProjectId(projectPath), archiveError: null });
    expect(started[0]).toMatchObject({ projectPath, configDir: configDir(), teleportSessionId: 'session_01A', resume: false });
    expect(sent).toEqual(['/rename Fix it']);
    expect(JSON.parse(settings.get('cloud_sessions.picked_up.session_01A')!)).toEqual({ sessionId: 'local-1', projectPath });
  });

  it('lists it as picked up only while the local transcript exists', async () => {
    const { service } = setup({ onSend: succeed, replies: { list_cloud_sessions: { status: 'ok', sessions: [row()] } } });
    await service.pickUp(args());
    expect((await service.list())[0].sessions[0].pickedUp).toEqual({ sessionId: 'local-1', projectPath, projectId: encodeProjectId(projectPath) });
    fs.rmSync(path.join(configDir(), 'projects'), { recursive: true });
    expect((await service.list())[0].sessions[0].pickedUp).toBeNull();
  });

  it('never sends the command to a CLI that would treat it as a prompt', async () => {
    const { service, sent } = setup({ commands: [{ name: 'rename' }], onSend: succeed });
    await expect(service.pickUp(args())).rejects.toThrow(/rename/);
    expect(sent).toEqual([]);
  });

  it("refuses a folder that belongs to another account, before starting the CLI", async () => {
    const { service, started } = setup({ onSend: succeed }, { ownerOf: () => path.join(tmp, 'work') });
    await expect(service.pickUp(args())).rejects.toThrow(/Personal/);
    expect(started).toEqual([]);
  });

  it("surfaces the CLI's own refusal", async () => {
    const { service, settings } = setup({ exitOnStart: 'You have uncommitted changes.' });
    await expect(service.pickUp(args())).rejects.toThrow('You have uncommitted changes.');
    expect(settings.size).toBe(0);
  });

  it('fails when the result is an error or left no transcript', async () => {
    const failed = setup({ onSend: (emit) => { emit.message({ type: 'result', is_error: true, errors: ['Branch not found'] }); } });
    await expect(failed.service.pickUp(args())).rejects.toThrow('Branch not found');
    const empty = setup({ onSend: (emit) => { emit.message({ type: 'result', is_error: false, session_id: 'nope' }); } });
    await expect(empty.service.pickUp(args())).rejects.toThrow(/transcript/);
  });

  it('archives the original only when asked, and only after the pickup is saved', async () => {
    const order: string[] = [];
    const archive = (p: Record<string, unknown>) => { order.push(`${String(p.action)} ${String(p.session_id)}`); return { status: 'ok' }; };
    const { service, requests } = setup({ onSend: succeed, replies: { update_cloud_session: archive } }, {
      saveSetting: () => { order.push('saved'); },
    });
    await expect(service.pickUp({ ...args(), archive: true })).resolves.toMatchObject({ archiveError: null });
    expect(order).toEqual(['saved', 'archive session_01A']);
    requests.length = 0;
    await service.pickUp(args());
    expect(requests).toEqual([]);
  });

  it('keeps the pickup when archiving fails, and says why', async () => {
    const { service } = setup({ onSend: succeed, replies: { update_cloud_session: { status: 'failed', message: 'Try later.' } } });
    await expect(service.pickUp({ ...args(), archive: true })).resolves.toMatchObject({ sessionId: 'local-1', archiveError: 'Try later.' });
  });

  it('leaves the original open when its branch was expected here and did not arrive', async () => {
    git(projectPath, 'init', '-q', '-b', 'main');
    const { service, requests } = setup({ onSend: succeed, replies: { update_cloud_session: { status: 'ok' } } });
    const result = await service.pickUp({ ...args(), archive: true, expectedBranch: 'claude/x' });
    expect(result.archiveError).toMatch(/claude\/x/);
    expect(requests).toEqual([]);
    await expect(service.pickUp({ ...args(), archive: true, expectedBranch: 'main' })).resolves.toMatchObject({ archiveError: null });
  });

  it('still lists an archived session that was picked up here', async () => {
    const { service } = setup({ onSend: succeed, replies: { list_cloud_sessions: { status: 'ok', sessions: [
      row({ lifecycle_status: 'archived', status: 'archived' }), row({ id: 'session_01B', lifecycle_status: 'archived' }),
    ] } } });
    await service.pickUp(args());
    expect((await service.list())[0].sessions.map((s) => s.id)).toEqual(['session_01A']);
  });

  it('runs one pickup of a session at a time', async () => {
    const { service, started } = setup({ onSend: succeed });
    const [a, b] = await Promise.all([service.pickUp(args()), service.pickUp(args())]);
    expect(a).toEqual(b);
    expect(started).toHaveLength(1);
  });

  it('gives up on a CLI that never answers', async () => {
    vi.useFakeTimers();
    try {
      const { service } = setup({ onSend: () => {} });
      const outcome = expect(service.pickUp(args())).rejects.toThrow(/too long/);
      await vi.advanceTimersByTimeAsync(200_000);
      await outcome;
    } finally { vi.useRealTimers(); }
  });
});
