import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { validateCliPath } from '../services/cli-path-validator';

const made: string[] = [];
function tmp(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cli-validate-'));
  made.push(dir);
  return dir;
}
afterAll(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

describe('validateCliPath', () => {
  it('returns ok for null/empty input', () => {
    expect(validateCliPath(null)).toEqual({ ok: true });
    expect(validateCliPath('')).toEqual({ ok: true });
    expect(validateCliPath(undefined)).toEqual({ ok: true });
  });

  it('rejects a non-existent path', () => {
    const r = validateCliPath('/definitely/does/not/exist/claude');
    expect(r.ok).toBe(false);
  });

  it('rejects a directory', () => {
    const dir = tmp();
    const r = validateCliPath(dir);
    expect(r.ok).toBe(false);
  });

  it('rejects a non-executable regular file', () => {
    const dir = tmp();
    const p = path.join(dir, 'notexec');
    writeFileSync(p, '#!/bin/sh\necho hi\n');
    chmodSync(p, 0o644);
    const r = validateCliPath(p);
    expect(r.ok).toBe(false);
  });

  it('accepts an executable file', () => {
    const dir = tmp();
    const p = path.join(dir, 'iscool');
    writeFileSync(p, '#!/bin/sh\necho hi\n');
    chmodSync(p, 0o755);
    const r = validateCliPath(p);
    expect(r.ok).toBe(true);
  });
});
