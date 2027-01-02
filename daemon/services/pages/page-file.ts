import { constants } from 'node:fs';
import { lstat, open, realpath } from 'node:fs/promises';
import { extname, isAbsolute } from 'node:path';

export const MAX_PAGE_BYTES = 10 * 1024 * 1024;

export type PageProblem = 'missing' | 'empty' | 'too-large' | 'not-allowed';
export type PageRead = { html: string } | { problem: PageProblem };

const isHtml = (path: string): boolean => extname(path).toLowerCase() === '.html';

/** The real path to register. Throws a message meant for Claude. */
export async function resolvePageFile(path: string): Promise<string> {
  if (!isAbsolute(path)) throw new Error('path must be absolute');
  let real: string;
  try {
    real = await realpath(path);
  } catch {
    throw new Error(`file not found: ${path}`);
  }
  if (!isHtml(real)) throw new Error('only .html files can be shown');
  if (!(await lstat(real)).isFile()) throw new Error('not a regular file');
  return real;
}

/** Re-checks everything: the path was vetted once, but its file or folder may since have become a link. */
export async function readPageFile(path: string, maxBytes = MAX_PAGE_BYTES): Promise<PageRead> {
  let handle;
  try {
    if ((await realpath(path)) !== path || !isHtml(path)) return { problem: 'not-allowed' };
    // O_NONBLOCK: opening a named pipe would otherwise wait for a writer forever.
    handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return { problem: code === 'ENOENT' || code === 'ENOTDIR' ? 'missing' : 'not-allowed' };
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) return { problem: 'not-allowed' };
    if (stat.size > maxBytes) return { problem: 'too-large' };
    // Bounded by what was asked for, not by `stat`: the file can grow while it is read.
    const buffer = Buffer.allocUnsafe(maxBytes + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await handle.read(buffer, length, Math.min(buffer.length - length, 1024 * 1024), length);
      if (bytesRead === 0) break;
      length += bytesRead;
    }
    if (length > maxBytes) return { problem: 'too-large' };
    const html = buffer.toString('utf8', 0, length);
    return html.trim() === '' ? { problem: 'empty' } : { html };
  } catch {
    return { problem: 'not-allowed' };
  } finally {
    await handle.close();
  }
}
