import { describe, it, expect, afterAll } from 'vitest';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PassThrough } from 'node:stream';
import { loadInventory } from '../../scripts/cli-review-diff';
import {
  PROBE_PROMPTS,
  analyzeProbe,
  catalogModelsWithoutPriceRow,
  handledCliRequests,
  probeArgs,
  runProbe,
  spawnClaude,
  saveProbe,
  loadProbe,
  loadProbeBaseline,
  type ProbeFrame,
} from '../../scripts/cli-review-probe';

const REPO = path.resolve(__dirname, '../..');

const made: string[] = [];
afterAll(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
function mkTmp(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-review-probe-'));
  made.push(dir);
  return dir;
}

const init: ProbeFrame = { type: 'system', subtype: 'init', session_id: 's', uuid: 'u1', tools: [] };
const result: ProbeFrame = { type: 'result', subtype: 'success', session_id: 's', uuid: 'u2', total_cost_usd: 0.0123 };

describe('handledCliRequests', () => {
  it('reads the CLI -> host control requests the engine answers', () => {
    const handled = handledCliRequests(REPO);
    expect(handled).toContain('can_use_tool');
    expect(handled).toContain('elicitation');
  });
});

describe('probeArgs', () => {
  it('mirrors the stream-json spawn and never persists a transcript', () => {
    const args = probeArgs('haiku');
    for (const f of ['--output-format', '--input-format', '--verbose', '--include-partial-messages',
      '--forward-subagent-text', '--permission-prompt-tool', '--no-session-persistence', '--max-budget-usd']) {
      expect(args).toContain(f);
    }
    expect(args[args.indexOf('--model') + 1]).toBe('haiku');
  });

  it('forces a can_use_tool ask for the probe command even where user settings allow it', () => {
    const args = probeArgs('haiku');
    const settings = JSON.parse(args[args.indexOf('--settings') + 1]);
    expect(settings.permissions.ask).toEqual(['Bash(echo omnifex-probe)']);
    expect(PROBE_PROMPTS[0]).toContain('`echo omnifex-probe`');
  });

  it('keeps its subagent taking new turns past the ~30 s before the CLI writes a progress summary', () => {
    const timers = [...PROBE_PROMPTS[1].matchAll(/setTimeout\(\(\) => console\.log\('omnifex-step(\d)'\), (\d+)\)/g)];
    expect(timers.map((m) => m[1])).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(timers.reduce((ms, m) => ms + Number(m[2]), 0)).toBeGreaterThanOrEqual(45000);
    expect(PROBE_PROMPTS[1]).toContain('each as its own separate Bash call');
    expect(PROBE_PROMPTS[1]).toContain('in the foreground');
  });

  it('never chains a sleep, which the CLI refuses in the foreground (so the subagent backgrounded it)', () => {
    expect(PROBE_PROMPTS[1]).not.toContain('sleep');
  });
});

describe('analyzeProbe', () => {
  it('lists frame kinds, CLI requests, and what OmniFex would draw as Unrecognized', async () => {
    const inv = await loadInventory(REPO);
    const frames: ProbeFrame[] = [
      init,
      { type: 'stream_event', event: {}, session_id: 's', uuid: 'u3' },
      { type: 'control_request', request_id: 'r1', request: { subtype: 'can_use_tool', tool_name: 'Bash' } },
      { type: 'control_request', request_id: 'r2', request: { subtype: 'brand_new_ask' } },
      { type: 'system', subtype: 'task_progress', task_id: 't', summary: 'Running echo', session_id: 's', uuid: 'u4' },
      { type: 'zz_new_frame', session_id: 's', uuid: 'u5' },
      result,
    ];
    const a = analyzeProbe(frames, inv, ['can_use_tool', 'elicitation'], null);
    expect(a.kinds).toEqual(expect.arrayContaining(['system/init', 'stream_event', 'result/success', 'zz_new_frame']));
    expect(a.unrecognized).toEqual(['zz_new_frame']);
    expect(a.cliRequests).toEqual(['brand_new_ask', 'can_use_tool']);
    expect(a.unhandledCliRequests).toEqual(['brand_new_ask']);
    expect(a.taskProgress).toEqual({ frames: 1, withSummary: 1 });
    expect(a.costUsd).toBeCloseTo(0.0123);
  });

  it('skips baselined stream types, undrawn system subtypes and task_ markers', async () => {
    const inv = await loadInventory(REPO);
    const frames: ProbeFrame[] = [
      { type: 'prompt_suggestion', suggestion: 'x', session_id: 's', uuid: 'a' },
      { type: 'system', subtype: 'task_brand_new', session_id: 's', uuid: 'b' },
      { type: 'system', subtype: 'peer_message_hold', session_id: 's', uuid: 'c' },
    ];
    expect(analyzeProbe(frames, inv, [], null).unrecognized).toEqual([]);
  });

  it('diffs kinds and keys against the earlier version\'s probe', async () => {
    const inv = await loadInventory(REPO);
    const before = analyzeProbe([init, result], inv, [], null);
    const after = analyzeProbe([
      { ...init, fresh_key: 1 },
      { type: 'system', subtype: 'status', session_id: 's', uuid: 'z' },
      result,
    ], inv, [], before);
    expect(after.newKinds).toEqual(['system/status']);
    expect(after.newKeys).toEqual(['system/init.fresh_key']);
    expect(after.goneKinds).toEqual([]);
  });
});

describe('catalogModelsWithoutPriceRow', () => {
  const reply = (...resolved: string[]): ProbeFrame => ({
    type: 'control_response',
    response: { subtype: 'success', request_id: 'probe-1', response: { models: resolved.map((resolvedModel) => ({ value: 'x', resolvedModel })) } },
  });

  it('names a model that only an older version\'s row or the family row matches', () => {
    expect(catalogModelsWithoutPriceRow([reply('claude-opus-5-99', 'claude-opus-5-99[1m]', 'claude-newfamily-1')]))
      .toEqual(['claude-newfamily-1 (no row)', 'claude-opus-5-99 (priced by opus-5)']);
  });

  it('accepts a model with its own row, dated or [1m]', () => {
    expect(catalogModelsWithoutPriceRow([reply('claude-opus-5', 'claude-opus-5-5[1m]', 'claude-haiku-4-5-20251001')])).toEqual([]);
  });

  it('is null when no frame carried a catalog, which is not a clean result', () => {
    expect(catalogModelsWithoutPriceRow([init, result])).toBeNull();
  });
});

describe('spawnClaude', () => {
  it('removes its scratch cwd and the project folder the CLI leaves for it, and nothing else', async () => {
    const configDir = mkTmp();
    const other = path.join(configDir, 'projects', '-Users-me-repo');
    fs.mkdirSync(other, { recursive: true });
    const seen = path.join(configDir, 'seen');
    const cli = path.join(configDir, 'fake-claude');
    fs.writeFileSync(cli, [
      '#!/bin/sh',
      'key=$(pwd -P | sed "s/[^a-zA-Z0-9]/-/g")',
      'mkdir -p "$CLAUDE_CONFIG_DIR/projects/$key/session/subagents"',
      '{ pwd -P; ls "$CLAUDE_CONFIG_DIR/projects"; } > "$CLAUDE_CONFIG_DIR/seen"',
    ].join('\n'), { mode: 0o755 });

    const child = spawnClaude(cli, 'haiku', configDir)();
    await new Promise((resolve) => child.on('close', resolve));

    const [cwd, ...during] = fs.readFileSync(seen, 'utf8').trim().split('\n');
    expect(during).toHaveLength(2);
    expect(fs.existsSync(cwd)).toBe(false);
    expect(fs.readdirSync(path.join(configDir, 'projects'))).toEqual(['-Users-me-repo']);
  });
});

describe('saveProbe / loadProbe', () => {
  it('round-trips a probe by version, and a missing one is null', async () => {
    const dir = mkTmp();
    const inv = await loadInventory(REPO);
    const a = analyzeProbe([init, result], inv, [], null);
    saveProbe(dir, '9.9.9', a, [init, result]);
    expect(loadProbe(dir, '9.9.9')?.kinds).toEqual(a.kinds);
    const raw = fs.readFileSync(path.join(dir, '9.9.9.frames.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    expect(raw).toEqual([init, result]);
    expect(loadProbe(dir, '0.0.1')).toBeNull();
  });
});

describe('loadProbeBaseline', () => {
  it('unions the kinds and keys of every probe saved for an earlier version', async () => {
    const dir = mkTmp();
    const inv = await loadInventory(REPO);
    const thinking: ProbeFrame = { type: 'system', subtype: 'thinking_tokens', session_id: 's', uuid: 'u3' };
    saveProbe(dir, '2.1.9', analyzeProbe([init, thinking], inv, [], null), [init, thinking]);
    saveProbe(dir, '2.1.10', analyzeProbe([init, result], inv, [], null), [init, result]);
    saveProbe(dir, '2.1.11', analyzeProbe([{ ...init, later: 1 }], inv, [], null), [init]);
    const base = loadProbeBaseline(dir, '2.1.11');
    expect(base?.kinds).toEqual(['result/success', 'system/init', 'system/thinking_tokens']);
    expect(base?.keys).not.toContain('system/init.later');
    const after = analyzeProbe([init, thinking, result], inv, [], base);
    expect(after.newKinds).toEqual([]);
    expect(loadProbeBaseline(dir, '2.1.9')).toBeNull();
  });
});

function fakeCli(script: (line: Record<string, unknown>, emit: (f: ProbeFrame) => void, end: () => void) => void) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const child = Object.assign(new EventEmitter(), { stdin, stdout, stderr, kill: () => { end(); return true; } });
  const written: Record<string, unknown>[] = [];
  const emit = (f: ProbeFrame) => stdout.write(JSON.stringify(f) + '\n');
  let ended = false;
  function end() {
    if (ended) return;
    ended = true;
    stdout.end();
    setImmediate(() => child.emit('close', 0));
  }
  let buf = '';
  stdin.on('data', (d: Buffer) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = JSON.parse(buf.slice(0, i));
      buf = buf.slice(i + 1);
      written.push(line);
      script(line, emit, end);
    }
  });
  stdin.on('finish', end);
  return { child, written };
}

describe('runProbe', () => {
  it('initializes, allows each tool ask, sends every prompt after the last result, and collects stdout', async () => {
    let turns = 0;
    const { child, written } = fakeCli((line, emit) => {
      if (line.type === 'control_request') {
        emit({ type: 'control_response', response: { subtype: 'success', request_id: line.request_id, response: {} } });
      } else if (line.type === 'user') {
        if (turns === 0) emit(init);
        emit({ type: 'control_request', request_id: `ask${turns}`, request: { subtype: 'can_use_tool', tool_name: 'Bash', input: { command: 'echo' }, tool_use_id: 't' } });
        turns++;
      } else if (line.type === 'control_response') {
        emit(result);
      }
    });
    const out = await runProbe({ spawn: () => child, timeoutMs: 5000 });
    expect(out.error).toBeUndefined();
    const sent = written.map((w) => w.type === 'control_request' ? `req:${(w.request as { subtype: string }).subtype}` : String(w.type));
    expect(sent.slice(0, 2)).toEqual(['req:initialize', 'req:set_max_thinking_tokens']);
    expect(sent.filter((s) => s === 'user')).toHaveLength(PROBE_PROMPTS.length);
    const allow = written.find((w) => w.type === 'control_response') as { response: { response: { behavior: string } } };
    expect(allow.response.response.behavior).toBe('allow');
    expect(out.frames.filter((f) => f.type === 'result')).toHaveLength(PROBE_PROMPTS.length);
  });

  it('answers an unknown CLI request with an error, as the engine does, instead of hanging', async () => {
    const { child, written } = fakeCli((line, emit) => {
      if (line.type === 'control_request') {
        emit({ type: 'control_response', response: { subtype: 'success', request_id: line.request_id, response: {} } });
      } else if (line.type === 'user') {
        emit({ type: 'control_request', request_id: 'odd', request: { subtype: 'brand_new_ask' } });
      } else if (line.type === 'control_response') {
        emit(result);
      }
    });
    const out = await runProbe({ spawn: () => child, timeoutMs: 5000 });
    expect(out.error).toBeUndefined();
    const reply = written.find((w) => w.type === 'control_response') as { response: { subtype: string } };
    expect(reply.response.subtype).toBe('error');
  });

  it('stops at the timeout and says so, keeping what it collected', async () => {
    const { child } = fakeCli((line, emit) => { if (line.type === 'user') emit(init); });
    const out = await runProbe({ spawn: () => child, timeoutMs: 50 });
    expect(out.error).toMatch(/timed out/);
    expect(out.frames.some((f) => f.subtype === 'init')).toBe(true);
  });
});
