import { execFile } from 'node:child_process';
import * as path from 'node:path';

import { gitBinary } from './git-binary';

// Pull-only, never on a timer: the watcher's pushed snapshot must not carry path lists.
// Patches are against HEAD, or the merge-base with `base`: plain `git diff` shows only unstaged changes, so all-staged edits look like none.

const DIFF_MAX_BUFFER = 16 * 1024 * 1024;

const DEFAULT_TIMEOUT_MS = 10_000;

const DEFAULT_CONTEXT_LINES = 3;

export interface ListChangedFilesOptions {
  base?: string;
  timeoutMs?: number;
}

export interface ReadFileDiffOptions {
  contextLines?: number;
  timeoutMs?: number;
  base?: string;
  origPath?: string;
}

export type ChangedFileStatus =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'untracked';

export type ChangedFileCounts = Record<ChangedFileStatus, number>;

export const emptyChangedFileCounts = (): ChangedFileCounts =>
  ({ modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0 });

export interface ChangedFile {
  path: string;
  status: ChangedFileStatus;
  staged: boolean;
  origPath?: string;
}

interface RunResult {
  stdout: string;
  error: string | null;
}

function run(args: string[], cwd: string, timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      gitBinary(),
      args,
      { cwd, maxBuffer: DIFF_MAX_BUFFER, windowsHide: true, timeout: timeoutMs },
      (err, stdout, stderr) => {
        if (err) {
          const killed = (err as NodeJS.ErrnoException & { killed?: boolean }).killed === true;
          const msg = killed
            ? `git timed out after ${timeoutMs}ms`
            : stderr?.toString().trim() || err.message || 'git failed';
          resolve({ stdout: stdout ? stdout.toString() : '', error: msg });
          return;
        }
        resolve({ stdout: stdout.toString(), error: null });
      },
    );
  });
}

function statusFor(xy: string): ChangedFileStatus {
  if (xy === '??') return 'untracked';
  if (xy.includes('D')) return 'deleted';
  if (xy.startsWith('R')) return 'renamed';
  if (xy.startsWith('A')) return 'added';
  return 'modified';
}

/** Rename/copy entries carry a second NUL field; skipping it mis-attributes every later file. */
export function parsePorcelainV1Z(buf: string): ChangedFile[] {
  const out: ChangedFile[] = [];
  const tokens = buf.split('\0');
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (!tok || tok.length < 4) { i++; continue; }
    const xy = tok.slice(0, 2);
    const filePath = tok.slice(3);
    if (xy === '!!') { i += 1; continue; }

    const isRenameOrCopy = xy.startsWith('R') || xy.startsWith('C');
    const origPath = isRenameOrCopy ? tokens[i + 1] : undefined;

    const entry: ChangedFile = {
      path: filePath,
      status: statusFor(xy),
      staged: xy !== '??' && !xy.startsWith(' '),
    };
    if (origPath) entry.origPath = origPath;
    out.push(entry);

    i += isRenameOrCopy ? 2 : 1;
  }
  return out;
}

export function countByStatus(files: ChangedFile[]): ChangedFileCounts {
  const counts = emptyChangedFileCounts();
  for (const f of files) counts[f.status]++;
  return counts;
}

function nameStatusFor(code: string): ChangedFileStatus {
  switch (code[0]) {
    case 'A': return 'added';
    case 'D': return 'deleted';
    case 'R': return 'renamed';
    default: return 'modified';
  }
}

export function parseNameStatusZ(buf: string): ChangedFile[] {
  const out: ChangedFile[] = [];
  const tokens = buf.split('\0');
  let i = 0;
  while (i < tokens.length) {
    const code = tokens[i];
    if (!code) { i++; continue; }
    const twoPaths = code.startsWith('R') || code.startsWith('C');
    if (twoPaths) {
      const origPath = tokens[i + 1];
      const filePath = tokens[i + 2];
      if (filePath) {
        out.push({ path: filePath, status: nameStatusFor(code), staged: false, origPath });
      }
      i += 3;
      continue;
    }
    const filePath = tokens[i + 1];
    if (filePath) out.push({ path: filePath, status: nameStatusFor(code), staged: false });
    i += 2;
  }
  return out;
}

async function resolveMergeBase(
  projectPath: string,
  base: string,
  timeoutMs: number,
): Promise<string | null> {
  if (!base || base.startsWith('-')) return null;
  const verified = await run(
    ['rev-parse', '--verify', '--quiet', '--end-of-options', `${base}^{commit}`],
    projectPath,
    timeoutMs,
  );
  const baseSha = verified.stdout.trim();
  if (verified.error || !baseSha) return null;
  const mergeBase = await run(['merge-base', baseSha, 'HEAD'], projectPath, timeoutMs);
  const sha = mergeBase.stdout.trim();
  return mergeBase.error || !sha ? null : sha;
}

async function listUntracked(projectPath: string, timeoutMs: number): Promise<ChangedFile[] | null> {
  const { stdout, error } = await run(
    ['ls-files', '--others', '--exclude-standard', '-z'],
    projectPath,
    timeoutMs,
  );
  if (error) return null;
  return stdout
    .split('\0')
    .filter((p) => p.length > 0)
    .map((p) => ({ path: p, status: 'untracked' as const, staged: false }));
}

async function listChangedSinceBase(
  projectPath: string,
  base: string,
  timeoutMs: number,
): Promise<ChangedFile[]> {
  const mergeBase = await resolveMergeBase(projectPath, base, timeoutMs);
  if (!mergeBase) return [];
  const tracked = await run(
    ['diff', '--name-status', '-z', '-M', '--ignore-submodules=dirty', mergeBase],
    projectPath,
    timeoutMs,
  );
  if (tracked.error) return [];
  const untracked = await listUntracked(projectPath, timeoutMs);
  if (!untracked) return [];
  return [...parseNameStatusZ(tracked.stdout), ...untracked];
}

export async function listChangedFiles(
  projectPath: string,
  opts: ListChangedFilesOptions = {},
): Promise<ChangedFile[]> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (opts.base !== undefined) return listChangedSinceBase(projectPath, opts.base, timeoutMs);
  const { stdout, error } = await run(
    // Without -uall git collapses an untracked directory to one `dir/` entry, which the
    // tree draws as a file and which has no diff to show.
    ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=dirty'],
    projectPath,
    timeoutMs,
  );
  if (error) return [];
  return parsePorcelainV1Z(stdout);
}

/** `filePath` comes from the renderer: refuse anything that escapes the project. */
function resolveInside(projectPath: string, filePath: string): string {
  const root = path.resolve(projectPath);
  const resolved = path.resolve(root, filePath);
  const rel = path.relative(root, resolved);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Refusing to diff a path outside the project: ${filePath}`);
  }
  return rel;
}

async function isUntracked(
  projectPath: string,
  relPath: string,
  timeoutMs: number,
): Promise<boolean> {
  const { stdout, error } = await run(
    ['ls-files', '--others', '--exclude-standard', '-z', '--', relPath],
    projectPath,
    timeoutMs,
  );
  if (error) return false;
  return stdout.split('\0').some((p) => p === relPath);
}

export async function readFileDiff(
  projectPath: string,
  filePath: string,
  opts: ReadFileDiffOptions = {},
): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const context = Math.max(0, Math.trunc(opts.contextLines ?? DEFAULT_CONTEXT_LINES));
  const relPath = resolveInside(projectPath, filePath);
  const origRel = opts.origPath ? resolveInside(projectPath, opts.origPath) : undefined;

  let against = 'HEAD';
  if (opts.base !== undefined) {
    const mergeBase = await resolveMergeBase(projectPath, opts.base, timeoutMs);
    if (!mergeBase) return '';
    against = mergeBase;
  }

  const paths = origRel && origRel !== relPath ? [origRel, relPath] : [relPath];
  const tracked = await run(
    ['diff', '-M', against, `-U${context}`, '--', ...paths],
    projectPath,
    timeoutMs,
  );
  if (tracked.stdout.length > 0) return tracked.stdout;

  // `--no-index` exits 1 when the files differ, which is success here.
  if (await isUntracked(projectPath, relPath, timeoutMs)) {
    const untracked = await run(
      ['diff', '--no-index', `-U${context}`, '--', '/dev/null', relPath],
      projectPath,
      timeoutMs,
    );
    return untracked.stdout;
  }

  return '';
}

async function branchExists(projectPath: string, name: string, timeoutMs: number): Promise<boolean> {
  const { error } = await run(
    ['rev-parse', '--verify', '--quiet', `refs/heads/${name}`],
    projectPath,
    timeoutMs,
  );
  return error === null;
}

export async function defaultBaseBranch(
  projectPath: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<string | null> {
  const remoteHead = await run(
    ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'],
    projectPath,
    timeoutMs,
  );
  const remote = remoteHead.stdout.trim();
  if (!remoteHead.error && remote) return remote.replace(/^origin\//, '');
  for (const name of ['main', 'master']) {
    if (await branchExists(projectPath, name, timeoutMs)) return name;
  }
  return null;
}
