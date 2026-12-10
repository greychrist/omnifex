import { describe, it, expect } from 'vitest';
import { hasActiveSessionIn } from '../remote/open-sessions';

const meta = (sessionId: string, projectPath: string) => ({ sessionId, projectPath });

describe('hasActiveSessionIn', () => {
  const metas = [meta('a', '/repos/alpha'), meta('b', '/repos/bravo/sub'), meta('c', '/repos/charlie')];
  const active = new Set(['a', 'b']);
  const check = (p: string) => hasActiveSessionIn(metas, (id) => active.has(id), p);

  it('finds a running session in the folder', () => {
    expect(check('/repos/alpha')).toBe(true);
  });

  it('finds a running session in a subfolder', () => {
    expect(check('/repos/bravo')).toBe(true);
  });

  it('ignores sessions that are not running', () => {
    expect(check('/repos/charlie')).toBe(false);
  });

  it('does not match a sibling that shares a prefix', () => {
    expect(check('/repos/alph')).toBe(false);
  });

  it('ignores a trailing slash', () => {
    expect(check('/repos/alpha/')).toBe(true);
  });
});
