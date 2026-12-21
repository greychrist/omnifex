import type { SessionAgentInfo } from './api';

/** The CLI resolves `@agent-<name>` on submit, plugin scope included (`@agent-my-plugin:reviewer`). */
const AGENT_PREFIX = 'agent-';

export function agentMention(agent: SessionAgentInfo): string {
  return `@${AGENT_PREFIX}${agent.name}`;
}

export function isAgentQuery(query: string): boolean {
  return query.toLowerCase().startsWith(AGENT_PREFIX);
}

/** A bare `@` matches none: the picker opens on the project folder. */
export function matchingAgents(agents: SessionAgentInfo[], query: string): SessionAgentInfo[] {
  const explicit = isAgentQuery(query);
  const needle = (explicit ? query.slice(AGENT_PREFIX.length) : query).trim().toLowerCase();
  if (!needle) return explicit ? agents : [];
  return agents.filter(({ name }) => {
    const lower = name.toLowerCase();
    return lower.startsWith(needle) || lower.slice(lower.indexOf(':') + 1).startsWith(needle);
  });
}
