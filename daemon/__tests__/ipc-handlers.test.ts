import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getHandlerMap } from '../ipc/handlers';
import { createDatabase, type Database } from '../services/database';
import { createPermissionsIOService } from '../services/permissions-io';

// Handlers use `?? null`, so non-null sentinels tell a dispatch apart from
// "service not called".

function mockService<T extends Record<string, any>>(
  shape: readonly (keyof T)[],
): T & Record<string, ReturnType<typeof vi.fn>> {
  const obj: any = {};
  for (const key of shape) {
    obj[key] = vi.fn().mockReturnValue({ __mock: String(key) });
  }
  return obj;
}

function buildMockServices() {
  return {
    accounts: mockService([
      'list',
      'create',
      'update',
      'delete',
      'listPathRules',
      'addPathRule',
      'removePathRule',
      'resolveForProject',
      'setProjectOverride',
      'listProjectOverrides',
      'discoverAccounts',
      'explainResolution',
    ] as const),
    claude: mockService([
      'listProjects',
      'createProject',
      'setProjectHidden',
      'listHiddenProjects',
      'deleteProject',
      'getProjectSessions',
      'loadSessionHistory',
      'getHomeDirectory',
      'getSettings',
      'saveSettings',
      'getSystemPrompt',
      'saveSystemPrompt',
      'checkVersion',
      'readClaudeMdFile',
      'saveClaudeMdFile',
      'getHooksConfig',
      'updateHooksConfig',
      'validateHookCommand',
      'getMergedHooksConfig',
    ] as const),
    sessions: mockService([
      'start',
      'sendMessage',
      'sendStructuredMessage',
      'respondPermission',
      'stop',
      'getInfo',
      'setEffort',
      'applyPermissions',
    ] as const),
    usage: mockService([
      'getStats',
      'getByDateRange',
      'getSessionStats',
      'getDetails',
    ] as const),
    claudeBinary: mockService([
      'getPath',
      'setPath',
      'listInstallations',
    ] as const),
    mcp: mockService([
      'add',
      'list',
      'get',
      'remove',
      'addJson',
      'addFromClaudeDesktop',
      'serve',
      'testConnection',
      'resetProjectChoices',
      'getServerStatus',
      'readProjectConfig',
      'saveProjectConfig',
    ] as const),
    slashCommands: mockService([
      'list',
      'get',
      'save',
      'delete',
    ] as const),
    logging: mockService(['writeBatch', 'query'] as const),
    codexAuth: mockService([
      'getStatus',
      'startLoginFlow',
      'cancelLoginFlow',
      'getBinaryPath',
      'logout',
    ] as const),
    claudeAuth: mockService(['beginSignIn', 'submitCode', 'waitForCompletion', 'cancel', 'logout'] as const),
    proxy: mockService(['getSettings', 'saveSettings'] as const),
    permissionsIO: createPermissionsIOService(),
    gitWatcher: mockService(['startSession', 'stopSession', 'reconnectSession', 'setSessionVisible', 'listWorktrees'] as const),
  };
}

async function invoke(
  handlers: Record<string, any>,
  channel: string,
  params?: Record<string, unknown>,
): Promise<unknown> {
  const fn = handlers[channel];
  if (!fn) throw new Error(`No handler registered for channel: ${channel}`);
  return fn(null, params);
}

describe('ipc handlers — structure', () => {
  it('returns a map of channel names to handler functions', () => {
    const handlers = getHandlerMap();
    expect(handlers).toBeDefined();
    expect(typeof handlers).toBe('object');
  });

  it('all handler values are functions', () => {
    const handlers = getHandlerMap();
    for (const [, handler] of Object.entries(handlers)) {
      expect(typeof handler).toBe('function');
    }
  });

  it('registers the full set of expected channels', () => {
    const handlers = getHandlerMap();
    const channels = new Set(Object.keys(handlers));

    const required = [
      'list_accounts',
      'create_account',
      'update_account',
      'delete_account',
      'list_path_rules',
      'add_path_rule',
      'remove_path_rule',
      'resolve_account_for_project',
      'set_project_account_override',
      'list_project_overrides',
      'discover_accounts',
      'explain_account_resolution',
      'list_projects',
      'create_project',
      'get_project_sessions',
      'load_session_history',
      'get_home_directory',
      'get_claude_settings',
      'save_claude_settings',
      'get_system_prompt',
      'save_system_prompt',
      'check_claude_version',
      'read_claude_md_file',
      'save_claude_md_file',
      'get_hooks_config',
      'update_hooks_config',
      'validate_hook_command',
      'get_merged_hooks_config',
      // start/send/respond/stop/interrupt are typed protocol methods, not
      // handler-map channels.
      'session_get_info',
      'session_set_effort',
      'session_mcp_server_status',
      'session_mcp_authenticate',
      'session_mcp_reauthenticate',
      'session_mcp_set_enabled',
      'session_plugins',
      'session_get_permissions',
      'session_update_permission',
      'get_usage_stats',
      'get_claude_binary_path',
      'mcp_add',
      'mcp_list',
      'slash_commands_list',
      'log_write_batch',
      'storage_list_tables',
      'storage_execute_sql',
      'get_setting',
      'save_setting',
      'get_proxy_settings',
      'get_git_branch',
      'start_session_git_watch',
      'stop_session_git_watch',
      'reconnect_session_git_watch',
    ];

    for (const channel of required) {
      expect(channels.has(channel)).toBe(true);
    }
  });

  it('resolves to null for every channel when no services are provided', async () => {
    const handlers = getHandlerMap();
    const samples = [
      { channel: 'list_accounts' },
      { channel: 'create_account', params: { name: 'X' } },
      { channel: 'get_home_directory' },
      { channel: 'session_get_info', params: { tabId: 't' } },
      { channel: 'mcp_list' },
    ];

    for (const { channel, params } of samples) {
      await expect(invoke(handlers, channel, params)).resolves.toBeNull();
    }
  });
});

describe('ipc handlers — dispatch to services', () => {
  let services: ReturnType<typeof buildMockServices>;
  let handlers: Record<string, any>;

  beforeEach(() => {
    services = buildMockServices();
    handlers = getHandlerMap(services as any);
  });

  it('list_accounts → accounts.list()', async () => {
    const result = await invoke(handlers, 'list_accounts');
    expect(services.accounts.list).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ __mock: 'list' });
  });

  it('create_account forwards params to accounts.create', async () => {
    const params = { name: 'Work', configDir: '/tmp/work' };
    await invoke(handlers, 'create_account', params);
    expect(services.accounts.create).toHaveBeenCalledWith(params);
  });

  it('update_account forwards both id and the full params payload', async () => {
    const params = { id: 7, name: 'Updated' };
    await invoke(handlers, 'update_account', params);
    expect(services.accounts.update).toHaveBeenCalledWith(7, params);
  });

  it('delete_account pulls id off the params', async () => {
    await invoke(handlers, 'delete_account', { id: 42 });
    expect(services.accounts.delete).toHaveBeenCalledWith(42);
  });

  it('remove_path_rule accepts ruleId or id (param name normalization)', async () => {
    await invoke(handlers, 'remove_path_rule', { ruleId: 3 });
    await invoke(handlers, 'remove_path_rule', { id: 9 });
    expect(services.accounts.removePathRule).toHaveBeenNthCalledWith(1, 3);
    expect(services.accounts.removePathRule).toHaveBeenNthCalledWith(2, 9);
  });

  it('resolve_account_for_project accepts both camelCase and snake_case', async () => {
    await invoke(handlers, 'resolve_account_for_project', {
      projectPath: '/a/b',
    });
    await invoke(handlers, 'resolve_account_for_project', {
      project_path: '/c/d',
    });
    expect(services.accounts.resolveForProject).toHaveBeenNthCalledWith(1, '/a/b');
    expect(services.accounts.resolveForProject).toHaveBeenNthCalledWith(2, '/c/d');
  });

  it('set_project_account_override normalizes both case styles', async () => {
    await invoke(handlers, 'set_project_account_override', {
      projectPath: '/a',
      accountId: 1,
    });
    await invoke(handlers, 'set_project_account_override', {
      project_path: '/b',
      account_id: 2,
    });
    expect(services.accounts.setProjectOverride).toHaveBeenNthCalledWith(1, '/a', 1);
    expect(services.accounts.setProjectOverride).toHaveBeenNthCalledWith(2, '/b', 2);
  });

  it('discover_accounts and list_project_overrides are zero-arg', async () => {
    await invoke(handlers, 'discover_accounts');
    await invoke(handlers, 'list_project_overrides');
    expect(services.accounts.discoverAccounts).toHaveBeenCalledTimes(1);
    expect(services.accounts.listProjectOverrides).toHaveBeenCalledTimes(1);
  });

  it('create_account forwards engine + has_cost along with the rest of the payload', async () => {
    const params = {
      name: 'CodexWork',
      configDir: '/x',
      engine: 'codex',
      subscriptionLabel: 'Plus',
      hasCost: true,
    };
    await invoke(handlers, 'create_account', params);
    expect(services.accounts.create).toHaveBeenCalledWith(params);
  });

  it('codex_auth_status forwards configDir (both case styles) to the service', async () => {
    await invoke(handlers, 'codex_auth_status', { configDir: '/tmp/.codex-a' });
    await invoke(handlers, 'codex_auth_status', { config_dir: '/tmp/.codex-b' });
    expect(services.codexAuth.getStatus).toHaveBeenNthCalledWith(1, '/tmp/.codex-a');
    expect(services.codexAuth.getStatus).toHaveBeenNthCalledWith(2, '/tmp/.codex-b');
  });

  it('codex_logout forwards configDir to the service', async () => {
    await invoke(handlers, 'codex_logout', { configDir: '/tmp/.codex-a' });
    expect(services.codexAuth.logout).toHaveBeenCalledWith('/tmp/.codex-a');
  });

  it('codex_auth_start_login forwards configDir (+ optional binary path)', async () => {
    await invoke(handlers, 'codex_auth_start_login', { configDir: '/tmp/.codex-a' });
    expect(services.codexAuth.startLoginFlow).toHaveBeenCalledWith({ configDir: '/tmp/.codex-a' });
  });

  it('claude_auth_begin forwards configDir (both case styles)', async () => {
    await invoke(handlers, 'claude_auth_begin', { configDir: '/tmp/.claude-a' });
    await invoke(handlers, 'claude_auth_begin', { config_dir: '/tmp/.claude-b' });
    expect(services.claudeAuth.beginSignIn).toHaveBeenNthCalledWith(1, '/tmp/.claude-a');
    expect(services.claudeAuth.beginSignIn).toHaveBeenNthCalledWith(2, '/tmp/.claude-b');
  });

  it('claude_auth_begin rejects a missing configDir', async () => {
    await expect(invoke(handlers, 'claude_auth_begin', {})).rejects.toThrow(/configDir is required/);
    expect(services.claudeAuth.beginSignIn).not.toHaveBeenCalled();
  });

  it('claude_auth_submit_code / _wait / _cancel forward the flow id', async () => {
    await invoke(handlers, 'claude_auth_submit_code', { flowId: 'f1', code: 'abc#st' });
    await invoke(handlers, 'claude_auth_wait', { flow_id: 'f1' });
    await invoke(handlers, 'claude_auth_cancel', { flowId: 'f1' });
    expect(services.claudeAuth.submitCode).toHaveBeenCalledWith('f1', 'abc#st');
    expect(services.claudeAuth.waitForCompletion).toHaveBeenCalledWith('f1');
    expect(services.claudeAuth.cancel).toHaveBeenCalledWith('f1');
  });

  it('claude_auth_submit_code rejects a missing flow id or code', async () => {
    await expect(invoke(handlers, 'claude_auth_submit_code', { code: 'x' })).rejects.toThrow(/flowId is required/);
    await expect(invoke(handlers, 'claude_auth_submit_code', { flowId: 'f1' })).rejects.toThrow(/code is required/);
  });

  it('claude_auth_logout forwards configDir to the service', async () => {
    await invoke(handlers, 'claude_auth_logout', { config_dir: '/tmp/.claude-a' });
    expect(services.claudeAuth.logout).toHaveBeenCalledWith('/tmp/.claude-a');
  });

  it('claude_auth_logout rejects a missing configDir', async () => {
    await expect(invoke(handlers, 'claude_auth_logout', {})).rejects.toThrow(/configDir is required/);
    expect(services.claudeAuth.logout).not.toHaveBeenCalled();
  });

  it('list_projects passes config_dir through', async () => {
    await invoke(handlers, 'list_projects', { config_dir: '/home/me/.claude' });
    expect(services.claude.listProjects).toHaveBeenCalledWith('/home/me/.claude');
  });

  it('get_project_sessions accepts both case styles', async () => {
    await invoke(handlers, 'get_project_sessions', {
      projectId: 'pid',
      projectPath: '/p',
    });
    await invoke(handlers, 'get_project_sessions', {
      project_id: 'pid2',
      project_path: '/p2',
    });
    expect(services.claude.getProjectSessions).toHaveBeenNthCalledWith(1, 'pid', '/p');
    expect(services.claude.getProjectSessions).toHaveBeenNthCalledWith(2, 'pid2', '/p2');
  });

  it('load_session_history normalizes ids', async () => {
    await invoke(handlers, 'load_session_history', {
      sessionId: 'sid',
      projectId: 'pid',
    });
    expect(services.claude.loadSessionHistory).toHaveBeenCalledWith('sid', 'pid', undefined);
  });

  it('read/save_claude_md_file route through the claude service', async () => {
    await invoke(handlers, 'read_claude_md_file', { filePath: '/p/CLAUDE.md' });
    await invoke(handlers, 'save_claude_md_file', {
      filePath: '/p/CLAUDE.md',
      content: '# New',
    });

    expect(services.claude.readClaudeMdFile).toHaveBeenCalledWith('/p/CLAUDE.md');
    expect(services.claude.saveClaudeMdFile).toHaveBeenCalledWith('/p/CLAUDE.md', '# New');
  });

  it('validate_hook_command extracts the command string', async () => {
    await invoke(handlers, 'validate_hook_command', { command: 'echo hi' });
    expect(services.claude.validateHookCommand).toHaveBeenCalledWith('echo hi');
  });

  it('save_system_prompt accepts either content or prompt', async () => {
    await invoke(handlers, 'save_system_prompt', { content: 'A' });
    await invoke(handlers, 'save_system_prompt', { prompt: 'B' });
    expect(services.claude.saveSystemPrompt).toHaveBeenNthCalledWith(1, 'A', undefined);
    expect(services.claude.saveSystemPrompt).toHaveBeenNthCalledWith(2, 'B', undefined);
  });

  it('session_get_info normalizes the tab id', async () => {
    await invoke(handlers, 'session_get_info', { session_id: 'b' });
    expect(services.sessions.getInfo).toHaveBeenCalledWith('b');
  });

  it('serves none of the typed session channels', () => {
    for (const ch of ['session_start', 'session_rebind', 'session_send_message', 'session_send_structured_message', 'session_respond_permission', 'session_stop', 'session_interrupt']) {
      expect(handlers[ch]).toBeUndefined();
    }
  });

  it('session_set_effort accepts tabId or session_id and level or effort', async () => {
    await invoke(handlers, 'session_set_effort', { tabId: 't1', level: 'high' });
    await invoke(handlers, 'session_set_effort', { session_id: 's2', effort: 'low' });
    expect(services.sessions.setEffort).toHaveBeenNthCalledWith(1, 't1', 'high');
    expect(services.sessions.setEffort).toHaveBeenNthCalledWith(2, 's2', 'low');
  });

  it('session_get_permissions reads from user, project, and local settings files', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-perm-test-'));
    const projDir = path.join(tmpDir, 'project');
    fs.mkdirSync(path.join(projDir, '.claude'), { recursive: true });

    fs.writeFileSync(path.join(tmpDir, 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(*)'], deny: ['Write(/etc/*)'] } }));
    fs.writeFileSync(path.join(projDir, '.claude', 'settings.json'), JSON.stringify({ permissions: { allow: ['Read(*)'] } }));
    fs.writeFileSync(path.join(projDir, '.claude', 'settings.local.json'), JSON.stringify({ permissions: { allow: ['Edit(*)'], deny: [] } }));

    const result = await invoke(handlers, 'session_get_permissions', { configDir: tmpDir, projectPath: projDir }) as any[];
    expect(result).toHaveLength(3);
    expect(result[0].scope).toBe('user');
    expect(result[0].allow).toContain('Bash(*)');
    expect(result[0].deny).toContain('Write(/etc/*)');
    expect(result[1].scope).toBe('project');
    expect(result[1].allow).toContain('Read(*)');
    expect(result[2].scope).toBe('local');
    expect(result[2].allow).toContain('Edit(*)');

    fs.rmSync(tmpDir, { recursive: true });
  });

  it('session_update_permission adds a rule to the correct file', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-perm-upd-'));
    const projDir = path.join(tmpDir, 'project');
    fs.mkdirSync(path.join(projDir, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(projDir, '.claude', 'settings.local.json'), JSON.stringify({ permissions: { allow: ['Bash(git:*)'] } }));

    await invoke(handlers, 'session_update_permission', {
      configDir: tmpDir,
      projectPath: projDir,
      scope: 'local',
      action: 'add',
      behavior: 'allow',
      rule: 'Bash(npm:*)',
    });

    const updated = JSON.parse(fs.readFileSync(path.join(projDir, '.claude', 'settings.local.json'), 'utf-8'));
    expect(updated.permissions.allow).toContain('Bash(git:*)');
    expect(updated.permissions.allow).toContain('Bash(npm:*)');

    fs.rmSync(tmpDir, { recursive: true });
  });

  it('session_update_permission pushes the effective rule lists into the live session when tabId is provided', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-perm-push-'));
    const projDir = path.join(tmpDir, 'project');
    fs.mkdirSync(path.join(projDir, '.claude'), { recursive: true });
    fs.writeFileSync(
      path.join(projDir, '.claude', 'settings.local.json'),
      JSON.stringify({ permissions: { allow: ['Edit(/.claude/commands/*)'] } }),
    );
    fs.writeFileSync(
      path.join(tmpDir, 'settings.json'),
      JSON.stringify({ permissions: { allow: ['Bash(git:*)'], deny: ['Bash(rm -rf:*)'] } }),
    );

    await invoke(handlers, 'session_update_permission', {
      tabId: 'tab-live',
      configDir: tmpDir,
      projectPath: projDir,
      scope: 'local',
      action: 'add',
      behavior: 'allow',
      rule: 'Bash(npm:*)',
    });

    expect(services.sessions.applyPermissions).toHaveBeenCalledTimes(1);
    const [tabId, perms] = services.sessions.applyPermissions.mock.calls[0];
    expect(tabId).toBe('tab-live');
    expect((perms).allow.sort()).toEqual(
      ['Bash(git:*)', 'Bash(npm:*)', 'Edit(/.claude/commands/*)'].sort(),
    );
    expect((perms).deny).toEqual(['Bash(rm -rf:*)']);

    fs.rmSync(tmpDir, { recursive: true });
  });

  it('session_update_permission does not call applyPermissions when no tabId is provided', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-perm-notab-'));
    fs.writeFileSync(path.join(tmpDir, 'settings.json'), JSON.stringify({}));

    await invoke(handlers, 'session_update_permission', {
      // No tabId — settings panel rather than session sidebar
      configDir: tmpDir,
      projectPath: '',
      scope: 'user',
      action: 'add',
      behavior: 'allow',
      rule: 'Read(*)',
    });

    expect(services.sessions.applyPermissions).not.toHaveBeenCalled();
    fs.rmSync(tmpDir, { recursive: true });
  });

  it('session_update_permission removes a rule', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-perm-rm-'));
    fs.writeFileSync(path.join(tmpDir, 'settings.json'), JSON.stringify({ permissions: { allow: ['Bash(*)', 'Read(*)'] } }));

    await invoke(handlers, 'session_update_permission', {
      configDir: tmpDir,
      projectPath: '',
      scope: 'user',
      action: 'remove',
      behavior: 'allow',
      rule: 'Bash(*)',
    });

    const updated = JSON.parse(fs.readFileSync(path.join(tmpDir, 'settings.json'), 'utf-8'));
    expect(updated.permissions.allow).toEqual(['Read(*)']);

    fs.rmSync(tmpDir, { recursive: true });
  });

  it('add_path_rule forwards the rule params', async () => {
    const rule = { accountId: 1, pathPrefix: '/work' };
    await invoke(handlers, 'add_path_rule', rule);
    expect(services.accounts.addPathRule).toHaveBeenCalledWith(rule);
  });

  it('claude hooks + settings channels dispatch without params', async () => {
    await invoke(handlers, 'get_claude_settings');
    await invoke(handlers, 'save_claude_settings', { theme: 'dark' });
    await invoke(handlers, 'get_system_prompt');
    await invoke(handlers, 'check_claude_version');
    await invoke(handlers, 'get_hooks_config');
    await invoke(handlers, 'update_hooks_config', { hooks: {} });
    await invoke(handlers, 'get_merged_hooks_config');
    await invoke(handlers, 'create_project', { path: '/p' });

    expect(services.claude.getSettings).toHaveBeenCalledTimes(1);
    expect(services.claude.saveSettings).toHaveBeenCalled();
    expect(services.claude.getSystemPrompt).toHaveBeenCalledTimes(1);
    expect(services.claude.checkVersion).toHaveBeenCalledTimes(1);
    expect(services.claude.getHooksConfig).toHaveBeenCalledTimes(1);
    expect(services.claude.updateHooksConfig).toHaveBeenCalled();
    expect(services.claude.getMergedHooksConfig).toHaveBeenCalledTimes(1);
    expect(services.claude.createProject).toHaveBeenCalled();
  });

  it('set_project_hidden forwards path + state and accepts snake_case', async () => {
    await invoke(handlers, 'set_project_hidden', { projectPath: '/p', hidden: true });
    await invoke(handlers, 'set_project_hidden', { project_path: '/q', hidden: false });
    expect(services.claude.setProjectHidden).toHaveBeenNthCalledWith(1, { projectPath: '/p', hidden: true });
    expect(services.claude.setProjectHidden).toHaveBeenNthCalledWith(2, { projectPath: '/q', hidden: false });
    await expect(invoke(handlers, 'set_project_hidden', { hidden: true })).rejects.toThrow(/projectPath is required/);
  });

  it('list_hidden_projects forwards to the claude service', async () => {
    await invoke(handlers, 'list_hidden_projects');
    expect(services.claude.listHiddenProjects).toHaveBeenCalledTimes(1);
  });

  it('delete_project takes a project path, camelCase or snake_case', async () => {
    await invoke(handlers, 'delete_project', { projectPath: '/p' });
    await invoke(handlers, 'delete_project', { project_path: '/q' });
    expect(services.claude.deleteProject).toHaveBeenNthCalledWith(1, { projectPath: '/p' });
    expect(services.claude.deleteProject).toHaveBeenNthCalledWith(2, { projectPath: '/q' });
    await expect(invoke(handlers, 'delete_project', {})).rejects.toThrow(/projectPath is required/);
  });

  it('usage channels forward the param object', async () => {
    await invoke(handlers, 'get_usage_stats', { days: 7 });
    await invoke(handlers, 'get_usage_by_date_range', {
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });
    await invoke(handlers, 'get_session_stats', { order: 'asc' });
    await invoke(handlers, 'get_usage_details', { limit: 10 });

    expect(services.usage.getStats).toHaveBeenCalledWith({ days: 7 });
    expect(services.usage.getByDateRange).toHaveBeenCalledWith({
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });
    expect(services.usage.getSessionStats).toHaveBeenCalledWith({ order: 'asc' });
    expect(services.usage.getDetails).toHaveBeenCalledWith({ limit: 10 });
  });

  it('claude binary channels route through the service', async () => {
    await invoke(handlers, 'get_claude_binary_path');
    await invoke(handlers, 'set_claude_binary_path', { path: '/usr/bin/claude' });
    await invoke(handlers, 'list_claude_installations');

    expect(services.claudeBinary.getPath).toHaveBeenCalledTimes(1);
    expect(services.claudeBinary.setPath).toHaveBeenCalledWith('/usr/bin/claude');
    expect(services.claudeBinary.listInstallations).toHaveBeenCalledTimes(1);
  });

  it('mcp channels route through the service', async () => {
    await invoke(handlers, 'mcp_add', { name: 'srv' });
    await invoke(handlers, 'mcp_list');
    await invoke(handlers, 'mcp_get', { name: 'srv' });
    await invoke(handlers, 'mcp_remove', { name: 'srv' });
    await invoke(handlers, 'mcp_add_json', { name: 'x', json: '{}' });
    await invoke(handlers, 'mcp_add_from_claude_desktop');
    await invoke(handlers, 'mcp_serve', {});
    await invoke(handlers, 'mcp_test_connection', { name: 'srv' });
    await invoke(handlers, 'mcp_reset_project_choices');
    await invoke(handlers, 'mcp_get_server_status');
    await invoke(handlers, 'mcp_read_project_config');
    await invoke(handlers, 'mcp_save_project_config', { path: '/p' });

    expect(services.mcp.add).toHaveBeenCalledWith({ name: 'srv' });
    expect(services.mcp.list).toHaveBeenCalledWith(undefined);
    expect(services.mcp.get).toHaveBeenCalledWith('srv', undefined);
    expect(services.mcp.remove).toHaveBeenCalledWith('srv', undefined);
    expect(services.mcp.addJson).toHaveBeenCalled();
    expect(services.mcp.addFromClaudeDesktop).toHaveBeenCalledWith(undefined, undefined);
    expect(services.mcp.serve).toHaveBeenCalledTimes(1);
    expect(services.mcp.testConnection).toHaveBeenCalledWith('srv', undefined);
    expect(services.mcp.resetProjectChoices).toHaveBeenCalledTimes(1);
    expect(services.mcp.getServerStatus).toHaveBeenCalledWith(undefined);
    expect(services.mcp.readProjectConfig).toHaveBeenCalledWith(undefined);
    expect(services.mcp.saveProjectConfig).toHaveBeenCalled();
  });

  it('slash command channels normalize commandId', async () => {
    await invoke(handlers, 'slash_commands_list');
    await invoke(handlers, 'slash_command_get', { commandId: 'x' });
    await invoke(handlers, 'slash_command_get', { command_id: 'y' });
    await invoke(handlers, 'slash_command_save', { id: 'z' });
    await invoke(handlers, 'slash_command_delete', { commandId: 'x' });

    expect(services.slashCommands.list).toHaveBeenCalledWith(undefined, undefined);
    expect(services.slashCommands.get).toHaveBeenNthCalledWith(1, 'x', undefined);
    expect(services.slashCommands.get).toHaveBeenNthCalledWith(2, 'y', undefined);
    expect(services.slashCommands.save).toHaveBeenCalled();
    expect(services.slashCommands.delete).toHaveBeenCalledWith('x', undefined, undefined);
  });

  it('log_write_batch pulls entries off the params', async () => {
    const entries = [{ level: 'info', message: 'hi' }];
    await invoke(handlers, 'log_write_batch', { entries });
    expect(services.logging.writeBatch).toHaveBeenCalledWith(entries);
  });

  it('log_query forwards full params', async () => {
    const params = { level: 'error', limit: 10 };
    await invoke(handlers, 'log_query', params);
    expect(services.logging.query).toHaveBeenCalledWith(params);
  });

  it('get_git_branch returns the current branch for a git repo', async () => {
    const result = await invoke(handlers, 'get_git_branch', { projectPath: process.cwd() }) as string | null;
    expect(typeof result).toBe('string');
    expect(result!.length).toBeGreaterThan(0);
  });

  it('get_git_branch accepts snake_case project_path param', async () => {
    const result = await invoke(handlers, 'get_git_branch', { project_path: process.cwd() });
    expect(typeof result).toBe('string');
  });

  it('get_git_branch returns null when projectPath is missing', async () => {
    const result = await invoke(handlers, 'get_git_branch', {});
    expect(result).toBeNull();
  });

  it('get_git_branch returns null for a non-git directory', async () => {
    const os = await import('node:os');
    const result = await invoke(handlers, 'get_git_branch', { projectPath: os.tmpdir() });
    expect(result).toBeNull();
  });

  it('proxy channels route through the service', async () => {
    await invoke(handlers, 'get_proxy_settings');
    await invoke(handlers, 'save_proxy_settings', { enabled: true });

    expect(services.proxy.getSettings).toHaveBeenCalledTimes(1);
    expect(services.proxy.saveSettings).toHaveBeenCalledWith({ enabled: true });
  });

  it('start_session_git_watch forwards the project path and returns the service result', async () => {
    const snap = { project: { path: '/tmp/x', branch: 'main', counts: { modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0 }, error: null }, worktrees: [] };
    services.gitWatcher.startSession.mockResolvedValueOnce({ watchId: 'w-1', snapshot: snap });
    const result = await invoke(handlers, 'start_session_git_watch', { projectPath: '/tmp/x' });
    expect(result).toEqual({ watchId: 'w-1', snapshot: snap });
    expect(services.gitWatcher.startSession).toHaveBeenCalledWith('/tmp/x', undefined);
  });

  it('start_session_git_watch accepts snake_case project_path param', async () => {
    services.gitWatcher.startSession.mockResolvedValueOnce({ watchId: 'w-2', snapshot: null });
    await invoke(handlers, 'start_session_git_watch', { project_path: '/tmp/y' });
    expect(services.gitWatcher.startSession).toHaveBeenCalledWith('/tmp/y', undefined);
  });

  it('start_session_git_watch returns null when projectPath is missing', async () => {
    const result = await invoke(handlers, 'start_session_git_watch', {});
    expect(result).toBeNull();
    expect(services.gitWatcher.startSession).not.toHaveBeenCalled();
  });

  it('stop_session_git_watch routes through the service', async () => {
    await invoke(handlers, 'stop_session_git_watch', { watchId: 'w-1' });
    expect(services.gitWatcher.stopSession).toHaveBeenCalledWith('w-1');
  });

  it('stop_session_git_watch returns null when watchId is missing', async () => {
    const result = await invoke(handlers, 'stop_session_git_watch', {});
    expect(result).toBeNull();
    expect(services.gitWatcher.stopSession).not.toHaveBeenCalled();
  });

  it('reconnect_session_git_watch routes through the service', async () => {
    const snap = { project: { path: '/tmp/x', branch: 'main', counts: { modified: 0, added: 0, renamed: 0, deleted: 0, untracked: 0 }, error: null }, worktrees: [] };
    services.gitWatcher.reconnectSession.mockResolvedValueOnce(snap);
    const result = await invoke(handlers, 'reconnect_session_git_watch', { watchId: 'w-1' });
    expect(result).toEqual(snap);
    expect(services.gitWatcher.reconnectSession).toHaveBeenCalledWith('w-1', undefined);
  });

  it('a git watch called over the remote protocol is held by that client connection', async () => {
    // rpc.invoke hands the client context over as the event; an Electron
    // IpcMainInvokeEvent has no onClose and holds nothing.
    const conn = { onClose: vi.fn() };
    services.gitWatcher.startSession.mockResolvedValueOnce({ watchId: 'w-1', snapshot: null });
    await handlers.start_session_git_watch(conn, { projectPath: '/tmp/x' });
    expect(services.gitWatcher.startSession).toHaveBeenCalledWith('/tmp/x', conn);
    await handlers.set_session_git_watch_visible(conn, { watchId: 'w-1', visible: false });
    expect(services.gitWatcher.setSessionVisible).toHaveBeenCalledWith('w-1', false, conn);
    await handlers.reconnect_session_git_watch(conn, { watchId: 'w-1' });
    expect(services.gitWatcher.reconnectSession).toHaveBeenCalledWith('w-1', conn);
    await handlers.start_session_git_watch({ sender: {} }, { projectPath: '/tmp/y' });
    expect(services.gitWatcher.startSession).toHaveBeenLastCalledWith('/tmp/y', undefined);
  });

  it('list_git_worktrees forwards the project path and returns the service result', async () => {
    const expected = [{ path: '/tmp/wt1', branch: 'feature' }];
    services.gitWatcher.listWorktrees.mockResolvedValueOnce(expected);
    const result = await invoke(handlers, 'list_git_worktrees', { projectPath: '/tmp/x' });
    expect(result).toEqual(expected);
    expect(services.gitWatcher.listWorktrees).toHaveBeenCalledWith('/tmp/x');
  });

  it('list_git_worktrees accepts snake_case project_path param', async () => {
    services.gitWatcher.listWorktrees.mockResolvedValueOnce([]);
    await invoke(handlers, 'list_git_worktrees', { project_path: '/tmp/y' });
    expect(services.gitWatcher.listWorktrees).toHaveBeenCalledWith('/tmp/y');
  });

  it('list_git_worktrees returns [] when projectPath is missing', async () => {
    const result = await invoke(handlers, 'list_git_worktrees', {});
    expect(result).toEqual([]);
    expect(services.gitWatcher.listWorktrees).not.toHaveBeenCalled();
  });
});

describe('ipc handlers — error propagation', () => {
  it('wraps thrown Error objects and preserves the message', async () => {
    const services = buildMockServices();
    services.accounts.list.mockImplementationOnce(() => {
      throw new Error('kaboom');
    });
    const handlers = getHandlerMap(services as any);

    await expect(invoke(handlers, 'list_accounts')).rejects.toThrow('kaboom');
  });

  it('wraps thrown non-Error values as Error with string message', async () => {
    const services = buildMockServices();
    services.accounts.list.mockImplementationOnce(() => {
       
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- tests deliberately throw non-Error values.
      throw 'plain string';
    });
    const handlers = getHandlerMap(services as any);

    await expect(invoke(handlers, 'list_accounts')).rejects.toThrow('plain string');
  });

  it('awaits async service methods and propagates rejections', async () => {
    const services = buildMockServices();
    services.claude.listProjects.mockImplementationOnce(async () => {
      throw new Error('async boom');
    });
    const handlers = getHandlerMap(services as any);

    await expect(
      invoke(handlers, 'list_projects', { config_dir: '/x' }),
    ).rejects.toThrow('async boom');
  });
});

// The real database, not a mock: the handler holds its SQL inline.

describe('ipc handlers — storage channels', () => {
  let db: Database;
  let handlers: Record<string, any>;

  beforeEach(() => {
    db = createDatabase(':memory:');
    db.raw.exec(`
      CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        value TEXT
      );
      INSERT INTO items (name, value) VALUES ('alpha', 'one'), ('beta', 'two'), ('alphabet', 'three');
    `);
    // allowRawSql: true models the dev build, where the admin DB tools are enabled.
    handlers = getHandlerMap({ database: db, allowRawSql: true });
  });

  it('storage_list_tables returns all user tables', async () => {
    const rows = (await invoke(handlers, 'storage_list_tables')) as {
      name: string;
    }[];
    const names = rows.map((r) => r.name);
    expect(names).toContain('items');
    expect(names).toContain('accounts');
  });

  it('storage_read_table returns rows + columns + total', async () => {
    const result = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items',
      page: 1,
      pageSize: 10,
    })) as any;

    expect(result.total_rows).toBe(3);
    expect(result.rows).toHaveLength(3);
    expect(result.columns.map((c: any) => c.name)).toEqual(['id', 'name', 'value']);
  });

  it('storage_read_table supports pagination', async () => {
    const page1 = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items',
      page: 1,
      pageSize: 2,
    })) as any;
    const page2 = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items',
      page: 2,
      pageSize: 2,
    })) as any;

    expect(page1.rows).toHaveLength(2);
    expect(page2.rows).toHaveLength(1);
  });

  it('storage_read_table filters by searchQuery across text columns', async () => {
    const result = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items',
      searchQuery: 'alpha',
    })) as any;
    expect(result.total_rows).toBe(2);
  });

  it('storage_read_table handles missing table name gracefully', async () => {
    const result = (await invoke(handlers, 'storage_read_table', {})) as any;
    expect(result.rows).toEqual([]);
    expect(result.columns).toEqual([]);
    expect(result.total_rows).toBe(0);
  });

  it('storage_read_table returns error shape for a nonexistent table', async () => {
    const result = (await invoke(handlers, 'storage_read_table', {
      tableName: 'does_not_exist',
    })) as any;
    expect(result.total_rows).toBe(0);
    expect(typeof result.error).toBe('string');
  });

  it('storage_insert_row adds a row and storage_read_table sees it', async () => {
    await invoke(handlers, 'storage_insert_row', {
      tableName: 'items',
      values: { name: 'gamma', value: 'four' },
    });

    const result = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items',
    })) as any;
    expect(result.total_rows).toBe(4);
  });

  it('storage_update_row modifies an existing row', async () => {
    await invoke(handlers, 'storage_update_row', {
      tableName: 'items',
      primaryKeyValues: { id: 1 },
      updates: { value: 'ONE!' },
    });

    const row = db.raw.prepare('SELECT * FROM items WHERE id = 1').get() as any;
    expect(row.value).toBe('ONE!');
  });

  it('storage_delete_row removes the target row', async () => {
    await invoke(handlers, 'storage_delete_row', {
      tableName: 'items',
      primaryKeyValues: { id: 2 },
    });

    const row = db.raw.prepare('SELECT * FROM items WHERE id = 2').get();
    expect(row).toBeUndefined();
  });

  it('storage_execute_sql runs arbitrary queries', async () => {
    const rows = (await invoke(handlers, 'storage_execute_sql', {
      query: 'SELECT name FROM items ORDER BY id',
    })) as any[];
    expect(rows.map((r) => r.name)).toEqual(['alpha', 'beta', 'alphabet']);
  });

  it('storage_execute_sql is disabled in packaged builds (allowRawSql falsy)', async () => {
    const prod = getHandlerMap({ database: db });
    await expect(
      invoke(prod, 'storage_execute_sql', { query: 'SELECT name FROM items' }),
    ).rejects.toThrow(/disabled/i);
    const count = db.raw.prepare('SELECT COUNT(*) AS c FROM items').get() as { c: number };
    expect(count.c).toBe(3);
  });

  it('storage_read_table rejects an unsafe table identifier without executing it', async () => {
    const result = (await invoke(handlers, 'storage_read_table', {
      tableName: 'items"; DROP TABLE items;--',
    })) as any;
    expect(typeof result.error).toBe('string');
    const count = db.raw.prepare('SELECT COUNT(*) AS c FROM items').get() as { c: number };
    expect(count.c).toBe(3);
  });

  it('storage_insert_row rejects an unsafe table identifier', async () => {
    await expect(
      invoke(handlers, 'storage_insert_row', {
        tableName: 'items"; DROP TABLE items;--',
        values: { name: 'x' },
      }),
    ).rejects.toThrow(/identifier/i);
  });

  it('rejects a config write whose configDir is not a known account dir', async () => {
    const claude = { saveSettings: vi.fn().mockReturnValue(null) };
    const accounts = { knownConfigDirs: () => ['/home/user/.claude', '/home/user/.claude-work'] };
    const h = getHandlerMap({ claude, accounts } as any);

    await expect(
      invoke(h, 'save_claude_settings', {
        configDir: '/home/user/.claude-someone-else',
        settings: { theme: 'dark' },
      }),
    ).rejects.toThrow(/known account/i);
    expect(claude.saveSettings).not.toHaveBeenCalled();
  });

  it('allows a config write to a known account dir (trailing slash tolerant)', async () => {
    const claude = { saveSettings: vi.fn().mockReturnValue({ ok: true }) };
    const accounts = { knownConfigDirs: () => ['/home/user/.claude-work'] };
    const h = getHandlerMap({ claude, accounts } as any);

    await invoke(h, 'save_claude_settings', {
      configDir: '/home/user/.claude-work/',
      settings: { theme: 'dark' },
    });
    expect(claude.saveSettings).toHaveBeenCalled();
  });

  it('does not block config writes on first run (no accounts configured yet)', async () => {
    const claude = { saveSettings: vi.fn().mockReturnValue(null) };
    const accounts = { knownConfigDirs: () => [] };
    const h = getHandlerMap({ claude, accounts } as any);

    await invoke(h, 'save_claude_settings', {
      configDir: '/home/user/.claude',
      settings: { theme: 'dark' },
    });
    expect(claude.saveSettings).toHaveBeenCalled();
  });

  it('guards mcp_add and slash_command_save against foreign configDirs', async () => {
    const mcp = { add: vi.fn() };
    const slashCommands = { save: vi.fn() };
    const accounts = { knownConfigDirs: () => ['/home/user/.claude'] };
    const h = getHandlerMap({ mcp, slashCommands, accounts } as any);

    await expect(
      invoke(h, 'mcp_add', { configDir: '/evil', name: 'x' }),
    ).rejects.toThrow(/known account/i);
    await expect(
      invoke(h, 'slash_command_save', { configDir: '/evil', name: 'x' }),
    ).rejects.toThrow(/known account/i);
    expect(mcp.add).not.toHaveBeenCalled();
    expect(slashCommands.save).not.toHaveBeenCalled();
  });

  it('storage channels are null-safe when database is not wired', async () => {
    const emptyHandlers = getHandlerMap({});
    await expect(invoke(emptyHandlers, 'storage_list_tables')).resolves.toBeNull();
    await expect(
      invoke(emptyHandlers, 'storage_insert_row', {
        tableName: 'x',
        values: { a: 1 },
      }),
    ).resolves.toBeNull();
  });

  it('get_setting / save_setting round-trip via the database', async () => {
    await invoke(handlers, 'save_setting', { key: 'theme', value: 'dark' });
    const value = await invoke(handlers, 'get_setting', { key: 'theme' });
    expect(value).toBe('dark');
  });

  it('offers no storage_reset_database channel: it reset nothing while claiming to', () => {
    expect(Object.keys(handlers)).not.toContain('storage_reset_database');
  });

  it('missing required params on update/delete/insert resolve to null', async () => {
    await expect(
      invoke(handlers, 'storage_update_row', { tableName: 'items' }),
    ).resolves.toBeNull();
    await expect(
      invoke(handlers, 'storage_delete_row', { tableName: 'items' }),
    ).resolves.toBeNull();
    await expect(
      invoke(handlers, 'storage_insert_row', { tableName: 'items' }),
    ).resolves.toBeNull();
    await expect(invoke(handlers, 'storage_execute_sql', {})).resolves.toBeNull();
  });
});

describe('logging handlers', () => {
  it('log_count forwards params to logging.count', async () => {
    const logging = mockService(['writeBatch', 'query', 'count', 'prune'] as const);
    const handlers = getHandlerMap({ logging: logging as any });
    await invoke(handlers, 'log_count', { source: 'cli' });
    expect(logging.count).toHaveBeenCalledWith({ source: 'cli' });
  });

  it('log_count returns null when logging service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'log_count', {})).resolves.toBeNull();
  });

  it('log_prune forwards olderThan param to logging.prune', async () => {
    const logging = mockService(['writeBatch', 'query', 'count', 'prune'] as const);
    const handlers = getHandlerMap({ logging: logging as any });
    await invoke(handlers, 'log_prune', { olderThan: '2026-01-01' });
    expect(logging.prune).toHaveBeenCalledWith('2026-01-01');
  });

  it('log_prune accepts undefined olderThan', async () => {
    const logging = mockService(['writeBatch', 'query', 'count', 'prune'] as const);
    const handlers = getHandlerMap({ logging: logging as any });
    await invoke(handlers, 'log_prune', {});
    expect(logging.prune).toHaveBeenCalledWith(undefined);
  });

  it('log_prune returns null when logging service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'log_prune', { olderThan: 'x' })).resolves.toBeNull();
  });
});

describe('branch colors handlers', () => {
  function makeBranchColors() {
    return {
      listForRepo: vi.fn().mockReturnValue([{ branch_name: 'main', color: '#fff' }]),
      upsert: vi.fn().mockReturnValue({ id: 1 }),
      delete: vi.fn().mockReturnValue(true),
    };
  }

  it('branch_colors_list forwards camelCase repoPath', async () => {
    const branchColors = makeBranchColors();
    const handlers = getHandlerMap({ branchColors: branchColors });
    await invoke(handlers, 'branch_colors_list', { repoPath: '/p' });
    expect(branchColors.listForRepo).toHaveBeenCalledWith('/p');
  });

  it('branch_colors_list also accepts snake_case repo_path', async () => {
    const branchColors = makeBranchColors();
    const handlers = getHandlerMap({ branchColors: branchColors });
    await invoke(handlers, 'branch_colors_list', { repo_path: '/p2' });
    expect(branchColors.listForRepo).toHaveBeenCalledWith('/p2');
  });

  it('branch_colors_list returns [] when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'branch_colors_list', { repoPath: '/p' })).resolves.toEqual([]);
  });

  it('branch_colors_upsert builds the upsert payload from camelCase keys', async () => {
    const branchColors = makeBranchColors();
    const handlers = getHandlerMap({ branchColors: branchColors });
    await invoke(handlers, 'branch_colors_upsert', {
      repoPath: '/p',
      branchName: 'feat',
      color: '#abc',
    });
    expect(branchColors.upsert).toHaveBeenCalledWith({
      repo_path: '/p',
      branch_name: 'feat',
      color: '#abc',
    });
  });

  it('branch_colors_upsert builds the upsert payload from snake_case keys', async () => {
    const branchColors = makeBranchColors();
    const handlers = getHandlerMap({ branchColors: branchColors });
    await invoke(handlers, 'branch_colors_upsert', {
      repo_path: '/p',
      branch_name: 'feat',
      color: '#abc',
    });
    expect(branchColors.upsert).toHaveBeenCalledWith({
      repo_path: '/p',
      branch_name: 'feat',
      color: '#abc',
    });
  });

  it('branch_colors_upsert returns null when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'branch_colors_upsert', {})).resolves.toBeNull();
  });

  it('branch_colors_delete forwards id', async () => {
    const branchColors = makeBranchColors();
    const handlers = getHandlerMap({ branchColors: branchColors });
    await invoke(handlers, 'branch_colors_delete', { id: 7 });
    expect(branchColors.delete).toHaveBeenCalledWith(7);
  });

  it('branch_colors_delete returns false when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'branch_colors_delete', { id: 1 })).resolves.toBe(false);
  });
});

describe('git_list_branches handler', () => {
  it('forwards projectPath to gitBranches.list', async () => {
    const gitBranches = { list: vi.fn().mockResolvedValue(['main', 'dev']) };
    const handlers = getHandlerMap({ gitBranches: gitBranches });
    const result = await invoke(handlers, 'git_list_branches', { projectPath: '/p' });
    expect(gitBranches.list).toHaveBeenCalledWith('/p');
    expect(result).toEqual(['main', 'dev']);
  });

  it('accepts snake_case project_path', async () => {
    const gitBranches = { list: vi.fn().mockResolvedValue([]) };
    const handlers = getHandlerMap({ gitBranches: gitBranches });
    await invoke(handlers, 'git_list_branches', { project_path: '/p' });
    expect(gitBranches.list).toHaveBeenCalledWith('/p');
  });

  it('returns [] when gitBranches service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'git_list_branches', { projectPath: '/p' })).resolves.toEqual([]);
  });
});

describe('git diff handlers', () => {
  it('forwards projectPath to gitDiff.listChangedFiles', async () => {
    const files = [{ path: 'a.txt', status: 'modified', staged: false }];
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue(files),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    const result = await invoke(handlers, 'git_list_changed_files', { projectPath: '/p' });
    expect(gitDiff.listChangedFiles).toHaveBeenCalledWith('/p');
    expect(result).toEqual(files);
  });

  it('accepts snake_case project_path for the file list', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_list_changed_files', { project_path: '/p' });
    expect(gitDiff.listChangedFiles).toHaveBeenCalledWith('/p');
  });

  it('returns [] when the gitDiff service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(
      invoke(handlers, 'git_list_changed_files', { projectPath: '/p' }),
    ).resolves.toEqual([]);
  });

  it('forwards both params to gitDiff.readFileDiff', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue('--- a/a.txt\n+++ b/a.txt\n'),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    const result = await invoke(handlers, 'git_file_diff', {
      projectPath: '/p',
      filePath: 'a.txt',
    });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith('/p', 'a.txt', {});
    expect(result).toBe('--- a/a.txt\n+++ b/a.txt\n');
  });

  it('accepts snake_case file_path', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_file_diff', { project_path: '/p', file_path: 'a.txt' });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith('/p', 'a.txt', {});
  });

  it('forwards contextLines so the expand affordance can widen a hunk', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_file_diff', {
      projectPath: '/p',
      filePath: 'a.txt',
      contextLines: 25,
    });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith('/p', 'a.txt', { contextLines: 25 });
  });

  it('accepts snake_case context_lines', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_file_diff', {
      project_path: '/p',
      file_path: 'a.txt',
      context_lines: 25,
    });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith('/p', 'a.txt', { contextLines: 25 });
  });

  it('ignores a non-numeric contextLines rather than passing it to git', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_file_diff', {
      projectPath: '/p',
      filePath: 'a.txt',
      contextLines: 'lots',
    });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith('/p', 'a.txt', {});
  });

  it('returns an empty patch when the gitDiff service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(
      invoke(handlers, 'git_file_diff', { projectPath: '/p', filePath: 'a.txt' }),
    ).resolves.toBe('');
  });

  it('forwards a base branch to the file list', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_list_changed_files', { projectPath: '/p', base: 'main' });
    expect(gitDiff.listChangedFiles).toHaveBeenCalledWith('/p', { base: 'main' });
  });

  it('forwards base and snake_case orig_path to the file diff', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_file_diff', {
      project_path: '/p',
      file_path: 'b.txt',
      orig_path: 'a.txt',
      base: 'main',
      context_lines: 3,
    });
    expect(gitDiff.readFileDiff).toHaveBeenCalledWith(
      '/p',
      'b.txt',
      { contextLines: 3, base: 'main', origPath: 'a.txt' },
    );
  });

  it('ignores a non-string base', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await invoke(handlers, 'git_list_changed_files', { projectPath: '/p', base: 42 });
    expect(gitDiff.listChangedFiles).toHaveBeenCalledWith('/p');
  });

  it('reads the default base branch, accepting snake_case', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockResolvedValue(''),
      defaultBaseBranch: vi.fn().mockResolvedValue('main'),
    };
    const handlers = getHandlerMap({ gitDiff });
    await expect(invoke(handlers, 'git_default_base', { project_path: '/p' })).resolves.toBe('main');
    expect(gitDiff.defaultBaseBranch).toHaveBeenCalledWith('/p');
  });

  it('returns a null default base when the gitDiff service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'git_default_base', { projectPath: '/p' })).resolves.toBeNull();
  });

  it('returns an empty patch rather than rejecting when the read throws', async () => {
    const gitDiff = {
      listChangedFiles: vi.fn().mockResolvedValue([]),
      readFileDiff: vi.fn().mockRejectedValue(new Error('outside the project')),
      defaultBaseBranch: vi.fn().mockResolvedValue(null),
    };
    const handlers = getHandlerMap({ gitDiff });
    await expect(
      invoke(handlers, 'git_file_diff', { projectPath: '/p', filePath: '../x' }),
    ).resolves.toBe('');
  });
});

describe('lima handlers', () => {
  function makeLima() {
    return {
      isInstalled: vi.fn().mockResolvedValue(true),
      listVms: vi.fn().mockResolvedValue([{ name: 'default' }]),
      listContainers: vi.fn().mockResolvedValue([{ id: 'c1' }]),
      startVm: vi.fn().mockResolvedValue(undefined),
      stopVm: vi.fn().mockResolvedValue(undefined),
      startContainer: vi.fn().mockResolvedValue(undefined),
      stopContainer: vi.fn().mockResolvedValue(undefined),
      inspectContainer: vi.fn().mockResolvedValue({ running: true }),
      runningStartedVms: vi.fn().mockResolvedValue(['dev']),
      containerStats: vi.fn().mockResolvedValue([{ id: 'c1', memUsedBytes: 1 }]),
      vmStats: vi.fn().mockResolvedValue({ sampledAt: 1, hostMemoryBytes: 2, vms: [], issues: [] }),
    };
  }

  it('lima_vm_stats returns the monitor snapshot', async () => {
    const lima = makeLima();
    await expect(invoke(getHandlerMap({ lima }), 'lima_vm_stats')).resolves.toEqual({ sampledAt: 1, hostMemoryBytes: 2, vms: [], issues: [] });
  });

  it('lima_vm_stats is null without the lima service', async () => {
    await expect(invoke(getHandlerMap({}), 'lima_vm_stats')).resolves.toBeNull();
  });

  it('lima_container_stats accepts vmName or vm_name', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima });
    await expect(invoke(handlers, 'lima_container_stats', { vm_name: 'default' })).resolves.toEqual([{ id: 'c1', memUsedBytes: 1 }]);
    expect(lima.containerStats).toHaveBeenCalledWith('default');
    await expect(invoke(handlers, 'lima_container_stats', {})).resolves.toEqual([]);
  });

  it('lima_started_running lists the running VMs OmniFex started', async () => {
    const handlers = getHandlerMap({ lima: makeLima() });
    await expect(invoke(handlers, 'lima_started_running')).resolves.toEqual(['dev']);
  });

  it('lima_started_running is empty without the lima service', async () => {
    await expect(invoke(getHandlerMap({}), 'lima_started_running')).resolves.toEqual([]);
  });

  it('lima_check_installed returns { installed: true } when service reports true', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_check_installed')).resolves.toEqual({ installed: true });
  });

  it('lima_check_installed returns { installed: false } when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'lima_check_installed')).resolves.toEqual({ installed: false });
  });

  it('lima_list_vms returns vm list', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_list_vms')).resolves.toEqual([{ name: 'default' }]);
  });

  it('lima_list_vms returns [] when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'lima_list_vms')).resolves.toEqual([]);
  });

  it('lima_list_containers forwards camelCase vmName', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await invoke(handlers, 'lima_list_containers', { vmName: 'vm1' });
    expect(lima.listContainers).toHaveBeenCalledWith('vm1');
  });

  it('lima_list_containers accepts snake_case vm_name', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await invoke(handlers, 'lima_list_containers', { vm_name: 'vm1' });
    expect(lima.listContainers).toHaveBeenCalledWith('vm1');
  });

  it('lima_list_containers returns [] without vmName', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_list_containers', {})).resolves.toEqual([]);
    expect(lima.listContainers).not.toHaveBeenCalled();
  });

  it('lima_list_containers returns [] when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'lima_list_containers', { vmName: 'vm1' })).resolves.toEqual([]);
  });

  it('lima_start_vm forwards vmName and returns null', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_start_vm', { vmName: 'vm1' })).resolves.toBeNull();
    expect(lima.startVm).toHaveBeenCalledWith('vm1');
  });

  it('lima_start_vm returns null without calling service when vmName missing', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_start_vm', {})).resolves.toBeNull();
    expect(lima.startVm).not.toHaveBeenCalled();
  });

  it('lima_stop_vm forwards vmName and returns null', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_stop_vm', { vmName: 'vm1' })).resolves.toBeNull();
    expect(lima.stopVm).toHaveBeenCalledWith('vm1');
  });

  it('lima_stop_vm returns null when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(invoke(handlers, 'lima_stop_vm', { vmName: 'vm1' })).resolves.toBeNull();
  });

  it('lima_start_container forwards vmName and containerId', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(
      invoke(handlers, 'lima_start_container', { vmName: 'vm1', containerId: 'c1' }),
    ).resolves.toBeNull();
    expect(lima.startContainer).toHaveBeenCalledWith('vm1', 'c1');
  });

  it('lima_start_container returns null when containerId missing', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_start_container', { vmName: 'vm1' })).resolves.toBeNull();
    expect(lima.startContainer).not.toHaveBeenCalled();
  });

  it('lima_start_container returns null when vmName missing', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(invoke(handlers, 'lima_start_container', { containerId: 'c1' })).resolves.toBeNull();
  });

  it('lima_stop_container forwards vmName and containerId', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(
      invoke(handlers, 'lima_stop_container', { vm_name: 'vm1', container_id: 'c1' }),
    ).resolves.toBeNull();
    expect(lima.stopContainer).toHaveBeenCalledWith('vm1', 'c1');
  });

  it('lima_stop_container returns null when service is missing', async () => {
    const handlers = getHandlerMap({});
    await expect(
      invoke(handlers, 'lima_stop_container', { vmName: 'vm1', containerId: 'c1' }),
    ).resolves.toBeNull();
  });

  it('lima_inspect_container forwards vmName and containerId', async () => {
    const lima = makeLima();
    const handlers = getHandlerMap({ lima: lima });
    await expect(
      invoke(handlers, 'lima_inspect_container', { vm_name: 'vm1', container_id: 'c1' }),
    ).resolves.toEqual({ running: true });
    expect(lima.inspectContainer).toHaveBeenCalledWith('vm1', 'c1');
  });

  it('lima_inspect_container returns null without a container or the service', async () => {
    await expect(invoke(getHandlerMap({ lima: makeLima() }), 'lima_inspect_container', { vmName: 'vm1' })).resolves.toBeNull();
    await expect(invoke(getHandlerMap({}), 'lima_inspect_container', { vmName: 'vm1', containerId: 'c1' })).resolves.toBeNull();
  });
});

describe('ipc handlers — conversationStatus removed from IPC contract (Task 3)', () => {
  let services: ReturnType<typeof buildMockServices>;
  let handlers: Record<string, any>;

  beforeEach(() => {
    services = buildMockServices();
    services.sessions.getHealth = vi.fn().mockReturnValue({
      alive: true,
      sessionId: 'sess-1',
      sessionStatus: 'started',
    });
    handlers = getHandlerMap(services as any);
  });

  it('session_get_health does not include conversationStatus in the response', async () => {
    const result = await invoke(handlers, 'session_get_health', { tabId: 'tab-1' }) as any;
    expect(result).toHaveProperty('alive');
    expect(result).toHaveProperty('sessionId');
    expect(result).toHaveProperty('sessionStatus');
    expect(result).not.toHaveProperty('conversationStatus');
  });

  it('session_get_health fallback (no service) does not include conversationStatus', async () => {
    const noServiceHandlers = getHandlerMap();
    const result = await invoke(noServiceHandlers, 'session_get_health', { tabId: 'tab-x' }) as any;
    expect(result).toHaveProperty('alive', false);
    expect(result).toHaveProperty('sessionStatus', 'stopped');
    expect(result).not.toHaveProperty('conversationStatus');
  });

  it('session_get_info does not include conversationStatus when service returns it without the field', async () => {
    services.sessions.getInfo = vi.fn().mockReturnValue({
      sessionId: 'sess-2',
      sessionStatus: 'started',
    });
    const result = await invoke(handlers, 'session_get_info', { tabId: 'tab-1' }) as any;
    expect(result).toHaveProperty('sessionId', 'sess-2');
    expect(result).toHaveProperty('sessionStatus', 'started');
    expect(result).not.toHaveProperty('conversationStatus');
  });
});

describe('project repos handlers', () => {
  function makeProjectRepos() {
    return {
      get: vi.fn().mockResolvedValue({ scanDepth: 1, repos: [] }),
      add: vi.fn(),
      setWatched: vi.fn(),
      setScanDepth: vi.fn(),
      remove: vi.fn(),
    };
  }

  it('get_project_repos accepts camelCase and snake_case', async () => {
    const projectRepos = makeProjectRepos();
    const handlers = getHandlerMap({ projectRepos });
    await invoke(handlers, 'get_project_repos', { projectPath: '/p' });
    await invoke(handlers, 'get_project_repos', { project_path: '/q' });
    expect(projectRepos.get.mock.calls).toEqual([['/p'], ['/q']]);
  });

  it('set_project_repo_watched forwards project, repo and flag', async () => {
    const projectRepos = makeProjectRepos();
    const handlers = getHandlerMap({ projectRepos });
    await invoke(handlers, 'set_project_repo_watched', { projectPath: '/p', repoPath: '/p/a', watched: true });
    await invoke(handlers, 'set_project_repo_watched', { project_path: '/p', repo_path: '/p/b', watched: false });
    expect(projectRepos.setWatched.mock.calls).toEqual([['/p', '/p/a', true], ['/p', '/p/b', false]]);
  });

  it('add_project_repo forwards project and repo in either case', async () => {
    const projectRepos = makeProjectRepos();
    const handlers = getHandlerMap({ projectRepos });
    await invoke(handlers, 'add_project_repo', { projectPath: '/p', repoPath: '/elsewhere/a' });
    await invoke(handlers, 'add_project_repo', { project_path: '/p', repo_path: '/elsewhere/b' });
    expect(projectRepos.add.mock.calls).toEqual([['/p', '/elsewhere/a'], ['/p', '/elsewhere/b']]);
  });

  it('set_project_repo_scan_depth forwards the depth', async () => {
    const projectRepos = makeProjectRepos();
    const handlers = getHandlerMap({ projectRepos });
    await invoke(handlers, 'set_project_repo_scan_depth', { project_path: '/p', depth: 3 });
    expect(projectRepos.setScanDepth).toHaveBeenCalledWith('/p', 3);
  });

  it('remove_project_repo forwards project and repo', async () => {
    const projectRepos = makeProjectRepos();
    const handlers = getHandlerMap({ projectRepos });
    await invoke(handlers, 'remove_project_repo', { projectPath: '/p', repoPath: '/p/a' });
    expect(projectRepos.remove).toHaveBeenCalledWith('/p', '/p/a');
  });

  it('get_project_repos returns null when the service is missing', async () => {
    await expect(invoke(getHandlerMap({}), 'get_project_repos', { projectPath: '/p' })).resolves.toBeNull();
  });
});

describe('repo alias handlers', () => {
  function makeAliases() {
    return { list: vi.fn().mockReturnValue({ '/r': 'backend' }), set: vi.fn() };
  }

  it('repo_aliases_list forwards repo paths in either casing', async () => {
    const repoAliases = makeAliases();
    const handlers = getHandlerMap({ repoAliases });
    await expect(invoke(handlers, 'repo_aliases_list', { repoPaths: ['/r'] })).resolves.toEqual({ '/r': 'backend' });
    await invoke(handlers, 'repo_aliases_list', { repo_paths: ['/s'] });
    expect(repoAliases.list.mock.calls).toEqual([[['/r']], [['/s']]]);
  });

  it('repo_alias_set forwards the repo and alias, blank when missing', async () => {
    const repoAliases = makeAliases();
    const handlers = getHandlerMap({ repoAliases });
    await invoke(handlers, 'repo_alias_set', { repoPath: '/r', alias: 'backend' });
    await invoke(handlers, 'repo_alias_set', { repo_path: '/r' });
    expect(repoAliases.set.mock.calls).toEqual([['/r', 'backend'], ['/r', '']]);
  });

  it('repo_aliases_list returns {} when the service is missing', async () => {
    await expect(invoke(getHandlerMap({}), 'repo_aliases_list', { repoPaths: ['/r'] })).resolves.toEqual({});
  });
});

