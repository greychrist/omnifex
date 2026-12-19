// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { AgentMessage, AgentEngineExit } from '../services/agents/types';
import { ControlRequestError } from '../services/agents/types';

const messageCbs: ((m: AgentMessage) => void)[] = [];
const exitCbs: ((info: AgentEngineExit) => void)[] = [];
const errorCbs: ((err: Error) => void)[] = [];
const controlCalls: { subtype: string; params: Record<string, unknown> | undefined }[] = [];
const controlOpts: unknown[] = [];
const controlImpl = {
  current: async (_subtype: string, _params?: Record<string, unknown>): Promise<unknown> => undefined,
};

vi.mock('../services/agents/claude-cli-engine', () => ({
  createClaudeCliEngine: vi.fn(() => ({
    kind: 'claude',
    applyExtendedPermissionMode: vi.fn(async () => {}),
    start: vi.fn(async () => {}),
    send: vi.fn(async () => {}),
    sendStructured: vi.fn(async () => {}),
    sendControlRequest: vi.fn((subtype: string, params?: Record<string, unknown>, opts?: unknown) => {
      controlCalls.push({ subtype, params });
      if (subtype === 'remote_control') controlOpts.push(opts);
      return controlImpl.current(subtype, params);
    }),
    respondPermission: vi.fn(async () => {}),
    interrupt: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    kill: vi.fn(),
    getResumeId: vi.fn(() => null),
    getInitData: vi.fn(() => null),
    onMessage: vi.fn((cb: (m: AgentMessage) => void) => { messageCbs.push(cb); return { dispose() {} }; }),
    onPermissionRequest: vi.fn(() => ({ dispose() {} })),
    onError: vi.fn((cb: (err: Error) => void) => { errorCbs.push(cb); return { dispose() {} }; }),
    onExit: vi.fn((cb: (info: AgentEngineExit) => void) => { exitCbs.push(cb); return { dispose() {} }; }),
  })),
}));

vi.mock('../services/sessions/binary', () => ({
  findSystemClaudeBinary: vi.fn(() => '/usr/local/bin/claude'),
}));

import { createSessionsService } from '../services/sessions';
import type { RemoteControlStore } from '../services/sessions/remote-control';

const URL_1 = 'https://claude.ai/code/session_01abc';
const ENABLED = { session_url: URL_1, bridge_session_id: 'cse_01abc', bridge_epoch: 1, keeps_session_on_exit: false };
const projectPath = '/Users/test/proj';
let tmpConfig: string;

beforeEach(() => {
  messageCbs.length = 0;
  exitCbs.length = 0;
  errorCbs.length = 0;
  controlCalls.length = 0;
  controlOpts.length = 0;
  controlImpl.current = async (subtype, params) =>
    subtype === 'remote_control' && params?.enabled === true ? ENABLED : undefined;
  tmpConfig = fs.mkdtempSync(path.join(os.tmpdir(), 'omnifex-rc-'));
});
afterEach(() => { fs.rmSync(tmpConfig, { recursive: true, force: true }); });

function makeStore(over: Partial<RemoteControlStore> = {}): RemoteControlStore & { saved: Map<string, boolean>; prompts: Map<string, string[]> } {
  const saved = new Map<string, boolean>();
  const prompts = new Map<string, string[]>();
  return {
    saved,
    prompts,
    sessionChoice: (id) => saved.get(id) ?? null,
    saveSessionChoice: (id, enabled) => { saved.set(id, enabled); },
    remotePrompts: (id) => prompts.get(id) ?? [],
    saveRemotePrompt: (id, uuid) => { prompts.set(id, [...(prompts.get(id) ?? []), uuid]); },
    accountDefault: () => false,
    sessionTitle: async () => 'Fix the parser',
    ...over,
  };
}

function setup(store: RemoteControlStore | null = makeStore()) {
  const sent: { channel: string; payload: unknown }[] = [];
  const logged: { level: string; message: string }[] = [];
  const logging = { writeBatch: (entries: { level: string; message: string }[]) => { logged.push(...entries); } };
  const sessions = createSessionsService(
    (channel: string, ...args: unknown[]) => { sent.push({ channel, payload: args[0] }); },
    logging as never, null, null, null, null, null, null, null, null, null, null, null, null,
    store,
  );
  const announced = () => sent.filter((s) => s.channel === 'session-remote-control:t1').map((s) => s.payload);
  const start = (resumeSessionId?: string) =>
    sessions.start({ tabId: 't1', projectPath, configDir: tmpConfig, model: 'opus', permissionMode: 'default', resumeSessionId });
  return { sessions, sent, logged, announced, start };
}

const remoteCalls = () => controlCalls.filter((c) => c.subtype === 'remote_control');
const emit = (payload: Record<string, unknown>): void => {
  for (const cb of messageCbs) cb({ payload, receivedAt: '2026-12-13T00:00:00.000Z' } as AgentMessage);
};
const settle = () => new Promise((r) => setTimeout(r, 0));

const OFF = { wanted: false, status: 'off', sessionUrl: null, errorCode: null, error: null, notices: [] };
const stderr = (line: string): void => { for (const cb of errorCbs) cb(new Error(line)); };

describe('sessions — Remote Control', () => {
  it('is off for a tab the service does not know', () => {
    expect(setup().sessions.getRemoteControl('nope')).toEqual(OFF);
  });

  it('stays off, and asks the CLI nothing, when neither the session nor the account wants it', async () => {
    const { sessions, start } = setup();
    void start();
    await settle();
    expect(remoteCalls()).toEqual([]);
    expect(sessions.getRemoteControl('t1')).toEqual(OFF);
  });

  it('turns on after the spawn when the account default is on, named after the session title', async () => {
    const { sessions, start, announced } = setup(makeStore({ accountDefault: () => true }));
    void start('11111111-1111-4111-8111-111111111111');
    await settle();
    expect(remoteCalls()).toEqual([{ subtype: 'remote_control', params: { enabled: true, name: 'Fix the parser' } }]);
    expect(sessions.getRemoteControl('t1')).toEqual({ ...OFF, wanted: true, status: 'connecting', sessionUrl: URL_1 });

    emit({ type: 'system', subtype: 'bridge_state', state: 'connected', bridge_epoch: 1 });
    expect(sessions.getRemoteControl('t1').status).toBe('on');
    expect(announced().at(-1)).toEqual({ ...OFF, wanted: true, status: 'on', sessionUrl: URL_1 });
  });

  // A name pins the claude.ai title: the AI title OmniFex generates on the first prompt would never reach it.
  it('sends no name for an untitled session, so claude.ai follows the title OmniFex gives it', async () => {
    const titled = vi.fn(async () => null);
    const { start } = setup(makeStore({ accountDefault: () => true, sessionTitle: titled }));
    void start();
    await settle();
    expect(remoteCalls()[0].params).toEqual({ enabled: true });
  });

  it('turns on unnamed when the title cannot be read', async () => {
    const { start } = setup(makeStore({ accountDefault: () => true, sessionTitle: async () => { throw new Error('EACCES'); } }));
    void start('11111111-1111-4111-8111-111111111111');
    await settle();
    expect(remoteCalls()[0].params).toEqual({ enabled: true });
  });

  it('does not turn on when switched off while the title was being read', async () => {
    let release: (t: string | null) => void = () => {};
    const store = makeStore({
      accountDefault: () => true,
      sessionTitle: () => new Promise<string | null>((r) => { release = r; }),
    });
    const { sessions, start } = setup(store);
    void start('11111111-1111-4111-8111-111111111111');
    await settle();
    await sessions.setRemoteControl('t1', false);
    release('Fix the parser');
    await settle();
    expect(remoteCalls().filter((c) => c.params?.enabled === true)).toEqual([]);
    expect(sessions.getRemoteControl('t1')).toEqual(OFF);
  });

  it("lets the session's saved choice win over the account default, both ways", async () => {
    const off = makeStore({ accountDefault: () => true });
    off.saved.set('11111111-1111-4111-8111-111111111111', false);
    const a = setup(off);
    void a.start('11111111-1111-4111-8111-111111111111');
    await settle();
    expect(remoteCalls()).toEqual([]);

    const on = makeStore();
    on.saved.set('22222222-2222-4222-8222-222222222222', true);
    const b = setup(on);
    void b.start('22222222-2222-4222-8222-222222222222');
    await settle();
    expect(remoteCalls()).toHaveLength(1);
  });

  it('a connected frame that beats the reply still ends on', async () => {
    let release: (v: unknown) => void = () => {};
    controlImpl.current = (subtype) =>
      subtype === 'remote_control' ? new Promise((r) => { release = r; }) : Promise.resolve(undefined);
    const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    expect(sessions.getRemoteControl('t1').status).toBe('connecting');
    emit({ type: 'system', subtype: 'bridge_state', state: 'connected' });
    release(ENABLED);
    await settle();
    expect(sessions.getRemoteControl('t1')).toMatchObject({ status: 'on', sessionUrl: URL_1 });
  });

  it('toggling on saves the choice under the CLI session id and reports the link', async () => {
    const store = makeStore();
    const { sessions, start } = setup(store);
    void start();
    await settle();
    const state = await sessions.setRemoteControl('t1', true);
    expect(state).toEqual({ ...OFF, wanted: true, status: 'connecting', sessionUrl: URL_1 });
    expect(store.saved.get(sessions.getSessionId('t1') ?? '')).toBe(true);
  });

  it('toggling off sends a real false, drops the link and saves the choice', async () => {
    const store = makeStore({ accountDefault: () => true });
    const { sessions, start } = setup(store);
    void start();
    await settle();
    const state = await sessions.setRemoteControl('t1', false);
    expect(remoteCalls().at(-1)).toEqual({ subtype: 'remote_control', params: { enabled: false } });
    expect(state).toEqual(OFF);
    expect(store.saved.get(sessions.getSessionId('t1') ?? '')).toBe(false);
  });

  it('ignores bridge frames once it has been turned off', async () => {
    const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    await sessions.setRemoteControl('t1', false);
    emit({ type: 'system', subtype: 'bridge_state', state: 'connected' });
    expect(sessions.getRemoteControl('t1')).toEqual(OFF);
  });

  it('a refusal is state with the CLI code, never a throw', async () => {
    controlImpl.current = async (subtype) => {
      if (subtype === 'remote_control') throw new ControlRequestError('Remote Control is disabled', 'remote_control_policy_disabled');
      return undefined;
    };
    const { sessions, start } = setup();
    void start();
    await settle();
    const state = await sessions.setRemoteControl('t1', true);
    expect(state).toEqual({
      wanted: true,
      status: 'error',
      sessionUrl: null,
      errorCode: 'remote_control_policy_disabled',
      error: 'Remote Control is disabled',
      notices: [],
    });
  });

  it('a dropped bridge is an error that keeps the link; a reconnect clears it', async () => {
    const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    emit({ type: 'system', subtype: 'bridge_state', state: 'failed' });
    expect(sessions.getRemoteControl('t1')).toMatchObject({ status: 'error', sessionUrl: URL_1, errorCode: 'bridge_failed' });
    emit({ type: 'system', subtype: 'bridge_state', state: 'reconnecting' });
    expect(sessions.getRemoteControl('t1')).toMatchObject({ status: 'connecting', errorCode: null, error: null });
  });

  it('reports off for a session with no live engine to ask', async () => {
    const { sessions } = setup();
    expect(await sessions.setRemoteControl('nope', true)).toEqual(OFF);
  });

  it('announces a full off when the process exits', async () => {
    const { sessions, start, announced } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    for (const cb of exitCbs) cb({ code: 0, signal: null });
    expect(announced().at(-1)).toEqual(OFF);
    expect(sessions.getRemoteControl('t1')).toEqual(OFF);
  });

  it('announces off when the session is stopped', async () => {
    const { sessions, start, announced } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    sessions.stop('t1');
    expect(announced().at(-1)).toEqual(OFF);
  });

  it('an enable that fails because the process went away does not become an error', async () => {
    let fail: (e: Error) => void = () => {};
    controlImpl.current = (subtype) =>
      subtype === 'remote_control' ? new Promise((_r, rej) => { fail = rej; }) : Promise.resolve(undefined);
    const { start, announced } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    for (const cb of exitCbs) cb({ code: 0, signal: null });
    fail(new Error('control_request aborted: engine exited'));
    await settle();
    expect(announced().at(-1)).toEqual(OFF);
  });

  it("a replaced session's late refusal does not touch the new one, which announces its own state", async () => {
    let fail: (e: Error) => void = () => {};
    controlImpl.current = (subtype) =>
      subtype === 'remote_control' ? new Promise((_r, rej) => { fail = rej; }) : Promise.resolve(undefined);
    const { sessions, start, announced } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    const failFirst = fail;
    void start();
    expect(announced().some((s) => (s as { status: string }).status === 'off')).toBe(true);
    await settle();
    failFirst(new Error('gone'));
    await settle();
    expect(sessions.getRemoteControl('t1').status).toBe('connecting');
    expect((announced().at(-1) as { status: string }).status).toBe('connecting');
  });

  it('carries an explicit choice across a conversation reset to the new session id', async () => {
    const store = makeStore({ accountDefault: () => true });
    const { sessions, start } = setup(store);
    void start();
    await settle();
    await sessions.setRemoteControl('t1', false);
    emit({ type: 'conversation_reset', new_conversation_id: 'x' });
    emit({ type: 'system', subtype: 'status', session_id: '33333333-3333-4333-8333-333333333333' });
    expect(store.saved.get('33333333-3333-4333-8333-333333333333')).toBe(false);
  });

  it('a reset carries nothing when nobody chose', async () => {
    const store = makeStore({ accountDefault: () => true });
    const { start } = setup(store);
    void start();
    await settle();
    emit({ type: 'conversation_reset', new_conversation_id: 'x' });
    emit({ type: 'system', subtype: 'status', session_id: '33333333-3333-4333-8333-333333333333' });
    expect(store.saved.size).toBe(0);
  });

  it('gives the enable longer than the default control timeout', async () => {
    const { start } = setup(makeStore({ accountDefault: () => true }));
    void start();
    await settle();
    expect(controlOpts.at(-1)).toEqual({ timeoutMs: 30_000 });
  });

  it('works without a store: off by default, and a toggle still reaches the CLI', async () => {
    const { sessions, start } = setup(null);
    void start();
    await settle();
    expect(remoteCalls()).toEqual([]);
    expect((await sessions.setRemoteControl('t1', true)).status).toBe('connecting');
  });

  describe('the turn', () => {
    it('opens on a command the CLI started for claude.ai, and closes on its result', async () => {
      const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'queued' });
      expect(sessions.getTurn('t1').status).toBe('idle');
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'started' });
      expect(sessions.getTurn('t1').status).toBe('running');
      emit({ type: 'result', subtype: 'success', is_error: false, result: 'done' });
      expect(sessions.getTurn('t1').status).toBe('idle');
    });

    it('closes on a cancelled command that left the CLI idle', async () => {
      const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'started' });
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'cancelled', idle: true });
      expect(sessions.getTurn('t1').status).toBe('idle');
    });

    it('is not opened by the lifecycle while Remote Control is off', async () => {
      const { sessions, start } = setup();
      void start();
      await settle();
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'started' });
      expect(sessions.getTurn('t1').status).toBe('idle');
    });
  });

  describe('prompts typed on claude.ai', () => {
    it('records the command uuid, which is the prompt record uuid, and announces it', async () => {
      const store = makeStore({ accountDefault: () => true });
      const { sessions, sent, start } = setup(store);
      await start('s-remote');
      await settle();
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'queued' });
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'started' });
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'completed' });
      expect(store.prompts.get('s-remote')).toEqual(['u1']);
      expect(sent.filter((s) => s.channel === 'session-remote-prompt:t1').map((s) => s.payload)).toEqual([{ uuid: 'u1' }]);
      expect(sessions.getRemotePrompts('s-remote')).toEqual(['u1']);
    });

    it('records nothing while Remote Control is off', async () => {
      const store = makeStore();
      const { sent, start } = setup(store);
      await start('s-local');
      await settle();
      emit({ type: 'command_lifecycle', command_uuid: 'u1', state: 'started' });
      expect(store.prompts.size).toBe(0);
      expect(sent.some((s) => s.channel === 'session-remote-prompt:t1')).toBe(false);
    });

    it('lists none without a store', () => {
      expect(setup(null).sessions.getRemotePrompts('s1')).toEqual([]);
    });
  });

  describe('warnings the CLI prints about Remote Control', () => {
    const BRANCH = "[bridge] no session-anchored default-branch evidence — omitting requested branch 'main'. Run 'git remote set-head origin -a' in the repo.";

    it('puts the line in front of the person, word for word, and logs it as a warning, not an error', async () => {
      const { sessions, sent, logged, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      stderr(BRANCH);
      expect(sessions.getRemoteControl('t1').notices).toEqual([BRANCH]);
      expect(sent.some((s) => s.channel === 'agent-error:t1')).toBe(false);
      expect(logged.filter((e) => e.message.includes('default-branch'))).toEqual([
        expect.objectContaining({ level: 'warn' }),
      ]);
    });

    it('shows a repeated line once', async () => {
      const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      stderr(BRANCH);
      stderr(BRANCH);
      expect(sessions.getRemoteControl('t1').notices).toEqual([BRANCH]);
    });

    it('leaves any other stderr line an error', async () => {
      const { sessions, sent, logged, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      stderr('something broke');
      expect(sessions.getRemoteControl('t1').notices).toEqual([]);
      expect(sent.some((s) => s.channel === 'agent-error:t1' && s.payload === 'something broke')).toBe(true);
      expect(logged.at(-1)?.level).toBe('error');
    });

    it('clears the notices when the process exits', async () => {
      const { sessions, start } = setup(makeStore({ accountDefault: () => true }));
      void start();
      await settle();
      stderr(BRANCH);
      for (const cb of exitCbs) cb({ code: 0, signal: null });
      await settle();
      expect(sessions.getRemoteControl('t1').notices).toEqual([]);
    });
  });
});
