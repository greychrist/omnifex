import { ControlRequestError } from '../agents/types';
import type { SendToRenderer, SessionHandle } from './types';
import { REMOTE_CONTROL_OFF, type RemoteControlState } from '../../../src/lib/remoteControl';

export { REMOTE_CONTROL_OFF, type RemoteControlState };

export interface RemoteControlStore {
  sessionChoice(sessionId: string): boolean | null;
  saveSessionChoice(sessionId: string, enabled: boolean): void;
  remotePrompts(sessionId: string): string[];
  saveRemotePrompt(sessionId: string, uuid: string): void;
  accountDefault(configDir: string): boolean;
  sessionTitle(session: TitledSession): Promise<string | null>;
}

export interface TitledSession {
  sessionId: string;
  configDir: string;
  projectPath: string;
}

export interface RemoteControlDeps {
  sendToRenderer: SendToRenderer;
  store: RemoteControlStore | null;
  // The engine object outlives a restart, so only the sessions map can say a reply is stale.
  isCurrent(tabId: string, handle: SessionHandle): boolean;
}

// The bridge has to register with claude.ai before the CLI answers.
const ENABLE_TIMEOUT_MS = 30_000;

const DROPPED_STATES: ReadonlySet<string> = new Set(['failed', 'disconnected']);

export function initialRemoteControl(
  store: RemoteControlStore | null,
  handle: Pick<SessionHandle, 'agent' | 'sessionId' | 'configDir'>,
): RemoteControlState {
  if (!store || handle.agent !== 'claude') return REMOTE_CONTROL_OFF;
  let wanted = false;
  try {
    const choice = handle.sessionId ? store.sessionChoice(handle.sessionId) : null;
    wanted = choice ?? store.accountDefault(handle.configDir);
  } catch (err) {
    console.error('[sessions] remote control preference read failed:', err);
  }
  return { ...REMOTE_CONTROL_OFF, wanted };
}

function update(
  handle: SessionHandle,
  tabId: string,
  patch: Partial<RemoteControlState>,
  sendToRenderer: SendToRenderer,
): RemoteControlState {
  handle.remoteControl = { ...handle.remoteControl, ...patch };
  sendToRenderer(`session-remote-control:${tabId}`, { ...handle.remoteControl });
  return handle.remoteControl;
}

// The CLI reads any truthy `enabled` as on: only ever send a real boolean.
export async function enableRemoteControl(handle: SessionHandle, tabId: string, deps: RemoteControlDeps): Promise<void> {
  update(handle, tabId, { wanted: true, status: 'connecting', errorCode: null, error: null }, deps.sendToRenderer);
  const name = await sessionTitle(handle, deps.store);
  if (!deps.isCurrent(tabId, handle) || !handle.remoteControl.wanted) return;
  try {
    const res = await handle.engine.sendControlRequest<{ session_url?: unknown } | undefined>(
      'remote_control',
      // A name pins the claude.ai title for good: only a rename_session gets past it. Unnamed, claude.ai takes the
      // CLI's ai-title records, so the title OmniFex generates on the first prompt reaches it. A reattach ignores both.
      name ? { enabled: true, name } : { enabled: true },
      { timeoutMs: ENABLE_TIMEOUT_MS },
    );
    if (!deps.isCurrent(tabId, handle) || !handle.remoteControl.wanted) return;
    update(
      handle,
      tabId,
      { sessionUrl: typeof res?.session_url === 'string' ? res.session_url : null },
      deps.sendToRenderer,
    );
  } catch (err) {
    if (!deps.isCurrent(tabId, handle) || !handle.remoteControl.wanted) return;
    update(
      handle,
      tabId,
      {
        status: 'error',
        sessionUrl: null,
        errorCode: err instanceof ControlRequestError ? err.code : null,
        error: err instanceof Error ? err.message : String(err),
      },
      deps.sendToRenderer,
    );
  }
}

async function sessionTitle(handle: SessionHandle, store: RemoteControlStore | null): Promise<string | null> {
  if (!store || !handle.sessionId) return null;
  try {
    return (await store.sessionTitle({
      sessionId: handle.sessionId,
      configDir: handle.configDir,
      projectPath: handle.projectPath,
    }))?.trim() || null;
  } catch (err) {
    console.error('[sessions] remote control title read failed:', err);
    return null;
  }
}

export async function disableRemoteControl(handle: SessionHandle, tabId: string, deps: RemoteControlDeps): Promise<void> {
  update(handle, tabId, { ...REMOTE_CONTROL_OFF }, deps.sendToRenderer);
  try {
    await handle.engine.sendControlRequest('remote_control', { enabled: false });
  } catch (err) {
    console.error(`[sessions] remote control disable failed for tab ${tabId}:`, err);
  }
}

export function applyBridgeState(handle: SessionHandle, tabId: string, state: string, sendToRenderer: SendToRenderer): void {
  if (!handle.remoteControl.wanted) return;
  if (state === 'connected') {
    update(handle, tabId, { status: 'on', errorCode: null, error: null }, sendToRenderer);
  } else if (DROPPED_STATES.has(state)) {
    update(
      handle,
      tabId,
      { status: 'error', errorCode: `bridge_${state}`, error: `The claude.ai connection ${state}.` },
      sendToRenderer,
    );
  } else if (handle.remoteControl.status !== 'connecting' || handle.remoteControl.error !== null) {
    update(handle, tabId, { status: 'connecting', errorCode: null, error: null }, sendToRenderer);
  }
}

// The CLI's Remote Control code tags what it prints `[bridge]` or `[bridge:<part>]`; the text says what to do.
export function isBridgeNotice(line: string): boolean {
  return /^\[bridge[\]:]/.test(line);
}

const MAX_NOTICES = 5;

export function addBridgeNotice(handle: SessionHandle, tabId: string, line: string, sendToRenderer: SendToRenderer): void {
  const notices = handle.remoteControl.notices;
  if (notices.includes(line)) return;
  update(handle, tabId, { notices: [...notices, line].slice(-MAX_NOTICES) }, sendToRenderer);
}

export function announceRemoteControl(handle: SessionHandle, tabId: string, sendToRenderer: SendToRenderer): void {
  sendToRenderer(`session-remote-control:${tabId}`, { ...handle.remoteControl });
}

export function remoteControlClosed(handle: SessionHandle, tabId: string, sendToRenderer: SendToRenderer): void {
  update(handle, tabId, { ...REMOTE_CONTROL_OFF }, sendToRenderer);
}

// The CLI writes the prompt's transcript record with the command's uuid, and marks it nowhere else.
export function recordRemotePrompt(
  handle: SessionHandle,
  tabId: string,
  uuid: string,
  store: RemoteControlStore | null | undefined,
  sendToRenderer: SendToRenderer,
): void {
  if (store && handle.sessionId) {
    try {
      store.saveRemotePrompt(handle.sessionId, uuid);
    } catch (err) {
      console.error(`[sessions] remote prompt not saved for tab ${tabId}:`, err);
    }
  }
  sendToRenderer(`session-remote-prompt:${tabId}`, { uuid });
}

export function carrySessionChoice(store: RemoteControlStore | null | undefined, from: string | null, to: string): void {
  if (!store || !from) return;
  try {
    const choice = store.sessionChoice(from);
    if (choice !== null) store.saveSessionChoice(to, choice);
  } catch (err) {
    console.error('[sessions] remote control choice not carried to the new session id:', err);
  }
}

// For a restart that keeps the handle: the next spawn re-enables from `wanted`.
export function remoteControlEnded(handle: SessionHandle, tabId: string, sendToRenderer: SendToRenderer): void {
  if (handle.remoteControl.status === 'off') return;
  update(handle, tabId, { ...REMOTE_CONTROL_OFF, wanted: handle.remoteControl.wanted }, sendToRenderer);
}

export function enableIfWanted(handle: SessionHandle, tabId: string, deps: RemoteControlDeps): void {
  if (handle.agent !== 'claude' || !handle.remoteControl.wanted) return;
  void enableRemoteControl(handle, tabId, deps);
}
