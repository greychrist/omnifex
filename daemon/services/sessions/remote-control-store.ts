import type { RemoteControlStore } from './remote-control';

export interface RemoteControlStoreDeps {
  getSetting(key: string): string | null;
  saveSetting(key: string, value: string): void;
  sessionDefaults(configDir: string): { remoteControl?: boolean } | null | undefined;
  title(tabId: string): string | null | undefined;
}

const choiceKey = (sessionId: string): string => `remote_control.session.${sessionId}`;
const promptsKey = (sessionId: string): string => `remote_control.prompts.${sessionId}`;

function parsePrompts(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((u): u is string => typeof u === 'string') : [];
  } catch {
    return [];
  }
}

export function createRemoteControlStore(deps: RemoteControlStoreDeps): RemoteControlStore {
  return {
    sessionChoice(sessionId) {
      const raw = deps.getSetting(choiceKey(sessionId));
      return raw === null ? null : raw === '1';
    },
    saveSessionChoice(sessionId, enabled) {
      deps.saveSetting(choiceKey(sessionId), enabled ? '1' : '0');
    },
    remotePrompts: (sessionId) => parsePrompts(deps.getSetting(promptsKey(sessionId))),
    saveRemotePrompt(sessionId, uuid) {
      const prompts = parsePrompts(deps.getSetting(promptsKey(sessionId)));
      if (prompts.includes(uuid)) return;
      deps.saveSetting(promptsKey(sessionId), JSON.stringify([...prompts, uuid]));
    },
    accountDefault: (configDir) => deps.sessionDefaults(configDir)?.remoteControl === true,
    sessionName: (tabId) => deps.title(tabId) ?? null,
  };
}
