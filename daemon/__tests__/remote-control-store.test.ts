// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase } from '../services/database';
import { encodeProjectId } from '../services/project-paths';
import { createRemoteControlStore, transcriptTitleReader } from '../services/sessions/remote-control-store';

function setup(defaults: Record<string, { remoteControl?: boolean } | undefined> = {}) {
  const db = createDatabase(':memory:');
  const store = createRemoteControlStore({
    getSetting: (k) => db.getSetting(k),
    saveSetting: (k, v) => { db.saveSetting(k, v); },
    sessionDefaults: (configDir) => defaults[configDir] ?? null,
    title: transcriptTitleReader(),
  });
  return { db, store };
}

const tmpDirs: string[] = [];
afterEach(() => {
  for (const dir of tmpDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const projectPath = '/Users/test/proj';
const sessionId = '11111111-1111-4111-8111-111111111111';

function writeTranscript(records: Record<string, unknown>[], folder = encodeProjectId(projectPath)): string {
  const configDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnifex-rc-title-'));
  tmpDirs.push(configDir);
  const dir = path.join(configDir, 'projects', folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${sessionId}.jsonl`), records.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return configDir;
}

describe('remote control store', () => {
  it('has no choice for a session nobody toggled', () => {
    expect(setup().store.sessionChoice('s1')).toBeNull();
  });

  it('remembers a choice per CLI session, on or off', () => {
    const { store } = setup();
    store.saveSessionChoice('s1', true);
    store.saveSessionChoice('s2', false);
    expect(store.sessionChoice('s1')).toBe(true);
    expect(store.sessionChoice('s2')).toBe(false);
    store.saveSessionChoice('s1', false);
    expect(store.sessionChoice('s1')).toBe(false);
  });

  it("reads the account default from the account's session defaults, off when unset", () => {
    const { store } = setup({ '/a': { remoteControl: true }, '/b': {}, '/c': { remoteControl: false } });
    expect(store.accountDefault('/a')).toBe(true);
    expect(store.accountDefault('/b')).toBe(false);
    expect(store.accountDefault('/c')).toBe(false);
    expect(store.accountDefault('/unknown')).toBe(false);
  });

  it("titles the session with the transcript's AI title", async () => {
    const configDir = writeTranscript([
      { type: 'user', message: { role: 'user', content: 'hi' } },
      { type: 'ai-title', aiTitle: 'Fix the parser', sessionId },
    ]);
    expect(await setup().store.sessionTitle({ sessionId, configDir, projectPath })).toBe('Fix the parser');
  });

  it('lets a rename outrank a later AI title, as OmniFex shows it', async () => {
    const configDir = writeTranscript([
      { type: 'custom-title', customTitle: 'Parser rewrite', sessionId },
      { type: 'ai-title', aiTitle: 'Fix the parser', sessionId },
    ]);
    expect(await setup().store.sessionTitle({ sessionId, configDir, projectPath })).toBe('Parser rewrite');
  });

  it('finds a transcript that moved to another project folder', async () => {
    const configDir = writeTranscript([{ type: 'ai-title', aiTitle: 'Worktree work', sessionId }], '-elsewhere');
    expect(await setup().store.sessionTitle({ sessionId, configDir, projectPath })).toBe('Worktree work');
  });

  it('has no title for an untitled or unwritten session', async () => {
    const configDir = writeTranscript([{ type: 'user', message: { role: 'user', content: 'hi' } }]);
    const { store } = setup();
    expect(await store.sessionTitle({ sessionId, configDir, projectPath })).toBeNull();
    expect(await store.sessionTitle({ sessionId: '22222222-2222-4222-8222-222222222222', configDir, projectPath })).toBeNull();
  });

  it('remembers which prompts of a session came from claude.ai, once each', () => {
    const { store } = setup();
    expect(store.remotePrompts('s1')).toEqual([]);
    store.saveRemotePrompt('s1', 'u1');
    store.saveRemotePrompt('s1', 'u2');
    store.saveRemotePrompt('s1', 'u1');
    expect(store.remotePrompts('s1')).toEqual(['u1', 'u2']);
    expect(store.remotePrompts('s2')).toEqual([]);
  });

  it('reads a corrupt remote-prompt list as empty', () => {
    const { db, store } = setup();
    db.saveSetting('remote_control.prompts.s1', 'not json');
    expect(store.remotePrompts('s1')).toEqual([]);
    store.saveRemotePrompt('s1', 'u1');
    expect(store.remotePrompts('s1')).toEqual(['u1']);
  });
});
