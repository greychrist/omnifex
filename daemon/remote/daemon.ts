import { execFileSync } from 'node:child_process';
import { networkInterfaces, totalmem } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

import type { Services } from '../ipc/handlers';

import { startPeriodicWork } from '../periodic-work';
import { isDevDaemon, periodicWorkGate } from './dev-instance';
import { progressingTurns } from './idle-watch';
import { createLoggingOptions } from '../logging-options';
import { createSessionCloseWork } from '../session-close-work';
import { createSessionJsonlPathResolver } from '../session-jsonl-path';
import { createDatabase, ensureDefaultSettings } from '../services/database';
import { createAccountsService, type AccountEngine, type SessionDefaults } from '../services/accounts';
import { createClaudeBinaryService } from '../services/claude-binary';
import {
  createClaudeCliReviewService,
  execCliUpdate,
  fetchLatestCliVersion,
  probeCliVersion,
  CLI_REVIEW_REPO_DIR_SETTING_KEY,
  CLI_AUTO_UPDATE_SETTING_KEY,
  CLI_CHECKED_VERSION_SETTING_KEY,
} from '../services/claude-cli-review';
import { runFirstTimeDiscovery } from '../services/first-run-discovery';
import { createOneShotTerminalService } from '../services/one-shot-terminal';
import { createClaudeAuthService } from '../services/auth/claude-auth';
import { createClaudeCliEngine } from '../services/agents/claude-cli-engine';
import { createCodexAuthService } from '../services/auth/codex-auth';
import { createSessionsService } from '../services/sessions';
import { createRemoteControlStore, transcriptTitleReader } from '../services/sessions/remote-control-store';
import { createClaudeService } from '../services/claude';
import { readEffortPolicy } from '../services/effort-policy';
import { createUsageService } from '../services/usage';
import { createRateLimitsService } from '../services/rate-limits';
import { createUsageRunnerService } from '../services/usage-runner';
import { createLoggingService } from '../services/logging';
import { createProxyService } from '../services/proxy';
import { createMCPService } from '../services/mcp';
import { createModelsService, type ModelInfo } from '../services/models';
import { createCommandsCatalogService } from '../services/commands-catalog';
import { createCloudSessionsService } from '../services/cloud-sessions';
import { createSlashCommandsService } from '../services/slash-commands';
import { createFilesystemService } from '../services/filesystem';
import { createCodexSessionWalker } from '../services/codex-session-walker';
import {
  readOauthIdentity,
  probeAuthStatus,
  createAccountIdentityVerdict,
  sessionInitMismatch,
  watchOauthIdentity,
} from '../services/account-identity';
import { createLoginExpiryService } from '../services/login-expiry';
import {
  createSessionsSummaryService,
  DEFAULT_SUMMARY_PROMPT,
  PROMPT_TEMPLATE_SETTING_KEY,
  AUTO_ON_CLOSE_SETTING_KEY,
  ENABLED_SETTING_KEY,
} from '../services/sessions-summary';
import { createSummaryQueryRunner, stopInternalRuns } from '../services/sessions/summary-query';
import { readSubagentMeta } from '../services/sessions/subagent-meta';
import { toElicitationAction } from '../services/sessions/elicitations';
import { createPermissionsIOService } from '../services/permissions-io';
import { createSessionGitWatcher, listWorktrees } from '../services/git-watcher';
import { createBranchColorsService } from '../services/branch-colors';
import { createProjectReposService } from '../services/project-repos';
import { createRepoAliasesService } from '../services/repo-aliases';
import { discoverRepos } from '../services/git-repos';
import { listBranches as listGitBranches } from '../services/git-branches';
import {
  defaultBaseBranch as gitDefaultBaseBranch,
  listChangedFiles as listGitChangedFiles,
  readFileDiff as readGitFileDiff,
} from '../services/git-diff';
import { createInstanceLima, defaultExecLimactl } from '../services/lima';
import { createLimaMonitor, defaultLimaHome, execAbsolute } from '../services/lima-stats';
import { createCostHistoryService } from '../services/cost/cost-history';
import { createCliProcessUsageStore } from '../services/cost/cli-process-usage';
import { readAutoRecapPolicy } from '../services/sessions/auto-recap';
import { createSessionCostService } from '../services/cost/session-cost';
import { createModelPricingService } from '../services/model-pricing';
import { createBrainService, type BrainService } from '../services/brain/registry';
import { createSessionSource } from '../services/brain/sources/session-transcripts';
import { createCaptureSource } from '../services/brain/sources/capture';
import { createAutoMemorySource } from '../services/brain/sources/auto-memory';
import { createRepoArtifactSource } from '../services/brain/sources/repo-artifacts';
import {
  brainSpawnArgs,
  createBrainMcpRegistration,
  refreshBrainRegistrations,
  writeBrainSpawnConfig,
  type BrainMcpEnvironment,
} from '../services/brain/mcp-registration';
import { createExtractor } from '../services/brain/extract';
import { createCurator } from '../services/brain/curation';
import {
  BRAIN_AUTO_INDEX_SETTING_KEY,
  BRAIN_IDLE_MINUTES_SETTING_KEY,
  BRAIN_QUEUE_PAUSED_SETTING_KEY,
  BRAIN_SWEEP_HOURS_SETTING_KEY,
  DEFAULT_IDLE_MINUTES,
  DEFAULT_SWEEP_HOURS,
  MAX_IDLE_MINUTES,
  MIN_IDLE_MINUTES,
  readNumericSetting,
} from '../services/brain/queue';
import { getHandlerMap } from '../ipc/handlers';
import { INVOKE_CHANNELS } from '../ipc/channels';
import { classifyJsonlLine } from '../../src/lib/jsonlClassifier';
import { MOD_NOTIFICATIONS_SETTING_KEY, modNotificationsEnabled } from '../../src/lib/notificationSounds';

import { detectTailscaleIp, extraListenHosts, type ServerConfig } from './config';
import { createTailnetWatch } from './tailnet-watch';
import { createAccountWatchers } from './account-watchers';
import { createSessionLog } from './session-log';
import { hasActiveSessionIn } from './open-sessions';
import { createSessionBridge } from './bridge';
import { createProjectRegistry } from './projects';
import { buildRpcAllowlist } from './rpc-allowlist';
import { createRemoteHandlers, type RpcHandler } from './handlers';
import { createRemoteServer, type RemoteServerLogger } from './server';
import { resolveWebRoot } from './webroot';
import { createPushService, pushPayloadFor } from './push';
import { createPagesService } from '../services/pages/service';
import { createPagesLink } from '../services/pages/link';

interface AccountWire {
  id: number;
  name: string;
  configDir?: string;
  config_dir?: string;
  engine?: AccountEngine;
  subscriptionLabel?: string;
  subscription_label?: string;
  hasCost?: boolean;
  has_cost?: boolean;
  color?: string;
  icon?: string;
  sessionDefaults?: SessionDefaults | null;
  session_defaults?: SessionDefaults | null;
  cliPath?: string | null;
  cli_path?: string | null;
  expectedEmail?: string | null;
  expected_email?: string | null;
  summarizeOnClose?: boolean;
  summarize_on_close?: boolean;
  summaryModel?: string | null;
  summary_model?: string | null;
}

interface PathRuleWire {
  accountId?: number;
  account_id?: number;
  pathPrefix?: string;
  path_prefix?: string;
  priority?: number;
}

interface UsageRangeWire {
  start_date?: string;
  end_date?: string;
}

type ClaudeServiceApi = ReturnType<typeof createClaudeService>;
type ClaudeArg<K extends keyof ClaudeServiceApi, I extends number = 0> =
  ClaudeServiceApi[K] extends (...args: infer A) => unknown ? A[I] : never;

export interface DaemonOptions {
  config: ServerConfig;
  version: string;
  build?: string;
  script?: string;
  log: RemoteServerLogger;
}

export interface RunningDaemon {
  address: { host: string; port: number };
  status(): { clients: number; inFlight: number; everConnected: boolean };
  close(): Promise<void>;
}

/** A GUI-launched process gets a minimal PATH; re-derive it from the login shell so `claude` resolves. */
export function fixPath(log: RemoteServerLogger): void {
  if (process.platform !== 'darwin' && process.platform !== 'linux') return;
  try {
    const shell = process.env.SHELL || '/bin/zsh';
    const out = execFileSync(shell, ['-ilc', 'echo "__PATH__=$PATH"'], {
      encoding: 'utf-8',
      timeout: 5000,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const m = /__PATH__=(.+)/.exec(out);
    if (m) {
      process.env.PATH = m[1];
      log.debug('PATH from login shell', { entries: m[1].split(':').length });
    }
  } catch (err) {
    log.warn('could not read PATH from login shell', { error: (err as Error).message });
  }
}

export async function startDaemon(opts: DaemonOptions): Promise<RunningDaemon> {
  const { config, log } = opts;
  const startedAt = Date.now();

  fixPath(log);

  fs.mkdirSync(config.sessionsDir, { recursive: true });
  fs.mkdirSync(config.userDataDir, { recursive: true });

  const db = createDatabase(path.join(config.userDataDir, 'greychrist.db'));
  ensureDefaultSettings(db, {
    [PROMPT_TEMPLATE_SETTING_KEY]: DEFAULT_SUMMARY_PROMPT,
    [ENABLED_SETTING_KEY]: 'true',
    [AUTO_ON_CLOSE_SETTING_KEY]: 'true',
    [BRAIN_AUTO_INDEX_SETTING_KEY]: 'false',
    [BRAIN_QUEUE_PAUSED_SETTING_KEY]: 'false',
    [BRAIN_IDLE_MINUTES_SETTING_KEY]: String(DEFAULT_IDLE_MINUTES),
    [BRAIN_SWEEP_HOURS_SETTING_KEY]: String(DEFAULT_SWEEP_HOURS),
  });

  // Fail loudly without the CLI. Resolved after the DB opens so the binary picked in Settings counts.
  const claudeBinaryService = createClaudeBinaryService(db);
  const claudeBinary = claudeBinaryService.findBestBinary();
  if (!claudeBinary) {
    throw new Error(
      '`claude` was not found — not in Settings, on PATH, or in any standard install location. ' +
        'The daemon runs sessions through the Claude CLI and cannot start without it. ' +
        `PATH=${process.env.PATH ?? '(unset)'}`,
    );
  }
  log.info('claude binary', { path: claudeBinary });
  const accountsService = createAccountsService(db);

  const sessionLog = createSessionLog({ root: config.sessionsDir, ringSize: config.ringSize });
  const projects = createProjectRegistry({
    file: config.projectsFile,
    resolveAccount: (p) => {
      const claude = accountsService.resolve(p).claude;
      return claude ? { accountId: claude.account.id, configDir: claude.account.config_dir } : null;
    },
  });

  let handlersRef: ReturnType<typeof createRemoteHandlers> | null = null;
  let pushServiceRef: ReturnType<typeof createPushService> | null = null;
  const webRoot = resolveWebRoot(config.webRoot, __dirname);
  log.info('web root', { webRoot: webRoot ?? '(none — no web client served)' });
  const server = createRemoteServer({
    host: config.host,
    extraHosts: extraListenHosts(config.host),
    port: config.port,
    daemonVersion: opts.version,
    capabilities: { rpcInvoke: true, attachments: 'base64', web: webRoot !== null, push: true },
    webRoot,
    log,
    api: {
      health: () => ({
        ok: true,
        version: opts.version,
        build: opts.build,
        script: opts.script,
        protocolVersion: 1,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        host: config.host,
        port: config.port,
        clients: server.clients.length,
        sessions: {
          live: sessionsRef?.listActiveTabIds().length ?? 0,
          known: sessionLog.list().length,
          // The launcher reads this before replacing an outdated daemon: idle replaces at once, busy waits.
          inFlight: (handlersRef?.summaries() ?? []).filter((s) => s.inFlight).length,
        },
      }),
      sessions: () => handlersRef?.summaries() ?? [],
      projects: () => projects.list(),
      push: {
        publicKey: () => pushServiceRef?.publicKey() ?? '',
        subscribe: (body) => {
          const b = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; label?: unknown };
          if (typeof b.endpoint !== 'string' || typeof b.keys?.p256dh !== 'string' || typeof b.keys?.auth !== 'string') {
            throw new Error('subscription needs endpoint and keys.p256dh/auth');
          }
          if (!pushServiceRef) throw new Error('push not enabled');
          return pushServiceRef.subscribe({
            endpoint: b.endpoint,
            keys: { p256dh: b.keys.p256dh, auth: b.keys.auth },
            ...(typeof b.label === 'string' && { label: b.label.slice(0, 120) }),
          });
        },
        unsubscribe: (body) => {
          const b = body as { endpoint?: unknown };
          if (typeof b.endpoint !== 'string') throw new Error('endpoint required');
          return { removed: pushServiceRef?.unsubscribe(b.endpoint) ?? false };
        },
      },
    },
  });

  // Push is optional: a missing module or a bad key costs push, never sessions.
  const pushService = (() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional dependency, resolved at runtime
      const webpush = require('web-push') as typeof import('web-push');
      return createPushService({
        file: path.join(config.stateDir, 'push.json'),
        generateVapidKeys: () => webpush.generateVAPIDKeys(),
        subject: 'mailto:omnifex@localhost',
        send: async (sub, payload) => {
          const { vapid } = JSON.parse(fs.readFileSync(path.join(config.stateDir, 'push.json'), 'utf8')) as {
            vapid: { publicKey: string; privateKey: string; subject: string };
          };
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: sub.keys },
              JSON.stringify(payload),
              { vapidDetails: vapid, TTL: 600 },
            );
            return { ok: true };
          } catch (err) {
            return { ok: false, statusCode: (err as { statusCode?: number }).statusCode };
          }
        },
        log: (m, meta) => log.info(`push: ${m}`, meta),
      });
    } catch (err) {
      log.warn('web push unavailable', { error: String(err) });
      return null;
    }
  })();

  pushServiceRef = pushService;

  const periodicGate = periodicWorkGate(process.env);

  const bridge = createSessionBridge({
    log: sessionLog,
    classify: classifyJsonlLine,
    publish: (push) => {
      server.pushToSession(push.sessionId, push);
      if (!pushService) return;
      const payload = pushPayloadFor(push, {
        watched: (id) => server.subscriberCount(id) > 0,
        sessionTitle: (id) => {
          const meta = sessionLog.meta(id);
          return meta?.title ?? path.basename(meta?.projectPath ?? '') ?? 'OmniFex';
        },
      });
      if (payload) {
        pushService.notify(payload).catch((err: unknown) => log.warn('push notify failed', { error: String(err) }));
      }
    },
    broadcast: (m) => server.broadcast(m),
  });
  const sendToRenderer = bridge.sendToRenderer;

  projects.onChange((list) => server.broadcast({ type: 'project.changed', projects: list }));

  let brainRef: BrainService | undefined = undefined;
  let sessionsRef: ReturnType<typeof createSessionsService> | null = null;

  const captureSource = createCaptureSource({
    vaults: () =>
      accountsService
        .listAccounts()
        .map((a) => ({ accountId: a.id, root: brainRef?.vaultPath(a.id) ?? '' }))
        .filter((v) => v.root !== ''),
  });

  const costHistoryService = createCostHistoryService(db);
  const summaryQueryRunner = createSummaryQueryRunner({
    recordSpend: costHistoryService.recordInternal,
    resolveClaudeBinary: () => claudeBinaryService.findBestBinary(),
    resolveAccountName: (configDir) => accountsService.getAccountByConfigDir(configDir)?.name ?? null,
  });

  const brainService: BrainService | undefined = createBrainService(db, {
    accounts: accountsService,
    extractor: createExtractor({ runQuery: (o) => summaryQueryRunner({ ...o, kind: 'brain-index' }) }),
    curator: createCurator({ runQuery: (o) => summaryQueryRunner({ ...o, kind: 'brain-curation' }) }),
    sources: [
      createSessionSource({ accounts: accountsService }),
      captureSource,
      createAutoMemorySource({ accounts: accountsService }),
      createRepoArtifactSource({ accounts: accountsService }),
    ],
    liveSessionIds: () => sessionsRef?.listActiveSessionIds() ?? [],
    idleMs: () =>
      readNumericSetting(db.getSetting(BRAIN_IDLE_MINUTES_SETTING_KEY), DEFAULT_IDLE_MINUTES, MIN_IDLE_MINUTES, MAX_IDLE_MINUTES) * 60_000,
    isQueuePaused: () => db.getSetting(BRAIN_QUEUE_PAUSED_SETTING_KEY) === 'true',
    onRunProgress: (run) => { sendToRenderer('brain-run-progress', run); },
  });
  brainRef = brainService;

  // The MCP server runs on this daemon's own node, beside this bundle.
  const brainMcpEnv: BrainMcpEnvironment = {
    execPath: process.execPath,
    serverScript: path.join(__dirname, 'brain-mcp.js'),
    userDataDir: config.userDataDir,
  };

  const claudeCliReviewService = createClaudeCliReviewService({
    cliVersionFn: () => probeCliVersion(claudeBinaryService.findBestBinary()),
    latestVersionFn: () => fetchLatestCliVersion(claudeBinaryService.findBestBinary()),
    repoDirOverrideFn: () => db.getSetting(CLI_REVIEW_REPO_DIR_SETTING_KEY),
    checkedVersionFn: () => db.getSetting(CLI_CHECKED_VERSION_SETTING_KEY),
    repoCandidatesFn: async () => (await claudeService.listProjects()).map((p) => p.path),
    claudeAccountsFn: () =>
      accountsService.listAccounts().filter((a) => a.engine === 'claude').map((a) => ({ name: a.name, configDir: a.config_dir })),
    runUpdateFn: (configDir) => execCliUpdate(claudeBinaryService.findBestBinary(), configDir),
  });

  const loggingService = createLoggingService(db, createLoggingOptions({ db, sendToRenderer }));

  // No display here: clients raise OS notifications.
  const notifyClients = {
    show(title: string, body: string, isError: boolean) {
      sendToRenderer('claude-notification', { title, body, is_error: isError });
    },
  };

  const permissionsIOService = createPermissionsIOService();
  const rateLimitsService = createRateLimitsService({
    db,
    accounts: accountsService,
    notifications: notifyClients,
    sendToRenderer: (channel, payload) => sendToRenderer(channel, payload),
    logging: loggingService,
  });
  const usageRunnerService = createUsageRunnerService({
    accounts: accountsService,
    rateLimits: rateLimitsService,
    logging: loggingService,
    findClaudeBinary: () => claudeBinaryService.findBestBinary(),
    userDataDir: config.userDataDir,
  });

  let sessionsSummaryServiceRef: import('../services/sessions-summary').SessionsSummaryService | null = null;
  const modelsService = createModelsService(db, { resolveClaudeBinary: () => claudeBinaryService.findBestBinary() });
  const commandsCatalogService = createCommandsCatalogService(db, { resolveClaudeBinary: () => claudeBinaryService.findBestBinary() });

  const accountIdentityVerdict = createAccountIdentityVerdict({
    accounts: accountsService,
    log: loggingService,
  });
  const probeClaudeAuth = (configDir: string) =>
    probeAuthStatus(configDir, { resolveBinary: () => claudeBinaryService.findBestBinary() });
  const loginExpiryService = createLoginExpiryService({
    probe: async (configDir) => {
      const status = await probeClaudeAuth(configDir);
      if (!status.loggedIn) throw new Error('not signed in');
      return status;
    },
  });

  const pagesService = createPagesService({
    file: path.join(config.stateDir, 'pages.json'),
    accountOf: (configDir) => {
      const account = accountsService.getAccountByConfigDir(configDir);
      return account ? { name: account.name, color: account.color, icon: account.icon } : null;
    },
    sessionOf: (id) => {
      const projectPath = sessionLog.meta(id)?.projectPath;
      // After /clear the CLI's own id differs from the one the session was started under.
      return projectPath ? { id: sessionsService.getHealth(id).sessionId ?? id, projectPath } : null;
    },
    clients: () => server.clients,
    warn: (message, meta) => { log.warn(message, meta); },
  });
  const pagesLink = createPagesLink({
    stateDir: config.stateDir,
    execPath: process.execPath,
    serverScript: path.join(__dirname, 'pages-mcp.js'),
    show: (request) => pagesService.show(request),
    warn: (message, meta) => { log.warn(message, meta); },
  });

  const sessionsService = createSessionsService(
    sendToRenderer,
    loggingService,
    (params) =>
      permissionsIOService.updatePermission({
        scope: params.scope,
        action: 'add',
        behavior: params.behavior,
        rule: params.rule,
        configDir: params.configDir,
        projectPath: params.projectPath,
      }),
    (configDir, info) => rateLimitsService.recordEvent(configDir, info),
    createSessionCloseWork({
      db,
      accounts: accountsService,
      brain: () => brainService,
      summary: () => sessionsSummaryServiceRef,
      warn: (message, meta) => { log.warn(message, meta); },
      // The dev daemon shares the DB; a second Brain worker pays twice.
      ...(periodicGate ? { drainEnabled: periodicGate } : {}),
    }),
    (projectPath: string) => accountsService.resolve(projectPath).claude?.account.config_dir ?? null,
    (configDir, models) => modelsService.upsertCatalog(configDir, models as ModelInfo[]),
    (configDir: string) => {
      const verdict = accountIdentityVerdict(configDir);
      if (verdict.status !== 'mismatch' && verdict.status !== 'signed-out') return null;
      if (verdict.expected === null) return null;
      return { expected: verdict.expected, detected: verdict.detected, configDir, source: 'oauth-file' as const };
    },
    (configDir: string, observedEmail: string | null) =>
      sessionInitMismatch(accountsService.getAccountByConfigDir(configDir), configDir, observedEmail),
    (configDir: string) => {
      try {
        const account = accountsService.getAccountByConfigDir(configDir);
        if (!account) return [];
        const vaultRoot = brainService?.vaultPath(account.id);
        if (!vaultRoot) return [];
        return brainSpawnArgs(writeBrainSpawnConfig(account.id, vaultRoot, brainMcpEnv));
      } catch (err) {
        log.warn('brain MCP spawn args unavailable', { error: String(err) });
        return [];
      }
    },
    () => claudeBinaryService.findBestBinary(),
    createCliProcessUsageStore(db).record,
    () => readAutoRecapPolicy((key) => db.getSetting(key)),
    () => modNotificationsEnabled(db.getSetting(MOD_NOTIFICATIONS_SETTING_KEY)),
    createRemoteControlStore({
      getSetting: (key) => db.getSetting(key),
      saveSetting: (key, value) => { db.saveSetting(key, value); },
      sessionDefaults: (configDir) => accountsService.getAccountByConfigDir(configDir)?.session_defaults,
      title: transcriptTitleReader(),
    }),
    (sessionId, configDir) => pagesLink.spawnConfig(sessionId, configDir),
  );
  sessionsRef = sessionsService;

  const claudeService = createClaudeService(db, accountsService, {
    claudeBinary: () => claudeBinaryService.findBestBinary(),
    hasOpenSession: (projectPath) =>
      hasActiveSessionIn(sessionLog.list(), (id) => sessionsService.isActive(id), projectPath),
  });
  const usageService = createUsageService(accountsService, loggingService);
  const modelPricingService = createModelPricingService(db);
  const sessionCostService = createSessionCostService({
    sendToRenderer,
    costHistory: costHistoryService,
    getOverrides: () => modelPricingService.toOverrides(),
  });

  const proxyService = createProxyService(db);
  const mcpService = createMCPService();
  const brainMcpRegistration = createBrainMcpRegistration(mcpService, brainMcpEnv);
  const slashCommandsService = createSlashCommandsService();

  const sessionsSummaryService = createSessionsSummaryService({
    jsonlPathFor: createSessionJsonlPathResolver({
      listAccounts: () => accountsService.listAccounts(),
      resolveConfigDir: (projectPath) =>
        accountsService.resolve(projectPath).claude?.account.config_dir ?? null,
    }),
    resolveAccount: (projectPath) => {
      const acct = accountsService.resolve(projectPath).claude?.account ?? null;
      return acct ? { name: acct.name, configDir: acct.config_dir, summaryModel: acct.summaryModel ?? null } : null;
    },
    runQuery: async (o) => (await summaryQueryRunner({ ...o, kind: 'session-summarization' })).result,
    onSummaryUpdated: (sessionUuid) => { sendToRenderer('session-summary:updated', { sessionUuid }); },
    onGenerationStateChanged: (sessionUuid, generating) => {
      sendToRenderer('session-summary:generating', { sessionUuid, generating });
    },
    getPromptTemplate: () => {
      const stored = db.getSetting(PROMPT_TEMPLATE_SETTING_KEY);
      return stored?.trim() || DEFAULT_SUMMARY_PROMPT;
    },
  });
  sessionsSummaryServiceRef = sessionsSummaryService;

  const branchColorsService = createBranchColorsService(db, { sendToRenderer });
  const projectReposService = createProjectReposService({ db, discover: discoverRepos });
  const repoAliasesService = createRepoAliasesService(db, { sendToRenderer });
  const sessionGitWatcher = createSessionGitWatcher({ sendToRenderer, repos: projectReposService });
  projectReposService.onChange((projectPath) => {
    sendToRenderer('project-repos-changed', { projectPath });
    void sessionGitWatcher.reconfigure(projectPath);
  });
  const instanceLima = createInstanceLima(config.stateDir);
  // A marker no shutdown consumed would keep VMs running at some later, unrelated quit.
  instanceLima.keepVmsOnce.consume();
  const limaService = instanceLima.service;
  const limaMonitor = createLimaMonitor({
    limaHome: defaultLimaHome(),
    hostMemoryBytes: totalmem(),
    exec: execAbsolute,
    execLimactl: defaultExecLimactl,
  });
  limaMonitor.onSnapshot((snap) => { sendToRenderer('lima-stats', snap); });
  const filesystemService = createFilesystemService();
  const codexSessionWalkerService = createCodexSessionWalker({
    listCodexAccounts: () => accountsService.listAccounts().filter((a) => a.engine === 'codex'),
  });

  const oneShotTerminalService = createOneShotTerminalService();
  const spawnOneShotTerminal = (
    spawnOpts: Parameters<typeof oneShotTerminalService.spawn>[0],
  ): { ptyHandle: string } => {
    const handle = oneShotTerminalService.spawn(spawnOpts);
    oneShotTerminalService.onData(handle.ptyHandle, (data) => {
      sendToRenderer(`one-shot-terminal-data:${handle.ptyHandle}`, data);
    });
    oneShotTerminalService.onExit(handle.ptyHandle, (info) => {
      sendToRenderer(`one-shot-terminal-exit:${handle.ptyHandle}`, info);
    });
    return handle;
  };
  const codexAuthService = createCodexAuthService({ oneShotTerminal: oneShotTerminalService });
  const claudeAuthService = createClaudeAuthService({
    resolveBinary: () => claudeBinaryService.findBestBinary(),
    createEngine: (binary) => createClaudeCliEngine({
      tabId: `signin-${Date.now().toString(36)}`,
      claudeBinaryPath: binary,
    }),
  });

  const cloudSessionsService = createCloudSessionsService({
    accounts: () => accountsService.listAccounts().map((a) => ({ name: a.name, configDir: a.config_dir, engine: a.engine })),
    ownerOf: (projectPath) => accountsService.resolve(projectPath).claude?.account.config_dir ?? null,
    projectPaths: async () => (await claudeService.listProjects()).map((p) => p.path),
    createEngine: () => {
      const claudeBinaryPath = claudeBinaryService.findBestBinary();
      if (!claudeBinaryPath) throw new Error('claude binary not found');
      return createClaudeCliEngine({ tabId: `cloud-${Date.now().toString(36)}`, claudeBinaryPath });
    },
    getSetting: (key) => db.getSetting(key),
    saveSetting: (key, value) => { db.saveSetting(key, value); },
  });

  const accountWatchers = createAccountWatchers({
    listAccounts: () => accountsService.listAccounts(),
    watchCodexAuth: (dir, onChange) => codexAuthService.watch(dir, onChange),
    watchClaudeIdentity: (dir, onChange) => watchOauthIdentity(dir, onChange),
    onCodexAuthChanged: (configDir, status) => {
      sendToRenderer('codex-auth-status-changed', { configDir, status });
    },
    onIdentityChanged: (configDir) => {
      loginExpiryService.invalidate(configDir);
      sendToRenderer('account-identity-changed', { configDir, verdict: accountIdentityVerdict(configDir) });
    },
  });
  accountWatchers.sync();

  // Discovery only populates the list; resolution still needs an explicit choice.
  void runFirstTimeDiscovery({
    accounts: accountsService,
    db,
    discover: () => accountsService.discoverAccounts(),
    readIdentity: readOauthIdentity,
  })
    .then(() => { accountWatchers.sync(); })
    .catch((err: unknown) => { log.warn('first-run discovery failed', { error: String(err) }); });

  // Rewrite registrations to name this build, or an update that moved the server strands them.
  refreshBrainRegistrations(
    brainMcpRegistration,
    accountsService.listAccounts().map((a) => ({
      configDir: a.config_dir,
      vaultRoot: brainService?.vaultPath(a.id) ?? null,
    })),
    (message) => { log.warn(message); },
  );

  // Opt-in and unawaited: auxiliary work must never delay startup.
  if (db.getSetting(CLI_AUTO_UPDATE_SETTING_KEY) === 'true') {
    void (async () => {
      const status = await claudeCliReviewService.getStatus();
      if (!status.upgrade_available) return;
      const result = await claudeCliReviewService.runUpdate();
      log.info('cli auto-update', { from: result.from, to: result.to, accounts: result.accounts });
    })().catch((err: unknown) => { log.warn('cli auto-update failed', { error: String(err) }); });
  }

  // The dev daemon shares the DB and must not sweep: two sweepers pay twice.

  const timers: NodeJS.Timeout[] = [];
  const stopPeriodicWork = startPeriodicWork({
    ...(periodicGate ? { enabled: periodicGate } : {}),
    db,
    listAccounts: () => accountsService.listAccounts(),
    costHistory: costHistoryService,
    brain: () => brainRef,
    summary: () => sessionsSummaryServiceRef,
    activeSessionIds: () => sessionsService.listActiveSessionIds(),
    warmSessionMetadata: () => claudeService.warmSessionMetadata(),
    limaSample: () => limaMonitor.sample(),
    log,
  });

  const handlerMap = getHandlerMap({
    database: db,
    modelPricing: {
      list: () => modelPricingService.list(),
      upsert: (input: Parameters<typeof modelPricingService.upsert>[0]) => modelPricingService.upsert(input),
      remove: (id: number) => modelPricingService.remove(id),
      shipped: () => modelPricingService.shipped(),
    },
    brain: brainService,
    brainMcp: {
      isRegistered: (configDir) => brainMcpRegistration.isRegistered(configDir),
      register: (configDir, vaultRoot) => { brainMcpRegistration.register(configDir, vaultRoot); },
      unregister: (configDir) => { brainMcpRegistration.unregister(configDir); },
      configDirFor: (accountId) => accountsService.listAccounts().find((a) => a.id === accountId)?.config_dir ?? null,
    },
    allowRawSql: isDevDaemon(process.env),
    accounts: {
      list: () => accountsService.listAccounts(),
      create: (data: AccountWire) => {
        const acct = accountsService.createAccount({
          name: data.name,
          configDir: (data.configDir ?? data.config_dir) as string,
          engine: data.engine,
          subscriptionLabel: data.subscriptionLabel ?? data.subscription_label,
          hasCost: data.hasCost ?? data.has_cost,
          color: data.color,
          icon: data.icon,
          sessionDefaults: (data.sessionDefaults ?? data.session_defaults) as SessionDefaults | undefined,
          cliPath: data.cliPath ?? data.cli_path ?? null,
          expectedEmail: data.expectedEmail ?? data.expected_email ?? null,
        });
        accountWatchers.sync();
        return acct;
      },
      update: (_id: unknown, data: AccountWire) => {
        accountsService.updateAccount(data.id, {
          name: data.name,
          configDir: (data.configDir ?? data.config_dir) as string,
          subscriptionLabel: data.subscriptionLabel ?? data.subscription_label,
          hasCost: data.hasCost ?? data.has_cost,
          color: data.color,
          icon: data.icon,
          sessionDefaults:
            'sessionDefaults' in data || 'session_defaults' in data ? (data.sessionDefaults ?? data.session_defaults) : undefined,
          cliPath: data.cliPath ?? data.cli_path ?? null,
          expectedEmail:
            'expectedEmail' in data || 'expected_email' in data
              ? (data.expectedEmail ?? data.expected_email ?? null)
              : undefined,
        });
        accountWatchers.sync();
      },
      updateSummarySettings: (data: AccountWire) =>
        accountsService.updateSummarySettings(
          data.id,
          !!(data.summarizeOnClose ?? data.summarize_on_close),
          data.summaryModel ?? data.summary_model ?? null,
        ),
      delete: (id: number) => {
        accountsService.deleteAccount(id);
        accountWatchers.sync();
      },
      listPathRules: () => accountsService.listPathRules(),
      addPathRule: (rule: PathRuleWire) =>
        accountsService.addPathRule(
          (rule.accountId ?? rule.account_id) as number,
          (rule.pathPrefix ?? rule.path_prefix) as string,
          rule.priority,
        ),
      removePathRule: (id: number) => accountsService.removePathRule(id),
      resolveForProject: (projectPath: string) => accountsService.resolve(projectPath),
      setProjectOverride: (projectPath: string, accountId: number) => accountsService.setProjectOverride(projectPath, accountId),
      listProjectOverrides: () => accountsService.listProjectOverrides(),
      discoverAccounts: () => accountsService.discoverAccounts(),
      scanForNewAccounts: async () => {
        const created = await accountsService.scanForNewAccounts();
        accountWatchers.sync();
        return created;
      },
      explainResolution: (projectPath: string, engine?: string) => accountsService.explainResolution(projectPath, engine as never),
      knownConfigDirs: () => accountsService.listAccounts().map((a) => a.config_dir).filter(Boolean),
    },
    claude: {
      listProjects: () => claudeService.listProjects(),
      createProject: (data: { path?: string } | string) =>
        claudeService.createProject(((data as { path?: string } | null)?.path ?? data) as string),
      getProjectSessions: (projectId, projectPath) => claudeService.getProjectSessions(projectId, projectPath),
      loadSessionHistory: (sessionId, projectId, projectPath) => claudeService.loadSessionHistory(sessionId, projectId, projectPath),
      deleteSession: (sessionId, projectId, projectPath) => claudeService.deleteSession(sessionId, projectId, projectPath),
      deleteProject: (args) => claudeService.deleteProject(args),
      setProjectPinned: (args) => claudeService.setProjectPinned(args),
      setProjectHidden: (args) => claudeService.setProjectHidden(args),
      listHiddenProjects: () => claudeService.listHiddenProjects(),
      getHomeDirectory: () => claudeService.getHomeDirectory(),
      getSettings: (o?: ClaudeArg<'getClaudeSettings'>) => claudeService.getClaudeSettings(o),
      getDefaultModel: (o?: ClaudeArg<'getDefaultModel'>) => claudeService.getDefaultModel(o),
      getEffortPolicy: (configDir: string) => readEffortPolicy(configDir),
      saveSettings: (settings: ClaudeArg<'saveClaudeSettings'>, o?: ClaudeArg<'saveClaudeSettings', 1>) => claudeService.saveClaudeSettings(settings, o),
      getSystemPrompt: (o?: ClaudeArg<'getSystemPrompt'>) => claudeService.getSystemPrompt(o),
      saveSystemPrompt: (prompt: string | null | undefined, o?: ClaudeArg<'saveSystemPrompt', 1>) => claudeService.saveSystemPrompt(typeof prompt === 'string' ? prompt : String(prompt ?? ''), o),
      checkVersion: () => claudeService.checkClaudeVersion(),
      readClaudeMdFile: (filePath) => claudeService.readClaudeMdFile(filePath),
      saveClaudeMdFile: (filePath, content) => claudeService.saveClaudeMdFile(filePath, content),
      getHooksConfig: (scope, o?: ClaudeArg<'getHooksConfig', 1>) => claudeService.getHooksConfig(scope as 'user' | 'project', o),
      updateHooksConfig: (scope, cfg: ClaudeArg<'updateHooksConfig', 1>, o?: ClaudeArg<'updateHooksConfig', 2>) => claudeService.updateHooksConfig(scope as 'user' | 'project', cfg, o),
      validateHookCommand: (command) => claudeService.validateHookCommand(command),
      getMergedHooksConfig: (projectPath, o?: ClaudeArg<'getMergedHooksConfig', 1>) => claudeService.getMergedHooksConfig(projectPath, o),
      getCliUsage: (configDir?: string) => claudeService.getCliUsage(configDir),
    },
    sessions: {
      respondElicitation: (id, action, content, requestId) => sessionsService.respondElicitation(id, toElicitationAction(action), content, requestId),
      getInfo: (id) => sessionsService.getInfo(id),
      getHealth: (id) => sessionsService.getHealth(id),
      setModel: (id, model) => sessionsService.setModel(id, model),
      setTitle: (id, title) => sessionsService.setTitle(id, title),
      getRemoteControl: (id) => sessionsService.getRemoteControl(id),
      setRemoteControl: (id, enabled) => sessionsService.setRemoteControl(id, enabled),
      getRemotePrompts: (id) => sessionsService.getRemotePrompts(id),
      askSideQuestion: (id, question) => sessionsService.askSideQuestion(id, question),
      closeSideChat: (id) => { sessionsService.closeSideChat(id); },
      getSideChat: (id) => sessionsService.getSideChat(id),
      suggestTitle: (id, description) => sessionsService.suggestTitle(id, description),
      // Persisted so a resume respawns in the mode the session was left in.
      setPermissionMode: async (id, mode) => {
        const applied = await sessionsService.setPermissionMode(id, mode as Parameters<typeof sessionsService.setPermissionMode>[1]);
        sessionLog.updateOptions(id, { permissionMode: applied ?? mode });
        return applied;
      },
      setEffort: (id, level) => sessionsService.setEffort(id, level as Parameters<typeof sessionsService.setEffort>[1]),
      applyPermissions: (id, permissions) =>
        sessionsService.applyPermissions(id, permissions as Parameters<typeof sessionsService.applyPermissions>[1]),
      getAccountInfo: (id) => sessionsService.getAccountInfo(id),
      getContextUsage: (id) => sessionsService.getContextUsage(id),
      getTaskOutput: (id, taskId) => sessionsService.getTaskOutput(id, taskId),
      stopTask: (id, taskId) => sessionsService.stopTask(id, taskId),
      promptDraftActivity: (id) => sessionsService.promptDraftActivity(id),
      backgroundTask: (id, toolUseId) => sessionsService.backgroundTask(id, toolUseId),
      getCliStatus: (id) => sessionsService.getCliStatus(id),
      listPermissionRules: (id) => sessionsService.listPermissionRules(id),
      getSupportedCommands: (id) => sessionsService.getSupportedCommands(id),
      getSupportedAgents: (id) => sessionsService.getSupportedAgents(id),
      getSupportedModels: (id) => sessionsService.getSupportedModels(id),
      getMcpServerStatus: (id) => sessionsService.getMcpServerStatus(id),
      mcpAuthenticate: (id, serverName) => sessionsService.mcpAuthenticate(id, serverName),
      mcpReauthenticate: (id, serverName) => sessionsService.mcpReauthenticate(id, serverName),
      mcpSetEnabled: (id, serverName, enabled) => sessionsService.mcpSetEnabled(id, serverName, enabled),
      mcpReconnect: (id, serverName) => sessionsService.mcpReconnect(id, serverName),
      mcpSubmitCallbackUrl: (id, serverName, callbackUrl) => sessionsService.mcpSubmitCallbackUrl(id, serverName, callbackUrl),
      getPlugins: (id, force) => sessionsService.getPlugins(id, force),
      getSubagentMeta: (args) => readSubagentMeta(args),
    },
    cost: {
      get: (a) => sessionCostService.get(a),
      watch: (a) => sessionCostService.watch(a),
      unwatch: (id) => sessionCostService.unwatch(id),
      history: (f) => costHistoryService.aggregate(f, ((f.groupBy as string) ?? 'day') as 'day' | 'week' | 'month'),
      historyByModel: (f) => costHistoryService.aggregateByModel(f, ((f.groupBy as string) ?? 'day') as 'day' | 'week' | 'month'),
      sessions: (f) => costHistoryService.sessions(f),
      byProject: (f) => costHistoryService.byProject(f),
      byModel: (f) => costHistoryService.byModel(f),
      byProjectModel: (f) => costHistoryService.byProjectModel(f),
      components: (f) => costHistoryService.components(f),
      totals: (f) => costHistoryService.totals(f),
      cachingRoi: (f) => costHistoryService.cachingRoi(f),
      subagentSplit: (f) => costHistoryService.subagentSplit(f),
      unpriced: (f) => costHistoryService.unpriced(f),
      facets: (f) => costHistoryService.facets(f),
      rescan: () => costHistoryService.backfill(accountsService.listAccounts()),
    },
    usage: {
      getStats: () => usageService.getUsageStats(),
      getByDateRange: (p?: UsageRangeWire) => usageService.getUsageByDateRange(p?.start_date ?? '', p?.end_date ?? ''),
      getSessionStats: (p?: { since?: string; until?: string; order?: string }) =>
        usageService.getSessionStats(p?.since, p?.until, p?.order),
      getDetails: (p?: { limit?: number }) => usageService.getUsageDetails(p?.limit),
      getStatsByAccount: (p?: UsageRangeWire) => usageService.getStatsByAccount(p?.start_date, p?.end_date),
    },
    rateLimits: {
      getSnapshots: () => rateLimitsService.getSnapshots(),
      getSnapshotsByAccount: (name) => rateLimitsService.getSnapshotsByAccount(name),
      getSettings: () => rateLimitsService.getSettings(),
      updateSettings: (partial?: Parameters<typeof rateLimitsService.updateSettings>[0]) =>
        rateLimitsService.updateSettings(partial ?? {}),
    },
    usageRunner: {
      run: (name) => usageRunnerService.run(name),
      getLast: (name) => usageRunnerService.getLast(name),
    },
    claudeBinary: {
      getPath: () => claudeBinaryService.getPath(),
      setPath: (p) => claudeBinaryService.setPath(p),
      listInstallations: () => claudeBinaryService.listInstallations(),
      reviewStatus: () => claudeCliReviewService.getStatus(),
      runUpdate: () => claudeCliReviewService.runUpdate(),
    },
    mcp: {
      add: (data: Parameters<typeof mcpService.add>[0]) => mcpService.add(data),
      list: (configDir) => mcpService.list(configDir),
      get: (name, configDir) => mcpService.get(name, configDir),
      remove: (name, configDir) => mcpService.remove(name, configDir),
      addJson: (data: Parameters<typeof mcpService.addJson>[0]) => mcpService.addJson(data),
      addFromClaudeDesktop: (scope, configDir) => mcpService.addFromClaudeDesktop(scope, configDir),
      serve: () => mcpService.serve(),
      testConnection: (name, configDir) => mcpService.testConnection(name, configDir),
      resetProjectChoices: () => mcpService.resetProjectChoices(),
      getServerStatus: (configDir) => mcpService.getServerStatus(configDir),
      readProjectConfig: (projectPath) => mcpService.readProjectConfig(projectPath),
      saveProjectConfig: (projectPath, cfg: Parameters<typeof mcpService.saveProjectConfig>[1]) =>
        mcpService.saveProjectConfig(projectPath, cfg),
    },
    slashCommands: {
      list: (projectPath, configDir) => slashCommandsService.list(projectPath, configDir),
      get: (commandId, configDir) => slashCommandsService.get(commandId, configDir),
      save: (data: Parameters<typeof slashCommandsService.save>[0]) => slashCommandsService.save(data),
      delete: (commandId, projectPath, configDir) => slashCommandsService.delete(commandId, projectPath, configDir),
    },
    sessionsSummary: sessionsSummaryService,
    logging: {
      writeBatch: (entries: Parameters<typeof loggingService.writeBatch>[0]) => loggingService.writeBatch(entries),
      query: (p: Parameters<typeof loggingService.query>[0]) => loggingService.query(p),
      count: (p?: Parameters<typeof loggingService.count>[0]) => loggingService.count(p ?? {}),
      prune: (olderThan) => loggingService.prune(olderThan),
    },
    proxy: {
      getSettings: () => proxyService.getSettings(),
      saveSettings: (data: Parameters<typeof proxyService.saveSettings>[0]) => proxyService.saveSettings(data),
    },
    permissionsIO: permissionsIOService,
    models: {
      listSupported: (configDir) => modelsService.getCatalog(configDir),
      refresh: (configDir) => modelsService.refreshCatalog(configDir),
    },
    commands: { listSupported: (configDir) => commandsCatalogService.getCatalog(configDir) },
    cloudSessions: cloudSessionsService,
    pages: pagesService,
    gitWatcher: {
      listWorktrees: (projectPath) => listWorktrees(projectPath),
      startSession: (projectPath, holder) => sessionGitWatcher.start(projectPath, holder),
      reconnectSession: (watchId, holder) => sessionGitWatcher.reconnect(watchId, holder),
      stopSession: (watchId) => sessionGitWatcher.stop(watchId),
      setSessionVisible: (watchId, visible, holder) => { sessionGitWatcher.setVisible(watchId, visible, holder); },
    },
    branchColors: branchColorsService,
    projectRepos: projectReposService,
    repoAliases: repoAliasesService,
    gitBranches: { list: listGitBranches },
    gitDiff: {
      listChangedFiles: listGitChangedFiles,
      defaultBaseBranch: gitDefaultBaseBranch,
      readFileDiff: readGitFileDiff,
    },
    lima: {
      isInstalled: () => limaService.isInstalled(),
      listVms: () => limaService.listVms(),
      listContainers: (vm) => limaService.listContainers(vm),
      startVm: (vm) => limaService.startVm(vm),
      stopVm: (vm) => limaService.stopVm(vm),
      startContainer: (vm, id) => limaService.startContainer(vm, id),
      stopContainer: (vm, id) => limaService.stopContainer(vm, id),
      inspectContainer: (vm, id) => limaService.inspectContainer(vm, id),
      runningStartedVms: () => limaService.runningStartedVms(),
      vmStats: () => Promise.resolve(limaMonitor.latest() ?? limaMonitor.sample()),
      containerStats: (vm) => limaService.containerStats(vm),
    },
    filesystem: filesystemService,
    oneShotTerminal: {
      spawn: spawnOneShotTerminal,
      write: (ptyHandle, data) => oneShotTerminalService.write(ptyHandle, data),
      resize: (ptyHandle, cols, rows) => oneShotTerminalService.resize(ptyHandle, cols, rows),
      kill: (ptyHandle) => oneShotTerminalService.kill(ptyHandle),
    },
    codexAuth: {
      getStatus: (configDir) => codexAuthService.getStatus(configDir),
      startLoginFlow: (o) => codexAuthService.startLoginFlow(o),
      cancelLoginFlow: (ptyHandle) => codexAuthService.cancelLoginFlow(ptyHandle),
      getBinaryPath: () => codexAuthService.getBinaryPath(),
      logout: (configDir) => codexAuthService.logout(configDir),
    },
    claudeAuth: claudeAuthService,
    codexSessionWalker: { listSessions: () => codexSessionWalkerService.listSessions() },
    accountIdentity: {
      read: (configDir) => readOauthIdentity(configDir),
      probe: (configDir) => probeClaudeAuth(configDir),
      verdict: (configDir) => accountIdentityVerdict(configDir),
      loginExpiry: (configDir, opts) => loginExpiryService.get(configDir, opts),
    },
  } satisfies Required<Services>) as Record<string, RpcHandler>;

  const handlers = createRemoteHandlers({
    onPrompt: (sessionId, client) => { pagesService.noteSender(sessionId, client); },
    sessions: sessionsService,
    log: sessionLog,
    bridge,
    projects,
    viewers: (id) => server.subscribers(id),
    rpc: {
      handlers: handlerMap,
      allow: buildRpcAllowlist(INVOKE_CHANNELS, { allow: config.rpcAllow, deny: config.rpcDeny }),
    },
    daemonVersion: opts.version,
    capabilities: { rpcInvoke: true, attachments: 'base64' },
  });
  handlersRef = handlers;
  server.register(handlers);

  // Default never times out; a timeout is opt-in and always a deny.
  const permissionTimers = new Map<string, NodeJS.Timeout>();
  if (config.permissionTimeoutMs !== null) {
    const timeoutMs = config.permissionTimeoutMs;
    const pollPending = setInterval(() => {
      for (const meta of sessionLog.list()) {
        for (const permissionId of bridge.pendingPermissions(meta.sessionId)) {
          const key = `${meta.sessionId}:${permissionId}`;
          if (permissionTimers.has(key)) continue;
          permissionTimers.set(
            key,
            setTimeout(() => {
              permissionTimers.delete(key);
              if (!bridge.pendingPermissions(meta.sessionId).includes(permissionId)) return;
              log.warn('permission timed out → deny', { sessionId: meta.sessionId, permissionId, timeoutMs });
              if (sessionsService.respondPermission(meta.sessionId, 'deny', undefined, undefined, permissionId)) {
                bridge.permissionAnswered(meta.sessionId, permissionId);
              }
            }, timeoutMs),
          );
        }
      }
    }, 1000);
    timers.push(pollPending);
  }

  const address = await server.listen();
  // Only once the port is ours: until then an outgoing daemon may still own the socket file.
  await pagesLink.listen();
  log.info('omnifex-server ready', { version: opts.version, ...address, stateDir: config.stateDir, userDataDir: config.userDataDir });

  if (config.hostIsFallback) {
    const tailnet = createTailnetWatch({
      detect: () => detectTailscaleIp(networkInterfaces()),
      listening: () => server.hosts,
      addHost: (host) => server.addHost(host),
      log,
    });
    const tailnetTimer = setInterval(() => void tailnet.check(), 30_000);
    tailnetTimer.unref();
    timers.push(tailnetTimer);
  }

  return {
    address,
    status: () => ({
      clients: server.clients.length,
      inFlight: progressingTurns(handlersRef?.summaries() ?? []),
      everConnected: server.connectionsSeen > 0,
    }),
    async close() {
      stopPeriodicWork();
      // Unstopped internal runs keep paying after exit, and the next start pays again.
      stopInternalRuns();
      accountWatchers.disposeAll();
      for (const t of timers) clearInterval(t);
      for (const t of permissionTimers.values()) clearTimeout(t);
      // Before the port is released, so a successor never has its socket file removed by this close.
      pagesService.close();
      await pagesLink.close();
      await server.close();
      try {
        sessionsService.stopAll();
      } catch (err) {
        log.warn('stopAll failed', { error: String(err) });
      }
      // A VM started here is credited to the app by macOS and shows it as running in the background after quit.
      await instanceLima.shutdown();
      try {
        db.close();
      } catch (err) {
        log.warn('db close failed', { error: String(err) });
      }
    },
  };
}
