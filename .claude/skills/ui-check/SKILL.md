---
name: ui-check
description: Use after changing anything OmniFex draws, before calling it done, and when a claim about how the app looks needs a screenshot. Renders the real app headless and saves PNGs, with no window and no tokens spent.
allowed-tools: Bash(bash ${CLAUDE_SKILL_DIR}/scripts/*)
---

# UI check

```bash
bash ${CLAUDE_SKILL_DIR}/scripts/ui-check.sh --out <scratchpad dir> [options]
```

Prints the path of each PNG. Read every one: a run that exits 0 only means the
page loaded.

- `--transcript <file.jsonl>`: open a copy of a real session. Without it, a
  two-line sample.
- `--prompt "<text>"`: send a prompt; a stand-in `claude` answers one line.
  Needed for anything that shows only in a live session.
- `--hold`: leave that turn running.
- `--tokens <n>`: context size after that reply. `--cli-tokens <n>`: what the
  CLI reports, when the two should differ.
- `--setting key=value`: an `app_settings` row. Repeatable.
- `--click <css selector>` or `--click "text=Settings"` (a button's exact text): click,
  then a PNG. Repeatable, in order.
- `--page <file.html>`: the stand-in calls the real `show_page` on a copy of it.
  Chrome is a browser client, so the page's scripts are off, as on the iPad.
- `--page-update <file.html>`: then replace it while its tab is behind another.
- `--restart`: then restart the daemon and reload, with no session running.
- `--repo`: make the demo project a git repo with one changed and one new file,
  for the branch bar and the diff tab. Add `--clean` to leave the tracked file
  unchanged, which a cloud pickup needs.
- `--eval <js>`: print a value from the page.
- `--size 1440x900`: use `820x1180` for the iPad layout.

It runs on its own home folder, port and database, so it never touches Greg's
sessions, accounts or running app.

## What it can't show

- Chrome draws it, not WebKit: check WebKit-only bugs in a packaged build
  (`OMNIFEX_SMOKE_DIR`).
- The title bar, dock and menus, which are Swift.
- Tool calls, permission prompts and subagents from the stand-in. Use a real
  transcript, or extend `scripts/fake-claude.mjs`.
- Smoothness: judge animation in a packaged build.
