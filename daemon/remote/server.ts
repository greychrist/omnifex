// No authentication: the boundary is loopback only, plus the origin check that keeps websites out.
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';

import {
  PROTOCOL_VERSION,
  decodeClientMessage,
  type ClientKind,
  type ClientMessage,
  type ClientMethod,
  type ProtocolError,
  type ServerMessage,
  type SessionScopedPush,
} from '../../src/protocol';
import {
  isProtocolError,
  type ClientContext,
  type ParamsOf,
  type ProtocolHandlers,
  type ProtocolServer,
} from '../../src/protocol/interfaces';

export interface RemoteServerLogger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export interface RemoteServerDeps {
  host: string;
  port: number;
  /** Pages besides the daemon's own that may connect. */
  trustedOrigins?: readonly string[];
  daemonVersion: string;
  capabilities?: Record<string, unknown>;
  webRoot?: string | null;
  api: {
    health(): unknown;
    sessions(): unknown;
    projects(): unknown;
  };
  log?: RemoteServerLogger;
  heartbeatMs?: number;
}

export interface RemoteServer extends ProtocolServer {
  listen(): Promise<{ host: string; port: number }>;
  close(): Promise<void>;
  readonly address: { host: string; port: number } | null;
  readonly connectionsSeen: number;
  subscribers(sessionId: string): readonly ClientContext[];
}

const NOOP_LOG: RemoteServerLogger = { debug() {}, info() {}, warn() {}, error() {} };

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

interface Connection extends ClientContext {
  socket: WebSocket;
  alive: boolean;
  greeted: boolean;
  clientId: string;
  clientKind: ClientKind;
  subscriptions: Set<string>;
  closeListeners: (() => void)[];
}

const LOOPBACK_NAMES = ['127.0.0.1', 'localhost'];

const CLOSE_GRACE_MS = 1_000;

export function createRemoteServer(deps: RemoteServerDeps): RemoteServer {
  const log = deps.log ?? NOOP_LOG;
  const heartbeatMs = deps.heartbeatMs ?? 30_000;
  // One per daemon run: seqs restart with the process, and this is how a client tells.
  const bootId = randomUUID();

  let handlers: ProtocolHandlers | null = null;
  const connections = new Set<Connection>();
  // Monotonic, unlike `connections.size`: the idle watch must know whether a client was EVER here.
  let connectionsSeen = 0;
  const subscribers = new Map<string, Set<Connection>>();
  let http: Server | null = null;
  let wss: WebSocketServer | null = null;
  let heartbeat: NodeJS.Timeout | null = null;
  let address: { host: string; port: number } | null = null;

  // Browsers let any website dial loopback and the daemon has no login, so the page's origin is the only check.
  // No origin means no browser sent it. A shown page's sandboxed frame sends `null`, which is never trusted.
  function trustsOrigin(origin: string | undefined): boolean {
    if (!origin) return true;
    return LOOPBACK_NAMES.some((name) => origin === `http://${name}:${address?.port}`) || (deps.trustedOrigins ?? []).includes(origin);
  }

  /** DNS rebinding: a hostile name can resolve to loopback, and then its requests look same-origin. */
  function namesLoopback(req: IncomingMessage): boolean {
    return LOOPBACK_NAMES.includes((req.headers.host ?? '').replace(/:\d+$/, ''));
  }

  function send(conn: Connection, message: ServerMessage): void {
    if (conn.socket.readyState !== conn.socket.OPEN) return;
    const frame = JSON.stringify(message);
    log.debug('→', { clientId: conn.clientId, type: message.type });
    conn.socket.send(frame);
  }

  function respondOk(conn: Connection, requestId: string, result: unknown): void {
    send(conn, { type: 'response', requestId, ok: true, result });
  }

  function respondError(conn: Connection, requestId: string, error: ProtocolError): void {
    send(conn, { type: 'response', requestId, ok: false, error });
  }

  function subscribe(conn: Connection, sessionId: string): void {
    conn.subscriptions.add(sessionId);
    let set = subscribers.get(sessionId);
    if (!set) {
      set = new Set();
      subscribers.set(sessionId, set);
    }
    set.add(conn);
  }

  function unsubscribe(conn: Connection, sessionId: string): void {
    conn.subscriptions.delete(sessionId);
    const set = subscribers.get(sessionId);
    if (!set) return;
    set.delete(conn);
    if (set.size === 0) subscribers.delete(sessionId);
  }

  function dropConnection(conn: Connection): void {
    for (const id of [...conn.subscriptions]) unsubscribe(conn, id);
    connections.delete(conn);
    for (const fn of conn.closeListeners.splice(0)) {
      try { fn(); } catch (err) {
        log.warn('close listener failed', { clientId: conn.clientId, error: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  async function dispatch(conn: Connection, message: ClientMessage): Promise<void> {
    if (message.type === 'hello') {
      if (message.protocolVersion !== PROTOCOL_VERSION) {
        respondError(conn, message.requestId, {
          code: 'PROTOCOL_VERSION_MISMATCH',
          message: `daemon speaks protocol ${PROTOCOL_VERSION}, client sent ${message.protocolVersion}`,
        });
        // A mismatched peer quietly misreading pushes is worse than no peer.
        conn.socket.close(1002, 'protocol version mismatch');
        return;
      }
      conn.greeted = true;
      conn.clientId = message.clientId;
      conn.clientKind = message.clientKind;
      const welcome = {
        protocolVersion: PROTOCOL_VERSION,
        daemonVersion: deps.daemonVersion,
        bootId,
        capabilities: deps.capabilities ?? {},
      };
      send(conn, { type: 'welcome', ...welcome });
      respondOk(conn, message.requestId, welcome);
      log.info('client connected', { clientId: conn.clientId, clientKind: conn.clientKind });
      return;
    }

    if (!conn.greeted) {
      respondError(conn, message.requestId, { code: 'MALFORMED_MESSAGE', message: 'send hello first' });
      return;
    }
    if (!handlers) {
      respondError(conn, message.requestId, { code: 'INTERNAL', message: 'daemon has no handlers registered' });
      return;
    }

    const { type, requestId, ...params } = message;
    const handler = handlers[type as ClientMethod] as
      | ((p: ParamsOf<ClientMethod>, ctx: ClientContext) => unknown)
      | undefined;
    if (!handler) {
      respondError(conn, requestId, { code: 'MALFORMED_MESSAGE', message: `unknown method ${type}` });
      return;
    }

    try {
      const result = await handler(params, conn);
      respondOk(conn, requestId, result ?? null);
    } catch (err) {
      if (isProtocolError(err)) {
        respondError(conn, requestId, { code: err.code, message: err.message });
      } else {
        // Never a stack trace to a client; the full error goes to the log.
        log.error(`handler ${type} failed`, { error: err instanceof Error ? err.stack ?? err.message : String(err) });
        respondError(conn, requestId, { code: 'INTERNAL', message: `${type} failed` });
      }
    }
  }

  function onSocket(socket: WebSocket): void {
    const conn: Connection = {
      socket,
      alive: true,
      greeted: false,
      clientId: 'anonymous',
      clientKind: 'web',
      subscriptions: new Set(),
      closeListeners: [],
      onClose: (fn) => { conn.closeListeners.push(fn); },
      subscribe: (id) => subscribe(conn, id),
      unsubscribe: (id) => unsubscribe(conn, id),
      send: (m) => send(conn, m),
    };
    connections.add(conn);
    connectionsSeen += 1;

    socket.on('pong', () => { conn.alive = true; });
    socket.on('close', () => {
      dropConnection(conn);
      log.info('client disconnected', { clientId: conn.clientId });
    });
    socket.on('error', (err) => {
      log.warn('socket error', { clientId: conn.clientId, error: err.message });
    });
    socket.on('message', (data) => {
      let raw: unknown;
      try {
        raw = JSON.parse(typeof data === 'string' ? data : (data as Buffer).toString('utf8'));
      } catch {
        send(conn, { type: 'error', code: 'MALFORMED_MESSAGE', message: 'frame is not JSON' });
        return;
      }
      const decoded = decodeClientMessage(raw);
      if (!decoded.ok) {
        const requestId = (raw as { requestId?: unknown } | null)?.requestId;
        send(conn, {
          type: 'error',
          ...(typeof requestId === 'string' && { requestId }),
          code: decoded.error.code,
          message: decoded.error.message,
        });
        return;
      }
      log.debug('←', { clientId: conn.clientId, type: decoded.message.type });
      void dispatch(conn, decoded.message);
    });
  }

  function json(res: ServerResponse, status: number, body: unknown): void {
    const text = JSON.stringify(body, null, 2);
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(text),
      'cache-control': 'no-store',
    });
    res.end(text);
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, urlPath: string): boolean {
    const root = deps.webRoot;
    if (!root) return false;
    const rootAbs = resolve(root);
    // Decode first so `%2e%2e` cannot slip past the `..` check.
    let decoded: string;
    try {
      decoded = decodeURIComponent(urlPath);
    } catch {
      return false;
    }
    const target = normalize(join(rootAbs, decoded));
    if (target !== rootAbs && !target.startsWith(rootAbs + sep)) return false;

    let file = target;
    let st = existsSync(file) ? statSync(file) : null;
    if (st?.isDirectory()) {
      file = join(file, 'index.html');
      st = existsSync(file) ? statSync(file) : null;
    }
    if (!st?.isFile()) {
      if (extname(decoded)) return false;
      file = join(rootAbs, 'index.html');
      if (!existsSync(file)) return false;
      st = statSync(file);
    }
    res.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': st.size,
      'cache-control': extname(file) === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') {
      res.end();
      return true;
    }
    createReadStream(file).pipe(res);
    return true;
  }

  function onRequest(req: IncomingMessage, res: ServerResponse): void {
    if (!namesLoopback(req)) {
      json(res, 403, { error: 'forbidden' });
      return;
    }
    const { origin } = req.headers;
    res.setHeader('vary', 'origin');
    if (origin && trustsOrigin(origin)) res.setHeader('access-control-allow-origin', origin);
    const url = new URL(req.url ?? '/', 'http://localhost');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      json(res, 405, { error: 'method not allowed' });
      return;
    }
    switch (url.pathname) {
      case '/healthz':
        json(res, 200, deps.api.health());
        return;
      case '/api/sessions':
        json(res, 200, deps.api.sessions());
        return;
      case '/api/projects':
        json(res, 200, deps.api.projects());
        return;
      default:
        if (serveStatic(req, res, url.pathname)) return;
        json(res, 404, { error: 'not found' });
    }
  }

  return {
    get clients() {
      return [...connections];
    },
    get connectionsSeen() {
      return connectionsSeen;
    },
    get address() {
      return address;
    },
    subscribers(sessionId) {
      return [...(subscribers.get(sessionId) ?? [])];
    },

    register(h) {
      handlers = h;
    },

    pushToSession(sessionId, message: SessionScopedPush) {
      const set = subscribers.get(sessionId);
      if (!set) return;
      for (const conn of set) send(conn, message);
    },

    broadcast(message) {
      for (const conn of connections) if (conn.greeted) send(conn, message);
    },

    listen() {
      return new Promise((resolvePromise, reject) => {
        const srv = createServer(onRequest);
        http = srv;
        wss = new WebSocketServer({ server: srv, path: '/ws', verifyClient: ({ origin, req }: { origin: string; req: IncomingMessage }) => namesLoopback(req) && trustsOrigin(origin) });
        wss.on('connection', onSocket);
        if (heartbeatMs > 0) {
          heartbeat = setInterval(() => {
            for (const conn of connections) {
              if (!conn.alive) {
                log.info('terminating unresponsive client', { clientId: conn.clientId });
                conn.socket.terminate();
                continue;
              }
              conn.alive = false;
              conn.socket.ping();
            }
          }, heartbeatMs);
        }
        srv.once('error', reject);
        srv.listen(deps.port, deps.host, () => {
          const a = srv.address();
          const bound =
            typeof a === 'object' && a
              ? { host: a.address, port: a.port }
              : { host: deps.host, port: deps.port };
          address = bound;
          log.info('listening', { ...bound, ws: '/ws' });
          resolvePromise(bound);
        });
      });
    },

    close() {
      return new Promise((resolvePromise) => {
        if (heartbeat) clearInterval(heartbeat);
        heartbeat = null;
        // Hard close after a polite one: a silent peer holds http.close() for 30s, and the quitting app waits only seconds.
        const sockets = [...connections].map((conn) => conn.socket);
        for (const socket of sockets) socket.close(1001, 'daemon shutting down');
        const hardClose = setTimeout(() => {
          for (const socket of sockets) socket.terminate();
        }, CLOSE_GRACE_MS);
        hardClose.unref?.();
        connections.clear();
        subscribers.clear();
        const finish = () => {
          address = null;
          resolvePromise();
        };
        if (!http) {
          finish();
          return;
        }
        wss?.close();
        http.close(() => finish());
        http = null;
        wss = null;
      });
    },
  };
}
