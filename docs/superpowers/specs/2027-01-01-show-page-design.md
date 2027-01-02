# `show_page`: a local HTML page in a tab — design

2027-01-01. Approved in conversation, with page scripts off on the iPad.

## What

A session calls `show_page(path, title, icon?)` and OmniFex opens a tab on that `.html` file. One tab per
file, reloaded when the file changes, restored after a restart. View only: the page sends nothing back.

Left out: web addresses, buttons that talk to Claude, editing, pages of several files, printing.

## How a call arrives

`daemon/pages-mcp.ts` (one per session, over `--mcp-config`) → Unix socket `<stateDir>/pages.sock` → daemon.

- A socket file rather than the daemon's port: the port has no login, and registering a file must not be
  reachable from the network.
- Each launch gets its own token. The daemon maps it to the session and account; the caller names neither.
- Not pre-approved, so Claude Code asks the first time. "Always allow" covers every path, since MCP rules take none.
- Considered: an HTTP route with a token (reachable from the network), and a watched folder (no answer for Claude).

## Where the tab opens

On every connected client, in front only on the one that sent the session's last prompt. A client that was
away adds what it missed in the background, by comparing `shownAt` with the last it handled. Closing is per device.

## Treating every page as hostile

Tested in a real WKWebView (`PageContainmentTests.swift`), with an unprotected run that proves each attack works.

| Way out | What closes it |
|---|---|
| Requests, sockets, workers, nested frames | the policy put before the page's first byte |
| Parent page, storage, popups, forms, top navigation | `sandbox="allow-scripts"`, never `allow-same-origin` |
| The frame navigating itself | `frame-src 'none'` in `index.html`; on the Mac, `allowsSubframe` too |
| The daemon's socket | also refused there: `Origin: null` |
| WebRTC, `<link rel=preconnect>` | no CSP covers them. Mac: `PageContainment.swift`. Browser: page scripts off, live tags neutralized |

A file is checked when registered and again on every read: links resolved, regular `.html`, 10 MB at most.
Clients fetch by id, never by path. A bar above the page shows the file's location, read-only, and a refresh
button that reads the file and runs the page again, and buttons for the session that last showed it, Finder and
the browser. Opening it in the browser is the one way a page leaves containment, and only a click does it.

## Known limits

- Anyone on the tailnet can read a registered page, as they can a session.
- Scroll is kept for the page itself, not for a scrolling box inside it.
- A page whose script never stops freezes the window; the next launch asks before loading it again.
