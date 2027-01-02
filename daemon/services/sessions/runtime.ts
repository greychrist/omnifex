import path from 'node:path';
import type {
  SessionHandle,
  SendToRenderer,
  RateLimitHook,
  LoggingService,
  AccountMismatch,
} from './types';
import type { AgentMessage, InitData } from '../agents/types';
import { classifyRuntimeEvent } from './events';
import {
  dispatchAgentNotification,
  dispatchModNotification,
  dispatchModNotificationRemoval,
  dispatchResultNotification,
} from './notifications';
import { createModNoticeTracker } from './mod-notifications';
import { noteCompaction } from './turn-end-notification';
import { createBackgroundTaskTracker } from './background-tasks';
import { createJsonlTail, isClosureCarrier, type JsonlTailHandle } from './jsonl-tail';
import { shouldForwardStreamMessage } from './stream-forward';
import { encodeProjectId } from '../project-paths';
import { findSessionJsonlInAccount, hasTranscript } from '../../session-jsonl-path';
import { setStatus, setTurn } from './status';
import { endSideChat } from './side-chat';
import { beginCliProcess, recordResultUsage, type CliUsageSink } from './cli-usage';
import {
  addBridgeNotice,
  applyBridgeState,
  carrySessionChoice,
  enableIfWanted,
  isBridgeNotice,
  recordRemotePrompt,
  remoteControlClosed,
  remoteControlEnded,
  type RemoteControlStore,
} from './remote-control';

export interface RuntimeDeps {
  sendToRenderer: SendToRenderer;
  rateLimitHook: RateLimitHook | null;
  // Identity-checked (`sessions.get(tabId) !== handle`) to skip cleanup once start() has replaced the handle.
  sessions: Map<string, SessionHandle>;
  logging?: LoggingService | null;
  modelCatalogSink?: ((configDir: string, models: unknown[]) => void) | null;
  // The running process's identity: catches a stale `.claude.json` the pre-flight check believed.
  accountMismatchSink?:
    | ((configDir: string, observedEmail: string | null) => AccountMismatch | null)
    | null;
  cliUsageSink?: CliUsageSink | null;
  remoteControlStore?: RemoteControlStore | null;
  // Cancels pass regardless, so turning it off never strands a booked notification.
  modNotificationsEnabled?: (() => boolean) | null;
}

interface JsonlTailState {
  tail: JsonlTailHandle | null;
}

function ensureJsonlTail(
  handle: SessionHandle,
  tabId: string,
  state: JsonlTailState,
  sendToRenderer: SendToRenderer,
): void {
  const sessionId = handle.sessionId;
  if (state.tail || !sessionId) return;
  if (process.env.OMNIFEX_DISABLE_JSONL_TAIL === '1') return;
  const projectId = encodeProjectId(handle.projectPath);
  const jsonlPath = path.join(
    handle.configDir,
    'projects',
    projectId,
    `${sessionId}.jsonl`,
  );
  state.tail = createJsonlTail({
    jsonlPath,
    // The tail is the transcript source: stream-json strips `isMeta`, `turnCompanion` and `sourceToolUseID`.
    filter: 'all',
    // EnterWorktree moves the transcript mid-session; projectPath never changes.
    locate: () => findSessionJsonlInAccount(handle.configDir, sessionId, handle.projectPath),
    onMessage: (msg) => {
      noteTitle(handle, msg);
      if (isClosureCarrier(msg)) {
        sendToRenderer(`claude-output-extra:${tabId}`, msg);
        return;
      }
      sendToRenderer(`agent-output:${tabId}`, msg);
    },
    onError: (err) => {
      console.warn('[sessions] jsonl-tail error:', err);
    },
  });
}

function noteTitle(handle: SessionHandle, msg: unknown): void {
  const m = msg as { type?: unknown; aiTitle?: unknown; customTitle?: unknown } | null;
  if (m?.type === 'ai-title' && typeof m.aiTitle === 'string') handle.titles = { ...handle.titles, aiTitle: m.aiTitle };
  else if (m?.type === 'custom-title' && typeof m.customTitle === 'string') handle.titles = { ...handle.titles, customTitle: m.customTitle };
}

function teardownJsonlTail(state: JsonlTailState): void {
  if (!state.tail) return;
  try {
    state.tail.stop();
  } catch {
    /* ignore */
  }
  state.tail = null;
}

export function listenToMessages(
  tabId: string,
  handle: SessionHandle,
  deps: RuntimeDeps,
): Promise<void> {
  const { sendToRenderer, rateLimitHook, sessions, logging } = deps;
  const engine = handle.engine;
  if (!engine) return Promise.resolve();

  const jsonlState: JsonlTailState = { tail: null };
  let exitResolve: (() => void) | null = null;
  const done = new Promise<void>((resolve) => { exitResolve = resolve; });

  ensureJsonlTail(handle, tabId, jsonlState, sendToRenderer);

  const backgroundTasks = createBackgroundTaskTracker();
  handle.openBackgroundTasks = () => backgroundTasks.openCount();

  // The reset frame's new_conversation_id is not the transcript's id; the next frame naming another session_id is.
  let conversationResetPending = false;
  const followConversationReset = (message: Record<string, unknown>): void => {
    if (message.type === 'conversation_reset') {
      conversationResetPending = true;
      return;
    }
    const next = message.session_id;
    if (!conversationResetPending || typeof next !== 'string' || next === '' || next === handle.sessionId) return;
    conversationResetPending = false;
    carrySessionChoice(deps.remoteControlStore, handle.sessionId, next);
    handle.sessionId = next;
    teardownJsonlTail(jsonlState);
    ensureJsonlTail(handle, tabId, jsonlState, sendToRenderer);
    sendToRenderer(`session-init:${tabId}`, { sessionId: next, projectPath: handle.projectPath });
  };

  const applyInitData = (data: InitData | null): void => {
    handle.initData = data;
    const initModels = data?.models;
    if (deps.modelCatalogSink && Array.isArray(initModels) && initModels.length > 0) {
      try {
        deps.modelCatalogSink(handle.configDir, initModels);
      } catch (err) {
        console.error('[sessions] model catalog write-through failed:', err);
      }
    }
    if (deps.accountMismatchSink && data?.account && typeof data.account === 'object') {
      const acct = data.account as { email?: unknown };
      const observed = typeof acct?.email === 'string' ? acct.email : null;
      try {
        const mismatch = deps.accountMismatchSink(handle.configDir, observed);
        if (mismatch) sendToRenderer(`session-account-mismatch:${tabId}`, mismatch);
      } catch (err) {
        console.error('[sessions] account mismatch re-check failed:', err);
      }
    }
  };

  const subscriptions = [
    engine.onMessage((agentMsg: AgentMessage) => {
      const message = agentMsg.payload as Record<string, unknown>;
      const event = classifyRuntimeEvent(message);
      (message).receivedAt = agentMsg.receivedAt;
      followConversationReset(message);

      if (message.type === 'assistant') {
        const model = (message.message as { model?: unknown } | undefined)?.model;
        if (typeof model === 'string' && model !== '<synthetic>') handle.lastModel = model;
      }

      switch (event.kind) {
        case 'init': {
          // `system:init` arrives mid-first-turn, not on spawn.
          if (engine.whenInitialized) {
            void engine.whenInitialized().then((data) => {
              if (sessions.get(tabId) !== handle) return;
              applyInitData(data);
            });
          } else {
            applyInitData(engine.getInitData());
          }
          break;
        }
        case 'rateLimit':
          if (rateLimitHook) {
            try {
              rateLimitHook(handle.configDir, event.info);
            } catch (err) {
              console.error('[sessions] rate-limit hook failed:', err);
            }
          }
          break;
        case 'compact':
          noteCompaction(handle, { trigger: event.trigger, preTokens: event.preTokens });
          break;
        case 'turn':
          break;
        case 'streamEvent':
          break;
        case 'hook':
          break;
        case 'taskStarted':
          backgroundTasks.started(event);
          break;
        case 'taskNotification': {
          backgroundTasks.finished(event.taskId);
          const agent = backgroundTasks.resolveAgent(event.taskId);
          if (agent) {
            dispatchAgentNotification({
              tabId,
              projectPath: handle.projectPath,
              description: agent.description,
              event,
              titles: handle.titles,
              sendToRenderer,
            });
          }
          break;
        }
        case 'modNotify': {
          if (deps.modNotificationsEnabled && !deps.modNotificationsEnabled()) break;
          const notice = (handle.modNotices ??= createModNoticeTracker()).notify(message);
          if (notice) dispatchModNotification(tabId, notice, sendToRenderer);
          break;
        }
        case 'modNotifyCancel':
          dispatchModNotificationRemoval(
            (handle.modNotices ??= createModNoticeTracker()).cancel(message),
            sendToRenderer,
          );
          break;
        case 'result':
          if (deps.cliUsageSink) recordResultUsage(handle, message, deps.cliUsageSink);
          break;
        case 'bridgeState':
          applyBridgeState(handle, tabId, event.state, sendToRenderer);
          break;
        case 'commandLifecycle':
          // A prompt from claude.ai never passes sendMessage, so its turn opens here.
          if (handle.remoteControl.status === 'off') break;
          if (event.state === 'started') {
            setTurn(handle, 'running', tabId, sendToRenderer);
            if (event.commandUuid) recordRemotePrompt(handle, tabId, event.commandUuid, deps.remoteControlStore, sendToRenderer);
          }
          else if (event.state === 'cancelled' && event.idle) setTurn(handle, 'idle', tabId, sendToRenderer);
          break;
      }

      // Committed rows come from the JSONL tail; relaying the stream's copy would render each twice.
      // Gates forwarding only: the switch above still acts on every event.
      if (shouldForwardStreamMessage(message)) {
        sendToRenderer(`agent-output:${tabId}`, message);
      }

      if (event.kind === 'result') {
        dispatchResultNotification({
          tabId,
          projectPath: handle.projectPath,
          event,
          titles: handle.titles,
          notes: handle.turnNotes,
          sendToRenderer,
        });
        handle.turnNotes = {};
        setTurn(handle, 'idle', tabId, sendToRenderer);
      } else {
        handle.activityObserver?.();
      }
    }),

    // A stderr line is not session-ending (most is benign noise): surface it, but never flip to 'error',
    // emit claude-complete, or inject an error card. Only onExit ends the session.
    engine.onError((err: Error) => {
      if (sessions.get(tabId) !== handle) return;
      const errMsg = err instanceof Error ? err.message : String(err);
      // A warning for the person, shown in the Remote Control popover: an error-level row would toast it and vanish.
      const notice = isBridgeNotice(errMsg);
      if (notice) addBridgeNotice(handle, tabId, errMsg, sendToRenderer);
      else sendToRenderer(`agent-error:${tabId}`, errMsg);
      if (logging) {
        try {
          logging.writeBatch([{
            timestamp: new Date().toISOString(),
            level: notice ? 'warn' : 'error',
            source: 'backend',
            category: `session:${tabId}`,
            message: notice
              ? `remote control notice: ${errMsg.slice(0, 500)}`
              : `engine error (session continues): ${errMsg.slice(0, 500)}`,
          }]);
        } catch {
          // Logging must never break the session loop.
        }
      }
    }),

    engine.onExit(() => {
      if (sessions.get(tabId) !== handle) {
        teardownJsonlTail(jsonlState);
        for (const s of subscriptions) s.dispose();
        if (exitResolve) exitResolve();
        return;
      }
      setStatus(handle, { sessionStatus: 'stopped' }, tabId, sendToRenderer);
      remoteControlClosed(handle, tabId, sendToRenderer);
      sendToRenderer(`agent-complete:${tabId}`);
      endSideChat(handle.sideChat, tabId, sendToRenderer);
      sessions.delete(tabId);
      teardownJsonlTail(jsonlState);
      for (const s of subscriptions) s.dispose();
      if (exitResolve) exitResolve();
    }),
  ];

  return done;
}

// `--resume` only when the JSONL exists: the CLI exits on an id with no transcript.
export function restartQuery(
  tabId: string,
  handle: SessionHandle,
  deps: RuntimeDeps,
): void {
  if (!handle.sessionId) {
    console.error(`[sessions] restartQuery: no sessionId for tab ${tabId}`);
    return;
  }
  const resume = hasTranscript(
    handle.startParams.configDir,
    handle.startParams.projectPath,
    handle.sessionId,
  );
  setStatus(handle, { sessionStatus: 'starting' }, tabId, deps.sendToRenderer);
  remoteControlEnded(handle, tabId, deps.sendToRenderer);
  void handle.engine.start({
    projectPath: handle.startParams.projectPath,
    configDir: handle.startParams.configDir,
    model: handle.startParams.model,
    permissionMode: handle.startParams.permissionMode,
    sessionId: handle.sessionId,
    resume,
    mcpConfigPath: handle.startParams.mcpConfigPath,
  }).then(() => {
    setStatus(handle, { sessionStatus: 'started' }, tabId, deps.sendToRenderer);
    if (deps.cliUsageSink) beginCliProcess(handle, deps.cliUsageSink);
    enableIfWanted(handle, tabId, {
      sendToRenderer: deps.sendToRenderer,
      store: deps.remoteControlStore ?? null,
      isCurrent: (id, h) => deps.sessions.get(id) === h,
    });
  }).catch((err: unknown) => {
    console.error(`[sessions] engine.start (restart) failed for tab ${tabId}:`, err);
    setStatus(handle, { sessionStatus: 'error' }, tabId, deps.sendToRenderer);
  });
}
