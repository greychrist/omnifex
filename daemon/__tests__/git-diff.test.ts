import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import { defaultBaseBranch, listChangedFiles, parseNameStatusZ, readFileDiff } from '../services/git-diff';

// Real git, not a mocked execFile: the service must agree with git's porcelain.

function git(dir: string, args: string): void {
  execSync(`git ${args}`, { cwd: dir, stdio: 'pipe' });
}

function initRepo(dir: string): void {
  git(dir, 'init -q -b main');
  git(dir, 'config user.email t@t');
  git(dir, 'config user.name t');
  git(dir, 'config commit.gpgsign false');
}

function commitAll(dir: string, msg: string): void {
  git(dir, 'add -A');
  git(dir, `commit -q -m ${msg}`);
}

describe('listChangedFiles', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'omnifex-git-diff-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns [] for a directory that is not a git repo', async () => {
    expect(await listChangedFiles(dir)).toEqual([]);
  });

  it('returns [] for a clean repo', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    expect(await listChangedFiles(dir)).toEqual([]);
  });

  it('reports an unstaged edit as modified and not staged', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'a.txt'), 'two\n');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'a.txt', status: 'modified', staged: false },
    ]);
  });

  it('reports a staged edit as staged', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'a.txt'), 'two\n');
    git(dir, 'add a.txt');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'a.txt', status: 'modified', staged: true },
    ]);
  });

  it('reports an untracked file', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'new.txt'), 'fresh\n');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'new.txt', status: 'untracked', staged: false },
    ]);
  });

  it('lists the files inside an untracked directory, never the directory itself', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    mkdirSync(join(dir, 'images', 'nested'), { recursive: true });
    writeFileSync(join(dir, 'images', 'one.png'), 'x');
    writeFileSync(join(dir, 'images', 'nested', 'two.png'), 'y');

    const files = await listChangedFiles(dir);
    expect(files.map((f) => f.path).sort()).toEqual(['images/nested/two.png', 'images/one.png']);
    expect(files.every((f) => f.status === 'untracked')).toBe(true);
  });

  it('reports a staged new file as added, not untracked', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'new.txt'), 'fresh\n');
    git(dir, 'add new.txt');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'new.txt', status: 'added', staged: true },
    ]);
  });

  it('reports a deleted file', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    rmSync(join(dir, 'a.txt'));

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'a.txt', status: 'deleted', staged: false },
    ]);
  });

  it('carries the original path on a rename so the list can show both', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\ntwo\nthree\nfour\n');
    commitAll(dir, 'initial');
    git(dir, 'mv a.txt b.txt');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'b.txt', status: 'renamed', staged: true, origPath: 'a.txt' },
    ]);
  });

  it('does not let a rename entry shift the paths of later files', async () => {
    // A -z rename entry carries a second NUL-delimited field.
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\ntwo\nthree\nfour\n');
    writeFileSync(join(dir, 'z.txt'), 'zed\n');
    commitAll(dir, 'initial');
    git(dir, 'mv a.txt b.txt');
    writeFileSync(join(dir, 'z.txt'), 'zed changed\n');

    const files = await listChangedFiles(dir);
    expect(files.map((f) => f.path).sort()).toEqual(['b.txt', 'z.txt']);
    expect(files.find((f) => f.path === 'z.txt')?.status).toBe('modified');
  });

  it('returns repo-relative paths for files in subdirectories', async () => {
    initRepo(dir);
    mkdirSync(join(dir, 'src', 'deep'), { recursive: true });
    writeFileSync(join(dir, 'src', 'deep', 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'src', 'deep', 'a.txt'), 'two\n');

    expect(await listChangedFiles(dir)).toEqual([
      { path: 'src/deep/a.txt', status: 'modified', staged: false },
    ]);
  });

  it('lists a file that is staged AND has further unstaged edits once', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'a.txt'), 'two\n');
    git(dir, 'add a.txt');
    writeFileSync(join(dir, 'a.txt'), 'three\n');

    const files = await listChangedFiles(dir);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe('a.txt');
    expect(files[0].staged).toBe(true);
  });
});

describe('readFileDiff', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'omnifex-git-diff-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns a unified patch for an unstaged edit', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'a.txt'), 'two\n');

    const patch = await readFileDiff(dir, 'a.txt');
    expect(patch).toContain('--- a/a.txt');
    expect(patch).toContain('+++ b/a.txt');
    expect(patch).toContain('-one');
    expect(patch).toContain('+two');
  });

  it('includes STAGED changes, which a plain `git diff` would omit', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'a.txt'), 'two\n');
    git(dir, 'add a.txt');

    const patch = await readFileDiff(dir, 'a.txt');
    expect(patch).toContain('-one');
    expect(patch).toContain('+two');
  });

  it('renders an untracked file as an all-additions patch', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'new.txt'), 'alpha\nbeta\n');

    const patch = await readFileDiff(dir, 'new.txt');
    expect(patch).toContain('+alpha');
    expect(patch).toContain('+beta');
    expect(patch).toContain('new.txt');
    expect(patch).not.toContain('-alpha');
  });

  it('renders a deleted file as an all-removals patch', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'gone\n');
    commitAll(dir, 'initial');
    rmSync(join(dir, 'a.txt'));

    const patch = await readFileDiff(dir, 'a.txt');
    expect(patch).toContain('-gone');
  });

  it('returns an empty string for a path with no changes', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');

    expect(await readFileDiff(dir, 'a.txt')).toBe('');
  });

  it('returns an empty string rather than throwing outside a repo', async () => {
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    expect(await readFileDiff(dir, 'a.txt')).toBe('');
  });

  it('refuses a path that escapes the project directory', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');

    await expect(readFileDiff(dir, '../escape.txt')).rejects.toThrow(/outside/i);
  });

  it('refuses an absolute path', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');

    await expect(readFileDiff(dir, '/etc/passwd')).rejects.toThrow(/outside/i);
  });

  it('defaults to three lines of context, as git does', async () => {
    initRepo(dir);
    const lines = Array.from({ length: 40 }, (_, i) => `line${i + 1}`);
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');
    commitAll(dir, 'initial');
    lines[19] = 'CHANGED';
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');

    // git puts a section heading after the `@@` marker.
    const body = (await readFileDiff(dir, 'a.txt'))
      .split('\n')
      .filter((l) => /^[ +-]/.test(l) && !l.startsWith('--- ') && !l.startsWith('+++ '))
      .map((l) => l.slice(1));

    expect(body).toContain('line17');
    expect(body).not.toContain('line16');
    expect(body).toContain('line23');
    expect(body).not.toContain('line24');
  });

  it('widens the context when asked, for the expand affordance', async () => {
    initRepo(dir);
    const lines = Array.from({ length: 40 }, (_, i) => `line${i + 1}`);
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');
    commitAll(dir, 'initial');
    lines[19] = 'CHANGED';
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');

    const patch = await readFileDiff(dir, 'a.txt', { contextLines: 15 });
    expect(patch).toContain('line5');
    expect(patch).toContain('line35');
  });

  it('returns the whole file at a very large context', async () => {
    initRepo(dir);
    const lines = Array.from({ length: 40 }, (_, i) => `line${i + 1}`);
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');
    commitAll(dir, 'initial');
    lines[19] = 'CHANGED';
    writeFileSync(join(dir, 'a.txt'), lines.join('\n') + '\n');

    const patch = await readFileDiff(dir, 'a.txt', { contextLines: 100000 });
    expect(patch).toContain('line1\n');
    expect(patch).toContain('line40');
  });

  it('honours contextLines for an untracked file too', async () => {
    initRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, 'new.txt'), 'alpha\nbeta\n');

    const patch = await readFileDiff(dir, 'new.txt', { contextLines: 50 });
    expect(patch).toContain('+alpha');
    expect(patch).toContain('+beta');
  });

  it('diffs a file whose name begins with a dash', async () => {
    // Without a `--` separator git parses `-x.txt` as a flag.
    initRepo(dir);
    writeFileSync(join(dir, '-x.txt'), 'one\n');
    commitAll(dir, 'initial');
    writeFileSync(join(dir, '-x.txt'), 'two\n');

    const patch = await readFileDiff(dir, '-x.txt');
    expect(patch).toContain('-one');
    expect(patch).toContain('+two');
  });
});

describe('parseNameStatusZ', () => {
  it('maps A/M/D onto the changed-file statuses, never staged', () => {
    expect(parseNameStatusZ('A\0new.txt\0M\0a.txt\0D\0gone.txt\0')).toEqual([
      { path: 'new.txt', status: 'added', staged: false },
      { path: 'a.txt', status: 'modified', staged: false },
      { path: 'gone.txt', status: 'deleted', staged: false },
    ]);
  });

  it('reads both paths of a scored rename without shifting later entries', () => {
    expect(parseNameStatusZ('R087\0old.txt\0new.txt\0M\0z.txt\0')).toEqual([
      { path: 'new.txt', status: 'renamed', staged: false, origPath: 'old.txt' },
      { path: 'z.txt', status: 'modified', staged: false },
    ]);
  });

  it('treats a type change as modified', () => {
    expect(parseNameStatusZ('T\0link\0')).toEqual([
      { path: 'link', status: 'modified', staged: false },
    ]);
  });

  it('returns [] for empty output', () => {
    expect(parseNameStatusZ('')).toEqual([]);
  });
});

function branchRepo(dir: string): void {
  initRepo(dir);
  writeFileSync(join(dir, 'a.txt'), 'one\ntwo\nthree\nfour\n');
  writeFileSync(join(dir, 'keep.txt'), 'keep\n');
  commitAll(dir, 'initial');
  git(dir, 'checkout -q -b feat');
}

describe('listChangedFiles against a base branch', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'omnifex-git-diff-base-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('shows committed and uncommitted changes since the branch diverged as one list', async () => {
    branchRepo(dir);
    writeFileSync(join(dir, 'committed.txt'), 'c\n');
    commitAll(dir, 'feature');
    writeFileSync(join(dir, 'keep.txt'), 'edited\n');
    writeFileSync(join(dir, 'loose.txt'), 'u\n');

    const files = await listChangedFiles(dir, { base: 'main' });
    expect(files).toEqual([
      { path: 'committed.txt', status: 'added', staged: false },
      { path: 'keep.txt', status: 'modified', staged: false },
      { path: 'loose.txt', status: 'untracked', staged: false },
    ]);
  });

  it('ignores commits the base gained after the branch diverged', async () => {
    branchRepo(dir);
    git(dir, 'checkout -q main');
    writeFileSync(join(dir, 'main-only.txt'), 'm\n');
    commitAll(dir, 'main');
    git(dir, 'checkout -q feat');

    expect(await listChangedFiles(dir, { base: 'main' })).toEqual([]);
  });

  it('reports a committed rename with both paths', async () => {
    branchRepo(dir);
    git(dir, 'mv a.txt b.txt');
    commitAll(dir, 'rename');

    expect(await listChangedFiles(dir, { base: 'main' })).toEqual([
      { path: 'b.txt', status: 'renamed', staged: false, origPath: 'a.txt' },
    ]);
  });

  it('returns [] for a base that does not exist', async () => {
    branchRepo(dir);
    expect(await listChangedFiles(dir, { base: 'nope' })).toEqual([]);
  });

  it('refuses a base that would parse as an option', async () => {
    branchRepo(dir);
    writeFileSync(join(dir, 'keep.txt'), 'edited\n');
    expect(await listChangedFiles(dir, { base: '--output=/tmp/x' })).toEqual([]);
  });
});

describe('readFileDiff against a base branch', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'omnifex-git-diff-base-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('includes committed and uncommitted edits to one file', async () => {
    branchRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'ONE\ntwo\nthree\nfour\n');
    commitAll(dir, 'feature');
    writeFileSync(join(dir, 'a.txt'), 'ONE\ntwo\nthree\nFOUR\n');

    const patch = await readFileDiff(dir, 'a.txt', { base: 'main' });
    expect(patch).toContain('-one');
    expect(patch).toContain('+ONE');
    expect(patch).toContain('-four');
    expect(patch).toContain('+FOUR');
  });

  it('diffs a renamed file against its original path', async () => {
    branchRepo(dir);
    git(dir, 'mv a.txt b.txt');
    writeFileSync(join(dir, 'b.txt'), 'one\ntwo\nthree\nFOUR\n');
    commitAll(dir, 'rename');

    const patch = await readFileDiff(dir, 'b.txt', { base: 'main', origPath: 'a.txt' });
    expect(patch).toContain('rename from a.txt');
    expect(patch).toContain('-four');
    expect(patch).toContain('+FOUR');
    expect(patch).not.toContain('-one');
  });

  it('still renders an untracked file as all additions', async () => {
    branchRepo(dir);
    writeFileSync(join(dir, 'new.txt'), 'fresh\n');

    expect(await readFileDiff(dir, 'new.txt', { base: 'main' })).toContain('+fresh');
  });

  it('returns an empty string for an invalid base', async () => {
    branchRepo(dir);
    writeFileSync(join(dir, 'a.txt'), 'changed\n');
    expect(await readFileDiff(dir, 'a.txt', { base: '-p' })).toBe('');
    expect(await readFileDiff(dir, 'a.txt', { base: 'nope' })).toBe('');
  });

  it('refuses an origPath outside the project', async () => {
    branchRepo(dir);
    await expect(
      readFileDiff(dir, 'a.txt', { base: 'main', origPath: '../x' }),
    ).rejects.toThrow(/outside/i);
  });
});

describe('defaultBaseBranch', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'omnifex-git-diff-base-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns null outside a repo', async () => {
    expect(await defaultBaseBranch(dir)).toBeNull();
  });

  it('prefers the remote HEAD branch', async () => {
    branchRepo(dir);
    git(dir, 'branch develop');
    git(dir, 'update-ref refs/remotes/origin/develop develop');
    git(dir, 'symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/develop');
    expect(await defaultBaseBranch(dir)).toBe('develop');
  });

  it('falls back to main', async () => {
    branchRepo(dir);
    expect(await defaultBaseBranch(dir)).toBe('main');
  });

  it('falls back to master when there is no main', async () => {
    initRepo(dir);
    git(dir, 'checkout -q -b master');
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    expect(await defaultBaseBranch(dir)).toBe('master');
  });

  it('returns null when neither main nor master exists', async () => {
    initRepo(dir);
    git(dir, 'checkout -q -b trunk');
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    commitAll(dir, 'initial');
    expect(await defaultBaseBranch(dir)).toBeNull();
  });
});
