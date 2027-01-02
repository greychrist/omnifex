# CLAUDE.md

`AGENTS.md` is a symlink to this file. Keep it a symlink: a hand-kept copy drifted
once and still described the app under its old name.

OmniFex is a native macOS app for Claude Code: a Swift (AppKit + WKWebView) window
around a React renderer, talking to a Node daemon. Internal identifiers
(`greychrist.db`, `greychrist-file://`, localStorage keys) keep the pre-rename
name on purpose, to avoid migrating stored data. References to Tauri, Rust,
`src-tauri/`, `cargo`, `just`, `nix-shell` or Electron are leftovers. The
`@anthropic-ai/claude-agent-sdk-*` names in `daemon/services/claude-binary.ts`
are intentional: they are npm packages the binary resolver searches for.

Work on branches in the main checkout (`~/Repos/personal/omnifex`), never in a git
worktree, even when a skill asks for one.

## How to work here

- Write the failing test first, then implement. Daemon and IPC tests go in
  `daemon/__tests__/`; use `createDatabase(':memory:')` for DB-backed services.
- Add a comment only when it states a constraint the code cannot show and that a
  future change would otherwise break. Never narrate what code does, its history
  or what it replaced: stale comments steer Claude into wrong choices.
- When a change makes a branch, helper or shape-check unreachable, delete it in
  the same change. Keep compatibility code only while an external boundary still
  sends the old shape.
- Mark a closing todo (`Report`, `Verify`, …) completed before writing the final
  summary: the session ends with that summary, and a status flipped after it is
  never saved, so OmniFex shows a phantom in-flight item.
- While working, run only the tests next to what you changed. Run the full suite
  once at the end, and don't repeat a run that passed with nothing edited since.
  Check as much as you need for a bug that is hard to reproduce, or for account,
  session-lifecycle or migration work.
- For a change to anything drawn, look at it with `/ui-check` before calling it done.
- Report the commands you ran and whether they passed. Commit only when Greg asks.
- Do not install tools, plugins or MCP servers during ordinary repo work.
- If the Claude CLI already does something through a flag or output mode, drive
  that interface rather than reimplementing it.

## Commands

- `npm test` (Vitest), `npm run test:swift`, `npm run check` (TypeScript, renderer
  and daemon), `npm run lint` (fails on errors only), `npm run build`.
- The full gate is `/verify` (`.claude/skills/verify/scripts/verify.sh`;
  `--quick` for check + lint + test + Swift).
- `npm run package` builds a signed `out/OmniFex-darwin-arm64/OmniFex.app`;
  `npm run make` adds the zip and DMG (`OMNIFEX_NOTARIZE=1` to notarize).
- Never run `npm start` to demo something to Greg; he runs his own dev window,
  and it hot-reloads your edits.
- Toolchain: Node 26 (one major everywhere, see below), Xcode with Swift 6.4+, npm
  with `package-lock.json` as the source of truth.

## Tests and coverage

- Coverage target is 80% lines repo-wide, reported but not gated: hard thresholds
  used to fail release builds on diffs that barely moved the number.
- Changed lines are gated: `npm run coverage:diff` fails under 80% of lines
  changed since the merge-base with `main`. Only Greg waives it, explicitly and per
  change (`OMNIFEX_COVERAGE_DISPENSATION=1`, uncovered lines named).
- Before calling coverage low, run `npm run coverage:areas`: it ranks files by
  uncovered lines, which the summary percentage hides.
- Do not pad coverage on `src/lib/api.ts` (one-line IPC wrappers, already held by
  `ipc-channel-contract.test.ts` and the type check) or the presentational tool
  widgets in `src/components/claude/tools/`.
- If verification cannot run, say exactly why.

## Performance

- Judge animation and drag smoothness in a packaged build. The dev renderer runs
  under `React.StrictMode`, which roughly doubles render cost. It exaggerates real
  problems rather than inventing them: the tab-drag flash was once dismissed as
  dev-only and was really an unmemoised render storm present in both.
- Measure renderer performance, don't reason about it: `__omnifexProfile.on()` in
  the Web Inspector console (works in packaged builds), reload, then interact
  (`src/lib/renderProfiler.ts`). Every open tab is mounted and the transcript is
  unvirtualised, so check first whether one click re-rendered every session.

## Permissions work

Before touching Claude Code permission rules, path-rule formatting or the
permissions UI, read https://code.claude.com/docs/en/permissions. These gotchas
caused every permissions regression so far:

- Only `Edit(path)` and `Read(path)` rules match files. `Write(path)`,
  `NotebookEdit(path)` and `Glob(path)` load but never match; build `Edit(...)`.
- Path prefixes: `//path` is absolute, `~/path` is home, `/path` is relative to the
  settings source (the project root for project settings), bare `path` is relative
  to cwd. `/Users/...` is not absolute.
- The specifier is a glob: escape a literal `*`, `?`, `[` as `[*]`, `[?]`, `[[]`
  (`src/lib/rulePaths.ts`). Parentheses inside it are literal; the rule ends at
  its final `)`.
- In `Bash(cmd *)` the space is a word boundary and shell operators split
  commands, so `Bash(a *)` never covers `a && b`. Put `*` after the subcommand,
  never before it (`Bash(git * main)` also approves injected options).

Session lifecycle (status axes, the in-flight predicate, the permission decider) is
defined in `daemon/services/sessions/CLAUDE.md`; read it before changing any of it.
The turn is never inferred from the transcript.

## The daemon and its clients

One daemon owns every CLI session and service; the Mac app and the iPad's Safari
Home Screen app are clients over a versioned WebSocket protocol. Read
`macos/README.md` and `daemon/remote/CLAUDE.md` before changing either side.

- There is one mode: the daemon. A daemon that is down shows the connection banner
  and Retry, never a fallback code path.
- `daemon/remote/daemon.ts` is the only composition root. It passes its services
  `satisfies Required<Services>`, so a forgotten adapter is a compile error.
- Node is 26 everywhere: the bundled `omnifexd`, the system node for tests and
  `npm start`, and the ABI `better-sqlite3` and `node-pty` are built for.
  `packaging/node-runtime.ts` pins the bundled version; bumping it and releasing is
  how a Node security fix ships.
- Never set `process.title`: macOS registers the headless process with
  LaunchServices as a launching app and the Dock icon bounces forever. The process
  is called `omnifexd` because that is the bundled binary's file name.
- The daemon lives and dies with the app (spawned into its process group, stopped
  on quit, `idle-watch.ts` as the backstop). There is no LaunchAgent: a daemon that
  outlived the app kept the macOS permissions it started with, so new grants never
  reached sessions.
- Session events are memory-only (a 5,000-event ring). A reconnect the ring cannot
  serve, or one across a daemon restart, gets `resync` and the tab reloads from the
  CLI's JSONL. The CLI transcript is the history; never add an events file back.
  State transitions are not logged: two rows per turn drowned every other log line.
- The protocol's `sessionId` is the sessions service's `tabId`.
- The Mac app loads its page from loopback, never the tailnet address. WebKit runs
  plain http on a non-loopback address without JIT (~5× slower) and without a
  secure context. A tailnet daemon also listens on `127.0.0.1` and `ensure` hands
  the app that URL.
- The native bridge answers only the main frame on the app's origin
  (`NavigationPolicy.allowsBridge`): the page shows arbitrary sites in iframes, and
  the bridge reaches the updater's download and install.
- The rpc allow-list is subtractive (`daemon/remote/rpc-allowlist.ts`): a new
  channel is network-reachable by default. Deny it there if it should not be.
- Native means it needs the machine the window is on (display, Finder, dock,
  notifications, the bundle). Anything that can run headless belongs in the daemon,
  where the iPad reaches it too. `NATIVE_INVOKE_CHANNELS` is pure data read by the
  daemon's deny list, the client's router and the Swift router. The steps for a new
  channel are in `src/CLAUDE.md`.
- The daemon serves a few HTTP routes and the web client; it is not a REST API.
  New features go on the WebSocket protocol or an allow-listed `rpc.invoke`.
- Handler adapters accept camelCase and snake_case params
  (`data.configDir ?? data.config_dir`). Strip `undefined` optional params before
  crossing IPC.
- A dev build is a temporary guest. `ensure --dev` runs it on `~/.omnifex-dev`,
  port 47701 (`daemon/remote/dev-instance.ts`). Dev and the app once shared one
  daemon, and `npm start` killed every live session. The database is still shared,
  so the dev daemon closes the periodic-work and Brain-drain gates: two sweepers on
  one `brain_spend` pay twice. The DB runs WAL with `busy_timeout=5000` for the
  same reason.
- Smoke-test a packaged build on throwaway state (`OMNIFEX_STATE_DIR`,
  `OMNIFEX_USER_DATA_DIR`, `OMNIFEX_PORT`); `OMNIFEX_SMOKE_DIR` makes the app write
  a PNG of each window.
- New periodic work goes in `daemon/periodic-work.ts`, not the composition root.
- Codex is partial on purpose: it reads a single `~/.codex`, not a per-account
  `CODEX_HOME`.

## Shown pages (`show_page`)

A session can open a local `.html` file in a tab. Every page is hostile: it may
hold text from someone else's email. Design:
`docs/superpowers/specs/2027-01-01-show-page-design.md`.

- Never add `allow-same-origin`, drop `frame-src 'none'` from `index.html`, or
  listen for `message` events from the frame.
- No CSP covers WebRTC or `<link rel=preconnect>`. `PageContainment.swift` blocks
  both on the Mac; a browser client cannot, so page scripts are off there.
- Only a session's MCP server registers a file, over the Unix socket. Never add a
  channel that takes a path.
- After changing `pageFrame.ts` or `attacks.ts`, update the Swift fixture with
  `npx vitest run src/lib/pages -u`, then run `npm run test:swift`.
- iPad check: `node scripts/page-attack.mjs /absolute/new-file.html`.

## Multi-account rules

`AccountsService.resolve()` uses this order:

1. Explicit project override
2. Longest matching path rule
3. Unambiguous on-disk ownership: the project's `projects/<encoded>` directory
   exists under exactly one account's config dir (Claude only)
4. `null`

- Never add a silent default-account fallback.
- Step 3 is evidence, not a default. Two accounts holding the folder is real
  ambiguity: return `null` and let the picker ask. It never invents `~/.claude` or
  picks the first account, and steps 1–2 always win.
- Why step 3 exists: `listProjects` attributes projects by where it found them, so
  ignoring that showed a project as Work's while opening it threw
  `NO_ACCOUNT_FOR_PROJECT`. Brain sources follow the same principle.
- Codex has no per-account `projects/<encoded>` layout, so step 3 skips it.
- Normalize path rules before matching, and use `isPathInside()`-style checks so
  sibling paths don't match.
- Session and agent launches pass `CLAUDE_CONFIG_DIR` from the resolved account.
- Not every Claude config path is account-scoped yet. When touching settings,
  hooks, MCP, slash commands or usage, verify the account-aware path end to end.

## The Brain

A per-account memory vault: Markdown notes distilled from past sessions, repo
artifacts and explicit captures, searched over SQLite FTS5 (`daemon/services/brain/`).

- The vault is `~/OmniFex Brain/<account>/`, outside userData so it opens in
  Obsidian and backs up normally. It must never live under a file provider:
  iCloud (Desktop & Documents), Dropbox, OneDrive and Drive evict files to
  `SF_DATALESS` stubs at ~0.6 s per read, which turned one `git add -A` into
  minutes of silent hang. `offloaded.ts` probes for it; a null count means "not
  determined", never "none".
- Note content lives only in the vault. `greychrist.db` holds pointers and status
  (`brain_sources`, `brain_queue`) and the append-only `brain_spend` ledger.
- Nothing injects note content into a session. The only thing driving use is the
  MCP server's `instructions` string (`brain/instructions.ts`), built at spawn from
  `process.cwd()`. Invocation, not ranking, has been the binding constraint. It
  replaced a `SessionStart` hook; read the module header before bringing one back.
- One vault per account, isolated by process environment: the MCP server reads the
  single `OMNIFEX_VAULT` path it was given. Never add a "which vault?" parameter.
- The account that owns a source (from its location, `getAccountByConfigDir`)
  indexes it and receives the note, never `resolve()`. An unresolved item is
  `blocked` and surfaced, never defaulted.
- Spawn the MCP server with `process.execPath`, never `node` from PATH:
  `better-sqlite3` is built for Node 26 only.
- The Brain is auxiliary: it may never break a session, block the UI or use rate
  limit needed for real work, and a failed item never blocks the queue.
- `merge.ts` stays pure and idempotent: indexing the same session twice produces a
  byte-identical note.
- Money is recorded in `brain_spend`, never inferred. `brain_sources.cost_usd` is
  overwritten on re-index. The ledger is an audit record; the Cost Report reads
  only `session_cost_daily`, so nothing counts twice.
- OmniFex's own `claude -p` transcripts (summaries, Brain index and curation) are
  never kept, only their spend. They run in `<tmpdir>/omnifex-summary-scratch`;
  the runner prices each into `session_cost_daily` and deletes it, and
  `settleStrandedScratch` catches strays. A transcript whose spend fails to record
  is kept. Encode the scratch dir's realpath: macOS's tmpdir is a `/var` symlink,
  and the unresolved path stranded every transcript from June to October 2026
  (`daemon/services/sessions/internal-spend.ts`).

## Skills

Repo skills live in `.claude/skills/`. Deterministic steps go in each skill's
`scripts/`, run as `bash ${CLAUDE_SKILL_DIR}/scripts/<x>.sh`; `SKILL.md` covers
only the judgment calls.
