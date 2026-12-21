import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  EXTRACTORS,
  RENDERED_FROM_UNKNOWN,
  UNDRAWN_SYSTEM_SUBTYPES,
  UNDRAWN_STREAM_TYPES,
  extractSessionRecordTypes,
  extractStreamFrameTypes,
  extractSystemSubtypes,
  USAGE_ANCHORS,
  coverage,
  diffSets,
  extractMergeMap,
  isCompiledBundle,
  loadInventory,
  readSdkSurface,
  runReview,
  scanTranscripts,
} from '../../scripts/cli-review-diff';

const REPO = path.resolve(__dirname, '../..');

const made: string[] = [];
function mkTmp(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-review-diff-'));
  made.push(dir);
  return dir;
}
afterAll(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

function extractor(name: string) {
  const e = EXTRACTORS.find((x) => x.name === name);
  if (!e) throw new Error(`no extractor ${name}`);
  return e;
}

function fakeBundle(extra = ''): string {
  return [
    // Bare keys where the minifier allows them, quoted where hyphenated — as
    // the real bundle writes it.
    'var M={user:"transcript",assistant:"transcript",system:"transcript",',
    'attachment:"transcript","atis-latch":"latest","ai-title":"latest"};',
    'x={hook_event_name:"PreToolUse"};x={hook_event_name:"Stop"};',
    'y={type:"control_request"};y={type:"control_response"};',
    'this.request({subtype:"interrupt"});this.request({subtype:"set_model"});',
    // Includes @internal schemas, which never go through this.request.
    'P=m(()=>u({subtype:T("prompt_draft_activity")}));Q=m(()=>Z({subtype:Y("interrupt")}));',
    'z.option("--resume <id>");z.option("-p, --print");',
    'q.describe("A host wrapping keyboard input must stamp it");',
    'r={subtype:"init"};r={subtype:"success"};',
    'w={type:"system",subtype:"compact_boundary"};',
    'u={origin:{kind:"human"}};u={origin:{kind:"sdk"}};',
    'c={type:"control_request",request:{subtype:"can_use_tool",tool_name:t,input:i,...s&&{permission_suggestions:s}}};',
    'h={assistant:!0,user:!0,result:!0,system:!0,keep_alive:!1};',
    extra,
  ].join('\n');
}

describe('extractMergeMap', () => {
  it('widens from a known key to the enclosing object, keeping strategies', () => {
    expect(extractMergeMap(fakeBundle())).toEqual([
      'ai-title=latest',
      'assistant=transcript',
      'atis-latch=latest',
      'attachment=transcript',
      'system=transcript',
      'user=transcript',
    ]);
  });

  it('still finds the map when the first anchor key has gone', () => {
    const text = 'var M={"user":"transcript","custom-title":"latest","x-new":"latest"};';
    expect(extractMergeMap(text)).toContain('x-new=latest');
  });

  it('returns [] when no anchor resolves to a map with transcript entries', () => {
    expect(extractMergeMap('nothing here')).toEqual([]);
  });
});

describe('EXTRACTORS', () => {
  it('reads the literal sets the review diffs', () => {
    const t = fakeBundle();
    expect(extractor('hook_event_name').extract(t)).toEqual(['PreToolUse', 'Stop']);
    expect(extractor('control envelopes').extract(t)).toEqual(['control_request', 'control_response']);
    expect(extractor('SDK control requests').extract(t)).toEqual(['interrupt', 'set_model']);
    expect(extractor('control request schemas').extract(t)).toEqual(['interrupt', 'prompt_draft_activity']);
    expect(extractor('CLI flags').extract(t)).toEqual(['--print', '--resume']);
    expect(extractor('.describe() strings').extract(t)).toEqual([
      'A host wrapping keyboard input must stamp it',
    ]);
    expect(extractor('origin kinds').extract(t)).toEqual(['human', 'sdk']);
    expect(extractor('can_use_tool payload keys').extract(t)).toEqual(
      ['input', 'permission_suggestions', 'tool_name'],
    );
    expect(extractor('object keys').extract(t)).toEqual(
      expect.arrayContaining(['hook_event_name', 'tool_name', 'permission_suggestions']),
    );
    expect(extractor('subtype literals').extract(t)).toEqual(
      expect.arrayContaining(['init', 'success', 'interrupt']),
    );
  });
});

describe('can_use_tool payload keys', () => {
  // 2.1.329 spreads `...r.mcpInfo&&{…}` before most keys, so a capture cannot
  // stop at the first `}`.
  it('reads past nested objects and calls to every top-level key', () => {
    const t = 'x={type:"control_request",request:{subtype:"can_use_tool",tool_name:r.name,'
      + '...r.mcpInfo&&{mcp_server:W(r.mcpInfo)},input:q,'
      + 'decision_reason_rule_source:M?.type==="rule"?M.rule.source:void 0,'
      + '...X&&{matched_ask_rule:{source:X.source,tool_name:X.t}},'
      + 'auto_modes_check_raised:we(y)||void 0,label:`a:${b}`,'
      + 'requires_user_interaction:f()||void 0},Y.signal,K)';
    expect(EXTRACTORS.find((e) => e.name === 'can_use_tool payload keys')!.extract(t)).toEqual([
      'auto_modes_check_raised',
      'decision_reason_rule_source',
      'input',
      'label',
      'matched_ask_rule',
      'mcp_server',
      'requires_user_interaction',
      'tool_name',
    ]);
  });
});

describe('.describe() strings', () => {
  // 2.1.312 put `ask_user_question_unanswered_v1` in a ~2,000-character string.
  it('keeps a long description whole', () => {
    const long = `Protocol capabilities. ${'x'.repeat(2500)} send it only to a session that advertises this.`;
    expect(extractor('.describe() strings').extract(`a.describe("${long}")`)).toEqual([long]);
  });
});

describe('diffSets', () => {
  it('reports both directions', () => {
    expect(diffSets(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
  });
});

describe('USAGE_ANCHORS', () => {
  it('is drawn from strings the /usage parser actually contains', () => {
    const parser = fs.readFileSync(path.join(REPO, 'daemon/services/usage-runner/parser.ts'), 'utf8');
    for (const a of USAGE_ANCHORS) expect(parser).toContain(a);
  });
});

describe('RENDERED_FROM_UNKNOWN', () => {
  it('names only types the Modern renderer really draws from the unknown kind', () => {
    const lines = fs.readFileSync(path.join(REPO, 'src/lib/modernLines.ts'), 'utf8');
    for (const t of RENDERED_FROM_UNKNOWN) expect(lines).toContain(`raw.type === '${t}'`);
  });
});

describe('extractSessionRecordTypes', () => {
  it('reads records appended with a sessionId, not every object that has one', () => {
    const t = 'Y.push({type:"repl-mode",replMode:A,sessionId:o});E(_({type:"relocated",sessionId:o,relocatedCwd:h}));q={type:"x",a:{b:1},sessionId:z}';
    expect(extractSessionRecordTypes(t)).toEqual(['relocated', 'repl-mode']);
  });
});

describe('extractSystemSubtypes', () => {
  it('reads both the schema form and the emitted-object form', () => {
    const t = 'a=u({type:C("system"),subtype:C("from_schema"),x:1});b={type:"system",subtype:"from_emit",y:2};c={type:"user",subtype:"not_system"}';
    expect(extractSystemSubtypes(t)).toEqual(['from_emit', 'from_schema']);
  });
});

describe('extractStreamFrameTypes', () => {
  it('reads the frame types the CLI forwards to an SDK host, not the ones it keeps back', () => {
    const t = 'var h={assistant:!0,user:!0,result:!0,system:!0,command_lifecycle:!0,keep_alive:!1,control_request:!1};'
      + 'var g={assistant:!0,user:!0,attachment:!0,grouped_tool_use:!0};';
    expect(extractStreamFrameTypes(t)).toEqual(['assistant', 'command_lifecycle', 'result', 'system', 'user']);
  });

  it('returns [] when the map has moved', () => {
    expect(extractStreamFrameTypes('var h={assistant:!0};')).toEqual([]);
  });
});

describe('UNDRAWN_STREAM_TYPES', () => {
  it('holds only frame types OmniFex would otherwise draw as Unrecognized', async () => {
    const inv = await loadInventory(REPO);
    for (const t of Object.keys(UNDRAWN_STREAM_TYPES)) expect([t, inv.isUnrecognizedRecord(t)]).toEqual([t, true]);
  });
});

describe('UNDRAWN_SYSTEM_SUBTYPES', () => {
  it('holds only subtypes OmniFex does not classify (a classified one belongs in SYSTEM_SUBTYPES alone)', async () => {
    const inv = await loadInventory(REPO);
    for (const s of Object.keys(UNDRAWN_SYSTEM_SUBTYPES)) expect([s, inv.isUnrecognizedSystemSubtype(s)]).toEqual([s, true]);
  });
});

describe('loadInventory (bound to the real code)', () => {
  it('finds what OmniFex sends and passes, wherever it is sent from', async () => {
    const inv = await loadInventory(REPO);
    for (const s of ['side_question', 'rename_session', 'apply_flag_settings', 'initialize',
      'generate_session_title', 'interrupt', 'mcp_toggle']) {
      expect(inv.controlSubtypesSent).toContain(s);
    }
    for (const f of ['--permission-prompt-tool', '--resume', '--input-format', '--mcp-config']) {
      expect(inv.cliFlagsPassed).toContain(f);
    }
    expect(inv.hookEvents).toContain('PreToolUse');
    expect(inv.isUnrecognizedRecord('atis-latch')).toBe(false);
    expect(inv.isUnrecognizedRecord('user')).toBe(false);
    expect(inv.isUnrecognizedRecord('summary')).toBe(false);
    expect(inv.isUnrecognizedRecord('brand-new-record')).toBe(true);
    // Unknown to the classifier, but drawn under its own kind: not an Unrecognized card.
    expect(inv.isUnrecognizedRecord('command_lifecycle')).toBe(false);
    expect(inv.isUnrecognizedSystemSubtype('compact_boundary')).toBe(false);
    expect(inv.isUnrecognizedSystemSubtype('init')).toBe(false);
    expect(inv.isUnrecognizedSystemSubtype('brand_new_subtype')).toBe(true);
  });
});

describe('coverage', () => {
  it('flags gaps between the installed binary and OmniFex', async () => {
    const inv = await loadInventory(REPO);
    const text = fakeBundle('x={hook_event_name:"BrandNewHook"};').replace(
      '"ai-title":"latest"', '"ai-title":"latest","brand-new-record":"latest"');
    const findings = Object.fromEntries(coverage(text, inv).map((f) => [f.check, f.items]));
    expect(findings['record types OmniFex would draw as Unrecognized']).toEqual(['brand-new-record']);
    expect(findings['hook events missing from HOOK_EVENTS']).toContain('BrandNewHook');
    expect(findings['control subtypes we send that the binary lacks']).toContain('side_question');
    expect(findings['CLI flags we pass that the binary lacks']).toContain('--permission-prompt-tool');
    expect(findings['SDK control requests not in the catalog']).toEqual([]);
    const sys = coverage(`${text}\ns={type:"system",subtype:"brand_new_subtype"};s={type:"system",subtype:"compact_boundary"};s={type:"system",subtype:"agents_killed"};`, inv);
    expect(sys.find((f) => f.check === 'system subtypes OmniFex would draw as Unrecognized')?.items)
      .toEqual(['brand_new_subtype']);
    expect(sys.find((f) => f.check === 'undrawn-subtype baseline entries the binary no longer has')?.items)
      .not.toContain('agents_killed');
    expect(sys.find((f) => f.check === 'undrawn-subtype baseline entries the binary no longer has')?.items)
      .toContain('api_retry');
    const meta = coverage(`${text}\nY.push({type:"metadata-only",replMode:r,sessionId:y});Y.push({type:"atis-latch",sessionId:y});`, inv);
    expect(meta.find((f) => f.check === 'record types OmniFex would draw as Unrecognized')?.items)
      .toEqual(['brand-new-record', 'metadata-only']);
    expect(findings['catalog entries the SDK no longer offers']).not.toContain('prompt_draft_activity');
    const frames = coverage(text.replace('result:!0,', 'result:!0,stream_event:!0,command_lifecycle:!0,brand_new_frame:!0,'), inv);
    expect(frames.find((f) => f.check === 'stream-json frame types OmniFex would draw as Unrecognized')?.items)
      .toEqual(['brand_new_frame']);
    const withNew = coverage(`${text}\nthis.request({subtype:"brand_new_request"});`, inv);
    expect(withNew.find((f) => f.check === 'SDK control requests not in the catalog')?.items)
      .toEqual(['brand_new_request']);
  });
});

describe('runReview', () => {
  function tmpVersions(files: Record<string, string>): string {
    const dir = mkTmp();
    for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
    return dir;
  }

  it('diffs two versions and reports each set as same or moved', async () => {
    const dir = tmpVersions({
      '1.0.0': fakeBundle(),
      '1.0.1': fakeBundle('x={hook_event_name:"BrandNewHook"};'),
    });
    const { report, anchorsMissing } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO,
    });
    expect(report).toMatch(/hook_event_name: \+1 -0/);
    expect(report).toContain('+ BrandNewHook');
    expect(report).toMatch(/control envelopes: same \(2\)/);
    expect(anchorsMissing).toEqual([]);
  });

  it('names a check whose anchor found nothing, rather than reporting it clean', async () => {
    const dir = tmpVersions({ '1.0.0': 'empty', '1.0.1': 'empty' });
    const { report, anchorsMissing } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO,
    });
    expect(anchorsMissing).toContain('merge-strategy map');
    expect(report).toContain('ANCHOR NOT FOUND');
  });

  it('flags a /usage anchor whose count dropped, even when it is not zero', async () => {
    // 2.1.312 reworded the header; the old string survives only in the binary's
    // embedded changelog.
    const old = "What's contributing to your limits usage";
    const dir = tmpVersions({
      '1.0.0': fakeBundle(`a="${old}?";b="${old}?";`),
      '1.0.1': fakeBundle(`a="Fixed /usage under ${old}?";`),
    });
    const { report } = await runReview({ from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO });
    expect(report).toMatch(/limits usage: 2 -> 1 — DROPPED/);
    expect(report).not.toMatch(/Total cost:: 0 -> 0 — DROPPED/);
  });

  it('says the stdout probe was skipped unless one is passed', async () => {
    const dir = tmpVersions({ '1.0.0': fakeBundle(), '1.0.1': fakeBundle() });
    const { report } = await runReview({ from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO });
    expect(report).toContain('skipped: rerun with --probe');
  });

  it('reports the stdout probe, saves it, and diffs against every earlier probe', async () => {
    const dir = tmpVersions({ '1.0.0': fakeBundle(), '1.0.1': fakeBundle() });
    const probeDir = mkTmp();
    const frame = (type: string, extra = {}) => ({ type, session_id: 's', uuid: type, timestamp: '2026-01-01T00:00:00.000Z', ...extra });
    const first = await runReview({
      from: '0.9.9', to: '1.0.0', versionsDir: dir, repoRoot: REPO, probeDir,
      probe: async () => ({ frames: [frame('result', { subtype: 'success', total_cost_usd: 0.01 })], stderr: '' }),
    });
    expect(first.report).toContain('no probe earlier than 1.0.0 saved');
    const second = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO, probeDir,
      probe: async (bin) => {
        expect(bin).toBe(path.join(dir, '1.0.1'));
        return { frames: [frame('result', { subtype: 'success', total_cost_usd: 0.01 }), frame('zz_new_frame')], stderr: '' };
      },
    });
    expect(second.report).toMatch(/frames OmniFex would draw as Unrecognized: 1/);
    expect(second.report).toContain('* zz_new_frame');
    expect(second.report).toMatch(/kinds no earlier probe printed: 1\n {4}\+ zz_new_frame/);
    expect(fs.existsSync(path.join(probeDir, '1.0.1.json'))).toBe(true);
  });

  it('names catalog models with no price row, and fails the run when no catalog came back', async () => {
    const dir = tmpVersions({ '1.0.0': fakeBundle(), '1.0.1': fakeBundle() });
    const args = { from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO };
    const reply = { type: 'control_response', response: { response: { models: [{ resolvedModel: 'claude-opus-5-99' }] } } };
    const unpriced = await runReview({ ...args, probe: async () => ({ frames: [reply], stderr: '' }) });
    expect(unpriced.report).toMatch(/no price row of their own: 1 .*\n {4}\* claude-opus-5-99 \(priced by opus-5\)/);
    expect(unpriced.anchorsMissing).not.toContain('model catalog');
    const blind = await runReview({ ...args, probe: async () => ({ frames: [{ type: 'result' }], stderr: '' }) });
    expect(blind.anchorsMissing).toContain('model catalog');
  });

  it('fails the run when the probe printed nothing', async () => {
    const dir = tmpVersions({ '1.0.0': fakeBundle(), '1.0.1': fakeBundle() });
    const { report, anchorsMissing } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO,
      probe: async () => ({ frames: [], stderr: 'Not logged in', error: 'exited' }),
    });
    expect(anchorsMissing).toContain('stdout probe');
    expect(report).toContain('probe stopped early: exited (stderr: Not logged in)');
  });

  it('caps long lists unless asked for all of them', async () => {
    const many = Array.from({ length: 60 }, (_, i) => `k={newKey${i}:1};`).join('');
    const dir = tmpVersions({ '1.0.0': fakeBundle(), '1.0.1': fakeBundle(many) });
    const capped = await runReview({ from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO });
    expect(capped.report).toMatch(/… 20 more \(--full lists all\)/);
    const full = await runReview({ from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO, full: true });
    expect(full.report).toContain('+ newKey59');
  });

  it('runs coverage alone when the older version is not installed', async () => {
    const dir = tmpVersions({ '1.0.1': fakeBundle() });
    const { report } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: dir, repoRoot: REPO,
    });
    expect(report).toContain('1.0.0 is not installed');
    expect(report).toContain('hook events missing from HOOK_EVENTS');
  });
});

/** 2.1.339 onward: strings pooled end to end, no JS left to parse. */
function compiledBundle(extra = ''): string {
  return `\u0000can_use_toolrename_sessionapply_flag_settingsside_questioninterruptPreToolUseStop--resume--print${extra}Current session\u0000`;
}

function tmpDir(files: Record<string, string>): string {
  const dir = mkTmp();
  for (const [name, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), body);
  }
  return dir;
}

function sdkPackage(cliVersion: string, dts: string, mjs: string): Record<string, string> {
  return {
    [`${cliVersion}/package/package.json`]: JSON.stringify({ version: '0.0.0', claudeCodeVersion: cliVersion }),
    [`${cliVersion}/package/sdk.d.ts`]: dts,
    [`${cliVersion}/package/sdk.mjs`]: mjs,
  };
}

describe('isCompiledBundle', () => {
  it('tells an ahead-of-time binary from one that embeds its JS', () => {
    expect(isCompiledBundle(fakeBundle())).toBe(false);
    expect(isCompiledBundle(compiledBundle())).toBe(true);
  });
});

describe('readSdkSurface', () => {
  it('reads the requests, hook events and typings an SDK package carries', () => {
    const dir = tmpDir(sdkPackage('1.0.1',
      "export declare const HOOK_EVENTS: readonly ['PreToolUse', 'Stop'];\n",
      'this.request({subtype:"interrupt"});this.request({subtype:"set_model"});'));
    const sdk = readSdkSurface(path.join(dir, '1.0.1'));
    expect(sdk.requests).toEqual(['interrupt', 'set_model']);
    expect(sdk.hookEvents).toEqual(['PreToolUse', 'Stop']);
    expect(sdk.claudeCodeVersion).toBe('1.0.1');
  });
});

describe('scanTranscripts', () => {
  it('reads only the two versions, and reports what the newer one writes that the older never did', async () => {
    const inv = await loadInventory(REPO);
    const line = (o: object) => JSON.stringify(o);
    const dir = tmpDir({
      'projects/-p/a.jsonl': [
        line({ type: 'user', version: '1.0.0', sessionId: 's', uuid: 'u1', timestamp: 't', message: { role: 'user', content: 'hi' } }),
        line({ type: 'attachment', version: '1.0.0', attachment: { type: 'date' } }),
      ].join('\n'),
      'projects/-p/b.jsonl': [
        line({ type: 'user', version: '1.0.1', sessionId: 's', uuid: 'u2', timestamp: 't', newField: 1, message: { role: 'user', content: 'hi' } }),
        line({ type: 'attachment', version: '1.0.1', attachment: { type: 'brand_new_attachment' } }),
        line({ type: 'brand-new-record', sessionId: 's' }),
        line({ type: 'atis-latch', sessionId: 's' }),
        line({ type: 'user', version: '0.9.0', sessionId: 's', ignored: 1 }),
      ].join('\n'),
    });
    const scan = scanTranscripts([dir], '1.0.1', inv);
    expect(scan.files).toBe(1);
    expect(scan.unrecognized).toEqual(['brand-new-record']);
    expect(scan.newKeys).toEqual(['user.newField']);
    expect(scan.newAttachmentTypes).toEqual(['brand_new_attachment']);
  });

  it('counts a key or attachment any earlier version wrote as known, not only the immediately older one', async () => {
    const inv = await loadInventory(REPO);
    const line = (o: object) => JSON.stringify(o);
    const dir = tmpDir({
      'projects/-p/old.jsonl': [
        line({ type: 'assistant', version: '0.9.0', sessionId: 's', wireIngestContext: {} }),
        line({ type: 'attachment', version: '0.9.0', attachment: { type: 'rare' } }),
      ].join('\n'),
      'projects/-p/new.jsonl': [
        line({ type: 'assistant', version: '1.0.1', sessionId: 's', wireIngestContext: {}, freshKey: 1 }),
        line({ type: 'attachment', version: '1.0.1', attachment: { type: 'rare' } }),
      ].join('\n'),
    });
    const scan = scanTranscripts([dir], '1.0.1', inv);
    expect(scan.newKeys).toEqual(['assistant.freshKey']);
    expect(scan.newAttachmentTypes).toEqual([]);
  });
});

describe('runReview on a compiled binary', () => {
  it('falls back to presence checks, the SDK typings and the transcripts instead of reporting every set empty', async () => {
    const versions = tmpDir({ '1.0.0': fakeBundle(), '1.0.1': compiledBundle() });
    const sdk = tmpDir({
      ...sdkPackage('1.0.0', "export declare const HOOK_EVENTS: readonly ['PreToolUse', 'Stop'];\n/** old text */\n",
        'this.request({subtype:"interrupt"});'),
      ...sdkPackage('1.0.1', "export declare const HOOK_EVENTS: readonly ['PreToolUse', 'Stop', 'BrandNewHook'];\n/** new text */\n",
        'this.request({subtype:"interrupt"});this.request({subtype:"brand_new_request"});'),
    });
    const { report, anchorsMissing } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: versions, repoRoot: REPO, sdkDir: sdk, configDirs: [],
    });
    expect(anchorsMissing).toEqual([]);
    expect(report).toContain('compiled ahead of time');
    expect(report).not.toContain('ANCHOR NOT FOUND');
    // In 1.0.0's sets, gone from 1.0.1's string pool.
    expect(report).toMatch(/control request schemas: 1 of 2 no longer in 1\.0\.1[\s\S]*- prompt_draft_activity/);
    expect(report).toContain('+ new text');
    expect(report).toContain('- old text');
    const cov = report.slice(report.indexOf('## Installed'));
    expect(cov).toMatch(/hook events missing from HOOK_EVENTS: 1[\s\S]*\* BrandNewHook/);
    expect(cov).toMatch(/SDK control requests not in the catalog: 1[\s\S]*\* brand_new_request/);
    expect(cov).toMatch(/control subtypes we send that the binary lacks: \d+/);
    expect(cov).not.toMatch(/\* side_question/);
    expect(cov).not.toMatch(/\* rename_session/);
  });

  it('keeps only the two SDK packages a review reads', async () => {
    const versions = tmpDir({ '1.0.0': fakeBundle(), '1.0.1': compiledBundle() });
    const sdk = tmpDir({
      ...sdkPackage('0.9.0', "export declare const HOOK_EVENTS: readonly [];\n", ''),
      ...sdkPackage('1.0.0', "export declare const HOOK_EVENTS: readonly ['PreToolUse'];\n", ''),
      ...sdkPackage('1.0.1', "export declare const HOOK_EVENTS: readonly ['PreToolUse'];\n", ''),
      'notes.txt': 'not a version',
    });
    await runReview({ from: '1.0.0', to: '1.0.1', versionsDir: versions, repoRoot: REPO, sdkDir: sdk, configDirs: [], fetchSdk: false });
    expect(fs.readdirSync(sdk).sort()).toEqual(['1.0.0', '1.0.1', 'notes.txt']);
  });

  it('fails loudly when the SDK typings for a compiled binary cannot be had', async () => {
    const versions = tmpDir({ '1.0.0': fakeBundle(), '1.0.1': compiledBundle() });
    const { anchorsMissing } = await runReview({
      from: '1.0.0', to: '1.0.1', versionsDir: versions, repoRoot: REPO, sdkDir: tmpDir({}), configDirs: [], fetchSdk: false,
    });
    expect(anchorsMissing).toContain('SDK typings');
  });
});

