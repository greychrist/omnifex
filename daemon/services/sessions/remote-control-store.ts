import type { RemoteControlStore } from './remote-control';

export interface RemoteControlStoreDeps {
  getSetting(key: string): string | null;
  saveSetting(key: string, value: string): void;
  sessionDefaults(configDir: string): { remoteControl?: boolean } | null | undefined;
  title(tabId: string): string | null | undefined;
}

const choiceKey = (sessionId: string): string => `remote_control.session.${sessionId}`;

export function createRemoteControlStore(deps: RemoteControlStoreDeps): RemoteControlStore {
  return {
    sessionChoice(sessionId) {
      const raw = deps.getSetting(choiceKey(sessionId));
      return raw === null ? null : raw === '1';
    },
    saveSessionChoice(sessionId, enabled) {
      deps.saveSetting(choiceKey(sessionId), enabled ? '1' : '0');
    },
    accountDefault: (configDir) => deps.sessionDefaults(configDir)?.remoteControl === true,
    sessionName: (tabId) => deps.title(tabId) ?? null,
  };
}
