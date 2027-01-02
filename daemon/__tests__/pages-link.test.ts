import { connect } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPagesLink, requestShowPage, type PagesLink } from '../services/pages/link';

let dir: string;
let link: PagesLink;
const show = vi.fn();
const make = (): PagesLink => createPagesLink({
  stateDir: dir, execPath: '/app/omnifexd', serverScript: '/app/build/pages-mcp.js', show,
});
const configFor = (sessionId: string, configDir = '/cfg/home') => {
  const path = link.spawnConfig(sessionId, configDir);
  if (!path) throw new Error('no config');
  const server = (JSON.parse(readFileSync(path, 'utf8')) as {
    mcpServers: Record<string, { command: string; args: string[]; env: Record<string, string> }>;
  }).mcpServers['omnifex-pages'];
  return { path, server, socket: server.env.OMNIFEX_PAGES_SOCKET, token: server.env.OMNIFEX_PAGES_TOKEN };
};

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'pl-'));
  show.mockReset().mockResolvedValue({ title: 'Lemonade sales' });
  link = make();
  await link.listen();
});
afterEach(async () => {
  await link.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('pages link', () => {
  it('passes a call on with the session and account its token belongs to', async () => {
    const a = configFor('s1', '/cfg/home');
    const b = configFor('s2', '/cfg/office');
    expect(a.server).toMatchObject({ command: '/app/omnifexd', args: ['/app/build/pages-mcp.js'] });
    await expect(requestShowPage(b.socket, b.token, { path: '/a.html', title: 'T', icon: 'map' })).resolves.toEqual({ ok: true, title: 'Lemonade sales' });
    expect(show.mock.calls).toEqual([[{ sessionId: 's2', configDir: '/cfg/office', path: '/a.html', title: 'T', icon: 'map' }]]);
    expect(a.token).not.toBe(b.token);
  });

  it('ignores a session or account named by the caller', async () => {
    const { socket, token } = configFor('s1');
    await requestShowPage(socket, token, { path: '/a.html', title: 'T', sessionId: 's9', configDir: '/cfg/office' } as never);
    expect(show.mock.calls[0][0]).toMatchObject({ sessionId: 's1', configDir: '/cfg/home' });
  });

  it('refuses a token it did not hand out, and one replaced by a newer launch', async () => {
    const old = configFor('s1');
    const now = configFor('s1');
    await expect(requestShowPage(now.socket, 'guess', { path: '/a.html', title: 'T' })).resolves.toMatchObject({ ok: false });
    await expect(requestShowPage(now.socket, old.token, { path: '/a.html', title: 'T' })).resolves.toMatchObject({ ok: false });
    expect(show).not.toHaveBeenCalled();
  });

  it('hands the reason for a refusal back', async () => {
    show.mockRejectedValue(new Error('not an .html file'));
    const { socket, token } = configFor('s1');
    await expect(requestShowPage(socket, token, { path: '/a.txt', title: 'T' })).resolves.toEqual({ ok: false, error: 'not an .html file' });
  });

  it('says so when OmniFex is not running', async () => {
    await expect(requestShowPage(join(dir, 'gone.sock'), 't', { path: '/a.html', title: 'T' })).resolves.toMatchObject({ ok: false, error: expect.stringMatching(/not running/) as string });
  });

  it('drops a request that is not JSON or is far too long', async () => {
    const { socket } = configFor('s1');
    for (const text of ['nonsense\n', 'x'.repeat(200_000)]) {
      const reply = await new Promise<string>((resolve) => {
        let out = '';
        const c = connect(socket, () => { c.write(text); });
        c.on('data', (d) => { out += d.toString(); });
        c.on('error', () => {});
        c.on('close', () => { resolve(out); });
      });
      expect(reply).not.toContain('"ok":true');
    }
    expect(show).not.toHaveBeenCalled();
  });

  it('keeps the socket and configs private, and never builds a file name from the session id', () => {
    const { path, socket } = configFor('../../escape');
    expect(statSync(socket).mode & 0o777).toBe(0o600);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(path.startsWith(join(dir, 'pages-mcp'))).toBe(true);
    expect(path).not.toContain('escape');
  });

  it('takes over from a daemon that died, clearing its configs', async () => {
    configFor('s1');
    await link.close();
    expect(existsSync(join(dir, 'pages.sock'))).toBe(false);
    writeFileSync(join(dir, 'pages.sock'), '');
    link = make();
    await link.listen();
    expect(readdirSync(join(dir, 'pages-mcp'))).toEqual([]);
    const { socket, token } = configFor('s1');
    await expect(requestShowPage(socket, token, { path: '/a.html', title: 'T' })).resolves.toMatchObject({ ok: true });
  });

  it('offers no tool when it is not listening', async () => {
    await link.close();
    expect(link.spawnConfig('s1', '/cfg/home')).toBeNull();
  });
});
