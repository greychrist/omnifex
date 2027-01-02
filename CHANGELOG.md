# Changelog

All notable changes to OmniFex (formerly GreyChrist) are documented in this file. The app was renamed from GreyChrist → OmniFex in v0.4.2; "GreyChrist" remains the LLC/company name. Earlier entries refer to the app under its prior name.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.5.123] — 2027-01-02

### Changed

- Slash commands in the chat are easier to pick out. Each one sits on a pale wash
  of its own color, with its icon in a solid block at the right edge. The line
  leading in to the name stays.
- The Commands list in Settings uses the same look. Each command's icon and color
  are now behind one button, and the reset arrow only shows on commands you have
  changed.

## [0.5.122] — 2027-01-02

### Added

- Two screenshot buttons beside the chat input, for when a remote desktop app doesn't pass the macOS shortcuts through. One copies a selection to the clipboard, like ⌃⇧⌘4. The other saves it and shows the thumbnail you click to mark it up, like ⇧⌘4. macOS asks for Screen Recording permission the first time.

### Changed

- The daemon listens on this Mac only. It used to answer on your Tailscale address as well, with no login. The `host` setting in `~/.omnifex/server.json` is gone, and a value left there is ignored.

### Fixed

- Security: a website open in a browser on this Mac could connect to the daemon, run commands through it and read your project list. The daemon now refuses every page but OmniFex's own.
- The tab strip's right arrow goes away as soon as you reach the last tab. It could take a second click, or stay up after you switched to the last tab.
- Typing `/` or `@` in a prompt and then deleting it closes the list, so Enter sends your message again instead of doing nothing.

### Removed

- The iPad and browser client: the Home Screen app, push notifications, and the touch layout. To follow a session from another device, turn on Remote Control in the session's status bar.

## [0.5.121] — 2027-01-02

### Added

- A session can show you a local HTML file in a tab of its own, through a new `show_page` tool. The tab reloads when the file changes and keeps your place, comes back after a restart, and keeps the last good version if the file goes missing. Only the first showing takes you to the tab; later changes put a dot on it.
- Each page tab shows where the file lives, with buttons to copy its path, refresh, go to the session that opened it, show it in Finder, or open it in your browser.
- Pages are sealed off: a page can't reach OmniFex, your sessions or the internet. On an iPad or in a browser, its scripts don't run at all.
- Slash commands can have their own icon and color in the chat. Settings → Chat appearance → Commands lists the ones with a built-in icon, and you can add any other by name. `/model` and `/effort` keep the color of the model or level you chose.
- Nine more icons to choose from, including a heartbeat, a gauge, a laptop and a hard drive.

## [0.5.120] — 2026-12-31

### Fixed

- The context line in the left gutter now drops at the "Compacted conversation" divider. It used to stay at the old size, often still red, until Claude's next reply.

## [0.5.119] — 2026-12-30

### Changed

- A compacted conversation is now drawn as a centered divider between two rules, the same look as "Picked up from the cloud". Clicking it still opens the summary.
- Both dividers have more room above and below.
- The colored bar that closes your commands is softer, matching the line that leads into it.

## [0.5.118] — 2026-12-30

### Changed

- The bar that closes your command, model, effort and permission rows is thinner, matching the line that leads into it.

### Fixed

- Closing a dialog no longer freezes the window for a second or more when another app is using macOS accessibility, as dictation tools and window managers do. The freeze grew with the number and length of the sessions you had open. Menus and selects had the same cause and are fixed too.
- Switching models from the picker no longer shows the switch twice in the chat once you send your next message.

## [0.5.117] — 2026-12-30

### Changed

- Your slash commands, skills, and model, effort and permission switches are easier to spot in the chat. A thin line fades in from the left and leads to the command, and a bar closes the row on the right, both in the command's own color. A long command's bar runs down beside its full text when you open it.
- The line and bar now mark something you did, in place of the border around the icon. Claude's own lines have neither.

## [0.5.116] — 2026-12-29

### Fixed

- Closing a dialog, such as a pasted image's full-size preview, no longer leaves the dark backdrop on screen while a closing animation runs. The delay grew with the number of open sessions.
- A tall image in the full-size preview now shrinks to fit the window instead of running off the bottom.

## [0.5.115] — 2026-12-28

### Added

- **Cloud sessions, picked up here.** Projects has a Cloud sessions view that lists the sessions you started on claude.ai or your phone, for every Claude account. Pick up here copies one into its local checkout and opens it as a normal session. A session with no repository asks which folder to use, and one that isn't listed can be found by its link.
- A pickup can archive the original on claude.ai, so one entry is left instead of two. The box starts off while Claude is still working, or when the session's branch isn't known to be on the remote.
- The pickup dialog warns when the session's branch isn't on the remote, and a line in the transcript marks where the cloud part ended and says if the branch did not come across.

### Fixed

- A project whose folder was moved, and whose Claude history was moved with it, showed as "Folder missing" under its old path. It now shows at its new path.
- Deleting a project whose Claude history folder is a link failed with an error, and could have reached the history of the project behind the link. Only the link is removed now.

## [0.5.114] — 2026-12-27

### Changed

- Slash commands and skills in the chat are one line on your side instead of a blue bubble: an icon in a border, the command in plain words, and its arguments. Long arguments show their first line and open on a click. Copy still gives you the exact command.
- Model, effort and permission switches sit on your side too, with the new value in its own color.
- The Claude Code release review that OmniFex starts is one line naming the versions, which opens onto the full prompt. Past reviews are drawn the same way.
- A bordered icon now always marks something you did. Claude's thoughts and tool steps no longer have one; a failed step is still red.
- The icon on your prompts sits in a rounded square instead of a circle.

### Fixed

- The slash command picker puts the closest name first. Typing `/comp` picks `/compact`, where it used to list commands that only mentioned the word in their description. Among names that match equally well, the shortest wins.

## [0.5.113] — 2026-12-25

### Changed

- "View changes" opens the diff viewer in a tab of its own instead of over the session. The tab keeps your selected file, scroll position and base branch while you are in the session, and comes back with your other tabs on relaunch. Each repo or worktree gets one tab; clicking "View changes" again returns to it.
- A diff tab is named like a session tab: the project and "(diff)" on top, the repo beneath, with the status bar's repos icon. Its repo name is never cut to the tab width setting.
- The diff re-reads whenever you switch back to its tab, so a further edit to an already-changed file shows up. A diff tab in the background does no work.
- An unnamed session's tab keeps the project name on the top line instead of centering it.

### Removed

- The diff viewer's close button and Escape shortcut. Close the tab instead.

## [0.5.112] — 2026-12-24

### Fixed

- The usage popover shows the all-models weekly bar again, and the status bar's weekly percentage is current. A promotional tag Claude Code added to that bar's header hid it from OmniFex, and the status bar kept showing last week's figure.
- "Compact now" in the context bar no longer stays grayed out after a turn ends.

### Changed

- Usage is read from Claude Code as data instead of from its `/usage` screen. A reword or a new section on that screen can no longer break the popover, and a limit OmniFex has not seen before is shown under its own name instead of being dropped. A read takes under a second.
- Opening the usage popover refreshes it. The Refresh button also shows when a read has failed.
- Reset times in the usage popover are shown in your local date and time format.
- The ranked tables in the usage popover list every row.

### Removed

- The "Session" block in the usage popover. It showed the totals of OmniFex's own usage check, which were always zero.
- The Loops section in the usage popover: Claude Code's usage data does not include it.

## [0.5.111] — 2026-12-24

### Changed

- The Updates button has two icons. The download icon on the left is amber when a Claude Code release is out and green once you have updated. The upgrade icon on the right is amber when a new OmniFex is out and green once it has downloaded. The button's outline stays amber until that OmniFex is ready to install and Claude Code needs nothing, then turns green.
- Marking a Claude Code release as checked clears the warning in the Updates popover, but the outline stays amber until an OmniFex build reviewed against that release is ready.
- The Claude Code release review reports more: what changed in the release and what it means for OmniFex, what was checked, and what is still being watched.
- Reviewed against Claude Code 2.1.358. Nothing in OmniFex needed to change for it.

### Removed

- The review marker beside the Updates label. The popover and the button's tooltip still say when the installed Claude Code has not been reviewed.

## [0.5.110] — 2026-12-23

### Fixed

- The changed-file count beside a branch includes every file in a new, untracked folder, as the diff viewer does. A new folder counted as one file however many it held.
- The branch popover calls `main` and `master` the trunk even when you have given them a color of their own.

### Changed

- Brain indexing and curation, and session summaries, cost less. These one-off runs paid extra to store a prompt cache they almost never read back; they no longer do.
- A new account, or a session with no saved effort, starts at Auto, the model's own default, instead of High. Effort levels you have already saved are unchanged.

### Security

- Updated parse5, es-toolkit, DOMPurify, Hono, minimatch and semver to versions with published security fixes.

## [0.5.109] — 2026-12-23

### Fixed

- The context-pressure banner appears as soon as a turn passes your budget. The header's context size, the banner and the tab status used a count that was only refreshed between turns, so a long turn could go well past the budget with no banner. They now follow Claude's latest reply, as the timeline rail already did.

### Changed

- The context size includes Claude's latest reply, so it can read slightly higher than before and matches the timeline rail.
- The Claude Code release review runs from a shorter prompt and ends with a brief report: whether anything is broken, what was fixed, and what is left for you to do.
- Reviewed against Claude Code 2.1.357. Nothing in OmniFex needed to change for it, and the Updates button no longer flags that version as unchecked.

## [0.5.108] — 2026-12-22

### Changed

- Reviewed against Claude Code 2.1.356. Nothing in OmniFex needed to change, and the Updates button no longer flags that version as unchecked.

## [0.5.107] — 2026-12-22

### Fixed

- The model picker names an account's default by the version it really runs. Where an organization's default is Opus 5.5 and Opus 5.6 is also available, the default was labeled "Opus 5.6 *" and the real Opus 5.6 was missing from the list; both are now listed, and picking Opus 5.6 runs it. If you picked "Opus 5.6 *" on such an account before, pick Opus 5.6 again.
- The session summary line and models picked from More models no longer show another version's name.

### Changed

- When Claude Code's model list doesn't say which model an account defaults to, the picker reads "Default" instead of guessing one.

## [0.5.106] — 2026-12-22

### Changed

- Reviewed against Claude Code 2.1.355. Nothing in OmniFex needed to change, and the Updates button no longer flags that version as unchecked.

## [0.5.105] — 2026-12-21

### Added

- Type `@agent-` in the prompt box to list the session's subagents, plugin ones included, and mention one. A plain `@name` offers matching agents above the files; Enter still picks the first file when one matches.

### Fixed

- Opus 5.6 and Sonnet 5.6 have their own prices and names. Opus 5.6 was priced and labeled as Opus 5, and Sonnet 5.6 as Sonnet 5 with cache reads at twice their price. Costs already recorded for them are corrected on the next cost scan.
- Projects no longer lists the folder where Claude Code saves connector downloads as a missing project.

## [0.5.104] — 2026-12-21

### Fixed

- View Changes shows a new untracked folder as a folder, with each of its files listed and diffable, instead of a single file entry with nothing to show.

## [0.5.103] — 2026-12-21

### Changed

- The Sessions badge counts the sessions that need you (an error, a permission request, a question or an unread result), not the ones that are only working. Its tooltip and the popover header say how many need you.
- Each row in the Sessions popover shows the same attention glyph as its tab.
- Projects: the Open column is now Launchers, with "Sessions" and "New" captions under its buttons, and Pin moves to the end of Actions.

## [0.5.102] — 2026-12-20

### Added

- Pricing has its own Settings tab: one table of every built-in rate with your rows on top, inherited values dimmed, All / Yours / Built-in filters and a search box. Add a row, override a built-in row or edit your own inline, in the table.
- Settings tabs have icons; Developer and Log sit after an Advanced divider.
- Token thresholds in General accept shorthand like `300k` or `1.5m` and show thousands separators.

### Changed

- Proxy, Rate Limits, System Prompts, Accounts and Developer use the same card layout as General: a label column, the control beside it, help under the control.
- The selected Settings tab is framed like the window's own tabs.
- "Chats" is now "Chat appearance". Storage is now Developer, and holds the OmniFex checkout setting that used to be in General.
- Reset buttons on Chat appearance and Sign out on Accounts are quieter and set apart from the main actions.
- Rate-limit help describes what each switch does, and notes that 5-hour alerts need a plan that reports a 5-hour window.
- Color fields show the default hex in the box and name the default beside it, so neither is cut off.

### Fixed

- Settings, Lima and session-status cards no longer lose their side borders.

### Removed

- Reset DB in Storage. It deleted nothing while reporting that the database had been reset.

## [0.5.101] — 2026-12-20

### Changed

- Settings panels (General, Appearance, Auto Recap, tab density, width and indicators) and the account dialog share one card layout: a muted label column, the control on the right, help text under the control.
- Thinking, Remote Control and side-chat cards share one surface style.
- The account status cost reads as a plain dollar figure instead of an icon plus a number.

### Fixed

- Links in Remote Control status, web-search sources in the transcript and side-chat answers open in the browser associated with the session's account, not the system default.

## [0.5.100] — 2026-12-19

### Changed

- The remote prompt note reads "Originated on Claude.ai" by default, and its setting has a reset link like the others.

### Fixed

- The note above a remote prompt lines up with the card's right edge, and a card shorter than its note widens to fit it instead of letting the note run into the person badge.

## [0.5.99] — 2026-12-19

### Added

- A Remote prompt note setting: the words shown above a prompt sent from claude.ai.

### Changed

- A prompt sent from claude.ai keeps the usual person badge and gets a small note with a cloud icon at its top right ("Originated on Remote Session" by default) instead of the Remote Control badge or circle.
- The person badge on a prompt card is drawn inside out: the chat's background and text, ringed in the card's border color.
- Saturation and Brightness run from 0 to 100% (100% is the chosen color itself) and change only the card's fill, not its border. Saturation defaults to 50%; a value saved above 100% is capped at 100%.

## [0.5.98] — 2026-12-19

### Added

- The Modern settings sample can show its prompt as one sent from claude.ai, to see the remote look before it happens.

### Changed

- Prompt and answer cards are filled with exactly the color you choose (the built-in blue and green by default), with black or white text, whichever reads. Saturation and Brightness now scale that color.
- A prompt sent from claude.ai shows the Remote Control icon in the card's corner badge, on the card's color turned to the opposite hue, instead of a circle beside the card. In line style the circle now sits as far from the bar as the text.

### Fixed

- The color settings show each default color in its swatch instead of gray.

## [0.5.97] — 2026-12-19

### Added

- Send title in the Remote Control popover puts the session's current title on claude.ai, including for a session that reconnected under an old name.
- A problem Claude Code reports with Remote Control (for example, a repo with no `origin/HEAD`, so cloud sessions would work on a generated branch) now opens a "Remote Control Problem" dialog on that session's tab, with the message kept in the Remote Control popover and the status-bar item marked until seen.
- Card-style prompts carry the User prompt icon as a badge on the card's top-left corner, in the card's own colors.

### Fixed

- Remote Control warnings from Claude Code are logged as warnings instead of raising error toasts.

## [0.5.96] — 2026-12-19

### Fixed

- Remote Control sessions on claude.ai and the Claude app now carry the session's title instead of the project folder name. A new session takes the title OmniFex generates from the first prompt, and a rename in OmniFex still updates it live.

## [0.5.95] — 2026-12-18

### Fixed

- The slash-command menu now lists the session's own commands, including skills from MCP servers and commands that change mid-session. The per-session list had always been empty, because it was read from a frame that never carries it.
- The account check at session start now runs: a session signed in to the wrong account, or signed out, shows the mismatch banner. It had always seen no email and passed silently.
- Each session now refreshes the account's model catalog from the CLI, instead of only a separate CLI launch filling it.

### Changed

- Reviewed against Claude Code 2.1.353.
- Project guidance files trimmed to the rules that the code itself can't show.

## [0.5.94] — 2026-12-18

### Added
- Lima: each running container shows its file cache next to its memory, so a container that has read a lot of data (a restored database, for example) stands out even though `docker stats` leaves that cache out of its memory figure.

### Fixed
- Lima: the "On Mac" label on a VM card no longer wraps onto two lines.

## [0.5.93] — 2026-12-18

### Added
- Lima: each running VM card shows the memory the VM holds on the Mac (the same figure Activity Monitor reports), what its programs use inside the VM next to its file cache, and CPU now and averaged over 10 minutes.
- Lima: each running container shows its memory and CPU use.
- Lima: the titlebar Lima button carries a badge counting VM issues (a VM holding a quarter or more of the Mac's memory, a VM nearly out of its own memory, or a VM busy for 10 minutes); hover it to list them, and each issue also appears on its VM's card.

## [0.5.92] — 2026-12-17

### Changed

- Reviewed Claude Code 2.1.352 against OmniFex: no app changes needed.

## [0.5.91] — 2026-12-17

### Changed
- Reviewed Claude Code 2.1.351 against OmniFex; nothing in the app needed to change.
- The CLI release review no longer reports long-standing transcript keys as new when the previous CLI version left few transcripts behind.

### Fixed
- The CLI release review's stdout probe now gives its subagent several short turns, so it observes subagent progress summaries again instead of reporting none.

## [0.5.90] — 2026-12-16

### Changed
- Reviewed against Claude Code 2.1.350: no changes needed, so the Updates popover no longer flags it as unchecked once you mark it.

## [0.5.89] — 2026-12-16

### Fixed
- Sessions on Claude Code 2.1.349 no longer show an "Unrecognized record" card for every tool call: the CLI's new `call-started` bookkeeping record is now skipped.

### Changed
- Reviewed Claude Code 2.1.349 against OmniFex.

## [0.5.88] — 2026-12-15

### Changed
- Turn-end notifications name the session and say what the turn did. The subtitle is the session's title (a rename wins), or "Untitled Session" before it has one. The body is the answer's first sentence or two without Markdown, "Compacted · 182k tokens → summary" after a compaction (an answer gets "· auto-compacted" when Claude compacted during the turn), "Ran /context" for a slash command with no answer, or "Failed: <reason>". The title stays "OmniFex — <project>".
- Background-agent notifications carry the session's title as their subtitle.
- Reviewed against Claude Code 2.1.348: nothing broken, nothing to change.

## [0.5.87] — 2026-12-15

### Fixed
- Opening "What's inside" on one Lima container no longer stretches the other containers in its row; each tile keeps its own height.

## [0.5.86] — 2026-12-15

### Added
- Lima containers have a collapsible "What's inside" panel: the image's description, source link, license and version, the OS, build date and start command, and the running processes grouped by name with a count. It loads when opened and has a refresh button. When a piece can't be read (a stopped container, an image with no OS info), the panel says why instead of leaving it blank.

### Changed
- Lima container ports are easier to read: one published mapping per row (`host → container`), IPv4/IPv6 duplicates merged, ports bound on all interfaces flagged, and exposed-but-unpublished ports grouped on one line.
- Web links in a session's transcript open in the browser chosen for that session's account, the same one sign-in links use.

## [0.5.85] — 2026-12-14

### Fixed
- A subagent that waits on its own background work, or on agents it started, now stays running instead of showing as finished, and its row keeps updating when it picks up again.
- A finished subagent's row now shows its actual report instead of a note that the report was delivered elsewhere.
- An orange "Unrecognized record" card no longer appears while Claude idles on background work.

### Changed
- Reviewed Claude Code 2.1.347 against OmniFex; the review's stdout probe now keeps its subagent working in the foreground.

## [0.5.84] — 2026-12-14

### Added
- Prompts sent from claude.ai through Remote Control are marked in the Modern transcript with the Remote Control icon in a small tinted circle beside the prompt, in both card and line styles. The mark survives a reload.

### Changed
- Line-style user prompts now mirror the answer line: the bar and the User prompt chip sit on the left of the block, the text reads left-aligned, and the whole block stays on the right of the transcript.

## [0.5.83] — 2026-12-13

### Added
- **Sign in from Settings.** Each Claude account's card in Settings → Accounts has Re-authenticate and Sign out under its sign-in end date, the same controls as the account popover in a session.
- The edit-account dialog shows the badge the chosen color, icon, name and plan label make, as you change them.
- **Use current sign-in** (was Detect) now says what it found: "Signed in as …" or "Not signed in".

### Changed
- **Settings → Accounts is one card per account.** A card lists who is signed in, when the sign-in ends, the config directory, the account's folders and what its new sessions start with, including Remote Control. The crowded one-line rows are gone.
- **Path rules live inside the account.** The separate Path Rules list is removed; an account's folders are edited in its dialog and saved with it, so Cancel discards them.
- **The edit-account dialog is two columns** and about half as tall: identity on the left, appearance and new-session defaults on the right, folders along the bottom. "Email" is now "Expected email", and the cost and Remote Control settings are switches.
- Deleting an account moved from the row's trash icon into the dialog's footer, and asks for a second click.
- "Test Account Resolution" and "Project Overrides" are one box, **Which account does a folder use?**, which answers in a sentence and lists pinned projects.
- **One color picker everywhere.** Account color, branch color (in the status bar's branch popover and in the Repos dialog), tab status indicators and the Appearance colors all use the same single well that opens the system picker. The rows of preset swatches are gone. A branch color picked from the popover is saved once, when the picker settles.
- The `remote` readout moved to the first line of the status bar, between the account and usage, with a monitor-and-phone icon in the daemon's green; `off` reads red and `on` green.

## [0.5.82] — 2026-12-13

### Added
- **Remote Control from the status bar.** A Claude session has a `remote` readout beside the daemon glyph; its popover turns on Claude Code's Remote Control for that session and shows the claude.ai link to open or copy. The session can then be read, prompted, stopped and have its permission prompts answered from the Claude app on a phone or from claude.ai/code, with no tailnet. A permission prompt shows on both sides and the first answer wins.
- The choice is remembered per session and turns back on after a restart or resume, at the same claude.ai link.
- **Remote Control on for new sessions**, per Claude account, in the account's dialog under Settings → Accounts.
- A turn started from claude.ai shows the session as working in OmniFex.
- When Remote Control cannot be turned on, the popover says why: signed out of claude.ai, turned off by the organization's policy, ended elsewhere, or not available for the account.

## [0.5.81] — 2026-12-12

### Changed
- Deleting a project takes one click of **Delete forever** in its confirmation dialog; typing the project name is no longer required.

### Fixed
- Projects inside the home folder could not be deleted: the safety check refused every path under home, not just home itself and its parents.
- The weekly usage window's reset time stopped updating after the CLI began appending "· day N of 7" to the reset label.

## [0.5.80] — 2026-12-12

### Added
- Set a branch's color straight from its badge in the session's git bar: the branch popover now has a **Color** section with the same swatches and custom picker as the Repos dialog, saved as you pick. A pinned color gets a **Use default color** link to remove it, and `main`/`master` can be colored here too.
- A project whose Claude Code folder holds no session transcripts shows **No Claude history** on its row in the Projects list.

## [0.5.79] — 2026-12-12

### Changed
- Reviewed Claude Code 2.1.346 against OmniFex: no breakage found.
- The Claude Code release review now runs a short live session against the installed CLI (`npm run cli-review:diff -- <from> <to> --probe`). It catches stream-json messages the CLI prints but never writes to a transcript, checks that subagent progress summaries still arrive, and saves each run so the next review can compare versions.

## [0.5.78] — 2026-12-11

### Added
- Hide a project from the Projects list (crossed-out eye, in the row's Actions). It is non-destructive: nothing on disk changes, and a pinned project is unpinned. A **Hidden projects** button at the top of the page lists what is hidden and un-hides it; opening or adding the folder again also brings it back.
- Delete a project (trash can, in the row's Actions). The project folder moves to the macOS Trash and its Claude Code history is deleted on every account through Claude Code's own `claude purge`: transcripts, file edit history, tasks, project memory, its saved settings and trust, and the prompts typed there. A warning dialog spells out what goes and asks for the project name before it deletes. It is refused while a session is open in the project, and a message afterwards says what was deleted, including when there was no history left.
- A project whose folder no longer exists shows **Folder missing** on its row.

### Changed
- The Projects list's settings column is now **Actions** (settings, hide, delete), and the Sessions/Launch column is now **Open**.

## [0.5.77] — 2026-12-10

### Changed
- Reviewed Claude Code 2.1.341 against OmniFex; no breaking changes found. The CLI's new spend-tag control requests are recorded as not used.

## [0.5.76] — 2026-12-08

### Added
- The effort picker shows when your organization locks effort (`lockedEffortLevel`) or settings cap it (`maxEffortLevel`): the readout names the level that actually runs, and levels the CLI would override are disabled with a note saying why.
- Git diff can compare branches from a clean tree, and opens on branch-vs-base when nothing is uncommitted.

### Changed
- Reviewed Claude Code 2.1.340 against OmniFex; no breaking changes found.

## [0.5.75] — 2026-12-08

### Fixed

- When two releases come out before you install the first, OmniFex now replaces the downloaded update with the newest one, so you install once instead of twice.

## [0.5.74] — 2026-12-07

### Added

- Permission cards now say when auto mode's safety check did not run for a call (for example behind a gateway that drops it). OmniFex asks you instead of the CLI refusing, and such an ask is allow-once only.
- Permission cards show the reason a PreToolUse hook gave when it forced the prompt.
- The context panel shows a "WebFetch scope" group: whether WebFetch may open any URL or only ones the conversation showed.
- Haiku 5.5's long-prompt tier is priced: a request whose prompt is over 100K tokens bills at $0.50 / $2.50 per MTok, cache rates to match. The Model Pricing editor can set the tier for any model. Cost history is re-priced once on first launch.

### Fixed

- Sessions no longer show "Unrecognized record" lines for the `api-request-route` record Claude Code 2.1.337 started writing.

### Changed

- Reviewed against Claude Code 2.1.339.

## [0.5.73] — 2026-12-07

### Added
- A permission card names the subagent that asked, by the task it was given, and says how many more requests are waiting behind it.

### Fixed
- When several agents asked for permission at once, answering the first card made the next one fail with "no permission is pending" and disappear; every request behind it then waited with no card and no notification. Each card now answers its own request, and a card stays up if its answer fails to send.
- The Save to menu on a permission card shows the full scope and its description instead of cutting the name off ("Me, He…").

## [0.5.72] — 2026-12-06

### Fixed
- An agent resumed with `SendMessage` no longer stays "running" in the Agents popover after it finishes. Its completion now closes the original row instead of creating a blank one.
- An expanded agent row no longer lists the same "finished" entry twice.
- Stop in the Agents popover now always ends the row. When the CLI accepts the stop but never reports back, which happens for an agent that had already finished, the row shows a stopped icon and can be dismissed.

## [0.5.71] — 2026-12-04

### Changed

- Reviewed Claude Code 2.1.337 against OmniFex: no breaking changes. The runner-only `ready_idle` system message is now known and never shows as an unrecognized record.

## [0.5.70] — 2026-12-03

### Added

- The context panel lists the auto mode rules Claude Code shows the model in auto mode, keeps only the current set in effect, and marks them ended when Claude Code withdraws them.

### Changed

- Reviewed Claude Code 2.1.336 against OmniFex: no breakage. Its new `subagent_file_changes` record (sent only to hosts that ask for it) and `end_session` control request are now accounted for, so the review diff reads clean.

## [0.5.69] — 2026-12-03

### Fixed
- The Brain no longer piles up reworded copies of the same facts. A session that is resumed after being indexed is indexed again, and each pass rewords what it extracts, so a note's Key facts and Decisions collected every rewording. Now each note records which lines each session contributed, and a re-index replaces that session's earlier lines instead of adding to them. Lines another session also stated, and lines you've edited, are kept. Duplicates already in a note stay until they're cleaned up; growth stops from the next re-index.

## [0.5.68] — 2026-12-03

### Fixed
- Installing an OmniFex update now asks whether to stop the Lima VMs OmniFex started, or leave them running, before it quits. Before, the install skipped the question and stopped them. Cancel leaves the update ready to install. A quit that never asked about them now leaves them running.

## [0.5.67] — 2026-12-03

### Added

- Hooks editor: the `Interrupt` hook event (Claude Code 2.1.335), which fires when an interrupt ends the main turn and matches on who stopped it (`user`, `session`, `system`).

### Changed

- Reviewed Claude Code 2.1.335 against OmniFex; no breaking changes found.

## [0.5.66] — 2026-12-03

### Added
- The project's repos dialog can watch a git repo outside the project folder. "Add repo…" picks any folder, including hidden ones such as a tool's config folder, and its changes show in the git bar beside the project's own repos. It's named from your home folder, marked "outside project", and stays listed when turned off until you remove it.

### Changed
- The Updates button turns amber whenever Claude Code needs something: a new release to install, or an installed version that hasn't been reviewed. It turns green only once a new OmniFex has finished downloading and is ready to install, with nothing pending for Claude Code. Before, any update turned it green, including one still downloading.

## [0.5.65] — 2026-12-02

### Fixed
- Quitting OmniFex with a Lima VM it started now asks whether to stop the VM. Before, the quit prompt couldn't find `limactl` when OmniFex was opened from Finder or the Dock, so it skipped the question and quitting stopped the VM anyway. If OmniFex can't tell which VMs are running, it now asks about every VM it started.

### Security
- `ws` upgraded to 8.23.1 and `cross-spawn` to 7.1.2, closing two Dependabot alerts.

## [0.5.64] — 2026-12-02

### Added
- Quitting OmniFex, or restarting its daemon, asks whether to stop the Lima VMs started from the Lima viewer or leave them running. Left running, macOS keeps showing OmniFex as "Running in Background" in the Dock until they stop. OmniFex remembers those VMs across launches and asks again next time; it never stops a VM it didn't start.

## [0.5.63] — 2026-12-02

### Added
- The context popover shows the auto-compact window against the model's full window (for example 400k of 1M), what set it (Claude Code auto, your settings, or the environment), and where compaction will happen, marked by a line on the bar with the capped remainder striped beyond it.
- A one-time card for Claude Code's new auto-compact window, with its own choices (apply to all models, apply to this model, keep, not now).

### Changed
- The context bar fills from left to right: used context, then free space, then the compaction buffer, which is set apart in amber. Deferred tool schemas, which take no window space until used, are listed but kept off the bar. The bar is taller and the legend uses square swatches.

### Fixed
- `/clear`, `/reset`, `/new` and plan-mode exits that clear the context now follow Claude Code to the new transcript and wipe the tab, instead of tailing a file that never appears.
- Background agents and shells no longer show as running forever: a successful stop closes the row, Claude Code's "didn't finish before the previous session ended" notice is read, and rows in a tab with no live session read as abandoned after a restart or upgrade.

## [0.5.62] — 2026-12-01

### Added
- The diff viewer can compare against a branch. A "Compare against" selector in its header shows every change since the branch split off from main, or from any branch you pick, committed and uncommitted, as one review. "Uncommitted" stays the default. A renamed file now diffs against its original path instead of reading as all additions.

### Changed
- Verification now gates coverage on the lines a change touches: under 80% of changed, instrumented lines covered fails `verify`. Repo-wide coverage stays a reported number, and now counts source files no test loads.
- Tailwind upgraded to 4.3.5.

### Fixed
- `npm start`, `npm run build` and the daemon build no longer print Node's `module.register()` deprecation, the "reparsing as ES module" warning, or Rollup's warnings about zod's comments.

## [0.5.61] — 2026-12-01

### Fixed
- A subagent that finishes a turn but is still waiting on agents it started now stays running, instead of showing as done early and losing its later progress (Claude Code 2.1.333).
- On machines where an administrator allows only managed permission rules, the permission card no longer offers "always allow" rules that would be ignored; allow once, deny and folder grants remain.
- Empty rows that a mod appends by name no longer draw a blank line in the transcript.
- Claude Code's new auto-mode denial-count record is treated as bookkeeping and never drawn as an unrecognized record.

### Changed
- Reviewed Claude Code 2.1.333 against OmniFex.

## [0.5.60] — 2026-11-30

### Changed

- Uncommitted changes are counted by kind, each in its own icon and color: edited or renamed files in blue, added in green, deleted in red, untracked in amber. The git bar and the session's tab status show the four counts; a branch's popover lists modified, added, renamed, deleted and untracked separately; and the diff viewer's file list marks a deleted file with a red minus page. A deletion used to be one more "changed" file everywhere but the file list. Changed lines in the diff itself keep their green and red.

### Fixed

- A long branch name in the tab status popover no longer pushes its change counts out of the card. The counts drop to a second line under the name when both do not fit.

## [0.5.59] — 2026-11-25

### Added

- Messages another Claude session sends this one now show in the transcript as "Message from <session>" with the text it sent, in Standard and Expanded. They used to be invisible: the CLI writes them as hidden records. A turn such a message starts counts as its own turn for the context-jump readout and the last-turn thinking total.
- The hooks editor offers `PreSkillShellCommand` (Claude Code 2.1.332), which can refuse or ask about a skill's or command's inline shell commands as it loads. It matches on the shell tool, Bash or PowerShell.
- Hovering a message, record or step tints it, so it is clear which one the Copy and raw JSON buttons belong to.

### Changed

- In Expanded, a record's time, Copy and raw JSON buttons sit under it in the same row and spacing as a message's, instead of at the far right with no time. The row's space is kept, so nothing moves on hover.
- Reviewed against Claude Code 2.1.332. The release-review script now also checks the frame types Claude Code sends a host on its output stream, which never reach a transcript.

### Fixed

- `command_lifecycle` frames, sent while a queued message such as one from another session runs, no longer draw as "Unrecognized record". They are a Queued command record, shown in Expanded only.
- The permission picker, the permission prompts and the mode a session resumes in follow the mode Claude Code reports it applied, rather than the one picked. In Plan, Claude Code can keep Plan and apply the pick when Plan ends.

## [0.5.58] — 2026-11-25

### Fixed

- A bulleted list copied from Microsoft Teams now pastes into the prompt as a nested Markdown list instead of one run-together line. Teams wraps the message in an inline element, which the converter used to flatten.
- The packaged app ships `node-pty` from its prebuilt binaries when no locally built copy exists.

## [0.5.57] — 2026-11-24

### Added
- Pasting a list copied from a web page or document into the prompt keeps it as a Markdown list instead of flattened text, and the paste can be undone.

### Changed
- Dependency updates closing every open security advisory: zod 4.6.7, vite 6.4.6, vitest 4.1.12, typescript-eslint 8.74, Mermaid 12.3 (with a patched KaTeX), and patched hono, body-parser, qs, fast-uri, ip-address and undici.
- Lint is now part of the verification gate. All 436 ESLint errors and 642 warnings were fixed in the code.
- The daemon's source folder is renamed from `electron/` to `daemon/`; no Electron code has been left since the move to the Swift shell.
- The design and plan documents are removed. The rules that still govern the code now live in `CLAUDE.md` files beside it, and most code comments that only narrated history are gone.

### Fixed
- A permission card that switched between a Codex request and a Claude request could throw or mix up its state.
- The tab status and the updater's "sessions still working" check could stay stale when only the running turn changed.
- Brain errors that weren't `Error` objects showed as no error at all.
- Failures while renaming a session or copying an image were never reported.
- The error shown when a native module was built for the wrong Node version pointed at a build script that no longer exists.

## [0.5.56] — 2026-11-24

### Changed
- Agent rows now show Claude Code's own one-line summary of what each running agent is doing ("Reading runtime.ts"), refreshed about every 30 seconds, and an agent's expanded log shows those summaries in place of its purpose repeated. Every agent gets them, including ones the old progress tool never reached. Their cost is counted in the Cost Report with the CLI's other unlogged calls.
- Reviewed Claude Code 2.1.331 against OmniFex: no breaking changes.

### Added
- In Expanded view, every record (status lines, notices, compactions, instructions, questions, plans) now has a hover row with its time, Copy and a raw JSON viewer, so any record's JSON can be read and copied.
- Claude Code's live status pings have their own **Status** kind in Chat settings, and the line says what happened: a model request, compacting (with characters written so far), how a compaction ended, or the new permission mode.

### Fixed
- Changing a kind's icon or color in Chat settings now updates open sessions straight away; record lines used to keep their old look until the session reloaded.

### Removed
- The bundled progress mod: its progress tool, the step bar and `4/6` line on agent rows, the main session's `turn · 2/5` readout, and the Settings → General "Agent step progress" toggle. Agents mostly skipped the tool, and in a measured run its calls were more than half of one agent's spend.

## [0.5.55] — 2026-11-23

### Added
- Queued prompts now show their pasted images as thumbnails with an image count; click one to view it full size, or hover and ✕ to remove that image without dropping the prompt.

## [0.5.54] — 2026-11-21

### Changed
- Reviewed Claude Code 2.1.330 against OmniFex: no breaking changes.

### Fixed
- Code Mode's new `host-row` transcript records are now filtered as CLI bookkeeping instead of drawing an "Unrecognized record" card.

## [0.5.53] — 2026-11-20

### Added
- Expanded view: background task and subagent progress frames (task started / progress / finished) now show as their own "Task progress" kind instead of being hidden.

### Changed
- Reviewed against Claude Code 2.1.329.
- In Accept Edits, an edit the CLI's auto-mode check flagged now goes to the permission card instead of being approved automatically.

### Fixed
- The CLI's new `hybrid-organization` transcript record no longer draws an "Unrecognized record" card.
- A permission card no longer shows the same line twice when the CLI sends one sentence as both the description and the reason (Artifact deletes).

## [0.5.52] — 2026-11-19

### Changed
- Expanded view: the CLI's own bookkeeping records (mode, session owner, latches, tools used and the rest) draw as a pale-blue "CLI state" line with an automation icon, instead of an orange "Unrecognized record" card. Its color, icon and visibility are a kind in Settings › Chats.
- Expanded view: task start and finish frames draw as "Task started" / "Task notification" lines with the task type, description or status beside them.
- "Unrecognized record" is now reserved for record types OmniFex does not know.
- Settings › Chats: the Workflow icon is available in the icon picker.

### Fixed
- Settings › Chats: a kind's editor showed its category's color ("User's color", gray swatch) when the kind has a built-in default of its own. It now shows the color, icon and Show in Standard default the kind actually draws with.

## [0.5.51] — 2026-11-19

### Added
- Two chat views, Standard and Expanded, in place of the four formats (Compact, Verbose, All, Modern). Both draw the conversation the same way — the format that was Modern. Standard leaves out the kinds of record you hide in settings; Expanded shows every record the session holds, so none goes unaccounted for. Each tab switches with a two-button toggle; a saved Compact or Modern default becomes Standard, Verbose or All becomes Expanded.
- The user prompt can be drawn as a card or as a line, like the answer: the line is a bar down its right edge, the text right-aligned under a User prompt label in the prompt's color and the User prompt icon.
- Turn preview in Settings › Chats draws a sample session with a record of every kind, in Standard or Expanded, through the real renderer.

### Changed
- Every record that is not conversation is drawn as one Modern line in its kind's icon and color, including the ones that used to fall back to the old message card.
- Settings › Chats is two tabs. Messages holds the Modern settings, card shape, and one list of everything the chat draws: the timeline steps (icon and color), the message kinds by category (icon, color, and whether Standard shows them), and Text (answer font and size, and the chat text's typeface, size and weight). "Prompt bubble" is now "User prompt".
- Standard shows exactly what Modern showed before: your saved settings are carried over kind by kind, and stored under a new key so an older OmniFex sharing the same database cannot reset them.
- The CLI's task ticker now sets task statuses in the task panel itself (Claude Code 2.1.328).

### Fixed
- After /compact, the last reply no longer appears a second time and no longer takes the turn's Answer label from the original; the context rail no longer shows a "0" badge and a drop before the compaction.
- The context rail no longer draws a dashed segment at a compaction; the "compacted" note marks it.
- Accept Edits no longer auto-allows an edit the CLI says a person must answer.
- Claude Code 2.1.328's api-request-resumed record no longer draws as an unrecognized record.

### Removed
- The classic message renderer and its settings: per-kind presentation, alignment, borders and header labels, the hidden-events bar, the All cards editor, the Typography tab, and the Italic option, which no longer changed anything.

## [0.5.50] — 2026-11-18

### Changed
- Context-size badges in the transcript gutter now sit only on Claude's replies to you, not on every tool call, and each `+Nk` is the growth since the previous reply — the tool work between them included — so it reads as what that reply cost. Tool rows keep the line, colored by the latest reading.
- The background service now reclaims free space in the app's database shortly after it starts, not only once an hour, since it now stops whenever OmniFex quits.

### Fixed
- Quitting OmniFex while a session summary or Brain extraction was running left that run going after the service stopped: it paid for its whole call, its result was lost, and the item was queued and paid for again on the next launch. Quitting now stops it.
- Updated DOMPurify, used for diagram rendering, to 3.4.18 for a security advisory (GHSA-cg2g-xh64-v4q7). OmniFex does not use the affected options.

### Removed
- The `OMNIFEX_DEV_INSTANCE=0` development switch, which had stopped doing anything.

## [0.5.49] — 2026-11-18

### Changed
- The OmniFex background service now lives and dies with the app. Quitting OmniFex, closing its last window, or "Quit & Reopen" stops the service and every session under it, so a permission granted to OmniFex (Screen Recording, say) reaches your sessions on the next launch instead of waiting for the service to be killed by hand. If the app crashes or is force-quit, the service exits on its own shortly after. The iPad reaches your sessions only while the Mac app is open.
- The "sessions are still working" quit prompt now says quitting stops them, and counts turns running on the iPad as well as in this window.
- The context-size line in the transcript gutter is now a 1px line beside the size badges rather than a 2px line struck through them, and each `+12k`-style delta sits above the size it produced, between the two readings it spans.
- The delta and "compacted" notes in the gutter are easier to read: brighter text, a lighter background and a thin edge.

### Removed
- The `com.omnifex.server` LaunchAgent and the `omnifex-server install` / `uninstall` commands. A service kept alive by launchd would restart the one the app had just stopped.

### Fixed
- A background service left behind after a crash no longer stays alive forever because a session was waiting on a permission prompt nobody could answer.
- Shutting down no longer waits up to 30 seconds on a connection that has gone quiet, such as a sleeping iPad.

## [0.5.48] — 2026-11-17

### Fixed
- The Updates popover no longer offers a Claude Code version that `claude update` says is already current. Native installs now check the same release channel the CLI's own updater reads (npm publishes hours earlier); npm installs still check npm.
- The app log is no longer flooded with two rows per session turn, which made up roughly 85% of it and buried every other line.

### Changed
- Reviewed Claude Code 2.1.327 against OmniFex: nothing broken, no changes needed.

## [0.5.47] — 2026-11-17

### Changed
- Long sessions no longer slow the whole window. Each tab draws only its newest 150 rows; earlier ones load as you scroll up to them, with your place held, and a "Show earlier" row at the top loads them on a click. While you read back, streamed output never unmounts what you are looking at, and the tab drops back to its newest rows once you return to the bottom. Find, scroll to top and jumps to an older event bring in the whole history. On a 61 MB session this took the window's renderer from 1.27 GB to 0.72 GB idle, and from climbing past 3.8 GB while streaming to holding near 1.2 GB, with streaming CPU roughly halved — which is what was making typing lag.

### Added
- `which-model` repo skill: pins a skill to Fable and reports, from the CLI's own transcript, which model the skill's turn actually ran on, since the model's self-report cannot be trusted when a skill is launched through the Skill tool.

## [0.5.46] — 2026-11-17

### Changed
- The daemon no longer freezes every live session while it reads transcripts. Session lists, cost tracking, the Brain, history loads, summaries and version checks now read files asynchronously, and only the parts that changed.
- Opening a project's sessions page is instant: the page appears at once with placeholder rows, and session titles and dates are cached on disk, so even the first visit after a restart is fast.
- The live cost readout reads only what each turn appends instead of re-reading the whole transcript every second.
- Cost history no longer re-reads every transcript after each restart; it picks up only sessions that changed.
- The Brain Sources pane opens much faster on repeat visits and no longer stalls other sessions.
- The Projects list shows the last-loaded list immediately and refreshes behind it.
- Back buttons share one look across the chat, sessions page, project settings and file picker.

### Fixed
- The permission picker could show "Accept edits" on a reopened session that was actually running in Auto (seen on sessions whose only prompt was a slash command). It now shows the mode the session is really in.
- A permission mode changed mid-session is kept when the session resumes, instead of reverting to the mode it was launched in.
- Back from a session now returns to that project's sessions list, not the Projects list.

## [0.5.45] — 2026-11-17

### Added
- The prompt box tells Claude Code when you start typing (Claude Code 2.1.326+), so it can get the next request ready between turns. It sends at most once every 10 seconds per tab and never sends what you type.
- The context panel and the transcript now show notes that a mod's hooks add to Claude's context ("Plugin notes"), so a context source a plugin adds is no longer invisible.

### Changed
- In Bypass mode, every permission question Claude Code asks now reaches the permission card. Claude Code 2.1.326 started asking about more calls in Bypass, and OmniFex used to approve every one that wasn't marked as a safety check, with nobody looking. Codex approvals are unchanged.

### Fixed
- The `/usage` session cost read $0 and logged a drift warning on every refresh after Claude Code 2.1.326 renamed "Total cost:" to "Estimated cost:". Both labels are read now.

## [0.5.44] — 2026-11-16

### Changed

- The repos bar in the session header is only as wide as its contents instead of stretching across the window; the repos and refresh buttons follow the table, set off by a full-height rule like the one after the `repos` label.

## [0.5.43] — 2026-11-15

### Added

- Repo aliases: give a repo a short name in the repos dialog and the git bar shows it in place of the folder name. An alias belongs to the repo, so it is the same in every project and worktree.
- Every status-bar label is now followed by a colon (`model:`, `turn:`, `cache:` …), and the git bar's cells are labelled `name:`, `branch:` and `worktree:` to match.

### Changed

- The git bar is now one status-bar container laid out as a table: a purple `repos:` label, then a row per watched repo with a column for its main checkout and one per worktree. Branches are colored text like the readouts above, each with its changes in a small outlined badge, and the repos/refresh buttons sit at the right.
- Worktrees show a folder-git icon, repo names a folder icon, and the repos button a folder-cog.
- Repo names are shown in full (or by alias) rather than with their shared prefix trimmed.
- Change counts are easier to read in light mode.
- The branch popover's "Working tree" heading now reads "Changes".
- Icons updated to the current Lucide set.
- OmniFex's text now uses American spelling throughout ("color").

### Removed

- The "github" choice in the account icon picker (Lucide no longer ships brand logos).

## [0.5.42] — 2026-11-15

### Added

- Multi-repo git bar: a project folder that contains several git repos now gets a git bar too. OmniFex finds the repos inside it (one level deep by default, adjustable per project), and a repos dialog — opened from the bar or from the project screen — lets you choose which ones the project's sessions watch. The choice is saved per project and reaches every open session of it at once. A newly found repo is never watched until you turn it on; the bar shows how many more were found.
- Each watched repo is one capsule on the bar: its name (the prefix your repos share dropped), its main checkout, then each worktree, every segment with its branch color and uncommitted changes. Click a segment for its path and View changes.

### Changed

- Branch colors now belong to the repo rather than the project, so a repo shows the same colors in every project and session that includes it, worktrees included. Existing colors carry over.
- The project screen's Branch Colors card is now "Repos & branch colors", opening the same dialog, where each repo's colors are edited.
- The repos button and the git refresh button on the bar sit together as one button group.

### Removed

- The toolbar's "Working tree changes" button. View changes now lives on each repo and worktree segment.

### Fixed

- Progress reports no longer appear as empty steps in the Modern transcript; the status bar and agent bars already show them live.

## [0.5.41] — 2026-11-14

### Changed

- Modern format: a step kind given a custom color in Appearance now colors the step's title as well as its icon and rule, as an answered question does — thoughts, tool steps and design runs alike. A running step shimmers in that color rather than gray. Failed steps stay red.

## [0.5.40] — 2026-11-14

### Fixed

- Permission cards for Bash commands no longer offer a made-up "Always allow" rule when Claude Code offers none. For compound commands OmniFex used to suggest a rule built from the first word (e.g. `Bash(f=$(grep:*)`) that matched nothing and granted too much; those cards now offer Allow once or Deny, and say why.
- The scroll-to-top and scroll-to-bottom buttons in the transcript's right-hand rail are now the same width as the step-by-message and step-by-prompt buttons.

### Changed

- Reviewed Claude Code 2.1.324–2.1.325 against OmniFex; no breaking changes found.

## [0.5.39] — 2026-11-13

### Added
- Claude Design in OmniFex: sessions now get Claude Code's Artifact tools, so Claude can make designs, slides and other artifacts on claude.ai from any session (on accounts whose plan and organization allow Artifacts).
- A Design step in the Modern timeline: a Claude Design run folds into one Palette-icon step named for what was made, with an "Open in Claude" button that opens the page in the browser chosen for the session's account. Inside, each call shows the icon of the kind it resembles (read, explore, create, publish, comments).
- Step colors: Settings › Chats › Modern › Step icons can now color each step kind's icon and the line beside an opened step, with a reset back to gray. Design has its own row.

### Changed
- The transcript's right-hand stepper joins previous/next message and previous/next prompt into two button groups, both using chevrons; top and bottom stay on their own.
- The Step icons section heading is larger, with a caption and room above the rows; the other Modern section headings match.
- Loading tools names the tools it loaded, without their `mcp__` prefixes.

### Fixed
- In the Modern format, a step whose result has no text (tools loaded, an image) opened onto the classic tool card; it now opens onto a Modern body.
- Opened thoughts no longer leave a gap of two blank lines beneath their text.
- Three new Claude Code 2.1.323 transcript records (data-flow provenance) no longer risk drawing as "Unrecognized record" cards.

## [0.5.38] — 2026-11-12

### Changed
- In a project's session list, clicking a session's name launches it, as the dates already did. The summary chevron still only expands and collapses, and the headline and summary text beneath stay plain text so they can be selected.

## [0.5.37] — 2026-11-12

### Added

- A refresh button by the Updates popover's title checks OmniFex and Claude Code again without closing the popover. It spins while a check runs.

### Fixed

- Popovers that drop from the titlebar — Updates, Sessions — are no longer clipped at the top. The titlebar painted over their first few pixels; popovers now sit above it, and tooltips above popovers.

## [0.5.36] — 2026-11-12

### Changed

- The Updates button pulses while something is waiting. A new OmniFex or Claude Code release pulses the arrow and the button's border green until the update is installed, not just until you look. An unreviewed Claude Code pulses its amber marker and the border in amber; when both apply, the border stays green.

### Added

- Dev builds get Simulate checkboxes at the foot of the Updates popover — Claude Code update, OmniFex update, Claude Code not yet reviewed — to show each state on demand. They change the display only; nothing they show can install or update anything, and release builds never show them.

## [0.5.35] — 2026-11-12

### Fixed

- The tab strip's right scroll arrow no longer stays up after a new tab's session starts. The tab widens when its session name arrives, and the strip now notices: it re-checks the arrows and scrolls the tab fully into view instead of leaving its end under the fade.

## [0.5.34] — 2026-11-11

### Added
- Background update check every hour while OmniFex is open, for both OmniFex and Claude Code.
- A macOS notification when a new Claude Code release is published, once per version. If OmniFex is closed when the release lands, it arrives the next time the app opens. Clicking it opens the Updates popover.
- An icon on the Updates button when the installed Claude Code hasn't been reviewed yet.

### Changed
- The Updates icon turns green when an OmniFex or Claude Code update is available. This replaces the amber dot.
- OmniFex updates download on their own. Installing is one button inside the Updates popover, which also holds the "Waiting for sessions / Install anyway / Cancel" step.
- Bundled Node.js is now 26.13.1, which includes the November 11, 2026 Node.js security release (16 CVEs across HTTP/2, TLS, `https.Agent` and proxy configuration).

### Fixed
- A background check or reopening the popover no longer discards an OmniFex update that has already been downloaded.

### Removed
- The separate update pill in the titlebar.
- The "Check for update" button. Opening the popover runs the check.

## [0.5.33] — 2026-11-10

### Added
- **Refresh models** at the foot of the model picker — in the session status bar and in an account's default-model picker — re-reads the account's model list from Claude Code now, for a model your account gained since the list was last read.

### Fixed
- An account's model and slash-command lists are read again as soon as Claude Code updates. The installed version used to be checked once per daemon, so a Claude Code that updated itself in the background kept the old lists until the next day or a daemon restart.
- The Sign-in browser list no longer shows Parallels' Windows apps (a second "Google Chrome") or Parallels Desktop.

### Changed
- Reviewed Claude Code 2.1.322 against OmniFex. The CLI-review row for a release already checked reads "checked and verified" with a green check.

## [0.5.32] — 2026-11-09

### Added
- Mods can raise macOS notifications (`$.ui.notify`, Claude Code 2.1.321+): shown under the mod's name, replaced by key, and a delayed one is booked with the notification centre so it fires even after OmniFex quits. A mod's cancel, or your next message for "unless I'm back" notices, takes it back.
- Settings › Notifications › "Notifications from mods" turns them off, including in sessions already running.

### Fixed
- Claude Fable 5.2 is priced at its own $8/$40 per Mtok with $0.20 cache reads; it was costed as Fable 5 ($10/$50, $1.00 reads). Press Rescan in the Cost Report to re-price spend already recorded. Fable 5.2 takes the top Fable shade in charts and pickers, so older Fable models step one shade lighter.

### Changed
- Reviewed Claude Code 2.1.320–2.1.321 against OmniFex.

## [0.5.31] — 2026-11-08

### Changed
- The model name in the session status bar is drawn in the model's Cost Report color — its price tier and version — matching the picker rows and Modern's model-change lines. The glyph and the `model` label keep the bar's color.

## [0.5.30] — 2026-11-08

### Added
- A `/model` typed into the composer is now tracked: the status bar, the model picker and a restart follow the CLI's answer, a switch with no turn after it survives a restart, and a `/model … saved as your default` moves the account-default mark.
- Modern: permission-mode, effort and model change lines are drawn in the new value's color — the picker's for a mode or effort level, the Cost Report's for a model.
- The permissions menu marks the account's default mode, as the model menu marks the account-default model.

### Changed
- Cost Report colors follow the model's price tier — Haiku blue, Sonnet green, Opus amber, Fable purple, the effort picker's order — with the newest version the full color and older ones lighter. The legend, the stack and the by-model table order by tier, then version. The model picker's rows wear the same colors.
- The model menu's account-default mark stays on the real default; the model you picked is highlighted instead, including when it is the default.
- Modern: the hover row under a prompt, answer or recap leads with the date and time (M-D-YYYY), before Copy; the recap's title no longer carries the time.
- The effort menu's short names (Auto, Med, Max) no longer run into the level's name.

### Removed
- Settings › Pricing no longer has a per-row color slot; a model's color is derived from its tier and version. `model_pricing.color_slot` is dropped by migration v31.

## [0.5.29] — 2026-11-08

### Changed
- Modern: each answered question's text is underlined, so the question reads apart from its answer.

## [0.5.28] — 2026-11-08

### Changed
- Reviewed Claude Code 2.1.319. The `resume-head-vouch` transcript record (written after a resume) is filed as CLI bookkeeping instead of drawing an "Unrecognized record" card.

## [0.5.27] — 2026-11-04

### Added
- The account item in the chat status bar warns when a claude.ai sign-in ends within 10 days: amber, then red and pulsing for the last 2 days and once expired.
- The account popover and Settings → Accounts show the date each Claude account's sign-in ends, read from `claude auth status`.

### Changed
- Reviewed Claude Code 2.1.318. The `repl-mode` transcript record (experimental Code Mode) is filed as CLI bookkeeping instead of drawing an "Unrecognized record" card.
- The CLI review diff now also checks session records the CLI appends outside its merge-strategy map.
- The account sign-in check now runs without blocking the daemon.

## [0.5.26] — 2026-11-03

### Added
- Modern: Settings › Modern › Records › Show records like — Compact, Verbose or All decides which records Modern shows.
- Modern: Answer style — the answer that ends a turn as a card or as a thin bar down its left edge in the answer's green.
- Modern: recaps (the away summary and `/recap`) draw as a Recap line over the prose, spaced like an answer, with Copy on hover.
- Modern: loaded instruction files are one folded "Loaded instructions" line that opens onto each path and its scope.
- Modern: permission-mode, effort and model changes, slash-command output, and system and attachment records draw as one-line Trace rows instead of Compact cards.
- Modern: an unrecognized record is an amber warning line with its JSON folded under it.
- An error card when Claude Code could not save the transcript or `~/.claude.json` because the disk or quota was full (CLI 2.1.317).

### Changed
- Modern: answered questions are a line with the question kind's purple icon, title and hairline rule, instead of the classic card.
- Compact and Modern show a repeated permission-mode or rename record only when its value changes; Verbose and All still show every record. Each kind's Repeats setting can turn this off.

### Fixed
- Every session on CLI 2.1.317 drew an "Unrecognized record: session-owner" card.

## [0.5.25] — 2026-11-02

### Added
- Drop any file onto the chat. A file dragged from Finder is @-mentioned by its real path, so Claude reads (and can edit) it where it lives; a dropped folder is mentioned the same way. A file with no path behind it — dragged from a browser, or on the iPad — is saved as a copy and the copy is mentioned. Copies are kept for 7 days.

### Changed
- Dropped SVGs are @-mentioned rather than inlined; only PNG, JPEG, GIF and WebP go in as inline images.

### Fixed
- A file dropped onto the chat no longer attaches to every open session — only the tab on screen takes it.

## [0.5.24] — 2026-11-02

### Changed

- The status bar and session header hide the 5-hour usage window for accounts that no longer have one (Max dropped it in late October 2026) and show the weekly window alone. The daemon drops the stale 5-hour reading as soon as the CLI's rate-limit event stops listing that window; if the window returns, it reappears on the next event.

## [0.5.23] — 2026-10-31

### Changed
- The status bar's account readout is now labelled "cost" when it shows a dollar amount (per-token accounts) and "usage" when it shows subscription rate-limit percentages.

## [0.5.22] — 2026-10-31

### Changed
- The context timeline rail draws no line while context is under budget; only the amber and red stretches show, so the expensive parts of a session stand out. Badges stay green, and a compaction reset still dashes.

## [0.5.21] — 2026-10-31

### Added

- Modern chats mark the answer that ends a turn: an Answer chip over a card holding the reply and a Done line with the turn's duration, step count and cost (cost hidden on Max accounts, as Compact does).
- Settings › Chats › Modern has a Colors section: the prompt bubble and the answer card each take a color, saturation, brightness, drop shadow and an Enabled toggle, beside the failed-step color. Each has a reset to its built-in look.
- `/brain-eval`, a repeatable measure → judge → record → compare check of whether the Brain is worth its cost, with runs kept in the app's data folder.

### Changed

- The session status bar gives the session name a line of its own, with the account and its usage (now labelled) beside it, divided; the other readouts sit on the line below.
- A chosen prompt bubble color now shows as that color; it used to be mixed thinly into the theme grey and barely read. White, grey and black picks draw an untinted card.
- The Modern settings tab separates its sections with rules, and its color fields spell it "color".
- Reviewed Claude Code 2.1.314–2.1.316 against OmniFex; nothing broken, nothing to change.

## [0.5.20] — 2026-10-30

### Fixed

- The context timeline's rail now matches its size badge exactly, one solid color per pressure level, and the badge text clears WCAG AA contrast (the green badge was 3.7:1).
- A mod that places rows in the conversation (`$.ui.place`, Claude Code 2.1.314) no longer draws an "Unrecognized record" card; the frame is hidden bookkeeping, switchable from Appearance settings.

### Changed

- Reviewed Claude Code 2.1.313–2.1.314 against OmniFex; nothing broken. Idle compaction now runs in OmniFex sessions by default: a long conversation left idle past the one-hour prompt cache is compacted from a summary written while you were away (`"idleCompaction": false` in settings.json turns it off).

## [0.5.19] — 2026-10-29

### Added
- Settings › Chats › Modern: a live sample drawn by the Modern format, the work timeline's behaviour (open while running, always open, or always folded) and whether it shows thoughts, an icon for each kind of step, Geist or the Typography content font, answer text size, and the prompt-bubble and failed-step colors.

### Fixed
- Downloading an update shows its progress instead of jumping from 0% to finished.

### Removed
- Settings › Chats › Terminal. The terminal it styled went with the TUI mode; the Codex sign-in window keeps the font already saved.

## [0.5.18] — 2026-10-29

### Changed
- Modern: the live question card takes the question accent color and the classic card's inset margin.
- Modern: answered questions are drawn as the classic compact answered card — one row per question, answer pills, timestamp footer.

### Fixed
- The chat input no longer jumps up and back while it grows past a few lines: its height no longer animates, and the measurement now includes the border.
- Modern: an answer containing a comma (e.g. "Yes, add it (Recommended)") is shown as the picked option, not as a typed answer.

## [0.5.17] — 2026-10-29

### Fixed

- The tab strip's scroll arrow no longer stays on screen after closing a tab brings the remaining tabs back inside the strip. The arrow took width from the strip itself, so tabs that would fit without it still measured as overflowing.

## [0.5.16] — 2026-10-29

### Fixed

- Modern chat draws a slash command in the normal body font, name and arguments alike; it no longer flips to monospace when the CLI's record of the prompt replaces the echo.
- Opening a step, thought or other expandable row near the bottom of the chat no longer auto-scrolls the transcript away from it. A row opened past the follow distance stops following, so new output doesn't pull you away while you read it.

## [0.5.15] — 2026-10-28

### Fixed
- Modern chat: opening a step inside a run while Claude is still working keeps that run open when it finishes, instead of collapsing it over the step you were reading. A run you never touched still closes when it is done.

## [0.5.14] — 2026-10-28

### Changed
- Modern chat: each step's icon sits in a small bordered chip, like the card-header icons in the other formats, and is brighter than the step's title so the kinds of step read at a glance. A failed step's chip turns red — icon, fill and border — to match its red line.

## [0.5.13] — 2026-10-28

### Changed
- Modern chat: your prompt is drawn in a blue-tinted bubble with a subtle border and drop shadow, cornered like every other card (All cards › Corner radius).
- Modern chat: an opened thought's text is brighter than the step titles around it, so the reasoning stands out.
- Modern chat: a skill's instructions open inside its "Used <skill>" step, in the skill card's colors, instead of a separate classic skill card beneath it.

## [0.5.12] — 2026-10-28

### Changed
- Modern chat format: each work step now shows an icon for what it did — a brain for a thought, a terminal for a command, a file for a read or edit, a globe for the web, git icons for commits and new branches — instead of the same check mark on every step. A failed step turns red and its title says "Failed to …".
- Modern chat format: command steps are titled by what ran ("Ran npm test"); the model's description of the command is the tooltip.
- Modern chat format: opening a step shows its result alone — a command's output, an edit's diff, a file's contents, the sources a web step used, a subagent's reply — instead of the full classic tool card. Errors show in a red block, and reads have nothing to open.
- Modern chat format: copy and raw JSON sit beside every step on hover (always visible on the iPad).

### Fixed
- Modern chat format: a slash command's bubble sets only the command name in monospace, not its arguments.

## [0.5.11] — 2026-10-28

### Fixed

- The Modern chat format no longer shows a background task's completion notice, or an orchestrator's message to a subagent, as a message you typed. Like Compact, it hides task notifications by default.

## [0.5.10] — 2026-10-28

### Added

- A Default chat format setting in Settings › General › Appearance: Compact, Verbose, All or Modern. A new session opens in it, and each session can still switch its own.
- The Modern format shows a "Compacting context" line while Claude compacts.

### Changed

- The context timeline sits in the transcript's left margin, outside the chat window. It is drawn as a slim line, with each context size in a badge colored by how close the session is to its budget. The proportional bar is gone; the share of the window is in the tooltip. The timeline's on/off button moved to the top of the margin.
- In the Modern format, prompts with pasted images, slash commands and compactions are drawn in the Modern style instead of as classic cards. A compaction is one line that opens onto its summary.

### Fixed

- The loading skeleton, the live thought and the streaming answer no longer spill into the left margin while the context timeline is on.

## [0.5.9] — 2026-10-28

### Added

- A fourth chat format, **Modern**, beside Compact, Verbose and All. Your prompts show as bubbles. Answers are plain prose in Geist. Each run of thinking and tool calls folds into one timeline ("Worked in 5 steps · 32s"), and each step opens onto its full tool output. Thoughts read "Thinking" while they run, then "Thought for 5s (~608 tokens)". Stops, notices and compactions are single lines. Question and permission cards and the composer take the Modern look too.
- Thinking now types out live in every chat format.
- A skeleton shows while a chat's history loads or while it switches format.
- On Claude Code 2.1.312 or later, Cancel on a question tells Claude you dismissed it. A chat message sent while a question is open tells Claude you replied in chat, instead of being queued behind the card.

### Changed

- Reviewed against Claude Code 2.1.312.

### Fixed

- The usage popover shows what is contributing to your usage again on Claude Code 2.1.312, which reworded that section.
- Switching to the Verbose format no longer freezes the window when the conversation includes an image Claude read.

## [0.5.8] — 2026-10-27

### Changed

- Spend the CLI counts but no transcript records (side questions, title generation) is now priced at the 1-hour cache-write rate for the share the CLI reports as 1-hour, instead of pricing every hidden cache write at the 5-minute rate. Needs Claude Code 2.1.311 or later; figures from older CLIs are priced as before.
- Reviewed against Claude Code 2.1.311.

### Fixed

- Sessions on Claude Code 2.1.311 no longer show an "Unrecognized record: tools-used" card each time the conversation uses a new tool.

## [0.5.7] — 2026-10-26

### Added

- The Sessions list says where each session is open: Open Here, Open in App, Open in Browser, or Detached when no window or device is looking at it.
- A Close button on detached sessions stops them on the daemon. A session that is still working asks once more first.

### Changed

- Closing a tab ends its session only when no other window or device still has it open. Closing a tab in the browser leaves the same session running in the app, and the reverse.

### Fixed

- The Sessions list in a browser listed none of the browser's own tabs.

## [0.5.6] — 2026-10-26

### Fixed

- Opening a session from the Sessions list that has no tab in this window — one started on the Mac and opened in the browser or on the iPad, or the reverse — reconnects to it and shows its conversation, instead of showing the New Session form.

## [0.5.5] — 2026-10-24

### Added

- Each Claude account can have its own sign-in browser (Settings → edit account → Sign-in browser) — Chrome for one account, Safari for another. Claude sign-in and MCP sign-in links for that account open there.
- Claude sign-in works from the iPad: open the sign-in page, sign in, and paste the code it shows.
- Stop buttons on the status bar's shell and agent rows, and Move to background for a running foreground agent.
- Reconnect in an MCP server's ⋯ menu, for a failed or stuck server.
- MCP servers can be signed in to from the iPad by pasting the address the browser ends on after sign-in.
- The Context panel lists claude.ai project documents read into the session, under Project docs.
- The hooks editor offers the Pre Model Switch and Post Model Switch events.

### Changed

- Claude sign-in runs through Claude Code's own sign-in requests instead of a terminal window. On the Mac the page opens straight away and the dialog closes when you finish; a code can be pasted instead.
- Progress records in a transcript show as a one-line entry instead of an "Unrecognized record" card.
- The Claude Code changelog review checks the installed CLI against what OmniFex depends on, as well as against the previous release, and keeps its own instructions up to date.

### Removed

- The editable changelog-review prompt in Settings → General. The built-in prompt is always used.

## [0.5.4] — 2026-10-23

### Changed

- Daemon connectivity moved from the title bar to the session status bar. Clicking the `daemon` readout opens the daemon details — version, address, clients, sessions, uptime, Refresh and Restart — and now also says whether this session's events are arriving.
- The model, effort and permission pickers on the status bar match the other status-bar popovers: compact rows and small-caps section labels, without the double padding.
- Diagrams are drawn in OmniFex's own palette: rounded cards with 1px borders and soft shadows, muted lines, and amber notes, in both the gray and light themes. Sequence diagrams show their participants once, at the top.
- Colors a diagram sets for itself are mapped onto OmniFex's accent colors, as a tinted card with a colored border, instead of pastel blocks with dark text.

### Fixed

- Bold and italic tags in diagram labels (`<b>`, `<i>`) render as bold and italic instead of printing as text. Claude is also told to use Mermaid's markdown labels for emphasis.

### Removed

- The Daemon button in the title bar.

## [0.5.3] — 2026-10-23

### Fixed
- Sessions whose transcript contains a null byte (usually binary output from a tool) now get summaries and are indexed into the Brain. They failed every sweep before.
- The iPad can reach OmniFex again after the Mac starts or wakes before Tailscale connects. The daemon used to settle for the Mac alone until it was restarted; it now picks up the Tailscale address as soon as it appears.
- Opening OmniFex while its daemon was in that state could start a second daemon beside the first. The app now finds the running one.

## [0.5.2] — 2026-10-23

### Fixed

- Installing an update from the Updates popover no longer crashes the app. In 0.5.0 and 0.5.1 every Install click quit OmniFex before the update was applied; install 0.5.2 by hand once (DMG or zip), and in-app updates work from then on.

### Changed

- The macOS app now builds in Swift 6 language mode with strict concurrency checking, so data races and off-main-thread UI calls are compile errors instead of crashes.

## [0.5.1] — 2026-10-23

### Fixed
- The app was slow to respond everywhere. It loaded its page from your Tailscale address over plain http, which macOS's WebKit runs with its JavaScript compiler switched off, about five times slower. The app now loads from your own machine (127.0.0.1) and runs at full speed. The daemon still serves the iPad on the Tailscale address as before.
- Copy buttons (message headers, code blocks, session IDs, MCP commands, raw JSON) work again, and so do Copy Image and the diagram's copy option.
- Save Image, Export appearance settings and Save diagram now open a save dialog. They did nothing in 0.5.0.

### Changed
- Open tabs, theme, font and panel widths reset once after this update: the page's local storage belongs to its address, and the address changed. Sessions are unaffected; reopen them from Projects or Sessions.

## [0.5.0] — 2026-10-23

### Changed
- OmniFex is now a native Mac app. The Electron shell is gone; the window is AppKit with the system's WebKit, the same engine as Safari and the iPad web client. The app is 161 MB instead of 353 MB, and the update download 54 MB instead of 143 MB.
- The daemon now runs on Node 26.12.1, which OmniFex bundles and updates itself. Electron 41 bundled Node 24.18.0 and had stopped receiving releases, so the 2026-10-21 Node security release could not reach the app; a Node security fix now ships as an ordinary OmniFex update.
- Requires macOS 27 or later.
- Developer Tools (⌥⌘I, or right-click → Inspect Element) is now Safari's Web Inspector.
- Updating from 0.4.x installs the new app in place and replaces the old daemon once its running turns finish. Sessions resume on their next message.

### Removed
- "Work locally" mode. The app always talks to its daemon; if the daemon is down, the connection banner and Retry bring it back.

## [0.4.242] — 2026-10-23

### Fixed
- Clicking a tab cut off at the right edge of the tab strip now brings it fully into view, close button included, on the first click. The scroll used to stop short whenever it started from the far left, because the left scroll arrow appearing mid-scroll narrowed the strip.

## [0.4.241] — 2026-10-23

### Fixed
- Clicking a file link in the transcript no longer replaces the whole app window with that file. File paths now open in their default app, runnable files are revealed in Finder instead of being opened, web links go to your browser, and the window only ever shows OmniFex itself.
- The MCP server ⋯ menu no longer offers **Authenticate** or **Re-authenticate** for a server whose sign-in is held by a cloud session's MCP proxy (Claude Code 2.1.309 reports this). claude.ai connectors keep **Authenticate**.

### Changed
- Reviewed Claude Code 2.1.309 against OmniFex

## [0.4.240] — 2026-10-22

### Added
- MCP server rows in the Session context panel now have a ⋯ menu with **Authenticate**, **Re-authenticate**, **Enable** and **Disable** — the actions the terminal's `/mcp` screen offers, which chat mode could not reach. Authenticate opens the server's sign-in page in your browser and the row updates when the CLI reconnects. Sign-in actions are hidden in the web client, where the sign-in redirect cannot return.

### Fixed
- Opening an external link through the desktop platform bridge passed an object instead of a URL, so the browser never opened; it now passes the URL and refuses anything that is not http or https.

## [0.4.239] — 2026-10-22

### Fixed

- The project page now lists sessions by most recent activity instead of creation time, so resuming an older session moves it to the top.

## [0.4.238] — 2026-10-22

### Fixed
- A mid-session model switch the CLI refuses (for example a model the account cannot use) now restores the previous model in the picker and shows the reason, instead of looking applied
- The transcript's model-change marker names the model an alias resolved to, e.g. `opus (claude-opus-5-5)`
- Model switches no longer log a false failure when the API takes 10–15 s to confirm the model (CLI 2.1.307 waits up to 15 s)

### Changed
- Reviewed Claude Code 2.1.307 against OmniFex

## [0.4.237] — 2026-10-21

### Added

- An **All** chat format alongside Compact and Verbose. It shows everything Verbose does plus the message kinds set to "Never" in Appearance settings, without changing those settings.

### Fixed

- Account usage refreshes promptly again on Claude Code 2.1.305 and later. `/usage` now puts an "f to fix" hint in front of its footer whenever one of its suggestions can be applied, and OmniFex stopped recognising the footer — accounts without rate-limit windows waited out the full timeout on every refresh, and the last usage table lost its end boundary.
- The Session context panel's free-space row is matched by the stable row id Claude Code 2.1.304 added, with the English label kept as the fallback for older versions. The new "(rate limited until …)" `/usage` banner is recognised as a stale render.

### Changed

- Reviewed Claude Code 2.1.303 through 2.1.306 for changes affecting OmniFex.

## [0.4.236] — 2026-10-17

### Fixed

- Sessions that spawn fork subagents no longer overstate their cost. Claude Code 2.1.302 turned fork subagents on for the sessions OmniFex runs, and each fork's transcript carries a copy of the parent's turn that started it; that turn was priced twice — in the session and again under the fork. Each API request is now counted once across a session and all its subagents, in the session cost, the Cost Report and unlogged-spend reconciliation.
- Tabs no longer stall or show day-old dates and hidden messages after a compaction. Claude Code can re-append an earlier compacted stretch of the conversation under the same record ids; OmniFex now keeps the first copy and drops the repeats.
- A Claude process restarting (including after `/compact`) no longer redraws every message in the tab. Rows are now keyed by record identity rather than position.

### Changed

- Brain search results on large notes now show the sections and lines that match the query, instead of whatever came first.
- Renderer stalls of two seconds or more are logged to the app log, to diagnose freezes after compaction.
- Reviewed Claude Code 2.1.301 and 2.1.302 for changes affecting OmniFex.

## [0.4.235] — 2026-10-15

### Fixed

- Session transcripts no longer balloon in auto mode. Claude Code 2.1.300 started writing a copy of every API request into the session file — up to 256 KB per model call in auto mode. OmniFex now turns that off for the sessions it starts, and skips those records when reading any transcript, so opening a session, listing projects, usage, summaries and the Brain no longer pay for them.

### Changed

- Reviewed Claude Code 2.1.297 through 2.1.300 for changes affecting OmniFex.

## [0.4.234] — 2026-10-13

### Fixed
- Long sessions no longer freeze the window. A new record in any tab used to redraw every message in it and re-parse its markdown, which on a ~4,600-record transcript blocked the UI for over a second per record (5.6s at worst), even when that tab was in the background. A record now redraws only its own message, plus the tool call whose result it carries.

### Removed
- An unused transcript list component.

## [0.4.233] — 2026-10-09

### Fixed
- OmniFex's own Claude runs (session summaries, Brain indexing and curation) no longer pile up as a bogus `omnifex-summary-scratch` project. Their cleanup had silently missed since June because macOS's temp folder is a symlink, leaving thousands of transcripts in each account. Opening that project showed "No Claude account is configured".
- Spend from those runs is now attributed in the Cost Report as OmniFex/Session summarization, OmniFex/Brain index and OmniFex/Brain curation, instead of a raw `/private/var/folders/…` path.
- Brain spend for Aug 13–26 was counted twice; the duplicate rows are removed.
- Sonnet 5.5 cache reads are priced at $0.10/M from 2026-10-09, matching CLI 2.1.296.

### Changed
- Internal transcripts are never kept. Each is priced into the cost history and deleted as the run finishes; an hourly sweep does the same for any left behind, including the existing backlog on first launch.

### Removed
- The internal-transcript archive and its "OmniFex's own transcripts" panel in Brain settings. Only the spend record is kept now.

## [0.4.232] — 2026-10-09

### Added
- Agent step progress. OmniFex now loads a small bundled Claude Code mod into every session that gives Claude and its agents a progress tool. An agent that reports its steps gets a bar that fills step by step, with a line like `4/6 · Read session-cost.ts`; one that doesn't keeps the sweeping bar. The main session's own report shows beside the turn clock (`turn 1m 12s · 2/5`) and as a one-line "Progress 2/5" entry in the transcript. Switch it off in Settings → General → Agent step progress.
- An agent's expanded log names each step it reported (`2/5 · Ran the tests`) instead of repeating the progress tool's name.

### Changed
- Expanded agent and shell rows show everything, wrapped: an agent's full brief, and a shell's full description above its output. The collapsed row stays a one-line summary.
- A finished agent with no step log says so ("kept only while the app is open") instead of "Waiting for first progress event…".

### Fixed
- Agent rows appeared only once the agent had finished, already full. A subagent's live messages were being dropped on their way to the window; they reach it again, so rows appear at launch and fill as the agent works.
- Shell commands a subagent ran in the foreground showed up as extra agent rows. They are steps of that agent, and no longer get a row of their own.
- Long text in expanded agent and shell rows was cut off at the edge in narrow windows and on touch devices.

## [0.4.231] — 2026-10-08

### Added
- Agent rows in the `agents` popover show live run stats for each subagent: context fill, context tokens, cost and a time that ticks every second, read from the agent's own transcript. A thin bar under each row sweeps while it runs and turns green when it finishes, red if it failed.
- The `agents` readout reads `done/total` while agents run, and the popover header totals the cost of the agents shown.
- Hooks editor: a "Block on failure" switch on command hooks, so a hook that can't start, times out or errors blocks the action instead of letting it through. Hidden on events where Claude Code ignores it.

### Changed
- Live session cost is now computed for every account, not only cost-based ones, so subscription accounts get per-agent figures too (shown as `≈$`, the API-rate equivalent). The account widget still shows a dollar figure only for cost-based accounts.
- What an agent is doing right now moved from the collapsed row into its expanded log.
- Reviewed Claude Code 2.1.295 against OmniFex.

### Fixed
- Cancelling an update while it waits for sessions to finish returned a red "Retry" button that did nothing. It now goes back to "Install Update", and Retry after a genuinely failed install retries from the already-downloaded file instead of trying to download it again.

## [0.4.230] — 2026-10-08

### Changed
- Clicking a tab that is cut off at either edge of a crowded tab strip now scrolls it fully into view, as does switching to it by shortcut or opening a new tab.
- The new-tab (+) button sits outside the scrolling tab strip, so it stays reachable however many tabs are open.
- Reviewed Claude Code 2.1.294 against OmniFex: no wire changes, nothing to adapt.

### Fixed
- README appearance line updated for hex accents, card border and corner settings, and the retired palette.

## [0.4.229] — 2026-10-08

### Added
- Appearance › Message kinds › **All cards**: settings that apply to every card — default view mode, card border opacity (default 20%) and corner radius (default 12px) — with a live preview card.
- Hidden events: border opacity and corner radius sliders.
- A `Hook progress` message kind, so a hook's mid-run output is no longer an unrecognised row.

### Changed
- Card borders are subtler by default (20% of the accent color, was ~33%).
- The kind editor is laid out as compact label-and-control rows with one inherit/revert marker per row, roughly halving its height.
- The expanded Hidden Events card body sits just above the chat background instead of a shade darker.
- Hook rows are hidden by default through their message kinds; switch them on from Message kinds.

### Removed
- The Global tab (its settings moved to All cards) and the Palette tab — every color is now a hex value; saved palette names convert on load with the same color.
- The live-overlay "Hide …" filters (three did nothing, the fourth duplicated the hook kinds) and the "Show message kind label" option, which did nothing — the kind label always shows.

## [0.4.228] — 2026-10-08

### Added
- Chat: a pale marker dot on the transcript's right edge shows where auto-scroll's follow threshold sits — on screen means following; it turns hollow once you have scrolled away.
- Pricing for Claude Haiku 5.5 ($0.10/$0.50 per MTok, 1M context), the new default Haiku. It was previously priced through the legacy Haiku row at 2.5x.

### Changed
- Brain indexing and curation now run on the `sonnet` and `opus` aliases, so they move to each new model as the CLI ships it; the spend ledger records the model that actually billed.
- Chat auto-scroll follow distance now defaults to 300px (was 200px).
- Claude Code changelog reviewed through 2.1.293.

### Fixed
- The Brain's MCP server registration in a Claude config now always names the installed app, never a development checkout. A dev build used to write its checkout there, so every Claude session kept the checkout's SQLite module loaded and `npm test` overwrote it underneath them: macOS killed processes for an invalid code signature (crash reports several times a day) and the pretest step fell back to a slow source build. The test scripts now also delete the module before rebuilding it.
- Chat auto-scroll could stop following mid-turn when a tall message or a batch of tool cards landed right after an automatic scroll. Only your own scrolling (wheel, trackpad, touch, keys, scrollbar, navigation buttons) can now turn following off.

### Removed
- The one-time Brain spend backfill migrations (v20/v21), which every install has already run.

## [0.4.227] — 2026-10-07

### Added

- **View changes for worktrees.** Each worktree badge's popover — in the branch status bar and the header widgets — now has a View changes button that opens the diff viewer on that worktree, labelled with its branch. Previously only the session's own checkout could be opened, so untracked or edited files in a worktree were counted but unviewable.
- **Projects skeleton on first load.** A new Projects tab shows a skeleton until the project list first arrives, instead of flashing the "No recent projects" card and swapping it for the table a moment later.

### Fixed

- **Diff viewer file colors match the branch widget.** The file tree had the two colors swapped (modified amber, untracked green). Changed files are now green with the pencil-file icon and untracked files amber with the plus-file icon, from one shared style used by the branch widget, the tab status popover and the diff tree. Added, deleted and renamed files keep distinct icons in the changed color.

## [0.4.226] — 2026-10-06

### Added

- **New Project** on the Projects page: pick a parent folder and a name in a native save dialog, and OmniFex creates the folder and opens it through the usual account flow. Desktop app only.
- A tool call waiting on auto mode's permission check shows a pulsing "checking permission" chip on its row, and the status bar's `perms` readout reads `checking` until it clears (Claude Code 2.1.292).
- Running subagents show the model they are on, before they finish.
- The agents popover leads each subagent with its purpose; live activity and stats sit on a second line, and expanding a row shows the dispatch prompt.

### Changed

- Closing the last tab lands on a fresh Projects tab instead of an empty "No projects open" screen.
- Reviewed against Claude Code 2.1.292.

### Fixed

- The live session cost readout froze at its first value (often $0.00) in remote mode.
- The hidden-events header undercounted thinking: bursts with no visible thinking text were missed, so four bursts read "thought once".
- Claude Code 2.1.292's permission-check status messages no longer show up as "System (other)" lines in the transcript.
- Narration from a resumed or nested subagent now reaches its own row in the agents list instead of being dropped.
- Patched dependency security alerts, including the MCP SDK, proxy-addr, source-map-js, js-yaml, qs, undici and others.

## [0.4.225] — 2026-10-06

### Changed
- Lima viewer: Docker container tiles are far more compact — start/stop sit in the tile header, image/status/ports are tight labelled rows instead of boxed pills, and wide windows show three columns, so a VM with a dozen containers fits without scrolling. Image and container names wrap instead of truncating.

## [0.4.224] — 2026-10-06

### Added

- **Live reply** message type: Claude's reply while it is still streaming in gets its own card — dashed and amber by default, titled "Live reply" — and can be restyled in Settings → Appearance like any other message.
- **Narrow centered** card alignment, indenting a card equally from both sides.

### Changed

- The OmniFex daemon keeps session events in memory only. A reconnect it cannot catch up, or one across a daemon restart, reloads the transcript from Claude Code's own session file instead. `~/.omnifex/sessions/` now holds only each session's small `.meta.json`, rather than an event log that grew without limit.
- Session status and turn changes are recorded in the app log, for diagnosing a stuck session.

### Fixed

- A session that had entered a worktree no longer restarts as a blank conversation after the app or daemon restarts. OmniFex now finds the transcript Claude Code moved into the worktree's project folder and resumes it.

### Removed

- The unused `history.get` remote protocol method.

## [0.4.223] — 2026-10-06

### Added

- Updates popover: "Mark <version> as checked" clears the Claude Code drift dot once you have read a changelog review, without needing a new OmniFex build. With nothing marked, the version this build was reviewed against applies.
- Updates popover shows when a checked Claude Code release has not yet shipped in a build ("2.1.291 checked · this build was checked against 2.1.289").

### Changed

- The changelog review now starts from the last release marked as checked, so a marked release is never reviewed twice.
- Reviewed Claude Code 2.1.290 and 2.1.291 against OmniFex: no changes needed.

## [0.4.222] — 2026-10-06

### Changed
- Chat auto-scroll now uses a single setting, "Follow new messages within (px) of bottom" (default 200px), replacing the separate stop/resume distances. The old settings are removed from the database.

### Fixed
- A session whose transcript the CLI moves mid-session (when Claude enters a worktree with `EnterWorktree`) no longer goes blind: the chat keeps receiving messages, final answers keep their styling, prompts stay in order, and tool calls after the move appear.
- The subagent bar and the session cost meter also follow a moved transcript; the cost no longer drops to $0 after the move.

## [0.4.221] — 2026-10-05

### Added
- Slash-command picker: **Plugin**, **MCP** and **OmniFex** command types, each with its own tab and badge. Plugin commands and skills (`plugin:name`) and MCP prompts (`mcp__server__prompt`) no longer fall under Claude, which now holds only Claude Code's built-ins.

### Changed
- Slash-command picker tabs appear only for types that have commands, and the default order follows the tabs: Project, User, Plugin, MCP, OmniFex, Claude.
- Command names in the slash-command picker use a smaller font, matching the descriptions.

## [0.4.220] — 2026-10-05

### Added
- Slash-command picker columns (Command, Type, Description) sort on a header click: ascending, descending, then back to the default order.

### Changed
- The slash-command picker lists Project, then User, then Claude commands (OmniFex's own last), on every tab and while filtering. An exact name match still comes first.
- Descriptions in the slash-command picker use the column's full width instead of being cut at 60 characters.

## [0.4.219] — 2026-10-05

### Changed
- Stop no longer discards queued prompts. The queue is held instead: nothing sends until you pick **Resume queue** or **Send now** on a single prompt.
- The post-compaction directive is shorter: it asks the model to re-read only the sources it is about to rely on, and no longer tells it to carry on with work or quote what it re-read.

### Fixed
- The permission-denied card's **Approve & retry** stayed disabled forever after one click. It is now disabled only while the turn it started is running.
- A retry from the denial card queued behind prompts typed after it; it now goes to the head of the queue.

## [0.4.218] — 2026-10-04

### Fixed
- The question card's collapse button is reachable again. Its copy/view buttons sat on top of it, so a question couldn't be collapsed to read the turn behind it; they now sit in the header just before the collapse button.

## [0.4.217] — 2026-10-04

### Added
- Session popover: clicking a context event in Recent events (a "+Nk of context" or "Compacted" row) scrolls the chat to the prompt that caused it and briefly highlights it.

### Changed
- Session popover: Recent events is a collapsible section like Details. Details now starts open and Recent events starts closed; each remembers what you last chose.
- A compaction shows as its own line — what triggered it, how far context shrank and how long it took — instead of a generic "system" card.
- A turn's result and a session's start render as regular transcript lines with their own Appearance settings (Turn result, Session start), in place of the raw `cli-stream-result` / `cli-stream-init` badges.

## [0.4.216] — 2026-10-04

### Fixed
- Session context panel: plugins and mods are grouped by the scope Claude Code recorded when they were installed, instead of a guess from their folder. A plugin installed from a local folder marketplace no longer lists under "Other", and a plugin installed for this project as well as user-wide shows as Project.

## [0.4.215] — 2026-10-04

### Added
- Session context panel: a Refresh button in the panel header, beside the close button, that reloads plugins (re-running each mod's session start) and re-queries MCP servers.

### Changed
- Session context panel: Mods, Plugins and MCP servers use the same compact layout as Instructions — scope groups with counts, rows led by a status dot, and details that open inline.
- Session context panel: section headings are header bands ending in the same up/down expander as collapsible chat cards, so they no longer look like the groups inside them. Every heading shows its count, in brackets.
- Side panels take the Lima page's two-tone look: a muted title band over a tinted body.
- Plugin rows tag only the marketplace a plugin came from, and built-in plugins carry no tag.

### Fixed
- The MCP servers heading showed no count for a session opened from its transcript; it now counts the servers the CLI reports live.

### Removed
- The separate Refresh buttons inside the Plugins and MCP servers sections, and the duplicate "Session context" line inside Instructions.

## [0.4.214] — 2026-10-04

### Added

- Mermaid diagrams in the transcript. A ```` ```mermaid ```` block in a reply is drawn as a diagram, with a Diagram/Source toggle and an action bar to download SVG or PNG, copy the image, copy the source, or expand it.
- Full-window diagram viewer: pan, zoom (wheel, pinch, buttons), fit and 100%, and click a box in a flowchart to highlight its connections.
- Exports are always drawn in the light theme on white, so they drop into documents cleanly whatever the app theme.
- Sessions are told that OmniFex draws Mermaid, so Claude reaches for a diagram when a process or system is easier to show than describe. Resumed sessions pick this up after their next compaction.

## [0.4.213] — 2026-10-04

### Changed
- Hidden Events groups are now a single card: the "N Hidden Events" bar is its header and the expanded events sit inside its body, inset on both sides, instead of hanging off a white side rail. A configured background colors the header; a configured border outlines the whole card.
- Collapsible cards (Context and similar) now match it: the up/down chevron sits at the right edge of the header, with the copy/view buttons just before it.

### Fixed
- The copy/view buttons on collapsible cards sat low and covered the expand chevron; they are now centred in the header, and clicking them no longer expands the card.

## [0.4.212] — 2026-10-04

### Added
- Session context panel: one side panel with Mods, Plugins, MCP servers and Instructions sections, replacing the separate MCP, Plugins and Session context panels. Sections start collapsed and remember what you open. The MCP unread badge now sits on the Session context button.
- Mods (Claude Code 2.1.287+ plugins that run code inside the CLI) are listed first, each tagged with what it can do — approves or blocks tool calls, rewrites prompts, sends prompts, runs processes, network access, calls models, writes files — read from Claude Code's own `plugin validate`, plus the mod's current status line. Built-in plugins are grouped on their own.
- The context popover sums up what is loaded (`1 mod · 14 plugins · 2 MCP servers`) and opens the panel.
- A switch in Settings › System Prompts › Compactions turns the post-compaction prompt off without losing your edits.

### Changed
- The plugin list is read from the session's start-up record instead of asking Claude Code to reload plugins, which re-ran every mod's start-up code just to show the list. Reload happens only from the panel's refresh button.
- The status bar's context size and 5-hour / weekly usage pulse when they turn red.

### Fixed
- Lines a mod writes or flashes up now appear in the transcript under the mod's name, and the rest of a mod's traffic is hidden by default, instead of drawing orange "Unrecognized record" cards.
- The Instructions section no longer claims a session "predates instruction tracking" before its first prompt.
- Clearing the post-compaction prompt never turned it off — a blank box sent the shipped default. The new switch is how it is turned off.

## [0.4.211] — 2026-10-02

### Added
- Status bar `account` readout, first in the bar: the account's color, a shield, and its 5-hour / 7-day usage (or the session's cost). A `session` readout closes the bar with the session's state and context size. Each opens the same popover as its header card.
- New session button in the session header, beside the back button.
- "Restart in Bypass" in the permission picker. Claude Code refuses to switch into bypassPermissions mid-session unless the session was launched in it; the picker now says so and offers the restart.
- The working-tree diff viewer's file list and old/new split are resizable.

### Changed
- Trial header layout: the account and session cards are hidden; the status bar sits in the header row beside the back button, with the branch on a second bar under it.
- The prompt-cache countdown no longer reads "refreshing" for a whole turn. It re-anchors on every model call, so a permission prompt left waiting visibly runs the cache out.
- Reviewed Claude Code 2.1.288 against OmniFex: no wire changes that reach OmniFex, no action needed. The "CLI ahead of review" badge clears for 2.1.288.

### Fixed
- A permission-mode switch Claude Code refuses now rolls back and shows an error, instead of the picker showing a mode the session is not in.
- A queued prompt's echo no longer lands above the previous turn's final reply.
- Settings no longer flashes "Saved" when opened.

## [0.4.210] — 2026-10-02

### Added
- Status bar `agents` and `shells` readouts. Each pulses while anything of its kind is running and opens a popover listing the rows, with its own "Clear done". Agent rows are tagged `fg` or `bg` to show whether the turn is waiting on them.
- Copy button on every fenced code block in the transcript — plain and language-tagged fences, not just markdown ones. Copies the block exactly as written.

### Removed
- The subagent strip under the transcript. Its rows now live behind the status bar readouts.

## [0.4.209] — 2026-10-01

### Added
- Background shells and Monitors now appear in the subagent bar beside subagents, under a "Background:" header. Opening a row shows the tail of the command's output — read from Claude Code's `get_task_output` (CLI 2.1.287+), refreshed every 2 seconds while the command runs, as plain text with color codes stripped. Nothing is read while a row is closed. Ended shells stay listed until cleared, like finished subagents.

### Changed
- Reviewed Claude Code 2.1.287 against OmniFex: no regressions.

## [0.4.208] — 2026-10-01

### Fixed
- The Lima tab no longer floods syspolicyd: `limactl` was spawned by bare name every 5 seconds, and on macOS each PATH miss created a throwaway process that syspolicyd logged (~3.5M lines a day). Every child process OmniFex starts now runs by absolute path — user-installed tools via a shared resolver that picks up tools installed after launch, system tools (`afplay`, `ditto`, `launchctl`) spelled out in full.
- Version probes and the login-shell PATH lookup no longer go through `/bin/sh`, one process fewer per call.

### Changed
- The Lima tab polls only while it is visible — the active tab, window not hidden, machine awake — and refreshes the moment it comes back. Containers refresh every 15 seconds instead of 5.
- A lint rule now rejects bare command names, shell command strings and `shell: true` in the main and daemon processes.

## [0.4.207] — 2026-09-30

### Changed
- Cost Report: the header now explains that sessions in auto permission mode read low against the billing console — the auto-mode permission classifier makes a Sonnet call per tool use (about 1¢ each) that the CLI records nowhere OmniFex can see.
- Reviewed Claude Code 2.1.286 against OmniFex: no wire changes, no action needed. The "CLI ahead of review" badge clears for 2.1.286.

## [0.4.206] — 2026-09-30

### Added
- Queued prompts can be edited in place: click a prompt's text to edit it; Enter or clicking away saves, Shift+Enter adds a newline, Escape discards. While the next prompt in line is being edited, the queue waits, and it sends as soon as the edit closes.

### Fixed
- The queued-prompt model badge now names the model the prompt will actually run on (e.g. "Opus 5.5 *"), matching the model picker, instead of the CLI's raw "Default (recommended)".
- The prompt queued after `/compact` can now be edited or removed on its own; removing it used to clear other queued prompts too.

## [0.4.205] — 2026-09-29

### Added
- A **Live-only** section in Settings → Chats appearance for messages the CLI sends on the live stream but never saves, so they are gone after a reload: notifications, hook events, permission denials, thinking-token totals, rate-limit notices, and the model / effort / permission change markers. These rows draw with a dashed border by default.
- CLI bookkeeping messages (background-task snapshots, dev intent, per-turn effort, elicitation complete, session metadata, live session name) are now kinds in the Live-only section, hidden by default. Switch any of them on to see what the CLI sent.
- A **Repeats** choice (Collapse / Show all) on kinds that repeat themselves. Thinking tokens and snapshots keep the last of each run; the live session name and per-turn effort show only when their value changes.
- A session whose sign-in has expired is flagged with a red shield on its account badge, and restarts on its own once the account is signed in again (unless a turn is running).

### Fixed
- Claude Code 2.1.285's new live session-name message no longer shows as an "Unrecognized record" card.
- The verify script wrote each gate's log to the wrong path.

## [0.4.204] — 2026-09-29

### Changed
- Settings save the same way on every tab: each change is saved as you make it (typed fields when you leave them), and a **Saved** / **Couldn't save** banner under the tab strip reports the real result. Routine "… updated" toasts are gone; toasts remain for one-off actions such as import and reset.
- Proxy settings save as you change them, like every other setting. The Save button is gone.
- Auto-recap now waits 10 minutes by default, up from 5. A delay you've already set is kept.
- Rate-limit updates no longer write a debug entry to the app log for every event. They were the noisiest source in the Log tab; the data itself is unchanged in the rate-limit snapshots.

### Fixed
- Picking a Claude installation in Settings → General is saved. It used to wait for a Save button that only appeared on the Proxy tab.
- A setting that fails to save now says so. Theme, font, tab strip, Chats appearance, context gauges, auto-scroll, Log switches, rate limits, and account and path-rule changes all used to drop a failed write silently, and several confirmed "updated" before the write had finished.

## [0.4.203] — 2026-09-29

### Changed
- `/recap` output (the Recap button and auto-recap) now appears as an Away summary card, in the transcript's body font, instead of as monospace command output. It follows the Away summary kind's appearance and visibility settings.

## [0.4.202] — 2026-09-29

### Added
- Per-message-kind visibility in Settings → Appearance: **Always**, **Verbose only** or **Never**. Never removes a kind from the transcript in both view modes. It replaces the "Hide in compact mode" switch; existing settings carry over.

### Changed
- Auto-recap now counts down from the session's last message rather than from the end of the turn, and waits while background agents or shell tasks are still running.
- Session-title rows appear only when the session's effective title changes. The CLI's repeated, unchanged title records no longer stack up in the transcript.

### Fixed
- A prompt that quotes slash-command output (for example, a pasted transcript line containing `<local-command-stdout>`) no longer renders as command output showing only the quoted text.
- Blank gaps between transcript rows: attachment and bookkeeping records now count in "Hidden Events" groups, and rows with nothing to show no longer take up space.

## [0.4.201] — 2026-09-28

### Added
- Permission-denied card for actions auto mode blocks without asking: **Approve & retry**, **Always allow…** (an editable rule saved to the project's `.claude/settings.local.json`, applied to the running session), and **Ask me instead of auto mode**. When the safety classifier is unavailable the card says so and offers a plain Retry. The card is rebuilt after a reload.
- **Recap** button under the chat-format toggle, which runs the CLI's `/recap`.
- Automatic recap: when a turn finishes and you haven't replied, `/recap` runs once after a delay (General → Chat; on by default, 5 minutes).
- Sonnet 5.5 is labelled and colored as its own model in the Cost Report, and can be pinned in the model picker.

### Changed
- General settings are grouped into titled sections: Appearance, Tabs, Chat, Notifications, Context & cache, Claude Code.
- Claude Code changelog review watermark advanced to 2.1.284.

### Fixed
- A permission request the CLI withdraws (for example on an interrupted turn) no longer leaves a stale card on screen, or hides later requests queued behind it. This applies on the desktop and over OmniFex Remote.

## [0.4.200] — 2026-09-28

### Added
- Stop-hook summaries render as their own "Stop hooks" card — each hook by file and duration, plus any error and whether one blocked the turn from ending — instead of the "System (other)" catch-all. Styleable under Appearance like any other kind.
- An input-queue dequeue row says how long the input waited behind a running turn, when it waited a second or more; a removed input says why (absorbed mid-turn).

### Changed
- `queue-operation` rows read "Input queue: …" instead of "Background: …", and the Appearance kind is now "Input queue". They trace the CLI's input queue — prompts, task notifications, agent messages — not background tasks.

## [0.4.199] — 2026-09-28

### Added
- The compact-mode "Hidden Events" bar can be restyled under Appearance → Message kinds → Hidden events: background, border, header text and detail text colors, each a hex with optional alpha.
- Hidden-events text left unset turns light or dark automatically to stay readable on the background you pick, judged against the current theme for translucent colors.
- An Expand all / Collapse all link above the Appearance message-kind tree.

### Changed
- The Appearance message-kind tree opens with every category collapsed.

### Fixed
- The copy button in a message card's header works on every card again. It silently did nothing on cards using the default action bar (system notices, rate-limit rows, attachments); records with no readable body now copy the same JSON the viewer shows.

## [0.4.198] — 2026-09-28

### Fixed
- Slash commands no longer render twice in a live session — the typed prompt and the command card now collapse into the command card, for skill, custom and built-in commands alike.
- Turns started by a skill or custom command are counted as turns again: turn duration, per-turn context deltas, thinking-token counts and "jump to my last prompt" no longer skip them or fold them into the previous turn.
- A session opened with a slash command suggests its name from the command (`/timesheet-review`), not the CLI's raw envelope.

## [0.4.197] — 2026-09-27

### Added
- **Max tab width** in Settings › General, beside tab density. Tabs size to their names up to that width (250px by default, adjustable from 160 to 480) and past it the project and session names end in an ellipsis, so a long session title no longer stretches its tab across the strip.

### Fixed
- Skills installed as symlinks — a folder under your skills directory that links into a repo — are listed as User or Project skills again instead of being labelled Claude. Symlinked custom slash-command files are picked up too, and a broken link is skipped rather than failing the list.

## [0.4.196] — 2026-09-26

### Added
- **Local command output** has its own entry in Appearance. Claude Code 2.1.283 records what a slash command such as `/usage` or `/cost` prints as a system message; it used to land in "System (other)" with its raw `<local-command-stdout>` tags showing, and now renders as clean command output.

### Changed
- Copy and view-raw-JSON buttons sit in the card header, centred with its icon and title, instead of hanging over the card's corner.
- Slash commands and their output render as plain text inside their card, at the same size as other system cards, rather than as a second bordered card nested inside it.

### Fixed
- Every message card offers copy and view-raw-JSON; cards that did not ask for them explicitly had neither.
- Downloaded updates no longer pile up in the temporary folder, about 140 MB each. Update archives for the version you are running, or older, are removed at launch, and the install no longer leaves an empty staging folder behind.

## [0.4.195] — 2026-09-26

### Fixed
- The usage widget's background refresh no longer starts every MCP server you have configured. Reading `/usage` launched Claude Code with all of them, only to close it seconds later, every five minutes; each server started by bare name made macOS create and assess a throwaway process per `PATH` entry, about 84 per refresh. The refresh now runs with no MCP servers, and shows the same figures.
- The usage widget now uses the Claude Code binary picked in Settings, like every other launch, instead of its own lookup.
- Finding the `claude` and `codex` binaries no longer runs `which` through a shell.

## [0.4.194] — 2026-09-26

### Fixed
- Git status badges no longer spawn a storm of short-lived processes. Every `git` call now runs by absolute path; a bare `git` made macOS create a throwaway process for each `PATH` entry before the real one, roughly eleven per status read, each one extra work for `syspolicyd`.
- Branch and change badges stop polling once the window that showed them is closed. A watch now belongs to the client connection that opened it and pauses when that connection closes; a reconnecting window reports its visibility again.

## [0.4.193] — 2026-09-25

### Added

- **Side chat.** Ask Claude something about the session without derailing it — Claude Code's `/btw`. A side-chat button in the composer (or `/btw` on its own) opens a panel beside the transcript; `/btw <question>` opens it and asks straight away, even while a turn is running. Answers come from the conversation so far, use no tools and are never added to the session. The thread lasts until you close it or the session ends, and follows the session to a reload and to the iPad. Closing the panel with a question still waiting cancels it. Not available for Codex sessions.
- **Spend Claude Code keeps out of the transcript now reaches the Cost Report.** Side questions, session-title generation and other calls Claude Code runs without writing them to the session file used to cost money the report never showed. OmniFex now reads Claude Code's own running token totals for each session, prices the part no transcript records the same way as everything else, and adds it to that session's project and account on the next hourly cost sweep.

### Changed

- **Far less background git.** The branch and changes badges used to run `git` for every open tab every three seconds, whether or not anyone was looking. Tabs on the same repository, including its worktrees, now share one reader, polling runs only while a tab is actually on screen (paused when the window is hidden or minimised and when the screen is locked or the Mac sleeps), and the worktree list is re-read only when worktrees change. In a typical six-tab setup that is 1 git process per poll instead of 10, and none while hidden. On macOS each of those processes also cost two system-log errors, which were crowding older history out of the log.

### Fixed

- **A poll no longer triggers a second poll.** Reading git status rewrote the repository's index, which the watcher saw as a change and read again. It now reads without taking optional locks.

### Removed

- **Copy conversation** (Copy as Markdown / Copy as JSONL). Its slot in the composer now holds the side-chat button.

## [0.4.192] — 2026-09-25

### Added
- Status bar: the model/effort readout now leads with a glyph, and the permissions readout with a shield that means "permissions" whatever the mode. The whole permissions readout — glyph, label and mode name — takes the mode's color.

### Fixed
- Status bar: the "thought" readout now tallies every thinking burst since the last prompt, not just the most recent one, and hides when the latest turn did not think instead of showing the previous turn's figure.

## [0.4.191] — 2026-09-24

### Added

- **Auto effort.** The effort picker now leads with **Auto**, which sends no level and lets Claude Code use the model's own default. That default differs by model (Opus 5.5 runs at Medium, others at High), so no fixed level could stand in for it. Auto is always offered, including for models with no effort levels of their own, such as Haiku, and it works as an account default, on the new-session form and mid-session.

### Changed

- **Effort descriptions no longer name models.** Which levels a model accepts comes from Claude Code's own model list, so the descriptions now say what each level does rather than which models support it.

### Fixed

- **Two Claude Code 2.1.282 records would have drawn "Unrecognized record" cards**: the API-request records Claude Code can now write into a session file (one per model call, off by default), and a notice sent whenever a session's published artifacts change. Both are now recognised and kept out of the transcript.

## [0.4.190] — 2026-09-23

### Fixed

- **Bypass mode approved the commands Claude Code insists on asking about.** In bypassPermissions, Claude Code still stops for its own safety checks, such as `rm -rf "$(pwd)"` or a write that escapes the project through a symlink. OmniFex answered those automatically with "allow", so the one question meant for a person never reached one. They now show a permission card. Everything else in Bypass is still approved without asking.
- **MCP servers that asked a question left the session stuck.** When an MCP server needed input mid-tool-call, Claude Code handed the question to OmniFex and waited, but nothing answered it and an "Unrecognized record" card appeared instead. The question now opens a dialog: a form built from the server's own fields, or, for a browser sign-in, the full address and an **Open in browser** button. Several questions wait their turn, one dialog at a time, and a question Claude Code withdraws closes on its own.
- **Two Claude Code 2.1.281 notices drew "Unrecognized record" cards**: the one saying effort changes will no longer keep the prompt cache, and the one confirming an MCP browser sign-in finished. Both are now recognised and kept out of the transcript.

### Removed

- **The hidden thinking on/off setting.** The Thinking picker was removed in v0.4.70, but an account default saved before then still turned thinking off. Fable 5, Fable 5.1 and Opus 5.5 now refuse to run with thinking off, so the setting is gone: thinking always follows Claude Code's adaptive default, and stored account defaults are cleaned up on upgrade.

## [0.4.189] — 2026-09-23

### Changed

- **The model picker leads with the newest version of each model.** Claude Code lists every version your account can use side by side, so the usual pick sat in a list of eleven. The main list now shows one row per family — for example Opus 5.5, Fable 5.1, Sonnet 5, Haiku 4.5 — plus your account default even when it is an older version. Older versions move under **More models**, ahead of the versions only OmniFex's pricing table knows. The new-session form and the account defaults picker behave the same way.

### Fixed

- **The model picker listed Opus 5.5 twice.** Claude Code's `opus[1m]` entry runs the same model as the account-default row and showed up as a second, identical "Opus 5.5". It is no longer listed.

## [0.4.188] — 2026-09-23

### Fixed

- **Sign in / Sign out failed with "claude binary not found" while Settings showed Claude Code installed.** Signing in and out, and the check of who is signed in, only used a Claude Code path explicitly saved in Settings → Claude Installation, not the install Settings detects on its own. Anyone who had never picked one got the error, and saw every account as signed out. They now use the same install Settings shows.
- **The Claude Installation setting was ignored by sessions.** Sessions, the model and slash-command lists, and session summaries each searched three fixed locations and never read the Settings choice. Every launch now uses the install picked in Settings if it exists, and otherwise finds one on `PATH`, under nvm, or in the usual install locations. The background server checks the same way at startup, so a Claude Code install that only Settings knows about no longer stops it from starting.

## [0.4.187] — 2026-09-23

### Changed

- **The account popover says who is signed in, and offers the matching action.** It names the account currently logged in to the session's config directory, or says **Not signed in**. With nobody signed in the popover offers **Sign in**; otherwise **Re-authenticate** and **Sign out**. Accounts that authenticate with an API key have no login email to read, so they show as not signed in even though their sessions work.
- **The refresh button beside the account badge also re-checks the account's identity**, not just usage. An expected email changed in Settings now shows up in an already-open session after one click, instead of waiting for the next login change.

### Fixed

- **Sign in and Sign out were missing for most accounts.** They only appeared for accounts with an expected email set in Settings, which most people never fill in. They now appear for every Claude account.

## [0.4.186] — 2026-09-23

### Added

- **Sign in and out of a Claude account from inside OmniFex.** The account badge in the session header gains **Re-authenticate** and **Sign out** (just **Sign in** when the account is signed out). Sign out runs Claude Code's own `claude auth logout` for that account's config directory and asks for a second click first, since it cuts off every session on that account. Re-authenticate runs `claude auth login` in a terminal window inside the app, which closes once the CLI reports success. A session already running keeps the credentials it started with and needs a restart to pick up a different account. Desktop only — the iPad client has no terminal to log in with.

### Fixed

- **Codex Sign out did nothing in remote mode.** The request went to the daemon, which has no Codex auth service, and came back as a silent no-op. It now runs in the app itself.

## [0.4.185] — 2026-09-23

### Added

- **Opus 5 and Opus 5.5 are separate picks.** Claude Code publishes one entry per model family and quietly moves which model it resolves to — the same `opus` entry was Opus 5 last week and is Opus 5.5 now, with no way to ask for either by name. The model menu gains a **More models** panel listing every model OmniFex knows a price for, and those pick a specific version. They are not checked against your account first, so one your account cannot use will fail when the turn runs; the models above the divider are the ones your account advertised.

### Changed

- **Models are named by version.** A menu entry called "Opus" does not say which Opus, and Claude Code puts the answer in the small print underneath. Entries now read **Opus 5.5** in the name, with the small print saying what the model is for instead of repeating it.
- **The model readout names the model that actually ran.** Claude Code's own label for an entry can lag what its servers serve — an entry called "Opus 5" answering as Opus 5.5 — which left the status bar and the session's summary line disagreeing on screen. The readout now follows the model that answered, unless you have just switched to something else and it has not run yet.
- **Model and effort are one control.** They are chosen together, and two readouts side by side spent a second label to say one word. The status bar reads `model Opus 5.5 High`, and effort is a panel inside the model menu.
- **"(1M context)" is gone from model names.** Every current model has a 1M window, so it distinguished nothing and took the widest label in a row that has to fit beside everything else.

## [0.4.184] — 2026-09-22

### Added

- **`/status` in a chat session.** Claude Code's status screen is a terminal view, so there was no way to see it from OmniFex. Typing `/status` now opens a dialog showing the same rows: CLI version, session id, how you are logged in and as whom, the model actually running, the MCP servers and which settings files were loaded. It reads them from the running session (Claude Code 2.1.280 or newer), with a Refresh button.
- **Missed session summaries catch up on their own.** Every five minutes OmniFex looks for sessions from the last two weeks that have been idle for ten minutes and have no summary, or have grown since theirs, and summarises a couple of them.

### Changed

- **A session with neither a name nor a summary now reads "No name"** on the project page instead of showing its opening prompt. The prompt made it look as though everything was fine when a session had never been named or summarised, which is how the two problems fixed in this release went unnoticed.
- **The context gauge knows each model's window.** Before a session reports its live figure, which on a resumed session is until its next turn, the gauge used to assume 200k for anything without a `[1m]` suffix. That was wrong for every model with a 1M window of its own: Opus 4.7 and later, Opus 5, Opus 5.5, Sonnet 5 and Fable. The window is now part of each model's entry in the pricing table, taken from Claude Code's own model list, and Settings › Pricing has a **Context** column for correcting one.
- **Auto-accept edits no longer approves writes Claude Code refused to.** In this mode Claude Code accepts edits inside the project itself and asks about the rest: writes outside the working directories and, from 2.1.280, writes that lead through a symlink to somewhere outside. OmniFex was answering those questions "yes" without showing you. They now show a permission card. One answer covers the folder: the card offers the whole folder as the rule, and for a symlink it grants the folder, the only answer that stops Claude Code asking again. Edits inside the project are still accepted silently, so switching to auto-accept keeps working even when Claude Code missed the mode change.

### Fixed

- **Session summaries were being killed on every restart.** Summaries ran when a session closed. In remote mode tabs outlive the daemon, so for most sessions the only close was the daemon shutting down, usually for an update. That started a summary per open tab and then exited, killing all of them. Some sessions were attempted and killed five times. Shutdown no longer starts summaries; the new catch-up sweep writes them once the next daemon is running.
- **The effort you pick before starting a session is now the effort it runs at.** It was only ever sent to Claude Code when changed mid-session, so a new session ran at the model's own default. Nobody noticed while that default was High, the same as the picker's. Opus 5.5 defaults to medium, so the picker read High while the session ran medium. Switching thinking off before starting was dropped the same way.
- **Opus 5.5 was priced as Opus 5.** It costs $4/$20 per million tokens, with cache reads at $0.20, against Opus 5's $5/$25 and $0.50. With no entry of its own it was matched to Opus 5, overstating every Opus 5.5 session by a quarter, and cache reads by two and a half times. Past costs are recalculated at the right rate on the next rescan. Cache reads in fast mode are still priced at the standard rate.

## [0.4.183] — 2026-09-22

### Added

- **A new session names itself from your first prompt.** Claude Code named its own sessions until 2.1.277 and has not since — across 534 transcripts, every version through 2.1.276 named nearly all of them and every version after named none — which is why sessions have been arriving blank in the tab strip and the session list. OmniFex now asks the CLI for the name itself, alongside the first prompt rather than after the answer: the name is what tells six open tabs apart while a turn is running, and one that arrives five minutes in has missed the moment. It runs once per session, never on a resumed conversation, and skips a first prompt that is a slash command or empty. A name you type always wins over a generated one, and generating one never interrupts or slows the turn. Sessions that are already open and unnamed keep the **Suggest** button from 0.4.181.

### Changed

- **The chat bar is shorter.** The buttons to the right of the composer sat two to a row, which made that block three rows tall — and since it was the tallest thing in the bar, it, rather than the box you type in, decided how much of the window the bar ate. Three to a row makes it two. The **chat format** toggle on the left moved its label above the control instead of beside it, which gives the composer back the width the label was reserving.

## [0.4.182] — 2026-09-21

### Changed

- The session status bar wraps now. Three pickers, the daemon glyph, the turn clock, the thinking burst and the cache countdown do not fit beside a session name in a narrow window, and the readouts had been squeezing to fit. They drop to a second line instead, and the name keeps whatever room it needs — it is the one thing on the bar that cannot be read from a glyph and a number, so it is no longer the thing that gives way.

### Fixed

- Indexing a note into the Brain is faster and cheaper. Every model call OmniFex makes on its own behalf was starting the account's full set of MCP servers and carrying their tool descriptions in the prompt, even though those calls are forbidden from using any tool. Measured on one call: about two seconds and seven thousand tokens of the prompt, paid the same whether the Brain was reading a two-megabyte transcript or a single line. Session summaries and the Brain's own curation pass were paying it too.

## [0.4.181] — 2026-09-20

### Added

- A **Suggest** button in the rename popover. Claude Code stopped naming sessions it is driven through on its own in 2.1.277, so sessions have been arriving unnamed. Suggest asks the CLI for a name from the session's opening prompt and puts it in the field for you to accept or edit — one call per click, nothing automatic, nothing on resume, and the button only appears once there is a prompt to name from. Saving goes through the same rename path a typed name does.

### Changed

- The model, reasoning effort and permission mode now sit on the session status bar, reading as `model Opus · effort High · perms Accept Edits`, and each opens its picker from there. They used to be buried in a popover on the session card, which is a strange place for the three controls most likely to change mid-session. The card keeps its summary of what is set and loses the row of controls.
- The five side panels — inspector, MCP, plugins, permissions and session context — now open over the transcript, one at a time, and can be dragged wider. They used to push the transcript and the composer 384 pixels to the left, which reflowed every message in the session just to look at a panel. The inspector's own header is gone; the panel frame supplies the title and the close button.

### Fixed

- Reopening a session whose process had died mid-turn showed it working forever. The spinner kept going and the tab kept claiming work was in flight, because whether a turn was running was being inferred from how the transcript happened to end — and a transcript that stops on a tool call looks identical either way. The session itself now tracks its turn: it opens when a prompt is sent and closes when the answer lands, the process stops, or you press Stop. A resumed session starts idle, which is what it is.
- Prompts you type are now marked as typed by a person when they are handed to Claude Code. The CLI's format asks a wrapper to say so explicitly and OmniFex never did, so from 2.1.277 — which began recording where each turn came from — every prompt was filed as machine-generated.
- The composer no longer shrinks the moment you start typing in a narrow window. An empty message box was measuring its own placeholder text as if it were content.

### Removed

- Terminal session mode. It ran the CLI's own full-screen interface inside a tab, and nothing it offered was still missing from the structured chat, which is where every feature since has landed. Removing it also removes the guesswork that caused the stuck-session bug above, since a terminal session gave OmniFex nothing to read but the screen. Terminal handling remains for reading account usage and signing in to Codex.

## [0.4.180] — 2026-09-19

### Fixed

- The message box now fills the composer's full height. The row of panel buttons to its right had grown tall enough to set the height of the whole bar, and the box stayed its own size and sat on the bottom edge of it — leaving a band of empty grey above where you type. It stretches to whatever that height is now, and the mode and output toggles sit at the top of the bar alongside the buttons rather than being pushed to the bottom. Typing still grows the box past that height and shrinks it back as before.

## [0.4.179] — 2026-09-19

### Added

- A side-by-side diff of everything you have changed in the working tree, opened from "View changes" in the branch chip or the compare button in the transcript's right-hand rail. A file tree on the left, the old file and the new one side by side on the right, each with its own line numbers and full syntax highlighting. Directories that hold only one directory collapse to a single row, so one edit buried five levels deep costs one line in the tree rather than five, and a filter box narrows it by any part of a path. Unchanged stretches between edits stay folded with a count of what is hidden and a control to open them, first to a wider margin and then to the whole file. It covers the transcript while it is open; the header and the composer stay where they are, so the session is still reachable behind it.
- The diff is taken against your last commit rather than against the index, so changes you have already staged are shown rather than silently reading as an unchanged file. New files that git is not yet tracking appear as all-additions instead of being left out.
- A session-context panel, opened from the bottom bar, listing what actually shaped the session: instruction files and their scope, nested memory, MCP servers, agents, skills, and deferred tools — in the order they arrived, with what is still in effect marked as such. The list comes from Claude Code's own record of what it loaded, not from looking for files named `CLAUDE.md` on disk, so files a filename search would miss are included and whatever the CLI starts loading next appears without an update here. A session that predates the CLI keeping this record says so, rather than showing an empty list that would suggest nothing shaped it.

### Fixed

- The file contents of an instruction file can be read in place from that panel, and the memories dropdown and file editor it uses are now reachable. Both had been built but were not mounted anywhere.

## [0.4.178] — 2026-09-18

### Changed

- The session status bar is now part of the session header rather than a strip tucked beneath it. It sits inside the header's own surface, framed by a few pixels of it on every side, and wears the same outline as the account, branch and session cards above it — so the whole header reads as one family of controls. The header's divider and its drag-to-resize handle moved to the bottom of that group, below the status bar, where they close it off; previously they cut across between the header and the bar. Dragging to resize the header behaves exactly as before.
- The session name in that bar now reads as one more readout alongside the turn clock and the cache countdown, in the same type as the rest of the row. It used to be the only thing on the bar with both its own size and its own typeface, which made it look like a title bolted on rather than a field in the set.
- The "thinking" bubble that appears while a turn is in flight now lines up with the message cards above it. It used to start hard against the left edge of the transcript, a gutter's width to the left of everything else.
- The context-size rail in the transcript gutter now stops level with the bottom of the last message and rounds off, instead of running past it and ending in mid-air.

### Fixed

- Two of the bundled typefaces, JetBrains Mono and IBM Plex Sans, were not fonts at all — the files shipped as web pages saved under a font's name, so choosing either of them silently fell back to a default face. Both are now the real thing, in the full weight range the app asks for and with the same character coverage as the other bundled faces. Every other typeface was already correct.
- Claude Code 2.1.276 writes a new kind of bookkeeping entry into its session files. OmniFex now recognises it as bookkeeping instead of drawing an "Unrecognized record" card for each one, which it would have started doing the first time you turned the CLI's memory feature on or off.

## [0.4.177] — 2026-09-17

### Changed

- The turn-duration readout in the session status bar is a clock now, in blue. It used to be a server-and-cog glyph, which is a smear at the size it is drawn and says nothing about a duration, and it sat in the same green as the daemon-connection readout immediately beside it — so the two ran together as one stretch of green text instead of reading as two separate facts. The daemon keeps green; the turn clock is blue; the thinking burst stays violet, and the prompt-cache countdown still goes amber then red as it runs down.

## [0.4.176] — 2026-09-17

### Added

- Tabs come in two densities, set in Settings → General beside the tab status indicators. Expanded is the two-line tab the last release introduced — the project name with the session's name beneath it. Compact drops back to a single line and moves the session name to the hover tooltip, for anyone who would rather fit more tabs across the strip than read what each one is doing. The session name is still resolved either way, so switching is purely a question of how much of the strip you want spent on text.

### Changed

- A chat tab's icon now carries the account it runs under. It used to be a generic speech bubble announcing that a chat tab was a chat tab — on a strip where nearly everything is a chat — with the account shown separately as a small colored square further along the tab. The bubble now takes the account's own color and holds the account's own mark, and the separate square is gone. One glyph answers the question actually worth asking at a glance, and each tab gets a little narrower. Tabs that are not chat sessions keep the plain icon and the account square, since there is no bubble there to fold an account into.
- Claude Code changelog review watermark moved to 2.1.274. Single release in range and no drift in anything OmniFex reads: the record-type map is byte-identical, hook events and control envelopes are unchanged, and every `/usage` anchor still matches. The one real change is on Claude Code's side — assigning a shell variable that can influence what a command executes (`IFS`, `BASH_ENV`, and now `BASH_SOURCE_PATH`) makes it ask permission instead of allowing the command outright, so a Bash rule you have allowed may start prompting on commands that set one.

### Fixed

- Pressing Stop left the session looking like it was still working. The marker Claude Code writes when you interrupt a turn is an ordinary user message as far as the transcript is concerned, so OmniFex read it as a prompt still waiting on an answer and held the turn open — the spinner kept going, and the tab kept claiming work was in flight, until something else moved. An interrupt now ends the turn, which is what it is.
- A long icon name in the tab status indicator settings ran out of its box and over the color swatch beside it. The default icon for the "Question waiting" state is long enough to do this on a fresh install, so the row has been wrong for everyone since the picker shipped. Names are now cut to fit. The same picker is used for message kind icons, which had the same problem.

## [0.4.175] — 2026-09-16

### Added

- Sessions have names on screen. Claude Code has been naming every session it starts for a while now — a short line written from your opening prompt — and OmniFex was reading that name in the Projects list and nowhere else. It now heads the status bar above the transcript, and a pencil beside it renames the session to whatever you want. The rename goes out over Claude Code's own rename channel rather than being recorded on the side, so it is the session's real name: it persists in the transcript, survives a restart, and shows up anywhere the session is listed. Sessions Claude Code never named — every resumed one, and anything older than CLI 2.1.268 — read as `Untitled` with the same pencil beside them, which is the case renaming is most useful for.
- Tabs carry the session's name under the project name, so two tabs open on the same project are told apart by what you are doing in each rather than by which one you clicked last. A long name is cut to fit the tab and shown in full on hover.

### Changed

- The status bar reorders around the name: it sits on the left, and the turn clock, thinking burst, cache countdown and daemon state group to the right. The name is set in the app's own typeface rather than the monospace the readouts use, which is there to stop counting numbers jittering.
- The thinking readout says `thinking` while a burst is running and `thought` once it has finished, and labels the figure `tokens`. It was reading `thinking 12.4k` in both states, which described a finished turn as one still in progress and left the number unattributed.

### Fixed

- A typed slash command left two entries in the transcript styled as though you had written them — the echo of the command and whatever it printed — each with a resend button on it. Neither is addressed to the model and neither will ever be answered, and counting them as prompts also left the turn looking open when it was not. Both are now recognised for what they are.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.174] — 2026-09-15

### Fixed

- A tab restored when the app reopened was subscribed to nothing, so the session it belonged to ran on and showed you none of it. The daemon held a healthy connection, wrote every event of the session to its log, and delivered them to nobody. Nothing recovered on its own: prompts kept succeeding, because the CLI on the other end was fine, and it is a failed prompt that would have triggered the repair. One session wrote three hours of answers that were never drawn. Restored tabs now subscribe on every connection, including the first, and the two places an event could previously be dropped in silence say so in the log instead.

### Added

- A status bar above the transcript says whether this session is actually receiving anything. Being connected to the daemon and being sent a particular session's events are two different things — that is what the bug above turned on — so a connection that is live but delivering nothing to this tab now reads `daemon no events` rather than looking like a session with nothing to say. Turn time, the size of the current thinking burst, and the prompt-cache countdown move up here beside it, since all three describe the conversation rather than the session widget they used to sit in.

### Changed

- The button that opens a message's underlying record moves from the card's footer to the header beside Copy, and now reaches side-line and collapsible messages — the rows most likely to prompt the question. It also stops doing the work until you ask: the record was being prepared for every card on screen, on every update, for a panel that is rarely opened.
- The session-inspector toggle pins to the top of the transcript's right-hand rail instead of floating over the content, where it had begun landing on top of the new status bar.
- Narrow windows now keep the tab strip. Treating the session as a pushed-in view meant that shrinking the window cost you access to every other open tab, and the strip already scrolls sideways, so its width was never the problem. The account and session widgets drop their meter bars and the account name at that width instead, with a rule in each bar's place so the figures either side stay legible as two numbers.

### Removed

- The unread-event count in the session widget. It was drawn as a token meter and needed a label to explain that it was counting events rather than tokens.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.173] — 2026-09-15

### Fixed

- When a background command or agent finished, the notification it sends back appeared in the transcript as a message you had written — your card, your styling, a resend button on it. Claude Code records where each message came from; OmniFex was ignoring that and working it out from the text instead, so anything the guesswork could not place became "something the user typed". It now reads what Claude Code recorded. Notifications arrive collapsed and headed by their own summary, and open to show the status, whatever the task returned, and its token and timing figures as plain text — rather than the tagged markup they arrive in, which the transcript had been running together into a paragraph of angle brackets.

### Changed

- The payload button on a message card — the one beside the message-type label, if you have switched that label on under Appearance — now opens the record instead of copying it. The JSON appears in a scrollable panel with its own copy button, so you can read what Claude Code actually wrote for a message before deciding whether you want it on the clipboard.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.172] — 2026-09-15

### Fixed

- Running a slash command drew the markup Claude Code writes down instead of the command. A `/timesheet-review` came out as a line of `<command-message>` and `<command-name>` tags in a box that was otherwise styled like a command. Claude Code does not record every command the same way — built-ins like `/clear` write their parts in one order, and custom commands and skills write them in another, without the arguments section at all — and OmniFex only recognised the first arrangement. It now reads each part on its own terms, so every command renders as a command. This has been the case on reload for as long as reloading has worked; it began showing up live in the previous release, when the transcript started being read back from Claude Code's own record.
- The icon at the top of a message sat a couple of pixels below centre, leaving more space above it than below.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.171] — 2026-09-15

### Added

- Session rows in a project are now headed by the name Claude Code gives the session itself. Claude has been naming its own sessions for a while and writing that name into the transcript; OmniFex was showing it nowhere and leading with the opening prompt instead, which for a long request is a paragraph of setup that looks identical to every other long request. Where a generated summary exists it moves underneath the name rather than replacing it, and where there is no name — sessions from before Claude Code started assigning them — the row reads exactly as it did.
- Closing a tab whose session is still working now asks first. Closing a tab is what stops a session, and the turn in progress does not survive it, so until now a misclick on the × ended a running turn with nothing to undo it. It asks for a turn in flight, for subagents still running, and for a session waiting on a permission or a question — and stays out of the way for everything else, because a confirmation on every tab is one you learn to dismiss without reading.

### Fixed

- Your own prompt appeared twice in the transcript. OmniFex shows what you typed the moment you press Enter rather than waiting for Claude Code to acknowledge it, and it recently started reading the transcript from Claude Code's session record — which keeps its own copy of your prompt. Nothing connected the two, so both were drawn. The two copies are now recognised as the same message, and the one on screen is quietly replaced by the recorded one as it arrives.
- The icons on a session row often showed no tooltip, or showed one only sometimes. They were using the tooltip the operating system draws for you, which wants the pointer to sit still for about a second over something that is not moving and not being redrawn — and session rows animate in, change height as summaries load, and rewrite the tooltip text as a summary generates. They now use the same tooltips as the rest of the app, which do not depend on any of that.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.170] — 2026-09-15

### Fixed

- Using the same skill twice in one session put the skill's own instructions into the transcript as though you had typed them — a wall of text attributed to you, right where your actual request should have been. Claude Code recently started announcing a repeat invocation with a short note ahead of the instructions, and OmniFex had been identifying the instructions purely by their position after that announcement. The note took their place, and the instructions landed in the one category left over: something you said.

### Changed

- The transcript is now read from Claude Code's own session record rather than assembled from its live output. The two are not the same: the live output leaves out several details the session record keeps, including which tool produced a given entry, and OmniFex had been inferring those from the order entries arrived in. Those inferences are gone — the information is simply read. Live typing, permission prompts and turn results still come from the live output, because they are never written to the session record at all.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.169] — 2026-09-14

### Added

- The Sessions popover now lists every session running in the background, not just the ones with a tab open. A session whose tab you closed — or lost to a reload, or started from the iPad — appears as **Detached**, and clicking it opens a tab connected back to it. Every row also shows its session id, so a session in the list can be matched against a transcript or a log by name rather than by guesswork.

### Fixed

- The background service could stop responding, taking the update with it. Asking it for its status made it read every stored session log in full, and the installer asks once a second while it waits for your sessions to finish — so on a machine with a large session history it fell behind faster than it could catch up, and stopped answering anything at all. It now reads only the end of each log, which is all that question ever needed.
- **Install anyway** now installs. It stopped the sessions it could reach and then went back to waiting on the ones it could not, which meant the button did nothing in exactly the situation it exists for. It no longer waits at all — that is what pressing it says.
- Sessions that had already finished could still be counted as active, holding up an update indefinitely. A tab that goes away without closing cleanly — which is what a reload is — used to leave its status behind permanently, where it was indistinguishable from a session still doing work.
- The recent-events list in the context popover grew without limit as a session went on, pushing the model, effort and permission controls off the bottom of the popover. It scrolls now.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.168] — 2026-09-14

### Added

- **View → Reload Window.** Reloading is the only way out of a window that has stopped responding to input while the session behind it is perfectly healthy, and until now there was no way to do it — the keyboard shortcuts are deliberately unbound, and they stay that way. The menu item asks first, and tells you what it costs: your sessions keep running in the background, your open tabs come back, and what you lose is unsent text in the composer and any prompts waiting in the queue.

### Fixed

- Reopening the app no longer closes the tabs that were busy. Any tab mid-turn was left out of the saved layout on the theory that it would be stale by the time you came back — which stopped being true once the background service took ownership of the sessions, since those sessions are still running and can be picked up where they left off. Those are the tabs most worth restoring, and they were the only ones being discarded. The tab you were last looking at is restored too, which previously went missing for the same reason.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.167] — 2026-09-13

### Added

- A diff printed by a command is now rendered as a diff. Run `git diff` in a session and you get the file name with its added and removed counts, line numbers down both sides, and each changed line marked and tinted — instead of the whole thing in one shade of green, which said only that the command succeeded. Ordinary output is untouched: a diff is recognised by its structure, so an installer listing packages with `+` and `-` still reads as text.

### Changed

- Diffs look the same everywhere in the app. The Edit, MultiEdit and Codex patch views share one renderer and one set of colors with the new one, and the colors are legible on both the light and the dark theme — the previous tints were nearly invisible on either.
- The model picker no longer lists the account's default model twice. It used to show "Account Default (Fable 5)" above a plain "Fable 5"; now that model's own row carries an asterisk, and the key for it sits in the dropdown header. The session controls in the context popover have their captions back, above each picker rather than beside it.
- Running OmniFex from source now uses its own background service on its own port, separate from the installed app's. Starting a development build can no longer interrupt the sessions running in the app you actually work in, and the service it starts shuts down with it.

### Fixed

- The model, effort and permission pickers in the session popover stretched past the edge of the card. Each one now shrinks to fit and shortens its label rather than pushing the row wider.
- The Claude CLI writes its own bookkeeping into the same file as the conversation, and OmniFex was drawing a card for every one it did not recognise — hundreds per session in recent CLI versions. Those records are now identified and left out of the transcript. A record type nobody has seen before still gets a card, which is how these were found.
- A session whose background service restarted underneath it reported "no live process" and refused to send. It now wakes the session and sends the message.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.166] — 2026-09-13

### Added

- Long-running tools now say how long they have been running. A timer appears on the tool's row once a call passes thirty seconds and counts up until the result arrives, so a Bash command or a web fetch that has gone quiet is distinguishable from one that has hung. If a subagent hits an API error and is being retried, the row says which attempt it is on and why.
- The session widget has a status bar along its bottom edge: a green icon with the elapsed time of the current turn, a purple one with the size of the current thinking burst, and a blue one with the number of subagents running. Each pulses only while its own thing is happening, and each holds the previous round's figure once the turn ends — the moment you are most likely to want to read it.
- The permissions panel can now show what the live session actually has in force, not just what the settings files say. That includes rules a file cannot show you — ones supplied by a plugin, set for this session only, or managed centrally — and flags any rule a file lists that the session is ignoring.
- Bash commands run in auto or bypass mode now summarise which files they changed, alongside the git operations they performed.

### Changed

- The context popover is reorganised. The category breakdown — the tallest thing in it — now sits behind a collapsed **Details** toggle, and the model, effort and permission pickers have moved to a single compact line just above the session id. The result fits without scrolling; opening Details is remembered.

### Fixed

- Progress reports from long-running tools were being rendered as unreadable "Unrecognized record" blocks in the transcript, one every thirty seconds per running tool.
- The count of working subagents no longer includes background watchers. The Claude CLI marks those as not being activity, and counting them made the tab badge report work that was not happening.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.165] — 2026-09-11

### Fixed

- Unread counts on the session widgets now say what they are counting. A small number appeared on the context meter — the thing that otherwise shows tokens — with nothing anywhere explaining it. The list that explains it sat below the category breakdown, off the bottom of the popover, and opening the popover cleared the count before you could scroll to it. The list now sits above the breakdown, the count survives until you close the popover so you can see which entries were new, and hovering the meter names what the number means.
- The unread count on the MCP button could only ever go up. Opening the MCP panel never cleared it, and that panel showed nothing about the events it was counting. It now clears when you open the panel, which lists the events at the bottom.
- Removed a badge on the account chip that could never show anything — nothing in the app produced the kind of event it counted.

### Changed

- The Brain now tells each session what it holds for the project you are in, so it is used instead of forgotten. This moves a job that a separate start-up script had been doing into OmniFex itself, which means it also works when you open a session in a subfolder of a repo — previously the script said nothing at all in that case.
- Brain searches cost roughly a third less to read. Results come back as text rather than as a data dump that spent a fifth of its size on punctuation, fewer notes are returned by default, and a note that could only be shown as a two-line scrap is now listed by name instead.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.164] — 2026-09-11

### Fixed

- The button to compact a session came back. Reorganising the session notices in 0.4.163 left it appearing only once context had actually reached your budget — so between 80% and 100% the meter went amber with nothing to click, which on a large session is a wide gap. Clicking the context meter now offers **Compact now** at any level, greyed out while a turn is running rather than disappearing. The prompt above the message box still waits until you reach the budget, so the row above the composer stays rare.

### Changed

- The context popover's doughnut chart is now a slim stacked bar in the same colors. The chart took up most of the popover's height to show one number per category — which the list underneath it already gave you, more precisely. The list is unchanged and the popover is a good deal shorter.
- The context meter now announces itself properly to screen readers. Its label was the two numbers it displays, read aloud as "120.0k 12%" with nothing saying what they measured.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.163] — 2026-09-11

### Changed

- The stack of colored bars above a session is gone. The app had grown five of them — a wrong-account warning, a context-is-filling-up warning, a "this prompt added 325k" notice, a cache-timing notice, a skipped-MCP-servers notice — plus a thinking bar and a usage-limit bar at the other end. Each arrived for a good reason; together they were a wall of amber that nothing could be read out of, where "you should compact now" looked no more urgent than "cache timing changed". Every one of those notices now appears on the thing it is actually about: context news lands on the context meter, MCP news on the MCP button, account news on the account card, each with a small unread count. Only something you can act on still takes space, and only one at a time, in a single row above the message box.
- Clicking the context meter now opens a log of what each turn did to your context — the change, where it started and ended, and when — newest first, with compactions called out. Turns that added a lot are highlighted. Anything waiting on you appears at the top of the same popover, so dismissing it from the row above the message box never loses it.
- The context meter changes color by how close you are to your configured budget rather than to the raw window size. Those are not the same thing: with the default 250k budget on a million-token session the meter used to sit reassuringly green while the app was telling you to compact. It also marks where that budget falls, so "compact at 25%" is visible rather than implied.
- The session header now carries a second small pill showing what the session is doing — `thinking 12s`, or how long until a usage limit resets — underneath the existing one showing whether it is connected. The thinking bar that used to sit above the transcript is gone; its token count moved to the pill's tooltip.
- The context rail in the transcript margin is now on by default, and labels every turn's change rather than only the large ones. It was previously an opt-in view, which was fine while a banner reported context growth to everyone else — with the banner gone, leaving it off would have quietly removed that information for anyone who had never turned it on. Compact output mode hides changes under 2k; Verbose shows them all.
- When the app asks you to compact, you can now raise the trigger by 20k for that session alone instead of changing the setting for every session. Pressing it again buys another 20k, and the prompt returns on its own once you cross the new line.

Installers are signed with a Developer ID certificate and notarized by Apple.

## [0.4.162] — 2026-09-11

### Added

- When the background service stops answering, the app now offers to carry on without it instead of retrying forever behind a "Reconnecting…" banner. The offer appears after twenty seconds — long enough that restarting the service, which recovers in a couple of seconds, never triggers it — and it explains what it costs before you accept: sessions running in the background service keep running, but the window cannot see them until it reconnects. Once the service answers again, a second offer brings you back. Neither switch happens on its own, and neither survives quitting the app, so a one-off outage cannot quietly leave you disconnected for good.

### Fixed

- Indexing several sources into the Brain could report nonsense progress — nine selected items counting up towards a total of three. Anything queued in the background while a hand-picked selection was running rewrote that selection's total with the depth of the background queue. Only the display was ever wrong; every selected item was indexed exactly once.
- Indexing more than a handful of sources reported "rpc.invoke timed out after 30000ms" while the work itself carried on and finished. Any request to the background service was held to a thirty-second limit, which is shorter than plenty of legitimate work. The error was never real, but it stopped the app noticing the work had ended, so rows sat reading "indexing…" for sources that were already done.
- Restarting the background service left the session you were watching in a broken state: the new-session panel — model, effort and permission pickers — appeared directly above your own conversation, and the session itself was gone with nothing saying so. Sessions interrupted this way now resume themselves, and a conversation that already exists is never mistaken for a new tab.
- The notification sound played on every cost update — silently, with no banner, several times a minute during an active session. Cost updates were arriving on the same internal channel as notifications and were being treated as one.
- Reconnecting to the background service could replay an entire conversation from the beginning, duplicating every message in the transcript and firing one notification for every notification in its history.
- The Brain could still be billed twice for one conversation in a narrower case than the one fixed in 0.4.161: closing a session triggered its own indexing run that ignored which process was meant to own that work. Both paths now answer to the same owner.

## [0.4.161] — 2026-09-10

### Fixed

- The Brain could be billed twice for indexing the same conversation. The app and the background daemon each ran their own copy of the periodic work — the Brain sweep, the cost-history backfill, and the database compaction — and since the daemon is on by default, both were normally running at once against the same queue. Launching the app while the daemon was mid-extraction handed that item back to the queue and paid for it a second time. The notes themselves were never affected; the charge was. One process owns this work now: the daemon when it is in use, the app when it is not.
- Signing in to Codex was impossible whenever the daemon was in use, which is the default. The app asks where the `codex` command lives, and that question was being sent to the daemon, which has no way to answer it — so the reply came back empty and the sign-in panel reported "Codex CLI not found" on machines where Codex was installed and working. The question now goes to the process that can answer it.

## [0.4.160] — 2026-09-10

### Fixed

- On the iPad in Safari the bottom of the app — the prompt composer — sat under the browser toolbar with no way to reach it. The app sized itself to `100vh`, which on iOS is the height with the toolbar hidden, and the page never scrolls so the toolbar never hides. The root now uses the dynamic viewport height, which follows the toolbar. The desktop app is unchanged; Home Screen mode was never affected.

## [0.4.159] — 2026-09-10

### Fixed

- 0.4.158 made a Terminal-style icon bounce in the Dock for as long as the daemon ran. The daemon renamed itself at runtime, and on macOS that registers a process with LaunchServices as an app that is launching; one that never opens a window never finishes. The name now comes from the file instead: the app ships a second copy of its executable as `omnifexd` and runs the daemon through it, so it still shows as `omnifexd` in Activity Monitor and `ps` — and `pgrep omnifexd` finds it — with nothing in the Dock.

### Changed

- The thinking readout now sits at the top of the transcript rather than in the bar stack above the prompt.
- On a window narrower than 1024px the title-bar buttons drop their words and keep their icons, so the group no longer wraps or clips. Hover shows the name.

## [0.4.158] — 2026-09-10

### Added

- A **Restart** button in the Daemon panel, beside Refresh. It stops the daemon and starts a fresh one from the running app, then re-reads its status. When a turn is in flight the panel asks first and says how many turns will be stopped; tabs on the old daemon show as stopped until their next message, which resumes them. Until now the only way to restart the daemon was the terminal — relaunching the app attaches to a same-version daemon rather than replacing it.

### Changed

- The daemon now shows up as `omnifexd` in Activity Monitor and `ps`, the way daemons are named, instead of as a second `omnifex` indistinguishable from the app. Its kernel short name is unchanged, so find it with `pgrep -f omnifexd`.

## [0.4.157] — 2026-09-10

### Added

- **OmniFex Remote.** Claude sessions now run in a background daemon on the Mac instead of inside the app window, and the app talks to it over a local WebSocket. The daemon is started on demand and survives quitting the app, so a turn keeps running while the window is closed and the transcript catches up when it reopens. The same interface is served to the browser: over Tailscale, open the daemon's address in Safari on an iPad, Add to Home Screen, and every session is there — send prompts, approve permissions, read output, with push notifications when a session needs you and nobody has it on screen. The web client is chat-only; terminal sessions, file dialogs and the updater stay on the Mac. `docs/remote-access.md` has the setup. Set `OMNIFEX_REMOTE=0` or the `remote.enabled` setting to `false` to run the pre-split app on built-in IPC.
- A **Daemon** button in the title bar: green check when this window is on the daemon, amber while reconnecting, red when there is no daemon or the socket is down. Its panel shows the daemon's version against the app's, address, connected clients, sessions live and running, and uptime, refreshed while open.
- `omnifex-server` command (`install` / `uninstall` / `start` / `stop` / `status`) to run the daemon as a LaunchAgent so it is up after a reboot before the app is.
- Upgrades take care of the daemon. It outlives the app, so it outlives an update; on launch the app compares versions and replaces an older daemon — immediately when idle, otherwise once its current turn finishes — re-pointing the LaunchAgent at the new bundle when one is installed. The in-app updater waits for turns running in the daemon too, including sessions open only on another device, and stops the daemon before swapping the bundle it runs from.
- Extended thinking no longer stacks a row per few hundred tokens down the transcript. One running count lives in a bar at the bottom of the session while a burst is in flight, and a single `Thought ~N tokens` row survives afterwards. A resumed session collapses the same way a live one did.

### Changed

- Claude Code changelog review watermark moved to 2.1.267. Single release in range, no wire drift: stream subtypes, hook event names, control envelopes and every `/usage` anchor OmniFex reads are identical. Noted for later: `maxEffortLevel` in settings now silently clamps the effort OmniFex sets through the control channel.
- The Brain indexing pill in the title bar now yields to the buttons on a narrow window, wrapping to at most two lines instead of sitting on top of them.

### Fixed

- Moving the Brain vault (as 0.4.156's default-location change did) left Claude Code sessions started outside OmniFex pointed at the old path, and `brain_search` failed with "no readable Brain index". Changing the vault path now re-registers the Brain MCP server for that account; clearing it unregisters.
- Packaged builds now ship the daemon's runtime dependencies. The first packaged daemon died at launch with `Cannot find module 'ws'`.

## [0.4.156] — 2026-09-09

### Changed

- The Brain's default vault location moved out of `~/Documents` to `~/OmniFex Brain/<account>/`. `~/Documents` and `~/Desktop` are exactly the two folders iCloud Drive takes over when "Desktop & Documents Folders" is switched on, and with Optimize Mac Storage the contents of a vault get evicted to placeholder stubs that have to be fetched back one file at a time. On a real vault that measured 0.5–0.9s for roughly half of the files git touches, which is what turned a single background commit into a multi-minute stall — the app looked frozen shortly after launch, with nothing in the log to say why. Existing vaults are untouched and keep working where they are; only the suggested path for a new one changed.

### Added

- The Brain tab now says so when a vault's files have been evicted to the cloud, naming the count and what to do about it. Any sync client can do this — iCloud Drive, Dropbox, OneDrive and Google Drive all go through the same macOS mechanism — and the previous behaviour was to simply be slow with no explanation. A vault that can't be checked stays silent rather than claiming to be healthy.

### Fixed

- Forked skills no longer leak a phantom prompt into the chat transcript.

## [0.4.155] — 2026-09-05

### Changed

- Claude Code changelog review watermark moved to 2.1.261, which clears the "unreviewed" marker on the Updates button for anyone already running that version. The review itself found nothing to fix: the release moved no stream shape, no control request and no hook event we read, and the `/usage` text OmniFex scrapes is byte-for-byte what 2.1.260 printed. Two things in it are worth having, and both arrive by updating Claude Code rather than OmniFex — `/usage` no longer drops a per-model weekly limit row when the usage endpoint is busy, so the weekly bars fill in more reliably; and resuming a session no longer loses context around parallel tool calls, which OmniFex leans on every time you switch a session between chat and terminal.

## [0.4.154] — 2026-09-04

### Added

- The Cost Report can be exported as a PDF. The report on screen lives inside a fixed-height scrolling pane, so printing what you see would have produced exactly one screenful; the export instead lays the same report out a second time, unclipped, in a window you never see, and paginates it against measured content rather than an assumed page height. Your current filters carry into the export, so the PDF says what the report said.

### Fixed

- A permission rule for a path containing `[`, `*` or `?` did not do what it said. Those are glob syntax, and a real path containing one was being read as a pattern. Two ways it went wrong: an unclosed bracket — `~/Downloads/report[1.pdf` — made the whole rule an invalid pattern, and a single such rule failed **every** file edit for the rest of the session with "Invalid regular expression"; and a balanced pair — `~/Repos/[archive]/x.ts` — quietly compiled to a character class, so the rule matched nothing and you were asked for permission again forever with no error to explain it. Paths are now spelled literally. Claude Code 2.1.260 stopped the first cascade on its own, but only for people already on that version, and it still reads the second case as a pattern.

### Changed

- Claude Code changelog review watermark moved to 2.1.260. Slash-command frontmatter gained `version`, `when_to_use`, `paths`, `hooks`, `context`, `agent` and `created_by`.
- Brain search quality can now be measured. An internal benchmark scores retrieval by the rank of the note you actually wanted, rather than by whether the search returned anything at all — the weaker question that made an earlier search fix look conclusive when it was not. It changes nothing you can see; it is what any future ranking work has to answer to.

## [0.4.153] — 2026-09-02

### Added

- Model pricing is now editable in Settings instead of compiled into the app. A model Anthropic releases after your build — or a price that changes on one you already have — can be priced correctly without waiting for a new OmniFex. A row states only what differs, so correcting a single wrong rate is one field, not a restated model, and rates, the Cost Report legend name and the chart color all live on that one row.

### Fixed

- Fable 5.1 cache reads were billed four times over. It reads at $0.25 per million tokens, the first Claude model that does not follow the standard cache formula, and OmniFex had no way to express that. Cache reads dominate token volume in long sessions, so Fable 5.1 spend was materially overstated in the session cost widget, per-message costs, and the Cost Report.
- Fable 5.1 and Fable 5 were indistinguishable on the Cost Report — two separate series, both green, both labelled "Fable 5", in the legend, the model table and the model filter. Fable 5 keeps its color, so existing screenshots stay comparable.
- Permission-rule documentation was wrong in two places about how deny rules reach Bash. Input redirections (`cmd < secrets.env`) are permission-checked as of Claude Code 2.1.257, and the list of commands whose file arguments are checked grew from 21 to 40. The docs now also say what is still *not* covered, because a 40-command list reads like a boundary and is not one.

### Changed

- Claude Code changelog review watermark moved to 2.1.258.

## [0.4.152] — 2026-09-01

### Fixed

- A session you edited while OmniFex was closed could sit in Sources marked "changed" forever, with nothing that would ever re-index it. The periodic sweep's window is an age limit on the file rather than a mark of when it last looked, so an edit older than that window was re-excluded on every pass. The window no longer applies to something the Brain has already indexed once and whose contents have since moved. What it exists for — not sweeping up every transcript you have ever written the first time you turn auto-indexing on — is unchanged.
- Pressing Index on a short session did nothing. The rule that keeps unattended indexing from spending on one-prompt sessions was also being applied to your own explicit press, so the row was recorded as skipped, no note was written, and it came back looking exactly as it had. You can now index any session by selecting it, however short; the rule still governs automatic indexing, so short sessions are still not picked up on their own.
- A row indexed that way went on displaying the reason it had once been passed over, instead of saying it was indexed.
- Closing a second tab while the first was still indexing left the indicator reading "1 of 1", so there was no way to tell whether the second had been registered. It had been — the queue is durable — but nothing said so. The count now grows the moment work is queued.
- Work queued in the instant an indexing run was finishing could wait up to five minutes for the next sweep to notice it. A run now checks for late arrivals before it stands down.

## [0.4.151] — 2026-09-01

### Changed

- The Brain's Notes table sizes its columns for the note names rather than splitting the row four ways. Type, Project and Updated hold short, bounded strings, but the table gave each of them a quarter of the width, so a long note name truncated to half its length beside three columns of whitespace. The name column now takes everything the other three do not need.
- Those three columns can be resized by dragging the divider beside any of them. Each divider moves only itself — widening one column narrows its neighbour rather than shifting the rest of the row — and the widths are remembered. Double-clicking a divider restores the defaults.
- Narrowing the pane no longer empties the Updated column to spare the others; the columns give up width in proportion to the room each has to spare, so the date you sort by stays readable with a note open.

## [0.4.150] — 2026-08-31

### Changed

- Claude Code 2.1.252 has been reviewed against the app, so the Updates button no longer flags it as an unreviewed release. Nothing needed changing: the release is four fixes, and a diff of the 2.1.251 and 2.1.252 binaries found the message-subtype set byte-identical and every control-request name, hook event and `/usage` heading the app reads unchanged.
- One of those upstream fixes is worth naming, because it could have reached you. Choosing "always allow" on a permission prompt silently failed to save in a project that had no `.claude/settings.local.json` yet. Sessions running in chat mode were never affected — the app writes permission rules itself rather than relying on the CLI to — but sessions in terminal mode, where Claude Code owns the prompt, were. Updating the CLI to 2.1.252 fixes those.

## [0.4.149] — 2026-08-31

### Changed

- The Brain's Notes tab is a sortable table instead of a folder-grouped list of file paths. It shows each note's name, type, owning project and last-updated date, sorts on any of the four, and filters by project — none of which the old list could offer, because a file path is the only fact a file path carries. Notes belonging to no project are their own filter entry rather than being unfilterable.
- Searching the vault now narrows that same table and ranks it by relevance, rather than replacing it with a separate list in a different shape. Clearing the search returns to newest-first.
- The note reader and the Sources preview can be resized by dragging the divider beside them; the widths are remembered per pane and double-clicking the divider restores the default. They were previously fixed widths that suited neither a laptop nor a large display.
- A note's curation date, when it has one, appears under its updated date instead of taking a column that would be empty for most of the vault.

### Added

- The note reader has a close button, which gives the table the full width back. Closing with unsaved edits asks first.

### Fixed

- Deleting a note left the reader pointing at a file that no longer existed, showing a read error where the note had been. It now closes.

### Removed

- The "recently curated" list of file names from the Brain's summary bar. It wrapped under the figures by an unpredictable number of lines and named files nobody had asked about; curation is still visible through "Ready to curate" and the vault's own git history.

## [0.4.148] — 2026-08-31

### Changed

- The "Indexing … vault" pill in the titlebar now says what it is actually doing: which item, which stage of that item, how far through the run it is, and how long the current item has been going. It previously showed the vault name and, most of the time, nothing else — the item counter was hidden whenever a run held a single item, which is what nearly every background indexing run looks like. Sessions are named by their project rather than by the UUID the pill had no room to explain, and the same detail now appears in the Brain tab's own progress banner, so the two agree.
- Indexing progress distinguishes reading, extracting, writing and curating. One item can sit inside a single model call for minutes, so "indexing" alone could not tell a slow item from a stuck one; the elapsed timer is per item rather than per run for the same reason.

## [0.4.147] — 2026-08-29

### Fixed

- The `greychrist-file://` scheme, which renders images in the transcript, would read **any** file on disk: its handler passed the request path straight to `readFileSync` with no restriction, and the scheme was registered with fetch support but without CORS enforcement — the exact configuration Electron CVE-2026-70604 describes. Requests are now restricted to image files, decided on the path *after* symlink resolution so an image-named link pointing at a credentials file is refused, and the handler reads the path it just validated rather than the one it was handed. CORS enforcement is enabled on the scheme.
- Links printed in command output rendered as clickable but did nothing when clicked. They had fed an in-app preview pane that stopped being reachable in 2025; they now open in your browser.

### Changed

- Updated Electron 41.2.0 → 41.10.7, picking up twelve security fixes including a context-isolation bypass and a sandboxed-iframe popup bypass.
- Brain search now ORs your search terms instead of ANDing them. Every extra word used to narrow results to notes containing *all* of them, so describing what you wanted worked worse than naming a single identifier — the hit rate fell from 83% at one term to 0% at four while the vault held the content the whole time. Results are ranked by relevance, so notes matching more of your query still sort first.
- Right-click in the app now offers **Look Up** for the selected text.
- Patched a batch of dependency advisories (`tar`, `undici`, `tmp`, `brace-expansion`, `fast-uri`, `ip-address`, `nanoid`, `postcss`) and removed an unused image library.

### Removed

- The web preview pane and its split-pane layout. It had been unreachable since 2025 — no code path could open it — and the screenshot capability that gave it a purpose was removed before that.

## [0.4.146] — 2026-08-27

### Fixed

- A session you started but never sent a prompt to could die with "No conversation found with session ID" — usually noticed on closing a different tab, which activates a neighbouring one and makes it reconnect. A session's id is assigned the moment it spawns, but the CLI only writes a transcript once there is something to record, so resuming an untouched session asked the CLI to continue a conversation that was never written. OmniFex now checks for the transcript first and keeps the same session id with a fresh one when there is none. Restoring tabs after an app restart reached the same path.

## [0.4.145] — 2026-08-27

Claude Code 2.1.247 review: the CLI's new feedback drafts now render, and plugin manifest text is sanitized.

### Added

- Queued feedback drafts appear in the transcript. Claude Code 2.1.247 added a `SendFeedback` tool that writes a local draft feedback report and announces it on the wire; OmniFex drew that announcement as an anonymous "Unrecognized record" card. It is now a yellow card naming the draft's type, title and preview, and it stays visible in compact mode — OmniFex has no `/feedback` surface, so an unrendered draft is one you never learn exists. The feature is still gated off CLI-side, so nothing appears until Anthropic enables it.
- Preview text for six message kinds that were blank in Settings → Appearance, five of which predate this release.

### Changed

- Plugin names, descriptions, authors and versions read from a plugin's own `plugin.json` are stripped of control, zero-width and bidirectional characters before display, matching the hardening Claude Code 2.1.247 applied to marketplace text. The exposure was spoofing, not code execution: a right-to-left override renders "gpj.exe" as "exe.jpg". Newlines become spaces rather than vanishing, and a name that sanitizes to nothing falls back to a visible placeholder.

## [0.4.144] — 2026-08-27

The Cost Report's spend chart becomes readable at a glance.

### Added

- Week rules in the daily view — hairline verticals at each week boundary, so a month of bars reads as four weeks instead of thirty-one undifferentiated columns. Keyed on the Monday each bar falls in, matching the `week` grouping, so a week whose Monday has no spend still gets its rule.
- The plot area is now its own surface, a step lighter than the card it sits on.

### Changed

- Every bar carries an axis label. Ticks are month/day (`8/6`) instead of `2026-08-06`, which is what let them all fit; past 31 bars they thin evenly rather than colliding. The tooltip still shows the full date.
- The "heaviest days" sentence above the chart uses the same month/day form as the axis, so you no longer translate between two date formats to find the day being named.
- The plot surface, gridlines, axis line and week rules derive from the theme tokens instead of fixed hex. The app ships three themes whose card colors differ by a lot, and one hardcoded value was visibly wrong in the other two.
- Bar caps scale with the bar's own width (30%, ceilinged at 6px). A single constant cannot look like a cap on both a 3-bar week and a 31-bar month.

### Fixed

- Bars rendered square whenever a sub-pixel segment sat on top of the stack. The rounded cap went to the topmost *non-zero* model, and a real day is $272 of Opus with $0.29 of Haiku above it — a 0.7px segment. The cap now goes to the topmost segment tall enough to show it, falling back to the topmost drawn segment on very short bars.
- Gridlines were a near-black tuned to the previous, darker plot background and had become invisible against the new one.

## [0.4.143] — 2026-08-26

OmniFex stops hiding what it spends on your account.

### Added

- **The tokens OmniFex spends on its own behalf now appear in the Cost Report.** Session summaries, Brain indexing and Brain curation all run the Claude CLI on your account, and until now their transcripts were deleted the moment the call returned — so the money was invisible. They are kept instead, and show up as three line items: *OmniFex/Session summarization*, *OmniFex/Brain index* and *OmniFex/Brain curation*. **Your totals will go up.** That is the figure getting more complete, not new spending.
- **A place to see and clear them.** Brain settings shows how many transcripts are retained and what they occupy, with a Clear button. They are also pruned automatically after 90 days. Clearing or pruning never touches cost history — spend already recorded stays in the report.

### Fixed

- **Sonnet 5 was priced 50% too high.** The rate table had one generic Sonnet entry at $3/$15 per million tokens; Sonnet 5 is $2/$10. Every Sonnet figure the report has ever shown was overstated. Press Rescan to reprice existing history.
- **Internal spend was recorded by coin flip.** The old cleanup deleted each internal transcript immediately, which raced the process that prices it — so a non-deterministic fraction of that spend ended up in the table, and the rest vanished. Those unreliable rows are replaced with the Brain's own ledger, which recorded every indexing and curation run exactly. Spend from session summarization before this release is not recoverable, and no figure has been invented for it.

### Changed

- **The Cost Report's filter bar is grouped into labelled cards.** It was one unlabelled row of controls separated by hairlines — date presets, account, models, projects and scope all the same size, with nothing saying which was which. Account and project now share a card, and the project list narrows to whichever accounts you have selected. Date range keeps three presets on one line with explicit from/to below.
- **Day / week / month moved next to the chart.** It changes how the trend is drawn, not which rows are counted; sitting among the filters it implied otherwise.
- **The project search box is gone.** The Projects picker is searchable and now account-aware, which is what that box was for.

## [0.4.142] — 2026-08-26

A Cost Report page, and a spend figure that was quietly too low.

### Added

- **A Cost Report page, opened from the new Cost button in the titlebar.** The cost data was already in the database and had no screen; the only way to read it was a Python script in another repo. The page opens as a singleton tab and covers a trend chart, spend by project, by model, project × model, where the money goes inside a request (input / output / cache read / cache write), caching ROI, the main-loop vs subagent split, and any model whose rate we don't know.
- **Filters across the whole page at once.** Date range (this month, last month, 30 / 90 days, all time, or explicit start and end), multi-select account, model and project, a free-text project search, and a main-loop / subagent toggle. Every panel reads the same filter state, so no two panels can disagree about what they're showing. The choices are remembered between launches — except the date range, since an absolute window saved in August shows an empty page in October.
- **Rates are now effective-dated.** Spend from March is priced at March's rates rather than today's, so re-reading an old month doesn't silently reprice it.
- **Subagent spend is stored separately from main-loop spend.** Migration 22 re-keys the daily cost table on `(session, date, model, is_subagent)` and persists the four component costs, which is what makes the split and the component breakdown possible without re-parsing transcripts.

### Fixed

- **Cost ingest was missing Workflow subagent transcripts entirely.** Subagents spawned by a workflow are written to a nested path, and the scan only looked one level deep — so every workflow's subagent spend was invisible. Real effect on one month of one account: the reported total was **$868, and the true figure is $905.69**. If you use workflows, your historical costs were understated and will go up after this release. That is the number getting more accurate, not your spending changing.
- **One failed query no longer blanks the entire page.** The eleven panels load independently but were awaited together, so a single failure threw away ten good results. Each panel now fails on its own, and a banner names which parts didn't load.

### Changed

- **One account picker, shared by the Projects page, the Brain and the Cost Report.** The markup existed three times with three slightly different looks; it is now a single component with a single-select and a multi-select mode that share their chrome.

### Removed

- **The Usage dashboard and the old Costs view.** Both were unreachable — no button, menu item or route led to either. The three things they did that nothing else did were folded into the Cost Report page first, and a persisted Usage tab from an older build now reopens as the Cost Report rather than a blank tab.

## [0.4.141] — 2026-08-26

The Brain can index a session without you closing its tab.

### Added

- **Sessions index once they go quiet, not only when a tab closes.** Closing a tab was the only thing that ever handed a transcript to the Brain — the background timer drained work that already existed but never went looking for more. Leave a tab open for a week and a conversation that finished on Tuesday stayed out of the vault indefinitely. A still-open session is now indexed once its transcript has gone untouched for a while, so the note lands the same afternoon the conversation ends.
- **Two new settings under Auto-index.** "Index open sessions after N min idle" (default 15) is how long a transcript must sit untouched before its open session counts as finished. "Each check looks back N h" (default 24) is how far into the past the background check reaches — it exists so switching auto-index on cannot queue your entire history at once. Backfill still sees everything.

### Changed

- **Auto-curate runs on the background check too.** It was close-triggered like indexing, so a user who never closes tabs would accumulate notes that nothing ever compressed — and since a session that resumes is re-indexed, accumulation is exactly what happens. Still off unless the switch is on.
- **"In use" now means a session is actively being written to,** rather than merely open in OmniFex. That distinction is the whole feature: the guard exists to avoid distilling half a conversation, and an idle tab is not half a conversation.

### Fixed

- **The background check no longer re-reads every transcript you own.** Deciding whether an item is worth indexing parses the whole conversation, and that decision was being made before the cheap "has this changed?" checks. Harmless on a button press, expensive every five minutes; the cheap checks now run first, so a check that finds nothing new reads nothing at all.

## [0.4.140] — 2026-08-26

Fixes the check-on-open added in 0.4.139, which did nothing for the first minute after starting the app.

### Fixed

- **Opening the Updates panel now always checks.** 0.4.139 reused any answer less than a minute old, and the check that runs at startup started that clock — so opening the panel shortly after launching OmniFex, which is when most people look, quietly did nothing. Every open now checks. The rate-limit worry that motivated the reuse was not worth a feature that appears broken; if it ever bites in practice it needs a real answer, not a silent one.
- **The Updates button no longer carries a redundant second click handler.** The panel already handled opening and closing on its own; the button's own handler agreed with it only by coincidence.

## [0.4.139] — 2026-08-26

Opening the Updates panel now checks for you, rather than waiting for a press.

### Changed

- **The Updates panel checks as soon as you open it.** Opening it is the request, so it no longer makes you press a button to get an answer. The panel is open while the check runs and stays open when it finishes, so the result appears in front of you — which is what the button press could not do back when it lived on the titlebar. **Check for update** is still there for when you want to force a fresh answer.
- **Repeated opens reuse a recent answer.** A check less than a minute old is shown again rather than re-run. The app-update check is an anonymous request to GitHub, which allows only sixty of those an hour — without this, opening and closing the panel a few times could use up the hour's budget and leave update checks failing for the rest of it.

### Fixed

- **The first open of the panel always re-checked needlessly.** The check that runs at launch wasn't recording when it happened, so the panel treated a result that was seconds old as though it had never been fetched.

## [0.4.138] — 2026-08-26

The Updates button behaved backwards: hovering showed you the panel, clicking ran the check. So you'd click, the panel would follow your pointer away, and the answer would arrive somewhere you weren't looking. Clicking now just opens the panel, and checking is a button inside it.

### Changed

- **The Updates button opens its panel on click.** It used to appear on hover only, which meant the click did something invisible — and the thing it did, checking for updates, replaced the panel you were reading with nothing. The panel now opens on click and stays open, including while a check runs.
- **"Check for update" is a button inside the panel.** The versions above it refresh in place, so the result of the check appears where you asked for it.
- **The dot on the Updates button covers everything worth opening it for.** Previously it appeared only when your Claude Code had moved past the version OmniFex was last checked against. It now also appears when a new OmniFex release is available, or when a newer Claude Code has been published — with the rows inside the panel telling you which of the three it is.

## [0.4.137] — 2026-08-26

Reviewed against Claude Code 2.1.246. OmniFex now tells you when a newer Claude Code has actually been published, rather than only when yours has moved past what we've checked. The usage breakdown gained the Loops table Claude Code added, and stopped mis-attributing its overflow count to your MCP servers.

### Added

- **The Updates popover now checks for a newer Claude Code.** Previously it could only tell you that the CLI on your machine had moved past the version OmniFex had been checked against — which looks like a steady state even while several releases ship. It now also reports the newest release published to npm, so "you're behind" and "we haven't reviewed your version yet" are two separate, visible facts. If the check can't reach the registry it simply shows your installed version, as before.
- **Scheduled `/loop` tasks now appear in the usage breakdown.** Claude Code 2.1.243 reports them under `/usage` — how often each loop runs, how many times it has run, and what it has cost in tokens. OmniFex shows the same table, which makes a chatty or runaway loop easy to spot.

### Fixed

- **The "… N more" line under MCP servers could be counting something else.** Claude Code added its Loops table directly beneath the MCP servers table, and OmniFex read the two as one — so the overflow count belonging to your loops was displayed as though servers had been hidden from the list.

## [0.4.136] — 2026-08-24

Reviewed against Claude Code 2.1.241. Usage and rate-limit figures could stop updating entirely once the CLI started offering its new renderer at startup; that is fixed, along with a reset time that was being discarded exactly when it mattered. Trimming the log now actually gives the disk space back — the database here had grown to 2.15 GB while holding 36 MB of real data.

### Fixed

- **Usage and rate-limit figures could silently stop updating.** Claude Code shows a "Try the new fullscreen renderer?" dialog on startup, and it renders *instead of* the welcome screen — so the background reader that scrapes `/usage` waited for a prompt that never came and gave up each time. OmniFex now declines that dialog and carries on. It declines rather than accepts on purpose: accepting starts a renderer trial and writes a `tui` setting into your Claude config, which a read-only usage check has no business doing.
- **A limit that had just reset was thrown away instead of recorded.** The CLI prints reset times to the minute, and OmniFex stamps the reading a moment after the screen settles, so a window rolling over mid-read looked a few seconds *past* — which pushed it a full day into the future, where it failed a plausibility check and was discarded. The countdown then showed a stale time until the next successful read.
- **The Log tab collected a recurring warning that wasn't a problem.** A usage window rendered without a reset line was reported as a parse failure roughly twice a week, burying the warning that actually matters — a reset label the CLI has reworded into a shape OmniFex can't read. The two are now told apart.
- **A project whose path contains a dot, underscore or space didn't resolve to its account.** Claude Code replaces *every* non-alphanumeric character in a project path when naming its session directory, not just the slashes. OmniFex had two encoders for this and only one was right; the wrong one backed account resolution, so a project with sessions plainly on disk reported no evidence of ownership. Worktree folders under `.claude-worktrees` were the common case.
- **Slash commands and skills whose file starts with a byte-order mark were ignored.** The marker is invisible and some editors add it silently; the file loaded but lost its name and description. Claude Code fixed the same bug on its side in 2.1.239.
- **The Projects list reordered itself for projects you had only looked at.** "Last activity" followed the session file's modification time, and Claude Code rewrites that file when a session is merely reopened — so reopening an old project moved it to the top as though work had happened.
- **Trimming the log gave no disk space back.** Deleting rows never shrinks a SQLite file on its own: the space moves to an internal free list and the file only ever grows. Trimming now compacts the database as it finishes, and OmniFex reclaims space released elsewhere once an hour.

### Changed

- New databases are created in incremental auto-vacuum mode so freed space can be returned without a full rebuild. Existing databases are converted the first time you trim the log, which is already doing the rebuild that the conversion requires — nothing blocks at startup.

## [0.4.135] — 2026-08-21

Installers are signed with an Apple Developer ID and notarized, so Gatekeeper accepts them without the right-click dance. Projects that already have sessions on disk open without needing a path rule first. Every prompt OmniFex sends on your behalf is now editable in one place.

### Added

- **Signed and notarized installers.** Both the `.app` and the `.dmg` are signed with a Developer ID certificate, notarized by Apple, and have the ticket stapled — so they pass Gatekeeper offline as well as online. Hardened runtime is on, which the self-signed cert could never allow: it has no Team ID, so Library Validation read the main binary and the embedded Electron Framework as different teams and killed the app at launch. A real Developer ID removes that constraint. The entitlements are OmniFex's own rather than the toolchain defaults, which requested camera, microphone, Bluetooth, and USB — none of which this app touches.
- **Settings → System Prompts**, replacing the Session Summaries tab. Sub-tabs for Session summaries (unchanged) and Compactions. The post-compaction directive — the turn OmniFex sends after a conversation is compacted, telling the model its view of the earlier turns is now a lossy summary — was stored in settings but had no editor, so changing it meant editing the database by hand.

### Changed

- **A project whose sessions already live under one account resolves to that account.** Project listing has always attributed a project to whichever config directory physically contains it, but resolution only knew about path rules and explicit overrides, so the two could disagree — the Projects list showing a project as Work's while opening it reported no account configured. Path rules are now a convenience for folders with no history yet, rather than a gate on folders that demonstrably already belong somewhere. This is evidence, not a default: when a folder exists under two accounts the resolver still declines and the account picker asks.

### Fixed

- The account card labelled every explicit project override as "default" — it checked for a match type the backend does not emit, and fell through. There is no default account, so the label named something that cannot exist.
- The Compactions directive can be turned off by clearing the box, and now stays off: an empty saved value renders as empty instead of falling back to the shipped default, which previously made a disabled directive look re-enabled on reopening Settings.

### Removed

- `PromptQueue.tsx`, which nothing imported — the session view has its own inline copy of the same UI.

## [0.4.134] — 2026-08-19

The `/usage` scraper reads the screen instead of guessing at it, which recovers characters it had been dropping and a rate-limit window it had been ignoring entirely. Absorbs Claude Code 2.1.236. Installers remain **unsigned**.

### Fixed

- **`/usage` no longer loses characters.** Claude Code paints that dialog with a diffing renderer: after the first paint it re-emits only the cells that changed and steps over the rest with cursor moves — and `ESC[<n>B` moves down *without* resetting the column. The linear escape stripper dropped every stepped-over cell, so `/omnifex-release` was parsed as `/ mnifex-rele se`, `mcp-atlassian` as `mc -atlassian`, and `general-purpose` as `g neral-purpose`. `stripAnsi` now replays the escape stream into a character grid, which is the only way to recover cells that exist on screen but not in the byte stream.
- **A whole rate-limit window was being dropped.** Accounts whose per-model weekly bar is `Current week (Fable)` rather than `(Sonnet only)` saw nothing for it — not in the usage popover, not in stored rate limits. Windows are now discovered rather than enumerated, so any per-model bar the CLI adds is picked up, and an unrecognised one raises a visible drift warning instead of disappearing.
- **The context gauge could size itself off the wrong model.** Claude Code 2.1.236 added `ANTHROPIC_DEFAULT_MODEL`, which outranks the `model` pin in `settings.json`. Since an "Account Default" session omits `--model` and inherits the environment, reading the settings file alone could describe a model the session was not running.
- `/usage` polling is faster: the fast-path completeness check had been silently disabled for accounts without a Sonnet bar, making every poll wait out the full timeout.

### Changed

- The `/usage` pty grew from 60 to 200 rows. The screen replay returns what the screen holds, and at 60 rows the dialog scrolls with the Subagents, Plugins, and MCP tables below the fold.
- A `/usage` startup timeout now logs the rendered screen and the markers it was waiting for, so an unrecognised blocking dialog is legible rather than a guess.
- Renderer performance is now measurable: `__omnifexProfile.on()` in the devtools console reports per-component render counts and durations across a tab switch or drag, and works in packaged builds.

### Removed

- `usage-runner/repair.ts` — 185 lines of vocabulary-driven single-character repair that existed only to paper over the stripper's losses. The screen replay makes it unreachable.

## [0.4.133] — 2026-08-19

Background agents stop lying about being finished, and the session says so from outside the tab. Absorbs Claude Code 2.1.235. Installers remain **unsigned**.

### Added

- The tab strip shows a pulsing bot glyph, with a count past one, whenever a session has agents running — it outranks the generic working spinner, since a backgrounded agent leaves the tab "working" with an empty transcript for minutes. It still yields to a permission or question prompt, which you can act on.
- A notification when a background agent finishes. Its launching turn ends within seconds of the ACK and fires its own "Task complete", so until now the only notification arrived while the real work was still running. Backgrounded shells stay silent.
- The transcript's step buttons name what they step over: a chat bubble for messages, a person for user prompts. The two jump-to-end buttons keep a single bare chevron.

### Changed

- React 19 and framer-motion 13. No removed APIs were in use; the type breaks were the dropped global `JSX` namespace, `useRef<T>(null)` becoming `RefObject<T | null>`, and `useRef<T>()` requiring an argument.
- Reviewed the Claude Code changelog through 2.1.235 and moved the watermark.

### Fixed

- A backgrounded agent no longer reads as done seconds after launch. The rule that closed a running row once the parent's turn ended was written when a Task returned inside its own turn; since CLI 2.1.232 agent spawns are backgrounded by default, so the turn ends minutes before the agent does. Background rows now close on their own carrier, or stay running. The same flaw closed a `run_in_background` shell the moment you typed the next prompt.
- Background tasks an agent starts for itself nest under that agent instead of appearing as top-level rows indistinguishable from your own agents.
- `system:background_tasks_changed` is classified and hidden rather than rendering an "Unrecognized record" card on every launch and completion, and the `<task-notification>` queue-operation carriers are hidden too — queued prompts of your own stay visible.
- Permission dialogs withhold the standing-rule affordance when the CLI reports that granting one would cover more than the ask does.
- Tabs added in the same render no longer claim the same `order`, which had them reload in an order nobody chose.

## [0.4.132] — 2026-08-18

Absorbs the drift from Claude Code 2.1.234. Installers remain **unsigned**.

### Fixed

- **A malformed reply from Claude no longer swallows the whole message.** Claude
  Code 2.1.234 stopped crashing on API responses that carry a thinking block with
  no `thinking` field or a text block with no `text` field — a shape that turns up
  on the non-streaming fallback path, typically behind third-party gateways.
  Tolerating it upstream means it now reaches OmniFex's transcript instead of
  killing the CLI, and every one of our reads was an unguarded `.trim()` against a
  type that declared the field required. The message collapsed into the "Error
  rendering message" card and took the assistant's actual reply down with it, on
  first render and again on every reload of that session. The two fields are now
  optional at the type level, which turned the compiler into the search tool: it
  found 23 reads, six of them in places a grep had missed.
- **An inherited `CLAUDE_CODE_PROJECT_DIR_NAME` can no longer redirect OmniFex's
  transcript lookups.** 2.1.234 added the variable for hosts that give each
  session its own config directory, and the CLI honours it only when
  `CLAUDE_CONFIG_DIR` is set — which OmniFex always does. A value arriving from
  the parent shell would replace the encoded-cwd transcript directory wholesale,
  pointing JSONL tailing, cost history, the summary sweep and the Brain's
  transcript source at the wrong place, and collapsing every project into a single
  directory that the Brain reads as project identity. `buildClaudeEnv` now strips
  it: OmniFex derives that directory itself, so it owns the variable.

### Added

- **Sessions parked on a usage limit now say so.** 2.1.234 added
  `autoContinueAtUsageLimit`, on by default for claude.ai logins: hitting a usage
  limit no longer ends the turn, it waits for the reset and then continues, which
  can take hours. The turn genuinely is still in flight, so the composer kept
  spinning with nothing on screen accounting for it. A banner above the composer
  now names the wait and counts down to the reset. It is worded as an observation
  rather than a promise — auto-continue is a CLI-side setting OmniFex cannot read,
  and the wait is what is true either way.

### Changed

- The Claude Code changelog watermark moved to 2.1.234. Two bugs were fixed
  upstream in that release rather than here: `/tui` and the fullscreen-renderer
  prompt no longer drop launch `--allowed-tools` when they restart (OmniFex passes
  the Brain's `--allowedTools` in terminal mode, so a mid-session switch used to
  start re-prompting for `brain_search` / `brain_read`), and session-scoped
  permission answers are no longer dropped when the prompt came from a background
  subagent — which is what had been quietly defeating OmniFex's session-rule twin.

## [0.4.131] — 2026-08-17

### Changed

- **The Brain indexing indicator now says what it is doing.** The titlebar pill
  read as a bare score — `Work · 0 of 8` — with no indication of what was being
  counted or that anything was happening at all. It now names its own verb
  (`Indexing Work vault · 0 of 8`) and moved from the right-hand navigation
  group to the centre of the title bar. Centring is absolute rather than a third
  flex child: in a `justify-between` row the pill would only have centred within
  the leftover gap, sliding sideways whenever the navigation group changed width
  as the update button or session badge appeared.
- **The indicator's hover tooltip replaced the native one.** It used the browser
  `title=` attribute, which is slow to appear, unstyled, and inconsistent with
  the rest of the title bar. It now uses the app's own tooltip, describing what
  indexing does alongside the in-flight item and progress count, with a matching
  `aria-label` so the same detail reaches assistive technology.

Installers remain **unsigned**.

## [0.4.130] — 2026-08-15

### Fixed

- **Per-message token counts reported the uncached remainder as the whole
  input.** The readouts rendered the API's `input_tokens` field verbatim, but
  with prompt caching — which the CLI uses on every request — that field counts
  only the input that missed cache; the rest arrives under
  `cache_read_input_tokens` and `cache_creation_input_tokens`. Measured across a
  live 296-message transcript, the field read `2` in 293 of them and `1` in the
  other three, so a turn that actually read 45,435 tokens displayed as `2 in`.
  The assistant completion band, the per-message `Tokens:` line, and the
  Markdown export now report the true total.
- **Cache-write tokens were not shown anywhere**, despite routinely being the
  largest component of a turn's input and the most expensive per token. The
  completion band now shows the cache read and cache write halves alongside the
  total, so the figure can be reconciled against its parts.

### Changed

- Token counts in the completion band and `Tokens:` line are thousand-separated,
  since they are now whole-input totals rather than one- and two-digit
  remainders.
- README now documents the Brain, context tracking and compaction, cost history,
  and the editable prompt templates — four shipped subsystems that had no
  presence in it.

Costs were never affected by the token-count bug: cost computation has always
billed input, output, cache read and cache write separately, which is why this
surfaced as a display problem rather than a billing one.

Installers remain **unsigned**.

## [0.4.129] — 2026-08-14

Two measured fixes to the Brain: what a search hit actually costs, and which
section curation compresses. Both came out of reading the live vault rather
than the design docs, and both corrected an assumption the specs had baked in.

### Changed

- **Search hits are filled by section priority instead of being cut at 2000
  characters.** Note bodies over the cap were served as a plain prefix, and
  because notes render `Connected to` second, 47% of the vault answered a query
  with a summary paragraph and a truncated list of wikilinks — confidently
  formatted, and carrying none of the facts the query asked for. `brain_search`
  now fills the budget in priority order (Summary, Key facts, Decisions,
  Timeline, then the human sections), drops `Connected to` from inline bodies
  entirely, and spends what is left on the leading lines of the best section
  too large to fit whole. Sections that were left out are named in a footer,
  and a part-shown section says so inside itself. Bodies that already fit are
  still served verbatim.
- **Curation now compresses `Decisions`, not just `Timeline`.** A note gained
  one Timeline entry per indexed session, so the gate watched the
  slowest-growing section and had fired once in a month. Decisions accumulate
  several per session and every one of them is dated, so they collapse by the
  same deterministic rule — the fold picks the bullets and computes the span,
  the model only writes prose about a span it was handed. A note now qualifies
  on either section independently, and a run is ordered by both together.
- **`Key facts` is deliberately left append-only.** It is the largest section
  in the vault and the obvious target, but none of its bullets carry a date,
  its only available order is age, and for a fact age predicts durability
  rather than staleness — collapsing oldest-first would delete the
  best-established facts first. The reasoning and two candidate directions are
  recorded rather than papered over.

Installers remain **unsigned**.

## [0.4.128] — 2026-08-14

A changelog review pass against Claude Code 2.1.233. The drift badge is the
only signal OmniFex has that the CLI it drives has moved underneath it, so the
watermark is bumped only after the entries are actually read against the code.

### Changed

- **Reviewed against CLI 2.1.233.** The Updates button stops reporting the
  installed CLI as unreviewed. Two entries in the range touch surfaces OmniFex
  depends on; neither needed a code change, and the reasons are recorded at the
  watermark so the next pass does not re-derive them.

### Fixed

- **The permission docs no longer describe reverted behaviour.** 2.1.232 made
  Bash input redirections permission-checked as the file they read, and the
  previous review pass documented it; 2.1.233 reverted that change. The note in
  `docs/permission-syntax.md` said to expect a separate prompt for
  `cmd < secrets.env`, which will not happen — a `Bash(...)` rule covering the
  command again covers whatever it reads. Anthropic has said a narrower version
  will return, so the note was corrected rather than deleted.

### Note

2.1.233 gated the todo/task tools (`TaskCreate` / `TaskGet` / `TaskUpdate` /
`TaskList`, `TodoWrite`) off for Opus 4.8, Sonnet 5, Fable 5, Mythos 5 and
newer, so the task panel and the per-tab task counts render empty on those
models. This is upstream behaviour, not a regression here: the tools are still
in the CLI behind an `isEnabled()` predicate driven by a remote flag, and the
gate reads the canonical model id, so the `[1m]` context variants do not escape
it. OmniFex already degrades to an empty list rather than erroring. Forcing the
tools back on with `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` would override a decision
Anthropic can reverse without shipping a CLI release, so it was left alone.

Installers remain **unsigned**.

## [0.4.127] — 2026-08-14

Two features that could never have worked. The spend ledger could not say which
model it paid, and the Brain's project filter returned nothing for every query
ever made against it. Both failed silently rather than erroring, which is why
neither was noticed.

### Fixed

- **Every spend row now names the model that priced it.** The v20 backfill
  stamped the literal `unknown` on every item indexed before the ledger
  existed — on a real vault, 132 of 137 rows. That left the headline "what has
  the Brain cost me" unable to break down by model, which is the one breakdown
  that matters: curation is pinned to Opus and costs roughly ten times as much
  per run as indexing, and a blended total hides it. The rows turned out to be
  recoverable rather than unknowable — the extraction pin moved from Haiku to
  Sonnet exactly once, at a known instant, and every row carries the timestamp
  it was indexed at. The backfill now reads the model back from that timestamp,
  and a new migration repairs databases that already ran the old one, rewriting
  only rows that never named a model and leaving correct attributions
  untouched. `brain_spend` is rebuilt with a `CHECK` so no future writer or
  backfill can add a row that cannot say what it paid for.
- **`brain_search`'s `project` filter works.** `merge()` has always honoured
  `provenance.projectLink`, note frontmatter has always had a `project` field,
  and the FTS index has always carried a `project` column weighted as a filter
  — but nothing ever computed the value. The field was empty on every note in
  every vault, so a documented search parameter returned an empty result for
  every call it was ever given, silently. The value is now derived from the
  path the material came from: a session's `projectPath`, a capture's `cwd`, an
  instruction file's `repoPath`. Existing project notes are matched by title
  and then by alias, so a `wombeats-ios` checkout attributes to
  `Projects/WombBeats-iOS.md` rather than minting a second project note beside
  it.

### Changed

- Both attributions are derived from the source material, never asked of the
  model. A fabricated value in a table people price from, or filter by, is
  worse than an absent one — so an item that cannot say leaves the field alone
  rather than guessing, and never overwrites an attribution an earlier,
  better-informed run made.

### Note

Existing vaults keep their empty `project` values until the index is rebuilt
from the Brain tab; the field is read from the Markdown, which older notes do
not carry until they are re-indexed.

Installers remain **unsigned**.

## [0.4.126] — 2026-08-14

The Brain only indexed when you were away, and spent money nothing could
account for. It now runs alongside your work, records every cent it spends in
a ledger a monthly report can read, and says which item it is on.

### Added

- **`brain_spend`, an append-only ledger of what indexing and curation cost.**
  `brain_sources.cost_usd` was a per-item snapshot that re-indexing overwrote,
  so the vault could answer "what did this item last cost" and nothing about a
  period — and because the extraction runner sweeps the throwaway CLI
  transcript, no cost report scanning session JSONL could see this spend at
  all. Each model-backed run now appends a row carrying kind, model, local
  date, all four token counts and the CLI's own `total_cost_usd`, summed at
  read time. Deliberately a new table rather than `session_cost_daily`, whose
  `(session_id, date, model)` key collides with Brain item keys for sessions
  and whose daily-total grain cannot represent re-indexing as new money.
- **Rate-limit backoff.** A rate-limited item returns to pending rather than
  being recorded as failed, the drain stops, and a 15-minute cooldown holds
  before anything is claimed again. Promised in the original design and never
  built; it is now the only brake on a queue that no longer stands down on its
  own.
- **An app-wide indexing indicator** in the titlebar — vault name and item
  N of M — seeded from the main process on mount, so arriving mid-run shows
  the true position immediately instead of waiting minutes for the next frame.

### Changed

- **Indexing runs while you work.** The queue used to yield entirely whenever
  any session tab was open anywhere in the app, which stalled it almost
  permanently — a tab is open for hours and spends rate limit for seconds of
  it. The guard that was doing the real work stays: a transcript still being
  written is still skipped, because distilling half a conversation and
  recording it as finished bakes an incomplete note in permanently.
- **A periodic drain**, every five minutes. Session close was the only
  trigger, so a drain that stopped for any reason had nothing to restart it
  until the next session happened to close.
- **The Sources table marks the row actually being indexed** as "indexing…",
  overriding the admission gate's reason while the row is in flight. The run
  banner counted "3 of 20" without ever saying which of the rows it meant.
- **Sources table narrowed from seven columns to five**, stacking Project over
  Name and Size over Cost — the latter matching the cell SessionList already
  uses — so a deep absolute path renders unabridged without the table running
  past the pane. Both halves of each stacked header keep their own sort.
- **Background drains now publish run progress** the way a manual "Index all"
  always has, with the total recomputed per item so work enqueued mid-drain
  widens the bar rather than pushing it past 100%.
- **Curation reports what it cost.** The runner kept the model's reply and
  discarded the cost half of the envelope, which made the single most
  expensive thing the Brain does the one spend nothing could report. Retries
  bill both legs.

### Fixed

- **Lifetime spend no longer resets to zero on upgrade.** Vault statistics now
  read the ledger, so migration v20 backfills it from the existing per-item
  snapshots, dated from when each item was indexed rather than from the
  upgrade. Backfilled rows are marked `model: unknown` rather than being
  stamped with today's pin — the extraction model changed from Haiku to Sonnet
  partway through, and a fabricated attribution in a table people price from
  is worse than an honest gap. Their dollar figures are the CLI's own, so they
  still total.
- **A database with no `accounts` table no longer breaks the migration chain.**
  `brain_sources`' foreign key resolves at DML time rather than at DDL time, so
  an old database could carry the table without any accounts at all; the v20
  backfill now skips rather than throwing.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run it.

## [0.4.125] — 2026-08-14

Claude Code 2.1.232 made agent spawns run in the background by default. That
one line moved every signal OmniFex used to track a subagent, and the bar had
been quietly lying ever since: rows that finished the instant they launched,
run stats that never arrived, nested agents wearing their parent's name.

### Fixed

- **A launched agent no longer reads as finished for its entire run.** With
  backgrounding now the default, `run_in_background` stopped appearing in the
  dispatch input, so the immediate "Async agent launched" ACK closed the row —
  the bar showed done, "Clear done" could delete a live agent, and the session
  went idle while work continued. The background signal is now read off the
  result (`toolUseResult.status: 'async_launched'`, with the ACK text as the
  live-stream fallback) rather than the dispatch.
- **Subagent run stats are back.** A backgrounded agent gets no `toolUseResult`
  totals, so tokens, tool count, and duration reach the transcript only inside
  the task-notification's `<usage>` block, which OmniFex was discarding. Every
  subagent row had been showing blanks.
- **Nested agents show their own names and numbers.** A child's description
  comes from its sidecar instead of being copied from its parent, and its own
  notification — previously dropped for naming no dispatched row — supplies
  its status and stats.
- **A finished agent that gets resumed goes live again.** Resuming through
  SendMessage keys the notification to the SendMessage's id, so the resumed
  run used to vanish entirely; the row now reopens for the duration and closes
  with the resumed run's own totals.
- **A child that outlives its parent is no longer reported as confidently
  done.** An agent now backgrounds its own children and returns without them —
  observed at seven minutes apart — so a finished parent no longer implies a
  finished child; those rows read as inferred until each one reports.
- **Markdown lists show their bullets and numbering again.** Tailwind's
  Preflight resets `list-style: none` and this app's hand-rolled `.prose` CSS
  set the indent but never restored the marker, so every ordered and bulleted
  list — chat, brain notes, tool output — had been rendering as flush prose
  with its numbering silently dropped.

### Changed

- Bash input redirections are documented as separately permission-checked
  (CLI ≥2.1.232): a `Bash(...)` rule covering the command does not cover the
  file it reads.
- Changelog-review watermark moves to 2.1.232.

Installers remain **unsigned**.

## [0.4.124] — 2026-08-13

Two changes about the same thing: a model answering from a lossy copy of
something when the real text was available all along.

### Added

- **A re-read directive now goes out after every compaction.** Compaction keeps
  the shape of the earlier turns and drops the specifics — the exact line
  number, the literal stderr line, the value a command actually printed. A
  model working from the summary still answers confidently about those,
  reconstructing them from the gist, and the reconstruction is
  indistinguishable from a memory. So OmniFex says so at the boundary: a short
  prompt asking it to re-read and quote the source before restating anything
  specific from before the cut. It fires on the CLI's `compact_boundary`, which
  covers auto-compaction and a hand-typed `/compact`, not only the context
  banner. Placement is the whole point — a standing instruction in `CLAUDE.md`
  is loaded at session start and compacted away exactly when it becomes
  relevant, whereas this arrives fresh on the near side of the boundary.

  It is queued rather than sent outright: the boundary lands mid-turn, and the
  prompt queue already drains on turn completion. It takes the front of that
  queue, since anything queued before the compaction would otherwise be
  answered from the degraded context this exists to repair.

  **This release has no way to turn it off.** The text is overridable through a
  `postCompact.promptTemplate` setting, but the panel that would write it is
  not built yet, so every session gets the shipped default and pays one extra
  turn per compaction. That panel is the next change. The directive also
  no-ops in TUI mode, where the CLI owns the conversation.

### Changed

- **`brain_search` hits now carry the note text.** A hit used to be an FTS
  snippet and a path, so every result a model actually wanted cost a
  `brain_read` round trip — one per note. That call frequently didn't happen:
  it answered from the snippet instead, which is a fragment the highlighter cut
  mid-sentence. Notes are mostly short, so the body rides along for a few
  hundred tokens and the second call disappears. Long notes are capped per hit
  and per response, and anything short of the whole note sets `bodyTruncated`
  so `brain_read` is still there for the rest. Both tool descriptions were
  rewritten to match — without telling the model a hit is already complete, the
  round trip survives and the body is simply paid for twice.

  Bodies are read through the vault's own note reader, so containment and the
  hard-link rejection stay the single copy of those checks now that note text,
  and not just paths, crosses the vault boundary. A note deleted between
  indexing and query degrades to one flagged hit instead of failing the search.

Installers remain **unsigned**.

## [0.4.123] — 2026-08-13

Refresh on the Brain's Sources pane now means the whole page, not just the
table — and the test suite stopped lying about an intermittent failure.

### Fixed

- **"Spent indexing" and the other vault figures now keep up.** The stats bar
  already accepted a `nonce` prop documented as "bumped after a run, so the
  figures do not go stale behind the user" — and nothing ever passed it, so it
  defaulted to `0` forever and the figures froze at whatever they read on
  mount. Closing and reopening the tab was the only thing that corrected them.
  Pressing Refresh could not have helped either way: the stats bar is a sibling
  of the Sources pane, not a child, so that pane's refresh could never reach
  it. The pane now reports vault changes upward, on a finished run and on
  Refresh, and the header's note count re-reads with them.
- **The queue chip on the same bar had the identical defect** — its own
  internal counter, no polling, so a background drain changed `queued · done`
  with nothing on screen to notice. It refreshes with everything else now.

### Changed

- **Every test run leaves a machine-readable record** at
  `.vitest/last-run.json`. Terminal output was the only account of a run, and a
  failure whose name scrolled past was unrecoverable — the only route back was
  another run, which for an intermittent failure samples a new outcome rather
  than replaying the old one.
- **The account-identity watcher tests are deterministic.** They flaked under
  full-suite load, and the obvious lever — a longer timeout — had already been
  pulled and could not work. Instrumenting a failing run with a second,
  independent watcher on the same directory recorded *zero* filesystem events
  in ten seconds while the file on disk held the new value the entire time:
  under vitest's worker pool the event is dropped outright, not delivered late.
  They now retry the write rather than extending the wait. Twelve consecutive
  full runs clean; previously roughly one in three failed. A genuine
  regression still fails loudly rather than being retried away.
- The same tests no longer leak fixture directories into the system temp dir
  (~30 per run, 1535 had accumulated).

Installers remain **unsigned**.

## [0.4.122] — 2026-08-13

Brain indexing runs now live in the main process, so they survive leaving the
page — and the progress bar reports work done rather than work started.

### Fixed

- **The indexing progress bar no longer fills instantly.** It sized itself on
  items *started*, not items finished, so a one-item run read 100% from its
  first frame — before any work had happened — and an N-item run reached full
  the moment the last item *began*, never showing that item run. It now
  measures items completed. A single-item run gets an indeterminate sweep
  instead of a percentage, because indexing one item is a single opaque await
  that reports nothing partway: any figure there would have been invented.
- **A run no longer vanishes when you leave the Sources pane.** The Brain tab
  unmounts the pane on a sub-tab switch, and the run lived in component state,
  so navigating away left tokens being spent with nothing on screen saying so —
  and no listing refresh when it finished. The pane now rebuilds its banner
  from the main process on mount, so a run it never saw start still draws.

### Added

- **Refresh button on the Sources pane.** Deliberately live *during* a run: a
  run only re-lists once the whole selection finishes, so this is the only way
  to watch statuses land one at a time — and it is how you re-check rows that
  went stale while the pane was unmounted.
- **`brain_index_selection` and `brain_current_run` IPC channels**, plus a
  `brain-run-progress` event broadcast to every window. Indexing runs one item
  at a time at concurrency 1, matching the queue worker's contract with the
  shared rate limit, and still touches only the rows you ticked — never a queue
  drain. Per-item failures are recorded and stepped over rather than abandoning
  the rest of a selection.

### Removed

- **`brain_index_source` and `api.brainIndexSource`.** Once the preview panel's
  Index button routed through the tracked path they had no callers, and keeping
  them would have left a second way to spend tokens with no run record —
  exactly the failure this release fixes. The `indexSource` service method is
  untouched; the queue worker still uses it.

Installers remain **unsigned**.

## [0.4.121] — 2026-08-13

A changelog-review pass against Claude Code 2.1.231.

### Changed

- **Reviewed the Claude Code changelog through 2.1.231**, clearing the "CLI
  ahead of review" badge. The range held one entry — an MCP OAuth redirect-URI
  fix for servers with a pre-registered OAuth client, reconciling 2.1.229's
  `localhost` → `127.0.0.1` switch. It lands entirely inside the CLI process:
  OmniFex's MCP service only reads and writes config files and never builds a
  redirect URI, and the `mcp_status` control response stays shape-compatible.
  No OmniFex change was needed, but signing in to an OAuth MCP server from
  inside a session works again. 2.1.230 carries no changelog entry at all.

Installers remain **unsigned**.

## [0.4.120] — 2026-08-13

The Brain page, rebuilt — and it can now tell you what it has cost you.

### Added

- **Indexing costs, per item and per account.** Every indexing run already paid
  for a CLI call whose reply carried the exact cost and token usage; OmniFex
  parsed out the text and threw the rest away. It is now recorded: a sortable
  **Cost** column with a token breakdown on hover, and a **Spent indexing**
  total in the stats strip. These are the CLI's own figures, not an estimate
  from a pricing table that would drift. A retry is added to the bill rather
  than replacing it — a garbled first answer is spent money, not a refund.
- **A Settings tab** on the Brain page, holding vault setup and repair plus the
  three switches that let the Brain spend unattended (Auto-index, Auto-curate,
  Expose to Claude). The queue's actions stay with the source list they act on.

### Changed

- **The Brain page follows the Projects layout**: a title and blurb above a
  single card, the vault's name and note count at its top left, the account
  selector at its top right, and Notes / Sources / Settings tabs beneath. The
  tabs are the standard size used everywhere else in the app.
- **A vault that needs setting up no longer replaces the page.** It selects the
  Settings tab and disables the other two, so the account selector stays
  reachable — previously a broken vault stranded you on the account you were
  trying to leave.
- **Clearer stats.** "Timeline entries per note" is now "Sessions recorded per
  note", rendered as one badge per bucket with the reading direction spelled
  out ("4 notes have 1–3 entries") and the buckets past the curation threshold
  marked. Every string about curation now says what it does for you — cheaper
  recalls — instead of assuming the word explains itself.

### Fixed

- **A session split across two folders is one item again.** Resuming a
  conversation in a different directory continues it in a second transcript
  file under the same session id. Those halves collided: they shared one row of
  state, ticking one ticked both, and indexing distilled half the conversation
  and marked the whole thing done. One session is now one source, spanning every
  file that belongs to it, and change detection covers all of them.
- **"View in Log" reaches the Log.** It landed on Settings and stopped there.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run.

## [0.4.119] — 2026-08-13

The Brain stops indexing conversations you are still having.

### Added

- **A Name column in the Sources pane.** Each row now shows what it actually
  is — a session's id, or a file-backed item's file name (never the whole
  path). Sortable and searchable. Without it every row was anonymous: the
  project column is shared by dozens of rows, so nothing on screen said which
  conversation a row was.

### Fixed

- **A session that is still open is no longer indexable.** Its transcript is
  still being written, so indexing distilled half a conversation, recorded the
  item as done, and — because extraction asks a non-deterministic model — left
  a note that would never match the finished session. Open sessions are now
  marked "In use", cannot be ticked, and are refused by the backend at press
  time, so the badge lagging a listing cannot cost anything. The refusal
  ignores "force": the objection is not that the file looks unchanged, it is
  that the conversation is not over.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run.

## [0.4.118] — 2026-08-13

Hardening from the Claude Code 2.1.224 → 2.1.229 changelog review.

### Fixed

- **A malformed tool call no longer blanks the app.** Claude Code 2.1.229 fixed
  its own crash-to-error-screen when a tool call carried a non-string `glob`,
  `file_path`, or `command`. It tolerates the value rather than rejecting it
  upstream, so the malformed block still reaches the transcript — where a
  numeric `file_path` threw inside the syntax-language lookup. The nearest error
  boundary was the app-level one, so one bad message blanked all of OmniFex, and
  blanked it again on every replay of that session.
- **A malformed tool call no longer blocks a permission prompt.** The same
  payload reached the permission card's preview builder as a declared string,
  so the card threw and took Allow / Deny with it — leaving the session waiting
  on an answer that could not be given. Malformed fields now fall through to the
  raw-JSON display in both places.

### Changed

- Every transcript row renders inside its own error boundary, so a message that
  cannot be rendered is contained to one row instead of the whole window.
- Reviewed CLI watermark moved to 2.1.229.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run.

## [0.4.117] — 2026-08-13

The Brain ships: a per-account Markdown knowledge vault that reads what you
have already done and makes it retrievable in later sessions.

### Added

- **The Brain — a per-account vault.** Each account gets its own Obsidian-style
  folder of Markdown notes, git-versioned and FTS5-indexed. Per account, not
  per app: a work transcript can never be indexed through the personal account,
  and one account's material can never surface in another's retrieval.
- **Four sources feed it.** Session transcripts, explicit captures, Claude
  Code's own auto-memory files, and repo instruction files (`CLAUDE.md`,
  `AGENTS.md`). Auto-memory and repo artifacts are *translated* rather than
  extracted — they are already curated prose, so running them through a model
  would spend a token to rewrite what you deliberately wrote.
- **A deterministic admission gate.** Sessions under two prompts, with no
  assistant prose, or that died on a startup error are skipped with no model
  call. The Sources pane shows the reason for every verdict, so the gate can be
  checked before it spends anything.
- **MCP server and `/recall`.** The vault is reachable from Claude sessions —
  automatically for sessions started in OmniFex, and optionally registered into
  an account's Claude config so terminal sessions reach it too.
- **Curation.** Long notes are compressed so recalling one costs less context.
  The model proposes a summary and which facts to promote; a pure fold decides
  what is actually removed, so the model never chooses what to delete. Every run
  commits as "Curation", so `git revert` in the vault undoes it.
- **Vault statistics.** Note count, size, what one recall costs a session, how
  many notes are long enough to curate, and the Timeline histogram behind that
  judgement.
- **A Sources operational pane.** A sortable, filterable, multi-select table
  over everything discovered: project, type, date, size, status. Indexing runs
  only on the rows you tick, with a live progress banner naming what it is
  working on. Rows already indexed and unchanged cannot be ticked, since
  indexing would refuse them anyway.
- **Durable per-project inclusion.** Scratch paths (`/private`, `/tmp`,
  `/var/folders`) are excluded by default and the choice is overridable per
  path — the only thing that keeps a temp project out of the vault while
  Auto-index is on.
- **Two off-by-default switches**, Auto-index and Auto-curate. Both spend tokens
  unattended, so neither is on until you say so.

### Changed

- **A project is identified by its folder path**, recovered from each
  transcript's own `cwd` rather than decoded from the CLI's directory encoding.
  That encoding is lossy — a folder whose name contains a dash decodes to a path
  that does not exist — and every source now agrees on one identity, so a
  session, its auto-memory and its `CLAUDE.md` are one project.

### Fixed

- **The account dropdown no longer clips its options** to the height of the
  trigger. A stray Radix viewport constraint made every `Select` in the app open
  as a one-line scroller.
- **User-scope MCP servers are written to `.claude.json`**, not `settings.json`,
  which is where the CLI actually reads them from.

Installers remain **unsigned**.

## [0.4.116] — 2026-08-10

### Changed

- **The projects list puts its controls up front.** The row was Name,
  Account, Last activity, and then a cluster of actions trailing off the
  right edge, with the pin tucked inside the name cell. Controls now lead:
  the pin sits furthest left on its own, so pinned projects are scannable
  straight down the row edge, and Sessions and Launch follow immediately
  before the project name.
- **Launch and Sessions are icon-only.** The session count stays visible as a
  numeral beside the list icon — it only ever lived inside the "Sessions (n)"
  label, so stripping the text would have removed the only place the count
  was shown.
- **Every row control shares one style.** The pin and the settings gear were
  bare buttons with their own padding and hover treatment; all four controls
  now use the same outlined button, so the row reads as one set instead of
  two visual languages. Pinned still looks distinct from unpinned — the icon
  fills in.
- **The settings gear moved to the far right**, alone in its own column, so it
  reads as a project-level escape hatch rather than a fourth row action.
- **Every column is labelled now**, including the three that previously had
  blank headers: Pin, Actions, and Settings.

### Fixed

- Icon-only buttons carry accessible names. Without the visible text, a
  screen reader would have announced them as unlabelled buttons.

Installers remain **unsigned**. macOS Gatekeeper will block the first launch —
right-click the app and choose Open.

## [0.4.115] — 2026-08-08

### Fixed

- **"Allow always" on a file edit now actually sticks.** When you approved a
  write or an edit and told OmniFex to remember it, the rule it saved was
  `Write(path)` — a form Claude Code stopped consulting in 2.1.210. The rule
  landed in `.claude/settings.local.json`, looked right, and did nothing: the
  same file prompted again next time, and the CLI printed a warning about it at
  every startup. OmniFex now writes `Edit(path)`, which is the form file
  permission checks actually match, and which covers every file-editing tool.
  Existing dead rules in your settings can be fixed by changing `Write(` to
  `Edit(` — the path part was always correct.
- **The CLI's "accept edits for this session" offer is no longer thrown away.**
  For file edits the CLI doesn't suggest a saveable rule at all; it suggests
  switching the session to accept-edits mode. OmniFex was discarding that
  suggestion while building its own, so the option never reached the approval
  card. Both are now kept.
- The inline warning in the permissions editor that flags unmatched rule forms
  now covers `MultiEdit(path)` as well as `Write(path)` and `NotebookEdit(path)`.

Installers remain **unsigned**. macOS Gatekeeper will block the first launch —
right-click the app and choose Open.

## [0.4.114] — 2026-08-07

### Fixed

- **The changelog-review button now works on a fresh clone.** Clicking the
  "Claude Code is ahead of the changelog" warning opens a session and asks it to
  review what changed — but the instructions for that review lived in a file
  under `.claude/`, which git ignores. It was never in the repo, so on any copy
  of OmniFex but the author's the button opened a session that asked for a
  command nothing had ever installed, and quietly did nothing useful. The
  instructions now ship inside the app.

### Added

- **Settings → General: "Changelog review prompt".** The instructions that
  review session is started with are now yours to edit, with a Reset to default
  button. `{reviewedVersion}` and `{installedVersion}` are filled in with the
  range that actually drifted. Leave it blank to use the built-in prompt.

### Changed

- **The review is told the right version range.** The old prompt used positional
  `$1`/`$2` markers, which were being substituted incorrectly — the review was
  told to start from the version you have installed rather than the one OmniFex
  was last checked against, so its own description of the range was wrong. The
  versions are now named and filled in directly.

Installers remain **unsigned** — macOS Gatekeeper blocks the first launch;
right-click → Open to get past it.

## [0.4.113] — 2026-08-07

### Fixed

- **A command asking for permission now shows you what will actually run.** The
  approval card used to print the command exactly as sent, which meant a command
  could pad itself with invisible characters — zero-width spaces, text-direction
  overrides, tabs — and appear on screen as something shorter or different than
  what would execute. Those characters are now spelled out (`<U+200B>`), tabs are
  drawn as `⇥`, and a note tells you how many were found. A command too long for
  the preview box now says how many lines it has instead of quietly scrolling the
  rest out of sight. This card is the only place OmniFex ever asks you to approve
  a command, so it needed to be the honest one.
- **Projects with dots, underscores or spaces in their path now find their own
  history.** OmniFex worked out where Claude Code stores a project's sessions by
  swapping `/` for `-`, but Claude Code replaces every non-alphanumeric character
  and shortens very long paths. Any project whose path didn't happen to be plain
  letters and slashes — `my_app.v2`, `Client Work` — had OmniFex looking in a
  folder that was never written, so session history, costs and subagent details
  came up empty. The two now agree, verified against the installed Claude Code.

Installers remain **unsigned** — macOS Gatekeeper blocks the first launch;
right-click → Open to get past it.

## [0.4.112] — 2026-08-07

### Added

- **The "Claude Code is ahead of the changelog" warning is now a button.** When
  the Claude Code version you have installed has moved past the one OmniFex was
  last checked against, the Updates panel says so — and now clicking that
  warning opens a session in the OmniFex source folder and starts the review of
  exactly the versions that changed, instead of leaving you to set it up by
  hand. If OmniFex can't work out where your source folder is, the warning stays
  as plain text and points you at the new setting.
- **Settings → General: "OmniFex checkout".** Tells the above where your OmniFex
  source folder lives. Leave it blank and OmniFex finds it on its own.

Installers remain **unsigned** — macOS Gatekeeper blocks the first launch;
right-click → Open to get past it.

## [0.4.111] — 2026-08-07

### Fixed

- **Streaming a reply no longer costs a fifth of a CPU core.** While an answer
  was arriving, the bubble holding the in-progress text re-parsed the whole
  answer — markdown, code highlighting and all — around sixty times a second,
  and the longer the answer got the more each pass cost. It now refreshes ten
  times a second and reuses the highlighting it already built, which reads the
  same on screen while doing a fraction of the work. The first words of a reply
  still appear the moment they arrive.

Installers remain **unsigned** — macOS Gatekeeper blocks the first launch;
right-click → Open to get past it.

## [0.4.110] — 2026-08-05

### Added

- **Project settings are reachable.** The screen holding CLAUDE.md and the
  hooks editor had no way in — nothing in the app ever navigated to it. Every
  row on the Projects list now has a settings action that opens it.
- **Hooks for every Claude Code lifecycle event.** The editor knew five;
  Claude Code fires thirty-one. Session start and end, prompt submission,
  permission decisions, subagent start and stop, compaction, config and file
  changes, and MCP elicitation are all configurable now, grouped by area, each
  offering the values its own matcher accepts rather than tool names
  everywhere. The ten events that always fire no longer show a matcher field
  that would have done nothing.
- **Claude Code tells you when it has moved on.** The Updates button carries a
  marker when the installed CLI is newer than the release OmniFex was last
  checked against, with the versions shown in its popover. Wrapping a CLI that
  updates itself means its changes can quietly break things; this restores the
  signal the old pinned SDK version used to give.
- **Nested subagents appear in the subagent bar.** A subagent that dispatches
  its own subagent produced a branch OmniFex could not see at all — the
  grandchild is recorded only in its parent's transcript. Those runs are now
  read and shown, indented under the agent that started them.
- **Each subagent's own effort level.** A subagent dispatched at a different
  effort than its session now says so alongside its model and token count.
- **Notice when Claude Code skips an MCP server.** A server whose config it
  rejects is dropped silently and never appears in the MCP status panel, so
  the only symptom was a server that was mysteriously absent. A dismissible
  banner now names each one and quotes the reason.

### Changed

- **The Projects list reads as one column of projects.** Each row puts the pin
  ahead of the project name and the path beneath it in smaller type, so the
  name leads and the path is there when you want it. Long paths wrap in full
  instead of being cut with an ellipsis. Launch and Sessions became labelled
  buttons with the session count on the button itself, replacing the separate
  Path and Sessions columns and the icons that stood for them.

### Fixed

- **Hooks on Stop, Notification and Subagent Stop are no longer corrupted.**
  OmniFex stored these in a shape Claude Code does not execute, so an existing
  hook opened blank and saving would have broken it. Hooks configured through
  OmniFex now run.

### Notes

- Installers remain **unsigned**. macOS Gatekeeper will block first launch;
  right-click → Open to get past it.

## [0.4.109] — 2026-07-31

### Fixed

- **OmniFex quits when you close it.** macOS reported it as "running in the
  background" because closing the last window left the process resident in the
  Dock — the stock Electron convention, which this app never wanted. It now
  quits on every platform.
- **A quit that would end work in flight asks first.** Closing a window now
  stops any session mid-turn, so both quit paths show a dialog naming how many
  sessions are still working. Cancel is the default and the escape key, so a
  stray Return cannot kill a turn. Update-driven quits skip the question — the
  installer already gates on busy sessions, and a second prompt could strand a
  half-applied update.
- **A cancelled quit no longer tears the app down.** Shutdown moved from
  `before-quit` to `will-quit`: preventing a quit does not stop Electron
  calling the remaining `before-quit` listeners, so cancelling would have
  closed the database and stopped every session underneath a still-running app.

Installers remain **unsigned**.

## [0.4.108] — 2026-07-30

### Added

- **Step through the transcript one message or one prompt at a time.** Four new
  buttons sit between scroll-to-top and scroll-to-bottom: previous/next message,
  and previous/next prompt. The prompt pair walks the conversation's actual
  turns, skipping tool results, assistant messages, skill injections, and any
  subagent's prompt — it lands only on things you typed.
- **`/compact` summaries are stepped over.** They are session machinery rather
  than conversation, and they are long. A collapsed "N Hidden Events" group is
  still a stop, since stepping past it would skip the only handle that reaches
  what is inside.

### Changed

- **The scroll buttons are now three icon families**, because six stacked
  buttons are indistinguishable at 14px: double chevrons jump to an end, single
  chevrons step one message, arrows step one prompt.

### Fixed

- **The floating scroll buttons have accessible names.** They are icon-only and
  their labels lived in a hover tooltip, which is nothing to a screen reader.

Installers remain **unsigned**.

## [0.4.107] — 2026-07-30

### Added

- **`/compact` summaries render as their own message kind** (`user.compactSummary`)
  instead of as something you typed. The CLI writes the post-compaction recap as
  a `user` record, so it arrived wearing your color and offering a Resend button
  that would have re-sent the entire recap. The new kind is collapsible, teal,
  labelled "Compacted", and configurable in Settings → Chats like every other
  kind.
- **The context rail is colored by proximity to the budget** — green, amber,
  red — so a long session can be scanned for where it got expensive without
  reading a number. Thresholds come from the same function the context-pressure
  banner uses, so the two cannot disagree about where amber starts. The banner's
  own on/off switch is ignored: the rail has its own toggle, and honouring both
  would paint a uniformly green history for anyone who turned the banner off.

### Fixed

- **The rail's readout no longer overruns the next row.** It was absolutely
  positioned, so it contributed no height and a short row let its numbers print
  over its neighbour's — worst at a compaction marker, the shortest row in the
  transcript carrying the most label lines.
- **The rail reads as one continuous line.** It was 1px and stopped at each row's
  edge, rendering the series as a dashed ladder; it is now 4px, and the inter-row
  spacing moves inside the row while the rail is on so consecutive segments meet.
  Messages keep the same visual separation.
- **The transcript no longer jogs sideways partway down.** The rail's gutter is
  reserved from the first row, where before it appeared only once the first
  usage reading arrived — leaving the opening messages un-indented and every
  later one pushed right.
- **The rail's size readout is larger and leads the row**, above the proportional
  bar rather than below it. The jump and "compacted" annotations stay small: the
  gutter is 4rem wide and "compacted" wraps at the larger size.
- **A resumed session that begins at a compaction no longer shows a phantom
  spinner.** Because the summary classified as an ordinary prompt, the in-flight
  predicate read it as a prompt awaiting a reply that would never come.

Installers remain **unsigned**.

## [0.4.106] — 2026-07-30

### Fixed

- **The context-timeline toggle now sits beside the rail it controls**, at the
  bottom-left of the transcript, instead of in the scroll-button stack on the
  far side of the message column.
- **The toggle shows when it is on.** Its active state was a tinted glyph, which
  at 14px against a translucent button was near-invisible — the exact question
  the control exists to answer. It now carries a filled background and border.
- **The prompt-cache TTL notice stays until dismissed.** It cleared as soon as
  any later turn wrote cache, which during a busy turn is seconds — often before
  it had been read.

Installers remain **unsigned**.

## [0.4.105] — 2026-07-30

### Added

- **Context timeline rail.** A vertical gutter alongside the transcript showing
  the context size at each message, so a session can be reviewed after the fact
  to find where context jumped. Bars scale with window occupancy; steps over the
  context-jump threshold get an amber marker and a delta label, and a
  compaction renders as a labelled break. Off by default — toggle it from the
  floating button stack at the bottom-right of the transcript. Works on old
  sessions with no re-run, since the readings were always in the transcript.

### Fixed

- **The context-jump notice now measures a turn, not a tool-loop step.** It
  differenced the two most recent assistant messages, but one prompt produces a
  whole loop of them — so a large load registered on a single message and was
  wiped seconds later by the next step. Replaying a real session where a skill
  load added 324,691 tokens: the notice was visible for 1 of 329 render states
  before, and 80 after. It is now anchored to the prompt you typed and holds
  until the next one. Growth accumulated across several sub-threshold steps is
  caught too, which the old check structurally could not see.
- **Subagent context no longer leaks into main-thread figures.** A subagent's
  `usage` describes its own context window; counting it could fabricate a
  main-thread jump that never happened.

### Changed

- The context-jump and cache-TTL notices are now dismissible. Dismissal is keyed
  to the prompt that caused it, so waving one off never suppresses the next.

Installers remain **unsigned**.

## [0.4.104] — 2026-07-30

Supersedes 0.4.103, which was tagged but never released — it carried the
Opus 5 pricing bug below. Everything listed under 0.4.103 ships here.

### Fixed

- **Opus 5 costs were reported at three times the real rate.** The pricing
  table matched `opus-4-5` through `opus-4-8` explicitly and then fell through
  to a bare `opus` catch-all still priced for Opus 3 at $15/$75 per MTok.
  `claude-opus-5` matched none of the specific rows, so it landed on the
  catch-all — and since Opus 5 became the default Opus, that inflated every
  cost figure the app displayed. Opus 5 bills at $5/$25, the same as Opus 4.8.
  Modern Opus models now each have their own row above the legacy catch-all.

### Added

- **Fast-mode turns are priced correctly.** Fast mode bills at $10/$50 per
  MTok — double standard — on the two models that support it (Opus 5 and
  Opus 4.8). Cost is now taken from `usage.speed` per turn rather than
  assuming every turn ran at standard speed. An explicit pricing override
  still wins, so a rate you set by hand is never silently doubled.

Installers remain **unsigned**. macOS Gatekeeper will block first launch;
right-click → Open to get past it.

## [0.4.103] — 2026-07-30

### Added

- **Context-pressure banner.** When a session's context passes a budget you set,
  a banner appears across the top of the session — amber at 80% of the budget,
  red at 100%. Clicking it runs `/compact` and it clears itself once the
  compaction lands. The budget is either a percentage of the window or an
  absolute token count (default 250k). An absolute budget clamps to 95% of the
  real window, so red stays reachable on a 200k session where the CLI
  auto-compacts before the ceiling. Not dismissible by design — a warning you
  can wave away becomes one you wave away reflexively — but it can be turned
  off entirely in Settings → General.

- **Prompt-cache countdown.** The session header now shows how much of the
  prompt cache's lifetime is left under the context gauge (`cache 42m left
  (1h)`), turning amber at 80% elapsed and red at 90%, and the tab picks up a
  matching indicator so a background session's cache running out is visible
  from another tab. There is no readable cache-TTL setting to consult — the
  effective TTL depends on env knobs plus subscription state, usage overage,
  query source and a server-controlled allowlist — so the TTL is observed from
  what the CLI actually reported in `usage.cache_creation`. No observation
  means no timer rather than a guess.

- **Single-turn context jumps are flagged.** A skill or file load can add
  hundreds of thousands of tokens in one turn; a "compact every N turns" habit
  structurally can't see that. Any turn adding more than a configurable amount
  (default 50k) now gets a one-line note. It reports rather than offering to
  compact, on purpose: compacting straight after a big load would discard the
  thing that was just loaded.

- **Cache TTL changes are surfaced.** A 1h → 5m drop usually means usage
  overage, and it shrinks the follow-up window twelvefold. The change now gets
  a one-line note, and the countdown names the active TTL inline so the drop
  stays legible afterwards.

### Changed

- Tab status indicators gain a configurable "prompt cache expiring" glyph
  (default hourglass, yellow → red), editable alongside the existing four in
  Settings → General. Unlike the others it does not pulse — flashing suits "I
  need you now", not a countdown that would strobe for minutes.

Installers remain **unsigned**. macOS Gatekeeper will block first launch;
right-click → Open to get past it.

## [0.4.102] — 2026-07-29

### Fixed

- **Images returned by tools now appear in the transcript.** Screenshots from
  MCP browser/devtools tools — and `Read` on an image file — were silently
  dropped, leaving only the tool-call entry behind. An image arrives nested
  inside a `tool_result` rather than as top-level content, and three layers
  each discarded it on the assumption another handled it: the visibility filter
  treated the message as empty for any widget-backed tool, the renderer
  returned nothing because "a widget handles this", and the widget in question
  (`MCPWidget`) never read its result at all. A fourth bug sat behind those —
  the array-content path would have printed an image's entire base64 payload
  as text. Extraction is now shared by the filter and the renderer, so the two
  can't disagree, and both the Anthropic and raw MCP image shapes are accepted.

- **The image lightbox no longer opens off the edge of the window.** `w-fit` on
  a `left-[50%]`-anchored fixed element resolves its width against the space
  from that anchor to the right edge — half the viewport. Measured at 1200px
  wide, the container came out 600px while the image inside was allowed 1080px,
  so it overflowed and ran off-screen with the centering computed on the wrong
  width. The preview box is now sized explicitly and the image scales within it.

- **Tool-result images are now styled like every other message.** They render
  as a framed card with a title, icon, and footer chip instead of an
  un-framed block, and they have their own entry in Appearance settings
  (`Tool result image`) so color, icon, label, and compact-mode visibility can
  be set independently of ordinary tool output. They stay visible in compact
  mode by default — a returned screenshot is usually the point of the call,
  not plumbing.

- Corrected an ineffective test-timeout fix from v0.4.101: the account-identity
  watcher tests raised an inner timeout above Vitest's per-test limit, which
  could never take effect. The per-test timeout is now raised instead.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run it.

## [0.4.101] — 2026-07-27

### Added

- **Account email verification.** Accounts can record the email their config
  directory is expected to be signed in as, and OmniFex confirms it at session
  start. Nothing in the `override → path rule → null` resolution chain checked
  *who* was actually logged in, so a config dir silently re-authenticated as a
  different account would happily run a session against it. The field lives in
  the account editor with a **Detect** button that fills it from
  `claude auth status --json`, and first-run discovery prefills it, so the
  feature works without typing anything. Leaving it blank opts out — those
  accounts perform zero extra I/O.

- **Verification shields on the account badge.** Green check when the config
  dir is signed in as the expected account, red alert when it's a different
  account or signed out, muted question mark when the check couldn't run. The
  shield replaces the engine brand mark only when there's a verdict to report;
  accounts with no expected email keep the badge exactly as before, since
  asserting "verified" for an unconfigured check would be a claim we haven't
  earned.

- **Session identity checks, twice, neither blocking.** A pre-flight read of
  `<configDir>/.claude.json` before the CLI spawns (both chat and terminal
  modes), then a stronger re-check against the account the CLI itself reports
  in its `system:init` payload — the identity of the process actually running,
  which catches a credential file that has gone stale. A mismatch shows a
  dismissible banner naming expected vs detected; the session still starts.

- **Restart session.** When a mismatch means the *running* process holds the
  wrong credentials, the banner and the account popover offer a restart —
  logging back in can't reach an already-spawned CLI. The restart stops the
  process and cold-starts with `--resume`, preserving the conversation. When
  the mismatch was only a stale expectation that now matches the session,
  everything simply turns green and no restart is offered.

- **Automatic re-checking.** One filesystem watcher per Claude config
  directory, mirroring the existing Codex auth watcher: log out and back in
  from a terminal and the shields self-correct without a restart or a manual
  refresh. The badge in Settings and a **Re-check** button in the account
  popover force an immediate check on demand.

### Changed

- The Settings account row now states the *passing* verdict, not just
  failures. Rendering nothing on success made "verified", "not configured",
  and "the check never ran" indistinguishable, which is how a silently broken
  safety check gets mistaken for a clean bill of health. A config directory
  that no account owns is now its own reported state rather than being folded
  into "opted out", and it writes a warning to the app log.

Installers remain **unsigned** — macOS Gatekeeper will block first launch;
right-click → Open to run it.

## [0.4.100] — 2026-07-24

### Fixed

- **Account editor no longer stretches its content past the dialog edges.**
  `DialogContent` is a grid whose single *implicit* column is sized `auto`, so
  the track's base size is the largest min-content contribution of its
  children — free to exceed the dialog's own content box. The session-defaults
  row supplied that contribution (three `flex-1` fields wrapping
  `whitespace-nowrap` triggers), widening the track for every sibling and
  clipping the description, the inputs, and the Save button at the padding
  edge. The column is now explicit as `minmax(0, 1fr)`, capping the track so
  children shrink and their labels truncate. Fixes every dialog, not just the
  account editor.

### Changed

- **Quick Launch moved into the Projects "Name" column**, right-aligned
  against the column edge, so the launch affordance sits next to the thing it
  launches. The actions cell keeps Pin + Sessions and no longer carries a
  duplicate Zap icon.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to get past it.

## [0.4.99] — 2026-07-22

### Added

- **Live subagent narration.** Chat sessions now spawn the CLI with
  `--forward-subagent-text` (CLI ≥2.1.211): each SubagentBar row shows what
  the subagent is actually saying/thinking as its live progress line, between
  the CLI's periodic tool/token progress ticks. Forwarded subagent traffic is
  kept out of the main transcript, the turn spinner, the header model summary,
  and the session cost tally (subagent totals still surface via row meta).
- **Effort mirroring.** The CLI (≥2.1.212) now stamps the reasoning-effort
  level on assistant transcript lines, so terminal-mode effort changes are
  detected and mirrored into the read-only Effort picker — previously
  impossible ("effort never reaches the JSONL").
- **Permission rule authoring warning.** The session permissions editor warns
  inline when a rule is in a form the CLI never matches
  (`Write(path)`/`NotebookEdit(path)`/`Glob(path)`, per CLI ≥2.1.210) and
  suggests the `Edit(...)`/`Read(...)` replacement.

### Changed

- `docs/permission-syntax.md` updated for CLI 2.1.208–2.1.214 semantics:
  Edit/Read-only file-permission matching, `Read` deny rules covering the
  Edit tool, and single-segment `dir/**` anchor narrowing.

### Fixed

- **Session widget model desync.** Changing the model mid-session (picker or
  `/model`) updated the popover picker but left the header summary naming the
  old model until the next turn completed. The live model signal now refreshes
  the moment the CLI confirms the switch, in both chat and terminal modes.
- System messages that carry their text in a `body` field no longer render as
  a label-only card in the transcript.

Installers remain **unsigned**.

## [0.4.98] — 2026-07-21

### Added

- **Quick Launch on the project list.** Each project row now has a ⚡ Quick
  Launch button that starts a fresh session immediately, bypassing the sessions
  page. It resolves the launching engine/account/session-defaults up front, and
  falls back to the sessions page (with the usual "no account configured"
  guidance) when no account routes to the folder.
- **Dedicated Sessions button** on each project row to open the sessions page —
  the behavior the old Launch affordance used to carry.

### Changed

- Project-row action icons (Pin, Quick Launch, Sessions) now use the app's
  styled tooltip on hover instead of the native browser tooltip; screen-reader
  `aria-label`s are unchanged.

### Removed

- The per-project **Delete** button (and its confirm dialog) on the project
  list, along with the duplicated launch glyph next to the project name.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.97] — 2026-07-18

### Added

- **Session cost tracking.** Every session's cost is now computed directly from
  its transcript tokens — model- and cache-aware, with per-request dedup — and
  surfaced in three places: a live cost widget in the account header for
  cost-based accounts, a new per-session figure in the session list, and a
  dedicated **Costs** view with UTC-month reconciliation filters and a rescan
  button. A durable `session_cost_daily` table (seeded by a startup backfill and
  refreshed by an hourly sweep and a live watcher) means costs survive
  transcript pruning and are available without opening a session.
- **Pricing overrides editor** in Settings, so per-model rates can be corrected
  or extended without a code change.
- **Styleable message categories** for `rate_limit_event` and `thinking_tokens`
  system lines, so they can be themed distinctly in the transcript.

### Changed

- **Session list Size/Cost column.** Size and cost are merged into one stacked
  cell (size on top, cost below), styled like the Date column. The standalone
  agent-type column is gone — the engine (Claude/Codex) is now shown as an icon
  prefixed to the Date cell.

### Fixed

- **Opening a session now shows that session's real cost.** The header cost pill
  and context meter previously snapped to an unrelated session's value. Two
  id-plumbing bugs were behind it: the resume seed no longer refuses to follow a
  newly-opened session, and the tab-keyed rebind no longer reattaches a reused
  tab to a leftover session (it verifies the live session matches before
  rebinding, otherwise resumes the one you opened).
- **Backing out of a session now closes it**, tearing down the main-process
  handle and clearing the tab slice so no stale session stays bound to a reused
  tab.
- Session rows are de-duplicated when a session spans multiple encoded project
  directories.
- The cost pill shows a single currency marker (the icon carries the `$`).
- Assorted cost-watcher hardening: override validation, a watcher race fix,
  cache-token pricing, worktree-aware transcript lookup, resolved-dir cache
  cleanup on unwatch, and surfaced rescan/save errors.

Installers remain **unsigned**.

## [0.4.96] — 2026-07-14

### Fixed

- **A project no longer appears twice in the Projects list.** Claude can leave
  several encoded project directories resolving to one real folder (notably
  after a folder rename, when it keeps writing the new working directory into
  the old one). The list keyed on the encoded directory name rather than the
  path it actually displays, so such a project listed once per directory —
  visually identical rows that pinning, which keys on the path, could not tell
  apart. Projects are now merged by path: one row per real folder, its sessions
  the union of every contributing directory, so no conversation becomes
  unreachable. Opening a session and deleting a project follow the same rule —
  deleting removes every directory behind the row.

### Changed

- **The pinned group now closes with a double rule**, so pinned projects read
  as a distinct block rather than relying on the pin icon alone. It appears
  only when unpinned rows actually follow.

Installers remain **unsigned**.

## [0.4.95] — 2026-07-14

### Added

- **Pin projects to the top of the Projects list.** A pin button sits in each
  row's actions (outline when unpinned, filled when pinned). Pinned projects
  form a group that always leads the list — under every sort column and both
  sort directions — and the active sort orders rows within the pinned group
  and within the rest. Pins persist across restarts. Deleting a project also
  drops its pin, so a later project at the same path is never born pinned.

### Security

- **vite 6.4.3** — fixes a `server.fs.deny` bypass (GHSA-fx2h-pf6j-xcff) and
  a launch-editor NTLMv2 disclosure (GHSA-v6wh-96g9-6wx3). Both are
  Windows-only and dev-server-only, so neither affected shipped macOS builds.
- **undici 7.28.0** (via jsdom, test-only) — clears six advisories including
  two SOCKS5 proxy issues; **js-yaml 4.3.0** (via eslint) and
  **@tootallnate/once 2.0.1** (via node-gyp).
- All of the above are build/test tooling and none of it ships: the packaged
  app bundles only better-sqlite3, bindings, file-uri-to-path, node-addon-api
  and node-pty.

### Changed

- Added `.github/dependabot.yml`, ignoring major bumps of vite and
  @vitejs/plugin-react. Dependabot repeatedly proposed vite 8 (the
  Rollup→Rolldown migration) as a security fix, but the advisories are patched
  in 6.4.3 within our existing range. Patches and minors still flow.

Installers remain **unsigned**.

## [0.4.94] — 2026-07-14

### Added

- **Unknown-record catch-all card.** Any session-transcript record type
  OmniFex doesn't recognize now renders as an "Unknown" marker with its raw
  payload (the chrome designed for this in Settings → Chats), instead of
  silently vanishing — live and on history reload. Unrecognized content
  blocks inside assistant/user messages render as labeled payloads too.
- **Model fallbacks are visible.** CLI model-availability notices (the
  `model_fallback` family — e.g. Fable 5 safety fallbacks — and
  `error_during_execution`) now render in the transcript; in-message
  fallback blocks show a readable "Model fell back: X → Y" marker; and both
  signals refresh the session summary immediately, so the header names the
  model actually running instead of lagging until turn end.

### Fixed

- **Rate-limited `/usage` renders are no longer recorded as fresh data.**
  Claude Code 2.1.208 replays last-known bars with an "as of" note when the
  usage endpoint is rate-limited; the scraper now flags those renders stale
  and skips the utilization write, preserving the prior good observation.
- **Compaction summaries survive session reload.** Summary records carry no
  top-level timestamp and were dropped by the classifier on reopen; the
  SummaryWidget now renders them on resumed transcripts.

Installers remain **unsigned**.

## [0.4.93] — 2026-07-09

### Fixed

- **Session header can no longer be resized shorter than its content.** The
  resize floor now tracks the current-branch badge (wrap-aware), so long
  worktree lists still scroll inside the header but the default branch badge
  never spills out the bottom.
- **Reopened sessions show the model they actually ran.** The header summary
  no longer falls back to "default (recommended)"; it resolves the live model
  from the session transcript, and resuming relaunches with that model
  instead of a hardcoded seed. Concrete CLI ids display human-readable
  (`claude-opus-4-8` → "Opus 4.8").

### Changed

- **Branch badge font reduced** from 12px to 11px, so long branch names fit
  and wrap less.

Installers remain **unsigned**.

## [0.4.92] — 2026-07-07

### Fixed

- **Session card no longer stretches across the free header width.** The card
  shrink-wraps its content again, back at the right edge; the context gauge
  bar still fills the card, so it grows and shrinks with the session box
  instead of pinning to a fixed width.

Installers remain **unsigned**.

## [0.4.91] — 2026-07-07

### Added

- **Session header shows the live model, effort, and permission at a glance.**
  A thin-font rollup above the context gauge (e.g. `fable 5 | high | auto
  review`) mirrors the session's active controls without opening the context
  popover.

### Changed

- **"Account Default" now names the model it actually runs.** The model picker
  and header summary resolve the real model — from the CLI's live
  `get_context_usage` response, the last assistant message's model stamp, the
  account's `settings.json` pin, or the catalog's own recommended-default
  entry, in that order — and render it as e.g. "Account Default (Fable 5)". A
  bare "Default" label appears only when nothing is knowable yet (session not
  started, no catalog).
- **The context gauge bar stretches across the free header space** instead of
  rendering as a fixed 44px sliver, making context pressure readable from
  across the room.
- README rewritten to reflect the app's actual capabilities.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.90] — 2026-06-30

### Fixed

- **Account usage now works past the new Chrome-extension prompt.** Claude Code
  added a first-run "Claude in Chrome extension detected" prompt that renders
  before the welcome screen. OmniFex's `/usage` scraper had no handler for it,
  so the scrape stalled until its timeout and surfaced the raw prompt buffer
  instead of usage data. The runner now recognizes the prompt and presses Esc
  ("keep browser tools off") — never Enter, whose highlighted default would opt
  the account into browser tools — then continues to the welcome screen and
  sends `/usage` as normal.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.89] — 2026-06-30

### Added

- **Subagents now show the model they ran on and their final run stats.** Each
  row in the Subagents panel surfaces a short model label (e.g. `haiku-4-5`)
  alongside authoritative end-of-run totals (duration, tokens, tool count). The
  model isn't in the live message stream — it lives in each subagent's separate
  transcript file — so OmniFex reads it from disk and merges it onto the row by
  `tool_use_id`, preferring the authoritative `toolUseResult` totals over the
  live running tally. Stats populate when a subagent completes; in-flight rows
  keep showing live progress numbers.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.88] — 2026-06-24

### Fixed

- **Color picker no longer lags the app.** Editing appearance colors (and other
  appearance settings) wrote to the global config on every change — and since
  every open chat message subscribes to that config, a single native
  color-picker drag re-rendered every transcript and wrote settings to disk
  dozens of times per second. Appearance edits now apply to a local draft
  (keeping the in-panel preview live) and commit to the global config on a short
  debounce, so a drag produces one coalesced update when you pause instead of a
  per-tick re-render storm. The rendering-config context value is also memoized
  so consumers don't re-render on unrelated updates.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.87] — 2026-06-23

### Fixed

- **Context-window gauge wrong on resumed 1M sessions.** A resumed
  "Account Default" Opus 1M session showed an alarming, incorrect percentage
  (e.g. 91% against a 200k window) because the client-side fallback only
  detected a 1M window from a literal `[1m]` suffix the resumed model string
  never carries. The gauge now also honors the account's `settings.json` model
  (e.g. `opus[1m]`), with a model-family guard so an explicit cross-family pick
  doesn't inherit the default's 1M window.
- **Live context usage now loads on resume.** Resuming a session loaded its
  history without ever fetching the live context window (that only happened on
  the next turn), leaving the gauge on a client-side estimate with no category
  breakdown. The live window + breakdown are now fetched as soon as a resumed
  session is active.
- **Control requests can no longer hang the session.** `get_context_usage` (and
  other control requests) had no timeout — a dropped or unanswered
  `control_response` left the awaiting call pending forever, surfacing as
  `session_context_usage: reply was never sent`. Control requests now time out
  after 10s and are all rejected when the engine exits.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.86] — 2026-06-22

### Added

- **Enterprise `/usage` support with a cost widget.** Enterprise/Console
  accounts have no subscription rate-limit windows, so the `/usage` scraper
  used to fail them outright. The parser now understands the window-less
  render (session block + "What's contributing" breakdown + ranked tables,
  including a new **MCP servers** table) and the account card shows a
  session-cost dollar pill instead of the 5h/7d utilization chart for
  cost-based accounts.

### Fixed

- **`/usage` no longer reports `parse_failed` on enterprise accounts.** The
  parser's "no windows" gate now succeeds when a contributing section is
  present; genuinely empty / auth-error renders still fail as before.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.85] — 2026-06-19

### Fixed

- **Stuck "Turn in flight" after Stop.** Hitting Stop left a tab showing
  WORKING / "Turn in flight" even though the session was idle. The CLI's
  post-interrupt result row (the only signal that closes the turn) was being
  dropped from the message list to avoid an error card; it's now kept as a
  benign completion, so the per-tab spinner clears correctly.

### Added

- **Chat picker shows newly-added CLI commands.** The slash-command picker
  previously listed only the commands captured when the session started, so a
  long-running session missed built-ins added by a later CLI update (e.g.
  `/design-sync`) that terminal mode already showed. The picker now reads a
  fresh, version-keyed command catalog (persisted per account, refreshed when
  the CLI version changes), so new commands appear without restarting.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.84] — 2026-06-18

### Fixed

- **Terminal mode no longer dies with `posix_spawnp failed`.** node-pty 1.1.0
  leaked one pseudo-terminal per spawn (an off-by-one in its `low_fds`
  cleanup never closed the first fd), so every terminal-mode launch slowly
  consumed the macOS system-wide pty cap (`kern.tty.ptmx_max`, 511). Once
  exhausted, every switch-to-terminal threw the opaque `posix_spawnp failed`
  until the app was restarted. Upgraded to `node-pty@1.2.0-beta.13`, which
  fixes the cleanup and ships ABI-stable N-API prebuilts; verified zero leak
  across repeated spawns under both Node and the packaged Electron runtime.

### Changed

- **Slash-command picker opens on "All".** The scope tabs are reordered to
  **All · Project · User · Claude**, so the picker now shows every command by
  default instead of starting filtered to Project.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.83] — 2026-06-16

### Changed

- **Model picker names the real account default.** The "Default
  (recommended)" entry is now labeled **"Account Default"**, and its subtitle
  shows the model that will actually run — resolved from the account's
  `settings.json` `model` pin (or a friendly fallback name for a pin the
  account can't access, e.g. a stale Fable selection). Because "default"
  launches without `--model` and lets the CLI choose, the picker previously
  implied a recommended model while a different pinned model ran; it now tells
  the truth across every Claude model dropdown.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
right-click → Open to run.

## [0.4.82] — 2026-06-11

### Added

- **Customizable tab status indicators.** A new "Tab status indicators"
  section in General settings lets you set the icon and color for each tab
  state (Error, Permission request, Question waiting, Completed), plus a
  shared glyph size, bordered chip, and chip background opacity. A live
  preview accompanies each state.

### Changed

- **Distinct, flashing per-state tab glyphs.** The single green dot is
  replaced by a glyph per state — shield for a pending permission, question
  mark for an AskUserQuestion, check-in-circle for a completed background
  tab, alert for errors — each flashing to draw the eye.
- **Project tabs size to their full name** instead of truncating; long names
  scroll in the tab strip rather than clipping to an ellipsis.
- **Tamer markdown heading sizes in chat.** Headings were using
  article-grade scaling that read as oversized; they're now proportionate to
  the chat body text.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.81] — 2026-06-10

### Fixed

- **Account editor session defaults are usable again.** Completes the v0.4.80
  fix: a modal dialog disables pointer events outside its own layer, and the
  default model / effort / permission pickers portal their menus to the page
  body — so options rendered as non-interactive and clicks fell through
  (dialog stayed open but nothing changed). The picker menus now re-enable
  pointer events on their own content.
- **Model dropdown closes after you pick a model.** Selecting a model applied
  the change but left the dropdown open, unlike the effort and permission
  pickers. It now closes on select, in both the session controls popover and
  the account editor.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.80] — 2026-06-10

### Fixed

- **Account editor no longer closes when picking a default.** The default
  model / effort / permission pickers in the Add/Edit account dialog are
  Popovers that portal their menu to the page body — outside the dialog — so
  pressing an option registered as a click "outside" the dialog and collapsed
  it before the choice applied. Dialogs now recognise a press inside one of
  these popovers as inside the dialog; genuine outside clicks still close it.

Installers remain **unsigned** — macOS Gatekeeper blocks first launch; right-click → Open.

## [0.4.79] — 2026-06-10

### Added

- **Terminal-mode control mirror.** When you switch model (`/model`) or cycle
  permission mode (shift+tab) inside a live TUI session, OmniFex now detects
  the change from the session JSONL and reflects it in the session controls.
  In TUI mode those pickers are read-only — the terminal owns model / effort /
  permission — so they mirror the CLI's live state instead of silently no-oping.
- **"Extra extra small" content text size.** A new `xxs` step below Extra small
  in Chats → Typography → Content (and Header).

### Fixed

- **Content typography size and weight now apply.** Previously only the font
  family took effect in chat content; the size and weight pickers were ignored
  because they reached the `.prose` body as Tailwind classes that its own CSS
  overrode. Size and weight now flow through CSS variables like the family does.
  Defaults are unchanged, so existing text doesn't resize until you change a
  setting.
- **Session control popover no longer closes when you click an option.**
  Selecting a model / effort / permission option used to collapse the whole
  context popover before the selection registered, because each picker portals
  its menu to `document.body` and read as a click "outside" the parent popover.

### Notes

- Installers remain **unsigned** — macOS Gatekeeper blocks first launch;
  right-click → Open to run.

## [0.4.78] — 2026-06-09

### Added

- **Dynamic model catalog (Fable 5 support).** Model pickers across the app
  (chat session, New Session form, account session defaults) now list the
  models the Claude CLI actually reports for the resolved account — including
  Claude Fable 5 and the CLI's "Default (recommended)" entry — instead of a
  hardcoded list. Catalogs are persisted per account in SQLite (migrations
  v12/v13), invalidated when the CLI version changes, refreshed in the
  background after 24h, and kept warm for free by live sessions' init data.
- **Capability-aware effort picker.** Effort levels filter to what the
  selected model supports (e.g. no `xhigh` on Sonnet); the picker hides for
  models without effort support (Haiku).
- Model dropdowns show each model's detail line (e.g. "Opus 4.8 with 1M
  context") so "Default (recommended)" says what it resolves to.

### Changed

- Selecting "Default (recommended)" launches sessions without `--model`,
  deferring to the CLI's own default.
- Session controls (model / effort / permissions) moved from the chat bar
  into the session widget's context popover; the chat bar keeps the mode and
  output toggles (stacked, equal width) and the 2×2 quick-action square.
- New Session form: rebalanced column widths and the model trigger always
  shows the selected model's detail line.
- Message card headers are tighter (reduced vertical padding).
- Away-summary recap cards render as italic prose in the chat Content
  typeface, matching other text cards' body rhythm, without the inline
  subtype label.

### Fixed

- Popovers (including the new session-controls dropdowns) clamp to the
  viewport instead of rendering off-screen near window edges.
- Generic system cards wrap long bodies instead of truncating to one line.
- `model_catalog` rows store ISO-8601 timestamps and pretty-printed JSON for
  readability in DB browsers.

Installers remain **unsigned**.

## [0.4.77] — 2026-06-07

Makes the chat's auto-scroll stickiness adjustable instead of hardcoded, and tightens the defaults so the view lets go sooner when you scroll up to read history.

Installers remain **unsigned**.

### Added

- **Configurable chat auto-scroll thresholds.** The transcript's stick-to-bottom hysteresis — how far you can scroll up before the chat stops following new messages, and how close to the bottom you must return before it resumes — is now tunable from Settings → General ("Chat auto-scroll"). Values persist in `app_settings` and apply live to open chats. The two-threshold dead zone that prevents flapping from content-height jitter is preserved.

### Changed

- **Auto-scroll defaults tightened to resume 200px / stop 400px** (previously 400px / 800px). The old disengage distance kept the view pinned to the bottom too aggressively while reading earlier messages.

## [0.4.76] — 2026-06-02

Keeps OmniFex's CLI-output parsing in step with Claude Code 2.1.159: fixes the doubled "Other" answer, adds a loud signal when the `/usage` scraper drifts, and stops a bogus entry leaking into the usage breakdown.

Installers remain **unsigned**.

### Added

- **`/usage` silent-drift warning.** The `/usage` TUI scraper returns `ok` as long as one window parses, and collapses "label not found" and "value is 0" into the same `0` — so a reworded CLI label (e.g. `Total cost:` → `Total spend:`) silently stored `0` with no signal. A new audit flags expected labels that have gone missing while their parent section is present and logs them at `warn` level, so the next CLI wording change surfaces loudly in the Log tab instead of masquerading as zero usage. Conservative by design: a legitimately-absent section (free-tier / mid-async-load render) is not flagged.

### Fixed

- **AskUserQuestion "Other" answers rendered twice.** Claude Code's synthesized result text drifted from `User has answered your questions: … user notes: …` to `Your questions have been answered: … notes: …`. The bare `notes:` delimiter broke the answer-boundary and annotation regexes, so an "Other" answer rendered doubled and un-prefixed. Both formats now parse (the `user ` prefix is optional); verified against the current CLI.
- **Bogus "0% used" entry in the usage breakdown.** A 0%-used window renders its bar label as a glyph-less `0% used` line; because the pty buffer stacks multiple redraw frames, that line was mis-read as a "What's contributing" headline and injected as a spurious entry. Bare `N% used` usage-bar labels are now skipped during contributing parsing.

## [0.4.75] — 2026-05-31

Replaces the message-styling model with a code-level kind registry, fixes the "everything renders gray" bug, and adds visible feedback when you change permission / effort / model — plus visibility for every JSONL line.

Installers remain **unsigned**.

### Added

- **Control-change markers.** Changing the permission level, effort, or model now drops a one-line marker into the transcript (`Permission → acceptEdits`, `Effort → high`, `Model → opus`). Permission rides the CLI's persisted `permission-mode` line (survives resume); effort/model are synthesized live (live-session only). All are first-class, themeable kinds.
- **Universal JSONL visibility.** The five previously-dropped bookkeeping kinds (`permission-mode`, `last-prompt`, `ai-title`, `queue-operation`, `file-history-snapshot`) now render as side-line markers — collapsed in compact, reachable in verbose, and fully stylable in Settings → Chats. Nothing in the JSONL is silently invisible anymore.

### Changed

- **Id-keyed kind registry replaces the override/match model.** Message styling now resolves through a single `resolveKind(config, id)` three-layer merge (category base → built-in `KIND_REGISTRY` default → your sparse per-kind patch). The catalog is pruned to the ~30 kinds the classifier actually emits.
- **Permission modes now enforce in the stdio decider.** Because OmniFex drives the CLI with `--permission-prompt-tool stdio`, the bottom-bar dropdown is honored locally: `bypassPermissions` → allow, `acceptEdits` → auto-approve file edits, `dontAsk` → deny, `default`/`plan`/`auto` → prompt. Previously only `bypassPermissions` was handled, so switching to acceptEdits/dontAsk changed the label but prompted identically.
- **Settings → Chats is registry-driven.** A fixed tree of real kinds with a per-kind editor; no more match-rule authoring UI.
- **AskUserQuestion "Other" answers** render once as `Other: <text>` (was the doubled `You typed: "…"`).

### Fixed

- **Permission Request and AskUserQuestion cards rendered gray.** Two causes: the live permission card used the category-base accent helper (dropping its amber override), and the intended `primary` accent's swatch was itself gray. Live cards now use the cascade-aware helper; permission prompts are amber and question cards indigo.

### Removed

- The `path/op/value` override match engine, the v4 override array, the override/match editor UI (`OverrideMatchDialog`, `MatchingRules`, `matchFormat`), and the ~37 dead catalog entries. Saved configs reset once to fresh v5 defaults on load (no migration).

## [0.4.74] — 2026-05-30

Ships user-authored message override matchers — overrides are now rules that match a message's raw JSON instead of being keyed by a fixed kind id.

Installers remain **unsigned**.

### Added

- **User-authored override matchers.** An override is now a category-scoped rule that tests a message's raw JSON (plus the synthetic `$kind` / `$category` paths) with `eq` / `contains` / `regex` conditions. Every matching rule layers its sparse style over the category base in a full per-field cascade (most-specific wins; ties by definition order).
- **Match-authoring UI.** The message-kinds tree is grouped by category with a per-category "+ Add override" and per-rule edit/delete. A centered dialog authors the label + conditions, including click-to-add from an example message's JSON fields. A read-only "Matching rules" panel sits under the live Sample.

### Changed

- Appearance config bumped to **v4**: overrides are stored as an array of match rules. Existing overrides migrate forward losslessly — each becomes a `$kind eq <id>` rule, so styling is identical after upgrade.
- The renderer resolves each message's style through the new cascade (`resolveMessageStyle`) at a single choke point, leaving the render hot path otherwise untouched.

## [0.4.73] — 2026-05-30

Ships the two-tier message-kind styling model and a live per-turn status label, plus a faithful Appearance preview.

Installers remain **unsigned**.

### Added

- **Two-tier message-kind styling: categories + overrides.** Every message kind now belongs to one of five categories (User, Agent, System, Attachment, Bookkeeping) that carry the base style; sparse per-kind overrides patch on top. Appearance settings gains category editors, an override list, and add-override. Existing styling migrates forward automatically.
- **Live status phase label** on in-flight turns (e.g. requesting / compacting), with collapsible message cards.
- Design spec for user-authored message override matchers (not yet shipped).

### Changed

- **Appearance preview now renders through the real transcript renderer** (card / side-line / collapsible + header), so the Sample is identical to how messages actually appear in a session.
- Appearance editor: accent color and icon picker share one row, and the card leading icon is slightly smaller, to reclaim vertical space.
- Internal: SDK-era language purged from session plumbing.

### Fixed

- Appearance icon chrome: the chip-border "Use default" option now selects correctly for categories (previously stuck on Bordered / No border).
- Answered AskUserQuestion cards stay visible in compact mode.

## [0.4.72] — 2026-05-29

Completes the partial-message turn-completion fix from 0.4.71. The engine-mode reclassification had renamed the CLI's `init` / `result` stream envelopes to `cli-stream-init` / `cli-stream-result`, but the consumers still matched the retired `system:init` / `unknown:result` shapes — so the turn-complete signal, the context-window readout, per-message cost, and the end-turn card all silently broke on live sessions.

Installers remain **unsigned**.

### Fixed

- **Sessions no longer stick on "Working" and the context popover is no longer empty.** `waitingOnClaude`, the stream reducer's init/result effects (context-usage refresh, queued-prompt drain, session persistence, account/model/command fetches), `hasExistingInit`, and the task-list / subagent turn boundaries now all honor the `cli-stream-init` / `cli-stream-result` envelopes instead of the shapes the classifier no longer emits.
- **The end-turn card, completion band, and per-message cost are back.** Under `--include-partial-messages` the committed assistant frame arrives with `stop_reason: null` and stub usage (the resolved values ride the trailing `message_delta` overlay). The engine now merges each chain's `message_delta` — stop_reason and final usage — into the committed assistant frame before it reaches the transcript, so consumers that read the assistant's own metadata see honest values, without dropping the streaming typewriter.

## [0.4.71] — 2026-05-28

Fixes two streaming-session regressions introduced by partial-message mode (`--include-partial-messages`): turns no longer stick on "working" after they finish, and the final assistant message no longer vanishes when it completes. Also scopes account resolution to the launching engine and restores user-message bubble width.

Installers remain **unsigned**.

### Fixed

- **Conversation status no longer sticks on "running" / "working".** Under `--include-partial-messages` the committed assistant message carries `stop_reason: null` (the terminal reason rides the `message_delta` stream event, which never enters the transcript), so the turn never read as complete — even after Stop. `waitingOnClaude` now treats a trailing `result` row as the turn-complete signal and skips plumbing/bookkeeping nodes, while the assistant's `stop_reason` still settles resumed history.
- **The final assistant message no longer disappears on completion.** A text de-dup hid the assistant's reply when it matched the `result` row's text, assuming an "execution complete" card would show it — but that node renders nothing, so the message vanished outright. The de-dup is removed.
- **Session headers show the account for the engine actually launching.** A Claude session on a path that also matched a longer Codex prefix rule surfaced the Codex account; resolution is now scoped per engine end to end (and the new-session form re-points when the engine picker flips).

### Changed

- **The two "waiting on Claude" derivations converged into one source of truth**, so the in-session spinner and the tab-status popover can't disagree — this also stops the popover sticking "busy" on resumed sessions with no `result` row.
- **User-message bubbles restored to the standard card width** (right-aligned via `justify-end`, no shrink-to-fit) so short prompts are no longer uncomfortably narrow.

## [0.4.70] — 2026-05-28

Session-controls cleanup: a simpler Claude model list, no Thinking picker (always adaptive), and an account editor whose permission dropdown is accurate and styled to match the new-session page.

Installers remain **unsigned**.

### Changed

- **Claude model list flattened to Opus 4.8 / Sonnet / Haiku** — dropped the 1M/200K context variants from both the new-session picker and the account session-defaults. Defaults that pointed at the removed `opus[1m]` now use `opus`.
- **Account editor reuses the new-session page's stylized pickers** for Claude accounts (model / effort / permissions), replacing plain `<select>`s. The permissions dropdown now lists all six SDK modes (`default`, `acceptEdits`, `plan`, `dontAsk`, `auto`, `bypassPermissions`) with icons and colors; it previously showed only four plain-text options. Codex accounts keep their plain selects.
- **Permission-mode colors aligned with Claude Code** (shared `PERMISSION_MODES`, so the new-session page updates too): `acceptEdits` → purple, `plan` → blue-green (teal), `auto` → yellow; `bypassPermissions` stays red, `dontAsk` stays gray. The `default` mode is renamed "Ask" → "Default" (short name `ASK` → `DEF`).

### Removed

- **Thinking picker removed from every surface** (new-session form, account defaults, and the live in-session bottom bar). Extended thinking now always stays adaptive; the value still flows to session-start params and persisted defaults, so the backend keeps receiving adaptive (the CLI default).

## [0.4.69] — 2026-05-28

Codex accounts become first-class alongside Claude: multi-account Codex, a unified Add/Edit dialog, engine-aware path-rule resolution (`ResolvePair`), and a session walker that spans every Codex account. Also fixes a session-loading regression where a stale binary's resolution error was disguised as "no account configured."

Installers remain **unsigned**.

### Added

- **Codex accounts are first-class.** Multi-account Codex via `CODEX_HOME`; sign-in is per-account. The accounts list, Add/Edit dialog, path rules, project overrides, and the on-disk session walker all support both engines.
- **Unified Add/Edit dialog (`AccountDialog`).** One form for Claude and Codex accounts. Engine radio (locked on Edit — delete + recreate to switch). Subscription label is free text. A new `has_cost` checkbox replaces the implicit "max = free" inference. The session-defaults row branches on engine (Claude: Model/Effort/Thinking/Permissions; Codex: Model/Effort/Permissions).
- **Combined account discovery.** First-run scan and the renamed "Scan for accounts" button now find both `~/.claude*` and `~/.codex*` config dirs and create engine-tagged account rows.

### Changed

- **`account_type` → `subscription_label` + `has_cost`** (migration v11). Existing rows are backfilled (`'max'` → `subscription_label='Max'`, `has_cost=false`; `pro`/`enterprise`/`free` capitalized with `has_cost=true`).
- **Path rules drop the `agent` column** (migration v11); engine is derived from `account.engine`, and `account_id` is now NOT NULL. Multiple rules per path are supported — one Claude rule and one Codex rule on the same path is the new normal. Orphan Codex rules from Phase 3 are backfilled to a discovered `~/.codex` account at migration time (only when such orphans exist), or dropped when there's nothing to bind to.
- **`project_account_overrides` is composite-keyed by `(project_path, engine)`** so a project can override both engines independently.
- **`AccountsService.resolve()` returns `ResolvePair = { claude, codex }`.** Per-engine resolution: explicit override → longest-prefix path rule → null. The new-session form consumes the pair; flipping the agent picker swaps the account (and session defaults) to the matching slot, and an unrouted engine shows a "Choose account" affordance.
- **`CodexAuthService` is per-configDir.** All methods take a `configDir`; watchers are refcounted per dir; `startLoginFlow` injects `CODEX_HOME` so the resulting auth file lands in the account's dir. The auth-changed broadcast carries `{ configDir, status }`.
- **`CodexSessionWalker` aggregates across all Codex accounts**, tagging each rollout with its source account id.

### Fixed

- **Session loading no longer masks real resolution errors as `NO_ACCOUNT_FOR_PROJECT`.** `findProjectConfigDir` wrapped account resolution in a catch-all that turned any exception into "no account configured," sending users to add a path rule that already existed. A legitimate no-match is signalled by `resolve()` returning a null Claude slot (it never throws for that case), so the catch only ever hid genuine failures — e.g. a stale build querying the `agent` column that migration v11 dropped. Real errors now surface as themselves.

### Notes

- `OPENAI_API_KEY` remains machine-wide — if set, every Codex account reads as authenticated in API-key mode. Disclosed in the AccountDialog hint text.
- Engine is immutable post-create. Switching engines = delete + recreate the account.
- Per-project "last used engine" memory is not in v1: when both slots are filled, Claude is the default.

## [0.4.68] — 2026-05-28

Renders session transcripts straight from the JSONL the CLI writes — no synthesized cards, no in-memory mutation of CLI data. "Is this session running?" is now computed in the renderer from real message content plus the task/subagent stores, instead of a main-process state machine. Includes a broad pass over message-card and side-line chrome.

Installers remain **unsigned**.

### Added

- **Renderer-side session-state derivation** (`src/lib/sessionDerivedState.ts`): `conversationStatus` (`running`/`idle`), `waitingOnClaude`, turn duration, and session-start time are derived from `JsonlNode[]` + the task/subagent stores. The main process owns only `sessionStatus` now.
- **`cli-stream-init` / `cli-stream-result` kinds** for the engine-mode stream-json `init`/`result` envelopes the CLI doesn't persist to JSONL — surfaced as real (non-synthesized) entries with placeholder badges.
- **`assistant.text.endTurn` kind** — the closing assistant message of a cleanly-completed turn (stop_reason `end_turn`) renders as a distinct "execution complete" card with an inline completion band (duration / tokens / cost).
- **Brand icons** for the agent (Anthropic / OpenAI marks) via an inline-SVG `BrandIcon`, shown trailing the account level in the account badge.

### Changed

- **JSONL is rendered as written.** The renderer's `messages[]` contains only envelopes the CLI actually emitted; `streamKind`/`receivedAt` are no longer stamped onto raw line objects.
- **`conversationStatus` moved from a main-process FSM to renderer derivation** and dropped from the `session-status:<tabId>` IPC payload and the sessions service surface.
- **Message cards** restructured onto shadcn `CardHeader` + `CardContent`: full-width header band with an accent-matched bottom divider and subtle tint, the kind icon inside the header, footer badge showing the full dotted kind ID, and user prompts right-aligned.
- **Side-line items** now carry an accent border, a 20%-tinted fill, an accent-colored icon, and respect the `iconBordered`/`iconBgOpacity` knobs.
- **Settings → Chats message-types menu**: scrollable, wider, alphabetized within each group, with a card/side-line presentation glyph in place of the color dot. Message icons are fixed at extra-small.
- **Codex enabled by default; `OMNIFEX_ENABLE_CODEX` feature flag removed.** The agent picker, Codex section in AccountSettings, Codex session-list partition, and per-agent filter render unconditionally. Removed `app_capabilities` IPC, `AppCapabilitiesContext`/`useAppCapabilities`, the env-var read, and the per-call gating.

### Removed

- **`jsonlSynthesizer`** (the fabricated "Execution Complete" / "Execution Failed" / session-init cards) and **`jsonlAdapter`** (the raw-line mutation layer).
- The **icon-size control** in Appearance settings and its underlying config (`IconSize`, `typography.icon.size`, per-kind `iconSize`); message icons are now fixed extra-small.

### Fixed

- **Live assistant messages not rendering / spinner stuck on "running":** the classifier now accepts engine-stream envelopes stamped with `receivedAt` (no `timestamp`), which had been silently dropped.
- **Sessions stuck "running" on reload** when they ended with planned-but-unstarted todos — only actively in-progress tasks / running subagents count now.
- **`[Request interrupted by user]`** (and other bracketed system messages) rendering as `unknown` — restored the `user.sdkSystemBracket` catalog entry.
- Catalog drift between the classifier's emitted kinds and the settings catalog.

## [0.4.67] — 2026-05-27

Phase 3 of the Codex engine + agent-aware routing migration: OmniFex can now drive either Claude or Codex as the live agent for a session. Codex runs as a peer through its own `CodexCliEngine` against `codex mcp` over JSON-RPC, with full approval round-trip, session resume, in-app sign-in, and native transcript rendering. Behind the `OMNIFEX_ENABLE_CODEX=1` flag pending manual verification.

Installers remain **unsigned**.

### Added

- **OpenAI Codex CLI as a peer agent.** Sessions can now be started against either Claude or Codex; pick at session start. Codex runs via `codex mcp` JSON-RPC over stdio, with full approval round-trip (patch + exec), session resume, and rich item rendering (`agent_message`, `agent_reasoning`, `exec_command`, `apply_patch`, `web_search`, `mcp_tool_call`). Codex sessions appear in the session list filtered by agent. Single-account in v1 (uses `~/.codex/`). Backend: `electron/services/agents/codex-cli-engine.ts`, `electron/services/agents/json-rpc-client.ts`, `electron/services/agents/codex-binary.ts`. Engine factory dispatch at session start: `electron/services/sessions/lifecycle.ts`.
- **In-app Codex sign-in.** Click "Sign in to Codex" in AccountSettings to drop into a modal that runs `codex login` inside an embedded xterm (`src/components/codex/CodexSignInModal.tsx`); auto-closes when the OAuth dance lands `~/.codex/auth.json`. API-key mode (via `OPENAI_API_KEY`) is detected and displayed without a sign-in flow. New `CodexAuthService` (`electron/services/auth/codex-auth.ts`) owns status detection + watcher + login pty spawn.
- **Agent identity per tab.** Path rules now resolve to `{ agent, account }`; the new-session dialog includes an agent picker; the agent is immutable per tab once started. The SessionHeader shows a small "Claude" / "Codex" badge next to the existing account chip.
- **`OneShotTerminal` shared pty+xterm primitive.** Reusable component for short-lived CLI flows (Codex login is the first consumer); spawns subprocess via main-process IPC, hosts xterm.js, optionally polls a watch path. `electron/services/one-shot-terminal.ts` + `src/components/shared/OneShotTerminal.tsx`.
- **Codex session-list partition.** `~/.codex/sessions/*.jsonl` rollouts surface in the session list with a per-agent badge column and an `All / Claude / Codex` filter dropdown. Click a Codex row to open a tab routed at the Codex engine. Walker at `electron/services/codex-session-walker.ts`.
- **Codex feature flag (`OMNIFEX_ENABLE_CODEX=1`).** Hides all Codex UI surfaces (agent picker, Codex section in AccountSettings, Codex session-list partition) unless the env var is set. Flip to default-on in a future release once manual verification is stable.

### Changed

- **`ClaudeCodeSession.tsx` → `AgentSession.tsx`.** The session view is now agent-aware: shared chrome (header, composer, status bar, permission dialog) wraps agent-specific transcripts (`ClaudeTranscript` for Claude, `CodexTranscript` for Codex). Behavior for existing Claude sessions is preserved byte-for-byte.
- **Claude tool widgets relocated** to `src/components/claude/tools/`. The two pre-existing widget directories (`src/components/tools/` and `src/components/widgets/`) collapsed into one; the latter was confirmed dead code. The reusable diff viewer is lifted to `src/components/shared/DiffViewer.tsx` and now serves Codex `apply_patch` items in addition to Claude `Edit`.
- **Permission dialog handles Codex shapes.** `PermissionCard` now branches on `kind: 'tool' | 'patch' | 'exec'`. Claude tool requests render as before; Codex `applyPatchApproval` shows a per-file diff preview, and `execCommandApproval` shows a pre-execution command preview. Allow / Deny on both routes back through the engine's `respondPermission` to the JSON-RPC `respondToServer` envelope.
- **Event channels renamed** `claude-output: / claude-error: / claude-complete:` → `agent-output: / agent-error: / agent-complete:`. The preload allow-list keeps the legacy names with a transparent shim (a renderer subscribing to the old name auto-subscribes to the new name and gets a one-time deprecation warning); the shim is scheduled for removal next release.
- **`accounts.resolve()` returns `{ agent, account }`.** Path-rule routing now carries which agent a project should use; `account` can be `null` for Codex-only rules. Schema migration v10 makes `account_path_rules.account_id` nullable (rebuild-table) and drops `AUTOINCREMENT` to keep sequence semantics safe through the rebuild.

### Fixed

- **`system.status` catalog row** (`8b27a35`). The CLI's transient request-state indicator (`requesting` / `processing` heartbeats fired during long-running operations) was classifying as `unknown` — an orange dashed "UNKNOWN MESSAGE TYPE" card on every prompt with tool calls. Added to `SystemSubtype`, the classifier allow-list, and `DEFAULT_KINDS` (muted side-line strip, hidden in compact).
- **`system.permission_denied` recognised by classifier** (`539d9b2`). The catalog row, messageKind router, and red ShieldOff card chrome were all wired for `system.permission_denied` since Phase 2, but `SYSTEM_SUBTYPES` and the `SystemSubtype` union both omitted it — so the classifier rejected the line as unknown and the renderer fell back to the orange dashed card on every auto-mode classifier deny. Added to both.

### Notes

- Phase 3 of the SDK→CLI engine + Codex support roadmap. Spec: `docs/superpowers/specs/2026-05-25-cli-engine-and-codex-design.md`. Plan: `docs/superpowers/plans/2026-05-25-codex-engine-and-routing.md`.
- TUI mode (Chat ↔ Terminal toggle) is unchanged and remains Claude-only in v1; Codex TUI is a v2 consideration.
- Phase 4 (Claude re-auth recovery) follows in a separate release.

## [0.4.66] — 2026-05-26

Follow-up to the v2 catalog and hook-telemetry work that landed in 0.4.65. SessionStart hooks now classify correctly (no more "Prompt status: WORKING" stuck forever on a fresh session that ran hooks), three previously-unknown system subtypes get real catalog rows, and two card-footer affordances that were sitting behind dead config flags now actually render.

Installers remain **unsigned**.

### Added

- **`system.hook_started` and `system.hook_response` catalog rows** (`c161da7`). Both subtypes fire on every session with hooks configured but were missing from `SystemSubtype` / `SYSTEM_SUBTYPES`, so the classifier returned them as `unknown` — two dashed-orange "UNKNOWN MESSAGE TYPE" cards per turn for anyone running hooks. Added both to the type union, the allow-list, and `DEFAULT_KINDS` (muted side-line strips, hidden in compact), mirroring `system.stop_hook_summary`. `mergeConfig` iterates over base defaults, so saved configs pick up the rows on next load with no migration.
- **`system.hook_progress` catalog row** (`c39f5a1`). Mid-run telemetry from long-running hooks; previously classified as unknown alongside `hook_started` / `hook_response`.

### Fixed

- **SessionStart hooks no longer strand `conversationStatus` on 'running'** (`508a198`). `SessionStart` emits `system:hook_started` / `hook_progress` / `hook_response` on every new session. The renderer's `deriveConversationStatus` treated the trailing system event as "last message is not result" → conversation `running` → Prompt status WORKING forever (no result was coming). Main process had the same bug — `classifyRuntimeEvent` bucketed hook lifecycle as `'turn'`, flipping `handle.conversationStatus` to `running` and stranding `listInFlightTabIds()` so the installer's wait-for-idle gate never opened. Both layers now skip hook plumbing: `isLastMessageExecutionComplete` walks backwards past `system` / `stream_event` entries, and a new `'hook'` `RuntimeEvent` kind is a no-op for status (message still forwarded to the renderer for display).
- **`showRawPayload` toggle now actually displays raw JSON** (`7175251`). The flag was declared in `MessageKindConfig`, set on the unknown catalog row, persisted through `mergeConfig`, and exposed as a toggle in `KindEditor` since Phase 2 — but nothing read it. `MessageFrame` now appends a collapsible `<details>` block whenever the resolved kind has `showRawPayload=true` and a message was passed. The block renders inside the card body for card-presentation kinds, and below the strip for side-line. Unknown still defaults on; any kind can opt in via Settings.

### Changed

- **Card footer's kind label and copy-JSON button are always visible** (`a5c26a8`). Both were gated on `config.debug.showCardKindLabel` (default false), so the footer's left half was empty for anyone running with the default config — the small `result · success` badge and the adjacent copy button just weren't there. Both are now unconditional: the label is a tiny diagnostic anchor, and copy-raw-JSON is the only way to grab the underlying stream payload when a card looks mis-classified. The setting is preserved in the schema for back-compat but no longer affects this rendering; the Appearance toggle can be cleaned up in a follow-up.

## [0.4.65] — 2026-05-26

Second half of the rich → tui → rich round-trip fix from 0.4.64. The listener re-attachment landed but the return path still booted users out of any session that hadn't sent a message yet.

Installers remain **unsigned**.

### Fixed

- **`setMode` rich → tui → rich kicked users out when no message had been sent** (`35c9c02`). `restartQuery` unconditionally passed `resume: true`, so toggling rich → tui → rich before sending anything in either mode invoked the CLI with `--resume <id>` against a JSONL that didn't exist yet. The CLI exited with "No conversation found with session ID …", the runtime translated the exit into `stopped` / `claude-complete`, and the renderer dropped back to the New Session form. `restartQuery` now mirrors `setMode("tui")`'s JSONL existence check and only resumes when the transcript file is on disk — otherwise it pins via `--session-id` like a cold start. Stream-error recovery is unaffected (errors only fire after the CLI has written messages, so the JSONL exists). Covered by two new cases in `electron/__tests__/sessions-setmode-roundtrip.test.ts`.

## [0.4.64] — 2026-05-26

Session-lifecycle fix. Toggling a session from rich → tui → rich left the resumed engine with no listener loop — `claude-output:<tabId>` never reached the renderer, and `conversationStatus` stuck on whatever it was at the toggle. Now `listenToMessages` always (re-)attaches when re-entering rich mode, so output keeps flowing across mode round-trips.

Installers remain **unsigned**.

### Fixed

- **`setMode` rich → tui → rich round-trip silently broke message streaming** (`5af54c5`). The rich → tui transition closes the engine, and runtime.ts's tui-mode early-return disposes the engine's `onMessage` / `onError` / `onExit` subscriptions. Toggling back to rich rebuilt the engine when needed but never re-attached the runtime listener loop; the resumed engine's stdout emitted into the void. `lifecycle.ts:setMode("rich")` now calls `listenToMessages` outside the cold-start branch, so re-attachment happens every time. Covered by a new `electron/__tests__/sessions-setmode-roundtrip.test.ts` that exercises the round-trip and asserts both that listeners are re-attached and that a post-toggle `result` clears `conversationStatus` back to idle.

## [0.4.63] — 2026-05-26

Tiny follow-up. The "you have N sessions still working" warning on the upgrade button now stays visible across the `ready` state too, so the visual cue isn't lost at the exact moment you're about to click Install.

Installers remain **unsigned**.

### Fixed

- **Active-sessions warning visible on 'Install Update'** (`a3a6b30`). The amber "N active — Install Anyway" treatment (AlertCircle + label) was only wired for the `available` update state. Once the download finished and the button flipped to `ready`, the warning vanished — the user lost the cue right before clicking. The `ready` state now mirrors the same warning chrome when `activeSessions > 0`. `runInstall` already auto-sets `force=true` when active sessions exist, so behaviour is unchanged; this just preserves the visible warning through `available → downloading → ready` if sessions remain busy.

## [0.4.62] — 2026-05-26

Terminal-mode polish. The TUI gets its own card matching the rendered-chat surface (border + scroll-to-top/bottom buttons), Settings → Chats grows a Terminal tab with font / size / cursor-style pickers, the floating message box now injects into the TUI's PTY in Terminal mode, the Appearance settings page is tabbed (line variant) instead of a long scroll, and `conversationStatus` is derived from the transcript instead of being flipped by every CLI event.

Installers remain **unsigned**.

### Added

- **Terminal section in Appearance settings** (`b770acd`, `a4eacc1`). New Terminal tab in Settings → Chats with three controls: font (mono-only TypefacePicker), font size (10–20 px, clamped to [8, 32] on merge), and cursor style (Block / Underline / Bar). Changes apply live — `TerminalView` updates `term.options.fontSize` / `term.options.cursorStyle` in place via a settings-driven effect, so adjusting either doesn't drop scrollback.
- **Floating message box injects into TUI** (`b770acd`). In Terminal mode the bottom prompt writes `<prompt>\r` to the PTY via `api.tuiWrite`, identical to typing into xterm and pressing Enter. Empty prompts no-op; images dropped silently (CLI stdin doesn't accept them).
- **Scroll-to-top / scroll-to-bottom buttons on the TUI** (`b770acd`). `TerminalView` is now a `forwardRef` exposing a `TerminalViewHandle` (`scrollToTop`, `scrollToBottom`) that the wrapping card's buttons drive.
- **`Tabs` line variant** (`b770acd`). New `variant: 'pill' | 'line'` prop on the `Tabs` primitive. Line variant: no list-level border, only the active trigger gets a foreground-colored underline, label and underline share color. Used by the new tabbed Appearance page.

### Changed

- **TUI redesign — no more side-by-side rendered chat** (`b770acd`). `TuiSessionLayout` houses the terminal in the same bordered card chrome `messagesList` uses, with scroll buttons in the bottom-right and the Session Inspector toggle floating top-right. The rendered chat is gone from TUI mode — toggle to Chat for that surface. Side benefit: kills the JSONL-replay path that was driving `conversationStatus` to running on TUI entry.
- **Appearance settings → tabs instead of one long scroll** (`b770acd`). Six tabs (Message kinds, Turn preview, Typography, Terminal, Global, Palette) replace the stacked cards. Active tab persists in `sessionStorage` across remounts. Import/Export/Save-as-default/Reset-to-factory hoisted to a footer card so they're available regardless of which tab is open.
- **`conversationStatus` is derived, not stored** (`b770acd`). The runtime's event-driven flips were marking `running` on incidental messages — so a freshly-opened session that had never been spoken to showed "Prompt status: WORKING". New `src/lib/deriveConversationStatus.ts` computes it from three signals the inspector already shows: `waitingOnClaude` (the transcript ends in anything other than a `result` row), any task with status !== 'complete', any subagent with status !== 'complete'. Idle iff all three are settled. `usePublishTabStatus.mainTurnInFlight` now uses the same `deriveWaitingOnClaude(messages)` so the inspector's "Waiting on Claude" row matches.

### Fixed

- **Session no longer shows "running" on a fresh start** (`b770acd`). Direct consequence of the conversationStatus derivation above. A just-spawned session with zero messages now correctly reports `idle`.

### Removed

- **Rendered-chat toggle from TUI mode** (`b770acd`). The chat-bubble toggle introduced briefly in 0.4.61 is gone alongside the side-by-side rendered chat — Chat mode covers that surface.

## [0.4.61] — 2026-05-26

Session-lifecycle stability + TUI ergonomics. Fixes the "messages disappear from the chat but come back when you toggle modes" bug, makes the rendered chat toggleable in TUI mode, and stops the "No conversation found with session ID …" error that booted you out of a session if you switched to Terminal before sending any messages.

Installers remain **unsigned**.

### Fixed

- **Chat no longer goes deaf on benign CLI stderr** (`c9461eb`). `runtime.engine.onError` fired on every non-empty stderr line — MCP-auth notices, deprecation warnings, plugin chatter — and emitted `claude-complete`, which the renderer treats as "session over, drop all IPC listeners for this tab." Net effect: one noisy stderr line silently rendered the chat deaf for the rest of the session, even though the CLI kept running and writing JSONL (which is why messages reappeared after a mode toggle reloaded the transcript from disk). Errors now route to `app_logs` at `level=error` so the existing log-error toast fires, and `claude-complete` is reserved for `engine.onExit` — i.e. the CLI subprocess actually exiting.
- **Switching to Terminal mode immediately after Start no longer boots you out** (`c9461eb`). `setMode('tui')` was unconditionally passing `resume:true`, so the CLI errored with "No conversation found with session ID …" when no JSONL existed yet. It now stats the expected JSONL path first — file present → `--resume <id>`, file absent → `--session-id <id>` (fresh transcript pinned to the same UUID). Same sessionId either way, so the JSONL tail, status events, and rebind flow keep working.
- **`handleJsonlLine` errors now toast immediately** (`c9461eb`). The catch wrote to `console.error`, which `LogService` batches every 2 seconds — too slow for the toast to correlate with what the user just saw, and easy to lose on reload. It now calls `api.logWriteBatch` directly at `level=error` with a payload preview as metadata.

### Added

- **Chat-bubble toggle in TUI layout** (`c9461eb`). A `MessageSquare` icon overlaid on the terminal pane shows/hides the rendered chat alongside the TUI. Tints to the primary color when chat is showing, muted when hidden. Default is hidden every time you enter Terminal mode — the terminal stays the primary surface unless you opt in. Within-mount toggling works as expected; the choice doesn't persist across mode-switches.

## [0.4.60] — 2026-05-25

Engine swap release. Claude sessions now run on the `claude` CLI directly — the `@anthropic-ai/claude-agent-sdk` runtime is gone. Slash commands, plugins, `/model`, hooks defined in `~/.claude/settings.json`, MCP servers, and `/cost` now work identically to invoking `claude` directly. The renderer is unchanged — the on-wire message shape is the same. Resume, rate-limit tracking, subagent JSONL tail, and the Chat ↔ Terminal toggle all continue to work.

This is Phase A of the SDK→CLI engine + Codex support plan (see `docs/superpowers/specs/2026-05-25-cli-engine-and-codex-design.md`). Phases 3 (Codex engine) and 4 (Claude re-auth affordance) follow in separate releases.

Installers remain **unsigned**.

### Changed

- **Claude sessions now run on the `claude` CLI directly** (`92b0d1d`). The session engine moved off the `@anthropic-ai/claude-agent-sdk` runtime onto a subprocess running `claude --output-format stream-json --input-format stream-json`. The 14 imperative `Query` methods (`setModel`, `setPermissionMode`, `mcpServerStatus`, `getContextUsage`, `reloadPlugins`, …) are now driven by the same `control_request`/`control_response` protocol the SDK used to wrap. `accountInfo`, `supportedCommands`, `supportedModels`, and `supportedAgents` read from the cached `system:init` payload (no wire traffic), matching the SDK's behavior.
- **`AgentEngine` interface + `ClaudeCliEngine`** (`2a82432`, `76f3b84`, `2d33b22`, `f8fac57`, `d4f4176`, `44042f6`, `5bc6690`, `f089f28`, `2d74fd9`, `aa333ef`, `d321f44`). The new `electron/services/agents/` module owns the engine abstraction. `ClaudeCliEngine` is the first concrete implementation; Phase 3's `CodexCliEngine` lands behind the same interface. The engine handles NDJSON line buffering, request/response correlation for control requests, init-payload caching, permission round-trip (`can_use_tool` → nested `control_response`), and re-entrant restart-on-stream-death.
- **`summary-query.ts` runs `claude -p` directly** (`2e2910c`). The one-shot summary path uses a `claude -p <prompt> --output-format json --permission-mode bypassPermissions --disallowed-tools '*'` subprocess instead of an SDK `query()`. Same scratch-cwd + JSONL-cleanup contract.
- **Toggle relabeled SDK→Chat** (`92b0d1d`). The mode toggle in the session header now reads "Chat / Terminal" since "SDK" no longer describes what's underneath. The internal mode literal renames `'sdk'` → `'rich'` across main + renderer.
- **`models.ts` uses the engine for the pre-session model picker** (`2ab999d`). The renderer's model picker no longer spins up an SDK query — it instantiates a short-lived `ClaudeCliEngine`, awaits the first `system:init`, reads `getInitData().models`, and closes.

### Fixed

- **Session GUI stayed deaf in dev** (`ce1272c`). Under React StrictMode the lifecycle hook attached IPC listeners on first mount, then the StrictMode unmount tore every listener off, and the second mount short-circuited on `persistentSessionRef=true` so they never came back. Net effect: chat looked frozen — assistant messages never rendered, Session ID stuck on "awaiting init", badge stuck on STARTING — even though main was emitting everything correctly. Notifications still fired because they bypass the renderer entirely. Fix: re-attach listeners on mount when a live session has none, and move per-session listener disposal to `claude-complete` (main's authoritative "this session is done" signal), so listeners survive React remounts but don't leak when tabs actually close.
- **`session-init:<tabId>` event** (`63dec0b`). Main now broadcasts the pinned session UUID the moment the CLI subprocess spawns, so `claudeSessionId` / `extractedSessionInfo` are seeded immediately on Start — no more "awaiting init" placeholder waiting for the CLI's mid-first-turn `system:init`. Mode toggle, model picker, and persistence become interactive right away.
- **`fetchInitInfo()` polling deleted** (`63dec0b`). The renderer-side poll for `sessionAccountInfo` was an SDK-era pattern that spun forever in CLI mode (the control channel doesn't answer pre-first-message). Account / models / commands now flow through the reducer's `system:init` effects, which fire naturally on the CLI's first turn.
- **Context-window donut chart warning** (`ce1272c`). Recharts `ResponsiveContainer` measured the Radix popover-content portal at `width=-1` on first paint and warned loudly in dev. Added `minWidth=0`/`minHeight=0` per Recharts' own escape-hatch guidance.

### Removed

- **`@anthropic-ai/claude-agent-sdk` dependency** (`2ab999d`). The SDK is gone from `package.json`, `node_modules`, `forge.config.ts` `asar.unpack`, and the `copySdkPlatformBinaries` step. The "Referenced SDK" titlebar badge silently returns null now and renders blank; a follow-up will delete the badge itself.
- **`electron/services/sessions/hooks.ts` and `electron/services/sessions/factory.ts`** (`f407fc3`). The CLI invokes user hooks natively from `~/.claude/settings.json`; nothing for OmniFex to marshal. `factory.ts` only existed to build SDK query options.
- **SDK type re-exports across the renderer.** `src/types/claudeStream.ts` now defines `SDKAssistantMessage`, `SDKUserMessage`, `SDKResultMessage`, `SDKResultErrorMessage`, `SDKSystemInitMessage`, `SDKSystemOtherMessage`, `SDKStreamEventMessage`, `SDKNotificationMessage`, and `AnthropicMessageUsage` as local interfaces. `src/lib/types/toolInput.ts` defines the tool-input shapes (`BashInput`, `FileEditInput`, `GrepInput`, etc.) locally. Same wire shapes, no SDK dep.

### Notes

- Schema migration: new `agent` column on `account_path_rules`, defaulted to `'claude'` for every existing row. No data loss. Forward-compatible for Codex (Phase 3).
- Phase A's plan + addendum: `docs/superpowers/plans/2026-05-25-claude-cli-engine-seam.md` and `docs/superpowers/plans/2026-05-25-claude-cli-engine-seam-addendum.md`.
- Test suite: 1867 of 1867 passing (+1 skipped) at 81.01% line coverage. `sessions.test.ts`, `sessions-queries.test.ts`, and `permission-persistence.test.ts` were deeply coupled to the SDK `Query` shape (`installFakeQuery`, `handle.query` mocking); they were renamed to `*.sdk-removed` pending a fresh-session rewrite around the engine seam. The rest of the suite — engine tests, session lifecycle, account resolution, queries, summary, TUI, JSONL, IPC handlers — continues to enforce behavior.

## [0.4.59] — 2026-05-25

Documentation + lifecycle hardening release. The headline is a brainstormed design + phase-1 plan to replace the `@anthropic-ai/claude-agent-sdk` runtime with the `claude` CLI directly (and add OpenAI Codex CLI as a peer agent), but the shipping bits in this build are three session-lifecycle robustness fixes that close gaps multi-account work uncovered. No behavior changes to the SDK runtime itself yet — the engine swap lands in 0.4.60+.

Installers remain **unsigned**.

### Added

- **Spec: SDK→CLI engine + Codex support** (`docs/superpowers/specs/2026-05-25-cli-engine-and-codex-design.md`). Designs the replacement of the SDK runtime with a CLI-backed subprocess behind a new `AgentEngine` interface, with OpenAI Codex CLI landing as a peer agent. Covers the engine seam, per-agent transcripts on a shared chrome, schema migration (agent column on sessions + path_rules), pty-based in-app login for Codex and Claude re-auth recovery, and a four-phase rollout that keeps TUI mode intact.
- **Plan: Phase 1 — Claude CLI engine seam** (`docs/superpowers/plans/2026-05-25-claude-cli-engine-seam.md`). 16-task TDD plan for the first deliverable: introduce the `AgentEngine` interface + `ClaudeCliEngine`, route sessions through it by default, keep the SDK path behind `OMNIFEX_USE_SDK=1` for one release of A/B safety.

### Fixed

- **Sessions: re-resolve account at session start** (`c763f10`). A path-rule change between form-mount and the user clicking Start could spawn the session under a stale account. The lifecycle service now re-resolves the configDir from current rules at start time. Resumes and manual account picks are exempt — both anchor to a specific account intentionally.
- **Sessions: gate auto-start on tab active state** (`c763f10`). Restoring N saved chat tabs at launch was firing N rebind/resume attempts and spawning N Claude subprocesses for tabs the user had not opened. A new `decideAutoStart()` pure helper gates the auto-start effect on `isActive`.
- **Sessions: tear down on tab close** (`c763f10`). React unmount alone (Cmd+R reload, StrictMode, visibility flips) should keep the main-process session alive so rebind can claim it. Explicit tab close is the one path that should stop it. `TabContext.removeTab` now calls `api.stopSession(id)` for chat tabs.
- **Messages: classify result errors by `is_error`, not subtype regex** (`d9fdd37`). The substring match `/error/i` on `result.subtype` was flagging benign events whose subtype merely contained the word "error". Switched to the canonical SDK signal — `is_error: true` — which is set for both `error_max_turns` and `error_during_execution`.

### Changed

- **Internal:** lifecycle.ts moved from SDK `query()` to the newer `startup()` entrypoint with cleaner shutdown semantics. `SessionsService.getConfigDir(tabId)` exposes the configDir actually used so callers can anchor JSONL/permission writes to the same account main resolved.

## [0.4.58] — 2026-05-24

Security patch release. v0.4.57's DMG/ZIP were packaged before the dependency override fix landed; this release ships the patched runtime deps.

Installers remain **unsigned**.

### Fixed

- **`qs` 6.15.1 → 6.15.2.** Fixes a remotely-triggerable DoS where `qs.stringify` crashes on `null`/`undefined` entries in comma-format arrays with `encodeValuesOnly: true` ([GHSA-q8mj-m7cp-5q26](https://github.com/advisories/GHSA-q8mj-m7cp-5q26)). Pulled in transitively via `@anthropic-ai/claude-agent-sdk → @modelcontextprotocol/sdk → express → body-parser`. Pinned via `overrides` in `package.json`.
- **`prismjs` 1.27.0 → 1.30.0.** Fixes a DOM-clobbering vulnerability in the syntax-highlighter ([GHSA-x7hr-w5r2-h6wg](https://github.com/advisories/GHSA-x7hr-w5r2-h6wg)). Pulled in transitively via `react-syntax-highlighter → refractor`. Pinned via `overrides`.

The 8 remaining dependabot alerts (tar x6, tmp, @tootallnate/once) are all dev-only — reachable only through `@electron-forge/*` build tooling, not the shipped app. They're waiting on a Forge release that bumps its tar dep.

## [0.4.57] — 2026-05-24

Session lifecycle refactor: the single `SessionStatus` enum conflated "is the connection up?" with "what is the turn doing?", forcing every consumer to disjunction-match across multiple values and hiding bugs like "stuck on starting" behind synthetic UI filler. Split into two orthogonal axes — `sessionStatus` (the phone call) and `conversationStatus` (the back-and-forth) — with the invariant enforced in main and reflected in the renderer. Authoritative model captured in `docs/session-lifecycle.md` and referenced from `CLAUDE.md` so future agents stop spinning on the same questions.

Installers remain **unsigned**.

### Added

- **`docs/session-lifecycle.md`.** The authoritative model: three orthogonal axes (`sessionStatus`, `conversationStatus`, per-item task/subagent state), state invariants, SDK-event-to-state mapping, the canonical in-flight rollup, IPC contract, and anti-patterns. Linked from `CLAUDE.md` so any change to session/status code reads it first.
- **`SessionInspectorPanel` raw axes.** Two new rows under Lifecycle show the raw `sessionStatus` enum and `conversationStatus` value (or italic `null` marker) so the live state is verifiable at a glance.

### Changed

- **`SessionStatus` split.** Was `starting | running | idle | waiting_permission | stopped | error`. Now `sessionStatus: starting | started | error | stopped` plus `conversationStatus: idle | running | waiting_permission`, with `conversationStatus` strictly `null` whenever `sessionStatus !== 'started'`. `setStatus` in `electron/services/sessions/status.ts` enforces the invariant on every transition.
- **`session-status:<tabId>` event payload.** Emits both fields on every transition; renderer reflects them through `useSessionLifecycle`. `sessionGetHealth` IPC return shape carries both axes.
- **In-flight predicate.** `listInFlightTabIds` and the renderer's `promptStatus` rollup now key on `conversationStatus !== null && conversationStatus !== 'idle'` plus subagents/tasks per the doc. `sessionStatus === 'starting'` is no longer considered in-flight by itself.
- **Subagent bar header laid out like the task list.** "Subagents: X/Y done" with an N-running pill, trailing status icon (emerald `ListChecks` at rest, spinning `Loader2` while running), and the same sky-400 pulsing background. Completed subagent checkmarks use `text-emerald-400` to match the task list's per-row icons.
- **Domain icons on bar headers.** TaskList gets a `ListTodo` icon before its title; SubagentBar's `Bot` icon moved into the title row. Both styled `text-foreground` to match the title text.
- **Side-panel shrinkage covers the bars.** When any side panel (inspector, MCP, plugins, permissions) is open, the TaskList / SubagentBar / permission cards / `FloatingPromptInput` slide left with `sm:mr-96` — they no longer overlay the panel.

### Removed

- **Synthetic `system:init` placeholder.** `startPersistentSession` no longer inserts a placeholder init message into the chat. An empty chat now honestly indicates "the SDK iterator hasn't yielded init yet" instead of hiding a stuck-on-starting session behind filler. The MCP-tool enrichment path (`enrichInitTools`) is now strictly merge-into-existing; if no real init exists, it's a no-op.
- **Renderer dual-boolean state for sessions.** `isSessionStarting` / `isSessionActive` `useState` removed from `ClaudeCodeSession`; both are now derived predicates over `sessionStatus`. `sessionStarted` (the form vs. chat-view gate) also derived — pure `sessionStatus !== 'stopped'` once the hook seeds initial status from `hasPendingStart`.

## [0.4.56] — 2026-05-24

The big one. Introduces **Terminal mode** — an embedded `claude` TUI for sessions, alongside the existing SDK mode — and rebuilds the renderer's message pipeline around the on-disk JSONL session file as the single source of truth. Terminal mode runs the CLI in a PTY (`--session-id <uuid>`), so it doesn't count against the SDK's upcoming monthly programmatic budget; same Claude, same conversation, no metering.

The new pipeline (classifier → synthesizer → adapter) handles both modes through one render path. Resume sessions, SDK live, and Terminal live all flow through the same code. Three weeks of regressions found and fixed along the way are included.

Installers remain **unsigned**.

### Added

- **Terminal mode.** Per-session toggle between SDK mode (default) and Terminal mode. Cold-start spawns `claude --session-id <uuid>` in a PTY with a pre-generated UUID — no race against a session-discovery poll, no CLI resume-picker prompt to trip over. The PTY runs in xterm.js on the left half of the session view; the right half is the same rich message cards SDK mode renders. Resizable split with a thin pill handle (style matches the session-header resize bar). Split position persists per user via `localStorage`. Mode toggle in the session toolbar; default-mode-per-session toggle on the new-session form.
- **JSONL classifier** (`src/lib/jsonlClassifier.ts`). One pure `classifyJsonlLine(raw)` function that turns every shape the CLI writes into a typed `JsonlNode` discriminated union. 18 kinds spanning conversation content, system subtypes (`init`, `notification`, `stop_hook_summary`, `compact_boundary`, etc.), closure carriers, bookkeeping, real `result` events from the SDK iterator, and overlay events. Tolerant of both camelCase (`sessionId`) and snake_case (`session_id`) field naming so on-disk JSONL and SDK-iterator messages classify identically.
- **JSONL synthesizer** (`src/lib/jsonlSynthesizer.ts`). Streaming + batch state machine that injects synthesized `init` (session start) and `result` (turn complete) events JSONL doesn't persist. The CLI's interactive TUI writes assistant messages with `stop_reason` but no top-level `result` line; the synthesizer manufactures the Execution Complete card from the assistant's terminal stop_reason. Defers its emit by one event so a real `result` event from the SDK iterator (when present) wins; no duplicate cards.
- **TUI-mode OS notifications.** Turn-complete OS notifications now fire in Terminal mode at the same moments they do in SDK mode, triggered by detecting terminal stop_reason on assistant lines in the JSONL tail.
- **Subagent palette: 16 hues + no-repeat allocator.** Was 6 hues with pure hash-mod-6 → collisions guaranteed above 5 concurrent subagents. New `createSubagentColorAllocator` picks the lowest unused index, releases slots on dismissal, falls back to hash-mod only when >16 are concurrently live.
- **Settings → Chats: JSONL-node-aware filters.** Two grouped sections — "JSONL node filters" (drop bookkeeping, hook summaries, empty user, closure carriers, system informational) and "Live overlay filters (SDK mode only)" (hide partial streaming, subagent lifecycle, hook lifecycle, rate-limit notices). Legacy keys (`dropMeta`, `dropTaskLifecycle`, `dropHookLifecycle`) migrate automatically on first load.

### Changed

- **Renderer message pipeline unified.** Both modes feed `messages[]` through `classifyJsonlLine → synthesizer → adapter` — no more SDK-only vs TUI-only code paths in the renderer. `handleStreamMessage` deleted (~1600 lines removed); the new `handleJsonlLine` is the single entry point. `loadSessionHistory` (resume) routes through the same pipeline as the live tail.
- **`@anthropic-ai/claude-agent-sdk` 0.3.149 → 0.3.150.**
- **`runtime.ts` uses canonical `encodeProjectKey`.** Was using ad-hoc `replace('/','-')` which diverged from the NFC-normalized helper used elsewhere. Non-ASCII project paths no longer cause the SDK tail and the TUI tail to watch different files.

### Fixed

- **Session-resume mode toggle no longer races.** Opening an old session in SDK mode and immediately toggling to Terminal mode used to fail with `setMode("tui"): session has no sessionId yet` — the backend hadn't seen the SDK's `system:init` echo yet. `handle.sessionId` is now seeded from `params.resumeSessionId` synchronously at start.
- **"Contemplating…" no longer sticks on after a turn.** The classifier was returning null for `type:'result'` events, dropping them before they reached the reducer's `clearLoading` handler. The result-card synthesizer's deferred-emit (above) also covers cases where no real result arrives. Both bugs together caused some SDK-mode turns to render the assistant message but never the Execution Complete card, leaving the spinner stuck. Belt and suspenders.
- **TUI cold-start errors propagate to the renderer.** `start({mode:'tui'})` used to do `void startTuiColdStart(params)`, swallowing rejections — the IPC resolved successfully and the renderer's error toast never fired, leaving the user stuck on "Starting…" if the Claude binary couldn't be found. `start()` now returns the cold-start promise; the renderer's existing catch handler does its job.
- **Task list no longer marks tasks done prematurely.** `getTaskList` was force-completing every non-finished task on every `result` event — fine for a one-shot SDK session, fatal for multi-turn subagents whose TodoWrite spans turns. Stopped force-completing; tasks now reflect their actual TaskUpdate state.
- **Closure carriers no longer render as YOU messages.** `<task-notification>` carriers and `queued_command` attachments are now correctly dropped from the rendered message list (filter wiring added in Phase 2.2 settings work; this release locks the contract with regression tests).
- **TUI panel scrolling.** Both panes had indeterminate height because `TuiSessionLayout`'s outer flex didn't claim its parent's height. Fixed with `flex-1 min-h-0`.
- **Mode toggle disabled state explains itself.** Until the session has a sessionId, the toggle is greyed out with "Session ID not yet available — wait a moment" rather than a misleading "Start a session first."
- **`col-resize` cursor over the resize handle.** Global stylesheet's `[tabindex]:not([tabindex="-1"]) { cursor: pointer }` was overriding the Tailwind class on the SplitPane divider (which has a `tabIndex` for keyboard a11y). Inline style now wins.

### Removed

- **`sessionStreamReducer.ts`, `sessionStreamEffects.ts`, `synthesizeResults.ts`, and the legacy `handleStreamMessage` SDK-event path** — all subsumed by the unified JSONL pipeline + the restored reducer that handleJsonlLine now uses. Net ≈1600 lines deleted, ≈900 added in the new pipeline modules.

## [0.4.55] — 2026-05-22

Follow-up to v0.4.53. SDK parity bump that restores correct telemetry attribution on every Claude subprocess OmniFex spawns, plus a build-pipeline fix that makes `npm run make` self-healing across Node version upgrades.

(There is no v0.4.54. The tag was pushed early and the build failed mid-release on a Node ABI mismatch before any artifacts were published. Per the runbook policy of never re-pointing a pushed tag, this release rolls forward as v0.4.55 with the build fix included.)

Installers remain **unsigned**.

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.3.148 → 0.3.149.** Fixes the SDK dropping `CLAUDE_AGENT_SDK_VERSION` (used for User-Agent and telemetry) whenever a custom `options.env` is supplied. OmniFex always supplies a custom env (via `buildClaudeEnv`), so every session/agent/usage spawn we'd launched was hitting Anthropic's API with the wrong User-Agent. After this bump our subprocesses identify correctly again. Companion docs correction in the same release confirms `Options.env` replaces (rather than merges with) the subprocess environment, which is the contract `buildClaudeEnv` already meets by spreading `process.env` first.

### Fixed

- **`npm run make` no longer breaks after a system Node version upgrade.** The dmg-maker pulls in two native modules (`macos-alias`, `fs-xattr`) that run in the Forge process itself and need to match the system Node ABI — but the existing prestart/pretest/rebuild:electron pre-hooks only cover runtime modules (`better-sqlite3` + `node-pty`). When Node bumped 20 → 22 between releases these two stayed on the old ABI and `npm run make` died mid-release with a `NODE_MODULE_VERSION` mismatch. Added a `premake` hook that rebuilds them, scoped to the two known-affected modules so it doesn't flip-flop the runtime modules' Electron ABI state every build.

## [0.4.53] — 2026-05-22

`/usage` is alive again. Three compounding bugs against Claude Code 2.1.146+ had been silently failing every poll since the CLI auto-updated — for some users for over a week.

Installers remain **unsigned**.

### Fixed

- **`/usage` polling restored across all accounts.** Three independent bugs stacked on top of each other after the Claude Code 2.1.146+ TUI refactor; each one alone would have broken parsing.
  - *Async-load placeholder.* The TUI now renders the Session block + a `Loading usage data…` placeholder, then sits quiet on a network round-trip for several seconds before streaming in the three rate-limit blocks. Our 4.5s combined quiet+grace timeout expired before the data arrived, snapshotting only the placeholder → `no_windows` parse failure on every poll. Added a `loadingDataGraceMs` (default 12s) used instead of the standard grace whenever the placeholder marker is observed.
  - *Per-word cursor positioning.* The new TUI lays out each label as an absolutely-positioned cell using CUP / HPA / HVP escapes (`H`, `G`, `f`) between words instead of literal spaces. The ANSI stripper mapped those to empty, fusing `Total cost:` → `Totalcost:`, `Current session` → `Currentsession`, etc. — every parser regex stopped matching. Now treats those three CSI commands as a single space (same as the existing CUF/`C` handling).
  - *Zero-percent windows missing Resets.* When Sonnet usage is at 0%, the TUI omits the `Resets ...` line entirely (nothing to reset to). The parser handled this fine but `isUsageOutputComplete` rejected it, blocking the fast-path on every successful render and forcing every poll to wait the full quiet timeout. The check now only requires a Resets line for windows with non-zero usage.

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.3.147 → 0.3.148.** Parity bump tracking Claude Code 2.1.148, itself a one-line hotfix for the Bash-tool exit-127 regression introduced in 2.1.147.

## [0.4.52] — 2026-05-21

Session-header workspace polish for users with lots of worktrees, plus a Claude Code 2.1.147 parity bump.

Installers remain **unsigned**.

### Added

- **Resizable session header.** The header bar (back button / account card / branch+worktrees / session card) now has a drag handle at its bottom edge. Drag down to grow it; the embedded worktree list flexes to fill whatever room you give it. Double-click the handle to reset to natural sizing. Height persists across tabs and reloads via localStorage.
- **Worktree list scrolls past 3 entries.** When you haven't resized the header, the worktree column caps at ~3 visible branches with a slim always-visible scrollbar (so the affordance is obvious — no more guessing whether more are hidden). When you resize the header bigger, the cap drops and the list fills the available space.
- **Worktree count in the header.** The label now reads `worktrees (N)` so you can see at a glance how many sibling branches are in play.

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.3.146 → 0.3.147.** Patch bump for parity with Claude Code v2.1.147. Notable upstream fixes that land for OmniFex sessions: uncaught exception at the end of streaming via the Agent SDK, and pasted text being delivered as `[Pasted text #N]` placeholders instead of the actual content.

## [0.4.51] — 2026-05-21

Single-account fix: users with only the stock `~/.claude` config directory (no `.claude-personal` / `.claude-work` setup) were blocked from starting any session.

Installers remain **unsigned**.

### Fixed

- **`~/.claude` is now allowed when explicitly configured.** Every Claude subprocess routes through `buildClaudeEnv`, which since v0.3.x has hard-rejected any `configDir` resolving to `<home>/.claude` with `"the Claude Code default location OmniFex explicitly avoids"`. The guard was added to catch leaks where an empty/missing `CLAUDE_CONFIG_DIR` silently falls back to `~/.claude`, but it also blocked legitimate single-account users whose only Claude config dir IS `~/.claude`. The "no silent default" property is already enforced upstream at the resolution layer (`accounts.resolve()` returns null when no override or path-rule matches), so by the time a `configDir` reaches the env builder it was already picked deliberately by an account row. The empty / whitespace / non-string guards stay — those are the actual leak shape.

## [0.4.50] — 2026-05-21

The renderer's idle-CPU regression turned out to NOT be Framer Motion. This release lands the actual root cause plus supporting fixes for missing log diagnostics and a Claude Code 2.1.146 TUI compatibility break.

Installers remain **unsigned**.

### Fixed

- **Renderer no longer burns 100%+ CPU at idle (actually, this time).** 0.4.49's note attributed the idle-CPU loop to a stale `framer-motion` alpha and bumped to 12.39.0 — that bump was a no-op for the underlying bug. Profiling under the new SDK showed `performWorkUntilDeadline` at 58% self time and a tower of React scheduler `postMessage` frames: classic continuous-re-render symptom. Root cause: `TabContent` passes inline arrow closures for callback props (`onProjectPathChange`) on every render, and `TabContext.updateTab` always allocated a new tabs array + new `updatedAt: new Date()` even for no-op updates. `ClaudeCodeSession`'s `useEffect(..., [onProjectPathChange, projectPath])` therefore re-fired on every parent render → called the prop → updated context state → re-rendered the parent → … Two fixes: ref-capture the callback (mirroring the existing `onStreamingChange` pattern in the same file) so the effect keys on `projectPath` only, and make `updateTab` idempotent when every updated field already equals the existing value so future mistakes can't self-amplify.
- **`/usage` panel updates again under Claude Code 2.1.146.** The pty screen-scraper waited for `"shift+tab to cycle"` in the TUI welcome banner; 2.1.146 lays out the banner with cursor-positioning ANSI escapes instead of literal spaces, so after `stripAnsi` the marker arrived as `"shift+tabtocycle"` and never matched. Every usage poll timed out silently. The matcher now normalizes whitespace on both sides; the trust-dialog matcher gets the same treatment.
- **Renderer log entries now include real error messages.** `logService.captureConsole` serialized log args via `JSON.stringify`, which drops `Error.message` and `Error.stack` because they're non-enumerable — so every caught exception logged as `{}`. Format `Error` instances explicitly at the top level, and use a JSON replacer so nested Errors also surface. (Without this we couldn't see what was throwing in the render loop above.)

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.3.145 → 0.3.146.** Patch bump for parity with Claude Code v2.1.146. Notable upstream fix: uncaught exception at the end of streaming sessions when running via the Agent SDK.

### Removed

- **Dead `onBack` / `onProjectSettings` props on `ClaudeCodeSession`** plus the unused `SessionHeader` component they fed. The props were declared in `ClaudeCodeSessionProps` and force-passed by `TabContent`, but `ClaudeCodeSession` never destructured or invoked them — the only consumer was `SessionHeader`, which is itself never rendered anywhere. -199 lines.

## [0.4.49] — 2026-05-19

Major idle-CPU regression fix in the renderer, plus a few small features and dep bumps.

Installers remain **unsigned**.

### Fixed

- **Renderer no longer burns 100%+ CPU at idle.** Performance profiling traced the burn to Framer Motion's per-frame animation loop (`safeToRemove` / `startAnimation` / `initAnimation` calls running indefinitely) — we were pinned to a year-old `12.0.0-alpha.1`. Bumping to the current stable `12.39.0` makes the loop park when nothing's actively animating. Before/after traces show the dominant function dropping from **92.3%** of total execution time to under 3%. No code changes required.

### Added

- **Copy-image button on chat images.** Hover any image in a chat session to reveal a small toolbar at top-right; the existing Download button is now joined by a Copy button that writes the image straight to the system clipboard. JPEG/WebP sources get re-encoded as PNG via an offscreen canvas first because Chromium's clipboard is only reliable for `image/png`.

### Changed

- **Chevron toggles on TaskList, SubagentBar, and the agent-question card** now wear the same `rounded-md border border-border bg-background` shape as the chat copy buttons, so the toggles read as obviously interactive. Click region on TaskList and SubagentBar stays wide (the styled span is purely visual; the parent button still handles the click).
- **`@anthropic-ai/claude-agent-sdk` 0.3.144 → 0.3.145.** Patch bump for parity with Claude Code v2.1.145. Permission-bypass fixes and MCP prompt error-handling improvements flow through without code changes on our side.

### Accessibility

- **Image lightbox now has a screen-reader title.** Silences Radix's "DialogContent requires a DialogTitle" warning. Uses the image's `alt` text, falls back to "Image preview".

## [0.4.48] — 2026-05-19

A fresh OmniFex install no longer dead-ends new users at an empty account picker.

Installers remain **unsigned**.

### Added

- **Auto-discovery of `~/.claude*` config directories on first launch.** Previously, a fresh install opened with zero accounts. The moment a user tried to open a project, `AccountPickerDialog` appeared with an empty list of accounts — the only path forward was Settings → Accounts → manually type a config path. (The `discoverAccounts` IPC was wired end-to-end but had no UI caller.) Now on Electron main boot, if there are no accounts and the new `discovery_completed` app_setting is unset, the main process scans `$HOME` for `.claude*` dirs and creates one Account row per match. Names derive from the dir name (`.claude` → "Claude", `.claude-work` → "Work", `.claude-side_project` → "Side Project"). Users can rename freely in Settings.
- **"Scan for `~/.claude*` dirs" button in Settings → Accounts.** Manual escape hatch for adding a new config directory after first launch — useful when a user installs OmniFex first, then later creates a `.claude-work` and wants to import it without typing the path. Skips any directory whose `config_dir` already matches an existing account.

### Notes on intentional non-behavior

- **Resolution semantics are unchanged.** `AccountsService.resolve()` still goes override → longest path rule → null. Discovery only populates the picker so it isn't an empty void; it does not designate a default account, create path rules, or pick for the user.
- **One-and-done discovery.** The `discovery_completed` flag prevents silent re-creation if a user later deletes accounts in Settings. Use the Scan button to re-import.

## [0.4.47] — 2026-05-18

Claude Agent SDK patch bump.

Installers remain **unsigned**.

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.3.143 → 0.3.144.** Assistant messages and `StopFailure` hooks now report `error: 'model_not_found'` instead of the generic `'invalid_request'` when the selected model isn't available; users get a cleaner error string with no app code changes needed. The other change in 0.3.144 (a new `extract` export for `bun build --compile` consumers) doesn't apply to us.

## [0.4.46] — 2026-05-17

Dependency bumps from Dependabot's first sweep on the public repo, plus the in-flight verification cut for the cache-bust fix from v0.4.45 — a click on the update-check button in v0.4.45 should detect this release without needing a restart.

Installers remain **unsigned**.

### Changed

- **Dependency updates** addressing CVEs flagged by Dependabot:
  - `hono` 4.12.12 → 4.12.19 (CSS declaration injection in JSX SSR)
  - `postcss` 8.5.9 → 8.5.14 (XSS via unescaped `</style>` in CSS stringify)
  - `fast-uri` 3.1.0 → 3.1.2 (host confusion via percent-encoded delimiters)
  - `@xmldom/xmldom` 0.8.12 → 0.8.13 (XML injection through unvalidated DocumentType serialization)
  - `ip-address` + `express-rate-limit` (transitive bumps)

### Known remaining

`tar` (dev-only, deep transitive in Electron Forge), `prismjs` (no compatible upgrade on the pinned range), `@tootallnate/once`, and `tmp` still have open Dependabot alerts without auto-fix PRs. None affect user-facing code at runtime; addressing them requires manual upgrade investigation.

## [0.4.45] — 2026-05-17

Two fixes to the in-app updater that surfaced during v0.4.43 → v0.4.44 testing.

Installers remain **unsigned**.

### Fixed

- **Manual update check no longer returns stale "up to date" right after a publish.** GitHub's CDN caches `releases/latest` for ~60s; clicks within that window after a new release would silently miss the upgrade. The fetch now appends `?_=<timestamp>` so the cache key differs on every check, and sends `Cache-Control: no-cache` so any intermediary revalidates.
- **Download no longer auto-installs.** When the download finished, the updater would immediately call `runInstall`, blowing past the "Install Update" affordance the UI was supposed to surface. The user now has to click "Install Update" deliberately to proceed.

## [0.4.44] — 2026-05-17

End-to-end verification release for the GitHub-Releases-based in-app updater introduced in v0.4.43. No functional code changes. Existing v0.4.43 installs should see this build, download the `.zip` asset, and prompt to install.

Installers remain **unsigned**.

### Changed

- Bump version to exercise the v0.4.43 auto-update path.

## [0.4.43] — 2026-05-17

The in-app updater now polls the public GitHub repo for new releases. The previous local-folder scanner is gone; manual builds still install via drag-from-DMG.

Installers remain **unsigned**.

### Changed

- **Updater switched to GitHub Releases as the sole update source.** OmniFex now polls `GET /repos/greychrist/omnifex/releases/latest` (anonymous, ~60 req/hr/IP) and streams the matching `OmniFex-darwin-arm64-<version>.zip` asset to `$TMPDIR` with real progress events; downloads follow GitHub's CDN redirects. The previous local-folder scanner (`local_update_dir` setting, "Update Source Folder" section in General settings) was removed along with its pickFolder helper. Existing `local_update_dir` rows in `app_settings` are now orphaned and harmless — nothing reads the key.
- **README rewritten for the current Electron architecture.** Was still pre-migration Tauri/Rust content under the old GreyChrist name. Now reflects multi-account routing, sessions on the Agent SDK, custom agents via CLI, MCP management, usage analytics, and CLAUDE.md / hooks editing. Install instructions point at the Releases page; build instructions use Electron Forge (`npm start` / `npm run make`).
- **Titlebar byline now reads "by GreyChrist"** (was "by GreyChrist, LLC"); the LLC suffix is retained where it's legally required (LICENSE if/when added) but not on user-visible chrome.

### Note for v0.4.42 users

This is the first OmniFex build with the GitHub-based updater, so the v0.4.42 → v0.4.43 step is a one-time manual drag-install from the `.dmg`. From v0.4.43 forward, the in-app updater handles future versions automatically.

## [0.4.42] — 2026-05-16

Fixes a long-standing chat annoyance where selecting text inside a syntax-highlighted code card would silently deselect on the next incidental re-render — so dragging across a code block to copy a value often "fought back."

Installers remain **unsigned**.

### Fixed

- **Text selection inside Prism-highlighted code cards no longer deselects on re-render.** `StreamMessage` rebuilt `syntaxTheme`, `mdComponents`, and `[remarkGfm]` on every render, and `ClaudeCodeSession` handed every message card a fresh `onResend` arrow each render. `ReactMarkdown` saw new props → `react-syntax-highlighter` produced brand-new `<span>` DOM nodes → the browser dropped any active text selection anchored on them. Memoized `syntaxTheme`/`mdComponents`, hoisted `[remarkGfm]` to a module constant, and stabilized `onResend` with `useCallback` so `React.memo` on `StreamMessage` actually holds.

## [0.4.41] — 2026-05-15

Fixes a slash-command input quirk where typed commands took an extra Enter to clear.

Installers remain **unsigned**.

### Fixed

- **Slash command no longer needs three Enters.** After picking a command, AnimatePresence kept the `SlashCommandPicker` mounted briefly for its exit animation, and its window-level Enter listener re-fired `onSelect` on the next keypress — repopulating the textarea after the send and forcing a third Enter to clear it. The picker now guards its window listener with an `isClosedRef` so it bails out after the first Enter/Escape.

## [0.4.40] — 2026-05-15

Card chrome cleanup. The top-right copy button on every message card is now an always-visible outlined toolbar instead of three near-identical hover-revealed buttons that had drifted apart, and the one on Execution Complete cards finally works. Also picks up the latest Claude Agent SDK patch.

Installers remain **unsigned**.

### Changed

- **One shared `CardActionBar` for every message card.** Three near-identical implementations (`CopyCardButton`, `UserMessageActions`, and the debug copy chip in `MessageCard`) had drifted: only the user-message variant gave clean checkmark feedback, the assistant variant fired a separate floating "Copied" toast, and the result-card variant silently no-op'd because its copy helper only walked `content` while result messages keep their body on `result` / `errors`. Consolidated to one `CardActionBar` plus a shared `extractCopyText` (`src/lib/messageCopy.ts`) that handles both shapes, with checkmark-only feedback and an `extras` slot for the user-message Resend button so every action reads as one family.
- **Header → content gap on every card.** `KindHeader`'s built-in margin bumped from `mb-1` (4px) to `mb-3` (12px) so cards have proper breathing room between the header label and the body content. Single source of truth for that spacing now lives on the header element itself.
- **Lima page restyled to match the Sessions popover card grammar.** VM rows and container tiles now use the same two-zone shell as `TabStatusCard` (tinted header strip with status pill + name, body grid below with `HeaderLabel` left-col + value pills). Status reads as a green/amber/red/muted pill instead of a plain colored dot, with a pulsing dot inside the pill for transient states (`Starting…`, `Stopping…`, `Restarting`). Stopped VMs now wear a red pill — same palette as Broken/Error.
- **Claude Agent SDK bumped to `0.3.143`.** Patch release that moves `@anthropic-ai/sdk` and `@modelcontextprotocol/sdk` from `dependencies` to `peerDependencies`. Both are still bundled at runtime; npm auto-installs peer deps, so nothing in OmniFex needed adjustment.

### Fixed

- **Copy button on Execution Complete / Execution Failed cards** now actually copies. Was a silent no-op since the helper looked only at `msg.content` (the assistant/user content-block array), but result messages keep the body on `msg.result` (success) or `msg.errors[]` (error). The unified extractor checks the result shape first.

## [0.4.39] — 2026-05-15

Lets you pick which sound plays when a task finishes. Small surface change; everything sits inside Settings → General.

Installers remain **unsigned**.

### Added

- **User-selectable notification sounds.** New Notification Sounds section in Settings → General with two pickers — one for task-success and one for task-failure — backed by a 16-entry catalog: the bundled OmniFex chime, 14 macOS system sounds (Basso, Blow, Bottle, Frog, Funk, Glass, Hero, Morse, Ping, Pop, Purr, Sosumi, Submarine, Tink), and "No sound". Each picker has a play-test button next to it; changing a sound auto-previews the new pick. "No sound" makes the OS notification fully silent and skips the in-window `afplay` when the app is focused. Choices persist as `notification_sound_success` / `notification_sound_error` in `app_settings` and are read per-call, so changes take effect on the next notification without a restart.

### Changed

- **Notifications service deps simplified.** The previous `getSoundPath(isError)` dep plus the hard-coded `'greychrist_success'` / `'Basso'` sound strings collapsed into one `resolveSound(isError) → { afplayPath, nativeName }` resolver, called once per notification so the DB lookup happens lazily. Notifications honor `silent: true` when the resolved native name is `null`.

## [0.4.38] — 2026-05-15

Big release built around treating the SDK 0.3.x **Task primitive** as a first-class UI feature instead of a flat todo counter, plus a backend half for the long-broken `@`-mention file browser. Two follow-ups to the 0.4.37 wire-shape fix close a stderr-noise regression and the FilePicker's missing IPC handlers.

Installers remain **unsigned**.

### Added

- **Task List panel — replaces the legacy TodoBar.** Each `TaskCreate` becomes its own row at the bottom of the chat with a status icon (`pending` / `in_progress` / `completed`), the subject (or `activeForm` while in_progress), a message-count badge, and an inline expander that shows the messages emitted while that task was being worked on — mirroring `SubagentBar`'s row treatment. Collapsed header shows three pills ("X/Y done", "N in progress", "M pending") with a spinner while anything is non-terminal. The expanded panel grows upward from the header (drawer-style), capped at 50vh.
- **Per-task message attribution.** Because the SDK's new Task primitive doesn't ship per-task progress events the way the older Task tool subagent path does, the renderer infers attribution: any message emitted while a task is in_progress belongs to that task; otherwise the message belongs to the earliest non-terminal task in the queue (handles the common "batch TaskCreates up front, do work, mark complete one by one without ever calling in_progress" agent style). Structural Task* tool_uses and their tool_results are filtered out so the panel never renders meta-rows about itself.
- **FilePicker file-listing + search backend.** `electron/services/filesystem.ts` provides `listDirectoryContents(path)` and `searchFiles(basePath, query)` — dotfiles hidden by default, dirs-first sort, recursive search capped at 200 results / depth 8 with dot-prefixed dirs pruned. Wired through `electron/ipc/handlers.ts`, `electron/preload.ts`'s allow-list, and `electron/main.ts`. The `@`-mention file browser in chat input now actually loads (previously errored with `Blocked IPC channel: list_directory_contents` because the renderer surface had been added back in 2025-06 but the main-process half never landed).

### Changed

- **`TabStatusSummary.todos` renamed to `tasks` at the IPC boundary.** Carries through to `TabStatusPopover`'s label ("X of Y tasks") and to the spinner-gate field in `ClaudeCodeSession`. Wire format and popover labels both updated in lockstep.
- **TaskList header anchors at the top of its block, panel below.** The first cut rendered the expanded panel above the header so the "drawer expands upward" sense came from CSS order, but in practice that made the header (the drawer handle) jump position when clicked. Switched to the SubagentBar pattern — header on top, panel below in DOM order — so the chat content above shrinks and the header visually slides UP as the panel reveals, with the handle staying put relative to the content.

### Fixed

- **CLI-internal hook-callback noise no longer surfaces as a red Log row at every session start.** Under SDK 0.3.x the CLI fires one of its own numbered hooks (a pending-tasks system-reminder injector tied to the new Task* tools) on every session start; it calls back via `sendRequest` after the SDK input channel has already closed and the bun runtime dumps a multi-line source-context block. Bun chunks that dump across multiple stderr writes, so my first attempt (matching the leading `Error in hook callback hook_\d+` line only) demoted the head but let the trailing `error: Stream closed\n at sendRequest (/$bunfs/…)` chunk slip through to a red row. Broadened `electron/services/sessions/factory.ts`'s noise classifier to match `Stream closed`, `/$bunfs/`, and bun source-context line patterns alongside the hook-callback prefix, demoting all of them unconditionally. Dropped the now-redundant `handle.shuttingDown` + `shuttingDownTabs` Set + `isShuttingDown` factory param in the same change.
- **TodoBar wire-shape bug (carried in from 0.4.36's first cut).** `getLatestTodos` was reading the structured `{ task: { id } }` payload off the SDK user-message envelope's `tool_use_result` field — which only exists in persisted JSONL, never on the live stream. The CLI emits the live tool_result with content as a literal `Task #<id> created successfully: <subject>` string (no envelope), so every TaskCreate result returned null from the extractor and every subsequent `TaskUpdate(taskId)` silently dropped, leaving the bar stuck at all-pending under live use. `extractTaskIdFromContent` parses the content string using the same `/^Task #(\S+) created successfully/` regex the CLI binary itself ships, with the envelope path kept as a defensive fallback for the JSONL-replay case.
- **"View in Log" toast action lands directly on Settings → Log instead of Settings → General.** When no Settings tab existed yet, `createSettingsTab()` + `setTimeout(0) dispatchEvent` raced against the Settings component's `useEffect` listener registration, so the event fired before anyone was listening. Added a `sessionStorage` handoff (`omnifex:settings-initial-tab`) read-and-cleared by Settings' `useState` initializer on first render; the window-event path stays as the warm-mount fallback for when the Settings tab is already open.
- **Inferred task completion on turn-end `result` message.** Agents commonly walk through tasks as "TaskUpdate(in_progress) → work → TaskUpdate(completed) → next" but skip the final TaskUpdate(completed) on the LAST task — they emit a summary and end the turn with the task stuck in_progress (or pending under the queue-fallback path). When a `result` message hits the stream every non-completed task is marked completed inline, so the bar matches the user's intuition across reloads and the thinking-bubble gate (which reads `tasksInFlight`) goes quiet when the session is genuinely idle. Inline rather than as a post-pass so the epoch-reset on the next TaskCreate also sees an all-completed map and drops the stale batch.
- **Epoch reset across batches.** When the agent finishes a batch and starts a new one, the new list now replaces the old rather than appending. Detection: a `TaskCreate` that arrives when every existing task is completed clears the prior batch and seeds the new one. Combined with the result-message inference above, a `result` between two TaskCreate batches also functions as an epoch boundary.

### Removed

- **OS-level notifications + dock-unread badge on every TaskCompleted.** Under the Task primitive an agent typically creates a batch of 3-10 todos per turn and walks through them sequentially, so the previous per-completion notification flooded the user. The Log row + chat-stream `task_event` are kept; only the dock/badge/native-notification path is dropped. Permission and elicitation prompts still notify (they genuinely need attention). `createSessionHooks` no longer needs `notificationHooks`, so the unused parameter is dropped through the factory and lifecycle call sites.

## [0.4.37] — 2026-05-15

Single-fix follow-up to 0.4.36. The SDK-upgrade release rewrote `latestTodos` to accumulate per-task state from the new `TaskCreate` / `TaskUpdate` event stream, but the rewrite shipped against a fabricated wire shape: the unit-test fixture treated the `tool_result` block's `content` field as a JSON-stringified `{ task: { id } }` payload, so the implementation tried to `JSON.parse` it. The real shape — verified against live session JSONL under `~/.claude-personal/projects/.../*.jsonl` — is that `tool_result.content` is a plain-English string ("Task #1 created successfully: …") and the structured `{ task: { id } }` payload rides on the OUTER SDK user message envelope as `tool_use_result` (snake_case, live stream) or `toolUseResult` (camelCase, persisted JSONL replay). `JSON.parse` failed on every TaskCreate result, the task id was never registered, every subsequent `TaskUpdate(taskId)` was silently dropped, and the TodoBar effectively never advanced beyond `pending`. 0.4.36's unit tests covered the (wrong) contract perfectly — they did not catch the real bug.

Installers remain **unsigned**.

### Fixed

- **TodoBar now actually reflects `TaskCreate` / `TaskUpdate` activity.** `src/lib/latestTodos.ts` replaces `parseTaskIdFromResult(content)` with `extractTaskIdFromEnvelope(m)`, which reads `tool_use_result` or `toolUseResult` off the parent SDK user message envelope and accepts only string ids. The test helper was rewritten to mint envelopes that mirror real JSONL records, and a dedicated regression test for the camelCase JSONL-replay variant was added so the snake_case vs camelCase wire-shape distinction can't quietly regress again.

## [0.4.36] — 2026-05-15

Claude Agent SDK 0.3.142 upgrade. The release notes flag three breaking changes; two of them required actual code work, the third (`unstable_v2_*` / `SDKSession*` symbol removal) was already cleared in v0.4.14 and only left stale doc-comments behind. Two of the three changes are user-visible — slow MCP servers no longer "disappear" from the tool list, and the live todo list keeps working under the new per-task event model. The third is internal.

Installers remain **unsigned**.

### Changed

- **Claude Agent SDK bumped to `0.3.142`** (from `0.2.141`). Two related surface changes in our code (described below) plus a sweep through `electron/main.ts` and `electron/services/sessions/summary-query.ts` to drop stale doc-comments referencing the long-removed `unstable_v2_prompt` API.
- **MCP server connections under SDK 0.3.x complete in the background.** Slow MCP servers now report `status: 'pending'` in the first init response rather than blocking the SDK for up to 5s like 0.2.x did. `useSessionLifecycle`'s `fetchInitInfo` previously snapshotted that one response, so any tools from a server still warming up stayed missing from the renderer's tool list for the rest of the session. `fetchInitInfo` is now structured in three explicit phases — account-info poll, one-shot enrichment (models / commands / context usage), then a polling loop on `mcpServerStatus` that re-upserts the synthetic `system:init` message every 1.5s until every server reports a terminal status (`connected | failed | needs-auth | disabled`). Freshly-connected tools appear without waiting for the slowest server.

### Fixed

- **Live todo list keeps working under SDK 0.3.x's per-task event model.** The SDK replaced the snapshot-shaped `TodoWrite` tool (one tool_use carrying a `todos[]` array) with discrete `TaskCreate(subject, description, activeForm?)` and `TaskUpdate(taskId, status?, subject?, …)` tool_use blocks; there is no longer a single tool_use that carries the full list, so `getLatestTodos` reading the snapshot off the last `TodoWrite` returned nothing. The function is rewritten as an accumulator that walks tool_use + tool_result blocks and reduces a keyed-by-`task_id` map: tasks are seeded by `tool_use.id` on `TaskCreate` (so the row appears optimistically before the server-assigned id arrives back on the tool_result), then re-keyed to the assigned `task_id`; subsequent `TaskUpdate` calls patch status / subject / activeForm; `TaskUpdate(status: 'deleted')` drops the row. Creation order is preserved across renames and status flips. The `TodoBar` consumer needed no change.

### Fixed (post-tag)

- **CLI-internal hook-callback noise no longer surfaces as a red Log row at every session start.** Under SDK 0.3.x the CLI fires one of its own numbered hooks (a pending-tasks system-reminder injector tied to the new Task* tools) on every session start; it calls back via `sendRequest` after the SDK input channel has already closed and throws "Stream closed". Bun's runtime dumps a multi-line source-context block alongside the throw, so what was a single benign teardown line under 0.2.x now lands as a wall of "code-looking" stderr. The pattern carries no actionable signal — the session works fine despite it — so `electron/services/sessions/factory.ts`'s stderr classifier now splits a new `HOOK_CALLBACK_NOISE` regex out of `TEARDOWN_NOISE` and demotes anything matching `Error in hook callback hook_\d+` to `debug` unconditionally (the bare `Stream closed` shutdown-only demotion is unchanged; FATAL / panic / generic `/^error/` still surface).

### Removed

- **The per-tool `TodoWidget` and its associated render pipeline.** Per-block rendering doesn't fit the new `TaskCreate` / `TaskUpdate` shape (each call is a small atomic mutation, not a list snapshot); the live list is already surfaced inline by `TodoBar`. `compactGrouping` no longer carves out a "most recent TodoWrite" promotion. `messageFilters` drops `todowrite` from the tool-result-suppression list (with no widget, the tool_result must render normally instead of being silently dropped). `KNOWN_TOOL_NAMES` drops `TodoWrite` — old JSONLs render via the generic JSON path. `sessionStreamReducer` gains per-`Task*` activity labels; `hiddenEventsSummary`'s `todo` bucket is extended to recognize the new tool names; `SystemWidget` gets icon entries for `TaskCreate` / `TaskUpdate` / `TaskGet` / `TaskList`; `useSessionLifecycle`'s `STANDARD_TOOLS` list adds `TaskCreate` / `TaskGet` / `TaskList` / `TaskUpdate` alongside the already-present `TaskOutput` / `TaskStop`.

## [0.4.35] — 2026-05-14

Three user-visible fixes plus the architectural cleanup that closed the bug class behind one of them. The Resend regression on resumed sessions was the immediately visible symptom; the dual-shape `content` field that caused it was costing the renderer ~70 branching sites and producing roughly one quiet bug per year. Closed at the IPC / JSONL boundary instead of at every read site.

Installers remain **unsigned**.

### Fixed

- **Resend button works on resumed sessions.** Clicking Resend on any user-message card in a session loaded from JSONL silently dropped the prompt. User messages restored from disk carry `content` as a bare string (the CLI's persistence shape), but `handleResend` assumed the typed-block-array shape the live SDK emits — extracted text was `''`, the IPC frame went out empty, no log entry, nothing visible to the user. Routed through a new `extractResendPayload` helper that handles both shapes, then collapsed to array-only after the boundary normalization below.
- **Slash-command rendering regression caught during the same refactor.** The `<command-name>/clear</command-name>…` markup that slash commands store as in JSONL was being normalized into a single text block by the boundary fix above — and the array-path renderer was rendering the raw XML verbatim instead of routing through `CommandWidget` / `CommandOutputWidget`. Moved the command/stdout/`@-mention` image detection into the array text-block renderer so the card looks the same pre- and post-normalization.

### Added

- **Session identity in the Log tab's Category column.** The column previously rendered `session:tab-1778624839066-n893j4wui` — load-bearing for debugging but unreadable at a glance. Now formats as `session: <projectName> - <claudeSessionId[0..6]>` (GitHub's 7-char short-SHA convention for the GUID). Falls back to `session: <projectName>` when the SDK hasn't yet assigned a session id, and to a truncated tabId for tabs closed before this code shipped (no recoverable identity).
- **Resizable Log table columns.** Drag handles on the right edge of Time / Level / Source / Category headers. Widths persist to `localStorage`; Message column stays flexible. Min width 40 px so a column can't be dragged to zero.
- **`sessionNameRegistry` localStorage map.** `tabId → { title?, projectName?, claudeSessionId?, updatedAt }`, mirrored from TabContext on every tab change so the Log tab can resolve closed-tab rows. Bounded to 500 entries, oldest-evicted, backward-compatible with the title-only legacy shape from earlier drafts of this work.

### Changed

- **Claude message content normalized to array form at every ingress point.** New `normalizeMessageContent` helper wraps the `content: string` shape (which the Anthropic Messages API allows and the CLI's JSONL persists) into a single typed-block array at the JSONL load, JSONL reload, and live-stream IPC ingress points in `ClaudeCodeSession.tsx`. Idempotent on already-array content. Downstream consumers (StreamMessage, messageFilters, messageKind, compactGrouping, synthesizeResults, skillDetection, …) now branch on one shape, not two.
- **Removed dead string-shape branches across the renderer.** The CLAUDE.md "refactors clean up after themselves" rule was added precisely because a previous version of this commit nearly shipped with the normalization in place but the now-unreachable defensive branches still in the read sites. Cleanup pass touched `StreamMessage.tsx` (contentStr derivation + command-flag guards + extractCopyText), `extractResendPayload`, `messageFilters`, `messageKind`, `compactGrouping`, `synthesizeResults`, `skillDetection`, plus the `getMessageContent` JSDoc to document the new array-only invariant.
- **`CLAUDE.md` (root + `src/CLAUDE.md`) is now tracked in git** instead of gitignored. The files are project guidance, not personal notes — every contributor and every Claude session in this repo needs to see the current versions. Replaced the three explicit ignore lines with a `CLAUDE.local.md` + `**/CLAUDE.local.md` escape hatch for genuinely personal scratch notes.

### Fixed (post-tag)

- **`CLAUDE_CONFIG_DIR` guard at every Claude subprocess spawn.** New `electron/services/util/claude-env.ts` `buildClaudeEnv(configDir, extras?)` helper centralises env construction for every Claude spawn site (sessions, TUI, summary-query, usage-runner, models, CLI `/usage`). Throws on empty / non-string `configDir`, throws when it resolves to `<HOME>/.claude` (the Claude Code default OmniFex must never land on), expands `~/`, and preserves `process.env` — including `ANTHROPIC_BASE_URL` / `ANTHROPIC_AUTH_TOKEN` for users running the SDK against alternate endpoints. Closes a latent footgun in `claude.ts:getCliUsage`, which previously silently inherited the parent env when called without `configDir`. 12 unit tests cover the validation, expansion, and rejection paths. Investigation found that every live Claude subprocess on the current main already inherits a correct `CLAUDE_CONFIG_DIR` (confirmed via `ps eww`); the historic `~/.claude/` leak was a separate, already-fixed bug in the V2-SDK era (commit 7c8611d, v0.4.14). The empty `~/.claude/{ide,skills}` directories that appear today are upstream Claude Code CLI behaviour, not OmniFex.

## [0.4.34] — 2026-05-14

Two internal cleanups born from the v0.4.32/v0.4.33 SDK-tools review pass and a follow-up audit of how OmniFex consumes the Claude Agent SDK's full message-type surface (30 variants in 0.2.141). No new user-visible features; the changes are all under the hood — but two of them close real bug classes the older code shipped silently with.

Installers remain **unsigned**.

### Fixed

- **Subagent dispatch is now case-aligned end to end.** v0.4.32's `asToolInputOneOf` narrowing was case-sensitive against PascalCase while `isSubagentDispatch` (used as the discriminator above it) was case-insensitive. A lowercase `'task'` would pass the guard but fail the narrow and silently render as raw JSON. `isSubagentDispatch` is now case-sensitive too; both layers agree against the SDK's wire contract; the PascalCase-normalization shim deleted.
- **Write tool widget renders for empty content.** The `StreamMessage.tsx` Write widget gate was `writeInput?.file_path && writeInput.content` — the truthiness check sees empty content as falsy and silently dropped empty-file writes (a legitimate `touch`-style operation Claude Code emits) through to the generic JSON display. Now uses `content !== undefined`.
- **`SDKTaskUpdatedMessage` payload is no longer silently discarded.** The SDK's `task_updated` message (subtype `task_updated`, keyed by `task_id` not `tool_use_id`) carries a `patch` describing TaskState changes (status, description, end_time, error, is_backgrounded, …). It was caught by `isTaskLifecycleMarker`'s `task_*` startsWith match and dropped from the chat timeline — but `messagesToEvents` had no branch for it, so the patch was thrown away. The only case in our pipeline where a message was filtered as if consumed but actually discarded. Now: new TaskUpdated event variant in `subagentEvents.ts`; reducer reverse-lookups subagent state by `taskId`; applies `is_backgrounded` / `description` / `error` unconditionally; applies status changes only when not finalized by `task_notification` (which remains canonical). Maps `'killed'` → `'failed'`. Sets `endedAt` from `end_time` ms when going terminal. The `Subagent` shape gains an optional `error?: string` for consumers that want to surface the SDK's structured error string (not displayed in the UI yet — visual surfacing is a follow-up).
- **`hook_progress` no longer leaks into the chat timeline.** SDK's `system+hook_*` family is plumbing noise — `hook_started`, `hook_response`, `hook_progress` (mid-hook stdout/stderr) all describe internal hook execution and should never appear in chat. The `HOOK_LIFECYCLE_SUBTYPES` set in `messageFilters.ts` only listed `hook_started` + `hook_response` + `user_prompt_submit`, letting `hook_progress` leak in as `system.unknown` gray strips. Now includes `hook_progress`.

### Changed

- **Single source of truth for the renderer's tool-name list.** `ToolInputByName` (PascalCase, type-only) and `toolsWithWidgets` (lowercase, runtime array) were two hand-maintained lists that had to stay in sync by convention. `KNOWN_TOOL_NAMES` is now a const tuple in `src/lib/types/toolInput.ts`; `KnownToolName` derives from it; the lowercased `TOOLS_WITH_WIDGETS_LOWER` Set derives from it; and the `ToolInputByName` interface keys are enforced to match (compile-time, via the `<K extends KnownToolName>` constraint on `asToolInput` indexing into `ToolInputByName[K]`). `StreamMessage.tsx` imports `TOOLS_WITH_WIDGETS_LOWER` directly; the maintenance-comment block is gone.
- **`blockKind.ts`'s internal `KNOWN_TOOL_NAMES_LOWER` is now derived from `KNOWN_TOOL_NAMES`** with two documented adjustments: `task` and `agent` removed (handled by `isSubagentDispatch` separately) and `askuserquestion` added (elevated to its own kind but still recognized as a known tool for per-block classification). Closes the third sync hazard in the codebase.

### Added

- **`system.permission_denied` first-class kind.** `SDKPermissionDeniedMessage` (emitted by the SDK on auto-deny short-circuits — auto-mode classifier, dontAsk mode, deny rules, headless-agent auto-deny) and the OmniFex hook synthetic on the same subtype both fell to `system.unknown` with no styling distinct from no-op telemetry. Now classified as `'system.permission_denied'` in `messageKind.ts` with a dedicated `MessageKindConfig` entry (red accent, `ShieldX` icon). Renders as a red-accented inline strip — visually distinct from the gray default but not yet a card; a dedicated card-style render branch is a follow-up.
- **Dev-mode warning when a known tool falls through every widget branch.** `warnUnhandledKnownTool(toolName, rawInput)` in `toolInput.ts` — gated on `import.meta.env.DEV`, production no-op. Fires when `toolName` is in `KNOWN_TOOL_NAMES` but `renderToolWidget` reaches the bottom without matching, which is exactly the silent fall-through the SDK type adoption was meant to surface (malformed input on a known name → generic JSON).

## [0.4.33] — 2026-05-13

Code-review follow-up to the SDK type adoption in 0.4.32. Four issues surfaced by post-release review: a latent case-mismatch in the subagent dispatch branch, a maintenance hazard in the tool-result suppression list, a misleading local interface for `TodoRead`, and a missing `LS` headline in the permission card. The first is theoretical (no production code path emits lowercase tool names today, so the gap was latent rather than active), but closing it removes a foot-gun for future runtime additions. v0.4.32 is being **superseded by 0.4.33** — same SDK adoption work, with the review fixes folded in. v0.4.32's draft can be deleted from GitHub before publishing.

Installers remain **unsigned**.

### Fixed

- **Subagent dispatch branch is now case-aligned end to end.** `isSubagentDispatch` is case-insensitive (defense-in-depth across runtimes that historically emitted lowercase tool names), but the new `asToolInputOneOf(toolName, ['Task', 'Agent'], …)` narrowing introduced in 0.4.32 was case-sensitive against PascalCase. A lowercase `'task'` would pass the guard, fail the narrow, and silently render as raw JSON. `StreamMessage.tsx` now PascalCase-normalizes the name before the narrow so both layers agree.
- **`PermissionCard.formatToolInput` now includes an `LS` branch.** `LS` uses `path` (not `file_path`), and the generic field-probe fallback in the formatter doesn't check `path` — so a permission request for `LS` was rendering as raw JSON instead of showing the directory path as the headline. One typed branch added before the generic fallback.

### Changed

- **`TodoReadInput` interface no longer fabricates a `todos` field.** `TodoRead` takes no meaningful input — it reads the stored list and returns it as the tool result. The 0.4.32 interface mistakenly modelled `todos?: unknown[]` on the input side, which the widget happened to fall back gracefully for (it always extracts todos from the result), but the interface was misleading documentation. Now an empty interface with a comment that points at the real source of todos. The `StreamMessage.tsx` call site stops passing the always-undefined `todos` prop.
- **Tool-result suppression list at `StreamMessage.tsx:1214` carries a maintenance comment.** The lowercased `toolsWithWidgets` list (used to hide the raw `tool_result` block when a typed widget already rendered the dispatch above) is independent from the PascalCase `ToolInputByName` map. Adding a new typed widget without an entry here would cause a visual double-render. The new comment makes the sync obligation visible to the next maintainer; deriving the set from a single source belongs in its own task.

### Added

- **Test: `GrepInputExtended` legacy fields are accessible after narrowing.** Pins the intersection — if someone removed `& { include?: string; exclude?: string }` from the type definition, the test (and `GrepWidget`) would break loudly rather than silently typing those fields as `unknown`.

## [0.4.32] — 2026-05-13

Adopts the Claude Agent SDK's per-tool input schemas in the renderer. Until now, the tool-widget switch in the chat view and the headline picker on the permission prompt both reached into `tool_use.input` with structural `typeof === 'string'` guards — useful at runtime, but invisible to the type-checker, so any field rename on the SDK side would silently render an empty widget. The SDK ships those schemas as `BashInput` / `FileReadInput` / `GrepInput` / etc. via its `sdk-tools` subpath export; this release wires them in via a small name→type map so every branch narrows from `unknown` to the SDK shape before reading fields. Also rolls the SDK forward one patch.

Installers remain **unsigned**.

### Added

- **`src/lib/types/toolInput.ts`: typed tool-input bridge.** Single source of truth mapping each PascalCase tool name to its SDK-shipped input schema (`Bash → BashInput`, `Read → FileReadInput`, `Grep → GrepInputExtended`, …). Exports `asToolInput(name, expected, input)` for single-tool narrowing and `asToolInputOneOf(name, expectedSet, input)` for branches that fold multiple tools (e.g. `Task` and `Agent` both dispatch a subagent). Tools that aren't shipped under `sdk-tools` as of 0.2.141 — `LS`, `TodoRead`, `MultiEdit` — get local interfaces that mirror exactly what our widgets read; swap to the SDK type if a future SDK release adds them. Helpers are pure runtime guards (name string match + object-ness check); the SDK doesn't validate shapes at runtime so neither do we. Eight new tests in `src/lib/types/__tests__/toolInput.test.ts`.

### Changed

- **`StreamMessage.tsx` widget switch: typed narrowing per branch.** Each `if (toolName === "bash" && input?.command)` shape is replaced with `const bashInput = asToolInput(toolName, 'Bash', rawInput); if (bashInput?.command) …`. Inside each branch, `input` is the SDK type for that tool, so the compiler catches field renames (e.g. if a future SDK release renames `Bash.command` the build breaks rather than rendering an empty bash widget). The defensive `content.name?.toLowerCase()` normalization is removed: tool names arrive PascalCase on the wire per SDK contract, and the lowercase guard was protecting against a case mismatch that never actually happened in production. Subagent dispatch (`Task` / `Agent`) uses `asToolInputOneOf` so both names route to the same `AgentInput`-typed branch.
- **`PermissionCard.tsx`: typed headline-field selection.** `formatToolInput` now takes the tool name and uses the typed map to pick the headline field (`Bash → command`, `Read → file_path`, …). For tools outside the map (MCP, future tools), a generic field-probe fallback preserves the pre-typed behavior so the permission card never goes blank.
- **`@anthropic-ai/claude-agent-sdk` → `0.2.141`** (was `0.2.140`). Adds `TaskCreateInput` / `TaskGetInput` / `TaskUpdateInput` / `TaskListInput` (+ matching output types) to the `sdk-tools` exports and aligns the transitive `@anthropic-ai/sdk` to `^0.93.0`. No API breakage; nothing in our code paths uses the new Task* types yet.

### Known issue (carried forward, pre-existing)

- `GrepWidget` reads `input.include` / `input.exclude` for the renderer header, but the SDK's `GrepInput` no longer models those fields (they were superseded upstream by `glob` / `type`). The typed bridge captures this as `GrepInputExtended = GrepInput & { include?: string; exclude?: string }` so the widget behavior is unchanged; replacing `include`/`exclude` with the SDK-canonical `glob`/`type` belongs in its own task and is tracked there.

## [0.4.31] — 2026-05-13

Follow-up to the dashed-path fix in 0.4.29. Recovering the project path from the alphabetically-first JSONL was order-independent of when each session was written, which made the recovered path arbitrary after a folder rename: Claude keeps writing to the same encoded project-id directory with the new `cwd`, but older JSONLs in that directory still carry the pre-rename `cwd`. With random-UUID filenames, alphabetical order is effectively random, so a renamed project could keep displaying its old name indefinitely — in practice the omnifex project itself was being shown as `~/Repos/personal/greychrist`, colliding with the legacy greychrist project dir from before the repo rename.

Installers remain **unsigned**.

### Fixed

- **Renames flip the displayed project path immediately.** `recoverProjectPath()` in `electron/services/claude.ts` now sorts JSONLs by mtime (newest first) before sampling `cwd`, so a single new session under the renamed folder is enough to update the path in the Recent Projects list and project routing. The naive `/`→`-` fallback for empty / cwd-less / corrupt project dirs is unchanged.
- **Usage `by_project` breakdown collapses to the current path after a rename.** The same mtime-desc ordering is applied to the session scan in `electron/services/usage.ts` so token totals from pre- and post-rename sessions aggregate under one canonical path with no stale-name leakage.

## [0.4.30] — 2026-05-13

The Log tab gains sortable columns. All five headers (Time, Level, Source, Category, Message) are clickable; the icon next to each header shows current sort state. Sort is server-side because the query is paginated — reordering only the visible 50 rows would be misleading.

Installers remain **unsigned**.

### Added

- **Sortable column headers on the Log tab.** Click any header to sort by that column; click again to flip direction. Time and Level default to descending (newest / most severe first); Source / Category / Message default to ascending (A→Z reads more naturally). Level sorts by **severity** (`error > warn > info > debug`) rather than alphabetically, so the descending direction lands errors at the top instead of `debug`. Category keeps null/empty rows pinned to the bottom regardless of direction. Tie-breakers on the primary sort column fall through to `timestamp DESC, id DESC` so page boundaries stay stable when many rows share the same level or source. Sorting changes reset the view to page 0 so you don't land in the middle of an unfamiliar dataset.
- **`orderBy` / `orderDir` parameters on `api.logQuery` and the underlying `LoggingService.query()`.** Whitelisted column set: `timestamp | level | source | category | message`. An unrecognised `orderBy` value falls back to the previous default (`timestamp DESC`) — preserves behaviour for any caller that doesn't specify a sort, and closes the SQL-injection surface that an unfiltered `ORDER BY` substitution would open. Exposed as the `LogOrderBy` / `LogOrderDir` types in `src/lib/api.ts`.

## [0.4.29] — 2026-05-12

Fixes a long-standing display bug in the Recent Projects list and the Usage breakdown: any project whose folder name contains a literal dash (e.g. `pi-tuitive-fe`, `claude-agent-sdk`, `node-pty`) was rendered with its dashes turned into slashes — `~/Repos/work/pi-tuitive-fe` would appear as `~/Repos/work/pi/tuitive/fe` with the name truncated to the last segment. Root cause: Claude Code's per-project session-storage directory encoding replaces `/` with `-`, which is lossy; the naive reverse can't tell the difference. The recovered path now comes from the authoritative `cwd` field that Claude Code stamps onto every JSONL entry.

Installers remain **unsigned**.

### Fixed

- **Recent Projects list and project routing recover the true path for any project with literal dashes in the name.** `electron/services/claude.ts` gains a `recoverProjectPath(projectDir, projectId)` helper that scans up to the first 50 lines of the alphabetically-first JSONL inside the project directory, returns the first valid `cwd`, and falls back to the existing naive `-`-to-`/` decode only when no JSONL is present, when none of the sampled entries carries `cwd`, or when the file is unreadable / corrupt. Wired into both `listProjects()` and `getProjectSessions()`. The displayed project name (driven by `path.basename(path)` on the renderer side) is now correct for every dashed folder, and account resolution against path rules is also more accurate as a side effect.
- **Usage `by_project` breakdown uses the recovered path.** `electron/services/usage.ts`'s `scanConfigDir` now samples `cwd` opportunistically from the JSONL entries it's already reading for token counts — no additional IO — and falls back to the naive decode when no entry carries `cwd`. `RawMessage` picks up an optional `cwd?: string` field for self-documentation.

## [0.4.28] — 2026-05-12

A noise pass on the error-toast pipeline added in 0.4.27. Two specific cases were treating routine chat events as app-level errors: closing a tab mid-session fired a toast for every tab (the Claude Code CLI's own teardown hook throws "Stream closed" on its way out, which our stderr classifier was catching as an error), and every shell command that exited non-zero from inside the agent — `grep` with no match, `git pull` blocked by an untracked file, `pgrep` with no result — wrote an error row even though Claude already explained the failure in the chat. The Log tab is now reserved for events the chat doesn't already show; tool-call mirroring and notification mirroring were dropped wholesale. Also rolls the Claude Agent SDK forward to track upstream.

Installers remain **unsigned**.

### Fixed

- **Tab close no longer fires a spurious error toast for sessions with live SDK queries.** The Claude Code CLI runs an internal teardown hook on shutdown that tries to push a system-reminder through the control channel; once we close the input channel it throws `Stream closed` and dumps a bun stack trace to stderr. The session-factory stderr classifier now downgrades `Error in hook callback` / `Stream closed` messages to debug-level while a session is shutting down (tracked via a new `shuttingDownTabs` set on the sessions service, populated at the top of `stop()` and surviving the per-tab handle's removal from the live-sessions map). Real `FATAL` / `panic` / generic `error:` lines still surface even during shutdown so genuine crashes aren't hidden.

### Changed

- **Tool-call hook log rows retired.** `PreToolUse` / `PostToolUse` / `PostToolUseFailure` no longer write to `app_logs`. Every tool call and tool failure is already visible to the user in the chat (`tool_use` + `tool_result` blocks) and in Claude's own session JSONL on disk; the Log mirror was duplicative, and `PostToolUseFailure` in particular was generating error toasts for benign non-zero exit codes.
- **`Notification` / `SubagentStart` / `SubagentStop` hooks stop writing log rows.** Renderer side effects are preserved: the `claude-notification` channel still drives tab badges (`useNotifications.ts`), notifications still appear inline in the chat via `claude-output`, and the subagent UI continues to update via the JSONL tail. Only the `app_logs` mirror was removed.
- **`@anthropic-ai/claude-agent-sdk` → `0.2.140`** (was `0.2.139`). CLI-parity bump; no API changes.

## [0.4.27] — 2026-05-12

Quality-of-life pass on two surfaces that had grown loud: the slash-command picker and the application log. The picker now opens on a Project filter (the one you actually want), Left/Right arrows cycle filter tabs, and the SDK-sourced "Default" tab is renamed to "Claude" — with `project` and `user` scopes split into separate tabs. The log gains two verbose-source toggles (Claude hook events, Usage runner) so the bulk info-level chatter can be silenced without losing warnings and errors, plus a new "Toast on errors" feature that pops a corner toast with a "View in Log" action whenever a real error is recorded, so you can correlate noisy stack traces back to the action that triggered them.

Installers remain **unsigned**.

### Added

- **Slash-command picker: Left/Right arrow keys cycle filter tabs.** Wraps at both ends — `Project → User → Claude → All → Project`. `↑/↓` still moves the highlighted command and `Enter`/`Esc` still select/close.
- **Slash-command picker: separate `User` tab.** Previously the `Project` filter lumped together project-scoped and user-scoped (global custom) commands; they're now two tabs. The per-row scope badge mirrors the change.
- **Log: "Claude hook events" verbose toggle.** Gates info/debug entries from the `claude-hooks` source (hook stream is otherwise extremely chatty). Default **off**. Warn/error always pass through regardless.
- **Log: "Usage runner" verbose toggle.** Gates info/debug entries from the `usage-runner` source. Default **off**. Warn/error always pass through.
- **Log: "Toast on errors" notifications.** When any error-level entry is recorded, a 6-second corner toast surfaces `[source] first-line-of-message…` with a **View in Log** action. Tapping the action opens the Settings → Log tab pre-filtered to `level=error`. Identical `source+message` pairs within a 2-second window are deduped so a burst doesn't stack toasts. Default **on**; toggle lives alongside the verbose-source switches.
- **`LoggingService` accepts a `shouldAccept(entry)` predicate and an `onError(entry)` observer.** Both are evaluated live on every `writeBatch`, so toggling the new settings takes effect on the next event without an app restart. Observer exceptions are swallowed so a misbehaving handler can't break the write path.

### Changed

- **Slash-command picker tab order: `Project · User · Claude · All`.** `Project` is selected on open (was `All`). Per-row scope badges now read `project` / `user` / `claude` to match.
- **Slash-command picker: "Default" → "Claude".** The tab and per-row badge for SDK-sourced commands (`scope: "default"`) display as `Claude`. The underlying scope value is unchanged so persisted commands still resolve correctly.
- **Toast component supports an optional action button.** New `action?: { label, onClick }` prop renders a bordered text button to the left of the dismiss `×`. Existing toasts (success/info confirmations) are unaffected.

### Fixed

- **Slash-command picker: "Project" filter now actually means project-scoped.** Previously the filter passed both `project` and `user` scopes, which made the label misleading once user-scoped commands existed.

## [0.4.26] — 2026-05-12

A new first-order chat-feed card for answered `AskUserQuestion` interactions, plus a per-kind color picker in Appearance settings. The answered card pulls a resolved Q+A out of the assistant bubble it used to nest inside and renders it as its own response — header label, accent color, icon, icon chrome, and timestamp footer all driven by the standard `MessageCard` shell so every Appearance edit for `tool.askUserQuestion.answered` takes effect end-to-end. Accent color gates that customisation: the per-kind palette dropdown is replaced with a free-form HTML5 color picker plus a hex text field, and the KindEditor's row order now matches the cards' visual hierarchy (hide-in-compact → header + accent → icon → icon chrome).

Installers remain **unsigned**.

### Added

- **Answered-AskUserQuestion card (`tool.askUserQuestion.answered`).** Renders as its own first-order chat-feed message once the user has answered an `AskUserQuestion` prompt — anchored where the assistant bubble would be (~95% width, left-aligned), with one row per question (header label · question text · italic answer). The data round-trips from `tool_use.input.questions` + the matching `tool_result.content`. Companion kind `tool.askUserQuestion.answered.result` marks the otherwise-redundant user-side tool_result message and hides it from scrollback.
- **Wire-format parser for the SDK's synthesised answer string.** The renderer doesn't see `JSON.stringify(updatedInput)`; the SDK rewrites the tool result into a human-readable sentence (`User has answered your questions: "Q1"="A1", "Q2"="A2, A3" user notes: User selected Other: "<typed>". You can now continue …`). Parser anchors on each question's literal text and recovers per-question annotations by matching Other-text against the answer value. Verified against live session `d6ac42ec-47c0-47ef-8b4b-81fda02fa2f5` and pinned as a regression test.
- **Free-form accent color picker per kind.** `KindEditor` now exposes an HTML5 `<input type="color">` plus a hex text field for the `accentColor` slot. `MessageKindConfig.accentColor` widened from `PaletteName` to `string`; `mergeConfig` accepts `#rgb`, `#rrggbb`, or `#rrggbbaa` in addition to the legacy palette-name path. New `isHexColor()` helper. New `src/lib/__tests__/accentStyle.test.ts` covering palette resolution, hex synthesis, alpha derivation, and round-trips.
- **Enter-to-submit in `AskUserQuestion`'s "Other" input.** Pressing Enter inside the Other text field fires the same handler as the Send button, gated on the same `isComplete` predicate as the button's disabled state. Shift / Cmd / Ctrl / Alt + Enter are no-ops.

### Changed

- **`AnsweredAskUserQuestionCard` uses the shared `MessageCard` shell.** Two earlier passes reassembled the same chrome (Card + icon column + KindHeader + timestamp footer + `pb-9` padding) by hand, which is why a configured `iconSize` / `iconBordered` / `headerLabel` didn't take effect and the card sat shorter than every other one. The card now wraps its body in `<MessageCard kindId message headerFallbackLabel>` and reads zero config directly — accent, icon, header label, icon chrome, and footer all flow from the kind's config.
- **`KindEditor` row order: hide-in-compact → header label + accent (paired row) → icon → icon chrome.** The previous order put the header label last and the accent in a tall dropdown next to "Hide in compact mode." Pairing header label and accent in a single grid row matches what the user sees first in scrollback.
- **`AskUserQuestion` chevron now matches `TodoBar` / `SubagentBar` convention.** Expanded → `ChevronDown`, collapsed → `ChevronUp` (was inverted).
- **Answered card visual polish (small iterations).** Removed the `→` column (three-column grid: header · question · answer), dropped the rounded gray pill behind question headers (uppercase + foreground-colored label instead), italicised all answers, deduped Other answers so the typed text appears only once as `You typed: "…"`, dropped `font-medium` on the answer cell, and put the answer in an opaque `bg-background` pill so the card's translucent accent doesn't bleed through long-wrapping answers.

### Fixed

- **`AskUserQuestion` answers no longer show "(no answer recorded)".** Initial implementation expected the structured JSON payload as the tool_result content. The wire format is actually the synthesised sentence above; the parser now anchors on each question's text and recovers the answers verbatim.
- **Empty in-bubble nesting for clean `AskUserQuestion` calls.** The pre-elevation in-bubble renderer was creating card-in-card after the standalone elevation landed. The in-bubble branch + the `'askuserquestion'` entry in `toolsWithWidgets` are gone; mixed-content `AskUserQuestion` calls (assistant text or thinking alongside the tool_use, a rare path) fall through to the generic tool_use display.

### Removed

- **Per-kind palette dropdown.** Replaced by the color picker described above. The 21-name palette stays in the data model for backwards compatibility and the (rarely used) "retint every kind that shares a name" workflow; existing saved configs that reference palette names still resolve through `config.palette`.

## [0.4.25] — 2026-05-11

Subagent tracking refactor. The renderer's `subagentStreams` was rebuilt around an event-sourced pipeline (`messagesToEvents` → `applyEvents` with an intrinsic terminal lock → inferred-closure post-pass) to fix a class of bug where a `Bash` dispatched with `run_in_background:true` would stay on the pulsing "running" indicator forever after the work had actually finished. The root cause was structural: the SDK's `query()` async iterator does not yield the `queue-operation` enqueue or `attachment.queued_command` envelopes that the CLI uses to carry the `<task-notification>` XML for background completion — they only ever landed in the on-disk JSONL. A new main-process JSONL tail (`electron/services/sessions/jsonl-tail.ts`) polls the session file at 100ms and forwards qualifying carriers to the renderer on a separate `claude-output-extra:<tabId>` IPC channel, fed into the same reducer. A safety-net `completed_inferred` status (distinct dashed-ring icon) covers the rare case where neither the live carrier nor a structured `task_notification` SystemMessage arrives but the parent has clearly advanced past its `result`. Bundled with a popover stacking fix (the session/context popover now portals to `document.body` so SubagentBar's expanded rows can't punch through it) and an `AskUserQuestion` Enter-to-submit shortcut.

Installers remain **unsigned**.

### Added

- **Event-sourced subagent state.** New `src/lib/subagentEvents.ts` with `messagesToEvents` (pure SDK→event translation) and `applyEvents` (per-`tool_use_id` reducer with intrinsic terminal lock). The legacy `deriveSubagents` API in `subagentStreams.ts` is preserved as a thin facade so all existing consumers — SubagentBar, `messageKind.ts`'s `result.awaiting_background` classifier, `clearCompleted` / `hasRunningSubagent` predicates — keep working unchanged.
- **Live JSONL tail for background-Bash closure carriers.** `electron/services/sessions/jsonl-tail.ts` reads `<configDir>/projects/<projectKey>/<sessionId>.jsonl` from EOF and forwards `queue-operation` enqueues with `<task-notification>` XML and `attachment.queued_command` carriers on a new `claude-output-extra:<tabId>` IPC channel. Subscribed alongside the main `claude-output:` stream in `useSessionLifecycle.ts` so both paths feed the same reducer. Toggleable via `OMNIFEX_DISABLE_JSONL_TAIL=1` for rollback. 9 new tests in `electron/__tests__/jsonl-tail.test.ts`.
- **`completed_inferred` subagent status.** Distinct from `completed` — rendered as a dashed-ring `CircleDashed` at 60% opacity with a tooltip indicating completion was inferred from the parent's `result` rather than received via a direct closure carrier. Placeholder text in the expanded row reads `"Completed (no progress reported)"` for these rows so the missing-carrier case stays visible without looking like a hang. The inference rule is conservative: only fires when a `type: 'result'` exists after the dispatch *and* is not the most recent message (so genuinely-still-running backgrounds aren't prematurely closed).
- **Enter-to-submit in `AskUserQuestion`'s "Other" input.** Pressing Enter while typing in the Other text field fires the same handler as the Send button, gated on the same `isComplete` predicate. Shift / Cmd / Ctrl / Alt + Enter are no-ops (matching the chat composer's send-vs-newline split). 5 new tests in `AskUserQuestionCard.test.tsx`.

### Changed

- **Popover renders via portal.** `src/components/ui/popover.tsx` now uses `ReactDOM.createPortal(…, document.body)` with `position: fixed` against the trigger's bounding rect, repositioning on scroll/resize. This escapes the `z-40` session-header stacking context that was capping the popover under the global `z-50` SubagentBar wrapper — the session-id copy icon in the context-window popover was previously unreachable when subagent rows were expanded. Fix benefits every popover consumer (`SessionCard`, `AccountCard`, `ModelPicker`, `Topbar`, etc.) transparently.
- **Inferred-closure rule generalised to foreground `Agent` / `Task` dispatches.** The legacy orphan detector only handled `isBackground` rows; foreground dispatches that lost their `tool_result` carrier stayed `running` forever. The new post-pass treats all subagents uniformly. `abandoned` is now reserved for an explicit "we know this didn't finish" case (currently dead, left in the type union for a future watchdog).
- **Typing-bubble bridge no longer routes through `hasRunningSubagent`.** `ClaudeCodeSession.tsx`'s `outstandingWork` predicate dropped the `awaitingBackground` term, so a stuck subagent row can no longer fake a live turn. SubagentBar's per-row spinner remains the scoped "this dispatch is in flight" signal.
- **`AskUserQuestion` chevron direction.** Matches `TodoBar` / `SubagentBar`: expanded → `ChevronDown`, collapsed → `ChevronUp` (was inverted).

### Fixed

- **Subagent rows stuck on "running" after completion.** Diagnosed against live session `5d2c9f24-0302-420c-9d4b-90181e3942f7` where a `Bash` background dispatch (`Run verify.mjs gate in WS-179 worktree`) had its `<task-notification>` carriers persisted to JSONL (line 209 = `queue-operation` enqueue, line 211 = `attachment.queued_command`) but neither envelope reaches the renderer in live mode because they aren't members of the SDK's `SDKMessage` discriminated union. The new live JSONL tail (primary fix) and the inferred-closure safety net together close the gap. Design notes: `docs/superpowers/specs/2026-05-11-subagent-tracking-refactor-design.md`.
- **Session-ID copy icon unclickable.** The context-window popover sat inside the header's `z-40` stacking context, so SubagentBar's expanded rows (in a `z-50` wrapper rooted at the page level) painted on top and intercepted clicks on the session-GUID copy button. The popover portal fix eliminates the stacking-context dependency entirely.
- **Typing-dots spinner staying on after parent `result`.** A stuck-running subagent kept `hasRunningSubagent` truthy, which kept the chat-level typing indicator on even when the SDK turn had ended and the session was idle awaiting user input. Decoupled per the change above.

## [0.4.24] — 2026-05-11

A two-part Agent SDK pass. The first part is structural: the renderer's `ClaudeStreamMessage` type — which had been a loose interface plus a `[key: string]: any` escape hatch — is now anchored on the SDK's own `SDKMessage` discriminated union via intersection with an `OmnifexEnvelope` mixin, with three explicit synthetic variants (`permission_request`, OmniFex's `system+notification`, and `summary` for compaction summaries from JSONL). The escape hatch is gone; the discriminator narrows for real. The second part is the three behavioral fixes that surfaced during the audit that drove this work: terminal turn-stops other than `end_turn` now emit a result card on reload, `interrupt()` failures surface to the chat instead of failing silently, and three SDK-side server-tool block kinds are classified defensively in case Anthropic surfaces them through the CLI in a future release. Bundled SDK bumped to 0.2.139.

Installers remain **unsigned**.

### Added

- **SDK-anchored renderer type union.** `ClaudeStreamMessage` is now `Exclude<SDKMessage, SDKNotificationMessage> & OmnifexEnvelope | PermissionRequestMessage | SystemNotificationMessage | CompactionSummaryMessage`. Anchoring on `SDKMessage` (29 variants) means schema drift in the SDK now shows up as compile errors instead of silently producing `undefined` at runtime — which is how this PR uncovered dead reads on `msg.error` (SDK uses `errors: string[]`) and `msg.cost_usd` (SDK uses `total_cost_usd`). `SDKNotificationMessage` is excluded because the SDK's loop-side notification (`{key,text,priority}`) collides with OmniFex's UI-toast shape on the same `system+notification` discriminator; the SDK shape is never currently emitted to the renderer. The three guards (`isAssistantMessage` / `isUserMessage` / `isResultMessage`) now narrow to the SDK types, and a new `getMessageContent(msg)` helper returns the wrapped `BetaMessage` / `MessageParam` content for assistant/user variants — replacing dozens of inline `if (msg.type === 'assistant' || msg.type === 'user')` narrows in classifiers, filters, and counters. 11 new tests in `src/types/__tests__/claudeStream.test.ts` cover the guards and helper; `claudeStream.ts` is at 100% line coverage.
- **`assistant.serverToolUse` and `tool.result.codeExecution` block kinds.** The Agent SDK doesn't currently surface `server_tool_use`, `bash_code_execution_tool_result`, or `text_editor_code_execution_tool_result` blocks through the CLI, but if Anthropic adds the server-side code-execution tool to the SDK in a future release the renderer would have dropped them into the unknown-tool catch-all. Both kinds are now registered in `messageRenderingConfig` and classified in `classifyBlockKind` with their own configurable Appearance entries. 3 new tests in `src/lib/__tests__/blockKind.test.ts`.

### Changed

- **System-notification body field renamed `message` → `body`.** OmniFex's UI-toast synthetic (`type: 'system' + subtype: 'notification'`) used to carry a `message: string` field, which collided with the wrapped Anthropic `message` on assistant/user variants and forced consumers through `(msg as any).message` casts. Renamed across all 11 emit sites (`electron/services/sessions/hooks.ts`, `runtime.ts`, `queries.ts`, plus renderer-side `useSessionLifecycle.ts`, `useSessionTimeouts.ts`, `ClaudeCodeSession.tsx`), the consumer at `StreamMessage.tsx`, and 5 test assertion sites. The discriminated union now narrows by both the discriminator and the field-set without ambiguity.
- **`backgroundTasks()` available on the SDK `Query`** (via the 0.2.138 → 0.2.139 bump). New SDK method to push an in-flight foreground Bash/subagent task to background mid-execution — equivalent to pressing Ctrl+B in the terminal. Not yet wired up to a UI affordance in OmniFex; the existing `task_*` event stream that drives `SubagentBar` is ready when/if a "Background this" button gets added.
- **`apiProvider` gains `'gateway'`** (SDK 0.2.139, enterprise gateway auth). Pure union widening on `AccountInfo`; no consumer code changes needed.

### Fixed

- **Result card emits on every terminal stop reason.** `synthesizeResultMessages` previously emitted a synthetic "Execution Complete" card only when `stop_reason === 'end_turn'`. On session reload, turns that hit `max_tokens` / `refusal` / `model_context_window_exceeded` / `stop_sequence` silently dropped their closing card — the user saw a cut-off assistant message and then nothing, with no signal the model had stopped. Now classifies all five terminal stops; clean completions (`end_turn`, `stop_sequence`) emit a success result, the other three emit an error result. Mid-turn `tool_use` stops, resumable `pause_turn`, and partial streams (no `stop_reason` at all) still correctly emit nothing. 6 new tests in `synthesizeResults.test.ts`.
- **`interrupt()` failures surface to the chat.** `queries.ts#interrupt` previously caught and `console.error`'d SDK errors silently. Stop is user-facing — a silent failure left the user mashing the Stop button with the stream still running and no UI signal. Now mirrors the `applyPermissions` pattern: log plus a `system.notification.error` on the `claude-output:${tabId}` channel so the chat shows what went wrong. 2 new tests in `sessions-queries.test.ts` cover both the new emit path and the silent-on-success case.
- **Dead `msg.error` / `msg.cost_usd` reads removed.** Two legacy reads on the synthesized result message — `msg.error` (singular; SDK uses `errors: string[]`) and `msg.cost_usd` (SDK uses `total_cost_usd`) — were always `undefined` and only "worked" because the pre-refactor index signature silenced them. Both now read the correct SDK fields; result cards now render error text from `errors.join('\n')` and cost from `total_cost_usd` only.

### Removed

- **`[key: string]: any` escape hatch on `ClaudeStreamMessage`.** Every previously-implicit field is either typed via the SDK variant it belongs to, declared on one of the three synthetic variants (`PermissionRequestMessage` / `SystemNotificationMessage` / `CompactionSummaryMessage`), or — for cross-cutting OmniFex annotations like `receivedAt` / `timestamp` / `synthesized` / `isMeta` — declared on the new `OmnifexEnvelope` mixin.

## [0.4.23] — 2026-05-11

Two chat-pane improvements. First, Cmd/Ctrl+F now opens a floating find-in-chat bar that highlights matches inside the current session and walks them with Enter / Shift+Enter (wraps in both directions). Second, stop-hook output and other hook-feedback events the Agent SDK injects as synthetic user messages are now rendered as a collapsible System Context card instead of looking like the user typed them — which previously caused the model to reply as if the hook output were a real prompt.

Installers remain **unsigned**.

### Added

- **Find in chat.** Cmd/Ctrl+F inside a session opens a floating bar pinned to the top-right of the chat pane. Plain case-insensitive substring match scoped strictly to the rendered transcript — sidebar, headers, and collapsed tool blocks are skipped by construction. Enter advances, Shift+Enter retreats, both wrap around; the active hit auto-scrolls to the viewport's center. Count display shows `active/total`. Esc or the × button closes; closing clears the query. Implemented as `useFindInChat` (TreeWalker → `<mark data-find>` wrapping, debounced re-walks during streaming that preserve the user's reading position) plus a presentational `FindBar` component. 24 new tests (12 hook, 12 component) cover wrap-around, case-insensitive matching, stale-mark unwrapping, skip-attribute scoping, hidden-element filtering, and active-index preservation across re-walks. Design: `docs/superpowers/specs/2026-05-11-find-in-chat-design.md`.

### Fixed

- **Hook-feedback rendering.** The Agent SDK delivers stop-hook output (and `PreToolUse` / `PostToolUse` / `UserPromptSubmit` / `SubagentStop` / `Notification` / `SessionStart` feedback) as synthetic user-role text messages prefixed with `<Event> hook feedback:` or `SessionStart hook additional context:`. The renderer caught the `<system-reminder>` and skill-load shapes but not the bare hook-feedback prefix, so those messages fell through to the `user.prompt` card and looked like the user said them — and the model replied as if asked a question. New shared `isSystemContextText` helper centralizes the three patterns; `classifyStandaloneKind` now returns `user.systemContext` when every text block in a user-role message classifies as system context (mixed user-typed + appended-reminder messages still fall through to per-block rendering); `StreamMessage.tsx`'s inline detector uses the helper so the bare prefix shape also routes to `SystemContextWidget`. Adds 6 whole-message classification tests covering every hook event plus a negative case guarding mid-sentence false positives.

## [0.4.22] — 2026-05-10

A small UX fix for the inline `AskUserQuestion` card. When the agent sends 3-4 questions with previews the card can occupy ~60vh, hiding the chat content the user wants to consult before answering. A new chevron in the card header collapses it to a single header row so the chat above is visible again; click the chevron to re-expand and submit. Submit stays gated on expansion so you can't fire off answers you can no longer see.

Installers remain **unsigned**.

### Added

- **Collapsible `AskUserQuestion` card.** New chevron toggle in the header (`ChevronUp` / `ChevronDown`, with `aria-label` + `aria-expanded`) drops the scroll region and the Send/Cancel footer, leaving only the header row inline in the chat. Default is expanded — a fresh question always opens visible. State is component-local, so a new request always starts open. 3 new component tests in `AskUserQuestionCard.test.tsx`.

## [0.4.21] — 2026-05-10

A multi-area UX pass on the Projects and Sessions tables, plus a few supporting cleanups that came up while shipping it. Row-wide click is gone on both tables — you now launch a project or session via the explicit name/date link or the right-side launch icon, never by clicking anywhere in the row. New per-row Trash icons for permanent project / session deletion. Account badges adapt to light theme so bright hues stay readable. Thinking-config picker collapses to two states (Adaptive / Off) since "Budget" was a UI lie that produced identical model behavior. One stale-state bug fix for "Start Session warps me back to the session I just backed out of."

Installers remain **unsigned**.

### Added

- **Project-row launch + delete affordances.** Project name renders as a link-styled `<button>` with a trailing `ExternalLink` glyph; both fire `onProjectClick`. New right-most actions column with the launch icon and a Trash icon (shadcn confirm dialog with project path, account name, and session count).
- **`claude:deleteProject` IPC.** Permanently removes `<configDir>/projects/<projectId>` for the row's account. Hard `projectId` validation (rejects `/`, `\`, `..`, empty, `.`, leading-dot), idempotent `rmSync`, resolves `config_dir` strictly via `account_id` so deletion can't bleed into a sibling account whose path rule happens to match. Optimistic removal in the renderer with rollback on error. 5 new service tests + 7 new ProjectList click-semantics tests.
- **Session-row launch + delete affordances** (parallel treatment). Date cell becomes a launch `<button>` with the same trailing `ExternalLink` glyph. Right-side actions cluster consolidates launch + summary refresh + trash into one column (replacing two prior single-icon header cells). 4 new SessionList click-semantics tests covering Date launches, launch icon launches, dispatches the existing `claude-session-selected` CustomEvent, and the dead-cell contract.
- **Tab title and icon when drilled into a project's sessions.** The projects tab title becomes `<ProjectName>: Sessions` and the icon flips from Folder → List. Cleared on Back, on opening a session, on starting a new chat. New pure `getTabIcon(tab)` resolver in `TabManager.tsx` (extracted for direct unit testing) plus a `tab.icon` override path on the existing `Tab.icon?: string` field.
- **Account-filter dropdown badges.** Each option in the Projects-page Account filter renders as the resolved `AccountBadge` (color + icon + name), in both the dropdown items and the closed trigger. `'All'` gets a new gray `AllAccountsBadge` with a lucide `Infinity` glyph. `'(unassigned)'` reads as muted "No account" text.
- **`AccountBadge` `size="sm"` variant.** 12px text (`text-xs`) and a 15px icon, sized to match shadcn's text-xs container chrome (select dropdowns / triggers / etc.). The default `xs` (11px text + 14px icon) is unchanged for every other call site. 3 new size-variant tests.
- **Theme-aware `AccountBadge` colors.** Colored badges now adapt to the active theme via OKLCH `color-mix`. The gray (dark) theme keeps the original transparent-mix look; the light theme mixes the surface toward white and the foreground toward black so bright hues (yellow, cyan, rose) keep contrast on a near-white background. Same treatment on the compact (icon-only) chip variant. 3 new theme-aware tests.
- **`src/lib/thinkingConfig.ts`.** Canonical `type ThinkingConfig = 'adaptive' | 'disabled'` plus `normalizeThinkingConfig(value: unknown)` coercer. Used at every persisted-data read boundary. 4 new unit tests.

### Changed

- **Row hover affordance.** Both tables keep `hover:bg-accent/40` for visual scan-tracking but drop `cursor-pointer` and the row-level `onClick` — hover is presentational, not an affordance. Click targets are now exclusively the name/date link, the launch icon, and the trash icon.
- **`ThinkingConfig` collapses to two states.** `'adaptive' | 'budget' | 'disabled'` → `'adaptive' | 'disabled'`. The SDK's `setMaxThinkingTokens` already collapsed every non-zero value to adaptive on Opus 4.6+, so "Budget" was persisting a label that produced identical model behavior. Picker shows two rows: Adaptive and Off. Type tightens across `ControlBar`, `TabContext`, `src/lib/api`, and `electron/services/accounts`.
- **Stored `'budget'` values silently migrate.** `AccountsService.rowToAccount` runs a new `normalizeSessionDefaults()` over the JSON column on read; legacy `'budget'` flips to `'adaptive'`, truly unknown values get stripped. Same coercion at every renderer read point (`TabContent` form seed, `ClaudeCodeSession` state seed and account-defaults apply). No DB migration needed — coercion happens at every read boundary.
- **`queries.setThinking` simplified.** Drops the `enabled` (fixed-budget) branch — any caller still passing it lands on adaptive instead of falling through. Two branches now: `disabled` → `setMaxThinkingTokens(0)`, anything else → `setMaxThinkingTokens(null)`.
- **Sessions table chrome.** Outer wrapper restructured into a rounded `overflow-hidden` clipper + an inner scroll container so the sticky `<thead>`'s tinted background no longer bleeds past the rounded corners at the top. Sticky `<thead>` switches from `bg-muted/60 + backdrop-blur` to a fully opaque `bg-muted` — `backdrop-filter` opens its own stacking context with looser clipping that escaped the outer `overflow-hidden`, and the 60% alpha let scrolled rows paint through the header as ghosted text. Solid bg fixes both at once.
- **Account-filter trigger left padding.** The closed trigger had shadcn's default `px-3` (12px) eating the space before the badge; tightened to `pl-1` (4px) so the badge sits closer to the left border without crowding it.
- **CHANGELOG-only:** the `commit` skill in `.claude/skills/commit.md` and the `omnifex-release` runbook are unchanged in this release.

### Fixed

- **"Start Session warps me back to the previous session" (stale per-tab store).** `claudeSessionStore` keeps per-tab state (`messages`, `claudeSessionId`, `extractedSessionInfo`, `inflightAssistant`, …) keyed by `tabId`. On chat unmount the slice survived, so the next `ClaudeCodeSession` to mount on the same tab read the leftover state — `effectiveSession` (line 444) synthesized the previous session from `extractedSessionInfo` and the user landed back in the session they just backed out of, even though the SDK side had spawned a fresh subprocess. `handleStartNewSession` and `openSessionInTab` now call `useClaudeSessionStore.getState().resetTab(tab.id)` before flipping the tab type, guaranteeing the new mount starts blank.
- **Light-mode `AccountBadge` invisibility for bright hues.** A yellow / cyan / rose account on the light theme rendered as a near-white wash with bright-color text — no contrast for either text or border. Theme-aware `color-mix` (above) makes every hue land on a readable side of the contrast ratio in both themes.

### Removed

- **`'budget'` thinking-config option.** No model behavior change — the SDK already collapsed it to adaptive. UI label removed; persisted values coerced on read.
- **`THINKING_CONFIGS` Budget entry** (`{ id: 'budget', name: 'Budget', … }`).
- **The `enabled` branch in `queries.setThinking`.** Any caller still passing the `enabled` shape from the broader SDK type lands on adaptive.
- **`backdrop-blur` + `supports-[backdrop-filter]:bg-muted/60` from the Sessions table sticky header.** Replaced by the simpler opaque `bg-muted` (see Changed).

## [0.4.20] — 2026-05-09

A small typography polish on top of v0.4.19. The chat **Header** and **Content** weight pickers were limited to four choices (Normal, Medium, Semibold, Bold) — extended to the full nine standard CSS weights so the bundled variable typefaces (Inter, Geist, DM Sans, JetBrains Mono, iA Writer Quattro/Duospace, etc.) can be used at the weights they actually ship.

Installers remain **unsigned**.

### Added

- **Six new weight options on the chat Header / Content pickers:** Thin (100), Extra light (200), Light (300), Extra bold (800), Black (900). The dropdown is now ordered light → heavy: Thin → Extra light → Light → Normal → Medium → Semibold → Bold → Extra bold → Black. Each value maps to its standard Tailwind class (`font-thin` … `font-black`).

### Notes

- Not every bundled typeface ships every weight. IBM Plex Serif/Mono are 400-only; Plus Jakarta Sans and Oxanium start at 200; IBM Plex Sans tops out at 700. The browser falls back to the closest available weight on a miss, so all nine options remain selectable in the picker without surprises. The Inter, Geist, Geist Mono, DM Sans, JetBrains Mono, iA Writer Quattro, and iA Writer Duospace bundles cover the full 100–900 range.
- Saved `MessageRenderingConfig` records using the previous four weight values keep working unchanged — `WEIGHT_VALUES` was extended additively.

## [0.4.19] — 2026-05-09

A point release that closes the obvious gap left by 0.4.18's typography overhaul: the chat **Content** typeface picker only affected user-prompt bodies, not assistant markdown — so picking a distinctive Content typeface and seeing the assistant text stay on the App font read like the App font was overriding the chat setting.

Installers remain **unsigned**.

### Fixed

- **Chat Content typeface now applies to assistant markdown.** The `typography.content.typeface` selection is mirrored to a new `--chat-content-font` CSS variable on `:root` by `MessageRenderingProvider`, and `.prose` reads it via `font-family: var(--chat-content-font, inherit)`. Every prose surface in the chat picks it up: assistant text blocks, thinking content, fenced markdown blocks (`MarkdownBlock`), in-flight streaming bubble, subagent return marker, web-search result rendering. Previously these inherited `body`'s `--font-sans` (the App font) because no inline `fontFamily` was set on the `.prose` wrappers. Single CSS rule, single variable — no per-call-site plumbing. The Typography card's Content description was updated to reflect the new scope.

## [0.4.18] — 2026-05-09

Three things land together: an SDK parity bump, a typography overhaul that introduces a curated 13-typeface bundle plus a global App-font picker plus per-element typeface pickers on the chat surface (replacing the old abstract sans|serif|mono toggle), and a fix for a long-standing tab-spinner regression where the per-tab busy indicator cleared mid-turn the moment streaming text started, even though the turn was still wide open. The Settings → Appearance Typography card is reorganized into a 3-column layout (Header / Content / Card icon) — same controls, far less wasted vertical space.

Installers remain **unsigned**.

### Added

- **App-font picker** in Settings → General, just below the Theme selector. Single dropdown driving `--font-sans` globally for the whole UI (sidebar, settings, project list, dialogs). Six choices: Inter (default), Geist, Plus Jakarta Sans, DM Sans, IBM Plex Sans, Oxanium. Persists immediately via `app_font` setting; mirrors `ThemeContext`'s shape with a new `AppFontProvider`.
- **Per-element typeface pickers in the Typography card.** Header column and Content column each get a Font dropdown grouped by family tag (Sans / Display / Serif / Humanist / Mono). Each `<SelectItem>` previews its typeface inline. 13 bundled typefaces total: the 6 sans-tagged App fonts plus Source Serif 4, IBM Plex Serif, iA Writer Quattro, IBM Plex Mono, JetBrains Mono, Geist Mono, iA Writer Duospace.
- **Typeface catalog module** (`src/lib/typefaceCatalog.ts`). Single source of truth for typeface metadata (id, label, CSS family string, family tag). Drives both pickers and the schema migration.
- **`--app-font-stack` CSS variable.** `--font-sans` now reads from this var first with the existing Inter stack as fallback. `AppFontProvider` sets it on `:root` based on the persisted choice. First-paint behavior unchanged (Inter still wins until the provider mounts).

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.2.137 → 0.2.138.** Parity with Claude Code v2.1.138 (internal fixes only per upstream release notes). `@anthropic-ai/sdk` (`^0.81.0`), `@modelcontextprotocol/sdk` (`^1.29.0`), and `zod` (`^4.0.0` peer) constraints unchanged.
- **`MessageRenderingConfig.typography.{header,content}.family` replaced with `.typeface`.** The abstract `'sans' | 'serif' | 'mono'` enum is gone; each element picks a concrete typeface from the catalog. Parser migrates legacy records: `sans → inter`, `serif → source-serif`, `mono → jetbrains-mono`. Unknown typeface IDs fall back to `inter`. Migration is one-way; downgrading to a pre-0.4.18 build resets typography family to default.
- **Typography card layout rewritten** from a vertically stacked StyleRow pattern to a 3-column grid (Header / Content / Card icon). On narrow widths the columns collapse to a single column. The "Background opacity" slider label is shortened to "Bg opacity" to fit the narrower column.
- **Settings page header reclaimed.** The "Settings / Configure Claude Code preferences" h1 + caption block above the tab strip was pure decoration — the Settings tab in the app chrome already labels the page. Removed entirely; the conditional "Save Settings" button (rendered when there are pending changes) now sits at the right edge of the tab strip row, sized down and relabeled "Save". Reclaims ~100px of vertical real estate at the top of every Settings tab.
- **`<Select>` group labels restyled** as proper section headers — smaller (`text-xs`), uppercase tracking-wider, muted-foreground, with a tinted `bg-muted/40` strip extending edge-to-edge of the dropdown. Previously they shared the items' size + weight and visually blended into the list, especially in the font picker where each item is rendered in its own typeface. Only consumer today is the typeface picker, but the change is in the shared shadcn primitive so future grouped Selects get the same treatment.
- **Inter font now ships with its OFL license** (`src/assets/fonts/inter/LICENSE.txt`) — bringing the long-bundled typeface into compliance with the new one-LICENSE-per-typeface convention this release establishes.

### Fixed

- **Tab busy indicator stays on through partial-message turns.** The 0.4.17 partial-messages work introduced a regression where `setInflightAssistantText` flipped `isLoading: false` on the first text-delta flush — intended to let the streaming bubble visually replace the in-chat typing-dots spinner. But the in-chat spinner is already independently suppressed via `hasInflightAssistant`, so the side-effect on `isLoading` was redundant for its stated purpose; meanwhile `isLoading` is what drives the per-tab busy indicator (`mainTurnInFlight` in `usePublishTabStatus`). Tab spinners cleared the instant streaming started, even though the turn was wide open (more text, tool calls, results all still pending). After the first text segment landed in `messages[]` and the bubble unmounted, `isLoading` stayed false for the rest of the turn — sessions mid-tool-call showed no spinner, no typing dots, no bubble: looked dead. Removed the `isLoading: false` side effect; updated the existing store test that was encoding the buggy behavior; added a test that locks in `isLoading` is also preserved when already false.
- **Claude Code hook feedback no longer renders as user prompts.** Stop / PreToolUse / PostToolUse / UserPromptSubmit / SubagentStop / Notification / SessionStart / SessionEnd hooks emit feedback that Claude Code surfaces back to the model as a plain user text block prefixed with `<Event> hook feedback:` (or `additional context:` for SessionStart) — no `<system-reminder>` wrapper. The block-kind classifier only recognized `<system-reminder>` and the skill base-dir marker, so hook feedback fell through and rendered as a "You" card with a `user` chip. With OmniFex's own unfinished-todos Stop hook firing on every session-end attempt, this was particularly noisy. Now classifies as `user.systemContext` (same kind as skill / CLAUDE.md / system-reminder injections) via an anchored regex that won't false-positive on user-typed messages mentioning the same phrases mid-line.

### Removed

- **`FontFamily` type and `FAMILY_VALUES` constant** from `messageRenderingConfig.ts`. The abstract sans/serif/mono enum is no longer part of the public surface.
- **`font-sans` / `font-serif` / `font-mono` Tailwind class emission** from `typographyClassNames()`. Family is now applied via inline `style={{ fontFamily }}` from the catalog. The new `typographyFontFamily()` helper produces the value.

## [0.4.17] — 2026-05-09

Token-level streaming for assistant messages. Until now, when Claude took eight seconds to reply you stared at a typing-dots spinner. The Claude Agent SDK has supported `includePartialMessages: true` for a while — emitting `stream_event` deltas as tokens come off the model — but OmniFex wasn't using it. The renderer's reducer treated `messages[]` as an append-only list of complete SDK messages with no concept of an in-flight assistant. This release adds that: a per-tab text-buffer in a sidecar coalescer module, RAF-bounded flushes into a new `inflightAssistant` slot on the Zustand store, and a small `<InflightAssistantBubble />` that renders the buffered text directly. Bubble appears on the first delta, grows as deltas land, and unmounts cleanly when the canonical assistant message takes over.

Also in this release: a copy-button consolidation across all message cards (always at the top-right of the outer card, never pushed below a header), and the SDK bumped to 0.2.137.

Installers remain **unsigned**.

### Added

- **Streaming assistant text via `includePartialMessages: true`.** Flag set unconditionally in `electron/services/sessions/factory.ts`. The IPC subscriber in `ClaudeCodeSession.tsx` branches on `stream_event` ahead of the stream reducer, filters to `text_delta` content-block deltas from the parent agent (subagent partials are dropped — out of scope for v1), and routes the deltas through a new `src/lib/inflightCoalescer.ts` module. The coalescer accumulates per-tab text in a module-level `Map` and flushes once per `requestAnimationFrame` to a new `setInflightAssistantText` action on `claudeSessionStore`. The action also patches `isLoading: false` on the first flush, so the typing spinner naturally clears as the streaming bubble takes its place. The `<InflightAssistantBubble />` reads the slot via a narrow store selector and renders `inflight.text` through `ReactMarkdown` with the project's existing markdown component dispatcher. Reconciliation: the IPC subscriber clears the inflight slot on assistant append (matching the reducer's `'append'` decision), on system/notification messages with a notification_type matching `/error/i` (catches `error`, `rate_limit_error`, `auth_error`, etc.), and on tab unmount. The bubble is wrapped in `<AnimatePresence>` so the unmount is a brief opacity fade-out instead of a hard snap. **No new IPC channels** — `runtime.ts` already forwarded stream events on `claude-output:${tabId}` and `classifyRuntimeEvent` already returned a `streamEvent` kind from a prior cleanup pass; this release wires the renderer side that was deferred at that time.
- **`stream_event` defensive skip in the stream reducer.** `reduceSessionStreamMessage` now early-returns `{ append: 'skip', effects: [], metrics: EMPTY_METRICS_DELTA, costDelta: 0 }` when it sees `type: 'stream_event'`. The IPC subscriber's branch (above) intercepts these messages before the reducer runs, so this is a defensive safety net — if a future code path bypasses the IPC branch, stream events still won't land in `messages[]` as garbage entries.
- **Card-level copy button on assistant and result message cards.** Single Copy button, anchored top-right of the outer `Card`, hover-revealed via `group/card`. Copies the entire message via `extractCopyText` (text + tool_use args + tool_result body, joined by newlines).

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.2.133 → 0.2.137.** Parity bump to Claude Code v2.1.137. `resolveSettings()` (alpha) was added in 0.2.136 — useful for inspecting effective merged settings without spawning the CLI. The `TodoWrite` tool was marked deprecated in 0.2.136 in favor of forthcoming `TaskCreate` / `TaskGet` / `TaskUpdate` / `TaskList` tools, but the 0.2.137 type defs don't yet enumerate the new tool names — the model still emits `TodoWrite` and OmniFex's existing TodoBar / TodoWidget routing remains correct. Migration tracked as future work.
- **`zod` 4.3.6 → 4.4.3.** Peer dependency of the SDK; well within the SDK's `^4.0.0` range.
- **Copy buttons consolidated.** Per-block copy buttons on assistant cards (one per text/thinking/tool widget, anchored to the top of each block's wrapper) were inconsistent — when a `KindHeader` rendered above them they appeared "pushed down" below the header rather than at the top-right of the card. Result and Error cards had no copy button at all. The outer Card now owns one Copy button at top-right; per-block copy and the `relative group/card` per-block wrappers were removed.

### Removed

- **`extractToolCopyText` helper.** Per-block copy was the only caller; deleted along with the per-block buttons.

## [0.4.16] — 2026-05-08

The Projects list's "Last activity" column was lying. It was sorting by the newest file mtime found by recursively walking each project's working tree (depth ≤ 8, ≤5000 stats per project, hardcoded exclude list) — which meant any `git pull`, formatter run, or editor save bumped a project ahead of one where you'd actually had a Claude conversation an hour ago. Worse, projects whose on-disk folder was deleted sank to the bottom even when they had real recent session history. The column now sorts by the newest Claude session JSONL mtime directly.

Installers remain **unsigned**.

### Changed

- **"Last activity" sorts by Claude session activity, not filesystem walk.** `ProjectList`'s comparator and cell render now read `most_recent_session` (newest `*.jsonl` mtime in the Claude config dir) instead of the synthesized `last_activity_at`. Editing or building files in the working tree no longer reorders the list; a project whose on-disk folder was moved or deleted now correctly surfaces its last real Claude session. The column tooltip was rewritten to match. Tradeoff: a project that exists in the Claude config but has no session JSONLs yet renders an em-dash and sorts last (was: showed the working-tree mtime).

### Removed

- **`findMostRecentMtime` and the `last_activity_at` field.** The recursive project-tree walker, its exclude set (`node_modules`, `.git`, `dist`, `build`, `target`, `.next`, `.vite`, `.venv`, `__pycache__`, etc.), and its depth/stat-budget caps are gone. `Project.last_activity_at` was dropped from both the renderer and main-process types. Net deletion of ~140 lines and one filesystem walk per project per `listProjects()` call.

## [0.4.15] — 2026-05-08

Two threads this release. The session-list panel got a layout overhaul: summaries are collapsible again, the table is bounded to the viewport with a sticky header, and pagination is gone — every session for a project lives in one scrollable list. Separately, the Claude Agent SDK bumped to `0.2.133`, which deprecated the `unstable_v2_*` symbols; the one consumer (`summary-query`) migrated off them.

Installers remain **unsigned**.

### Changed

- **Session-list table is now bounded + scrollable.** The project view's outer container switched from page-level scroll (`h-full overflow-y-auto`) to a flex column. Header, new-session form, and branch-colors row stay at natural height; the SessionList region claims the rest with `flex-1 min-h-0`. Inside SessionList the table wrapper is `overflow-y-auto` and `<thead>` is `sticky top-0` with an opaque background, so column labels stay visible while rows scroll under them. Long lists no longer push the page off-screen.
- **Expandable session summaries restored.** Each row defaults to collapsed (only the headline shows); a chevron toggles the bullets/paragraph. Per-row state lives in a `Set<string>` so rows expand independently. Restores the affordance removed in v0.4.8 — practical now that the table is bounded.
- **Pagination removed.** The 12-per-page Previous/Next/page-N control is gone — the bounded scroll container makes it redundant. `sessions.map(...)` renders every row; the user scrolls to find what they want.
- **Claude Agent SDK 0.2.132 → 0.2.133.** Upstream marked `unstable_v2_createSession`, `unstable_v2_prompt`, and `unstable_v2_resumeSession` `@deprecated` ("will be removed in a future release"). `query()` is the official replacement. The summary path was the only consumer of `unstable_v2_prompt`; it now uses a small `runQueryOnce(queryFn, message, options)` helper that iterates the streaming `Query` to its first `result` message and closes the handle on every exit path. No behavior change — same scratch-cwd, same permission lockdown, same projects-dir cleanup.

## [0.4.14] — 2026-05-07

Small polish on the native macOS notifications that fire for permission-channel prompts. Previously every prompt read "Task Complete — Permission requested: <Tool>", which was misleading on its face and especially wrong for the SDK's `AskUserQuestion` tool (the agent is asking *the user* something, not requesting a tool). The kind label now lives in the subtitle and the body carries a real summary of the request.

Installers remain **unsigned**.

### Changed

- **Permission-prompt notifications.** Subtitle is now `Permission Request:` for tool prompts and `Answer Needed:` for `AskUserQuestion`, replacing the default `Task Complete` / `Task Failed`. Body shows the SDK-provided title/displayName when available, otherwise a tool-aware summary (`$ <command>` for Bash, `<Tool> <file_path>` for Read/Write/Edit/MultiEdit/NotebookEdit, `WebFetch <url>`, `<Tool> <pattern>` for Glob/Grep). `AskUserQuestion` shows the first question text. All bodies trim to 140 chars. Plumbed via a new optional 5th `options` argument on `NotificationsService.show` and `NotificationHooks.showNotification` carrying `{ subtitle }`; non-permission notifications keep the existing default subtitle behavior.

## [0.4.13] — 2026-05-07

Reliability pass on the `/usage` runner driven by Claude Code 2.1.132's TUI changes — the fetch was timing out, missing the Sonnet bar, and showing dropped characters in the popover ("Longer sessi ns are more expensive…"). The runner now sidesteps Claude's first-launch safety dialog by pre-trusting a per-account scratch folder, recognizes both old and new welcome-screen wordings, tolerates cursor-redraw corruption of the Sonnet header, waits patiently for late-rendering blocks, and post-processes the captured text against the buffer's own vocabulary to recover dropped characters. The popover also gains the three ranked tables Claude shows under "What's contributing" (Skills, Subagents, Plugins), Settings drops three dead fields plus the per-account picker, and the Log tab's prune controls collapse into a single count + period dropdown.

Installers remain **unsigned**.

### Fixed

- **`/usage` no longer times out on Claude Code 2.1.132's first-launch safety dialog.** A new helper at `electron/services/usage-runner/scratch-cwd.ts` creates a per-account empty scratch directory under `<userData>/usage-cwd/<accountKey>/` and writes `projects[<absPath>].hasTrustDialogAccepted: true` into `<configDir>/.claude.json` (atomic temp + rename, idempotent). The runner spawns the Claude CLI in that folder instead of the user's home directory, so the safety dialog never fires.
- **Welcome-screen detection covers Claude Code 2.1.132's new footer.** Replaced the single `READY_MARKER = 'for shortcuts'` with a multi-marker check that matches either `for shortcuts` (pre-2.1.132) or `shift+tab to cycle` (2.1.132+). When Claude reworords the footer again, the failure mode is loud: a `warn` log with the full captured raw buffer.
- **Sonnet bar surfaces despite cursor-redraw corruption of its header.** The `week_sonnet` header regex was loosened from the strict literal `Current week (Sonnet only)` to `Current week (\s*Son[^)]*\)`, which matches both the clean form and observed corruptions like `Current week (Son et nly)` while still excluding `(all models)`.
- **Patient parsing for late-arriving blocks.** New `incompleteParseGraceMs` (default 3000ms) extends the wait when the buffer goes quiet but the parse hasn't yet hit all three windows — Claude sometimes async-renders the Sonnet block over a "Refreshing…" placeholder after the rest has stilled. Falls back to snapshotting whatever has arrived if the grace expires.
- **Vocabulary-driven character-corruption repair.** New `electron/services/usage-runner/repair.ts` recovers single-character corruption introduced by Claude's cursor-positioning redraws (`sessions` → `sessi ns`, `Approximate` → `App oximate`, `Sonnet only` → `Son et nly`, `Resets 7am` → `Rese s 7 m`). For each adjacent token pair `<A> <B>` separated by a single space on the same line, splices in any vocabulary word matching `A + ?c + B` of length `len(A) + 1 + len(B)`. Conservative guardrails: never merges if both fragments stand alone elsewhere in the buffer, never crosses newlines, length-gated, applied iteratively until quiescent.

### Added

- **Skills / Subagents / Plugins ranked tables in the `/usage` popover.** Claude shows three "% of usage" tables under "What's contributing" — these were previously dropped on the floor. The parser now extracts them as `{ rows: { name, pct_used }[], more_count }` and the popover renders them as inline percent-bar lists matching the existing limits-window visual language. Includes the trailing `… N more` marker when Claude truncates.
- **Comprehensive structured logging on the `/usage` runner.** Every phase emits a structured `app_logs` entry — `run start`, `welcome ready`, `trust dialog observed despite pre-trust` (defensive), `/usage sent`, `parse incomplete — extending wait for late chunk`, `usage capture (pre-parse)` with the full raw buffer, `repaired corrupted words from buffer vocabulary`, `parse ok`, `parse failed`, and the timeout path now logs the captured raw too. Visible in Settings → Log filtered by `usage-runner`.
- **Log-tab prune dropdown for arbitrary "older than N <unit>" cutoffs.** The single Count (1–24) + Period (hours / days / weeks / months) + 🗑 Clear control replaces the previous "Older than 1 week / 1 month" buttons. Backend `parseOlderThan` already accepted `Nh / Nd / Nw / Nm`, so this is a renderer-only change.

### Removed

- **General-tab Claude-settings toggles + the per-account picker that scoped them.** `includeCoAuthoredBy` (deprecated upstream in favor of `attribution`), `verbose` (undocumented and unused — OmniFex's actual rendering preference is the Chats tab's `defaultViewMode`), and `cleanupPeriodDays` (load-bearing but rarely tuned; 30-day default is sane) are gone. With nothing in `Settings.tsx` consuming the per-account `getClaudeSettings`/`saveClaudeSettings` flow anymore, the "Editing Claude settings.json for…" picker was retired too. `RateLimitsSettings`'s dead `settings`/`updateSetting` props were removed; `SettingsPanelProps` shrunk to just `setToast`.

## [0.4.12] — 2026-05-07

UX cleanup pass on background-tab signals. The biggest fix is for sessions that ended up stuck on a "Crafting…" spinner with an amber **Awaiting Background Work** card after the parent's success result — when the bg dispatch's completion arrived as XML on a `queue-operation` enqueue (or an `attachment.queued_command`) instead of as a structured `task_notification` SystemMessage, the reducer ignored it and the subagent stayed `running` forever. The reducer now reads both envelopes and routes them through the same close path. The Sessions popover also gained finer-grained labels for tabs paused on the user, and `AskUserQuestion` no longer overlays the chat as a modal Dialog.

Installers remain **unsigned**.

### Fixed

- **Stuck "Crafting…" spinner / amber "Awaiting Background Work" card after a successful turn.** `deriveSubagents` in `src/lib/subagentStreams.ts` now parses `<task-notification>…</task-notification>` payloads carried by `queue-operation` enqueues and `attachment.queued_command` envelopes, pulls the embedded `<tool-use-id>` / `<status>` / `<summary>`, and routes through the same close path as the structured `task_notification` SystemMessage. Closes the zombie-running-subagent case that kept the spinner pinned, the amber card showing instead of the green success card, and the SubagentBar entries stuck on "Waiting for first progress event…". Only acts on tool_use_ids it has already seen so notifications never fabricate orphan subagents.
- **`AskUserQuestion` no longer overlays the chat as a modal Dialog.** The card now renders inline at the bottom of the chat alongside `PermissionCard`, using the same per-kind translucent container, so the surrounding agent context stays visible and the originating tab naturally surfaces the question without any focus tricks.

### Added

- **Tab-status popover surfaces "Permission Request" / "Question Waiting".** Background tabs paused on a permission grant or an `AskUserQuestion` prompt now show an indigo badge with the specific label instead of the generic "Busy" badge, so it's obvious at a glance which tab needs you. Driven by a new `waitingFor` field on `TabStatusSummary` derived from the session's pending permission via a small pure helper.

## [0.4.11] — 2026-05-06

Hot-fix on top of v0.4.10. Manual summary generation in the dev/Electron app failed with `[ENOTDIR] spawn ENOTDIR` because the V2 SDK summary path didn't set `pathToClaudeCodeExecutable` explicitly and the SDK's auto-resolver doesn't work reliably from Electron's bundled main process. The summary path now uses the same binary probe the interactive sessions path has always used.

Installers remain **unsigned**.

### Fixed

- **Manual summary generation no longer fails with `[ENOTDIR] spawn ENOTDIR`.** The V2 `unstable_v2_prompt` runner now sets `pathToClaudeCodeExecutable` explicitly via `findSystemClaudeBinary()` (system installs → SDK-bundled fallback), matching the interactive V1 sessions path. If no binary can be resolved at all, the runner throws a descriptive error instead of letting the renderer see an opaque spawn failure. Lines up with Wave 6 audit item 6.3 ("Claude binary resolution is fragmented across subsystems") — a follow-up is still queued to route every probe site through `claude-binary.ts::findBestBinary`.

## [0.4.10] — 2026-05-06

Bug-fix release. The back-button on a session was generating a summary even when "Generate summaries automatically when leaving a session" was disabled — the lifecycle close hook gated correctly but the back-button path bypassed it. Now both leave-the-session entry points respect the same toggle.

Installers remain **unsigned**.

### Fixed

- **Back-button no longer auto-generates a summary when auto-on-close is off.** The "Back to project" button in `ClaudeCodeSession` now goes through the same `enabled && autoOnClose` gate as the lifecycle close hook in the main process, so flipping "Generate summaries automatically when leaving a session" off actually stops it. The manual refresh button on session rows is still ungated by design — that path is an explicit user action.

## [0.4.9] — 2026-05-06

Session-summary overhaul. The Settings → Sessions tab is now **Session Summaries**, with a master enable switch, instant-save edits to the prompt template, and a separate auto-on-close toggle. Per-row spinners now animate for background generations triggered by closing or backing out of a session. Default summary prompt rewritten to ask for higher-level themes instead of CV-style bullets.

Installers remain **unsigned**.

### Added

- **Master "Enable session summaries" switch** in Settings → Session Summaries. When off, rows fall back to first-message previews and the per-row refresh icon is hidden.
- **Live spinner for auto-on-close generations.** When you back out of a session, the matching row on the project page now spins its refresh icon for the duration of the model call (success or failure clears it). Survives the back-button race by seeding state from a mount-time query against the in-flight set.
- **Auto-save** for the summary-prompt textarea (debounced) — Save and Cancel buttons removed.
- New unit-test coverage: dedicated panel-level tests for `SummaryPromptSettings`, plus tests for the V2 SDK summary-query runner, the generation-state event boundary, and the spinner-mount-seed race fix.

### Changed

- **Summary prompt default** rewritten — asks for a higher-level headline + 2–3 bullets capturing themes (general area, broader goals, problem being solved) instead of CV-style outcome bullets. Existing installs keep whatever prompt they have; click Reset to default in the panel to pick up the new wording.
- **Switched to V2 SDK `unstable_v2_prompt`** for one-shot summarization. Each call runs in a single stable scratch cwd (`os.tmpdir()/omnifex-summary-scratch`) and the resulting `<configDir>/projects/<scratch>/` directory is swept after the call — stops piling up one throwaway folder per summary in the user's session list.
- **Auto-on-close gating split.** "Generate summaries automatically when leaving a session" only gates the close lifecycle now; the manual refresh button stays available regardless. The master "enabled" switch gates UI visibility everywhere.
- **Session summary on each row** always shows headline + bullets together — expand/collapse chevron removed.
- **Settings tab** renamed from "Sessions" to "Session Summaries".
- **Claude Agent SDK** `@anthropic-ai/claude-agent-sdk` 0.2.131 → 0.2.132.

### Removed

- **Per-account "Generate Summaries" toggle** in Account Settings. The master toggle in Session Summaries replaces it. Per-account model picker stays. The SQLite column is kept harmlessly for back-compat but no longer read.
- **Save / Cancel buttons** on the summary-prompt panel — auto-save handles persistence.

## [0.4.8] — 2026-05-06

Dependency bump only — keeps OmniFex on the latest Claude Agent SDK.

Installers remain **unsigned**.

### Changed

- **Claude Agent SDK** `@anthropic-ai/claude-agent-sdk` 0.2.129 → 0.2.131.

## [0.4.7] — 2026-05-06

Per-session AI summaries on the project tab — opt-in per account, generated by the model of your choice when each session's tab closes. Plus a per-row delete action, a slimmer Settings dialog, a redesigned account-edit dialog, and a project-list sort flip to surface what you've actually been working on most recently.

Installers remain **unsigned**.

### Added

- **Per-session AI summaries** on the project tab. Each session row shows a one-line headline (with a chevron-expandable body) generated by the model you select. A `↻` button regenerates on demand; it disables itself when the JSONL file size hasn't changed since the last successful summary (no API spend on no-op clicks). Auto-on-close re-runs every time you close a tab so resumed work picks up new content. Summaries now render as a **3–6 bullet "resume-style" list** rather than a paragraph; legacy paragraph-style sidecars still render correctly until they're regenerated.
- **Sidecar JSON files** (`<session-uuid>.summary.json`) cache each summary next to the JSONL. Atomic writes (tmp + rename), schema-versioned for forward-compat, survives reinstalls. A `promptVersion` field invalidates the size-gate when the active prompt template changes, so an edited prompt re-runs even on JSONLs that haven't grown.
- **Per-account opt-in** in Account Settings — a "Generate summaries when sessions close" toggle plus a Summary-model picker. Cost estimate shown inline (Haiku 4.5 ≈ $0.005–$0.05/session, Sonnet 4.6 ≈ $0.015–$0.15/session, Opus 4.7 ≈ $0.075–$0.75/session). Pro/Max users: pulls from your plan allotment, not billed per-token.
- **Editable summary prompt** in the Settings dialog — change the template, save, and the next summary uses it. `promptVersion` sidecar gating means edits invalidate stale cached summaries automatically.
- **Per-row delete on the session list** — trash icon → confirm dialog → permanently removes the session JSONL plus its `*.summary.json` and `*.todo.json` sidecars in one shot. New `claude.deleteSession()` service + `delete_session` IPC channel.
- New IPC channels: `summary_get`, `summary_generate`, `update_account_summary`, `delete_session`. New event channel: `session-summary:updated` (broadcasts when a sidecar is written so open session lists refresh in real time).

### Changed

- **`SessionList.tsx` row layout** — the "First message" column is now "Summary" and replaces the truncated first-user-message preview with the AI-generated headline when a sidecar exists. Falls back to the existing first-message preview when no summary is on disk yet. Cached summaries hide automatically when the resolved account has summarization toggled off, without needing a tab switch.
- **Account-edit dialog redesigned** — popover-based session-defaults editor, compact form variants for directory/type inputs, tightened spacing throughout.
- **Settings dialog slimmed down** — Permissions, Environment, Advanced, Hooks, and Commands tabs removed. Those keys are configured outside this dialog now (in-session permission prompts, the project hook editor, the slash-command manager). The dialog now reads/writes the default account's `config_dir` for the remaining General/Proxy keys.
- **Project list default sort flipped** from "Sessions" to "Last activity" (descending). The "Last opened" column was renamed "Last activity" and is sourced from the newest file mtime inside the project folder rather than the most recent session JSONL — projects with active edits but no recent Claude session now sort to the top.
- **`accounts` table** gains `summarizeOnClose` and `summaryModel` columns (migration v7). Defaults to off for existing accounts — pure opt-in.
- **AccountBadge** icon size bumped 11px → 14px for visual balance against the label (badge height unchanged).
- **Claude Agent SDK** `@anthropic-ai/claude-agent-sdk` 0.2.128 → 0.2.129.

### Fixed

- **Titlebar version badge** no longer shows the green "Up to Date" pill when the bundled SDK is itself out of date — the badge now waits on the SDK check before claiming everything's current.
- **Summary JSONL discovery** anchored on the resolved account's `configDir`, never silently falling back to `~/.claude` — fixes summaries failing on multi-account setups where the active project lives under a non-default account.
- **Back-button summary trigger** — closing a session via the back arrow now triggers the same auto-on-close summary path as the tab close.
- **Refresh icon** is hidden on rows whose account has no summary model configured (instead of rendering a no-op button).

## [0.4.6] — 2026-05-05

Markdown rendering inside assistant messages got a real polish pass: fenced ` ```markdown ` blocks now have a Rendered/Source toggle and a copy-source button, and code-block chrome is consistent across all three fence variants (markdown, syntax-highlighted, untagged). Fixed a long-standing first-line indent artifact on syntax-highlighted blocks. The slash-command picker now correctly labels project-local skills as **PROJECT** instead of mislabeling them as **DEFAULT**.

Installers remain **unsigned**.

### Added

- **`MarkdownBlock` Source/Rendered tabbed component** for fenced ` ```markdown ` / ` ```md ` blocks. Pill toggle (Rendered is default) plus a copy-source button; the copy button always copies the raw markdown source regardless of which view is active. Markdown fences nested inside markdown fences recurse — each `MarkdownBlock` instance owns its own toggle state.
- **`buildMarkdownComponents` dispatcher** (`src/lib/markdownComponents.tsx`) — single source of truth for `react-markdown`'s `code` component override. `language-markdown` / `language-md` → `MarkdownBlock`; any other `language-*` → Prism `SyntaxHighlighter`; no language → plain `<code>` (inline path). `StreamMessage` now uses this helper instead of duplicating the `code` override.

### Changed

- **Code-block chrome unified across all three fence variants**: ` ```markdown ` blocks (MarkdownBlock card), ` ```typescript `/etc. (`SyntaxHighlighter` wrapper), and untagged ` ``` ` blocks (prose `<pre>`) now all render with the same `var(--color-card)` panel color, `border-border/50`, and `rounded-md` chrome. No more concentric cards from the prose `<pre>` wrapping a MarkdownBlock card.
- **`MarkdownBlock` controls** moved above the content card (instead of overlaying it). Pill toggle group + copy button sit on a small bar above the rendered/source panel.

### Fixed

- **First-line indent on syntax-highlighted code blocks** is gone. Root cause: `SyntaxHighlighter` was using `PreTag="div"`, so `<code>` had no `<pre>` ancestor and Tailwind Typography's `.prose pre code` reset never fired — leaving `.prose code`'s inline horizontal padding visible at the start of the first line in multiline blocks (directory trees, multi-import imports, etc.). Removed `PreTag="div"`; inline `customStyle` neutralizes the inner prose `<pre>` chrome so the wrapper card stays the only visible card.
- **`<pre>` passthrough is now conditional** in `buildMarkdownComponents`: tagged fences skip the prose `<pre>` (their inner component owns the card); untagged fences keep their `<pre>` so `white-space: pre` still preserves newlines. Earlier unconditional passthrough collapsed multiline ASCII trees onto one wrapped line.
- **Slash-command picker now labels project skills as PROJECT** (and user skills as USER), instead of mislabeling everything from the Claude Agent SDK as DEFAULT. The slash-commands service now also scans `<projectPath>/.claude/skills/<name>/SKILL.md` and `<configDir>/skills/<name>/SKILL.md`, emitting them as scoped pseudo-commands; the picker's existing dedup (custom commands win over SDK defaults) re-tags SDK-reported skills with the correct scope.
- **Horizontal bleed in card bodies** is clipped via `overflow-x-auto` so wide inline content (long URLs, source spans) no longer pushes the card past the message column.

## [0.4.5] — 2026-05-04

Polish pass on the Sessions popover and a small QoL improvement in the active session view.

Installers remain **unsigned**.

### Added

- **Scroll-to-top / scroll-to-bottom buttons** on the right edge of the messages panel in the active session view. Stacked chevron-up / chevron-down icon buttons styled to match the chatbar — useful for jumping around long conversations without manually dragging the scrollbar.

### Changed

- **Sessions popover styling overhaul** to match the visual language of the in-session header cards:
  - Body background is now `bg-background` (matching the messages area), with a separate `bg-popover` strip behind the "Tab Status" header.
  - Tab cards use the same translucent fill as the session header's account / branch / session cards (`color-mix` of background + muted), the same 1px-ring + offset-shadow treatment at 45% muted-foreground, and a header-divider rendered via the same shadow color so the border tone matches the card ring exactly.
  - Card header strip uses `bg-muted` for the lighter "title" band, mirroring the session header bar.
- **Branch chip in tab cards** now uses the same chip styling as `GitBranchBadge` in the session header — palette colors via `resolveBranchColors` (palette-rotated across visible tabs), trunk-black for `main` / `master`, and inline `FilePen` (changed) / `FilePlus` (untracked) counts on the chip itself.
- **Context-size widget in tab cards** replaced the plain solid progress bar with the `SessionCard` widget — `Database` icon, k-formatted token count (color shifts orange/red as usage rises), green→orange→red gradient bar with `clip-path` masking, and percentage. Wider gradient bar (`w-24`) for a more readable scale.
- **Labeled rows** in tab cards: `Current Branch:` and `Context Size:` are now `HeaderLabel`-styled and share a fixed label column (`w-28`) so the chips line up vertically. Other rows (turn / agents / todos) stay label-less.
- **Bumped `@anthropic-ai/claude-agent-sdk`** to `0.2.128` (from `0.2.126`). Patch bump; transitive deps and the `zod` peer all unchanged.

## [0.4.4] — 2026-05-04

New **Sessions popover** in the titlebar (atom icon) showing live per-tab status — busy roll-up, main-turn flag, active agent count, todos progress, branch + files changed/untracked, context usage. Click a card header to jump to that tab. Solves the "1 active — Install Anyway" mystery from v0.4.3 by giving you direct visibility into which tab is actually busy and why.

Same architecture also fixes the install-gate predicate-drift bug from v0.4.3: each tab publishes its busy state up to a new main-process aggregator, and both the popover and the installer's wait-for-idle gate read from the same authoritative source. No more leaks where trailing `task_notification` events bumped a session's lifecycle status back to "running" between turns.

Installers remain **unsigned**.

### Added

- **Sessions popover** (`src/components/TabStatusPopover.tsx`) — atom-icon button in the titlebar with a busy-count badge. Popover lists all open chat tabs in tab-bar order; each card header is clickable (jumps to that tab and closes the popover). Click outside or Esc to dismiss. Shows for each tab: status badge (not-started / starting / idle / busy / error), context usage with progress bar, branch + files changed/untracked, main-turn flag, active agent count, todos progress (`X of Y · N pending`).
- **Main-process tab-status aggregator** (`electron/services/tab-status.ts`) — insertion-ordered map of renderer-published per-tab summaries with shallow-equality-skipped broadcasts. New IPC: `tab_status_publish`, `tab_status_remove`, `tab_status_list`; new event channel: `tab-status:changed`. 11 unit tests (TDD).
- **`usePublishTabStatus` hook** — derives the summary from messages / `isLoading` / subagents / todos / git / context-usage and publishes on every change. Removes the entry on unmount.
- **Titlebar segmented-control button group** (`Lima · Sessions · Settings · Updates`) — single bordered container with internal hairline dividers, 16px icons paired with text labels.

### Changed

- **Installer's `listInFlightTabIds`** now reads from the new `TabStatusService.busyTabIds()` (renderer is the canonical interpreter) and falls back to `sessionsService.listInFlightTabIds()` only on cold start before any tab has reported. Fixes the v0.4.3 leak where trailing `task_notification` events flipped lifecycle status back to "running" and stuck the install gate. The "X active — Install Anyway" badge in the upgrade button now also reflects the renderer's authoritative count.
- **Spinner gate folds in pending todos.** The in-tab typing-bubble previously activated only on `isLoading || hasRunningSubagent`; now also lights up while a TodoWrite list has pending or in_progress items, matching the popover's "busy" definition (turn || agents || todos).
- **TodoBar matches SubagentBar.** Removed the auto-expand-on-TodoWrite / 5-second-auto-collapse state machine and replaced it with a single `collapsed` flag persisted in `localStorage` (`greychrist.todoBar.collapsed`). User toggles only — no drift between auto and pinned states.
- **TodoBar's "Clear" button no longer shows a confirmation prompt.** One-click dismiss; the bar will reappear when the agent emits a fresh TodoWrite.
- **Predicate ordering in the popover summary**: `sessionStarted` now wins over `isStarting`, so an active session can't fall back to "Starting…" badge after `fetchInitInfo` returns.
- **`useSessionLifecycle.fetchInitInfo`** now clears `isSessionStarting` when it sets `isSessionActive` — mirrors the `rebindPersistentSession` path. Was a pre-existing inconsistency; only the new popover surfaced it.

### Removed

- `src/lib/todoBarState.ts` and its tests — replaced by the simple boolean toggle described above.

## [0.4.3] — 2026-05-04

Session reliability pass — three coupled bugs in the prompt queue and the spinner gate, surfaced together because they all hit the same "what's outstanding right now?" question.

Installers remain **unsigned**.

### Fixed

- **Queued prompts no longer auto-post when the running turn finishes.** `useSendPrompt`'s queue gate read `isLoading` from a render closure, so the drain path's `setTimeout`-deferred call invoked a stale function that re-queued the prompt instead of sending it. The queue then sat forever with nothing to trigger another drain. Switched the gate to read from a live `isLoadingRef` (synced from state in `ClaudeCodeSession.tsx`) so the gate sees the current value at call time.
- **Pasted images dropped from queued prompts.** Queue items only stored `{ id, prompt, model }` and the drain in `runStreamEffect` only forwarded `prompt + model`. Added `images?: string[]` to the queue-item shape, stored at enqueue time, and passed through on drain so a queued prompt with images sends as the same structured-content blocks an inline submission produces.
- **Spinner disappeared while the "Awaiting Background Work" card was still showing.** The spinner gate (`isWaitingForBackground`) required `isBackground === true`, but the result classifier (`classifyStandaloneKind`) renders the awaiting card for *any* running subagent — Agent/Task/`run_in_background` Bash alike. So a still-running plain Task or Agent dispatch left the card on screen with no spinner after the parent turn ended. Replaced with `hasRunningSubagent` (`status === 'running'`), so both the card and the spinner share one definition of "outstanding response."

### Changed

- `useSendPrompt` now takes `isLoadingRef: MutableRefObject<boolean>` instead of `isLoading: boolean` (caller in `ClaudeCodeSession.tsx` keeps the ref in sync via a one-line `useEffect`).
- `QueuedPrompt` (in `sessionStreamEffects.ts`) and `QueuedPromptItem` (in `useSendPrompt.ts`) gained an optional `images` field; `runStreamEffect`'s `processQueuedPrompt` arm forwards it to `handleSendPrompt`.
- `subagentStreams.ts`: `isWaitingForBackground` removed; replaced with `hasRunningSubagent`. Doc-comment now points at the classifier as the parallel source-of-truth so the two predicates can't drift again.

### Tests

- New `src/hooks/__tests__/useSendPrompt.test.tsx` covers the stale-closure scenario directly: a captured-while-loading function is invoked after `isLoadingRef.current` flips to `false`, and we assert it dispatches via `api.sendMessage` instead of re-queueing. Also asserts images survive both the queue path and the structured-message send path.
- `sessionStreamEffects.test.ts` extended: `processQueuedPrompt` test now asserts the third (`images`) argument is forwarded.
- `subagentStreams.test.ts`: `isWaitingForBackground` block replaced by `hasRunningSubagent` block reflecting the new "any running" semantics.

## [0.4.2] — 2026-05-03

App renamed from **GreyChrist** to **OmniFex**. The shipping product is now OmniFex; the publishing entity remains GreyChrist, LLC ("by GreyChrist, LLC" appears under the app title). Bundle ID, executable, .app name, ZIP filename pattern, notification dialog titles, and user-visible UI strings all carry the new name. Internal identifiers (`greychrist.db`, `greychrist-file://` protocol, localStorage keys, signing-cert identity) are intentionally unchanged to avoid migration churn.

### Manual upgrade required

The .app bundle name changed (`/Applications/GreyChrist.app` → `/Applications/OmniFex.app`), so the v0.4.1-and-earlier auto-installer cannot replace itself with v0.4.2. **First-time install of OmniFex must be manual**: drag `OmniFex.app` into `/Applications` and trash the old `GreyChrist.app`. Subsequent OmniFex → OmniFex updates auto-install normally.

### Added

- **Userdata migration on first launch** (`electron/services/userdata-migration.ts`). Detects the legacy `~/Library/Application Support/GreyChrist/` directory and copies it once into the new `~/Library/Application Support/OmniFex/` location. Drops a `.migrated-from-greychrist` marker so it never re-runs. Idempotent; refuses to overwrite a populated new dir. Backed by 6 unit tests covering the empty/populated/already-migrated/no-legacy permutations.
- **Rich upgrade-check popover** (`src/components/CustomTitlebar.tsx`). The CircleFadingArrowUp icon next to Settings now opens a hover popover showing app version, referenced Claude SDK, and latest Claude SDK on npm — with a green ✓ when matched and amber ⚠ when out-of-date. The icon itself tints amber when the SDK is out-of-date so the warning is visible without hovering. Click still triggers the underlying check.
- **Minimum spin time on upgrade checks.** All check paths (manual click, on-mount, hourly SDK poll) hold the icon spin for a minimum of 700ms via a `withMinSpin()` helper, so cached responses produce visible feedback instead of a flicker.

### Changed

- **Header redesign** (`CustomTitlebar.tsx`). App icon + brand stack ("OmniFex" with `(version)` inline + "by GreyChrist, LLC" subtitle) replaces the previous version/SDK badge row. SDK details moved into the upgrade-check popover.
- **Window title and splash screen.** OS title and `StartupIntro` brand text now read "OmniFex".
- **About dialog removed** along with `NFOCredits.tsx`, `src/assets/nfo/asterisk-logo.png`, and `src/assets/nfo/opcode-nfo.ogg`. Favicon repointed from the deleted asterisk logo to `icons/icon.png`.
- **Renamed**: `package.json` `name`/`productName`, `forge.config.ts` `name`/`executableName`/`appBundleId`, ZIP filename pattern (`OmniFex-darwin-arm64-<semver>.zip`), notification dialog titles, settings panel copy.

### Kept as GreyChrist (deliberately)

- LICENSE copyright holder
- "by GreyChrist, LLC" subtitle in the titlebar
- Repo directory name `greychrist/`
- Internal SQLite filename `greychrist.db`, custom protocol scheme `greychrist-file://`, localStorage key prefixes
- Signing-cert identity `'GreyChrist Local Sign'` (will be renamed when the cert is rotated)
- Historical CHANGELOG entries and `docs/superpowers/plans/` and `specs/` files

## [0.4.1] — 2026-05-03

Test coverage pass. No runtime behavior change. Pushes overall line coverage from 86.11% to 92.11% and brings every previously-sub-80% module to or past the 80% line target. Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **React component test suites.** New tests for `ControlBar.tsx` (7.69% → 97.43%), `ui/popover.tsx` (4% → 100%), `ui/button.tsx` (75% → 100%), and `ui/tooltip-modern.tsx` (75% → 100%). Adds `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom` as devDependencies; `vitest.config.ts` now picks up `*.test.tsx` files alongside `*.test.ts`.
- **Backend fallback-path coverage.** New tests for `electron/services/claude-binary.ts` NVM/standard-install/VS-Code-extension fallback chain (74.41% → 98.83%), `electron/services/util/find-claude-binary.ts` defaultWhich path (64.28% → 100%), `electron/services/installer.ts` default `extractZip`/`readBundleVersion`/`isWritable` impls (71.91% → 97.75%), `electron/services/sessions/queries.ts` query-passthrough error/cache paths (65.95% → 100%), and `electron/ipc/handlers.ts` logging/branch-colors/git-branches/lima handlers (74.16% → 86.66%).
- **Renderer state coverage.** New tests for `src/lib/utils.ts`, `src/lib/typographyClasses.ts` icon helpers, `src/lib/subagentDispatch.ts`, `src/stores/sessionStore.ts`, and the `useTabSession` hook over `src/stores/claudeSessionStore.ts`.

## [0.4.0] — 2026-05-02

Session/chat architecture tightening pass. Permission card no longer lets an empty rule submit. Stale auto-allow state (renderer hooks + sessions service surface) is gone — it was never wired through IPC and never read by `canUseTool`. Stream-effect execution moved out of `ClaudeCodeSession` into a pure runner with focused tests so `handleStreamMessage` is now thin: parse → reduce → patch → run effects → append. Bundles the in-flight session decomposition (factory / runtime / events / store / log-source) work that had been staged. Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **`src/lib/sessionStreamEffects.ts`**. Pure `runStreamEffect(effect, deps)` runner that interprets `StreamReducerEffect` descriptors (saveSessionPersistence, fetchAccountInfo, refreshContextUsage, fetchSupportedModels, processQueuedPrompt, showPermissionPrompt). Fire-and-forget semantics preserved; rejections forwarded to `deps.onError`. Backed by 10 unit tests (`src/lib/__tests__/sessionStreamEffects.test.ts`).
- **Empty-rule guard in `permissionCardLogic.ts`**. New `assertNonEmptyRule()` makes `buildSessionSuggestion` and `buildPersistedSuggestion` throw `Error('Cannot build permission suggestion from an empty rule')` rather than silently returning `{ toolName: "" }`. PermissionCard's "Allow for Session" button now also disables when `!rule.trim()`, matching "Save Permission".

### Changed

- **`ClaudeCodeSession.handleStreamMessage`** (`src/components/ClaudeCodeSession.tsx`). The 47-line inline `runEffect` switch is gone. The component now constructs a `StreamEffectDeps` object once per message and delegates to `runStreamEffect`. `useCallback` dep array shrunk accordingly.
- **PermissionCard "Allow Once" → "Allow for Session"** (`src/components/PermissionCard.tsx`). Button label restored to its earlier wording; Clock icon unchanged.

### Removed

- **Stale auto-allow state.** `autoAllowEnabled` / `autoAllowedTools` / `setAutoAllow` / `addAutoAllowTool` removed from `usePermissions`, `ClaudeCodeSession.tsx`, `NewSessionForm.tsx`, `TabContent.tsx`, `TabContext.tsx`, `electron/services/sessions/types.ts`, `electron/services/sessions/lifecycle.ts`, `electron/services/sessions/permissions.ts`, and the matching `electron/__tests__/sessions.test.ts` cases. The state was set but never read in `canUseTool`, never crossed IPC, and the renderer toggle had no observable effect.

## [0.3.81] — 2026-05-02

Header card layout reshuffled so account context lives near the back button and live-session info floats to the right. `AccountCard` now sits left of the git/branch card; `SessionCard` is pushed right with `ml-auto`. Popover anchors flipped accordingly so neither runs off-screen. Back-button drop shadow softened and angled toward the bottom-right, then mirrored on every header card (account, session, git/branch) for a consistent grouped look. Installers remain **unsigned** — first launch needs right-click → Open.

### Changed

- **Header card order** (`src/components/ClaudeCodeSession.tsx`). Swapped `AccountCard` and `SessionCard` positions in the top toolbar. AccountCard now renders right after the back-button divider; SessionCard renders last with `className="ml-auto"`.
- **Popover alignments** (`src/components/SessionCard.tsx`, `src/components/AccountCard.tsx`). Flipped to match new positions: SessionCard's context-window popover went `align="start"` → `align="end"` (now opens leftward from the right edge); AccountCard's account-detail and usage-detail popovers went `align="end"` → `align="start"` (now open rightward from the left edge).
- **Header card drop shadow** (`src/components/ClaudeCodeSession.tsx`, `src/components/AccountCard.tsx`, `src/components/SessionCard.tsx`). Replaced the `border border-border/50` outline on AccountCard, SessionCard, and the git/branch card with the same stacked `border-0` + outset shadow already used by the back button (`0 0 0 1px color-mix(... muted-foreground 30%)` ring + `2px 2px 4px rgb(0 0 0 / 0.08)` angled drop shadow). Back-button shadow itself was eased from `0 3px 8px / 0.2` down to the same softer angled shadow.

### Fixed

- **Off-screen popovers after card swap** (`src/components/AccountCard.tsx`, `src/components/SessionCard.tsx`). With AccountCard now on the left and SessionCard on the right, their previous `align` values would have extended popovers off the window edge. Alignment flips above keep all three context popovers on-screen.

## [0.3.80] — 2026-05-01

Session-header back button collapsed from a labeled "Back to Project" pill to a 48×48 icon-only button, freeing horizontal space in the toolbar. The label moved to a `TooltipSimple` ("Back to Project page") on hover, with a matching `aria-label` for screen readers. Outline now renders via the same border-0 + 1px outset shadow used by the rate-limit refresh button (and now stacks a small drop shadow underneath for a touch of depth). Also re-anchors the session context-window popover to its left edge so it no longer runs off the left of the window after the back-button collapse. Installers remain **unsigned** — first launch needs right-click → Open.

(The `v0.3.79` tag was cut and pushed before the popover fix landed, so it has no GitHub release attached — `v0.3.80` is the actual ship.)

### Changed

- **Session-header back button** (`src/components/ClaudeCodeSession.tsx`). Replaced the labeled `Back to Project` button with a 48×48 icon-only button (`ArrowLeft` at `h-6 w-6`), wrapped in `TooltipSimple` content `Back to Project page`. Visual treatment is `border-0` + a stacked `box-shadow` (1px ring at `color-mix(... muted-foreground 45%)` + a subtle `0 3px 8px rgb(0 0 0 / 0.2)` drop shadow) for a flatter look that still reads as a clickable card.

### Fixed

- **Session context popover anchor** (`src/components/SessionCard.tsx`). Switched `<Popover align>` from `end` to `start` for the context-window pie-chart popover. With `SessionCard` now sitting near the left edge of the top toolbar (right after the icon-only back button), `align="end"` extended the popover leftward off the window. `align="start"` extends it rightward from the trigger so it stays on-screen.

## [0.3.78] — 2026-05-01

Live-session header collapsed into a single toolbar of self-contained cards (folder + branch + worktrees + session + account), each with its label inside and an outset-shadow outline that matches the rate-limit and context pills exactly. The second header row is gone; `SessionHeader` has been deleted and the folder card folded into the branch row's neighborhood (worktrees now sit inside the branch card). The branch badge is click-able and opens a popover with the worktree folder, branch name, working-tree status, and any per-row git error. Account card hides its rate-limit widgets + refresh button when the resolved account is `enterprise` (and skips the `/usage` auto-refresh hook entirely). Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **Branch popover** (`src/components/claude-code-session/GitBranchBadge.tsx`). Badges with a `path` prop become click-able and open a popover showing the worktree folder (tilde-shortened with the absolute path below), branch name + trunk/feature label, working-tree status (changed/untracked counts or "Clean"), and any per-row git status error. Wired through both the main project branch (path = projectPath) and each sibling worktree (path = wt.path).
- **`AccountCard.tsx`, `SessionCard.tsx`, `HeaderLabel.tsx`** (`src/components/`). The session-header logic split into three discrete components. `AccountCard` owns its own `usagePopoverOpen` state, `useUsageAutoRefresh` hook, account-detail popover, and an `accountType` gate that hides the `/usage` widgets entirely for enterprise accounts. `SessionCard` owns the status badge, context-window widget (with pie-chart popover), and restart button. `HeaderLabel` is the small uppercase label used by every card.
- **GitWatchStatusIcon auto-pulse** (`src/components/claude-code-session/GitWatchStatusIcon.tsx`). The reconnect button now briefly spins for ≥500 ms when the user clicks it (so fast reconnects are still visible) and again whenever a fresh snapshot arrives from the unified git watch. Initial mount is skipped so the seed snapshot doesn't fire a spurious pulse.

### Changed

- **Top toolbar restructured** (`src/components/ClaudeCodeSession.tsx`). One row only: Back button → divider → session card → branch card (now containing the main branch + worktrees + reconnect button) → account card pinned right via `ml-auto`. `SessionHeader.tsx` deleted; folder card removed (folder now surfaces from the branch popover instead). Cost tracking still runs in the background but isn't rendered.
- **Rate-limit widgets** (`src/components/claude-code-session/RateLimitWidget.tsx`). 5h and 7d pills reserve fixed-width pct (`min-w-[4ch]`) and tail (`min-w-[7ch]`) columns with `tabular-nums` so both stack at identical widths regardless of value. Tail text is left-aligned. New `hideLabel` prop lets stacked widgets share a single header. Gradient bars shrunk ~30% (`w-16` → `w-11`).
- **Icon buttons unified** (`src/components/AccountCard.tsx`, `src/components/SessionCard.tsx`, `src/components/claude-code-session/GitWatchStatusIcon.tsx`). All three (account refresh, git-watch reconnect, restart) render at `h-5 w-5` with a 1px outset shadow at `color-mix(in_oklch, var(--color-muted-foreground) 45%, transparent)` so their outline matches the widgets exactly (border-vs-shadow rendering parity). Restart button is now icon-only (`RotateCcw`) with the tooltip "Close this session and open a new one"; `/usage` refresh tooltip shortened to "Pull fresh account stats".
- **AccountBadge `whitespace-nowrap`** (`src/components/AccountBadge.tsx`). Both color and fallback variants get `whitespace-nowrap` so longer "Name : type" combinations don't wrap to two lines inside the card.
- **Account popover anchors right** (`src/components/AccountCard.tsx`). Switched from `align="start"` to `align="end"` so the SDK-account-detail popover extends leftward from the trigger instead of overflowing the right edge of the viewport (the card lives top-right now).

### Removed

- **`src/components/SessionHeader.tsx`**. Whole file deleted; the second header row went with it. The exported `HeaderLabel` and `WorktreeSnapshot` moved (label to its own file, snapshot is no longer needed by anyone except the now-internal git-watch types).

## [0.3.77] — 2026-05-01

New-session screen redesign (form left, Branch Colors right, full-width session list below) and a complete session-list rebuild as a 3-column table (Date / First message / Session ID). Five previously-hardcoded rendering branches (skill injection, slash command echo, command output, unknown tool_use, unknown system subtype) now flow through the kind config so they're tunable from Appearance. Skill-injected user messages survive session reload. Dev-mode StrictMode double-mount no longer wipes the freshly-started session out of the main-process map. TodoBar gets a Clear button. Closed-session badge gets an inline reconnect. Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **New-session screen redesign** (`src/components/TabContent.tsx`, `src/components/NewSessionForm.tsx`, `src/components/ControlBar.tsx`, `src/components/ModelPicker.tsx`, `src/components/BranchColorsCard.tsx`, `src/components/SessionList.tsx`). Top row is now a 3:1 grid — `NewSessionForm` on the left, `BranchColorsCard` on the right — with the session list flowing full-width underneath. Form pickers (Model / Effort / Thinking / Permission) gain a new `form` variant: full-name trigger that fills its container with a chevron-down on the right, dropdown opens downward. `MODELS` shed the `Claude` prefix in their display names so the longer triggers still fit cleanly. `BranchColorsCard` fills its column height (`h-full`) and drops the redundant branch-name label next to each swatch. `SessionList`'s "Open by ID…" button is now `Open a Session by UUID`.
- **Session-list table** (`src/components/SessionList.tsx`, `electron/services/claude.ts`, `electron/services/sessions.ts`, `src/types/session.ts`). Replaces the card grid with a 3-column table: Date (started timestamp on top, last-message timestamp below in a dimmer line, both `m/d/yyyy h:mm AM/PM` local), First message (gets the most room), Session ID (first 8 chars + copy-full-GUID button). Header row sits above the table with a session count, the Open-by-UUID button, and a refresh button that re-fetches via `api.getProjectSessions` and spins the icon while in flight. Refresh wired in both `App.tsx` and `TabContent.tsx`. Main-process JSONL walker now pulls first/last entry timestamps in the same pass as `first_message`; new `Session.first_timestamp` / `Session.last_timestamp` drive the date column.
- **Status-badge inline reconnect** (`src/components/SessionHeader.tsx`, `src/components/ClaudeCodeSession.tsx`). The "Closed" status pill gains an inline `RefreshCw` icon. Click runs `handleReconnect`: best-effort `stopSession`, reset session-state flags, `rebindPersistentSession` (cheap if main-process still has the handle), fall back to `startPersistentSession(claudeSessionId)` so message history is preserved. Useful after the dev-mode race or any legitimate disconnect.
- **TodoBar Clear button** (`src/components/TodoBar.tsx`). New "Clear" control at the right end of the header, styled to match `SubagentBar`'s clear button. Click stashes the current todos hash and hides the bar while `dismissedKey === currentKey`; the next TodoWrite with different content changes the hash and the bar reappears.
- **Image lightbox** (`src/components/StreamMessage.tsx`). `DownloadableImage` now opens a shadcn `Dialog` on click (90vw × 90vh cap, transparent backdrop, click-outside / Esc / X to close, `cursor-zoom-in`). The download button keeps `stopPropagation` so it doesn't double-trigger when the lightbox is open.
- **Five new message kinds for previously-hardcoded rendering branches** (`src/lib/messageRenderingConfig.ts`, `src/lib/messageKind.ts`, `src/lib/blockKind.ts`, `src/components/StreamMessage.tsx`). New kinds: `user.skillInjection` (purple/Sparkles, right-aligned), `user.command` (blue/Terminal, right-aligned), `user.commandOutput` (green/Terminal, right-aligned), `assistant.toolUse.unknown` (muted/Terminal, `hiddenInCompact: true`), `system.unknown` (muted/Info, `hiddenInCompact: true`). Classifiers wired through `messageKind` / `blockKind` (+4 tests in each). Renderer now reads accent / icon / header label from the kind config for the system fallback strip, skill injection, slash command echo, command output, and unknown tool_use cards — visible defaults unchanged but every branch is now tunable from Appearance.

### Fixed

- **Dev-mode StrictMode double-mount wiped the live session out of main-process map** (`electron/services/sessions/lifecycle.ts`). React 18 StrictMode double-mounts `ClaudeCodeSession`; the second mount's `start()` closes the first session in main-process; the first session's terminating `for-await` then fired `claude-complete` on the new listeners and ran `sessions.delete(tabId)` on the freshly-installed session. `listenToMessages` now bails (no `claude-complete`, no map delete) when `sessions.get(tabId) !== handle` — i.e., when `start()` has replaced this session — and the same guard runs in the catch branch.
- **Skill-injected messages disappeared on session reload** (`src/lib/messageFilters.ts`, `src/components/StreamMessage.tsx`, `src/lib/messageFilters.test.ts`). Skill-injected user messages persist to JSONL with `isMeta: true` (the live SDK variant uses `isSynthetic`, no `isMeta`). Three filter sites were dropping them after reload — `messageFilters.ts` top-level + user-branch and `StreamMessage.tsx` top-level + user-branch. All four now exempt skill-injection messages via `detectSkillInjection`. +3 tests.
- **`SessionHeader` Clear button now confirms** (`src/components/SessionHeader.tsx`). Eraser button wraps `handleClear` in `window.confirm` to match the existing pattern in `AppearanceSettings.tsx` and TodoBar Clear.
- **TodoBar redundant ✓ suffix** (`src/components/TodoBar.tsx`). Counter no longer shows both "13 of 13 ✓" and the trailing `ListChecks` icon — the icon is now the only "done" cue. Counter format is uniform: `{done} of {total} items completed`.
- **Tab reorder smoothness** (`src/components/TabBar.tsx`). `Reorder.Item` swapped `transition-all duration-100` for `transition-colors` so CSS doesn't fight framer-motion's transform animation; dropped the explicit `duration: 0.1` override so the default layout spring takes over; added `whileDrag` scale/zIndex/cursor for visual stability. `Reorder.Group` flipped `layoutScroll={false}` → `layoutScroll` so framer-motion computes drop targets correctly inside the `overflow-x-auto` parent.

### Changed

- **CLAUDE.md memories dropdown removed** (`src/components/SessionList.tsx`, `src/App.tsx`, `src/components/TabContent.tsx`). The dropdown didn't work; removed `ClaudeMemoriesDropdown` import, the `onEditClaudeFile` prop, the App.tsx `claude-file-editor` view + state + handlers, the TabContent `open-claude-file` event listener, and the unused `Hash` icon import. Orphan files (`ClaudeMemoriesDropdown.tsx`, `ClaudeFileEditor.tsx`, `SessionList.optimized.tsx`) left in place.
- **Custom titlebar height + app-icon size** (`src/components/CustomTitlebar.tsx`). Titlebar grew 44px → 60px to fit a bigger icon; app icon bumped 24×24 → 48×48 (`rounded-md`), pulled hard-left (`pl-[80px]` → `pl-3`, since macOS traffic lights live in the OS title bar above this row, not in it). Added `mr-3` between the icon and the first version badge so the version chips don't crowd it.
- **Dropped two stale dev-time `console.log` calls** (`electron/services/accounts.ts`, `electron/services/sessions.ts`). `[accounts.resolve]` (every project resolve) and `[sessions] getSupportedCommands` (every poll cycle) were flooding `/tmp/greychrist.log`.

## [0.3.76] — 2026-05-01

New live-session **TodoBar** strip docked above the SubagentBar that always reflects the latest TodoWrite list — auto-expanding for 5 s on each update, then collapsing; click to toggle with pin-from-collapsed semantics; spinning gray indicator + animate-pulse blue header while items remain pending or in_progress, solid `ListChecks` icon when everything is completed/cancelled. Fix for the "Send now" button on the queued-prompt UI, which was tearing down the live session instead of just bypassing the queue check. Claude Agent SDK bumped 0.2.123 → 0.2.126. Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **TodoBar live-session strip** (`src/components/TodoBar.tsx`, `src/lib/latestTodos.ts`, `src/lib/todoBarState.ts`, wired in `src/components/ClaudeCodeSession.tsx`). New docked strip rendered immediately above `SubagentBar` whenever the live session has emitted a TodoWrite tool_use. Header carries a layered `bg-sky-400/15 animate-pulse` background so the bar visually pulses without the text fading; the label `ToDo List: {done} of {total} items completed` plus a gray `Loader2 animate-spin` indicator on the right while at least one item is `pending`/`in_progress`, switching to a solid emerald `ListChecks` and `{total} of {total} items completed ✓` when nothing is left. Expanded body renders rows in the SubagentBar visual family (left-rail emerald accent on muted bg, `Circle` / spinning `Loader2` / `CheckCircle2` / `XCircle` glyphs per status, line-through on done items). State machine (`collapsed_idle` ↔ `expanded_auto` (5 s timer) ↔ `expanded_pinned`) lives in a pure `todoBarReducer` so the transitions are unit-tested under the project's node-env vitest setup; the change-detection key is a stable JSON hash of the latest todos so identical successive emissions don't retrigger the auto-expand timer. Visibility is gated on `isSessionActive || isSessionStarting` so reloaded historical sessions don't render the bar. `done = completed + cancelled` (cancelled is treated as off-the-table per Greg's call), `total` = full list length.
- **Design spec + implementation plan** (`docs/superpowers/specs/2026-05-01-todo-bar-design.md`, `docs/superpowers/plans/2026-05-01-todo-bar.md`). Spec captures the brainstormed decisions (visibility lifecycle, pulse semantics, click-toggle rules, counter math). Plan documents the bite-sized TDD tasks that produced the helpers and reducer; deviation note records why the component itself has no `.test.tsx` (vitest is node-env-only in this repo, no React Testing Library setup).

### Fixed

- **Queued-prompt "Send now" button was triggering a session restart** (`src/components/ClaudeCodeSession.tsx`). The click handler was calling `setIsLoading(false)`, **plus** `persistentSessionRef.current = false`, `setIsSessionStarting(false)`, and `setIsSessionActive(false)` before invoking `handleSendPrompt`. The original comment ("Force reset loading state so handleSendPrompt doesn't re-queue") only required `setIsLoading(false)`; nuking the session refs took `handleSendPrompt` down the `if (!persistentSessionRef.current) await startPersistentSession(resumeId)` branch in `src/hooks/useSendPrompt.ts:111`, tearing down the live SDK process and restarting it. Symptom: pressing the button looked like the session "tried to restart or died." The button has been removed entirely — queued prompts continue to auto-drain when the in-flight turn ends (the existing `queuedPromptsRef` flush on `isLoading` → false in `ClaudeCodeSession.tsx:854`), and the X (remove from queue) action stays. Side-effect cleanup: dropped the now-unused `Send` import from `lucide-react`.

### Changed

- **Claude Agent SDK bumped 0.2.123 → 0.2.126** (`@anthropic-ai/claude-agent-sdk` in `package.json`/`package-lock.json`). Three patch versions of upstream fixes. Transitive constraints already satisfied: `@anthropic-ai/sdk@0.81.0` (range `^0.81.0`), `@modelcontextprotocol/sdk@1.29.0` (range `^1.29.0`), `zod@4.3.6` (peer range `^4.0.0`). No code changes required by the bump.

## [0.3.75] — 2026-04-30

Big compact-mode redesign: every hidden message now collapses into a single inline `Hidden Events` expander with a one-line prose summary, and opening the expander reveals everything that was hidden — no more empty placeholders, no more two-layer filtering. The Appearance kind tree is restructured to mirror the SDK's parent/child model (assistant message → text/thinking/tool_use; user message → prompt/image/system context/tool result), the lock set shrinks to just the four real turn boundaries, and several previously-untoggleable kinds (assistant text, permission request, summary, etc.) become user-controllable. Subagent dispatch and return now show as inline timeline markers with markdown formatting and scroll-anchored expanders; reloaded sessions inherit the JSONL `timestamp` so card timestamps render on every historical message. Installers remain **unsigned** — first launch needs right-click → Open.

### Added

- **Inline `HiddenEventsGroup` expander with prose summary** (`src/components/HiddenEventsGroup.tsx`, `src/lib/hiddenEventsSummary.ts`, `src/lib/compactGrouping.ts`). Compact mode now folds runs of consecutive hidden messages into a single shadcn-`Collapsible` row labeled `{n} Hidden Events: {summary}`, where the summary is generated by tallying tool families (read/edit/bash/search/web/task/thinking/tool-result) and emitting a single English sentence. The grouper drives hiding directly via per-kind `hiddenInCompact` instead of pre-filtering, so empty expanders disappear (the old `filterCompactHidden` step caused `CollapsibleGroup` rows to advertise steps that the renderer had already dropped). Opening the expander renders every wrapped message verbatim — no nested collapsibles. Right-aligned `ChevronsUpDown` chevron, `data-[state=open]` highlight via Tailwind, and a near-foreground left rule on the body so the through-line is visible in both themes.
- **Per-message `HiddenBlocksExpander` for mixed-content messages** (`src/components/HiddenBlocksExpander.tsx`, `src/lib/blockKind.ts`, `StreamMessage.tsx` assistant block iteration). Assistant messages with `[text, tool_use, tool_use, …]` blocks where the kind toggles disagree (text visible, tool_use hidden) now render the visible text and stash the hidden blocks behind a small in-card expander labeled `{n} hidden events: …`. New `classifyBlockKind(block, parent)` is the per-block analog of `classifyStandaloneKind` so block-level visibility decisions live in one place. When the parent message itself is being rendered inside an opened outer `HiddenEventsGroup`, the inner expander auto-flattens (no double-collapse).
- **Subagent timeline markers for both spawn and return** (`src/components/tools/TaskWidget.tsx`, `src/components/SubagentReturnedMarker.tsx`, `src/lib/subagentDispatch.ts`). Task / Agent dispatches replace the old JSON-blob fallback with a polished card titled `Subagent Prompt: {description}` and a `subagent_type` subtitle; the prompt text renders inline (no expander). The corresponding tool_result renders as a chronological purple-bordered `Subagent returned: {description}` Collapsible card with the agent output formatted through ReactMarkdown + remark-gfm + Prism syntax highlighting. New `isSubagentDispatch(name)` matches both `Task` (Claude Agent SDK) and `Agent` (Claude Code CLI) tool names. New `isSubagentPrompt(msg, allMessages)` resolves the `parent_tool_use_id` link against the actual stream — the bare presence of the field is not enough since the CLI persists every user prompt with a parent reference for conversation-tree chaining, which previously made reloaded prompts vanish.
- **shadcn `Collapsible` primitive** (`src/components/ui/collapsible.tsx`, new dep `@radix-ui/react-collapsible`). Thin re-export of the Radix primitive, used by every new expander (`HiddenEventsGroup`, `HiddenBlocksExpander`, `SubagentReturnedMarker`). Picked over a hand-rolled disclosure so we get keyboard / ARIA / `data-state` attributes for the open-state highlight rule for free.
- **Scroll-anchored expanders** (`src/lib/useScrollAnchor.ts`). All three Collapsibles wire `onOpenChange` through a hook that captures the trigger's `getBoundingClientRect().top` before the state mutation and, after a double `requestAnimationFrame`, adjusts the nearest scrollable ancestor's `scrollTop` by the delta. The double rAF lets the existing `ResizeObserver`-driven autoscroll fire first; the anchor then pulls the trigger back to its original viewport position so expanding never yanks the click target out of view.
- **Hook lifecycle kinds + `dropHookLifecycle` hard filter** (`src/lib/messageRenderingConfig.ts`, `src/lib/messageFilters.ts`, `src/components/settings-panels/AppearanceSettings.tsx`). New `system.hook.started` / `system.hook.response` / `system.userPromptSubmit` kinds for the SDK lifecycle events emitted around `UserPromptSubmit` / `PreToolUse` / `PostToolUse` / `Stop` hooks. Default `hiddenInCompact: true`. New hard filter `dropHookLifecycle` (default on) drops these messages entirely before the renderer ever sees them — flip off in Appearance to debug hook behavior. `filterDisplayableMessages` now actually accepts the hardFilters config (the existing UI toggles for `dropMeta` / `dropTaskLifecycle` / `dropEmptyUser` were nominal — they wrote to disk but the filter ignored them).
- **JSONL timestamp restored on reloaded sessions** (`src/components/ClaudeCodeSession.tsx`, `src/lib/synthesizeResults.ts`). Every entry in the CLI's JSONL has its own `timestamp` field; `loadSessionHistory` now maps it to `receivedAt` on both the initial load and the post-launch reload path, so the per-card timestamp footer renders on every historical message instead of being live-only. `synthesizeResultMessages` inherits the last assistant's timestamp onto the synthetic Execution Complete card so reloaded turns also show their footer time.
- **`MessageCard` shell scaffold** (`src/components/MessageCard.tsx`). New base component owning the standard chrome: card frame, accent border from kind palette, leading icon wrapper, `KindHeader` (configured `headerLabel` via Appearance), and the bottom footer with timestamp + debug raw-JSON copy button. Not yet adopted by the existing `StreamMessage.tsx` branches — landing it now so the in-flight per-branch migration to `<MessageCard kindId="..." message={message}>{body}</MessageCard>` has a stable target.
- **App icon in the titlebar** (`src/components/CustomTitlebar.tsx`). Imports `icons/icon.png` (same asset already used by `StartupIntro.tsx`) and renders it as a small 24×24 rounded square at the start of the left-side version-badge row, between the macOS traffic lights and the `GreyChrist {version}` chip.

### Changed

- **Compact-mode lock set shrinks to four boundaries** (`src/lib/messageRenderingConfig.ts`). `compactBoundaryLocked: true` now applies only to `user.prompt`, `result.success`, `result.error`, and `result.awaiting_background`. Previously locked kinds (`user.image`, `assistant.text`, `permission.request`, `summary.compaction`) become user-toggleable in Appearance — flip them hidden to merge them into the surrounding `Hidden Events` expander. `KindEditor.tsx` tooltip copy updated from "Forced visible — this kind is a turn boundary" to "Always visible — turn boundary."
- **Appearance kind tree restructured by parent message** (`src/components/settings-panels/appearance/MessageKindTree.tsx`). Replaces the `origin`-based grouping (which scattered tool result kinds under "Tool" and skill-injected user content under "System") with a tree that mirrors the actual SDK message hierarchy: Assistant message → text/thinking/tool use; User message → prompt/subagent prompt/SDK system bracket/image/system context/tool result/system reminder; System; Turn result; Other. Each row carries an explicit lock-icon badge for boundary-locked kinds, and an `EyeOff` for hidden kinds that aren't locked, so the visibility state is readable at a glance.
- **`TurnPreview` reflects the new model** (`src/components/settings-panels/appearance/TurnPreview.tsx`). The preview's collapsed marker now reads `{n} Hidden {Event|Events}: collapsed in compact mode` with the bordered (not dashed) background that matches `HiddenEventsGroup`, so what you see in the preview matches what the live timeline draws.
- **Tool-result `KindHeader` calls switched from `label` to `fallbackLabel`** (`StreamMessage.tsx`). The Edit/MultiEdit/Directory/Read result widgets used to pass `label="Edit Result"` etc., which is an explicit override that wins over the configured `headerLabel` — so customizing `tool.result.generic`'s label in Appearance had no effect on those variants. Switched to `fallbackLabel`, which only kicks in when the kind's `headerLabel` is `null`. Same fix for the `Tool Error` header on `result.error`.
- **`showUserHeader` honors the configured kind on tool-result-only cards** (`StreamMessage.tsx`). The user-message card renderer was gating `showUserHeader = !!userKindId && !isToolResultOnly`, which silently swallowed the configured `tool.result.generic` header on subagent return cards (and any other tool-result-only user message). Dropped the `!isToolResultOnly` clause and hoisted the `KindHeader` call to the top of the card body so it renders once for every variant — string content, text blocks, image blocks, and tool_result blocks alike.
- **Synthesized subagent prompt user message folded into the dispatch card** (`src/lib/messageFilters.ts`). The CLI persists a synthetic user message after each Task dispatch carrying the same prompt text that lives in the tool_use's `input.prompt`. Now filtered out so the prompt is rendered exactly once — by `TaskWidget` at the dispatch position. Detection uses the strict `isSubagentPrompt` helper so reloaded real user prompts (which the CLI also stamps with a parent_tool_use_id for tree chaining) survive.
- **Generic `system.{subtype}` fallback for unknown SDK system messages** (`StreamMessage.tsx`). Previously only `system.init` and `system.notification` had render paths — anything else (hook lifecycle events before they had registered kinds, future SDK subtypes) fell through to `null`, which meant `Hidden Events` expanders summarized as "1 system event" would reveal nothing on click. Fallback now renders a small monospace line with the subtype + any `message`/`title` field so unknown subtypes are at least visible and inspectable.

### Fixed

- **Reloaded user prompts disappeared from the timeline** (`src/lib/compactGrouping.ts`). The CLI persists typed user prompts with `content: "the prompt text"` (bare string), while the live SDK uses `content: [{type: 'text', text: '...'}]`. `isMessageFullyHidden` early-returned `true` for any non-array content, sweeping every reloaded prompt into the surrounding hidden group. Added a string-form branch: a non-empty string content returns `false` (visible).
- **Empty-rendering messages broke `Hidden Events` runs** (`src/lib/compactGrouping.ts`). Signature-only thinking blocks (`{thinking: "", signature: "..."}`) and assistant messages with empty content arrays would render to `null` but still claim a visible "single" slot in `buildCompactItems`, fragmenting an otherwise contiguous hidden run into two or three separate expanders for no reason. Both cases now return `true` from `isMessageFullyHidden` so they merge into neighboring runs as no-op fillers.
- **Tool name "Agent" missed every Task code path** (`src/lib/subagentDispatch.ts`, wired into `compactGrouping.ts`, `StreamMessage.tsx`, `messageFilters.ts`). The Claude Code CLI emits subagent dispatches under the name `Agent` while the Agent SDK emits `Task`; our checks were `toolName === "task"`, so when run through Code the JSON-blob fallback fired, no `SubagentReturnedMarker` rendered, and the messageFilters widget skip-list missed the dispatch. Centralized in `isSubagentDispatch(name)` (case-insensitive match for `task` / `agent`).

### Removed

- **`CollapsibleGroup.tsx` and its summary tests** (`src/components/CollapsibleGroup.tsx`, `src/lib/__tests__/collapsibleGroupSummary.test.ts`). Superseded by `HiddenEventsGroup` + `hiddenEventsSummary`. The two-layer "filter then group" model that produced empty placeholders is gone.
- **`filterCompactHidden`** (`src/lib/messageKind.ts`). The standalone-kind pre-filter is no longer needed — the grouper drives hiding natively via `isMessageFullyHidden`, so a hidden message lands in a `HiddenEventsGroup` instead of vanishing before grouping.

## [0.3.74] — 2026-04-30

Patch release on top of 0.3.73 with two improvements informed by live testing during yesterday's release flow. Installers remain **unsigned** for Gatekeeper purposes — first launch still requires right-click → Open.

### Added

- **Spinner stays alive across `awaiting_background` turns** (`src/lib/subagentStreams.ts`, `src/components/ClaudeCodeSession.tsx`). The iMessage-style typing bubble was bound strictly to `isLoading`, which flips false the moment the parent's turn-end result event fires — so the amber `Awaiting Background Work` card would land and the spinner would vanish even though a build was still churning in the background. New `isWaitingForBackground(subs)` helper returns true whenever any subagent has `status === 'running' && isBackground === true`. `ClaudeCodeSession` derives an `awaitingBackground` flag from its memoized subagents and ORs it into the spinner's render gate. Net effect: the spinner stays visible from dispatch through the eventual real `Execution Complete`, bridging the awaiting state without changing `isLoading` semantics (cancel button, input enabled state, etc. all unchanged).

### Fixed

- **Saved permission rules now apply live to the running session** (`electron/services/sessions/permissions.ts`). Long-standing UX bug: clicking "Save Permission" wrote the rule to `.claude/settings.local.json` (or whichever scope was selected) but the very next matching tool_use would re-prompt — even with multiple variants of the same rule on disk, even with a bare `Edit` rule that should grant everything. Confirmed via Anthropic's official Agent SDK docs that `PermissionUpdate` destinations (`userSettings` / `projectSettings` / `localSettings` / `session`) are persistence targets, not "apply-now" flags — only `'session'` folds the rule into the running query's in-memory cache. Our renderer was sending only the persistent destination, so the rule landed on disk but the live SDK process never saw it. New `augmentPermissionsWithSession()` helper now mirrors every persistent `addRules` entry with a session-destination twin before resolving the `canUseTool` promise. Matching tool_uses short-circuit `canUseTool` for the rest of the running session AND the rule survives a restart. We continue our own disk write via `persistPermissionRule` (iterating the *original* updates, not the augmented array) as belt-and-braces.

## [0.3.73] — 2026-04-30

Feature release: a new "Awaiting background work" result kind so the parent session no longer claims "Execution Complete" when its turn ended by dispatching a still-running background subagent. Also fixes a long-standing bug where the subagent progress bars at the bottom of a session would flip to "done" the instant a background dispatch was acknowledged — same root cause, healed by the same change. Installers remain **unsigned** for Gatekeeper purposes — first launch still requires right-click → Open.

### Added

- **"Open by ID…" on the project page** (`src/components/OpenSessionByIdDialog.tsx`, `src/components/TabContent.tsx`). New small button next to the session count that opens a dialog accepting a pasted Claude Code session GUID. Validates the shape (UUIDv4) before round-tripping, then calls the existing account-aware `loadSessionHistory(guid, projectId, projectPath)` to confirm the JSONL file exists. On success, opens the session in the current tab via the same code path that clicking a list row uses; on miss, shows an inline error explaining the session isn't in this project's directory (likely bound to the other account or never written). Useful when a session is in-flight and the project listing hasn't refreshed yet, or when you have a GUID from a notification/log and don't want to scroll.
- **`result.awaiting_background` kind** (`05c921b`). Sibling of `result.success` that fires when a turn ends with a still-running `Agent`/`Task` subagent dispatch (e.g. "Will be notified when verify completes"). Renders an amber `Hourglass` chip with header "Awaiting Background Work" instead of the green "Execution Complete." Detection is derived from the message stream itself — `classifyStandaloneKind` runs `deriveSubagents()` on the messages prior to the `result` event and checks for any subagent still in `running` status — because the SDK doesn't distinguish these in the result blob (`stop_reason: "end_turn"`, `terminal_reason: "completed"` are identical to a plain success). The new kind is `compactBoundaryLocked: true` so it's never hidden in compact mode, and is wired through Appearance settings (icon allow-list, fixtures, debug-label preview) like every other kind.

### Fixed

- **`run_in_background` detection generalized beyond Agent/Task** (`src/lib/subagentStreams.ts`). The previous fix gated `isBackground = true` on `block.name === 'Agent' || block.name === 'Task'`, which meant Bash with `run_in_background:true` (long-running builds, e.g. `npm run make` from the release skill) bypassed the gate entirely — the synchronous ACK tool_result still flipped the SubagentBar row to "done" the moment it landed, and the result card classifier saw no running subagents at parent-turn end so the amber `Awaiting Background Work` card never fired. Step 1 now registers a subagent for any tool_use with `input.run_in_background === true`, sets `isBackground` on it, and adds it to the orphan-detection dispatch index. Agent/Task subagents still get their `agentType` from `block.input.subagent_type` (Bash has none, falls through to the "Agent" label like before). Net effect: build dispatches finally show amber while running, and the bar row stays in `running` (animated pulse, non-dismissable) until the build's `task_notification` actually arrives.
- **Tool-result cards rendered the icon twice** (`src/components/StreamMessage.tsx`). The user-message tool_result card had a hard-coded `<Terminal>` chip on the card AND a `KindHeader showIcon` next to the label — with the default config both showed Terminal (visible duplicate); with a customized `tool.result.generic` icon the chip still showed Terminal while the header showed the custom icon (silently ignoring the customization on the chip side). Chip now uses `IconRenderer` with the configured icon, and `showIcon` is dropped from the five `tool.result.generic` `KindHeader` calls (Edit/MultiEdit/Directory/Read result widgets, plus the generic fallback). Matches the single-icon pattern used by `result.success` and `result.error`. The error-result `KindHeader` keeps `showIcon` because its `AlertCircle` is intentionally distinct from the chip's Terminal — double-signaling "tool result + errored."
- **Background subagent dispatches flipped to "completed" the instant they were dispatched** (`src/lib/subagentStreams.ts`). The SDK fires an immediate ACK tool_result for `run_in_background:true` dispatches ("Async agent launched successfully. agentId: ..."), which `deriveSubagents` step 2 was treating as completion — so subagent bars showed "done" immediately and the new `result.awaiting_background` classifier never fired. `Subagent` now carries an `isBackground` flag set from `block.input?.run_in_background === true`; step 2 skips the success-flip for background dispatches, leaving them in `running` until `task_notification` arrives. `is_error: true` ACKs (dispatch itself failed) still flip to `failed`. Two-for-one fix: subagent progress bars now stay alive for the duration of the background work, and the new amber `Hourglass` result card actually shows up.
- **Zombie subagents on reloaded old sessions** (`src/lib/subagentStreams.ts`, `src/components/SubagentBar.tsx`). With the background-dispatch fix above, sessions that were closed mid-await (parent process died before `task_notification` arrived) reopened with eternal "running" bars and ghost amber "Awaiting Background Work" cards — the dispatch was orphaned forever. `SubagentStatus` gains a fourth terminal value, `'abandoned'`, with its own `Ghost` icon and "Session ended before this returned" tooltip. Heuristic: a background subagent is marked abandoned when its turn-closing result event has any message after it (proving the parent advanced without the notification); live sessions still on the awaiting boundary stay `running` because the result is their latest message. The historical result card classifier is unaffected (it slices messages prior to the result event), so old "Awaiting Background Work" cards remain accurate while the bottom bar now correctly shows the corresponding subagent as abandoned.

## [0.3.72] — 2026-04-29

Fixup release: 0.3.71 still launch-crashed on macOS — re-signing both binaries with the same self-signed cert isn't sufficient when there's no Apple Developer Team ID. Disabling hardened runtime in the local build sidesteps Library Validation entirely. Installers remain self-signed (Gatekeeper untrusted, first launch needs right-click → Open).

### Fixed

- **Launch crash on macOS, take two** (`forge.config.ts`). 0.3.71 signed the main binary and embedded `Electron Framework` with the same self-signed `GreyChrist Local Sign` cert and assumed Library Validation would accept the pair. It didn't: macOS's policy requires both halves to share an Apple Developer *Team ID*, and self-signed certs have `TeamIdentifier=not set` — Library Validation read that as a mismatch and dyld killed the app at launch with the same "different Team IDs" error 0.3.69/0.3.70 hit. Adding `optionsForFile: () => ({ hardenedRuntime: false })` to the `osxSign` config disables hardened runtime (and therefore Library Validation) on every binary in the bundle. The app now launches and TCC grants still persist because the cert's identity hash is stable across rebuilds.

## [0.3.71] — 2026-04-29

Fixup release: 0.3.69 and 0.3.70 launch-crashed on macOS due to a code-signing regression. This release switches from ad-hoc signing to a self-signed cert so Library Validation passes, and along the way fixes the original goal of persistent TCC grants for free (no Developer ID required yet). Installers are now **self-signed** (still untrusted by Gatekeeper — first launch per build still needs right-click → Open).

### Fixed

- **Launch crash on macOS**. The ad-hoc `osxSign: { identity: '-', identityValidation: false }` config that landed in 0.3.69 caused dyld to refuse loading the embedded `Electron Framework`: `@electron/osx-sign` re-signed the main binary as `Identifier=com.greychrist.app` but left the framework with its original linker-signed `Identifier=Electron Framework`, and macOS Library Validation killed the process at launch with "Library not loaded ... different Team IDs". 0.3.70 inherited the same broken config. Both releases would have crashed on every Mac that installed them — neither was actually shipped to users.

### Changed

- **macOS code signing now uses a self-signed cert** (`forge.config.ts`). `osxSign` references a cert named `GreyChrist Local Sign` in the developer's login keychain. `@electron/osx-sign` signs the main binary AND the embedded `Electron Framework` with the same identity, so Library Validation passes and the app launches with hardened runtime intact. macOS TCC grants are keyed on the cert's identity hash (stable across rebuilds), so "Allow" clicks for App Management / Files & Folders persist — which was the original intent of the 0.3.68/0.3.69 osxSign experiment, finally working correctly.
- **Gatekeeper status unchanged.** The cert is self-signed, not Developer ID, so Gatekeeper still treats the build as untrusted. **First launch per build still needs right-click → Open.** Switching to Developer ID + notarization later requires only a one-line identity swap in `forge.config.ts` and is on the roadmap when distribution becomes worthwhile.

## [0.3.70] — 2026-04-29

Feature release: per-card debug overlay, session GUID in the context popover, and a major Appearance pass that reworks card-icon styling and brings the settings preview into fidelity with the live cards. Installers remain **unsigned** for Gatekeeper purposes — first launch still requires right-click → Open.

### Added

- **Debug overlay on cards** (`1dfe3c2`). New Settings → Appearance → Global → Debug section with a "Show message kind label on cards" toggle (off by default). When on, every card prints its raw SDK type (e.g. `result · success`, `assistant`) on the bottom-left chip and offers a copy button that puts the full message JSON on the clipboard. Useful when a card looks mis-classified ("Execution Complete" being rendered for things that aren't really results).
- **Session GUID in the context popover** (`1dfe3c2`). The context-window popover (the `Database`-icon pill in the session header) now shows the active Claude session id with a copy-to-clipboard button. Threaded from `ClaudeCodeSession.claudeSessionId` into a new `sessionId` prop on `SessionHeader`.
- **Card-icon controls in Typography editor** (`1dfe3c2`). New "Card icon" section: Size (`xs`/`sm`/`base`/`lg`/`xl`), Bordered chip on/off, and Background opacity slider (0–100). The chip uses `color-mix(in oklch, var(--color-background) X%, transparent)` for the fill so it composes correctly across light/dark themes.
- **Per-kind icon overrides** (`1dfe3c2`). `MessageKindConfig` gains optional `iconSize`, `iconBordered`, and `iconBgOpacity` fields. The KindEditor exposes each as a "Use default (X)" dropdown/switch — pick a value to override just that kind, leave on default to inherit the global. Resolution helpers in `src/lib/typographyClasses.ts` accept an optional `kindId` and walk override → global.

### Changed

- **Appearance preview now matches the live render** (`1dfe3c2`). `SamplePreview` was rebuilt to render through the same `<Card>`, `accentStyleFromEntry`, `<KindHeader>`, and `contentClassNames` primitives as `StreamMessage`. Includes a fixed sample timestamp matching `formatLocalTimestamp`'s output and the same chip wrapper / debug overlay chrome on the bottom row. Editing the icon, accent color, or typography in the editor now shows what the live cards will look like.
- **Compact accent-color and icon pickers in KindEditor** (`1dfe3c2`). The full-grid pickers (21 colors, 80+ icons) are now shadcn `<Select>` dropdowns with previews, freeing up real estate for the new per-kind icon-chrome controls.
- **Card-icon chip is now layout-stable** (`1dfe3c2`). The bordered chip uses negative margins (`-mt-1 -mx-1.5 -mb-1.5`) that exactly cancel its `p-1.5` padding, so the icon glyph holds its position relative to the card whether the chip is on or off — toggling bordered no longer reflows surrounding content.
- **Brighter chip text** (`1dfe3c2`). Bottom-row debug-label and timestamp chips now use `text-foreground/80` instead of `text-muted-foreground/70`, plus increased `pb-9` on every `<CardContent>` for breathing room above the chips.

### Fixed

- **Assistant icons now show in the preview** (`1dfe3c2`). The intermediate `SamplePreview` rewrite delegated icon rendering to `<KindHeader showIcon>`, which returns null when `headerLabel` is null — so `assistant.text`, `assistant.thinking`, and `assistant.toolUse` (all `headerLabel: null` by default) silently dropped their icons in the preview. Now the icon is rendered as a sibling of `KindHeader`, matching how the live `StreamMessage` does it.
- **Background opacity slider actually applies** (`1dfe3c2`). The first cut of the chip-bg opacity used `var(--background)`; the actual CSS variable in this project is `--color-background`, so the `color-mix()` was silently invalid and fell through to no fill. Fixed by using the right token.

## [0.3.69] — 2026-04-29

Fixup release: the `osxSign` config landed in 0.3.68 was a silent no-op — `@electron/osx-sign` validated the literal `-` identity against the macOS keychain, found nothing, and skipped signing entirely. This release sets `identityValidation: false` so ad-hoc signing actually runs. The 0.3.68 build does **not** have stable TCC grants; install this build instead. Installers remain **unsigned** for Gatekeeper purposes.

### Fixed

- **Ad-hoc osxSign now actually signs the bundle** (`e60bb96`). Adds `identityValidation: false` next to `identity: '-'` in `forge.config.ts`. Without it, `@electron/osx-sign` calls `findIdentities('-')` against the keychain, gets nothing back, and silently skips the entire signing pass — leaving the bundle with only Electron's pre-existing linker-signed Mach-O signature (`Identifier=Electron`, `Sealed Resources=none`). With it, the full bundle gets signed: main app, Electron Helpers, native `.node` addons, `node-pty`'s `spawn-helper`, and the Claude Agent SDK's per-platform binary, with `Identifier=com.greychrist.app` and properly sealed resources. macOS now has a stable CDHash to attach TCC grants to, so "Allow" clicks for App Management / Files & Folders prompts persist across launches of the same build.

## [0.3.68] — 2026-04-29

Feature release: per-session account override on the project landing page, and ad-hoc codesigning so macOS TCC grants stick across launches. Installers remain **unsigned** for Gatekeeper purposes — first launch still requires right-click → Open.

### Added

- **Per-session account override on the project landing page** (`979208e`). The auto-resolved account in the New Session card now has a "Change" button next to it. Clicking it opens the existing `AccountPickerDialog` with a session-specific title; selecting an account updates the form immediately and threads the choice through `initialSessionConfig` so `ClaudeCodeSession` seeds its `accountResolution` from it instead of re-resolving via the auto-rules. Override sticks even when the dialog's "Remember for this project" checkbox is left unchecked, so one-off session-only overrides actually take effect. Removes the redundant `({account_type})` parenthetical from the form.

### Changed

- **Ad-hoc codesign every binary in the macOS bundle** (`9f13c6e`). Adds `osxSign: { identity: '-' }` to `forge.config.ts` so `@electron/osx-sign` walks the bundle and signs the main app, Electron Helpers, native `.node` addons (better-sqlite3, node-pty), node-pty's `spawn-helper`, and the Claude Agent SDK's per-platform binary. Result: the `.app` gets a stable CDHash, so macOS persists "Allow" clicks for App Management / Files & Folders prompts across launches of the same build. Does not replace Developer ID — Gatekeeper still treats this as untrusted on first launch.

## [0.3.67] — 2026-04-29

Feature release: per-project pinned branch colors, full shadcn `<Select>` rollout across the renderer, and a context-window display fix for Opus 200K sessions. Installers remain **unsigned**.

### Added

- **Branch Colors card on the project page** (`d591b96`, `8bcff54`). New card in the right column above CLAUDE.md Memories, top-aligned with the New Session card. Pin a color per branch via a shadcn `<Select>` populated from local git branches plus a 9-swatch color picker (reused from the account editor). Persisted in a new `branch_colors` SQLite table (migration v6).
- **Auto-cycling branch chip colors** (`ea949ef`, `55b1367`). Pure resolver in `src/lib/branchColors.ts` assigns chip colors with priority: user pin → black for `main`/`master` → blue for the main folder branch → next palette color skipping anything already in use → name-hash fallback when the palette is exhausted. Worktree chips no longer collide with each other or the main folder chip.
- **`branchColors:list|upsert|delete` and `git:list-branches` IPC** (`bcb16b0`, `de642f2`, `62015f7`). New main-process services with 100% line coverage on the new code.

### Changed

- **All raw `<select>` elements migrated to shadcn `<Select>`** (`1c75607`, `36b456a`). Six in `AccountSettings`, plus one each in `Settings`, `SessionPermissionsEditor`, and `ProjectList`. App-default empty options use a `__app_default__` sentinel; placeholder behavior preserved.
- **`GitBranchBadge` is now presentational** (`55b1367`, `3cdb2af`, `b493efd`, `fd40964`). Accepts a resolved `color` and `isTrunk` from the parent. Adds a luminance check (WCAG, threshold 0.05) so near-black picks render as a "ghost" chip — translucent white bg + white text + the chosen color as a border accent — keeping the chip readable on the dark theme. Saturated picks (blue, gray, etc.) keep the same `${color}33` translucent recipe `AccountBadge` uses.
- **Shared `ColorSwatchGrid`** (`21f367b`). Extracted from `AccountSettings` to `src/components/ui/ColorSwatchGrid.tsx` for reuse.

### Fixed

- **Opus 200K context donut read against 1M** (`591caca`). The Agent SDK's `getContextUsage().maxTokens` reports the model's *maximum* supportable window (1M for Opus 4.x) regardless of which alias the session was started with — sessions started on the 200K opus alias showed e.g. 4% used at 42K instead of the actual 21% of 200K. The renderer now clamps the displayed limit to 200K when the picker model id does not contain `[1m]`, and drops the SDK-provided "Free space" slice when clamping is active so the donut math reflects the clamped budget.



Patch release: Claude Agent SDK bumped to 0.2.123. No user-visible changes. Installers remain **unsigned**.

### Changed

- **Claude Agent SDK 0.2.123** (`7d53183`).

## [0.3.65] — 2026-04-28

Feature release: hover-reveal image download button on user message images, resend button on user prompt cards, per-account usage scrape logging, and Claude Agent SDK bumped to 0.2.122. Installers remain **unsigned**.

### Added

- **Image download button** (`90b7636`). Hovering any image in a user message card reveals a `Download` icon overlay. Click saves the file as `image-<timestamp>.<ext>`. Works for both base64-embedded images (pasted) and `greychrist-file://` references.
- **Resend button on user prompt cards** (`90b7636`). A `RotateCcw` icon appears at the rightmost position of the hover-action row on user message cards. Click re-submits the full message — text and images — using the currently selected model. Suppressed on tool-result-only cards and subagent-generated prompt cards.
- **Per-account usage scrape logging** (`90b7636`). `collectEntries` now logs an `info`-level event for each account scan with entry count and full detail array. Cleans up three leftover `console.log` calls in `getStatsByAccount`.
- **LogTab source filter additions** (`90b7636`). `usage`, `usage-runner`, `updater`, and `rate-limits` sources added to the filter dropdown with distinct badge colors.

### Fixed

- **Resend with images sent only text** (`90b7636`). The base64 round-trip regex (`/.+/` without dotAll) could silently drop large image payloads. Replaced with `indexOf`-based slice parsing; send-dispatch now checks `contentBlocks.some(b => b.type === 'image')` instead of the images array.

### Changed

- **Claude Agent SDK 0.2.122** (`90b7636`).

## [0.3.64] — 2026-04-28

Housekeeping release: Wave 6 architecture audit findings logged. No user-visible changes. Installers remain **unsigned**.

### Added

- **Wave 6 architecture audit punch list** (`192255c`). Four findings queued in `TODO.md`: hooks `local` scope writing to the wrong file (P1), MCP API contract mismatches across multiple layers (P1), fragmented Claude binary resolution across subsystems (P1/P2), and usage cost computation ignoring `max`-account type (P2).

## [0.3.63] — 2026-04-27

Hotfix on top of 0.3.62: the new "rejected reset epoch" warnings turned up an obvious gap — Anthropic's CLI uses a third `Resets …` format we hadn't taught the parser. Installers remain **unsigned**.

### Fixed

- **Parse `"<Month> <Day> at <Hour>[:Min]<am|pm> (<Tz>)"` reset labels** (`8743f61`). The `/usage` CLI uses this dated form when the reset is more than ~24 hours away (typical for 7-day windows). The previous parser only knew relative (`"in 5h 23m"`) and bare-clock (`"7pm (America/New_York)"`) forms, so the dated form was rejected as `unparseable` — meaning the runner kept the prior good value via the COALESCE added in 0.3.62 but never actually captured the real reset. New `parseDateClockWithTz` accepts full and abbreviated month names, picks the year by rolling forward from observed-at when needed (so a "Jan 5" label observed in Dec correctly lands on next year), and round-trips through the target timezone so an impossible date like `Feb 30` still rejects cleanly.

## [0.3.62] — 2026-04-27

A focused infra release: one git watch per tab instead of N (project + each peer worktree share a single connection that knows about new and removed worktrees in flight), one click-to-reconnect status icon in the header in place of per-row icons, and `/usage` parsing that waits for a complete render and refuses to clobber a known-good reset time with junk. Plus the Claude Agent SDK bumped to 0.2.121 and Haiku 4.5 added to every model picker. Installers remain **unsigned**.

### Added

- **Unified `SessionGitWatcher`** (`9bb2553`). One per-tab IPC watch (`startSessionGitWatch` / `stopSessionGitWatch` / `reconnectSessionGitWatch`, channel `session-git-changed:<watchId>`) replaces the prior N per-peer `startGitBranchWatch` connections plus the standalone `startWorktreeListWatch`. The single watcher owns one `fs.watch` per known gitdir, one watcher on `<commondir>/worktrees/`, and one shared 3 s poll; per-path reads run via `Promise.allSettled` with a per-`git status` timeout so a wedged peer never blocks the cycle. Adds and removes are picked up via the worktrees-dir watcher with the poll as a backstop.
- **Header status icon at the tab level** (`9bb2553`). One `GitWatchStatusIcon` next to the project's branch badge — green when every path in the snapshot reads cleanly, red when any path reports an error, with a tooltip that lists the offending labels. Click triggers `reconnectSessionGitWatch` for the whole tab. Replaces the per-row icon variant.
- **`/usage` completeness gate** (`9bb2553`). New `isUsageOutputComplete` predicate exits the TUI-capture loop as soon as all three windows + their `Resets` lines have parsed, then waits an extra 200 ms for trailing bytes. Falls back to the existing quiet timeout when the render is partial (e.g. a CLI version that emits fewer windows).
- **Sanity-bounded reset epochs + parse logging** (`9bb2553`). `validateResetEpoch` rejects parsed reset timestamps that are in the past or implausibly far in the future (>6 h for the 5-hour window, >8 d for 7-day), with named reasons. Every `/usage` cycle now logs one `level: info` line per accepted window and `level: warn` per rejected one (raw label, parsed epoch, observed-at, reason) so format drift is visible.
- **Haiku 4.5 in every model picker** (`9bb2553`). The `MODELS` constant now lists Opus 4.7 (1M / 200K), Sonnet 4.6, and Haiku 4.5 — and the Session Start dialog and Account Settings both render from the same constant, so the four models appear consistently everywhere.

### Changed

- **`@anthropic-ai/claude-agent-sdk` 0.2.119 → 0.2.121** (`9bb2553`). Two patch releases since the previous bump.
- **Model picker drops the SDK-supplied list** (`9bb2553`). The compact / expanded model dropdowns no longer ingest `query.supportedModels()` data, which was the source of the stray "Default" label leaking into the UI. The hardcoded `MODELS` constant is the single source of truth.
- **Header row top-aligns** (`9bb2553`). The Back button, folder, branch, and worktrees columns now align to the top of the row instead of getting vertically centered against the tallest column.

### Fixed

- **`recordUtilization` no longer clobbers a good `resets_at` with `null`** (`9bb2553`). The CLI-runner upsert now uses `COALESCE(excluded.resets_at, rate_limit_snapshots.resets_at)`, matching the SDK-event path. Combined with the sanity bounds above, junky parses become "no update" rather than "overwrite with garbage."
- **Worktree row layout** (`9bb2553`). Header worktrees render as a clean column of branch badges; the per-row error indicator and the inline `AlertTriangle` inside `GitBranchBadge` are gone — error visibility lives in the single header status icon now.

### Removed

- **`startGitBranchWatch` / `stopGitBranchWatch` / `reconnectGitBranchWatch`** and **`startWorktreeListWatch` / `stopWorktreeListWatch`** (`9bb2553`). Replaced by `start_session_git_watch` and friends; the old IPC channels, preload allow-list entries, and corresponding tests were deleted (~250 lines).

## [0.3.61] — 2026-04-27

Follow-up to 0.3.60: the rate-limit pill kept showing "stale" 10 minutes after the last SDK event even after a successful manual refresh. Installers remain **unsigned**.

### Fixed

- **Rate-limit pill never refreshed from CLI-runner writes** (`198a7cc`). `recordUtilization` (the path the usage CLI runner takes) was emitting an `rate_limit_snapshot` IPC channel with no snapshot payload — but the renderer listens to `rate-limits:updated` (the prefix-allowed channel `recordEvent` uses). The DB row got a fresh `observed_at`, but the React state in `ClaudeCodeSession` held the old value and the widget's `now - observed_at > 10min` "stale" check stayed tripped. `recordUtilization` now reads the merged row back and emits `rate-limits:updated` with the same `{ account_name, snapshot }` payload shape, so manual refreshes and the 5-min auto-refresh actually update the pill.

## [0.3.60] — 2026-04-27

Fixes the PTY spawn failure introduced with the 0.3.59 usage runner. Installers remain **unsigned**.

### Fixed

- **node-pty spawn-helper missing from asar unpack** (`d728d4c`). On macOS, node-pty exec's a `spawn-helper` binary via `posix_spawnp` before forking the target process; it rewrites the helper path from `app.asar` → `app.asar.unpacked` at runtime. The asar unpack pattern only extracted `*.node` files, leaving `spawn-helper` trapped inside the archive where `posix_spawnp` fails with ENOENT. This caused "spawn failed: posix_spawnp failed." in both the usage runner and TUI-mode switching. Added `**/node-pty/**/spawn-helper` to the unpack glob.
- **Silent mode-switch errors** (`d728d4c`). TUI / SDK mode toggle failures now surface a 5-second error banner instead of silently swallowing the exception.

## [0.3.59] — 2026-04-27

Headline: a PTY-based **Usage CLI runner** that actually populates the 5-hour / 7-day rate-limit pills introduced in 0.3.57. Those pills were stuck on `?%` for most accounts because Anthropic's Agent SDK only streams `utilization` to accounts with overage unlocked at the org level. The runner sidesteps that by interactively executing `/usage` in a real Claude CLI session and parsing the TUI output. Installers remain **unsigned**.

### Added

- **Usage CLI runner** (`15b6b92`, `1d157bb`). New `electron/services/usage-runner.ts` spawns a node-pty terminal against each account's Claude CLI, waits past the welcome-screen footer + handles the workspace-trust dialog, sends `/usage`, captures + ANSI-strips the TUI output, parses the session block / per-window blocks / "What's contributing" entries, and dual-writes the parsed percentages to `rate_limit_snapshots`. Per-account in-memory cache + concurrent-call dedup. Three new IPC channels (`usage_runner.run`, `usage_runner.getLast`).
- **Reset-time epoch conversion** (`9893184`). Parser labels (`"in 5h"`, `"in 7d"`, `"9:40am (America/New_York)"`, `"7pm (America/New_York)"`) now convert to absolute epochs via a new `resets-label.ts` helper (14 unit tests). The runner writes both `utilization` and `resets_at` to the snapshot table, so the rate-limit pills finally render real countdown tails for the runner-driven 7-day window — not just the 5-hour stream-event path.
- **UsageDetailPopover** (`4b3cdd5`, `f782d6c`). Clicking either rate-limit pill opens a popover showing session cost / API-and-wall durations / tokens / cache reads-and-writes / per-window percentages with reset labels / "What's contributing" headlines.
- **Visibility-aware auto-refresh hook** (`64415a4`, `9893184`). `useUsageAutoRefresh` reads the cached runner result on mount, fires a fresh run if stale (>5 min), re-runs every 5 minutes while the tab is visible, fires once when a session transitions from `starting` to `active`, and pauses on `visibilitychange` to hidden.
- **Account `cli_path` UI** (`46036d5`, `09269e2`, `11a20c2`). Account Settings can now pin a custom Claude binary per account. New SQLite migration v4 adds the `cli_path` column. Validator probes `--version` before saving.
- **Two-column project page** (`8aeba8f`) with a sticky new-session form on the left and the project sidebar on the right.

### Changed

- **Pill labels renamed** (`9893184`). `5-hour` → "Current session", `7-day` → "Current week" — matches the language used inside the popover and inside `/usage` itself.
- **Refresh button now works** (`13c9800`). The 0.3.57 button was wired to `claude -p "/status"`, which the CLI rejects (`"/status isn't available in this environment"`). It now invokes the new runner; spinner shows immediately on click.
- **Usage Dashboard opens as a tab** (`1e0b610`) instead of as a modal, so back-navigation behaves.
- **Prompt input starts at 2 lines tall** (`75d04f2`) instead of 1.

### Fixed

- **Welcome-screen + trust-dialog detection** (`1d157bb`). Old runner heuristic was "wait for `❯` then quiet" — but the workspace-trust dialog uses `❯` as its highlight cursor, so it triggered immediately and silently sent `/usage` into the dialog. Runner now waits for the `"? for shortcuts"` footer and confirms the trust dialog once with Enter if it appears.
- **Refresh spinner showed late** (`16aa9a3`). Removed a redundant double-call to `runUsageCli` that delayed the `loading: true` flip until after the PTY had already finished.
- **Parser missed indented sections** (`198b60e`). Real TUI emits section headers at column 2; the regex was anchored at column 0. Also fixed contributing-factor entries that lead with a percentage headline rather than a colon-key.
- **`recordUtilization` preserves prior status** (`bd19351`). Snapshot upserts only touch `utilization` + `resets_at`; the SDK-reported `status` (`allowed` / `allowed_warning` / `rejected`) carries forward.

## [0.3.58] — 2026-04-27

### Added
- Per-account session defaults (model, thinking, effort, permissions) stored in account settings. Defaults seed the new-session form automatically when a project is opened under that account.
- Thinking mode selector on the new-session start form (Adaptive / Budget / Off).

### Changed
- New-session form no longer shows Config and Matched-by rows — the account badge is sufficient.

Installers remain **unsigned**.

## [0.3.57] — 2026-04-27

Adds rate-limit tracking for the 5-hour and 7-day windows in the session header, and reorganizes the header / chat-bar layout to make room for it. Anthropic's Agent SDK only emits `utilization` for accounts with overage credits unlocked at the org level, so on most accounts today the widget will show `?%` until you cross a 75/90% threshold — the countdown timer and notifications still work. Installers remain **unsigned**.

### Added

- **Rate-limit tracking service** (`ca86d1a`). New `electron/services/rate-limits.ts` captures `SDKRateLimitEvent` messages off the Agent SDK stream and persists per-account snapshots to two new SQLite tables (migration v3): `rate_limit_snapshots` keyed on `(account_name, rate_limit_type)`, and `rate_limit_fired_thresholds` for notification dedup keyed on `(account_name, rate_limit_type, window_resets_at, threshold_key)`. Notifications fire on configurable percent crossings (defaults 75/90 for the 5-hour window) and on Anthropic's own `allowed_warning` / `rejected` status signals — each firing once per window per threshold. Renderer subscribes to a new `rate-limits:updated` event channel for live updates. 26 unit tests covering snapshot upsert, threshold dedup, window roll-over, sticky merging of partial events, multi-account isolation, and settings persistence.
- **Rate-limit widget** in the session header (`ca86d1a`). New `RateLimitWidget` renders one pill per window (5-hour / 7-day) styled to match the existing `context` widget — Lucide icon, mini gradient bar, percentage, and time-to-reset tail text. Stale-state dimming when the latest snapshot is older than 10 minutes. Click-through opens the Usage Dashboard via a new `navigate-to-usage-dashboard` window event handled in `App.tsx`.
- **Rate Limits settings tab** (`ca86d1a`). New `RateLimitsSettings` panel with master notifications toggle, editable comma-separated threshold lists for the 5-hour and 7-day windows, and a separate enable for 7-day notifications (defaulted off). Stored as JSON in `app_settings` under the `rate_limit_settings` key.
- **Manual refresh button** next to the rate-limit pills, with a spinning state while it runs. **Currently non-functional** — wired to `claude -p "/status"`, which the CLI rejects with `"/status isn't available in this environment"` because slash commands aren't supported in print mode. Empirical testing also showed the SDK's streamed `rate_limit_event` itself omits `utilization` for accounts without overage unlocked at the org level. The button stays in place as scaffolding for the eventual statusline-based refresh path.

### Changed

- **Session header layout** (`ca86d1a`). Top row is now `[← Back to Project] | [folder · branch · worktrees]` (the folder/branch/worktrees pills moved up from `SessionHeader`). Bottom row is `[account] [status] [5h pill] [7d pill] [refresh] … [context] [restart]` — the restart Clear button moved down from the top header to pair with the context widget, since restart conceptually clears context. Two pre-existing top-row toggles (mode, output style) moved out of the header entirely.
- **Mode and output-style toggles** (`ca86d1a`). The SDK ↔ Terminal mode switch now sits in the chat bar above the model / effort / thinking / permission pickers (new `modeToggle` slot on `FloatingPromptInput`). The Compact ↔ Verbose output-style switch sits above the copy / MCP / plugins / permissions buttons (new `outputStyleToggle` slot). Frees the session header to be data-only.
- **`COALESCE` upsert** for rate-limit snapshots so a follow-up event with no `utilization` doesn't wipe out a prior good reading. Same for `resets_at`. Locked in by two regression tests.

## [0.3.56] — 2026-04-27

Collapses the upgrade button into a single click and surfaces an active-sessions warning *before* you click, driven by a live in-flight count broadcast from the main process. Installers remain **unsigned**.

### Added

- **Live in-flight session count** (`2f438b2`). Main process polls `listInFlightTabIds()` once a second and broadcasts to every window via `session-inflight-count`; titlebar subscribes through new `api.onSessionInFlightCount`. Drives the new warning state and stays a single source of truth that mirrors what the install gate sees.

### Changed

- **Upgrade button is now one click** (`2f438b2`). Download + install run back-to-back inside `handleUpdateClick` (the local-folder "download" is instant, so the previous two-click flow was redundant). When the live in-flight count is 0 the button is the normal "Update Available!" pill; when it's > 0 the button switches to an amber "<N> active — Install Anyway" warning pill, and clicking calls `installUpdate({ force: true })` so the SDK turns are stopped before the install runs. Main-process `waitForIdle` stays as a safety net for stale renderer state.

## [0.3.55] — 2026-04-27

Replaces the one-shot worktree enumeration with a live fs.watch on the shared gitdir's `worktrees/` so `git worktree add` / `remove` updates the header column without a project re-open. Adds end-to-end install diagnostics + collapses the upgrade button's two-click flow into one for the local-folder updater. Installers remain **unsigned**.

### Added

- **Live worktree-list watcher** (`9d9a345`). New IPC channel `start_worktree_list_watch` enumerates peer worktrees and attaches `fs.watch` to both `<commondir>/` (so `worktrees/` creation is noticed) and `<commondir>/worktrees/` (for child add/remove). Debounced 100ms; only emits `worktrees-changed:<watchId>` when the path/branch set actually changes — HEAD-only churn in the main repo doesn't trip it. Renderer reconciles peer status watches in place: new peers spin up their own `git-branch-watch`, removed peers tear down. Tests: 6 new cases covering initial list, add, remove, no-emit on HEAD-only changes, non-git, and stop().
- **Installer diagnostics** (`9d9a345`). Every step of `updater:install` (entry, params, stage, resolveTargetApp, ensureTargetWritable, waitForIdle, executeInstall, error catch) now logs to main-process stdout. `waitForIdle` prints a per-tab status snapshot on every poll, and the `updater:install-status` waiting payload carries a `tabs: [{tabId, status}]` array — so the renderer / DevTools console mirrors what main sees.

### Changed

- **Upgrade button** (`9d9a345`) chains download → install in a single click. The local-folder "download" is instant, so the previous two-click flow was redundant. State machine is unchanged; the second `installUpdate` call just runs immediately after the first transitions to `'ready'`.

## [0.3.54] — 2026-04-26

Adds a "worktrees" widget to the session header that surfaces sibling git worktrees of the open project — each shown with the same branch + changed/untracked badge as the main branch, live-updated through the existing git-watcher. Also defaults the Recent Projects table sort to Session Count desc, and extracts a shared `HeaderLabel` component so SessionHeader and the toolbar above it share one label style. Installers remain **unsigned**.

### Added

- **Worktrees column** in `SessionHeader` (`5a6540a`). New IPC channel `list_git_worktrees` enumerates peer worktrees via `git worktree list --porcelain` (realpath-normalized, queried path excluded, detached worktrees report `branch: null`). Each peer gets its own per-worktree `start_git_branch_watch`, sharing the existing watcher infrastructure for live changed/untracked counts. The column only renders when at least one peer exists, badges stack vertically, and the header row grows taller as needed. Path tooltip on each badge.
- Tests: 4 new cases in `electron/__tests__/git-watcher.test.ts` (non-git, no-peers, peer enumeration with self-exclusion both directions, detached HEAD) + 3 new IPC handler tests for `list_git_worktrees` (camelCase, snake_case, missing-param fallback). 666 → 670 tests after the change.

### Changed

- **Recent Projects table** default sort is now `Session Count ↓` instead of `Last opened ↓` — quick glance at where the active work is.
- **Header labels** ("account", "status", "folder", "branch", "worktrees", "context", "restart", "mode", "output style") now route through a shared `HeaderLabel` component exported from `SessionHeader`. Single source of truth for label styling — bumped from 9px to 11px in the process so the toolbar above the chat matches the header below it. Vertical dividers between groups now `self-stretch` so they fill whatever the row's tallest column dictates.

## [0.3.53] — 2026-04-26

Removes the in-app agent management system entirely (Claude Code's native subagents already cover the same ground without the parallel format), and replaces the Recent Projects card-list with a sortable / filterable / responsive table. Fixes a session-status bug where every session was stuck reporting `'running'` until its first turn completed. Installers remain **unsigned**.

### Removed

- **In-app agents feature** (`31184a9`). Drops the entire CRUD path, per-run lifecycle, GitHub-import flow (`anthropics/claude-code-agents` was 404'd anyway), the `.greychrist.json` format, the bundled `cc_agents/` directory, and the `agentRunRegistry`. 16 component / service / store files deleted (`Agents.tsx`, `AgentExecution*.tsx`, `AgentRunOutputViewer.tsx`, `AgentRunView.tsx`, `AgentRunsList.tsx`, `AgentsModal.tsx`, `App.cleaned.tsx`, `CCAgents.tsx`, `CreateAgent.tsx`, `GitHubAgentBrowser.tsx`, `SessionOutputViewer.tsx`, `useClaudeMessages.ts`, `outputCache.tsx`, `agentStore.ts`, `electron/services/agents.ts`, `electron/services/agent-run-registry.ts`). 25 IPC channels and 4 event prefixes (`agent-output:`, `agent-error:`, `agent-complete:`, `agent-cancelled:`) trimmed from preload + handlers. Tab union loses `'agent' | 'agents' | 'agent-execution' | 'create-agent' | 'import-agent'`. The Bot button is gone from the titlebar.
- **Sequence ID readout** in `SessionHeader` — the truncated session ID + copy button on the right of the chat header is gone. The same data is now reachable from the project's session list, where each card's session ID is itself the click-to-copy target.

### Added

- **Recent Projects table** (`Name / Path / Account / Sessions / Last opened`). Click-to-sort headers (default `Last opened ↓`), toggle direction on repeat clicks. Per-account filter dropdown — only shown when more than one account is present, falls back to `(unassigned)` for projects with no resolved account. Count next to the title shows `N of M` while a filter is active.
- **Click-to-copy session ID** on each session card in `SessionList`. Truncated 8-char tail copies the full UUID; icon swaps `Copy → Check` for 1.5s as feedback. The `e.stopPropagation()` keeps the row's "open session" handler from firing on the same click.

### Changed

- **Recent Projects layout** is now a sticky-header scrollable table inside a flex chain (`h-full flex flex-col` → `flex-1 min-h-0 overflow-y-auto`). The table claims whatever vertical space is left between the page header and the viewport bottom, so it never extends past the screen — and shrinks responsively when you resize the window. Old `(showAll, currentPage, projectsPerPage, totalPages)` pagination is removed.
- **Session status** state machine: `init` messages now flip the session to `'idle'` instead of `'running'` (only `result` and any non-init message flip to `'running'`). `sendMessage` / `sendStructuredMessage` set `'running'` eagerly so the installer's wait-for-idle gate reacts on user submit, not on first SDK echo. Without this fix every session was stuck on `'running'` until its first turn completed, and the auto-update flow blocked on tabs that were merely open.
- **`ClaudeStreamMessage` type** moved from `AgentExecution.tsx` (deleted) to `src/types/claudeStream.ts`. The ~20 importers across renderer hooks, components, and lib were rewritten en masse — no behavior change, just a stable home for the type.

### Fixed

- **Agent import-from-file IPC** (now moot since the feature was removed, but landed earlier in the same diff): `import_agent_from_file` had no main-process handler and `importAgent` only handled the flat JSON shape, never the `{ version, agent: { ... } }` bundled format that GreyChrist itself exports. Both fixed before the rip.

### Internal

- Installer's wait-for-idle gate no longer consults `agentRunRegistry`. `InstallStatus` drops `activeAgentRuns`. `CustomTitlebar` and `api.onInstallStatus` follow.
- `useTabState` interface trimmed of agent helpers (`createAgentTab`, `createAgentsTab`, `createAgentExecutionTab`, `createCreateAgentTab`, `createImportAgentTab`, `findTabByAgentRunId`, `agentTabCount`).
- 39 test files / 659 tests after the rip (was 41 / 725) — net ~70 agent-only tests removed. The `agents` and `agent_runs` SQLite tables stay in place as zombies; no migration runs.

## [0.3.52] — 2026-04-26

Adds a Lima VM viewer for inspecting and controlling local VMs and Docker containers without leaving the app, splits session status into running/idle so the auto-update gate doesn't block on open-but-quiet tabs, and tightens the SubagentBar (collapse-by-default, persistent header, scrollable list capped at half the viewport). Installers remain **unsigned**.

### Added

- **Lima VM viewer** (`00f8063`). New `'lima'` tab type with a HardDrive icon in the titlebar (next to Agents). Master/detail layout: VM cards on the left (status dot, name, color-coded status text, 2x2 metadata grid for arch/cpu/mem/disk, segmented Play/Stop bar) and Docker container cards on the right (image/status/ports stacked, same Play/Stop bar). Lifecycle is non-destructive throughout — `limactl start|stop` for VMs, `docker start|stop` for containers (no recreate, no pull). Empty state with a `brew install lima` hint when `limactl` isn't on PATH. Polled every 5s while the tab is mounted.
- **`SessionsService.listInFlightTabIds()`** (`00f8063`). Filters to tabs whose status is `'starting'`, `'running'`, or `'waiting_permission'` — used by the installer's wait-for-idle gate so it no longer blocks on tabs that are merely open and waiting on the user.
- **Continuous gradient on the context bar** in `SessionHeader`. Single green-to-orange-to-red gradient clipped from the right by `clip-path` instead of a stepwise color swap, so the bar reads its position in the warning spectrum at a glance.

### Changed

- **`SessionStatus` enum** gained `'idle'` (`00f8063`). After every `result` SDK message a session moves to `'idle'`; the next user message flips it back to `'running'`. `setMode` now accepts `'idle'` so mode toggles work between turns.
- **SubagentBar** (`00f8063`):
  - Collapsed by default; chevron toggle persists in localStorage (`greychrist.subagentBar.collapsed`).
  - Permanent header row with inline summary (`Subagents (N) · X running · Y done`) so you can see what's pending even while collapsed.
  - "Clear done" is now a real outlined button — always present, disabled when there's nothing to clear (no more layout shift as completed runs come and go).
  - List sits inside a `max-h-[50vh]` scroll container so the bar can never push more than half the viewport.
- **Context-window medium tier** in the session header swapped from yellow to orange — both the count text and (via the new gradient) the bar.

### Internal

- New `electron/services/lima.ts` with injectable `execLimactl` for tests; 18 tests in `electron/__tests__/lima.test.ts` covering happy paths, ENOENT, empty NDJSON output, malformed lines, stopped VMs, and lifecycle errors.
- New IPC channels: `lima_check_installed`, `lima_list_vms`, `lima_list_containers`, `lima_start_vm`, `lima_stop_vm`, `lima_start_container`, `lima_stop_container` (typed wrappers in `src/lib/api.ts`, allow-listed in `electron/preload.ts`).
- Installer deps switched from `listActiveTabIds` to `listInFlightTabIds`; existing tests updated to the new fixture shape.

## [0.3.51] — 2026-04-26

Redesigns the session header so the project folder, branch, and context-window readouts each get their own labeled badge — and adds a thinking-mode picker to the chat-input control row that was missing after the previous release dropped the inline pills. Installers remain **unsigned**.

### Added

- **Folder + branch badges in the session header** (`13f0bbc`). The header now shows `account / status / folder / branch / context` as labeled badges, replacing the previous permissions/effort/adaptive pills (those controls already lived in the chat-input control bar). The folder badge is the project path with `~` collapsed; the branch badge picks up a hashed color per branch (trunk stays black-on-white) and now shows working-tree counts as `+N` (`FilePen`, green) for changed files and `?N` (`FilePlus`, amber) for untracked files. Counts come from `git status --porcelain=v1 -z`, polled every 3s and refreshed on `.git/` events.
- **Thinking-mode picker** in `ControlBar` / `FloatingPromptInput` (`13f0bbc`). The bottom row already drove model / effort / permissions through `Query.set*` mid-session; now thinking is wired in too (Brain icon + dropdown matching the other pickers). Selecting `adaptive` / `budget` / `disabled` calls `api.sessionSetThinking` immediately — no session restart.

### Changed

- **All four picker dropdowns get a section title** (Model / Effort / Thinking / Permissions). Small uppercase row above the option list with a divider, matching the new badge labels in the header.
- **Picker buttons and right-side icon buttons** (Copy / MCP / Plugins / Permissions panel toggles) now share a 1px inset outline in `color-mix(in oklch, var(--color-muted-foreground) 30%, transparent)` over `bg-background`. The MCP / Plugins / Permissions toggles flip to `bg-accent` when their panel is open so the active panel is obvious without changing layout.
- **New-tab `+` button** picks up the same inset-shadow outline the active tab uses, so it reads as a sibling of the tab strip rather than a floating affordance.

### Internal

- `electron/services/git-watcher.ts` extended from branch-only to `{ branch, changed, untracked }` snapshots; tests cover clean repos, dirty repos, working-tree poll updates, and non-git directories.
- Extracted `ProjectPathBadge` and `GitBranchBadge` into `src/components/claude-code-session/` so `SessionHeader` can render them without pulling on `ClaudeCodeSession`'s render tree.
- `src/lib/api.ts` gained a `GitBranchSnapshot` type; `startGitBranchWatch` and `onGitBranchChanged` carry the new fields with defensive defaults if a payload arrives without them.

## [0.3.49] — 2026-04-26

Replaces the manual "mount DMG and drag" install path with a one-click auto-install flow: the titlebar update badge now stages the new ZIP, waits for in-flight sessions and agent runs to finish (with an "Install anyway" override), swaps `GreyChrist.app` in place via a detached helper script, and relaunches. Also lets users hide subagent prompts in Compact mode. Installers remain **unsigned**.

### Added

- **Auto-install update flow** (`ed9066a`, `838a893`, `758dbb3`, `afd529c`, `73f579d`, `cbce43f`, plus tests). Click "Install vX" in the titlebar — GreyChrist validates the new bundle, waits for active sessions/agent runs, and replaces `/Applications/GreyChrist.app` itself, then relaunches. New IPC channels `updater:install`, `updater:install-cancel`, `updater:install-status`. The "Install anyway" button force-stops in-flight work and proceeds; "Cancel" drops back to the ready-to-install state. New states `'waiting'` and `'installing'` extend the existing titlebar update-state machine.
- **Defensive shell-injection guard** in the helper-script generator (`ed9066a`). Rejects paths containing `"`, `` ` ``, `$`, `\`, newline, tab, or NUL — even though `process.execPath` and `os.tmpdir()` never produce them in practice.

### Changed

- **Updater scans for ZIP artifacts** instead of DMGs (`0abee7c`). Filename pattern is now `GreyChrist-darwin-arm64-X.Y.Z.zip` (matching Electron Forge's zip maker). The DMG is still produced by `npm run make` for users who want the manual install path.
- **Compact-mode "Subagent prompt"** is hidden by default and toggleable in Settings → Appearance (`38198b0`). Previously the kind was treated as a turn boundary and forced visible; flipping `compactBoundaryLocked` lets subagent prompts collapse into the group marker like other tool-related messages. Existing users with a saved appearance config will see the old visible-by-default behavior until they flip the switch manually.

### Fixed

- **Staged temp directory cleanup** on install failure (`ed9066a`). If `resolveTargetApp`, `waitForIdle`, or user cancel fires after `stage()` extracts the ZIP, the IPC handler now removes the staged dir before surfacing the error — previously every failed attempt leaked a directory in `$TMPDIR`.
- **Detached helper `unref()`** so Electron quits cleanly (`ed9066a`). Without unref, the parent's event loop held a reference to the still-running helper while the helper was waiting for the parent to exit — soft deadlock until the OS reaped the process. Explicit unref breaks the cycle immediately.
- **`version` propagation in the renderer's error-retry path** (`ed9066a`). The `'error'` state now carries the version string, so retry-after-failure no longer downloads a fresh ZIP and then fails install with `VersionMismatch` because the version got dropped.

### Internal

- **`SessionsService.listActiveTabIds()`** (`fad5b54`) and **`AgentRunRegistry.listActiveRunIds()` + `killAll()`** (`e360323`) — small enabler methods used by the new installer's wait-for-idle gate.
- **New `installer.ts` service** with four-step pipeline (`stage`, `resolveTargetApp`, `waitForIdle`, `executeInstall`) plus pre-quit `ensureTargetWritable` check. Covered by 14 unit tests in `electron/__tests__/installer.test.ts` and `installer-helper-script.test.ts`.

## [0.3.48] — 2026-04-25

Aligns the Compact/Verbose view toggle with the adjacent SDK/Terminal mode toggle so the two reads as one consistent control. Installers remain **unsigned**.

### Fixed

- **Compact/Verbose toggle styling** in `SessionViewToggle` (`6897104`) now uses the same container (`bg-muted/30` with `p-0.5`) and active-state treatment (`bg-background shadow-sm`) as `SessionModeToggle`, so the active/inactive coloring matches across the two adjacent toggles in the session header.

## [0.3.47] — 2026-04-25

Trims redundant chrome from the session header now that the AccountBadge popover is the single source of truth for SDK-account details. Installers remain **unsigned**.

### Changed

- **Vertical dividers in the session header** are now `bg-foreground/30` instead of `bg-border/60` — clearly visible against the muted strip background, separating the status row from the permissions, effort, and adaptive sections.

### Removed

- **Static SDK email indicator** in `SessionHeader` (`cbf733d`). The shield-icon + email pill that sat next to the session-status badges is gone — the same email (and the full SDK-reported account block) is already in the popover that opens when you click the AccountBadge. The unused `sdkIdentifier` derivation went with it.

## [0.3.46] — 2026-04-25

(0.3.45 was tagged but never built — the bump commit landed without the corresponding `package.json` version change, so the release was rolled forward to 0.3.46.)



Tab strip restyled to a shadcn pill aesthetic, per-account user-pickable icons, and a wave of polish on the session header. The account badge gains an icon + accountType inline and now opens the SDK/config/match popover. Installers remain **unsigned**.

### Added

- **Per-account Lucide icon** (`7dc1f12` → `336ad03`). New `icon` column on the `accounts` table (migration v2, idempotent). `Account.icon: string | null` threaded through service, IPC, and the renderer `Account` type. AccountSettings gets a `IconPicker` button (reuses the existing Lucide picker that custom agents use) plus a swatch-grid color picker (9 fixed colors with a custom-hex fallback). `AccountBadge` grows a `variant="compact"` mode that renders an 18×18 tinted icon-chip in the account's color, defaulting to `User` when no icon is set.
- **AccountBadge full variant** now renders the account's icon inline before the name (resolved via the new `getIcon` on `AccountsContext`), and an optional `accountType` suffix at 70% opacity (resolved via `getAccountType`) — so the standalone account-type pill in the session header is gone, the type lives inside the badge.
- **Account-details popover on the badge** (`6ed422b`). Clicking the AccountBadge now opens the SDK-account / config-dir / match-by popover that previously hung off the SDK email button. The email becomes a non-clickable status indicator (shield icon + identifier).

### Changed

- **Tab strip aesthetic** (`a7fcae8`). Active tab is a 1px-outlined rounded pill (`bg-background` + 75%-opacity muted-foreground inset border) instead of a bottom underline; dividers between tabs replaced by a 4px gap; rounded corners; height 32px → 36px; type icon 13px → 15px; font 12.5px → 14px (`text-sm`); strip background `bg-muted/40` for a clearly elevated panel. Account text-pill in the tab is replaced by the new compact icon-chip (icon resolved per account, after the title). All existing affordances retained: drag-to-reorder, status indicator (now in a fixed 14px slot), hover-revealed close, overflow scroll, keyboard shortcuts.
- **Tab persistence** (`6d92fb1`). `accountColor` and `accountIcon` now serialize alongside `accountName`, so restored tabs render with the correct chip color immediately on app launch instead of falling back to a hashed color until the next session interaction. The `project.account_name` fast-path also resolves the full account so the chip color is correct even when `listProjects` pre-attaches an account.
- **Session-status badges** (`6ed422b`). Active / Starting… / Closed are now squircle pills tinted in their state color (green / amber / red) using inline hex+alpha (`${color}33` fill / `${color}4d` border / `${color}` text) — the same pattern `AccountBadge` uses, since Tailwind v4's color-utility alpha modifiers were rendering desaturated under this theme's oklch palette.
- **AccountBadge full variant** is a 4px-radius squircle now (was a fully rounded pill) and shares the icon-chip color convention.

### Removed

- **Standalone account-type pill** in `SessionHeader` (`6ed422b`) — replaced by the inline `: <type>` suffix on the AccountBadge.

## [0.3.44] — 2026-04-25

Removes the checkpoint subsystem and fixes two rendering gaps: image-only user messages are visible again, and live subagent progress now streams into the SubagentBar expander instead of going dark mid-run. Installers remain **unsigned**.

### Added

- **Live subagent progress streaming** (`abc3bd7`). Both interactive sessions and agent executions now pass `agentProgressSummaries: true` to the Claude Agent SDK. The SDK emits periodic AI-generated `task_progress` summaries for any nested subagent dispatched via the Task tool, populating the SubagentBar expander mid-run instead of showing nothing between `task_started` and `task_notification`.

### Fixed

- **Image-only user messages stay visible in chat** (`ca4f050`). `filterDisplayableMessages` previously dropped any user message whose content array contained no text blocks, so pasting an image with no caption made the entire message disappear from the timeline. The filter now recognizes image blocks as displayable content.

### Removed

- **Checkpoint subsystem deleted** (`b6f5043`). The full timeline/checkpoint feature is gone — service, IPC, UI panels, fork dialog, and hooks (-2754 lines across 12 files). The feature was unfinished and was creating maintenance drag against the rest of the session UX. If checkpointing returns, it will be designed against the current session model rather than retrofitted onto the old one.

## [0.3.43] — 2026-04-24

Live-session permissions: rule edits made via the in-session sidebar now take effect immediately instead of waiting for a session restart. Plus a small spacing tweak so the message-card timestamp stops crowding the last line of content. Installers remain **unsigned**.

### Fixed

- **Permission rule edits apply to the live SDK session** (`8f739e2`). Previously, adding or removing a rule via the session sidebar wrote to `.claude/settings.local.json` but the running Claude Agent SDK `Query` never picked it up — `settingSources` is loaded once at session start and never re-read — so users kept getting prompted for permissions they had just allowed. The sessions service now exposes `applyPermissions(tabId, { allow, deny })`, which forwards the on-disk allow/deny union into the live session via `Query.applyFlagSettings({ permissions })`. `session_update_permission` calls it after the disk write whenever a `tabId` is provided, so rule changes from the session sidebar take effect on the next tool call. The global Settings panel (no `tabId`) still writes to disk only, taking effect on next session.
- **Message-card timestamp no longer crowds content** (`f52939a`). `CardContent` bumped from `p-4` to `p-4 pb-6` across the four message-card variants (assistant, user/tool-result, result-summary, error fallback) so the absolute-positioned timestamp at `bottom-1 right-2` has ~8px of breathing room above it.

## [0.3.42] — 2026-04-24

Large Appearance pass: every message kind's header label, icon, and accent color is now driven by the config instead of hardcoded per-component. Adds typography controls, more palette and icon options, and a personal-default save/restore workflow. Installers remain **unsigned**.

### Added

- **Configurable typography** (`a301d46`). New `typography` section on `MessageRenderingConfig` with separate header and content styles — each picks family (sans/serif/mono), size (xs/sm/base/lg), weight (normal/medium/semibold/bold), and italic on/off. `src/lib/typographyClasses.ts` maps those values to Tailwind classes; `KindHeader` and user message text read them. A new Typography card in Appearance settings (`TypographyEditor`) exposes the sliders.
- **Palette additions**: `brown` (#92400e), `chocolate` (#78350f), `tan` (#d4a574), `black` (#171717). Plus 49 new Lucide icons — including `Sparkles`, `Brain`, `Wand`, `Rocket`, `MessageCircle`, `ShieldCheck`, `Code2`, `Package`, `Star`, `Heart`, and categories for chat, status, code/tech, creative/thinking, objects, fun/personality, and misc symbols.
- **"Save as my default" + "Reset to my default"** (`a301d46`). Stored alongside the live config under a separate settings key so the user-default survives factory resets. Three buttons: save current as default, reset to your saved default (disabled until one exists), and reset to factory defaults.
- **Icon picker tooltip** — hovering any icon in the Kind Editor shows the icon's name via the app's `TooltipSimple` (200ms delay). Previously only the browser-native `title` attribute fired at ~1s.
- **Debounced save toast** — Appearance changes auto-save; an "Appearance saved" toast now fires 800ms after the last edit so rapid color-picker adjustments emit one toast instead of many.

### Changed

- **Single `KindHeader` component replaces seven inline header markups** across `StreamMessage`, `SystemInitializedWidget`, `ThinkingWidget`, and the tool-result variants. Sizes and weights are now consistent everywhere — previously "You" rendered at `text-xs font-medium` while "Execution Complete" rendered at `text-sm font-semibold`.
- **Kind Editor now spans the full editor column** — the 3-column tree/editor/sample layout collapsed to 2 columns, moving Sample to a compact preview at the top of the editor. Icon and color grids wrap across the full width instead of scrolling.
- **Assistant message header now renders** when `assistant.text.headerLabel` is set (previously the renderer never looked for one, so "Claude Code" and similar customizations were invisible).
- **`ThinkingWidget` default-expands when rendered inside a collapsed group** — the group expander represents an explicit "show me the contents" action, so hiding the thought behind a second click felt broken. In verbose mode (standalone), thinking still starts collapsed.

### Fixed

- **"1 thought" / "1 step" expanders no longer show empty content** (`a301d46`). `summarizeGroup` previously counted signature-only (empty) thinking blocks and fell back to a raw message count, but the renderer would drop those messages as null. The summary now only counts thinking blocks with non-empty text and only falls back to a step count when the group has renderable content; groups with nothing to show render nothing instead of an empty disclosure.
- **Duplicated-text suppression no longer nukes thinking/tool_use blocks** on assistant messages whose text repeats the following Execution Complete card. The renderer now skips just the duplicated text blocks and preserves the rest of the message.
- **"You" header appears on user messages** when the kind's `headerLabel` is set. The previous fix edited an unreachable second text branch in `StreamMessage.tsx`; the reachable array-content branch now renders the header correctly and the dead code was removed.

## [0.3.41] — 2026-04-24

Follow-up to the 0.3.40 Appearance fix: turning off "Hide in compact" for a standalone kind (System Initialized, notifications, results, summaries, permission requests) now actually shows that message inline in compact mode instead of leaving it buried inside a collapsed group marker. Installers remain **unsigned**.

### Fixed

- **Unhidden standalone kinds are now promoted to singles in compact mode** (`33c94b1`). In 0.3.40, `filterCompactHidden` correctly dropped kinds with `hiddenInCompact: true`, but when the toggle was off, `buildCompactItems` still treated the message as non-boundary and collapsed it into a `CollapsibleGroup` (collapsed by default), so from the user's POV the toggle did nothing. `buildCompactItems` now accepts the rendering config and — for any message whose `classifyStandaloneKind` returns a kind with `hiddenInCompact: false` — emits a top-level `single` item instead of folding it into the surrounding group. Back-compat preserved: callers that pass no config keep the old grouping. Two new unit tests in `compactGrouping.test.ts` cover both the promote-when-unhidden case and the no-config baseline.

## [0.3.40] — 2026-04-24

Fixes two bugs in the Appearance settings: the "Hidden in compact" toggle now actually affects the transcript, and the System Initialized / System Context / System Reminder widgets now follow the palette you pick instead of their old hardcoded blue/gray/yellow. Installers remain **unsigned**.

### Fixed

- **`hiddenInCompact` toggle is now wired into the compact renderer** (`ad01b27`). The setting was only read by the Appearance settings UI itself; `ClaudeCodeSession` ignored it when building the compact message list, so toggling `system.init` (or any other standalone kind) had zero visible effect. New `src/lib/messageKind.ts` introduces `classifyStandaloneKind(msg, all)` — returns a kind ID for messages whose rendering is a single unit (system init, SDK notifications, execution result, permission request, compaction summary) and `null` for mixed-content assistant/user messages (which need per-content-block rendering). `filterCompactHidden(messages, config)` drops any message whose classified kind is marked `hiddenInCompact` and isn't boundary-locked. `ClaudeCodeSession` now runs this filter before `buildCompactItems`, so compact view respects the toggle; verbose view is unchanged. 9 unit tests cover the classifier + filter, including boundary-lock defense and notification-subtype mapping.
- **System widgets follow the Appearance palette** (`ad01b27`). `SystemInitializedWidget`, `SystemContextWidget`, and `SystemReminderWidget` were hardcoded to `blue-500`, `gray-500`, and a content-keyword-driven blue/yellow/destructive scheme respectively. All three now read the palette via `useMessageRenderingConfig()` and style themselves with `accentStyleFor`/`swatchFor`, keyed to their owning kind (`system.init`, `user.systemContext`, `tool.result.systemReminder`). Severity variants in `SystemReminderWidget` additionally borrow `system.notification.warn` / `system.notification.error` palette entries when the reminder text contains "warning" or "error", so the warn/error signal stays visible under any palette.

## [0.3.39] — 2026-04-23

Bundles the 0.3.38 UX fixes with a patch bump of the Claude Agent SDK. The v0.3.38 draft was discarded in favor of this rolled-up release. Installers remain **unsigned**.

### Changed

- **`@anthropic-ai/claude-agent-sdk` upgraded to 0.2.119** (`959a0de`). Patch bump, no GreyChrist code changes required. Upstream: `excludeDynamicSections` now keeps static auto-memory instructions in the cacheable system-prompt block (only the per-user memory dir path and per-machine env values move to the first user message); long-running SDK sessions reconnect claude.ai-proxied MCP servers after transport-stream aborts; `SessionStore.append()` failures are retried 3× with short backoff before the batch is dropped and `mirror_error` is emitted. None of these surface new APIs that GreyChrist consumes — the improvements apply automatically to sessions spawned via `query()`.

## [0.3.38] — 2026-04-23

Two UX fixes that stop the app from hijacking your session. Clicking a link in the app no longer turns the window into a browser, and the permission prompt is no longer a modal that blocks every tab and window while one session waits for approval. Installers remain **unsigned**.

### Changed

- **Permission prompt is now an inline card, not a modal** (`e296726`). The old `PermissionDialog` was a `Dialog` component — blocking every tab in every window for a request belonging to a single session. Replaced with an inline `PermissionCard` docked above the composer in the waiting session only; other sessions and windows stay fully interactive. Layout: editable rule field (monospace, black background so its editability is visually obvious), a scope combobox with label + one-line description per option (**Me, Here** → `.claude/settings.local.json`, default; **Me, Everywhere** → `~/.claude/settings.json`; **Team** → `.claude/settings.json`), and a three-button row — **Deny** (red), **Save for Session** (outline; allow once, persist nothing), **Save Permission** (green; persist the edited rule at the selected scope). Card border and fill come from the palette-driven accent of the `permission.request` message kind, so Appearance settings retint it along with the stream-log entry. Pure logic (rule parse/format, suggestion builder, scope options) lives in `src/lib/permissionCardLogic.ts` with 19 unit tests.

### Fixed

- **External links no longer hijack the app window** (`c948f36`). Clicking an `http:` / `https:` link inside the renderer used to navigate the window away — effectively turning GreyChrist into a browser and losing all session state. Added `setWindowOpenHandler` (catches `target="_blank"` / `window.open`) and `will-navigate` guards on every `BrowserWindow`; decision logic lives in a pure `classifyNavigation()` helper covered by 10 unit tests. External URLs open in the OS default browser via `shell.openExternal`; internal URLs (dev-server same-origin, `file://` for packaged load, `greychrist-file://` for local assets, `about:blank`) pass through; unknown protocols (`javascript:`, `data:`) are denied.

### Added

- **`docs/permission-syntax.md`** — reference doc for Claude Code's permission-rule syntax (gitignore-style paths, `/` vs `//`, `Bash(cmd:*)` shorthand, shell-operator boundaries, MCP `mcp__server__tool` form, settings precedence, silent-filter gotchas). Links back to the upstream source at `https://code.claude.com/docs/en/permissions`. Exists to stop permissions regressions from recurring — every permission bug in 0.3.34–0.3.37 traced back to a misunderstanding of this syntax.

## [0.3.37] — 2026-04-23

Fixes a subtle rule-format bug that has made **every file-path-based "Always Allow" silently ineffective** since permission persistence shipped in 0.3.34. Installers remain **unsigned**.

### Fixed

- **`Edit(/Users/...)` rules never matched anything.** Claude Code permission rules use gitignore-style syntax with four path prefixes: `//abs`, `~/home`, `/project-rel`, and bare `rel`. A single leading `/` on an absolute-looking path is interpreted as **project-root-relative**, not absolute — so a rule like `Edit(/Users/alice/proj/src/foo.ts)` tells the matcher to look for `<project-root>/Users/alice/proj/src/foo.ts` (which doesn't exist) and never fires. GreyChrist's `createCanUseTool` fallback synthesized rules from the tool's raw `file_path` without the required `//` prefix, and `respondPermission` persisted them verbatim. Every "Always Allow" click since 0.3.34 saved a rule that looked correct but was silently ineffective — each session start re-asked for the same permission. New util `electron/services/sessions/rule-paths.ts#formatFilePathForRule(fp, projectPath, homeDir)` picks the most readable form:
  - **Inside the session's project** → project-anchored relative `/rel/path` (portable across worktrees of the same repo).
  - **Outside the project but under `$HOME`** → home-relative `~/rel/path` (survives username / machine changes — e.g. a sibling-worktree file at `/Users/greg/Repos/worktrees/WIN/WS-106/.../foo.ts` becomes `~/Repos/worktrees/WIN/WS-106/.../foo.ts`).
  - **Elsewhere** → absolute with the mandatory double slash, `//tmp/scratch.ts`.
  14 unit tests cover every branch: inside/outside project, inside/outside home, exact-root cases, trailing-slash tolerance, prefix-collision (`/proj-other` is NOT inside `/proj`; `/Users/alice2` is NOT inside `/Users/alice`), and project-wins-over-home when the project is itself under home.
  - **Existing broken rules are not rewritten.** If your `settings.local.json` or `settings.json` files already contain rules like `Edit(/Users/...)` (single slash + absolute-looking), they'll stay broken. Manual fix: prepend another `/` to each one (`"Edit(/Users/...` → `"Edit(//Users/...`), or rewrite to project-relative (`Edit(/.claude/commands/**)`) or home-relative (`Edit(~/Repos/worktrees/WIN/**)`). Going forward, GreyChrist will suggest the correct form automatically.

## [0.3.36] — 2026-04-22

New **Appearance** settings tab lets you retint every message type in the session view and toggle compact-mode visibility, with live preview and a full-turn compact-vs-verbose preview. Typing-indicator bubble no longer sits ~280px to the right of the other cards. Installers remain **unsigned**.

### Added

- **Configurable message rendering — new Settings → Appearance tab** (`f6310e8`). All ~20 distinct message kinds in the session view (user prompts, assistant text, tool use, tool results, subagent prompts, system init, SDK notifications, Execution Complete/Failed, permission requests, compaction summaries) now pull their accent color from a user-editable config. Master-detail UI: kind tree on the left (grouped by origin: User / Assistant / Tool / System / Subagent), per-kind editor in the middle (icon picker from an allow-listed Lucide set, palette-name color selector, header-label override, hide-in-compact toggle — locked for boundary kinds), live sample card on the right. A separate "Turn preview" panel flips between compact and verbose on a canned fake turn so you can see the grouping behavior without leaving Settings.
- **Expanded palette.** Added eight new color options on top of the existing set: purple, orange, teal, pink, indigo, cyan, yellow, lime. Each palette name is a single source of truth — edit the swatch once and every kind assigned to that name retints coherently.
- **Live application without restart.** New `MessageRenderingProvider` context loads the config on app start and broadcasts edits to `StreamMessage` in real time, so changes in Settings apply to the running session on the next render. Config persists to `app_settings` under key `message_rendering_config` (JSON, schema-drift tolerant — unknown kinds and palette keys are silently dropped, missing fields fall back to defaults). Hard-filter toggles (drop meta / drop task-lifecycle / drop empty-user) and import/export/reset are exposed in the Global section.
- **Design reference at `docs/message-rendering-config.yaml`.** Captures the full schema that informed the data model — one block per message kind listing match discriminators, classification (origin / isBoundary / isMeta), visual fields, compact behavior, and widget dispatch for per-tool cards. Useful when adding a new message kind.

### Fixed

- **Typing indicator aligned with message cards** (`6101eb3`). The "✶ Plotting…" bubble had its own `w-full max-w-6xl mx-auto px-4` wrapper on top of the parent content's `w-full px-4`. In wide viewports the `max-w-6xl mx-auto` centering pushed it ~280px right of every other card; on any viewport it picked up an extra 16px of left padding. Dropping the redundant wrapper puts the typing bubble flush with user/assistant cards on the same left edge.
- **Card style merge.** `components/ui/card.tsx` was overwriting its own default `{ borderColor, backgroundColor, color }` style whenever a caller passed `style={...}`. Now it spreads caller-supplied style over the defaults, so callers can tint borders/backgrounds without losing the text color fallback. No behavior change for existing callers that didn't pass a style.

## [0.3.35] — 2026-04-22

Sibling git worktrees are now auto-admitted to the SDK sandbox at session start, so `/work-on-ticket`-style flows that create a feature worktree and edit inside it no longer trip "Path is outside allowed working directories" on every write. Installers remain **unsigned**.

### Fixed

- **"Path is outside allowed working directories" fired for every cross-worktree write.** The Agent SDK enforces a working-directory sandbox that's independent of `permissions.allow` rules — a `Write(/.../worktrees/<repo>/**)` entry in `settings.local.json` does not open the sandbox for paths outside the session's CWD. So a session rooted at `~/Repos/personal/<repo>/` (main checkout) kept tripping the Permission Required dialog on writes into `~/Repos/personal/worktrees/<repo>/<feature>/`, no matter how many rules you added. At session start we now shell out to `git -C <cwd> worktree list --porcelain`, parse the output, filter out the cwd itself + any stale paths, and pass the remaining registered worktree paths as `options.additionalDirectories`. Discovery is fire-and-forget on failure (not a git repo, git missing, timeout) — returns `[]` and leaves the session unchanged.
  - New service: `electron/services/git-worktrees.ts` with `discoverWorktrees(cwd)` + a pure `parseWorktreeListPorcelain(output)` parser. 11 unit tests covering canonical output, detached HEADs, bare + locked worktrees, dedup, stale-path filtering, and both git-errors (non-repo + ENOENT).
  - Logged per session-start: `admitting N sibling worktree(s)` with the path list in metadata, so you can confirm which worktrees were admitted.

## [0.3.34] — 2026-04-22

Skill invocations now render distinctly in the chat transcript, drag-dropped images actually land in the prompt, the Permission Required dialog both pre-fills a sensible rule and persists the save, and every message card carries a local-time timestamp. Installers remain **unsigned**.

### Added

- **Skill-injected messages render as a purple Sparkles card** (`995c84a`). When Claude invokes the `Skill` tool, the SDK re-injects the skill's `SKILL.md` body as a user-role message. Previously it was indistinguishable from a prompt the user actually typed (same blue `User` icon and tint). The new branch in `StreamMessage.tsx` detects the injection by walking back to the matching `tool_use`, renders a `border-purple-500/30` card with a `Sparkles` icon and a `Skill: <name>` header, and — in Compact view — collapses the body into the preceding tool group so the transcript stays readable. New util `src/lib/skillDetection.ts` with 6 tests; `compactGrouping.ts` no longer treats the injected body as a boundary; `CollapsibleGroup` now emits a `Skill: <name>` action label in group summaries.
- **Per-card timestamp on every message** (`13fbd47`, `e6f8b9e`). Each message card now shows a dimmed bottom-right timestamp formatted as `M/D/YY H:MM:SS AM/PM` in the user's local timezone — covers assistant messages, user prompts (both typed and streamed back from the SDK), Execution Complete / Failed cards, and the error fallback. Main process stamps live SDK messages with `receivedAt` (ISO) as they arrive in `listenToMessages`; optimistic user-message append in `useSendPrompt` stamps its own. Reloaded-from-JSONL messages show nothing (the SDK's session history has no per-message timestamp; an honest blank beats a misleading load-time stamp). Hover reveals the raw ISO.
- **Shared `formatDurationMs` helper** (`e6f8b9e`). Durations over a minute now read as `1m 15.55s` instead of `75.55s`, and above an hour as `1h 5m 22.00s`. Replaces five inline `toFixed(2)` sites (StreamMessage Execution Complete, AgentExecution + AgentRunOutputViewer markdown exports, AgentRunView badge, Agents run row).

### Removed

- **Floating scroll-to-top / scroll-to-bottom FAB.** 68 lines of `motion.div` + `Button` + `TooltipSimple` JSX in the bottom-right of `ClaudeCodeSession` — never load-bearing, and the virtualizer scroll was buggy enough that clicking it sometimes did nothing. Built-in scrolling is sufficient.

### Changed

- **Claude Agent SDK bumped to 0.2.118.** Parity with Claude Code 2.1.118. Adds `Options.managedSettings` for embedders to pass policy-tier settings to the spawned CLI in-memory (honored below IT-controlled managed sources). GreyChrist doesn't use it yet; no API surface touched by this repo changed.

### Fixed

- **Permission Required dialog opened with an empty rule row** (`93565fb`). When the Agent SDK returned a suggestion with an empty `rules` array (or no suggestion at all for tools we hadn't special-cased), `PermissionDialog.getRuleString()` produced `''` and rendered a blank row — you had to type the rule from scratch. `createCanUseTool` in `electron/services/sessions/permissions.ts` now synthesizes a default rule for `Bash` / `Read` / `Write` / `Edit` / `MultiEdit` / `NotebookEdit` / `Glob` / `Grep` / `WebFetch` (with a `domain:<host>` form pulled from the URL), falling back to the bare tool name so no row is ever blank. The dialog has a second-layer safety net too: if a suggestion somehow still has no rule, it prefills with `toolName`.
- **"Always Allow" didn't write to `.claude/settings.local.json`** (`93565fb`). `respondPermission` only handed the rules to the SDK via `updatedPermissions`; there was no explicit disk write on our side, so when the SDK didn't persist a rule itself the save silently evaporated. `createSessionsService` now accepts an optional `persistPermissionRule` callback, and main.ts wires it to `permissionsIOService.updatePermission`. Every non-`session` destination is written to the right file (`user` → `<configDir>/settings.json`, `project` → `<projectPath>/.claude/settings.json`, `local` → `<projectPath>/.claude/settings.local.json`), wrapped in try/catch so a write failure can't break the allow response. 4 new `sessions.test.ts` cases cover: persists on allow, maps the three scopes, skips `session`, skips on deny.
- **Images dragged onto the chat input silently disappeared** (`e3c1ab9`). Electron 32+ removed `File.path` from the renderer for security, so `(file as any).path` was `undefined` for every dropped file — the OS cursor showed a `+` because our `dragenter` listener fired, but the drop produced nothing. `useImageDropZone` now uses `FileReader.readAsDataURL` (same path as paste) and pushes the result into the existing `pastedImages` base64 array. Works for Finder, macOS screenshots, browser drags, Slack, Figma — anywhere an `image/*` blob comes from.
- **node-addon-api missing from the packaged app broke node-pty's rebuild** (`435922a`). `node-pty`'s `binding.gyp` needs `node-addon-api` at rebuild time. `forge.config.ts`'s `packageAfterCopy` copied `node-pty` but not its transitive header dep, so `electron-rebuild` inside the packaged app threw `Cannot find module 'node-addon-api'`. Added to the copy list. Landed after the v0.3.33 tag but was used to build the v0.3.33 DMG/ZIP locally.

## [0.3.33] — 2026-04-22

Big one: each session now has a **SDK / Terminal mode toggle**. SDK mode is the existing custom UI; Terminal mode drops you into the full Claude Code TUI (every slash command, plugin, `/model`, etc.) on the same conversation. Switch back and forth freely between turns — both sides read and write the same JSONL file. The Compact / Verbose toggle and the mode toggle now live on the project header row; the broken Usage button has been removed. Installers remain **unsigned**.

### Added

- **SDK ↔ Terminal mode toggle per session** (`ab7e996`, `40f8296`, `6b844bd`, `7423bb2`, `9840caf`, `ce4c0b6`, `becbfa3`, `2d43302`, `f243604`). Clicking **Terminal** in the project header cleanly closes the SDK query, spawns `claude --resume <sessionId>` in a `node-pty` terminal rendered via `xterm.js` + the fit addon, and forwards `CLAUDE_CONFIG_DIR` so multi-account routing survives the handoff. `/exit` in the TUI auto-reverts to SDK mode; manual switching works the same way. The idle gate only blocks during `waiting_permission` and on dead sessions — switching is allowed during the transient `starting` window too. Conversation persists because both surfaces read/write the same session JSONL.
- **Mode + view toggles moved to the project-header row** (`f5138c6`). Adjacent to the Back / path / branch controls at the top of the session, right-aligned. The Usage popover button (`BarChart3`) that used to live there has been deleted — it didn't work. `getCliUsage` is retained in the main-process service (no other callers for now, but unused is cheaper than the wrong thing).
- **TuiSession service with full node-pty lifecycle** (`ab7e996`, `2228212`, `dbc080f`). `electron/services/sessions/tui.ts` owns spawn / write / resize / kill / onData / onExit. Disposables from `pty.onData` / `pty.onExit` are collected and disposed in `kill()` so listeners can't outlive the pty. Covered by 4 tests.

### Fixed

- **TUI-mode turns invisible in SDK view after return** (`cfe9f42`). A message sent in Terminal mode wrote to the JSONL file but never flowed through our `claude-output` event stream, so `messages[]` in the renderer missed it. Every TUI→SDK mode flip now reloads the session history from the JSONL via `api.loadSessionHistory` and replaces `messages[]`. Ref-indirected so the event subscription effect can stay `[]` while reading fresh `claudeSessionId` / `projectId` / `projectPath`.
- **Session shown as "Starting…" after returning from Terminal mode until the first prompt** (`be40e04`). Two culprits: the `listenToMessages` error path emitted `claude-complete` without the mode guard, so a throw during `query.close()` wiped the renderer's `isSessionActive` flag; and the renderer never re-asserted active on `session-mode:<tabId>` events. The error path is now guarded the same way the normal-close path is, and the mode event now sets `isSessionActive=true` — the badge stays "Active" across the flip.
- **Mode toggle stuck disabled forever** (`2e758ec`). `isSessionStarting` never resets once a session is running — it only flips false on `claude-complete`. The toggle gate relied on it and therefore was always disabled. `isSessionActive` alone already means the SDK is warm and responsive; dropped the redundant check.
- **`setMode("tui")` rejected during the transient post-restart window** (`1c118e6`). After TUI→SDK, `restartQuery` sets `handle.status = 'starting'` until the first SDK message arrives. The gate only accepted `'running'`, so the user could not flip back to Terminal without first sending a prompt. Gate now accepts both `'starting'` and `'running'`; permission / stopped / error states still block.
- **`stop()` orphaned the TUI pty** (`567abcc`). When the tab was closed, `stop()` tore down the SDK handle but never called `handle.tuiDetach?.()`, leaving the spawned `claude` process running. `stopAll()` cascades through `stop()`, so both paths are now covered.
- **node-pty failed to load in the packaged / bundled main process** (`cbf8070`). Rollup was bundling `node-pty` into `main.js`, which broke its runtime dynamic `require('./prebuilds/darwin-arm64/pty.node')` — the app couldn't start at all. Externalized alongside `better-sqlite3` in `vite.main.config.ts`.
- **node-pty verification in `rebuild:electron` threw on missing directory** (`15af2a1`). The inline verifier called `readdirSync('./node_modules/node-pty/bin')` without try/catch. Now matches the `better-sqlite3` half: wrapped, clean error message, consistent exit code.
- **forge `afterCopy` swallowed rebuild failures** (`15af2a1`). The catch block called `callback()` with no argument after logging, so a broken rebuild silently produced a shippable package. Propagates the error now.

### Changed

- **Dependency additions for TUI mode** (`c86acb1`). `node-pty@^1.1.0`, `@xterm/xterm@^6.0.0`, `@xterm/addon-fit@^0.11.0`. `node-pty` joins `better-sqlite3` as a native module — the `rebuild:electron`, `prestart`, and three `pretest*` scripts now rebuild both, and `forge.config.ts` copies + rebuilds both when packaging. `asar.unpack` pattern extended to include `**/node-pty/**/*.node`.
- **Session handle carries mode state** (`40f8296`). New `SessionMode = 'sdk' | 'tui'` type, new `mode`, `tui`, `tuiDetach` fields on `SessionHandle`, four new methods on `SessionsService` (`setMode`, `tuiWrite`, `tuiResize`, `getMode`). `listenToMessages` skips its normal-close cleanup when `handle.mode === 'tui'` so a deliberate SDK query close during a TUI handoff doesn't wipe the session handle.
- **IPC surface for mode switching** (`ce4c0b6`, `a1dee82`). New invoke channels `session_set_mode`, `session_tui_write`, `session_tui_resize` and event channels `session-mode:<tabId>`, `session-tui-data:<tabId>`, `session-tui-exit:<tabId>` (covered by the existing `session-` event prefix). Handlers apply the dual-key convention (`p?.mode ?? p?.session_mode`, etc.).

### Removed

- **Titlebar Usage button + `onUsageClick` prop path** (`3099f25`). The titlebar path was the first wrong location for the toggles and it's not needed any more; the broken button is gone from `CustomTitlebar`, along with its `BarChart3` import and the `onUsageClick` props in `App.tsx`. `UsageDashboard` view and `createUsageTab` are still wired for future reachability.

## [0.3.32] — 2026-04-21

Permission events now surface in the Logs tab, log search covers metadata and category, and the bundled Claude Agent SDK is bumped to 0.2.117. Installers remain **unsigned**.

### Fixed

- **"Always Allow" persistence was invisible** (`8ccdbbd`). Permission decisions were only written to `/tmp/gc-perm-debug.log` via `fs.appendFileSync`, so nothing showed up in the LogTab and you couldn't tell whether a rule had been saved. `canUseTool` in `electron/services/sessions/permissions.ts` now writes `permission.request` and `permission.decision` entries through the `LoggingService` with `category='permission'`. Decision metadata includes `persisted: true/false`, `destination`, and the saved rules so you can verify at a glance. The stale `setTimeout(1000)` file-read verify hack is gone — the plumbing tests already confirm `updatedPermissions` reaches the SDK.
- **`localSettings` missing from the `PermissionDecision` destination union** (`8ccdbbd`). The `PermissionDialog` defaults new rule suggestions to `localSettings`, but the TypeScript union in `electron/services/sessions/types.ts` only listed `session | projectSettings | userSettings`. Added `localSettings`.

### Changed

- **Log search now matches message, metadata, and category** (`8ccdbbd`). Previously `search` in `electron/services/logging.ts` only matched the `message` column, so permission events (and any structured event whose interesting detail lives in `metadata`) weren't filterable. The query now does `(message LIKE ? OR metadata LIKE ? OR category LIKE ?)`; no renderer change needed.
- **Claude Agent SDK bumped to 0.2.117** (`0c7a803`). Parity with Claude Code 2.1.117. Relevant to GreyChrist: Opus 4.7 sessions no longer show inflated `/context` percentages (the SDK was computing against a 200K window instead of Opus 4.7's native 1M), concurrent MCP server connect at startup, `reload_plugins` no longer reconnects user MCP servers serially, and MCP `elicitation/create` no longer auto-cancels in print/SDK mode when the server finishes connecting mid-turn. No breaking API changes in our `query()` / `canUseTool` paths.

### Removed

- **Dead `src/components/PermissionPrompt.tsx`** (`8ccdbbd`). The live dialog is `PermissionDialog.tsx` (rendered by `ClaudeCodeSession`) and has been for a while; the stale `PermissionPrompt` component was never imported and its misleading in-memory-only "Always Allow" implementation was a real-world diagnostic detour when investigating this release's permission-persistence report.

### Tests

- 4 new `logging.test.ts` cases covering metadata search, category search, message-only still working, and `count()` respecting the broadened search.
- 4 new `sessions.test.ts` cases covering `permission.request` logged, and `permission.decision` logged for allow-session / allow-saved / deny.
- `permissions.ts` 95.08% line coverage, `logging.ts` 96.66% line coverage. Suite: 563 passed, 1 skipped.

## [0.3.31] — 2026-04-21

Single-fix patch: Cmd+R no longer reloads the app. Installers remain **unsigned**.

### Fixed

- **Cmd+R and Cmd+Shift+R no longer reload the window** (`7a87819`). Electron's default `viewMenu` role bound these accelerators to Reload / Force Reload, which would wipe the streaming state, session log, and any unsaved input of an in-flight Claude session. `installAppMenu()` in `electron/main.ts` now builds a custom View submenu that keeps Toggle DevTools, the zoom controls, and fullscreen but omits both reload entries — so Cmd+R is a no-op.

## [0.3.30] — 2026-04-21

Fixes the Referenced SDK titlebar badge going blank in packaged builds, slims the titlebar dropdown, and prunes unused theme options. Installers remain **unsigned**.

### Fixed

- **Referenced SDK badge was blank in packaged app** (`f23caf5`). The runtime `fs` read of `node_modules/@anthropic-ai/claude-agent-sdk/package.json` fails in release builds because Vite tree-shakes the SDK into `main.js` and its `package.json` isn't shipped as a loose file. The SDK version is now baked into the main bundle at build time via a `__GREYCHRIST_REFERENCED_SDK_VERSION__` define in `vite.main.config.ts`, with the runtime fs read kept as a dev fallback.
- **Empty pill rendered next to "Claude Installation" in General Settings** (`f23caf5`). The simplified `ClaudeVersionSelector` layout was rendering a `<Badge>` keyed on `installation.installation_type`, but the main-process `listInstallations()` in `electron/services/claude-binary.ts` never populates that field — so the badge showed as a blank rectangle. Removed the badge; the installation source/version are already visible in the row below.

### Changed

- **Titlebar dropdown no longer lists CLAUDE.md or MCP Servers** (`f23caf5`). Both are reachable elsewhere (project actions / session sidebar panels); the dropdown now shows only Check for Updates and About. `App.tsx` drops the now-unused `onClaudeClick` / `onMCPClick` props on `CustomTitlebar`.
- **Theme system now offers only Gray and Light** (`f23caf5`). Dropped the unused `dark`, `white`, and `custom` themes and the whole custom-color editor from General Settings. Legacy stored preferences normalize to Gray; stale inline `--color-*` CSS variables from the old custom theme are cleared on every theme apply so they can't linger. The Gray / Light toggle in General Settings replaces the previous four-way switcher.
- **Light-theme contrast polish on session header and ControlBar pills** (`f23caf5`). Effort / thinking / permission label colors shifted from `-500` to `-600` weights; the permission, effort, and adaptive badges in `SessionHeader` now carry an explicit `border` + `bg-foreground/10` so the pill shape stays visible against light backgrounds. The account-type chip picks up the same border/bg treatment and only renders when there's a value.
- **Current SDK badge shows a spinner while the npm version fetch is in flight** (`f23caf5`). The badge previously read `—` until the first fetch resolved; it now starts in a checking state, and the dropdown's Check for Updates button refreshes the SDK badge too (previously only the app-update check ran).

## [0.3.29] — 2026-04-21

Adds SDK-version visibility in the titlebar, routes OS notification clicks to the originating tab, and makes the session header's branch badge update live when you switch branches outside the app. Installers remain **unsigned**.

### Added

- **Titlebar now shows three version badges: GreyChrist, Referenced SDK, Current SDK** (`0181cbd`). The Referenced badge reads `@anthropic-ai/claude-agent-sdk`'s version directly from the installed `node_modules/@anthropic-ai/claude-agent-sdk/package.json` (the exact pinned version, not the caret range in `package.json`). The Current badge polls `https://registry.npmjs.org/@anthropic-ai/claude-agent-sdk/latest` on launch and every 60 minutes after; it renders green when it matches Referenced, red when a newer SDK has shipped, or neutral `—` when offline. Tooltips explain each state. Implemented as a new `sdk-version` service (`electron/services/sdk-version.ts`) with two IPC channels and 7 unit tests.
- **Clicking a macOS notification now opens the tab that produced it** (`0181cbd`). `NotificationsService.show()` gained an optional `{ tabId }` payload that's forwarded to the click handler; on click the main process emits a `notification-clicked` event and `TabProvider` calls `setActiveTab(tabId)` if that tab still exists. The four session call sites (`lifecycle.ts`, `permissions.ts` twice, `hooks.ts`) all pass the current tabId through. If the tab was closed between fire and click, the window still focuses but no tab switch happens.
- **Session header's branch badge live-updates on external `git checkout`** (`0181cbd`). New `git-watcher` service (`electron/services/git-watcher.ts`) watches `<projectPath>/.git` via `fs.watch`, resolves `.git`-as-file for worktrees/submodules, debounces bursts by 50ms, and emits short SHAs for detached HEAD. `ClaudeCodeSession` subscribes via a pair of `start_git_branch_watch` / `stop_git_branch_watch` IPC channels plus a per-watcher `git-branch-changed:<watchId>` event. Watchers dispose on app quit.

### Changed

- **Branch badge visual treatment** (`0181cbd`). `main`/`master` render solid black with white text and a border; any other branch gets a deterministic color from a six-entry palette keyed off the branch name, matching the account-badge fallback palette. Keeps the existing monospace font and `GitBranch` icon.
- **Titlebar version badges use the same squircle shape as the branch badge** (`0181cbd`). Account badges remain pills.

## [0.3.28] — 2026-04-20

Adds a Plugins side panel alongside the existing MCP Servers panel and reworks the MCP panel to group by scope with richer per-server details. Also bumps the Claude Agent SDK to 0.2.116. Installers remain **unsigned**.

### Added

- **Plugins panel in the session sidebar, sibling to the MCP Servers panel** (`3cc75db`). New `Package`-icon button on the session toolbar opens a slide-in panel that lists every plugin the SDK reports for the active session. Each row shows name, version, marketplace source, and description; expanding a row reveals scope, author (name + email), full path, and the marketplace id. Plugins are grouped by inferred scope (User / Project / Local / Other) — scope is derived from the plugin's path vs. the session's `configDir` and `projectPath`. Powered by a new `session_plugins` IPC channel that calls the SDK's `query.reloadPlugins()`, enriches each entry by reading `<path>/.claude-plugin/plugin.json` for `version` / `description` / `author`, and caches the result per tab so reopening the panel doesn't re-trigger a reload. The panel's refresh button forces a live fetch.

### Changed

- **MCP Servers panel now groups by scope and promotes key fields to the row header** (`3cc75db`). Servers are grouped under User / Project / Local / claude.ai / Managed / Other headings (sorted in that order). The row header now shows name, `v<version>` from the SDK's `serverInfo`, and a transport-type badge (`HTTP` / `STDIO`). The expanded details pane is a labeled key/value list — Scope, Version, Command + args, URL, Env (keys only; values redacted), and Tools — instead of the ad-hoc text blobs from before.
- **Bumped `@anthropic-ai/claude-agent-sdk` from 0.2.114 to 0.2.116** (`ffacf39`). Upstream patch bump for parity with Claude Code v2.1.116. No API changes affecting our `query()` consumers in `electron/services/sessions/`, `electron/services/agents.ts`, or `electron/services/mcp.ts`.

## [0.3.27] — 2026-04-20

Fixes MCP servers silently disabled in every session since v0.3.0-era, and makes the session-status badge honest about the Claude Code 0.2.114 control-channel warmup delay. Installers remain **unsigned**.

### Fixed

- **MCP servers defined in `~/.claude.json` and `.mcp.json` no longer silently disappear from sessions and agent runs** (`ce15fd8`). `electron/services/sessions/lifecycle.ts` and `electron/services/agents.ts` were passing `strictMcpConfig: true` intending the SDK JSDoc's "invalid MCP configs become hard errors instead of warnings" behavior. The underlying Claude CLI `--strict-mcp-config` flag actually means "only use MCP servers from `--mcp-config`, ignore every other source" — so with no `mcpConfig` passed programmatically, user-scope (`claude_ai_Atlassian` etc.) and project-scope MCP servers were getting ignored by the CLI entirely, and `enableAllProjectMcpServers: true` couldn't override it. Removed the flag from both call sites; flipped the two tests that were pinning the buggy behavior to assert it stays falsy, so this can't silently regress again.
- **Session-status badge in `SessionHeader` now distinguishes three states: Starting… (amber, pulsing) / Active (green) / Closed (red)** (`b893bea`). Claude Code CLI 0.2.114's control channel (`accountInfo`, `mcpServerStatus`, `supportedCommands`, `contextUsage`) doesn't answer queries until the subprocess has processed a first user message. The old two-state badge went straight from `undefined` to "Closed" and stayed there until the first prompt, even though the session handle in main was alive. Split `persistentSessionRef` into `isSessionStarting` + `isSessionActive` React state so the badge tracks reality: Starting… fires when `api.startSession` kicks off, Active fires only when `fetchInitInfo` gets a real control-channel response, Closed fires on `claude-complete` / cancel fallback / force-send-from-queue.
- **MCP panel no longer stays stuck on "No MCP servers active" when opened right after Start** (`b893bea`). `SessionMCPStatus` now polls `sessionMcpServerStatus` every 2 s until it gets a non-empty result or the panel unmounts (was a single-shot fetch). So when the SDK control channel finally answers — which happens post-first-prompt in 0.2.114 — the panel picks it up automatically instead of requiring a Refresh click.
- **Chat view no longer looks blank between Start and first prompt** (`b893bea`). `useSessionLifecycle` now synthesizes a `system:init` message (model, cwd, standard tool list) the moment `api.startSession` resolves, instead of waiting for the hanging `sessionAccountInfo` call to return before showing anything. `fetchInitInfo` then merges MCP tool names into that existing init message in-place via a new `upsertInitMessage` helper once the control channel responds, replacing the dedup-skip path that used to drop MCP tools on the floor.
- **`fetchInitInfo` no longer pins the retry loop on a hung first `await`** (`b893bea`). `api.sessionAccountInfo` is now wrapped in a 2 s `Promise.race` timeout (was unbounded, so the control-channel hang meant the retry loop never iterated), and polls indefinitely while `isMountedRef` is true, so late warmups after the first prompt still populate.
- **Auto-start promise rejections are surfaced to devtools** (`b893bea`). `ClaudeCodeSession`'s mount effect now chains `.catch(console.error)` on both the rebind-then-resume path and the fresh-start path, so silent failures during auto-start show up instead of disappearing into unhandled rejections.

## [0.3.26] — 2026-04-20

Upgrades `@anthropic-ai/claude-agent-sdk` to 0.2.114 and teaches the Electron Forge build about the SDK's new per-platform native binary so packaged apps stay self-contained. Installers remain **unsigned**.

### Changed

- **Bumped `@anthropic-ai/claude-agent-sdk` from 0.2.112 to 0.2.114** (`f7600c7`). The SDK's 0.2.113 release stopped bundling its CLI in JavaScript and instead spawns a per-platform native binary shipped in an optional sibling package (e.g. `@anthropic-ai/claude-agent-sdk-darwin-arm64`). It also reverted `options.env` to replace `process.env` instead of overlaying it — no behavior change for us since all three `query()` call sites already pass `{ ...process.env, CLAUDE_CONFIG_DIR }`. Also picks up the new additive APIs (`sessionStore`, `deleteSession`, `title`, OTel trace-context propagation) even though we don't use them yet.
- **`forge.config.ts` now copies the SDK's per-platform binary subpackage(s) into the packaged app and `asarUnpack`s them** (`f7600c7`). Without this, `npm run make` builds would ship an SDK that couldn't find its own CLI for fresh-install users who don't have Claude Code on their PATH. A new `copySdkPlatformBinaries()` helper walks `node_modules/@anthropic-ai/claude-agent-sdk-*` during `afterCopy`; the `asar.unpack` glob now lifts both `better-sqlite3` `.node` addons and the SDK's native binary out of `app.asar` so `spawn()` can execute them.
- **`electron/services/claude-binary.ts` gained `findBundledSdkBinary()` and `findBundledSdkBinaryAuto()`** (`f7600c7`). Pure resolver (platform + arch + candidate node_modules roots) with 6 unit tests, plus a thin auto-configured wrapper that knows about dev (`./node_modules`) and packaged (`app.asar.unpacked/node_modules`) layouts. Wired in as a final fallback inside `findBestBinary()` and inside the local resolvers in `sessions/lifecycle.ts` and `models.ts`, so system installs like `~/.local/bin/claude` still win when present.

## [0.3.25] — 2026-04-20

Cmd+R no longer breaks the active session, and the project view no longer hides the new-session form behind an extra click. Installers remain **unsigned**.

### Added

- **`session_rebind` IPC for re-claiming an in-flight session after a renderer reload** (`c8af874`). New `sessions.rebind(tabId, ownerWebContentsId)` method on the sessions service re-registers per-window event ownership without touching the SDK query, returning `false` when no live session exists for that tab. Wired through `electron/ipc/handlers.ts` (with `ownerWebContentsId` injection), `electron/preload.ts` (allow-list), and `src/lib/api.ts` (`api.sessionRebind`). +3 unit tests covering unknown-tab false return, ownership re-registration on a healthy tab, and no second SDK subprocess spawn on rebind.
- **`NewSessionForm` reusable component** (`c8af874`). Extracted the model/effort/permissions/auto-allow panel out of `ClaudeCodeSession.tsx` so it can render in two places with the same controlled state surface.
- **`initialSessionConfig` field on `Tab`** (`c8af874`). New optional `{ model, effort, permissionMode, autoAllowEnabled? }` shape; `ClaudeCodeSession` seeds its state from it on mount and auto-starts the session, so a Start click in the project view doesn't need a second click in the chat tab.

### Changed

- **Project view shows the new-session form inline above the session history** (`c8af874`). The "+ New session" button and `handleNewSession` indirection are gone from `src/components/TabContent.tsx`. The form sits at the top, with CLAUDE.md memories and past sessions below — Start swaps the tab to chat with the chosen config baked in via `initialSessionConfig`. `api.explainAccountResolution` now runs when a project is opened so the form's Account/Config/Matched-by block is populated.
- **`useSessionLifecycle` exposes `rebindPersistentSession()` and split listener-attach / init-info-fetch helpers** (`c8af874`). The auto-resume effect in `ClaudeCodeSession` now tries `rebindPersistentSession` first and only falls back to the existing `startPersistentSession(session.id)` resume path when the main process has no live session for that tab. Same effect also handles the new "auto-start from `initialSessionConfig`" path.

### Fixed

- **Cmd+R reload while a session is running no longer leaves prompts stuck on a spinner** (`c8af874`). The auto-resume effect used to call `api.startSession(...)` unconditionally on every remount, which closed the healthy SDK query in the main process and replaced it with a fresh `resume:` query — and the new query's input channel wasn't always wired up before the next prompt arrived. Status read "active" but new prompts produced no output. Now the renderer rebinds to the existing session through `session_rebind` and only restarts when the main side actually has nothing live.

## [0.3.24] — 2026-04-19

Second-window UX: one dock icon with multiple windows, and stuck subagent rows now clean themselves up. Installers remain **unsigned**.

### Changed

- **File → New Window now opens a second in-process window instead of a second app instance** (`f7ea3d2`). The previous implementation shelled out to `open -n <bundle>` so each new window got its own dock icon and its own isolated process. It now calls `createWindow()` inside the existing main process, so all windows share one dock icon and appear together under the macOS Window menu and the dock's right-click list — the standard Ghostty/Safari/VS Code pattern. The singleton `mainWindow` state in `electron/main.ts` was refactored into a `Set<BrowserWindow>`; dock-badge focus tracking, notification-focus checks, and context-menu popups now operate on the set rather than a fixed window. `electron/new-instance.ts` and its 9 tests were removed.
- **Session and agent stream events route per-window instead of broadcasting to a single assumed main window** (`f7ea3d2`). New `electron/window-router.ts` tracks which window started each session (`tabId`) or agent run (`runId`) and routes `claude-output/error/complete/subagent/compact:*`, `elicitation-request:*`, and `agent-output/error/complete/cancelled:*` events only to the owning window. App-wide events (`claude-notification`, `updater:progress`) broadcast to every open window. `SessionStartParams` and `executeAgent()` accept a new optional `ownerWebContentsId`, and `electron/ipc/handlers.ts` injects `event.sender.id` automatically for the `session_start` and `execute_agent` channels so renderers don't need to be aware of the routing. `updater:download` progress goes only to the window that initiated the download. +9 router tests, +6 ownership-hook tests across sessions and agents.

### Fixed

- **SubagentBar rows no longer get stuck on "running" when the SDK skips `task_notification`** (`8a38697`). Some parent-session streams deliver the subagent's `tool_result` block without a corresponding `task_notification` system message, which left the row in its loading state indefinitely and blocked the per-row ✕ dismiss button and the "Clear done" control. `deriveSubagents` now scans user messages for `tool_result` blocks matching each subagent's `tool_use_id` and flips status to `completed` (or `failed` when `is_error: true`) as a fallback. A real `task_notification` still wins when both arrive so the richer summary and usage data survive. +4 unit tests.

## [0.3.23] — 2026-04-19

You can now run multiple GreyChrist windows at once. Installers remain **unsigned**.

### Added

- **File → New Window (⌘N) and a dock-menu entry** (`32705e7`). The app previously had no single-instance lock but also no visible way to launch a second instance — the Dock right-click menu was empty and there was no application menu. `electron/main.ts` now installs a composed application menu (appMenu + File + edit/view/window roles) with a "New Window" item bound to ⌘N, plus a custom dock menu with the same item. Both shell out to `open -n <bundle>` so each new window is a fully isolated process with its own SDK sessions. A new `electron/new-instance.ts` module handles bundle-path resolution (walks up from `process.execPath` to the outermost `.app`) and gates launches to packaged macOS builds only — dev mode logs and refuses so `npm start` doesn't try to relaunch a non-existent bundle. +9 unit tests covering bundle resolution and refusal paths.

## [0.3.22] — 2026-04-18

Subagent (background task) activity now has its own colored status bar above the prompt input, and right-click finally works on session output. Installers remain **unsigned**.

### Added

- **SubagentBar: live status rows for Agent/Task tool dispatches** (`3724b21`). When Claude fires an `Agent`/`Task` tool, a new left-border colored row appears above the prompt input showing the subagent type, latest `task_progress` description, tool-use count, token total, and elapsed time. Parallel dispatches stack as distinct rows — each `tool_use_id` gets a deterministic color from a cool palette (sky/indigo/cyan/teal/violet/emerald). Rows are click-to-expand to show the full `task_started → task_progress* → task_notification` event log plus the completion summary. Derivation lives in a pure `src/lib/subagentStreams.ts` helper (`deriveSubagents` + `clearCompleted` + `isTaskLifecycleMarker`), tested against the real SDK transcript shape with 17 unit tests. Task lifecycle markers are filtered out of the main chat via `messageFilters` so they don't render as blank system rows.
- **Dismiss controls on the SubagentBar**. Each completed or failed row gets an `X` button to clear it individually; if two or more subagents are done at once, a `Clear done (N)` button appears at the top-right of the stack. Running subagents cannot be dismissed. Dismissed state is per-session and forgotten on reload.
- **Native right-click context menu on the main window** (`3724b21`). `mainWindow.webContents.on('context-menu')` in `electron/main.ts` now pops a platform menu driven by Electron's `editFlags`: `Copy`/`Select All` on selected output text, the full `Cut`/`Copy`/`Paste`/`Select All` set in editable fields (enabled per the DOM edit state), and `Open Link`/`Copy Link` when the target is a URL. No `electron-context-menu` dependency — kept inline since the menu only needs the standard roles.

## [0.3.21] — 2026-04-18

Quieter notifications: macOS banners that pile up in Notification Center while the app is in the background now get dismissed the moment you focus the window. Installers remain **unsigned**.

### Changed

- **Notifications auto-dismiss when the app regains focus** (`8b325c6`). Previously, every task-complete / permission-request notification stayed in Notification Center until the user manually swiped them away, even after they came back to GreyChrist. The per-notification `showNotification` closure in `electron/main.ts` was extracted into a dedicated `electron/services/notifications.ts` service that tracks each active Electron `Notification` instance and exposes `dismissAll()`. The existing `mainWindow.on('focus')` handler — which already clears the dock badge — now also calls `dismissAll()`, so outstanding banners clear as soon as the user is looking at the app. The sound-when-focused / notification-when-not split is preserved, as is the click-to-focus behavior. +10 tests.

## [0.3.20] — 2026-04-18

Fix for stale context-usage numbers after compaction. Installers remain **unsigned**.

### Fixed

- **Context-usage popover refreshes after compaction** (`67d47cb`). The session header popover pulled authoritative numbers from the Agent SDK's `query.getContextUsage()`, but only re-fetched on session init and end-of-turn `result` messages. A `/compact` (manual or auto) moved the SDK's internal context to the compacted state, but the popover kept showing the pre-compaction numbers until the next full turn finished. `ClaudeCodeSession` now listens for `system` messages with `subtype: 'compact_boundary'` and fires a fresh `sessionContextUsage` fetch inline, so `totalTokens`, `maxTokens`, and the per-category breakdown reflect the post-compaction state immediately.

## [0.3.19] — 2026-04-17

Small compact-mode UX win: the current todo list now stays pinned at top level instead of hiding inside a collapsible group summary. Installers remain **unsigned**.

### Changed

- **Compact mode keeps the live todo list visible** (`e583dbc`). The most recent `TodoWrite` tool_use is now promoted to a top-level single item in compact mode, so an in-flight task list renders as the full `TodoWidget` card instead of being collapsed behind an `Updated todos (N)` summary row. Only the latest `TodoWrite` is promoted — earlier, superseded snapshots stay collapsed so the scrollback doesn't stack obsolete lists. Grouping logic extracted into a pure `buildCompactItems` helper in `src/lib/compactGrouping.ts` (with `isBoundaryMessage` moved alongside it) and unit-tested. +10 tests.

## [0.3.18] — 2026-04-17

Bug-fix follow-up to 0.3.17's auto-scroll work: the "Plotting…" thinking indicator no longer scrolls off the bottom of the viewport. Installers remain **unsigned**.

### Fixed

- **Thinking indicator stays pinned to the bottom during streaming** (`52cce9c`). The loading and error indicators in `ClaudeCodeSession` were DOM siblings rendered *after* the `contentRef` wrapper that holds the messages and the `messagesEndRef` marker. `scrollIntoView(messagesEndRef, block: 'end')` only scrolled the end of the message list into view, leaving the indicator below the viewport after every new message. The `ResizeObserver` on `contentRef` also missed indicator height changes (first appearance, token count digit growth, activity gerund updates), so no compensating scroll fired. Moved both indicators inside `contentRef`, ahead of `messagesEndRef`, so the scroll target is truly last and the observer covers the indicator subtree — the viewport now tracks the real bottom of the scroll area.

## [0.3.17] — 2026-04-17

Session view gains a Compact/Verbose toggle and "Execution Complete" cards are reconstructed for resumed sessions. Installers remain **unsigned**.

### Added

- **Compact/Verbose toggle in the session header** (`1d89776`, `19951b8`, `e0f674b`, `47b85ea`, `bb678a1`). Verbose renders every message fully (unchanged). Compact groups intermediate turn steps — tool_use assistants, tool_result replies, thinking, system events — into a single collapsible row summarized by per-tool actions (e.g. `2 thoughts + Read foo.ts · Edited bar.ts · Ran: npm test`). User prompts, final Claude responses (`stop_reason: end_turn` or text-only content), Execution Complete cards, and permission requests always render fully. Expanded groups sit under a left rule with `pl-8` indent. Long summaries wrap instead of truncating. Compact is the default; no persistence across restarts.
- **Synthetic "Execution Complete" cards on reloaded sessions** (`e0d548d`). The Claude CLI's JSONL does not persist live SDK `result` messages, so resumed sessions never rendered the green end-of-turn card. A pure `synthesizeResultMessages(messages)` helper now walks the loaded array, finds turn boundaries (user text prompt through an assistant with `stop_reason: end_turn`), and splices a synthetic result entry carrying the real wall-clock duration, turn number, per-turn token usage, and a cost computed from the same `$3/M input + $15/M output` rates the live session uses. Intermediate `tool_use` assistants and tool_result-only user messages are ignored so mid-turn steps don't get mis-flagged as failures. Truncated/incomplete turns produce no card rather than a misleading "Execution Failed" one. Live sessions are untouched — real result messages from the SDK take precedence. +5 tests.

### Changed

- **Vitest config runs `src/**/*.test.ts`** with an `@ → src` alias, so renderer-side pure helpers (starting with `synthesizeResultMessages`) get unit-tested in the node env alongside existing electron service tests.

## [0.3.16] — 2026-04-17

Architecture-audit cleanup release: closes the full Wave 5 punch list (10 items across three batches), plus a session-UX polish pass (auto-scroll stickiness, permission-dialog layout) and the removal of Greg's hardcoded updater path so non-Greg installs no longer seed a broken default. Installers remain **unsigned**.

### Added

- **`agentsService.exportAgentToFile(id, filePath)`** with matching IPC channel `export_agent_to_file`, preload allow-listing, and a typed `api.exportAgentToFile` wrapper (`48e26af`). Replaces the silently-rejected direct `window.electronAPI.invoke('export_agent_to_file', …)` calls in `CCAgents.tsx`, `Agents.tsx`, and `AgentsModal.tsx`.
- **`reveal_path_in_finder` IPC handler** wrapping `shell.showItemInFolder`, with a typed `api.revealPathInFinder` wrapper (`48e26af`). `ClaudeVersionSelector.tsx` migrated off the direct invoke.
- **Typed agent-run event helpers** in `src/lib/api.ts`: `onAgentOutput`, `onAgentError`, `onAgentComplete`, `onAgentCancelled` (`9df9115`). Three components migrated off `window.electronAPI.onEvent('agent-*:${id}', …)` direct calls.
- **Actionable error message for better-sqlite3 ABI mismatches** (`0049bce`). `createDatabase()` now catches the cryptic `NODE_MODULE_VERSION` failure and re-throws with a "run `npm run rebuild:electron`" hint. +3 tests.
- **Test-only `runMigrations(db, migrationsOverride?)` parameter** (`0049bce`) so the migration runner can be exercised against synthetic migrations without landing a real schema change. +3 tests covering apply/skip/rollback semantics.

### Changed

- **Sessions pass `strictMcpConfig: true`** to the SDK (`48e26af`). Malformed MCP configs now surface as startup errors instead of silent warnings. Matches the behaviour `agents.ts` already had.
- **Hooks accessors require `configDir` explicitly** (`48e26af`). `getHooksConfig(user)`, `updateHooksConfig(user)`, and `getMergedHooksConfig` now throw a clear error at the surface instead of implicitly falling back to the SDK's default `~/.claude` resolution. The renderer-side `api.getHooksConfig` / `updateHooksConfig` / `getMergedHooksConfig` signatures now accept `configDir`, and `Settings.tsx` threads the account-resolved dir through `HooksSettings` → `HooksEditor`. This fixes user-scope hook saves, which had been broken since commit `07178d9` landed the underlying throw.
- **`local_update_dir` default is no longer hardcoded to Greg's machine** (`9df9115`). `main.ts` now gates the first-run default on `app.isPackaged`: dev runs default to `path.join(process.cwd(), 'out', 'make')`, packaged installs default to empty. Non-Greg installs no longer get a broken default seeded into their DB.
- **Auto-scroll in `ClaudeCodeSession`** (`e37da51`). Widened near-bottom thresholds (400 px engage / 800 px disengage), switched streaming scroll to `behavior: 'auto'` to stop lag-compounding during rapid SDK message bursts, and added a `ResizeObserver` on the content wrapper so in-place height changes (syntax-highlighting completing, images loading, long diffs finalising) trigger scroll even when no new message arrives. Sending a new prompt now force-engages stickiness so the view follows new activity.
- **Permission dialog rule text wraps on long paths** (`b406d70`). Swapped `truncate` for `break-all` on the rule-row display so `Edit(/very/long/path/…)` flows onto multiple lines inside the rule box instead of stretching the whole dialog beyond its `sm:max-w-lg` cap.
- **Updater writes a debug log entry** when `local_update_dir` is populated but unreadable (`0049bce`). Silent when the setting is empty/disabled.

### Fixed

- **Usage service no longer silently swallows IO errors** (`9df9115`). `createUsageService` accepts an optional `LoggingService`; readdirSync / readFileSync failures in `scanConfigDir` and `readJsonlFile` write `warn`-level entries (source `usage`) with the path + error message. Per-line JSONL parse failures stay silent by design. +2 tests.
- **Permission queue test coverage** in `permissions.ts` (`0049bce`). Added tests for the queued-next-permission path in `respondPermission` and for `setAutoAllow` / `addAutoAllowTool` state mutations. `permissions.ts` coverage: 57% → 78%.

### Removed

- **Direct `window.electronAPI.invoke(…)` / `onEvent(…)` calls for several channels** in feature components. Four P0 "unreachable IPC" calls (`export_agent_to_file`, `reveal_path_in_finder`, `write_file`) and twelve direct `agent-*:${id}` event subscriptions now go through typed `src/lib/api.ts` wrappers.

## [0.3.15] — 2026-04-17

Thinking cards in interactive sessions show summary text again. Installers remain **unsigned**.

### Fixed

- **Empty "Thinking…" cards in the session UI.** The Claude Agent SDK defaults `showThinkingSummaries` to `false`, which makes the underlying CLI send the `redact-thinking` beta header to the API — thinking blocks then arrive signature-only with empty `thinking` text, so the session UI rendered bare "Thinking…" cards with no body. GreyChrist now passes `settings: { showThinkingSummaries: true }` to the SDK so thinking blocks come back with summary text populated. `StreamMessage` also skips rendering `ThinkingWidget` when a block has no text, as a safety net for any residual signature-only blocks (e.g., older resumed sessions).

## [0.3.14] — 2026-04-17

Sessions now use the full Claude Code CLI system prompt, and app settings persistence is fixed for newly-introduced keys. Installers remain **unsigned**.

### Added

- **`systemPrompt: { type: 'preset', preset: 'claude_code' }` on interactive sessions.** The Claude Agent SDK ships a minimal default prompt; without this option, GreyChrist sessions lost the plan-first / ask-clarifying-questions / tool-use conventions of the Claude Code CLI. Paired with the already-enabled `settingSources`, sessions now behave like `claude` in a terminal. Custom agent runs (`electron/services/agents.ts`) are unaffected — they continue to use their own `system_prompt` string.
- **`ensureDefaultSettings(db, defaults)` helper** in `electron/services/database.ts`. Seeds first-run values into `app_settings` without clobbering user-edited values. An empty string counts as user-set ("deliberately cleared"); only truly-missing keys get the default. Called from `main.ts` on app startup.

### Fixed

- **`getSetting` / `saveSetting` persistence for new keys.** The renderer's `api.saveSetting()` previously went through `storageUpdateRow`, which silently no-op'd when the row didn't exist — so any newly-introduced setting never made it to disk on its first write. Both helpers now use the dedicated `get_setting` / `save_setting` IPC channels, which hit `db.getSetting` / `db.saveSetting` directly (the latter is `INSERT ... ON CONFLICT(key) DO UPDATE`). The localStorage fast-path is preserved.

## [0.3.13] — 2026-04-16

Updater switched from GitHub release polling to a local-folder scan. Installers remain **unsigned**.

### Changed

- **Updater now reads a local folder** for newer `GreyChrist-<semver>-arm64.dmg` builds instead of polling `api.github.com`. The folder path is a new `local_update_dir` app setting, configurable under Settings → General → "Update Source Folder". Empty setting disables update checks entirely. The setting is read lazily on every check, so changes take effect without restarting the app.
- **`downloadUpdate` is now a no-op** — the DMG is already on disk, so there's nothing to fetch. Fires a single `onProgress({ percent: 100 })` so the renderer's existing progress-bar UI completes naturally.
- **Updater public types (`UpdateInfo`, `UpdaterService`) unchanged**, so the renderer and IPC surface didn't need to move.

### Removed

- **GitHub REST polling from the updater** (`api.github.com/repos/.../releases`), the `getToken` / `github_token` dep, and the `downloadsPath` option — none are meaningful for a local-only flow.

## [0.3.12] — 2026-04-16

Effort-level alignment with the Claude Agent SDK, session-bar refinements, an SDK bump to 0.2.112, and removal of all GitHub Actions workflows in favor of local-only releases. Installers remain **unsigned**.

### Removed

- **All four GitHub Actions workflow files** (`ci.yml`, `release.yml`, `claude.yml`, `claude-code-review.yml`). GreyChrist is a solo project; CI/automated releases weren't earning their Actions-minute cost. Releases are now built locally (`npm run make`) and uploaded via `gh release create`.
- **Vitest coverage thresholds** (`vitest.config.ts`). Coverage still reports on `npm run test:coverage`; it just doesn't gate anything anymore.

### Added

- **Session-bar pill labels and dividers** — `permissions` / `effort` / `adaptive` labels before each pill, plus thin vertical dividers between groups, so the three session modes are readable at a glance instead of bare short codes.
- **`xhigh` effort level** — the SDK has supported `xhigh` (Opus 4.7 only, falls back to `high` elsewhere) since early `0.2.x`; it's now exposed in the effort picker alongside `low`/`medium`/`high`/`max`.
- **Session-less SDK model catalog lookup** — reads the SDK's model descriptors without needing a live session (`d8c979c`).

### Changed

- **EffortLevel matches the SDK 1:1** — `low / medium / high / xhigh / max`. The renderer-only `auto` sentinel is gone; default effort is now `high`, matching the SDK's own default per `sdk.d.ts`.
- **Session-bar pills color-coded** — permissions/effort/adaptive pills use the same icon + shortName + color palette as the chat-bar selectors (one source of truth). Effort uses a cool→warm gradient: low=blue, medium=green, high=yellow, xhigh=orange, max=red.
- **Permissions pill visually matches the chat-bar `PermissionPicker`** — same icon, shortName, and color; imports from `ControlBar.PERMISSION_MODES` so they never drift.
- **Git branch moved to the project header** — renders right after the project path instead of in the session chrome; branches belong to the project, not to a single session.
- **`@anthropic-ai/claude-agent-sdk`** bumped from `0.2.110` → `0.2.112`.

### Fixed

- **`xhigh` type narrowings** — `src/lib/api.ts`, `electron/services/sessions/types.ts`, and `electron/services/sessions/queries.ts` all had stale effort-level unions missing `xhigh` and were silently dropping it. Now aligned with the SDK's `EffortLevel` type.

## [0.3.0] — 2026-04-10

First release under the **GreyChrist** name. Ships a full rewrite from Tauri (Rust) to Electron (Node.js/TypeScript), complete multi-account Claude Code orchestration, and a persistent interactive session model. First installers are **unsigned**.

### Added

**Multi-account Claude Code orchestration**
- Manage multiple Claude accounts (e.g. personal vs work) with separate `CLAUDE_CONFIG_DIR` paths.
- Path-prefix rules resolve a project to an account; explicit per-project overrides take precedence.
- Account-aware everything: project listing, session history, usage aggregation, process launching, checkpoint storage, slash commands, and MCP config.
- Account picker when no rule matches — no silent fallback to `~/.claude`.
- "Explain resolution" UI shows which rule matched and why.
- Account badge in the active session header and project list.
- Editable accounts with folder pickers and per-account `claude_binary` override (supports VS Code extension installs).
- Account types (`max`, `enterprise`, `pro`, `free`); `max` accounts show zero cost in usage stats.

**Interactive sessions (persistent stream-JSON)**
- Multi-turn sessions via the `@anthropic-ai/claude-agent-sdk` `query()` API running in the Electron main process.
- Structured + plain user messages, streaming output, and mid-turn interruption.
- Interactive permission prompts for tool use — approve/deny with optional input editing.
- Per-session auto-allow list for repetitive tools.
- Permission mode toggle in the prompt bar (default / accept-edits / plan / bypass).
- Session resume from previous session id.

**Notifications + badges**
- Native OS notifications on session completion (macOS, Linux, Windows).
- Dock badge with unread counter that clears on window focus (macOS).
- In-app notification event for tab badge handling on non-active tabs.

**IPC security**
- Strict allow-list for `window.electronAPI.invoke` channels in the preload layer.
- Event channel prefix allow-list (`session-`, `agent-output:`, `claude-stream`, `backend-log`, …).

**UI**
- Rebrand from Opcode to GreyChrist across all surfaces (README, icons, bundle id, app name, titlebar).
- Full new icon set at multiple sizes.
- Purple user message bubbles, Opus default, thinking-mode toggle in new session.
- Always-visible session header with account info and cost.
- Session start confirmation panel showing the resolved account and match reason.
- Project settings tab per project (`.claude/settings.json` editing).
- Settings → permissions tab now account-aware.

**Testing + verification**
- 288 Vitest tests covering services, IPC handlers, sessions, and agents.
- Coverage at 94% lines overall, enforced via `vitest.config.ts` thresholds (lines/functions/statements ≥ 90%, branches ≥ 70%).
- `pretest` / `pretest:coverage` hooks that rebuild `better-sqlite3` against the current Node ABI so `npm test` Just Works after `electron-forge start` rebuilds for Electron's ABI.

**Developer experience**
- `ci.yml` GitHub workflow: TypeScript check, Vitest tests, and renderer bundle build across Linux/macOS/Windows on every push and PR, replacing the old Tauri/Rust dual workflows. Cross-platform CI catches regressions cheaply even though only macOS is shipped.
- `release.yml` GitHub workflow: tag-triggered (`v*.*.*`), runs the full coverage gate then `electron-forge make` on `macos-latest` (Apple Silicon) to produce an unsigned `.dmg` + `.zip`, and publishes a draft GitHub Release with the CHANGELOG body attached.
- Repo-local commands in `.claude/commands/`: `/verify`, `/commit`, `/resume`, `/account-trace`.
- Updated `CLAUDE.md`, `src/CLAUDE.md`, and `AGENTS.md` describing the Electron architecture.

### Changed

- **Runtime:** Migrated from Tauri 2 (Rust) to Electron 41 (Node.js/TypeScript). The Claude Agent SDK requires `child_process` / `fs` APIs that aren't available in a Tauri WebView context.
- **Backend language:** All services rewritten from Rust in `src-tauri/` to TypeScript in `electron/services/`. Same public API surface; the frontend `src/lib/api.ts` shape is unchanged.
- **Database:** Migrated from `rusqlite` to `better-sqlite3`. Schema and tables unchanged (`agents`, `agent_runs`, `accounts`, `account_path_rules`, `project_account_overrides`, `app_settings`, `app_logs`).
- **Build:** `electron-forge` + `@electron-forge/plugin-vite` replaces `just` + `cargo tauri build`.
- **Checkpoint subsystem:** Now account-scoped through the command layer rather than a global `~/.claude` dir.
- **Usage tracking:** Aggregates across all configured account config dirs.
- **No silent fallbacks:** Removed every `~/.claude` fallback. Every operation must resolve to an explicit account.

### Fixed

- Project path display for directories containing hyphens.
- Tilde path matching in account path rules.
- Account adapter param name mismatches (camelCase vs snake_case).
- Dialog return shapes and error dialog suppression.
- Stream message deduplication (assistant message no longer duplicated when the result card shows the same text).
- IME composition handling across input components.
- Light-theme code/bash block styling.
- Stdin piping warnings polluting the error display.
- Spinner deadlock in session start.
- Electron startup with nested `require()` in ESM context.

### Removed

- All Rust / Tauri code (`src-tauri/`).
- Web server mode (`greychrist-web` / Axum) — never shipped; Electron is the only target.
- `justfile`, `shell.nix`, `.cargo/`, `bun.lock` / `bun.lockb`, `scripts/fetch-and-build.js` references.
- `web_server.design.md` (design doc for the never-shipped web mode).
- Dead `build:executables:*` scripts.
- `--dangerously-skip-permissions` flag from Claude sessions — replaced by the interactive permission prompt flow.
- Analytics.

### Security

- Preload channel allow-list prevents the renderer from invoking arbitrary IPC channels.
- `openExternal` validates protocol is `http:` / `https:` before delegating to the shell.
- Custom `greychrist-file://` scheme is registered as privileged but used only for local file reads by the renderer (no remote resolution).

### Known limitations

- **macOS-only release.** v0.3.0 ships Apple Silicon (`arm64`) only. Intel macOS, Linux, and Windows are out of scope for the foreseeable future. Intel support would require adding a `macos-13` entry to the release matrix; Linux/Windows would require re-introducing cross-platform release builds.
- **Unsigned build.** The `.dmg` is not notarized. macOS Gatekeeper will block the first launch — right-click the app → Open → confirm the "unidentified developer" warning. Signing + notarization will be wired in once the Apple Developer ID is set up.
- A handful of service files (`claude-binary.ts`, `slash-commands.ts`) sit in the 80–88% line coverage range rather than the 90%+ target. Raised in a follow-up.

[0.3.0]: https://github.com/greychrist/GreyChrist/releases/tag/v0.3.0
[0.2.0]: https://github.com/greychrist/GreyChrist/releases/tag/v0.2.0
