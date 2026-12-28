// Data, not code: `cli-control-catalog.test.ts` holds `wired` to exactly what the daemon sends.

export type CliControlStatus =
  | 'wired'
  | 'planned'
  | 'declined';

export interface CliControlEntry {
  status: CliControlStatus;
  params?: string;
  note: string;
}

export const CLI_CONTROL_REQUESTS: Readonly<Record<string, CliControlEntry>> = {
  initialize: { status: 'wired', note: 'Model and command catalogs (models.ts, commands-catalog.ts); sent at every session start with agentProgressSummaries only, for the agent rows\' progress lines.' },
  interrupt: { status: 'wired', note: 'Stop button.' },
  set_model: { status: 'wired', note: 'Model picker. A PreModelSwitch hook can refuse it.' },
  set_permission_mode: { status: 'wired', note: 'Permission-mode picker.' },
  apply_flag_settings: { status: 'wired', note: 'Effort and fast mode.' },
  rename_session: { status: 'wired', note: 'Session rename.' },
  generate_session_title: { status: 'wired', note: 'Suggested titles.' },
  side_question: { status: 'wired', note: 'Side chat.' },
  get_context_usage: { status: 'wired', note: 'Context meter.' },
  get_status: { status: 'wired', note: '/status rows.' },
  get_usage: { status: 'wired', note: 'Live usage.' },
  list_cloud_sessions: { status: 'wired', note: 'Cloud sessions on the Projects page (cloud-sessions.ts). The CLI marks it @internal.' },
  get_cloud_session: { status: 'wired', note: 'A pasted cloud session link (cloud-sessions.ts). The CLI marks it @internal.' },
  update_cloud_session: { status: 'wired', note: 'Archives the original after a cloud pickup (cloud-sessions.ts). The CLI marks it @internal.' },
  get_task_output: { status: 'wired', note: 'Background shell output.' },
  list_permission_rules: { status: 'wired', note: 'Permission rules the CLI actually loaded.' },
  mcp_status: { status: 'wired', note: 'MCP panel.' },
  mcp_toggle: { status: 'wired', note: 'MCP row ⋯ Enable / Disable.' },
  mcp_authenticate: { status: 'wired', note: 'MCP row ⋯ Authenticate.' },
  mcp_clear_auth: { status: 'wired', note: 'MCP row ⋯ Re-authenticate.' },
  reload_plugins: { status: 'wired', note: 'Plugin list refresh.' },

  stop_task: { status: 'wired', params: '{task_id}', note: 'Stop one background shell or agent from its status-bar row.' },
  background_tasks: {
    status: 'wired',
    params: '{tool_use_id?}',
    note: 'Ctrl+B: move a running foreground Bash or subagent to the background; without tool_use_id, all of them.',
  },
  // Not an SDK method: CLI-internal.
  prompt_draft_activity: { status: 'wired', note: 'Composer typing hint (src/lib/promptDraftActivity.ts).' },
  cancel_async_message: { status: 'planned', params: '{message_uuid}', note: 'Withdraw a queued prompt before the CLI takes it.' },
  update_queued_message: {
    status: 'planned',
    params: '{message_uuid, priority?, before_message_uuid?}',
    note: 'Reorder or reprioritize a queued prompt. Flag-gated: only when init advertises update_queued_message_v1.',
  },
  decide_held_peer_message: {
    status: 'planned',
    params: '{hold_id, decision, always?}',
    note: 'Deliver or drop a held message from another session; pairs with the stdout peer_message_hold frame. Only for a person\'s press.',
  },
  set_peer_delivery: {
    status: 'planned',
    params: '{shows_held_messages?, session?, account?}',
    note: 'Tell the CLI the host shows held peer messages, and the always-deliver choices. Needed before decide_held_peer_message is worth sending.',
  },

  mcp_reconnect: { status: 'wired', params: '{serverName}', note: 'MCP row ⋯ Reconnect for a failed or stuck server.' },
  mcp_oauth_callback_url: {
    status: 'wired',
    params: '{serverName, callbackUrl}',
    note: 'Finish MCP OAuth by pasting the redirect URL — sign-in from the iPad, where the localhost callback cannot land.',
  },
  mcp_read_resource: {
    status: 'planned',
    params: '{serverName, uri}',
    note: 'Read an MCP Apps ui:// resource to render a tool\'s UI (untrusted HTML; render sandboxed).',
  },
  set_mcp_permission_mode_override: {
    status: 'planned',
    params: '{serverName, mode}',
    note: 'Per-server permission mode from the MCP row.',
  },
  mcp_set_servers: { status: 'declined', params: '{servers}', note: 'Replaces SDK-hosted MCP servers; OmniFex hosts none.' },
  channel_enable: { status: 'declined', params: '{serverName}', note: 'Channels (pushed MCP messages) are not surfaced in OmniFex.' },

  claude_authenticate: {
    status: 'wired',
    params: '{loginWithClaudeAi}',
    note: 'Account sign-in (auth/claude-auth.ts): replies {manualUrl, automaticUrl}. Replaced the `claude auth login` pty.',
  },
  claude_oauth_callback: { status: 'wired', params: '{authorizationCode, state}', note: 'Sign-in by pasted code.' },
  claude_oauth_wait_for_completion: { status: 'wired', params: '{}', note: 'Sign-in finished in the browser.' },

  get_settings: { status: 'planned', params: '{}', note: 'The CLI\'s merged settings, instead of re-deriving them from files.' },
  update_settings: { status: 'planned', params: '{source, settings}', note: 'Write a settings layer through the CLI.' },
  reload_skills: { status: 'planned', params: '{}', note: 'Pick up new or edited skills without restarting the session.' },
  reload_output_styles: { status: 'planned', params: '{}', note: 'Same, for output styles.' },
  set_max_thinking_tokens: {
    status: 'wired',
    params: '{max_thinking_tokens, thinking_display}',
    note: 'Sent at every start with thinking_display "summarized" only (no budget), so thinking streams as text.',
  },
  set_cwd: { status: 'planned', params: '{path, trust_accepted?}', note: 'Move a live session to another folder.' },
  set_prompt_suggestions_paused: { status: 'planned', params: '{paused}', note: 'Pause the CLI\'s prompt suggestions.' },

  get_hooks_listing: { status: 'planned', params: '{}', note: 'The hooks the CLI actually loaded, beside the hooks editor.' },
  get_memory_dialog: { status: 'planned', params: '{}', note: 'The /memory view.' },
  get_skills_dialog: { status: 'planned', params: '{}', note: 'The /skills view.' },
  get_sandbox_dialog: { status: 'planned', params: '{}', note: 'The /sandbox view.' },
  get_plan: { status: 'planned', params: '{}', note: 'The current plan-mode plan.' },
  export_conversation: { status: 'planned', params: '{}', note: 'The CLI\'s own conversation export.' },

  rewind_files: { status: 'declined', params: '{user_message_id, dry_run?}', note: 'Rewind is parked (2026-10-14); not pursued.' },
  read_file: { status: 'declined', params: '{path, max_bytes?, encoding?}', note: 'The daemon reads files itself.' },
  seed_read_state: { status: 'declined', params: '{path, mtime}', note: 'Read-before-edit bookkeeping for hosts that edit files themselves.' },
  end_session: { status: 'declined', params: '{reason?}', note: 'Graceful shutdown that aborts the turn and discards the queue; OmniFex ends a session with SIGTERM, which keeps a running command\'s result since 2.1.335.' },
  claim_session: { status: 'declined', params: '{include_initialize?}', note: 'Hand-off between SDK hosts; OmniFex owns its sessions.' },
  remote_control: { status: 'wired', params: '{enabled, name?}', note: 'claude.ai Remote Control from the status bar (sessions/remote-control.ts); the iPad page needs the tailnet, a phone does not.' },
  ultrareview_launch: { status: 'declined', params: '{args, confirm?}', note: 'Billed cloud review; user-triggered from the CLI only.' },
  submit_feedback: { status: 'declined', params: '{description, …}', note: 'Product feedback to Anthropic; not OmniFex\'s to send.' },
  ask_remote_control: { status: 'declined', params: '{mcp_server_name, message, mode, url?, requested_schema?, elicitation_request_id}', note: 'Puts an SDK host\'s MCP elicitation in front of the Remote Control user; OmniFex answers elicitations itself.' },
  report_under_notice: { status: 'declined', params: '{…}', note: 'Untyped in sdk.d.ts; nothing for a host to report.' },
  submit_survey_feedback: { status: 'declined', params: '{…}', note: 'Survey events; the host must not send them without logs_followup.' },
  message_rated: { status: 'declined', params: '{messageUuid, sentiment, surface, cleared?}', note: 'Thumbs ratings to Anthropic.' },
  get_spend_tags: { status: 'declined', params: '{search?, keys?}', note: 'Spend-attribution tags; untyped in sdk.d.ts, OmniFex sets none.' },
  set_spend_tags: { status: 'declined', params: '{spend_tags}', note: 'Spend-attribution tags; untyped in sdk.d.ts, OmniFex sets none.' },
  get_chrome_browsers: { status: 'declined', note: 'Claude in Chrome pairing.' },
  get_chrome_dialog: { status: 'declined', note: 'Claude in Chrome pairing.' },
  select_chrome_browser: { status: 'declined', params: '{device_id}', note: 'Claude in Chrome pairing.' },
  set_chrome_browser_hints: { status: 'declined', note: 'Claude in Chrome pairing.' },
};
