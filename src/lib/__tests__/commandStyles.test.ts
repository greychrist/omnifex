import { describe, it, expect } from 'vitest';
import { commandStyleFor, normalizeCommandName } from '@/lib/commandStyles';
import { createDefaultConfig, mergeConfig, parseConfig, serializeConfig } from '@/lib/messageRenderingConfig';
import { slashCommandLine } from '@/lib/modernLines';

const BASE = { icon: 'Sparkles', accentColor: '#60a5fa' } as const;

describe('normalizeCommandName', () => {
  it.each([
    ['/mac-health', 'mac-health'],
    ['  mac-health ', 'mac-health'],
    ['Mac health', 'mac-health'],
    ['/superpowers:writing-plans', 'superpowers:writing-plans'],
  ])('reads %j as %j', (typed, name) => { expect(normalizeCommandName(typed)).toBe(name); });

  it.each(['', '/', '/Users/me/file', '9lives', 'a?b'])('refuses %j', (typed) => {
    expect(normalizeCommandName(typed)).toBeNull();
  });
});

describe('commandStyleFor', () => {
  const list = [{ name: 'writing-plans', color: '#111111' }, { name: 'superpowers:writing-plans', color: '#222222' }, { name: 'grill-me' }];

  it('prefers the full plugin name over the short one', () => {
    expect(commandStyleFor('/superpowers:writing-plans', list)?.color).toBe('#222222');
    expect(commandStyleFor('/other:writing-plans', list)?.color).toBe('#111111');
  });

  it('ignores case, and finds nothing for an unlisted command', () => {
    expect(commandStyleFor('/Grill-Me', list)?.name).toBe('grill-me');
    expect(commandStyleFor('/commit', list)).toBeUndefined();
  });
});

describe('slashCommandLine with chosen styles', () => {
  it('draws the chosen icon and color', () => {
    const line = slashCommandLine({ name: '/mac-health' }, BASE, [{ name: 'mac-health', icon: 'HeartPulse', color: '#22c55e' }]);
    expect(line).toMatchObject({ icon: 'HeartPulse', title: 'Mac health', accent: { kind: 'css', color: '#22c55e' } });
  });

  it('keeps the built-in value for whichever of the two is not chosen', () => {
    expect(slashCommandLine({ name: '/commit' }, BASE, [{ name: 'commit', color: '#22c55e' }]).icon).toBe('GitCommitHorizontal');
    expect(slashCommandLine({ name: '/commit' }, BASE, [{ name: 'commit', icon: 'Star' }]).accent).toEqual({ kind: 'css', color: '#60a5fa' });
  });

  it('never restyles /model or /effort, whose color says what was chosen', () => {
    const chosen = [{ name: 'model', icon: 'Star', color: '#22c55e' }, { name: 'effort', color: '#22c55e' }] as const;
    expect(slashCommandLine({ name: '/model', args: 'opus' }, BASE, chosen)).toMatchObject({ icon: 'Cpu', accent: { kind: 'model', model: 'opus' } });
    expect(slashCommandLine({ name: '/effort', args: 'high' }, BASE, chosen).accent).toEqual({ kind: 'css', color: 'var(--color-yellow-600)' });
  });
});

describe('saved command styles', () => {
  it('starts empty and survives a save', () => {
    const cfg = createDefaultConfig();
    expect(cfg.modern.commands).toEqual([]);
    cfg.modern.commands = [{ name: 'mac-health', icon: 'HeartPulse', color: '#22c55e' }, { name: 'commit' }];
    expect(parseConfig(serializeConfig(cfg)).modern.commands).toEqual(cfg.modern.commands);
    expect(createDefaultConfig().modern.commands).toEqual([]);
  });

  it('drops bad names, repeats, unknown icons and colors that are not hex', () => {
    const saved = [
      { name: '/Mac-Health', icon: 'Nope', color: 'teal' },
      { name: 'mac-health', icon: 'Star' },
      { name: 'model', color: '#22c55e' }, { name: 'a/b' }, { icon: 'Star' }, 'commit', null,
    ];
    expect(mergeConfig({ version: 6, modern: { commands: saved } }).modern.commands).toEqual([{ name: 'mac-health' }]);
    expect(mergeConfig({ version: 6, modern: { commands: 'x' } }).modern.commands).toEqual([]);
  });
});
