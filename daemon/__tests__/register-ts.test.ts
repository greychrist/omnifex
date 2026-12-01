import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const REGISTER = path.resolve(__dirname, '../../scripts/lib/register-ts.mjs');

const dirs: string[] = [];

function project(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'register-ts-'));
  dirs.push(dir);
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
  return dir;
}

function run(entry: string) {
  return spawnSync(process.execPath, ['--import', REGISTER, entry], { encoding: 'utf8' });
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('register-ts loader hooks', () => {
  it('runs an ES-module .ts entry with an extensionless import and prints no warnings', () => {
    const dir = project({
      'dep.ts': 'export const answer: number = 42;\n',
      'entry.ts': "import { answer } from './dep';\nconsole.log(`answer=${answer}`);\n",
    });

    const result = run(path.join(dir, 'entry.ts'));

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('answer=42');
    expect(result.stderr).not.toMatch(
      /DEP0205|module\.register|MODULE_TYPELESS_PACKAGE_JSON|Reparsing as ES module/,
    );
  });

  it('resolves a directory import to its index.ts', () => {
    const dir = project({ 'entry.ts': "import { v } from './lib';\nconsole.log(`v=${v}`);\n" });
    fs.mkdirSync(path.join(dir, 'lib'));
    fs.writeFileSync(path.join(dir, 'lib', 'index.ts'), 'export const v = 3;\n');

    const result = run(path.join(dir, 'entry.ts'));

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('v=3');
  });

  it('still lets an explicit .ts specifier resolve', () => {
    const dir = project({
      'dep.ts': 'export default 7;\n',
      'entry.ts': "import seven from './dep.ts';\nconsole.log(`seven=${seven}`);\n",
    });

    const result = run(path.join(dir, 'entry.ts'));

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('seven=7');
  });
});
