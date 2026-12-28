import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import { promisify } from 'node:util';

import {
  parseCloudSessionRef,
  type CloudAccountSessions,
  type CloudFolder,
  type CloudFolderCheck,
  type CloudPickup,
  type CloudPickupResult,
  type CloudRepository,
  type CloudSession,
  type CloudSessionStatus,
  type FoundCloudSession,
} from '../../src/lib/cloudSessions';
import { hasTranscript } from '../session-jsonl-path';
import type { AgentEngine } from './agents/types';
import { gitBinary } from './git-binary';
import { listChangedFiles } from './git-diff';
import { encodeProjectId } from './project-paths';
import { mapLimit } from './util/map-limit';

const execFileAsync = promisify(execFile);

const LIST_TIMEOUT_MS = 20_000;
const MAX_PAGES = 5;
// Teleport fetches the session's branch first, which can be slow on a large repository.
const PICK_UP_TIMEOUT_MS = 180_000;
const EXIT_TIMEOUT_MS = 5_000;
const GIT_TIMEOUT_MS = 5_000;
const REMOTE_TIMEOUT_MS = 10_000;

export type CloudEngine = Pick<
  AgentEngine,
  'start' | 'send' | 'sendControlRequest' | 'whenInitialized' | 'close' | 'onMessage' | 'onError' | 'onExit'
>;

export interface CloudSessionsDeps {
  accounts(): { name: string; configDir: string; engine: 'claude' | 'codex' }[];
  /** The Claude config dir a folder resolves to, or null. */
  ownerOf(projectPath: string): string | null;
  projectPaths(): Promise<string[]>;
  createEngine(): CloudEngine;
  getSetting(key: string): string | null;
  saveSetting(key: string, value: string): void;
}

export interface PickUpArgs {
  configDir: string;
  cloudSessionId: string;
  projectPath: string;
  title: string;
  archive?: boolean;
  /** Archiving is skipped when the folder does not end up on this branch. */
  expectedBranch?: string | null;
}

export interface CloudSessionsService {
  list(): Promise<CloudAccountSessions[]>;
  find(ref: string): Promise<FoundCloudSession>;
  folders(configDir: string, repository: CloudRepository | null): Promise<CloudFolder[]>;
  check(projectPath: string, branch?: string | null): Promise<CloudFolderCheck>;
  pickUp(args: PickUpArgs): Promise<CloudPickupResult>;
}

interface CloudRow {
  id?: unknown;
  title?: unknown;
  status?: unknown;
  lifecycle_status?: unknown;
  environment_kind?: unknown;
  repository?: { owner?: unknown; name?: unknown } | null;
  branch?: unknown;
  current_branch?: unknown;
  last_event_at?: unknown;
  updated_at?: unknown;
  summary?: { status_category?: unknown; status_detail?: unknown } | null;
}

interface CloudReply {
  status?: unknown;
  message?: unknown;
  reason?: unknown;
  sessions?: unknown;
  session?: unknown;
  next_cursor?: unknown;
}

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const pickupKey = (cloudId: string): string => `cloud_sessions.picked_up.${cloudId}`;

function statusOf(row: CloudRow): CloudSessionStatus {
  if (row.status === 'requires_action') return 'needs_you';
  // An unknown status counts as working, so a pickup asks first instead of missing the rest of a turn.
  if (row.status !== 'idle') return 'working';
  return row.summary?.status_category === 'need_input' ? 'needs_you' : 'ready';
}

function repositoryOf(row: CloudRow): CloudRepository | null {
  const owner = text(row.repository?.owner);
  const name = text(row.repository?.name);
  return owner && name ? { owner, name } : null;
}

export function repositoryOfRemote(url: string): CloudRepository | null {
  const m = /[/:]([^/:]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? { owner: m[1], name: m[2] } : null;
}

const sameRepository = (a: CloudRepository, b: CloudRepository): boolean =>
  a.owner.toLowerCase() === b.owner.toLowerCase() && a.name.toLowerCase() === b.name.toLowerCase();

async function git(cwd: string, args: string[]): Promise<string> {
  try {
    return (await execFileAsync(gitBinary(), args, { cwd, timeout: GIT_TIMEOUT_MS })).stdout;
  } catch {
    return '';
  }
}

const currentBranch = async (cwd: string): Promise<string | null> =>
  text(await git(cwd, ['symbolic-ref', '--short', '-q', 'HEAD']));

/** Null when origin cannot be asked, which must not read as "not pushed". */
async function isPushed(cwd: string, branch: string): Promise<boolean | null> {
  try {
    await execFileAsync(gitBinary(), ['ls-remote', '--exit-code', '--heads', 'origin', `refs/heads/${branch}`], {
      cwd, timeout: REMOTE_TIMEOUT_MS, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return true;
  } catch (err) {
    return (err as { code?: unknown }).code === 2 ? false : null;
  }
}

async function hasRemote(projectPath: string, repository: CloudRepository): Promise<boolean> {
  const out = await git(projectPath, ['config', '--get-regexp', String.raw`^remote\..*\.url$`]);
  return out.split('\n').some((line) => {
    const remote = repositoryOfRemote(line.slice(line.indexOf(' ') + 1));
    return remote !== null && sameRepository(remote, repository);
  });
}

function requireOk(reply: CloudReply | null | undefined): CloudReply {
  if (reply?.status === 'ok') return reply;
  throw new Error(text(reply?.message) ?? text(reply?.reason) ?? 'The CLI could not reach your cloud sessions.');
}

export function createCloudSessionsService(deps: CloudSessionsDeps): CloudSessionsService {
  const pickups = new Map<string, Promise<CloudPickupResult>>();
  const claudeAccounts = () => deps.accounts().filter((a) => a.engine === 'claude');

  function pickupOf(configDir: string, cloudId: string): CloudPickup | null {
    const raw = deps.getSetting(pickupKey(cloudId));
    if (raw === null) return null;
    try {
      const { sessionId, projectPath } = JSON.parse(raw) as Partial<CloudPickup>;
      if (!sessionId || !projectPath) return null;
      return hasTranscript(configDir, projectPath, sessionId) ? { sessionId, projectPath, projectId: encodeProjectId(projectPath) } : null;
    } catch {
      return null;
    }
  }

  function toSession(configDir: string, row: CloudRow): CloudSession | null {
    const id = text(row.id);
    if (!id) return null;
    return {
      id,
      title: text(row.title) ?? 'Untitled',
      detail: text(row.summary?.status_detail),
      status: statusOf(row),
      repository: repositoryOf(row),
      branch: text(row.current_branch) ?? text(row.branch),
      lastActivityAt: text(row.last_event_at) ?? text(row.updated_at),
      pickedUp: pickupOf(configDir, id),
    };
  }

  async function withCli<T>(configDir: string, run: (engine: CloudEngine) => Promise<T>): Promise<T> {
    const engine = deps.createEngine();
    try {
      await engine.start({ projectPath: os.tmpdir(), configDir, sessionId: randomUUID(), resume: false });
      return await run(engine);
    } finally {
      await engine.close().catch(() => { /* already gone */ });
    }
  }

  async function listAccount(configDir: string): Promise<CloudSession[]> {
    return withCli(configDir, async (engine) => {
      const rows: CloudRow[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < MAX_PAGES; page++) {
        const reply = requireOk(await engine.sendControlRequest<CloudReply>(
          'list_cloud_sessions', cursor ? { cursor } : {}, { timeoutMs: LIST_TIMEOUT_MS },
        ));
        if (Array.isArray(reply.sessions)) rows.push(...(reply.sessions as CloudRow[]));
        const next = text(reply.next_cursor);
        if (!next || next === cursor) break;
        cursor = next;
      }
      return rows
        .filter((r) => r.environment_kind === 'anthropic_cloud')
        .flatMap((r) => {
          const session = toSession(configDir, r);
          return session && (r.lifecycle_status !== 'archived' || session.pickedUp) ? session : [];
        });
    });
  }

  async function teleport(args: PickUpArgs): Promise<CloudPickup> {
    const { configDir, cloudSessionId, projectPath } = args;
    const engine = deps.createEngine();
    let stderr = '';
    let exited = false;
    let markExited = (): void => {};
    const exit = new Promise<void>((resolve) => { markExited = resolve; });
    engine.onError((err) => { stderr = stderr ? `${stderr}\n${err.message}` : err.message; });

    const localId = new Promise<string>((resolve, reject) => {
      engine.onMessage(({ payload }) => {
        const frame = payload as { type?: unknown; is_error?: unknown; errors?: unknown; result?: unknown; session_id?: unknown };
        if (frame.type !== 'result') return;
        const id = text(frame.session_id);
        if (frame.is_error !== true && id) { resolve(id); return; }
        const first = Array.isArray(frame.errors) ? text(frame.errors[0]) : null;
        reject(new Error(first ?? text(frame.result) ?? 'The CLI could not pick up this session.'));
      });
      engine.onExit(({ code }) => {
        exited = true;
        markExited();
        // stderr can arrive after the exit event.
        setTimeout(() => { reject(new Error(stderr || `The CLI exited with code ${code} during the pickup.`)); }, 50);
      });
    });
    localId.catch(() => { /* also awaited below */ });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => { reject(new Error('The pickup took too long, so it was stopped.')); }, PICK_UP_TIMEOUT_MS);
    });

    let sessionId: string;
    try {
      await engine.start({ projectPath, configDir, sessionId: randomUUID(), resume: false, teleportSessionId: cloudSessionId });
      const init = await Promise.race([engine.whenInitialized?.() ?? null, localId.then(() => null), deadline]);
      // An unknown slash command is sent to the model as a prompt: a paid turn, with tools, in the user's folder.
      const canRename = (init?.commands ?? []).some((c) => {
        const command = c as { name?: unknown; builtin?: unknown };
        return command.name === 'rename' && command.builtin === true;
      });
      if (!canRename) throw new Error('This Claude Code version has no built-in /rename, which a pickup needs.');
      // The CLI writes a teleported transcript only once a command runs; /rename is free and carries the title over.
      await engine.send(`/rename ${args.title.replace(/\s+/g, ' ').trim() || 'Cloud session'}`);
      sessionId = await Promise.race([localId, deadline]);
    } finally {
      clearTimeout(timer);
      await engine.close().catch(() => { /* already gone */ });
      if (!exited) await Promise.race([exit, new Promise((r) => { setTimeout(r, EXIT_TIMEOUT_MS).unref?.(); })]);
    }

    if (!hasTranscript(configDir, projectPath, sessionId)) {
      throw new Error('The CLI finished the pickup but left no transcript to open.');
    }
    deps.saveSetting(pickupKey(cloudSessionId), JSON.stringify({ sessionId, projectPath }));
    return { sessionId, projectPath, projectId: encodeProjectId(projectPath) };
  }

  async function archiveOriginal(args: PickUpArgs): Promise<string | null> {
    const { configDir, cloudSessionId, projectPath, expectedBranch } = args;
    try {
      if (expectedBranch && await currentBranch(projectPath) !== expectedBranch) {
        return `Its branch ${expectedBranch} did not come across, so the original was left open.`;
      }
      requireOk(await withCli(configDir, (engine) => engine.sendControlRequest<CloudReply>(
        'update_cloud_session', { session_id: cloudSessionId, action: 'archive' }, { timeoutMs: LIST_TIMEOUT_MS },
      )));
      return null;
    } catch (err) {
      return messageOf(err);
    }
  }

  async function pickUpOnce(args: PickUpArgs): Promise<CloudPickupResult> {
    const picked = await teleport(args);
    return { ...picked, archiveError: args.archive ? await archiveOriginal(args) : null };
  }

  return {
    list: () => Promise.all(claudeAccounts().map(async ({ name, configDir }) => {
      try {
        return { account: name, configDir, sessions: await listAccount(configDir), unavailable: null };
      } catch (err) {
        return { account: name, configDir, sessions: [], unavailable: messageOf(err) };
      }
    })),

    async find(ref) {
      const id = parseCloudSessionRef(ref);
      if (!id) throw new Error('Paste a claude.ai/code session link, or its session_… ID.');
      const failures: string[] = [];
      const found = await Promise.all(claudeAccounts().map(async ({ name, configDir }) => {
        try {
          const reply = requireOk(await withCli(configDir, (engine) =>
            engine.sendControlRequest<CloudReply>('get_cloud_session', { session_id: id }, { timeoutMs: LIST_TIMEOUT_MS })));
          const row = reply.session as CloudRow | undefined;
          const session = row ? toSession(configDir, row) : null;
          return row && session ? { account: name, configDir, session, kind: row.environment_kind } : null;
        } catch (err) {
          failures.push(`${name}: ${messageOf(err)}`);
          return null;
        }
      }));
      const match = found.find((f) => f !== null);
      if (!match) throw new Error(failures.join('\n') || 'No account can open that session.');
      if (match.kind !== 'anthropic_cloud') {
        throw new Error('That session runs on a computer and is shared by Remote Control, so there is nothing to pick up.');
      }
      return { account: match.account, configDir: match.configDir, session: match.session };
    },

    async folders(configDir, repository) {
      const owned = (await deps.projectPaths()).filter((p) => deps.ownerOf(p) === configDir && fs.existsSync(p));
      const folders = await mapLimit(owned, 8, async (p) => ({
        path: p,
        matches: repository !== null && await hasRemote(p, repository),
      }));
      return [...folders.filter((f) => f.matches), ...folders.filter((f) => !f.matches)];
    },

    async check(projectPath, sessionBranch) {
      const [branch, files, branchPushed] = await Promise.all([
        currentBranch(projectPath),
        listChangedFiles(projectPath),
        sessionBranch ? isPushed(projectPath, sessionBranch) : null,
      ]);
      return {
        branch,
        branchPushed,
        changes: files.filter((f) => f.status !== 'untracked').map((f) => ({ path: f.path, status: f.status })),
      };
    },

    async pickUp(args) {
      if (deps.ownerOf(args.projectPath) !== args.configDir) {
        const owner = claudeAccounts().find((a) => a.configDir === args.configDir)?.name ?? 'account';
        throw new Error(`This session belongs to ${owner}, but that folder uses another account.`);
      }
      const running = pickups.get(args.cloudSessionId);
      if (running) return running;
      const pickup = pickUpOnce(args).finally(() => { pickups.delete(args.cloudSessionId); });
      pickups.set(args.cloudSessionId, pickup);
      return pickup;
    },
  };
}
