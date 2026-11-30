import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { FileInput, FileMinus, FilePen, FilePlus } from 'lucide-react';
import {
  GIT_ADDED_STYLE,
  GIT_DELETED_STYLE,
  GIT_MODIFIED_STYLE,
  GIT_UNTRACKED_STYLE,
  GIT_FILE_STATUS_STYLE,
  summarizeGitCounts,
} from '@/lib/gitStatusStyle';

// The app themes with a class on <html> (`theme-light`), not the OS appearance
// Tailwind's `dark:` follows.
describe('git status colors', () => {
  it('are theme tokens, not fixed shades', () => {
    expect(GIT_MODIFIED_STYLE.className).toBe('text-git-modified');
    expect(GIT_ADDED_STYLE.className).toBe('text-git-added');
    expect(GIT_DELETED_STYLE.className).toBe('text-git-deleted');
    expect(GIT_UNTRACKED_STYLE.className).toBe('text-git-untracked');
  });

  it('are defined for every theme and darkened under .theme-light', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../../styles.css'), 'utf8');
    const block = (selector: string) => {
      const start = css.indexOf(`${selector} {`);
      return css.slice(start, css.indexOf('\n}', start));
    };
    for (const token of ['--color-git-modified', '--color-git-added', '--color-git-deleted', '--color-git-untracked']) {
      expect(block('@theme')).toContain(`${token}:`);
      expect(block('.theme-light')).toContain(`${token}:`);
    }
  });

  it('give modified and renamed files the blue, each its own page', () => {
    expect(GIT_FILE_STATUS_STYLE.modified).toBe(GIT_MODIFIED_STYLE);
    expect(GIT_MODIFIED_STYLE.Icon).toBe(FilePen);
    expect(GIT_FILE_STATUS_STYLE.renamed.className).toBe(GIT_MODIFIED_STYLE.className);
    expect(GIT_FILE_STATUS_STYLE.renamed.Icon).toBe(FileInput);
  });

  it('give an added file the green plus page', () => {
    expect(GIT_FILE_STATUS_STYLE.added).toBe(GIT_ADDED_STYLE);
    expect(GIT_ADDED_STYLE.Icon).toBe(FilePlus);
  });

  it('give a deleted file the red minus page, an untracked one the amber plus page', () => {
    expect(GIT_DELETED_STYLE.Icon).toBe(FileMinus);
    expect(GIT_FILE_STATUS_STYLE.deleted).toBe(GIT_DELETED_STYLE);
    expect(GIT_UNTRACKED_STYLE.Icon).toBe(FilePlus);
    expect(GIT_FILE_STATUS_STYLE.untracked).toBe(GIT_UNTRACKED_STYLE);
  });
});

describe('summarizeGitCounts', () => {
  it('counts modified and renamed together, additions, deletions and untracked apart', () => {
    expect(summarizeGitCounts({ modified: 3, added: 1, renamed: 2, deleted: 4, untracked: 5 }))
      .toEqual({ changed: 5, added: 1, deleted: 4, untracked: 5 });
  });
});
