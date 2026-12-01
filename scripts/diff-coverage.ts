import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

export type LineHits = Map<string, Map<number, number>>;
export type ChangedLines = Map<string, Set<number>>;

export interface FileCoverage {
  file: string;
  total: number;
  covered: number;
  uncovered: number[];
}

export interface DiffCoverageResult {
  total: number;
  covered: number;
  pct: number;
  pass: boolean;
  threshold: number;
  files: FileCoverage[];
}

export const DEFAULT_THRESHOLD = 80;

export function parseLcov(text: string, root: string): LineHits {
  const out: LineHits = new Map();
  let current: Map<number, number> | null = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('SF:')) {
      const rel = path.relative(root, path.resolve(root, line.slice(3).trim()));
      current = new Map();
      out.set(rel.split(path.sep).join('/'), current);
    } else if (line.startsWith('DA:') && current) {
      const [lineNo, count] = line.slice(3).split(',');
      current.set(Number(lineNo), Number(count));
    } else if (line.startsWith('end_of_record')) {
      current = null;
    }
  }
  return out;
}

export function parseChangedLines(diff: string): ChangedLines {
  const out: ChangedLines = new Map();
  let current: Set<number> | null = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      const target = line.slice(4).trim();
      if (target === '/dev/null') {
        current = null;
        continue;
      }
      const file = target.startsWith('b/') ? target.slice(2) : target;
      current = out.get(file) ?? new Set();
      out.set(file, current);
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk && current) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let n = start; n < start + count; n++) current.add(n);
    }
  }
  for (const [file, lines] of out) if (lines.size === 0) out.delete(file);
  return out;
}

export function diffCoverage(
  changed: ChangedLines,
  hits: LineHits,
  threshold: number = DEFAULT_THRESHOLD,
): DiffCoverageResult {
  const files: FileCoverage[] = [];
  let total = 0;
  let covered = 0;
  for (const [file, lines] of changed) {
    const fileHits = hits.get(file);
    if (!fileHits) continue;
    const entry: FileCoverage = { file, total: 0, covered: 0, uncovered: [] };
    for (const n of [...lines].sort((a, b) => a - b)) {
      const count = fileHits.get(n);
      if (count === undefined) continue;
      entry.total++;
      if (count > 0) entry.covered++;
      else entry.uncovered.push(n);
    }
    if (entry.total === 0) continue;
    files.push(entry);
    total += entry.total;
    covered += entry.covered;
  }
  const pct = total === 0 ? 100 : (covered / total) * 100;
  return { total, covered, pct, pass: pct >= threshold, threshold, files };
}

function ranges(lines: number[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < lines.length) {
    let j = i;
    while (j + 1 < lines.length && lines[j + 1] === lines[j] + 1) j++;
    parts.push(i === j ? `${lines[i]}` : `${lines[i]}-${lines[j]}`);
    i = j + 1;
  }
  return parts.join(', ');
}

export function formatReport(result: DiffCoverageResult, base: string): string {
  const verdict = result.pass ? 'PASS' : 'FAIL';
  if (result.total === 0) return `${verdict}  diff coverage: no instrumented lines changed vs ${base}`;
  const lines = [
    `${verdict}  diff coverage: ${result.pct.toFixed(1)}% of ${result.total} changed lines covered (target ${result.threshold}%) vs ${base}`,
  ];
  for (const f of result.files) {
    if (f.uncovered.length === 0) continue;
    lines.push(`      ${f.file}  ${f.covered}/${f.total}  uncovered: ${ranges(f.uncovered)}`);
  }
  return lines.join('\n');
}

function git(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function untrackedAsDiff(cwd: string): string {
  const files = git(['ls-files', '--others', '--exclude-standard', '-z'], cwd)
    .split('\0')
    .filter(Boolean);
  return files
    .map((file) => {
      const count = fs.readFileSync(path.join(cwd, file), 'utf8').split('\n').length;
      return `+++ b/${file}\n@@ -0,0 +1,${count} @@`;
    })
    .join('\n');
}

function main(): number {
  const root = git(['rev-parse', '--show-toplevel'], process.cwd()).trim();
  const base = process.env.OMNIFEX_COVERAGE_BASE || 'main';
  const lcovPath = path.join(root, 'coverage', 'lcov.info');
  if (!fs.existsSync(lcovPath)) {
    console.error(`No coverage report at ${lcovPath}. Run \`npm run test:coverage\` first.`);
    return 1;
  }
  const mergeBase = git(['merge-base', base, 'HEAD'], root).trim();
  const diff = git(['diff', '-U0', '--no-color', '--no-ext-diff', mergeBase], root);
  const changed = parseChangedLines(`${diff}\n${untrackedAsDiff(root)}`);
  const hits = parseLcov(fs.readFileSync(lcovPath, 'utf8'), root);
  const result = diffCoverage(changed, hits);
  console.log(formatReport(result, base));
  if (result.pass) return 0;
  if (process.env.OMNIFEX_COVERAGE_DISPENSATION === '1') {
    console.log('      dispensation granted: reported, not failed');
    return 0;
  }
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
