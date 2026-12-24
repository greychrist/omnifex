import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as cliReviewPrompt from '@/lib/cliReviewPrompt';
import { CLI_REVIEW_PROMPT, renderCliReviewPrompt } from '@/lib/cliReviewPrompt';

describe('no user override', () => {
  it('exports no settings key: the prompt is repaired in the repo, not edited in the app', () => {
    expect('CLI_REVIEW_PROMPT_SETTING_KEY' in cliReviewPrompt).toBe(false);
    expect('DEFAULT_CLI_REVIEW_PROMPT' in cliReviewPrompt).toBe(false);
  });
});

describe('CLI_REVIEW_PROMPT', () => {
  it('carries both version placeholders', () => {
    expect(CLI_REVIEW_PROMPT).toContain('{reviewedVersion}');
    expect(CLI_REVIEW_PROMPT).toContain('{installedVersion}');
  });

  it('uses no positional $1/$2 markers', () => {
    expect(CLI_REVIEW_PROMPT).not.toMatch(/\$[12]\b/);
  });

  it('still names the surfaces the review has to check', () => {
    expect(CLI_REVIEW_PROMPT).toContain('src/types/jsonl.ts');
    expect(CLI_REVIEW_PROMPT).toContain('permission-prompt-tool');
    expect(CLI_REVIEW_PROMPT).toContain('REVIEWED_CLI_VERSION');
  });

  it('asks for the diff, not just a changelog read', () => {
    expect(CLI_REVIEW_PROMPT).toMatch(/Installed vs OmniFex/);
    expect(CLI_REVIEW_PROMPT).toContain('cliSidechannelRecords.ts');
  });

  it('is self-contained prose, not a slash-command invocation', () => {
    expect(CLI_REVIEW_PROMPT.trimStart()).not.toMatch(/^\//);
    expect(CLI_REVIEW_PROMPT.length).toBeGreaterThan(500);
  });
});

describe('CLI_REVIEW_PROMPT pointers', () => {
  const REPO = path.resolve(__dirname, '../../..');
  const PATH_RE = /`((?:src|daemon|docs|scripts|macos|packaging)\/[\w./-]+?)(?::\d+)?`/g;

  it('names only repo paths that exist', () => {
    const paths = [...CLI_REVIEW_PROMPT.matchAll(PATH_RE)].map((m) => m[1].replace(/\/$/, ''));
    expect(paths.length).toBeGreaterThan(30);
    const missing = paths.filter((p) => !fs.existsSync(path.join(REPO, p)));
    expect(missing).toEqual([]);
  });

  it('names only symbols that exist in the file it says they live in', () => {
    // Convention: `path/to/file.ts` (`symbolA`, `symbolB`)
    const pairs = [...CLI_REVIEW_PROMPT.matchAll(/`([\w./-]+\.(?:ts|tsx|md|mjs|swift))` \(([^)]*)\)/g)];
    expect(pairs.length).toBeGreaterThan(8);
    const missing: string[] = [];
    for (const [, file, list] of pairs) {
      const text = fs.readFileSync(path.join(REPO, file), 'utf8');
      for (const [, sym] of list.matchAll(/`([^`]+)`/g)) {
        if (!text.includes(sym)) missing.push(`${file}: ${sym}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('points at the diff script it relies on', () => {
    expect(CLI_REVIEW_PROMPT).toContain('npm run cli-review:diff');
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO, 'package.json'), 'utf8'));
    expect(pkg.scripts['cli-review:diff']).toContain('scripts/cli-review-diff.ts');
  });

  it('explains the compiled-binary mode, since 2.1.339 ships no JS to extract from', () => {
    expect(CLI_REVIEW_PROMPT).toMatch(/compiled ahead of time/);
    expect(CLI_REVIEW_PROMPT).toContain('claude-agent-sdk');
    expect(CLI_REVIEW_PROMPT).toMatch(/Transcripts written by/);
  });

  it('runs the stdout probe, the only check that sees frames no transcript holds', () => {
    expect(CLI_REVIEW_PROMPT).toContain('npm run cli-review:diff -- {reviewedVersion} {installedVersion} --probe');
    expect(CLI_REVIEW_PROMPT).toMatch(/Stdout probe of/);
    expect(CLI_REVIEW_PROMPT).toContain('scripts/cli-review-probe.ts');
  });

  it('tells the reviewer to repair the prompt and script when they rot', () => {
    expect(CLI_REVIEW_PROMPT).toContain('src/lib/cliReviewPrompt.ts');
    expect(CLI_REVIEW_PROMPT).toMatch(/ANCHOR NOT FOUND/);
  });

  it('asks for a report that says what changed and what was checked, not just the verdict', () => {
    expect(CLI_REVIEW_PROMPT).toContain('**What changed in Claude Code**');
    expect(CLI_REVIEW_PROMPT).toContain('**What I checked**');
    expect(CLI_REVIEW_PROMPT).toContain('**Still watching**');
    expect(CLI_REVIEW_PROMPT).toContain('**Fixed**');
    expect(CLI_REVIEW_PROMPT).toContain('**For you to do**');
  });

  it('keeps only silent failures as open items', () => {
    expect(CLI_REVIEW_PROMPT).toMatch(/open item only if it would fail silently/);
  });
});

describe('renderCliReviewPrompt', () => {
  it('fills both versions everywhere and leaves no placeholder behind', () => {
    const out = renderCliReviewPrompt('2.1.222', '2.1.224');
    expect(out).not.toContain('{reviewedVersion}');
    expect(out).not.toContain('{installedVersion}');
    expect(out.split('2.1.222').length).toBe(CLI_REVIEW_PROMPT.split('{reviewedVersion}').length);
    expect(out.split('2.1.224').length).toBe(CLI_REVIEW_PROMPT.split('{installedVersion}').length);
  });

  it('does not let a version string containing $& corrupt the output', () => {
    // String.replace treats $& in the *replacement* as a backreference.
    expect(renderCliReviewPrompt('a', '$&x')).toContain('$&x');
  });
});
