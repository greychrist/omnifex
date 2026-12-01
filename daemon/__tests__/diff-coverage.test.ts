import { describe, it, expect } from 'vitest';
import {
  parseLcov,
  parseChangedLines,
  diffCoverage,
  formatReport,
} from '../../scripts/diff-coverage';

const ROOT = '/repo';

describe('parseLcov', () => {
  it('maps each source file, relative to the root, to its line hit counts', () => {
    const lcov = [
      'TN:',
      'SF:/repo/src/a.ts',
      'DA:1,3',
      'DA:2,0',
      'end_of_record',
      'SF:/repo/daemon/b.ts',
      'DA:10,1',
      'end_of_record',
      '',
    ].join('\n');

    const hits = parseLcov(lcov, ROOT);

    expect([...hits.keys()]).toEqual(['src/a.ts', 'daemon/b.ts']);
    expect(hits.get('src/a.ts')).toEqual(new Map([[1, 3], [2, 0]]));
    expect(hits.get('daemon/b.ts')).toEqual(new Map([[10, 1]]));
  });

  it('ignores DA lines carrying a checksum field', () => {
    const hits = parseLcov('SF:/repo/x.ts\nDA:4,2,abc123\nend_of_record\n', ROOT);
    expect(hits.get('x.ts')).toEqual(new Map([[4, 2]]));
  });
});

describe('parseChangedLines', () => {
  it('collects added line numbers per file from a -U0 diff', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts',
      'index 111..222 100644',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -3,0 +4,2 @@ function f() {',
      '+one',
      '+two',
      '@@ -10 +12 @@',
      '-old',
      '+new',
      '@@ -20,2 +22,0 @@',
      '-gone',
      '-gone',
    ].join('\n');

    expect(parseChangedLines(diff)).toEqual(new Map([['src/a.ts', new Set([4, 5, 12])]]));
  });

  it('skips deleted files', () => {
    const diff = [
      'diff --git a/src/old.ts b/src/old.ts',
      'deleted file mode 100644',
      '--- a/src/old.ts',
      '+++ /dev/null',
      '@@ -1,2 +0,0 @@',
      '-a',
      '-b',
    ].join('\n');

    expect(parseChangedLines(diff)).toEqual(new Map());
  });

  it('reads new files from /dev/null', () => {
    const diff = [
      'diff --git a/src/new.ts b/src/new.ts',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/src/new.ts',
      '@@ -0,0 +1,3 @@',
      '+a',
      '+b',
      '+c',
    ].join('\n');

    expect(parseChangedLines(diff)).toEqual(new Map([['src/new.ts', new Set([1, 2, 3])]]));
  });
});

describe('diffCoverage', () => {
  const hits = new Map([
    ['src/a.ts', new Map([[1, 1], [2, 0], [3, 5], [4, 0]])],
  ]);

  it('counts only changed lines that the coverage report instruments', () => {
    const changed = new Map([['src/a.ts', new Set([1, 2, 3, 99])]]);

    const result = diffCoverage(changed, hits);

    expect(result.total).toBe(3);
    expect(result.covered).toBe(2);
    expect(result.files).toEqual([
      { file: 'src/a.ts', total: 3, covered: 2, uncovered: [2] },
    ]);
  });

  it('ignores files the coverage report does not know', () => {
    const changed = new Map([
      ['README.md', new Set([1, 2])],
      ['src/a.ts', new Set([3])],
    ]);

    const result = diffCoverage(changed, hits);

    expect(result.files.map((f) => f.file)).toEqual(['src/a.ts']);
    expect(result.total).toBe(1);
  });

  it('passes when no changed line is instrumented', () => {
    const result = diffCoverage(new Map([['docs.md', new Set([1])]]), hits);
    expect(result.total).toBe(0);
    expect(result.pass).toBe(true);
  });

  it('fails below the threshold and passes at it', () => {
    const fourFifths = new Map([
      ['f.ts', new Map([[1, 1], [2, 1], [3, 1], [4, 1], [5, 0]])],
    ]);
    const all = new Map([['f.ts', new Set([1, 2, 3, 4, 5])]]);
    const threeFifths = new Map([['f.ts', new Set([2, 3, 4, 5])]]);
    const lower = new Map([
      ['f.ts', new Map([[2, 1], [3, 1], [4, 0], [5, 0]])],
    ]);

    expect(diffCoverage(all, fourFifths, 80).pass).toBe(true);
    expect(diffCoverage(threeFifths, lower, 80).pass).toBe(false);
  });
});

describe('formatReport', () => {
  it('names the base, the percentage and each file with uncovered lines as ranges', () => {
    const report = formatReport(
      {
        total: 10,
        covered: 6,
        pct: 60,
        pass: false,
        threshold: 80,
        files: [
          { file: 'src/a.ts', total: 8, covered: 4, uncovered: [3, 4, 5, 9] },
          { file: 'src/b.ts', total: 2, covered: 2, uncovered: [] },
        ],
      },
      'main',
    );

    expect(report).toContain('FAIL');
    expect(report).toContain('60.0% of 10 changed lines covered (target 80%) vs main');
    expect(report).toContain('src/a.ts  4/8  uncovered: 3-5, 9');
    expect(report).not.toContain('src/b.ts');
  });

  it('says PASS when there is nothing to measure', () => {
    const report = formatReport(
      { total: 0, covered: 0, pct: 100, pass: true, threshold: 80, files: [] },
      'main',
    );
    expect(report).toContain('PASS');
    expect(report).toContain('no instrumented lines changed');
  });
});
