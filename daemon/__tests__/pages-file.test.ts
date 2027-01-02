import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPageFile, resolvePageFile } from '../services/pages/page-file';

let dir: string;
beforeEach(() => { dir = realpathSync(mkdtempSync(join(tmpdir(), 'pages-'))); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const write = (name: string, text = '<p>Lemonade stand</p>'): string => {
  const p = join(dir, name);
  writeFileSync(p, text);
  return p;
};

describe('resolvePageFile', () => {
  it('accepts a regular .html file, whatever the case of its extension', async () => {
    const p = write('Report.HTML');
    await expect(resolvePageFile(p)).resolves.toBe(p);
  });

  it('returns the target of a link', async () => {
    const p = write('real.html');
    symlinkSync(p, join(dir, 'link.html'));
    await expect(resolvePageFile(join(dir, 'link.html'))).resolves.toBe(p);
  });

  it('refuses a link named .html whose target is not', async () => {
    symlinkSync(write('secrets.txt'), join(dir, 'link.html'));
    await expect(resolvePageFile(join(dir, 'link.html'))).rejects.toThrow(/\.html/);
  });

  it('refuses a relative path, another extension, a folder, a missing file and a named pipe', async () => {
    mkdirSync(join(dir, 'folder.html'));
    execFileSync('mkfifo', [join(dir, 'pipe.html')]);
    await expect(resolvePageFile('report.html')).rejects.toThrow(/absolute/);
    await expect(resolvePageFile(write('a.txt'))).rejects.toThrow(/\.html/);
    await expect(resolvePageFile(join(dir, 'folder.html'))).rejects.toThrow(/regular file/);
    await expect(resolvePageFile(join(dir, 'pipe.html'))).rejects.toThrow(/regular file/);
    await expect(resolvePageFile(join(dir, 'gone.html'))).rejects.toThrow(/not found/);
  });
});

describe('readPageFile', () => {
  it('reads the text', async () => {
    await expect(readPageFile(write('a.html', '<p>é</p>'))).resolves.toEqual({ html: '<p>é</p>' });
  });

  it('says what is wrong with a missing, empty or oversized file', async () => {
    await expect(readPageFile(join(dir, 'gone.html'))).resolves.toEqual({ problem: 'missing' });
    await expect(readPageFile(write('blank.html', ' \n'))).resolves.toEqual({ problem: 'empty' });
    await expect(readPageFile(write('big.html', 'x'.repeat(11)), 10)).resolves.toEqual({ problem: 'too-large' });
  });

  it('refuses a registered path that was later swapped for a link', async () => {
    const p = write('a.html');
    const other = write('other.html', 'private');
    rmSync(p);
    symlinkSync(other, p);
    await expect(readPageFile(p)).resolves.toEqual({ problem: 'not-allowed' });
  });

  it('refuses a registered path whose folder was later swapped for a link', async () => {
    mkdirSync(join(dir, 'site'));
    mkdirSync(join(dir, 'elsewhere'));
    const p = write('site/a.html');
    write('elsewhere/a.html', 'private');
    renameSync(join(dir, 'site'), join(dir, 'moved'));
    symlinkSync(join(dir, 'elsewhere'), join(dir, 'site'));
    await expect(readPageFile(p)).resolves.toEqual({ problem: 'not-allowed' });
  });

  it('refuses a registered path that became a named pipe, without hanging', async () => {
    execFileSync('mkfifo', [join(dir, 'pipe.html')]);
    await expect(readPageFile(join(dir, 'pipe.html'))).resolves.toEqual({ problem: 'not-allowed' });
  });
});
