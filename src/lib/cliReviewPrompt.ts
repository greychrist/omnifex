// Names files and symbols, never line numbers: its tests fail when a named path or symbol goes away.
// Deliberately not editable in the app: the prompt's last step repairs it here, in the repo.

export const REVIEWED_VERSION_PLACEHOLDER = '{reviewedVersion}';
export const INSTALLED_VERSION_PLACEHOLDER = '{installedVersion}';

export const CLI_REVIEW_PROMPT = `# Claude Code release review

Review every Claude Code release **after \`{reviewedVersion}\` up to and
including \`{installedVersion}\`** against this codebase, report what OmniFex
needs to do about it, and record the result.

\`{reviewedVersion}\` is the last release marked as checked (normally
\`REVIEWED_CLI_VERSION\` in \`daemon/services/claude-cli-review.ts\`, unless a
later one was marked in the app without a build). \`{installedVersion}\` is the
CLI the user is running.

## Why this exists

OmniFex drives a CLI it does not ship. Any release can move a surface we
depend on, and there is no pinned dependency left to diff against. This
review is the only drift signal, so treat it as an audit: every claim needs a
grep, a file read or a transcript behind it.

## How this prompt stays true

- **The prompt carries the method; the code carries the inventory.** It names
  files and the symbols in them, never line numbers or counts. A test
  (\`src/lib/__tests__/cliReviewPrompt.test.ts\`) fails when a named path or
  symbol disappears, but it cannot see a surface that was never listed.
- **Fix what you find stale in the same change.** If a pointer here led
  nowhere, a check missed something, or a new kind of surface bit us, update
  this prompt (\`src/lib/cliReviewPrompt.ts\`), the diff script
  (\`scripts/cli-review-diff.ts\`) and their tests, and say so in the report.
  A prompt that only ever gets read gets thinner with every refactor.
- **Diff both ways.** Comparing version to version shows what moved in this
  range. Comparing the installed binary to OmniFex shows gaps that earlier
  reviews let through, which no range diff will ever show again.

## Steps

1. **Start from the history.** Read the header of
   \`daemon/services/claude-cli-review.ts\` (\`REVIEWED_CLI_VERSION\`): the
   standing list of undocumented surface we drive, and the latest
   "Last review:" blocks. Note every item still marked open (gap, parked,
   not taken). Re-check those; don't re-derive them.

2. **Get the changelog entries.** Fetch
   \`https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md\`
   and take every entry in \`({reviewedVersion}, {installedVersion}]\`. If a
   version in the range has no entry, say so.

3. **Run the bundle diff.**

   \`\`\`sh
   npm run cli-review:diff -- {reviewedVersion} {installedVersion} --probe
   \`\`\`

   It reads \`~/.local/share/claude/versions/<version>\` (set
   \`CLAUDE_VERSIONS_DIR\`, or pass a file path instead of a version, for any
   other location). It reports:
   - **version to version**: the merge-strategy map, every \`type:"…"\`
     literal, \`subtype:"…"\`, \`hook_event_name\`, \`control_*\` envelopes, the
     SDK's control requests, every control-request schema (both
     directions, \`@internal\` ones too), CLI flags, \`origin.kind\` values, the
     \`can_use_tool\` payload keys, every object key, the stream-json schemas'
     \`.describe()\` strings, the \`system\` subtypes, the stream-json frame
     types, and the \`/usage\` anchors;
   - **installed vs OmniFex**: record types (the merge map's, plus every
     \`{type, …, sessionId}\` record the CLI appends outside it), stream-json
     frame types (stdout-only, so no transcript shows them; judged ones sit
     in \`UNDRAWN_STREAM_TYPES\`) and \`system\` subtypes we
     would draw as "Unrecognized record" (subtypes already judged not to
     reach us sit in \`UNDRAWN_SYSTEM_SUBTYPES\` in the script), hook events missing from \`HOOK_EVENTS\`, control
     subtypes we send and flags we pass that the binary no longer has, and
     SDK requests we never use;
   - **Transcripts written by** \`{installedVersion}\`: every line it wrote
     under each account's \`projects/\` (accounts from OmniFex's database,
     or \`CLI_REVIEW_CONFIG_DIRS\`) run through the classifier, plus the
     top-level keys and attachment types no earlier version wrote in the
     same window.
     This is the only check that sees a record appended through a constant
     (\`api-request-route\`, 2.1.337, which every literal set missed). Zero
     files means run a session on the new CLI first.
   - **Stdout probe of** \`{installedVersion}\` (\`--probe\`,
     \`scripts/cli-review-probe.ts\`): a short real session, spawned the way
     OmniFex spawns one, on the reviewing session's own account
     (\`CLAUDE_CONFIG_DIR\`, or \`CLI_REVIEW_PROBE_CONFIG_DIR\`), Haiku, no
     transcript kept, a few cents. It forces one \`can_use_tool\` ask and
     runs a subagent through six short calls, about 50 s of turns, to earn
     a progress summary (one long call never earns one). It reports every
     frame kind printed, frames OmniFex would draw as Unrecognized, CLI to
     host requests the engine would fail, \`task_progress\` frames with a
     \`summary\`, and models in the \`initialize\` catalog with no price row
     of their own. Each run is saved to
     \`<userData>/cli-review-probes/<version>.json\` (plus the raw frames), so
     the next review diffs frame kinds and keys against every earlier saved
     probe (the model's choices vary run to run, so one older probe alone
     flagged \`system/thinking_tokens\` as new in 2.1.353). This is
     the only check that sees stdout-only frames. It sees only what its
     prompts trigger: peer messages, workflows and auto-mode asks stay
     unprobed.

   From 2.1.339 the binary is **compiled ahead of time**: literals sit in
   a string pool with no JS around them, so nothing new can be extracted
   from it. The script detects this and switches mode: what the older
   version had that the pool no longer holds (a substring test), \`/usage\`
   anchors as plain counts (the pool stores each string once, so a drop
   means nothing), and a diff of \`@anthropic-ai/claude-agent-sdk\`
   (\`0.3.<patch>\`, fetched with \`npm pack\`, checked by its
   \`claudeCodeVersion\`): its control requests, its \`HOOK_EVENTS\`, and
   every changed \`sdk.d.ts\` line. Those doc comments are the old
   \`.describe()\` strings; read them as step 4 says. Record, frame and
   \`system\`-subtype discovery then comes from the transcripts and the
   stdout probe.

   Read the output; don't just quote it. Lists stop at 40 items; add
   \`--full\` to see all of them. Do ad-hoc binary searches with \`node\`, not
   the shell's \`grep\`, which may be ugrep and refuses long bounded
   repeats.
   - Most movement is minifier renaming. Say which lines are real.
   - Exit 2 / \`ANCHOR NOT FOUND\` means the CLI or the script moved. An empty
     set is not a clean result: fix the script, then rerun.
   - A \`/usage\` anchor marked \`DROPPED\` is a reword until shown otherwise.
     The binary embeds its own changelog, which keeps quoting the old string,
     so a nonzero count can still mean the scraper is blind.
   - If \`{reviewedVersion}\` is not installed, the script still runs the
     coverage half. Say the version diff was skipped, and lean harder on
     step 4.
   - Before calling a coverage line a bug, check real transcripts under each
     account's \`projects/\` directory to see whether the CLI actually writes
     or sends it.

4. **Check what the script can't judge.**
   - **New fields on records we already classify.** In 2.1.277 the CLI
     started stamping stdin prompts \`turnOrigin:"sdk"\` and stopped naming
     sessions whose \`origin\` was absent. 36 sessions went nameless while
     every type set read clean. The script's object-key diff lists new keys,
     mostly noise. Read the context of any key that could sit on a
     \`user\` / \`assistant\` record, a permission request or an
     \`initialize\` reply.
   - **New \`.describe()\` text** is where the CLI writes down host
     obligations ("A host wrapping keyboard input must stamp
     {kind:'human'}"). Read every new or changed string the script lists.
   - **Attachment subtypes.** Unknown ones render as nothing, not as a
     card, so a new context source disappears silently. They show up in the
     \`type:"…"\` diff; decide whether \`src/lib/contextLedger.ts\`
     (\`IN_SCOPE\`, \`summariseContextAttachment\`) should take them.
   - **New \`system\` subtypes.** The coverage half lists each one that
     \`src/lib/jsonlClassifier.ts\` (\`SYSTEM_SUBTYPES\`) doesn't know. It
     can't tell whether one reaches us. Read its emitter: if it is written
     to a stream-json host, classify it and give it a render (it draws an
     orange "Unrecognized record: system" card until then). If not, add it
     to \`UNDRAWN_SYSTEM_SUBTYPES\` in \`scripts/cli-review-diff.ts\`, with
     why. A \`task_\`-prefixed subtype never draws
     (\`src/lib/subagentEvents.ts\`, \`isTaskLifecycleMarker\`, drops it), so
     it is \`filtered\`. Check whether it carries state a panel should read.
     Being dropped silently is the failure mode there, not a card.
   - **New stream-json frame types.** \`command_lifecycle\` drew an
     orange card the first time a peer message arrived, while every check
     read clean: it is stdout-only, and the record checks read only what the
     CLI writes to disk. The stdout probe lists each one it printed with no
     kind, and the kinds no earlier probe printed. Read its
     emitter (the raw frames sit beside the probe's saved result), then give
     it a kind in \`src/lib/messageKind.ts\`
     (\`classifyStandaloneKind\`), consume it, or baseline it with why.
   - **New drawn records in the Modern format.** Anything the classifier
     learns and \`src/lib/modernGrouping.ts\` (\`buildModernItems\`) doesn't
     model becomes an \`other\` item, which Modern draws as a Compact card.
     Decide whether it needs a Modern form (\`RecapLine\`, \`NoticeLine\`).
   - **New CLI → host control requests.** \`daemon/services/agents/claude-cli-engine.ts\`
     answers unknown ones with an error, so they don't stall a session.
     But a new one may be a capability the CLI now expects a host to serve.
     New host → CLI ones (\`control request schemas\`, minus the SDK's set)
     are offers: a hint the CLI can act on if a host sends it.
   - **Stdout-only fields with host obligations.** Main-session turns render
     from the JSONL tail, not stdout (\`daemon/services/sessions/stream-forward.ts\`,
     \`JSONL_CARRIED_TYPES\`), so a wrapper field the CLI adds only to the
     stream-json frame (the assistant frame's \`supersedes\`: "remove the named
     messages") never reaches the renderer. When a describe string asks the
     host to act on such a field, check whether the JSONL says the same thing.

5. **Map each entry and each real diff line to our surfaces.** Read the
   local code before saying something is or isn't affected. These are
   starting points. If an entry touches a surface missing from this list,
   handle it and add it here.

   - **Transcript records**: \`src/lib/jsonlClassifier.ts\` (\`classifyJsonlLine\`),
     \`src/lib/cliSidechannelRecords.ts\` (\`CLI_SIDECHANNEL_RECORD_TYPES\`),
     \`src/types/jsonl.ts\`, \`src/lib/modernLines.ts\` (\`modernLineOf\`), \`src/lib/modernGrouping.ts\`
   - **Stream-json I/O and the control protocol**:
     \`daemon/services/agents/claude-cli-engine.ts\` (\`writeUserMessage\`, \`--permission-prompt-tool\`, \`control_request\`),
     \`daemon/services/sessions/queries.ts\` (\`sendControlRequest\`, \`apply_flag_settings\`),
     \`daemon/services/sessions/permissions.ts\`
   - **Session lifecycle and turn state**: \`daemon/services/sessions/CLAUDE.md\`,
     \`daemon/services/sessions/stream-forward.ts\`
   - **Permission rules**: the Permissions Work section of \`CLAUDE.md\`, plus the official
     permissions docs. \`daemon/services/sessions/permissions.ts\`
     (\`buildDefaultRule\`, \`withDefaultRuleSuggestion\`) invents a rule
     whenever the CLI's \`permission_suggestions\` carry none, so a change in
     what the CLI chooses to suggest moves the card's "Always allow" with no
     diff signal. Changelog only.
   - **Hooks**: \`src/types/hooks.ts\` (\`HOOK_EVENTS\`), \`src/components/HooksEditor.tsx\`
   - **\`/usage\` scraping**: \`daemon/services/usage-runner.ts\`,
     \`daemon/services/usage-runner/parser.ts\`
   - **Models, effort, thinking, fast mode**: \`daemon/services/models.ts\` (\`initialize\`),
     \`src/lib/pricing.ts\` (\`SHIPPED_PRICING\`), \`src/lib/api.ts\` (\`startSession\`).
     A new model needs a price row as well as a picker entry: patterns match
     by substring, so \`claude-opus-5-6\` without one is priced and named as
     Opus 5. The probe lists each. Take rates from the official pricing page.
   - **Mods, plugins, MCP**: \`daemon/services/sessions/mods.ts\`,
     \`daemon/services/sessions/plugins.ts\`, \`daemon/services/mcp.ts\`.
     The CLI also ships built-in mods (\`cc-plugin-*\`, e.g. easel's chart
     tool). Each has an \`isAvailable\` gate; read it to see whether a
     stream-json session gets the mod, and if so whether its \`ui_*\` frames
     draw in OmniFex.
   - **Subagent progress**: \`daemon/services/agents/claude-cli-engine.ts\`
     sends \`initialize {agentProgressSummaries: true}\` at start;
     \`src/lib/subagentEvents.ts\` (\`progressSummary\`) reads each
     \`task_progress\` frame's \`summary\` for the agent rows. Check the
     option and the field still exist, and how often the CLI writes one.
     The closing \`task_notification\` decides the row's end state and
     text: read every key it carries in the probe's raw frames, not just
     \`status\` and \`summary\` (\`handback_report\` holds the real report
     since SubagentHandback; \`summary_ends_in_waiting_note\` means the
     agent is still waiting, not done). Their model calls are priced only through \`result.modelUsage\`
     (\`daemon/services/cost/unlogged-spend.ts\`).
   - **The Brain's MCP server**: \`daemon/brain-mcp.ts\`,
     \`daemon/services/brain/instructions.ts\`,
     \`daemon/services/brain/mcp-registration.ts\` (\`--mcp-config\`).
     How the CLI treats server \`instructions\` decides whether the Brain is
     used at all.
   - **OmniFex's own \`claude -p\` runs**: \`daemon/services/sessions/summary-query.ts\`,
     \`daemon/services/sessions/internal-spend.ts\`
   - **Where transcripts live**: \`daemon/services/project-paths.ts\` (\`encodeProjectId\`,
     \`isProjectDirName\`: the CLI also puts non-transcript folders under \`projects/\`).
     Encoding or relocation changes strand history and spend.
   - **Locating and updating the CLI**: \`daemon/services/claude-binary.ts\`,
     \`daemon/services/claude-cli-review.ts\`
   - **Slash commands and settings keys**: \`daemon/services/slash-commands.ts\`,
     \`daemon/services/commands-catalog.ts\`, \`daemon/services/claude.ts\`

6. **Report.** Lead with one line: is the current build broken? Then, for
   each entry or diff line that matters: what changed, the OmniFex files it
   touches (\`file:line\`), and which it is:
   - (a) already handled
   - (b) a bug we now have
   - (c) an opportunity worth taking

   Put everything else on one "no OmniFex impact" list, and list the open
   items carried from step 1 with their status.

7. **Recommend, don't sprawl.** Propose the smallest set of follow-ups,
   most broken first. Ask before implementing anything beyond a trivial fix.

8. **Record it. Always, because recording is how every review ends.**
   - Set \`REVIEWED_CLI_VERSION\` to \`{installedVersion}\`.
   - Add a "Last review:" block above the existing ones. It records what you
     found, including the inert entries and the diff lines you judged to be
     noise, so the next reviewer doesn't re-derive them. It also lists every
     open item still standing, so step 1 of the next review finds them in
     one place.
   - An open item stays only if it would fail silently: wrong spend, lost
     data, a feature quietly gone. One that would show itself (an
     Unrecognized card, a failed run, a wrong-looking row) is dropped and
     fixed when it appears. So is one a script output already reports
     every run. Prune the carried list by this rule each review.
   - Do this even when the answer is "nothing to change". A clean pass is a
     result.
   - This needs no separate go-ahead. The source watermark is what the next
     build was reviewed against.
   - What is forbidden is bumping it without doing the work. The block is
     the evidence that the review happened.

   The bump doesn't clear the drift badge. The user does that with "Mark
   \`{installedVersion}\` as checked" in the Updates popover, after reading
   your report. End by telling them so.

## Notes

- For anything the changelog only gestures at, check official Anthropic docs
  rather than memory. The repo-local \`version-aware-research\` skill applies.
- The changelog is terse. "Fixed a rendering issue" can be the entry that
  broke the scraper. Check the surface; don't trust the summary.
`;

/** Split/join, not String.replace: a replacement string reads `$&` and `$1` as backreferences. */
export function renderCliReviewPrompt(reviewedVersion: string, installedVersion: string): string {
  return CLI_REVIEW_PROMPT
    .split(REVIEWED_VERSION_PLACEHOLDER)
    .join(reviewedVersion)
    .split(INSTALLED_VERSION_PLACEHOLDER)
    .join(installedVersion);
}
