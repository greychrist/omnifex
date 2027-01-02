import { mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPagesService, type PagesService } from '../services/pages/service';
import type { ClientContext } from '../../src/protocol/interfaces';

interface FakeClient extends ClientContext { pushes: { channel: string; payload: Record<string, unknown> }[] }

const client = (clientId: string): FakeClient => {
  const pushes: FakeClient['pushes'] = [];
  return {
    clientId, clientKind: 'web', pushes,
    send: (m: unknown) => { pushes.push(m as FakeClient['pushes'][number]); },
    subscribe: () => {}, unsubscribe: () => {}, onClose: () => {},
  } as unknown as FakeClient;
};

let dir: string;
let clients: FakeClient[];
let service: PagesService;
const make = (home = '/Users/someone'): PagesService => createPagesService({
  home,
  file: join(dir, 'pages.json'),
  accountOf: (configDir) => (configDir === '/cfg/home' ? { name: 'Home', color: 'blue', icon: 'home' } : null),
  sessionOf: (id) => (id === 's1' ? { id: 'cli-1', projectPath: '/p/stand' } : null),
  clients: () => clients,
  pollMs: 20,
  settleMs: 30,
});
const write = (name: string, text: string): string => {
  const p = join(dir, name);
  writeFileSync(p, text);
  return p;
};
const show = (path: string, over: Record<string, unknown> = {}) =>
  service.show({ sessionId: 's1', configDir: '/cfg/home', path, title: 'Lemonade sales', ...over });
const named = (c: FakeClient, channel: string) => c.pushes.filter((p) => p.channel === channel).map((p) => p.payload);

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'pages-')));
  clients = [client('mac'), client('browser')];
  service = make();
});
afterEach(() => {
  service.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('pages service', () => {
  it('registers a page and tells every client, without giving away its path', async () => {
    const page = await show(write('a.html', '<p>one</p>'), { icon: 'FileText' });
    expect(page).toMatchObject({ title: 'Lemonade sales', icon: 'file-text', account: { name: 'Home', color: 'blue', icon: 'home' } });
    for (const c of clients) expect(named(c, 'page-shown')).toEqual([expect.objectContaining({ page })]);
    expect(JSON.stringify(clients[0].pushes)).not.toContain(dir);
    await expect(service.get(page.id)).resolves.toMatchObject({ page, html: '<p>one</p>', problem: null });
  });

  it('says where a page is, with the home folder as ~, only when its content is asked for', async () => {
    const page = await show(write('a.html', 'x'));
    expect(page).not.toHaveProperty('location');
    expect(await service.get(page.id)).toMatchObject({ location: join(dir, 'a.html'), path: join(dir, 'a.html') });
    service.close();
    service = make(dir);
    expect(await service.get(page.id)).toMatchObject({ location: '~/a.html', path: join(dir, 'a.html') });
  });

  it('remembers the session and account that last showed a page, across a restart', async () => {
    const p = write('a.html', 'x');
    const { id } = await show(p);
    service.close();
    service = make();
    expect(await service.get(id)).toMatchObject({ session: { id: 'cli-1', projectPath: '/p/stand' }, configDir: '/cfg/home' });
    await show(p, { sessionId: 'unknown' });
    expect((await service.get(id))?.session).toBeNull();
  });

  it('keeps one page per file, whatever link it was reached through', async () => {
    const p = write('a.html', 'x');
    const first = await show(p);
    const again = await show(join(dir, '.', 'a.html'), { title: 'Renamed' });
    expect(again.id).toBe(first.id);
    expect(service.list()).toEqual([expect.objectContaining({ id: first.id, title: 'Renamed' })]);
    expect(again.shownAt).toBeGreaterThan(first.shownAt);
  });

  it('asks only the client that sent the last prompt to come to the front', async () => {
    service.noteSender('s1', clients[1]);
    await show(write('a.html', 'x'));
    expect(named(clients[0], 'page-shown')[0].focus).toBe(false);
    expect(named(clients[1], 'page-shown')[0].focus).toBe(true);
  });

  it('follows that client across a reconnect', async () => {
    service.noteSender('s1', clients[1]);
    clients = [clients[0], client('browser')];
    await show(write('a.html', 'x'));
    expect(named(clients[1], 'page-shown')[0].focus).toBe(true);
  });

  it('comes to the front on the only client when the sender is not connected, and on none of several', async () => {
    await show(write('a.html', 'x'));
    expect(clients.map((c) => named(c, 'page-shown')[0].focus)).toEqual([false, false]);
    clients = [client('mac')];
    await show(write('b.html', 'x'));
    expect(named(clients[0], 'page-shown')[0].focus).toBe(true);
  });

  it('refuses a bad file, an empty file and a blank title, and registers nothing', async () => {
    await expect(show(write('a.txt', 'x'))).rejects.toThrow(/\.html/);
    await expect(show(write('empty.html', ''))).rejects.toThrow(/empty/);
    await expect(show(write('a.html', 'x'), { title: ' \n ' })).rejects.toThrow(/title/);
    expect(service.list()).toEqual([]);
    expect(clients[0].pushes).toEqual([]);
  });

  it('flattens and shortens a title, and drops an icon that is not a name', async () => {
    const page = await show(write('a.html', 'x'), { title: `a\nb${'c'.repeat(300)}`, icon: '<svg>' });
    expect(page.title).toMatch(/^a bc+$/);
    expect(page.title.length).toBeLessThanOrEqual(120);
    expect(page.icon).toBeNull();
  });

  it('answers null for an id it never gave out, including a path', async () => {
    const p = write('a.html', 'x');
    await expect(service.get(p)).resolves.toBeNull();
    await expect(service.get('__proto__')).resolves.toBeNull();
  });

  it('comes back after a restart and reads the file as it is now', async () => {
    const p = write('a.html', 'before');
    const page = await show(p);
    service.close();
    writeFileSync(p, 'after');
    service = make();
    expect(service.list()).toEqual([page]);
    await expect(service.get(page.id)).resolves.toMatchObject({ html: 'after' });
  });

  it('keeps its file private and holds no page content in it', async () => {
    await show(write('a.html', 'SECRET-BODY'));
    expect(statSync(join(dir, 'pages.json')).mode & 0o777).toBe(0o600);
    expect(readFileSync(join(dir, 'pages.json'), 'utf8')).not.toContain('SECRET-BODY');
  });

  it('starts empty from an unreadable file, and skips records it cannot use', () => {
    writeFileSync(join(dir, 'pages.json'), 'not json');
    expect(make().list()).toEqual([]);
    writeFileSync(join(dir, 'pages.json'), JSON.stringify({ pages: [{ id: 1 }, { id: 'x', path: '/a.html', title: 't', icon: null, configDir: '/c', shownAt: 1 }] }));
    // Written before pages recorded their session.
    expect(make().list().map((p) => p.id)).toEqual(['x']);
  });
});

describe('a page that changes on disk', () => {
  it('announces an edit and a replacement by rename', async () => {
    const p = write('a.html', 'one');
    const { id } = await show(p);
    writeFileSync(p, 'two');
    await vi.waitFor(() => { expect(named(clients[0], 'page-changed')).toEqual([{ id }]); });
    renameSync(write('a.tmp', 'three'), p);
    await vi.waitFor(() => { expect(named(clients[0], 'page-changed')).toHaveLength(2); });
    await expect(service.get(id)).resolves.toMatchObject({ html: 'three' });
  });

  it('announces a missing file, then its return', async () => {
    const p = write('a.html', 'one');
    const { id } = await show(p);
    rmSync(p);
    await vi.waitFor(() => { expect(named(clients[0], 'page-changed')).toHaveLength(1); });
    await expect(service.get(id)).resolves.toMatchObject({ html: null, problem: 'missing' });
    writeFileSync(p, 'back');
    await vi.waitFor(() => { expect(named(clients[0], 'page-changed')).toHaveLength(2); });
  });

  it('says nothing when the file is touched but reads the same', async () => {
    const p = write('a.html', 'one');
    const { id } = await show(p);
    writeFileSync(p, 'one');
    await new Promise((r) => { setTimeout(r, 200); });
    expect(named(clients[0], 'page-changed')).toEqual([]);
    expect((await service.get(id))?.html).toBe('one');
  });

  it('watches a restored page once a client has asked for it', async () => {
    const p = write('a.html', 'one');
    const { id } = await show(p);
    service.close();
    service = make();
    await service.get(id);
    writeFileSync(p, 'two');
    await vi.waitFor(() => { expect(named(clients[0], 'page-changed')).toEqual([{ id }]); });
  });
});
