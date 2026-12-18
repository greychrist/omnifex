import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  sessionInitMismatch,
  readOauthIdentity,
  probeAuthStatus,
  emailsMatch,
  classifyIdentity,
  watchOauthIdentity,
} from '../services/account-identity';

const createdDirs: string[] = [];

function tmpConfigDir(contents?: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnifex-identity-'));
  createdDirs.push(dir);
  if (contents !== undefined) {
    fs.writeFileSync(path.join(dir, '.claude.json'), contents, 'utf8');
  }
  return dir;
}

afterEach(() => {
  // Removal can race a still-draining fs event; never fail the test over it.
  while (createdDirs.length > 0) {
    const dir = createdDirs.pop();
    if (dir !== undefined) {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* leave it */ }
    }
  }
});

describe('readOauthIdentity', () => {
  it('extracts the oauth identity from <configDir>/.claude.json', () => {
    const dir = tmpConfigDir(
      JSON.stringify({
        numStartups: 5,
        oauthAccount: {
          emailAddress: 'gpchristie@gmail.com',
          displayName: 'Greg',
          organizationName: "gpchristie@gmail.com's Organization",
          organizationType: 'claude_max',
        },
      }),
    );
    expect(readOauthIdentity(dir)).toEqual({
      email: 'gpchristie@gmail.com',
      displayName: 'Greg',
      organizationName: "gpchristie@gmail.com's Organization",
      organizationType: 'claude_max',
    });
  });

  it('returns nulls for fields the CLI omitted but still reports the email', () => {
    const dir = tmpConfigDir(
      JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }),
    );
    expect(readOauthIdentity(dir)).toEqual({
      email: 'a@example.com',
      displayName: null,
      organizationName: null,
      organizationType: null,
    });
  });

  it('returns null when the file is missing', () => {
    expect(readOauthIdentity(tmpConfigDir())).toBeNull();
  });

  it('returns null when the file is malformed JSON instead of throwing', () => {
    expect(readOauthIdentity(tmpConfigDir('{ not json'))).toBeNull();
  });

  it('returns null when the file has no oauthAccount key (logged out)', () => {
    expect(readOauthIdentity(tmpConfigDir(JSON.stringify({ numStartups: 5 })))).toBeNull();
  });

  it('returns null when oauthAccount is not an object', () => {
    expect(readOauthIdentity(tmpConfigDir(JSON.stringify({ oauthAccount: 'nope' })))).toBeNull();
  });

  it('returns null when the JSON root is not an object', () => {
    expect(readOauthIdentity(tmpConfigDir(JSON.stringify(['a'])))).toBeNull();
  });

  it('returns null for a nonexistent directory', () => {
    expect(readOauthIdentity('/tmp/omnifex-does-not-exist-xyz')).toBeNull();
  });

  it('returns null for an empty configDir argument', () => {
    expect(readOauthIdentity('')).toBeNull();
  });
});

describe('probeAuthStatus', () => {
  const LOGGED_IN = JSON.stringify({
    loggedIn: true,
    authMethod: 'claude.ai',
    apiProvider: 'firstParty',
    email: 'gpchristie@gmail.com',
    orgId: '1f46',
    orgName: "gpchristie@gmail.com's Organization",
    subscriptionType: 'max',
  });

  it('parses the CLI JSON and passes CLAUDE_CONFIG_DIR through', async () => {
    let seenEnv: NodeJS.ProcessEnv | null = null;
    let seenArgs: string[] = [];
    let seenBin = '';
    const status = await probeAuthStatus('/tmp/.claude-personal', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: (bin, args, env) => {
        seenBin = bin;
        seenArgs = args;
        seenEnv = env;
        return LOGGED_IN;
      },
    });
    expect(seenBin).toBe('/usr/local/bin/claude');
    expect(seenArgs).toEqual(['auth', 'status', '--json']);
    expect(seenEnv!.CLAUDE_CONFIG_DIR).toBe('/tmp/.claude-personal');
    expect(status).toEqual({
      loggedIn: true,
      email: 'gpchristie@gmail.com',
      authMethod: 'claude.ai',
      apiProvider: 'firstParty',
      orgName: "gpchristie@gmail.com's Organization",
      subscriptionType: 'max',
      loginExpiresAt: null,
    });
  });

  it('reads loginExpiresAt', async () => {
    const status = await probeAuthStatus('/tmp/x', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: () => JSON.stringify({ loggedIn: true, loginExpiresAt: '2026-11-27T11:18:46.996Z' }),
    });
    expect(status.loginExpiresAt).toBe('2026-11-27T11:18:46.996Z');
  });

  it('reports logged out when the CLI says so', async () => {
    const status = await probeAuthStatus('/tmp/x', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: () => JSON.stringify({ loggedIn: false }),
    });
    expect(status.loggedIn).toBe(false);
    expect(status.email).toBeNull();
  });

  it('reports logged out rather than throwing on non-JSON stdout', async () => {
    const status = await probeAuthStatus('/tmp/x', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: () => 'command not found',
    });
    expect(status.loggedIn).toBe(false);
  });

  it('reports logged out when stdout parses to a non-object', async () => {
    const status = await probeAuthStatus('/tmp/x', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: () => '42',
    });
    expect(status.loggedIn).toBe(false);
  });

  it('reports logged out rather than throwing when the spawn fails', async () => {
    const status = await probeAuthStatus('/tmp/x', {
      resolveBinary: () => '/usr/local/bin/claude',
      exec: () => {
        throw new Error('ENOENT');
      },
    });
    expect(status.loggedIn).toBe(false);
  });

  it('reports logged out when no binary can be resolved', async () => {
    const status = await probeAuthStatus('/tmp/x', { resolveBinary: () => null });
    expect(status.loggedIn).toBe(false);
  });
});

describe('watchOauthIdentity', () => {
  function writeIdentity(dir: string, email: string): void {
    // Atomic tmp + rename, as the CLI writes it: a file-targeted watcher would
    // detach here.
    const tmp = path.join(dir, '.claude.json.tmp');
    fs.writeFileSync(tmp, JSON.stringify({ oauthAccount: { emailAddress: email } }), 'utf8');
    fs.renameSync(tmp, path.join(dir, '.claude.json'));
  }

  // Must exceed the watcher's 150ms debounce, or retries starve the callback.
  const RETRY_MS = 400;

  // Retries the write, not the wait: under vitest's worker pool an fs.watch
  // event is sometimes dropped outright, so no timeout can wait it out.
  async function writeUntilObserved(
    write: () => void,
    observed: () => boolean,
    attempts = 12,
  ): Promise<void> {
    for (let i = 0; i < attempts; i += 1) {
      write();
      const deadline = Date.now() + RETRY_MS;
      while (Date.now() < deadline) {
        if (observed()) return;
        await new Promise((r) => setTimeout(r, 25));
      }
    }
    throw new Error(
      `watcher never fired after ${String(attempts)} writes over ` +
      `${String((attempts * RETRY_MS) / 1000)}s — this is a real failure, not the dropped-event flake`,
    );
  }

  it('fires when .claude.json is rewritten atomically', async () => {
    const dir = tmpConfigDir(JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }));
    const onChange = vi.fn();
    const sub = watchOauthIdentity(dir, onChange);

    await writeUntilObserved(
      () => { writeIdentity(dir, 'b@example.com'); },
      () => onChange.mock.calls.length > 0,
    );

    expect(onChange).toHaveBeenCalled();
    sub.dispose();
    // 20s: the retry loop can outlast vitest's 5s default.
  }, 20000);

  // macOS FSEvents can name `.claude.json` for an unrelated write in the same
  // dir, so the contract is value-based.
  it('does not fire for unrelated writes in the same dir', async () => {
    const dir = tmpConfigDir(JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }));
    const onChange = vi.fn();
    const sub = watchOauthIdentity(dir, onChange);

    fs.writeFileSync(path.join(dir, 'settings.json'), '{}', 'utf8');
    await new Promise((r) => setTimeout(r, 500));

    expect(onChange).not.toHaveBeenCalled();
    sub.dispose();
  });

  it('does not fire when .claude.json is rewritten with the SAME account', async () => {
    const dir = tmpConfigDir(JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }));
    const onChange = vi.fn();
    const sub = watchOauthIdentity(dir, onChange);

    writeIdentity(dir, 'a@example.com');
    await new Promise((r) => setTimeout(r, 500));

    expect(onChange).not.toHaveBeenCalled();
    sub.dispose();
  });

  it('fires when the account is signed out entirely', async () => {
    const dir = tmpConfigDir(JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }));
    const onChange = vi.fn();
    const sub = watchOauthIdentity(dir, onChange);

    await writeUntilObserved(
      () => {
        const tmp = path.join(dir, '.claude.json.tmp');
        fs.writeFileSync(tmp, JSON.stringify({ numStartups: 3 }), 'utf8');
        fs.renameSync(tmp, path.join(dir, '.claude.json'));
      },
      () => onChange.mock.calls.length > 0,
    );

    expect(onChange).toHaveBeenCalled();
    sub.dispose();
    // 20s: the retry loop can outlast vitest's 5s default.
  }, 20000);

  it('stops firing after dispose', async () => {
    const dir = tmpConfigDir(JSON.stringify({ oauthAccount: { emailAddress: 'a@example.com' } }));
    const onChange = vi.fn();
    const sub = watchOauthIdentity(dir, onChange);
    sub.dispose();

    writeIdentity(dir, 'c@example.com');
    await new Promise((r) => setTimeout(r, 400));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('returns a disposable no-op for an unwatchable dir instead of throwing', () => {
    const onChange = vi.fn();
    expect(() => {
      const sub = watchOauthIdentity('/tmp/omnifex-nonexistent-watch-xyz', onChange);
      sub.dispose();
    }).not.toThrow();
  });

  it('dispose is idempotent', () => {
    const dir = tmpConfigDir('{}');
    const sub = watchOauthIdentity(dir, vi.fn());
    expect(() => { sub.dispose(); sub.dispose(); }).not.toThrow();
  });
});

describe('classifyIdentity', () => {
  it('reports verified when the detected address matches the expectation', () => {
    expect(
      classifyIdentity({
        accountExists: true,
        expected: 'work@example.com',
        detected: 'WORK@example.com',
      }),
    ).toBe('verified');
  });

  it('reports mismatch when a different account is signed in', () => {
    expect(
      classifyIdentity({
        accountExists: true,
        expected: 'work@example.com',
        detected: 'personal@example.com',
      }),
    ).toBe('mismatch');
  });

  it('reports signed-out when an expectation exists but nobody is signed in', () => {
    expect(
      classifyIdentity({ accountExists: true, expected: 'work@example.com', detected: null }),
    ).toBe('signed-out');
  });

  it('reports unverified when the account opted out of checking', () => {
    expect(
      classifyIdentity({ accountExists: true, expected: null, detected: 'anyone@example.com' }),
    ).toBe('unverified');
    expect(
      classifyIdentity({ accountExists: true, expected: '   ', detected: null }),
    ).toBe('unverified');
  });

  it('reports unknown-account when no account owns the config dir', () => {
    expect(
      classifyIdentity({ accountExists: false, expected: null, detected: null }),
    ).toBe('unknown-account');
    expect(
      classifyIdentity({
        accountExists: false,
        expected: 'work@example.com',
        detected: 'work@example.com',
      }),
    ).toBe('unknown-account');
  });
});

describe('emailsMatch', () => {
  it('is case-insensitive and trims', () => {
    expect(emailsMatch('  Greg@Example.COM ', 'greg@example.com')).toBe(true);
  });

  it('does not fold gmail dots or plus-addresses', () => {
    expect(emailsMatch('g.p@gmail.com', 'gp@gmail.com')).toBe(false);
    expect(emailsMatch('gp+work@gmail.com', 'gp@gmail.com')).toBe(false);
  });

  it('treats null/undefined/empty as non-matching', () => {
    expect(emailsMatch(null, 'a@b.c')).toBe(false);
    expect(emailsMatch('a@b.c', undefined)).toBe(false);
    expect(emailsMatch('', '')).toBe(false);
    expect(emailsMatch('   ', 'a@b.c')).toBe(false);
  });
});

describe('sessionInitMismatch', () => {
  const account = { expected_email: 'me@example.com' };

  it('a CLI reporting no email is signed out, which is a mismatch', () => {
    expect(sessionInitMismatch(account, '/c', null)).toEqual({
      expected: 'me@example.com', detected: null, configDir: '/c', source: 'session-init',
    });
  });

  it('a different email is a mismatch, the same one (any case) is not', () => {
    expect(sessionInitMismatch(account, '/c', 'other@example.com')?.detected).toBe('other@example.com');
    expect(sessionInitMismatch(account, '/c', 'Me@Example.com')).toBeNull();
  });

  it('says nothing for an account with no expected email, or no account', () => {
    expect(sessionInitMismatch({ expected_email: null }, '/c', null)).toBeNull();
    expect(sessionInitMismatch(null, '/c', 'x@example.com')).toBeNull();
  });
});
