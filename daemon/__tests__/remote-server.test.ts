import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { get as httpGet } from 'node:http';
import WebSocket from 'ws';

import { createRemoteServer, type RemoteServer } from '../remote/server';
import { PROTOCOL_VERSION, type ServerMessage } from '../../src/protocol';
import type { ProtocolHandlers } from '../../src/protocol/interfaces';

class TestClient {
  private ws: WebSocket;
  readonly frames: ServerMessage[] = [];
  private waiters: ((m: ServerMessage) => void)[] = [];
  private n = 0;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.on('message', (d) => {
      const m = JSON.parse((d as Buffer).toString()) as ServerMessage;
      this.frames.push(m);
      for (const w of this.waiters.splice(0)) w(m);
    });
  }

  open(): Promise<void> {
    return new Promise((res, rej) => {
      this.ws.once('open', () => res());
      this.ws.once('error', rej);
    });
  }

  closed(): Promise<{ code: number }> {
    return new Promise((res) => this.ws.once('close', (code) => res({ code })));
  }

  sendRaw(text: string): void {
    this.ws.send(text);
  }

  async request(type: string, params: Record<string, unknown> = {}): Promise<ServerMessage> {
    const requestId = `r${++this.n}`;
    const p = this.next((m) => m.type === 'response' && m.requestId === requestId);
    this.ws.send(JSON.stringify({ type, requestId, ...params }));
    return p;
  }

  next(pred: (m: ServerMessage) => boolean): Promise<ServerMessage> {
    const hit = this.frames.find(pred);
    if (hit) return Promise.resolve(hit);
    return new Promise((res) => {
      const w = (m: ServerMessage) => { if (pred(m)) res(m); else this.waiters.push(w); };
      this.waiters.push(w);
    });
  }

  hello(kind: 'desktop' | 'web' = 'web', version = PROTOCOL_VERSION) {
    return this.request('hello', { clientId: `c-${kind}`, clientKind: kind, protocolVersion: version });
  }

  close(): void {
    this.ws.close();
  }

  goQuiet(): void {
    (this.ws as unknown as { _socket: { pause(): void } })._socket.pause();
  }
}

const handlers = (overrides: Partial<ProtocolHandlers> = {}): ProtocolHandlers => ({
  hello: () => ({ protocolVersion: PROTOCOL_VERSION, daemonVersion: 't' }),
  'project.list': () => [],
  'project.add': () => ({ projectId: 'p', path: '/p' }),
  'project.remove': () => undefined,
  'session.list': () => [],
  'session.create': () => { throw new Error('boom: secret path /Users/greg'); },
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- handlers throw ProtocolError-shaped plain objects by contract; this is that path.
  'session.resume': () => { throw { code: 'NOT_FOUND', message: 'no such session' }; },
  'session.kill': () => undefined,
  'session.release': () => ({ stopped: true }),
  'session.subscribe': (p, ctx) => { ctx.subscribe(p.sessionId); return { fromSeq: p.fromSeq ?? 0, lastSeq: 0 }; },
  'session.unsubscribe': (p, ctx) => { ctx.unsubscribe(p.sessionId); },
  'turn.send': () => undefined,
  'turn.interrupt': () => undefined,
  'permission.respond': () => undefined,
  'rpc.invoke': (p) => ({ echoed: p.channel }),
  ...overrides,
});

describe('remote server', () => {
  let server: RemoteServer;
  let url: string;
  let base: string;
  let webRoot: string;

  beforeEach(async () => {
    webRoot = mkdtempSync(join(tmpdir(), 'omnifex-webroot-'));
    writeFileSync(join(webRoot, 'index.html'), '<!doctype html><title>OmniFex</title>');
    mkdirSync(join(webRoot, 'assets'));
    writeFileSync(join(webRoot, 'assets', 'app.js'), 'console.log(1)');
    server = createRemoteServer({
      host: '127.0.0.1',
      port: 0,
      daemonVersion: '0.0.0-test',
      trustedOrigins: ['http://dev.test:5173'],
      capabilities: { rpcInvoke: true },
      webRoot,
      heartbeatMs: 0,
      api: {
        health: () => ({ ok: true }),
        sessions: () => [{ sessionId: 's1' }],
        projects: () => [{ projectId: 'p1' }],
      },
    });
    server.register(handlers());
    const a = await server.listen();
    url = `ws://${a.host}:${a.port}/ws`;
    base = `http://${a.host}:${a.port}`;
  });

  afterEach(async () => {
    await server.close();
    rmSync(webRoot, { recursive: true, force: true });
  });

  // Browsers let any website dial loopback, and the daemon has no login.
  it('takes a socket only from its own page, the trusted origins and non-browsers', async () => {
    const attempt = (headers: Record<string, string>) => new Promise<string>((resolve) => {
      const ws = new WebSocket(url, { headers });
      ws.once('open', () => { ws.close(); resolve('open'); });
      ws.once('error', () => { resolve('refused'); });
    });
    const { port } = new URL(base);
    for (const origin of [base, `http://localhost:${port}`, 'http://dev.test:5173']) {
      expect([origin, await attempt({ Origin: origin })]).toEqual([origin, 'open']);
    }
    expect(await attempt({})).toBe('open');
    for (const origin of ['null', 'https://evil.example', 'http://localhost:3000', `https://127.0.0.1:${port}`, `http://127.0.0.1.evil.example:${port}`]) {
      expect([origin, await attempt({ Origin: origin })]).toEqual([origin, 'refused']);
    }
    // DNS rebinding: a name that resolves here, where the page's own origin and host agree.
    expect(await attempt({ Origin: `http://evil.example:${port}`, Host: `evil.example:${port}` })).toBe('refused');
    expect(await attempt({ Host: `evil.example:${port}` })).toBe('refused');
  });

  it('answers http only under a loopback name, and lets only trusted origins read it', async () => {
    const get = (headers: Record<string, string>) => new Promise<{ status?: number; cors?: string }>((res, rej) => {
      httpGet(`${base}/api/projects`, { headers }, (r) => {
        r.resume();
        res({ status: r.statusCode, cors: r.headers['access-control-allow-origin'] });
      }).on('error', rej);
    });
    expect(await get({})).toEqual({ status: 200, cors: undefined });
    expect(await get({ Origin: 'http://dev.test:5173' })).toEqual({ status: 200, cors: 'http://dev.test:5173' });
    expect(await get({ Origin: 'https://evil.example' })).toEqual({ status: 200, cors: undefined });
    expect((await get({ Host: 'evil.example' })).status).toBe(403);
  });

  // A peer that never answers the close frame would hold close() for ws's 30s
  // close timeout.
  it('closes promptly even when a client never answers the close', async () => {
    const c = new TestClient(url);
    await c.open();
    await c.hello('web');
    c.goQuiet();
    const started = Date.now();
    await server.close();
    expect(Date.now() - started).toBeLessThan(3_000);
  }, 10_000);

  it('answers hello with welcome and a response, and counts the client', async () => {
    const c = new TestClient(url);
    await c.open();
    const res = await c.hello('desktop');
    expect(res).toMatchObject({ ok: true, result: { protocolVersion: PROTOCOL_VERSION, daemonVersion: '0.0.0-test' } });
    expect(c.frames.map((f) => f.type)).toEqual(['welcome', 'response']);
    expect(server.clients.map((x) => x.clientKind)).toEqual(['desktop']);
    c.close();
  });

  it('names its boot in welcome, the same for every client of this run', async () => {
    const a = new TestClient(url);
    const b = new TestClient(url);
    await a.open();
    await b.open();
    const ra = (await a.hello('desktop')) as { result: { bootId?: unknown } };
    const rb = (await b.hello('web')) as { result: { bootId?: unknown } };
    expect(typeof ra.result.bootId).toBe('string');
    expect((ra.result.bootId as string).length).toBeGreaterThan(0);
    expect(rb.result.bootId).toBe(ra.result.bootId);
    expect(a.frames.find((f) => f.type === 'welcome')).toMatchObject({ bootId: ra.result.bootId });
    a.close();
    b.close();
  });

  it('refuses a protocol version it does not speak and closes', async () => {
    const c = new TestClient(url);
    await c.open();
    const closed = c.closed();
    const res = await c.hello('web', 99);
    expect(res).toMatchObject({ ok: false, error: { code: 'PROTOCOL_VERSION_MISMATCH' } });
    expect((await closed).code).toBe(1002);
  });

  it('refuses requests before hello', async () => {
    const c = new TestClient(url);
    await c.open();
    const res = await c.request('session.list');
    expect(res).toMatchObject({ ok: false, error: { code: 'MALFORMED_MESSAGE' } });
    c.close();
  });

  it('runs a context\'s onClose listeners once, when that client disconnects', async () => {
    const closed = vi.fn();
    server.register(handlers({ 'rpc.invoke': (_p, ctx) => { ctx.onClose(closed); return null; } }));
    const c = new TestClient(url);
    await c.open();
    await c.hello('desktop');
    await c.request('rpc.invoke', { channel: 'x' });
    expect(closed).not.toHaveBeenCalled();
    c.close();
    await vi.waitFor(() => { expect(closed).toHaveBeenCalledTimes(1); });
  });

  it('dispatches to the handler and echoes the requestId', async () => {
    const c = new TestClient(url);
    await c.open();
    await c.hello();
    const res = await c.request('rpc.invoke', { channel: 'list_accounts' });
    expect(res).toMatchObject({ ok: true, result: { echoed: 'list_accounts' } });
    c.close();
  });

  it('turns a protocol-shaped throw into its code and everything else into INTERNAL without the message', async () => {
    const c = new TestClient(url);
    await c.open();
    await c.hello();
    expect(await c.request('session.resume', { sessionId: 'x' })).toMatchObject({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'no such session' },
    });
    const internal = await c.request('session.create', { projectId: 'p' });
    expect(internal).toMatchObject({ ok: false, error: { code: 'INTERNAL' } });
    expect(JSON.stringify(internal)).not.toContain('/Users/greg');
    c.close();
  });

  it('answers a non-JSON frame and a malformed message with an error push, not a dropped socket', async () => {
    const c = new TestClient(url);
    await c.open();
    await c.hello();
    c.sendRaw('not json');
    const e1 = await c.next((m) => m.type === 'error');
    expect(e1).toMatchObject({ code: 'MALFORMED_MESSAGE' });
    c.sendRaw(JSON.stringify({ type: 'session.explode', requestId: 'r-x' }));
    const e2 = await c.next((m) => m.type === 'error' && (m as { requestId?: string }).requestId === 'r-x');
    expect(e2).toMatchObject({ code: 'MALFORMED_MESSAGE', requestId: 'r-x' });
    const still = await c.request('project.list');
    expect(still).toMatchObject({ ok: true });
    c.close();
  });

  it('fans a session push out to subscribers only, and a broadcast to every greeted client', async () => {
    const a = new TestClient(url);
    const b = new TestClient(url);
    const lurker = new TestClient(url);
    await Promise.all([a.open(), b.open(), lurker.open()]);
    await a.hello('desktop');
    await b.hello('web');
    // lurker never says hello.

    await a.request('session.subscribe', { sessionId: 's1', fromSeq: 0 });

    server.pushToSession('s1', { type: 'event', sessionId: 's1', seq: 1, kind: 'transcript', payload: {} });
    server.pushToSession('s2', { type: 'event', sessionId: 's2', seq: 1, kind: 'transcript', payload: {} });
    server.broadcast({ type: 'channel', channel: 'rate-limits:updated', payload: null });

    await a.next((m) => m.type === 'channel');
    await b.next((m) => m.type === 'channel');
    await new Promise((r) => setTimeout(r, 20));

    expect(a.frames.filter((m) => m.type === 'event').map((m) => (m as { sessionId: string }).sessionId)).toEqual(['s1']);
    expect(b.frames.filter((m) => m.type === 'event')).toEqual([]);
    expect(b.frames.some((m) => m.type === 'channel')).toBe(true);
    expect(lurker.frames).toEqual([]);

    await a.request('session.unsubscribe', { sessionId: 's1' });
    server.pushToSession('s1', { type: 'event', sessionId: 's1', seq: 2, kind: 'transcript', payload: {} });
    await new Promise((r) => setTimeout(r, 20));
    expect(a.frames.filter((m) => m.type === 'event')).toHaveLength(1);

    a.close(); b.close(); lurker.close();
  });

  it('names the clients subscribed to a session, and forgets one that unsubscribes', async () => {
    const a = new TestClient(url);
    const b = new TestClient(url);
    await Promise.all([a.open(), b.open()]);
    await a.hello('desktop');
    await b.hello('web');
    await a.request('session.subscribe', { sessionId: 's1' });
    await b.request('session.subscribe', { sessionId: 's1' });

    expect(server.subscribers('s1').map((c) => c.clientKind).sort()).toEqual(['desktop', 'web']);
    expect(server.subscribers('s2')).toEqual([]);

    await b.request('session.unsubscribe', { sessionId: 's1' });
    expect(server.subscribers('s1').map((c) => c.clientKind)).toEqual(['desktop']);
    a.close(); b.close();
  });

  it('drops a client\'s subscriptions when its socket closes', async () => {
    const a = new TestClient(url);
    await a.open();
    await a.hello();
    await a.request('session.subscribe', { sessionId: 's1' });
    const closed = a.closed();
    a.close();
    await closed;
    await new Promise((r) => setTimeout(r, 20));
    expect(server.clients).toHaveLength(0);
    expect(() => server.pushToSession('s1', { type: 'event', sessionId: 's1', seq: 3, kind: 'transcript', payload: {} })).not.toThrow();
  });

  describe('http', () => {
    const fetchText = (path: string, method = 'GET') =>
      new Promise<{ status: number; body: string; type: string | undefined }>((res, rej) => {
        const req = httpGet(`${base}${path}`, { method }, (r) => {
          let body = '';
          r.on('data', (d: Buffer) => { body += d.toString(); });
          r.on('end', () => res({
            status: r.statusCode ?? 0,
            body,
            type: r.headers['content-type'],
          }));
        });
        req.on('error', rej);
      });

    it('serves /healthz, /api/sessions and /api/projects as JSON', async () => {
      const health = await fetchText('/healthz');
      expect(JSON.parse(health.body)).toEqual({ ok: true });
      expect(JSON.parse((await fetchText('/api/sessions')).body)).toEqual([{ sessionId: 's1' }]);
      expect(JSON.parse((await fetchText('/api/projects')).body)).toEqual([{ projectId: 'p1' }]);
    });

    it('serves the web root with an SPA fallback and refuses to escape it', async () => {
      expect((await fetchText('/')).body).toContain('OmniFex');
      expect((await fetchText('/assets/app.js')).type).toContain('text/javascript');
      expect((await fetchText('/sessions/abc')).body).toContain('OmniFex');
      expect((await fetchText('/assets/nope.js')).status).toBe(404);
      expect((await fetchText('/..%2f..%2fetc/passwd')).status).toBe(404);
    });

    it('404s unknown routes and 405s writes', async () => {
      expect((await fetchText('/api/nope.json')).status).toBe(404);
      expect((await fetchText('/healthz', 'POST')).status).toBe(405);
    });
  });
});
