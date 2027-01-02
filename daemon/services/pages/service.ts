import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, unwatchFile, watchFile, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, sep } from 'node:path';
import { z } from 'zod';
import type { ClientContext } from '../../../src/protocol/interfaces';
import type { PageAccount, PageContent, PageInfo, PageSession } from '../../../src/lib/pages/types';
import { readPageFile, resolvePageFile, type PageRead } from './page-file';

const MAX_TITLE = 120;
const MAX_RECORDS = 500;

const RecordSchema = z.object({
  id: z.string().min(1),
  path: z.string().min(1),
  title: z.string().min(1),
  icon: z.string().nullable(),
  configDir: z.string(),
  shownAt: z.number(),
  session: z.object({ id: z.string(), projectPath: z.string() }).nullable().default(null),
});
type PageRecord = z.infer<typeof RecordSchema>;

export interface ShowPageRequest {
  sessionId: string;
  configDir: string;
  path: string;
  title: string;
  icon?: string | null;
}

export interface PagesServiceDeps {
  file: string;
  accountOf(configDir: string): PageAccount | null;
  sessionOf(sessionId: string): PageSession | null;
  clients(): readonly ClientContext[];
  home?: string;
  pollMs?: number;
  settleMs?: number;
  warn?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface PagesService {
  show(request: ShowPageRequest): Promise<PageInfo>;
  list(): PageInfo[];
  get(id: string): Promise<PageContent | null>;
  noteSender(sessionId: string, client: ClientContext): void;
  close(): void;
}

function cleanTitle(title: string): string {
  // eslint-disable-next-line no-control-regex -- control characters are exactly what is being removed.
  return title.replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX_TITLE);
}

/** Lucide's own kebab-case, so `FileText` and `file-text` name the same icon. */
function cleanIcon(icon: string | null | undefined): string | null {
  const name = (icon ?? '').trim().replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(name) ? name : null;
}

const digest = (read: PageRead): string =>
  'html' in read ? createHash('sha256').update(read.html).digest('hex') : read.problem;

export function createPagesService(deps: PagesServiceDeps): PagesService {
  const pollMs = deps.pollMs ?? 500;
  const settleMs = deps.settleMs ?? 400;
  const home = (deps.home ?? homedir()) + sep;
  const pages = new Map<string, PageRecord>();
  const senders = new Map<string, ClientContext>();
  const watched = new Map<string, { path: string; listener: () => void; seen: string; timer: NodeJS.Timeout | null }>();

  load();

  function load(): void {
    try {
      const raw = (JSON.parse(readFileSync(deps.file, 'utf8')) as { pages?: unknown }).pages;
      for (const entry of Array.isArray(raw) ? raw : []) {
        const parsed = RecordSchema.safeParse(entry);
        if (parsed.success) pages.set(parsed.data.id, parsed.data);
      }
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') deps.warn?.('pages file unreadable, starting empty', { error: String(err) });
    }
  }

  function save(): void {
    mkdirSync(dirname(deps.file), { recursive: true });
    const temp = `${deps.file}.tmp`;
    writeFileSync(temp, `${JSON.stringify({ pages: [...pages.values()] }, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
    renameSync(temp, deps.file);
  }

  const info = (r: PageRecord): PageInfo => ({
    id: r.id, title: r.title, icon: r.icon, shownAt: r.shownAt, account: deps.accountOf(r.configDir),
  });

  function unwatch(id: string): void {
    const w = watched.get(id);
    if (!w) return;
    if (w.timer) clearTimeout(w.timer);
    unwatchFile(w.path, w.listener);
    watched.delete(id);
  }

  /** Stat polling by path: it survives a replacement by rename and a deleted folder, where a directory watch goes deaf. */
  function watch(record: PageRecord, seen: string): void {
    const existing = watched.get(record.id);
    if (existing) {
      existing.seen = seen;
      return;
    }
    const entry = {
      path: record.path,
      seen,
      timer: null as NodeJS.Timeout | null,
      listener: () => {
        if (entry.timer) clearTimeout(entry.timer);
        entry.timer = setTimeout(() => { void check(); }, settleMs);
      },
    };
    const check = async (): Promise<void> => {
      entry.timer = null;
      const now = digest(await readPageFile(record.path));
      if (watched.get(record.id) !== entry || now === entry.seen) return;
      entry.seen = now;
      for (const client of deps.clients()) {
        client.send({ type: 'channel', channel: 'page-changed', payload: { id: record.id } });
      }
    };
    watched.set(record.id, entry);
    watchFile(record.path, { interval: pollMs, persistent: false }, entry.listener);
    // The first poll is the baseline, so a change between the read and that poll would never be reported.
    entry.listener();
  }

  function frontClient(sessionId: string, clients: readonly ClientContext[]): ClientContext | null {
    const sender = senders.get(sessionId);
    if (sender) {
      const same = clients.find((c) => c === sender) ?? clients.find((c) => c.clientId === sender.clientId);
      if (same) return same;
    }
    return clients.length === 1 ? clients[0] : null;
  }

  function forgetOldest(): void {
    const excess = [...pages.values()].sort((a, b) => b.shownAt - a.shownAt).slice(MAX_RECORDS);
    for (const r of excess) {
      unwatch(r.id);
      pages.delete(r.id);
    }
  }

  return {
    async show(request) {
      const title = cleanTitle(request.title);
      if (!title) throw new Error('title is required');
      const path = await resolvePageFile(request.path);
      const read = await readPageFile(path);
      if ('problem' in read) {
        throw new Error({
          missing: 'file not found',
          empty: 'the file is empty',
          'too-large': 'the file is over the 10 MB limit',
          'not-allowed': 'the file cannot be read',
        }[read.problem]);
      }
      const existing = [...pages.values()].find((p) => p.path === path);
      const newest = Math.max(0, ...[...pages.values()].map((p) => p.shownAt));
      const record: PageRecord = {
        id: existing?.id ?? randomUUID(),
        path,
        title,
        icon: cleanIcon(request.icon),
        configDir: request.configDir,
        session: deps.sessionOf(request.sessionId),
        // Strictly increasing: a client resumes from the last value it saw.
        shownAt: Math.max(Date.now(), newest + 1),
      };
      pages.set(record.id, record);
      forgetOldest();
      save();
      watch(record, digest(read));
      const page = info(record);
      const clients = deps.clients();
      const front = frontClient(request.sessionId, clients);
      for (const client of clients) {
        client.send({ type: 'channel', channel: 'page-shown', payload: { page, focus: client === front } });
      }
      return page;
    },

    list: () => [...pages.values()].map(info),

    async get(id) {
      const record = pages.get(id);
      if (!record) return null;
      const read = await readPageFile(record.path);
      watch(record, digest(read));
      return {
        page: info(record),
        path: record.path,
        session: record.session,
        configDir: record.configDir,
        location: record.path.startsWith(home) ? `~/${record.path.slice(home.length)}` : record.path,
        html: 'html' in read ? read.html : null,
        problem: 'problem' in read ? read.problem : null,
      };
    },

    noteSender(sessionId, client) {
      senders.set(sessionId, client);
    },

    close() {
      for (const id of [...watched.keys()]) unwatch(id);
    },
  };
}
