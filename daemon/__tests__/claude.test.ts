import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createDatabase, type Database } from '../services/database';
import { createAccountsService, type AccountsService } from '../services/accounts';
import { createClaudeService, type ClaudeService } from '../services/claude';
import { createProjectPinsService } from '../services/project-pins';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

describe('claude service', () => {
  let db: Database;
  let accounts: AccountsService;
  let service: ClaudeService;
  let tmpDir: string;

  beforeEach(() => {
    db = createDatabase(':memory:');
    accounts = createAccountsService(db);
    service = createClaudeService(db, accounts);
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-test-'));
  });

  afterEach(() => {
    db.close();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  });

  describe('getHomeDirectory', () => {
    it('returns a non-empty string', () => {
      const home = service.getHomeDirectory();
      expect(typeof home).toBe('string');
      expect(home.length).toBeGreaterThan(0);
    });
  });

  describe('listProjects', () => {
    it('returns an array when no accounts exist', async () => {
      const projects = await service.listProjects();
      expect(Array.isArray(projects)).toBe(true);
    });

    it('returns an array when accounts exist but config dirs are empty', async () => {
      const configDir = path.join(tmpDir, '.claude-test');
      fs.mkdirSync(configDir, { recursive: true });
      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      expect(Array.isArray(projects)).toBe(true);
    });

    it('discovers projects from account config dir', async () => {
      const configDir = path.join(tmpDir, '.claude-test');
      const projectId = '-home-user-myproject';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });

      const sessionFile = path.join(projectDir, 'abc123.jsonl');
      fs.writeFileSync(sessionFile, JSON.stringify({ type: 'system', content: 'init' }) + '\n');

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      expect(projects.length).toBeGreaterThanOrEqual(1);
      const found = projects.find((p) => p.id === projectId);
      expect(found).toBeDefined();
    });

    it('does not list the summary scratch dir as a project', async () => {
      const configDir = path.join(tmpDir, '.claude-scratch');
      const scratchId = '-private-var-folders-06-x-T-omnifex-summary-scratch';
      fs.mkdirSync(path.join(configDir, 'projects', scratchId), { recursive: true });
      fs.writeFileSync(path.join(configDir, 'projects', scratchId, 'u.jsonl'), '{}\n');
      accounts.createAccount({ name: 'Scratch', configDir });

      const projects = await service.listProjects();
      expect(projects.find((p) => p.id === scratchId)).toBeUndefined();
    });

    it('does not report new activity when a session file is only touched', async () => {
      // The CLI touches a session file on reopen and resume without appending; size
      // is the discriminator.
      const configDir = path.join(tmpDir, '.claude-touch');
      const projectDir = path.join(configDir, 'projects', '-home-user-touched');
      fs.mkdirSync(projectDir, { recursive: true });
      const sessionFile = path.join(projectDir, 'abc123.jsonl');
      fs.writeFileSync(sessionFile, JSON.stringify({ type: 'system' }) + '\n');
      accounts.createAccount({ name: 'Touch', configDir });

      const before = (await service.listProjects())
        .find((p) => p.id === '-home-user-touched');
      expect(before?.most_recent_session).toBeDefined();

      const later = new Date(Date.now() + 3600_000);
      fs.utimesSync(sessionFile, later, later);

      const after = (await service.listProjects())
        .find((p) => p.id === '-home-user-touched');
      expect(after?.most_recent_session).toBe(before?.most_recent_session);
    });

    it('reports new activity when a session file actually grows', async () => {
      const configDir = path.join(tmpDir, '.claude-append');
      const projectDir = path.join(configDir, 'projects', '-home-user-appended');
      fs.mkdirSync(projectDir, { recursive: true });
      const sessionFile = path.join(projectDir, 'abc123.jsonl');
      fs.writeFileSync(sessionFile, JSON.stringify({ type: 'system' }) + '\n');
      accounts.createAccount({ name: 'Append', configDir });

      const before = (await service.listProjects())
        .find((p) => p.id === '-home-user-appended');

      fs.appendFileSync(sessionFile, JSON.stringify({ type: 'user' }) + '\n');
      const later = new Date(Date.now() + 3600_000);
      fs.utimesSync(sessionFile, later, later);

      const after = (await service.listProjects())
        .find((p) => p.id === '-home-user-appended');
      expect(after?.most_recent_session).toBeGreaterThan(before?.most_recent_session ?? 0);
    });

    it('stamps pinned onto projects, reading the pins table', async () => {
      const configDir = path.join(tmpDir, '.claude-pins');
      const projectId = '-home-user-pinned';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        JSON.stringify({ type: 'user', cwd: '/home/user/pinned' }) + '\n',
      );
      accounts.createAccount({ name: 'Test', configDir });

      const before = await service.listProjects();
      expect(before.find((p) => p.id === projectId)?.pinned).toBe(false);

      createProjectPinsService(db).setPinned('/home/user/pinned', true);

      const after = await service.listProjects();
      expect(after.find((p) => p.id === projectId)?.pinned).toBe(true);
    });

    it('setProjectPinned toggles the pin visible to listProjects', async () => {
      const configDir = path.join(tmpDir, '.claude-toggle');
      const projectId = '-home-user-toggle';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        JSON.stringify({ type: 'user', cwd: '/home/user/toggle' }) + '\n',
      );
      accounts.createAccount({ name: 'Test', configDir });

      service.setProjectPinned({ projectPath: '/home/user/toggle', pinned: true });
      expect((await service.listProjects()).find((p) => p.id === projectId)?.pinned).toBe(true);

      service.setProjectPinned({ projectPath: '/home/user/toggle', pinned: false });
      expect((await service.listProjects()).find((p) => p.id === projectId)?.pinned).toBe(false);
    });

    it('setProjectHidden removes the project from listProjects without touching its files', async () => {
      const configDir = path.join(tmpDir, '.claude-hide');
      const projectDir = path.join(configDir, 'projects', '-home-user-hide');
      fs.mkdirSync(projectDir, { recursive: true });
      const sessionFile = path.join(projectDir, 'sess.jsonl');
      fs.writeFileSync(sessionFile, JSON.stringify({ type: 'user', cwd: '/home/user/hide' }) + '\n');
      accounts.createAccount({ name: 'Test', configDir });

      service.setProjectHidden({ projectPath: '/home/user/hide', hidden: true });
      expect((await service.listProjects()).some((p) => p.path === '/home/user/hide')).toBe(false);
      expect(fs.existsSync(sessionFile)).toBe(true);

      service.setProjectHidden({ projectPath: '/home/user/hide', hidden: false });
      expect((await service.listProjects()).some((p) => p.path === '/home/user/hide')).toBe(true);
    });

    it('hiding a project unpins it', async () => {
      service.setProjectPinned({ projectPath: '/home/user/hidepin', pinned: true });
      service.setProjectHidden({ projectPath: '/home/user/hidepin', hidden: true });
      expect(createProjectPinsService(db).isPinned('/home/user/hidepin')).toBe(false);
    });

    it('listHiddenProjects returns exactly the hidden projects', async () => {
      const configDir = path.join(tmpDir, '.claude-hidden-list');
      for (const name of ['shown', 'gone']) {
        const dir = path.join(configDir, 'projects', `-home-user-${name}`);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 's.jsonl'), JSON.stringify({ type: 'user', cwd: `/home/user/${name}` }) + '\n');
      }
      accounts.createAccount({ name: 'Test', configDir });

      service.setProjectHidden({ projectPath: '/home/user/gone', hidden: true });

      const hiddenList = await service.listHiddenProjects();
      expect(hiddenList.map((p) => p.path)).toEqual(['/home/user/gone']);
      expect(hiddenList[0].sessions).toEqual(['s']);
    });

    it('listHiddenProjects keeps a hidden path that has no transcripts yet', async () => {
      service.setProjectHidden({ projectPath: '/home/user/empty', hidden: true });
      const hiddenList = await service.listHiddenProjects();
      expect(hiddenList.map((p) => p.path)).toEqual(['/home/user/empty']);
      expect(hiddenList[0].sessions).toEqual([]);
    });

    it('reports whether each project folder still exists', async () => {
      const configDir = path.join(tmpDir, '.claude-exists');
      const present = path.join(tmpDir, 'present');
      fs.mkdirSync(present);
      const missing = path.join(tmpDir, 'missing');
      for (const p of [present, missing]) {
        const dir = path.join(configDir, 'projects', p.replace(/[^a-zA-Z0-9]/g, '-'));
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 's.jsonl'), JSON.stringify({ type: 'user', cwd: p }) + '\n');
      }
      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      expect(projects.find((p) => p.path === present)?.path_exists).toBe(true);
      expect(projects.find((p) => p.path === missing)?.path_exists).toBe(false);
    });

    it('skips the CLI\'s connector-downloads folder, which sits beside the project\'s own', async () => {
      const configDir = path.join(tmpDir, '.claude-connector');
      const project = path.join(tmpDir, 'win');
      const key = project.replace(/[^a-zA-Z0-9]/g, '-');
      const dir = path.join(configDir, 'projects', key);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 's.jsonl'), JSON.stringify({ type: 'user', cwd: project }) + '\n');
      fs.mkdirSync(path.join(configDir, 'projects', `${key}.fa950eb612b70804`, 'connector-downloads'), { recursive: true });
      accounts.createAccount({ name: 'Test', configDir });

      expect((await service.listProjects()).map((p) => p.path)).toEqual([project]);
    });

    describe('directories that resolve to the same path', () => {
      const REAL = '/Users/greg/Repos/work/pi-tuitive';

      function makeTwoDirs(configDir: string): void {
        const dirs: [string, number][] = [
          ['-Users-greg-Repos-work-pi-tuitive', 18],
          ['-Users-greg-Repos-work-pi-tuitive-fe', 1],
        ];
        for (const [id, count] of dirs) {
          const d = path.join(configDir, 'projects', id);
          fs.mkdirSync(d, { recursive: true });
          for (let i = 0; i < count; i++) {
            const f = path.join(d, `${id}-s${i}.jsonl`);
            fs.writeFileSync(f, JSON.stringify({ type: 'user', cwd: REAL }) + '\n');
            const when = id.endsWith('-fe') ? new Date('2026-07-01') : new Date('2026-07-14');
            fs.utimesSync(f, when, when);
          }
        }
      }

      it('lists one row per real project, merging every contributing dir', async () => {
        const configDir = path.join(tmpDir, '.claude-merge');
        makeTwoDirs(configDir);
        accounts.createAccount({ name: 'Work', configDir });

        const rows = (await service.listProjects()).filter((p) => p.path === REAL);
        expect(rows).toHaveLength(1);
        expect(rows[0].sessions).toHaveLength(19);
        expect(rows[0].id).toBe('-Users-greg-Repos-work-pi-tuitive');
      });

      it('reports the newest activity across the merged dirs', async () => {
        const configDir = path.join(tmpDir, '.claude-merge2');
        makeTwoDirs(configDir);
        accounts.createAccount({ name: 'Work', configDir });

        const row = (await service.listProjects()).find((p) => p.path === REAL);
        const jul14 = Math.floor(new Date('2026-07-14').getTime() / 1000);
        expect(row?.most_recent_session).toBe(jul14);
      });

      it('getProjectSessions returns sessions from every contributing dir', async () => {
        const configDir = path.join(tmpDir, '.claude-merge3');
        makeTwoDirs(configDir);
        const acct = accounts.createAccount({ name: 'Work', configDir });
        accounts.addPathRule(acct.id, '/Users/greg/Repos/work');

        const sessions = await service.getProjectSessions(
          '-Users-greg-Repos-work-pi-tuitive',
          REAL,
        );
        expect(sessions).toHaveLength(19);
      });

      // The CLI can write one session id into both a worktree's encoded dir and the
      // project root's.
      it('dedups a session id that appears in more than one contributing dir, keeping the newer copy', async () => {
        const configDir = path.join(tmpDir, '.claude-dupsession');
        const rootId = '-Users-greg-Repos-work-pi-tuitive';
        const worktreeId = '-Users-greg-Repos-work-pi-tuitive--claude-worktrees-PI-272-289';

        const rootDir = path.join(configDir, 'projects', rootId);
        const worktreeDir = path.join(configDir, 'projects', worktreeId);
        fs.mkdirSync(rootDir, { recursive: true });
        fs.mkdirSync(worktreeDir, { recursive: true });

        const oldFile = path.join(rootDir, 'dup-session.jsonl');
        const newFile = path.join(worktreeDir, 'dup-session.jsonl');

        fs.writeFileSync(
          oldFile,
          JSON.stringify({
            type: 'user',
            cwd: REAL,
            timestamp: '2026-07-01T00:00:00.000Z',
            message: { content: 'stale root copy' },
          }) + '\n',
        );
        fs.writeFileSync(
          newFile,
          JSON.stringify({
            type: 'user',
            cwd: REAL,
            timestamp: '2026-07-14T00:00:00.000Z',
            message: { content: 'fresh worktree copy' },
          }) + '\n',
        );
        const oldWhen = new Date('2026-07-01');
        const newWhen = new Date('2026-07-14');
        fs.utimesSync(oldFile, oldWhen, oldWhen);
        fs.utimesSync(newFile, newWhen, newWhen);

        const acct = accounts.createAccount({ name: 'Work', configDir });
        accounts.addPathRule(acct.id, '/Users/greg/Repos/work');

        const sessions = await service.getProjectSessions(rootId, REAL);
        const dups = sessions.filter((s) => s.id === 'dup-session');
        expect(dups).toHaveLength(1);
        expect(dups[0].last_timestamp).toBe('2026-07-14T00:00:00.000Z');
      });

      it('opens a session that lives in a secondary dir', async () => {
        const configDir = path.join(tmpDir, '.claude-merge5');
        makeTwoDirs(configDir);
        const acct = accounts.createAccount({ name: 'Work', configDir });
        accounts.addPathRule(acct.id, '/Users/greg/Repos/work');

        const history = await service.loadSessionHistory(
          '-Users-greg-Repos-work-pi-tuitive-fe-s0',
          '-Users-greg-Repos-work-pi-tuitive',
          REAL,
        );
        expect(history.length).toBeGreaterThan(0);
      });

      it('keeps genuinely distinct projects separate', async () => {
        const configDir = path.join(tmpDir, '.claude-distinct');
        for (const [id, cwd] of [
          ['-Users-greg-a-pi-tuitive', '/Users/greg/a/pi-tuitive'],
          ['-Users-greg-b-pi-tuitive', '/Users/greg/b/pi-tuitive'],
        ]) {
          const d = path.join(configDir, 'projects', id);
          fs.mkdirSync(d, { recursive: true });
          fs.writeFileSync(path.join(d, 's.jsonl'), JSON.stringify({ type: 'user', cwd }) + '\n');
        }
        accounts.createAccount({ name: 'W', configDir });

        const rows = (await service.listProjects()).filter((p) => p.path.endsWith('/pi-tuitive'));
        expect(rows).toHaveLength(2);
      });
    });

    // The CLI's project-dir encoding is lossy; only a JSONL `cwd` knows where the
    // dashes really are.
    it('recovers a project path with literal dashes from the JSONL cwd field', async () => {
      const configDir = path.join(tmpDir, '.claude-recover');
      const projectId = '-Users-greg-Repos-work-pi-tuitive-fe';
      const realPath = '/Users/greg/Repos/work/pi-tuitive-fe';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });

      const sessionFile = path.join(projectDir, 'sess-1.jsonl');
      fs.writeFileSync(
        sessionFile,
        JSON.stringify({ type: 'user', cwd: realPath, message: { role: 'user', content: 'hi' } }) + '\n',
      );

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      const found = projects.find((p) => p.id === projectId);
      expect(found).toBeDefined();
      expect(found!.path).toBe(realPath);
    });

    // After a folder rename the CLI keeps writing to the same encoded dir with the
    // new cwd.
    it('prefers the newest JSONL cwd so a folder rename is reflected immediately', async () => {
      const configDir = path.join(tmpDir, '.claude-rename');
      const projectId = '-Users-greg-Repos-personal-omnifex';
      const oldPath = '/Users/greg/Repos/personal/greychrist';
      const newPath = '/Users/greg/Repos/personal/omnifex';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });

      const olderFile = path.join(projectDir, '00000000-old-session.jsonl');
      fs.writeFileSync(
        olderFile,
        JSON.stringify({ type: 'user', cwd: oldPath, message: { role: 'user', content: 'old' } }) + '\n',
      );
      const olderTime = new Date('2026-01-01T00:00:00Z');
      fs.utimesSync(olderFile, olderTime, olderTime);

      const newerFile = path.join(projectDir, 'ffffffff-new-session.jsonl');
      fs.writeFileSync(
        newerFile,
        JSON.stringify({ type: 'user', cwd: newPath, message: { role: 'user', content: 'new' } }) + '\n',
      );
      const newerTime = new Date('2026-05-01T00:00:00Z');
      fs.utimesSync(newerFile, newerTime, newerTime);

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      const found = projects.find((p) => p.id === projectId);
      expect(found).toBeDefined();
      expect(found!.path).toBe(newPath);
    });

    it('falls back to naive decode when no JSONL exists in the project dir', async () => {
      const configDir = path.join(tmpDir, '.claude-empty');
      const projectId = '-Users-greg-myproject';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      const found = projects.find((p) => p.id === projectId);
      expect(found).toBeDefined();
      expect(found!.path).toBe('/Users/greg/myproject');
    });

    it('falls back to naive decode when JSONL has no cwd field', async () => {
      const configDir = path.join(tmpDir, '.claude-no-cwd');
      const projectId = '-Users-greg-myproject';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        JSON.stringify({ type: 'system', subtype: 'init' }) + '\n',
      );

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      const found = projects.find((p) => p.id === projectId);
      expect(found!.path).toBe('/Users/greg/myproject');
    });

    it('falls back to naive decode when JSONL is corrupt', async () => {
      const configDir = path.join(tmpDir, '.claude-corrupt');
      const projectId = '-Users-greg-myproject';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        'not valid json at all\n',
      );

      accounts.createAccount({ name: 'Test', configDir });

      const projects = await service.listProjects();
      const found = projects.find((p) => p.id === projectId);
      expect(found!.path).toBe('/Users/greg/myproject');
    });
  });

  describe('loadSessionHistory', () => {
    it('throws NoAccountError when projectPath cannot be resolved to an account', async () => {
      await expect(
        service.loadSessionHistory('nonexistent', 'nonexistent-project'),
      ).rejects.toThrow(/no claude account/i);
    });

    it('returns empty array when the resolved account has no JSONL for the session', async () => {
      const configDir = path.join(tmpDir, '.claude-no-jsonl');
      const projectPath = path.join(tmpDir, 'no-jsonl-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const account = accounts.createAccount({ name: 'Test', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const result = await service.loadSessionHistory('ghost', projectId, projectPath);
      expect(result).toEqual([]);
    });

    it('parses a valid jsonl session file', async () => {
      const configDir = path.join(tmpDir, '.claude-test');
      const projectPath = path.join(tmpDir, 'test-project');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionId = 'session-001';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });

      const sessionFile = path.join(projectDir, `${sessionId}.jsonl`);
      const lines = [
        JSON.stringify({ type: 'system', subtype: 'init', session_id: sessionId }),
        JSON.stringify({ type: 'human', content: 'hello' }),
        'invalid json line',
        JSON.stringify({ type: 'assistant', content: 'hi' }),
      ].join('\n');
      fs.writeFileSync(sessionFile, lines);

      const account = accounts.createAccount({ name: 'Test', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const result = await service.loadSessionHistory(sessionId, projectId, projectPath);
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(3);
    });

    it('drops request-replay records (api-request*) before they reach the renderer', async () => {
      const configDir = path.join(tmpDir, '.claude-replay');
      const projectPath = path.join(tmpDir, 'replay-project');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 's.jsonl'),
        [
          JSON.stringify({ type: 'user', message: { content: 'hi' } }),
          JSON.stringify({ type: 'api-request', params: { model: 'x' } }),
          JSON.stringify({ type: 'api-request-shape', system: [] }),
          JSON.stringify({ type: 'api-request-blob', message: { role: 'user' } }),
          JSON.stringify({ type: 'assistant', message: { content: [] } }),
        ].join('\n'),
      );
      const account = accounts.createAccount({ name: 'Replay', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const result = await service.loadSessionHistory('s', projectId, projectPath);
      expect((result as { type: string }[]).map((r) => r.type)).toEqual(['user', 'assistant']);
    });

    it('streams a multi-chunk transcript without a sync read, keeping order and filtering', async () => {
      const configDir = path.join(tmpDir, '.claude-big');
      const projectPath = path.join(tmpDir, 'big-project');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const pad = 'é'.repeat(3000); // multibyte, so chunk edges split characters
      const expected: unknown[] = [];
      const lines: string[] = [];
      for (let i = 0; i < 2000; i++) {
        const rec = { type: 'assistant', i, pad };
        expected.push(rec);
        lines.push(JSON.stringify(rec));
        if (i % 97 === 0) lines.push('{not json');
        if (i % 89 === 0) lines.push('   ');
        if (i % 83 === 0) lines.push(JSON.stringify({ type: 'api-request', params: {} }));
      }
      // CRLF on one line and no trailing newline on the last.
      lines.push(`${JSON.stringify({ type: 'user', last: true })}\r`);
      expected.push({ type: 'user', last: true });
      const file = path.join(projectDir, 'big.jsonl');
      fs.writeFileSync(file, lines.join('\n'));
      const account = accounts.createAccount({ name: 'Big', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const readSync = vi.spyOn(fs, 'readFileSync');
      const exists = vi.spyOn(fs, 'existsSync');
      try {
        const result = await service.loadSessionHistory('big', projectId, projectPath);
        expect(result).toEqual(expected);
        expect(readSync.mock.calls.some(([p]) => p === file)).toBe(false);
        expect(exists.mock.calls.some(([p]) => p === file)).toBe(false);
      } finally {
        readSync.mockRestore();
        exists.mockRestore();
      }
    });
  });


  describe('readClaudeMdFile', () => {
    it('returns empty string for missing file', async () => {
      const result = await service.readClaudeMdFile('/nonexistent/CLAUDE.md');
      expect(result).toBe('');
    });

    it('returns file content for existing file', async () => {
      const filePath = path.join(tmpDir, 'CLAUDE.md');
      fs.writeFileSync(filePath, '# Hello World');

      const result = await service.readClaudeMdFile(filePath);
      expect(result).toBe('# Hello World');
    });
  });

  describe('saveClaudeMdFile', () => {
    it('creates file and reads back content', async () => {
      const filePath = path.join(tmpDir, 'CLAUDE.md');
      const content = '# My Project\n\nSome instructions.';

      await service.saveClaudeMdFile(filePath, content);

      const readBack = await service.readClaudeMdFile(filePath);
      expect(readBack).toBe(content);
    });

    it('creates nested directories if needed', async () => {
      const filePath = path.join(tmpDir, 'nested', 'dir', 'CLAUDE.md');
      await service.saveClaudeMdFile(filePath, 'content');
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  describe('getClaudeSettings', () => {
    it('returns empty object for missing settings file', async () => {
      const result = await service.getClaudeSettings({
        configDir: path.join(tmpDir, 'nonexistent'),
      });
      expect(typeof result).toBe('object');
      expect(result).not.toBeNull();
    });

    it('reads settings from a config dir', async () => {
      const configDir = path.join(tmpDir, '.claude-test');
      fs.mkdirSync(configDir, { recursive: true });
      fs.writeFileSync(
        path.join(configDir, 'settings.json'),
        JSON.stringify({ theme: 'dark' }),
      );

      const result = await service.getClaudeSettings({ configDir });
      expect((result as any).theme).toBe('dark');
    });
  });

  describe('saveClaudeSettings', () => {
    it('writes and reads back settings', async () => {
      const configDir = path.join(tmpDir, '.claude-settings-test');
      fs.mkdirSync(configDir, { recursive: true });

      const settings = { theme: 'light', fontSize: 14 };
      await service.saveClaudeSettings(settings, { configDir });

      const readBack = await service.getClaudeSettings({ configDir });
      expect((readBack as any).theme).toBe('light');
      expect((readBack as any).fontSize).toBe(14);
    });
  });

  describe('checkClaudeVersion', () => {
    it('returns an object with installed boolean', async () => {
      const result = await service.checkClaudeVersion();
      expect(typeof result).toBe('object');
      expect(result).not.toBeNull();
      expect(typeof result.installed).toBe('boolean');
    });

    it('returns version string or null', async () => {
      const result = await service.checkClaudeVersion();
      expect(result.version === null || typeof result.version === 'string').toBe(true);
    });

    it('returns path string or null', async () => {
      const result = await service.checkClaudeVersion();
      expect(result.path === null || typeof result.path === 'string').toBe(true);
    });

    it('finds claude on PATH and reads its version', async () => {
      const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-claude-path-'));
      const fake = path.join(bin, 'claude');
      fs.writeFileSync(fake, '#!/bin/sh\necho "9.9.9 (Claude Code)"\n', { mode: 0o755 });
      const realPath = process.env.PATH;
      process.env.PATH = `${bin}${path.delimiter}/bin`;
      try {
        const result = await service.checkClaudeVersion();
        expect(result).toMatchObject({ installed: true, path: fake });
        expect(result.version).toContain('9.9.9');
      } finally {
        process.env.PATH = realPath;
        fs.rmSync(bin, { recursive: true, force: true });
      }
    });
  });

  describe('getHooksConfig / updateHooksConfig', () => {
    it('returns empty object for missing hooks', async () => {
      const result = await service.getHooksConfig('user', {
        configDir: path.join(tmpDir, 'nonexistent'),
      });
      expect(typeof result).toBe('object');
    });

    it('round-trips hooks config', async () => {
      const configDir = path.join(tmpDir, '.claude-hooks-test');
      fs.mkdirSync(configDir, { recursive: true });

      const hooks = { PreToolUse: [{ matcher: 'bash', hooks: [{ type: 'command', command: 'echo hi' }] }] };
      await service.updateHooksConfig('user', hooks, { configDir });

      const result = await service.getHooksConfig('user', { configDir });
      expect(result).toEqual(hooks);
    });

    it('getHooksConfig throws for user scope when configDir is missing', async () => {
      await expect(service.getHooksConfig('user')).rejects.toThrow(/configDir is required/i);
      await expect(service.getHooksConfig('user', {})).rejects.toThrow(/configDir is required/i);
    });

    it('updateHooksConfig throws for user scope when configDir is missing', async () => {
      await expect(service.updateHooksConfig('user', {})).rejects.toThrow(/configDir is required/i);
      await expect(service.updateHooksConfig('user', {}, {})).rejects.toThrow(/configDir is required/i);
    });
  });

  describe('validateHookCommand', () => {
    it('returns valid=true for non-empty command', () => {
      const result = service.validateHookCommand('echo hello');
      expect(result.valid).toBe(true);
    });

    it('returns valid=false for empty command', () => {
      const result = service.validateHookCommand('');
      expect(result.valid).toBe(false);
    });
  });

  describe('getMergedHooksConfig', () => {
    it('returns an object', async () => {
      const result = await service.getMergedHooksConfig('/some/project/path', { configDir: tmpDir });
      expect(typeof result).toBe('object');
    });

    it('throws when configDir is missing (no silent fallback to ~/.claude)', async () => {
      await expect(service.getMergedHooksConfig('/some/project')).rejects.toThrow(/configDir is required/i);
      await expect(service.getMergedHooksConfig('/some/project', {})).rejects.toThrow(/configDir is required/i);
    });
  });

  describe('createProject', () => {
    it('creates the project directory inside the resolved account config dir', () => {
      const configDir = path.join(tmpDir, '.claude-create');
      fs.mkdirSync(configDir, { recursive: true });
      const account = accounts.createAccount({ name: 'Test', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const projectPath = path.join(tmpDir, 'brand-new');
      const project = service.createProject(projectPath);

      expect(project.path).toBe(projectPath);
      expect(project.account_id).toBe(account.id);
      expect(project.account_name).toBe('Test');
      // The CLI dashes EVERY non-alphanumeric character; macOS temp dirs contain an
      // underscore, so the two forms differ here.
      expect(project.id).toBe(projectPath.replace(/[^a-zA-Z0-9]/g, '-'));
      expect(fs.existsSync(path.join(configDir, 'projects', project.id))).toBe(true);
    });

    it('brings a removed project back when its folder is opened again', async () => {
      const configDir = path.join(tmpDir, '.claude-readd');
      fs.mkdirSync(configDir, { recursive: true });
      const account = accounts.createAccount({ name: 'Test', configDir });
      accounts.addPathRule(account.id, tmpDir);
      const projectPath = path.join(tmpDir, 'readd');
      const projectDir = path.join(configDir, 'projects', projectPath.replace(/[^a-zA-Z0-9]/g, '-'));
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(path.join(projectDir, 'sess.jsonl'), JSON.stringify({ type: 'user', cwd: projectPath }) + '\n');

      service.setProjectHidden({ projectPath, hidden: true });
      expect((await service.listProjects()).some((p) => p.path === projectPath)).toBe(false);

      service.createProject(projectPath);
      expect((await service.listProjects()).some((p) => p.path === projectPath)).toBe(true);
    });

    it('throws when no account resolves for the project', () => {
      const projectPath = path.join(tmpDir, 'unresolved');
      expect(() => service.createProject(projectPath)).toThrow(/No account resolved/);
    });
  });

  describe('warmSessionMetadata', () => {
    it('reads every transcript once into the persisted cache', async () => {
      const configDir = path.join(tmpDir, '.claude-warm');
      for (const [proj, sess] of [['-a-one', 's1'], ['-a-one', 's2'], ['-b-two', 's3']]) {
        const dir = path.join(configDir, 'projects', proj);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, `${sess}.jsonl`), JSON.stringify({ type: 'ai-title', aiTitle: sess }) + '\n');
      }
      accounts.createAccount({ name: 'Warm', configDir });

      const result = await service.warmSessionMetadata();
      expect(result.files).toBe(3);
      const rows = db.raw.prepare('SELECT ai_title FROM session_metadata_cache ORDER BY ai_title').all() as { ai_title: string }[];
      expect(rows.map((r) => r.ai_title)).toEqual(['s1', 's2', 's3']);
    });
  });

  describe('getProjectSessions', () => {
    it('throws NoAccountError when no projectPath is provided (cannot resolve)', async () => {
      await expect(
        service.getProjectSessions('no-such-project'),
      ).rejects.toThrow(/no claude account/i);
    });

    it('returns empty array when the resolved account has no sessions on disk yet', async () => {
      const configDir = path.join(tmpDir, '.claude-empty');
      const projectPath = path.join(tmpDir, 'empty-project');
      const projectId = projectPath.replace(/\//g, '-');
      const account = accounts.createAccount({ name: 'Empty', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const result = await service.getProjectSessions(projectId, projectPath);
      expect(result).toEqual([]);
    });

    it('lists every session in the project, without a first-prompt preview', async () => {
      const configDir = path.join(tmpDir, '.claude-sessions');
      const projectPath = path.join(tmpDir, 'sessions-test');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const account = accounts.createAccount({ name: 'SessionsTest', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const sessionA = path.join(projectDir, 'sess-a.jsonl');
      fs.writeFileSync(
        sessionA,
        [
          JSON.stringify({ type: 'system', subtype: 'init' }),
          JSON.stringify({
            type: 'user',
            message: { content: 'Hello world from session A' },
          }),
        ].join('\n'),
      );

      const sessionB = path.join(projectDir, 'sess-b.jsonl');
      fs.writeFileSync(
        sessionB,
        [
          JSON.stringify({
            type: 'user',
            message: {
              content: [
                { type: 'image', source: 'x' },
                { type: 'text', text: 'Array content body' },
              ],
            },
          }),
        ].join('\n'),
      );

      const sessionC = path.join(projectDir, 'sess-c.jsonl');
      fs.writeFileSync(
        sessionC,
        [
          JSON.stringify({
            type: 'user',
            isMeta: true,
            message: { content: 'meta noise' },
          }),
          JSON.stringify({
            type: 'user',
            message: { content: 'Real first user message' },
          }),
        ].join('\n'),
      );

      const sessionD = path.join(projectDir, 'sess-d.jsonl');
      fs.writeFileSync(
        sessionD,
        [
          JSON.stringify({
            type: 'user',
            message: { content: '<system-reminder>ignore me</system-reminder>' },
          }),
          JSON.stringify({
            type: 'user',
            message: { content: '<local-command-caveat>ignore too</local-command-caveat>' },
          }),
        ].join('\n'),
      );

      const sessions = await service.getProjectSessions(projectId, projectPath);

      expect(sessions).toHaveLength(4);
      for (const s of sessions) expect('first_message' in s).toBe(false);
      for (const s of sessions) {
        expect(s.project_id).toBe(projectId);
        expect(typeof s.last_timestamp).toBe('string');
      }
    });

    // The CLI rewrites `ai-title` every turn; the last one wins.
    it('extracts the CLI-generated ai-title, taking the last one written', async () => {
      const configDir = path.join(tmpDir, '.claude-titles');
      const projectPath = path.join(tmpDir, 'titles-test');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const account = accounts.createAccount({ name: 'TitlesTest', configDir });
      accounts.addPathRule(account.id, tmpDir);

      fs.writeFileSync(
        path.join(projectDir, 'sess-titled.jsonl'),
        [
          JSON.stringify({ type: 'user', message: { content: 'first prompt' } }),
          JSON.stringify({ type: 'ai-title', aiTitle: 'Early guess', sessionId: 'x' }),
          JSON.stringify({ type: 'assistant', message: { content: [] } }),
          JSON.stringify({ type: 'ai-title', aiTitle: 'Duplicate user prompt', sessionId: 'x' }),
        ].join('\n'),
      );

      fs.writeFileSync(
        path.join(projectDir, 'sess-untitled.jsonl'),
        JSON.stringify({ type: 'user', message: { content: 'untitled prompt' } }),
      );

      fs.writeFileSync(
        path.join(projectDir, 'sess-malformed.jsonl'),
        [
          JSON.stringify({ type: 'user', message: { content: 'prompt' } }),
          JSON.stringify({ type: 'ai-title', aiTitle: 42 }),
          JSON.stringify({ type: 'ai-title', aiTitle: '' }),
        ].join('\n'),
      );

      const sessions = await service.getProjectSessions(projectId, projectPath);
      const byId = Object.fromEntries(sessions.map((s) => [s.id, s]));

      expect(byId['sess-titled'].ai_title).toBe('Duplicate user prompt');
      expect(byId['sess-untitled'].ai_title).toBeUndefined();
      expect(byId['sess-malformed'].ai_title).toBeUndefined();
    });

    // The CLI keeps rewriting `ai-title` after a rename (`custom-title`).
    it('extracts a rename, and keeps it when an ai-title follows', async () => {
      const configDir = path.join(tmpDir, '.claude-renames');
      const projectPath = path.join(tmpDir, 'renames-test');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const account = accounts.createAccount({ name: 'RenamesTest', configDir });
      accounts.addPathRule(account.id, tmpDir);

      fs.writeFileSync(
        path.join(projectDir, 'sess-renamed.jsonl'),
        [
          JSON.stringify({ type: 'user', message: { content: 'first prompt' } }),
          JSON.stringify({ type: 'ai-title', aiTitle: 'Generated name', sessionId: 'x' }),
          JSON.stringify({ type: 'custom-title', customTitle: 'Rate-limit spike', sessionId: 'x' }),
          JSON.stringify({ type: 'ai-title', aiTitle: 'Generated name', sessionId: 'x' }),
        ].join('\n'),
      );

      fs.writeFileSync(
        path.join(projectDir, 'sess-renamed-twice.jsonl'),
        [
          JSON.stringify({ type: 'user', message: { content: 'prompt' } }),
          JSON.stringify({ type: 'custom-title', customTitle: 'First name', sessionId: 'y' }),
          JSON.stringify({ type: 'custom-title', customTitle: 'Second name', sessionId: 'y' }),
        ].join('\n'),
      );

      const sessions = await service.getProjectSessions(projectId, projectPath);
      const byId = Object.fromEntries(sessions.map((s) => [s.id, s]));

      expect(byId['sess-renamed'].custom_title).toBe('Rate-limit spike');
      expect(byId['sess-renamed'].ai_title).toBe('Generated name');
      expect(byId['sess-renamed-twice'].custom_title).toBe('Second name');
    });

    it('sorts by most recent activity, not creation time', async () => {
      const configDir = path.join(tmpDir, '.claude-order');
      const projectPath = path.join(tmpDir, 'order-test');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const account = accounts.createAccount({ name: 'OrderTest', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const record = (ts: string) =>
        JSON.stringify({ type: 'user', timestamp: ts, message: { content: 'x' } });

      fs.writeFileSync(
        path.join(projectDir, 'sess-resumed.jsonl'),
        [record('2026-01-01T00:00:00.000Z'), record('2026-10-20T12:00:00.000Z')].join('\n'),
      );
      fs.writeFileSync(
        path.join(projectDir, 'sess-middle.jsonl'),
        record('2026-06-01T00:00:00.000Z'),
      );
      // No timestamps at all: falls back to file mtime.
      const untimed = path.join(projectDir, 'sess-untimed.jsonl');
      fs.writeFileSync(untimed, JSON.stringify({ type: 'user', message: { content: 'x' } }));
      const march = new Date('2026-03-01T00:00:00.000Z');
      fs.utimesSync(untimed, march, march);

      const sessions = await service.getProjectSessions(projectId, projectPath);
      expect(sessions.map((s) => s.id)).toEqual([
        'sess-resumed',
        'sess-middle',
        'sess-untimed',
      ]);
    });

    it('uses the explicit projectPath as a resolution hint when given', async () => {
      const configDir = path.join(tmpDir, '.claude-hint');
      const projectPath = path.join(tmpDir, 'hinted');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        JSON.stringify({ type: 'user', message: { content: 'hi' } }),
      );

      const account = accounts.createAccount({ name: 'Hint', configDir });
      accounts.addPathRule(account.id, tmpDir);

      const sessions = await service.getProjectSessions(projectId, projectPath);
      expect(sessions).toHaveLength(1);
      expect(sessions[0].project_path).toBe(projectPath);
    });

    it('reads sessions from the path-rule-resolved configDir, not the first dir whose project folder exists', async () => {
      const personalDir = path.join(tmpDir, '.claude-personal');
      const localDir = path.join(tmpDir, '.claude-local');
      const projectPath = path.join(tmpDir, 'Repos', 'personal', 'WIN');
      const projectId = projectPath.replace(/\//g, '-');

      const localProjectDir = path.join(localDir, 'projects', projectId);
      fs.mkdirSync(localProjectDir, { recursive: true });
      fs.writeFileSync(
        path.join(localProjectDir, 'stray-1.jsonl'),
        JSON.stringify({ type: 'user', message: { content: 'stray' } }),
      );
      fs.writeFileSync(
        path.join(localProjectDir, 'stray-2.jsonl'),
        JSON.stringify({ type: 'user', message: { content: 'stray' } }),
      );

      const personalProjectDir = path.join(personalDir, 'projects', projectId);
      fs.mkdirSync(personalProjectDir, { recursive: true });
      for (const id of ['real-1', 'real-2', 'real-3']) {
        fs.writeFileSync(
          path.join(personalProjectDir, `${id}.jsonl`),
          JSON.stringify({ type: 'user', message: { content: id } }),
        );
      }

      // 'Local' sorts before 'Personal' in listAccounts() ORDER BY name.
      const personal = accounts.createAccount({ name: 'Personal', configDir: personalDir });
      accounts.createAccount({ name: 'Local', configDir: localDir });
      accounts.addPathRule(personal.id, path.join(tmpDir, 'Repos', 'personal'));

      const sessions = await service.getProjectSessions(projectId, projectPath);
      const ids = sessions.map((s) => s.id).sort();
      expect(ids).toEqual(['real-1', 'real-2', 'real-3']);
    });

    it('throws NoAccountError when no path rule resolves the project path', async () => {
      const personalDir = path.join(tmpDir, '.claude-personal');
      accounts.createAccount({ name: 'Personal', configDir: personalDir });

      const orphanPath = path.join(tmpDir, 'orphan');
      const orphanId = orphanPath.replace(/\//g, '-');

      await expect(
        service.getProjectSessions(orphanId, orphanPath),
      ).rejects.toThrow(/no claude account/i);
    });

    it('throws NoAccountError when projectPath is not provided (no resolution possible)', async () => {
      const configDir = path.join(tmpDir, '.claude-no-path');
      const projectId = 'some-proj';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      fs.writeFileSync(
        path.join(projectDir, 'sess.jsonl'),
        JSON.stringify({ type: 'user', message: { content: 'hi' } }),
      );
      accounts.createAccount({ name: 'Test', configDir });

      await expect(
        service.getProjectSessions(projectId),
      ).rejects.toThrow(/no claude account/i);
    });

    it('propagates an unexpected resolve() error instead of masking it as NoAccountError', async () => {
      const boom = new Error('SqliteError: no such column: r.agent');
      const brokenAccounts = {
        resolve: () => {
          throw boom;
        },
        listAccounts: () => [],
      } as unknown as AccountsService;
      const brokenService = createClaudeService(db, brokenAccounts);

      await expect(
        brokenService.getProjectSessions('-some-proj', '/some/proj'),
      ).rejects.toThrow(/no such column: r\.agent/);
    });
  });

  describe('deleteSession', () => {
    function bindAccount(name: string, configDir: string) {
      const account = accounts.createAccount({ name, configDir });
      accounts.addPathRule(account.id, tmpDir);
    }

    it('removes the JSONL file for the given session', async () => {
      const configDir = path.join(tmpDir, '.claude-delete');
      const projectPath = path.join(tmpDir, 'delete-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionId = 'sess-to-go';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const jsonlPath = path.join(projectDir, `${sessionId}.jsonl`);
      fs.writeFileSync(jsonlPath, JSON.stringify({ type: 'system' }) + '\n');

      bindAccount('Test', configDir);

      await service.deleteSession(sessionId, projectId, projectPath);
      expect(fs.existsSync(jsonlPath)).toBe(false);
    });

    it('cascade-deletes the .summary.json sidecar when present', async () => {
      const configDir = path.join(tmpDir, '.claude-delete-summary');
      const projectPath = path.join(tmpDir, 'sum-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionId = 'sess-with-summary';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const jsonlPath = path.join(projectDir, `${sessionId}.jsonl`);
      const sidecarPath = path.join(projectDir, `${sessionId}.summary.json`);
      fs.writeFileSync(jsonlPath, JSON.stringify({ type: 'system' }) + '\n');
      fs.writeFileSync(sidecarPath, JSON.stringify({ version: 1, headline: 'h', paragraph: 'p' }));

      bindAccount('Test', configDir);

      await service.deleteSession(sessionId, projectId, projectPath);
      expect(fs.existsSync(jsonlPath)).toBe(false);
      expect(fs.existsSync(sidecarPath)).toBe(false);
    });

    it('cascade-deletes the .todo.json ride-along when present', async () => {
      const configDir = path.join(tmpDir, '.claude-delete-todo');
      const projectPath = path.join(tmpDir, 'todo-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionId = 'sess-with-todo';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const jsonlPath = path.join(projectDir, `${sessionId}.jsonl`);
      const todoPath = path.join(projectDir, `${sessionId}.todo.json`);
      fs.writeFileSync(jsonlPath, JSON.stringify({ type: 'system' }) + '\n');
      fs.writeFileSync(todoPath, JSON.stringify([{ task: 'x', status: 'pending' }]));

      bindAccount('Test', configDir);

      await service.deleteSession(sessionId, projectId, projectPath);
      expect(fs.existsSync(jsonlPath)).toBe(false);
      expect(fs.existsSync(todoPath)).toBe(false);
    });

    it('succeeds quietly when the sidecars are absent', async () => {
      const configDir = path.join(tmpDir, '.claude-delete-no-extras');
      const projectPath = path.join(tmpDir, 'plain-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionId = 'sess-bare';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const jsonlPath = path.join(projectDir, `${sessionId}.jsonl`);
      fs.writeFileSync(jsonlPath, JSON.stringify({ type: 'system' }) + '\n');

      bindAccount('Test', configDir);

      await expect(service.deleteSession(sessionId, projectId, projectPath)).resolves.not.toThrow();
      expect(fs.existsSync(jsonlPath)).toBe(false);
    });

    it('throws when the JSONL file does not exist', async () => {
      const configDir = path.join(tmpDir, '.claude-delete-missing');
      const projectPath = path.join(tmpDir, 'missing-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      bindAccount('Test', configDir);

      await expect(service.deleteSession('ghost', projectId, projectPath)).rejects.toThrow();
    });

    it('throws NoAccountError when the project path does not resolve to any account', async () => {
      await expect(
        service.deleteSession('any', 'nope', path.join(tmpDir, 'unbound')),
      ).rejects.toThrow(/no claude account/i);
    });

    it('does not delete unrelated session files in the same project dir', async () => {
      const configDir = path.join(tmpDir, '.claude-delete-isolation');
      const projectPath = path.join(tmpDir, 'iso-proj');
      const projectId = projectPath.replace(/\//g, '-');
      const sessionA = 'keep-me';
      const sessionB = 'delete-me';
      const projectDir = path.join(configDir, 'projects', projectId);
      fs.mkdirSync(projectDir, { recursive: true });
      const jsonlA = path.join(projectDir, `${sessionA}.jsonl`);
      const jsonlB = path.join(projectDir, `${sessionB}.jsonl`);
      const sidecarA = path.join(projectDir, `${sessionA}.summary.json`);
      fs.writeFileSync(jsonlA, JSON.stringify({ type: 'system' }) + '\n');
      fs.writeFileSync(jsonlB, JSON.stringify({ type: 'system' }) + '\n');
      fs.writeFileSync(sidecarA, JSON.stringify({ version: 1, headline: 'h', paragraph: 'p' }));

      bindAccount('Test', configDir);

      await service.deleteSession(sessionB, projectId, projectPath);
      expect(fs.existsSync(jsonlA)).toBe(true);
      expect(fs.existsSync(sidecarA)).toBe(true);
      expect(fs.existsSync(jsonlB)).toBe(false);
    });
  });

  describe('deleteProject', () => {
    interface Call { bin: string; args: readonly string[]; configDir?: string }

    function setup(opts: { purgeFails?: string; trashFails?: boolean; noBinary?: boolean; openSessionIn?: string } = {}) {
      const calls: Call[] = [];
      const run = vi.fn(async (bin: string, args: readonly string[], runOpts: { env?: NodeJS.ProcessEnv }) => {
        const configDir = runOpts.env?.CLAUDE_CONFIG_DIR;
        calls.push({ bin, args, configDir });
        if (bin === '/usr/bin/trash') {
          if (opts.trashFails) return { code: 1, stdout: '', stderr: 'trash: permission denied' };
          fs.rmSync(args[0], { recursive: true, force: true });
          return { code: 0, stdout: '', stderr: '' };
        }
        if (configDir && configDir === opts.purgeFails) return { code: 2, stdout: '', stderr: 'boom' };
        const target = args[args.length - 1];
        const dir = path.join(configDir!, 'projects', target.replace(/[^a-zA-Z0-9]/g, '-'));
        if (!fs.existsSync(dir)) {
          return { code: 1, stdout: 'reworded: nothing here', stderr: '' };
        }
        fs.rmSync(dir, { recursive: true, force: true });
        return { code: 0, stdout: 'Purged 1 items', stderr: '' };
      });
      const svc = createClaudeService(db, accounts, {
        claudeBinary: () => (opts.noBinary ? null : '/opt/claude'),
        run,
        hasOpenSession: (p) => p === opts.openSessionIn,
      });
      return { svc, calls, run };
    }

    function seedProject(configDir: string, projectPath: string, dirName = projectPath.replace(/[^a-zA-Z0-9]/g, '-')): string {
      const dir = path.join(configDir, 'projects', dirName);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 's.jsonl'), JSON.stringify({ type: 'user', cwd: projectPath }) + '\n');
      return dir;
    }

    it('moves the folder to the Trash, purges Claude data, and drops it from every list', async () => {
      const configDir = path.join(tmpDir, '.claude-del');
      const projectPath = path.join(tmpDir, 'doomed');
      fs.mkdirSync(projectPath);
      const transcripts = seedProject(configDir, projectPath);
      accounts.createAccount({ name: 'Personal', configDir });
      service.setProjectPinned({ projectPath, pinned: true });
      const { svc, calls } = setup();

      const result = await svc.deleteProject({ projectPath });

      expect(calls[0]).toEqual({ bin: '/usr/bin/trash', args: [projectPath], configDir: undefined });
      expect(calls[1]).toMatchObject({ bin: '/opt/claude', args: ['purge', '-y', projectPath], configDir });
      expect(fs.existsSync(projectPath)).toBe(false);
      expect(fs.existsSync(transcripts)).toBe(false);
      expect(createProjectPinsService(db).isPinned(projectPath)).toBe(false);
      expect((await svc.listProjects()).some((p) => p.path === projectPath)).toBe(false);
      expect(result).toEqual({ trashed: true, purgedAccounts: ['Personal'] });
    });

    it('purges every Claude account and skips Codex accounts', async () => {
      const projectPath = path.join(tmpDir, 'shared');
      const work = path.join(tmpDir, '.claude-work');
      const personal = path.join(tmpDir, '.claude-personal');
      seedProject(work, projectPath);
      seedProject(personal, projectPath);
      accounts.createAccount({ name: 'Work', configDir: work });
      accounts.createAccount({ name: 'Personal', configDir: personal });
      accounts.createAccount({ name: 'Codex', configDir: path.join(tmpDir, '.codex'), engine: 'codex' });
      const { svc, calls } = setup();

      const result = await svc.deleteProject({ projectPath });

      expect(calls.filter((c) => c.bin === '/opt/claude').map((c) => c.configDir).sort()).toEqual([personal, work].sort());
      expect(result.purgedAccounts.sort()).toEqual(['Personal', 'Work']);
      expect(result.trashed).toBe(false);
    });

    it('treats a failed purge that leaves no history behind as done, whatever the CLI said', async () => {
      const configDir = path.join(tmpDir, '.claude-empty');
      fs.mkdirSync(configDir, { recursive: true });
      accounts.createAccount({ name: 'Empty', configDir });
      const { svc } = setup();

      await expect(svc.deleteProject({ projectPath: path.join(tmpDir, 'never-used') }))
        .resolves.toEqual({ trashed: false, purgedAccounts: [] });
    });

    it('fails a purge that exits non-zero and leaves the .claude.json entry behind', async () => {
      const configDir = path.join(tmpDir, '.claude-leftover');
      fs.mkdirSync(configDir, { recursive: true });
      const projectPath = path.join(tmpDir, 'leftover');
      fs.writeFileSync(path.join(configDir, '.claude.json'), JSON.stringify({ projects: { [projectPath]: {} } }));
      accounts.createAccount({ name: 'Personal', configDir });
      const { svc } = setup();

      await expect(svc.deleteProject({ projectPath })).rejects.toThrow(/Personal/);
    });

    it('refuses while a session is open in the project, before touching anything', async () => {
      const configDir = path.join(tmpDir, '.claude-open');
      const projectPath = path.join(tmpDir, 'busy');
      fs.mkdirSync(projectPath);
      const transcripts = seedProject(configDir, projectPath);
      accounts.createAccount({ name: 'Personal', configDir });
      const { svc, run } = setup({ openSessionIn: projectPath });

      await expect(svc.deleteProject({ projectPath })).rejects.toThrow(/open session/i);
      expect(run).not.toHaveBeenCalled();
      expect(fs.existsSync(projectPath)).toBe(true);
      expect(fs.existsSync(transcripts)).toBe(true);
    });

    it('stops before purging anything when the Trash move fails', async () => {
      const configDir = path.join(tmpDir, '.claude-trashfail');
      const projectPath = path.join(tmpDir, 'stuck');
      fs.mkdirSync(projectPath);
      const transcripts = seedProject(configDir, projectPath);
      accounts.createAccount({ name: 'Personal', configDir });
      const { svc, calls } = setup({ trashFails: true });

      await expect(svc.deleteProject({ projectPath })).rejects.toThrow(/Trash.*permission denied/);
      expect(calls.some((c) => c.bin === '/opt/claude')).toBe(false);
      expect(fs.existsSync(transcripts)).toBe(true);
    });

    it('purges the other accounts and names the one that failed', async () => {
      const projectPath = path.join(tmpDir, 'half');
      const bad = path.join(tmpDir, '.claude-bad');
      const good = path.join(tmpDir, '.claude-good');
      seedProject(bad, projectPath);
      const goodDir = seedProject(good, projectPath);
      accounts.createAccount({ name: 'Bad', configDir: bad });
      accounts.createAccount({ name: 'Good', configDir: good });
      const { svc } = setup({ purgeFails: bad });

      await expect(svc.deleteProject({ projectPath })).rejects.toThrow(/Bad.*boom/);
      expect(fs.existsSync(goodDir)).toBe(false);
    });

    it('also removes encoded dirs the CLI does not know resolve to the same folder', async () => {
      const configDir = path.join(tmpDir, '.claude-siblings');
      const projectPath = path.join(tmpDir, 'merged');
      seedProject(configDir, projectPath);
      const sibling = seedProject(configDir, projectPath, '-renamed-dir');
      const keep = seedProject(configDir, path.join(tmpDir, 'keep'));
      accounts.createAccount({ name: 'Personal', configDir });
      const { svc } = setup();

      await svc.deleteProject({ projectPath });

      expect(fs.existsSync(sibling)).toBe(false);
      expect(fs.existsSync(keep)).toBe(true);
    });

    it('removes a history dir that is a link, and leaves the project behind it alone', async () => {
      const configDir = path.join(tmpDir, '.claude-linked');
      const root = fs.realpathSync(tmpDir);
      const oldPath = path.join(root, 'my-app');
      const livePath = path.join(root, 'group', 'my-app');
      fs.mkdirSync(livePath, { recursive: true });
      const live = seedProject(configDir, oldPath, livePath.replace(/[^a-zA-Z0-9]/g, '-'));
      const link = path.join(configDir, 'projects', oldPath.replace(/[^a-zA-Z0-9]/g, '-'));
      fs.symlinkSync(path.basename(live), link);
      accounts.createAccount({ name: 'Work', configDir });
      const { svc } = setup();

      expect((await svc.listProjects()).map((p) => p.path)).toEqual([livePath]);
      await svc.deleteProject({ projectPath: oldPath });

      expect(fs.lstatSync(link, { throwIfNoEntry: false })).toBeUndefined();
      expect(fs.readdirSync(live)).toEqual(['s.jsonl']);
      expect((await svc.listProjects()).map((p) => p.path)).toEqual([livePath]);
    });

    it('refuses without a Claude CLI, before touching anything', async () => {
      const projectPath = path.join(tmpDir, 'nocli');
      fs.mkdirSync(projectPath);
      accounts.createAccount({ name: 'Personal', configDir: path.join(tmpDir, '.claude-nocli') });
      const { svc, run } = setup({ noBinary: true });

      await expect(svc.deleteProject({ projectPath })).rejects.toThrow(/Claude CLI/);
      expect(run).not.toHaveBeenCalled();
      expect(fs.existsSync(projectPath)).toBe(true);
    });

    it('refuses paths that are not a single project folder', async () => {
      const configDir = path.join(tmpDir, '.claude-guard');
      fs.mkdirSync(configDir, { recursive: true });
      accounts.createAccount({ name: 'Personal', configDir });
      const { svc, run } = setup();

      for (const projectPath of ['', 'relative/dir', '/', os.homedir(), path.dirname(os.homedir()), configDir, path.join(configDir, 'projects')]) {
        await expect(svc.deleteProject({ projectPath }), projectPath).rejects.toThrow(/deleteProject/);
      }
      expect(run).not.toHaveBeenCalled();
    });

    it('deletes a project folder inside the home folder', async () => {
      const configDir = path.join(tmpDir, '.claude-underhome');
      fs.mkdirSync(configDir, { recursive: true });
      accounts.createAccount({ name: 'Personal', configDir });
      const projectPath = path.join(os.homedir(), `omnifex-test-absent-${process.pid}-${Date.now()}`);
      const { svc } = setup();

      await expect(svc.deleteProject({ projectPath })).resolves.toEqual({ trashed: false, purgedAccounts: [] });
    });

    it('un-hides the path, so a later project there is not born hidden', async () => {
      const configDir = path.join(tmpDir, '.claude-delhidden');
      fs.mkdirSync(configDir, { recursive: true });
      accounts.createAccount({ name: 'Personal', configDir });
      const projectPath = path.join(tmpDir, 'was-hidden');
      service.setProjectHidden({ projectPath, hidden: true });
      const { svc } = setup();

      await svc.deleteProject({ projectPath });

      expect(await svc.listHiddenProjects()).toEqual([]);
    });
  });
  describe('loadAgentSessionHistory', () => {
    it('returns empty array when no config dir holds the session file', async () => {
      const result = await service.loadAgentSessionHistory('ghost-session');
      expect(result).toEqual([]);
    });

    it('finds a session file across account config dirs', async () => {
      const configDir = path.join(tmpDir, '.claude-agent-history');
      const projectDir = path.join(configDir, 'projects', 'some-proj');
      fs.mkdirSync(projectDir, { recursive: true });

      const sessionId = 'agent-run-42';
      fs.writeFileSync(
        path.join(projectDir, `${sessionId}.jsonl`),
        [
          JSON.stringify({ type: 'system' }),
          JSON.stringify({ type: 'assistant', content: 'done' }),
        ].join('\n'),
      );

      accounts.createAccount({ name: 'AgentHistory', configDir });

      const history = await service.loadAgentSessionHistory(sessionId);
      expect(history).toHaveLength(2);
    });

    it('searches without sync fs calls', async () => {
      const configDir = path.join(tmpDir, '.claude-agent-async');
      for (const p of ['a-proj', 'b-proj', 'c-proj']) fs.mkdirSync(path.join(configDir, 'projects', p), { recursive: true });
      fs.writeFileSync(path.join(configDir, 'projects', 'c-proj', 'agent-x.jsonl'), JSON.stringify({ type: 'system' }));
      accounts.createAccount({ name: 'AgentAsync', configDir });

      const spies = (['existsSync', 'readdirSync', 'readFileSync', 'statSync'] as const).map((m) => vi.spyOn(fs, m));
      try {
        expect(await service.loadAgentSessionHistory('agent-x')).toEqual([{ type: 'system' }]);
        for (const spy of spies) {
          expect(spy.mock.calls.filter(([p]) => String(p).startsWith(configDir))).toEqual([]);
        }
      } finally {
        for (const spy of spies) spy.mockRestore();
      }
    });
  });

  describe('getSystemPrompt / saveSystemPrompt', () => {
    it('round-trips by delegating to readClaudeMdFile/saveClaudeMdFile', async () => {
      fs.writeFileSync(path.join(tmpDir, 'CLAUDE.md'), '# Test prompt', 'utf-8');
      const content = await service.getSystemPrompt({ configDir: tmpDir });
      expect(content).toBe('# Test prompt');
    });

    it('throws when configDir is not provided', async () => {
      await expect(service.getSystemPrompt()).rejects.toThrow(/configDir is required/);
    });
  });

  describe('hooks config (project scope)', () => {
    it('returns empty object when project settings.json is missing', async () => {
      const projectPath = path.join(tmpDir, 'no-settings');
      fs.mkdirSync(projectPath, { recursive: true });

      const result = await service.getHooksConfig('project', { projectPath });
      expect(result).toEqual({});
    });

    it('returns empty object when project settings.json is malformed', async () => {
      const projectPath = path.join(tmpDir, 'bad-json');
      fs.mkdirSync(path.join(projectPath, '.claude'), { recursive: true });
      fs.writeFileSync(
        path.join(projectPath, '.claude', 'settings.json'),
        '{not valid json',
      );

      const result = await service.getHooksConfig('project', { projectPath });
      expect(result).toEqual({});
    });

    it('round-trips project hooks config without clobbering other settings', async () => {
      const projectPath = path.join(tmpDir, 'with-settings');
      const settingsDir = path.join(projectPath, '.claude');
      fs.mkdirSync(settingsDir, { recursive: true });

      fs.writeFileSync(
        path.join(settingsDir, 'settings.json'),
        JSON.stringify({ theme: 'dark' }),
      );

      const hooks = {
        PreToolUse: [
          { matcher: '.*', hooks: [{ type: 'command', command: 'echo pre' }] },
        ],
      };
      await service.updateHooksConfig('project', hooks, { projectPath });

      const readBack = await service.getHooksConfig('project', { projectPath });
      expect(readBack).toEqual(hooks);

      const raw = JSON.parse(
        fs.readFileSync(path.join(settingsDir, 'settings.json'), 'utf-8'),
      );
      expect(raw.theme).toBe('dark');
      expect(raw.hooks).toEqual(hooks);
    });

    it('updateHooksConfig creates .claude dir when it does not exist', async () => {
      const projectPath = path.join(tmpDir, 'new-project');
      fs.mkdirSync(projectPath, { recursive: true });

      await service.updateHooksConfig(
        'project',
        { PreToolUse: [] },
        { projectPath },
      );

      expect(
        fs.existsSync(path.join(projectPath, '.claude', 'settings.json')),
      ).toBe(true);
    });

    it('getMergedHooksConfig overlays project hooks onto user hooks', async () => {
      const userConfigDir = path.join(tmpDir, '.claude-user');
      const projectPath = path.join(tmpDir, 'merged-project');
      fs.mkdirSync(userConfigDir, { recursive: true });
      fs.mkdirSync(path.join(projectPath, '.claude'), { recursive: true });

      await service.updateHooksConfig(
        'user',
        {
          PreToolUse: [{ source: 'user' }],
          PostToolUse: [{ source: 'user' }],
        },
        { configDir: userConfigDir },
      );
      // The user-level read uses the default ~/.claude, not this configDir, so only
      // the project override can be asserted.
      await service.updateHooksConfig(
        'project',
        { PreToolUse: [{ source: 'project' }] },
        { projectPath },
      );

      const merged = await service.getMergedHooksConfig(projectPath, { configDir: userConfigDir });
      expect((merged as any).PreToolUse).toEqual([{ source: 'project' }]);
    });
  });

});
