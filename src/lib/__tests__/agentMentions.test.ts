import { describe, it, expect } from 'vitest';
import { agentMention, isAgentQuery, matchingAgents } from '../agentMentions';

const AGENTS = [
  { name: 'Explore', description: 'Read-only search' },
  { name: 'claude', description: 'Catch-all' },
  { name: 'code-simplifier:code-simplifier' },
  { name: 'feature-dev:code-reviewer' },
];
const names = (q: string) => matchingAgents(AGENTS, q).map((a) => a.name);

describe('matchingAgents', () => {
  it('lists every agent for a bare "agent-", then narrows', () => {
    expect(names('agent-')).toEqual(AGENTS.map((a) => a.name));
    expect(names('agent-exp')).toEqual(['Explore']);
  });

  it('matches the start of a name, or of the part after a plugin prefix', () => {
    expect(names('expl')).toEqual(['Explore']);
    expect(names('code-r')).toEqual(['feature-dev:code-reviewer']);
    expect(names('feature-dev:')).toEqual(['feature-dev:code-reviewer']);
    expect(names('plore')).toEqual([]);
  });

  it('offers none for a bare @, which lists the project folder', () => {
    expect(names('')).toEqual([]);
  });
});

describe('agentMention', () => {
  it('writes the form the CLI resolves, scoped name included', () => {
    expect(agentMention({ name: 'Explore' })).toBe('@agent-Explore');
    expect(agentMention({ name: 'my-plugin:reviewer' })).toBe('@agent-my-plugin:reviewer');
  });
});

describe('isAgentQuery', () => {
  it('is true only once the agent- form is typed', () => {
    expect(isAgentQuery('agent-')).toBe(true);
    expect(isAgentQuery('Agent-x')).toBe(true);
    expect(isAgentQuery('agent')).toBe(false);
  });
});
