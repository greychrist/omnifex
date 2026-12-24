import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildClaudeEnv } from './util/claude-env';
import { probeBinaryVersion } from './util/exec-text';

/**
 * Claude Code changelog watermark.
 *
 * OmniFex wraps a CLI it does not ship: `claude` updates itself on the user's
 * machine, and each release can move a surface we depend on (JSONL shapes,
 * control-request names, `/usage` rendering, hook event names, permission-rule
 * semantics). The old `@anthropic-ai/claude-agent-sdk` dependency gave us a
 * pinned version to diff against; driving the binary directly took that away.
 *
 * This module restores the signal without restoring the dependency: a constant
 * recording the newest release whose changelog has actually been read against
 * this codebase, compared against the version of the binary the user is
 * running. When the CLI is ahead, the Updates button says so.
 *
 * The changelog itself lives at
 * https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md — not
 * carried in the payload, since nothing in the renderer can open a URL yet.
 */

/**
 * Newest Claude Code release whose changelog has been reviewed against this
 * codebase.
 *
 * Bump this ONLY as part of a real review pass — read every entry between the
 * old value and the new one, and file or fix whatever they imply. Bumping it
 * to silence the badge throws away the only drift signal we have.
 *
 * Undocumented surface OmniFex drives, to diff on every pass:
 *
 *  - `side_question` (the side chat, sessions/side-chat.ts). Request
 *    `{question, history?: {question, response}[]}`; reply
 *    `{response: string|null, synthetic, refusal_fallback?: {original_model,
 *    fallback_model, content}}` — the print-mode wrapper drops the fork's
 *    `usage` and renames `refusalFallback` to snake_case, so no per-call
 *    spend reaches the host;
 *    cancelled by a host-sent `control_cancel_request {request_id}`, which
 *    the CLI answers with the error "Side question cancelled". Its own
 *    deadline is 660 s (600 s before 2.1.299), answered with the error
 *    "side_question timed out: the host did not answer in time". Only the
 *    SDK's `askSideQuestion()` documents it.
 *  - `set_max_thinking_tokens {thinking_display: "summarized"}` sent at every
 *    start (claude-cli-engine.ts), with no `max_thinking_tokens` key so the
 *    budget is untouched. The default display ("updates") streams only token
 *    counts (`thinking_delta.thinking` is ""); "summarized" streams the
 *    thought's text, which the Modern format types out. Accepted values per
 *    the CLI's own error string: "summarized", "omitted" ("highlights" is
 *    refused). Records carry `thinking_duration_ms` too. Verified 2.1.312.
 *  - `CLAUDE_CODE_ARTIFACT=1` in the spawn env (claude-cli-engine.ts). The
 *    CLI's Artifact gate returns `sdk_default_off` for an sdk-cli /
 *    sdk-ts / sdk-py session unless it is set; with it, init lists
 *    `Artifact`, `ArtifactComments`, `ArtifactData` (26 -> 29 tools on the
 *    Personal account). The rest of the gate is account-side: first-party
 *    provider, plan + org policy `allow_cobalt_plinth`, `tengu_cobalt_plinth`,
 *    `enableArtifact`. Verified 2.1.323. The same opt-in makes the CLI
 *    build its own `claude-artifacts` MCP server (`source: dynamic`, claude.ai
 *    `/api/artifacts/mcp`); once it connects the CLI HIDES the built-in
 *    `Artifact` tool (`artifact_mcp_swap`, `builtInArtifactHiddenForMcp`) and
 *    its ~41 tools stand in (create_from_type, list_types, publish_version,
 *    read_comments, db_*...). So a session with `mcp__claude-artifacts__*`
 *    and no `Artifact` is working, not broken. Neither present = re-read
 *    the gate.
 *  - `remote_control {enabled: boolean, name?}` (sessions/remote-control.ts).
 *    In neither sdk.d.ts nor the docs, which describe Remote Control for the
 *    TUI and `claude remote-control` only; every pass before 2026-12-13
 *    filed its changelog entries as inert on that reading, and the control
 *    catalog had it `declined`. It is served to a stream-json host. Probed
 *    live against claude.ai on 2.1.346:
 *    reply `{session_url, connect_url, environment_id, bridge_epoch,
 *    bridge_session_id, keeps_session_on_exit}`; `enabled:false` replies
 *    bare success; ANY truthy `enabled` enables (no validation), and each
 *    enable in one process opens a new claude.ai session with epoch + 1.
 *    `name` is the title claude.ai shows, and it pins it (probed 2.1.353):
 *    later ai-title records never reach claude.ai, even with
 *    `title_generated: true`; only `rename_session` does, and it always
 *    writes `custom-title`, whatever its `source`. Unnamed, the bridge
 *    derives a title from message 1 and then follows every ai-title and
 *    rename. A reattach (`--resume` of a session that had Remote Control)
 *    keeps the claude.ai title and ignores `name`. `remoteControlAtStartup` in
 *    settings does nothing under stream-json: the host must ask.
 *    Stdout: `system/bridge_state {state: "ready" | "connected",
 *    bridge_epoch?}`, kept out of the transcript (stream-forward.ts).
 *    A prompt typed on claude.ai: `command_lifecycle` queued / started /
 *    completed (or `cancelled` + `idle:true` after a remote Stop, whose
 *    result is `error_during_execution` / `aborted_streaming`), and a plain
 *    `user` record on disk with `origin.kind:"human"` and no remote marker.
 *    Its text reaches stdout only with `--replay-user-messages`
 *    (`isReplay:true`, uuid = `command_uuid`), which OmniFex does not pass:
 *    the JSONL tail renders it. A permission ask goes to the host
 *    (`can_use_tool`) AND claude.ai; the first answer wins and the host gets
 *    `control_cancel_request`. A refused enable is an error reply with
 *    `error_code` (read from the binary's own description, not yet seen
 *    live): remote_control_auth, _terminal, _ended_elsewhere,
 *    _policy_disabled, _flags_disabled, _flags_unreachable, _gate_off,
 *    _below_floor, _floor_unanswered, _floor_malformed, _floor_unreachable,
 *    _session_unread, _session_below_device_policy. Process exit archives
 *    the claude.ai session; an enable after `--resume` of the same
 *    transcript rejoins it (same session_url, via the `bridge-session`
 *    record), so the link survives a restart. Remote Control changelog entries are therefore
 *    in reach from now on: read them.
 *
 * Last review: 2.1.357 -> 2.1.358 on 2026-12-24. Findings: none; nothing
 * changed in the app. All checks clean; compiled-binary mode.
 *
 *  - Changelog: one entry, Windows only (auto mode checks an `rm` in Git Bash
 *    whose target isn't written out). OmniFex is macOS only: inert.
 *  - Stdout probe: 153 frames, 16 kinds, $0.02.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-24 (no API-error record in the 34 transcripts of
 *     the last 3 days, both accounts).
 *
 * Last review: 2.1.356 -> 2.1.357 on 2026-12-22. Findings: none; nothing
 * changed in the app. Both versions installed; compiled-binary mode.
 *
 *  - Changelog: one line, "Bug fixes and reliability improvements". It names
 *    no surface, so this pass rests on the checks below.
 *  - Pool presence: nothing extractable from 2.1.356 either (both compiled).
 *    /usage anchors unchanged (Current session 1, Current week 2, What's
 *    contributing to your usage 1, Estimated cost: 1).
 *  - Ad-hoc diff of both binaries' printable strings: unrelated literals
 *    joined at their edges. Every CLAUDE_* env name and `--flag` in the
 *    difference is in both binaries. Four-word runs compared in full,
 *    output skimmed; identifiers only in part (1,129 of 2,277 candidates,
 *    time-capped). No record type, control request or hook event seen.
 *  - SDK typings 0.3.356 -> 0.3.357: requests +0 -0 (64); sdk.d.ts +0 -0.
 *  - Transcripts by 2.1.357 (1 file): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (182 frames, 17 kinds, $0.02): no Unrecognized frame, no
 *    unhandled CLI -> host request, no new kind or key; every catalog model
 *    has its own price row. 1 of 8 task_progress with a summary; the
 *    subagent's task_notification still carries handback_report.
 *    keep_alive, background_tasks_changed and commands_changed did not
 *    print this run: timing and model choice, not a removal.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Script + prompt: script unchanged. Prompt cut by about half: it repeated
 *  the script's own labels and asked for source reads a compiled binary
 *  can't give. Clean passes now skip the mapping steps and get a short
 *  block; the raw-string diff of the two binaries is dropped as noise. The
 *  prompt test now checks `daemon/` paths (it checked `electron/`).
 *  The report is now verdict / fixed / for you to do; evidence stays here.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-22 (no API-error record in the 39 transcripts of
 *     the last 3 days, both accounts).
 *
 * Last review: 2.1.355 -> 2.1.356 on 2026-12-22. Findings: none; nothing
 * changed in the app. Both versions installed; compiled-binary mode.
 *
 *  - Changelog: one line, "Bug fixes and reliability improvements". It names
 *    no surface, so this pass rests on the checks below.
 *  - Pool presence: nothing extractable from 2.1.355 either (both compiled).
 *    /usage anchors unchanged (Current session 1, Current week 2, What's
 *    contributing to your usage 1, Estimated cost: 1).
 *  - Ad-hoc diff of both binaries' printable strings (as last pass; output
 *    capped, so a skim): `jschunk-*` hashes and unrelated literals joined at
 *    their edges. CLAUDE_* env names +0 -0; every `--flag` difference is a
 *    joined literal. No record type, control request or hook event seen.
 *  - SDK typings 0.3.355 -> 0.3.356: requests +0 -0 (64); sdk.d.ts +0 -0.
 *  - Transcripts by 2.1.356 (1 file): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (258 frames, 18 kinds, $0.04): no Unrecognized frame, no
 *    unhandled CLI -> host request, no new kind or key; every catalog model
 *    has its own price row. 1 of 8 task_progress with a summary.
 *    task_notification keys as in 2.1.355. commands_changed and
 *    tool_progress did not print this run: timing and model choice, not a
 *    removal.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Script + prompt: nothing stale.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-22 (no API-error record in the 42 transcripts of
 *     the last 3 days, both accounts).
 *
 * Last review: 2.1.354 -> 2.1.355 on 2026-12-22. Findings: none; nothing
 * changed in the app. Both versions installed; compiled-binary mode.
 *
 *  - Changelog: one line, "Bug fixes and reliability improvements". It names
 *    no surface, so this pass rests on the checks below.
 *  - Pool presence: nothing extractable from 2.1.354 either (both compiled).
 *    /usage anchors unchanged (Current session 1, Current week 2, What's
 *    contributing to your usage 1, Estimated cost: 1).
 *  - Ad-hoc diff of both binaries' printable strings (identifiers and
 *    four-word runs, each checked against the other raw binary; output
 *    capped, so a skim): chunk hashes, telemetry names and unrelated
 *    literals joined at their edges. No record type, control request, flag
 *    or hook event seen. The pool order reshuffles per build, so a
 *    whole-string diff is noise; `strings` refuses the binary ("malformed
 *    object").
 *  - SDK typings 0.3.354 -> 0.3.355: requests +0 -0 (64); sdk.d.ts +0 -0.
 *  - Transcripts by 2.1.355 (1 file): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (252 frames, 17 kinds, $0.02): no Unrecognized frame, no
 *    unhandled CLI -> host request, no new kind or key; every catalog model
 *    has its own price row. 1 of 8 task_progress with a summary.
 *    task_notification keys as in 2.1.354. keep_alive,
 *    background_tasks_changed and commands_changed did not print this run:
 *    timing and model choice, not a removal.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-22.
 *
 * Last review: 2.1.353 -> 2.1.354 on 2026-12-21. Findings: two live bugs
 * fixed (5.6 models mispriced; a ghost project). Both versions installed;
 * compiled-binary mode.
 *
 *  - Changelog: one very large entry. Touching our surfaces:
 *    - (b) FIXED: Opus 5.6 and Sonnet 5.6, the new `opus` / `sonnet`
 *      defaults, had no SHIPPED_PRICING row. `claude-opus-5-6` matched
 *      `opus-5`: $5/$25 with $0.50 reads instead of $4/$20 with $0.20, and
 *      labeled "Opus 5". `claude-sonnet-5-6` matched `sonnet-5`: right
 *      $2/$10, but $0.20 reads instead of $0.10, labeled "Sonnet 5". Rates
 *      from the official pricing page; pool tier names agree
 *      (tier_4_20_cache_read_0_20, tier_2_10_cache_read_0_10). The rows are
 *      in the cost-scan signature (cost-history.ts), so the next scan
 *      re-prices; no COST_SCAN_VERSION bump.
 *    - (b) FIXED: files saved from claude.ai connectors go to
 *      `projects/<project>.<hash>/connector-downloads/`, a sibling with no
 *      transcript. listProjects drew it as a missing project
 *      (".../WIN.fa950eb612b70804", on disk since 2026-11-30, so older than
 *      this entry). isProjectDirName (project-paths.ts) skips names with a
 *      dot, which encodeProjectId never emits. The other scanners read only
 *      *.jsonl, so the folder adds nothing there.
 *    - (a) Effort starts at medium on 5.6 and saved levels don't carry over:
 *      `auto` omits --effort and levels come from the catalog; an explicit
 *      pick is still sent.
 *    - (a) Fast mode: the first-party catalog has no supportsFastMode on
 *      Opus 5.6. OmniFex has no fast-mode control; the fast rates only
 *      price `speed: "fast"` rows.
 *    - (a) mcp_tool hooks retry unless `onFailure: "block"`: HooksEditor
 *      edits onFailure.
 *    - (a) `sonnet` errors when CLAUDE_CODE_EXTRA_BODY disables thinking: we
 *      set no extra body. Brain extraction / curation use the aliases and
 *      moved to 5.6 with them.
 *    - (a) "A resumed subagent is usually [was: always] registered in the
 *      background": subagentEvents.ts reads is_backgrounded, assumes nothing.
 *    - Positive, CLI-side: `claude -p` fixes (no reply, exit 1 after the
 *      result, background subagents cut short), cache misses after a restart
 *      in SDK sessions, a skill's `model` sticking after --resume, fast mode
 *      staying on for the turn, NUL bytes / damaged PNGs.
 *    - Inert: Bedrock / Vertex / Foundry / gateway, Windows, VSCode, Desktop,
 *      self-hosted runner, Code Review, TUI-only (Shift+Up/Down, thumbnails,
 *      horizontal scroll, MEMORY.md warning), sandbox.filesystem.ask (no
 *      sandbox editor), SubagentStop revert (we read no hook inputs), /usage
 *      Stats totals (we scrape other lines), sending files to connectors
 *      (not under -p).
 *  - Pool presence: nothing 2.1.353 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.353 -> 0.3.354: requests +0 -0 (64); sdk.d.ts
 *    +214 -9, nearly all new SDK-only functions: copyTranscriptForFork /
 *    copySubagentsForFork, readUsageStats (`/stats` from transcripts; we
 *    keep our own ledger), loadRemoteControlHost + SessionsWatch. Rest is
 *    sandbox rewording. No new host obligation.
 *  - Transcripts by 2.1.354 (2 files): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (144 frames, 16 kinds, $0.02): no Unrecognized frame, no
 *    unhandled CLI -> host request, no new kind or key. 1 of 8
 *    task_progress with a summary.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Script + prompt: the probe now lists catalog models with no price row of
 *  their own (catalogModelsWithoutPriceRow, cli-review-probe.ts); the same
 *  substring trap had already caught Opus 5.5 and Sonnet 5.5. No catalog in
 *  the reply is ANCHOR NOT FOUND. Prompt names it and isProjectDirName.
 *  The probe also deletes the `projects/` folder its scratch cwd leaves
 *  (subagent metadata survives --no-session-persistence).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-21.
 *  Closed: getSupportedAgents now feeds @agent-<name> completion in the
 *  prompt box (session_supported_agents, FilePicker.tsx). Probed on 2.1.354:
 *  a typed `@agent-<name>`, plugin-scoped too, resolves for a stream-json
 *  host (attachment `agent_mention`, then the Agent call).
 *
 * Last review: 2.1.352 -> 2.1.353 on 2026-12-18. Findings: none broken;
 * nothing changed in the app. Both versions installed; compiled-binary
 * mode.
 *
 *  - Changelog: one large entry. Touching our surfaces, all (a) handled
 *    or positive:
 *    - `claude -p` empty result when a reply switched to a fallback model
 *      partway, and `earlier_results` in `-p --output-format json`:
 *      summary-query.ts reads `result.result`; our runs start no
 *      background work, so earlier_results stays empty for us. Fix helps.
 *    - Saying No to one queued tool call no longer tells Claude every
 *      queued call was refused; Stop now ends a Bash still running after
 *      a message interrupted an SDK turn; SubagentStop last_assistant_
 *      message holds the SubagentHandback report: CLI-side fixes, nothing
 *      for us to do (we read no hook inputs).
 *    - Skills from MCP servers GA: they reach the host via
 *      `system/commands_changed` (see the gap below).
 *    - Opus 4.1 retirement warnings: Bedrock/Vertex only; first-party
 *      here. Pricing rows stay (history is priced by them).
 *    - Mods `$.mcp.call({asApp})`: we call no MCP from mods; inert.
 *  - Pool presence: nothing 2.1.352 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.352 -> 0.3.353: requests +0 -0 (64); sdk.d.ts
 *    +56 -54, nearly all sandbox network-rule rewording (allow/ask/deny
 *    with access read|write, `covers` replacing `appliesTo`/`default`).
 *    Real lines: TerminalReason + 'conversation_ended' (OmniFex reads no
 *    terminal_reason); prewarm/park refuses under network.covers
 *    'everything' (SDK-only); MCP `scope` 'sdk' now also names a Remote
 *    Control client's `apps` server; mcp-call describe adds "deny rules
 *    apply to the Artifacts server". `user_message_uuids` already existed
 *    in 0.3.352 (reworded only). No new host obligation.
 *  - Transcripts by 2.1.353 (1 file): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (two runs, $0.05 + $0.03): no Unrecognized frame, no
 *    unhandled CLI -> host request. First run flagged system/
 *    thinking_tokens and assistant.thinking_display/_duration_ms as new:
 *    noise, 2.1.352's probe simply didn't think (2.1.346-2.1.351 probes
 *    all printed them). Second run (widened baseline, below) flagged
 *    system/commands_changed: known kind (jsonlClassifier, hidden row),
 *    first in any probe (2.1.346-2.1.352 never printed it); fired once,
 *    when the claude.ai skills renamed (anthropic-skills:pdf -> pdf). 1 of 8
 *    task_progress with a summary. can_use_tool keys unchanged.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Fixed in the same change: the session's slash-command list was
 *  always empty. claude-cli-engine.ts read `commands` from system/init,
 *  which has only `slash_commands` names; the full list is in the
 *  initialize reply, which was discarded. The engine now keeps that
 *  reply's list and replaces it on each `system/commands_changed`
 *  {commands} (MCP skills, now GA, and renames arrive that way), so
 *  getSupportedCommands (queries.ts) is live and the "/" picker, which
 *  re-reads it on every open, shows them. The same discarded reply was
 *  the only source of `models`, `agents` ({name, description}; init has
 *  bare names) and `account` (init has none), so the runtime's model
 *  catalog write-through and the session-init account check
 *  (runtime.ts, `accountMismatchSink`) had always seen nothing: the
 *  check passed null and never ran. The engine keeps them now and
 *  exposes whenInitialized(); runtime.ts runs both once the reply has
 *  landed, whichever of reply and init comes first.
 *
 *  Script + prompt: the probe's new-kind/new-key baseline now unions
 *  every earlier saved probe (loadProbeBaseline in cli-review-probe.ts),
 *  as the transcript scan's already did; one older probe alone made the
 *  model's run-to-run choices read as new kinds. Prompt text updated.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-18.
 *   - getSupportedAgents (sessions/queries.ts) is live since this pass
 *     ({name, description} from the initialize reply) but has no channel
 *     and no reader. Kept on purpose (Greg, 2026-12-18): decide at the next
 *     upgrade review whether to use it for @agent-<name> completion in the
 *     prompt box, agent descriptions on subagent rows, or loaded-vs-defined
 *     agents in settings.
 *
 * Last review: 2.1.351 -> 2.1.352 on 2026-12-17. Findings: none broken;
 * nothing to change in the app. Both versions installed; compiled-binary
 * mode.
 *
 *  - Changelog: one large entry (~70 lines). Touching our surfaces, all
 *    (a) handled or positive:
 *    - MCP deny/ask rules on one parameter
 *      (`mcp__github__create_pull_request(repo:acme*)`): no rule
 *      validation in the editor; parseRuleString / formatRuleString
 *      (permissionCardLogic.ts) round-trip them, and the card only ever
 *      writes allow rules, which this doesn't cover.
 *    - Startup warning for a `~`-prefixed CLAUDE_CONFIG_DIR: buildClaudeEnv
 *      (util/claude-env.ts) already expands `~` and resolves to absolute.
 *    - `claude -p` result holding only the last part of the answer (or
 *      nothing when it ends in thinking): summary-query.ts reads
 *      `result.result`, so summaries/Brain runs get whole answers now.
 *    - Headless/SDK sessions losing earlier conversation on resume, Esc
 *      after start told Claude "rejected", SDK background subagents not
 *      resuming until the main turn ended, stream-json empty-content
 *      prefill error: CLI fixes that help us; nothing to do.
 *    - Transcripts growing by GB from per-compaction tool-call lists: we
 *      read no such list; inert.
 *  - Pool presence: nothing 2.1.351 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.351 -> 0.3.352: requests +0 -0 (64); sdk.d.ts
 *    +98 -15, nearly all sandbox network rules (allowRead/askWrite/
 *    denyWrite, tlsTerminate, trustGitOverSsh, allowLocalPorts, appliesTo)
 *    and managed `pluginRedirects`: no OmniFex surface. `client_composed`
 *    describe now adds that a `/name` in a composed turn doesn't count as
 *    typed for disable-model-invocation skills; we never set it (prompts
 *    are typed, stamped origin:{kind:"human"}). Remote sidebar read-file
 *    request gains a relative-path fallback over Remote Control; we don't
 *    serve it. fastMode note Vertex -> Google Cloud: first-party only here.
 *  - Transcripts by 2.1.352 (1 file): nothing Unrecognized, 0 new keys,
 *    0 new attachment types.
 *  - Stdout probe (166 frames, 17 kinds, $0.07): no Unrecognized frame,
 *    no unhandled CLI -> host request, no new kind or key.
 *    agentProgressSummaries: 1 of 8 task_progress with a summary.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Script + prompt: nothing stale.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none seen
 *     through 2026-12-17.
 *
 * Last review: 2.1.350 -> 2.1.351 on 2026-12-16. Findings: none broken;
 * nothing to change in the app. Both versions installed; compiled-binary
 * mode.
 *
 *  - Changelog: one entry, "Bug fixes and reliability improvements".
 *  - Pool presence: nothing 2.1.350 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.350 -> 0.3.351: requests +0 -0 (64), sdk.d.ts
 *    +0 -0 lines.
 *  - Transcripts by 2.1.351 (1 file): nothing Unrecognized, no new
 *    attachment type. "New" key assistant.wireIngestContext was noise:
 *    {<tool_use_id>: {cwd}} per tool call, written since at least 2.1.268
 *    (760 files across both accounts); 2.1.350 had one transcript to
 *    compare against. Not read by OmniFex; nothing to take.
 *  - Stdout probe (203 frames, 17 kinds, $0.02): no Unrecognized frame,
 *    no unhandled CLI -> host request, no new kind. "New" key
 *    assistant.tool_use_meta [{id, display_name, server_display_name,
 *    tool_name}] is on assistant frames with an MCP tool_use; in the
 *    2.1.349 and 2.1.350 pools too. First probe whose subagent called an
 *    MCP tool. Stdout-only (not in the JSONL), so main-session rows,
 *    which render from the tail, can't use it; OmniFex keeps deriving
 *    MCP labels from mcp__server__tool. Not taken.
 *    agentProgressSummaries: working. The 0-summary streak since 2.1.347
 *    was the probe: its subagent sat in one 40 s foreground command, and
 *    the CLI writes a summary (~30 s cadence) only while an agent keeps
 *    taking turns. Probe now runs six 8 s node timers as separate calls;
 *    rerun: 1 of 8 task_progress with a summary, at 31.7 s. Each long
 *    foreground Bash in a subagent also gets a local_bash task_started /
 *    task_notification pair and background_tasks_changed frames.
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *  - Rerun 2026-12-17 with the widened baseline: 10 transcript files,
 *    nothing Unrecognized, 0 new keys, 0 new attachment types; probe 163
 *    frames, 17 kinds, $0.035, nothing new, 0 of 2 progress summaries.
 *
 *  Script + prompt: scanTranscripts' baseline widened from the previous
 *  version's records to every earlier version in the scan window (the
 *  wireIngestContext false positive); the prompt says so and warns that
 *  the probe's new-key list has no such baseline.
 *  Probe subagent prompt: six separate foreground timers (above).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none: no
 *     isApiErrorMessage record in either account through 2026-12-17.
 *
 * Last review: 2.1.349 -> 2.1.350 on 2026-12-16. Findings: none broken;
 * nothing to change. Both versions installed; compiled-binary mode.
 *
 *  - Changelog: one entry, "Bug fixes and reliability improvements".
 *  - Pool presence: nothing 2.1.349 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.349 -> 0.3.350: requests +0 -0 (64), sdk.d.ts
 *    +0 -0 lines.
 *  - Transcripts by 2.1.350 (1 file): nothing Unrecognized, no new
 *    top-level key, no new attachment type.
 *  - Stdout probe (127 frames, 17 kinds, $0.02): no Unrecognized frame,
 *    no unhandled CLI -> host request, no new kind, no new key.
 *    agentProgressSummaries: 0 of 2 task_progress with a summary (fifth
 *    run in a row).
 *  - Installed vs OmniFex: hook events, control subtypes, flags, SDK
 *    catalog all clean.
 *
 *  Script + prompt: nothing stale.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. Still none: no
 *     isApiErrorMessage record in either account since 2026-12-15.
 *
 * Last review: 2.1.348 -> 2.1.349 on 2026-12-16. Findings: one live bug
 * fixed (call-started drew as Unrecognized). Both versions installed;
 * compiled-binary mode.
 *
 *  - Pool presence: nothing 2.1.348 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - Transcripts by 2.1.349: one new record, `call-started`
 *    {sessionId, timestamp, toolUseId, name, input, promptUuid,
 *    lastRowUuid}, one per tool call before it runs (backs the changelog's
 *    "resumed session ran a command again after a crash: Claude is now
 *    told it may have run already"). Not in 2.1.348's pool. Drew an orange
 *    Unrecognized card per tool call; now in CLI_SIDECHANNEL_RECORD_TYPES.
 *  - SDK typings 0.3.348 -> 0.3.349: requests 62 -> 64.
 *    - ask_remote_control {mcp_server_name, message, mode, url?,
 *      requested_schema?, elicitation_request_id}: host -> CLI, puts an
 *      SDK host's MCP elicitation in front of the Remote Control user.
 *      Catalog: declined (we answer elicitations ourselves).
 *    - report_under_notice: untyped. Catalog: declined.
 *    - crossSessionInbound: unset in an SDK session with CLAUDE_CONFIG_DIR
 *      and no user settings refuses peers from other config dirs. We pass
 *      --setting-sources user,project,local, so mode parity still applies.
 *      Inert.
 *    - managedSettingsOverride / Options.managedSettings, closeNow(),
 *      abort-signal grace notes, startup() timeout: SDK-only. Inert.
 *    - promptSuggestions capped on unattended turns (first 8, then 16th,
 *      32nd...): we don't enable promptSuggestions. Inert.
 *    - list_permission_rules liveReply / permission_rules_live_reply_v1:
 *      we don't send list_permission_rules. Inert.
 *    - blockReadsExemptPaths + autoMode soft_deny: classifier may now
 *      decide shell commands blockReadsOutsideWorkingDirectories asks
 *      about. We set neither. Inert.
 *    - MCP Apps `_meta` from resources/list: we draw no MCP Apps UI. Inert.
 *  - Stdout probe (177 frames, 17 kinds, $0.02): no Unrecognized frame,
 *    no unhandled CLI -> host request, no new kind. New key
 *    task_started.wakes_on_message (with accepts_messages, peer-message
 *    agents; the SDK bridge strips both). Nothing reads either. Inert.
 *    agentProgressSummaries: 0 of 2 task_progress with a summary (fourth
 *    run in a row).
 *
 *  Changelog coverage: 2.1.349 (~85 entries, ~20 [VSCode]/web/runner).
 *  - Changelog, checked (in our favor, no change):
 *    - Resume after a crash mid-reply: Claude told a call may have run
 *      (the call-started record above). Helps our --resume after a
 *      daemon restart.
 *    - MCP / connector sign-in prompt during a tool call: arrives as a
 *      url-mode elicitation, which the engine already parses
 *      (claude-cli-engine.ts, mode 'url'). Not seen live.
 *    - context:fork skills returning "Skill execution completed" in SDK
 *      sessions: fixed upstream.
 *    - Bash >10k chars with quoted heredoc hitting deny/ask rules
 *      (2.1.347 regression): fewer spurious cards.
 *    - Background command 2 h limit / low-memory stop: Claude can resume.
 *    - Lid-closed MacBook resending a long request at each wake: fixed;
 *      was silent spend.
 *    - Ctrl+C stopping background agents for good; subagents unable to
 *      stop their own background agents: fixed upstream.
 *  - Changelog, watch (self-announcing): git status/diff/log now ask
 *    first outside auto mode in an untrusted folder; shows as cards via
 *    buildDefaultRule. Sandbox network prompt now fails the command and
 *    asks after the turn (TUI keys); we run no sandbox.
 *  - Changelog, inert: MCP event subscription (opt-in beta), Claude
 *    Platform plugin (interactive terminal only), CLAUDE_CODE_WEB_SEARCH_MODEL
 *    (not taken), Bedrock/Vertex deniedModels, sandbox $PWD / startup files
 *    / paths with spaces / variable-setting commands, unicode escapes,
 *    idle compaction, @-mention overwrite, forkSession long message,
 *    screen redraws, rewind menu, multi-line paste, IDE selection/queue,
 *    pasted email, subagent compaction + /login window, parallel fetch,
 *    cloud restarts, additionalDirectories skills, --fork-session /goal,
 *    malformed MCP tool (non-1P), MCP scope, .mcpb args, plugin
 *    test/validate, Monitor sandbox, PreToolUse defer (we defer nothing),
 *    -p --resume deferred call, /web-setup, scheduled tasks, Team seat
 *    message, /code-review flags, respawn hint, OTel (all), rm dialog,
 *    Linux (all), RC slash commands while working (our RC prompts go
 *    through the JSONL tail), auto mode subagent asks, subagent limit
 *    20 -> 64, long sleep backgrounding, PostToolUse output with sleep,
 *    enabledPlugins loading/downloads, prompt suggestions, /design-*,
 *    Windows (all), self-hosted runner (all), [VSCode] (all), web (all).
 *
 *  Script + prompt: nothing stale. The transcript check caught
 *  call-started, as designed.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab. No at-limit session
 *     yet.
 *
 * Last review: 2.1.347 -> 2.1.348 on 2026-12-15. Findings: none broken;
 * nothing to change. Both versions installed; compiled-binary mode.
 *
 *  - Pool presence: nothing 2.1.347 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.347 -> 0.3.348: requests 62, no change; HOOK_EVENTS
 *    no change. Real lines:
 *    - api_retry gains `usage_limit {rate_limit_type?, resets_at}`: a
 *      retry may wait up to six hours for a usage-limit reset. api_retry
 *      is `sdk opt-in` (UNDRAWN_SYSTEM_SUBTYPES), never on our stdout, so
 *      nothing draws or breaks. A main session waiting on it would show
 *      only a running spinner. Open (watch), see below.
 *    - UserPromptSubmit hook input gains `attachments[]` ({type, media_type?,
 *      file_path?}). HooksEditor edits config, not inputs. Inert.
 *    - Capability `rewind_replaces_restart_v2` (rewind also ends background
 *      commands the cut started). We send no rewind_conversation. Inert.
 *    - workingDirectoriesAsGiven: trailing white space now trimmed rather
 *      than the entry ignored. We send neither it nor blockReadsExemptPaths.
 *      Inert.
 *    - canUseTool note: a tool standing in for Bash is checked as Bash in
 *      auto mode; PermissionRequest hooks can't change the mode. Our
 *      decider answers can_use_tool, sets no mode from hooks. Inert.
 *    - settingSources warning ('project'/'local' run hooks unasked): SDK
 *      option; we spawn the binary directly. Inert.
 *  - Transcripts by 2.1.348 (1 file): nothing Unrecognized; no new
 *    top-level key or attachment type. Coverage all clean.
 *  - Stdout probe (170 frames, 17 kinds, $0.02): no Unrecognized frame,
 *    no unhandled CLI -> host request, no new kind or key vs 2.1.347.
 *    - The handback agent's task_notification carried `handback` +
 *      `handback_report` again (stdout fix 3 has its input); the shell
 *      task's carried `owned_by_subagent`. No waiting note this run.
 *    - agentProgressSummaries: 0 of 2 task_progress frames had a summary
 *      (third run in a row with none; 2.1.346 printed one).
 *
 *  Changelog coverage: 2.1.348 (~95 entries, ~25 [VSCode]/web/runner/Tag).
 *  - Changelog, checked (in our favor, no change):
 *    - Session rename / auto title reverting: we send rename_session
 *      (queries.ts) and read custom-title / ai-title. Fixed upstream.
 *    - Messages typed during /compact or `!` sent as separate turns: our
 *      queued prompts behave better. Fixed upstream.
 *    - Stopped background command/agent/MCP call restarting on reopen:
 *      helps our --resume after a daemon restart.
 *    - "Waiting indefinitely" for a background subagent: fixed upstream;
 *      relevant to the waiting / handback open item.
 *    - -p and dontAsk: programs allowed but not via xargs now run
 *      directly; fewer stalls in our -p runs.
 *    - -p stops before a Claude plan continues on a Console API key;
 *      `--allow-account-switch` / `--fork-session` to go on. Same family
 *      as the 2.1.341 cross-account open item; our -p runs pass neither.
 *    - -p: `!` lines in skills with piped args left for Claude. Our -p
 *      runs (summary-query.ts) invoke no skills. Inert.
 *    - MEMORY.md no longer presented as must-follow instructions:
 *      behavioral, no host code. Put strict rules in CLAUDE.md.
 *    - CLAUDE_CODE_RESTORE_CONFIG_FROM_BACKUP (new, pool has it): -p could
 *      self-heal a damaged ~/.claude.json. Not taken.
 *  - Changelog, inert: fullscreen keys/mouse, screen reader (all),
 *    Windows (all), managed-hook stderr warning, rm-home check, HTTP MCP
 *    tool loss, gateway 403 beta/400 retries/thinking, usage-limit
 *    message repeat, auto-memory secrets, auto mode plan steps /
 *    package.json / Bash removals, slow commit backgrounding, compaction
 *    file backups, cloud/RC rewinds, notebook overwrite, gh sign-out,
 *    scrollback tables, undo/↑/stash, image paste space, marketplace
 *    trash, plugin auto-update/git-subdir, ~/.claude agents reload,
 *    "No transcript found for agent ID", workflows parallel(), /cd
 *    CLAUDE.md, Bash cwd from .bash_profile, sandbox symlinks, PID reuse
 *    on stop, connector tools, MCP forms, Foundry, Bedrock profile id,
 *    OTel (gRPC, plugin names), Read UTF-16, /code-review, /permissions
 *    write failure, claude purge worktrees, Chrome on macOS 27, Fedora
 *    gettext, Linux pkill/.claude.json, `claude remote-control` CLI fixes
 *    (we drive the control request, not the command), contrast, auto
 *    mode prompt, plugin skill startup, RC branch status, container
 *    sign-out, git-filter diffs, Artifact 23 MiB, mods ui.offer
 *    (post-compact mod has no ui.offer), self-hosted runner (all),
 *    [VSCode] (all), web (all), [Remote Control] phone unread, Claude Tag.
 *
 *  Script + prompt: nothing stale; no pointer led nowhere.
 *
 *  Open items pruned 2026-12-15 by the rule now in step 8 of the review
 *  prompt: an item stays only if it would fail silently. Dropped as
 *  self-announcing or already reported by the script every run: the
 *  waiting/handback fixes, agentProgressSummaries (the probe counts
 *  them), non_blocking can_use_tool, cross-account stop in -p,
 *  unprobed stdout frames (a standing limit of the probe, not an item),
 *  lockedEffortLevel / maxEffortLevel, the Team/Enterprise login-expiry
 *  stop, the auto_mode_unchecked card, 403 vs authentication_failed.
 *  Closed after checking: claude.ai plugins in our -p runs. Per-run
 *  context tokens from session_cost_daily (internal_kind), Dec 5-13 vs
 *  Dec 14-15 (2.1.347 installed Dec 14 16:28): brain-index ~35-49k vs
 *  ~35-38k, brain-curation ~7.6-13.7k vs ~11.7-12.5k, summarization flat.
 *  No rise, so the plugins add no cost.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - api_retry usage-limit wait (2.1.348 doc): up to 6 h retrying with
 *     no frame we read, so an at-limit session shows only a spinner.
 *     Check the first real at-limit session's tab.
 *
 * Last review: 2.1.346 -> 2.1.347 on 2026-12-14. Findings: one live bug
 * fixed (keep_alive card); two pre-existing subagent-row bugs found and
 * fixed. Both versions installed; compiled-binary mode.
 *
 *  - Pool presence: nothing 2.1.346 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.346 -> 0.3.347: requests 62, no change; HOOK_EVENTS
 *    no change. Real lines:
 *    - get_task_output reply gains `task_id` ("drop a reply whose task_id
 *      differs: another client shares the request_id"). We send it
 *      (session_get_task_output); our request_ids are our own UUIDs.
 *      Not taken; take it if Remote Control replies ever cross.
 *    - rewind_files `skippedForFailedBackup`: we send no rewind. Inert.
 *    - credential-end describe: now the Enterprise Admin Console
 *      sign-in's end when earlier. login-expiry.ts reads auth status
 *      `loginExpiresAt`, which the changelog says carries it. (a).
 *    - stdout "every message must end with a newline": SDK-side. Inert.
 *    - inferenceIdpOidc managed setting; feedbackDrafts deprecated;
 *      updatedToolOutput classifier note ("send what a person typed as
 *      origin {kind:'human'}" — we already stamp it). Inert.
 *    - Noise: Windows registry-policy fingerprint docs removed, plan
 *      footer wording, plugin-entry wording.
 *  - Transcripts by 2.1.347 (1 file): nothing Unrecognized; no new
 *    top-level key or attachment type. Coverage all clean.
 *  - Stdout probe (two runs, ~$0.10): run 1 printed `keep_alive` and
 *    the subagent waiting path; run 2 (new prompt) neither.
 *    1. BUG, FIXED: `{type:"keep_alive"}` (an idle heartbeat while a
 *       subagent waited on a background shell) classified `unknown` and
 *       drew an orange Unrecognized card in a live tab.
 *       stream-forward.ts now drops it (CONTENTLESS_STREAM_TYPES);
 *       baselined in UNDRAWN_STREAM_TYPES. The string was in 2.1.346's
 *       pool too: first printed, not new.
 *    2. BUG, FIXED (pre-existing, both fields in 2.1.346's pool): a
 *       subagent that backgrounds its own work hands back early.
 *       task_updated {completed} + task_notification {status:"completed",
 *       summary:"This agent has not reported yet…",
 *       summary_ends_in_waiting_note:true}, background_tasks_changed
 *       `waiting_task_ids`, then task_started again for the SAME task_id
 *       with a new run_id. subagentEvents.ts skips only
 *       `waiting_on_agents`, so the row read completed with that note
 *       and ignored the rerun's progress (isTerminal). The 2.1.333
 *       waiting_on_agents fix was blind too: its skip left the row closed
 *       by the task_updated before it. Both flags now emit AgentResumed
 *       (reopens the row); a transcript carrier with the flag on the row
 *       or its attachment closes nothing. Logged (c) at 2.1.33x, then
 *       dropped from OPEN ITEMS.
 *    3. BUG, FIXED (pre-existing since SubagentHandback): a
 *       handback agent's closing summary is boilerplate ("This agent's
 *       report was delivered to you as a message…"); the report is in
 *       `handback_report.text`, which nothing reads.
 *       BackgroundWorkRows.tsx showed the boilerplate as the result; the
 *       stdout notice now takes `handback_report.text`. A reloaded tab
 *       still closes from the transcript's XML, whose report location is
 *       unverified (no real handback on disk yet).
 *    - agentProgressSummaries: 0 summaries in both runs (0/7, 0/2). In
 *      2.1.346 the one summary came at ~30 s after 6 tool uses; run 2's
 *      subagent made 1 tool use and sat in a 40 s foreground command.
 *      Likely the summarizer skips an agent with nothing new. Inconclusive.
 *    - New keys: background_tasks_changed.waiting_task_ids,
 *      task_notification.summary_ends_in_waiting_note (see 2).
 *
 *  Changelog coverage: 2.1.347 (~100 entries, ~30 [VSCode]/web/runner).
 *  - Changelog, checked:
 *    - BREAKING CLAUDE_CONFIG_DIR: ~/.claude instructions stop loading
 *      when it is set. Every OmniFex spawn sets it; claude.ts reads
 *      CLAUDE.md from the account's configDir, never ~/.claude. In our
 *      favor (no cross-account leak).
 *    - BREAKING Agent SDK apps: read-only Bash with shell syntax ($,
 *      brackets) now needs the host's permission; `xargs` no longer
 *      covered by Bash(cmd *). Expect more can_use_tool asks. The card
 *      takes them; buildDefaultRule invents no Bash rule. (a).
 *    - /compact no longer tells Claude to carry on and ask nothing: the
 *      post-compact mod (~/Repos/claude-skills/mods) now sole directive. Inert.
 *    - Mods keep routine load/reload lines out of the transcript: fewer
 *      ui_log rows (MOD_LINE_SUBTYPES). In our favor.
 *    - $N is one digit in skills/commands: OmniFex substitutes none
 *      (slash-commands.ts passes text through). Inert.
 *    - 403 from firewall/proxy/policy no longer says /login: our expiry
 *      detection keys on `error === 'authentication_failed'`. Watch.
 *    - Enterprise Admin Console sign-in 7-day warning: login-expiry.ts
 *      via auth status. (a).
 *    - claude.ai plugins now load in short `claude -p` runs: our
 *      summary/Brain -p runs may load them. Watch internal spend.
 *    - Remote Control: Stop before start now honored; RC sessions no
 *      longer idle while an auto-mode prompt waits; `/remote-control
 *      <message>` is a TUI slash. Our remote_control request unchanged.
 *    - Auto-mode "allow the blocked action" prompt and cross-account
 *      continue prompt: TUI/VS Code; no new control request, pool strings
 *      unchanged. Open items below still stand.
 *  - Changelog, inert: /eval-builder, rm-home check, /desktop, IdP OIDC,
 *    cloud MCP skills, MCP tasks, OTel, Artifact search, marketplace/
 *    logout warnings, auto mode user intent, WebFetch via subagent, MCP
 *    reauth/tool lists, channels, --continue in worktree, /rewind,
 *    memory overwrites, notebooks, subagent stop/report-file/images,
 *    enabledPlugins, sideload flags, SessionStart CLAUDE_ENV_FILE,
 *    hooks watchPaths, fullscreen, gateway effort/LiteLLM, ultrareview
 *    Esc, /cost advisor, auto-update line, -p plan mode, claude purge,
 *    git hooksPath, tmux teammates, @ paths, narrow windows, screen
 *    reader, /design-sync, inodes, certs, TLS CA, sandbox network
 *    drives, seccomp, plan mode asks more, /code-review labels, gateway
 *    400 retry/betas/timeouts, file modes, Bazel PATH, gateway headers,
 *    Windows (all), self-hosted runner (all), [VSCode] (all), web (all).
 *
 *  Script + prompt: keep_alive baselined; the probe's subagent prompt
 *  ran `sleep 40 && echo`, which the CLI refuses in the foreground, so
 *  the subagent backgrounded it (2.1.346 too). It now runs a 40 s node
 *  timer in the foreground. The prompt's subagent bullet now says to
 *  read every task_notification key (gaps 2 and 3 were in 2.1.346's
 *  frames and nobody read them).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Waiting / handback fixes (2, 3) built from one probe: check the
 *     first real occurrence, and where a reloaded tab finds the report.
 *   - agentProgressSummaries: 0 seen on 2.1.347; confirm on a busy
 *     subagent in a real session.
 *   - non_blocking can_use_tool (2.1.345): unread; no real one seen.
 *   - Cross-account stop in -p (2.1.341, rolling out): no detection or
 *     --allow-account-switch offer yet; first real occurrence.
 *   - Stdout-only frames: probe covers a plain turn, a tool ask, a
 *     subagent. Peer messages, workflows, auto-mode asks, elicitation and
 *     mods' ui_* frames stay unprobed.
 *   - lockedEffortLevel / maxEffortLevel: per-model caps and project
 *     settings not read.
 *   - Team/Enterprise login-expiry stop (2.1.340): first real occurrence.
 *   - auto_mode_unchecked card (built blind): first real one.
 *   - 403 / blocked-IP refusal vs authentication_failed: watch.
 *   - claude.ai plugins in our -p runs (2.1.347): watch internal spend.
 *
 * Last review: 2.1.345 -> 2.1.346 on 2026-12-11. Findings: none broken;
 * nothing taken. Both versions installed; compiled-binary mode.
 *
 *  - Pool presence: nothing 2.1.345 had is missing. /usage anchors
 *    unchanged (Current session 1, Current week 2, What's contributing
 *    to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.345 -> 0.3.346: requests 62, no change; HOOK_EVENTS
 *    no change. Real lines:
 *    - streamInput(): a control message in a `prompt` stream ends the
 *      query with a TypeError. SDK-side guard; we write control_request
 *      to the CLI's stdin ourselves (claude-cli-engine.ts). Inert.
 *    - sandbox.allowNewRepositories (macOS): settings key; we don't
 *      write sandbox settings. Inert.
 *    - Noise: credentials.files deny wording.
 *  - Transcripts by 2.1.346 (1 file, this session): nothing draws
 *    Unrecognized; no new top-level key or attachment type. Coverage:
 *    HOOK_EVENTS, control subtypes, flags, baselines all present.
 *  - Stdout probe (new this review, `--probe`, scripts/cli-review-probe.ts;
 *    Haiku, Personal account, ~$0.02): 196 frames, 18 kinds: assistant,
 *    user, stream_event, rate_limit_event, tool_progress, result/success,
 *    control_request/can_use_tool, control_response, system/{init, status,
 *    hook_started, hook_response, thinking_tokens, background_tasks_changed,
 *    task_started, task_progress, task_updated, task_notification}. None
 *    draws Unrecognized; no CLI -> host request the engine would fail.
 *    can_use_tool carries display_name, decision_reason_type,
 *    decision_reason_rule_source, server_policy_ask_only. agentProgress-
 *    Summaries still works: 1 of 8 task_progress frames had a `summary`,
 *    at ~30 s, as before. Subagents call SubagentHandback (present since
 *    2.1.345 or earlier). Saved as the baseline the 2.1.347 probe diffs
 *    against (<userData>/cli-review-probes/2.1.346.json).
 *
 *  Changelog coverage: 2.1.346 (~75 entries, ~16 [VSCode]/runner/RC).
 *  - Changelog, checked:
 *    - No longer says "/login" when the API refuses for another reason
 *      (blocked IP): our expiry detection keys on the record's
 *      `error === 'authentication_failed'` (sessionDerivedState.ts), not
 *      the text. In our favor; watch that a blocked-IP refusal does not
 *      carry that error.
 *    - `claude -p` text/json exits 1 when a skill/command can't build
 *      its prompt: summary-query.ts sends plain prompts. Inert.
 *    - Esc on /compact or `!` no longer drops the next message: upstream
 *      fix near the compact-ordering strand; in our favor.
 *    - `plugin validate` bin/ files now a note: mods.ts runs
 *      `validate --json` without --strict. Inert.
 *    - `claude mcp get` redacts secrets / `plugin uninstall` warning:
 *      we call neither (mcp.ts reads config files). Inert.
 *    - Background MCP results > 50k chars go to a file: brain_search
 *      is foreground and small. Inert.
 *    - MCP tools without listChanged refreshed: brain MCP's tool list
 *      is static. Inert.
 *    - Org effort cap now applies when effort is auto: we omit --effort
 *      for auto; cap now enforced CLI-side. In our favor.
 *    - >10 min Bash timeouts in -p/SDK, subagents ending after Monitor,
 *      edits undone after partial mention: upstream fixes, our favor.
 *  - Changelog, inert: sandbox (allowNewRepositories, read-only own
 *    program, bwrap/socat, sysctl, ssh symlinks, Linux hidden writes),
 *    OTel (system prompts, error.type, tool names), cc_entrypoint,
 *    /rewind summarize, large CLAUDE.md prompt-too-long, claude agents
 *    worktree/duplicates, cloud Stop/loop, VS Code diff, @ list, Grep
 *    CRLF, notebooks, / menu builtin vs skill, /plan /goal twice,
 *    AGENTS.md after /cd, context:fork maxTurns, gateway model names,
 *    Ultracode after compact, /code-review shallow, plugin eval key,
 *    gateway token billed request, /desktop, /btw fork, cp/sed prompts,
 *    claude purge, fullscreen copy, MCP form cursor, mods' floating
 *    boxes (TUI), Vertex web search, Bedrock eager_input_streaming,
 *    Bitbucket, marketplace error, macOS keychain, npm 12, cloud
 *    network, rg skipping Containers, PowerShell, auto mode on hook
 *    scripts, GovCloud, Windows (all), self-hosted runner (all),
 *    Remote Control (all), [VSCode] (all).
 *
 *  Script + prompt: added the stdout probe (`--probe`): the compiled
 *  binary lists no frame types and stdout-only frames never reach a
 *  transcript, so nothing saw them. The prompt's step 3 now runs it.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - non_blocking can_use_tool (2.1.345): unread; card holds in-flight
 *     until answered. No real one seen yet.
 *   - Cross-account stop in -p (2.1.341, rolling out): no detection or
 *     --allow-account-switch offer yet; first real occurrence.
 *   - Stdout-only frames: the probe covers a plain turn, a tool ask and a
 *     subagent. Peer messages, workflows, auto-mode asks, elicitation and
 *     mods' ui_* frames stay unprobed.
 *   - lockedEffortLevel / maxEffortLevel: per-model caps and project
 *     settings not read.
 *   - Team/Enterprise login-expiry stop (2.1.340): first real occurrence.
 *   - auto_mode_unchecked card (built blind): first real one.
 *   - Blocked-IP refusal vs authentication_failed (2.1.346): watch.
 *
 * Last review: 2.1.341 -> 2.1.345 on 2026-12-10. Findings: none broken;
 * nothing taken. 2.1.342-2.1.344 have no changelog entry (unreleased or
 * folded into 2.1.345); only 2.1.341 and 2.1.345 are installed.
 *
 *  - Pool presence: no 2.1.341 set missing. /usage anchors unchanged
 *    (Current session 1, Current week 2, What's contributing to your
 *    usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.341 -> 0.3.345: requests 62, no change; HOOK_EVENTS
 *    no change. Real lines:
 *    - can_use_tool `non_blocking?: true` ("Claude doesn't wait for the
 *      answer, as for a call that auto mode blocked in a turn that has
 *      ended. A host can leave its message box in place"). We declare
 *      askWhenAutoModeCannotCheck, so it can reach us. Composer already
 *      stays beside the card (AgentSession.tsx); the field is not read.
 *      Side effect: such a card counts as in-flight (SessionSummary,
 *      updater gate) until answered. (a) mostly; watch first real one.
 *    - SDKPermissionDenial.auto_mode_unchecked gains 'nobody_to_ask'.
 *      We never read permission_denials' values (types only). Inert.
 *      can_use_tool's own `auto_mode_unchecked?: true` unchanged;
 *      permissions.ts `=== true` check still right.
 *    - TerminalReason + 'five_hour_line_reached': terminal_reason not
 *      read. Inert.
 *    - settingsDelivery 'argv' | 'initialize' (+ initialize `settings`,
 *      reply `settings_applied`, --initialize-fields=settings): SDK-side
 *      option; we pass no --settings. Inert.
 *    - write-settings `source` + 'projectConfig': we don't send it. Inert.
 *    - Hook input `model` / `context_window.context_window_size`: hooks
 *      are user scripts; HooksEditor unaffected. Inert.
 *    - Noise: sandbox docs (allowManagedExcludedCommandsOnly, credentials,
 *      denyRead wildcards, autoAllowBashIfSandboxed "approves nothing in
 *      auto mode"), webFetchAllowRulesSkipAsk, readRegistryPolicy, shell
 *      wording, plan-mode workflow wording, task-output tail, header
 *      helper, setPermissionMode()/applyFlagSettings() SDK wait wording.
 *  - Transcripts by 2.1.345 (1 file, this session): nothing draws
 *    Unrecognized; no new top-level key or attachment type. Coverage:
 *    HOOK_EVENTS, control subtypes, flags, baselines all present.
 *
 *  Changelog coverage: 2.1.345 (~105 entries, ~40 [VSCode]/web/RC/runner).
 *  - Changelog, checked:
 *    - Cryptanalysis auto-switch Fable 5.2 -> 5.1, Opus 5.5 -> Opus 5:
 *      SHIPPED_PRICING has fable-5-1 and opus-5 rows (pricing.ts). (a)
 *    - After an AskUserQuestion answer, sibling actions planned in that
 *      reply no longer run: a queued sibling ask would be cancelled
 *      (control_cancel_request handled, claude-cli-engine.ts) or never
 *      sent. Sibling tool_results' wording unseen; watch.
 *    - /release-notes -> /changelog: nothing hardcoded; the menu comes
 *      from init. Inert.
 *    - `claude login`/`logout` redirect: we sign in via control request
 *      (auth/claude-auth.ts), not the command. Inert.
 *    - Fast-mode credits notice at startup / in /fast: TUI; no new
 *      record in transcript. Inert.
 *    - async hook exit 2 message to Claude, background hook failures
 *      shown: no new record type seen; watch for an attachment.
 *    - Unrelated program ended when stopping a local MCP server: fix in
 *      our favor (brain MCP). Session titles name the goal: ai-title
 *      unchanged shape. Images removed without notice, stuck "Prompt is
 *      too long", MCP retry/sleep: upstream fixes, in our favor.
 *    - Auto mode ignores approvals from skill/command/agent hooks;
 *      sandboxed Bash no longer auto-approved in auto mode: CLI-side;
 *      may raise more asks to our decider. No change.
 *  - Changelog, inert: workflows resume, Shift-click, Workforce Identity /
 *    Entra sign-in, webFetchAllowRulesSkipAsk, managed sandbox settings,
 *    OTel, Bedrock/Vertex/Foundry /model, npm on Node 18/20, plugin
 *    marketplace fixes, Bitbucket, gateway model IDs, rewind, $CLAUDE_
 *    PROJECT_DIR after /cd, rules symlink, worktree Bash, parallel git
 *    status, scheduled-task subagents, worktree locks, background agents
 *    after rewind, Send now, /stop in agents, long background stalls,
 *    /code-review, "Unknown skill", PowerShell auto mode, auto-memory off,
 *    claude purge, memory on large edits, narrow windows, fullscreen
 *    copy, macOS home-folder prompt, Linux sandbox/env scrub, /voice,
 *    opusplan picker, OTel sleep, cloud/RC fixes, startup speed, screen
 *    reader, subagent status lines via proxy, plan-mode agent choice,
 *    auto-memory go-ahead, /model older versions, MDM cleanupPeriodDays,
 *    computer use 24h apps, sandbox-runtime on PATH, breaking managed
 *    sandbox, Desktop admin, Windows (all), self-hosted runner (all),
 *    all [VSCode] / [web] / [Remote Control] / [Claude Tag].
 *
 *  Script + prompt: no change needed; compiled-binary mode read clean.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - non_blocking can_use_tool (2.1.345): unread; card holds in-flight
 *     until answered. Check the first real one.
 *   - Cross-account stop in -p (2.1.341, rolling out): no detection or
 *     --allow-account-switch offer yet; first real occurrence.
 *   - Compiled binaries: stdout-only frames still uncovered; a scratch
 *     stream-json probe is the remaining check.
 *   - lockedEffortLevel / maxEffortLevel: per-model caps and project
 *     settings not read.
 *   - Team/Enterprise login-expiry stop (2.1.340): first real occurrence.
 *   - auto_mode_unchecked card (built blind): first real one.
 *
 * Last review: 2.1.340 -> 2.1.341 on 2026-12-09. Findings: none broken;
 * catalog gained get_spend_tags / set_spend_tags (declined).
 *
 *  - Pool presence: no 2.1.340 set missing. /usage anchors unchanged
 *    (Current session 1, Current week 2, What's contributing to your
 *    usage 1, Estimated cost: 1). usage-runner READY/TRUST/Esc markers
 *    are lowercase already; "Chrome extension detected", "fullscreen
 *    renderer", "? for shortcuts" counts identical to 2.1.339/340, so
 *    the lower-cased key hints don't touch the scraper.
 *  - SDK typings 0.3.340 -> 0.3.341: requests 60 -> 62, +get_spend_tags
 *    {search?, keys?} / set_spend_tags {spend_tags} (sdk.mjs only, no
 *    types; 11 hits in the pool). Declined in cli-control-catalog.ts.
 *    HOOK_EVENTS no change. Doc lines: PermissionResult.updatedInput now
 *    documented ("leave it out to run the input as sent; an empty object
 *    doesn't remove the arguments"): permissions.ts sends the original
 *    toolInput, or `?? {}`, both harmless. Handled (a). Rest noise:
 *    customHeadersHelper, sandbox.credentials.preset, marketplace
 *    path-matching, cancel_async_message drops a retried scheduled run's
 *    notification, interrupt describe, mcp not-for-model (count_tokens
 *    dropped), dialog timeout wording, precompact default false on
 *    Enterprise.
 *  - Transcripts by 2.1.341 (1 file: this session): nothing draws
 *    Unrecognized; no new top-level key or attachment type. Coverage:
 *    HOOK_EVENTS, control subtypes we send, flags we pass, baselines all
 *    present.
 *
 *  Changelog coverage: 2.1.341 (~85 entries, ~25 [VSCode]/web/RC/runner).
 *  - Changelog, checked:
 *    - `claude -p` stops before continuing another account's or API
 *      key's session (rolling out); `--allow-account-switch` (new flag,
 *      1 hit in the pool) or CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG=1.
 *      Pool text: "Nothing was sent: this session can't continue on
 *      your current sign-in ... To continue on the current sign-in, add
 *      --allow-account-switch (same session)". OmniFex sessions are
 *      sdk-cli print mode and `--resume` (claude-cli-engine.ts
 *      buildArgs) under the owning config dir, so only a config dir
 *      whose sign-in changed (other org/identity) or a re-routed project
 *      hits it. Then the tab sends nothing and shows only that text.
 *      (c) not taken: detect the text and offer "Continue on this
 *      sign-in" = restart with --allow-account-switch. Escalates the
 *      2.1.339 open item.
 *    - defaultMode:"default" no longer starts sessions in auto: we pass
 *      --permission-mode explicitly. Inert.
 *    - auto mode's billed-safety-check notice now waits for an answer:
 *      TUI notice; our auto_mode_unchecked card is on the permission
 *      path. Watch the first real one (open item).
 *    - Resumed `claude -p` missing earlier messages, refusing edits to
 *      unchanged files; -p /compact failure printed a blank line (now
 *      the error); /model + /fast misreporting fast mode; images
 *      dropped; compaction with many images; memory growth editing
 *      large files: all fixed upstream, in our favor.
 *    - Compaction writes the summary directly, no draft: compact
 *      records unchanged in this session's transcript; uuid dedupe
 *      (post-compact duplicate block) unaffected.
 *    - CLI undoing another program's settings.json edit / deleting
 *      mistyped rules before warning: in favor of OmniFex's rule writes.
 *  - Changelog, inert: customHeadersHelper, telemetry-off plugin sync,
 *    remote MCP re-sign-in, scheduled/background sessions, claude agents,
 *    "Always allow" after plan accept in desktop/IDE, worktree after
 *    rewind (desktop), pkill in desktop, doctor/update hangs, freezes,
 *    Xcode/Gradle piped failures, MDM/managed prefs, Vertex/Bedrock,
 *    teleport, /code-review REVIEW.md, cloud sessions, Chrome, attach,
 *    dictation keys, fullscreen, long lists/Hindi, plugin load speed,
 *    agents view, plan-approval typing, sandbox credentials (all),
 *    IS_DEMO trust, untrusted submodule worktrees, auto-mode "stop only
 *    programs it started", org-limited connectors ask, MCP
 *    --callback-port, "You should know", lower-case key hints (see pool
 *    note), Gateway, Windows (all), self-hosted runner (all), all
 *    [VSCode] / [web] / [Remote Control] / [Claude Tag] / [Code Review].
 *
 *  Script + prompt: no change needed; compiled-binary mode read clean.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Cross-account stop in -p (2.1.341, rolling out): no detection or
 *     --allow-account-switch offer yet; first real occurrence.
 *   - Compiled binaries: stdout-only frames still uncovered; a scratch
 *     stream-json probe is the remaining check.
 *   - lockedEffortLevel / maxEffortLevel: per-model caps and project
 *     settings not read.
 *   - Team/Enterprise login-expiry stop (2.1.340): first real occurrence.
 *   - auto_mode_unchecked card (built blind): first real one.
 *
 * Last review: 2.1.339 -> 2.1.340 on 2026-12-08. Findings: none broken,
 * no code changes. Clean pass.
 *
 *  - Pool presence: every 2.1.339 set still present (script lists no
 *    removals). /usage anchors unchanged (Current session 1, Current
 *    week 2, What's contributing to your usage 1, Estimated cost: 1).
 *  - SDK typings 0.3.339 -> 0.3.340: +2 lines, both `lockedEffortLevel?:
 *    'low'|'medium'|'high'|'xhigh'` (managed setting). Requests 60, no
 *    change; HOOK_EVENTS no change.
 *  - lockedEffortLevel (latent gap, same shape as maxEffortLevel, see
 *    the 2.1.267 block): "applies instead of /effort, --effort,
 *    CLAUDE_CODE_EFFORT_LEVEL, effortLevel, and the effort of skills and
 *    agents". When set, OmniFex's effort picker would show a level the
 *    CLI is not running; apply_flag_settings replies a bare ok. Unset in
 *    every settings file on this machine (both accounts, repo .claude/;
 *    no /Library/Application Support/ClaudeCode). The Work org pushes
 *    remote settings (`<configDir>/remote-settings.json`, the CLI's
 *    cached copy): `attribution` only. TAKEN 2026-12-08 anyway:
 *    effort-policy.ts reads lockedEffortLevel (managed file + remote
 *    settings) and the lowest top-level maxEffortLevel (those + user
 *    settings); the picker shows the level that runs and disables what
 *    the CLI would override. Not read: modelSettings.<model>.
 *    maxEffortLevel, project settings, --settings.
 *  - Transcripts by 2.1.340 (1 file: this session): nothing draws
 *    Unrecognized; no new top-level key or attachment type. Coverage
 *    half: HOOK_EVENTS, control subtypes we send, flags we pass,
 *    catalog, baselines all present.
 *
 *  Changelog coverage: 2.1.340 (~75 entries, ~20 [VSCode]/web/RC/Tag).
 *  - Changelog, checked:
 *    - accept edits now asks before every `mv`: OmniFex's acceptEdits
 *      auto-allows only FILE_EDIT_TOOLS (permissions.ts,
 *      autoDecisionForMode), so the mv ask reaches the card with the
 *      usual Bash rule suggestion. Handled (a).
 *    - Team/Enterprise login expiry now usually stops the session
 *      instead of falling back to a Console sign-in: touches the
 *      session-auth-expiry detection (transcript-driven). Open: check
 *      the first real stop on the Work account.
 *    - `claude -p` warns when it cannot save its transcript: our
 *      scratch runs price the transcript (internal-spend.ts); a run
 *      that fails to save was unpriced before too. Inert.
 *    - Plugins turned off by an update (2.1.339 regression) fixed;
 *      messages to a running subagent refused under the
 *      security-guidance plugin fixed (Work account runs it); auto mode
 *      refusing hook-modified actions fixed; resumed conversation
 *      missing messages after a kill mid-response fixed; git hangs
 *      fixed. All in our favor.
 *  - Changelog, inert: Vertex Google sign-in, plugin-install warnings,
 *    Gateway (all), x64 Linux containers, paste, Remote Control (all),
 *    computer use (TUI-only; background on macOS 15+), Code Mode,
 *    long-wait after API error, MCP slow-reply/image fixes, HTTP hooks
 *    at localhost, artifacts after /clear/rewind/fork, pkill/kill,
 *    desktop side chats, /goal clear, killed grep/diff wording, Esc in
 *    cloud, respawn --all, Ctrl+C/D, managed-settings typo warnings,
 *    /logout on 3P, invalid ~/.claude.json, NODE_OPTIONS --inspect,
 *    workflows EBADF, narrow-window freeze, Hindi/Thai, Windows (all),
 *    diff speed, auto mode blocking flagged MCP browser actions, plugin
 *    marketplace listing / insteadOf, 64 KB frontmatter cap, Esc
 *    cancels resumed workflow, "You should know" plugin, self-hosted
 *    runner, all [VSCode] / [web] / [Remote Control] / [Claude Tag].
 *
 *  Script + prompt: no change needed; compiled-binary mode read clean.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Compiled binaries: stdout-only frames still uncovered; a scratch
 *     stream-json probe is the remaining check.
 *   - lockedEffortLevel / maxEffortLevel: shown in the picker since
 *     2026-12-08; per-model caps and project settings not read.
 *   - Team/Enterprise login-expiry stop (2.1.340): first real occurrence.
 *   - auto_mode_unchecked card (taken 2026-12-07, built blind): first
 *     real one.
 *   - Cross-account resume dialog in stream-json: first real occurrence.
 *   - auto_mode_rules, web_fetch_scope_notice in the ledger: built
 *     blind; no real record yet.
 *   - hook_asked / hook_ask_reason: built blind; first real one.
 *   - toolSearch in get_context_usage (c): not taken.
 *   - Idle compaction (also on resume), summary_ends_in_waiting_note,
 *     conversation_reset / auto-window card, update_queued_message /
 *     peer_message_hold, Task ticker reload, fullscreen /usage order,
 *     plugin_note, agent_note, ui_notify, `supersedes`, keychain expiry
 *     stop: waiting on a first real occurrence.
 *   - waiting_on_agents / empty named mod rows: fixed blind.
 *   - easel: never offered to OmniFex sessions.
 *   - Auto-mode classifier fallback removal: still open.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no 2.1.340 fix entry.
 *   - Haiku 5.5 long_prompt tier: unlogged-spend.ts still base rates.
 *
 * Last review: 2.1.337 -> 2.1.339 on 2026-12-07. Findings: none broken
 * by 2.1.339; one bug carried in from 2.1.337, fixed. No 2.1.338 (no
 * changelog entry, never installed).
 *
 *  - api-request-route record (b, fixed). New in 2.1.337, appended as
 *    `{type:fQ,...}` through a constant (`var fQ="api-request-route"`),
 *    outside the merge map, so neither the merge-map nor the
 *    `{type:"…",sessionId}` extractor saw it and the 2.1.337 review read
 *    clean. Every session since drew "Unrecognized record" lines (18
 *    transcripts). Added to CLI_SIDECHANNEL_RECORD_TYPES. Fields:
 *    provider, credential ('login'|'key'|'token'|'cloud'|'gateway'|'none').
 *  - 2.1.339 is compiled ahead of time (changelog: "binaries ... compiled
 *    ahead of time"): 412 MB -> 307 MB, literals pooled end to end with no
 *    JS around them. Every extractor read 0, exit 2. Script now detects
 *    it (isCompiledBundle) and switches to: presence of the older
 *    version's sets in the pool, plain /usage counts, a diff of
 *    @anthropic-ai/claude-agent-sdk 0.3.<patch> (requests, HOOK_EVENTS,
 *    sdk.d.ts doc comments = the old describes), and a scan of the
 *    transcripts the new CLI wrote (scanTranscripts), which is also what
 *    finds a record written through a constant. Prompt updated to match.
 *  - Presence, 2.1.337 sets in 2.1.339's pool: merge map 48, subtypes 177,
 *    system subtypes 87, frame types 11, hooks 35, envelopes 5, SDK
 *    requests 60, control schemas 115, flags 130, origin kinds 14,
 *    can_use_tool keys 38: all present. Type literals gone (7):
 *    allow-outside-read-once, block-outside-reads (the auto-mode
 *    outside-read question, removed per changelog), artifact_ack,
 *    artifact_result, detail-scheduled, next-question, prev-question
 *    (TUI question nav, option previews removed). None referenced by
 *    OmniFex. Inert.
 *  - /usage anchors present (Current session 1, Current week 2, What's
 *    contributing to your usage 1, Estimated cost: 1). The pre-2.1.339
 *    "DROPPED" was pool dedupe, not a reword. Scraper not re-run live.
 *  - SDK typings (0.3.337 -> 0.3.339), read:
 *    - initialize `askWhenAutoModeCannotCheck` + can_use_tool
 *      `auto_mode_unchecked` (c, not taken): where auto mode's check is
 *      unavailable the CLI asks the host instead of refusing. OmniFex has
 *      a person answering, so it qualifies; the card would need an
 *      "unchecked" marker and must drop permission updates on allow.
 *      Pairs with the changelog's "auto mode's built-in safety check is
 *      ending" warning for direct-API sessions.
 *    - initialize reply `resumes_deferred_tool`: PreToolUse defer hooks;
 *      OmniFex registers none and keeps stdin open. Inert.
 *    - rename_session `source: 'model'`: OmniFex sends user renames only.
 *      Inert.
 *    - capability `rewind_replaces_restart_v1`: rewind parked. Inert.
 *    - cancel_async_message now reaches held messages; interrupt receipt
 *      wording; `supersedes` / truncated wording widened to broken
 *      streams; set_max_thinking_tokens Claude 3 note; settings docs
 *      (attribution project, sandbox, hook onFailure, sshConfigs,
 *      blockReadsOutsideWorkingDirectories). No host obligation change.
 *  - Transcripts by 2.1.339 (2: this session, one Work session): after
 *    the api-request-route fix nothing draws Unrecognized; no top-level
 *    key or attachment type 2.1.337 never wrote. Coverage: control
 *    subtypes we send, flags we pass, HOOK_EVENTS, catalog, baselines all
 *    present.
 *
 *  Changelog coverage: 2.1.339 (~125 entries, ~45 [VSCode]/web/RC).
 *  - Changelog, checked: account-continuation prompt + "belongs to
 *    another account" dialog `don't ask again` / CLAUDE_CODE_DISABLE_
 *    ACCOUNT_DIALOG. Stream-json text in the pool: "This session belongs
 *    to another account, so nothing was sent. Send a message to choose
 *    which account to use." OmniFex resumes under the owning account
 *    (resolve() step 3), so only a moved/re-routed project could hit it;
 *    open, see below. Permission prompts waiting on an unsent message:
 *    TUI state; prompt_draft_activity (which we send) still in the pool,
 *    can_use_tool unchanged. /btw (side_question) now follows
 *    promptCacheTtl: cheaper side chat, in our favor. First message after
 *    resume sent twice: fixed upstream, in our favor. New plugins load
 *    without /reload-plugins (mods.ts, in our favor). AOT stack limit
 *    540 KB: omnifexd children inherit the macOS default 8 MB. BUN_*
 *    env: OmniFex sets none. Numeric env units / `~` in `=` flags:
 *    OmniFex passes neither form.
 *  - Changelog, inert: Haiku 5.5 on Bedrock/Vertex/Foundry, Code Mode,
 *    Remote Control, /fork, mods $.model.complete `from` + no-JIT, self-
 *    hosted runner (all), worktree removal fixes, CRLF Edit, CJK paste,
 *    Ctrl+C/D, fullscreen/mouse/keys, /add-dir quoting, CLAUDE.md import
 *    punctuation, $EDITOR quoting, MCP prompt quoting, artifact edits
 *    with files, /code-review label, Stop hook last_assistant_message,
 *    peer-message loss notice, scheduled tasks, Linux/Windows, computer
 *    use macOS 14, subagent model choice, multiple-choice typing,
 *    plugin install scope, HTTP hooks behind proxy, all [VSCode] /
 *    [web] / [Remote Control] / [Claude Tag].
 *
 *  Script + prompt: compiled-binary mode, SDK typings diff, transcript
 *  scan (see above).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Compiled binaries: new record/frame/system-subtype types are now
 *     found only once a transcript shows them; stdout-only frames are not
 *     covered at all. A scratch stream-json probe is the remaining check.
 *   - askWhenAutoModeCannotCheck / auto_mode_unchecked: TAKEN 2026-12-07.
     initialize declares it (claude-cli-engine.ts); permissions.ts forwards
     auto_mode_unchecked, offers allow-once only, and never lets
     acceptEdits auto-allow it; both cards say the check did not run
     (PermissionAskNotes). Built blind: check the first real one.
 *   - Cross-account resume dialog in stream-json: check the first real
 *     "belongs to another account" occurrence.
 *   - auto_mode_rules in the context ledger: built blind; still no real
 *     record.
 *   - web_fetch_scope_notice: TAKEN 2026-12-07. Ledger kind
     'web-fetch-scope', snapshot rule (newest live), label by `scope`
     ('refused' | 'may_open'), content = `lines`. Shape from the 2.1.337
     emitter; no real record yet.
 *   - take_back_message_uuids: DECLINED 2026-12-07 on evidence. Scratch
     probe (2.1.339, Haiku): interrupt {take_back_message_uuids:[u]} sent
     0 ms after the prompt, both before and after system/init, answered
     without taken_back and the prompt was written to the transcript. For
     a local stdio host the prompt is committed before a Stop can land;
     the CLI's own sender is the Remote Control client. Also learned: a
     stdin `uuid` on a user message becomes the record's uuid.
 *   - toolSearch in get_context_usage (c): not taken.
 *   - Idle compaction, also on resume before the first message:
 *     waiting on a first real occurrence.
 *   - summary_ends_in_waiting_note (c): first real occurrence decides.
 *   - conversation_reset / auto-window card: first real plan_mode_exit
 *     reset and first real announcement.
 *   - waiting_on_agents / empty named mod rows: fixed blind.
 *   - hook_ask_reason: TAKEN 2026-12-07, only with hook_asked, shown as
     "A hook asked: …", never read as a decision. Built blind: check the
     first real `hook_asked`.
 *   - update_queued_message / held peer messages: first real
 *     `peer_message_hold`.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - Task ticker reload, fullscreen /usage order, plugin_note,
 *     agent_note, ui_notify, `supersedes`, keychain expiry stop: still
 *     waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: 2.1.339 asks in more cases
 *     instead of refusing; still open.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no fix in 2.1.339.
 *   - Haiku 5.5 long_prompt tier: PRICED 2026-12-07 (longPromptAbove
     100K, $0.50/$2.50, cache rates derived; counts input + cache read +
     cache write, per Anthropic's pricing page). Migration v36,
     COST_SCAN_VERSION 2. Still at base rates: unlogged-spend.ts, which
     prices summed totals and cannot tell a single request's size.
 *
 * Last review: 2.1.336 -> 2.1.337 on 2026-12-04. Findings: none broken;
 * no bug. One baseline entry added (ready_idle).
 *
 *  - system subtype +ready_idle (a -> baselined). writeReadyIdle tees it
 *    only to a self-hosted runner's activity fd (tellsRunner), and the
 *    runner sets CLAUDE_RUNNER_REPORT_READY_IDLE; the runner reads it to
 *    start --release-idle-session-min. Added to UNDRAWN_SYSTEM_SUBTYPES
 *    as 'remote'.
 *  - Auto mode unchecked actions -> is_error (a). A success result whose
 *    permission_denials carry auto_mode_unchecked ('no_check_in_session'
 *    | 'no_verdict') becomes is_error:true with an errors[] line ("Auto
 *    mode could not check some actions ... [auto_mode_unchecked]"); -p
 *    exits 1. Exempt: CLAUDE_CODE_DISABLE_UNCHECKED_ACTIONS_ERROR, and
 *    some stream-json hosts (sdkUrl / remote relay; the third predicate
 *    is a minified-name collision, not resolved). If it reaches an
 *    OmniFex session, events.ts already reads result.is_error and shows
 *    `result` text as an error notification: correct, the turn did skip
 *    work. Rare: the same release makes most unchecked actions ask
 *    instead. summary-query.ts runs bypassPermissions (never auto).
 *  - task_notification +reason 'unfinished_at_resume' (+task_type): the
 *    resume-orphan close existed (orphaned_on_resume in 2.1.336); only
 *    the reason is new. subagentEvents.ts TaskNotification closes by
 *    toolUseId whatever the reason (a, in our favor).
 *  - can_use_tool +org_ceiling_ask_only: "Sent in a remote session" (inert).
 *  - origin kind -composer: never referenced by OmniFex (inert).
 *  - Type literals: blocked_prompts_withdrawn (attachment; the model's
 *    view of earlier flagged prompts is replaced by a standIn, the user
 *    rows stay; renders nothing, correctly), web_fetch_scope_notice
 *    (attachment to the model on WebFetch scope by permission mode; not
 *    in the context ledger, minor c, not taken), attached_file_names
 *    (bridge/remote uploads), mcp-bundle-left-out (plugin load warning),
 *    refused/failure (enum values); removed dangerous_tool_use, dialog,
 *    download, popup (browser/computer-use internals). Noise.
 *  - CLI flags +--add-cases --compare --controls-for --extras --history
 *    --limit --max-cost --resolve --run --sample --trace: a subcommand's
 *    options (eval tooling), not the session's. Inert.
 *  - Describes, read: hook MCP server `built_in` (tool hook inputs; we
 *    register none), background_tasks level signal (unchanged contract,
 *    reworded), result memory-check / message_stop stopped_by reasons,
 *    session name zero-width joiner rule, /diff live replies, Remote
 *    Control model/effort echo, outside_reads_blocked/auth_overridden
 *    gateway wording. None on a user/assistant record or a permission
 *    field we read.
 *
 *  Changelog coverage: 2.1.337 (~120 entries, ~25 [VSCode]). Both ends
 *  installed. Script exit 0. Merge map (48), stream frame types (11),
 *  hook events (35), control envelopes (5), SDK requests (60), control
 *  schemas (115) identical. /usage anchors present (Estimated cost
 *  2 -> 4, more copies). Object keys +671 -177: env names, runner,
 *  cowork, artifact room removal, browser internals.
 *  - Changelog, checked: "∷ mark" on warnings/notices is a TUI glyph
 *    (`"∷"` in the figures table beside ⏺), not transcript text;
 *    no OmniFex parser anchors on a notice prefix. --allowedTools /
 *    --tools bare `*` regression (2.1.333) fixed: OmniFex passes only
 *    named tools (mcp-registration.ts) and `--disallowed-tools '*'`
 *    (summary-query.ts), which the regression did not cover. Plugins
 *    installed elsewhere now load without /reload-plugins (mods.ts, in
 *    our favor). Hook MCP `built_in` field: input-only, no editor change.
 *  - Changelog, inert: mod UI additions (overflowY, picture cards,
 *    Progress spinner; user mods), /plugin install <git address>,
 *    background skills (Desktop/cloud/RC), artifact private wording,
 *    git status after compaction, worktree path/branch refusals,
 *    /loop double-run after fork, self-hosted runner, Remote Control,
 *    cloud sessions, Bedrock, Windows, computer use, voice, /feedback,
 *    /diff color.ui, Enterprise Admin Console, terminal titles,
 *    dialogs/keys/fullscreen, all [VSCode] entries.
 *
 *  Script + prompt: one baseline entry (ready_idle); no method change.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - auto_mode_rules in the context ledger: built blind; still no real
 *     record on either account (checked transcripts from the last 3 days).
 *   - web_fetch_scope_notice in the context ledger (c): not taken.
 *   - take_back_message_uuids (c): queued-prompt Stop could take back
 *     unstarted messages; not taken.
 *   - toolSearch in get_context_usage (c): not taken.
 *   - Idle compaction, also on resume before the first message:
 *     waiting on a first real occurrence.
 *   - summary_ends_in_waiting_note (c): first real occurrence decides.
 *   - conversation_reset / auto-window card: check the first real
 *     plan_mode_exit reset and the first real announcement.
 *   - waiting_on_agents / empty named mod rows: fixed blind; check the
 *     first real one of each.
 *   - hook_ask_reason on the permission card (c): first real
 *     `hook_asked` decides.
 *   - update_queued_message / held peer messages: first real
 *     `peer_message_hold` decides.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - Task ticker reload, fullscreen /usage order, plugin_note,
 *     agent_note, ui_notify, `supersedes`, keychain expiry stop: still
 *     waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: 2.1.337 goes the other way
 *     (unchecked actions now ask, or end -p with is_error); still open.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no fix in 2.1.337.
 *   - Haiku 5.5 long_prompt tier: unpriced (src/lib/pricing.ts).
 *
 * Last review: 2.1.335 -> 2.1.336 on 2026-12-03. Findings: none broken;
 * no bug. Two baseline/catalog entries added in the same change, and
 * auto_mode_rules taken into the context ledger.
 *
 *  - system subtype +subagent_file_changes (a -> baselined). Files that
 *    subagents and Stop hooks changed, written before a turn's result
 *    (stream frame + kept row). Gated by `otn`'s `YXe()` =
 *    `hostDrawsBashEditDiff` (a host start flag) && not HIPAA-tainted;
 *    OmniFex never sets it, and no transcript on either account holds
 *    one. Added to UNDRAWN_SYSTEM_SUBTYPES as 'host opt-in'.
 *  - SDK control request +end_session {reason?} (declined, catalogued):
 *    the SDK's shutDownForHostClosing. Aborts the turn, discards the
 *    queued backlog. OmniFex SIGTERMs; same outcome for us.
 *  - control schema +set_hook_idle {event:'PostToolBatch', matcher,
 *    idle}: reaches only host hook callbacks registered over stdin;
 *    OmniFex registers none (inert).
 *  - can_use_tool +no_sandbox: "only to the editor extension's panel",
 *    display only (inert; OmniFex shows no sandbox wording).
 *  - Attachment +auto_mode_rules (c -> taken): the auto-mode rules
 *    text shown to the model in auto mode (main/teammate, not bare
 *    forks), re-sent when it changes; the retraction is the fixed
 *    string "The auto mode rules listed earlier are no longer current.
 *    ...". Now in contextLedger.ts (IN_SCOPE, snapshot kind
 *    'auto-mode-rules', retraction closes it) and the context panel.
 *    Built from the binary; none on disk yet, so check the first real one.
 *  - Type literals, noise: routine_fire (attachment, cloud routines,
 *    flag tengu_plum_gannet), harness_file_send (in-memory virtual row
 *    pair at turn end), dependency-mismatch-exempt (plugin dependency
 *    resolver result).
 *  - Describes, read: subagent task_notification +turn_limit,
 *    +no_report_note, +api error parts, +failure (filtered task_ path,
 *    display-only); plan approval text beside plan_content (host-drawn
 *    plan flow, not ours); additionalDirectories via initialize
 *    (--await-initialize hosts only); ClientFocus / ui.focus (remote
 *    surfaces); dictate, deny `what refused` wording, managed
 *    allowManagedExcludedCommandsOnly / allowedAdminConsoleOrgUUIDs.
 *    None sits on a user/assistant record or a permission field we read.
 *
 *  Changelog coverage: 2.1.336 (~200 entries, ~90 [VSCode], a few web).
 *  Both ends installed. Script exit 0. Merge map (48), stream frame
 *  types (11), hook events (35), control envelopes (5), CLI flags (119),
 *  origin kinds (15) identical. /usage anchors count-identical
 *  (Estimated cost 2 -> 2). Object keys +485 -784: minifier/internal
 *  (env names, mod worker, Admin Console, computer use).
 *  - Changelog, in our favor: session silently stops answering prompts
 *    (2.1.335 regression) fixed; message stopped right after sending no
 *    longer lost in SDK sessions; Stop now ends a turn while built-in
 *    skills load; finished tool call no longer re-runs on a repeated
 *    permission answer (>5 MB transcripts); typed /mcp__server__prompt
 *    no longer sent as plain text in headless sessions while
 *    connecting; old tool results freed after /clear; /model drops
 *    retired models (models.ts reads initialize, so the picker follows).
 *  - Changelog, checked: `plugin validate` warns on bin/ files; only
 *    --strict fails, and mods.ts runs `validate --json` without it.
 *    "A line that says when automatic compaction gives up": no new
 *    record type or system subtype in the diff, so it arrives, if at
 *    all, on an existing path. BASH_DEFAULT_BACKGROUND_TIMEOUT_MS
 *    (SDK/cloud background shells): not set by OmniFex, not needed.
 *  - Changelog, inert: Enterprise Admin Console (hooks, status line,
 *    base URLs, /status rows, IdP sign-in, OTEL), Remote Control, cloud
 *    sessions, mods $.process.open / view.isScrolledBack (user mods),
 *    Artifact list last-opened, retry watchdog env, /help search, vim,
 *    Windows, computer use, status line percentages (OmniFex draws its
 *    own meter from get_context_usage), all [VSCode] and web entries.
 *
 *  Script + prompt: no change; every real item was visible in the diff.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - auto_mode_rules in the context ledger: built blind; check the
 *     first real record.
 *   - take_back_message_uuids (c): queued-prompt Stop could take back
 *     unstarted messages; not taken.
 *   - toolSearch in get_context_usage (c): not taken.
 *   - Idle compaction, also on resume before the first message:
 *     waiting on a first real occurrence.
 *   - summary_ends_in_waiting_note (c): first real occurrence decides.
 *   - conversation_reset / auto-window card: check the first real
 *     plan_mode_exit reset and the first real announcement.
 *   - waiting_on_agents / empty named mod rows: fixed blind; check the
 *     first real one of each.
 *   - hook_ask_reason on the permission card (c): first real
 *     `hook_asked` decides.
 *   - update_queued_message / held peer messages: first real
 *     `peer_message_hold` decides.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - Task ticker reload, fullscreen /usage order, plugin_note,
 *     agent_note, ui_notify, `supersedes`, keychain expiry stop: still
 *     waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: not in 2.1.336 ("review
 *     more Bash commands" is a scope change, not the removal).
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no fix in 2.1.336.
 *   - Haiku 5.5 long_prompt tier: unpriced (src/lib/pricing.ts).
 *
 * Last review: 2.1.334 -> 2.1.335 on 2026-12-02. Findings: none broken;
 * one gap fixed in the same change (Interrupt hook event).
 *
 *  - Interrupt hook event (b -> fixed). New event, fires once when an
 *    interrupt ends the main turn; output ignored. Input: source
 *    (user|session|system, also the matcher), reason (stop,
 *    permission_denied, rewind, other), via (terminal|client). Added to
 *    HOOK_EVENTS / HOOK_EVENT_INFO (Session group, matcher on source).
 *  - control_request +interrupted_by 'session'|'system' (outside
 *    `request`): OmniFex's Stop sends none, so the CLI reads it as a
 *    person's Stop, which it is (a).
 *  - interrupt +take_back_message_uuids (offer, c, not taken): a Stop that
 *    names queued user messages whose turn has not begun drops their
 *    words from the conversation; receipt lists them under taken_back.
 *    'spared' now also means queued messages go on.
 *  - get_context_usage +toolSearch {enabled, mode, reason}: display-only
 *    for a host debugging a full window (c, not taken).
 *  - idleCompaction describe: now also compacts BEFORE the first message
 *    when resuming a session whose prompt cache expired. No new compact
 *    trigger literal (trigger enums identical), so it arrives on the
 *    existing compact_boundary path. Joins the idle-compaction open item.
 *  - get_usage +utilization_precise, +behaviors.session_usage,
 *    +scheduled pct, +per-model weights: OmniFex scrapes /usage and never
 *    sends get_usage (inert). /usage anchors unchanged (Estimated cost 2->2).
 *
 *  Changelog coverage: 2.1.335 (~150 entries, ~45 [VSCode]). Both ends
 *  installed. Script exit 0. Merge map (48), subtypes (175), system
 *  subtypes (85), stream frame types (11), control envelopes (5), SDK
 *  requests (59), control schemas (114), origin kinds (15), can_use_tool
 *  keys (36) identical.
 *  - Type literals +hooked, +hooks_taken: mod worker <-> host messages
 *    (late `on()` registration in session.start), never a record (noise).
 *  - CLI flags +--trust-only: hidden `claude workspace-trust` option for
 *    VS Code (inert).
 *  - Object keys +466 -113: computer use, mod worker, Desktop host
 *    contract (settingsArgumentKeys, launcherSignInNotAskedReason),
 *    bash_edit_diff createdFiles/deletedFiles (host-asked only), repeat-
 *    call metadata removed (other_agent_*, *_since_that_call). None sits
 *    on a user/assistant record or a permission request we read.
 *  - Describe, read: model-at-connect / set_model model wording, resume
 *    compaction timestamp, project_doc hash, api_error largest_part
 *    (autocompact_thrashing), subagent model for host-started sessions,
 *    PDF page-image dir lifetime: display-only or not on our path.
 *  - Changelog, checked: SIGTERM'd `-p` now keeps a running command's
 *    result in the transcript (in our favor). gh-api PRs now recognized
 *    (pr-link, in our favor). Headless first start: plugins fetched then
 *    may not load until a later start or reload (mods.ts reload path
 *    covers it). session.stop mod event +source/+via (user mods only).
 *    Autocompact-thrashing names CLAUDE.md (text only).
 *  - Changelog, inert: claude mcp add --web, Tab completion, click to
 *    view, cloud plugin loading, gateway IdP sign-in, Linux /desktop,
 *    /claude-api audits, plugin list requiredByOrganization, /access,
 *    Windows, Artifact/design-sync fixes, computer use, worktree,
 *    self-hosted runner, Bitbucket, Bedrock, Remote Control, all [VSCode].
 *
 *  Script + prompt: no change; every real item was visible in the diff.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - take_back_message_uuids (c): queued-prompt Stop could take back
 *     unstarted messages; not taken.
 *   - toolSearch in get_context_usage (c): not taken.
 *   - Idle compaction, now also on resume before the first message:
 *     waiting on a first real occurrence.
 *   - summary_ends_in_waiting_note (c): first real occurrence decides.
 *   - conversation_reset / auto-window card: check the first real
 *     plan_mode_exit reset and the first real announcement.
 *   - waiting_on_agents / empty named mod rows: fixed blind; check the
 *     first real one of each.
 *   - hook_ask_reason on the permission card (c): first real
 *     `hook_asked` decides.
 *   - update_queued_message / held peer messages: first real
 *     `peer_message_hold` decides.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - Task ticker reload, fullscreen /usage order, plugin_note,
 *     agent_note, ui_notify, `supersedes`, keychain expiry stop: still
 *     waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: not in 2.1.335.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no fix in 2.1.335.
 *   - Haiku 5.5 long_prompt tier: unpriced (src/lib/pricing.ts).
 *
 * Last review: 2.1.333 -> 2.1.334 on 2026-12-01. Findings: none broken;
 * one data fix (tool_use_summary baselined: env opt-in). Follow-ups done
 * in the same change: conversation_reset followed, auto-window card.
 *
 *  - conversation_reset (b -> fixed). Schema: "a consumer should reset on
 *    every conversation_reset frame whatever [trigger] says" (clear and
 *    its /reset /new aliases, plan_mode_exit with clear-context,
 *    fresh_session, onboarding), so intercepting typed /clear was not
 *    enough. Probe (scratch `-p --input-format stream-json`, typed
 *    /clear): the frame's new_conversation_id (4916…) is NOT the id the
 *    CLI writes the new transcript under (a958…); frames after it carry
 *    the real one as session_id, some still the old one first.
 *    runtime.ts adopts the first later frame whose session_id differs,
 *    re-points the JSONL tail and re-sends `session-init`, which the
 *    renderer already takes as its claudeSessionId. The renderer gives
 *    the frame kind `conversation-reset` and wipes the tab (messages,
 *    tokens, cost, context usage). The protocol session keeps its id;
 *    a later resume by the new id creates a fresh protocol session.
 *    Known gap: post-reset hidden spend (unlogged-spend) is skipped as
 *    `no-baseline`, never double counted.
 *  - autoWindowAnnouncement (c -> taken): an action card in the attention
 *    slot with the CLI's own labels ("Apply (all models)", "Apply (<model>
 *    only)", keepLabel, "Not now"), sending `/autocompact auto all|auto
 *    model|keep all|not now`; held during a turn, hidden on click.
 *  - Context popover: draws autoCompactThreshold as a line on the bar and
 *    names autocompactSource (env/settings/experiment/clientdata/
 *    model-default). Probed: once a request enrolls the session in auto,
 *    maxTokens AND rawMaxTokens both read 400000, so the model's 1M comes
 *    from the catalog (resolveContextLimit without sdkMaxTokens).
 *
 *  Changelog coverage: 2.1.334 (~285 entries; ~150 of them VS Code, web,
 *  Remote Control, Claude Tag, Code Review). Both ends installed. Script
 *  exit 0. Merge map (48), subtypes (175), system subtypes (85), stream
 *  frame types (11), hook_event_name (34), control envelopes (5), SDK
 *  requests (59), control schemas (114) identical. /usage anchors
 *  unchanged (`Estimated cost:` 2 -> 2).
 *  - Type literals +needs_ask, +page: output shapes of a host-side fetch
 *    tool (WebFetch over a host bridge). +plugin_rules: an attachment
 *    `{type, names, rules}` gated by host env CLAUDE_CODE_PLUGIN_RULES
 *    (listed with Cowork/artifact host envs); OmniFex never sets it, 0 in
 *    either account. contextLedger unchanged.
 *  - CLI flags +--check: `claude gateway --config <file> --check config`
 *    (inert). origin kinds +tool: a mod dispatch origin
 *    (`session.append` door "tool-result"), not a record's origin (noise).
 *  - can_use_tool keys +protected_file: sent only to the VS Code panel
 *    (inert). ask_rule_source / askRuleSource: describe says prompt
 *    reason source; display-only, not in OmniFex's payload set.
 *  - Describe, read: control_cancel_request +takes_late_allow
 *    'rule'|'mode' (a rule or mode now allows a waiting can_use_tool) +
 *    the call id: "a receiver that does not know this member closes the
 *    card, as at any cancel". claude-cli-engine.ts handles
 *    control_cancel_request -> createPermissionCancelHandler (a).
 *    task_notification +summary_ends_in_waiting_note (summary's last line
 *    is the CLI's "not reported yet, waits on its own background work";
 *    "a host can show the task as still waiting"). Set only under
 *    handback "withheld"; subagentEvents.ts shows it completed with the
 *    note in the summary (c, not taken; 0 real occurrences).
 *    summary_is_report existed in 2.1.333. get_context_usage +autoWindow,
 *    +loadRaise, +autoWindowAnnouncement (a one-time "/autocompact auto"
 *    card "for a host to show", answered by sending `/autocompact ...`):
 *    OmniFex's meter reads `maxTokens`, which the CLI sets to the
 *    effective window, so the ~400K auto window on 1M models shows
 *    correctly (a); the announcement is shown (c -> taken, above).
 *    command_lifecycle 'cancelled' +idle mark (lifecycle_idle_v1: no
 *    result frame owed): OmniFex's turn state does not need it (inert).
 *    names_plan_file, input_invalid / file_refusal, test-failure kind,
 *    old_cell_type, page_texts, duration_ms on shell tasks, command
 *    `builtin`/text kinds, startup-refusal codes, mod pane `full` seat,
 *    1h cache-write costUSD: display-only or not on our path.
 *  - Object keys +458 -87: env names (CLAUDE_CODE_EMIT_STOP_HOOK_EVENTS,
 *    _HOST_NARROWS_SERVED_SETTINGS, _KEEP_LAUNCH_SIGN_IN, _PLUGIN_RULES),
 *    auto-window, mod seat, refusal internals. Record-bearing ones are
 *    the describe items above.
 *  - Coverage: tool_use_summary (open since 2.1.332) is emitted only when
 *    the spawn env sets CLAUDE_CODE_EMIT_TOOL_USE_SUMMARIES, and never for
 *    a subagent; OmniFex sets nothing -> baselined in UNDRAWN_STREAM_TYPES.
 *    conversation_reset is now drawn (above).
 *  - Changelog, checked: auto-compact near 400K on 1M models in -p/SDK
 *    too (meter follows `maxTokens`; contextPressure's 250K token default
 *    still warns before it, percent mode at 80% of 1M will not). Thinking
 *    off resend: OmniFex never sends thinking disabled. stream-json
 *    `uuid: null`: writeUserMessage sends no uuid. `--continue` /
 *    `-p --resume` title fixes: OmniFex resumes by id. Several Skill calls
 *    re-sending MCP server instructions: fixed upstream, in the Brain's
 *    favor. modelPricing cacheWrite5m/1h, Haiku 5.5 longPrompt: OmniFex
 *    prices tokens itself; the long_prompt gap stays as noted in
 *    src/lib/pricing.ts. Tool-input-not-an-object, empty-response
 *    auto-compact, Read offset 0, NotebookEdit cell type: in our favor.
 *  - Changelog, inert: /model search, /config auto-compact row, gateway,
 *    self-hosted runner, mTLS, worktree fixes, plugin load/update fixes,
 *    mod `placement: "full"`, Code Mode, Vim, /design-sync, LSP, Grep
 *    ignore files, voice, Windows, all [VSCode]/web/RC/Tag/Code Review.
 *
 *  Script + prompt: tool_use_summary baseline only; every real item was
 *  visible in the diff.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - summary_ends_in_waiting_note (c): show such a task as waiting and
 *     drop the note line; first real occurrence decides.
 *   - conversation_reset / auto-window card: built from a probe and the
 *     CLI's describe strings; check the first real plan_mode_exit reset
 *     and the first real announcement.
 *   - waiting_on_agents / empty named mod rows: fixed blind (0 real
 *     occurrences); check the first real one of each.
 *   - hook_ask_reason on the permission card (c): first real
 *     `hook_asked` decides.
 *   - update_queued_message / held peer messages: planned; the first real
 *     `peer_message_hold` decides whether to build the card.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - Task ticker reload, fullscreen /usage order, plugin_note, agent_note,
 *     idle compaction, ui_notify, `supersedes`, keychain expiry stop: all
 *     still waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: not in 2.1.334.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no changelog fix in
 *     2.1.334.
 *   - Haiku 5.5 long_prompt tier: unpriced (src/lib/pricing.ts).
 * *
 * Last review: 2.1.332 -> 2.1.333 on 2026-11-30. Findings: none broken;
 * three data fixes (denial-counts sidechannel, ui_audio baselined, three
 * SDK requests catalogued); waiting_on_agents, managed_rules_only and
 * empty named mod rows fixed in the same change.
 *
 *  Changelog coverage: 2.1.333 (~90 entries; ~45 of them mod API). Both
 *  ends installed. Script exit 0. Stream frame types (11), hook_event_name
 *  (34), control envelopes (5), CLI flags (117), origin kinds (14)
 *  identical. /usage anchors unchanged (`Estimated cost:` 2 -> 2).
 *  - Merge map +denial-counts (last-wins): `{type, sessionId, consecutive,
 *    total}`, auto mode's classifier denial counts, restored on resume.
 *    0 in either account's transcripts. Added to
 *    CLI_SIDECHANNEL_RECORD_TYPES before it ever drew Unrecognized (b ->
 *    fixed).
 *  - System subtype +ui_audio: a mod's sound clip, written as unstored rows
 *    only while hasViewer(): a ui_attach surface channel AND (remote
 *    transport OR not macOS). OmniFex attaches none and runs on macOS, so
 *    the CLI plays it itself. Baselined in UNDRAWN_SYSTEM_SUBTYPES.
 *  - SDK requests +update_queued_message {message_uuid, priority?
 *    now|next|later, before_message_uuid?}: reorder a queued prompt; refused
 *    unless `tengu_patient_drawbridge`, advertised as
 *    update_queued_message_v1. +decide_held_peer_message, +set_peer_delivery
 *    (schemas were new in 2.1.332, now in the SDK). All three catalogued
 *    `planned` in cli-control-catalog.ts.
 *  - Control schemas +set_host_prompt_open {open}: host draws its own
 *    prompt; only matters to Remote Control (inert). +ui_view: asked only of
 *    a ui_attach client (inert).
 *  - can_use_tool keys +hook_asked, hook_ask_reason ("lift no prompt
 *    because of it"), held_by_session_service (cloud), plan_floor_ask_only,
 *    ask_only_false_cause (SDK MCP servers; we host none). Informational;
 *    permissions.ts ignores them safely. (c) small, not taken: show
 *    hook_ask_reason on the card.
 *  - Describe, read: task_notification +waiting_on_agents (true with status
 *    'completed'): the subagent finished a turn but waits on agents it
 *    started; `summary` is not its result; a later task_started resumes it.
 *    src/lib/subagentEvents.ts TaskNotification marks it terminal and
 *    Started/Progress never reopen a terminal row, so a nested-agent run
 *    shows done early and its later progress is dropped (b -> fixed:
 *    messagesToEvents skips a waiting_on_agents notification).
 *    turn_preempted +reason 'restart' (remote only, inert; turn_preempted
 *    stays 'remote'). managed_rules_only describe reworded (field existed
 *    in 2.1.332): with allowManagedPermissionRulesOnly, offer no rule;
 *    permissions.ts invented one and passed the CLI's own through (b,
 *    pre-existing -> fixed: addRules dropped, no fallback, standing row
 *    withheld; the folder grant stays, it is not a rule).
 *    detachedToolCall describe reworded (field existed): a WebFetch/
 *    WebSearch call that stepped aside "still shows as in progress" to the
 *    model's mind; not yet seen in a transcript. AskUserQuestion
 *    `unanswered` describe expanded; rootId/read_file, sdk MCP manifests,
 *    pr announcement verbs, dev-kind, theme sound/style hashes, ui.render
 *    owners, mcp connect_in_background: none ask anything of us.
 *  - Type literals: +attachment_answer (display-only attachment, in the
 *    CLI's hidden list), +projects_instructions (claude.ai Projects carry,
 *    flag-gated), +agent_work (auto-mode review API subject), +team,
 *    +blank, +call_abort, +manage-builtins, +skill-folders-share-name,
 *    +folder-shared-too-widely, +autoupdate-held-project-env,
 *    +invalid_request_error; -bool/-int32/... (protobuf internals). None
 *    render; contextLedger unchanged.
 *  - Object keys +1282 -691: protobuf tables dropped, AST node names, env
 *    names (CLAUDE_CODE_DISABLE_SUBAGENT_NAMES, _SIDE_CHAT, _HOST_KEEPS_ROUTE
 *    ...), mod render sites. New on records: `pluginRow {plugin, name,
 *    data?}` on mod-appended system/attachment rows; a named row may have
 *    content "" (`$.session.append` with name and no text). Such a row
 *    classifies as system/informational and draws an empty "Informational"
 *    line (c -> taken: messageFilters drops a `pluginRow` system row with
 *    content ""; Expanded still shows it).
 *  - Changelog, checked: held-peer-message expiry notice is a headless
 *    receipt on the peer_message_hold frame (remote, inert). Esc-with-tool
 *    queued message fix, `-p` piped-output tail, git-status 30 s cap,
 *    token-count hang, HTTP MCP hang: in our favor. `/code-review` REVIEW.md,
 *    workflow single-agent stop, `claude plugin validate` Runs/names,
 *    Built-in tab in `/plugin`: CLI-side.
 *  - Changelog, inert: every mod API addition ($.session.*, $.fs.*, $.ui.*,
 *    $.model.*, session.state/load/end, ui.key, CommandRow, Placeholder,
 *    Ask render sites), gateway spend_limit_reached, PowerShell parser,
 *    self-hosted runner notice, OTel plugin_event, mTLS, AWS/GCP auth
 *    refresh, Windows/WSL, Remote Control, Desktop Code tab, scrollback.
 *
 *  Script + prompt: no change needed beyond the ui_audio baseline; every
 *  real item was visible in the diff.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - waiting_on_agents / empty named mod rows: fixed blind (0 real
 *     occurrences); check the first real one of each.
 *   - hook_ask_reason on the permission card (c): first real
 *     `hook_asked` decides.
 *   - update_queued_message / held peer messages: planned; the first real
 *     `peer_message_hold` decides whether to build the card.
 *   - easel: never offered to OmniFex sessions; unchanged.
 *   - `conversation_reset` (b, not fixed): typed `/clear` in stream-json
 *     emits a new session_id; still draws Unrecognized.
 *   - `tool_use_summary`: forwarded, no kind; emitter gate not read yet.
 *   - Task ticker reload, fullscreen /usage order, plugin_note, agent_note,
 *     idle compaction, ui_notify, `supersedes`, keychain expiry stop: all
 *     still waiting on a first real occurrence (see 2.1.332 block).
 *   - Auto-mode classifier fallback removal: not in 2.1.333.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): no changelog fix in
 *     2.1.333.
 * *
 * Last review: 2.1.331 -> 2.1.332 on 2026-11-24. Findings: none broken;
 * one gap fixed (PreSkillShellCommand added to HOOK_EVENTS).
 *
 *  Changelog coverage: 2.1.332 (~150 entries; mostly Bedrock/Vertex/
 *  Foundry model step-downs, Code Mode, VS Code, terminal UI, voice).
 *  Both ends installed. Script exit 0. Merge map (47), subtypes (170),
 *  system subtypes (84), control envelopes (5), SDK requests (56), CLI
 *  flags (117), origin kinds (14), can_use_tool keys (30) identical.
 *  /usage anchors unchanged (`Estimated cost:` 2 -> 2). Coverage half:
 *  only the hook gap below.
 *  - hook_event_name +PreSkillShellCommand: gates a skill or command's
 *    inline `!` shell commands as they load. Input adds tool_name (Bash /
 *    PowerShell), tool_input.command, command_name, command_source,
 *    invoked_by; matchQuery is tool_name; output is PreToolUse's
 *    permissionDecision shape; "prompt and agent hooks don't run on
 *    PreSkillShellCommand" (HooksEditor writes command hooks only). Not in
 *    the official hooks docs yet. Added to src/types/hooks.ts under
 *    Prompt (b -> fixed). A 2.1.331-or-older CLI opens a dialog at start
 *    for a settings file naming it.
 *  - Control schemas +decide_held_peer_message {hold_id, decision:
 *    deliver|drop, always?} and +set_peer_delivery: host -> CLI, "Accepted
 *    on stdin from the host that started this process", i.e. us. They pair
 *    with the stream-only `peer_message_hold` frame (still 'remote' in the
 *    script baseline, still 0 in both accounts' transcripts, stream-only
 *    per the 2.1.271 note). Changelog "Always deliver" for held messages.
 *    (c), not taken: a held-message card + deliver/drop buttons. Without
 *    it a headless hold still ends `dropped`/`expired`.
 *  - Type literal +clients-started-by: background-session attacher socket
 *    message (sibling of attacher-caps / program-status-viewers). Inert.
 *  - Describe, read: set_permission_mode success payload now "the mode now
 *    in effect, which can differ from the one asked for" (`-p` names it).
 *    We ignore the reply (queries.ts); (c) small: the picker could adopt
 *    it instead of only rolling back on errors. Handback mark now also on
 *    "the text that a skill left after it was moved to the background"
 *    (we don't key on handback). peer hold describe rewording; mcp_task
 *    end times on task_notification (filtered); upload refused-for-size
 *    key; voice dictation seconds; security-guidance hook now also on
 *    PostToolUse; "routine" -> "scheduled task" wording. None ask anything
 *    of us.
 *  - Object keys +590 -65: env names (CLAUDE_CODE_SPEND_PROJECT,
 *    _HOST_SHORT_SCRATCHPAD, _RELAUNCH_SEAT_LAUNCH...), AST node names,
 *    peer-delivery state. Nothing new on user/assistant records or the
 *    initialize reply.
 *  - Changelog, checked: SDK / `-p` mid-turn messages now count as the
 *    user's where flags aren't fetched; relayed text must be
 *    `isSynthetic: true`. Every stdin write is a person's prompt stamped
 *    origin human (claude-cli-engine.ts writeUserMessage) (a). Skills from
 *    MCP servers (`server:skill`): typed ones pass through; the `/` menu's
 *    catalog is probed in a tmpdir (commands-catalog.ts), so project MCP
 *    servers' skills won't be listed there. Minor, not taken.
 *    `--model default` now steps down instead of erroring: we omit
 *    --model for default (in our favor). `/permissions` refuses rules
 *    skipped at start: CLI-side, no rule-syntax change. Task id reuse fix,
 *    hook output truncation at ~50k chars, permission-rule wildcard
 *    freeze, CLAUDE.md re-sent after EnterWorktree: all in our favor.
 *  - Changelog, inert: Bedrock/Vertex/Foundry/Mantle alias and step-down
 *    changes, gateway list, OTel, Cyber Verification tier header, auth
 *    login exit code, Code Mode, computer use, voice, self-hosted runner,
 *    Remote Control, Windows/Linux, VS Code and terminal-UI fixes.
 *
 *  Script + prompt: no change needed; the hook gap and the two control
 *  schemas were all visible.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - easel: never offered to OmniFex sessions (no UI surface, see the
 *     2.1.331 block). Re-check only if OmniFex sends `ui_attach`, or if
 *     easel's session.start drops the surfaces gate.
 *   - Held peer messages: decide_held_peer_message offered (c); first real
 *     `peer_message_hold` decides whether to build the card. Delivered ones
 *     now draw (2026-11-24): a peer message is a `user` record, isMeta,
 *     `origin {kind:"peer", name, from, fromMode, body}`, turnOrigin "peer";
 *     userKind `peer-message`, kind `user.peerMessage`, and it anchors a turn
 *     for turnDelta / lastTurnThinkingTokens. An idle session starts a turn
 *     on receipt.
 *   - `command_lifecycle` (stdout-only, only for commands that carry a uuid:
 *     peer messages, never OmniFex's own prompts) drew "Unrecognized record";
 *     now kind `queue-lifecycle`, Expanded only. The script missed it because
 *     its record checks read only what the CLI writes to disk; it now reads
 *     the CLI's forwarded-frame table (`extractStreamFrameTypes`).
 *   - `conversation_reset` (b, not fixed): probed 2.1.332, a typed `/clear`
 *     in a stream-json session emits it with a NEW session_id. OmniFex does
 *     not intercept typed `/clear` (its Clear button restarts instead), so
 *     the frame draws Unrecognized and the tab keeps tailing the old
 *     transcript. Intercept `/clear` or follow the new id.
 *   - `tool_use_summary`: forwarded, no kind; emitter gate not read yet.
 *   - Task ticker reload: first `appKeepsStatuses` / `task_list_statuses`
 *     in one of our sessions, check its JSONL for a persisted form.
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: check the first real one against contextLedger.
 *   - agent_note (2.1.331): first real one, decide on a dedicated line.
 *   - Idle compaction: verify the first real occurrence (2.1.314 block);
 *     2.1.332 fixed it being skipped for subscribers under their limit.
 *   - ui_notify: unverified against a real mod.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: not in 2.1.332.
 *   - Keychain expiry stop (2.1.329): first real occurrence confirms the
 *     auth-expiry banner fires.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): not fixed in
 *     2.1.332.
 * *
 * Last review: 2.1.330 -> 2.1.331 on 2026-11-23. Findings: none broken,
 * nothing to fix.
 *
 *  Changelog coverage: 2.1.331 (~75 entries; mostly Code Mode, Claude apps
 *  gateway, VS Code, terminal UI, Windows). Both ends installed. Script
 *  exit 0. Merge map (47), system subtypes (84), hook_event_name (33),
 *  control envelopes (5), control schemas (110), CLI flags (117), origin
 *  kinds (14), can_use_tool keys (30) identical. /usage anchors unchanged
 *  (`Estimated cost:` 2 -> 2). Coverage half: all none.
 *  - SDK requests +`prompt_draft_activity` (SDK's new
 *    notePromptDraftActivity()): we already send it since 2.1.326
 *    (queries.ts promptDraftActivity) (a). Same name is the +1 subtype
 *    literal.
 *  - Type literals +progress_reminder_sent: a harness-scoped attachment,
 *    sibling of silent_turn_reminder (chosen instead of it for some
 *    models, `clearAt: next_user_message`). Not in contextLedger IN_SCOPE,
 *    so it renders nothing, like the 190+133 silent_turn_reminder rows
 *    already in our transcripts (a). +anthropic_marketplace (plugin
 *    marketplace source kind), -tuple/-undefined (zod internals): inert.
 *  - Describe +`agent_note {to, about, text, source}` on the stdout
 *    `system`/`informational` frame a plugin writes when it leaves a note
 *    for an agent, "so a host can draw the note itself instead of showing
 *    `content`". Stdout-only; we draw informational from the JSONL
 *    `content`, which still carries the text (a). Possible (c) later: a
 *    dedicated note line; not worth it until one appears (0 so far).
 *  - Describe moves, none asking anything of us: SendMessage `priority`
 *    now/next/later; file_attachments +page_count; read_file
 *    upload_if_larger / file_uuid / rootId contracts; ToolHost outcome
 *    queries (ReadCalls); get_sandbox_dialog lists / setting-sources;
 *    mcp_call soft_error_result; BesidePrompt / BesidePromptList ui
 *    components (remote transport); plugin `optionalDependencies`;
 *    fileCheckpointingEnabled "in an SDK session only an administrator's
 *    false applies" (we never write it); startup-refusal reasons list;
 *    diff null reasons; Code Mode cut-output note.
 *  - Object keys +749 -75: env names (CLAUDE_CODE_DISABLE_RESPONSE_
 *    COMPRESSION, _LAZY_WORKTREE, _HOST_STARTED_AHEAD...), OTLP exporter
 *    names leaving, Bun crash-report keys. Nothing new on user/assistant
 *    records or the initialize reply.
 *  - Changelog, in our favor: Stop/SubagentStop hooks now see the last
 *    reply; a reply going silent mid-thinking is retried once; MCP calls no
 *    longer hang 30 min on malformed replies; /compact no longer loses
 *    summary text quoting XML tags; crash on a nameless tool call;
 *    `@file#10-12` attaches the range; Workflow agents' shells/MCP servers
 *    reaped.
 *  - Changelog, checked: PermissionDenied hook `retry: true` wording
 *    change (HooksEditor takes free text, inert); PermissionRequest hooks
 *    save `Skill(name:*)` rules beyond local settings and `Agent(model:*)`
 *    no longer blocks follow-ups: CLI-side permission fixes, no rule-syntax
 *    change, docs/permission-syntax.md unaffected; extraKnownMarketplaces
 *    auto-update by default from 2026-11-30 (we don't write it). Skill-tool
 *    `model:` gap not mentioned as fixed.
 *  - Changelog, inert: Code Mode on Bedrock/Vertex/Foundry, gateway OIDC,
 *    `claude doctor` connectivity, voice dictation, gen_ai span attrs,
 *    /diff, /bug, /install-github-app, Remote Control, Windows, VS Code and
 *    every terminal-UI fix.
 *  - Open items re-checked in both accounts' projects/: easel's flag is
 *    on (init lists plugin `cc-plugin-easel`), but OmniFex sessions never
 *    get the tool. easel's session.start registers `chart` only when
 *    `session.surfaces()` is non-empty, and a stream-json session with no
 *    `ui_attach` has none. Its prompt.section hook still appends "If a tool
 *    named mcp__easel__chart is available, call it..." to env_info, which
 *    is the text 37 of our transcripts carry. That line is NOT a tool
 *    listing. Probed 2026-11-23 in a scratch cwd: `-p` and
 *    `--input-format stream-json` (OmniFex's flags) both had the plugin
 *    loaded, no tool, ToolSearch "No matching deferred tools". Only a
 *    terminal (`entrypoint: cli`) session's deferred_tools_delta listed it.
 *    Its charts draw by replacing ToolUse / ToolResult through ui.render,
 *    which needs a drawing surface; OmniFex draws no mod UI. So charts in
 *    OmniFex = implement ui_attach + a ui_render tree renderer. (c), large.
 *    The 2.1.330 note "NO entrypoint gate, so stream-json sessions get it"
 *    missed the surface gate. appKeepsStatuses / task_list_statuses 0
 *    real (hits are review-session text), supersedesUuids 0, plugin_note 0.
 *  - progress_reminder_sent, for the agents UI: it is the ephemeral form
 *    of the silent-turn nudge ("The user hasn't heard from you in a
 *    while...", after 5 silent turns per tengu_hushed_lark or 60 s in the
 *    timed variant). It carries text + model only, no done/total and no
 *    agentId, and 0 of 319 transcripts with the reminder are subagent
 *    files. It cannot replace the bundled mod's progress tool.
 *
 *  Script + prompt: no change needed; every real line was visible.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - easel: never offered to OmniFex sessions (no UI surface, see
 *     above). Re-check only if OmniFex ever sends `ui_attach`, or if easel's
 *     session.start drops the surfaces gate.
 *   - Task ticker reload: first `appKeepsStatuses` / `task_list_statuses`
 *     in one of our sessions, check its JSONL for a persisted form of the
 *     statuses; a reloaded tab's panel is stale until then.
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: check the first real one against contextLedger's
 *     reading (plugin, rowUuid, content[]).
 *   - agent_note (2.1.331): first real one, decide on a dedicated line.
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: not in 2.1.331.
 *   - Keychain expiry stop (2.1.329): first real occurrence confirms the
 *     auth-expiry banner fires.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): not fixed in
 *     2.1.331.
 * *
 * Last review: 2.1.329 -> 2.1.330 on 2026-11-20. Findings: none broken.
 * One latent record (`host-row`) fixed.
 *
 *  Changelog coverage: 2.1.330 (~150 entries; mostly self-hosted runner,
 *  Code Mode, VS Code, terminal UI). Both ends installed. Script exit 0.
 *  Merge map (47), subtype literals (169), system subtypes (84),
 *  hook_event_name (33), control envelopes (5), SDK requests (55), CLI
 *  flags (117), origin kinds (14), can_use_tool keys (30) identical.
 *  /usage anchors unchanged (`Estimated cost:` 2 -> 2).
 *  - Record type +`host-row` ({sessionId, agentId?, timestamp,
 *    ranByToolUseId, ...}): one row per Code Mode script call, routed to
 *    the agent's file by agentId. Merge strategy `boundary-cleared`,
 *    replay `ignored`, stripped on hydrate beside repl-mode. (b) latent,
 *    FIXED: added to CLI_SIDECHANNEL_RECORD_TYPES with a test. Zero in
 *    both accounts.
 *  - Control schemas +`dictate` (host-recorded 16 kHz PCM -> text through
 *    /voice's service and sign-in; start/audio/stop, replies text/interim/
 *    done) and +`log_host_events` (VS Code extension telemetry relayed
 *    with the CLI's sign-in; refused where list_cloud_sessions is). Both
 *    host -> CLI offers. dictate is (c) if OmniFex ever wants voice input
 *    without its own speech service; log_host_events not for us.
 *  - bypass_auto_switch describes (launch in bypassPermissions started in
 *    auto, held bypass, answers_bypass): "Honored only on the session's
 *    first initialize ... in the VS Code extension. ABSENCE fails closed:
 *    the session keeps the mode it was launched with." We never set it,
 *    so Restart in Bypass is unaffected (a).
 *  - easel (changelog "built-in mod that draws charts"): `cc-plugin-easel`,
 *    isAvailable = flag `tengu_joyful_otter` (default false) && macOS/
 *    Linux && no enterprise MCP config && not hipaa/zdr. NO entrypoint
 *    gate, so stream-json sessions get it when the flag flips. Hooks
 *    session.start / prompt.section / tool.call / ui.render; registers
 *    `mcp__easel__chart` via tool.register. Not present in this 2.1.330
 *    session (flag off). Open item below.
 *  - Describe moves: can_use_tool / permission request `mcp_skill` (+name,
 *    address, description, version key) when the Skill tool asks before
 *    loading an MCP server's skill: the card shows tool_name Skill + input
 *    as for any tool (a); remoteControlMetaKeys on sdkMcpServers config;
 *    connector_files line summary; page_texts / PDF rows in the
 *    project-doc uuid list; ui_attach later_answers / unhooked components
 *    (remote transport only); read_file offset/anchor wording; cloud
 *    session init wording; interrupt/still_queued wording; the comment
 *    reply's light-Markdown note; allowMcpSkills-style managed setting.
 *    None asks anything of a host like us.
 *  - Type literals: +not_forwarded (log_host_events result), +page_texts,
 *    +plugin-repository-refused (runner notice), -class (tokenizer). Inert.
 *  - Object keys +731 -345: env names (CLAUDE_CODE_FULL_SIGN_IN_LINK,
 *    _HOST_READS_NO_BASH_EDIT_DIFF, _MODEL_NOBODY_CHOSE...), VCS_* runner
 *    ops, axios/HTTP-status constants leaving. Nothing new on
 *    user/assistant records or the initialize reply.
 *  - Changelog, in our favor: --continue/--resume no longer open empty on
 *    a bad last timestamp; "still waiting for a background agent stopped
 *    just as it finished, in sessions run by an app or the SDK"; text and
 *    images added on a permission approval no longer dropped when the tool
 *    then fails; session files no longer grow by MB when MCP tool schemas
 *    are refused; user settings no longer lost on concurrent saves (we
 *    write settings.json too); freeze after compacting a long conversation.
 *  - Changelog, checked: skills with a `model` now leave subagents, forks,
 *    compaction and /recap on the session model (other than context:fork);
 *    the Skill-tool path ignoring `model:` (2.1.326 note) is not mentioned
 *    as fixed, so the upstream gap stands. More `rm` commands now ask:
 *    more cards, same path (a). Changed `deniedMcpServers` name entries to
 *    hide only the named claude.ai connector; we don't write it.
 *  - Changelog, inert: Enterprise Admin Console sign-in; max_tokens retry
 *    reverted back in; /mcp grouping; /stats local days; scheduled tasks
 *    30 days; prompt hooks accept model aliases (HooksEditor takes free
 *    text); Code Mode, self-hosted runner, Remote Control, VS Code, LSP,
 *    WebFetch, Bedrock, Windows/Linux and every terminal-UI fix. No
 *    permission-rule syntax change; docs/permission-syntax.md unaffected.
 *  - Open items re-checked in both accounts' projects/: host-row 0,
 *    hybrid-organization 0, appKeepsStatuses / task_list_statuses 0 real,
 *    supersedesUuids 0, plugin_note 0, real ui_notify frames 0.
 *
 *  Script + prompt: the script needed no change. The prompt's mods bullet
 *  now names the CLI's built-in mods (`cc-plugin-*`) and their
 *  `isAvailable` gates, which easel showed no pointer covered.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - easel: first session whose init lists `mcp__easel__chart`, check its
 *     ui.render output draws in OmniFex (Modern and Compact) and an
 *     auto chart under an MCP result doesn't show as an Unrecognized card.
 *   - Task ticker reload: first `appKeepsStatuses` / `task_list_statuses`
 *     in one of our sessions, check its JSONL for a persisted form of the
 *     statuses; a reloaded tab's panel is stale until then.
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: check the first real one against contextLedger's
 *     reading (plugin, rowUuid, content[]).
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: not in 2.1.330.
 *   - Keychain expiry stop (2.1.329): first real occurrence confirms the
 *     auth-expiry banner fires.
 *   - Skill-tool `model:` ignored (2.1.326, upstream): not fixed in
 *     2.1.330.
 * *
 * Last review: 2.1.328 -> 2.1.329 on 2026-11-19. Findings: none broken.
 * One latent record (`hybrid-organization`) fixed. One script blind spot
 * (can_use_tool keys) fixed.
 *
 *  Changelog coverage: 2.1.329 (~130 entries; mostly Code Mode, self-hosted
 *  runner, /code-review, Remote Control, VS Code, terminal UI). Both ends
 *  installed. Script exit 0. Merge map (47), subtype literals (169), system
 *  subtypes (84), hook_event_name (33), control envelopes (5), SDK requests
 *  (55), control request schemas (108), CLI flags (117), origin kinds (14)
 *  identical. /usage anchors unchanged (`Estimated cost:` 2 -> 2).
 *  - Record type +`hybrid-organization` ({organizationUuid, sessionId,
 *    agentId?}): the organization a "hybrid" sign-in (org reached through
 *    another provider / gateway) belongs to. Pushed with the session
 *    metadata beside isolation-latch / dev-mods, and into subagent files.
 *    Not in the merge map; `last-wins` by the same fallback as `repl-mode`.
 *    The CLI also counts a transcript holding one as non-first-party (with
 *    the bdrk/vrtx id prefixes). (b) latent, FIXED: added to
 *    CLI_SIDECHANNEL_RECORD_TYPES with a test. Zero in both accounts.
 *  - can_use_tool key +`auto_modes_check_raised`: set when an ask reaches a
 *    person after the auto-mode classifier's block/flag (or an over-long
 *    transcript) and decision_reason_type/code don't say `classifier`. The
 *    CLI's own test is type 'classifier' || code
 *    'classifier_transcript_too_long' || this flag. Not read by us; the
 *    card still shows decision_reason. Hardening TAKEN the same day:
 *    isEscalatedEdit sends a classifier-raised edit to the card in
 *    acceptEdits (isClassifierRaised, the CLI's own test), with tests.
 *    Only fires when the CLI is still in auto (a lost set_permission_mode).
 *  - Artifact `delete` asks carry `suppress_always_allow_rule` and
 *    `__artifactAsk.remember:"this_call"`: the tool's
 *    suppressesAlwaysAllowRule lists nearly every action, and a delete is
 *    "irreversible; every delete asks the user". So Allow once only is the
 *    CLI's design, not ours (a). Its description and decision_reason are
 *    the same sentence; the card drew it twice. FIXED: permissions.ts drops
 *    a decision_reason equal to the description, with a test.
 *  - Script blind spot: the can_use_tool extractor's `[^}]{0,900}` capture
 *    stopped at the main emitter's first `...mcpInfo&&{…}` spread, so it
 *    read 12 keys of ~30 and missed this one (and would have missed
 *    2.1.328's `requires_user_interaction` but for a second emitter).
 *    FIXED: bracket-aware `extractCanUseToolKeys`, with a test. `answer` /
 *    `ask` in its output come from a pass() call object: noise.
 *  - Describe moves: `server_policy_ask_only` no longer sent for Write/Edit
 *    default prompts or the outside-working-directory Read/Write/Edit ask
 *    (not read by us); `prompt_submit_outcome.no_verdict_kind`
 *    'hook_failed' / 'hook_timed_out' now carry Claude Code's own reason
 *    line (we don't read prompt_submit_outcome; the frame's content renders
 *    as before); get_usage `skip_behaviors` detached answers (we scrape
 *    /usage, never send get_usage); pasted_texts wrapping wording; agent
 *    message paging for Remote Control thin clients; client chat-column
 *    width; `show_to_auto_mode` on server-queued messages; first-party
 *    provider flag; managed-settings source codes; git diff display paths.
 *    None asks anything of a host like us.
 *  - Type literals: removed five_hour / seven_day / seven_day_sonnet /
 *    rate_limit_error as `type:` values = the internal mock-limits
 *    simulator's `exceededLimits` dropped; the strings remain (41/38/20/11
 *    occurrences), rateLimitType untouched. Added first_week / fork / goal /
 *    scheduled = /tasks rows; the rest (bracket, star, qmark...) are a glob
 *    tokenizer leaving. Inert.
 *  - Object keys +865 -282: env names (CLAUDE_CODE_SCRATCHPAD_DIR,
 *    _HOST_SHOWS_CONNECTION_NOTICE, _ENABLE_AUTO_MODE...), hybrid/gateway
 *    sign-in, picomatch CHAR_* constants leaving. Nothing new on
 *    user/assistant records or the initialize reply.
 *  - Changelog, in our favor: a removed plugin's MCP server no longer stays
 *    connected after `reload_plugins` in headless sessions (we send it);
 *    octet-stream PDFs/images from MCP no longer saved as .bin; Claude is
 *    told when an MCP server's tools failed to load; memory use of idle SDK
 *    sessions after long turns / --resume; ~/.claude.json no longer reset
 *    on a stalled read.
 *  - Changelog, checked: macOS Keychain read-but-not-write now "stops at
 *    expiry and says why"; our auth-expiry detector keys on the assistant
 *    `error:'authentication_failed'` (sessionDerivedState.ts), not wording,
 *    so it should catch it; unverified live. Managed-hooks load warning in
 *    non-interactive hosts goes through the existing warning system
 *    message; we have no managed settings. Stop/SubagentStop
 *    `background_tasks` lists Monitor as `monitor` (we read no hook input).
 *  - Changelog, inert: removal of 2.1.326's max_tokens auto-retry; saved
 *    scheduled tasks need rescheduling; /tasks contents; /usage credits
 *    wording (we parse windows and the % column, not the credits row);
 *    /model Default fix; autoCompactWindow on pre-warmed processes; headless
 *    rewind/fork ordering (we don't rewind); Agent `effort` for teammates;
 *    /auto-mode-setup; resumed "Rejected/Declined" labels (terminal UI);
 *    computer use safety rules (TUI-only for us); Code Mode, self-hosted
 *    runner, gateway, cloud, Remote Control, VS Code and every terminal-UI
 *    fix. No permission-rule syntax change; docs/permission-syntax.md
 *    unaffected.
 *  - Open items re-checked in both accounts' projects/: hybrid-organization
 *    0, real appKeepsStatuses / task_list_statuses 0 (2 review transcripts
 *    only mention it), supersedesUuids 0,
 *    plugin_note 0, real ui_notify frames 0.
 *
 *  Script + prompt: extractCanUseToolKeys replaces the regex capture. The
 *  prompt needed no change: its pointers all resolved.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Task ticker reload: first `appKeepsStatuses` / `task_list_statuses`
 *     in one of our sessions, check its JSONL for a persisted form of the
 *     statuses; a reloaded tab's panel is stale until then. Also confirms
 *     the live frame matches the schema taskTickerStatuses reads.
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: shape taken from the bundle; check the first real one
 *     against contextLedger's reading (plugin, rowUuid, content[]).
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: when it lands, check how its
 *     asks / denials reach the card (2.1.327 heads-up; not in 2.1.329).
 *   - Keychain expiry stop (2.1.329): first real occurrence confirms the
 *     auth-expiry banner fires.
 * *
 * Last review: 2.1.327 -> 2.1.328 on 2026-11-19. Findings: none broken.
 * One latent record (`api-request-resumed`) fixed. One baseline
 * (`task_list_statuses`). Task ticker statuses taken into the task panel;
 * acceptEdits now honors `requires_user_interaction`. Both landed the same
 * day.
 *
 *  Changelog coverage: 2.1.328 (~150 entries; mostly Code Mode, self-hosted
 *  runner, cloud/Remote Control, terminal UI). Both ends installed. Script
 *  exit 0. hook_event_name (33), control envelopes (5), SDK requests (55),
 *  control request schemas (108), CLI flags (117), origin kinds (14),
 *  subtype literals (169) identical. /usage anchors unchanged
 *  (`Estimated cost:` 2 -> 2).
 *  - Merge map +`api-request-resumed` (boundary-cleared): request replay for
 *    a paused request that resumed ({messageId, pausedRequestId,
 *    resumedRequestId}, plus the full request params on the main thread).
 *    The CLI writes it through the same recorder as `api-request`
 *    (`appendResumed`), behind the same `CLAUDE_CODE_ELEGANT_MEADOW` gate.
 *    Our spawns set that to 0, but terminal-spawned transcripts would draw
 *    "Unrecognized record" and be fully parsed by the readers. (b) latent,
 *    FIXED: added to CLI_SIDECHANNEL_RECORD_TYPES and to the
 *    isRequestReplayLine regex, with tests. Zero in both accounts.
 *  - `system` +`task_list_statuses` ({statuses:[{id,status}]}, stdout):
 *    comes from the new "task ticker". A small model (`task_ticker_step` /
 *    `_close` / `_confirm` query sources) marks TaskCreate items
 *    in_progress / completed with no TaskUpdate call, when a live `keeper`
 *    exists on the session. The TaskCreate result then carries
 *    `appKeepsStatuses: true` and tells the model "The app marks these items
 *    in progress and checks them off by itself... you don't need to call
 *    TaskUpdate". It doesn't draw for us: it is forwarded (stream-forward's
 *    deny-list), then dropped by isTaskLifecycleMarker's `task_` prefix.
 *    Baselined 'filtered'. GAP, FIXED (live half): taskList.ts followed
 *    only TaskUpdate, so the panel would go stale. `taskTickerStatuses`
 *    now applies the frame's statuses in stream order, and a later
 *    TaskUpdate still wins. A reloaded tab gets no stdout frames, so it is
 *    stale until we know whether the JSONL persists the statuses. What
 *    installs the keeper is in Bun bytecode and unread; only telemetry names
 *    `tengu_task_ticker`. Zero `appKeepsStatuses` / "The app marks these
 *    items" in both accounts outside this review's own transcript.
 *  - can_use_tool key +`requires_user_interaction` on the stdio schema
 *    (on the SDK permission message since 2.1.241). Describe: one-tap
 *    Approve/Deny must not be offered; "no stored grant or automatic
 *    approval may answer" classifier-blocked person-only asks, connector
 *    name spoofs, host-worded asks. OmniFex push has no approve action, and
 *    the card is a full surface. (a). Hardening TAKEN: acceptEdits'
 *    auto-allow (permissions.ts, isEscalatedEdit) now sends a flagged edit
 *    to the card. Unlikely to fire (no classifier outside Auto).
 *  - Type literals, inert: `dangerous_tool_use` (API stream flag status),
 *    `tool_offer_record` (deferred-tool offer bookkeeping), `repl_mcp_servers`
 *    (Code Mode note), `declared` (plugin `network` hosts, plugin
 *    validate), `usage`/`options*`/`details`/`desktop` (/plugin UI pages).
 *    The removals are minifier/UI renames.
 *  - Describe moves: peer-message hold / delivery notices / `--cloud`
 *    message_undelivered (remote); foreground agent auto-backgrounded when
 *    its permission prompt goes unanswered (model-facing text; we already
 *    draw background agents); member spend-limit field and managed-settings
 *    status (not read); connector_files line; sandbox allowWrite on Windows;
 *    plugin/MCP `network` hosts; mcp_tool hook onFailure; ReportFindings
 *    tool (/code-review); allowedMcpServers wording. None asks anything of
 *    a host like us.
 *  - Object keys +676 -1178: env names (CLAUDE_CODE_DISABLE_DEFERRED_TOOL_
 *    RESUME, _THINKING_RESUMPTION, _SHELL_MCP_SERVERS...), signals, CI
 *    names, DOM/zlib constants leaving. Nothing new on user/assistant
 *    records or the initialize reply.
 *  - Changelog, in our favor: auto-compaction rebuilds the system prompt
 *    the way /compact does; the model no longer says background agents run
 *    after an SDK interrupt; "Send now" in SDK hosts no longer reports a
 *    stopped web search as empty; subagent token counts no longer double
 *    retries; a mod saved just after a turn began no longer reloads
 *    mid-turn; a plugin toast no longer shows another plugin's text; the
 *    usage-credits error no longer names a rate limit (nothing of ours
 *    matches that text); faster resume of large sessions.
 *  - Changelog, inert: `mcp_tool` hooks `onFailure:"block"` (HooksEditor
 *    authors command hooks only and round-trips unknown keys);
 *    CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME (we defer no tools); auto mode
 *    for 4.6 models on 3P providers; 3P / telemetry-off behavior changes;
 *    managed PostToolUse no longer fires on refused calls (managed only);
 *    /usage plugin total at 2,000 tokens (we parse the % column, not
 *    totals); /code-review severity format; sandbox-start reporting;
 *    `CLAUDE_CODE_FORK_SUBAGENT=0` wait changes (we don't set it); Code
 *    Mode, self-hosted runner, cloud, Remote Control, VS Code, Linux and
 *    every terminal-UI fix. No permission-rule syntax change;
 *    docs/permission-syntax.md unaffected.
 *  - Open items re-checked in both accounts' projects/ (files since the
 *    2.1.327 install): supersedesUuids 0, plugin_note 0, real ui_notify
 *    frames 0 (3 files only mention it), api-request-resumed 0.
 *
 *  Script + prompt: `task_list_statuses` baseline. Prompt step 4 now says a
 *  `task_`-prefixed subtype is dropped by isTaskLifecycleMarker, so the risk
 *  is silent state loss, not a card.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Task ticker reload: first `appKeepsStatuses` / `task_list_statuses`
 *     in one of our sessions, check its JSONL for a persisted form of the
 *     statuses; a reloaded tab's panel is stale until then. Also confirms
 *     the live frame matches the schema taskTickerStatuses reads.
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: shape taken from the bundle; check the first real one
 *     against contextLedger's reading (plugin, rowUuid, content[]).
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: when it lands, check how its
 *     asks / denials reach the card (2.1.327 heads-up; not in 2.1.328).
 * *
 * Last review: 2.1.326 -> 2.1.327 on 2026-11-17. Findings: none broken,
 * no bugs, no opportunities taken. One script baseline (`shell_cwd`).
 *
 *  Changelog coverage: 2.1.327 (~200 entries, mostly terminal UI, cloud,
 *  Windows, VS Code). Both ends installed. Script exit 0. Merge map (46),
 *  hook_event_name (33), control envelopes (5), SDK requests (55), CLI
 *  flags (117), origin kinds (14), can_use_tool keys (11) identical;
 *  /usage anchors unchanged (`Estimated cost:` 2 -> 2).
 *  - `system` +`shell_cwd` (the only coverage line): emitted on stdout
 *    only when an initialize PostToolUse hook matcher carries
 *    `replacedByFrame: 'shell_cwd'` (`sendsShellCwd`), standing in for SDK
 *    callbacks that only read the shell's cwd. OmniFex registers no hook
 *    callbacks in initialize (grep). Zero in both accounts. Baselined
 *    'host opt-in' in UNDRAWN_SYSTEM_SUBTYPES.
 *  - Attachment +`agent_ask_notice` ({lines, open}): model-facing list of
 *    subagents waiting >= 30 s on a permission prompt ("Tell the user which
 *    agents are waiting"), gated `tengu_clever_pelican`. Context the model
 *    reads, not a source we account for; draws as nothing, which is right
 *    (the card itself is what the user answers). Not taken into
 *    contextLedger. Zero in both accounts.
 *  - Type literal +`nested_call_upstream`: self-hosted runner nested model
 *    access error. -mcp-tool-detail/-mcp-tools/-server-tool(s)/-property:
 *    /mcp UI screen names (the /mcp page relayout). Inert.
 *  - Control request schemas +3, all host -> CLI offers, none taken:
 *    `reload_connectors` (re-read claude.ai connectors, "only for the
 *    program that started this process, after something a person did";
 *    OmniFex has no claude.ai connector UI), `update_cloud_session` and
 *    `comparison_fork` (cloud / claude-code-server only).
 *  - Describe moves, all @internal or out of reach: cloud-session list /
 *    get / update fields (`spawn_user_message` "say who it is from",
 *    `message` "a fixed sentence of the CLI's own", waiting_connectors,
 *    runner_wait); task_started `prompt` now absent on resumed runs (we take
 *    the brief from the Agent tool input, subagentEvents.ts, never from
 *    task_started); handback_report `toolUseId` (we render no handback);
 *    Bash result `viewedImagePaths` and sandbox-relied flag (not drawn);
 *    initialize `settings` / `disallowedTools` via --initialize-fields
 *    (we pass neither); auto-compact window raise (Desktop flag settings);
 *    rewind_conversation restore_if_usage_limited reword; get_session
 *    messages `agent_id`; managed-plugin tier wording; SDK agent
 *    mcpServers deprecation; ListAgents cursor.
 *  - Object keys +644 -462: cloud sessions, runner, env-var names
 *    (CLAUDE_CODE_DISABLE_SHELL_HEAD_START & co.), hook-text kinds. Nothing
 *    new on user/assistant records, permission requests or the initialize
 *    reply we read.
 *  - Changelog, more asks reach our card (no code change; the decider
 *    forwards them): ExitWorktree asks before removing a worktree with
 *    possible unsaved work; a subagent resumed by a sibling follows the
 *    session's permission settings; "what counts as inside a working
 *    directory" narrowed + some symlinks refused; PowerShell (n/a macOS).
 *    No rule-syntax change, docs/permission-syntax.md unaffected.
 *  - Changelog, in our favor: /statusline no longer writes ~/.claude when
 *    CLAUDE_CONFIG_DIR is set; https_proxy bare host:port no longer
 *    refuses to start without a TTY (us); `claude -p` no longer hangs on a
 *    stalled model-settings fetch (summary-query); headless resume losing
 *    messages re-sent with the same UUID; compaction after a max-tokens
 *    cut losing a tool call; artifact refused after an SDK host approved
 *    it; background agent reported running while waiting 30 s on a
 *    permission prompt "in the SDK" (= agent_ask_notice); remote MCP
 *    retried for a day.
 *  - Changelog, heads-up: auto mode's billed-classifier fallback "is
 *    removed in an upcoming release; each action it would have checked
 *    will be asked about or denied" — more cards / denials in Auto when the
 *    classifier is unavailable. First-Bash "shell head start" now runs
 *    shell rc files before approval (CLAUDE_CODE_DISABLE_SHELL_HEAD_START=1
 *    opts out); not something we set.
 *  - Changelog, inert: --agents lost on plugin reload (we pass no
 *    --agents); --disallowedTools parentheses (we pass only `*`);
 *    `claude mcp add/remove` .mcp.json key loss (mcp.ts writes the file
 *    itself); mod $.model.complete usage-limit hang (omnifex-mod uses
 *    neither); attributionProject setting; /tui classic; /status broken-
 *    file list; /config, /export, /rewind, /plugin, /mcp, /hooks UI; cloud,
 *    self-hosted runner, Remote Control, Code Mode, Windows, VS Code and
 *    every terminal-rendering fix.
 *  - Open items re-checked in both accounts' projects/ (files since
 *    2026-11-10): supersedesUuids 0, plugin_note 0, ui_notify 0, idle-
 *    compaction system notice 0.
 *
 *  Script + prompt: `shell_cwd` baseline; prompt unchanged, every pointer
 *  resolved.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: shape taken from the bundle; check the first real one
 *     against contextLedger's reading (plugin, rowUuid, content[]).
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *   - Auto-mode classifier fallback removal: when it lands, check how its
 *     asks / denials reach the card (2.1.327 heads-up).
 * *
 * Last review: 2.1.325 -> 2.1.326 on 2026-11-16. Findings: one break
 * (/usage session cost label) and one latent permission gap (bypass asks),
 * both fixed the same day; two opportunities taken (prompt_draft_activity,
 * plugin_note).
 *
 *  Changelog coverage: 2.1.326 (~365 entries, almost all terminal UI).
 *  Both ends installed. Script exit 0. Merge map (46), hook_event_name
 *  (33), control envelopes (5), SDK requests (55), CLI flags (117), origin
 *  kinds (14), can_use_tool keys (11) identical; coverage half clean
 *  after the baseline below.
 *  - BREAK (b), FIXED: /usage session block renamed `Total cost:` ->
 *    `Estimated cost:` (same render fn as /cost; anchor 2 -> 0, no
 *    changelog entry). parser.ts read $0 and collectUsageDriftWarnings
 *    would warn on every scrape. Both labels now read (older CLI on another
 *    config dir); USAGE_ANCHORS gains `Estimated cost:`. Not yet seen in
 *    app_logs: 2.1.326 landed 22:57 the same day.
 *  - `system` +`late_allow_not_run`: a cloud (CCR) worker's report that a
 *    late Allow on a card kept up behind a new message won't run. Needs
 *    the input-only `keeps_request_id` on a user message, which OmniFex
 *    never sends (grep). Zero in both accounts. Baselined 'remote' in
 *    UNDRAWN_SYSTEM_SUBTYPES. Its stored twin `late-allow-ended` goes to
 *    the worker's retirement store, not the session JSONL.
 *  - Attachment types +`plugin_note` ("Note from the X plugin, not from
 *    the user", a mod's hooks appending a note to the model's context),
 *    +`prompt_as_file` (an over-long prompt saved to a file),
 *    +`whole_texts_withdrawn` (@-mentioned whole text withdrawn after an
 *    API size refusal). Zero of each in both accounts; our mods append no
 *    notes. (c) TAKEN: plugin_note is in contextLedger IN_SCOPE as kind
 *    `plugin-note` (one entry per rowUuid; a held note, content [] +
 *    heldContent, is skipped), so it gets a "Plugin notes" panel group and
 *    the inline "Plugin note — <plugin>" marker in Compact and Modern. The
 *    other two still draw as nothing.
 *  - SCRIPT GAP, FIXED: `SDK control requests` sees only the SDK's
 *    public `this.request(...)`, so two new @internal host -> CLI requests
 *    passed unseen. New `control request schemas` extractor (every
 *    `u({subtype:T("x")` schema, both directions): +2 exactly:
 *     - `prompt_draft_activity` ("the person is typing in the host's
 *       composer"; CLI may prepare the next request between turns).
 *       (c) TAKEN: FloatingPromptInput pings it on typing, throttled to one
 *       per 10 s per tab (src/lib/promptDraftActivity.ts) ->
 *       `session_prompt_draft_activity` -> queries.ts promptDraftActivity.
 *       Probed: 2.1.326 answers an empty success, 2.1.325 answers
 *       `unsupported_request`, after which that tab stops sending. The
 *       catalog lists it `wired`; the script's "no longer offers" check now
 *       reads the schema set too, since no SDK method sends it.
 *     - `set_message_waiting` (host holds a message until the turn ends;
 *       Claude Desktop Code sessions only). Inert.
 *  - LATENT (b), FIXED: "Changed some tool calls in bypass permissions mode
 *    to ask for approval". OmniFex bypass implies a bypass launch (the
 *    2.1.287 gate), so every ask that reaches the decider is one the CLI
 *    insists on, yet permissions.ts `autoDecisionForMode` allows all but
 *    `decision_reason_type: 'safetyCheck'`. 2.1.326 adds safetyCheck sites
 *    (hard links, `claudeSettingsFile`) and `other` ones ("holds more text
 *    than the permission check reads"); any `other`/`rule`/`hook` ask in
 *    bypass is overridden with nobody looking. Zero bypass
 *    permission.request rows since 2.1.326. Fixed: under Bypass every Claude
 *    ask reaches the card whatever its reason type; Codex approvals still
 *    auto-allow (docs/permission-syntax.md updated).
 *  - `/usage` changelog: "plan limit bars before session cost for
 *    subscribers" in fullscreen. Work has `tui: "fullscreen"` but is an
 *    enterprise render with no windows; Personal is classic. Latent: if a
 *    window precedes `Session`, windowBlock runs into the Session block
 *    (it ends only at the next window or contributing). Unverified; no
 *    fullscreen subscriber render captured.
 *  - Type literals, inert: hooks-module-not-running / manifest-field-
 *    ignored / plugin-subagent-status-line-deprecated (plugin diagnostics),
 *    program-status-viewers (agent-view IPC), search_retry (WebSearch
 *    progress), mcpb, unavailable.
 *  - Object keys +1474 -186: agent view, artifact live watch, cloud
 *    worker, memory-check timing, thinking titles, plugin manifest notes.
 *    Nothing new on user/assistant records, permission requests or the
 *    initialize reply we read (turnDelivery / sentAsUuid / thinkingTitles
 *    are request-builder internals).
 *  - Describe moves, @internal or inert: PreToolUse `whenUnanswered`;
 *    hook `origin` (desktop only) + backgrounded hook; mcp tools policy
 *    `always_deny` sparing mods; initialize `mcpServers` under
 *    --await-initialize (we pass --mcp-config; not needed); `onPersonsMachine`;
 *    cancel_async_message `message_uuid` (catalog: planned, never sent);
 *    task_notification `summary` (filtered); goal tool fields;
 *    startup_failure_reason list; Theme/Shader/AgentRow ui.render; files
 *    missing reasons; enableArtifact wording.
 *  - Changelog, inert or in our favor: resumed sessions losing turns
 *    after a crash / low memory; `claude -p` retry output (summary-query
 *    captures stdout, unchanged); --allowedTools rule-shape warning (ours
 *    are full `mcp__omnifex-brain__*` names); mod Box overflowX / Text
 *    maxLines (OmniFex draws no mod ui.render trees); hook `decision:block`
 *    holding more; malformed plugin.json fields now load; plan-mode
 *    compaction model; sandbox, Code Mode, PowerShell, Remote Control,
 *    cloud, self-hosted runner, VS Code, /login, /plugin, /rewind,
 *    fullscreen and every terminal-rendering fix.
 *  - Open items re-checked in both accounts' projects/: idle compaction
 *    (6 personal hits, all review prose), ui_notify (0), supersedes (0).
 *
 *  Script + prompt: new `control request schemas` extractor (+test);
 *  `Estimated cost:` anchor; late_allow_not_run baseline. Prompt step 3
 *  names the schema set, step 4's control-request bullet says new host ->
 *  CLI ones are offers to weigh.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 * *   - Fullscreen /usage order: capture a subscriber render with windows
 *     before `Session`; bound windowBlock at the Session header if so.
 *   - plugin_note: shape taken from the bundle; check the first real one
 *     against contextLedger's reading (plugin, rowUuid, content[]).
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 * *
 * Last review: 2.1.323 -> 2.1.325 on 2026-11-13. Findings: none broken;
 * one latent permission-card gap (Bash "Always allow" fallback), fixed the
 * same day.
 *
 *  Changelog coverage: 2.1.325 (139 entries); 2.1.324 has no entry. Both
 *  ends installed. Script exit 0. Merge map (46), subtype (167), system
 *  (81), hook_event_name (33), SDK requests (55), origin kinds (14),
 *  can_use_tool keys (11) identical; /usage anchors unchanged; coverage
 *  half all "none".
 *  - NOISE: type +confirm/+control_closed/+foregrounded/+log_defect/+read(_requested,_answered,_failed)/
 *    +write_answered/+write_failed/+subject_changed/+wake/+woke are the
 *    reducer of the new privacy/training-consent settings screen ("/login
 *    asks permission to change your privacy settings"). `control_closed`
 *    therefore shows as a new "control envelope" — the script's
 *    `type:"control_*"` regex can't tell a reducer event from a stdio
 *    envelope; it is not on the wire. +redraw is ui_render's act. -eval
 *    inert. Flags +--path (git config safe-flag list) / +--trusted-folder
 *    (count 0 as a quoted flag) are not CLI flags we pass.
 *  - GAP (b), FIXED: "Always allow" in SDK hosts now offers a rule
 *    only when saving it would allow that command again. permissions.ts
 *    `withDefaultRuleSuggestion` + `buildDefaultRule` insert
 *    `Bash(<first word>:*)` whenever the CLI's suggestions carry no rules,
 *    so for asks the CLI now deliberately leaves rule-less (compound
 *    commands, the new compound-command asks) OmniFex offers a rule the CLI
 *    judged useless — and broader (e.g. `cd:*`). The CLI signals this by
 *    omission, not `suppress_always_allow_rule` (describe unchanged).
 *    Confirmed in app_logs `permission.request`: 2026-11-08 compound
 *    commands got `Bash(f=$(grep:*)`. Fixed: buildDefaultRule invents no
 *    Bash rule; a Bash ask with no CLI rule and no folder grant goes to the
 *    card as suppress_always_allow_rule (allow once / deny), so the card
 *    doesn't fall back to a bare `Bash`. Card copy names both reasons.
 *  - (a) applyFlagSettings: one invalid value no longer wipes earlier
 *    calls' flag settings; the call is refused with an error. Our two
 *    callers (queries.ts setEffort / applyPermissions) already catch;
 *    applyPermissions surfaces a warn notification. In our favour: an
 *    invalid rule in the permissions push used to drop the effort level.
 *  - (c) not taken: reload_plugins `refuse_if_busy` (queries.ts getPlugins
 *    reloads unconditionally on an explicit refresh); `api_error_type` on
 *    assistant/result errors (system.api_error card could key on it);
 *    `hook_no_verdict` on the existing warning frame (renders `content`
 *    as before). Zero occurrences of either in both accounts.
 *  - Describe moves, inert: settings/permission answers `withheld` (cloud
 *    connections only); startup_failure_reason config_file_invalid +
 *    backup fields; pluginDigests deprecated; managed-plugin hook order;
 *    recap/ask "key that cannot be masked"; voice-call text, MCP status
 *    reasons, remote-tool envelope, Theme image pieces, Windows sandbox
 *    backend, skill-save schema, archived flag, capabilities list.
 *  - Object keys +579 -59: consent screen, sandbox, artifact wake, MCP
 *    tasks internals. Nothing new on user/assistant records, permission
 *    requests or the initialize reply we read.
 *  - Changelog, in our favour / inert: resumed sessions no longer losing
 *    recent turns after an unclean exit; subagent model fixes; gateway
 *    context-length compaction; `$.model.complete`/`classify` now counted
 *    in cost (omnifex-mod uses neither, grep); sandboxed Bash follows the
 *    normal permission flow by default (more asks reach our card, no code
 *    change); read-only git outside trusted repos asks; scheduled tasks
 *    ask before skills with allowed-tools; all permission-rule fixes (no
 *    syntax change; relative `Read(./.env)` now also covers added dirs);
 *    Artifact permission fixes; MCP task/elicitation fixes; plugin .mcpb
 *    unpack location; CLAUDE_CODE_MAX_CONTEXT_TOKENS for unknown claude-*
 *    ids; auth/login/Console, Windows, Linux bwrap, Remote Control, cloud,
 *    self-hosted runner, VS Code, /stats, /insights, /voice, OTel.
 *  - Open items from 2.1.323, re-checked in both accounts' projects/:
 *     - Idle compaction: 5 personal hits, all review-session prose
 *       (assistant/user text), no record. Still unseen.
 *     - ui_notify: zero frames.
 *     - supersedes: zero `"supersedesUuids":[`.
 *
 *  Script + prompt: prompt's Permission rules pointer now names
 *  `buildDefaultRule` / `withDefaultRuleSuggestion` — a change in what the
 *  CLI suggests has no diff signal. Script unchanged (control_closed false
 *  positive recorded above, not worth a narrower regex).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 * *
 * Last review: 2.1.322 -> 2.1.323 on 2026-11-12. Findings: none broken;
 * two latent "Unrecognized record" cards fixed the same day; one latent
 * renderer gap left open (`supersedes`).
 *
 *  Changelog coverage: 2.1.323 (~295 entries). Both ends installed. Script:
 *  hook_event_name (33), control_* (4), SDK requests (55), origin kinds
 *  (14), can_use_tool keys (11) identical.
 *  - Merge map +`data-flow-records` / +`data-flow-incomplete` (accumulate),
 *    +`derived-from` (last-wins): per-tool-call data-flow provenance and the
 *    sessions this one derives from. Written only behind
 *    `tengu_pewter_grebe` + `allow_data_flow` (kge()); zero in both
 *    accounts' projects/. The CLI strips them on hydrate. FIXED: listed in
 *    CLI_SIDECHANNEL_RECORD_TYPES (+test) before the flag flips.
 *  - `system` +`voice_call_talk`: the stored form of a user message /
 *    queued_command with `origin.kind:"voice-call"` (a host's voice call),
 *    transcoded back on read; stdout carries the user form. OmniFex never
 *    stamps that origin; zero in transcripts. Baselined in
 *    UNDRAWN_SYSTEM_SUBTYPES ('host-only').
 *  - OPEN: assistant frame `supersedes` ("Remove the named messages when
 *    this one arrives") now also covers a response whose tool call could
 *    not be parsed (behind `tengu_calm_waffle`), not just refusal
 *    fallback. Stdout-only wrapper field; OmniFex renders main-session
 *    turns from the JSONL tail and honours `supersedes` nowhere (grep).
 *    If the discarded response stays in the JSONL, OmniFex shows it next
 *    to the retry (the [VSCode] entry fixing exactly that). Zero
 *    `"supersedesUuids":[` in either account. Not fixed: unverified
 *    whether JSONL keeps the discarded row or the stamp.
 *  - `type:` -`seven_day_opus`: rate-limits.ts names it explicitly and
 *    handles any `seven_day_*`; the label just goes unused. Inert.
 *    +`tool_results_cut`, +`linked_plugin_tools_note`, the `engine-range-*`
 *    / `autoupdate-blocked-by-engine-range` / `version-list-not-enabled` /
 *    `plugin-agent-setting-deprecated` plugin diagnostics, data-flow
 *    source kinds (`anthropic`, `claude_ai_connector`, `mcp_server`,
 *    `client_configured`...). Inert.
 *  - CLI flags -`--registry` (plugin marketplace add). We never pass it.
 *  - /usage "What's contributing to your limits usage" 1 -> 0: embedded
 *    changelog copy again (see 2.1.314); parser.ts matches both headings,
 *    "What's contributing to your usage?" still 3. Contributing-table
 *    fixes (per-subagent %, "ran N hours") change row text, not headers.
 *  - Object keys +6659 -218: almost all the bundled TypeScript compiler
 *    (`claude plugin validate` type-checks hooks modules) plus data-flow /
 *    Read-offset / ui-render internals. Nothing new on user/assistant
 *    records, permission requests or the initialize reply that we read.
 *  - Describe moves, @internal or inert: byte-offset reads (offset, etag,
 *    lossy, total_bytes) on the host file-read request; text_not_typed;
 *    turn-origin label; cwd fallback; host credential ask now on gateway
 *    403; ui.render Theme/Backdrop/Progress; managed settings in
 *    initialize; blockWrites/ReadsOutsideWorkingDirectories reporting;
 *    init.plugin_errors gains managed-settings plugins (we don't read it);
 *    nextStep recap/ask/actions tool schema; observers list; subagent
 *    status line deprecated.
 *  - Changelog, in our favour, nothing to do: /compact twice summarizing
 *    an unanswered message; resume joining an old interrupted message;
 *    `--permission-mode auto` / defaultMode auto now starts Manual when auto
 *    is unavailable (we send auto via set_permission_mode, which already
 *    rolls back refusals); subagent transcripts kept beside the session
 *    after a WorktreeCreate-hook worktree; Stop during UserPromptSubmit hook
 *    no longer an error in SDK sessions; null MCP tools entry; all the
 *    Bash/sandbox/permission-rule fixes (no rule syntax changed).
 *  - Hook heartbeat every 30s in -p/SDK: reuses existing frames (no new
 *    type/subtype literal); stream_event ping already passes events.ts.
 *  - Unknown model id now assumed 1M (was 200K): contextLimit.ts prefers
 *    the live CLI maxTokens; its 200K floor applies only before live data.
 *  - Inert: Code Mode (repl-mode already listed), plugin.json
 *    engines["claude-code"], plugin validate additions, usage-credits menu,
 *    CLAUDE_CODE_RESUME_HINT_COMMAND (TUI exit hint),
 *    CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES (opportunity to cut
 *    subagent summary spend, not taken), Perforce notice, auth/profile
 *    fixes, OTel, Windows, Chrome, Artifact, MCP UI, all Remote Control,
 *    Cloud, Self-hosted runner, [VSCode], web, Claude Tag, Code Review.
 *  - Open items from 2.1.322, re-checked in both accounts' projects/:
 *     - Idle compaction: still unseen.
 *     - ui_notify: still zero `ui_notify` frames.
 *
 *  Script + prompt: script baselines voice_call_talk; prompt step 4 gains
 *  "stdout-only fields with host obligations" (the `supersedes` gap was
 *  invisible to every check).
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 *   - `supersedes`: first `"supersedesUuids":[` in a transcript decides
 *     whether the renderer must drop the named rows.
 *
 *  Re-verified 2026-11-13: diff rerun (exit 0, coverage half all "none"),
 *  changelog still 294 entries for 2.1.323, review tests pass. Every
 *  ui_notify / idle_compact / voice_call_talk hit in personal projects/ is
 *  review-session prose, not a record; work projects/ has none. Zero
 *  supersedes / data-flow-records / derived-from in either account.
 * *
 * Last review: 2.1.321 -> 2.1.322 on 2026-11-10. Findings: none broken,
 * nothing to change.
 *
 *  Changelog coverage: 2.1.322 (1 entry). Both ends installed. Script:
 *  every set identical (merge map 43, type 860, subtype 166, system 80,
 *  hook_event_name 33, control_* 4, SDK requests 55, flags 116, origin
 *  kinds 14, can_use_tool keys 11, object keys 51132); /usage anchors
 *  unchanged; record coverage clean.
 *  - Fast mode on Vertex (global/us/eu), falling back to standard speed if
 *    Vertex refuses. The one describe move is its note: the `fastMode`
 *    settings key is ignored on Vertex ("use /fast each session"). OmniFex
 *    has no fast UI and sends no fastMode (grep); `apiProvider: 'vertex'`
 *    in api.ts is a type only. A fallback turn carries `usage.speed`, which
 *    pricing.ts (`resolveRates`) already keys on, so it bills standard.
 *    Already handled / inert.
 *
 *  - Open items from 2.1.321, re-checked in both accounts' projects/:
 *     - Idle compaction: no `system` record carries the notice text.
 *     - ui_notify: zero transcripts contain a `ui_notify` frame.
 *
 *  Script + prompt: unchanged — nothing in the range exercised a gap.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 * *
 * Last review: 2.1.319 -> 2.1.321 on 2026-11-09. Findings: one cost bug,
 * fixed the same day (Fable 5.2 priced as Fable 5); one opportunity taken
 * the same day (mods' `ui_notify` notifications).
 *
 *  Changelog coverage: 2.1.321 (~120 entries); 2.1.320 has no entry. Both
 *  ends installed. Script: merge map (43), hook_event_name (33), control_*
 *  (4), SDK requests (55), origin kinds (14), can_use_tool keys (11)
 *  identical; /usage anchors unchanged; record coverage clean.
 *  - Claude Fable 5.2 (`claude-fable-5-2`), now the default `fable`:
 *    $8/$40, $0.20 cache reads. No row of its own, so it substring-matched
 *    `fable-5` and priced at $10/$50 with $1.00 reads (5x on reads). One
 *    5.2 transcript already on disk. Fixed: SHIPPED_PRICING row (+tests);
 *    cost-chart shades step 5.1/5/Mythos 5 one lighter. Stored
 *    session_cost_daily rows re-price on the Cost Report's Rescan. Picker
 *    is the live initialize catalog, so 5.2 appears unaided;
 *    FALLBACK_MODELS (discovery-failed only) still lists Fable 5, left.
 *    "Saved Fable 5.1 picks move to `fable`" is CLI-side settings
 *    migration; an explicit --model claude-fable-5-1 from OmniFex still
 *    works.
 *  - `system` +`ui_notify` / +`ui_notify_cancel`: a mod's `$.ui.notify` /
 *    `cancelNotify` (text, title, key, delay_ms / at up to 7 days,
 *    cancel-on-return, plugin + source). Emitted only when the host sets
 *    CLAUDE_CODE_NOTIFICATIONS_HOST and the transport is local; without it
 *    a mod gets "no_surface". TAKEN 2026-11-09: claude-cli-engine.ts sets
 *    the env (interactive spawns only); sessions/mod-notifications.ts maps
 *    frames to `claude-notification` with a derived id
 *    (`mod:<session>:<source>:<key>`) and `deliver_at`; cancels and a user
 *    send (until_back) become `claude-notification-remove` → native
 *    `notify:remove`. The Mac app books delayed ones with
 *    UNTimeIntervalNotificationTrigger (fire after quit; default chime, not
 *    the configured sound). Rows classified, default Never. Web drops
 *    delayed ones. "Returns" = a user send, not tab focus. Settings ›
 *    Notifications › "Notifications from mods" (`mod_notifications_enabled`,
 *    on unless 'false') gates new ones per frame; cancels always pass.
 *  - `type:` +`connector_file_progress` (a `progress` data type; classifier
 *    takes every progress record as `progress`), +`permission_error` (API
 *    error type string, 403 model check), -`set-up`. Inert.
 *  - CLI flags +`--discard`: `claude plugin restore-set-aside` only. Inert.
 *  - Initialize reply +`other_hook_ask_outranks_host`, +`auth_conflict
 *    {token_source, api_key_source}` (@internal). OmniFex registers no
 *    PreToolUse hook of its own over the pipe; auth_conflict is the TUI's
 *    "both token and key" warning, worth a status-bar note one day. Inert.
 *  - Describe moves, all @internal or inert: thinking_duration_ms now also
 *    ends at an interrupt (display only); cache_read part of
 *    first_request_input_tokens; tool-list build count on result;
 *    background-command turn window; per-task Stop (`perTaskStopAffordance`
 *    / turn-only Stop; OmniFex's Stop unchanged); voice-call notes;
 *    plugin-hook chain flag; MCP per-tool deny; Theme instance; queued
 *    command fate; set-aside marketplace data; inner-Read image note;
 *    cancel_queued exception.
 *  - Object keys +479 -92: env names (NOTIFICATIONS_HOST, HOST_OWNED_
 *    CONFIG_DIR, BRIDGE_*, TOOL_PICTURE_SERVERS...), bash-parser renames,
 *    gateway/runner internals. None on user/assistant records or
 *    permission requests. Noise.
 *  - AskUserQuestion in -p/SDK denies a host answer setting `afkTimeoutMs`:
 *    OmniFex never sets it (grep). Inert.
 *  - Mods' own `$.tool.call` / `$.mcp.call` raise no permission prompt;
 *    session-written mods auto-on in auto/bypass, off in dontAsk; headless
 *    reloads `.claude/skills` mods on change. omnifex-mod unaffected.
 *  - In our favour, nothing to do: Bash/cp/mv permission fixes, fast mode
 *    falls back to standard speed, OOM while reading transcript (-p/SDK
 *    hang), project skills lost after worktree entry in SDK sessions, TLS
 *    EPROTO mid-reply, git status at start, PreToolUse ask/defer ordering,
 *    background agent report batching in headless auto mode, background
 *    output truncated past 1,000 chars, context estimate overcount.
 *  - Inert: remote-control --settings, MCP OAuth redirect, mcp login
 *    warning, NotebookEdit/Edit on network paths, /config auto default,
 *    FileChanged (Windows), --plugin-dir builtin, plugin updates per
 *    worktree, pkill in cloud, Chrome/computer use, hook output files,
 *    /desktop, WebFetch empty model, screen reader, MCP null sign-in,
 *    /model "More models", Max/Ultra wording, dataviz skill, managed
 *    extraKnownMarketplaces, layered policy, nested skills under plugins,
 *    OTel num_hooks, account email check, Artifact tool, workflows stop,
 *    all Gateway, Self-hosted runner, Remote Control, Cloud, [VSCode]
 *    entries.
 *  - Open items from 2.1.319:
 *     - Idle compaction: still unseen.
 *
 *  Script + prompt: unchanged — the coverage half flagged ui_notify, and
 *  the classifier now knows it.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *   - ui_notify: unverified against a real mod; first `$.ui.notify` seen in
 *     a transcript or reported banner closes it.
 * *
 * Last review: 2.1.318 -> 2.1.319 on 2026-11-07. Findings: none broken
 * today; one latent card fixed (`resume-head-vouch`).
 *
 *  Changelog coverage: 2.1.319 (~150 entries). Both ends installed.
 *  Script: subtype (164), system subtypes (78), hook_event_name (33),
 *  control_* (4), SDK requests (55), CLI flags (115), can_use_tool keys
 *  (11) identical; /usage anchors unchanged.
 *  - Merge map +`resume-head-vouch=boundary-cleared`: `{type, sessionId,
 *    sum}` appended to the transcript (onlyIfExists) vouching for the head
 *    a resume/tail-load read; filtered out on hydrate. Would have drawn
 *    "Unrecognized record: resume-head-vouch". Not on disk in either
 *    account yet. Fixed: CLI_SIDECHANNEL_RECORD_TYPES (+test).
 *  - `type:` +`claude_app_notice`: attachment "The user's latest message
 *    came from the Claude iOS app", Remote Control bridge only, behind
 *    tengu_rosy_llama. Not a context source we ledger; inert.
 *    +`mcp-server-connector-blocked`: plugin-loader warning (/plugin
 *    errors list). Inert.
 *  - `origin.kind` +`voice-call`: host-stamped on local stdin only
 *    (isSynthetic, shouldQuery false); OmniFex never sends it, and
 *    originInjectedKind would let it fall to the content rules. Inert.
 *  - Describe moves: disk-full writes-lost result now "exits with status
 *    0" (sessionWritesLost.ts already renders it); prompt-suggestion pause
 *    + "is anybody watching" stream-hold flag (only with
 *    CLAUDE_CODE_STREAM_EVENT_HOLD_MS); RESUME_INTERRUPTED_TURN plan-mode
 *    notice; re-send cost vs 5-hour limit (@internal, behind the TUI's
 *    "Resume this conversation?" price — NOT TAKEN, internal); connector
 *    id, voice-call, file attachments, SSH command hosts, skill-improvement
 *    edits, denyInsteadOfPrompting text. All inert or @internal.
 *  - Object keys +730 -213: env names (DISABLE_FEATURE_FLAGS,
 *    TRANSCRIPT_TAIL_LOAD, NORMALIZE_PREFIX_CACHE, GATEWAY_LOG_FORMAT...),
 *    CPU telemetry, app-bundle plist keys, runner/gateway internals. None
 *    on user/assistant records, permission requests or the initialize
 *    reply. Noise.
 *  - `permissions.denyInsteadOfPrompting`: a user who sets it gets
 *    denials instead of OmniFex permission cards (CLI-side, by design).
 *    Nothing to do; worth knowing when "it never asked" is reported.
 *  - `/rename` "new name may not last" is TUI text; rename_session reply
 *    shape unchanged. Inert.
 *  - In our favour, nothing to do: auto mode wrongly refused after a
 *    back-to-back model change + auto request (our set_model then
 *    set_permission_mode); text dropped from informational SDK messages;
 *    disk-full error surfaced to SDK hosts; leading-whitespace slash
 *    commands now run; 401 refresh storm across sessions; Bash
 *    quoted-word deny/ask, sed and env-prefix permission bypasses;
 *    `timeout DURATION` read-only prompts; `/context` grid no longer sent
 *    to Claude; MCP older-handshake connects; settings edits ignored
 *    right after a CLI write; subagent hand-back marker; lost background
 *    agent reports.
 *  - Inert: auto mode server/gateway env, MCP tasks + their env vars,
 *    /claude-api latency-optimize, DISABLE_FEATURE_FLAGS, gateway /usage
 *    spend, `ant auth login` billing warnings, /tasks earlier row, /loop
 *    keepalive change, PostToolUse after interrupt, `-p` auto-mode exit 1
 *    (summary-query runs no auto mode), NFS listing, /diff HEAD, /rewind,
 *    NotebookEdit, Write refusal, background Bash output, Monitor, plugin
 *    deps/update, model-name suggestion, /model "More models" (TUI),
 *    config-file legacy-name warning, `which` flags, nested skills under
 *    sandbox, --add-dir marketplaces, Chrome tools, artifacts, OTel, all
 *    Gateway, Self-hosted runner, Remote Control, [VSCode], [Cloud
 *    sessions], [Code Review], [Claude Tag] entries.
 *  - Open items from 2.1.318:
 *     - Idle compaction: still unseen (notice-text hits in three omnifex
 *       transcripts are quoted text, no system/compact record).
 *
 *  Script + prompt: unchanged; the coverage half caught resume-head-vouch.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 * *
 * Last review: 2.1.317 -> 2.1.318 on 2026-11-04. Findings: none broken
 * today; one latent card fixed (`repl-mode`), one subtype baselined
 * (`start_folder`), one script gap closed.
 *
 *  Changelog coverage: 2.1.318 (~85 entries). Both ends installed.
 *  Script: merge map (42), hook_event_name (33), control_* (4), SDK
 *  requests (55), CLI flags (115), origin kinds (13), can_use_tool keys
 *  (11) identical.
 *  - `type:` +`repl-mode`: `{type, replMode, typedEvents?, sessionId}`,
 *    re-appended with the session metadata when experimental Code Mode
 *    (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE / the CodeModeOptIn dialog) is on.
 *    NOT in the merge map, so the coverage half never asked about it; it
 *    would have drawn "Unrecognized record: repl-mode". Not on disk in
 *    either account yet. Fixed: CLI_SIDECHANNEL_RECORD_TYPES.
 *    Script gap fixed: extractSessionRecordTypes (every `{type:"x",…,
 *    sessionId:` literal) now feeds the record-type coverage check
 *    alongside the merge map; it flags repl-mode without the fix.
 *  - `system` +`start_folder` `{dev, ino}`: written only to a self-hosted
 *    runner's CLAUDE_RUNNER_ACTIVITY_FD (RemoteIO), never stdout; the
 *    runner drops it on read. Baselined in UNDRAWN_SYSTEM_SUBTYPES as
 *    remote.
 *  - `type:` +`message_pdf_reads` (attachment when a dropped PDF is read
 *    into the message; meta, not a context source we ledger),
 *    +`repl_mcp_needs_auth` (Code Mode attachment), +`repl_tool_call`
 *    (tool_progress data; already typed in src/types/jsonl.ts),
 *    +`local_script` (task-registry type for Code Mode scripts). Inert
 *    until Code Mode; no real records on disk (hits were quoted text).
 *  - `credential_expires_at` on every `result` (stream-json too) and
 *    `loginExpiresAt` in `claude auth status`. TAKEN 2026-11-04:
 *    login-expiry.ts caches `loginExpiresAt` per config dir (6h), channel
 *    account_login_expiry; the status bar marks the account within 10 days,
 *    the account popover and Settings show the date.
 *  - Startup-failure results: org_config_required_unavailable,
 *    org_config_refused and config_file_invalid now always write the
 *    zeroed error_during_execution result (no opt-in). A corrupt
 *    ~/.claude.json now fails the start instead of being reset. Handled:
 *    events.ts surfaces errors[0].
 *  - Describe moves: Stop `turn` uuids now also spare read-not-yet-queued
 *    messages on -p; still_queued lists them (we read neither); peer
 *    envelope body (Claude Desktop); Code Mode / REPL eval schemas;
 *    cleanup retention; plugin suggestion allowlist; one-tap approve.
 *    All inert or @internal.
 *  - Object keys +873 -43: Code Mode / REPL internals, CPU telemetry,
 *    model-copy-beside counters, env names (CONFIG_LOCK_WAIT_MS,
 *    REPLY_GATE_POLICY, RESUME_CACHE_WARM...), orphan-answer restore
 *    (`answerEventUuid`). None on user/assistant records, permission
 *    requests or the initialize reply. Noise.
 *  - "Record of your answer" to turn on session-written mods: no new
 *    record type or merge-map entry; dev-mods is already a sidechannel
 *    type. Inert.
 *  - In our favour, nothing to do: --continue after malformed tool call
 *    retries; macOS Bash memory stall; permission prompts answered by
 *    stray keys (TUI); Stop cancels a message sent right after a model
 *    change (headless); -p / SDK custom slash command failures now print;
 *    API error under a mod's turn.step no longer reports success; deleted
 *    transcript no longer re-created by an idle non-interactive exit;
 *    idle compaction no longer swaps in a non-summary; restarted session
 *    ordering fixes; NODE_EXTRA_CA_CERTS; -p stops rewriting
 *    ~/.claude.json; network-home config saves; "Not logged in" after a
 *    re-login elsewhere.
 *  - Inert: mod `$.model.fork` effort and prompt.submit attachments
 *    (omnifex-mod uses neither), auth status/-p stderr expiry warning,
 *    mantle assume_role, mcp add/remove lock, plugin token refresh/
 *    validate, stdio MCP probe pinning, allowedProviders, usage-credits
 *    notice, version cleanup, /remote-control, /design revoke, approved
 *    shell cwd after restart, connector unavailability, CLAUDE_ENV_FILE,
 *    image size errors, workflows resume, PushNotification dup, background
 *    shell runtime, setup-token, ~/.claude.json restore, MCP schema on
 *    early call, /bin/bash git commits, admin usage request, IDE extension,
 *    subagent model-switch/background shells/progress summaries,
 *    deniedMcpServers, /permissions dialog, managed-agents onboard,
 *    pre-2.1.286 thinking on resume, all Gateway, Self-hosted runner,
 *    Remote Control, [VSCode], [Cloud sessions], [Claude Tag], [Code
 *    Review] entries.
 *  - /usage anchors unchanged.
 *  - Open items from 2.1.317:
 *     - Idle compaction: still unseen (recent transcripts searched for the
 *       "Compacted using a summary written while" notice; hits were text).
 *
 *  Script + prompt changed: extractSessionRecordTypes feeds the record
 *  coverage check; prompt step 3 says so.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 * *
 * Last review: 2.1.316 -> 2.1.317 on 2026-11-02. Findings: one bug, fixed
 * the same day (`session-owner` Unrecognized card); one latent card, fixed
 * the same day (`session_writes_lost`).
 *
 *  Changelog coverage: 2.1.317 (~85 entries). Both ends installed.
 *  Script: hook_event_name (33), control_* (4), SDK requests (55), CLI
 *  flags (115), origin kinds (13), can_use_tool keys (11) identical.
 *  - `session-owner` (merge map +1, last-wins): `{type, accountUuid,
 *    organizationUuid, sessionId}`, stamped on every metadata re-append of
 *    a signed-in session. Already on disk in both accounts' transcripts, so
 *    every 2.1.317 session drew "Unrecognized record: session-owner". BUG,
 *    fixed: added to CLI_SIDECHANNEL_RECORD_TYPES. JSONL-only (not on
 *    stdout), so stream-forward's JSONL_CARRIED_TYPES needs no entry.
 *  - `subtype:` +1 `session_writes_lost`: `type:"system"` frame written to
 *    stream-json stdout once, at exit, when ENOSPC/EDQUOT lost transcript or
 *    ~/.claude.json writes (`{error_code, lost[], transcript_session_ids?}`).
 *    Was not in SYSTEM_SUBTYPES (orange Unrecognized card). Fixed: classified,
 *    kinded system.api_error, drawn as an error card (Compact) / error
 *    notice (Modern) by sessionWritesLostText.
 *  - `type:` +`widget_context_hint`: attachment for MCP App view states a
 *    remote client sends; isMeta, never from us. Not for contextLedger.
 *    -`file_unchanged`: the Read "unchanged since last Read" stub is gone
 *    (changelog agrees). Nothing in OmniFex referenced it. Inert.
 *  - /usage "What's contributing to your limits usage" 0 -> 1: the embedded
 *    changelog quoting the old heading, not the UI. parser.ts accepts both.
 *  - Describe moves worth naming: `blockReadsExemptPaths` /
 *    `workingDirectoriesAsGiven` (host-only settings, read only from
 *    --settings; we pass none; opportunity, not taken);
 *    `ultrathink_typed` + effort flag on user messages (host-stamped; we
 *    don't color ultrathink); turn-origin label "" now also means a person;
 *    model-refused warning names for host wording; Backdrop UI component;
 *    read_file utf-8 flag; managed-settings source codes; Cowork init
 *    fields; Bash tail paths; request-phase timings. All @internal or unread.
 *  - Object keys +631 -44: env names (DISABLE_NESTED_SESSION_ID, ENABLE_
 *    WRAP_UP, PERSONAL_HOOKS_OFF, HOST_SHORT_TEMP_DIRS, OTLP timeouts...),
 *    UI/ToolHost internals. None on user/assistant records, permission
 *    requests or the initialize reply beyond the above. Noise.
 *  - CLAUDE_CODE_DISABLE_NESTED_SESSION_ID / nested `claude -p` session id:
 *    gated on CLAUDE_CODE_CHILD_SESSION + a remote session id, cloud/runner
 *    only. summary-query.ts runs from the daemon, never inside a session.
 *    Inert.
 *  - "don't ask again" no longer offered on a mod's tool calls to SDK
 *    hosts: OmniFex takes rules from permission_suggestions
 *    (permissions.ts), so mod tools now get none. Matches CLI intent.
 *  - `claude -p` exits 1 on lost writes: summary-query already treats a
 *    nonzero exit as a failed run. In our favour.
 *  - In our favour, nothing to do: SDK session titles no longer lost when
 *    a message lands mid-generation; project effortLevel for pre-started
 *    sessions; double SIGTERM to shell children; subagent effort now per
 *    model (inert: we set session effort only).
 *  - Inert: /schedule connector warning, email-to-network check, SDK hook
 *    onFailure, OTel attrs/timeouts/proxy fixes, gateway cost API + IdP
 *    groups, desktop managed-settings notice, auto-mode subagent notice +
 *    gateway 403/422, auth status refresh, --from-pr paging, claude.ai
 *    permission prompt path, /loop wakeups, Artifact tool, skill sync,
 *    screen-reader, region-block error, compaction fixes, Bedrock env,
 *    TLS issuer, PDF pages, prompt-caching env, Grep/Glob partial, resume
 *    file-change dup, /remote-control text, agent teams, Ctrl+C, /feedback,
 *    Foundry, /design-sync, resume hint flags, SendMessage, plugin
 *    monitors exit, plugin-authoring share offer, all [VSCode], [Cloud
 *    sessions], [Remote Control], [Claude Tag], Gateway, self-hosted runner
 *    and Windows entries.
 *  - Open items from 2.1.316:
 *     - Idle compaction: still unseen.
 *
 *  Script + prompt changed: a `system subtypes` extractor and a coverage
 *  check for subtypes the classifier doesn't know, ratcheted by
 *  UNDRAWN_SYSTEM_SUBTYPES (36 baselined here as filtered / sdk opt-in /
 *  remote; a judgment, none seen on disk or reported as a card). The prompt
 *  also names the Modern fallback: a classified record Modern doesn't model
 *  draws as a Compact card. Recap (away_summary, /recap) got its Modern
 *  form (RecapLine) in the same change.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *
 * Last review: 2.1.314 -> 2.1.316 on 2026-10-31. Findings: none broken,
 * nothing to change. One open item closed (auto-mode denial category).
 *
 *  Changelog coverage: 2.1.316 (~55 entries). 2.1.315 has no changelog
 *  entry and was never installed. Both ends of the diff installed.
 *  Script: merge map (41), `subtype:` (162), hook_event_name (33),
 *  control_* (4), SDK requests (55), CLI flags (115), origin kinds (13),
 *  can_use_tool keys (11) identical; /usage anchors count-identical;
 *  installed-vs-OmniFex clean.
 *  - `type:` +1 `look`: a regex-parser AST node (`{type:"look", item,
 *    isNegative}`), not a record. Noise.
 *  - `bashEditDiffEnabled` describe now says "Default: off, except in auto
 *    and bypassPermissions modes". The resolver was already mode-gated in
 *    2.1.314 (only the inner gate moved to a `bash_edit_diff` flag); the old
 *    text was wrong, not the behaviour. bashToolResult.ts unaffected.
 *  - `ultrathinkAvailable` on get_settings `applied` ("hosts should color
 *    it only while this is true"). OmniFex neither colors `ultrathink` nor
 *    calls get_settings (cli-control-catalog.ts: planned). Not taken.
 *  - initialize reply gains pending elicitation requests (sibling of
 *    pending_permission_requests), for clients joining a live session. The
 *    daemon spawns every CLI it talks to, so initialize always precedes
 *    any elicitation; the live control_request path (ElicitationDialog)
 *    covers it. Inert.
 *  - Bash toolUseResult gains @internal `stdoutHoldsOutputEnd`,
 *    `memoryLimitNote`, `triggeredNote` (model-facing notes). BashWidget
 *    renders content, not these. Inert.
 *  - Other describe moves: send_now / api_error kinds / error_reason
 *    wording, remote-transport timing stats, scheduled-trigger wording
 *    ("routine" -> "scheduled task"), runner id, cloud-added MCP flag,
 *    UserPromptSubmit `source` wording. All @internal or unread by us.
 *  - Object keys +360 -16: env names (CLAUDE_CODE_DISABLE_ULTRATHINK,
 *    _SUBAGENT_EFFORT, _SESSION_BEGAN_AS_COPY + `--session-began-as-copy`
 *    server flag, _AUTO_MODE_FULL_CONTEXT, _MCP_SKIP_UNCHANGED_RELIST),
 *    Bash meters, pooled budgets, timing internals. None on user/assistant
 *    records, permission requests or the initialize reply beyond the above.
 *  - Fast mode on Opus 4.8 deprecated (removed 2026-11-30). OmniFex sends
 *    no fastMode (no fast UI); pricing.ts keeps the Opus 4.8 fast prices for
 *    history. Inert.
 *  - Opportunity, not taken: CLAUDE_CODE_SUBAGENT_EFFORT (subagent effort
 *    independent of the session's). Would be a spawn env knob.
 *  - In our favour, nothing to do: shell commands no longer orphaned when
 *    the CLI exits by itself; sub-agents keep an inherited model on wake;
 *    `claude -p` names why auto mode stopped a turn; compressed-response
 *    hang fix.
 *  - Inert: ultrathink kill-switch, gateway pooled budgets/layered
 *    policy/Bedrock input tagging/model checks/auth login, cross-cert drop,
 *    bash alias/SHELLOPTS/PowerShell hook fixes, Vertex/Bedrock family
 *    fallback, `--restricted` uploads, invisible-char Enter (TUI),
 *    managed autoMode.allow + `--settings` (we pass no --settings),
 *    AUTO_MODE_SERVER behind proxies, plugin headersHelper env,
 *    register_repo_root CLAUDE.md (we don't send it), Artifact rules,
 *    `/model <id>` warning, push-to-talk hint, Grep/Glob timeout, plan
 *    restore on resume, first-run text, Enterprise survey, /code-review
 *    card, /diff refresh, no-GitHub-remote wording, SSL error text,
 *    scheduled-task autoMode rule, server-managed settings approval, all
 *    [VSCode], [Cloud sessions], [Claude Tag], [Code Review], self-hosted
 *    runner and Windows entries.
 *  - Open items from 2.1.314:
 *     - Auto-mode denial `[Category]`: CLOSED. Real denials since 2.1.314
 *       read "... auto mode classifier. Reason: [Self-Modification]. ...";
 *       BLOCK_TEXT prefix holds.
 *     - Idle compaction: still unseen. The only transcript hits for the
 *       notice text are our own review conversations (user/assistant
 *       records), not the system notice.
 *
 *  Prompt: no change needed; every pointer resolved.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (2.1.314 block).
 *
 * Last review: 2.1.312 -> 2.1.314 on 2026-10-30. Findings: none broken;
 * one latent Unrecognized card (`ui_placed`), fixed the same day; idle
 * compaction now reaches our sessions by default.
 *
 *  Changelog coverage: 2.1.314 (~120 entries). 2.1.313 has no changelog
 *  entry and was never installed. Both ends of the diff installed.
 *  Script: merge map (41), hook_event_name (33), control_* (4), SDK
 *  requests (55), CLI flags (115), origin kinds (13), can_use_tool keys
 *  (11) identical; installed-vs-OmniFex clean.
 *  - Idle compaction, default ON for us. 2.1.312 gated the `one_hour`
 *    idle path behind a remote flag; 2.1.314 sets `rollout:()=>"on"`, and
 *    `idleCompaction` now "Defaults to true". The `sdk` query source arms
 *    `summarize` (no REPL host), so in an OmniFex session using the 1h
 *    cache, with >= 200K context (CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS,
 *    floor 100K) and auto-compact on, the CLI writes a summary in the
 *    background at ~90% of the cache TTL. If the cache has expired by the
 *    next prompt, that turn swaps it in: ordinary compact_boundary
 *    records, then a system notice "Compacted using a summary written while
 *    you were away · turn off with "idleCompaction": false in
 *    settings.json". No new subtype, and nothing is emitted while idle
 *    (the precompute is silent), so turn state is unaffected. Not yet seen
 *    in any transcript. OPEN: on the first real one, check the notice
 *    renders, the context meter drops, and whether the background call's
 *    spend shows up anywhere (it is a model call outside any turn).
 *  - `subtype:` +2. `ui_placed` is `{type:"system", subtype:"ui_placed",
 *    rows}`, pushed when a plugin calls the new `$.ui.place`. It has the
 *    same `Yd()` gate as `ui_panes`/`ui_log`, both of which reach us. It
 *    is absent from SYSTEM_SUBTYPES, so it would draw an orange
 *    "Unrecognized record: system" card. No mod we run calls `$.ui.place`
 *    (bundled omnifex-mod and ~/Repos/claude-skills/mods grepped). FIXED the
 *    same day with the ui_* pattern: SystemSubtype, SYSTEM_SUBTYPES,
 *    STREAM_BOOKKEEPING_SUBTYPES, and a default-Never kind in
 *    messageRenderingConfig. `placed` is the
 *    in-memory `persist:false` row behind it, not a stdout frame.
 *  - `type:` -1 `output_limit_note`: minifier noise. The attachment is
 *    still written and still hidden (summariseContextAttachment -> null).
 *  - `.describe()` +23 -9. `responseComparisonEnabled` (@internal, "two
 *    answers ... which is better") is a settings key only; nothing in the
 *    bundle reads it yet. `blockWritesOutsideWorkingDirectories`: a new
 *    permissions key, possibly worth a toggle, not taken. Startup-failure
 *    result `errors` wording; CLAUDE_CODE_STARTUP_FAILURE_RESULTS (host
 *    opt-in for structured startup errors; we don't set it); MCP
 *    `error_code` widened to needs-auth rows; one-tap Approve/Deny,
 *    set_model `error_reason`/`model`, `/send-to-project` tool, CFC flag,
 *    subagent park flag, Monitor wording. All inert: OmniFex reads none of
 *    them.
 *  - Object keys +491 -31: env names (CLAUDE_CODE_STREAM_EVENT_HOLD_MS /
 *    _MAX_LINE_BYTES are an opt-in stdout line batcher that we don't set),
 *    placed-row plumbing, send-to-project, cloud/runner internals. None on
 *    user/assistant records, permission requests or the initialize reply.
 *  - /usage: "What's contributing to your limits usage?" 1 -> 0 is the
 *    embedded changelog copy going away. The UI string was reworded in
 *    2.1.312, and the parser matches both. Other anchors count-identical.
 *  - Auto-mode denial text (changelog: "messages name the command"): the
 *    `Permission for this action was denied by the Claude Code auto mode
 *    classifier. Reason: ` prefix and its builder are unchanged, so
 *    permissionDenial.ts BLOCK_TEXT holds. No real 2.1.314 denial in
 *    either account yet; confirm `[Category]` on the first one.
 *  - `side_question` (standing list): unchanged.
 *  - In our favour, nothing to do: prompts containing `<bash-stdout>` /
 *    `<local-command-stdout>` are now acknowledged to a stream-json host
 *    (prompt echo reconciliation); `claude -p` startup failure exits 1
 *    with the error (summary-query.ts already treats non-zero as failure);
 *    sessions whose first prompt failed now get titled, and skill-started
 *    sessions get auto-titles; admin-capped effort lowers and retries
 *    instead of failing every turn (our effort picker can show the higher
 *    level); headless parent no longer keeps subagent tool results;
 *    `--setting-sources` exclusion fix (we pass it); PreCompact hook
 *    output capped at 10K chars (we install none).
 *  - Inert: gateway groups/guardrail_trace/Vertex hang, Bedrock images,
 *    Foundry fallback, tool_reference retry, TLS cross-signed roots, MCP
 *    signed-out fallback and logout, credential lock, ultrareview/remote-
 *    control trust, managed TLS/plugin/remote-settings fixes, usage-limit
 *    auto-continue cap, Ultracode, broken-reply cleanup, git index lock,
 *    markdown tables, /resume picker titles, /btw, SSH image paste, Monitor
 *    Bash hooks and `if` matching, auto mode no-verdict reporting, beta
 *    header retry, dotted model ids, Bash `which`, FORCE_HYPERLINK, git grep
 *    C locale, skills/plugins .trash, CRLF diffs, /permissions Recently
 *    blocked, vim/footer/agent panel/fullscreen TUI fixes, dataviz and
 *    claude-api skill updates, all [VSCode], [Cloud sessions], [Remote
 *    Control], [Claude Tag], self-hosted runner entries.
 *
 *  Prompt fixed in this pass: step 4 now covers new `system` subtypes. The
 *  coverage half checks record `type`s only, which is how `ui_placed` got
 *  past "installed vs OmniFex: clean". A scripted check was considered and
 *  dropped: 38 binary `type:"system"` subtypes are outside
 *  SYSTEM_SUBTYPES, and most are filtered upstream or never sent to a
 *  host, so the check would only produce noise.
 *
 *  OPEN ITEMS (carry forward; re-check each review):
 *   - Idle compaction: verify the first real occurrence (above).
 *   - Auto-mode denial `[Category]`: confirm on the first 2.1.314 denial.
 *
 * Last review: 2.1.311 -> 2.1.312 on 2026-10-27. Findings: one `/usage`
 * regression, fixed in the same change — the contributing header lost
 * "limits".
 *
 *  Changelog coverage: 2.1.312 (~40 entries). Both ends installed.
 *  Script: merge map (41), `type:` (850), `subtype:` (160),
 *  hook_event_name (33), control_* (4), SDK requests (55), CLI flags (115),
 *  origin kinds (13), can_use_tool keys (11) identical; installed-vs-OmniFex
 *  clean.
 *  - /usage: "What's contributing to your limits usage?" is now "What's
 *    contributing to your usage?" (3 -> 0 in the UI; the 1 left is the
 *    embedded changelog). The header is isUsageOutputComplete's "window list
 *    finished" signal and windowBlock's lower bound, so every subscription
 *    poll lost the fast path and paid the full quiet timeout. FIXED:
 *    usage-runner/parser.ts matches both wordings (older CLIs on another
 *    config dir still print the old one). Script: USAGE_ANCHORS carries
 *    both; any count drop now prints DROPPED, since the embedded changelog
 *    hid this one from the "0 means blind" rule.
 *  - `.describe()` +18 -5 (after lifting the script's 800-char cap, which
 *    had hidden the init `capabilities` text): AskUserQuestion annotations
 *    gain optional `unanswered: 'skipped'|'replied_in_chat'|'dismissed'`,
 *    gated on init capability `ask_user_question_unanswered_v1` ("send it
 *    only to a session that advertises this"; 2.1.312 always does). TAKEN
 *    the same day: claude-cli-engine.ts keeps `capabilities` in InitData;
 *    sessions/permissions.ts turns Cancel on the card into an allow with
 *    `dismissed`, and lifecycle.ts answers an open question as
 *    `replied_in_chat` before writing a chat message the user sends over
 *    it (user sends only, not auto-recap). Without the capability both stay
 *    as before (deny / message queues behind the card). `skipped` not used —
 *    the card has no per-question skip. `start_shell_task` (+ payload
 *    strings) is @internal cloud-session Bash; `--await-claim` parked
 *    spare; get_settings `applied` / effort wording ("next message"); shell
 *    CPU telemetry. Inert.
 *  - Object keys +239 -115: auto-mode classifier rewrite internals, effort
 *    `sentEffort`/`turnEffort` on the spinner and stream_event
 *    message_start (we don't read either), workshop/artifact removal,
 *    bytecode stats, OIDC `user_id_claim`. None on user/assistant records,
 *    permission requests or the initialize reply.
 *  - `side_question` (standing list): error strings, 660 s deadline and
 *    request literal unchanged.
 *  - Checked, inert: "5-hour limit" replaces "session limit" in limit
 *    messages — rate-limits.ts keys on structured `rateLimitType`, and
 *    `/usage`'s "Current session" anchor is unchanged (3 -> 3); effort
 *    named in transcripts as the level in force (we derive effort from our
 *    own control-change, not the transcript).
 *  - In our favour, nothing to do: an invalid command name no longer blanks
 *    `claude -p` output (summary-query.ts); first reply after resume no
 *    longer lost; Write won't clobber a huge CLAUDE.md seen only in part.
 *  - Inert: Claude apps gateway OIDC, click-to-send, VS Code managed
 *    settings, `paths:` skills after cd, pdftoppm race, /model + /effort
 *    cache wording, agent-view waiting/Ctrl+C/Ctrl+D, vim counts, /verify
 *    description, WebFetch cloud errors, Bedrock/Vertex/Foundry simple
 *    prompt and refusal fallback, cloud session names, hook concurrency
 *    caps (24 + 12), subagent autoCompactWindow, OTel mcp_server.name and
 *    safety_event, all [VSCode], [Cloud sessions], [Remote Control],
 *    [Claude Tag], [Code Review] entries.
 *
 *  OPEN ITEMS (carry forward; re-check each review): none.
 *
 * Last review: 2.1.310 -> 2.1.311 on 2026-10-26. Findings: one bug, fixed
 * in the same change — a new `tools-used` record drew an Unrecognized card.
 *
 *  Changelog coverage: 2.1.311 (~85 entries). Both ends installed.
 *  Script: hook_event_name (33), control_* (4), SDK requests (55), CLI
 *  flags (115), can_use_tool payload keys (11) identical; /usage anchors
 *  unchanged; installed-vs-OmniFex clean after the fix.
 *  - Merge map +1 / `type:` +2: `tools-used` (`last-wins`) —
 *    `{type, tools: string[], sessionId}`, the names of every tool the
 *    conversation has called, re-appended whenever the set grows (gated on
 *    an internal flag, on for us: 2 records already in this review's own
 *    transcript). FIXED: listed in CLI_SIDECHANNEL_RECORD_TYPES.
 *    `post_turn_memory` is a background-task type ("memory save", id prefix
 *    `p`) beside `dream` / `local_memory_import`, not a record type.
 *  - `subtype:` +2: `ui_prompt_paint` (mod composer decoration layer, sent
 *    by `sendUiHostRequest` only to a client that declares it answers it —
 *    we declare none of the `ui_prompt_*` family); `inherited_asks_settled`
 *    (cloud-worker handoff). Inert.
 *  - `origin.kind` +1 `coordinator`: not new in kind — messageKind.ts
 *    already maps it to `user.coordinatorMessage`. The new literal is the
 *    CLI stamping a subagent's opening prompt (and back-filling unstamped
 *    old ones in memory) as coordinator. 54 subagent transcripts carry it.
 *  - `.describe()` +29 -6: `modelUsage` gains
 *    `cacheCreationEphemeral5mInputTokens` / `...1hInputTokens` (costUSD
 *    now priced per TTL; optional, an undercount on sessions partly run on an
 *    older CLI; also in the saved cost-state and get_usage). TAKEN the same
 *    day: sessions/cli-usage.ts keeps the 1h figure and
 *    cost/unlogged-spend.ts prices the hidden 1h share (CLI 1h − baseline 1h
 *    − transcript 1h, bounded by the hidden total) at the 1-hour rate; the
 *    rest, and any older CLI's totals, stay 5-minute. Also: OAuth-token host request gains
 *    `kind:'sessions'` (only for hosts that set
 *    CLAUDE_CODE_SDK_HAS_SESSIONS_OAUTH_REFRESH — we don't), per-turn
 *    process CPU/stream telemetry on result, turn_handoff rewind, Artifact
 *    quickstart wording, subagent tools-used-before-summary line. Inert.
 *  - Object keys +613 -26: env-var names, runner/cloud/OTel plumbing,
 *    rewind/fork internals. None on user/assistant records, permission
 *    requests or the initialize reply.
 *  - `side_question` (standing list): error strings, 660 s deadline and
 *    request literal unchanged.
 *  - Entries in our favour, nothing to do: `-p`/SDK transcript ordering and
 *    taken-back messages; standard-context sessions compact instead of
 *    stopping on "Usage credits required for 1M"; interrupt no longer waits
 *    on an MCP resource read; SubagentStop no longer fires twice a minute;
 *    no retry of non-retryable requests; Write/Edit stall on huge diffs;
 *    late-connecting MCP tools reach subagents.
 *  - Checked, handled: stream-json now escapes DEL/C1/format chars as
 *    \uXXXX (JSON.parse unchanged); `[1m]` dropped from ids where it has no
 *    effect (unlogged-spend.ts strips any `[…]` suffix; contextLimit.ts
 *    falls back to the native window, and only native-1M ids lose it);
 *    `/usage` large prompt-cache-miss row under "What's contributing"
 *    (parser takes contributing rows generically).
 *  - Inert: self-hosted-runner flags, ultrathink/xhigh (interactive
 *    terminal only), Explanatory-style tip, CLAUDE.md long-list freeze,
 *    stale MEMORY.md after compaction, @ picker, worktree removal under
 *    background subagents, auto-mode wake turns, Bash/env-block wording,
 *    `claude mcp` scope/list fixes, Remote Control/cloud/Cowork entries,
 *    background-service/daemon messages, /effort, /ide, /rewind, /mcp,
 *    /teleport, /code-review wording, DISABLE_COMPACT, Bedrock/Vertex
 *    model catalog, CLAUDE_CODE_SYNC_SKILLS, startup-time and TUI fixes,
 *    all [VSCode], [Cloud sessions], [Claude Tag], [Code Review] entries.
 *
 *  OPEN ITEMS (carry forward; re-check each review): none.
 *
 * Last review: 2.1.309 -> 2.1.310 on 2026-10-24. Findings: none broken,
 * nothing to change. Second pass the same day: the first used hand-typed
 * rg; this one is the first run of the rewritten review prompt and
 * `npm run cli-review:diff`, which supersedes it.
 *
 *  Changelog coverage: 2.1.310 (27 entries). Both ends installed.
 *  Script: merge map (40), subtype (158), hook_event_name (33), control_*
 *  (4), SDK requests (55), CLI flags (115), origin kinds (12),
 *  can_use_tool payload keys (11) all identical; /usage anchors unchanged.
 *  - `type:` +1: attachment subtype `project_doc_reads`,
 *    {reads:[{docId, read:{method:"project_read", path, version?, content,
 *    created_at}}]} — claude.ai project documents read into the session on
 *    the user's behalf (the CLI also replays them to the model as synthetic
 *    tool_use/tool_result pairs: "You did not make them"). Pushed beside
 *    `context_sections` / `coordinator_context` / `date`. The first pass
 *    misread it as refused reads from reason strings that sit nearby but
 *    belong to wake subscriptions — read the schema, not the neighbours.
 *    Now folded by contextLedger.ts as kind `project-doc` ("Project docs"
 *    group; a changed doc replaces itself) with a transcript marker.
 *  - `.describe()` +4 -2: `logs_followup` initialize capability (host must
 *    not send `followup_*` survey events when absent — we send none);
 *    `@internal connectorId` on SDK-hosted MCP servers plus the
 *    sdkMcpServers describe naming it — we host none; VS Code feedback box
 *    "nor for a desktop session". All inert.
 *  - Object keys +268 -21: read in context, all inert — feedback-survey
 *    config (`logs_followup`, `followup_box`), projects reply-gate telemetry
 *    (`person_opened_turn`, `silent_turn`, `no_reply_only`), MCP meta schema
 *    (`status_nudge`, `prompt_reminder`), `project_doc_reads` telemetry,
 *    Chrome-tool rule hooks (`suggestedAllowRule`), TUI prompt model
 *    (`symlinkUnchecked` — the read-prompt symlink entry; the can_use_tool
 *    payload is unchanged), sandbox/cert/env plumbing.
 *  - `side_question` (standing list): error strings, 660 s deadline and
 *    request literal unchanged.
 *  - Inert entries: Monitor on Bedrock/Vertex/Foundry; effort-beta and
 *    mid-conversation system-message gateway retry; cleanupPeriodDays;
 *    dense-text compaction; symlink target in read prompts (TUI only);
 *    question auto-continue after external editor; Windows hook fix;
 *    auto-mode outside-cwd wording; -p/SDK compaction memory; mod Image in
 *    tmux/kitty; Linux sandbox AppArmor message; MCP elicitation-timeout
 *    error text (in our favour: we answer elicitations, and an unanswered
 *    one no longer invites a retry); all [VSCode], [Cloud sessions],
 *    [Claude Tag], [Code Review] entries.
 *
 *  CLOSED the same day: `PreModelSwitch` / `PostModelSwitch` added to
 *  HOOK_EVENTS (open since 2.1.251); merge-map type `progress` now has its
 *  own kind (`system.progress`, a side-line showing `data.type` and its
 *  scalar fields) instead of falling to an Unrecognized card — still never
 *  seen on disk.
 *
 *  Control requests: every SDK request is now classified in
 *  daemon/services/sessions/cli-control-catalog.ts (wired / planned /
 *  declined); the review script lists only ones the catalog has not
 *  classified. Wired this pass: stop_task and background_tasks (Stop and
 *  Move to background on the status bar's shell and agent rows),
 *  mcp_reconnect (MCP row ⋯ Reconnect) and mcp_oauth_callback_url (MCP
 *  sign-in from the iPad by pasting the redirect URL).
 *
 *  Also wired: claude_authenticate / claude_oauth_callback /
 *  claude_oauth_wait_for_completion — account sign-in now runs through a
 *  short-lived CLI (auth/claude-auth.ts) instead of the `claude auth login`
 *  pty, so the link opens in the browser chosen for the account and the
 *  iPad can sign in by pasting the code. Probed on 2.1.310 with an empty
 *  config dir: no `initialize` needed first; a bad code answers HTTP 400.
 *
 *  OPEN ITEMS (carry forward; re-check each review): none.
 *
 * Last review: 2.1.308 -> 2.1.309 on 2026-10-22. Findings: none broken;
 * MCP `sessionProxied` now gates row auth items (mcpServerActions.ts).
 *
 *  Changelog coverage: 2.1.309 (~85 entries). Both ends installed.
 *
 *  WIRE DIFF (unique literals): merge-strategy map, `hook_event_name` 33,
 *  `type:"control_*"` 4 — set-identical. turnOrigin sanitizer set
 *  identical. `/usage` parser anchors 19/40 present in both (unchanged).
 *  `subtype:` 156 -> 158 and SDK `this.request({subtype})` 54 -> 55:
 *  `submit_survey_feedback` (@internal host->CLI; the session-rating
 *  follow-up box, with `feedback_survey_config` sent only to sessions a
 *  VS Code / desktop host starts) and `turn_began_before_init` (self-hosted
 *  runner startup phase, stderr diagnostic). `type:` +5: those two, plus
 *  `slug` (artifact-tool rule field), `online` / `dialog_clients` (mod
 *  worker IPC) — none reach a session file or stdout. mcp_status gains
 *  `transport`, `urlHost` and `sessionProxied` (true for a claudeai-proxy
 *  connector with scope `claudeai`, "so a client offers no OAuth sign-in
 *  for it"); `config.type` is still `claudeai-proxy`, and mcp_authenticate's
 *  connector branch is unchanged (it still returns a claude.ai auth URL), so
 *  connectors keep Authenticate; only a proxied http/sse server loses it.
 *  Prompt-fill gains `cursor`. `_simulatedSedEdit` input removed (sed -i is
 *  a plain Bash prompt now) — OmniFex never read it. Object-key diff
 *  (+337) is runner, artifact, survey and sandbox plumbing; none on
 *  user/assistant records.
 *
 *  Entries in our favour, nothing to do: disabled MCP server no longer
 *  reconnected by a later permission prompt in SDK sessions (our ⋯ Disable);
 *  `/rename` names survive a non-interactive `--resume`; tool-output previews
 *  no longer split an emoji into an unparseable JSONL line. Inert: mod
 *  `turn.step` alias fix (our bundled mod has no turn.step), Desktop/VS Code
 *  bypass `rm` deny (entrypoint-gated), sandbox/worktree/permission-check
 *  hardening, TUI keys, VS Code / cloud / Slack / Code Review entries.
 *
 * Last review: 2.1.307 -> 2.1.308 on 2026-10-22. Findings: none — inert.
 *
 *  Changelog coverage: 2.1.308 (one entry: "Bug fixes and reliability
 *  improvements"). Both ends installed.
 *
 *  WIRE DIFF (unique literals): merge-strategy map, `subtype:` 156,
 *  `hook_event_name` 33, `type:"control_*"` 4, SDK `this.request({subtype})`
 *  54, `type:` 862, `.describe()` strings — all set-identical. turnOrigin
 *  sanitizer context byte-identical. `/usage` anchors unchanged. Object-key
 *  diff (+1/−3) is two-to-three-letter minifier identifiers. A full
 *  string-literal diff (53210 -> 53216) is entirely Bun runtime natives
 *  (`vm` contextCodeGeneration/contextName/contextOrigin options,
 *  ERR_MEMORY_ALLOCATION_FAILED, bundler strings, embedded commit hash):
 *  a runtime bump, no JS-level change. Nothing for OmniFex to do.
 *
 * Last review: 2.1.306 -> 2.1.307 on 2026-10-21. Findings: one timeout
 * fixed (`set_model`); otherwise inert.
 *
 *  Changelog coverage: 2.1.307 (~45 entries). Both ends installed.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 entries, `subtype:`
 *  156, `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54 — all set-identical. turnOrigin sanitizer
 *  set unchanged. `/usage` anchors (section headers, `% of usage`, stale
 *  marker) unchanged. `type:` +3/−2: `recorded_agent` / `subagent_history`
 *  are TUI agent-panel row kinds (gated by CLAUDE_CODE_SUBAGENT_HISTORY);
 *  `projects_thread_ask` is a new ATTACHMENT subtype (auto-mode "projects"
 *  thread asks, behind tengu_projects_* gates) — attachments classify
 *  generically and `summariseContextAttachment` returns null for unknown
 *  subtypes, so it renders nothing, no Unrecognized card. Object-key diff
 *  (+359/−43) is runner, sandbox, CCR, keychain and telemetry plumbing;
 *  none on user/assistant records. `.describe()` 2051 -> 2075: new
 *  @internal host->CLI control requests `list_cloud_sessions {user_initiated?}`,
 *  `get_cloud_session {session_id}`, `get_cloud_session_transcript`
 *  (cursor-paged), answered only over the launching program's stdin —
 *  an opportunity (cloud sessions in the Projects list), not drift.
 *  `set_model` now documents a success payload `{model?}`: the resolved id
 *  the next turn runs as (alias -> id, spelled like system/init's
 *  `model`), written by `claude -p`. queries.ts logs it as `response`
 *  already; nothing reads it yet.
 *
 *  Fixed:
 *   - "setModel() refused when the API took more than 5 seconds to
 *     confirm the model; Claude Code now waits up to 15 seconds". The
 *     registry default is 10 s, so a 10–15 s confirmation logged a failure
 *     for a switch the CLI then applied. queries.ts setModel now passes
 *     SET_MODEL_TIMEOUT_MS = 20 s.
 *
 *  Inert, checked: subagent transcripts' placeholder usage / empty
 *  stop_reason fix (improves the data session_subagent_meta reads — the
 *  authoritative totals come from toolUseResult anyway); background-command
 *  stop notice wording (we match no such text); unparseable tool-call
 *  retries; fork-subagent launch identity; `[1m]` alias under
 *  CLAUDE_CODE_DISABLE_1M_CONTEXT; MCP keychain/sleep/double-send fixes;
 *  /permissions Recently denied (TUI); `claude_code.safety_event` OTel;
 *  `/claude-api api-version`; axScreenReader settings scope; cloud,
 *  self-hosted runner, VSCode and Code Review entries.
 *
 * Last review: 2.1.304 -> 2.1.306 on 2026-10-21. Findings: one `/usage`
 * scraper boundary fixed (footer gains an `f to fix …` lead); otherwise
 * inert.
 *
 *  Changelog coverage: 2.1.305 (~40 entries) and 2.1.306 (2). 2.1.305 was
 *  never installed, so the wire claims diff 2.1.304 against 2.1.306.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 80, `hook_event_name`
 *  33, `type:"control_*"` 4, SDK `this.request({subtype})` 54 — all
 *  set-identical. turnOrigin sanitizer set unchanged. `subtype:` and
 *  `type:` each gain only `"checkpoint_done"`: an ephemeral `system`
 *  event the CCR client-event uploader enqueues for a cloud viewer
 *  (`yieldRowsForViewer`) — never on our stdout or in JSONL. Object-key
 *  diff (+~290/−23) is plugin-validate codes (HOOKS_*, MANIFEST_*,
 *  README_*…), sandbox profile grants, CCR flush policy, telemetry
 *  fields, /usage recommendations — none on user/assistant records.
 *  `.describe()` 2046 -> 2051: the @internal CCR one-shot shell-command
 *  input was removed (we never sent it); `get_usage` behaviors gain
 *  `recommendations[] {key,pct,title,detail}` and `fix {keys,messages}` —
 *  additive, and cli-usage.ts:59 asks with `skip_behaviors: true`.
 *
 *  Fixed:
 *   - `/usage` "Improved: each warning is now a one-line fix … `f`
 *     applies the fixes". The contributing entries render as one row
 *     each (`<pct>%  <title> · <detail>`, no blank line between), and
 *     when any is fixable in the session the footer becomes
 *     `f to fix all N · d to day · w to week`. `tables_footer` was
 *     anchored on `d to day` at line start, so it stopped matching: the
 *     window-less (Work/enterprise) fast path never fired and the last
 *     table lost its end bound. parser.ts now allows the optional lead.
 *     Rows still parse (each starts with `NN%`); the headline now holds
 *     the whole row and detail is usually empty — UsageDetailPopover
 *     renders that fine. Preamble now "Approximate · sessions on this
 *     machine only" / "Last 24h · shares overlap" — ignored, as before.
 *     READY_MARKERS / ESC_DISMISSIBLE anchors unchanged.
 *     Confirmed on a live capture (`f to fix 1 of 2 · d to day · w to
 *     week`), now fixtures/usage-2.1.306-render.raw. The capture needed
 *     scripts/probe-usage-runner.ts rewritten to drive the real runner:
 *     the old .mjs re-implemented startup and captured 0 bytes on 2.1.306.
 *
 *  Checked and inert:
 *   - `/usage` rows cut off in narrow terminals: we scrape at 200 cols.
 *   - Startup warnings to the debug log, no-op permission rules shown as
 *     banner warning rows: TUI only; the scraper keys on the footer.
 *   - setMcpServers same-name replacement: we never send it.
 *   - Subagent fallback model naming: model text only; SubagentBar reads
 *     model from subagents/agent-*.jsonl.
 *   - /effort and /autocompact vs `modelOverrides` casing: no
 *     modelOverrides in OmniFex.
 *   - Tool-search retry on gateways, "prompt is too long" with many MCP
 *     tools (2.1.306): free wins, nothing to change.
 *   - Bare-repo worktree base / subagent worktree cleanup, ENOSPC
 *     message, Workflow journal resume, cloud/teammate compaction
 *     notice, `allowedMcpServers` + managed-mcp, Desktop-mounted plugin
 *     allowed-tools, sandbox.allowNestedUserNamespaces,
 *     RETRY_WATCHDOG_USAGE_LIMIT_RECHECK_MS, screen-reader setting scope,
 *     /artifacts confirm keys, mod Image/iTerm2 and dock width, MCP
 *     consent Enter, Remote Control, self-hosted runner, VSCode, Cloud,
 *     Claude Tag, Code Review, `claude -p` in cloud sessions: not used by
 *     OmniFex.
 *
 * Last review: 2.1.303 -> 2.1.304 on 2026-10-19. Findings: none broken;
 * two optional opportunities (get_context_usage row ids, mod
 * `decider:"person"`).
 *
 *  Changelog coverage: 2.1.304 has ~75 entries. Both endpoints installed,
 *  so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map, `subtype:` 155,
 *  `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54 — all set-identical. turnOrigin value set
 *  unchanged. `type:` gains only `"passed_by"`, a hooks-worker ->
 *  host postMessage (never on stdout or in JSONL). Object-key diff
 *  (~590 new keys) is usage-credit offers, sandbox proxy, surveys,
 *  settings.read layers, cloud/Remote Control — none on user/assistant
 *  records. `.describe()` 2175 -> 2188: new `get_context_usage` fields
 *  (a stable per-row id "match a particular row on this", an
 *  `mcp_instructions` row by server, skill/agent file paths, pluginId);
 *  ui_press `answers_press` / drawing; keep_alive may carry
 *  `startup_mark` only when CLAUDE_CODE_SDK_READS_STARTUP_MARKS is set
 *  (we don't); sandbox-runtime options.
 *
 *  Checked and inert:
 *   - `/usage` stale banner suffix "(rate limited — try again in a
 *     moment)" now "(rate limited until <time>)" when the reset is known.
 *     usage-runner/parser.ts STALE_MARKER anchors on the "Showing
 *     last-known usage" prefix only, so safe; the parser.ts:198 comment and
 *     test fixtures still show the old suffix (cosmetic).
 *   - Resume-cost warning on Pro/Max: `/resume` local-jsx dialog in the
 *     TUI; OmniFex resumes with `--resume` over stream-json, never sees it.
 *   - "Plugin ran first and skipped your mod's hook" line: a live-only
 *     `system:ui_log` under the skipped mod's name (already rendered as a
 *     mod log line). It fires for the bundled `omnifex` mod on the Work
 *     account: the built-in `cc-plugin-sec-default@builtin` seats itself
 *     outermost under managed settings / Team & Enterprise and passes
 *     `prompt.compose` on past us, so omnifex-mod's MAIN_HINT section is
 *     not added there. Likely pre-existing — 2.1.304 only made it visible.
 *     Progress still gets called in Work sessions (the tool is registered;
 *     only the system-prompt nudge is lost). The order is a managed-settings
 *     plugin-order list, not ours to change.
 *   - Mod `tool.check` `decider:"person"` / `e.isReadOnly`: additive;
 *     omnifex-mod/hooks/register.ts:57 returns plain `allow` for its own
 *     tool.
 *   - Compaction summary now lists earlier tool names (`toolNamesUsed`
 *     folded into the isCompactSummary text) — text only.
 *   - Write result paths `~/…` instead of `../../…`: WriteWidget ignores
 *     the result text.
 *   - Auto-mode classifier context no longer stored per request: shrinks
 *     JSONL; we never read it (classifier cost was already invisible).
 *   - Model switch / messages / interrupts no longer wait behind a context
 *     usage check in SDK sessions; faster resume of large compacted
 *     sessions in headless mode — both free wins for our host.
 *   - CLAUDE_CODE_EFFORT_LEVEL / AUTO_COMPACT_WINDOW / TRANSCRIPT_LOCAL_GC,
 *     --max-turns, --worktree, sandbox, Remote Control, VSCode, Cowork,
 *     Claude Tag, Code Review, /auto-mode-setup, /claude-api, tool search
 *     behind ANTHROPIC_BASE_URL (we only pass it through), settings.read
 *     layers, skill-hook caps: not used by OmniFex.
 *
 * Last review: 2.1.302 -> 2.1.303 on 2026-10-19. Findings: none — no
 * OmniFex impact.
 *
 *  Changelog coverage: 2.1.303 has one entry, "Bug fixes and reliability
 *  improvements". Both endpoints installed, so the binary diff is the
 *  review.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, `subtype:`
 *  155, `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54, double-quoted `.describe()` 2034, `type:`
 *  1007 — all set-identical. turnOrigin value set unchanged. `/usage`
 *  anchors count-identical.
 *
 *  The only real change: TLS root-certificate handling. Three SHA-256
 *  hashes added as a root deny list; deny-listed roots are cut out of the
 *  system store and of `NODE_EXTRA_CA_CERTS` (new warnings when a file's
 *  denied roots are nested too deeply to cut, and when no roots remain);
 *  `stores=system` without a system CA API now falls back to bundled roots
 *  instead of "deferring to runtime". OmniFex never sets
 *  `NODE_EXTRA_CA_CERTS` or CA options (grep: zero hits outside this
 *  file), so inert. The rest is minifier renaming.
 *
 * Last review: 2.1.301 -> 2.1.302 on 2026-10-17. Findings: one cost
 * double-count, from fork subagents now reaching OmniFex sessions (fixed).
 *
 *  Changelog coverage: 2.1.302 has ~70 entries. Both endpoints installed,
 *  so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, `subtype:`
 *  155, `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54 — all set-identical. turnOrigin value set
 *  unchanged. Record-key diff is Node-builtin identifier noise only.
 *  Double-quoted `.describe()` changes: two rewordings — the Agent
 *  `run_in_background` note (fork gate -> "forced into the background")
 *  and an artifact quickstart kind. No host obligation. `/usage` anchors
 *  count-identical; `cache write` 40 -> 41 is occurrence drift.
 *
 *  BUG — fork subagents ("on by default in `claude -p` and the Agent SDK";
 *  2.1.301 gated them off when non-interactive, so this is the first
 *  release they reach OmniFex sessions). Probed live: a fork writes
 *  `subagents/agent-<id>.jsonl` (meta `agentType:"fork"`, `isFork:true`)
 *  starting with a `fork-context-ref` record (already in
 *  cliSidechannelRecords.ts), then a COPY of the parent's assistant record
 *  that issued the Agent call — same `requestId` and `message.id`, full
 *  `usage` (~70K cache read in the probe) — then a synthetic tool_result
 *  ("Fork started — processing in background") + `<fork-boilerplate>`
 *  directive. session-cost-core.ts and cost-history.ts run
 *  `extractDedupedUsage` per file, so that parent turn is priced twice:
 *  once in the main loop, once under `bySubagent[forkId]`. FIXED in the
 *  same pass: usage-extract.ts `extractSessionUsage` dedupes requests
 *  across the main file and every subagent file (main loop owns a shared
 *  request), used by both callers.
 *
 *  Checked and inert:
 *
 *   - `CLAUDE_CODE_AUTO_MODE_MODEL` (client-side classifier only):
 *     opportunity against the invisible classifier spend, not a bug.
 *   - `-p` / SDK sessions with no permission mode start in `default` on
 *     third-party providers: claude-cli-engine.ts passes
 *     `--permission-mode` whenever the user picked one; first-party
 *     accounts unaffected.
 *   - A subagent's own Agent calls now foreground by default in `-p`:
 *     subagentStreams.ts handles both shapes. Desktop/VS Code background
 *     forcing does not apply to stream-json hosts.
 *   - Idle compaction `/config` row: REPL-only, see 2.1.299 notes.
 *   - Prompt/agent hooks capped at 12 concurrent per event; MCP
 *     2026-07-28 missing `resultType`/`ttlMs`/`cacheScope`; stop during
 *     compaction "Prompt is too long"; Read image 128 MB cap; prompt-cache
 *     miss after ToolSearch reload; plugin subcommand write loss; reftable
 *     marketplaces: CLI fixes in our favour.
 *   - Prompt suggestions on credits (we render none), `/design*`, OTel
 *     `tool_decision`, agents-view rows, `remote-control --help`, artifacts,
 *     Chrome prompt placement, PowerShell, Windows, VSCode, cloud sessions,
 *     Remote Control, Claude Tag, Code Review: no OmniFex surface.
 *
 * Last review: 2.1.300 -> 2.1.301 on 2026-10-16. Findings: nothing to
 * change.
 *
 *  Changelog coverage: 2.1.301 has ~55 entries. Both endpoints installed,
 *  so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, set-identical.
 *  `hook_event_name` 33, `type:"control_*"` 4, SDK `this.request({subtype})`
 *  54, `subtype:` 155, `type:` 1008, `origin:{kind}` 12, `"ui_*"` 29 — all
 *  set-identical. turnOrigin sanitizer set (`auto_default, auto_settings,
 *  explicit, sdk`) unchanged. `ELEGANT_MEADOW` still read (3 hits), so the
 *  request-replay opt-out from the last pass holds. Double-quoted
 *  `.describe()` 1909 -> 1911, both `@internal`: assistant
 *  `refused_message_id` (API msg id on a refusal record; nothing reads it)
 *  and a background task's remote output-file path; plus the MCP per-tool
 *  permission policy now also applies to host-registered sdk servers
 *  (OmniFex registers none). No host obligation. `/usage` anchors
 *  (`Total cost:`, `Total code changes:`, `Current session`, `Current
 *  week`, `MCP servers`) count-identical; `resets` 116 -> 114 and `Usage:`
 *  186 -> 187 are occurrence drift.
 *
 *  Checked and inert:
 *
 *   - Mod hook `.catch` now runs only on throw/timeout, not for events
 *     raised beneath the hook's own calls: omnifex-mod/hooks/register.ts's
 *     three `.catch`es are throw fallbacks that forward the event, so the
 *     narrower trigger is what they assumed. `$.env.set` result shape,
 *     `Input.rows`, `$.model.fork` before first response, 48-row Markdown
 *     tree above the question dialog: the bundled mod uses none; OmniFex
 *     renders no mod trees.
 *   - Switching to a smaller-context model now summarises with the previous
 *     model first: OmniFex's mid-session picker sends `set_model`
 *     (queries.ts:96); a resulting compaction arrives as an ordinary
 *     compact_boundary, already handled. CLI fix in our favour.
 *   - Mid-turn message cutting off a tool's permission check no longer
 *     reported as user rejection; `fable`/`best` alias retrying the
 *     previous Fable; Grep/Glob search failure now an error; Read on binary
 *     files; skills unlisted after `/rewind`; skill-argument stalls; sign-in
 *     refresh races after `claude auth status`; full-disk login message;
 *     repeated compaction behind gateways: CLI fixes in our favour.
 *   - RETRY_WATCHDOG env, OTel `tool_decision` fields, claude-api skill,
 *     vim `%`/INSERT/AskUserQuestion, VTE/iTerm2 stray text, Markdown
 *     header-only table, ANSI theme dim text, `/diff` reftable, workflow
 *     agent fixes, artifacts, WorktreeCreate quit, awsAuthRefresh,
 *     fullscreen compact freeze, self-hosted runner, Windows, VSCode: no
 *     OmniFex surface.
 *
 * Last review: 2.1.299 -> 2.1.300 on 2026-10-14. Findings:
 *
 *  Changelog coverage: 2.1.300 has ~90 entries. Both endpoints installed,
 *  so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, set-identical
 *  (4 tagged `transcript`). `hook_event_name` 33, `type:"control_*"` 4,
 *  SDK `this.request({subtype})` 54, `subtype:` 156, `origin:{kind}` 12,
 *  `"ui_*"` 29 — all set-identical. `type:` 1006 -> 1008: +
 *  `output_limit_note` (an attachment the CLI writes to tell the model its
 *  output cap; summariseContextAttachment returns null, so hidden),
 *  `properties` (zod internals), `resumed` (launcher state log, not a
 *  record); − `withdrawn_attachments` (gone from the writer; older
 *  transcripts still carry it, still hidden). Record keys on 2.1.300
 *  transcripts: assistant + `requestRef` (points at the matching
 *  `api-request` id; nothing reads it). `.describe()` 2312 -> 2318, all
 *  `@internal`: user-input `text_not_typed` (server/app-composed text, no
 *  slash dispatch — OmniFex only sends typed prompts), model-catalog
 *  `supportsThinkingOff` (OmniFex has no thinking picker since v0.4.70),
 *  `set_permission_mode.from_settings`, handback / joined-queue / mcp-task
 *  / PDF-page fields. None is a host obligation. `/usage` anchors:
 *  `resets` 492 -> 493, `MCP servers` 473 -> 484 — occurrence drift; the
 *  rest count-identical.
 *
 *  1. REQUEST-REPLAY RECORDS ARE NOW ON BY DEFAULT, AND IN AUTO MODE THEY
 *     GROW PER CALL. FIXED IN THIS PASS (util/request-replay.ts).
 *
 *     `tengu_elegant_meadow`'s default flipped `!1` -> `!0` (the changelog's
 *     "local session transcripts also record each API request's system
 *     prompt, tools and parameters"). The three types were already
 *     classified as bookkeeping (cliSidechannelRecords.ts, 2.1.282 review),
 *     so nothing renders. The cost is size: every `api-request` carries
 *     the full `params`, and in auto mode `params.safeguards[0].
 *     classifier_context.prior_turn_context` grows ~0.8 KB per call up to
 *     the CLI's 256 KB ceiling (`OJe=256000`). Measured on this review's
 *     own session: 32 calls, records 7.3 KB -> 32.6 KB, request-replay 39%
 *     of the file already. A long auto-mode session approaches 256 KB per
 *     model call — hundreds of MB of transcript. Every whole-file reader
 *     pays it: loadSessionHistory (claude.ts:751, ships every line to the
 *     renderer, over the WebSocket in remote mode), extractSessionMetadata
 *     (claude.ts:344), usage.ts readJsonlFile, and the live tail
 *     (runtime.ts:109, `filter: 'all'`). Opt-out: `CLAUDE_CODE_ELEGANT_
 *     MEADOW` is a tri-bool env read before the flag, so `=0` turns it off.
 *
 *     Fix, both halves: `buildClaudeEnv` sets `CLAUDE_CODE_ELEGANT_MEADOW=0`
 *     unless the shell already set it (every OmniFex-spawned CLI stops
 *     writing them); and `isRequestReplayLine` drops the lines before
 *     JSON.parse in claude.ts readJsonlFile, the jsonl tail, usage.ts,
 *     sessions-summary.ts and brain/distill.ts, for transcripts written by
 *     a terminal CLI. The renderer's cliSidechannelRecords entry stays as
 *     the backstop. If a later CLI renames the env var, the reader skip
 *     still holds; re-check `ELEGANT_MEADOW` in the bundle each review.
 *
 *  Checked and inert:
 *
 *   - PreToolUse/PermissionRequest `updatedInput` now schema-validated
 *     (unknown keys dropped): OmniFex's only updatedInput is
 *     AskUserQuestionCard's `{questions, answers, annotations?}`, all in
 *     the tool's input schema.
 *   - Headless/SDK resume losing compaction-kept messages or summary, first
 *     entry lost after a torn last line, mod hot-reload note recorded as a
 *     typed prompt, MCP 400 on a rejected input schema, MCP tools unknown
 *     after compaction, SessionEnd hooks skipped with a background command,
 *     exit force-killing background commands after 1.5 s: CLI fixes in our
 *     favour.
 *   - Mods: `virtualText`, `$.ui.view`, `Text dir`, `prompt.change`,
 *     `agent.spawn` rewriting workflow agents, `prompt.edit` on
 *     `chat:newline`: OmniFex renders no mod trees; the bundled mod hooks
 *     none of these.
 *   - `/advisor` on AWS, OTel attributes and cache-split fields,
 *     `/autocompact` warning, ENABLE_TOOL_SEARCH=auto, forceLoginOrgUUID,
 *     reftable/`--worktree` fixes, U+2028 in `/branch`, gzip request
 *     bodies, scratchpad paths, `claude daemon stop`, agents view, cloud,
 *     Cowork, Remote Control, self-hosted runner, VSCode, Claude Tag, Code
 *     Review: no OmniFex surface.
 *
 * Last review: 2.1.296 -> 2.1.299 on 2026-10-13. Findings:
 *
 *  Changelog coverage: 2.1.297 and 2.1.298 have no changelog entry (absent,
 *  not skipped); 2.1.299 has ~200. Both endpoints (2.1.296, 2.1.299)
 *  installed, so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40 (4 tagged
 *  `transcript`), `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54, `origin:{kind}` 12, `"ui_*"` 29 — all
 *  set-identical. `subtype:` 154 -> 155: `rewind_stand_in`, a `system`
 *  record the CLI appends to the conversation and stores
 *  (`{type:"system", subtype:"rewind_stand_in", source_uuid, content:"",
 *  level:"info"}`) so a client message with no user row of its own can
 *  still be a rewind target. Trigger not pinned — it lives beside the
 *  worker / resume-hold code — and zero occurrences in either account's
 *  transcripts so far, but it is a transcript-tagged type and
 *  classifySystem's closed SYSTEM_SUBTYPES would draw an orange
 *  "Unrecognized record: system" card for it. `type:` +5, one a record:
 *  `withdrawn_attachments` (an attachment; summariseContextAttachment
 *  returns null for it, so messageFilters hides it); the rest are not
 *  records — `omitted_turns` (auto-mode classifier API content),
 *  `hooks-passed-over` (/plugin diagnostic), `reserved_name` (MCP config
 *  validation + protobuf), `rewind_stand_in` (above). `.describe()` +18/-5:
 *  all new ones `@internal` — result `process_*_mib` / `process_*_ms` /
 *  `api_error_origin`, PreToolUse `permissionDisplay` (Desktop host only),
 *  `decision_reason` rule source ("a host should not decide by it"),
 *  `$.command.register` plugin name on commands, ui.render `part`, doc
 *  versions, turn_handoff; `cancel_async_message` reworded (we never send
 *  it); sandbox depth / credential-path rewordings. `/usage` anchors:
 *  `resets` 489 -> 492, `MCP servers` 462 -> 473 — occurrence drift;
 *  `Current session`/`week`, `Extra usage`, `% used`, `Total cost`
 *  count-identical. New "What's contributing" headlines (max effort,
 *  workflows, always-on context over 40k, tool results over 10k) keep the
 *  `N% of your usage ...` shape parseContributing keys on.
 *
 *  Fixed in this pass: the side_question deadline note above (600 -> 660 s,
 *  `Hbo=660000`). SIDE_QUESTION_TIMEOUT_MS (queries.ts) stays 600 s, so
 *  ours still fires first; the CLI's fork then runs up to a minute more,
 *  since the registry timeout sends no control_cancel_request.
 *
 *  Declined by Greg on 2026-10-14 — revisit only if they actually show up:
 *
 *   - `rewind_stand_in`: classify as default-Never bookkeeping (same shape as
 *     the ui_* frames in bee3f28f — SYSTEM_SUBTYPES, SystemSubtype,
 *     STREAM_BOOKKEEPING_SUBTYPES, messageRenderingConfig, tests).
 *   - SDK/headless sessions now leave auto mode when the host set_model's to
 *     a model without auto support (`kickOutOfAutoIfNeeded`, now applied
 *     headless). handle.permissionMode and the dropdown keep saying `auto`;
 *     the decider returns null for `auto`, so the user is asked — safe, but
 *     the picker lies until the next prompt's `permissionMode` is read on
 *     resume (lastPermissionMode).
 *
 *  Checked and inert:
 *
 *   - Queued stream-json content-block prompts merged without a line break,
 *     document blocks / full-size images dropped or oversized when sent
 *     mid-turn, approved tool calls or MCP calls run twice after a restart
 *     or reconnect, ScheduleWakeup not firing during a background task,
 *     cut-off replies ending silently, plan mode running hook-allowed
 *     writes, headless `/btw` not cancelled at session end: CLI fixes in
 *     our favour.
 *   - `/usage` >100% fix: parser reads whatever percentage is printed.
 *   - MCP allow rules no longer reaching `a__b` from `mcp__a`; deny/ask on
 *     `__`-named servers; agent `tools:` MCP scoping: docs/permission-
 *     syntax.md's `mcp__<server>` forms still hold; OmniFex writes no agent
 *     `tools:` lists.
 *   - `UserPromptSubmit` now before skill/command expansion; skill
 *     front-matter hook timing: CLI hook runner; HooksEditor unaffected.
 *   - Idle compaction ("in the terminal"; `idleCompaction`,
 *     `CLAUDE_CODE_IDLE_COMPACT_MIN_TOKENS`): REPL SleepCompact; if it ever
 *     fires headless it is an ordinary compact_boundary.
 *   - `CLAUDE_CODE_DISABLE_FILE_MENTIONS`, PDF @-mention bytes no longer
 *     stored, `enabledMcpjsonServers` as a plain string, empty `.mcp.json`
 *     validity, `claude -p` text-mode settings errors, skill names with
 *     hidden characters: no OmniFex reader or writer affected.
 *   - Mods: `$.prompt.media`, `$.session.identity()`, Text `size`/`weight`/
 *     `mono`/`tabular` (`bold` deprecated), Box spacing, `part` roots,
 *     `session.append` `queue` door, `turn.start` hearing subagents,
 *     `agent.spawn` `resume`, `$.ui.open` honesty in `-p`, hot-reload and
 *     guard fixes: OmniFex renders no mod trees and the bundled mod hooks
 *     none of these.
 *   - Agent view `/effort` `/fast` `/model` pickers, safe-mode peek line,
 *     plan-mode bypass note, resume-command printing, fullscreen/CJK/table
 *     rendering, sandbox, Chrome, gateway, self-hosted runner, cloud
 *     sessions, Remote Control, Cowork, Artifact, plugin eval/test/validate,
 *     VSCode, Windows, Claude Tag, Code Review: no OmniFex surface.
 *
 * Last review: 2.1.295 -> 2.1.296 on 2026-10-09. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.296, ~85 entries. Both
 *  endpoints installed, so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40 (4 tagged
 *  `transcript`), `subtype:` 154, `hook_event_name` 33, `type:"control_*"`
 *  4, SDK `this.request({subtype})` 54, `origin:{kind}` 12, `"ui_*"` 29 —
 *  all set-identical. `type:` +9, none a record: `hooks-left-out-by-name`
 *  / `hooks-module-left-out-by-name` (/plugin diagnostics), the rest
 *  parser-AST node kinds (`boundary`, `repeat`, `token`, ...). `.describe()`
 *  +5/-1: initialize response `claude_code_version` (the running CLI's
 *  version; we still read `--version`, fine for the badge); diff
 *  `perFileStats[].status` / `previousPath` / `newPath` (we send no diff
 *  request); Read `allow_large`; agent `autoCompactWindow`; worker
 *  `still_here`; `decision_reason_code` reworded, value set unchanged.
 *  `/usage` anchors: `resets` 498 -> 489, `MCP servers` 459 -> 462 —
 *  occurrence drift; `Current session`/`week`, `Extra usage`, `% used`,
 *  `Total cost` count-identical.
 *
 *  Fixed in this pass: Sonnet 5.5 cache reads. The model
 *  catalog moved `claude-sonnet-5-5` from `tier_2_10` to a new
 *  `tier_2_10_cache_read_0_10` ($0.10/M reads; writes still 2.5 / 4;
 *  Sonnet 5 stays on `tier_2_10` at $0.20). src/lib/pricing.ts's
 *  `sonnet-5-5` row is display-only and prices through `sonnet-5`, so reads
 *  cost 0.1 x $2 = $0.20/M — 2x. On 2026-10-09 that was ~$4.39 (Work) and
 *  ~$0.23 (Personal) overstated in session_cost_daily. Fix: a second
 *  `sonnet-5-5` row dated 2026-10-09 with `cacheReadPerM: 0.1` (RATE_GROUPS
 *  keeps input/output from `sonnet-5`). Not retroactive, by choice — days
 *  before keep $0.20. The initialize response's new `claude_code_version`
 *  was considered for the drift badge and declined: the badge wants the
 *  binary the next session will run, which `--version` already reports.
 *
 *  Checked and inert:
 *
 *   - Esc / interrupt during `UserPromptSubmit` or a mod's `prompt.submit`
 *     ending headless sessions: a CLI fix in our favour; nothing to change.
 *   - Plugin `$` methods now run in the calling agent's cwd: our bundled
 *     mod's progress tool does not read cwd.
 *   - Auto-mode "Not run" row: TUI render of the existing
 *     `automode-unavailable` classification; no new wire value.
 *   - MCP instructions limit 2,048 -> 4,096: Brain instructions are held to
 *     MAX_INSTRUCTIONS_CHARS = 1600 by budget, not by the CLI limit.
 *   - `autoCompactWindow` frontmatter, `CLAUDE_CODE_WORKFLOW_SUBAGENT_MODEL`,
 *     `CLAUDE_CODE_OVERLOADED_RETRY_MAX_DELAY_MS`: OmniFex has no agent
 *     editor and sets none of these env vars.
 *   - Managed-settings hook fixes, headless `.mcp.json` disabled-server and
 *     late-plugin SessionStart fixes, resumed-subagent rejection text,
 *     `CLAUDE_CODE_RESUME_INTERRUPTED_TURN`, transcript-GC U+2028, Edit
 *     non-UTF-8 refusal, Bash `BASH_ARGV0`: CLI-internal.
 *   - `←` backgrounding, fullscreen links, ctrl+o caching, VTE escape,
 *     `/diff` toasts, `/code-review` output, gateway/teleport/self-hosted
 *     runner/cloud/Claude Tag/Code Review/VSCode/Windows entries, plugin
 *     `constructor` names, `$.http.fetch` HEAD, `$.agent.register`
 *     refusal, dataviz skill: no OmniFex surface.
 *
 * Last review: 2.1.294 -> 2.1.295 on 2026-10-08. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.295, ~140 entries. Both
 *  endpoints installed, so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40 (4 tagged
 *  `transcript`), `subtype:` 154, `hook_event_name` 33, `type:"control_*"`
 *  4, SDK `this.request({subtype})` 54, `origin:{kind}` 12, `ui_*` 84 —
 *  all set-identical. `type:` 993 -> 994: `type:"resource"`, an MCP
 *  content block the CLI's own MCP server (`claude mcp serve`) emits for
 *  document tool results — not a JSONL record. `.describe()` 1887 -> 1888:
 *  WebSearch result `snippet` ("PostToolUse hooks get it; tool_use_result
 *  does not") — WebSearchWidget.tsx reads the tool_result text, never
 *  `toolUseResult`, so inert. `turnOrigin`: one new reader (finds the last
 *  `machine`-origin user record when deciding whether a background turn
 *  is unfinished); sanitizer set unchanged, no new value. `/usage`
 *  anchors: `resets` 116 -> 117, `MCP servers` 268 -> 265 — occurrence
 *  drift in unrelated strings, literal set unchanged.
 *
 *  Taken in this pass: `onFailure: "continue"|"block"` on command/HTTP
 *  hooks. HooksEditor.tsx now has a "Block on failure" switch (writes
 *  `'block'`, omits the key when off — `'continue'` is the default), hidden
 *  on the events the CLI ignores it for (ON_FAILURE_IGNORED_EVENTS in
 *  types/hooks.ts, the binary's Stop/SubagentStop/TaskCompleted/
 *  TeammateIdle set). The CLI also ignores it on async hooks; the editor
 *  does not model `async`, so it does not hide the switch there.
 *
 *  Checked and inert:
 *
 *   - Headless `rate_limit_event` warnings now say whether extra usage is
 *     on: the overage fields were already typed in jsonl.ts:374; no new
 *     record shape.
 *   - Mod hot-reload enable question re-asked up to 3x when an SDK host
 *     closes it unanswered: CLI-side; it reaches us as an elicitation
 *     (sessions/elicitations.ts), unchanged.
 *   - `prompt.submit`-rewritten prompts no longer saved as typed to the
 *     transcript's queued-prompt records: `queue-operation` stays
 *     deny-listed in stream-forward.ts; content only.
 *   - `claude -p` text-output / stderr waiting line, OSC 7501, `/copy`,
 *     vim, paste cursor, tab stops, terminal freezes, link rendering: TUI
 *     or text mode; OmniFex runs stream-json.
 *   - `[1m]` beta refusal resend, gateway `models`/`upstream_ttfb_ms`/
 *     `request-id`/Bedrock CountTokens, Haiku background requests: server
 *     or gateway side.
 *   - Remote MCP reconnect backoff, pagination-cursor loop, `.bin` file
 *     types, `ws` 16 MiB cap, 16,384-char tool-search descriptions,
 *     MCP protocol 2026-07-28: CLI-internal MCP client.
 *   - `/model` Max-effort "saved as default" wording, `/fast` +
 *     `/output-style` asking `config.set`: TUI slash commands; OmniFex
 *     sets these via control requests.
 *   - Desktop/SDK sessions refusing auto mode after `disableAutoMode`
 *     removed: CLI fix; our mode-rollback path (Bypass launch gate) is
 *     unaffected.
 *   - Permission prompt naming MCP tools readably in Remote Control /
 *     desktop: their UI, not the `can_use_tool` payload.
 *   - Async SessionStart context re-added on resume, CLAUDE_ENV_FILE after
 *     `/resume`, multi-line async hook JSON: CLI hook runner fixes.
 *   - Mods: `$.ui.notify`, Button children, guard `.catch` bypass, nested
 *     tool input truncation, hot-reload races, `plugin test` / `validate`
 *     advice: mod runtime; no new `ui_*` frame literals.
 *   - Plugin/marketplace CLI warnings and refusals, Windows drive-letter
 *     casing, Chrome `host:80`, Bash for-loop glob permission checks,
 *     Grep `-l/-c/-r`, Read empty `pages`, Bash `command_description`,
 *     subagent skill preload cap (32), Workflow/SendMessage/TaskStop/loop
 *     fixes, `claude agents` service, FORCE_COLOR, VSCode, cloud sessions,
 *     self-hosted runner, Claude Tag, Code Review, Artifact: no OmniFex
 *     surface.
 *
 * Last review: 2.1.293 -> 2.1.294 on 2026-10-08. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.294, two entries, both
 *  about `prompt`/`agent` hooks. Both endpoints installed, so the wire
 *  claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40 (4 tagged
 *  `transcript`), `subtype:` 154, `hook_event_name` 33, `type:"control_*"`
 *  4, SDK `this.request({subtype})` 54, `type:` 993, `origin:{kind}` 12,
 *  `.describe()` strings — all set-identical. `turnOrigin` contexts differ
 *  only in minified identifiers; sanitizer sets unchanged. `/usage` anchors
 *  (`resets`, `MCP servers`, `Current session`/`week`, `Extra usage`,
 *  `% used`, `Total cost`) count-identical. Hook-judge prompt literals:
 *  identifier renames only, so the fix lives in code/server-side prompts.
 *
 *  Fixed in this pass: nothing — nothing to fix.
 *
 *  Checked and inert:
 *
 *   - `prompt`/`agent` hooks written as instructions now block what they
 *     should; Stop/SubagentStop `prompt` hooks judged less eagerly: CLI-side
 *     evaluation. HooksEditor.tsx only authors `type:'command'` hooks, and
 *     the hook payloads / event names are unchanged.
 *
 * Last review: 2.1.292 -> 2.1.293 on 2026-10-07. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.293, and it has an entry
 *  (~60 lines: Haiku 5.5, mods, `←` backgrounding, Claude Tag). Both
 *  endpoints installed, so the wire claims are a real binary diff.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, `subtype:`
 *  154, `hook_event_name` 33, `type:"control_*"` 4, SDK
 *  `this.request({subtype})` 54, `type:` 993, `origin:{kind}` 12 — all
 *  set-identical. Keys on `user`/`assistant` literals 18, set-identical;
 *  `turnOrigin` sanitizer sets unchanged. `.describe()` 1641 -> 1640: new
 *  `@internal` `canContinueAgent` (optional boolean on the Agent tool's
 *  result — false when the caller holds no messaging tool), and the Agent
 *  `name` / Artifact `project_write` descriptions moved out of static
 *  literals. `/usage` anchors count-identical except `resets` 117 -> 116
 *  and `MCP servers` 258 -> 268: diffed contexts are identifier noise plus
 *  a managed-settings "Allowed plugin MCP servers" label, not the table.
 *
 *  Fixed in this pass:
 *
 *   - Haiku 5.5 (`claude-haiku-5-5`, CLI cost table `haiku_55`: $0.10/
 *     $0.50, 0.1x/1.25x/2x cache, native 1M). Now the default Haiku, so
 *     the `haiku` alias resolves to it. Unrowed it fell to the legacy
 *     `haiku` catch-all at $0.25/$1.25 (2.5x over) and a 200k window. New
 *     SHIPPED_PRICING row in src/lib/pricing.ts. No 5.5 traffic in
 *     session_cost_daily yet, so nothing to re-price.
 *     Known gap left open: `long_prompt` — prompts over 100K input tokens
 *     bill at $0.50/$2.50 (cache 5x too). Rows have no per-request tier,
 *     so such turns are understated 5x. Live today: an account whose
 *     `summaryModel` is the `haiku` alias (Work) now summarises on 5.5.
 *     Measured 2026-10-07 over every Haiku 4.5 request on disk: 21 of
 *     2,437 (0.9%) crossed 100K, max 118K, all summaries or Explore
 *     subagents. Too rare to build per-request tiers for; re-measure if
 *     Haiku starts doing long-context work.
 *
 *  Checked and inert:
 *
 *   - Model catalog / effort levels for Haiku 5.5 (`effort`, `xhigh`,
 *     `max`, adaptive thinking, default effort medium): reach the pickers
 *     through the CLI's `initialize` catalog (daemon/services/models.ts),
 *     nothing hard-coded.
 *   - `agentType` on the `subagentStatusLine` payload: OmniFex sets no
 *     subagent status line.
 *   - `isDeferred` on `$.tool.register`, mod `classic.*` hook restart fix,
 *     `claude plugin test` `mock.session`: mod authoring surface.
 *   - `SendMessage` no longer advertised when a host/rule/`--tools` drops
 *     it; `canContinueAgent` is the wire side of that. Optional field,
 *     we read nothing from it.
 *   - Compaction no longer re-doing finished work: model-side.
 *   - `←` backgrounding, `/tui`, `/model` effort wrap, vim, paste and
 *     keybinding fixes: TUI-only; no TUI in OmniFex.
 *   - Path-scoped rules / nested CLAUDE.md now load on `cat`/`head`/`sed -n`
 *     via Bash: CLI-side; OmniFex renders the resulting attachments as
 *     before (record map unchanged).
 *   - Auto-mode denial wording reverted (2.1.281 change): we anchor on no
 *     denial prose.
 *   - Remote Control, `claude daemon`/`logs`/`purge`, `/ultrareview`,
 *     Claude in Chrome, HTTP MCP leak, skill sync interval, agent/MCP
 *     sort order, OTEL, self-hosted runner, Claude Tag, Code Review:
 *     no OmniFex surface.
 *
 * Last review: 2.1.291 -> 2.1.292 on 2026-10-06. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.292, and it has an entry
 *  (~100 lines, mostly mods, cloud sessions, sandbox/permission fixes).
 *  Both endpoints are installed, so the wire claims below are a real binary
 *  diff of 2.1.291 vs 2.1.292.
 *
 *  WIRE DIFF (unique literals): merge-strategy map 40 -> 40, set-identical.
 *  `hook_event_name` 33, SDK `this.request({subtype})` 54,
 *  `type:"control_*"` 4, `origin:{kind}` 9 — all set-identical. `subtype:`
 *  153 -> 154: `permission_check_status` (below). `type:` 987 -> 993:
 *  `permission_check_status`, `withheld_memory` (below), and `available`,
 *  `cloud`, `evaluated`, `non_user_message` — internal values, not records.
 *  `.describe()` 1670 -> 1707, mostly `@internal` Composer /
 *  `prompt.autocomplete` plumbing for mod surfaces. `/usage` anchors:
 *  `resets` 115 -> 117 and `MCP servers` 256 -> 258 are minifier noise
 *  (diffed contexts differ only in identifiers); the rest count-identical.
 *
 *  Fixed in this pass:
 *
 *   - NEW stream-only `system/permission_check_status`
 *     `{tool_use_id, agent_id?, status:'checking'|'done'}`: a tool call
 *     whose automatic permission check (auto mode's classifier) has waited
 *     ~4 s announces `checking`, then `done`. Ungated — emitted from the
 *     canUseTool path in every host. Unclassified it hit `system.unknown`,
 *     two "System (other)" strips per slow classifier call. Now a Live-only
 *     bookkeeping kind defaulting to Never (messageKind.ts,
 *     jsonlClassifier.ts, types/jsonl.ts, messageRenderingConfig.ts).
 *     Also surfaced live (src/lib/permissionChecks.ts): a pulsing
 *     "checking permission" on the tool row's ToolProgressChip, and the
 *     status bar's `perms` readout reading `checking` while any call waits.
 *
 *  Checked and inert:
 *
 *   - `withheld_memory` attachment ("added a transcript line when a nested
 *     instruction file isn't loaded"): returns [] when non-interactive, so
 *     OmniFex-driven sessions never get it; a TUI-started transcript that
 *     carries it falls to the attachment category default like every other
 *     unregistered attachment subtype.
 *   - Stdio MCP now negotiates protocol 2026-07-28 via a `server/discover`
 *     probe. brain-mcp.ts (MCP SDK 1.32.1, latest 2025-11-25) answers it
 *     with an immediate -32601 Method not found (probed), so it takes the
 *     legacy path at once — not the "ignores the check" slow-connect case.
 *   - NEW `agent_id` on forwarded subagent user/assistant frames ("the
 *     `task_id` of its task events, unchanged when the subagent is
 *     resumed"); 2.1.291 emitted none. Taken (subagentEvents.ts,
 *     subagentStreams.ts): a frame whose parent_tool_use_id names no row
 *     falls back to the row with that taskId, so a resumed agent's narration
 *     lands; running rows take their model from the frame's
 *     `message.model` (no effort on the wire — still disk-only); nested
 *     rows get live model + narration via `forwardedByAgentId`, joined on
 *     the sidecar's agentId.
 *   - Agent tool `effort` parameter: additive tool input; the widget shows
 *     inputs it knows and ignores the rest.
 *
 * No OmniFex impact: plugin install --marketplace, 529 retry env var, mod
 * hook additions/fixes (prompt.autocomplete, $.model.complete caching,
 * agent.spawn), sandbox/UNC/8.3/PDF-link security fixes, plan mode restore
 * on picker / `/resume` (we pass --resume <id>), `-p` waiting on background
 * commands (our one-shots run none), scheduled task / `/loop` fixes, TUI
 * input/vim/fullscreen fixes, Grep/Glob/Read error fixes, cloud sessions,
 * Remote Control, Claude Tag, Code Review.
 *
 * Last review: 2.1.290 -> 2.1.291 on 2026-10-06. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.291, and it has an entry
 *  (two regression fixes). Both endpoints are installed, so the wire claims
 *  below are a real binary diff of 2.1.290 vs 2.1.291.
 *
 *  Clean pass: nothing to change.
 *
 *  WIRE DIFF: set-identical everywhere (unique literals). Merge-strategy map
 *  40, `hook_event_name` 33, SDK `this.request({subtype})` 54,
 *  `type:"control_*"` 4, `subtype:` 153, `type:` 987, `origin:{kind}` 12,
 *  `.describe()` 1968. `/usage` anchors count-identical (`Current session`
 *  3, `Current week` 9, `Rate limit` 20, `resets` 484, `MCP servers` 449).
 *
 *  Checked and in our favour:
 *
 *   - "Regression in 2.1.288 where the last messages of a session could be
 *     lost when quitting": OmniFex ends every session by SIGTERM
 *     (claude-cli-engine.ts close()), so sessions closed on 2.1.288-2.1.290
 *     may have lost their tail from the JSONL a resume reads. Nothing to
 *     change on our side. Possibly also behind the 2.1.289 finding that a
 *     mod's last `$.session.append` never reached disk even at process exit
 *     — worth re-probing before trusting that note.
 *
 * No OmniFex impact: 2.1.290 cloud sessions dropping permission-prompt
 * answers (cloud only; our decider runs over local stdio).
 *
 * Last review: 2.1.289 -> 2.1.290 on 2026-10-05. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.290, and it has an entry
 *  (~190 lines, mostly mods, agents view, gateway, permission fixes). Both
 *  endpoints are installed, so the wire claims below are a real binary diff
 *  of 2.1.289 vs 2.1.290. Counts are unique literals, not occurrences.
 *
 *  Clean pass: nothing to change. One opportunity noted (proactivity).
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical (40 entries). No new record type.
 *    - `hook_event_name` 33, SDK `this.request({subtype})` 54,
 *      `type:"control_*"` 4, `origin:{kind}` 12: all set-identical.
 *    - `subtype:` 151 -> 153, none removed:
 *       - `system/file_attachments_missing {message_uuid, sent_count,
 *         missing[{file_uuid, reason}]}` — answers an inbound user message's
 *         `file_attachments` (the remote bridge). writeUserMessage sends
 *         none, so it never reaches us; if it did it would fall to
 *         `system.unknown` (messageKind.ts), not crash.
 *       - `set_proactivity_level {level: ask|default|proactive,
 *         offer_bypass?}` control request, handled in stdio print mode;
 *         reply `{level, permissionMode}`. Gated: errors "levels are not
 *         enabled" unless the host sends `proactivity: true` on
 *         `initialize`; there is also a `--proactivity` flag. Not in the SDK
 *         client's request list, no changelog entry — pre-release. A
 *         capability we lack, not a break. Not the documented Proactive
 *         output style: that one leaves the permission mode alone, while
 *         this level answers with one. Nothing public on 2026-10-05;
 *         decision: wait for a changelog entry before building on it.
 *    - `type:` literals 981 -> 987, none removed: the two above, plus
 *      attachment types `proactivity` (level/tools/status:withdrawn) and
 *      `session_cron_carry` (scheduled tasks carried across compaction —
 *      the "/loop survives compaction" entry). Both land as `attachment`
 *      records; classifyAttachment accepts any, and StreamMessage.tsx's
 *      summariseContextAttachment returns null for unknown types, so no
 *      card. `elapsed_time_reminder` is a feature-gate name; and
 *      `rate_limit_error` an API error-type check, not wire.
 *    - `.describe()` strings: 1959 -> 1968, one removed (`@internal`
 *      `ui_prompt_read`). Added: file_attachments_missing fields (4); an
 *      `@internal` interrupt-reply status (`stopped|idle|spared`), present
 *      only when the request carried `for_user_message_uuids` — we send
 *      none; an `@internal` refused-response msg id on the synthetic re-ask
 *      after a refusal; WebFetch `offset`; a browser-reason field; a new
 *      settings key turning off idle compaction; `disableClaudeAiConnectors`
 *      reworded. No new field on `user` / `assistant` input, no new host
 *      obligation.
 *    - `/usage` anchors: `Current session` 3, `Current week` 9, `resets`,
 *      `MCP servers` 449 stable. `Rate limit` gains `Rate limit exceeded`, a
 *      synthetic 429 message — parser.ts does not anchor on it.
 *    - `plugin validate --json` (run live, post-compact mod, both
 *      versions): manifest gains `gatingHooks: []`, and contents notes gain
 *      `<file> gating hook with|without .catch: <hook>`. mods.ts
 *      parseValidateReport matches `\s(hooks|calls): ` — singular "hook"
 *      never matches, so hooks/calls parse unchanged.
 *
 *  Checked and inert for us:
 *
 *   - `--include-partial-messages` reply staying open after a cut stream:
 *     already flushed on `result` (assistantMeta.ts), as recorded in an
 *     earlier review. Now also on time.
 *   - Teammate `agent_id` in Agent results now the agent id
 *     (`teammate_id` holds `name@team`): we read `agent_id` only for
 *     truthiness on `permission_denied` (StreamMessage.tsx PermissionDeniedCard).
 *   - Auto-mode denial rule suggestions, Bash read-only narrowing (`rg`,
 *     `git grep`, zsh vars, `pyright`, `ps`), Read-deny on pasted images /
 *     symlinked CLAUDE.md, rules after a PreToolUse rewrite, `declare`
 *     prefixes: CLI-side enforcement; no rule syntax moved,
 *     docs/permission-syntax.md stays accurate.
 *   - Mod API (`turn.step` serverToolUses, `tool.check` agentId / ceiling,
 *     long text clipped): no stream-json frame we consume beyond ui_* lines
 *     rendered as plain text.
 *   - `CLAUDE_CODE_DISABLE_ATTACHMENTS` / `DISABLE_NONESSENTIAL_TRAFFIC`:
 *     we set neither.
 *
 * No OmniFex impact: agents view / `claude attach|logs|respawn` / daemon log,
 * Claude apps gateway, managed-settings warnings, beta-header proxy fix,
 * image-heavy sessions, content-filter retry, resumed subagent thinking,
 * deep-nesting crash, `/rewind`, scheduled-task resume fixes, `--json-schema`
 * exit code, plan-mode classifier, xn-- URL rules, org MCP relisting,
 * `/ultrareview` upload fixes, cloud / Cowork / Remote Control / Claude Tag /
 * Code Review / VSCode entries, WebSearch refill budget, `/code-review`
 * medium findings, sandbox fixes, skills dual-name listing, plan restore on
 * terminal resume, sleep/wake stalls, symlink TOCTOU read fixes, `/login`
 * keychain, Chrome changes, paste fixes, `/artifacts`.
 *
 * Last review: 2.1.288 -> 2.1.289 on 2026-10-03. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.289, and it has an entry
 *  (~27 lines, almost all mods / plugins / permission-rule fixes). Both
 *  endpoints are installed, so the wire claims below are a real binary diff
 *  of 2.1.288 vs 2.1.289.
 *
 *  Clean pass: nothing to change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical (40 entries). No new record type.
 *    - `hook_event_name` 33, SDK `this.request({subtype})` 54,
 *      `type:"control_*"` 4, `origin:{kind}` 9: all set-identical.
 *      `turnOrigin` 21: minifier noise (renamed identifiers); the sanitizer
 *      set is unchanged.
 *    - `subtype:` 150 -> 151, none removed: `ui_read_selection {surface,
 *      client_id}`, the engine asking a remote client for `$.ui.selection`.
 *      Sent only to a client whose `ui_attach` listed it under `answers`;
 *      OmniFex sends no `ui_attach`, so it never reaches us and a mod's
 *      `$.ui.selection` reads nothing in our sessions, as before.
 *    - `type:` literals 981 both ways: `+ui_read_selection`, `-teammate` —
 *      the latter an internal agent-list mapper reshaped for the new
 *      `$.agent.list()` idle/waiting states, not wire.
 *    - `.describe()` strings: 1954 -> 1959, all `@internal` mod/ui: the
 *      `ui_read_selection` reply (3), new `ui_client_fault` phase /
 *      reached fields (host -> engine, we send none), and `ui_log` /
 *      `ui_toast` / `ui_status` text now "up to 10000 characters and then an
 *      ellipsis" instead of a 4096 cap. We render those lines as plain text
 *      with no length assumption. No new field on `user` / `assistant`
 *      input and no new host obligation.
 *    - `/usage` anchors: `Current session` 3, `Current week` 5, `Rate
 *      limit` 14, `resets` 113 count-identical; `MCP servers` 255 -> 254
 *      (help text). `usage-runner/parser.ts` is safe.
 *
 *  Checked and inert for us:
 *
 *   - "Installed mods not loading in the first session after an upgrade":
 *     in our favour — the Session context panel's Mods section
 *     (sessionLoadout.ts) would have shown nothing on that first session.
 *   - Permission-rule fixes (Bash deny/ask behind an env-var prefix or bare
 *     assignment under sandbox auto-allow; `Read` deny via IDE symlink;
 *     nested compound-command rule vs a managed mod's approval): CLI-side
 *     enforcement only; no rule syntax moved, docs/permission-syntax.md
 *     stays accurate.
 *   - `agent.spawn` for teammates, one agent id across plugin hook events,
 *     `$.agent.list()` idle/waiting: mod API, no stream-json frame.
 *
 * No OmniFex impact: terminal freeze on `<script>` / `${` code blocks,
 * VSCode `auth status` revert, plugin code-pane layout, local-folder
 * marketplace staleness + symlinked `--plugin-dir` hot reload, Background
 * tasks dialog rows, plugin-pane links, Box border styles, supervised /
 * background sessions ending on async handler throws, zero-height regions,
 * `ui.render` row throws, tab/escape/C1 overdraw, right-aligned pane
 * content, `Client` faults (`ui.fault`), band step-aside, failed-component
 * reasons, `plugin validate` fixes (marketplace manifest, Anthropic
 * marketplace, `--json`), managed MCP sign-in tool descriptions, artifact
 * page freezes.
 *
 * Last review: 2.1.287 -> 2.1.288 on 2026-10-02. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.288, and it has an entry
 *  (~90 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.287 vs 2.1.288.
 *
 *  Clean pass: nothing to change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical (40 entries). No new record type.
 *    - `hook_event_name` 33, SDK `this.request({subtype})` 54,
 *      `type:"control_*"` 4, `origin:{kind}` 12: all set-identical.
 *      `turnOrigin` 18 -> 19 and `turnPosition` 12: minifier noise
 *      (renamed identifiers); the `turnOrigin` sanitizer set is unchanged.
 *    - `subtype:` 149 -> 150, none removed: `system/instruction_size_warning
 *      {total_chars, total_limit_chars, file_count, largest_chars?}`. Never
 *      reaches us: built only when non-interactive AND entrypoint is
 *      `claude-desktop` / `claude-desktop-3p` (the `Dar` set) AND not
 *      CLAUDECODE, behind a feature flag, and never written to the
 *      transcript. We set no CLAUDE_CODE_ENTRYPOINT. Left out of
 *      jsonlClassifier.ts SYSTEM_SUBTYPES on purpose.
 *    - `type:` literals 978 -> 981: `instruction_size_warning` above, plus
 *      `addition` / `removal` from a bundled SDK tool-list helper — not wire.
 *    - `.describe()` strings: 1948 -> 1954. The size-warning fields (5);
 *      a new optional `tag` on `system/informational` ("opaque feature tag
 *      ... hosts ignore values they do not know") — we classify
 *      `informational` already (jsonlClassifier.ts:263) and read no `tag`;
 *      an LSP `requestTimeout` field; three `@internal` mod/ui-handle
 *      rewordings; one `@internal` `stage_file` flag removed. No new field
 *      on `user` / `assistant` input and no new host obligation.
 *    - `/usage` anchors: all count-identical except `MCP servers` 448 -> 449
 *      (help text). `usage-runner/parser.ts` is safe.
 *
 *  Checked and inert for us:
 *
 *   - "Background command time limit now applies only in unattended
 *     sessions": the predicate is `XW()` — non-interactive and entrypoint
 *     not desktop / local-agent / vscode. A stream-json OmniFex session is
 *     non-interactive with no entrypoint, so background Bash still stops at
 *     its `timeout` (default 30 min, max 2 h) exactly as on 2.1.287. Not an
 *     opportunity: the only exemption is spoofing a Desktop entrypoint,
 *     which also opts into Desktop-only behaviour (the size warning above).
 *   - Mid-response API timeouts: non-interactive sessions now continue from
 *     the partial reply. No new subtype; not probed live.
 *   - Resume fixes (last response unsaved, transcript cut short mid-load,
 *     thinking dropped for <= 2.1.286 conversations, compaction-restored
 *     files dropped): all in our favour, we `--resume` constantly.
 *   - Headless SIGTERM ignored with SIGCONT: in our favour on close.
 *   - Cross-session message "delivered" notice: no new frame.
 *   - Auto mode: denials no longer cite a Bash rule for non-Bash tools;
 *     classifier overflow now compacts (existing `compact_boundary` path).
 *   - `claude project purge` -> `claude purge`: we invoke neither.
 *   - `idle_prompt` hook fix, InstructionsLoaded `agent_id` / effort,
 *     PreToolUse / PermissionRequest now block on match failure: we
 *     install none of these hooks.
 *
 * No OmniFex impact: mods (`$.ui.selection`, button/pane fixes), cloud `gh
 * api`, Ctrl+C draft recovery, MCP OAuth re-scope + URL prompt "I'm done",
 * `/code-review --max-findings`, agents-view Ctrl+F / Alt+arrows / `n:`,
 * screen reader mode, "Prompt is too long" zero-usage fix, structured
 * outputs on gateways (`CLAUDE_CODE_DISABLE_STRUCTURED_OUTPUTS`), Bedrock /
 * Mantle / Vertex auth and classifier fixes, cloud / Cowork sessions,
 * plugin LSP placeholders + `requestTimeout`, plugin `tool.call` in
 * worktrees, `git-subdir` / HTTPS fallback / marketplace errors, plugin
 * reload ending bg sessions, sandbox heredocs, `BASHPID` check, dangerous
 * `rm` in `bash -c`, OTel `blocked_on_user` / `tool_decision`, retry
 * watchdog, `/login` save failures + `--bare`, agent teams plugin agents,
 * MCP 16 MB double call, Desktop `memory` MCP, Chrome screenshots, Artifact
 * design systems, Windows keyboard, `Agent(...)` tools stall, Claude 3
 * PDFs, npm auto-updater stub, Remote Control cleanup + credential renewal,
 * path-scoped rules on Write/Edit, LSP 60 s timeout, first-request 1.5 s
 * wait, `/autocompact` per model, Sonnet-5.5 classifier pin, "You should
 * know" wording, `/usage-credits`, Bash prompt reasons, fullscreen,
 * `/theme`, `/permissions`, VSCode, Cloud sessions, Claude Tag, `claude
 * plugin test`.
 *
 * Last review: 2.1.286 -> 2.1.287 on 2026-10-01. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.287, and it has an entry
 *  (~110 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.286 vs 2.1.287.
 *
 *  Nothing broken. One opportunity, taken (finding 1).
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical (40 entries). No new record type.
 *    - `hook_event_name` 33, `type:"control_*"` 4, `origin:{kind}` 12:
 *      set-identical. `turnOrigin` 27, `turnPosition` 21: count-identical.
 *    - `subtype:` 148 -> 149 and SDK `this.request({subtype})` 53 -> 54,
 *      none removed: both are the new `get_task_output` (opportunity 1).
 *    - `.describe()` strings: 1941 -> 1948. The `get_task_output` request /
 *      payload fields (5); two `@internal` cloud-worker `stage_file` /
 *      `turn_handoff` capability flags; a Directory-marketplace policy
 *      sentinel; a device-hook wording change. No new field on `user` /
 *      `assistant` input and no new host obligation.
 *    - `/usage` anchors: `Current session`, `Current week`, `Extra usage`,
 *      `% of usage`, `Total cost`, `Resets`, `MCP servers` count-identical;
 *      `Usage:` 256 -> 259 is help text. `usage-runner/parser.ts` is safe.
 *
 *  1. OPPORTUNITY, TAKEN IN THIS PASS: `get_task_output {task_id}`.
 *     Read-only, no model turn: `{output, total_bytes, truncated}`, the last
 *     8 KiB of a background shell or Monitor task's output (the TUI's /tasks
 *     tail), escape sequences included. Both kinds are `task_type:
 *     "local_bash"`. Probed live on 2.1.287 (haiku, stream-json): the reply
 *     matched the schema, an unknown id answered an error
 *     ("no shell or Monitor task with that task_id"), and
 *     `background_tasks_changed` emptied when the shell exited.
 *     Now drives shell rows in the SubagentBar: membership from the
 *     `background_tasks_changed` snapshot (src/lib/backgroundShells.ts),
 *     output read by sessions/queries.ts getTaskOutput over
 *     `session_get_task_output`, polled only while a row is open. Add it to
 *     the undocumented-surface list above if the SDK ever drops it.
 *
 *  Checked and in our favour:
 *
 *   - `--include-partial-messages` could send a cut-short reply's
 *     `message_stop` late or never. We pass the flag
 *     (claude-cli-engine.ts:65) and the assistant resolver forwards the
 *     buffered frame at `message_stop` (assistantMeta.ts:142), but also
 *     flushes on the next `assistant` or on `result`, so we never stranded a
 *     frame — only delayed it. Now it arrives on time.
 *   - Tool heartbeats now reach SDK hosts while the model stream is stalled:
 *     `tool_progress` is already classified (jsonlClassifier.ts:84).
 *   - stream-json now streams the turns of a `context: fork` skill typed as
 *     `/<skill>`, as it already did for the Skill tool's fork. Same frames
 *     as the existing fork path; not probed live.
 *   - `claude -p` / SDK no longer repeats a model fallback on every later
 *     message after a mid-reply model switch (we send `set_model`).
 *   - Folder CLAUDE.md no longer re-attached after resume / compaction.
 *   - Revoked claude.ai login: `-p` error now starts "Failed to
 *     authenticate" instead of a generic `API Error: 401`, which
 *     AUTH_FAILURE_STDOUT (sessionDerivedState.ts:199) already matches — a
 *     revoked token now reaches the sign-in / auto-restart path too.
 *   - `priority:"now"` no longer cancels a running WebFetch / WebSearch:
 *     we never send `priority`.
 *   - "N hooks ran" no longer counts internal callbacks — TUI only.
 *
 * No OmniFex impact: Claude Mods, You-should-know plugin, agents-view `n:`
 * filter / queued replies / prompt visibility / background reopen, OTel
 * `prompt_text`, MCP URL elicitation + `bareElicitationCapability` (we write
 * no such key), MCP `alwaysLoad:false` deferral, MCP protocol-change double
 * call, headless MCP auth/retry, large MCP result handling, self-hosted `gh
 * api`, remote fast mode, Remote Control, `asyncRewake` hooks, Bedrock /
 * Vertex / Mantle / Foundry / gateway (incl. 1M default), Chrome picker,
 * Fable `/model` saved id, Opus/Sonnet switch MCP announcements, dangerous
 * `rm` safeguard, `/advisor`, Bash prompt wording, symlink shell writes,
 * whole-tool Bash allow + credential files, fullscreen, screen reader mode,
 * `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS`, `/ultrareview`, `/feedback`,
 * marketplace `--sparse` / errors / listings, cloud sessions, plugin reload,
 * `/desktop`, SessionStart for synced plugins, repos added mid-session,
 * remote image/file sends, `/config` / `/memory` arrows, `/skill` mid-
 * message, prompt border contrast, held-message / MCP prompt dashes,
 * permission prompt ordering, auto model switch keeps effort, paste on
 * release, reduce motion, Windows, VSCode, Cloud sessions, Claude Tag, Code
 * Review.
 *
 * Last review: 2.1.285 -> 2.1.286 on 2026-09-30. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.286, and it has an entry
 *  (~95 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.285 vs 2.1.286.
 *
 *  Clean pass: nothing to change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical (40 entries). No new record type.
 *    - `hook_event_name` 33, `subtype:` 148, SDK `this.request({subtype})`
 *      53, `type:"control_*"` 4, `origin:{kind}` 12: all set-identical.
 *    - `turnOrigin` 27, `turnPosition` 21: count-identical.
 *    - `.describe()` strings: 1937 -> 1941. Three `@internal` session-server
 *      latency fields (`server_received_wall_ms` on user messages, echoed
 *      as `user_message_server_received_wall_ms` on the result, plus a
 *      prompt-size input-token sum) — written by claude.ai's session
 *      server, not a host obligation; an MCP result `_meta` note (CLI
 *      strips its own `com.anthropic/` keys); a marketplace-name rewording.
 *    - `system:model_fallback`: same keys, same `trigger` enum. `content`
 *      may now carry a suffix naming a 1M -> 200K context drop — prose we
 *      already render verbatim. The "retry once on the previous model of
 *      the same tier" refusal fix reuses the existing subtypes.
 *    - `/usage` anchors: `Current session`, `Current week`, `Extra usage`,
 *      `% of usage`, `Total cost`, `Resets` count-identical; `Usage:`
 *      253 -> 256 and `MCP servers` 439 -> 448 are minifier renames and
 *      help text. `usage-runner/parser.ts` is safe.
 *
 *  Checked and inert:
 *
 *   - `claude auth status` now reports `authMethod:"api_key"` for a Console
 *     `/login managed key` (was `claude.ai`). account-identity.ts:130 passes
 *     the string through; nothing in the renderer branches on it.
 *   - "Improved commit guidance: a `verify` skill is run right before
 *     committing". This repo has one, and `/commit` already runs
 *     verify.sh as step 1 — a model committing outside `/commit` may now
 *     run the gate itself. Behavioural, not wire.
 *   - Checked and in our favour: `--resume` no longer drops turns after
 *     parallel tool calls in a crashed session; tool/hook non-text results
 *     no longer 400; macOS "Login expired" after `/login` elsewhere with a
 *     leftover `~/.claude/.credentials.json`; subagent typed-message no
 *     longer duplicated in its transcript; SDK MCP re-enable of an
 *     already-connected server is cheaper; retries capped at 14 requests
 *     per model call (existing `api_retry` path).
 *
 * No OmniFex impact: permission prompt "2 of 5", fullscreen list mouse /
 * scrollbars / "↑ N more", gcp/awsAuthRefresh, cloud sessions, gateway spend
 * meter, Remote Control, `/status` profile, secret/URL redaction, `/feedback`
 * zip, MCP handshake / sign-in link, `/usage` MCP crediting, claude.ai
 * plugins, subagent hand-back name, task tools in subagents, worktree
 * CLAUDE.md reload, Workflow stall restart, `/compact`/`/clear`/`/rewind`
 * in agent view, background job status, commit attribution reminder,
 * ctrl+enter send-now, background-agent replies, WebFetch artifact reads,
 * permission prompt styling, Ctrl+G, slash suggestion matching, output
 * style / theme pickers, `/hooks` layout, gray prompt color, `--bare`
 * (we never pass it), npm plugin sources, `/exit` worktree removal,
 * `claude-api` skill, `/ultrareview` link, Windows, VSCode, Claude Tag.
 *
 * Last review: 2.1.284 -> 2.1.285 on 2026-09-29. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.285, and it has an entry
 *  (~150 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.284 vs 2.1.285.
 *
 *  Finding 1 fixed in the pass. Nothing else needs a change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: set-identical. No new record type.
 *    - `hook_event_name` literals: 33 in each, set-identical.
 *    - `subtype:` literals: 136 -> 148, none removed. New: the stream-only
 *      `session_title_changed` (finding 1), and eleven `ui_*` (`ui_toast`,
 *      `ui_status`, `ui_invalidate`, `ui_log`, `ui_panes`, `ui_scroll`,
 *      `ui_focus`, `ui_copy`, `ui_prompt_fill` / `_read` / `_suggest`) — a
 *      plugin-drawn-UI host protocol. Every emitter and `sendUiHostRequest`
 *      is gated on the function-hooks feature
 *      (`CLAUDE_CODE_ENABLE_FUNCTION_HOOKS`, default off), so none reaches us.
 *    - SDK `this.request({subtype})`: 53 in each, set-identical.
 *    - `type:"control_*"`: same 4 envelopes.
 *    - `origin:{kind}`: `human` 8 -> 9, `person` 2 -> 3, `plugin` 7 -> 9;
 *      `bundle` / `folder` / `overlay` gone. The latter are plugin-source
 *      kinds, not prompt origins; `messageKind.ts` reads `human` only.
 *    - `turnOrigin` 27, `turnPosition` 21: count-identical.
 *    - Bare `kind:"…"` 904 -> 823: git-plumbing vocabulary dropped (the
 *      `/ultrareview` upload rewrite), same for ~20 `"--git-flag"` literals.
 *      New CLI flags `--desktop`, `--values-stdin`; neither is one we pass.
 *    - `.describe()` strings: 1884 -> 2120, almost all `@internal` plugin-UI
 *      (panes, Button/Input/Select, composer fill). Others: turn-latency
 *      metrics, a `decision_reason_code` closed set on `can_use_tool`,
 *      `allowedProviders` refusal reason, sandbox fields "as enforced",
 *      `alwaysLoad` exception. No host obligation for a stream-json host.
 *    - `/usage` anchors: `Current session`, `Current week`, `Extra usage`,
 *      `% of usage`, `Total cost`, `Resets` count-identical; `Usage:`
 *      252 -> 253 and `MCP servers` 425 -> 439 are help text.
 *      `usage-runner/parser.ts` is safe.
 *
 *  1. `system:session_title_changed` WOULD DRAW AN "UNRECOGNIZED RECORD"
 *     CARD. FIXED IN THIS PASS.
 *
 *     `{type:"system", subtype:"session_title_changed", title, uuid,
 *     session_id}` — ungated, print mode only. Sent at startup when the
 *     session already has a custom name (every resume of a renamed session)
 *     and after each rename, including our own `rename_session`; never for
 *     an AI title. Stream-only, so `shouldForwardStreamMessage` forwards it
 *     and `classifySystem` returned `unknown`. The `custom-title` JSONL
 *     record already drives the title row, so it is classified
 *     (jsonlClassifier.ts SYSTEM_SUBTYPES) and given its own kind,
 *     `system.session_title_changed`, defaulting to Never.
 *
 *     Same pass, at Greg's request: the stream-only bookkeeping subtypes
 *     stopped being hard-coded drops in messageFilters.ts. Each is now a
 *     kind in a new Live-only section of Appearance settings (dashed by
 *     default: gone after a reload), default Never, switchable on. Repeats
 *     fold by a per-kind registry rule (collapseRepeats.ts: `latestInRun`
 *     for snapshots such as thinking_tokens, `onChange` for single values
 *     such as this title). A new stream-only subtype now needs a kind in
 *     KIND_REGISTRY under `live`; liveOnlyKinds.test.ts pins the section
 *     to JSONL_CARRIED_SYSTEM_SUBTYPES.
 *
 *  Checked and in our favour:
 *
 *   - `set_model` now also moves the output-token limit and auto-compact
 *     window. We send it (sessions/queries.ts:92); a mid-session switch to
 *     a 1M model used to keep the old window until restart.
 *   - `--permission-prompt-tool`: a background subagent's permission
 *     request now reaches the prompt tool instead of being auto-denied. The
 *     engine routes every `can_use_tool` to the decider with no turn gating
 *     (claude-cli-engine.ts:206), so these now surface as ordinary prompts —
 *     possibly while the turn is idle. Expect more prompts, not breakage.
 *   - Fork subagents keep plan / `dontAsk` mode; ExitPlanMode plan visible
 *     to permission callbacks when written in the same response.
 *   - `ping` stream_event every 30 s during non-streaming fallback: the
 *     renderer consumes only `content_block_delta` text deltas
 *     (AgentSession.tsx:1336); anything else drops.
 *   - `-p` on third-party providers / telemetry off defaults to auto mode.
 *     Probed 2.1.285 as a stream-json host, empty config dir, no
 *     `--permission-mode`: init reports `permissionMode:"default"` with and
 *     without `DISABLE_TELEMETRY=1`. Bedrock/Vertex not probed. We omit the
 *     flag only when no mode is chosen (claude-cli-engine.ts:84).
 *   - Background Bash stops after its timeout (default 30 min): arrives as
 *     the existing task notification path.
 *   - Compaction marker / loop-wakeup entries with malformed fields no
 *     longer break resume; content-filter errors no longer retried.
 *
 * No OmniFex impact: `CLAUDE_CODE_DISABLE_WEB_FETCH`, `claude --desktop`,
 * `claude plugin configure` / install `--config`, `allowedProviders`,
 * non-streaming timeout retries, `CLAUDE_CODE_FORK_SUBAGENT`, SSH for
 * plugins / worktrees / teleport, managed-settings read errors, cloud
 * sessions, Remote Control, redacted URL passwords, MCP toggle in SDK,
 * `claude mcp list/get/remove`, sandbox auto-allow, auto-mode subagent
 * report turns, `/tasks` System tasks row, `/memory` auto-memory gating,
 * Artifact tool, `/ultrareview`, `/autofix-pr`, `/schedule`, auth refresh
 * lock, PowerShell, cancelled shell setup, vim, `&nbsp;`, fullscreen / ctrl+o,
 * Bedrock / Vertex / Mantle, `/cost` fallback-model attribution, Workflow
 * rejections, hook background processes, WebFetch rate-limit wording,
 * `settings.local.json` trace2, `/claude-api`, device-target Edit,
 * `claude agents` / `attach` / `logs`, `ANTHROPIC_BASE_URL` 1M window,
 * `alwaysLoad` meta, reserved `widgets` MCP name, Windows env, Claude in
 * Chrome, VSCode, Cloud sessions, Claude Tag and Code Review.
 *
 * Last review: 2.1.283 -> 2.1.284 on 2026-09-28. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.284, and it has an entry
 *  (~120 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.283 vs 2.1.284.
 *
 *  Finding 1 fixed in the pass (cosmetic: the price was already right).
 *  Nothing else needs a change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: 31 in each, set-identical. No new record type.
 *    - `hook_event_name` literals: 33 in each, set-identical.
 *    - `subtype:` literals: 136 in each, set-identical.
 *    - SDK `this.request({subtype})`: 53 in each, set-identical;
 *      `side_question` still present.
 *    - `type:"control_*"`: same 4 envelopes.
 *    - `origin:{kind}`: literal set and counts identical (`human` 8). New
 *      additive key `origin.producer:"session-task"` on task-notification
 *      prompts the session itself caused; `messageKind.ts` keys on `kind`
 *      only, so it classifies as before.
 *    - User-record keys: NEW `turnPosition: {promptIndex, turnIndex}`,
 *      stamped beside `turnOrigin` (count 23 -> 27) and sanitized the same
 *      way on resume. Request-fingerprint bookkeeping; nothing in OmniFex
 *      reads it, and it changes no CLI behaviour a host must answer for.
 *    - Bare `kind:"…"` literals 1093 -> 1562 (4 gone: `dashboard`,
 *      `started`, `truncated`, `user`): a new internal event vocabulary
 *      (`apply_*`, `upload_*`, `device_*`, `cloud_*`, `sync_*`) for
 *      cloud/device sync. None reaches stdout or the JSONL map.
 *    - `.describe()` strings: 1713 -> 1723. New: `feedback_mode` /
 *      `bundle_path` for `submit_feedback` (we send none), an `@internal`
 *      `producer:'session-task'`, SubagentHandback report fields, and
 *      `ultracodeAvailable` / `ultracodeRequested` beside `ultracode` (whose
 *      text drops "xhigh effort"). None is a host obligation; OmniFex offers
 *      no Ultracode control, so "offer it only while available" is moot.
 *    - New `"--…"` literals: `--cap-add`, `--dev-bind` (sandbox runtime
 *      args), `--from-link`. None is a flag we should pass.
 *    - `/usage` anchors: `Current session`, `Current week`, `Extra usage`,
 *      `% of usage`, `Total cost`, `Usage:` count-identical. `Resets`
 *      (132 -> 121) is `*ResetsAt` state-variable renaming in the usage-limit
 *      wait rework, not the render; `MCP servers` 417 -> 425 is help text.
 *      `usage-runner/parser.ts` is safe.
 *
 *  1. SONNET 5.5 WAS LABELLED "SONNET 5". FIXED IN THIS PASS (pricing.ts).
 *
 *     `claude-sonnet-5-5` (now the default Sonnet on the API) is $2/$10 with
 *     $0.20 reads — Sonnet 5's exact rates — so the `sonnet-5` substring
 *     priced it right, but also labelled it "Sonnet 5", merging both into
 *     one Cost Report series. Added a display-only `sonnet-5-5` row, which
 *     also makes it pinnable via `extraModelOptions`.
 *
 *  Checked and inert:
 *
 *   - Interactive terminal / VSCode sessions now start in auto mode when no
 *     permission mode is configured. Probed 2.1.284 as a stream-json host
 *     with an empty config dir, with and without `--permission-mode
 *     default`: `system/init` reports `permissionMode:"default"` in both.
 *     Same unauthenticated caveat as the 2.1.283 probe.
 *   - "Yes, but ask again next time" on auto mode's outside-directory read
 *     prompt: a TUI answer; no new permission-suggestion shape reaches the
 *     permission-prompt-tool decider.
 *   - Ultracode as its own toggle: we never set the `ultracode` key.
 *   - Gateway spend limit in `/usage` ("$… / $… spent this month") and
 *     status line `rate_limits.spend_limit.used_usd`: gateway-only, and the
 *     parser ignores lines it has no anchor for; we read no status line.
 *   - Damaged-stream / overload-after-thinking retries, second compaction on
 *     a still-too-long prompt, malformed image `source` no longer crashing
 *     SDK sessions, MCP tool calls waiting 10 s on resume, `/usage` backoff:
 *     upstream fixes in our favour; turn still ends in a `result`.
 *   - `{"decision":"block"}` from Elicitation hooks now honoured, hook
 *     stderr logging: we write no Elicitation hooks.
 *   - `/recap` declining relayed prompts: an SDK host still runs it.
 *   - Non-interactive first turn waits 2 s for `--allowedTools` MCP servers:
 *     we pass no `--allowedTools`.
 *
 * No OmniFex impact: gateway (warnings, Google OTLP auth, `private_key_jwt`,
 * 431 headers, Desktop 1M), keybindings / vim / fullscreen / tab bars /
 * `/model` picker count, `/rate-limit-options`, `/mcp reconnect all`,
 * `claude mcp add` refusal, plugin configure / install / marketplace /
 * managed pre-approval, Foundry host validation, Windows PATH, symlinked
 * `.claude/rules` approval, Explore model inheritance, `/loop` updates,
 * `/ultrareview` worktree upload, Linux sandbox, artifacts, Monitor rows,
 * Workflow sandbox, startup schema, auto-memory markup neutralizing,
 * `claude remote-control` trust, retry budget, Sonnet safeguard notice,
 * Opus-pin safety switches, usage-limit wait UI, VSCode, cloud sessions,
 * Claude Tag and Code Review.
 *
 * Last review: 2.1.282 -> 2.1.283 on 2026-09-25. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.283, and it has an entry
 *  (~90 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.282 vs 2.1.283.
 *
 *  Finding 1 fixed in the pass; latent (zero `dev-mods` records on disk in
 *  either account). Nothing else needs a change.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: 30 -> 31, ONE NEW RECORD TYPE, nothing removed.
 *      `dev-mods` (`last-wins`, `always`). See finding 1.
 *    - `hook_event_name` literals: 33 in each, set-identical.
 *    - `subtype:` literals: 136 in each, set-identical.
 *    - SDK `this.request({subtype})`: 53 in each, set-identical;
 *      `side_question` still present.
 *    - `type:"control_*"`: same 4 envelopes. `control_request` 20 -> 21 is
 *      bundle reshuffling (remote-session hook code moved in) plus one
 *      cloud-session `initialize` posted over HTTP — not our wire.
 *    - `origin:{kind}`: one new literal, `remote`, on cross-session tool
 *      calls (`remoteCall.origin`, with transport / callerSessionId). Not a
 *      prompt origin; `human` count unchanged (8), `turnOrigin` count
 *      unchanged (23).
 *    - `.describe()` strings: 1712 -> 1713 (all quote styles). Reworded: the
 *      internal share-URL field. Removed: the artifact `db_op` paging
 *      options. New: an `@internal` "attached machine" tool-leg field (the
 *      `--attach-serve` remote tool path), and GetTask's `taskId` ("The
 *      taskId from the result that moved the command to the background";
 *      tool gated on `tengu_violin_rosin`, default false — an unknown tool
 *      renders generically). None is a host obligation.
 *    - New `"--…"` literals: `--attach-serve` (the CLI's own tool-host
 *      helper spawn), `--client-data-url` (a pass-through list entry), and
 *      `--no-t` (a Bash read-only-table prefix check). None is a flag we
 *      should pass.
 *    - `/usage` anchors: `Current session`, `Current week`, `Resets`,
 *      `Extra usage`, `% of usage`, `Total cost` count-identical. `Usage:`
 *      (250 -> 252), `MCP servers` (396 -> 417) and `Fable` (175 -> 160) move
 *      with help text and the `/mcp` list rework, not the render.
 *      `usage-runner/parser.ts` is safe; the weekly-Fable fix only affects
 *      telemetry-off accounts, and the parser already takes any
 *      `Current week (…)` header.
 *
 *  1. `dev-mods` WOULD DRAW AN "UNRECOGNIZED RECORD" CARD. FIXED IN THIS
 *     PASS (cliSidechannelRecords.ts).
 *
 *     A latch naming the session's plugin "dev mods" folder
 *     (`<config>/dev-mods/<sessionId>`, joined as a hot-reloaded plugin
 *     dir): `{type:"dev-mods", folder, sessionId}`. Written when dev mods
 *     are enabled and restored/re-emitted like every other latch.
 *
 *  Checked and inert:
 *
 *   - "Interactive sessions on third-party providers or with telemetry off
 *     start in auto mode when no permission mode is configured". Probed
 *     2.1.283 with our exact argv and an empty config dir under
 *     `DISABLE_TELEMETRY=1` and `CLAUDE_CODE_USE_BEDROCK=1`: `system/init`
 *     reports `permissionMode:"default"` in both. `get_status` does call a
 *     stream-json host "Session kind: interactive", so re-probe if this ever
 *     widens. Caveat: the probe was unauthenticated.
 *   - `plugin_errors[].path` in `system/init`: nothing in OmniFex reads
 *     `plugin_errors`.
 *   - `--system-prompt` / `--append-system-prompt` now combinable with
 *     `-file` forms: we pass no system-prompt flags.
 *   - SDK fixes (deferred tool call / finished tool result lost on early
 *     turn end, held approval prompt after worker restart, non-streaming
 *     fallback `result.usage`): upstream fixes in our favour.
 *   - MCP fixes (background progress, stdio servers left running, 404 on
 *     stateless remote, sign-in with no URL, `claude mcp add` false
 *     success), images saved to file: CLI-internal.
 *   - `availableModelsMatch` / `deniedModels` managed settings, `/model`
 *     `[1m]` suffix fix: decided inside the CLI; a refused `--model` fails
 *     the session the way it already could.
 *   - `Skill(...)` deny-rule widening and the `claude-ai` name revert: we
 *     write no Skill rules.
 *   - Compaction spinner now counts summary tokens: TUI only; no new
 *     `subtype:` literal.
 *
 * No OmniFex impact: gateway hint headers and `load_test_mode` / `mantle`,
 * OTEL `tool.output`, `/doctor prompt-audit`, fullscreen click-to-expand,
 * workflow model fallback, `DISABLE_PROMPT_CACHING_HAIKU`, every `claude
 * plugin` CLI fix, `installed_plugins.json` recovery, screen-reader dialogs,
 * `/context` MCP instructions row, Warp links, keybindings and vim mode,
 * sandbox git / managed sandbox, auto-memory edit in subdirectories, Remote
 * Control, list/picker UI, artifact reads and watch expiry, startup and
 * first-reply latency, `/ultrareview` text, prompt suggestions, self-hosted
 * runner, Windows, VSCode, cloud sessions, Claude Tag and Code Review.
 *
 * Last review: 2.1.281 -> 2.1.282 on 2026-09-24. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.282, and it has an entry
 *  (~95 lines). Both endpoints are installed, so the wire claims below are a
 *  real binary diff of 2.1.281 vs 2.1.282.
 *
 *  Findings 1 and 2 fixed in the pass. Both are latent: neither has fired
 *  on this machine yet.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: THREE NEW RECORD TYPES, nothing removed.
 *      `api-request`, `api-request-shape`, `api-request-blob`, each
 *      `boundary-cleared` / `route-by-agent`. See finding 1.
 *    - `hook_event_name` literals: 33 distinct in each, set-identical.
 *    - `type:"control_*"`: same 4 envelopes, identical counts.
 *    - `subtype:` literals: 135 -> 136 distinct, nothing removed. New:
 *      `session_metadata` (stream-only system frame; finding 2).
 *    - SDK `this.request({subtype})`: 53 in each, set-identical.
 *    - `origin:{kind}` literal counts identical; `turnOrigin` count
 *      unchanged. The model-consent `choice:` literal set is identical.
 *    - `.describe()` strings: 1710 -> 1712 distinct. New: the
 *      `session_metadata` schema (@internal), `maxProseWidth`,
 *      `allowClaudeInChromeWithManagedMcp`. Reworded: marketplace
 *      look-alike names, MCP content-item `_meta` (the CLI now strips the
 *      `com.anthropic/` prefix), and `allowManagedPermissionRulesOnly`'s
 *      text moved. None is a host obligation.
 *    - New `"--…"` literal: `--ita-invisible-in-index`, a git flag in the
 *      Bash read-only tables, not a CLI flag.
 *    - `/usage` anchors: the `Total …:` lines, `Current session`,
 *      `Current week`, `Resets`, `Extra usage` and `% of usage` are
 *      count-identical. `Usage:` (176 -> 178) and `MCP servers`
 *      (232 -> 229) move with help text and minified identifiers, not the
 *      render. `usage-runner/parser.ts` is safe.
 *
 *  1. REQUEST-REPLAY RECORDS WOULD DRAW A CARD PER API CALL. FIXED IN THIS
 *     PASS (cliSidechannelRecords.ts).
 *
 *     The CLI can now write the exact API request into the session file:
 *     one `api-request` per model call (params, `querySource`, a
 *     `shapeHash`), an `api-request-shape` per distinct system+tools shape,
 *     and `api-request-blob` per new message (`{hash, message}`). Gated on
 *     `CLAUDE_CODE_ELEGANT_MEADOW` or the GrowthBook flag
 *     `tengu_elegant_meadow` (default false), so it can switch on
 *     server-side with no CLI release. Zero occurrences on disk today.
 *     Every JSONL reader in main (cost, Brain `distill.ts`, turn logic)
 *     keys on `type === 'user'|'assistant'`, so the blob's `message` is
 *     not mistaken for a turn. The only exposure was the renderer's
 *     catch-all card, at one per request.
 *
 *  2. `system:session_metadata` WOULD DRAW AN "UNRECOGNIZED RECORD" CARD.
 *     FIXED IN THIS PASS (jsonl.ts, jsonlClassifier.ts, messageFilters.ts).
 *
 *     Stream-only, emitted from the same session-state reporter as
 *     `task_summary` whenever the published-artifact list (`frameUrls`)
 *     changes: `{metadata:{artifacts: [...] | null}}`. `stream-forward.ts`
 *     forwards it (deny-list), and `classifySystem` sent it to the
 *     catch-all. Fires only when a session publishes an artifact.
 *
 *  Checked and inert:
 *
 *   - Fable usage-credits prompt in SDK-hosted sessions now ends the turn
 *     instead of switching models: the turn still ends in a `result`, the
 *     path OmniFex already uses. `model_consent_fallback` remains
 *     classified (jsonlClassifier.ts, sessionStreamReducer.ts); its
 *     `choice` set is unchanged.
 *   - Mid-pattern `:*` Bash rules now honoured from settings files: OmniFex
 *     only generates trailing `:*` (permissions.ts `${base}:*`), and
 *     docs/permission-syntax.md already calls `:*` a trailing shorthand.
 *   - `Skill(anthropic-skills:*)` / `claude-ai` namespace narrowing: we
 *     write no Skill rules and ship no skills in those namespaces.
 *   - Project/local settings ignoring OTEL/telemetry env: OmniFex writes
 *     none of those keys.
 *   - Resume/continue fixes (thinking preserved over `/model` and
 *     `/rename`, `--tools`, `redacted_thinking` retry, undecryptable web
 *     search results, compaction refusal fallback, the xhigh-with-thinking-
 *     off failure): upstream fixes in our favour. We pass no `--tools` or
 *     `--continue`, and we render `redacted_thinking` only.
 *   - Auto mode server classifier default, sandbox `excludedCommands`,
 *     managed-settings validation, `allowManagedPermissionRulesOnly`
 *     `allowed-tools`: decided inside the CLI; the decider sees only asks.
 *
 * No OmniFex impact: `maxProseWidth` and every other TUI render fix (full-
 * screen, diff, cursor, bracketed paste, vim mode, `/skills`, `/tasks`,
 * `/artifacts`, `/feedback`), Claude in Chrome managed MCP, apps gateway
 * `readiness_grace_seconds`, login-refresh lock, CLAUDE.md symlink paths,
 * Bedrock/Vertex, disk-quota Bash output, tool-input validation messages,
 * plugin uninstall, `/install-github-app`, `claude-api` skill text,
 * ultracode styling, Windows, VSCode, cloud sessions and Claude Tag.
 *
 * Last review: 2.1.280 -> 2.1.281 on 2026-09-23. Findings:
 *
 *  Changelog coverage: one version in range, 2.1.281, and it has an entry
 *  (~175 lines). Both endpoints are installed, so every wire claim below is
 *  a real binary diff of 2.1.280 vs 2.1.281.
 *
 *  Finding 1 fixed in the pass. Findings 2 and 3 predate this release;
 *  2.1.281 only widens them. Findings 2 and 3 and opportunity B were fixed
 *  the same day on request.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: byte-identical (1950 bytes). No new record type.
 *    - `hook_event_name` literals: 33 distinct in each, set-identical.
 *    - `type:"control_*"`: same 4 envelopes. The count moves
 *      (`control_request` 19 -> 20, `control_response` 60 -> 64,
 *      `control_cancel_request` 10 -> 7) come from the claim_session handler
 *      and minifier churn, not from a new envelope.
 *    - `subtype:` literals: 133 -> 135 distinct, nothing removed. New:
 *      `claim_session` (SDK host request; see opp. A) and
 *      `per_turn_effort_changed` (stream-only system frame; finding 1).
 *      `error`/`success`/`initialize`/`notification` count moves are the
 *      claim handler's responses.
 *    - SDK `this.request({subtype})`: 52 -> 53, the one addition being
 *      `claim_session`.
 *    - `{parentUuid:` record-builder keys: set-identical. The
 *      `origin:{kind}` literal counts are identical (`human` 8 in each).
 *      `turnOrigin` count is unchanged. One NEW wrapper-level key on user
 *      rows: `commandOutcome: {kind}` on `<local-command-stdout>` rows,
 *      with kind one of `unavailable_headless`, `unknown`, `failed` or
 *      `restart_required`. It is additive and we ignore it (see opp. C).
 *    - New `"sdk"`-bearing enum arrays are a Remote Control bridge scope
 *      (`auto_default`/`auto_settings`/`explicit`/`sdk`) and an MCP transport
 *      list. Neither is `turnOrigin`.
 *    - `.describe()` strings: 1838 -> 1866. New: the claim_session schema
 *      (+ `--await-claim`), `per_turn_effort_active` on init, `view_mode`
 *      (`focus`|`default`) on init (a new `/focus` command), set_model /
 *      set_permission_mode refusal reason codes (`restricted_by_org`,
 *      `unavailable_for_account`, `bypass_disabled`, …), `restoredCwd` on
 *      resume, `conversation_reset` gaining an `onboarding` trigger and a
 *      /clear uuid. Removed: the object-only `attribution` description
 *      (now also takes `false`).
 *    - New `"--…"` literals (`--no-advice`, `--no-lazy-fetch`,
 *      `--no-reuse-object`, `--timestamp`) are git/docker entries in the
 *      Bash read-only flag tables, not CLI flags.
 *    - `/usage` anchors: identical counts. `usage-runner/parser.ts` is safe.
 *    - Elicitation control_request shape: field-identical.
 *
 *  1. `system:per_turn_effort_changed` DREW AN "UNRECOGNIZED RECORD" CARD.
 *     FIXED IN THIS PASS.
 *
 *     The frame is stream-only (queued via the SDK event queue, never in
 *     the JSONL) and always `per_turn_effort_active:false`. The CLI emits
 *     it when the API refuses per-turn effort or mid-conversation system
 *     messages and it retries without them. `stream-forward.ts` forwards
 *     unknown system subtypes by design, and `classifySystem` sent it to
 *     the catch-all. It is now in `SystemSubtype`/`SYSTEM_SUBTYPES` and
 *     dropped in `filterDisplayableMessages`. Tests are in
 *     jsonlClassifier/messageFilters.
 *
 *  2. MCP ELICITATIONS ARE NEVER ANSWERED. PRE-EXISTING. 2.1.281 WIDENS IT.
 *     FIXED the same day. The engine routes `elicitation` and
 *     `control_cancel_request`, and answers any other inbound request with
 *     an error. `sessions/elicitations.ts` queues requests per tab, and
 *     `ElicitationDialog` renders the schema as a form. URL mode opens the
 *     page and accepts; dismissing sends `cancel`. `system:elicitation_complete`
 *     is classified and hidden.
 *
 *     `hostAnswersElicitations` defaults to TRUE in stream-json mode (only
 *     `--permission-prompts none` turns it off). So an MCP server's
 *     elicitation becomes a `control_request {subtype:"elicitation"}` to
 *     us. `claude-cli-engine.ts` routes only `can_use_tool`, so the request
 *     falls through to the message path: nothing answers it, and the
 *     renderer draws an "Unrecognized record: control_request" card. The
 *     CLI parks the session in `requires_action` and waits. The renderer
 *     side (`ElicitationDialog`, `respondElicitation`,
 *     `handle.elicitationResolver`) exists, but nothing ever assigns the
 *     resolver, so that code is dead. 2.1.281 adds URL-mode elicitation
 *     (fields `mode`/`url`/`elicitation_id`, already present in 280's
 *     frame) for browser sign-in flows on 2026-07-28 protocol servers, so
 *     hitting this gets likelier. No occurrence yet in `app_logs`.
 *
 *  3. THE BYPASS-MODE DECIDER APPROVES THE CLI'S DANGEROUS-rm ASK.
 *     PRE-EXISTING, SECURITY-RELEVANT. 2.1.281 WIDENS IT.
 *     FIXED the same day. A live capture (2.1.281, bypassPermissions,
 *     `rm -rf "$(pwd)"`) carries `decision_reason_type:'safetyCheck'`;
 *     `autoDecisionForMode` now sends every safetyCheck to the card in
 *     bypass. Same capture: `rm -rf "$PWD"` and Writes into `.git/` or
 *     `.claude/` never reach the decider at all, because the CLI runs them.
 *     See docs/permission-syntax.md "Safety checks in bypassPermissions".
 *
 *     In bypassPermissions we pass `--permission-mode bypassPermissions`,
 *     so the only asks that reach the stdio decider are the ones the CLI
 *     won't auto-approve even in bypass, and `autoDecisionForMode`
 *     (`permissions.ts`) returns 'allow' for all of them without reading
 *     the payload. 2.1.281 extends that ask to `rm -rf "$(pwd)"`-style
 *     substitution targets and to working-dir-derived variables, and makes
 *     the CLI deny it after 2 minutes. Our instant 'allow' pre-empts both.
 *     This is the bypass twin of the 2.1.280 acceptEdits finding. It is
 *     unverified live: there is no captured payload, so the
 *     `decision_reason_type` to key on is unknown. Capture one before
 *     fixing.
 *
 *  Opportunities, not bugs:
 *
 *   A. `--await-claim` + `claim_session`: a pre-warmed spare CLI that
 *      binds to a cwd/session on claim, which would make session start
 *      near-instant. Constraints: `CLAUDE_CONFIG_DIR` and the other
 *      consumed env keys must be in the spare's spawn env, which means one
 *      spare per account. Model, thinking and flag settings are follow-up
 *      control requests sent after the claim. The spare's permission mode
 *      is a claim field. Everything is `@internal`.
 *   B. `rejects_disabled_thinking` catalog capability (Fable 5, Fable 5.1,
 *      Opus 5.5): the CLI now keeps thinking on for these models. TAKEN the
 *      same day, by deletion. No UI could set "off" after v0.4.70, but the
 *      plumbing (`thinkingConfig`, `--thinking disabled`,
 *      `session_set_thinking`) still ran. It is gone end to end, and
 *      migration v27 strips the key from stored account defaults. Thinking
 *      is always the CLI's adaptive default.
 *   C. `commandOutcome.kind` / `restart_required` / refusal reason codes
 *      on set_model: a host can offer a fix instead of relaying text. Today
 *      a typed TUI-only command (e.g. `/config`) renders its stdout.
 *   D. `view_mode:'focus'` (`/focus`): the model is told the user sees
 *      only final messages, while OmniFex still renders everything. That
 *      only matters if someone types `/focus`.
 *
 *  Checked and inert:
 *
 *   - `"attribution": false`: nothing in OmniFex reads or writes the key.
 *   - `--setting-sources` forwarding: we pass it, and we spawn no
 *     teammates or `/bg` ourselves.
 *   - `--agents` file path, `--add-dir` CLAUDE.md double-send,
 *     `--system-prompt-file` for runners: we pass none of those flags.
 *   - Resume fixes (hidden "Continue" gone, unknown-outcome tool call,
 *     large-session restore, cache-stable history): nothing here depends
 *     on the old behaviour. The unknown-outcome note rides an ordinary
 *     tool_result.
 *   - stream-json plain-string assistant content failing every turn, cwd
 *     deleted mid-session (`restoredCwd`), SDK MCP handshake stall, proxy
 *     stream truncation and stop-reason fixes: upstream fixes in our
 *     favour.
 *   - `mcp_tool` hooks waiting for their server: HooksEditor writes only
 *     `type:'command'`.
 *   - NUL-byte permission rules: the rules UI never produces one.
 *   - send-now backgrounding tools, queued-message placement, Shift+Tab
 *     mode cycling, stale effort in `/effort` over bursty input: TUI-only.
 *     OmniFex drives these through control requests.
 *   - Ctrl+C/Ctrl+D, tabbed-dialog focus, `/usage` tab ↑/↓: the scraper
 *     sends only `\r`, Esc, `/usage\r`, `/quit\r`, and its anchors are
 *     unchanged.
 *
 * No OmniFex impact: Claude apps gateway keys, Bedrock assume_role /
 * guardrail, `/insights`, fullscreen scrollbars and list/hover polish, vim
 * mode, plugin validate/uninstall/update, sandbox excludedCommands and
 * TMPDIR, `claude --bg` trust, Remote Control/cloud/scheduled-task fixes,
 * keychain/OAuth writes, PDF read delays, `/heapdump`, artifact and
 * `/deep-research` changes, auto-mode classifier changes, Windows, VSCode,
 * web, Claude Tag and Code Review entries.
 *
 * Last review: 2.1.278 -> 2.1.280 on 2026-09-22. Findings:
 *
 *  Changelog coverage: 2.1.279 has NO entry in CHANGELOG.md and was never
 *  installed here (versions/ holds 277, 278, 280). The wire diff below is
 *  2.1.278 vs 2.1.280 directly, so whatever 279 shipped is inside it.
 *  2.1.280 is a ~120-entry release.
 *
 *  Finding 1 fixed in the pass; findings 2 and 3 fixed the same day on
 *  request.
 *
 *  WIRE DIFF, reported both ways round:
 *
 *    - Merge-strategy map: byte-identical (1950 bytes, both objects). No
 *      new record type. Nothing for `jsonlClassifier.ts` /
 *      `cliSidechannelRecords.ts`.
 *    - `hook_event_name` literals: 33 distinct in each, set- and
 *      count-identical.
 *    - `type:"control_*"`: same 4 envelopes; `control_response` 58 -> 60 is
 *      the two new handlers below, not a new envelope.
 *    - `subtype:` literals: 123 -> 133 distinct, nothing removed. Ten new,
 *      all SDK host requests backing the VSCode extension's new native
 *      dialogs: `get_status`, `get_skills_dialog`, `get_sandbox_dialog`,
 *      `get_chrome_dialog`, `get_chrome_browsers`, `select_chrome_browser`,
 *      `export_conversation`, `get_plan` (now also an SDK method, was
 *      CLI-internal), `mcp_read_resource` (ui:// only, MCP Apps),
 *      `set_prompt_suggestions_paused`; plus `remote_tools_reannounce`
 *      (worker-epoch plumbing, cloud only). Other count moves (`success`,
 *      `error`, `api_retry`, `set_permission_mode`) are those handlers'
 *      responses. We send none of them; see opportunities.
 *    - User-record `origin` gates: every `kind==="human"` site in 278 has
 *      a renamed twin in 280, plus one new site (image-path inlining).
 *      The `origin:{kind:"human"}` stamp in writeUserMessage stays correct.
 *      turnOrigin sanitizer set unchanged; the 6 -> 10 `turnOrigin`
 *      occurrence move is a new prompt-suggestion controller that skips
 *      suggestions for non-user-started turns, behind a flag defaulting
 *      off (`tengu_chomp_sable`). We do not render prompt suggestions.
 *    - stream-json input schema: `client_composed` lost its @internal tag
 *      and now documents that it skips `@path` expansion, slash dispatch
 *      AND the turn-start attachment pass (nested CLAUDE.md, reminders).
 *      We never set it — correct, since OmniFex prompts are typed. New
 *      optional `inline_pastes: string[]` on user input (see opp. B).
 *      `can_use_tool` request fields and the `decision_reason_code` enum
 *      are unchanged.
 *    - `/usage` anchors: identical counts in both binaries. NB `rg -c`
 *      counts LINES, so "Current week (" reads 5 here vs the 9
 *      occurrences the block below reported — a method difference, not
 *      drift. `usage-runner/parser.ts` is safe.
 *
 *  1. OPUS 5.5 MIS-PRICED. BUG, FIXED IN THIS PASS.
 *
 *     `claude-opus-5-5` ($4/$20, cache reads $0.20 = 0.05x input; fast
 *     $8/$40, reads $0.40 — read off the CLI's own cost table `Lh`) had no
 *     row, so longest-pattern resolution matched `opus-5` and priced it at
 *     $5/$25 with $0.50 reads: +25% on input/output, 2.5x on reads. It is
 *     the new `opus` alias default, so every Opus session from 2.1.280
 *     was overstated. Added an `opus-5-5` row to SHIPPED_PRICING
 *     (`src/lib/pricing.ts`) with tests in `pricing.test.ts`; backfill
 *     re-prices history. Residual: `cacheReadPerM` has no fast variant,
 *     so fast-mode reads price at $0.20, not $0.40.
 *
 *  2. SPAWN-TIME EFFORT (AND THINKING) NEVER REACH THE CLI. PRE-EXISTING
 *     BUG, NOW VISIBLE. FIXED the same day: lifecycle start() forwards
 *     both, buildArgs sends `--effort <level>` and `--thinking disabled`.
 *
 *     `session_start` carries `effort` and `thinking`, but
 *     `lifecycle.ts` start() hands the engine only model + permissionMode;
 *     neither is read in main since the SDK was removed (the SDK used to
 *     take `options.effort`). Only a mid-session picker change is sent
 *     (`apply_flag_settings {effortLevel}`). It went unnoticed because
 *     Opus 5 / Fable 5 default to `high`, which is also the picker's
 *     default. Opus 5.5's catalog `default_effort` is `medium`, and the
 *     changelog says pre-per-model saved effort no longer applies to it —
 *     so a fresh Opus 5.5 session shows "High" and runs medium. Seen in
 *     real transcripts: this review's own session records
 *     `"effort":"medium"` on claude-opus-5-5; prior Opus 5 sessions
 *     `"high"`. Fix: pass `--effort <level>` (and `--thinking`) in
 *     buildArgs. Related entry, inert on its own: Opus 4.7/4.8/Fable 5 no
 *     longer hold their launch-default effort over flag-settings
 *     `effortLevel`, so mid-session changes now stick on those models.
 *
 *  3. SYMLINKED-WRITE FIX IS UNDONE BY OUR acceptEdits DECIDER.
 *     PRE-EXISTING GAP, SECURITY-RELEVANT. FIXED the same day: escalated
 *     edits reach the card (`isEscalatedEdit`), with a folder rule or a
 *     folder grant so one answer sticks. Payloads captured live; see
 *     docs/permission-syntax.md "Edits outside the working directories".
 *
 *     2.1.280 stops `acceptEdits`/allow rules approving a write whose
 *     symlinked path lands outside the tree; it now prompts. A prompt
 *     reaches OmniFex's stdio decider, and `autoDecisionForMode`
 *     (`permissions.ts`) returns 'allow' for ANY Write/Edit/MultiEdit/
 *     NotebookEdit in acceptEdits, path unseen. The CLI auto-accepts
 *     in-tree edits before delegating, so what reaches us in acceptEdits
 *     is exactly the set it refused: out-of-tree and now symlink-escaping
 *     writes. We approve them all. Fix: in acceptEdits, fall through to
 *     the card (null) — or allow only when `blocked_path` is absent and
 *     the realpath is inside the session cwd.
 *
 *  Opportunities, not bugs:
 *
 *   A. `get_status` returns the /status rows (version, account,
 *      provider, model, settings) as text. TAKEN the same day: `/status`
 *      in chat mode opens `CliStatusDialog`, fed by `session_cli_status`
 *      (`queries.ts` getCliStatus). `export_conversation` and `get_plan`
 *      similarly map onto features we build from the JSONL today.
 *   B. `inline_pastes` lets a host name pasted spans; the CLI wraps them
 *      in `<pasted_content>` tags. Tradeoff: the model then treats pasted
 *      text as possibly not the user's instructions — a behaviour change,
 *      not just labelling. Needs paste tracking in the composer.
 *   C. `resolveContextLimit` fell back to 200k unless the id carried
 *      `[1m]`; Opus 5.5 (like Fable 5) is `native_1m`. FIXED the same
 *      day: `contextWindow` is a field on the model rows (SHIPPED_PRICING
 *      + `model_pricing`, migration v26), read off the CLI's baked
 *      `context.window`.
 *
 *  Checked and inert:
 *
 *   - `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`: the 2,048 cap already
 *     existed; the Brain server's `instructions` string is well under it.
 *   - `PermissionRequest` agent-type hooks now refused: HooksEditor only
 *     writes `type:'command'`.
 *   - Ctrl+C/Ctrl+D in dialogs, stray `y`/`n`, text fields losing keys,
 *     Home/End: the /usage scraper sends only `\r`, Esc, `/usage\r`,
 *     `/quit\r`, then kills the pty. None of those changed meaning.
 *   - Model switch from a host no longer misses cache; background-subagent
 *     messages no longer lost in SDK sessions; resumed sessions with
 *     unfinished background work no longer start a turn unprompted — all
 *     upstream fixes in our favour, nothing to change (the last one
 *     removes a turn we could only have displayed, never inferred).
 *   - Write calls with `path`/`file_text` aliases now validate: the
 *     transcript's tool_use may carry the aliased keys, so a Write
 *     widget reading `file_path` could render blank. Unverified — no
 *     sample in hand; revisit if one appears.
 *   - Default model on Pro/Team Standard -> Opus: we omit `--model` for
 *     "default", so the CLI decides; the dynamic catalog labels it.
 *
 * No OmniFex impact: fullscreen/mouse/keybinding fixes, voice dictation,
 * Windows/VSCode/web/Claude Tag/Code Review entries, plugin-marketplace and
 * `installed_plugins.json` fixes, artifact and /ultrareview fixes,
 * self-hosted-runner changes, OTel hook-size fields, auto-mode retry
 * backoff, resume crash fixes for malformed system messages, advisor
 * gateway retry, `/cost` cache-miss naming, `@` suggestion ranking.
 *
 * Last review: 2.1.277 -> 2.1.278 on 2026-09-19. Findings:
 *
 *  Watermark note first: the review was requested as "2.1.276 -> 2.1.278",
 *  but REVIEWED_CLI_VERSION already read 2.1.277 — the previous pass
 *  (block below) bumped it correctly. The real unreviewed range was
 *  therefore exactly one release, 2.1.278, and it has an entry. No gap.
 *  BOTH endpoints installed, so every wire claim below is a real binary
 *  diff of 2.1.277 vs 2.1.278, not an inference from prose.
 *
 *  NO CODE CHANGE MADE. 2.1.278 is a two-entry release and neither entry
 *  breaks the current build. The one entry that reaches us at all lands on
 *  a record shape we already classify.
 *
 *  WIRE DIFF: CLEAN, ALL AXES. Reported both ways round.
 *
 *    - Merge-strategy map: byte-identical (1950 bytes, 2 matches, both
 *      the write map and the merge map). No new record type, none
 *      removed. Nothing to add to `jsonlClassifier.ts` or
 *      `cliSidechannelRecords.ts` this cycle.
 *    - `subtype:` literals: 300 occurrences / 124 distinct in each,
 *      set-identical (empty diff).
 *    - `hook_event_name` literals: identical, counts included.
 *    - `type:"control_*"` envelopes: identical, counts included.
 *    - Control-request subtype names: set-identical. One occurrence-count
 *      move, `"interrupt"` 61 -> 68, and it was RUN DOWN rather than
 *      waved off as noise: a context set-diff of `.{45}"interrupt".{45}`
 *      shows every 277 context reappearing in 278 under renamed minifier
 *      identifiers (`r7e`->`o7e`, `Cm`->`wm`, `y6r`->`I6r`, `Lce`->`Mce`),
 *      plus ONE genuinely new context — `j$e=()=>Jq("interrupt")` inside
 *      `V$e`, the React component for the new auto-mode notice (finding 1).
 *      That is a TUI confirmation dialog's Esc handler, not a protocol
 *      change. `apply_flag_settings`, `set_permission_mode`, `set_model`
 *      and `can_use_tool` are all unmoved. `permissions.ts` and
 *      `runtime.ts` need nothing.
 *    - `/usage` TUI anchors: "Current session" (3), "Current week (" (9),
 *      "Resets " (6), "Total cost:" (2), "What's contributing to your
 *      limits usage?" (3) — identical counts in both binaries.
 *      `usage-runner/parser.ts` is safe.
 *
 *  1. AUTO MODE'S CLASSIFIER MOVES SERVER-SIDE. REACHES US; ALREADY
 *     HANDLED. NO CHANGE.
 *
 *     The headline entry. For Enterprise plans, Claude API accounts,
 *     Bedrock, Vertex and Foundry, auto mode now asks the SERVER to run
 *     its safety checks as part of the session's own model requests and
 *     does not charge for them. When the server's checks cannot reach the
 *     session — most often an LLM gateway that strips the `safeguards`
 *     request field or the `safeguard_results` response key — the CLI
 *     falls back to its own billed classifier requests and warns once.
 *     Pro, Max and Team never see it. Docs:
 *     https://code.claude.com/docs/en/auto-mode-classifier-billing
 *
 *     WHY THIS IS NOT OUT OF REACH, contra the 2.1.236 note two blocks
 *     down that filed auto mode under "no OmniFex impact" because
 *     `PermissionMode` has no `auto`. That reasoning was about the ARGV
 *     union, and it is incomplete. `claude-cli-engine.ts:21-31` spells
 *     out the actual arrangement: the CLI's `--permission-mode` accepts
 *     only four values, and OmniFex ALSO supports `'auto'` and
 *     `'dontAsk'`, applied after spawn via the `set_permission_mode`
 *     control_request (`lifecycle.ts:335-338`,
 *     `engine.applyExtendedPermissionMode`). OmniFex chat sessions can
 *     and do run in auto mode. TUI sessions can reach it too, by
 *     shift+tab, since the CLI owns the mode there.
 *
 *     WHAT ARRIVES ON THE WIRE, read off the binary rather than the
 *     prose. The notice is built by `Vmn()` (title + paragraphs, with a
 *     gateway-naming variant) and flattened by `wBr()`. The emission site
 *     branches on output format:
 *
 *       if (outputFormat === "stream-json" && verbose)  -> system message
 *       else                                            -> process.stderr
 *
 *     `buildArgs()` in `claude-cli-engine.ts` passes BOTH `--output-format
 *     stream-json` and `--verbose`, so we take the first branch and the
 *     text arrives as a record, never as stderr we would drop. The record
 *     is `{type:"system", subtype:"informational", level:"warning",
 *     content}` — the CLI's generic informational builder, present
 *     unchanged in 2.1.277 (9 occurrences) and covered by
 *     `jsonlClassifier.ts:261` and `jsonl.ts:162`. It renders through the
 *     existing `system.informational` kind. No orange "Unrecognized
 *     record" card, no parser change.
 *
 *     AND IT DOES NOT BLOCK US. In the TUI the notice holds the action
 *     until Enter (continue, billed as before) or Esc (cancel the turn).
 *     Headless has nothing to press, and the binary agrees with the docs:
 *     the gate resolves `Promise.resolve("continue")` when the
 *     interactive predicate is false. A chat session in auto mode emits
 *     one warning card and carries on.
 *
 *     Residual, cosmetic and NOT worth pre-empting: an Enterprise or API
 *     account driving OmniFex chat in auto mode behind an incompatible
 *     gateway gets that card once per session. It is accurate and
 *     actionable text; suppressing it would hide a real billing fact.
 *
 *     Second-order, worth recording so it is not mistaken for a
 *     regression later: where the server DOES run the checks, classifier
 *     overhead stops being billed. Auto-mode sessions on affected plans
 *     will report LOWER cost from 2.1.278 onward. `session_cost_daily`
 *     and the Cost Report read what the transcript carries, so the drop
 *     is correct, not a loss of data.
 *
 *     `CLAUDE_CODE_AUTO_MODE_SERVER` (0 opts out on gateways; unread on a
 *     direct API connection; upstream calls it temporary): grep confirms
 *     OmniFex sets it nowhere, and should not start. It is a deployment
 *     knob for a gateway operator, not something a wrapper should decide
 *     on the user's behalf.
 *
 *  2. `/status` GAINS AN `Auto mode server` ROW. NO IMPACT. VERIFIED, NOT
 *     ASSUMED.
 *
 *     New literal in 2.1.278 (2 occurrences, 0 in 2.1.277), built by a
 *     row function returning "Enabled" / "Disabled" alongside the
 *     existing "Managed settings (remote)" and "Organization policy"
 *     rows. We do not scrape `/status`: `usage-runner.ts` drives `/usage`
 *     only, and its READY_MARKERS / ESC_DISMISSIBLE sets are untouched by
 *     a row inside a panel we never open.
 *
 *     DELETED IN THIS PASS, pre-existing and NOT 2.1.278 drift: the
 *     "Manual refresh via `claude -p \"/status\" --output-format json`"
 *     banner comment formerly at `rate-limits.ts:505-507` sat directly
 *     above the service's `return {...}` with no code beneath it — a
 *     section header for a surface that was never built. The 2.1.274 ->
 *     2.1.276 block below called it "a stale section header over an
 *     unimplemented path" and deferred deletion to "the next pass through
 *     that file"; two reviews in a row then stopped to re-derive that it
 *     names no code, which is exactly the tax the repo rule about dead
 *     code exists to stop. It is gone now, so the next reviewer who greps
 *     `/status` finds only this block and the one below it.
 *
 * No OmniFex impact: nothing else — 2.1.278 has exactly two changelog
 * entries and both are covered above. Recorded so the next reviewer does
 * not re-derive it: this release moved no JSONL record type, no control
 * request, no hook event, no permission-rule semantics, no `/usage`
 * anchor, and no `startSession` parameter.
 *
 * Last review: 2.1.276 -> 2.1.277 on 2026-09-18. Findings:
 *
 *  POST-HOC (2026-09-20): this pass MISSED a real regression. From 2.1.277
 *  the CLI stamps stdin prompts `turnOrigin:"sdk"` and its auto-naming
 *  (`ai-title`) only fires for a message whose `origin` is absent-or-human
 *  under the old rule, human-only under the new one. OmniFex never stamped
 *  `origin` on the user messages it writes, so 0 of 36 sessions on
 *  2.1.277/278 were named (100% on 2.1.268-2.1.276). The record-type map
 *  was genuinely unchanged — the drift was a new KEY on a record we already
 *  classify, plus a changed gate. Fixed by stamping `origin:{kind:"human"}`
 *  in claude-cli-engine.ts writeUserMessage, which the CLI's own input
 *  schema documents as the host's obligation. The review prompt now diffs
 *  record keys, input-schema `.describe()` strings and SDK control subtypes.
 *
 *  Changelog coverage: the range is exactly one release, 2.1.277, and it
 *  has an entry (a ~60-item release). No gap. BOTH endpoints are
 *  installed, so every wire claim below is a real binary diff of the exact
 *  range, not an inference from prose.
 *
 *  NO CODE CHANGE MADE AT THE TIME (see post-hoc note above). Nothing
 *  else in this release breaks the current build.
 *  The one item worth acting on is an opportunity, not a bug, and it is
 *  gated off by default upstream — see finding 1.
 *
 *  WIRE DIFF: CLEAN, ALL FOUR AXES. Reported both ways round.
 *
 *    - Merge-strategy map: byte-identical. Both objects (write map and
 *      merge map) match character for character across 2.1.276/2.1.277.
 *      No new record type, none removed. `memory-mode` — added last
 *      review, still latent — is unchanged at "always"/"accumulate".
 *      Nothing to add to `jsonlClassifier.ts` or
 *      `cliSidechannelRecords.ts` this cycle.
 *    - `subtype:` literals: 126 in each, set-identical (empty diff).
 *    - `hook_event_name` literals: 33 in each, set-identical.
 *    - `type:"control_*"` envelopes: identical — control_request,
 *      control_response, control_request_progress, control_cancel_request.
 *    - Control-request subtype names: set-identical. One occurrence-count
 *      move, `hook_callback` 7 -> 8. Minifier/callsite noise: the literal
 *      set did not change, and `apply_flag_settings` (32),
 *      `set_permission_mode` (22), `set_model` (12) and `can_use_tool`
 *      (31) are all unmoved. `permissions.ts` and `runtime.ts` need
 *      nothing.
 *    - `/usage` TUI anchors: the strings `parser.ts` keys on
 *      ("Current session", "Current week (", "Resets ", "Total cost:",
 *      "What's contributing to your limits usage?", the four ranked-table
 *      headers) occur 14 times in each binary, unchanged.
 *      `usage-runner/parser.ts` is safe.
 *
 *  1. AGENTS.md AS PROJECT INSTRUCTIONS. OPPORTUNITY, NOT A BUG. NOT TAKEN.
 *
 *     The headline entry: "in a project with no CLAUDE.md, Claude Code
 *     reads AGENTS.md instead". Read off the binary rather than the prose,
 *     it ships as an internal plugin (`PLUGIN_NAME` "agents-md") with a
 *     four-valued `instructionFiles` option:
 *
 *       "claude-md"                — CLAUDE.md only, today's behaviour
 *       "claude-md-or-agents-md"   — DEFAULT; AGENTS.md only when the
 *                                    project has no CLAUDE.md of its own
 *       "claude-md-and-agents-md"  — both, without double-loading a file
 *                                    CLAUDE.md already imports
 *       "managed-only"             — drop project and user files, keep
 *                                    the org's managed policy
 *
 *     Lookup paths are ["AGENTS.md", ".claude/AGENTS.md"] against
 *     ["CLAUDE.md", ".claude/CLAUDE.md", "CLAUDE.local.md"], and the
 *     probe `lstat`s for isFile() || isSymbolicLink() — so a symlinked
 *     AGENTS.md counts, which is exactly this repo's own layout.
 *
 *     GATED OFF UPSTREAM. `isOnByDefault` is literally `false` and
 *     `isAvailable` is `<gate>() && statsig("tengu_agents_md_mod", false)`
 *     — a remote gate defaulting closed. So the behaviour is not live for
 *     Greg today, which is why this is filed as an opportunity rather
 *     than a bug we now have.
 *
 *     WHAT IT COSTS US WHEN THE GATE OPENS: `findClaudeMdFiles`
 *     (`daemon/services/claude.ts:1070`) hardcodes the CLAUDE.md name in
 *     all three of its passes — root (claude.ts:1089), `.claude/`
 *     (claude.ts:1092), and the depth-3 recursive walk
 *     (claude.ts:1108, `entry.name === 'CLAUDE.md'`). A project carrying
 *     only AGENTS.md therefore shows an EMPTY memory list in OmniFex while
 *     the CLI is actively loading that file. The list is not wrong about
 *     any file it shows; it is blind to a file that is now load-bearing.
 *
 *     PRE-EXISTING AND UNRELATED TO THIS RELEASE: the same function has
 *     never listed `CLAUDE.local.md` either, though the CLI has always
 *     read it. Same one-line fix site. Recorded here so the next reviewer
 *     does not re-derive it and does not misattribute it to 2.1.277.
 *
 *     Not fixed in this pass: it is a feature change to a renderer
 *     surface, not a drift fix, and CLAUDE.md wants a go-ahead before
 *     implementing beyond a trivial fix.
 *
 *     RESOLVED the same day, and not the way this entry proposed. The fix
 *     was not to teach `findClaudeMdFiles` more filenames — that function
 *     is gone, along with its IPC channel. A session's instruction files
 *     are now read from the CLI's own `attachment` records, which report
 *     what it ACTUALLY loaded. No filename appears in that path at all, so
 *     AGENTS.md, CLAUDE.local.md and whatever the CLI adds next are
 *     correct without further work here. See
 *     docs/superpowers/specs/2026-09-18-session-context-ledger-design.md.
 *
 *  2. `claude -p` NO LONGER HANGS AFTER AN INTERNAL ERROR. ALREADY HANDLED
 *     — AND IT CLOSES A LATENT HANG ON OUR SIDE.
 *
 *     "Fixed `claude -p` and Agent SDK sessions that could hang with no
 *     result after an internal error; they now report the error and exit
 *     with code 1."
 *
 *     `runCliOnce` (`daemon/services/sessions/summary-query.ts:141`) is
 *     the single `-p` callsite in the repo, and it has NO timeout and no
 *     `.kill()` — verified, not assumed. It resolves purely on the child's
 *     `exit` event. So under 2.1.276 an internal CLI error left that
 *     promise pending FOREVER, stranding whichever caller was in flight:
 *     a session summary, a Brain `extract`, or a Brain `curation` (both
 *     import `CliRunResult` from this module). Under 2.1.277 the child
 *     exits 1 and the `code !== 0` branch at summary-query.ts:165 rejects
 *     with the stderr tail, which is the behaviour that code was already
 *     written for.
 *
 *     No change needed — the handling is correct and now actually gets
 *     reached. Worth knowing that our lack of a timeout is currently
 *     insured by a CLI-side fix rather than by our own code; if a future
 *     release regresses it, the symptom is a Brain queue item stuck in
 *     flight with no error, not a failure.
 *
 *  3. HEADLESS RESUME NOW SAVES COST/USAGE TOTALS AT EXIT. INERT FOR US.
 *
 *     "Fixed a headless resume (`claude -p --resume`, the SDK, a VS Code
 *     extension window reload) starting the session's cost and usage
 *     totals at zero; headless sessions now save their totals at exit."
 *
 *     Sounds like a Cost Report double-count risk; it is not. OmniFex
 *     derives cost from per-message token counts
 *     (`cost/session-cost-core.ts:105-107`, input/output/cache_read), and
 *     reads the CLI's own running total NOWHERE — `cost-state` appears
 *     only as a sidechannel record to be ignored
 *     (`sessions/stream-forward.ts:48`, `lib/cliSidechannelRecords.ts:42`).
 *     A changed `cost-state` payload cannot move `session_cost_daily`.
 *     Confirmed too that this shipped no new record type (see wire diff).
 *
 *  4. TYPED-WHILE-BUSY MESSAGES NO LONGER DROPPED. IMPROVEMENT, NO CHANGE.
 *
 *     "Fixed messages typed while Claude is still working sometimes being
 *     ignored by the model." In TUI mode OmniFex writes keystrokes into
 *     the pty and renders an optimistic echo that the CLI's own JSONL
 *     record is supposed to replace (see the prompt-echo reconciliation
 *     note). A prompt the CLI silently dropped produced an echo no record
 *     ever replaced — a user prompt that appears to have been sent and
 *     never ran. This removes that source. Nothing to change; the
 *     reconciliation path is unmoved.
 *
 *  5. ATTACHMENT RE-RENDER ON RESUME. STRICTLY BETTER, NO CHANGE.
 *
 *     "Fixed attachments recorded earlier in a conversation being
 *     re-rendered after a resume or relaunch." We classify `attachment`
 *     as a transcript record (`jsonlClassifier.ts:63`, `types/jsonl.ts:79`)
 *     and render each occurrence. Fewer duplicate re-emissions on resume
 *     means fewer duplicate cards. The record shape is unchanged.
 *
 *  6. SessionStart HOOK OUTPUT TRUNCATION. INERT BY HISTORY.
 *
 *     "Fixed sessions continued after `/clear` missing part of their first
 *     message when a SessionStart hook printed output." The Brain used to
 *     drive invocation from exactly such a hook; it was replaced by the
 *     MCP server's `instructions` string (`brain/instructions.ts`), and
 *     `daemon/services/claude.ts` does not install a SessionStart hook
 *     of its own. Relevant only if a hook is ever reintroduced — the
 *     module header already argues against that.
 *
 *  NO OMNIFEX IMPACT (verified against the surfaces, not skimmed):
 *  AGENTS.md on Bedrock/Vertex/Foundry carve-out; the two Claude apps
 *  gateway items (`CLAUDE_GATEWAY_PROXY_IS_EGRESS_BOUNDARY`, upstream
 *  `headers:`) and the gateway telemetry/NO_PROXY and loopback-message
 *  fixes; the `/tasks` panel "update waiting" line (we read task_started /
 *  task_notification events in `sessions/background-tasks.ts`, never the
 *  TUI's task panel); "text content blocks must be non-empty"; the
 *  stale-logout fix across CLI builds; the four malformed-`~/.claude.json`
 *  crash fixes (`customApiKeyResponses`, `theme`,
 *  `claudeAiMcpEverConnected`, the Remote Control placeholder record) — we
 *  read that file for OAuth identity and read-modify-write it for trust
 *  (`account-identity.ts:78`, `usage-runner/scratch-cwd.ts:52`) and write
 *  none of those keys; the update-check/`claude update` proxy and
 *  winget/apk fixes; every `claude plugin install` / `/plugin` / skills /
 *  marketplace-policy item (we manage MCP servers, not plugins); Grep,
 *  Glob, Write, Edit and null-byte tool fixes (CLI-internal tool
 *  behaviour); `claude --bg` LSP exit; the five TUI crash/render fixes
 *  (color codes in the prompt, string-valued assistant message on resume,
 *  first-spinner exit, frozen screen, Windows OOM) — we scrape only
 *  `/usage`, whose anchors are unchanged; the SendMessage row-placement
 *  and drag-select "copied" notice fixes; `$TMPDIR` in sandboxed Bash and
 *  the `sandbox.excludedCommands` compound-command fix (we surface no
 *  sandbox settings — grepped, zero hits); Cowork/WebFetch refusal
 *  reasons; the `claude agents` dispatch input scrambling; the stop-hook
 *  summary resume crash; Windows long-path PDF reads; `--worktree` skill
 *  loading (`git-worktrees.ts` only parses `git worktree list`); resumed
 *  subagent MCP-definition re-render; rate-limited artifact publishes;
 *  Console sign-in 400 message; the keybindings Enter rebind; and the two
 *  start-up performance improvements.
 *
 * Last review: 2.1.274 -> 2.1.276 on 2026-09-18. Findings:
 *
 *  Changelog coverage: BOTH releases in range have entries. 2.1.275 is a
 *  ~120-item release; 2.1.276 is a single line reverting a 2.1.275
 *  regression. No gap. 2.1.274 and 2.1.276 are both installed, so every
 *  wire claim below is a real binary diff of the exact range. 2.1.275 is
 *  NOT installed, which matters for nothing here — the range endpoints
 *  bracket it and the literal sets are compared end to end.
 *
 *  ONE CODE CHANGE MADE (finding 1). Everything else is inert or already
 *  handled.
 *
 *  1. NEW JSONL RECORD TYPE: `memory-mode`. FIXED.
 *
 *     The merge map moved for the first time since 2.1.270, and the
 *     changelog says nothing about it — exactly the case step 3 of the
 *     review exists to catch. 2130 -> 1950 bytes, two independent changes:
 *
 *       + `memory-mode`  ("always" in the write map, "accumulate" in the
 *                         merge map — a log, not a last-wins latch)
 *       - `marble-origami-commit` / `-snapshot` / `-reset`  (removed)
 *
 *     Shape, read off the writer in 2.1.276:
 *
 *       {type:"memory-mode", mode:"on"|"off", afterUuid:string|null,
 *        timestamp:ISO, reason?:string, account?:string, sessionId:string}
 *
 *     It records whether memory was on or off at a point in the
 *     conversation, written by `saveMemoryMode` and re-emitted per session
 *     file. Nothing in OmniFex reads memory state, so it is bookkeeping,
 *     not something to render: added to `cliSidechannelRecords.ts`, not to
 *     `jsonlClassifier.ts`. Left undecided it would have drawn an orange
 *     "Unrecognized record: memory-mode" card per occurrence — the
 *     `atis-latch` failure mode, which reached 379 cards before anyone
 *     noticed.
 *
 *     LATENT, NOT YET FIRING: zero occurrences across every transcript in
 *     both config dirs, because the record is only written when the user
 *     toggles memory. That is why this was fixed ahead of the symptom
 *     rather than after it.
 *
 *     The three `marble-origami-*` types were KEPT in the list despite
 *     being gone from the CLI. The list exists to silence records already
 *     on disk, and transcripts written by 2.1.275 and earlier can still
 *     carry them. This is the "external boundary still emits the old
 *     shape" exemption, not accumulated dead code.
 *
 *  2. `/update-config` now writes `Edit(path)`, not `Write(path)`. ALREADY
 *     HANDLED — the CLI catching up to us.
 *
 *     2.1.275: "Fixed `/update-config` writing `Write(path)` permission
 *     rules, which file permission checks don't match, instead of
 *     `Edit(path)` rules."
 *
 *     This is the CLI conceding the finding OmniFex made in v0.4.115 and
 *     recorded at sessions/permissions.ts:200 — `Edit(path)` is the only
 *     matched file rule; `Write(path)` / `MultiEdit(path)` /
 *     `NotebookEdit(path)` load and are dead. We already build `Edit(path)`
 *     and `permissionCardLogic.ts:76,143` already says so. Nothing to
 *     change, and the note in docs/permission-syntax.md is now corroborated
 *     by the CLI rather than only by our own testing.
 *
 *  3. `--forward-subagent-text` now delivers nested forked-skill frames.
 *     ALREADY HANDLED, but a previously-dead path is now live.
 *
 *     2.1.275: "Fixed `--forward-subagent-text` stream-json and SDK output
 *     dropping the messages of subagents spawned by a `context: fork`
 *     skill, and of forked skills invoked by a subagent or another forked
 *     skill."
 *
 *     We pass `--forward-subagent-text` (agents/claude-cli-engine.ts:62),
 *     so these frames now arrive where they used to be dropped. Both sides
 *     of the handling are keyed generically rather than on nesting depth:
 *     `messageFilters.ts:178` drops any assistant with a non-null
 *     `parent_tool_use_id` from the main transcript, and
 *     `subagentEvents.ts:440` (`collectSubagentOwnedToolUses`) already maps
 *     tool_use ids ISSUED BY a subagent back to their owner, which is
 *     precisely the nested case. `collectForkedSkillDispatches` keys forked
 *     skills off the kickoff prompt, not the tool name, so a fork nested
 *     inside a fork is found the same way a top-level one is.
 *
 *     Direction is ADDITIVE: worst case a forwarded frame names a
 *     toolUseId with no SubagentBar row and the ForwardedText event is a
 *     no-op. No crash, no transcript leakage. Worth an eyes-on check the
 *     next time a fork-heavy session runs — nested rows should now show
 *     narration they previously never received.
 *
 *  Wire diff, the checks that came back clean:
 *
 *   - `hook_event_name` literal set identical (33). `type:"control_*"`
 *     envelope set identical (4). `subtype:"…"` set identical (123) —
 *     including `set_chrome_browser_hints`, still the remote-only inbound
 *     control_request finding 1 of the last review ran down.
 *   - Every `/usage` anchor parser.ts reads is unchanged: `Current session`
 *     3/3, `Current week (` 5/5, `Total cost:` 2/2, `Total duration (API)`
 *     2/2, `Total duration (wall)` 2/2, `Total code changes:` 2/2,
 *     `% of usage` 2/2, `What's contributing` 5/5, `Loading usage data`
 *     1/1, `Showing last-known usage` 2/2.
 *
 *  Entries checked against a surface and found inert, so the next reviewer
 *  does not re-derive them:
 *
 *   - 2.1.276's `advisor_20260301` 400 (the whole release). It only fires
 *     when `ANTHROPIC_BASE_URL` points at a proxy or gateway. OmniFex never
 *     sets it — `util/claude-env.ts:24` deliberately PASSES THROUGH
 *     whatever the shell carried — so we neither caused nor can fix it.
 *     Practical note: 2.1.275 is a broken release behind a gateway and
 *     2.1.276 is the fix, which is why the user is on 2.1.276 already.
 *   - `/status` now shows the gateway-signed-in account. We do not scrape
 *     `/status`. The "Manual refresh via `claude -p /status`" comment at
 *     rate-limits.ts:506 is a stale section header over an unimplemented
 *     path — it names no code. (Worth deleting on the next pass through
 *     that file; not touched here, since this review is not its owner.)
 *   - Plan-usage reads shared for a minute across "editor windows and
 *     non-interactive sessions". usage-runner.ts:228 spawns an INTERACTIVE
 *     pty (`spawnPty(binary, [], …)`) and types `/usage`, so it is neither
 *     category. Even if it were, the runner is a periodic scrape and 60s of
 *     staleness is below its cadence.
 *   - `SubagentStop` hooks with a `matcher` firing for every subagent with
 *     an empty agent type. We WRITE hooks config (types/hooks.ts:203 gives
 *     SubagentStop an "Agent type" matcher) but never run hooks, and the
 *     fix is CLI-internal matching. A matcher we wrote that was silently
 *     over-firing now behaves as the UI always described it.
 *   - The malformed-`mcpNeedsAuthNoticed` launch crash. We read-modify-write
 *     `<configDir>/.claude.json` (mcp.ts:85) and never write that key, so we
 *     were not the source; the CLI is simply more tolerant now.
 *   - The send-now key (ctrl+enter / ctrl+x ctrl+s), queued-message graying,
 *     and the fullscreen notice/scroll/crash fixes. All TUI-local rendering
 *     and keybindings; we scrape neither, and `queue-operation` — the
 *     record a queued send lands as — is already classified
 *     (jsonl-tail.ts:75, stream-forward.ts:35).
 *   - The malformed-transcript resume hardening (four separate entries).
 *     Robustness in the CLI's own reader, not a shape change; our parser is
 *     independent of it.
 *   - `syncClaudeAiSkills` / `syncClaudeAiPlugins`, `/plugin install
 *     --marketplace`, npm `--ignore-scripts`, marketplace credential
 *     redaction. We manage MCP servers, not plugins, and enumerate no
 *     settings.json key set that these would join.
 *   - `otelHeadersHelper` warning, the `</ccmemory>` stray tag, zsh sandbox
 *     exit codes, Read/Grep/Glob memory caps, `/rewind` backup truncation,
 *     sandbox writes to `hooks/`/`config/`, `--drain-wait-sec`, prompt-cache
 *     improvements, Artifact publish/read wording, image paste locations,
 *     `/desktop` and `ListPlugins` wording, terminal backpressure, and every
 *     [VSCode] / [Claude Code on the web] / [Claude Tag] / [Code Review]
 *     entry — no OmniFex surface.
 *
 *  UNRELATED DEFECT FOUND WHILE GREPPING, not from this review and NOT
 *  fixed here: `src/assets/fonts/jetbrains-mono/jetbrains-mono.woff2` and
 *  `src/assets/fonts/plex-sans/plex-sans.woff2` are GitHub HTML pages, not
 *  fonts (~306KB each, `file` reports "HTML document text"). Both are
 *  referenced by live `@font-face` rules at styles.css:99 and :144, so those
 *  two typefaces silently fall back. Landed in c7f31514.
 *
 * Last review: 2.1.273 -> 2.1.274 on 2026-09-17. Findings:
 *
 *  Changelog coverage: 2.1.274 is the only release in range, it is the
 *  newest heading in CHANGELOG.md, and it has a full entry (~120 items).
 *  No gap. BOTH 2.1.273 and 2.1.274 are installed, so every wire claim
 *  below is a real binary diff of the exact range rather than prose.
 *
 *  NO CODE CHANGE REQUIRED. One optional doc addition is proposed in
 *  finding 1 and was deliberately NOT applied without Greg's go-ahead.
 *
 *  Wire diff, the checks that came back clean:
 *
 *   - The JSONL record-type merge map is BYTE-IDENTICAL (2130 bytes, 2
 *     matches, both binaries) — no new record types, so
 *     cliSidechannelRecords.ts and jsonlClassifier.ts need nothing.
 *   - `hook_event_name` literal set identical (33). `type:"control_*"`
 *     envelope set identical (4).
 *   - Every `/usage` anchor parser.ts reads is unchanged: `Current
 *     session` 3/3, `Current week (` 5/5, `Total cost:` 2/2, `% of usage`
 *     2/2, `Loading usage data` 1/1, `Showing last-known usage` 2/2, bare
 *     `Resets` 28/28, `What's contributing` 5/5, `Total duration (API)`
 *     2/2, `Total code changes:` 2/2.
 *   - AskUserQuestion result prose unchanged — `Your questions have been
 *     answered` 2/2, `You can now continue with these answers in mind`
 *     2/2, `preview` 17/17, `annotations` 3/3. The two AskUserQuestion
 *     entries in this release are TUI picker interaction fixes (which
 *     option a note attaches to), not wire changes.
 *   - The `[Request interrupted by user...]` markers are unchanged (10/10
 *     and 2/2), which is what the new `interrupt` userKind anchors on.
 *   - The Bash path-restricted fixed-command lists are unchanged. All
 *     three lists diff only by minifier identifier renames (`_$t` ->
 *     `$jt`, `Lpe` -> `Ome`, `cve` -> `yCe`, `eVn` -> `e8n`); every quoted
 *     command name is identical, so docs/permission-syntax.md:115-118
 *     stays accurate.
 *
 *  Counts that moved, each run down rather than waved off:
 *
 *   - `subtype:"…"` set 122 -> 123. Exactly one new literal,
 *     `set_chrome_browser_hints`. NOT ours: it is an INBOUND
 *     control_request, tagged `@internal`, and the handler rejects it
 *     outright unless `isRemoteTransport()` ("set_chrome_browser_hints is
 *     only accepted in a remote-hosted session"). It is how a cloud host
 *     tells the CLI which Claude-in-Chrome browser to use. OmniFex never
 *     sends it and the CLI never writes it into a transcript.
 *   - `IFS` 33 -> 34 and `tool_use_id` 995 -> 997. Both are findings 1
 *     and 2 below, not noise.
 *
 *  1. The CLI's exec-influencing shell-variable list gained
 *     `BASH_SOURCE_PATH`. Permission semantics — the only real wire
 *     change in this release.
 *
 *     2.1.274: "Fixed Bash permission checks for commands that loop over
 *     or assign certain special shell variables; these commands now ask
 *     for permission."
 *
 *     The list went 24 -> 25 names. Diffed exactly:
 *       ["ENV","BASH_ENV","SHELLOPTS","PS4","GCONV_PATH","IFS","PWD",
 *        "CDPATH","OLDPWD","TMOUT","POSIXLY_CORRECT","BASHOPTS",
 *        "BASH_COMPAT","EXECIGNORE", +"BASH_SOURCE_PATH",
 *        "BASH_LOADABLES_PATH","GLOBIGNORE","GLOBSORT","LOCPATH",
 *        "PATH_LOCALE","NLSPATH","LANG","TMPDIR","TMP","TEMP"]
 *     Assigning one of these yields `kind:"too-complex"` ("IFS assignment
 *     changes word-splitting") or a `command` verdict ("writes shell
 *     variable X (exec-influencing / integer-attr / IFS) — value cannot
 *     be statically verified"), which makes the CLI ASK instead of
 *     auto-allowing.
 *
 *     Direction is STRICTER, so no rule of ours silently stops applying;
 *     our decider is simply consulted more often, which it already
 *     handles. docs/permission-syntax.md does not document this list at
 *     all (no mention of IFS / BASH_ENV / shell variables anywhere in the
 *     file), so nothing in the doc is now false.
 *
 *     PROPOSED, NOT APPLIED: a short paragraph in permission-syntax.md
 *     noting that assignment of exec-influencing shell variables forces a
 *     prompt regardless of allow rules. This is the third tightening on
 *     the Bash-analysis axis (2.1.259, 2.1.268, now 2.1.274) and the
 *     first two were both reverted, so per the pattern already recorded
 *     at permission-syntax.md:57 it should be written as provisional.
 *
 *  2. Transcript self-healing for "unexpected tool_use_id" 400s. NOT a
 *     shape change; no action.
 *
 *     2.1.274: "Fixed sessions getting stuck endlessly retrying
 *     'unexpected tool_use_id' 400 errors: corrupted transcripts now
 *     self-heal where possible, and otherwise a clear error (with a
 *     `/rewind` hint) ends the loop."
 *
 *     `tool_use_id` +2 is this check. The repair is on the request the
 *     CLI builds, not on the file: the record-type merge map is
 *     byte-identical, no new subtype carries a repair marker, and
 *     `handleOrphanedPermission` (28/28), `toolUseID` (423/423) and
 *     `rewind` (193/193) are all flat. Nothing OmniFex reads or renders
 *     changes. (`selfHeal` 3/3 in both is a red herring — it is SSE
 *     heartbeat config for cloud workers, unrelated to transcripts.)
 *
 *  3. Still absent from HOOK_EVENTS: `PreModelSwitch` / `PostModelSwitch`.
 *     PRE-EXISTING, ALREADY ACCEPTED — recorded here only so it is not
 *     re-derived. src/types/hooks.ts:21 lists 31 events; the binary has
 *     33. Both binaries in this range have them, as does 2.1.270, so this
 *     is not 2.1.274 drift. See the accepted-gap note further down.
 *
 *  4. OUT OF RANGE but found while checking finding 0: the annotation
 *     branch at AnsweredAskUserQuestionCard.tsx:201 matches
 *     /User selected Other:\s*"([\s\S]*?)"/ and that prose does not exist
 *     in EITHER binary — `User selected` and `selected Other` are both 0
 *     occurrences in 2.1.273 and 2.1.274, and `user notes:` is 0 too
 *     (bare ` notes:` is 23). So the "Other" annotation path is dead
 *     against the CLI we actually run. Not caused by this release, and
 *     deliberately NOT fixed here — it needs a live capture of the
 *     current tool_result prose to fix honestly rather than a guess. This
 *     is the same drift the AskUserQuestion wire note has warned about:
 *     anchor on question text, not on the surrounding sentence.
 *
 *  Entries with NO OmniFex impact, checked against local code rather than
 *  assumed: `/fast on` under managed policy (fastMode appears nowhere in
 *  this repo outside these review notes — never shipped); `claude agents`
 *  losing --model/--effort/--permission-mode/--agent after an auto-update
 *  relaunch (we never invoke the `agents` subcommand); `"type":"sdk"` MCP
 *  entries now skipped with a warning (mcp.ts never writes that type);
 *  the Stop-prompt-hook 500-character repeat label (`stop_hook_active`
 *  7/7, hook set unchanged — message content, not payload shape); the
 *  `--input-format stream-json` startup no longer waiting 2s on
 *  connecting MCP servers (a free latency win for our headless path, no
 *  action); new `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` (opportunity only);
 *  ordered-list renumbering, memory-pressure warning, click-to-expand and
 *  the Bedrock/Vertex/Foundry subagent-model fix (TUI or non-Anthropic
 *  paths we do not drive); and the whole OTel, Claude apps gateway,
 *  VSCode, Claude Code on the web, Claude Tag and Code Review sections.
 *
 * Last review: 2.1.272 -> 2.1.273 on 2026-09-15. Findings:
 *
 *  Changelog coverage: 2.1.273 is the only release in range and it has a
 *  full entry (67 items). No gap. BOTH 2.1.272 and 2.1.273 are installed
 *  on this machine, so every wire claim below is a real binary diff of the
 *  exact range rather than prose — the first review in a while where the
 *  range and the installed pair line up perfectly.
 *
 *  Wire diff: NOTHING MOVED. This is a clean pass, and the point of
 *  recording it is so the next reviewer does not re-derive it.
 *
 *  The JSONL record-type merge map is BYTE-IDENTICAL (2130 bytes, 2
 *  matches, both binaries) — no new record types, so
 *  cliSidechannelRecords.ts and jsonlClassifier.ts need nothing. The
 *  `subtype:"…"` literal SET is identical (124 distinct both), which is
 *  the check that would have caught another `peer_message_hold`; there is
 *  no new `system` subtype this time. `hook_event_name` literals identical
 *  (33). `type:"control_*"` envelope literal SET identical. Every `/usage`
 *  anchor parser.ts reads is unchanged: `Current session` 3/3, `Current
 *  week (` 5/5, `Total cost:` 2/2, `% of usage` 2/2, `Loading usage data`
 *  1/1, `Showing last-known usage` 2/2, bare `Resets` 6/6. The Bash
 *  path-restricted fixed-command list (the 40 names quoted at
 *  docs/permission-syntax.md:115-118) is identical, so that doc stays
 *  accurate — which matters more than usual this time, see finding 1.
 *
 *  Two counts moved and both were run down rather than waved off:
 *
 *   - `control_cancel_request` 13 -> 10. NOT a wire change: a pure
 *     dependency-injection refactor. In 2.1.272 the parked-permission
 *     rescue path wrote the envelope inline at four sites
 *     (`this.io.write({type:"control_cancel_request", request_id:
 *     this.parkedPermission.request_id})`). In 2.1.273 those four call
 *     `this.withdrawCard(...)`, a new constructor-injected callback
 *     (`withdrawCard` 0 -> 3) built at the composition site as
 *     `(h)=>r.write({type:"control_cancel_request",request_id:h})`. Same
 *     emissions, one fewer literal * 4 + 1. Every surrounding identifier
 *     is unchanged in count (`parkSettledAtBoot` 2/2,
 *     `deferredParkedPermissionRescue` 2/2, `holdingParkedPermission` 3/3,
 *     `registrationKeepsPendingAction` 3/3, `resumeStalePromptCancel`
 *     2/2), which is what confirms refactor rather than removal.
 *   - `disconnected` 119 -> 120. Exactly one new literal, and it is the
 *     TUI notice from the changelog's MCP entry: `" disconnected · open
 *     /mcp to reconnect"`, carrying its own `color:` — a rendered status
 *     line, not a stream record. See finding 6.
 *
 *  NO CODE CHANGE REQUIRED. One optional doc addition is proposed in
 *  finding 1 and was deliberately NOT applied without Greg's go-ahead.
 *
 *  1. The 2.1.268 `eval` / `env -C` deny-rule widening is REVERTED.
 *     Permission semantics, and the second time this exact thing has
 *     happened. docs/permission-syntax.md is still CORRECT — checked line
 *     by line, not assumed, since this is the file behind every
 *     permissions regression we have had.
 *
 *     2.1.273: "Reverted a 2.1.268 change that checked Read and Edit deny
 *     rules on Bash lines the permission checker can't analyze (`eval`,
 *     `env -C`); commands like `time -p make build` prompt again instead
 *     of being denied."
 *
 *     We reviewed the original in the 2.1.267 -> 2.1.268 pass and filed it
 *     as no-impact "CLI-side path matching... only makes rules apply MORE
 *     often" (see that block below). That reasoning held, and it holds
 *     symmetrically for the revert: rules now apply LESS often, back to
 *     pre-2.1.268 behaviour, which is what the doc already describes.
 *     Neither `eval` nor `env -C` is on the 40-name fixed list, and
 *     permission-syntax.md:126-129 already says in terms that anything not
 *     on that list "still runs unchecked... The list is a hardening
 *     measure, not a boundary."
 *
 *     What was NOT yet in the doc is that this is now a PATTERN.
 *     permission-syntax.md:57 already narrated the 2.1.259 widening and
 *     its 2.1.260 revert, and closed with "Don't write file rules
 *     expecting them to constrain what a shell command reads." 2.1.268 ->
 *     2.1.273 is the same ship-then-revert cycle a second time, on the
 *     same axis.
 *
 *     APPLIED at Greg's go-ahead: that same bullet (line 57) now records
 *     the 2.1.268 widening and its 2.1.273 revert alongside the
 *     2.1.259/2.1.260 pair, and says in terms that a future version of
 *     this widening should be treated as provisional rather than as the
 *     new contract. The 40-name fixed list (still :115-118) and the
 *     "runs unchecked" paragraph (:125-128) were re-read and are both
 *     still accurate — no other part of the file needed touching.
 *
 *  2. Sub-agents / background agents no longer falsely reported as failed.
 *     A BUG WE HAD, fixed upstream. Nothing for us to do.
 *
 *     "Fixed sub-agents and background agents being reported as failed,
 *     with their result never delivered, when the final streamed reply
 *     omitted token usage or carried no model id."
 *
 *     Both halves land on us. subagentStreams.ts:101 types a
 *     `task-notification`'s closing status as `'completed' | 'failed'` and
 *     line 128 stores it verbatim, so a spurious upstream `failed` was
 *     rendered as a failed subagent with no way for us to know better. The
 *     "result never delivered" half is the milder one only because we
 *     already degrade gracefully: subagentStreams.ts:209 and :338 fold a
 *     still-`running` row to `completed_inferred` rather than leaving it
 *     open, so it did not become a stuck spinner via
 *     sessionDerivedState.hasOpenSubagents — the session-lifecycle failure
 *     mode docs/session-lifecycle.md:47 warns about. It rendered the
 *     distinct inferred-completion icon instead, which is the design
 *     working.
 *
 *     Confirmed to be an internal-predicate fix with NO wire shape change:
 *     the `status:"failed"` emission sites are identical between the two
 *     binaries (same 12 forms, same counts — `post_failed` 6/6,
 *     `compose_failed` 5/5, and so on), so nothing new appears on the
 *     stream. That is consistent with the subtype set not moving.
 *
 *  3. stream-json dropping a backgrounded subagent's tail. INERT, gated.
 *
 *     "Fixed SDK and `--output-format stream-json` output dropping a
 *     subagent's remaining messages and final report after it is moved to
 *     the background mid-run (e.g. by `CLAUDE_AUTO_BACKGROUND_TASKS`)."
 *
 *     `--output-format stream-json` IS our chat mode
 *     (claude-cli-engine.ts:53-65), so this looked like the most
 *     dangerous entry in the range. It is not reachable: the
 *     auto-background threshold function reads
 *     `if(Oe(process.env.CLAUDE_AUTO_BACKGROUND_TASKS))return 120000;
 *     return 0` — zero, i.e. disabled, unless the env var is set. grep
 *     finds zero references to it anywhere in daemon/ or src/, and
 *     buildClaudeEnv does not set it. A subagent is therefore never moved
 *     to the background mid-run in an OmniFex session, and headless has no
 *     UI to do it by hand. Recorded with the gate so the next reviewer
 *     does not re-panic about a stream-json entry.
 *
 *  4. Context meter double-counting advisor-tool turns. INERT for this
 *     account, established from transcripts rather than from the gate.
 *
 *     "Fixed the context meter and auto-compact counting advisor-tool
 *     turns at roughly twice their real context size, which made
 *     auto-compact fire at about half the real window."
 *
 *     Our gauge reads `selectContextTokens({contextUsage, fallbackTokens})`
 *     (AgentSession.tsx:1069) over the CLI's `get_context_usage` response,
 *     so a CLI-side miscount would have been inherited verbatim. The
 *     `get_context_usage` control-request schema and handler are identical
 *     across the range, as is the context-breakdown categorizer whose
 *     `case"advisor_tool_result"` arm buckets these into `other` — so the
 *     fix is deeper in the accumulator and changes no shape we read.
 *
 *     Reachability, which is what actually settles it: the Advisor tool is
 *     a SERVER-side tool behind the statsig gate `advisor-tool-2026-03-01`
 *     (pre-existing — `advisor_tool` 27/27, `isAdvisor` 2/2, so nothing
 *     about it is new in this range) that surfaces as `server_tool_use`
 *     named `advisor` plus an `advisor_tool_result` content block. Across
 *     EVERY transcript under ~/.claude-personal and ~/.claude-work there
 *     are ZERO occurrences of `"type":"advisor_tool_result"` and ZERO of
 *     `"name":"advisor"`. (Bare substring greps DO hit, but only on this
 *     and prior review sessions' own transcripts — the same false positive
 *     `peer_message_hold` produced last pass. Match on the quoted JSON
 *     form, not the bare word.) The gate has never fired here, so the
 *     meter was never wrong for us.
 *
 *     Worth knowing if it ever flips: an `advisor_tool_result` content
 *     block is a type jsonlClassifier.ts has no case for.
 *
 *  5. macOS Read refusing a dragged-in screenshot. A REAL fix for us.
 *
 *     "Fixed Read on macOS refusing a dragged-in screenshot, or any file
 *     the system reports under a second path, with 'symlink resolution
 *     changed after permission was checked'."
 *
 *     This is ours because of HOW OmniFex attaches images: dropped files
 *     become `@`-mentioned PATHS in the prompt text
 *     (ImageAttachments.tsx / FloatingPromptInput.tsx handleDrop), not
 *     inlined base64. The CLI's Read therefore runs on the real path, and
 *     a macOS screenshot dragged from the desktop is exactly the
 *     second-path case. Nothing to change — recorded because the symptom
 *     ("OmniFex can't read my screenshot") would have read as our bug.
 *
 *     Unrelated to daemon/file-protocol-policy.ts, which has its own
 *     symlink-resolution note for the `greychrist-file://` protocol.
 *     Checked, since the wording collides.
 *
 *  6. MCP mid-session disconnect notification. TUI-only, parser safe.
 *
 *     The new literal is `" disconnected · open /mcp to reconnect"` with a
 *     `color:` field — the TUI's own colored notice. The reconnection
 *     machinery behind it is unchanged (`Max reconnection attempts
 *     (${HG}) reached, giving up` and `mcp_reconnect` 16/16 exist in
 *     both), so only the user-facing notice is new.
 *
 *     It cannot disturb usage-runner/parser.ts: that anchors the MCP table
 *     on the HEADER regex `/^[ \t]*MCP servers\s+% of usage\s*$/m`
 *     (parser.ts:98) and parses rows by anchoring on the `runs` column
 *     rather than counting fields (parser.ts:500-503). A colored inline
 *     status line matches neither. Checked because the enterprise
 *     MCP-servers table in `/usage` is a surface we do scrape.
 *
 *  7. claude.ai-synced skills moving to recoverable trash. INERT,
 *     structurally.
 *
 *     Trash root is `<configDir>/skills/.trash` (and
 *     `<configDir>/plugins/.trash`), deleted after `cleanupPeriodDays`.
 *     The mechanism is PRE-EXISTING — `.trash` 8/8, `.staging` and
 *     `synced` unchanged — 2.1.273 only extends it to skills an org has
 *     turned off.
 *
 *     scanSkillsDirectory (slash-commands.ts:213-238) iterates direct
 *     children of `skills/` and requires `<child>/SKILL.md`. A trashed
 *     skill lives at `.trash/<name>/SKILL.md`, one level deeper, so
 *     `.trash` itself has no top-level manifest and is skipped — we will
 *     never list a trashed skill. Confirmed against the real on-disk
 *     layout: both ~/.claude-personal/skills and ~/.claude-work/skills are
 *     flat today, with no `.trash`, `synced` or `.staging` present.
 *
 *  8. Managed MCP settings ignored alongside server-managed settings.
 *     Same family as last pass's finding 4, and still inert here.
 *
 *     `allowManagedMcpServersOnly`, `deniedMcpServers` and
 *     `disableClaudeAiConnectors` set via MDM or `managed-settings.json`
 *     were being ignored. grep still finds ZERO references to any of those
 *     three keys, to `managed-settings` or to `managedSettings` anywhere
 *     in daemon/ or src/, so as with `managed-mcp.json` the MCP tab
 *     would show servers the CLI may be refusing to load. Takes an
 *     enterprise managed-settings file to trigger; a personal account has
 *     none. Still only worth acting on if OmniFex grows an enterprise
 *     story.
 *
 *  9. Standing gap, now two entries larger:
 *     `permissions.blockReadsOutsideWorkingDirectories`.
 *
 *     Two of this release's entries turn on it — the Bash
 *     prompt-skipping fix, and memory directories chosen by a repo's
 *     settings no longer being loaded, recalled, indexed or used by memory
 *     extraction. OmniFex models the setting NOWHERE: grep finds it in no
 *     file under daemon/ or src/. Last pass noted the gap and did not
 *     chase it; it kept accruing entries.
 *
 *     CHASED THIS PASS, at Greg's go-ahead — docs only, no code.
 *     docs/permission-syntax.md:178 is a new section, "Reads outside the
 *     working directories". It is deliberately its own section rather than
 *     a Gotchas bullet, because FOUR of its properties each contradict
 *     something stated elsewhere in that file, and all four are sourced
 *     from the 2.1.273 binary's own zod `describe` string plus
 *     code.claude.com/docs/en/permissions rather than from memory:
 *
 *       - It INVERTS settings precedence. `true` in any source wins; the
 *         "highest first" list at :162 does not apply to it. It is the
 *         only permission key like this.
 *       - It is enforced in EVERY mode, bypassPermissions included, as a
 *         hard refusal rather than a prompt.
 *       - It fences Read, Grep, Glob AND LSP — four tools, where a
 *         `Read(...)` rule only ever governed one.
 *       - It can turn ITSELF on: picking "block" on auto mode's one-time
 *         outside-read prompt writes it to settings, so a user can have it
 *         set without having edited a settings file.
 *
 *     The OmniFex-specific consequence, and the reason it was worth
 *     writing down: a fenced read is refused INSIDE the CLI — the
 *     evaluator returns `{allowed:!1, decisionReason:{type:"safetyCheck",
 *     circuitBreaker:"outsideReadsBlocked"}}` — so it never becomes a
 *     `can_use_tool` and never reaches our stdio decider. The session
 *     shows a failing Read with NO permission card and no rule to click,
 *     which the permissions UI cannot explain because no rule is involved.
 *     That is the diagnostic the section ends on.
 *
 *     Checked and explicitly NOT claimed: the new `behavior:"ask"`
 *     circuit-breaker paths (runtime-computed paths, non-allowlisted `sed`
 *     scripts, inline interpreters — `python -c`, `node -e`, `bash -c`
 *     and ~17 more in the CLI's interpreter map) do NOT constitute a
 *     bypassPermissions hole for us. The downgrade to `ask` is guarded by
 *     `behavior==="deny" && !settings.some(s =>
 *     s.permissions?.blockReadsOutsideWorkingDirectories===!0)` — i.e.
 *     it fires only when the setting is ABSENT. With it set, the result
 *     stays `deny`. Worth having verified, since an `ask` reaching our
 *     decider under bypassPermissions WOULD be auto-allowed
 *     (permissions.ts autoDecisionForMode) and would have silently
 *     defeated a setting whose whole promise is "every permission mode".
 *
 *     Still unmodelled in CODE, deliberately: OmniFex writes rules, not
 *     settings keys, and there is no permissions-UI surface for a boolean
 *     that no rule can override. Documented so it is diagnosable.
 *
 *     The memory half is the CLI's own memory feature, NOT the Brain. The
 *     Brain reaches sessions as an MCP server (brain-mcp.ts) and is
 *     untouched by it. Checked, because "memory directory" reads like ours.
 *
 * 10. We have no `control_cancel_request` handler at all. PRE-EXISTING,
 *     not a regression — recorded because finding the refactor above is
 *     what surfaced it.
 *
 *     grep finds zero handling of the envelope in daemon/ or src/. The
 *     CLI writes it to withdraw a permission request it has given up on,
 *     which for a `--permission-prompt-tool stdio` host is the signal that
 *     an outstanding `can_use_tool` card should be torn down. We only ever
 *     consume `control_request`/`can_use_tool`
 *     (claude-cli-engine.ts:158-160). A withdrawn request therefore leaves
 *     its permission card on screen until the user answers a question
 *     nobody is listening to. Behaviour is IDENTICAL in 2.1.272, so this
 *     is not something this release broke, and the parked-permission path
 *     that emits it needs a resume with an in-flight permission to reach.
 *     Worth a follow-up on its own merits; out of scope for a watermark
 *     bump.
 *
 * 11. `/login`, `/upgrade`, `/extra-usage` no longer discard earlier
 *     thinking, which forced a full prompt-cache rewrite on the next
 *     request. Nothing to change, but it moves a number we track: the
 *     internal-spend note already records 1h cache writes as ~90% of the
 *     Brain/summaries bill, and this removes a class of gratuitous
 *     full-cache rewrites from ordinary interactive sessions. Expect
 *     slightly lower cache-creation tokens in session_cost_daily going
 *     forward; not a reconciliation discrepancy to chase.
 *
 *  No OmniFex impact: the `x-claude-code-*` LLM-gateway hint headers
 *  behind `CLAUDE_CODE_GATEWAY_HINT_HEADERS=1` (request headers only,
 *  opt-in, invisible to anything we read); forking a `claude
 *  --remote-control` / `/remote-control` session from the Claude app (grep:
 *  we never pass either flag — and Anthropic's "Remote Control" is not
 *  OmniFex Remote, a collision worth re-noting every pass); the subshell
 *  `rm` tightening in bypass mode (CLI-side, and it runs BEFORE delegation,
 *  so it can only reduce what reaches our decider — which returns 'allow'
 *  for everything in bypassPermissions anyway, permissions.ts
 *  autoDecisionForMode); the Bedrock/Vertex/Foundry and gateway 401/403
 *  message rewording, the expired-cloud-login message, and the MCP
 *  sign-in-expiry message (we parse no CLI error prose); auto mode
 *  stopping for Artifact uploads and the Bedrock/Vertex/Foundry local
 *  classifier default + `CLAUDE_CODE_AUTO_MODE_SERVER=1` (our
 *  `PermissionMode` union has no `auto` — sessions/types.ts:16-20); the
 *  stub `.git/info/exclude` recreation (git-watcher.ts reads state and
 *  never mutates a repo); the leading-`!` shell-mode prompt fix, the
 *  doubled-ellipsis spinner, the false-positive frontend-design spinner
 *  tip, and the `/tui` teammate restart (TUI text entry and chrome, not
 *  the JSONL we tail); `.claude/scheduled_tasks.json` running in the wrong
 *  session after being copied into a worktree (grep: zero references — we
 *  neither read nor write that file); `/install-github-app` SAML;
 *  Remote Control clients being refused context-window usage; the
 *  long-session responsiveness work for hook progress and sub-agent
 *  activity (CLI-internal re-processing); every Artifact entry — publish
 *  re-send, single-field database updates, page-read capabilities, the
 *  unserved-file-type error, Markdown document rendering (there is no
 *  Artifact widget under src/components/claude/tools/, so an Artifact call
 *  renders through the generic path); the cloud-session GitHub IP
 *  allow-list / suspended-installation / SSO causes, `/autofix-pr` gh and
 *  webhook errors, and `/web-setup` token and TLS errors; the in-session
 *  SSL/proxy error rewording naming `NODE_EXTRA_CA_CERTS` (grep: zero
 *  references, and proxy.ts configures Electron's proxy, not the CLI's
 *  trust store); `OTEL_LOG_TOOL_DETAILS=1` carrying real agent/skill/
 *  plugin/MCP names on metrics (we emit no OTEL); sign-in also requesting
 *  claude.ai plugin access (account-identity.ts reads `oauthAccount`'s
 *  `emailAddress`/`uuid` from .claude.json and never inspects scopes);
 *  `/bug` and `/feedback` trimming request metadata and
 *  `CLAUDE_CODE_EXTRA_BODY`; the Windows UNC `--add-dir` permission check;
 *  and the entire [VSCode], [Claude Code on the web] and [Claude Tag]
 *  sections.
 *
 * Last review: 2.1.270 -> 2.1.272 on 2026-09-15. Findings:
 *
 *  Changelog coverage: both releases are present. 2.1.271 is a very large
 *  entry (99 lines); 2.1.272 is the bare "Bug fixes and reliability
 *  improvements" with no detail at all, so for that release the binary diff
 *  is the ONLY signal — and it is what produced findings 1-3. 2.1.271 is
 *  NOT installed on this machine; 2.1.270 and 2.1.272 both are, so the wire
 *  claims below span the whole range but cannot attribute a change to one
 *  release rather than the other. Said plainly rather than guessed.
 *
 *  Wire diff: THREE NEW `system` SUBTYPES, and nothing else moved.
 *
 *  The JSONL record-type merge map is BYTE-IDENTICAL between the two
 *  binaries (2130 bytes both) — no new record types, so
 *  cliSidechannelRecords.ts needs nothing. `hook_event_name` literals
 *  identical. `type:"control_*"` envelope literal SET identical. Every
 *  `/usage` anchor parser.ts reads is unchanged: `Current session` 3/3,
 *  `Current week (` 8/8, `Total cost:` 2/2, `% of usage` 2/2, `Loading
 *  usage data` 1/1, `Showing last-known usage` 2/2. The Bash
 *  path-restricted command list (the 40 names quoted in
 *  docs/permission-syntax.md) is identical, so that doc stays accurate.
 *
 *  Three counts moved and all three are noise, checked rather than assumed:
 *
 *   - `Resets` 89 -> 120. The two `` `Resets ${ `` TEMPLATE literals the
 *     /usage TUI actually renders are 2 in BOTH binaries. The jump is
 *     minifier identifier expansion around wall-reset state
 *     (`continuableWallResetsAt`, `weeklyResetsAt`, `shownWallResetsAt`)
 *     plus exactly one new string literal, `Resets can't be used while you
 *     continue at lower priority`, which belongs to the reset-redemption
 *     slash command's message table (beside "Your reset doesn't cover this
 *     limit" and "No reset to use") — not to a /usage window block, so
 *     parser.ts's `/Resets\s+(.+?)\s*$/m` never sees it.
 *   - `control_response` 56 -> 57 and `control_request_progress` 1 -> 2.
 *     The literal set is unchanged; the one genuinely new emitter is a
 *     `control_request_progress` on the `side_question` case of the
 *     **bridge:repl** channel (`onProgress` on the registered
 *     `onSideQuestion` callback). That is the SDK bridge, not the stdio
 *     control channel sessions/queries.ts drives. The rest of the delta is
 *     minifier renaming (`d` -> `_`, `o` -> `d` across the same switch).
 *   - `MCP servers` 203 -> 207 lines: prose, no new table header.
 *
 *  1. `peer_message_hold` — new `type:"system"` subtype. LATENT BUG, and
 *     the only finding in the range worth acting on.
 *
 *     It backs 2.1.271's "Fixed cross-session messages held by the
 *     receiving session's permission-mode policy leaving no trace". The
 *     receiver emits it as its state machine moves an inbound peer message
 *     through `held` (with `cause`), `released`, or `dropped` (with
 *     `outcome`). Shape off the binary: `{ type:"system",
 *     subtype:"peer_message_hold", state, message_uuid?, lane, from,
 *     from_name?, cause?, outcome?, uuid, session_id }`, where `lane` is
 *     `"socket"` or `"stdin"`.
 *
 *     Why it lands on US and not on a surface we don't have: the emit sits
 *     directly beside the CLI's own log line `[cross-session-inbound]
 *     headless: held peer message expired (no approval surface) — dropped
 *     with an expired receipt`. HEADLESS IS US — OmniFex chat mode is
 *     `-p --output-format stream-json` (claude-cli-engine.ts:53-65), which
 *     is precisely a receiver with no approval surface.
 *
 *     It is STREAM-ONLY, never written to the JSONL. Established from the
 *     CLI's own transcript-persistence predicate — one function in the
 *     runHeadless path that excludes `control_response`/`control_request`/
 *     `control_cancel_request`, the `stream_event`/`keep_alive`/
 *     `prompt_suggestion`/`conversation_reset`/`transcript_mirror`/
 *     `command_lifecycle`/`active_goal`/`autocompact_state` types, and a
 *     named list of `system` subtypes. That list is worth knowing about,
 *     because it is the upstream twin of JSONL_CARRIED_SYSTEM_SUBTYPES
 *     read from the other direction: `session_state_changed`,
 *     `permission_denied`, `task_notification`, `task_started`,
 *     `task_updated`, `task_progress`, `background_tasks_changed`,
 *     `feedback_draft_queued`, `control_request_progress`, `notification`,
 *     `post_turn_summary`, `task_summary`, `hook_started`, `hook_progress`,
 *     `hook_response`, `commands_changed`, `elicitation_complete`,
 *     `files_persisted`, `mirror_error`, `code_change_published`,
 *     `tool_host_result`, `peer_message_hold`, `vcs_state_changed`,
 *     `dev_intent`, `turn_preempted`. stream-forward.ts:49-57 already
 *     asserts exactly this about the hook lifecycle, task_started/
 *     task_notification and permission_denied, from observation; this is
 *     the same claim confirmed from the binary.
 *
 *     So the path is: `shouldForwardStreamMessage` is a DENY-list and
 *     forwards it (stream-forward.ts:88) -> `classifySystem` does not know
 *     the subtype -> `kind:'unknown'` (jsonlClassifier.ts:261-264) -> no
 *     filter catches it, because `isCliSidechannelRecord` keys off `type`,
 *     which here is the perfectly well-known `'system'` -> orange
 *     "Unrecognized record: system" card (StreamMessage.tsx:615). That is
 *     the `background_tasks_changed` / `dev_intent` failure mode verbatim,
 *     and messageFilters.ts:146-161 records both of those as the precedent.
 *
 *     NOT observed in the wild: zero real occurrences across every
 *     transcript under ~/.claude-personal and ~/.claude-work. The only
 *     file on this machine containing the string is this review session's
 *     own transcript, from grepping for it. So it is latent, not live —
 *     it needs a peer to actually send a cross-session message to an
 *     OmniFex-hosted session.
 *
 *     NOT FIXED — left for Greg's call, because the classification is not
 *     mechanical. Unlike `dev_intent` (the CLI talking to itself) this one
 *     IS addressed to the reader: it says a message someone sent you was
 *     held or silently dropped. That argues for classifying AND rendering
 *     it rather than adding it to the filter list, which is a real UI
 *     decision rather than a one-line paper-over.
 *
 *  2. `turn_preempted` — new `type:"system"` subtype. INERT, double-gated.
 *
 *     Emitted when a rapid human follow-up preempts an open turn:
 *     `{ subtype:"turn_preempted", reason:"rapid_followup",
 *     preempted_by_uuid, preempted_message_uuids }`, telemetry event
 *     `print_rapid_followup_preempt`. Not in any changelog entry — found
 *     only by diffing, which is the argument for step 3 of the review.
 *
 *     Unreachable for us on two independent gates: the enable predicate is
 *     `surfaceCapabilities.sdkRapidFollowupPreempt() === true &&
 *     H("tengu_zippy_spindle", false)` — an SDK-surface capability we are
 *     not, AND a statsig gate defaulting false. It further requires
 *     `origin.kind === "human"` and `priority === "next"`. Also on the
 *     stream-only list above. If that gate ever flips it draws the same
 *     orange card as 1, so it is worth classifying in the same edit.
 *
 *  3. `turn_handoff_available` — new `type:"system"` subtype. INERT,
 *     managed-cloud-worker only.
 *
 *     `{ subtype:"turn_handoff_available", v, tools[], worker_epoch }`.
 *     Its admission function returns `{admitted:false,
 *     reason:"not_managed_cloud_worker"}` unless `sdkUrl &&
 *     remoteSessionId && environmentKind === undefined`. Note this one is
 *     NOT on the stream-only list, so it would be persisted to the JSONL —
 *     but it is never emitted outside a managed cloud worker, which no
 *     OmniFex session is. Recorded so the next reviewer does not re-derive
 *     the gate.
 *
 *  4. `managed-mcp.json` gaining exclusive MCP control when unreadable.
 *     A REAL divergence, inert for this account. NOT FIXED.
 *
 *     2.1.271: an enterprise `managed-mcp.json` that can't be read or
 *     parsed is no longer ignored — it keeps exclusive control, so user,
 *     project and plugin servers do not load at all. OmniFex's MCP service
 *     has zero knowledge of that file (grep: no hits for `managed-mcp` or
 *     `managedSettings` anywhere in daemon/ or src/), so the MCP tab
 *     would list servers the CLI is refusing to load, with no way to tell.
 *     It takes an enterprise managed-settings file to trigger, which a
 *     personal account does not have. Worth knowing if OmniFex ever grows
 *     a managed/enterprise story; not worth a change now.
 *
 *  5. The permission-rule entries. NO DOC CHANGE NEEDED — checked, not
 *     assumed, since this is the file that has caused every permissions
 *     regression.
 *
 *     Three Bash permission-check fixes land in the range: the file that
 *     `fmt`, `column` and similar commands read being missed when it
 *     follows an option the checker doesn't recognise; files a wildcard
 *     expands to being skipped when the wildcard sits in a pattern or
 *     option value (`grep -v dir/* file`); and shell variable declaration
 *     flags misrepresenting the command being run. All three tighten the
 *     EXISTING fixed-command mechanism rather than change its shape —
 *     `fmt` and `column` are already in the 40-name list at
 *     docs/permission-syntax.md:110-118, and that list is byte-identical
 *     between the two binaries. All three make rules apply MORE often,
 *     never wider, so no OmniFex-written rule changes meaning. The third
 *     is the same family as the zsh `REPORTTIME` note already at
 *     permission-syntax.md:54.
 *
 *     `permissions.blockReadsOutsideWorkingDirectories` (one more Bash fix)
 *     is PRE-EXISTING, not new — 39 occurrences in both binaries — so it is
 *     out of this range. docs/permission-syntax.md has never covered it.
 *     Noted, deliberately not chased here.
 *
 *     The auto-mode changes (inline `!` shell commands in skills and slash
 *     commands following default-mode rules instead of the classifier;
 *     per-command `allowed_domains` for Bash/PowerShell/Monitor under
 *     sandboxing; the subagent hand-back call) are all inert for us:
 *     OmniFex's `PermissionMode` union is `default | acceptEdits |
 *     bypassPermissions | plan` (sessions/types.ts:16-20). There is no
 *     `auto` in it. The `allowed_domains` already in
 *     src/lib/types/toolInput.ts:90 is WebSearchInput's, unrelated — a
 *     coincidence of naming, and checked rather than credited.
 *
 *  6. Three upstream wins on paths we drive hard. Nothing to change.
 *
 *     (a) "Fixed resumed `claude -p` sessions whose tools all come from
 *     MCP servers failing with 'At least one tool must have
 *     defer_loading=false'". Both halves are ours: chat mode is `-p`, warm
 *     restarts respawn with `--resume` (claude-cli-engine.ts:66-67), and we
 *     manage MCP servers. The most directly-aimed fix in the range.
 *
 *     (b) "Fixed `--resume` dropping the 1M context window (`[1m]`) when
 *     the resumed session's model family differs from the configured
 *     default model". Our context gauge falls back to the `[1m]`
 *     model-string heuristic ONLY before live data arrives
 *     (SessionCard.tsx:239-242, resolveContextLimit). This makes the live
 *     window right more often; the fallback is still needed for the
 *     pre-live paint, so it is not now dead code.
 *
 *     (c) "Fixed a cached organization policy being reused after switching
 *     accounts, organizations, or API keys, and the policy not refreshing
 *     until the hourly check when the credential changes mid-session".
 *     Same family as the 2.1.268/2.1.269 multi-process findings below —
 *     OmniFex IS the multi-account, multi-process case by construction.
 *     Not our bug; nothing we read is fed by org policy.
 *
 *  7. `omitClaudeMd` in agent frontmatter and `--agents` JSON. NO IMPACT,
 *     confirmed rather than waved off: grep finds no `omitClaudeMd` and no
 *     writer for `.claude/agents/*.md` anywhere in the repo. Agent
 *     definitions are not ours to write, so a new frontmatter key is inert.
 *
 *  8. The hook-feedback spinner change (SessionStart / UserPromptSubmit /
 *     PreToolUse / SessionEnd hooks announcing themselves with elapsed
 *     time, Esc cancelling a prompt waiting on SessionStart). ALREADY
 *     HANDLED: `hook_event_name` literals are identical across the range,
 *     and `hook_started` / `hook_progress` / `hook_response` are already in
 *     SYSTEM_SUBTYPES (jsonlClassifier.ts:201-203). It is a TUI spinner
 *     change riding subtypes we already classify.
 *
 *  No OmniFex impact: `claude self-hosted-runner --drain-marker-file` and
 *  `--host-config-snapshot`; `--accept-command <sha256>` on `claude plugin
 *  install/update` (we never shell out to `claude plugin`); the
 *  `modelPricing` managed-setting `multiplier` (model-pricing.ts is our own
 *  SHIPPED_PRICING + model_pricing delta table, which reads no managed
 *  setting); every fast-mode entry (`/fast off` when disabled org-wide,
 *  `CLAUDE_CODE_SKIP_FAST_MODE_ORG_CHECK` re-sending, the retry-watchdog
 *  fallback, fast mode in Remote sessions) — the fast-mode UI is still
 *  unshipped and `apply_flag_settings` is unchanged; `ANTHROPIC_UNIX_SOCKET`
 *  org-policy proxying (grep: zero references); the `list_changed` tight-loop
 *  CPU fix, MCP OAuth client-registration fixes, bare-name MCP tool search,
 *  `alwaysLoad` mid-conversation on Foundry, and `claude mcp serve` 30s
 *  progress (all CLI-internal; our MCP service manages config, not
 *  connections); `--bg`/`claude agents` artifact watching and the 5->10
 *  watch limit; `/artifacts` surviving `--resume`; the compaction
 *  double-start of background commands; `/model` cache warning; workflow
 *  usage-limit pause and the default-size change to small/10 (a fan-out
 *  COUNT, not the transcript layout cost-history.ts:62-71 already
 *  recurses); `/reload-skills` count after `/cd`; claude.ai-synced skill
 *  cleanup and `anthropic-skills:<name>`; `/resume`+`/teleport` file-read
 *  tracking; `/resume`/`/continue` fullscreen row counts; inode-0 virtual
 *  drives; `/add-dir` cursor keys; the leading-`!` text-field bug; the
 *  `/hooks` `__proto__`/`constructor` matcher crash (CLI-side; our merge at
 *  claude.ts:1210 is a spread of JSON.parse output, which creates own data
 *  properties and never walks a prototype); the `[⧉ …]` IDE selection pill;
 *  `/mobile` QR; PDF `@`-mention page counts; the Markdown-artifact document
 *  rendering and the three Artifact publish/capability error-message
 *  changes; the gateway `text/plain` non-streaming fix; Monitor watch
 *  deadlines replacing `persistent` (we render no Monitor widget — see
 *  src/components/claude/tools/); the Bedrock/Vertex/Foundry desktop-app
 *  spinner tip, `/desktop`, and those gateways no longer refreshing a
 *  leftover claude.ai login; `CLAUDE_CODE_BG_TASKS_REPORT_RUNNING`-adjacent
 *  cross-session delivery notices for headless SENDERS (we are a host, not
 *  a sender); the bundled `claude-api` skill update; the stale
 *  `.git/config.lock` fix (Linux, and git-watcher.ts reads state rather
 *  than running mutating git); the macOS settings-watcher polling fallback
 *  (CLI-side; our own fs.watch flake is account-identity.ts's, unrelated);
 *  startup model-data validation; the "deep in thought" spinner wording;
 *  spinner-tip availability filtering; the fullscreen stale-background
 *  glitch, st Delete, rxvt-unicode Alt+arrows, and the `^[[?1;2c`
 *  capability-reply stray text (all real-terminal behaviour — our TUI mode
 *  drives node-pty into xterm.js, TerminalView.tsx:49, which answers
 *  nothing it is not asked); the Windows 260-char PowerShell temp path; and
 *  the entire [VSCode], [Claude Code on the web], [Claude Tag] and
 *  [Code Review] sections (OmniFex Remote is our own daemon, unrelated to
 *  any of them).
 *
 * Last review: 2.1.268 -> 2.1.270 on 2026-09-13. Findings:
 *
 *  Changelog coverage: both 2.1.269 (a very large entry) and 2.1.270 (a
 *  single line) are present. No gap. 2.1.269 is NOT installed on this
 *  machine, but 2.1.268 and 2.1.270 both are, so the wire claims below are
 *  a real binary diff spanning the whole range rather than prose.
 *
 *  Wire diff: ONE THING MOVED, and it is additive. `hook_event_name`
 *  literals identical. `type:"control_*"` envelopes identical per-literal.
 *  Every `/usage` anchor parser.ts reads is unchanged: `Current session`
 *  3/3, `Current week (` 8/8, `Total cost:` 2/2, `% of usage` 2/2,
 *  `Loading usage data` 1/1, `Showing last-known usage` 2/2. Two counts
 *  moved and both are noise: bare `Resets` 90 -> 89 is minifier identifier
 *  renaming around `lastArmedResetsAtSeconds`/`shownWallResetsAt` (the two
 *  `` `Resets ${ `` TEMPLATE literals the TUI actually renders are 2 in
 *  both binaries), and `MCP servers` 340 -> 352 is prose, no new table
 *  header.
 *
 *  What did move: three NEW control-request subtypes, and two NEW Bash
 *  `toolUseResult` fields. Details in 1 and 2.
 *
 *  ONE DOC FIX (see 3). Findings 1 and 2 were filed as opportunities and
 *  then BUILT in the same session, at Greg's go-ahead — what shipped is
 *  recorded inline below so the next reviewer does not re-propose them.
 *
 *  One wire fact worth more than either feature, found while building them:
 *  the Bash structured result is spelled `tool_use_result` in the LIVE
 *  stream-json stdout and `toolUseResult` on the on-disk JSONL. Same payload,
 *  two keys. Verified with a real 2.1.270 `-p --output-format stream-json`
 *  run. A comment in subagentEvents.ts:338 asserted the live stream carried
 *  no structured result at all; that was wrong and is now corrected. Anything
 *  reading only `toolUseResult` works in TUI mode and silently does nothing
 *  in chat mode — `taskList.ts:91` already knew this, `bashToolResult.ts`
 *  now does too, and `isAsyncLaunchEnrichment` / `resumedAgentId` still read
 *  one spelling each (left alone deliberately: whether the live stream
 *  carries THOSE particular fields is unconfirmed, and guessing would be the
 *  same mistake in the other direction).
 *
 *  1. `get_hooks_listing`, `list_permission_rules`, `get_memory_dialog` —
 *     three new control-request subtypes (the only `subtype:"..."` set
 *     delta in the range). OPPORTUNITY, not a bug.
 *
 *     They sit on the SAME stdio control channel we already speak: the
 *     binary shows them as methods on the same client class that carries
 *     `apply_flag_settings`, `get_settings`, `set_model` and
 *     `set_permission_mode` — i.e. exactly what sessions/queries.ts
 *     already drives. They back 2.1.269's new VSCode Hooks dialog and
 *     Permission rules dialog.
 *
 *     Why it is worth something: OmniFex builds both of those surfaces by
 *     reading settings FILES itself — hooks at claude.ts:1129-1182, rules
 *     at permissions-io.ts:36-102, each merging user/project/local by
 *     hand. `list_permission_rules` and `get_hooks_listing` return the
 *     CLI's OWN merged view, which is the only thing that can see managed,
 *     plugin and session-only rules, and which cannot drift from the CLI's
 *     precedence. That matters more after 2.1.269's `!`-scoping change
 *     (see 3) — hand-merging is now strictly harder to get right.
 *
 *     BUILT: `listPermissionRules` (queries.ts) -> the
 *     `session_list_permission_rules` channel -> `diffLiveRules`
 *     (src/lib/livePermissionRules.ts) -> an annotation block in
 *     SessionPermissionsEditor. It shows only the DELTA — `ask` rules and
 *     non-file sources the panel cannot display, plus rules a settings file
 *     lists that the session is ignoring (`notInEffect`). `flagSettings` is
 *     excluded on purpose: that source is our own push echoed back.
 *     Response shape is typed off the CLI's zod schema in
 *     sessions/types.ts; null means "no answer" (TUI tab, or pre-2.1.269
 *     CLI answering "not available on this connection"), never "no rules",
 *     so the file view always stands alone as the fallback.
 *
 *     NOT built: `get_hooks_listing`. HooksEditor lives in
 *     ProjectSettings.tsx, which has no live session to ask — it would need
 *     one borrowed from elsewhere, for a smaller payoff. `get_memory_dialog`
 *     is inert for us (we render no memory dialog) and the binary carries
 *     "get_memory_dialog is not available on this connection" — it needs a
 *     `buildMemoryDialogResponse` the host registers, which we do not.
 *
 *  2. `bashEditDiffEnabled` — "a diff of the files a Bash command changed"
 *     in the Bash tool result. LATENT, correctly ignored today.
 *
 *     Wire shape, read off the binary rather than the prose: it is a NEW
 *     `toolUseResult.bashEditDiff` object — `{ skipped?, unavailable?,
 *     files[], moreFiles, changedFiles[] }`. `bashEditDiff` 0 -> 21
 *     occurrences and `moreFiles` 0 -> 25 across the range; both genuinely
 *     new. Its own doc string: "@internal Per-file diff of the
 *     working-tree changes this command made, for rendering and for
 *     PostToolUse Bash hooks ... NOT SURFACED TO THE MODEL". So it rides
 *     the structured envelope, never the `tool_result` content block.
 *
 *     Default is NOT plain on. The resolver is
 *     `if (CLAUDE_CODE_BASH_EDIT_DIFF !== undefined) return it; if
 *     (bashEditDiffEnabled === false) return false; if (=== true) return
 *     true; return (mode === "auto" || mode === "bypassPermissions") &&
 *     <gate>()`. So it appears only in auto / bypassPermissions sessions.
 *
 *     ALREADY HANDLED, by omission: BashWidget.tsx:23 renders
 *     `extractResultContent(result)`, which reads `tool_result.content`
 *     only (shared.ts:53-70) and never touches `toolUseResult`. And
 *     src/types/jsonl.ts types no Bash `toolUseResult` shape at all, so
 *     there is nothing to break. Confirmed empirically as far as this
 *     machine allows: the one 2.1.270 transcript on disk has the classic
 *     Bash key set (`interrupted`/`isImage`/`noOutputExpected`/`stderr`/
 *     `stdout`) and no `bashEditDiff` — consistent with the mode gate.
 *     A live bypass-mode probe was attempted and refused by the auto-mode
 *     classifier, so that leg is binary evidence, not a captured run.
 *
 *     BUILT: both this and `gitOperation` now render in BashWidget, via
 *     `collectStructuredResults` / `parseGitOperation` / `parseBashEditDiff`
 *     (src/lib/bashToolResult.ts). Full schema off the binary:
 *     `bashEditDiff: { files: [{ filePath, hunks, created?, deleted? }],
 *     moreFiles, changedFiles?, unavailable?, skipped?, shared? }`.
 *     Rendered as a summary, not a diff viewer — the CLI itself calls it "a
 *     convenience view, not a review or audit of the command". `shared`
 *     means a concurrent command touched the repo, so attribution is
 *     unreliable and the UI says so.
 *
 *     `gitOperation` is NOT new (8/8 occurrences in both binaries) and is
 *     already flowing: 225 `push {branch}`, 79 `commit {sha, kind}`, 14
 *     `branch {ref, action}`, 5 `pr {number, action}` across the personal
 *     transcripts on this machine. It is NOT a replacement for
 *     git-watcher.ts — that tracks repo STATE on an fs.watch plus a 3s
 *     poll, whereas this records what the model just did. Different jobs.
 *
 *     `collectStructuredResults` skips any envelope carrying more than one
 *     `tool_result` block: one envelope has at most one structured result
 *     and nothing ties it to a particular block, so attributing it would put
 *     one command's diff on another command's row. Zero such envelopes in
 *     874 sampled — the guard is for correctness, not for a known case.
 *
 *  3. Two permission-rule semantics changes. DOC BUG, now FIXED — the only
 *     edit this review made.
 *
 *     (a) "`Edit()` deny rules and the write-path check not applying to
 *     the file a Bash `tee` command writes; a `Bash(tee:*)` allow rule no
 *     longer covers destinations outside the working directories."
 *     docs/permission-syntax.md said flatly "Redirection targets are the
 *     *only* Bash arguments matched against file rules." That is now
 *     false, and it is the kind of claim the doc exists to get right.
 *     Corrected in place.
 *
 *     (b) "a deny or ask permission rule starting with `!` applying beyond
 *     the settings source that wrote it; such a rule now applies only
 *     within its own source, and a bare `!` negation is ignored."
 *     The doc had no `!` coverage at all; added under Settings precedence.
 *     Inert for the app itself: grep finds zero `!`-prefixed rule handling
 *     anywhere in daemon/ or src/, permissions-io.ts appends plain rule
 *     strings into the per-source allow/deny arrays, and
 *     SessionPermissionsEditor already displays rules per source. Only a
 *     hand-edited settings file can contain one.
 *
 *     Both changes only make rules apply MORE often or NARROWER, never
 *     wider, so no existing OmniFex-written rule changes meaning.
 *
 *  4. `CLAUDE_CODE_BG_TASKS_REPORT_RUNNING` / "remote and headless
 *     sessions reporting 'waiting for your input' while background agents
 *     were still running". ALREADY HANDLED, and worth spelling out
 *     because "headless" means US — chat mode is `-p --output-format
 *     stream-json` (claude-cli-engine.ts:53-65).
 *
 *     What it actually gates, from the binary: an idle predicate
 *     `({inputClosed, currentState, hasActiveTeammates, hasRunningBgTasks,
 *     hasPendingNotification}) => (bg && ls()) ? false : (!inputClosed &&
 *     currentState === "running")`, whose telemetry event is
 *     `cli_idle_gate_report_idle`. Default is ON (`!== false`). It is the
 *     CLI REPORTING its own status to other sessions' agent lists. It does
 *     not gate the `result` envelope.
 *
 *     Nothing in OmniFex reads CLI-reported session status — grep finds no
 *     ListAgents / "waiting for your input" consumer. We derive it:
 *     docs/session-lifecycle.md:99 makes the trailing `cli-stream-result`
 *     row the turn-closer, and `hasOpenTasks`/`hasOpenSubagents`
 *     (session-lifecycle.md:47) already hold `conversationStatus` at
 *     'running' while background work is open. OmniFex has been doing what
 *     2.1.269 just taught the CLI to report, independently. The installer
 *     gate reads the same renderer-derived rollup, so it is unaffected.
 *
 *  5. 2.1.270 is a single-line release: "read-only git commands in Bash
 *     unexpectedly asking for permission after a session had been running
 *     for a while (regression in 2.1.269)". Almost certainly fallout from
 *     2.1.269's bash-edit-diff work — the mutating-git regex
 *     `/^[ \t]*(?:sudo[ \t]+)?git[ \t]+(?:checkout|switch|stash|pull|merge|
 *     rebase|reset|resto.../` sits immediately beside the
 *     `bashEditDiffEnabled` resolver in the 2.1.270 binary.
 *
 *     No action. It is decided CLI-side; the only OmniFex-visible symptom
 *     on 2.1.269 was extra `can_use_tool` requests reaching our stdio
 *     decider (permissions.ts), which is the decider working. Greg is on
 *     2.1.270, so it is already behind us. Recorded so the next reviewer
 *     does not chase a phantom decider bug in a 2.1.269 transcript.
 *
 *  6. "Fixed resumed headless sessions losing a turn's replies when the
 *     model was switched or a request was retried mid-turn". Upstream win
 *     on a path we drive hard and BOTH halves of which are ours: warm
 *     restarts respawn with `--resume` (claude-cli-engine.ts:66-67) and
 *     our mid-session model picker sends `set_model` (queries.ts). Nothing
 *     to change — we were the exposed case, not the cause.
 *
 *  7. "Fixed organization policy limits not loading for the session when
 *     another Claude Code process refreshed the login at the same moment".
 *     Same family as the 2.1.268 multi-process model-switch fix below.
 *     OmniFex IS the multi-process case by construction — concurrent CLI
 *     processes across accounts, plus a daemon. Not our bug; our
 *     rate-limit store is fed only by the `/usage` scrape
 *     (usage-runner.ts:537), whose anchors are unchanged.
 *
 *  No OmniFex impact: `claude plugin eval`; `/output-style [name]` (we
 *  surface no output styles); `OTEL_METRICS_INCLUDE_REPOSITORY` and
 *  `vcs.*`/`vcs.ref.head.*` attributes (no OTel surface);
 *  `CLAUDE_CODE_GATEWAY_MODEL_DISCOVERY_TIMEOUT_MS`; the `/focus` spinner
 *  tip; `CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS` (raises the fan-out
 *  count, not the transcript LAYOUT — cost-history.ts:62-71 already
 *  recurses `subagents/` to depth 6 and finds the nested
 *  `subagents/workflows/wf_<id>/agent-<id>.jsonl` layout); the two
 *  prompt-cache fixes (output-limit resume,
 *  interrupt-then-resume re-send); every terminal-emulator fix (kitty
 *  F1/F2/F4, st Delete, rxvt Alt+arrows and block cursor, WezTerm
 *  Shift+punctuation, GNOME/Konsole synchronized output, the `^[[?1;2c`
 *  and `22c` capability-reply stray text, double-draw after an external
 *  editor, fullscreen resize blanking) — all of these are the CLI reading
 *  a REAL terminal's replies, and our TUI mode drives node-pty into
 *  xterm.js (TerminalView.tsx:49), which answers nothing it is not asked;
 *  `permission_denials` gaining Read/Edit/Write entries (jsonl.ts:252 and
 *  claudeStream.ts:99 type it `unknown[]` and nothing reads it); SDK/
 *  desktop sessions showing unknown status in other sessions' agent lists
 *  (same non-consumer as 4); background-task on-disk records leaking
 *  escape codes into the task list; the compaction git-status fix; synced
 *  plugin MCP servers on remote resume; CMYK JPEG attachments; the gRPC
 *  telemetry collector dialog; plugin `headersHelper` consent URLs;
 *  `[redacted URL]` for `@`-prefixed Windows folders; missing cursors in
 *  CLI text fields; `/fork` receipt double-clicks; plugin LSP `shutdown`
 *  cleanup; the attribution reminder no longer overriding CLAUDE.md;
 *  CJK/Thai prompt-suggestion filtering; `/insights` on Bedrock/Vertex/
 *  Foundry; Desktop turn-end notification text; MCP reconnect on query-
 *  param reordering; the background-agent prompt-box border; "Prompt is
 *  too long" auto-compaction deadlock; `/goal` retry-with-backoff; cloud
 *  first-request cache warmup; `/btw` fabricated tool calls;
 *  `CLAUDE_CODE_RESUME_INTERRUPTED_TURN` max age; org plugins in headless;
 *  plugin-archive file permissions; the `/diff` panel one-step render;
 *  the Skill "Unknown skill" message; SSH/kitty keyboard support;
 *  collapsed tool-use summary rebuilds; `alwaysLoad` MCP mid-conversation;
 *  `/ultrareview --post` posting directly; artifact scratchpad reads;
 *  `anthropic-skills:<name>` for claude.ai-synced skills; and the entire
 *  [VSCode], [Claude Code on the web], [Claude Tag] and [Code Review]
 *  sections (OmniFex Remote is our own daemon, unrelated to any of them).
 *
 * Last review: 2.1.267 -> 2.1.268 on 2026-09-10. Findings:
 *
 *  Changelog coverage: 2.1.268 is the only release in range and it has an
 *  entry (58 items). No gap. Both 2.1.267 and 2.1.268 are installed under
 *  ~/.local/share/claude/versions, so the wire claims below are a real
 *  two-version binary diff, not prose.
 *
 *  Wire diff: NOTHING MOVED. The `subtype:"..."` literal SET is identical
 *  (occurrence count 269 -> 270 is one existing literal appearing twice,
 *  not a new one). `hook_event_name` literals identical (102/102).
 *  `type:"control_*"` envelopes identical per-literal. Every `/usage`
 *  anchor parser.ts reads is unchanged: `Current session` 3/3, `Current
 *  week (` 8/8, `Resets` 90/90, `Total cost:` 2/2, `% of usage` 2/2,
 *  `Loading usage data` 1/1, `Showing last-known usage` 2/2. The one
 *  count that moved, `MCP servers` 338 -> 340, is minifier variable
 *  renaming — diffing the surrounding context shows only `${D}/${E}` ->
 *  `${D}/${R}`, `Ae` -> `Ie` and friends, no new table header.
 *
 *  NO CODE CHANGES. Clean pass. Entries recorded so the next reviewer does
 *  not re-derive them.
 *
 *  1. `configDirectory` added to `claude auth status --json`. OPPORTUNITY,
 *     not a bug. account-identity.ts:109 spawns exactly this command and
 *     parses the envelope just below, ignoring the new field. Verified
 *     live on 2.1.268: the output now carries `configDirectory` and
 *     `projectsDirectory` alongside the fields we already read.
 *
 *     Why it is worth something: probeAuthStatus sets CLAUDE_CONFIG_DIR
 *     and then TRUSTS that the CLI honored it. `configDirectory` is the
 *     CLI echoing back the dir it actually used, so the probe could
 *     assert `p.configDirectory === configDir` and return LOGGED_OUT (or
 *     surface a mismatch) instead of silently attributing one account's
 *     identity to another. That is precisely the failure the multi-account
 *     rules exist to prevent. Small and optional — no evidence the CLI has
 *     ever disobeyed the env var.
 *
 *  2. "PermissionRequest hooks not firing in `--print` mode" — fixed
 *     upstream, and it lands on us: OmniFex chat sessions ARE `--print`
 *     runs. claude-cli-engine.ts:54-56 passes `--output-format
 *     stream-json`, which implies print mode (see the CLI's own error text
 *     quoted at claude-cli-engine.ts:41). So a user's PermissionRequest
 *     hook that never ran inside an OmniFex chat session now runs, and can
 *     allow/deny BEFORE our stdio decider (permissions.ts:35) ever sees a
 *     `can_use_tool` request. That is correct behavior, not a regression.
 *
 *     ALREADY HANDLED on both ends. src/types/hooks.ts:29 already lists
 *     `PermissionRequest`, and blockKind.ts:24's HOOK_FEEDBACK_PREFIX is
 *     `/^[A-Z][A-Za-z]* hook (feedback|additional context):/` — generic
 *     over the event name, so "PermissionRequest hook feedback:" classifies
 *     as `user.systemContext` with no change. The doc comment above it
 *     enumerates event names as examples only; the regex does not.
 *
 *  3. "policy-helper warnings not printing on headless (-p) runs" — fixed
 *     upstream, meaning MORE output on runs we make. Inert for both
 *     consumers. summary-query.ts:141 parses stdout as a single JSON blob
 *     and only reads stderr on a non-zero exit; claude-cli-engine.ts:120-124
 *     drops non-JSON stdout lines silently by design. Verified empirically
 *     with a real 2.1.268 `-p --output-format json` run: stdout was clean
 *     JSON, stderr empty, and every field summary-query reads (`result`,
 *     `total_cost_usd`, `duration_ms`, `usage.*`) is still present. The
 *     "verified against 2.1.229" note on CliResultEnvelope still holds.
 *
 *  4. "a running session silently switching to the organization's default
 *     model when another Claude Code process refreshed a stale
 *     model-access entry". Fixed upstream; we were structurally exposed —
 *     OmniFex IS the multi-process case, running concurrent CLI processes
 *     across accounts by construction. Not our bug and nothing to change:
 *     our model mirror is read-only and fed from JSONL (tui-jsonl.ts), so
 *     it would have faithfully displayed the switched-to model rather than
 *     causing or hiding the switch.
 *
 *  5. "sustained high CPU usage: a busy loop in long-running idle sessions
 *     no longer pins a CPU core". Pure benefit, no code change. Many idle
 *     pty sessions held open at once is OmniFex's steady state, so this is
 *     the release's largest practical win for us.
 *
 *  6. `--continue`/`--resume` first paint no longer waits on SessionStart
 *     hooks. tui.ts:37 spawns with `--resume`, but this is a CLI display
 *     ordering change; JSONL writes are unaffected and OmniFex tails the
 *     JSONL, not the TUI. No impact on the lifecycle predicates.
 *
 *  Carry-over: `maxEffortLevel` (the 2.1.267 finding below) is unchanged —
 *  13 -> 14 occurrences, still just a settings key, still unset in every
 *  settings file on this machine. The latent chat-mode effort-mirror gap
 *  recorded below stands as written.
 *
 *  No OmniFex impact: gateway pricing via managed settings,
 *  `gatewayInternalNetworks`, gateway CIDR startup warnings,
 *  `self-hosted-runner --remove-session-state`, `--json` on `claude plugin
 *  install/uninstall/update/enable/disable` + `errorDetails`/`noteDetails`
 *  on `plugin list --json` (OmniFex reads plugin config files and never
 *  shells out to `claude plugin` or `claude mcp` — grep confirms zero call
 *  sites), artifact tab icons, the ANTHROPIC_BASE_URL 400 from the Artifact
 *  schema regex, WebFetch 300s deadline + `CLAUDE_CODE_WEBFETCH_DEADLINE_MS`
 *  + dotless-hostname error text, untrusted-folder teammate respawn, the
 *  "your message came through empty" MCP fix, deny/ask rules on symlinked
 *  dirs and the `env -C`/`eval` deny-rule fix (CLI-side path matching;
 *  docs/permission-syntax.md makes no symlink claim that needs correcting,
 *  and both changes only make rules apply MORE often), secret redaction in
 *  plugin/marketplace errors and `/mcp` + `claude mcp list/get`, SDK
 *  `excludeDynamicSections` caching, stale model-access denials after
 *  restart, the Fable 1M-context 429 message, WIF `jti reused`, MCP OAuth
 *  redirect port range, `/compact` `$`-mangling and restored-file note
 *  ordering, SDK prompt suggestions / side questions / `/rename` sending
 *  pre-compaction context, `@` and `/` suggestions after an edited
 *  up-arrow recall, `claude agents` ← key timing / worktree-delete
 *  stall / multi-line row wrapping, Slack MCP allowlist, Chrome host
 *  parsing and inline long page reads, spinner one-row wrapping,
 *  `/bug` cursor, Remote Control session naming in `ListAgents` (OmniFex
 *  Remote is our own daemon, unrelated to `claude remote-control`),
 *  `plugin validate` on `..`-prefixed dirs, unreadable default monitors /
 *  root SKILL.md, `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS`, `/autofix-pr`
 *  and cloud-command messaging, `/remote-control` signed-out message, Bash
 *  sandbox instruction wording, auto-mode denial messages, fullscreen
 *  Shift+Enter repaint, the hidden per-tool-batch reminder redraw,
 *  `.claude/workflows/` startup parsing, the MEMORY.md truncation warning
 *  (the Brain's auto-memory source indexes sibling notes independently and
 *  skips MEMORY.md as an index — brain/sources/auto-memory.ts:23), the
 *  artifact permission prompt wording, the prompt footer / selection
 *  display, the 1M-context usage-credits restart message, and `/plugin`
 *  taking effect without `/reload-plugins`.
 *
 * Last review: 2.1.266 -> 2.1.267 on 2026-09-09. Findings:
 *
 *  Changelog coverage: 2.1.267 is the only release in range and it has an
 *  entry (53 items). No gap. Both 2.1.266 and 2.1.267 are installed under
 *  ~/.local/share/claude/versions, so every wire claim below is a real
 *  two-version binary diff rather than prose.
 *
 *  Wire diff: NOTHING MOVED. `subtype:"..."` literals 116 -> 116, byte
 *  identical. `hook_event_name` literals identical. `type:"control_*"`
 *  envelopes identical. The `/usage` TUI anchors we scrape — `Current
 *  session`, `Current week (`, `Resets`, `Loading usage data`, `Showing
 *  last-known usage` — occur the same number of times in both binaries.
 *  The only added `<tag>` across the whole binary is `<tier>`, and it is
 *  not a conversation tag: it appears in the hook-authoring checker's
 *  error text about `next.to(e, "<tier>")`.
 *
 *  NO CODE CHANGES. This review is a clean pass. Every entry below is
 *  recorded so the next reviewer does not re-derive it.
 *
 *  1. `maxEffortLevel`, the one new settings key. LATENT GAP, not a live
 *     bug — grep says it is unset in every settings file on this machine
 *     (both account config dirs, the repo's .claude/, managed settings).
 *     Recorded because the day it IS set, our picker starts lying.
 *
 *     It caps effort from "an /effort or /model pick, --effort,
 *     CLAUDE_CODE_EFFORT_LEVEL, a model default" and is enforced
 *     client-side. Crucially it also clamps OUR path: the
 *     `apply_flag_settings` handler runs the requested level through the
 *     clamp (`s=g1(r,o)`) before applying. That call site is not new —
 *     2.1.266 has the identical `s=tB(r,o)` — what changed is that the
 *     clamp function now consults `maxEffortLevel` as well as model
 *     capability. The control_response is a bare `{ok:!0}`: it does NOT
 *     report the applied level, so there is nothing to read back at
 *     sessions/queries.ts:128-130, which logs the response and would log
 *     an empty one.
 *
 *     Why that bites only chat mode: the effort mirror is TUI-only. The
 *     CLI stamps a top-level `effort` on every assistant JSONL line
 *     (since 2.1.212) and tui-jsonl.ts:112 reads it, but `onControlState`
 *     is wired solely from the TUI listener (lifecycle.ts:693, 889). In
 *     chat mode OmniFex owns effort and the picker simply holds whatever
 *     the user chose, so a clamp would be invisible: the picker says
 *     `high`, the CLI runs `medium`, nothing surfaces.
 *
 *     For the record, the mirror gap PREDATES this release: the org-level
 *     cap `model_access[].max_effort_level` occurs in 2.1.266 too. 2.1.267
 *     only adds a settings-file way to trigger the same clamp. The
 *     smallest fix, if it ever matters, is to feed chat-mode assistant
 *     lines through the same `controlStateFromLine` the TUI path uses.
 *
 *  2. The spurious "Continue from where you left off." resume turn.
 *     ALREADY HANDLED — and worth spelling out, because on the prose it
 *     reads exactly like the 2.1.265 forked-skill phantom prompt that DID
 *     bite us. It does not have a twin here.
 *
 *     We hit the bug: 12 transcripts on disk carry that turn, spanning
 *     2.1.183 to 2.1.241, under BOTH `entrypoint:"cli"` (terminal) and
 *     `entrypoint:"sdk-cli"` (our stream-json mode). But the CLI persists
 *     it with `isMeta:true`, and that is the difference. messageFilters.ts
 *     drops every isMeta user message that is not a skill injection, so it
 *     never rendered as a prompt the human did not type; and `userKind`
 *     never classifies an isMeta line as 'prompt', so turnDelta never
 *     anchored on it and no turn was split. Upstream cleanup, no action.
 *
 *  3. Commit/PR attribution "now arrives as a conversation note that
 *     updates on model changes". INERT — verified the envelope, not the
 *     prose. The note text is present in the 2.1.266 binary too, and it
 *     rides on a `type:"attachment"` record (confirmed on disk in both a
 *     2.1.266 and a 2.1.267 transcript, `attachment.type` =
 *     `remote_session_change`). `attachment` is a first-class classifier
 *     kind (jsonlClassifier.ts:59,170) that renders nothing
 *     (StreamMessage.tsx:1633). Net effect of 2.1.267 on us: our
 *     mid-session model picker now provokes one extra invisible
 *     attachment record per switch. No row, no phantom prompt.
 *
 *  4. "usage-limit warning flickering ... when requests for different
 *     models or modes report different limit windows". INERT. That is the
 *     CLI's in-session warning banner; our rate-limit store is fed only by
 *     the `/usage` scrape (usage-runner.ts:537 -> recordUtilization), and
 *     nothing in the repo parses in-session limit text. The `/usage`
 *     anchors are unchanged (above).
 *
 *  Checked and confirmed inert — the entries that looked like they should
 *  have hit us:
 *   - `--system-prompt-snapshot off`, and the two prompt-cache entries
 *     about `--system-prompt` / `--append-system-prompt`: we pass no
 *     system-prompt flags at all (full spawn flag set,
 *     agents/claude-cli-engine.ts:54-80).
 *   - managed `allowedHttpHookUrls` / `httpHookAllowedEnvVars` /
 *     `allowedChannelPlugins` now failing closed when unreadable: zero
 *     references anywhere in daemon/ or src/. We have no HTTP-hook or
 *     channel-plugin surface.
 *   - `effort:` frontmatter now honoured on effort-pinned models (Opus
 *     4.7/4.8, Fable 5): a strict improvement we already tolerate.
 *     slash-commands.ts:124 keeps `effort` as passthrough frontmatter (the
 *     editor never writes it, but no longer deletes it), and
 *     subagent-meta.ts:106-127 reports a subagent's ACTUAL effort off its
 *     agent-*.jsonl, so a newly-honoured value shows up correctly.
 *   - the six resume / prompt-cache fixes (5 MB transcripts keeping
 *     parallel tool calls and hook output, `--resume` first-render time,
 *     resumed tool-set rewrites, MCP reconnect timing, connector tool
 *     drift, print-mode -> interactive prefix): all upstream wins on a
 *     path we drive hard — every chat<->terminal toggle respawns with
 *     `--resume` (sessions/tui.ts:37) and warm agent restarts do the same
 *     (agents/claude-cli-engine.ts:67).
 *   - mid-session MCP/plugin tools arriving as deferred definitions where
 *     ToolSearch is supported: no ToolSearch reference in the repo and
 *     nothing to add. Tool rendering is name-keyed
 *     (TOOLS_WITH_WIDGETS_LOWER, StreamMessage.tsx:1340); an unfamiliar
 *     name is simply not in the set and its result renders through the
 *     generic text path.
 *   - the marketplace-backslash containment bypass (security): we never
 *     fetch marketplaces.
 *   - "Bash tool description guidance": prose steering only. BashWidget
 *     renders whatever `description` arrives; nothing to parse.
 *
 *  No OmniFex impact, the rest: Cowork scheduled tasks; `/context` on
 *  mobile clients; tmux/ssh shift+enter inside `claude agents`; the dim
 *  last-prompt header and the `/diff` panel (both TUI chrome we do not
 *  scrape); Workflow `agent()` safety-classifier refusals; expired
 *  AWS/GCP credential retries; `/login` Esc under managed gateway
 *  sign-in; `claude agents` `@` directory menu; the four artifact-publish
 *  entries; sandbox `/copy` guidance; prompt-input keystroke latency; the
 *  two Remote Control entries (stale permission mode, expiring server
 *  credential); the self-hosted-runner git proxy; the gateway
 *  `forward_user_identity` 429; all 8 [VSCode] entries; both [Claude Code
 *  on the web] entries; all 4 [Claude Tag] entries.
 *
 * Last review: 2.1.261 -> 2.1.266 on 2026-09-09. Findings:
 *
 *  Changelog coverage: three entries in range — 2.1.266, 2.1.265 and a
 *  contentless 2.1.263 ("Bug fixes and reliability improvements").
 *  2.1.262 and 2.1.264 have NO changelog entry upstream; they are not
 *  skipped here, they do not exist. 2.1.263 is therefore covered only by
 *  the binary diff. Both 2.1.261 and 2.1.266 were installed under
 *  ~/.local/share/claude/versions, so the wire claims are a real
 *  two-version diff.
 *
 *  Wire diff: subtypes 115 -> 116, one addition (`dev_intent`) and nothing
 *  removed. `hook_event_name` literals 39 -> 39, identical.
 *  control_request / control_response envelopes identical. The `/usage` TUI
 *  anchors we scrape are BYTE-IDENTICAL. `interruptedByShutdown` and
 *  `toolDenialKind` are present in BOTH binaries — the interrupted-tool
 *  marker is not new, only when it is applied.
 *
 *  ONE REAL REGRESSION, fixed. Everything else was inert.
 *
 *  1. Forked skills (`context: fork`) leaked a phantom user prompt.
 *     FIXED. 2.1.265: "Fixed forked skills not streaming their kickoff
 *     prompt and, with `--forward-subagent-text`, their text turns as
 *     progress events in stream-json." We pass that flag unconditionally
 *     (agents/claude-cli-engine.ts:62), so this landed on us immediately.
 *
 *     Verified by BUILDING a `context: fork` skill and capturing a real
 *     stream-json run rather than trusting the prose — the changelog's
 *     "as progress events" reads like a system envelope, and it is not one.
 *     The kickoff arrives as a plain user message:
 *       {"type":"user","message":{"content":[{"type":"text",
 *         "text":"Base directory for this skill: ...\n\n<skill body>"}]},
 *        "parent_tool_use_id":"toolu_...",   <- a *Skill* tool_use
 *        "subagent_type":"general-purpose","task_description":"..."}
 *
 *     `isSubagentPrompt` only accepted Task/Agent parents, so it fell
 *     through and rendered as a prompt the human never typed, and
 *     `userKind` classified it 'prompt' (no isMeta, not tool-result-only)
 *     so turnDelta anchored on it — splitting one real turn in two.
 *     Chat mode only: the persisted transcript carries no such line, so
 *     live and reloaded views of the same session disagreed.
 *
 *     Three fixes. `isForwardedPromptParent` (subagentDispatch.ts) now
 *     accepts Skill as a dispatching parent — kept SEPARATE from
 *     `isSubagentDispatch`, which the render sites use and which must not
 *     see Skill or every ordinary skill call becomes a subagent card.
 *     `lastPrompt` (turnDelta.ts) skips any user node carrying
 *     parent_tool_use_id, matching `isMainUserNode`. And forked skills now
 *     get a SubagentBar row (below).
 *
 *     Evidence for widening rather than gating on the parent tool at all:
 *     across 120 persisted transcripts (8882 lines) NO main-chain user line
 *     carries a non-null `parent_tool_use_id`, and live main-chain lines
 *     carry an explicit null. The old comment on `isSubagentPrompt` claimed
 *     the opposite ("the CLI persists every user message with a parent tool
 *     reference") — that was stale and is now corrected in place. The
 *     tool-name allowlist is kept anyway: a prompt parented to a `Read`
 *     must still render, and there is a test pinning that.
 *
 *  2. Forked skills now get a SubagentBar row. NEW BEHAVIOUR, requested.
 *     A forked skill runs as a `local_agent` exactly like a Task subagent,
 *     but the Agent/Task-only dispatch scan gave it no row, so its narration
 *     was collected as ForwardedText and then dropped at
 *     subagentEvents.ts `byId.get()` for want of a row. Before 2.1.265
 *     nothing streamed at all, so this is an opportunity the CLI opened,
 *     not a regression.
 *
 *     Detection hangs off the KICKOFF PROMPT, not the tool name, and that
 *     is load-bearing: a plain (non-forked) skill runs inline, emits no
 *     kickoff, no forwarded frames, and no subagent-shaped tool_result. A
 *     row for one would strand it 'running' and pin the in-flight rollup to
 *     WORKING forever (docs/session-lifecycle.md). Test pins that a
 *     non-forked Skill tool_use produces zero rows.
 *
 *  3. `system:dev_intent`, the only new subtype in range. FIXED (cosmetic).
 *     Emitter read out of the 2.1.266 binary:
 *     `Gc({type:"system",subtype:"dev_intent",kind:t})`, same queue as
 *     `task_notification`; the only `kind` so far is `"ios_app"`. Not in
 *     SYSTEM_SUBTYPES it fell to the catch-all and would have drawn an
 *     orange "Unrecognized record: system" card — exactly what
 *     `background_tasks_changed` used to do. Now classified and filtered.
 *     Caveat for the next reviewer: the emitter shape is confirmed from the
 *     binary, but it was never observed on the wire (it needs iOS-app
 *     detection to fire).
 *
 *  Checked and confirmed inert — the entries that looked like they should
 *  have hit us:
 *   - 2.1.265 "resume after the previous process died while a tool was
 *     running: the last prompt is no longer rewritten, and the interrupted
 *     tool call is kept and marked interrupted". We resume constantly, but
 *     no shape moved: the marker is an ordinary
 *     {type:"tool_result",is_error:true} we already render, and both
 *     `interruptedByShutdown` and `toolDenialKind` exist in 2.1.261 too.
 *     The prompt-rewriting half is a direct win — a re-appended duplicate
 *     prompt would have created a phantom turn in turnDelta.ts.
 *   - 2.1.266 `CLAUDE_CODE_USE_GATEWAY` regression: we never set it;
 *     util/claude-env.ts:24-25 only passes process.env through. Had Greg's
 *     shell carried it, 2.1.265 would have broken every session.
 *   - 2.1.265 `cd` now persisting across turns in stream-json input mode —
 *     the mode we run. Behaviour change, nothing to change: we set cwd once
 *     at spawn (claude-cli-engine.ts:300).
 *   - 2.1.265 1 GB cap on disk-saved tool results: same surface as the
 *     `bashOutputMaxChars` opportunity declined last review. Still declined.
 *   - 2.1.265 `/model opusplan[1m]`: no hardcoded model ids; the picker is
 *     fed by system:init's `models` array.
 *   - 2.1.265 `--plugin-dir` folder-of-plugins: we pass no --plugin-dir.
 *   - 2.1.265 prompt-cache-prefix fixes (resumed subagents, teammates,
 *     SubagentStart hooks): cost wins on a path we drive hard.
 *
 *  No OmniFex impact, the rest: all Remote Control and Claude apps gateway
 *  entries; all 33 [VSCode] entries across the range; artifact / connector /
 *  Cowork entries; plugin symlink containment, two-dot dirs, marketplace
 *  metadata and `/plugin` display; `--worktree` startup; `/workflows`
 *  detail; mid-prompt slash-command matching; two-key shortcut timeout;
 *  Ruby/Erlang/Perl sigil highlighting; fullscreen transcript row jump;
 *  `/config` dialog height; `/login`, `/model` and `/clear` messaging; the
 *  MCP http->SSE fallback and OAuth-client registration (mcp.ts is
 *  .mcp.json + .claude.json CRUD and its status probe is a stub at
 *  mcp.ts:198,213); nested-repo git clean filters; advisor tool
 *  decisioning; image decoding and native-module extraction; `--bg` idle
 *  timeout; Windows AppContainer file access; the `.claude` folder
 *  permission wording (no such option in our rules UI); workflow-run
 *  resume; and the `claude-api` skill's error-code reference.
 *
 * Last review: 2.1.260 -> 2.1.261 on 2026-09-04. Findings:
 *
 *  Changelog coverage: 2.1.261 is the only release in range and it has an
 *  entry (68 items). No gap. Both 2.1.260 and 2.1.261 were installed under
 *  ~/.local/share/claude/versions, so every wire claim below is a real
 *  two-version binary diff rather than prose.
 *
 *  Wire diff: subtypes 114 -> 115, one addition (`reload_output_styles`)
 *  and nothing removed. `hook_event_name` literals 43 -> 43, identical.
 *  control_request / control_response / control_cancel_request envelopes
 *  identical. The `/usage` TUI display anchors we scrape — `Current
 *  session`, `Current week (...)`, `Resets`, `Loading usage data`,
 *  `Showing last-known usage` — are BYTE-IDENTICAL across the two binaries
 *  (the only new short "Refreshing" string is `Refreshing plugin list from
 *  claude.ai`, unrelated). Nothing in this range moved a shape we parse.
 *
 *  NO CODE CHANGES. This review is a clean pass; the entries below are
 *  recorded so the next reviewer does not re-derive them.
 *
 *  1. "`/usage` ... dropping a model-specific weekly limit row when the
 *     usage endpoint is rate limited or when opened right after startup" —
 *     already handled, upstream fix is a strict improvement.
 *     `isUsageOutputComplete` requires only `current_session` +
 *     `week_all_models` (usage-runner/parser.ts:247) and the per-model set
 *     is discovered by regex (parser.ts:116), so a missing `week_sonnet`
 *     never fails the parse. An absent window also cannot clobber stored
 *     data: `recordUtilization` is only called for windows that DID parse
 *     (usage-runner.ts:539). Net effect: on <=2.1.260 a rate-limited scrape
 *     could snapshot as "complete" while silently missing a per-model bar;
 *     2.1.261 stops that at the source.
 *
 *  2. "Fixed resuming a session losing hook output and other context around
 *     parallel tool calls, which changed the resumed request" — upstream
 *     fix we needed more than most, nothing to change. We resume constantly:
 *     every chat<->terminal toggle respawns with `--resume`
 *     (sessions/tui.ts:36) and warm agent restarts do the same
 *     (agents/claude-cli-engine.ts:67).
 *
 *  3. "Fixed SDK and cloud sessions ignoring a Stop or interrupt sent just
 *     after the first prompt, before the turn had started" — upstream fix
 *     behind an existing workaround. `interrupt()`
 *     (sessions/queries.ts:64) already ships the user-facing "if it stays
 *     stuck" hint at queries.ts:79, which was partly papering over exactly
 *     this. Keep the hint — other stuck causes remain — but this specific
 *     one is gone on 2.1.261.
 *
 *  4. "Fixed typed or pasted characters occasionally landing out of order
 *     or being dropped during fast input or key repeat" — checked our own
 *     path because it would look identical if we caused it. It is clean:
 *     TerminalView.tsx:80 -> `session_tui_write` (ipc/handlers.ts:545) ->
 *     `tuiWrite` (sessions/lifecycle.ts:743) is fully synchronous with no
 *     await before `pty.write`, so same-channel IPC ordering is preserved
 *     end to end. The reordering was CLI-side.
 *
 *  Opportunity examined and DECLINED: `bashOutputMaxChars` /
 *  `taskOutputMaxChars`, the two new settings.json keys. Read out of the
 *  2.1.261 binary: bash defaults to 30000 chars inline with overflow saved
 *  to a file (preview + path), task defaults to 32000 and keeps the TAIL
 *  (except a still-running shell command, which keeps the head); both clamp
 *  to 4000-128000 and both are `.catch(void 0)`, so a malformed value
 *  silently falls back rather than erroring. Neither cap is new — they
 *  already existed as `BASH_MAX_OUTPUT_LENGTH` / `TASK_MAX_OUTPUT_LENGTH`,
 *  which these keys override; note the settings ceiling (128000) is LOWER
 *  than the old env ceiling (150000), so anyone migrating from
 *  `BASH_MAX_OUTPUT_LENGTH=150000` silently loses 22K. Relevance to us is
 *  real but thin: in chat/stream-json mode a Bash `tool_result` over the cap
 *  reaches our transcript as preview + path instead of full text. Declined
 *  because exposing it means reintroducing the generic settings.json key
 *  surface that was deliberately removed in May 2026 (see the comment at
 *  settings-panels/GeneralSettings.tsx:57-62). Causes no errors either way.
 *
 *  Opportunity examined and DECLINED: `reload_output_styles`, the only new
 *  control-request subtype in range — same reasoning as `update_settings`
 *  last review. We surface no CLI output styles. Beware a name collision
 *  while reading: `outputStyleToggle` (AgentSession.tsx:2880) is the
 *  chat/terminal VIEW toggle and has nothing to do with CLI output styles.
 *
 *  Checked and confirmed inert — the entries that looked like they should
 *  have hit us:
 *   - `--append-subagent-system-prompt-file` and `/skill-doctor`: we pass no
 *     system-prompt flags at all. Full flag set we spawn with is
 *     `--allowed-tools --forward-subagent-text --include-partial-messages
 *     --input-format --model --output-format --permission-mode
 *     --permission-prompt-tool --resume --session-id --setting-sources
 *     --verbose`, and we enumerate no builtin slash commands.
 *   - `claude -p --resume <file>` adopting a malformed session ID: we always
 *     pass a UUID, never a transcript path (agents/claude-cli-engine.ts:67).
 *   - `keybindingFlavor` no longer having any effect: already recorded as
 *     never emitted by us (see the 2.1.236 block below).
 *   - "terminal progress indicator showing the session as finished while a
 *     background workflow or agent was still running": we read no OSC
 *     progress sequences, and our own rollup already counts open subagents
 *     and tasks (docs/session-lifecycle.md:132).
 *   - `/model` picker showing a model's name instead of a raw Bedrock /
 *     Vertex / gateway ID: cosmetic and CLI-side. Our mirror reads raw
 *     `message.model` off assistant JSONL lines (sessions/tui-jsonl.ts:112)
 *     and is unaffected; `pickModelOption` already tolerates an unknown
 *     concrete id (lib/sessionModelChange.ts:88-93).
 *   - the `<claude-code-hint>` tag leak: no such handling anywhere here.
 *
 *  No OmniFex impact, the rest: all Remote Control entries, all 30 [VSCode]
 *  entries, Claude apps gateway (403 messaging, X-Forwarded-For, OTel
 *  protobuf, forceLoginMethod), Bedrock setup wizard, Vertex
 *  GOOGLE_APPLICATION_CREDENTIALS, gcpAuthRefresh, `/add-dir` on a /net
 *  automount, `/context` local token estimate, the dangerous-`rm` prompt
 *  widening, the diagram-renderer auto-mode rule, feature-flag version
 *  gating, `[Image #N]` chip deletion, cloud-session plugin sync, streaming
 *  layout perf, connector fetch retry, the high-CPU background-agent retry
 *  loop, and Claude in Chrome `file_upload`.
 *
 * Last review: 2.1.258 -> 2.1.260 on 2026-09-03. Findings:
 *
 *  Changelog coverage: both releases in range have entries — 2.1.259 (37)
 *  and 2.1.260 (71). No gap this time. The 2.1.258 and 2.1.260 binaries were
 *  both installed under ~/.local/share/claude/versions, so the wire findings
 *  are a real two-version diff; 2.1.259 was never installed, so anything
 *  specific to it rests on the prose and is flagged as such below.
 *
 *  Wire diff first: subtypes 113 -> 114, one addition (`cloud_session_delta`,
 *  cloud-session only, not consumed anywhere here) and nothing removed.
 *  `hook_event_name` literals 33 -> 33, identical. Control request/response
 *  shapes unchanged. So nothing in this range moved a shape we parse; the
 *  three findings are all about what we WRITE.
 *
 *  1. Saving a slash command destroyed its `model:` frontmatter. FIXED.
 *     `renderFrontmatter` rebuilt the block from `description` + tools alone
 *     and `save()` wrote that over the whole file, so every other key the
 *     user had was deleted. The CLI's own key list, read out of the 2.1.260
 *     binary, is: name, description, model, allowed-tools, argument-hint,
 *     arguments, disable-model-invocation, user-invocable, effort, shell,
 *     version, when_to_use, paths, hooks, context, agent, created_by,
 *     improved_by, mcpServers, lspServers, agents, outputStyles, themes,
 *     workflows, channels, monitors, settings, experimental. Dropping most
 *     of those was inert until 2.1.259 ("Fixed frontmatter `model:` on custom
 *     commands and skills being ignored in interactive sessions") — losing
 *     `model:` now changes which model the command runs on. 2.1.260's
 *     "auto mode running a turn on a model it doesn't support when a command
 *     or skill's frontmatter `model:` named one" is the same surface.
 *     `parseFrontmatter` now keeps unmodelled lines verbatim (tracking which
 *     top-level key is open, so a nested `hooks:` block rides along with its
 *     children) and `save()` re-reads the file to recover them.
 *
 *     Found alongside and fixed in the same change, pre-existing and NOT from
 *     this range: we wrote `allowed_tools` (underscore). The CLI reads
 *     `e["allowed-tools"]` and has no underscore fallback for that key — only
 *     `disallowed-tools` falls back, and to camelCase. The tools field the
 *     editor exposes had therefore never been read by the CLI. Same class as
 *     the `Edit(path)`-is-the-only-matched-file-rule finding. We now write
 *     the hyphenated key and still accept the legacy one on read.
 *
 *  2. `formatFilePathForRule` emitted glob metacharacters raw. FIXED.
 *     Rule content goes straight into `Edit(<content>)`, which the CLI
 *     matches as a glob, so a literal `[` in a real path was syntax. 2.1.260:
 *     "Fixed one file permission rule with an uncompilable pattern (e.g. an
 *     unclosed `[`) making every file edit fail with `Invalid regular
 *     expression`" — that was us, for any path like `~/Downloads/report[1.pdf`,
 *     and ONE such rule broke every edit in the session. 2.1.260 contains the
 *     blast radius, but only for users on 2.1.260+, and a balanced `[...]` is
 *     still read as a character class, so `Edit(~/Repos/[archive]/x.ts)`
 *     silently matches nothing on every build. `rule-paths.ts` now
 *     bracket-quotes `*`, `?` and `[` — the CLI's own idiom, which it spells
 *     out in a new 2.1.260 hint ("spell a literal parenthesis as [(] or [)]").
 *     Parentheses are deliberately left unescaped; see 3.
 *
 *  3. Parenthesised paths in generated rules: already correct, no change.
 *     2.1.260 fixed Edit/Write/Read rules whose path contains parentheses
 *     being dropped as invalid (which "left read-only folders writable"), and
 *     documents the semantics verbatim in the binary: "Rules take the form
 *     Tool or Tool(content) and must end at the closing \")\"; parentheses
 *     inside the content are literal". That is exactly `parseRuleString`'s
 *     regex in src/lib/permissionCardLogic.ts — greedy `(.+)` anchored at
 *     end-of-string. So `Edit(~/Documents/OmniFex Brain (backup)/n.md)` now
 *     works with nothing to change here. Corollary: a user-typed `Bash(ls) x`
 *     fails that regex and lands in settings as a bare tool name, which
 *     2.1.260 now reports as an invalid setting rather than ignoring — the
 *     desired outcome, so left alone.
 *
 *  Doc updates in docs/permission-syntax.md, all three of the above plus:
 *  the zsh REPORTTIME / REPORTMEMORY / DIRSTACKSIZE command-substitution hole
 *  closed in 2.1.260; and — recorded so the next reviewer does not re-derive
 *  it — 2.1.259 briefly extended `Read()` deny rules to Bash *arguments*
 *  (option values, git operands, `cd && cat` compounds) and 2.1.260 REVERTED
 *  it. Net zero across the range, so the doc's redirection-only statement
 *  stays correct. The revert could not be confirmed by binary diff (2.1.259
 *  is not on disk, and the `ignore-revs-file` / `git grep` markers exist in
 *  2.1.258 too, so they cannot adjudicate); this one rests on the prose.
 *
 *  Checked and confirmed inert, but worth knowing — upstream fixes for
 *  failure modes OmniFex amplifies rather than causes:
 *   - 2.1.259 concurrent sessions silently reverting each other's
 *     `~/.claude.json` (workspace trust reset, MCP/project state lost). We
 *     run many concurrent CLI sessions per account, so our users hit this
 *     hardest; our own writes are read-modify-write (mcp.ts) and never
 *     caused it.
 *   - 2.1.260 "task output swap refused" when many sessions share a project
 *     directory — same shape.
 *   - 2.1.259 `--resume` failing on a session holding a payload-less
 *     attachment entry.
 *   - 2.1.259 managed settings now refusing to start and naming the source:
 *     runtime.ts surfaces every non-empty CLI stderr line as a toast +
 *     app_log, so this reports rather than hanging on "starting".
 *
 *  Model plumbing, checked and needing nothing: 2.1.260 fixed `/model` not
 *  offering Fable 5.1 — our picker is fed by the session init message's
 *  `models` array (runtime.ts modelCatalogSink), not a hardcoded list, so it
 *  appears on its own; `prettyModelName` already renders `claude-fable-5-1`
 *  as "Fable 5.1" and the pricing row landed in the previous review. 2.1.260
 *  also fixed `model: fable` agents ignoring `[1m]` on an
 *  ANTHROPIC_DEFAULT_FABLE_MODEL pin — we never set that variable, and
 *  contextLimit.ts already assumed 1M when the suffix is present, so the
 *  gauge was right and the CLI was wrong. They now agree. Residual, cosmetic,
 *  pre-existing: pickModelOption's family fallback maps any unmatched `fable`
 *  id to the FIRST fable option, so with both Fable 5 and 5.1 in the catalog
 *  a non-exact id can display the wrong one.
 *
 *  Out of reach, no OmniFex surface: the `/diff` fullscreen panel; the
 *  prompt-cache-miss cause in /cost and the status line's `prompt_cache`
 *  field (no status-line surface); `/reload-plugins` and the text `/advisor`
 *  in headless sessions; `--permission-prompts none`; managedMcpServers /
 *  allowedMcpServers / deniedMcpServers (mcp.ts is .mcp.json + .claude.json
 *  CRUD, and its status probe is a stub returning 'unknown'); every OIDC,
 *  apps-gateway, Bedrock and enterprise-credential entry; /rewind and
 *  --rewind-files; agent teams, the ListAgents phantom twin, SendMessage
 *  wake-on-completion, Workflow stall and resume-duplication; Ctrl+Z and
 *  ctrl+l / cmd+k in fullscreen (we inject no keys); the emoji/flag
 *  last-two-columns truncation (the /usage anchors we scrape are ASCII);
 *  Chrome, connector, artifact and Cowork entries; GitLab subgroup detection
 *  and `glab` MR summaries; IDE line selections; skillOverrides aliases and
 *  Skill() deny nesting; the /ultrareview 45-minute wait; auto-compact for
 *  1M-context models; /effort no longer invalidating the cache on Fable 5.1;
 *  blocking Stop hooks losing reasoning; OTel attributes; MCP servers that
 *  disconnect while their tools are listed; the file-edit dialog's truncated
 *  line (we render our own card); and all 12 [VSCode] items.
 *
 * Last review: 2.1.252 -> 2.1.258 on 2026-09-01. Findings:
 *
 *  Changelog coverage: 2.1.253, 2.1.254, 2.1.255 and 2.1.256 have NO
 *  changelog entries — the file jumps 2.1.257 -> 2.1.252. 2.1.255
 *  demonstrably shipped (2.1.258 fixes "a regression introduced in 2.1.255"),
 *  so this is a real gap, recorded rather than skipped. Real content is
 *  2.1.257 (~120 entries) plus 2.1.258 (2 lines). Both the 2.1.252 and
 *  2.1.258 binaries were installed under ~/.local/share/claude/versions, so
 *  these findings are a two-version diff, not an inference from the prose.
 *
 *  Wire-shape diff first: `subtype:"…"` goes 112 -> 113 with NOTHING removed.
 *  The single addition is `update_settings`. control_request /
 *  control_response / control_cancel_request are BYTE-IDENTICAL, as is the
 *  CLI's canonical hook-event array (33 entries both builds). Every `/usage`
 *  anchor we scrape is unchanged (`Current session` 3, `Current week` 6,
 *  `What's contributing` 5, `% of usage` 2, `% used` 9); the `Spend limit`
 *  count moved 6 -> 7 only because the binary embeds its own changelog, and
 *  the render code (title:"Spend limit", window bar shape) is identical.
 *  Model ids gain exactly one entry: `claude-fable-5-1`.
 *
 *  THREE THINGS FIXED. Unusually for this review, two were real mispricing.
 *
 *  1. Fable 5.1 cache reads were 4x over. It ships at Fable 5's $10/$50 but
 *     reads at $0.25/MTok — the first model to escape the standard 0.1x
 *     multiplier, which `CACHE_MULTIPLIERS` had no way to express. Confirmed
 *     against the bundled claude-api skill, not just the changelog line.
 *     Fixed with an absolute `cacheReadPerM` on the row (pricing.ts). Cache
 *     reads dominate token volume in long sessions, so this was material.
 *
 *  2. Fable 5.1 collided with Fable 5 on the Cost Report. `fable-5` is a
 *     substring of `claude-fable-5-1`, so both matched one MODEL_SLOT row:
 *     two series, both green, both labelled "Fable 5", indistinguishable in
 *     the legend, the table and the model filter. Fable 5.1 took slot 7;
 *     Fable 5 KEPT green, because color follows the entity and repainting it
 *     would break every existing screenshot's comparability.
 *
 *  3. docs/permission-syntax.md was stale in two places, and this range is
 *     what made it so. 2.1.257 landed the narrower re-try of the input-
 *     redirection check that 2.1.233 reverted: `Input redirection` goes 0 ->
 *     4 occurrences, `qs(…,"read","deny")` call sites 13 -> 15, and the
 *     path-restricted command list grows 21 -> 40 (the changelog names only
 *     `tac` and `egrep`; the other 19 include grep, strings, od, hexdump,
 *     base64, the sha*sums). Note the doc's `cat .env` example was ALREADY
 *     wrong before this range — `cat` was in the 2.1.252 list too. 2.1.257
 *     widened the list, it did not create it. The doc now says what is
 *     covered AND what is not (python -c, perl, xxd, less, dd), because a
 *     40-command list reads as a boundary and is not one.
 *
 *  Findings 1 and 2 are now the SAME ROW: `fable-5-1` in `SHIPPED_PRICING`
 *  carries rates and chart metadata together, after this pass consolidated
 *  RATE_TABLE + MODEL_SLOT into one table. Pricing also moved out of code
 *  into the `model_pricing` table (migration 25) so the next Fable-5.1-shaped
 *  surprise is a row in Settings, not a release. See
 *  services/model-pricing.ts.
 *
 *  Opportunity examined and DECLINED: `update_settings`, the only new
 *  control-request subtype in range. Far narrower than the name suggests —
 *  source must be `localSettings`, values must be strings, and the allowed
 *  key set is literally `new Set(["outputStyle"])`. We surface no output
 *  styles (`output_style` is an untyped passthrough at
 *  src/types/claudeStream.ts:143), so there is nothing to take.
 *
 *  Checked and confirmed inert — the entries that looked like they should
 *  have hit us:
 *
 *   - `defaultMode: "bypassPermissions"` in project settings is now ignored.
 *     We never read or write `defaultMode` anywhere (only `defaultModel`).
 *     Bypass ships as argv — CLI_ARGV_PERMISSION_MODES,
 *     agents/claude-cli-engine.ts:30 — which the changelog explicitly keeps
 *     supported.
 *   - Auto-mode's new outside-working-dir read block resolves through the
 *     normal path as `{behavior:"ask"}`, so it reaches our stdio decider as
 *     an ordinary permission card. sessions/permissions.ts:47-50 already
 *     reasons about exactly this handoff. The "No, block reads outside…"
 *     option is a CLI TUI dialog choice that --permission-prompt-tool stdio
 *     bypasses: degraded (allow/deny only), not stalled, and auto-mode only.
 *   - Non-JSONL piped into `--input-format stream-json` now fails fast. We
 *     only ever write JSON.stringify'd lines
 *     (agents/claude-cli-engine.ts:365-372).
 *   - The rendering-performance work (per-turn re-render, streaming,
 *     keystroke input). sessions/tui.ts scrapes no text anchors at all;
 *     control state is JSONL-detected and emitted from lifecycle.ts:696.
 *
 *  Carried forward, unchanged by this range:
 *
 *   - PreModelSwitch / PostModelSwitch still absent from HOOK_EVENTS
 *     (src/types/hooks.ts). The hook array is byte-identical across both
 *     binaries, so the gap is still EXACTLY two and the standing trigger
 *     ("if a LATER review finds a third such gap, stop hand-diffing and pin
 *     HOOK_EVENTS to the CLI's array in a test") has NOT fired.
 *   - Effort xhigh/max with thinking disabled remains cosmetic-only.
 *   - Watch item, not a finding: Fable is now two models, and setThinking
 *     sends `set_max_thinking_tokens: 0` for "disabled"
 *     (sessions/queries.ts:178) while Fable rejects disabled thinking. Not
 *     new — true of Fable 5 before this range — but the blast radius grows
 *     now that 5.1 is the default Fable.
 *
 *  Out of reach in this range: timeFormat/timeZone; the Containment Escape
 *  auto-mode rule; CLAUDE_CODE_SUBAGENT_MODEL_FORCE (we set no subagent-model
 *  env); `/effort s` and the --effort default-hold change; /doctor sandbox
 *  masks; gateway model discovery and descriptions; every Remote Control fix;
 *  every `claude agents` / background-session / --bg / --resume / --continue
 *  fix; /schedule, /btw, /fork, /recap, /add-dir; all Bedrock/Vertex/Foundry/
 *  gateway auth work; policyHelper and managed-settings items; agent-team and
 *  teammate fixes; MCP FIFO/OAuth/WebSocket-logging fixes; plugin symlink
 *  hardening; sandbox trailing-dot hosts; worktree Bash-loop and
 *  git-common-dir fixes; the 5 MB subagent transcript resume; token-counter
 *  and spinner TUI fixes; emoji/ANSI/width rendering; /code-review --comment
 *  on GitLab; and all [VSCode] items.
 *
 * Last review: 2.1.251 -> 2.1.252 on 2026-08-31. Findings:
 *
 *  Changelog coverage: the range is exactly one release, 2.1.252, and it
 *  HAS an entry (4 lines, all fixes). No gap. Both the 2.1.251 and 2.1.252
 *  binaries were still installed under ~/.local/share/claude/versions, so
 *  these findings are a two-version diff, not an inference from the prose.
 *
 *  Wire-shape diff first, prose second, and for once it decides the whole
 *  review: the `subtype:X("…")` set is 121 -> 121 and BYTE-IDENTICAL —
 *  nothing added, nothing removed. So are the control_request /
 *  control_response / control_cancel_request names, the hook event name
 *  literals, and every `/usage` anchor we scrape (`Current session` 3,
 *  `Current week` 8, `What's contributing` 5, `% of usage` 2, `Spend limit`
 *  7). A release that adds no subtype and moves no anchor cannot have
 *  broken a parser, which is why all four entries below resolve to inert.
 *
 *  NOTHING TO DO. No bug, no opportunity. All four entries, and why each
 *  one is genuinely inert rather than unexamined:
 *
 *  1. `task output swap refused (tasks dir moved or linked)` on some Macs.
 *     The refusal lives in the Bash background-task output layer, which our
 *     sessions do exercise, so this was reachable THROUGH OmniFex — just
 *     not caused by it. 2.1.252 relaxes the check: a path reaching the same
 *     directory by another route is now "treated as an alias" on matching
 *     device+inode by realpath, where 2.1.251 said "not the same directory
 *     by a link-free route; refused". That is exactly the macOS /var ->
 *     /private/var shape, which is why it was Mac-specific.
 *
 *     Checked rather than assumed, because we do hand the CLI tmpdir-rooted
 *     paths: the tasks dir derives from the temp ROOT
 *     (getTaskOutputRootDir / taskOutputDirForSession), never from session
 *     cwd, so the `os.tmpdir()`-based scratch cwds at
 *     sessions/summary-query.ts:238, commands-catalog.ts:128 and
 *     models.ts:123 never fed it. And we set no temp vars at all:
 *     buildClaudeEnv spreads process.env and overrides only
 *     CLAUDE_CONFIG_DIR (util/claude-env.ts:67), deleting
 *     CLAUDE_CODE_PROJECT_DIR_NAME (:79). Note the CLI's own recovery
 *     advice is now "restart with CLAUDE_CODE_TMPDIR set to a fresh
 *     directory" — worth knowing if a user ever reports Bash tasks failing.
 *
 *  2. "always allow" not saving in a project with no
 *     .claude/settings.local.json — ALREADY HANDLED, and by deliberate
 *     design rather than luck. This is the hedge at
 *     sessions/permissions.ts:631-634 paying off: "the CLI may also write
 *     these internally, but we persist ourselves so rules always land on
 *     disk regardless of CLI behavior." Our writer creates the tree —
 *     permissions-io.ts:148-150 mkdirSync({recursive:true}) before
 *     writeFileSync, and :126-131 starts from {} when the read fails — so
 *     the stdio-decider path was never exposed.
 *
 *     TUI mode WAS exposed, since there the CLI owns the prompt end to end
 *     and we never see the rule. A user on a fresh project hit this through
 *     OmniFex. Fixed upstream; no change here.
 *
 *  3. Remote Control sessions hosted by Claude Desktop / VS Code stalling
 *     on a degraded claude.ai connection. `remote.control` appears nowhere
 *     in daemon/ or src/ outside this file's own review prose.
 *
 *  4. Background task notifications with very large failure output blowing
 *     the API request size limit. The truncation is on what enters the
 *     CONVERSATION, not on the wire event we read: our task_notification
 *     consumer takes only task_id, status, summary and usage.duration_ms
 *     (sessions/events.ts:130-143) and already clip()s summary at :139. The
 *     task_notification schema text is identical across both binaries.
 *
 *  Carried forward from the 2.1.251 review, both unchanged by this range:
 *
 *   - PreModelSwitch / PostModelSwitch still absent from HOOK_EVENTS
 *     (src/types/hooks.ts). The hook-name diff confirms 2.1.252 added no
 *     new events, so the gap is still EXACTLY two — the standing trigger
 *     ("if a LATER review finds a third such gap, stop hand-diffing and pin
 *     HOOK_EVENTS to the CLI's array in a test") has NOT fired.
 *   - Effort xhigh/max with thinking disabled remains cosmetic-only: the
 *     picker reads "max" while the CLI coerces to "high".
 *
 * Last review: 2.1.247 -> 2.1.251 on 2026-08-29. Findings:
 *
 *  Changelog coverage: the range is 2.1.248, 2.1.249, 2.1.250, 2.1.251.
 *  2.1.249 has NO changelog entry — the file jumps 2.1.250 -> 2.1.248 —
 *  recorded as a gap rather than skipped. 2.1.250 is a bare "Bug fixes and
 *  reliability improvements" stub. Real content is 2.1.248 + 2.1.251. Both
 *  the 2.1.247 and 2.1.251 binaries were still installed under
 *  ~/.local/share/claude/versions, so these findings are a two-version diff,
 *  not an inference from the prose.
 *
 *  Wire-shape diff first, prose second: `subtype:X("…")` goes 109 -> 112
 *  with NOTHING removed. The additions are `remote_control_work_secret`,
 *  `remote_plumbing_call` and `remote_tools_announce` — Remote Control
 *  plumbing we never enable. The `/usage` section-header strings we anchor
 *  on are unchanged across both binaries (`Current session` 3, `Current
 *  week` 6, `What's contributing` 5, `% of usage` 2), so the scraper's
 *  anchors did not move.
 *
 *  Nothing in the build is broken by this range. One true gap, deliberately
 *  NOT fixed:
 *
 *  1. `PreModelSwitch` / `PostModelSwitch` — GAP, ACCEPTED, NOT FIXED.
 *     2.1.251 adds two hook events (block, confirm or annotate a model
 *     switch). The CLI carries its canonical event list as a literal array
 *     in the binary; diffing that against HOOK_EVENTS in src/types/hooks.ts
 *     gives 33 vs 31, and the difference is EXACTLY these two — nothing
 *     else in our list is stale or invented.
 *
 *     Impact is bounded, and was checked rather than assumed. No data loss:
 *     toEditable/toConfig (HooksEditor.tsx:101,:118) round-trip via
 *     Object.entries, so an event we don't know survives a save untouched.
 *     No crash: renderMatcher is only ever called with `selectedEvent`
 *     (HooksEditor.tsx:598), which comes from the known-list picker, so
 *     HOOK_EVENT_INFO[unknown].label is unreachable. The only symptom is
 *     that these two can't be added through OmniFex and show no count badge.
 *
 *     Left unfixed by an explicit call on 2026-08-29: the configured hooks
 *     are PostToolUse + Stop (personal) and Stop (work) — all events we
 *     already support, and nothing in that setup wants a model-switch hook.
 *     If a LATER review finds a third such gap, that is the signal to stop
 *     hand-diffing and pin HOOK_EVENTS to the CLI's array in a test. The
 *     existing coverage tests (HooksEditor.test.tsx:130) assert sample
 *     labels and grouping only, which is exactly why this drift slid past.
 *
 *  2. Effort xhigh/max with thinking disabled — OUR BUG, FIXED UPSTREAM.
 *     Pre-2.1.251, Opus 5 requests failed with "effort … is not supported
 *     when thinking is disabled". OmniFex can produce that combination:
 *     setEffort (sessions/queries.ts:117) and setThinking (:170) are
 *     independent control requests, and both `xhigh` and `max` are offered
 *     (sessions/types.ts:231). 2.1.251 coerces effort to `high` in that
 *     case, so the failure is gone without a change here. Residual is
 *     cosmetic: the picker reads "max" while the CLI sends "high".
 *
 *  Checked and confirmed inert — the three entries that looked like they
 *  should have hit us:
 *
 *   - Project `.claude/settings.json` `env` can no longer set
 *     CLAUDE_CONFIG_DIR / CLAUDE_CODE_TMPDIR / TMPDIR / TMP / TEMP. The one
 *     entry in range that could have broken account routing. It does not:
 *     we set CLAUDE_CONFIG_DIR in the spawned process environment
 *     (util/claude-env.ts:64), never through a settings file. Worth knowing
 *     the real blocklist is wider than the changelog says — it also covers
 *     CLAUDE_SECURESTORAGE_CONFIG_DIR, XDG_RUNTIME_DIR, CLAUDE_JOB_DIR and a
 *     tracing cluster (OTEL_LOG_RAW_API_BODIES, BETA_TRACING_ENDPOINT,
 *     CLAUDE_PTY_RECORD) — and applies to `.claude/settings.local.json` too,
 *     not just settings.json. The gate mechanism already existed in 2.1.247;
 *     2.1.251 only added these keys to it.
 *
 *   - `--input-format stream-json` dropping client-injected assistant tool
 *     calls sent without a message id. We do use that flag pair
 *     (agents/claude-cli-engine.ts:54), but we only ever write `type:'user'`
 *     lines (:368) — no assistant-role injection exists anywhere under
 *     daemon/services/agents/. Inert.
 *
 *   - The `/usage` Spend limit bar. It renders through the SAME bar
 *     component as the rate-limit windows (title:"Spend limit",
 *     limit:{utilization,resets_at}), so header + `% used` + `Resets` in the
 *     window shape. Inert for two independent reasons: the render is gated
 *     on gateway auth (`Ne()==="gateway"` — Claude apps gateway only), and
 *     WINDOW_HEADER (usage-runner/parser.ts:116) matches only `Current
 *     session` / `Current week (…)`, so it cannot be read as a rate-limit
 *     window. Latent residual for a gateway account: windowBlock
 *     (parser.ts:184) bounds on the next window header or the contributing
 *     section, so the bar lands inside the last window's block — harmless
 *     because parseWindow takes the FIRST `% used` / `Resets` match, which
 *     is the window's own, unless that window is at 0% and omits its Resets
 *     line. Same class as the 2.1.236 `Usage credits` row already guarded
 *     against. Add a boundary if a gateway account ever matters.
 *
 *  `experimental.cacheTtl` in agent frontmatter (2.1.248) is not a gap: we
 *  have no writer for .claude/agents/*.md at all — agent definitions are
 *  read, never authored.
 *
 *  Out of reach in this range: --restricted; self-hosted-runner labels;
 *  server-managed-settings diagnostics and approval dialogs; /usage-credits
 *  variants; cross-session messaging and every agent-teams fix; all Remote
 *  Control work; `claude agents` / `claude logs` / `claude rm` TUI fixes;
 *  worktree-lock and background-session fixes; the symlink and
 *  path-traversal hardening in file tools, Grep/Glob, plugin marketplaces
 *  and the Workflow tool; the Bash arithmetic-assignment permission fix;
 *  sandbox/proxy/ANTHROPIC_CUSTOM_HEADERS approval gates; /radio and
 *  /schedule; /effort's per-model default and CLAUDE_CODE_SUBAGENT_MODEL
 *  precedence (both CLI-internal state we never read); the commit-trailer
 *  and Enterprise-default-model changes; Bedrock/Vertex/Foundry paths;
 *  tmux/screen rendering; the `[1m]` code-rendering fix in /model (our model
 *  detection is JSONL-based — sessionModelChange.ts:83 — not TUI-scraped);
 *  the /cost prompt-cache line and `prompt_cache` status-line object (we do
 *  not scrape /cost); hook stdout JSON parse errors;
 *  desktopSessionCleanupPeriodDays; crossSessionInbound; and the VSCode
 *  items.
 *
 * Last review: 2.1.246 -> 2.1.247 on 2026-08-27. Findings:
 *
 *  Changelog coverage: 2.1.247 is the only release in range and it has an
 *  entry (36 lines). No gap. Both binaries (2.1.246 and 2.1.247) were still
 *  installed under ~/.local/share/claude/versions, so the findings are a
 *  two-version diff, not an inference from the prose.
 *
 *  Wire-shape diff first, prose second: a name-agnostic extraction of
 *  `subtype:X("…")` from both binaries goes 93 -> 97 subtypes with NOTHING
 *  removed. The four additions are `remote_tool_call`,
 *  `remote_tools_announce`, `remote_tools_probe` and `remote_plumbing_call`
 *  — Remote Control plumbing, which OmniFex never enables. So the release
 *  moved no surface we parse except the one below.
 *
 *  1. `SendFeedback` / `system:feedback_draft_queued` — REAL BUG, FIXED.
 *     The CLI's new SendFeedback tool queues a local draft feedback report
 *     and emits `{type:"system", subtype:"feedback_draft_queued", draft_id,
 *     draft_type, title, details_preview, uuid, session_id}` so a connected
 *     host UI can show a review card without polling the filesystem. That
 *     message reaches us: `runtime.ts` forwards every CLI message to the
 *     renderer unconditionally, and main stamps `receivedAt` at IPC arrival,
 *     which `classifySystem` requires.
 *
 *     It did NOT render as `system.unknown`, which is what the surface-level
 *     reading predicted. `classifySystem` gates on the runtime
 *     `SYSTEM_SUBTYPES` set BEFORE messageKind ever sees the node, so an
 *     unlisted subtype becomes `kind:'unknown'` and drew the orange dashed
 *     "Unrecognized record: system" catch-all. The RED test printed exactly
 *     that markup — worth remembering that adding a subtype is a two-place
 *     change (the type union is not the gate).
 *
 *     Now: `feedback_draft_queued` in `SystemSubtype` + `SYSTEM_SUBTYPES`,
 *     mapped to `system.feedback_draft_queued`, registered as a yellow
 *     `Flag` card with `visibility:"always"` (the whole `system` category
 *     defaults to hidden in compact — away_summary and the notifications each
 *     opt out the same way). The wire carries no `content`/`body`/`message`
 *     field, so `feedbackDraftBody()` synthesizes `<draft_type> · <title>`
 *     plus the preview; it degrades to the title alone.
 *
 *     Dormant today, deliberately left enabled: `isEnabled` is
 *     `feedbackDrafts !== "off" && Ufs()`, and `Ufs()` ends in the statsig
 *     gate `tengu_juniper_relay`, which is currently false. Greg's call was
 *     to render the drafts rather than set `feedbackDrafts:"off"` — OmniFex
 *     has no `/feedback` surface, so an unrendered draft is one the user
 *     never learns exists.
 *
 *     It CANNOT be forced on locally, and the obvious guess is wrong:
 *     `CLAUDE_CODE_SEND_FEEDBACK` is a kill switch, not a force switch.
 *     `if(e===false) return false; if(e===true) return gate(...); return
 *     gate(...)` — setting it true falls through to the same gate as not
 *     setting it. `Ufs()` also requires the `allow_product_feedback`
 *     entitlement and first-party auth, and the binary carries no
 *     GATE_OVERRIDE / STATSIG / gateOverrides escape hatch. To exercise the
 *     card before the gate opens, use the Appearance preview
 *     (`system.feedback_draft_queued` fixture) or append a
 *     `feedback_draft_queued` line to a transcript and open that session —
 *     history classifies through the same `classifyJsonlLine`.
 *
 *     Drafts land in `<CLAUDE_CONFIG_DIR>/feedback/drafts/`, NOT a literal
 *     `~/.claude`: the binary builds the path as `join(jr(),"feedback",
 *     "drafts")` and `jr()` is the same config-home helper backing `skills`,
 *     `plugins` and `workflows`. The tool's own doc strings say
 *     "~/.claude/feedback/drafts/" — loose prose, not the path logic. It also
 *     declares `checkPermissions -> {behavior:"allow"}` unconditionally, so it
 *     never reaches the stdio decider and needs no permission-rule work.
 *
 *  2. Plugin marketplace hardening — MATCHED. The CLI now rejects plugin
 *     names carrying control/invisible characters and escapes marketplace text
 *     in its own output. `sessions/plugins.ts` reads
 *     `.claude-plugin/plugin.json` itself, so that hardening never covered the
 *     fields we surface. React escapes markup, so the exposure was spoofing,
 *     not injection: U+202E reverses displayed text ("gpj.exe" renders as
 *     "exe.jpg") and zero-width characters fake a distinct identity.
 *     `sanitizeManifestText()` now strips C0/C1 controls (that is what kills
 *     an ANSI ESC), zero-width and bidi characters from name/source/version/
 *     description/author/authorEmail. Tab/newline/CR become a space rather
 *     than vanishing — dropping them merged "first\nsecond" into
 *     "firstsecond". A field that sanitizes to nothing becomes undefined (a
 *     missing row, not a blank one); a NAME that does falls back to the CLI's
 *     own wording, "(unprintable plugin name)". `path` is deliberately left
 *     raw — it is a real filesystem path used for the manifest read and the
 *     renderer's list key, not prose.
 *
 *  3. Checked and already at parity, each against local code: the auto-mode
 *     tip on Bash prompts (`auto` is already a first-class mode — ControlBar
 *     PERMISSION_MODES, reapplied post-spawn in lifecycle.ts because argv
 *     rejects it — and tui.ts scrapes no permission prompts); Sonnet 5's
 *     auto-compact window moving to 1M (`resolveContextLimit` trusts the live
 *     `maxTokens` and only uses the `[1m]` suffix pre-live; the 0.95 in
 *     contextPressure.ts is our own clamp, not a model of the CLI's trigger);
 *     the arrow-key+Enter off-by-one (usage-runner sends only `/usage`, Enter,
 *     Esc, `/quit` — no arrow navigation); sub-agent 404 fallback (we read the
 *     subagent's real model from subagents/agent-*.jsonl); `/compact` under
 *     `--agent` (we never pass it — zero hits in daemon/ or src/); and the
 *     Bash sandbox deleting a symlinked settings.json (we pass no sandbox
 *     settings, and neither account's settings.json is a symlink).
 *
 *  Out of reach in 2.1.247: `/claude-api` skill work; Ctrl shortcuts under
 *  non-Latin layouts; the split mouse-report fix (CLI-side, helps our
 *  TerminalView forwarding for free); `/terminal-setup`'s Zed keymap;
 *  `/rename`'s registry warning; `claude agents` row states and every
 *  background-session fix; hook/background output overflow and its memory
 *  leak; `/install-github-app` over SSH; Remote Control diffs; the
 *  self-hosted runner; every cloud-session fix; first-run gateway
 *  connectivity; the Bedrock/Vertex/Foundry MCP-failure notice; cross-session
 *  peer-message collapsing (we never call SendMessage); terminal-hyperlink
 *  hardening; the prompt-footer PR badge; analytics-at-startup; the
 *  `surface=claude_code` sign-in parameter; and org sign-in enforcement.
 *
 * Last review: 2.1.241 -> 2.1.246 on 2026-08-26. Findings:
 *
 *  Changelog coverage: 2.1.243, 2.1.245 and 2.1.246 have entries. 2.1.242 is
 *  published to npm with NO changelog entry — a genuine gap, recorded rather
 *  than skipped. 2.1.244 was never published, so it is not a gap. Both
 *  binaries (2.1.241 and 2.1.246) were still installed under
 *  ~/.local/share/claude/versions, so most findings below are a two-version
 *  diff rather than an inference from the prose.
 *
 *  1. `/usage` Loops table — REAL BUG, FIXED. 2.1.243 added a Loops breakdown.
 *     `children:"Loops"` appears 0x in the 2.1.241 binary and 1x in 2.1.246,
 *     and the composing JSX orders the sections
 *     [Skills, Subagents, Plugins, MCP servers, Loops] with the
 *     `d to day / w to week` footer after them. `parseTable` bounded a table's
 *     slice on the four "% of usage" headers plus that footer, so the LAST
 *     ranked table's slice ran straight through the Loops block. Loops data
 *     rows are harmless (`ROW_RE` needs a trailing `N%`; they end in a relative
 *     time), but its truncation line `… N more` matched `MORE_RE` and
 *     overwrote `more_count` on the table above — the Usage tab could show
 *     "… 4 more" under MCP servers when the 4 were loops. `loops_table` is now
 *     a boundary in both `parseTable` and `parseContributing`, and the section
 *     is parsed (`parseLoops`) and rendered in its own right.
 *
 *     `parseLoops` anchors on `runs` — the only always-integer column — rather
 *     than counting fields, because the CLI drops `per run` on narrow
 *     terminals and a positional parse would then read `last run` as `per run`.
 *     `tokens`/`per_run` keep the CLI's lossy abbreviation (`480.2k`) instead
 *     of being parsed back to integers.
 *
 *  2. `docs/permission-syntax.md` documented a pattern the CLI now warns
 *     about — FIXED. 2.1.246 added a startup warning for allow rules with a
 *     wildcard before the subcommand, and its example is `Bash(git * main)`,
 *     verbatim our line 29, where it was presented as a normal capability. The
 *     warning text in the binary is specific: such a rule "also matches any
 *     options inserted at that position and approves them without a prompt",
 *     and for git, `-c` / `--exec-path` run arbitrary commands. The doc now
 *     says to put the `*` after the subcommand. Nothing to change in code:
 *     `buildDefaultRule` emits `base:*`, never a mid-command wildcard, and
 *     every `Bash(...)` rule in the account and repo settings is trailing.
 *     2.1.246's dangling-`&&`/`||` always-prompt change is noted in the same
 *     section.
 *
 *  3. Plan-mode resume with `--permission-prompt-tool` — NOT our bug. The
 *     2.1.246 fix is scoped to "when no permission mode was set", and OmniFex
 *     always sets one: the renderer always sends a `permissionMode`, argv
 *     carries it for the four CLI-accepted values, and `auto`/`dontAsk` are
 *     reapplied via control_request immediately after spawn. No window where
 *     we resume mode-less.
 *
 *  4. MCP `requiresUserInteraction` "don't ask again" — TUI-dialog only, not
 *     the stdio channel. `requires_user_interaction` and
 *     `suppress_always_allow_rule` were already on the wire in 2.1.241 (12/5
 *     hits vs 9/5 in 2.1.246), and the CLI already denied an `allow` returned
 *     by a permission-prompt-tool for such tools. `permissions.ts` honours
 *     `suppress_always_allow_rule` already.
 *
 *  5. Checked and already at parity, each against local code rather than by
 *     assumption: subagent model + effort in `/tasks` (we read both from
 *     `subagents/agent-*.jsonl`); hook `if` conditions (HooksEditor cannot
 *     author them but round-trips them — `fromConfig`/`toConfig` spread
 *     unknown keys); `--agents` now hard-erroring (we never pass it);
 *     `--strict-mcp-config` prompts (we deliberately never pass it);
 *     `--setting-sources` and the sandbox (we pass it, the fix only helps);
 *     MCP args for empty `{}` param schemas (all three Brain tools declare
 *     typed zod params); and the idle pre-reset percentage, which never
 *     reached us because the scrape spawns a fresh session per account.
 *
 *  Out of reach in 2.1.242-2.1.246: 2.1.245 entirely (a glibc startup crash on
 *  Linux); every fullscreen scroll/resize/blank-transcript fix (we scrape one
 *  static 200x200 grid); `claude agents` and background sessions; the
 *  `.claude/worktrees` retention sweep (we only list); every plugin fix (cache,
 *  BOM, `plugin:plugin:` prefix, `/reload-plugins`), since we load no plugins;
 *  theme/keybindings/`/stats`/`/fork`/`/rename`/`/clear`/`@`-picker/vim-mode;
 *  `/cd`, `/goal`, `/loop`, `/web-setup`, `/status`, `/login`, Chrome native
 *  host; telemetry and OTel attribution; workload identity federation;
 *  `ANTHROPIC_BASE_URL` gateway fixes; Remote Control, the self-hosted runner
 *  and cloud sessions; auto-mode classifier availability; the zstd/startup/
 *  memory improvements; `modelPicker`, `promptCacheTtl`,
 *  `subagentPromptCacheTtl`, `modelPricing` and keyless Console sign-in
 *  (settings we neither read nor write); Ultracode `/model` selection; and the
 *  xhigh/max-with-thinking-off error wording, since our thinking picker was
 *  removed in v0.4.70 and thinking is always adaptive.
 *
 *  Technique note: `rg` over the installed binary still works in 2.1.246. The
 *  zstd compression 2.1.243 added applies to the download, not the installed
 *  image.
 *
 * Last review: 2.1.236 -> 2.1.241 on 2026-08-24. Findings:
 *
 *  1. Fullscreen renderer is the DEFAULT now — the 2.1.236 watch item, closed
 *     with evidence rather than reasoning. A pty spawn of 2.1.240 with the
 *     personal config dir emits `ESC[?1049h` (alternate screen) plus
 *     `?1000h/?1002h/?1003h/?1006h` (mouse tracking) at startup, with no `tui`
 *     key in settings.json — so it is gate-driven, not user-set. The
 *     screen-replay `stripAnsi` written for 2.1.236 handles it unchanged:
 *     30 days of `app_logs` show zero readiness timeouts and zero window-drift
 *     warnings, and a live 2.1.241 capture parses complete with all three
 *     windows (including `week_fable`) and no drift.
 *
 *  2. "Try the new fullscreen renderer?" — REAL BUG, FIXED. Forcing it with
 *     CLAUDE_CODE_FORCE_FULLSCREEN_UPSELL=1 shows the dialog renders INSTEAD of
 *     the welcome screen: the captured screen holds the dialog and none of
 *     READY_MARKERS, so phase 1 ran to the hard deadline and the scrape
 *     returned ok:false. 2.1.239 capped it at three impressions
 *     (`fullscreenUpsellSeenCount`), which bounds the damage but does not
 *     remove it. `usage-runner.ts` now answers it with Esc via the
 *     ESC_DISMISSIBLE table, alongside the Chrome interstitial. Esc, never
 *     Enter: Enter takes the highlighted "Yes, try it", which starts a trial
 *     and can persist `tui: "fullscreen"` into the user's settings.json. A
 *     read-only scrape must not change the user's configuration.
 *
 *  3. Reset-epoch parsing — TWO REAL BUGS, FIXED. Not 2.1.237+ regressions;
 *     found by reading `app_logs` during the audit, both steady since
 *     2026-08-05. (a) A bare clock label is minute-truncated and `observedAt`
 *     is stamped after the render settles, so a window rolling over mid-capture
 *     read as 16s "past" and `parseClockWithTz` pushed it a full day forward
 *     (dt = 23h59m45s), which `validateResetEpoch` then dropped as beyond_cap.
 *     `CLOCK_LABEL_GRACE_MS` now tolerates that and the epoch is clamped to
 *     `observedAt`. (b) "no Resets line rendered" was reported as
 *     `unparseable`, i.e. as drift, ~25 times a month — it is now `absent` and
 *     logged at info, so a genuinely unrecognised label stays loud.
 *
 *  4. `encodeProjectId` — REAL BUG, FIXED. 2.1.239 fixed `claude -c`/resume
 *     matching directories differing only by `_`, `-` or `.`; checking our side
 *     showed TWO encoders, one correct (`encodeProjectKey`, every
 *     non-alphanumeric to `-`) and one slash-only. The slash-only one backed
 *     `accounts.resolve()` step 3, so on-disk ownership silently found "no
 *     evidence" for any path with a dot, underscore or space —
 *     `.../pi-tuitive/.claude-worktrees/PI-390` lives in
 *     `-Users-...-pi-tuitive--claude-worktrees-PI-390`. The two are now one
 *     function in `project-paths.ts`; `main.ts` no longer re-derives it inline.
 *
 *  5. UTF-8 BOM parity, FIXED. 2.1.239 stopped ignoring agents/skills/commands
 *     whose `.md` starts with a BOM; `slash-commands.ts` anchored on /^---/ and
 *     still did, so a file the CLI now honours lost its frontmatter here.
 *
 *  6. Touched-vs-appended parity, FIXED. 2.1.239 stopped reordering sessions
 *     whose file was merely touched or reopened. `listProjects` ordered
 *     projects on raw JSONL mtime with no equivalent guard; it now keys on file
 *     size, which it was already stat-ing, so the fix costs no extra IO.
 *
 *  7. 2.1.240 and 2.1.241 carry NO changelog entries ("Bug fixes and
 *     reliability improvements"), which is exactly the case this review exists
 *     to distrust. Checked by other means instead: the two binaries differ, but
 *     a normalised diff of their embedded strings is entirely rebuild churn
 *     (minified module wrappers, per-class engine messages) plus
 *     `// Version: 2.1.241`. Every candidate "new" string turned out to exist
 *     in 2.1.240 as well — `strings` glues trailing bytes on, and that noise is
 *     what makes a naive binary diff useless here. Every marker OmniFex
 *     depends on is present in 2.1.241 (trust dialog, Chrome interstitial,
 *     fullscreen offer, `Resets`, `% used`, `Total cost:`), and the welcome
 *     footer — composed at runtime, not stored as a literal, so it must be
 *     verified live — matched in a real capture.
 *
 * Fixed upstream, no action needed, but load-bearing enough to record:
 * 2.1.239's mouse-report fix (a report split across writes could land as
 * literal `35;150;7M` in the prompt — reachable in OmniFex terminal mode,
 * since the CLI enables `?1000h/?1002h/?1003h/?1006h` and TerminalView forwards
 * them through `onData`); 2.1.239's Esc-with-queued-prompt race, which left a
 * session idle while Claude was still working — the exact false-idle class
 * `docs/session-lifecycle.md` exists to prevent, and one we could not have
 * fixed below our own layer; and 2.1.238's stdio MCP fix, which stops the
 * Brain server being probed with `server/discover` before `initialize` on every
 * session open.
 *
 * Adjacent, not from the changelog: the audit found `greychrist.db` at 2.15 GB
 * holding 36 MB of live data — 98.3% freelist, left by a log prune months
 * earlier, because deleting rows never shrinks a SQLite file and `auto_vacuum`
 * was NONE. `logging.prune()` now compacts on its way out (and converts legacy
 * databases while it is already vacuuming), new databases are created
 * INCREMENTAL, and `main.ts` sweeps free pages hourly.
 *
 * Out of reach in 2.1.237-2.1.241: the "Concise" output style and every
 * output-style fix (we surface no output styles — `output_style` is an untyped
 * passthrough), `keybindingFlavor`, plugin/MCP `headersHelper` (we never emit
 * one, and `mcp.ts` is file-based, so the `claude mcp list` rendering change is
 * inert), self-hosted-runner flags, all Remote Control / cross-session /
 * cloud-session work, the `/cost` 1.1x data-residency premium (display-only —
 * we print what the CLI prints), Bedrock/Vertex/Foundry and Alpine/musl, the
 * zsh-conditional permission-checking improvement (we consume the CLI's
 * suggested Bash rules rather than splitting commands ourselves), and the long
 * tail of TUI-only rendering, keybinding, vim-mode and IDE fixes.
 *
 * Last review: 2.1.235 -> 2.1.236 on 2026-08-19. Findings:
 *
 *  1. `/usage` letter loss — REAL BUG, FIXED. Not a 2.1.236 regression; found
 *     while checking 2.1.236's new usage-credits row against a live capture.
 *     The CLI paints that dialog with a DIFFING renderer: after the first
 *     paint it re-emits only the cells that changed and steps over the rest
 *     with `ESC[<n>G` / `ESC[<n>C` / `ESC[<n>B` — and `ESC[<n>B` moves down
 *     WITHOUT resetting the column. `ansi.ts` was a linear "escape -> one
 *     space" stripper, so every stepped-over cell was dropped:
 *     `/omnifex-release` parsed as `/ mnifex-rele se`, `mcp-atlassian` as
 *     `mc -atlassian`, `general-purpose` as `g neral-purpose`. No amount of
 *     space arithmetic recovers those — the character exists only in the
 *     screen grid. `stripAnsi` is now a screen replay (grid + cursor motion +
 *     erase ops), which made `usage-runner/repair.ts` dead and deleted it.
 *     The pty grew from rows 60 -> 200 because the grid returns the SCREEN,
 *     and at 60 rows the dialog scrolls with the ranked tables below the fold.
 *
 *  2. `Current week (Fable)` — REAL BUG, FIXED. 2.1.236 renders a per-model
 *     weekly bar that is not Sonnet. The header regex required `Son` inside
 *     the parens, so the window never reached the popover or `rate_limits`.
 *     Per-model bars come from a generic `limits` array CLI-side, so the set
 *     is open: windows are now discovered (`findWindows` -> `week_<model>`,
 *     `rateLimitTypeForWindow` -> `seven_day_<model>`) and an unrecognised
 *     label raises a drift warning instead of vanishing. `isUsageOutputComplete`
 *     no longer demands a Sonnet bar by name; it keys "the window list is
 *     finished" on the contributing header, which renders below every window.
 *
 *  3. `ANTHROPIC_DEFAULT_MODEL` — new env var, and it outranks the
 *     settings.json `model` pin. Verified in the binary:
 *     `t.model || process.env.ANTHROPIC_MODEL || V.ANTHROPIC_DEFAULT_MODEL`.
 *     `--model` still wins, so explicit picks are unaffected — but OmniFex
 *     omits `--model` for "Account Default" and every spawn inherits
 *     `process.env`, and `AgentSession` was sizing the context gauge from
 *     `getClaudeSettings().model` alone. Added `claude.getDefaultModel()` +
 *     the `get_claude_default_model` channel, which resolves the same order
 *     the CLI does and reports which source won.
 *
 *  4. RETRACTED, recorded so it is not "rediscovered": the new usage-credits
 *     row does NOT donate its `Resets` line to the Sonnet window. That claim
 *     came from reading minified JSX child order; a live capture shows the
 *     credits row renders BELOW the contributing section and the tables
 *     footer, and `SECTION_HEADERS.contributing` already bounded every window
 *     slice. Minified child order is not evidence — capture the screen.
 *
 *  5. SIGTERM in print/SDK mode no longer records an interrupted turn or
 *     synthetic tool denials (the handler sets a `committed` latch, kills
 *     child processes, exits 143). No action: we interrupt via a control
 *     request, not a signal, and SIGTERM only fires from `close()` at
 *     teardown — where `sessionStatus` is `stopped` and the in-flight rollup
 *     is already false. Residual, cosmetic: a session killed mid-turn now
 *     leaves a transcript that simply stops, with no interruption marker.
 *
 *  6. Slash-command typos no longer fuzzy-match. No action, but verified
 *     rather than assumed: `usage-runner.ts` sends `/usage` (exact) and
 *     `/quit`, and `/quit` is a REGISTERED ALIAS of `/exit` in the binary
 *     (`aliases:["quit"]`). The entry preserves prefixes and aliases.
 *
 *  7. The managed-settings approval prompt no longer captures the first
 *     keypress while invisible — a fix that removes a real failure mode for
 *     the `/usage` pty automation, which types into whatever screen is up.
 *     Deliberately NOT given a marker in the readiness loop: the dialog's
 *     wording could not be verified from the binary and it cannot appear
 *     without an org policy file, so hardcoding a guess is the brittleness
 *     this review exists to catch. Instead the startup timeout now logs the
 *     rendered screen plus the markers it was waiting for.
 *
 * Fixed upstream, no action needed: the fullscreen renderer now falls back to
 * the classic renderer instead of failing permanently after one bad start
 * (that failure mode would have broken TUI sessions and the `/usage` scrape
 * alike). The watch item this left open — "`ansi.ts` models the classic
 * renderer, so if fullscreen ever becomes the default it needs
 * re-verification" — is now CLOSED, verified 2026-08-24 against CLI 2.1.240:
 * fullscreen IS the default here (a pty spawn with the personal config dir
 * emits `ESC[?1049h` plus `?1000h/?1002h/?1003h/?1006h` at startup, with no
 * `tui` key in settings.json), and the screen-replay `stripAnsi` handles it —
 * `app_logs` shows no readiness timeouts and no window drift across 30 days of
 * scrapes on that renderer. What the same probe DID surface is the
 * "Try the new fullscreen renderer?" dialog, which renders instead of the
 * welcome screen and carries none of READY_MARKERS; `usage-runner.ts` now
 * dismisses it with Esc alongside the Chrome interstitial.
 *
 * Everything else in 2.1.236 is out of reach: `notify_when_idle` on
 * SendMessage (we never call it), the sandbox wildcard read-deny precedence
 * change and the auto-mode Monitor-rule change (no sandbox or Monitor surface
 * here), recap capping at 400 chars (content-only — `away_summary` still
 * carries its text in `content`), the `/model` picker height and highlight
 * (we mirror the model from JSONL, not the picker), tmux title throttling
 * (OSC is stripped), `/goal` idle check-ins, Remote Control offline marking,
 * footer alignment, the cwd-removed and subprocess-start fixes, the guest-pass
 * `~/.claude.json` fix (we read-modify-write that file, never replace it), and
 * the VSCode screen-reader work.
 */
export const REVIEWED_CLI_VERSION = '2.1.358';

// Mirrored in src/lib/api.ts; the renderer can't import from daemon/.
export const CLI_REVIEW_REPO_DIR_SETTING_KEY = 'cli_review_repo_dir';

// Read as `=== 'true'`: this mutates a toolchain OmniFex doesn't own, so a missing setting means no. Mirrored in src/lib/api.ts.
export const CLI_AUTO_UPDATE_SETTING_KEY = 'claude_cli_auto_update_on_launch';

// Never seeded: an absent row reads as the built-in watermark. Mirrored in src/lib/api.ts.
export const CLI_CHECKED_VERSION_SETTING_KEY = 'claude_cli_checked_version';

export interface CliReviewStatus {
  installed_version: string | null;
  reviewed_version: string;
  /** Floored at `reviewed_version`; kept separate so a checked-but-unshipped release stays visible. */
  checked_version: string;
  unreviewed: boolean;
  latest_version: string | null;
  /** Separate from `unreviewed`: a release on npm is not drift until the binary is on disk to review. */
  upgrade_available: boolean;
  repo_dir: string | null;
}

export interface CliAccountUpdateResult {
  account: string;
  ok: boolean;
  message: string;
}

export interface CliUpdateResult {
  from: string | null;
  to: string | null;
  upgraded: boolean;
  accounts: CliAccountUpdateResult[];
}

export interface ClaudeCliAccount {
  name: string;
  configDir: string;
}

export interface ClaudeCliReviewService {
  getStatus(): Promise<CliReviewStatus>;
  /** The CLI self-updates only inside its interactive TUI, so headless sessions never trigger it. */
  runUpdate(): Promise<CliUpdateResult>;
}

/** Takes a resolved path, never the bare command name: a bare name costs a process per PATH miss (see util/spawn.ts). */
export async function probeCliVersion(binaryPath: string | null): Promise<string | null> {
  if (!binaryPath) return null;
  // Must stay async: a sync spawn blocks every live session.
  return (await probeBinaryVersion(binaryPath)) || null;
}

// Err long: a timeout mid-download reports failure for an update that may still land.
const UPDATE_TIMEOUT_MS = 300_000;

/**
 * Run once per account: versions/ is shared, but `.last-update-result.json` lives in CLAUDE_CONFIG_DIR.
 * Rejects with the CLI's own output; `err.message` would bury it behind "Command failed".
 */
export function execCliUpdate(
  binaryPath: string | null,
  configDir: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!binaryPath) {
      reject(new Error('claude binary not found'));
      return;
    }
    execFile(
      binaryPath,
      ['update'],
      {
        env: buildClaudeEnv(configDir),
        timeout: UPDATE_TIMEOUT_MS,
        encoding: 'utf8',
      },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || stdout || err.message).trim()));
          return;
        }
        resolve((stdout || stderr).trim());
      },
    );
  });
}

/** Identified by package.json name, never by path, so no machine-specific path is baked into the build. */
export function isOmnifexRepo(dir: string): boolean {
  try {
    const raw = fs.readFileSync(path.join(dir, 'package.json'), 'utf8');
    return (JSON.parse(raw) as { name?: unknown }).name === 'omnifex';
  } catch {
    return false;
  }
}

function dirExists(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

// The native channel, not npm, decides whether `claude update` has anything to install; npm publishes first.
const NATIVE_LATEST_URL = 'https://downloads.claude.ai/claude-code-releases/latest';

// `latest`, not `stable`: `npm i -g` without a tag installs `latest`.
const NPM_DIST_TAGS_URL =
  'https://registry.npmjs.org/-/package/@anthropic-ai%2Fclaude-code/dist-tags';

function isNpmInstall(binaryPath: string | null): boolean {
  return binaryPath?.split(path.sep).includes('node_modules') === true;
}

const VERSION_RE = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;

const inFlightLatest = new Map<string, Promise<string | null>>();

async function readLatest(url: string, npm: boolean): Promise<string | null> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(5000),
    headers: { accept: npm ? 'application/json' : 'text/plain' },
  });
  if (!res.ok) return null;
  if (npm) {
    const tags = (await res.json()) as { latest?: unknown };
    return typeof tags.latest === 'string' ? tags.latest : null;
  }
  // A captive portal answers 200 with HTML.
  const body = (await res.text()).trim();
  return VERSION_RE.test(body) ? body : null;
}

/** No time-based cache: the button says "Check for Upgrade", and a cache would make it lie. */
export function fetchLatestCliVersion(binaryPath: string | null): Promise<string | null> {
  const npm = isNpmInstall(binaryPath);
  const url = npm ? NPM_DIST_TAGS_URL : NATIVE_LATEST_URL;
  let pending = inFlightLatest.get(url);
  if (!pending) {
    pending = (async () => {
      try {
        return await readLatest(url, npm);
      } catch {
        return null;
      } finally {
        inFlightLatest.delete(url);
      }
    })();
    inFlightLatest.set(url, pending);
  }
  return pending;
}

export interface ClaudeCliReviewDeps {
  /** Must be async: a sync spawn blocks every live session while it runs. */
  cliVersionFn: () => string | null | Promise<string | null>;
  latestVersionFn?: () => Promise<string | null>;
  repoDirOverrideFn?: () => string | null;
  repoCandidatesFn?: () => string[] | Promise<string[]>;
  dirExistsFn?: (dir: string) => boolean;
  isOmnifexRepoFn?: (dir: string) => boolean;
  checkedVersionFn?: () => string | null;
  /** Claude-engine accounts only: Codex accounts have no `claude` toolchain. */
  claudeAccountsFn?: () => ClaudeCliAccount[];
  runUpdateFn?: (configDir: string) => Promise<string>;
}

export function parseCliVersion(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const match = /(\d+(?:\.\d+)+)/.exec(raw);
  return match ? match[1] : null;
}

/** Numeric, never a string compare: '2.1.9' would sort after '2.1.100'. */
export function compareCliVersions(a: string, b: string): number {
  const av = a.split('.').map((s) => Number.parseInt(s, 10) || 0);
  const bv = b.split('.').map((s) => Number.parseInt(s, 10) || 0);
  const len = Math.max(av.length, bv.length);
  for (let i = 0; i < len; i++) {
    const diff = (av[i] ?? 0) - (bv[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function createClaudeCliReviewService(
  deps: ClaudeCliReviewDeps,
): ClaudeCliReviewService {
  const exists = deps.dirExistsFn ?? dirExists;
  const isRepo = deps.isOmnifexRepoFn ?? isOmnifexRepo;
  // Cache positive discoveries only: a cached miss would need an app restart to notice a new checkout.
  let discovered: string | null = null;

  async function resolveRepoDir(): Promise<string | null> {
    const override = deps.repoDirOverrideFn?.() ?? null;
    if (override && exists(override)) return override;
    if (discovered) return discovered;
    let candidates: string[] = [];
    try {
      candidates = (await deps.repoCandidatesFn?.()) ?? [];
    } catch {
      return null;
    }
    for (const dir of candidates) {
      if (isRepo(dir)) {
        discovered = dir;
        return dir;
      }
    }
    return null;
  }

  /** Never cached: the CLI can be upgraded while OmniFex runs. */
  async function probeInstalled(): Promise<string | null> {
    try {
      return parseCliVersion(await deps.cliVersionFn());
    } catch {
      return null;
    }
  }

  function resolveChecked(): string {
    let stored: string | null = null;
    try {
      stored = parseCliVersion(deps.checkedVersionFn?.() ?? null);
    } catch {
      stored = null;
    }
    return stored && compareCliVersions(stored, REVIEWED_CLI_VERSION) > 0
      ? stored
      : REVIEWED_CLI_VERSION;
  }

  async function getStatus(): Promise<CliReviewStatus> {
    const installed = await probeInstalled();
    const checked = resolveChecked();

    // Fails soft: a dead registry must not take out the watermark signal.
    let latest: string | null = null;
    try {
      latest = parseCliVersion((await deps.latestVersionFn?.()) ?? null);
    } catch {
      latest = null;
    }

    return {
      installed_version: installed,
      reviewed_version: REVIEWED_CLI_VERSION,
      checked_version: checked,
      latest_version: latest,
      // Strictly newer: the native channel can briefly lead npm, and offering an older build is worse than silence.
      upgrade_available:
        installed !== null && latest !== null && compareCliVersions(latest, installed) > 0,
      // Strictly newer: an older or unknown version must never nag.
      unreviewed: installed !== null && compareCliVersions(installed, checked) > 0,
      repo_dir: await resolveRepoDir(),
    };
  }

  async function runUpdate(): Promise<CliUpdateResult> {
    const from = await probeInstalled();
    const accounts = deps.claudeAccountsFn?.() ?? [];
    const results: CliAccountUpdateResult[] = [];

    const run = deps.runUpdateFn;
    if (!run) {
      // A missing runner throws: reporting success having spawned nothing is worse than an error.
      if (accounts.length > 0) {
        throw new Error(
          '[claude-cli-review] runUpdate() called with accounts but no runUpdateFn wired',
        );
      }
      return { from, to: from, upgraded: false, accounts: [] };
    }

    // Sequential: the CLI's machine-wide `.update.lock` makes a concurrent `claude update` silently no-op.
    for (const acct of accounts) {
      try {
        const out = await run(acct.configDir);
        results.push({ account: acct.name, ok: true, message: out.trim() });
      } catch (err) {
        results.push({
          account: acct.name,
          ok: false,
          message: (err instanceof Error ? err.message : String(err)).trim(),
        });
      }
    }

    // Re-probe rather than parse stdout, whose wording drifts between releases.
    const to = await probeInstalled();
    return {
      from,
      to,
      upgraded: from !== null && to !== null && compareCliVersions(to, from) > 0,
      accounts: results,
    };
  }

  return { getStatus, runUpdate };
}
