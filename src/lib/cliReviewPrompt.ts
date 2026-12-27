// Names files and symbols, never line numbers: its tests fail when a named path or symbol goes away.
// Deliberately not editable in the app: the prompt's last step repairs it here, in the repo.

export const REVIEWED_VERSION_PLACEHOLDER = '{reviewedVersion}';
export const INSTALLED_VERSION_PLACEHOLDER = '{installedVersion}';

export const CLI_REVIEW_PROMPT = `# Claude Code release review

Review every Claude Code release **after \`{reviewedVersion}\` up to and
including \`{installedVersion}\`** against this codebase, report what OmniFex
needs to do about it, and record the result.

OmniFex drives a CLI it does not ship, and this review is the only drift
signal. Treat it as an audit: every claim needs a grep, a file read or a
transcript behind it.

This prompt carries the method; the code carries the inventory. It names files
and symbols, never line numbers or counts. If a pointer leads nowhere or a
check missed something, fix this prompt (\`src/lib/cliReviewPrompt.ts\`), the
diff script (\`scripts/cli-review-diff.ts\`) and their tests in the same change,
and say so in the report.

## Steps

1. **Start from the history.** In \`daemon/services/claude-cli-review.ts\`
   (\`REVIEWED_CLI_VERSION\`), read the header's list of undocumented surface we
   drive and the newest "Last review:" block. Older blocks are for lookups.
   Re-check its open items; don't re-derive them.

2. **Get the changelog entries** in \`({reviewedVersion}, {installedVersion}]\`
   from
   \`https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md\`.
   Say so if a version has no entry.

3. **Run the diff.**

   \`\`\`sh
   npm run cli-review:diff -- {reviewedVersion} {installedVersion} --probe
   \`\`\`

   The binary is **compiled ahead of time**, so nothing new can be listed from
   it. New things show up in the other sections:
   - **Agent SDK typings** (\`@anthropic-ai/claude-agent-sdk\`): control
     requests, hook events, and doc comments. The comments are where the CLI
     writes down what a host must do; read every changed line.
   - **Transcripts written by** the installed version: the only check that
     sees new records, keys and attachment types on disk. Zero files means run
     a session on the new CLI first.
   - **Stdout probe of** the installed version (\`scripts/cli-review-probe.ts\`):
     a short real session, a few cents on this session's account. The only
     check that sees stdout-only frames. It never triggers peer messages,
     workflows or auto-mode asks.
   - **Installed vs OmniFex**: gaps that earlier reviews let through.

   Reading it:
   - Exit 2 / \`ANCHOR NOT FOUND\` means the CLI or the script moved. An empty
     set is not a clean result: fix the script, then rerun.
   - Probe kinds that did not print this run are model choice, not a removal.
   - Don't diff the two binaries' raw strings. The pool reshuffles every
     build, so the result is joined literals. Search a binary only for a
     specific name, with \`node\` rather than the shell's \`grep\`.

4. **Decide how deep to go.** If the changelog names no surface and step 3 is
   clean, go to step 7. Otherwise work through steps 5 and 6.

5. **Judge what is new.** Before calling anything a bug, check real
   transcripts under each account's \`projects/\`, or the probe's raw frames, to
   see whether the CLI actually sends it.
   - **A key on a record we already classify** (\`user\`, \`assistant\`, a
     permission request, the \`initialize\` reply): every type check stays clean
     while behavior changes. In 2.1.277 a new \`turnOrigin\` left 36 sessions
     nameless.
   - **An attachment type** renders as nothing. Decide whether
     \`src/lib/contextLedger.ts\` (\`IN_SCOPE\`, \`summariseContextAttachment\`)
     should take it.
   - **A \`system\` subtype** draws an orange "Unrecognized record" card. Add it
     to \`src/lib/jsonlClassifier.ts\` (\`SYSTEM_SUBTYPES\`) with a render, or
     baseline it with why in \`scripts/cli-review-diff.ts\`
     (\`UNDRAWN_SYSTEM_SUBTYPES\`). A \`task_\` one is dropped silently by
     \`src/lib/subagentEvents.ts\` (\`isTaskLifecycleMarker\`): check whether a
     panel should read it.
   - **A stream-json frame type** needs a kind in \`src/lib/messageKind.ts\`
     (\`classifyStandaloneKind\`), a consumer, or a baseline in
     \`scripts/cli-review-diff.ts\` (\`UNDRAWN_STREAM_TYPES\`).
   - **Anything newly drawn** also needs a Modern form if
     \`src/lib/modernGrouping.ts\` (\`buildModernItems\`) doesn't model it, or
     Modern shows a Compact card.
   - **A CLI → host request** is refused by
     \`daemon/services/agents/claude-cli-engine.ts\`, so nothing stalls, but it
     may be a capability the CLI now expects us to serve.
   - **A field only on the stdout frame** never reaches the renderer: main
     turns render from the JSONL
     (\`daemon/services/sessions/stream-forward.ts\` (\`JSONL_CARRIED_TYPES\`)).
     If the host must act on it, check the JSONL says the same thing.

6. **Map each entry and each real diff line to our surfaces.** Read the local
   code before saying something is or isn't affected. If an entry touches a
   surface missing here, handle it and add it.

   - **Transcript records**: \`src/lib/jsonlClassifier.ts\` (\`classifyJsonlLine\`),
     \`src/lib/cliSidechannelRecords.ts\` (\`CLI_SIDECHANNEL_RECORD_TYPES\`),
     \`src/types/jsonl.ts\`, \`src/lib/modernLines.ts\` (\`modernLineOf\`)
   - **Stream-json I/O and control protocol**:
     \`daemon/services/agents/claude-cli-engine.ts\` (\`writeUserMessage\`, \`--permission-prompt-tool\`, \`control_request\`),
     \`daemon/services/sessions/queries.ts\` (\`sendControlRequest\`, \`apply_flag_settings\`)
   - **Session lifecycle and turn state**: \`daemon/services/sessions/CLAUDE.md\`
   - **Remote Control**: \`daemon/services/sessions/remote-control.ts\`
   - **Permission rules**: "Permissions work" in \`CLAUDE.md\`, the official
     permissions docs, and \`daemon/services/sessions/permissions.ts\`
     (\`buildDefaultRule\`, \`withDefaultRuleSuggestion\`), which invents a rule
     when the CLI suggests none. A change in what it suggests shows only in the
     changelog.
   - **Hooks**: \`src/types/hooks.ts\` (\`HOOK_EVENTS\`), \`src/components/HooksEditor.tsx\`
   - **Usage popover**: \`daemon/services/usage-runner.ts\` sends the
     \`get_usage\` control request to a headless CLI;
     \`daemon/services/usage-runner/reply.ts\` reads \`rate_limits.limits[]\`
     (\`kind\`, \`percent\`, \`resets_at\`, \`scope\`, \`scope_key\`) and
     \`behaviors.day\`. The reply is undocumented: diff its fields, not the
     \`/usage\` screen.
   - **Models, effort, thinking, fast mode**: \`daemon/services/models.ts\` (\`initialize\`),
     \`src/lib/pricing.ts\` (\`SHIPPED_PRICING\`), \`src/lib/api.ts\` (\`startSession\`).
     A new model needs its own price row, from the official pricing page:
     patterns match by substring, so without one it is priced as an older model.
   - **Context size**: \`src/lib/contextPressure.ts\` (\`selectContextTokens\`),
     \`src/lib/contextLimit.ts\` (\`resolveContextLimit\`)
   - **Mods, plugins, MCP**: \`daemon/services/sessions/mods.ts\`,
     \`daemon/services/sessions/plugins.ts\`, \`daemon/services/mcp.ts\`. For a new
     built-in mod, see whether a stream-json session gets it and its \`ui_*\`
     frames draw.
   - **Subagent progress**: \`src/lib/subagentEvents.ts\` (\`progressSummary\`,
     \`handback_report\`) reads \`task_progress\` and the closing
     \`task_notification\`; \`daemon/services/cost/unlogged-spend.ts\` prices the
     summaries. Compare the notification's keys in the probe's raw frames.
   - **The Brain's MCP server**: \`daemon/brain-mcp.ts\`,
     \`daemon/services/brain/instructions.ts\`,
     \`daemon/services/brain/mcp-registration.ts\` (\`--mcp-config\`). How the CLI
     treats server \`instructions\` decides whether the Brain is used at all.
   - **Our own \`claude -p\` runs**: \`daemon/services/sessions/summary-query.ts\`,
     \`daemon/services/sessions/internal-spend.ts\`
   - **Where transcripts live**: \`daemon/services/project-paths.ts\`
     (\`encodeProjectId\`, \`isProjectDirName\`). A change strands history and spend.
   - **Locating and updating the CLI**: \`daemon/services/claude-binary.ts\`
   - **Slash commands and settings keys**: \`daemon/services/slash-commands.ts\`,
     \`daemon/services/commands-catalog.ts\`, \`daemon/services/claude.ts\`

   The changelog is terse: "Fixed a rendering issue" can be the entry that
   broke something we read. Where it only gestures, check the official docs (the
   \`version-aware-research\` skill), not memory.

7. **Record it, even when nothing changed.** This needs no go-ahead, but never
   bump without doing the work: the block is the evidence.
   - Set \`REVIEWED_CLI_VERSION\` to \`{installedVersion}\`.
   - Add a "Last review:" block above the others: findings, anything judged
     inert or noise that a later reviewer would otherwise re-derive, and the
     open items. For a clean pass, a few lines: "all checks clean", the probe's
     frame count and cost, and the open items. Don't restate each clean check.
   - Keep an open item only if it would fail silently: wrong spend, lost data,
     a feature quietly gone. Drop one that would show itself, or that the
     script reports every run.

8. **Report.** The review block holds the full evidence; the user wants the
   outcome and enough of the release to trust it. Plain words, and no account
   of how you worked. Use these parts in this order; leave out **Fixed** and
   **For you to do** when they are empty, never the others:
   - **One line**: is the current build broken, and does anything need doing?
   - **What changed in Claude Code**: one line per changelog entry that touches
     OmniFex or that the user would notice in a session: what it does, then what
     it means for OmniFex. Add anything the diff found that the changelog left
     out. Close with one line that counts the remaining entries and says what
     they were about and why they don't matter here. If the changelog says
     nothing specific, say that.
   - **Fixed**: one line per change you made: what was wrong for the user, and
     whether the tests pass. The version bump and review block don't count.
   - **For you to do**: one line per item, most important first, with your
     recommendation: a bug to approve a fix for, an opportunity worth taking, a
     check that could not run. Ask before implementing anything beyond a
     trivial fix.
   - **What I checked**: two or three lines: what the diff, the transcripts and
     the live probe showed, with the probe's cost, and anything they could not
     see this time. Results only, not every section of the script's output.
   - **Still watching**: each open item in one line: what could go wrong, and
     whether this pass saw it.

   A clean release is about ten lines, a busy one about twenty-five. End by
   telling the user to click "Mark \`{installedVersion}\` as checked" in the
   Updates popover; the bump doesn't clear the review warning there.
`;

export interface CliReviewRange { from: string; to: string }

/** Transcripts hold only the rendered text, so the opening lines above are what identify a review. */
export function parseCliReviewPrompt(text: string): CliReviewRange | null {
  const m = /^# Claude Code release review\s+Review every Claude Code release \*\*after `([^`]+)` up to and\s+including `([^`]+)`/.exec(text.trimStart());
  return m ? { from: m[1], to: m[2] } : null;
}

/** Split/join, not String.replace: a replacement string reads `$&` and `$1` as backreferences. */
export function renderCliReviewPrompt(reviewedVersion: string, installedVersion: string): string {
  return CLI_REVIEW_PROMPT
    .split(REVIEWED_VERSION_PLACEHOLDER)
    .join(reviewedVersion)
    .split(INSTALLED_VERSION_PLACEHOLDER)
    .join(installedVersion);
}
