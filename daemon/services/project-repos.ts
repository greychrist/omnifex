import type { Database } from './database';
import {
  clampScanDepth,
  DEFAULT_SCAN_DEPTH,
  isRepoDir,
  repoIdentity,
  type DiscoveryResult,
} from './git-repos';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface ProjectRepo {
  path: string;
  name: string;
  watched: boolean;
  missing: boolean;
  external: boolean;
}

export interface ProjectRepos {
  scanDepth: number;
  rootIsRepo: boolean;
  rootPath: string;
  repos: ProjectRepo[];
  truncated: boolean;
}

export interface WatchedRepo {
  path: string;
  name: string;
}

export interface ProjectReposService {
  get(projectPath: string): Promise<ProjectRepos>;
  add(projectPath: string, repoPath: string): void;
  setWatched(projectPath: string, repoPath: string, watched: boolean): void;
  setScanDepth(projectPath: string, depth: number): void;
  remove(projectPath: string, repoPath: string): void;
  watchedRepos(projectPath: string): WatchedRepo[];
  foundCount(projectPath: string): Promise<number>;
  onChange(listener: (projectPath: string) => void): () => void;
}

export interface ProjectReposDeps {
  db: Database;
  discover: (projectPath: string, depth: number) => Promise<DiscoveryResult>;
  homeDir?: string;
}

function realpathOr(p: string): string {
  try {
    return fs.realpathSync(p);
  } catch {
    return p;
  }
}

function isInside(root: string, p: string): boolean {
  const rel = path.relative(root, p);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function repoName(root: string, home: string, p: string): string {
  if (isInside(root, p)) return path.relative(root, p).split(path.sep).join('/');
  if (isInside(home, p)) return ['~', ...path.relative(home, p).split(path.sep)].join('/');
  return p;
}

export function createProjectReposService(deps: ProjectReposDeps): ProjectReposService {
  const raw = deps.db.raw;
  const home = realpathOr(deps.homeDir ?? os.homedir());
  const listeners = new Set<(projectPath: string) => void>();

  const depthStmt = raw.prepare('SELECT scan_depth FROM project_git_settings WHERE project_path = ?');
  const setDepthStmt = raw.prepare(
    `INSERT INTO project_git_settings (project_path, scan_depth) VALUES (?, ?)
     ON CONFLICT(project_path) DO UPDATE SET scan_depth = excluded.scan_depth`,
  );
  const rowsStmt = raw.prepare('SELECT repo_path, watched FROM project_git_repos WHERE project_path = ?');
  const setWatchedStmt = raw.prepare(
    `INSERT INTO project_git_repos (project_path, repo_path, watched) VALUES (?, ?, ?)
     ON CONFLICT(project_path, repo_path) DO UPDATE SET watched = excluded.watched`,
  );
  const removeStmt = raw.prepare('DELETE FROM project_git_repos WHERE project_path = ? AND repo_path = ?');

  // Projects are keyed by the caller's path, like every per-project table; repo paths are realpaths.
  const scanDepth = (projectPath: string): number => {
    const row = depthStmt.get(projectPath) as { scan_depth: number } | undefined;
    return row ? clampScanDepth(row.scan_depth) : DEFAULT_SCAN_DEPTH;
  };
  const savedRows = (projectPath: string): Map<string, boolean> =>
    new Map((rowsStmt.all(projectPath) as { repo_path: string; watched: number }[])
      .map((r) => [r.repo_path, r.watched === 1]));
  const notify = (projectPath: string): void => {
    for (const l of listeners) {
      try { l(projectPath); } catch (err) { console.error('[project-repos] listener failed:', err); }
    }
  };

  return {
    async get(projectPath) {
      const depth = scanDepth(projectPath);
      const rootPath = realpathOr(projectPath);
      const found = await deps.discover(projectPath, depth);
      const saved = savedRows(projectPath);
      const repos: ProjectRepo[] = found.repos.map((r) => ({
        path: r.path,
        name: r.name,
        watched: saved.get(r.path) === true,
        missing: false,
        external: false,
      }));
      const listed = new Set(repos.map((r) => r.path));
      for (const [p, watched] of saved) {
        const external = !isInside(rootPath, p);
        if (listed.has(p) || (!watched && !external)) continue;
        repos.push({ path: p, name: repoName(rootPath, home, p), watched, missing: !isRepoDir(p), external });
      }
      repos.sort((a, b) => a.name.localeCompare(b.name));
      return { scanDepth: depth, rootIsRepo: found.rootIsRepo, rootPath, repos, truncated: found.truncated };
    },

    add(projectPath, repoPath) {
      const real = realpathOr(repoPath);
      if (!isRepoDir(real)) throw new Error(`Not a git repo: ${repoPath}`);
      setWatchedStmt.run(projectPath, real, 1);
      notify(projectPath);
    },

    setWatched(projectPath, repoPath, watched) {
      setWatchedStmt.run(projectPath, realpathOr(repoPath), watched ? 1 : 0);
      notify(projectPath);
    },

    setScanDepth(projectPath, depth) {
      setDepthStmt.run(projectPath, clampScanDepth(depth));
      notify(projectPath);
    },

    remove(projectPath, repoPath) {
      removeStmt.run(projectPath, repoPath);
      notify(projectPath);
    },

    watchedRepos(projectPath) {
      const rootPath = realpathOr(projectPath);
      const out: WatchedRepo[] = [];
      if (repoIdentity(rootPath)) out.push({ path: rootPath, name: '' });
      const subs: WatchedRepo[] = [];
      for (const [p, watched] of savedRows(projectPath)) {
        if (watched && p !== rootPath && isRepoDir(p)) subs.push({ path: p, name: repoName(rootPath, home, p) });
      }
      subs.sort((a, b) => a.name.localeCompare(b.name));
      return [...out, ...subs];
    },

    async foundCount(projectPath) {
      const found = await deps.discover(projectPath, scanDepth(projectPath));
      const saved = savedRows(projectPath);
      return found.repos.filter((r) => saved.get(r.path) !== true).length;
    },

    onChange(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
