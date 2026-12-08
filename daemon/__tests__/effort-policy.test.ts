import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readEffortPolicy } from '../services/effort-policy';

describe('readEffortPolicy', () => {
  let dir: string;
  let configDir: string;
  let managed: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'effort-policy-'));
    configDir = path.join(dir, 'config');
    fs.mkdirSync(configDir);
    managed = path.join(dir, 'managed-settings.json');
  });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

  const write = (file: string, body: unknown) => { fs.writeFileSync(file, JSON.stringify(body)); };

  it('is empty when no settings file names a level', async () => {
    write(path.join(configDir, 'settings.json'), { effortLevel: 'high' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: null, max: null });
  });

  it('reads a lock from the organization’s remote settings', async () => {
    write(path.join(configDir, 'remote-settings.json'), { lockedEffortLevel: 'medium' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: 'medium', max: null });
  });

  it('reads a lock from the machine’s managed settings file', async () => {
    write(managed, { lockedEffortLevel: 'xhigh' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: 'xhigh', max: null });
  });

  it('ignores a lock in the user’s own settings, which the CLI only honors when managed', async () => {
    write(path.join(configDir, 'settings.json'), { lockedEffortLevel: 'low' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: null, max: null });
  });

  it('takes the lowest cap across every settings file', async () => {
    write(path.join(configDir, 'settings.json'), { maxEffortLevel: 'xhigh' });
    write(path.join(configDir, 'remote-settings.json'), { maxEffortLevel: 'medium' });
    write(managed, { maxEffortLevel: 'high' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: null, max: 'medium' });
  });

  it('treats a cap of max as no cap', async () => {
    write(path.join(configDir, 'settings.json'), { maxEffortLevel: 'max' });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: null, max: null });
  });

  it('skips unreadable files and unknown values', async () => {
    fs.writeFileSync(path.join(configDir, 'remote-settings.json'), '{not json');
    write(managed, { lockedEffortLevel: 'ultra', maxEffortLevel: 7 });
    expect(await readEffortPolicy(configDir, managed)).toEqual({ locked: null, max: null });
  });
});
