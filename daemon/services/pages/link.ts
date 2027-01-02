// A Unix socket, never the daemon's port: that port has no login, and registering a file must not be reachable from the network.
import { createHash, randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer, type Server, type Socket } from 'node:net';
import { join } from 'node:path';
import { z } from 'zod';
import type { ShowPageRequest } from './service';

export const PAGES_MCP_SERVER_NAME = 'omnifex-pages';

const MAX_REQUEST_CHARS = 64 * 1024;
const REPLY_TIMEOUT_MS = 15_000;

const CallSchema = z.object({
  token: z.string(),
  path: z.string(),
  title: z.string(),
  icon: z.string().nullish(),
});

export type ShowPageReply = { ok: true; title: string } | { ok: false; error: string };

export interface PagesLinkDeps {
  stateDir: string;
  /** The bundled node, never PATH's. */
  execPath: string;
  serverScript: string;
  show(request: ShowPageRequest): Promise<{ title: string }>;
  warn?: (message: string, meta?: Record<string, unknown>) => void;
}

export interface PagesLink {
  listen(): Promise<boolean>;
  /** Writes the MCP config for one launch and returns its path; null when no tool can be offered. */
  spawnConfig(sessionId: string, configDir: string): string | null;
  close(): Promise<void>;
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export function createPagesLink(deps: PagesLinkDeps): PagesLink {
  const socketPath = join(deps.stateDir, 'pages.sock');
  const configRoot = join(deps.stateDir, 'pages-mcp');
  const callers = new Map<string, { sessionId: string; configDir: string }>();
  const open = new Set<Socket>();
  let server: Server | null = null;

  async function answer(line: string): Promise<ShowPageReply> {
    let call: z.infer<typeof CallSchema>;
    try {
      call = CallSchema.parse(JSON.parse(line));
    } catch {
      return { ok: false, error: 'malformed request' };
    }
    const caller = callers.get(call.token);
    if (!caller) return { ok: false, error: 'this session is no longer known to OmniFex; restart it' };
    try {
      const shown = await deps.show({ ...caller, path: call.path, title: call.title, icon: call.icon ?? null });
      return { ok: true, title: shown.title };
    } catch (err) {
      return { ok: false, error: message(err) };
    }
  }

  function onConnection(socket: Socket): void {
    open.add(socket);
    let text = '';
    let answered = false;
    socket.setEncoding('utf8');
    socket.setTimeout(REPLY_TIMEOUT_MS, () => { socket.destroy(); });
    socket.on('error', () => {});
    socket.on('close', () => { open.delete(socket); });
    socket.on('data', (chunk: string) => {
      if (answered) return;
      text += chunk;
      const end = text.indexOf('\n');
      if (end < 0) {
        if (text.length > MAX_REQUEST_CHARS) socket.destroy();
        return;
      }
      answered = true;
      void answer(text.slice(0, end)).then((reply) => { socket.end(`${JSON.stringify(reply)}\n`); });
    });
  }

  return {
    listen() {
      try {
        // Configs from an earlier run hold dead tokens; the socket file outlives a daemon that was killed.
        rmSync(configRoot, { recursive: true, force: true });
        mkdirSync(configRoot, { recursive: true, mode: 0o700 });
        rmSync(socketPath, { force: true });
      } catch (err) {
        deps.warn?.('show_page unavailable', { error: message(err) });
        return Promise.resolve(false);
      }
      return new Promise((resolve) => {
        const candidate = createServer(onConnection);
        candidate.once('error', (err) => {
          deps.warn?.('show_page unavailable', { error: message(err) });
          resolve(false);
        });
        candidate.listen(socketPath, () => {
          chmodSync(socketPath, 0o600);
          server = candidate;
          resolve(true);
        });
      });
    },

    spawnConfig(sessionId, configDir) {
      if (!server) return null;
      for (const [token, caller] of callers) if (caller.sessionId === sessionId) callers.delete(token);
      const token = randomBytes(32).toString('hex');
      // Hashed: a client may name the session id, and it must not choose a file name.
      const path = join(configRoot, `${createHash('sha256').update(sessionId).digest('hex').slice(0, 32)}.json`);
      const contents = {
        mcpServers: {
          [PAGES_MCP_SERVER_NAME]: {
            command: deps.execPath,
            args: [deps.serverScript],
            env: { OMNIFEX_PAGES_SOCKET: socketPath, OMNIFEX_PAGES_TOKEN: token },
          },
        },
      };
      writeFileSync(path, `${JSON.stringify(contents, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      callers.set(token, { sessionId, configDir });
      return path;
    },

    close() {
      const closing = server;
      server = null;
      callers.clear();
      if (!closing) return Promise.resolve();
      for (const socket of open) socket.destroy();
      return new Promise((resolve) => { closing.close(() => { resolve(); }); });
    },
  };
}

/** The MCP process's half. Never rejects: a throw there would lose the server. */
export function requestShowPage(
  socketPath: string,
  token: string,
  call: { path: string; title: string; icon?: string },
): Promise<ShowPageReply> {
  return new Promise((resolve) => {
    let text = '';
    const socket = connect(socketPath, () => { socket.write(`${JSON.stringify({ ...call, token })}\n`); });
    socket.setEncoding('utf8');
    socket.setTimeout(REPLY_TIMEOUT_MS, () => {
      resolve({ ok: false, error: 'OmniFex did not answer' });
      socket.destroy();
    });
    socket.on('data', (chunk: string) => { text += chunk; });
    socket.on('error', () => { resolve({ ok: false, error: 'OmniFex is not running' }); });
    socket.on('close', () => {
      try {
        resolve(JSON.parse(text) as ShowPageReply);
      } catch {
        resolve({ ok: false, error: 'OmniFex closed the connection without an answer' });
      }
    });
  });
}
