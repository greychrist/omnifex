import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';

import {
  loadServerConfig,
  DEFAULT_PORT,
} from '../remote/config';

describe('remote server config', () => {
  describe('loadServerConfig', () => {
    let dir: string;
    beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'omnifex-config-')); });
    afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

    it('listens on this Mac only, whatever the file says: there is no login', () => {
      const file = join(dir, 'server.json');
      expect(loadServerConfig({ file, env: {} })).toMatchObject({ host: '127.0.0.1', port: DEFAULT_PORT });
      for (const host of ['0.0.0.0', '100.101.102.103']) {
        writeFileSync(file, JSON.stringify({ host }));
        expect(loadServerConfig({ file, env: {} }).host).toBe('127.0.0.1');
      }
    });

    it('lets the file override port, webRoot, ringSize and the permission timeout', () => {
      const file = join(dir, 'server.json');
      writeFileSync(file, JSON.stringify({
        port: 5555,
        webRoot: '/srv/omnifex-web',
        ringSize: 100,
        permissionTimeoutMs: 60000,
      }));
      const cfg = loadServerConfig({ file, env: {} });
      expect(cfg).toMatchObject({
        port: 5555,
        webRoot: '/srv/omnifex-web',
        ringSize: 100,
        permissionTimeoutMs: 60000,
      });
    });

    it('defaults the permission timeout to never and the state dir under ~/.omnifex', () => {
      // `env: {}`: loadServerConfig falls back to process.env, so an exported
      // OMNIFEX_* variable would otherwise decide the result.
      const cfg = loadServerConfig({ file: join(dir, 'server.json'), env: {} });
      expect(cfg.permissionTimeoutMs).toBeNull();
      expect(cfg.stateDir).toBe(join(homedir(), '.omnifex'));
      expect(cfg.sessionsDir).toBe(join(homedir(), '.omnifex', 'sessions'));
      expect(cfg.projectsFile).toBe(join(homedir(), '.omnifex', 'projects.json'));
      expect(cfg.userDataDir).toBe(join(homedir(), 'Library', 'Application Support', 'OmniFex'));
    });

    it('lets OMNIFEX_STATE_DIR relocate everything for a throwaway run', () => {
      const cfg = loadServerConfig({
        file: join(dir, 'server.json'),
        env: { OMNIFEX_STATE_DIR: join(dir, 'state'), OMNIFEX_USER_DATA_DIR: join(dir, 'ud') },
      });
      expect(cfg.stateDir).toBe(join(dir, 'state'));
      expect(cfg.sessionsDir).toBe(join(dir, 'state', 'sessions'));
      expect(cfg.userDataDir).toBe(join(dir, 'ud'));
    });

    it('lets OMNIFEX_PORT move the daemon off the real port', () => {
      const cfg = loadServerConfig({
        file: join(dir, 'server.json'),
        env: { OMNIFEX_PORT: '47701' },
      });
      expect(cfg.port).toBe(47701);
    });

    it('lets OMNIFEX_PORT win over the file, and ignores a nonsense value', () => {
      const file = join(dir, 'server.json');
      writeFileSync(file, JSON.stringify({ port: 5555 }));
      expect(loadServerConfig({ file, env: { OMNIFEX_PORT: '47701' } }).port).toBe(47701);
      expect(loadServerConfig({ file, env: { OMNIFEX_PORT: 'nope' } }).port).toBe(5555);
      expect(loadServerConfig({ file, env: { OMNIFEX_PORT: '0' } }).port).toBe(5555);
    });

    it('rejects a port outside 1–65535 and ignores unknown keys', () => {
      const file = join(dir, 'server.json');
      writeFileSync(file, JSON.stringify({ port: 70000, mystery: true }));
      expect(() => loadServerConfig({ file, env: {} })).toThrow(/port/);
    });

    it('treats a corrupt file as an error, not as defaults', () => {
      const file = join(dir, 'server.json');
      writeFileSync(file, '{not json');
      expect(() => loadServerConfig({ file, env: {} })).toThrow(/server\.json/);
    });
  });
});
