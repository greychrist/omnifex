// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { createDatabase } from '../services/database';
import { createRemoteControlStore } from '../services/sessions/remote-control-store';

function setup(defaults: Record<string, { remoteControl?: boolean } | undefined> = {}, titles: Record<string, string> = {}) {
  const db = createDatabase(':memory:');
  const store = createRemoteControlStore({
    getSetting: (k) => db.getSetting(k),
    saveSetting: (k, v) => { db.saveSetting(k, v); },
    sessionDefaults: (configDir) => defaults[configDir] ?? null,
    title: (tabId) => titles[tabId] ?? null,
  });
  return { db, store };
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

  it("names the session after the tab's title", () => {
    const { store } = setup({}, { t1: 'Fix the parser' });
    expect(store.sessionName('t1')).toBe('Fix the parser');
    expect(store.sessionName('t2')).toBeNull();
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
