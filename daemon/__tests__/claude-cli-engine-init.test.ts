// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';

const written: string[] = [];
let child: EventEmitter & { stdin: PassThrough; stdout: PassThrough; stderr: PassThrough; kill: () => void; pid: number };
function fakeChild() {
  child = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(), kill: () => {}, pid: 4242,
  });
  child.stdin.on('data', (chunk: Buffer) => { written.push(chunk.toString()); });
  setImmediate(() => child.emit('spawn'));
  return child;
}

vi.mock('node:child_process', () => ({ spawn: vi.fn(() => fakeChild()) }));

import { createClaudeCliEngine } from '../services/agents/claude-cli-engine';

describe('ClaudeCliEngine — init data', () => {
  it('keeps system:init plugins, built-ins included', async () => {
    const engine = createClaudeCliEngine({ tabId: 't1', claudeBinaryPath: '/bin/claude' });
    await engine.start({ projectPath: '/tmp/p', configDir: '/tmp/cfg', sessionId: '11111111-2222-4333-8444-555555555555', resume: false });
    const plugins = [
      { name: 'superpowers', path: '/c/plugins/superpowers', source: 'superpowers@official' },
      { name: 'cc-plugin-agents-md', path: 'builtin', source: 'cc-plugin-agents-md@builtin' },
    ];
    child.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'init', session_id: 's', plugins })}\n`);
    await vi.waitFor(() => { expect(engine.getInitData()?.plugins).toEqual(plugins); });
  });

  it('takes the command list from the initialize reply, and replaces it on commands_changed', async () => {
    written.length = 0;
    const engine = createClaudeCliEngine({ tabId: 't1', claudeBinaryPath: '/bin/claude' });
    await engine.start({ projectPath: '/tmp/p', configDir: '/tmp/cfg', sessionId: '11111111-2222-4333-8444-555555555555', resume: false });
    let initialize: { request_id?: string } | undefined;
    await vi.waitFor(() => {
      initialize = written.join('').trim().split('\n').map((l) => JSON.parse(l) as { request_id?: string; request?: { subtype?: string } })
        .find((l) => l.request?.subtype === 'initialize');
      expect(initialize).toBeDefined();
    });
    const atStart = [{ name: 'anthropic-skills:pdf', description: 'PDFs', argumentHint: '' }];
    child.stdout.write(`${JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: initialize!.request_id, response: { commands: atStart } } })}\n`);
    child.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'init', session_id: 's', slash_commands: ['anthropic-skills:pdf'] })}\n`);
    await vi.waitFor(() => { expect(engine.getInitData()?.commands).toEqual(atStart); });

    const later = [{ name: 'pdf', description: 'PDFs', argumentHint: '' }, { name: 'github:review', description: 'MCP skill', argumentHint: '' }];
    child.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'commands_changed', session_id: 's', commands: later })}\n`);
    await vi.waitFor(() => { expect(engine.getInitData()?.commands).toEqual(later); });
  });

  it('takes models, agents and account from the initialize reply, which system:init lacks', async () => {
    written.length = 0;
    const engine = createClaudeCliEngine({ tabId: 't1', claudeBinaryPath: '/bin/claude' });
    await engine.start({ projectPath: '/tmp/p', configDir: '/tmp/cfg', sessionId: '11111111-2222-4333-8444-555555555555', resume: false });
    let initialize: { request_id?: string } | undefined;
    await vi.waitFor(() => {
      initialize = written.join('').trim().split('\n').map((l) => JSON.parse(l) as { request_id?: string; request?: { subtype?: string } })
        .find((l) => l.request?.subtype === 'initialize');
      expect(initialize).toBeDefined();
    });
    const pending = engine.whenInitialized!();
    child.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'init', session_id: 's', agents: ['Explore'] })}\n`);
    const models = [{ value: 'default', resolvedModel: 'claude-opus-5-5', displayName: 'Default' }];
    const agents = [{ name: 'Explore', description: 'Read-only search' }];
    const account = { email: 'me@example.com', subscriptionType: 'max' };
    child.stdout.write(`${JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: initialize!.request_id, response: { models, agents, account } } })}\n`);
    const data = await pending;
    expect(data).toMatchObject({ models, agents, account });
    expect(engine.getInitData()).toMatchObject({ models, agents, account });
  });

  it('whenInitialized settles with init data when the CLI refuses initialize', async () => {
    written.length = 0;
    const engine = createClaudeCliEngine({ tabId: 't1', claudeBinaryPath: '/bin/claude' });
    await engine.start({ projectPath: '/tmp/p', configDir: '/tmp/cfg', sessionId: '11111111-2222-4333-8444-555555555555', resume: false });
    let initialize: { request_id?: string } | undefined;
    await vi.waitFor(() => {
      initialize = written.join('').trim().split('\n').map((l) => JSON.parse(l) as { request_id?: string; request?: { subtype?: string } })
        .find((l) => l.request?.subtype === 'initialize');
      expect(initialize).toBeDefined();
    });
    child.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'init', session_id: 's', agents: ['Explore'] })}\n`);
    child.stdout.write(`${JSON.stringify({ type: 'control_response', response: { subtype: 'error', request_id: initialize!.request_id, error: 'unknown' } })}\n`);
    expect(await engine.whenInitialized!()).toMatchObject({ agents: ['Explore'] });
  });
});
