<div align="center">
  <img src="icons/icon.png" alt="OmniFex Logo" width="120" height="120">

  <h1>OmniFex</h1>

  <p>
    <strong>A desktop GUI for Claude Code with first-class multi-account support.</strong>
  </p>
  <p>
    Route projects to specific accounts, run interactive Claude Code sessions in a rich chat
    or full terminal view, manage MCP servers, slash commands, hooks and permissions, and
    track token usage and rate limits — all without leaving the app. Then give Claude a
    persistent, searchable memory of everything you have already worked out.
  </p>
</div>

> [!NOTE]
> This project is not affiliated with, endorsed by, or sponsored by Anthropic. Claude is a trademark of Anthropic, PBC. This is an independent project that drives the Claude Code CLI you install yourself.
>
> OmniFex is a long-running fork of [opcode](https://github.com/getAsterisk/opcode) by Asterisk, licensed under AGPL-3.0. It has since been rewritten — a Node daemon and a native Swift app around a React renderer — and reshaped around multi-account workflows; little of the original Tauri/Rust codebase remains.

## Status

OmniFex is **macOS (Apple Silicon) only**. Builds are signed with a Developer ID and notarized by Apple, so they open normally — no Gatekeeper right-click dance.

The app drives the **Claude Code CLI** directly (`child_process` with structured streaming), so a working, authenticated Claude Code install is required. OmniFex bundles no model of its own.

## Features

### The Brain — persistent memory across sessions

A new Claude Code session starts knowing nothing about why your code is shaped the way it is, what you already tried, or what broke last time. Its built-in auto-memory helps, but is scoped to the repo you are currently sitting in. Your transcripts hold the rest of the answers, and in practice they are write-only — nobody reopens a `.jsonl` file.

The Brain is a per-account **memory vault** distilled from those transcripts.

- **Distilled, not archived.** Finished sessions, repo instruction files (`CLAUDE.md`, `AGENTS.md`), and Claude Code's own auto-memory are condensed into short Markdown notes — the decisions, the constraints, and the gotchas that cost real time — instead of being stored as raw transcripts. A session indexed again after you resume it replaces what it contributed instead of adding a reworded copy, while your own edits to a note are kept.
- **Queryable mid-session.** The vault is exposed to the CLI as an MCP server, so Claude searches it on its own initiative (`brain_search`, `brain_read`) and can save durable facts back (`brain_remember`). A `/recall` dialog and a Brain tab give you the same view by hand.
- **Cross-project by design.** One vault spans every project under an account, so a constraint learned in one repo surfaces while you are working in another — the thing per-repo memory structurally cannot do.
- **Plain Markdown you own.** Notes live in `~/OmniFex Brain/<account>/`, git-versioned, deliberately outside app storage so they open in Obsidian and back up normally — and deliberately outside `~/Documents` and `~/Desktop`, which iCloud Drive can evict to placeholder stubs. The search index is derived and disposable; delete it and it rebuilds.
- **Per-account isolation.** Each account gets its own vault, enforced by the MCP server's process environment rather than by a query filter — a work vault is not reachable from a personal session, by construction.
- **Auxiliary by contract.** Indexing is throttled, never touches a transcript that is still being written to, and never blocks the UI. A failed item never blocks the queue. Every model call it makes is recorded in an append-only cost ledger you can read in the app.
- **No note is auto-injected.** The Brain never stuffs its contents into your prompts — a note costs context only when something actually asks it a question. What every session does get is a few lines saying how many notes exist for the project you are in and when consulting them is worth it, because a memory nothing remembers to open is not a memory.

### Multi-account routing
- Bind projects to specific Claude accounts by folder: each account lists the folders whose projects it owns, with **longest-match-wins** resolution and explicit per-project pins. Settings → Accounts shows one card per account — who is signed in and until when, its folders, what its new sessions start with — and can sign it in or out there; a box below answers which account any path would use, and why.
- Auto-discover existing accounts on your machine and scan for new ones.
- Every session, agent, hook, MCP call, usage read, and CLAUDE.md edit runs under the resolved account's `CLAUDE_CONFIG_DIR`.
- An account-resolution explainer shows exactly why a given project maps to a given account.
- See who is signed in to an account, and sign it in or out, from its badge in the session header or its card in Settings, scoped to that account's config directory. Sign-in goes through Claude Code's own sign-in requests: the page opens in the browser you set for that account — Chrome for one, Safari for another; web links in that account's sessions open there too — and the dialog closes once you finish there, or you paste the code the page shows, which is how the iPad signs in. A session whose sign-in expired shows a red shield on that badge and restarts on its own once the account is signed in again. The date a stored sign-in ends is in the account's popover and in Settings → Accounts, and the account on the status bar is marked from ten days before it, so you can sign in again before sessions start failing.

### Interactive sessions
- A structured **rich chat** (streaming JSON) with tool-call widgets, backed by the real CLI. Two views, switchable per tab: Standard and Expanded. New sessions open in whichever you set as the default. Both show your prompts as bubbles and answers as plain prose, and sets the answer that ends a turn in a card of its own — or behind a thin bar down its left edge — closing on how long the turn took, how many steps it ran and what it cost. Everything that is not conversation — a recap, the instruction files a session loaded, a change of permission mode, effort or model, a slash command's output, an answered question, a message another Claude session sent this one — is one quiet line that opens onto its detail. What you do besides typing a prompt — run a command or a skill, switch model, effort or permission mode — is a line on your side, with a thin rule leading into it and a bar in its own color closing it, so your own actions stand out as you scroll. A record OmniFex does not recognise is an amber line rather than nothing. Standard leaves out the kinds of record you hide in settings, and shows a mode or a name the CLI merely re-states once, when it changes; Expanded shows every record the session holds, so none goes unaccounted for, and any record's time, text and raw JSON are a hover away, to read or copy, with the row you are over tinted so it is clear which one they belong to. Both fold each run of thinking and tool calls into one timeline, each step marked with an icon for what it did — a thought, a command, a read, an edit, a web search, a commit — in the icon and color you choose for that kind, and red when it failed. A step opens onto its result alone: a command's output, an edit's diff, the sources a search used, a skill's instructions. Sessions can use Claude Design, Claude Code's Artifact tools, where the account allows it: a design run folds into one step named for what was made, with a button that opens the page in the browser set for that account. Thoughts type out live as Claude has them, in both views.
- Live controls, changeable mid-session, read out on the session status bar: the **model and reasoning effort** (Auto, the model's own default, or low → max) as one control — where your organization locks effort or a settings file caps it, the readout names the level that actually runs and the levels Claude Code would override are greyed out with the reason, and the **permission mode** (default / acceptEdits / bypassPermissions / plan). bypassPermissions still stops for every check Claude Code refuses to skip, such as a recursive delete of the working directory, and puts each one in front of you rather than answering it, and Claude Code only switches into it mid-session if the session was launched in it — the picker offers to restart the session in bypassPermissions instead, and any model or mode switch Claude Code refuses rolls back with an error rather than leaving the picker showing a model or mode the session is not in; a mode Claude Code adjusts shows as the one it applied. Models are named by version — Opus 5.5, not Opus — because Claude Code publishes one entry per family and moves which model it resolves to underneath; the picker leads with the newest version of each family, and a **More models** panel holds the older ones — plus versions your account's list leaves out — for pinning a specific one. The list is Claude Code's own for that account, read again whenever Claude Code updates; **Refresh models** at the foot of the picker reads it now, for a model your account gained since.
- **Slash-command picker** (`/`) plus per-session command discovery. Commands are typed by where they come from — project, user, plugin, MCP, OmniFex itself, or Claude Code's built-ins — each with its own tab; yours list ahead of the built-ins until you type, when the closest name comes first. Every column sorts on a click. `/status` opens Claude Code's own status screen (version, login, model, MCP servers, settings sources), read from the running session.
- **Subagent tracking** — subagent runs are surfaced with their purpose, the brief they were given, their model (shown while they are still running), whether they run in the foreground or the background, and authoritative end-of-run stats (duration, tokens, tool count). While they run, each row also shows its context fill, what its tokens cost and a ticking clock, read from the agent's own transcript, with Claude Code's own one-line summary of what the agent is doing now, over a bar that sweeps until it finishes; the readout counts agents done out of dispatched, and the popover totals their cost. Background shells and Monitors are tracked alongside them; open one to watch the tail of its output while it runs. A run that a stop, or a restart of the app, cut short reads as stopped or abandoned rather than running forever.
- **Live tool progress** — a tool call that runs past thirty seconds shows a timer on its row until the result lands, and a subagent being retried after an API error says which attempt it is on. A call held up by auto mode's permission check says so on its row while it waits.
- **Status bar in the session header** — set into the header row beside the back and new-session buttons rather than sitting over the transcript, with the branch on a second bar beneath it: the session's name on a line of its own, with a pencil to rename it, and the account and its usage or cost at the far end of that line; the other readouts on the line below. A new session names itself from your first prompt, so the tab strip and the session list are readable without your doing anything; a Suggest button in the rename popover asks for a fresh name on demand, and anything you type yourself always wins. Renaming goes back through Claude Code's own rename channel, so the name is the session's real one and shows up wherever the session is listed. The account wears its color, and its usage — the 5-hour and 7-day windows, or the 7-day alone on an account with no 5-hour limit — or, on an account billed per token, the session's cost is a readout of its own beside it, labelled `usage` or `cost` to match. The readouts below close with the session's state and context size, each opening the same detail popover the old header cards did. Between them: the model and its reasoning effort as one control, and the permission mode, each opening its picker, the permission mode reading `checking` while a tool call waits on auto mode's permission check — the model shown is the one that actually answered, which is not always the one Claude Code's own list names; how long the current turn has run, how much it has thought since your last prompt, and the prompt-cache countdown, each holding the previous round's figure once the turn ends. The cache countdown re-anchors on every model call, so a permission prompt left waiting visibly runs the cache out. Subagents and background shells get a readout each, pulsing while any are running; click one for the list of runs, where a running shell or agent can be stopped and a foreground agent moved to the background. Beside them, whether this session is receiving anything: connectivity is global but delivery is per-session, so a live daemon connection that is sending this tab no events says so instead of looking like a quiet session. Click it for the daemon itself — its version against the app's, its address, clients, sessions and uptime — and to restart it.
- **Diffs render as diffs** — output from `git diff`, `git show` or a patch tool is laid out with line numbers down both sides and each changed line marked, matching the Edit and patch views rather than arriving as a wall of monospace.
- **Diagrams render as diagrams** — a Mermaid block in a reply is drawn rather than shown as code, in the app's own colors, with its source a click away. Colors a diagram picks for itself are kept as color-coding but redrawn in the app's accents, and bold or italic in a label renders as such. Expand one to a full-window viewer to pan and zoom, and click a box in a flowchart to light up what it connects to. Download it as SVG or PNG, or copy it, to hand to people who don't use OmniFex; exports are always drawn light on white so they sit cleanly in a document. Sessions are told OmniFex draws them, so Claude reaches for a diagram when a process or a system is easier shown than described.
- **Review the working tree beside the session** — a side-by-side diff of everything you have changed, in the session's own checkout or any of its worktrees, opened from that worktree's branch badge in a tab of its own, so switching between the diff and the session keeps your place in both. One tab per repo, named for the project with the repo beneath; it re-reads as files change and whenever you come back to it. Inside, a file tree on one side and the old and new file on the other — both splits resizable — each with its own line numbers and syntax highlighting. Unchanged stretches stay folded with a count of what is hidden and a control to open them, up to the whole file. The diff is against your last commit rather than the index, so work you have already staged is shown rather than reading as an unchanged file, and files git is not yet tracking appear as all-additions instead of being left out. Switch it to compare against a branch and it shows everything since your branch split off — committed and uncommitted alike — as one review, so work an agent has already committed is still there to read; with nothing uncommitted, that is the view it opens on.
- **Recaps** — a Recap button asks Claude where the session stands, using Claude Code's own `/recap`. If you step away after a turn finishes, OmniFex can run it for you once the session has been quiet for a delay you choose — waiting out any background work still running — so the tab tells you where things are when you come back.
- **Side chat** — ask about the session without derailing it, Claude Code's `/btw`. A panel beside the transcript takes questions, even while a turn is running, and answers them from the conversation so far, with no tools and nothing added to the session. Type `/btw <question>` in the composer to ask from there. The thread lasts until you close it or the session ends, and shows up on the iPad too.
- **Queued prompts** — send while a turn is running and the prompt waits its turn, labelled with the model it will run on, its pasted images shown as thumbnails you can open full size or drop. Click a queued prompt to edit it; the queue holds while the next one in line is open, so the old text never goes out. Stopping a turn holds the queue rather than clearing it: resume it, or send any one prompt now.
- **See what shaped the session** — a panel listing the instruction files, nested memory, MCP servers, agents, skills, deferred tools, claude.ai project documents, the notes a mod adds, which URLs WebFetch may open and, in auto mode, the rules its check enforces that Claude actually loaded, in arrival order, with what is still in effect marked. It reads Claude Code's own record of what it loaded rather than searching the disk for files named `CLAUDE.md`, so nothing a filename search would miss is left out. The same panel lists the session's live MCP servers — each with a menu to sign in, sign in again, reconnect, or enable and disable it, as Claude Code's terminal `/mcp` screen does; sign-in opens in the account's browser, and from the iPad finishes by pasting the address the browser ends on — and its plugins, and leads with its **mods** — the plugins that run code inside Claude Code itself — each tagged with what it can do (approve or block tool calls, rewrite prompts, run processes, reach the network, call models, write files), read from Claude Code's own `plugin validate`, along with its current status line. A mod that approves tool calls can do so before OmniFex's permission prompt is asked, so this is where to see one. Lines a mod writes or flashes up appear in the transcript under its name, and a notification a mod raises becomes a macOS notification under its name — booked with the notification centre if the mod asks for later, so it fires even with OmniFex closed, and off with one switch in Settings; the context popover sums up what is loaded and opens the panel.
- `@` in the prompt box completes the project's files, and `@agent-` the session's subagents, plugin ones included.
- **Pages from a session** — Claude can open a local HTML file it made, such as a report or a chart, in a tab of its own that reloads as the file changes. The page is sealed off from OmniFex, your sessions and the internet, and the tab can show the file in Finder or open it in your browser.
- Image attachments, file drops (a file dragged onto the chat is @-mentioned where it lives, or copied when it has no path), lists pasted from a web page or document kept as Markdown lists, in-session find, permission prompts, MCP elicitation prompts (a form built from the server's questions, or a browser sign-in), per-tab context-usage / cost readouts, and a per-command summary of the files a Bash command changed.
- **Long sessions stay light** — a tab draws only its newest messages, and earlier ones load as you scroll up to them, without the view jumping; while you read back, new output never pulls the page out from under you. Find, scroll to top, and jumping to an older event bring in the whole history, so nothing is out of reach.
- Multi-tab layout. A chat tab's icon is tinted with the account the session runs under and carries that account's mark, so which account a tab is spending belongs to is readable without opening it. Under the project name sits the session's own name, so two tabs on one project are told apart by what you are doing in each — or, set to compact, tabs collapse to a single line and the session name moves to the hover tooltip. Tabs grow to fit their names up to a width you set, then truncate. A crowded strip scrolls; the tab you switch to scrolls fully into view, and the new-tab button stays put at the end rather than scrolling off. Per-tab status glyphs (session state, engine, rate-limit warnings) and an aggregate status popover, whose badge counts the sessions that need you and whose rows carry each tab's glyph. Closing a tab ends its session unless another window or device still has it open, so a tab with a turn in flight asks before it goes; quitting the app ends them all, and asks first when any turn is running, here or on the iPad. The popover lists every session the daemon is running, not only the ones with a tab open, and says where each is open: here, in the app, in a browser, or detached when nothing is looking at it. Any of them opens into a tab on click, so a session moves between the Mac and the iPad; a detached one can be closed from the list. Each row carries its session id.

### Remote — drive it from the iPad

- **A daemon owns the sessions, not the window.** OmniFex splits into a headless daemon on the Mac and thin clients. The daemon lives as long as the Mac app: quitting OmniFex stops it and its sessions, so a permission you grant OmniFex reaches them on the next launch, and the iPad can reach your sessions while the app is open.
- **The same UI in Safari.** The daemon serves the renderer over your tailnet, so an iPad gets the real app — chat sessions, prompts, permission cards, streaming output — not a remote-desktop view of one.
- **A Home Screen app with push.** Behind `tailscale serve` (HTTPS), it installs as a standalone app and the daemon pushes a notification when a turn wants your attention.
- **Upgrades take care of themselves.** A new app build replaces an older daemon on launch — at once when nothing is running, otherwise once the last turn finishes.
- Mac-only by nature and unavailable from the iPad: file dialogs, Finder reveal, and the updater.
- For HTTPS on the iPad, run `tailscale serve --bg --https=443 http://127.0.0.1:47700` and add the page to the Home Screen. The `daemon` readout on a session's status bar shows live status.
- **From a phone, through claude.ai.** A session's status bar has a `remote` switch that turns on Claude Code's Remote Control for it: the session appears in the Claude app and on claude.ai/code under its OmniFex title, where you can read it, prompt it, stop it and answer its permission prompts — whichever side answers first wins. A prompt sent that way is noted in the transcript, in words you can set in Settings. No tailnet needed. The choice is remembered per session and comes back after a restart at the same link, and an account can turn it on for every new session in Settings → Accounts. The popover's Send title puts the session's current title back on claude.ai, and a problem the CLI reports with Remote Control, such as a repo whose default branch it cannot tell, opens as a dialog on that session's tab. It needs a claude.ai sign-in whose plan and organization allow Remote Control; a refusal says why on the switch.
- **Cloud sessions, picked up here.** The Projects page's Cloud sessions view lists the sessions you started on claude.ai or your phone that never ran on this Mac, for every account. Pick up here copies one into its local checkout, on its branch, and opens it as a normal session; a line in the transcript marks where the cloud part ended. The two do not sync, and the original can be archived on claude.ai as part of the pickup. It warns when the session's branch is not on the remote, because code changes that exist only in the cloud stay there. A folder with uncommitted changes is refused, and a session that isn't listed can be found by its link.

### Context tracking & compaction

- **Live context gauge** per tab, measured against the session's *real* window: the size the running CLI reports. Before that figure arrives, as on a resumed session, it uses the window recorded for each model (taken from Claude Code's own model list and editable in Settings › Pricing) rather than guessing from the model name. Where Claude Code compacts within a smaller window than the model can hold, the popover says so — the window against the model's full size, what set it, and where compaction will happen, marked on the bar with the capped remainder striped beyond it.
- **Context-pressure banner** with a budget you set: either a percentage of the window or an absolute token count. It escalates in two steps — amber at 80% of your budget, red at 100% — and applies live, so you can retune it mid-session. The status bar's context size, and its usage windows, pulse once they turn red.
- **Context timeline rail** (opt-in) plots context size down the transcript's left margin: a badge on each of Claude's replies, colored by how close you are to your budget, with the growth since the previous reply above it, and the line itself drawn only where you near it, answering the question the live gauges can't: *which message made this session expensive?* The session popover's Recent events answer it too, without the rail: each turn's context growth, one click from the prompt that caused it.
- **Post-compaction directive.** Compaction replaces earlier turns with a summary, and a model working from that summary will still answer confidently about exact line numbers and literal output — reconstructing specifics from the gist, which reads exactly like a memory. OmniFex sends a short directive on the near side of every compaction boundary telling the model its context just went lossy and to re-read a source before relying on any specific from it — only the ones it is about to use. It fires on auto-compaction and a hand-typed `/compact`, not just OmniFex's own banner. The text is editable in settings, and a switch there turns it off without losing your edits.

### Cost tracking

- **Durable cost history** in local SQLite. Rows survive the CLI's own transcript pruning, so a session's cost is still there after the JSONL that produced it is gone.
- **Backfill across every configured account**, including sessions run outside OmniFex entirely — monthly totals reconcile against what Anthropic's console reports rather than counting only what this app launched.
- **Spend the transcript never shows.** Claude Code keeps some calls out of the session file — side questions, session-title generation. OmniFex reads Claude Code's own running token totals for each session, prices what no transcript accounts for, and counts it under that session. The one call it cannot see is auto mode's permission classifier, which Claude Code records nowhere, so auto-mode sessions read a little low; the Costs view says so.
- A dedicated **Costs view**: preset ranges (this month, last 30/90 days, all time), grouped by day, week, or month, drilling into per-session rows.
- **Pricing overrides** for when published rates change or your account is priced differently. The same table records each model's context window, and a long-prompt tier where a model has one: a request whose prompt passes the threshold is priced at the higher rates in full, as Anthropic bills it. Settings › Pricing shows the built-in rates and yours in one table, dims what a row inherits from a shorter pattern, and overrides a built-in row in place.

### Multi-engine (Claude + Codex)
- **Claude Code** is fully wired: sessions, agents, MCP, hooks, slash commands, permissions, and usage.
- **OpenAI Codex** is partially wired today: you can create Codex-engine accounts and sign in (OAuth via `codex login`, or `OPENAI_API_KEY`), and browse on-disk Codex sessions. Full Codex session execution is still in progress.

### MCP server management
- Add, edit, remove, and test MCP servers (command- or URL-based) from the UI.
- Import server configs from Claude Desktop.
- Scope servers at the user, local, or project level, and view live per-session server status.

### Slash commands, hooks & permissions
- Create and manage custom **slash commands** (with `description` and `allowed-tools` frontmatter) at user, local, or project scope.
- View, edit, and validate Claude Code **hooks** across scopes, including whether a failing hook blocks the action or lets it through.
- Edit **permission rules** (allow/deny) at user, local, or project scope; new rules are pushed live to the active session.
- **Auto-accept edits stays within what Claude Code accepts.** Edits in the project go through silently. A write outside the working directories, one that leads through a symlink to outside them, or one Claude Code says a person must answer, shows a permission card. The card's grant covers the whole folder, so you are asked once per folder, not per file. Where auto mode's safety check could not run on a call, the card says so and offers to allow that call only, and a reason a hook gave for asking is shown on the card.
- **Several agents asking at once are answered one at a time.** A card from a subagent names it by the task it was given, and says how many more requests are waiting behind it; each one comes up as the one before it is answered.
- **Auto mode's refusals come with a way forward.** In auto mode Claude Code's safety check blocks some actions on its own, without ever asking. OmniFex shows each block as a card naming what was stopped and why. From the card you can approve it and retry, save an allow rule so it doesn't happen again, or switch the session to asking you instead. When the safety check itself was down, the card says that, and offers a plain retry.
- See what the **running session** actually has in force, including rules no settings file can show you — supplied by a plugin, set for this session only, or managed centrally — plus any rule a file lists that the session is ignoring.

### Usage analytics
- Aggregate token usage and estimated cost across every configured account.
- Break down by model, project, and date range, with per-account comparison.

### Rate limits
- Ask the CLI for its usage data to capture each limit's **utilization %** and reset time, whatever limits the plan has.
- Store rate-limit snapshots per account — a window the API stops reporting, like the 5-hour limit Max no longer has, is dropped rather than left showing its last reading — and fire **threshold notifications** (with configurable percentages and sounds) as you approach a limit.

### CLAUDE.md, summaries & editable prompts
- Inline editor with live preview for CLAUDE.md files.
- Session rows are headed by the session's name — the one Claude Code gave it, or the one you gave it — with a **cached summary** generated by a model call sitting underneath it. Summaries are written when a session closes and caught up in the background for sessions left idle, and can be refreshed on demand. A session with neither a name nor a summary says **No name** instead of showing its opening prompt, so the gap is visible.
- **CLI drift review.** OmniFex tracks which Claude Code version it has been reviewed against. A newly published Claude Code release raises a macOS notification once, and the Updates button's border and its download icon turn amber. Once you update Claude Code the download icon turns green, and the border stays amber until an OmniFex build reviewed against that version is ready. While the CLI you have installed is past that watermark, the popover says so and can launch a changelog-review session — the wrapper tells you when the thing it wraps has changed underneath it. Once you have read a review, mark that release as checked right there; no rebuild needed, and the popover keeps showing when a checked release has not yet shipped in a build. New OmniFex releases download on their own: the upgrade icon is amber when one is out and green once it is downloaded. The border turns green when that download is ready to install and Claude Code needs nothing.
- Every prompt OmniFex sends on your behalf — session summary, post-compaction directive, CLI drift review — ships as a documented default with an **override you can edit in settings**, no rebuild required.

### Git awareness
- A git bar in every session lays out the repos the project watches as a table — a row per repo, a column for its main checkout and one for each **git worktree**, every one with its branch in its color and its uncommitted changes counted by kind — edited, added, deleted and untracked, each in its own color. A project folder that holds several repos lists the ones it found, and you pick which to watch, once, for every session of that project. A repo outside the project folder can be added too, such as the config folder of the tool you're working on, so its changes show beside the project's. Each repo can carry a short **alias** to show in place of its folder name, and its **branch colors** — set in the repo's settings or straight from a branch's popover in the bar; both belong to the repo, so they match wherever it is opened.
- A lightweight watcher refreshes the branch badge as your working tree changes — one reader per repository however many tabs are open on it, and none at all while the tab is off screen, the window hidden or closed, or the screen locked.

### Appearance & the rest
- Deep theming: per-message-kind colors and icons, and whether Standard shows each kind (set for a whole group or one kind, with a Live-only group for events that are never saved with the session), a preview of a session with every kind of record in either view, card border strength and corner radius, the chat's text typeface, size and weight, and the chat's own look — a live sample, its timeline's icon and color for each kind of step, an icon and color for any slash command, whether that timeline stays open and shows thoughts, its font and answer size, the color, saturation, brightness and drop shadow of your prompt and of the closing answer's card — either can be switched off to let the page show through, and either can be a bar instead of a card — the answer's on its left, your prompt's on its right — and the color of a failed step — with JSON export/import.
- **Lima VM viewer**: list and start/stop Lima VMs and their Docker containers. Each running VM shows the memory it holds on the Mac against what its programs actually use inside it (the rest is file cache the Mac still backs), plus its CPU; the Lima button's badge counts VMs holding too much memory, running out of their own, or staying busy. Each container shows its memory, file cache and CPU, its published ports one per row, host port first, and opens onto what is inside it: the image's description and source, the OS, when it was built, what it starts, and its running processes grouped by name — with the reason when a piece cannot be read. A VM started here belongs to OmniFex: quitting, installing an update or restarting the daemon asks whether to stop it or leave it running. Left running, macOS keeps showing OmniFex as "Running in Background" in the Dock until the VM stops.
- HTTP/HTTPS **proxy** settings, OS **notifications** (sound preview included) that name the project and the session and say what the turn did — its answer's first sentence, a compaction and its size, the slash command it ran, or why it failed — and an in-app **auto-updater** that pulls new builds from GitHub Releases.

## Install

### Download (recommended)

Grab the latest macOS arm64 build from the [Releases page](https://github.com/greychrist/omnifex/releases/latest):

- `OmniFex-<version>-arm64.dmg` — drag-install to `/Applications`.
- `OmniFex-darwin-arm64-<version>.zip` — used by the in-app auto-updater.

The build is signed with a Developer ID and notarized, so it opens on first launch without a Gatekeeper prompt.

Once installed, OmniFex checks `releases/latest` on launch, hourly after that, and whenever you open the Updates popover or hit its refresh button, downloads a new version in the background — replacing one it already downloaded if a newer release has come out since, so you always install the newest — and installs it in place when you click Install in the Updates popover — waiting for running sessions to finish first, unless you tell it not to.

### Prerequisites

- **Claude Code CLI** installed and authenticated. See [Anthropic's setup guide](https://docs.anthropic.com/en/docs/claude-code).
- Apple Silicon Mac running macOS 27 or later.
- *(Optional)* the **Codex CLI** and **Lima** on your `PATH` if you want the Codex-account and VM-viewer features.

## Build from source

```bash
git clone https://github.com/greychrist/omnifex.git
cd omnifex
nvm use              # Node 26 — see .nvmrc
npm install
npm start            # dev app: Swift debug build + Vite dev server + dev daemon
```

Building needs Node 26 and Xcode with Swift 6.4 or newer.

For a production build:

```bash
npm run package      # out/OmniFex-darwin-arm64/OmniFex.app, signed
npm run make         # plus the .dmg and .zip in out/make/
```

Other useful scripts:

```bash
npm run check              # tsc --noEmit across renderer and daemon
npm test                   # vitest one-shot
npm run test:swift         # the Swift app's tests
npm run test:coverage
```

## Tech stack

- **App**: Swift (AppKit + WKWebView), macOS 27+
- **Renderer**: React 19 + TypeScript + Vite 6 + Tailwind v4 + Radix / shadcn, served by the daemon
- **Daemon**: TypeScript on a bundled Node 26 (`omnifexd`), owning every session and service, speaking a versioned WebSocket protocol to the Mac app and to a browser client
- **Persistence**: `better-sqlite3`
- **Terminal**: `node-pty` + `@xterm/xterm` (one-shot terminals such as Codex sign-in)
- **Claude/Codex integration**: drives the CLI binaries directly over `child_process` streaming JSON

## Project structure

```
omnifex/
├── macos/                 # The Mac app (Swift): window, menus, native channels
├── daemon/              # The daemon (the directory kept its Electron-era name)
│   ├── ipc/               # The channel → handler map + the channel list
│   ├── remote/            # Composition root, protocol server, launcher, push
│   ├── omnifex-server.ts  # Daemon entry point (the `omnifexd` process)
│   ├── services/          # Business logic
│   │   ├── accounts.ts    #   multi-account resolution & path rules
│   │   ├── sessions/      #   session lifecycle, permissions, subagents
│   │   ├── agents/        #   Claude & Codex engine layer
│   │   ├── auth/          #   Codex auth
│   │   ├── usage*.ts      #   usage aggregation + CLI usage reads
│   │   ├── cost/          #   durable cost history, session cost, pricing
│   │   ├── rate-limits.ts #   rate-limit snapshots & notifications
│   │   ├── mcp.ts         #   MCP management
│   │   ├── brain/         #   the memory vault: sources, distill, merge, index
│   │   └── …              #   slash commands, hooks, lima, git, updater, …
│   └── __tests__/         # Vitest suites for the daemon and packaging
├── packaging/             # App bundle layout, bundled Node, signing helpers
├── src/                   # Renderer (React)
│   ├── components/        # UI (sessions, accounts, MCP, usage, settings, …)
│   ├── contexts/          # Theme, tabs, accounts, message rendering
│   ├── stores/            # Zustand stores
│   ├── protocol/          # Wire types shared by daemon and clients
│   └── lib/               # Typed API surface (api.ts), IPC adapter,
│                          #   and lib/remote/ — the WebSocket bridge
├── web/                   # Browser-client shell (manifest, service worker)
├── icons/                 # App icon assets
└── assets/                # Source design files (PSDs, audio)
```

## Security and privacy

- All persistence is local (SQLite + your existing Claude/Codex config dirs). No telemetry, no analytics, no remote logging.
- Remote access is opt-out, not opt-in: the daemon listens on your Tailscale address when one is up and on loopback otherwise, never on `0.0.0.0` unless you write that into `~/.omnifex/server.json` yourself. It has no login — reaching the address *is* the authentication — so the tailnet is the boundary. The channels a remote client may reach are allow-listed server-side; dialogs, the updater and raw SQL are refused there regardless of what the client asks for.
- OmniFex talks to model providers only through the CLI binaries you install and authenticate; it sends nothing to Anthropic or OpenAI itself.
- Per-session permission gating for tool use, mirroring Claude Code's native permission model.
- Brain vaults are plain files on your disk, one per account, and never leave it. Distilling a session is a call to the CLI under that account's own credentials; what each call costs is recorded in the Cost Report and its transcript then deleted, so OmniFex's own runs never accumulate on disk or show up as a project, and the vault a session can reach is fixed by the process it was launched with.

## License

AGPL-3.0 — see [LICENSE](LICENSE).

OmniFex is published by GreyChrist.

## Acknowledgments

- Originally forked from [opcode](https://github.com/getAsterisk/opcode) by [Asterisk](https://asterisk.so/).
- Built on [Node.js](https://nodejs.org/), WebKit and [Claude Code](https://docs.anthropic.com/en/docs/claude-code).
- [Claude](https://claude.ai) by Anthropic.
