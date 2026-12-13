# claude.ai Remote Control in OmniFex — design

2026-12-13. Approved in conversation ("Do your pick. 2. Design and build it").

## Why

The iPad page needs the tailnet VPN and only really works on the iPad. Greg
wants to reach a running OmniFex session from his iPhone. claude.ai Remote
Control does that, and the CLI serves it to a stream-json host.

## Goals

- Turn Remote Control on and off per session from the status bar.
- A session remembers the choice; a restart or resume turns it back on.
- A per-account default, "on for new sessions", so a session started in a
  hurry is reachable without anyone having clicked anything.
- A turn started from claude.ai shows as running in OmniFex.
- A failed enable says why in plain words.
- OmniFex's own record of the CLI stops calling Remote Control declined/inert.

## Non-goals

- Codex sessions (no equivalent).
- `claude remote-control` server mode (starting sessions from the phone).
- Marking in the transcript which prompts came from claude.ai: the CLI's
  record carries no such marker.

## Anti-goals

- Remote Control must never break or delay a session start: the enable is
  sent after spawn, not awaited by the start path, and a failure is state on
  the status-bar item, never a session error.
- No inference of the turn from the transcript (sessions/CLAUDE.md).

## What the CLI does (probed live, 2.1.346)

- `control_request {subtype:"remote_control", enabled:true, name?}` →
  `{session_url, bridge_session_id, bridge_epoch, keeps_session_on_exit}`.
  `enabled:false` → bare success. Any truthy `enabled` enables: send a real
  boolean only.
- `system/bridge_state` frames: `ready`, then `connected`.
- `remoteControlAtStartup` is ignored in stream-json: the host must ask.
- A prompt from claude.ai produces `command_lifecycle` `queued` / `started` /
  `completed` (or `cancelled`, with `idle:true`), the usual `result`, and a
  normal `user` record in the JSONL (which the tail already renders).
- A permission ask goes to both sides; the first answer wins and the host gets
  `control_cancel_request` (already handled).
- A refused enable is an error `control_response` with an `error_code`
  (`remote_control_auth`, `remote_control_policy_disabled`,
  `remote_control_ended_elsewhere`, `remote_control_gate_off`,
  `remote_control_flags_disabled`, `remote_control_flags_unreachable`,
  `remote_control_below_floor`, …).
- The claude.ai session is archived when the CLI process exits.

## Approaches (when it turns on)

1. Manual toggle only. Smallest; fails "I already left my desk".
2. **Toggle, remembered per session, plus a per-account default. Chosen.**
   Per account because Work may be blocked by org policy; an app-wide default
   would show a failure on every Work tab.
3. Always on. No way to keep a session off claude.ai. Dropped.

## Design

### Daemon (`daemon/services/sessions/remote-control.ts`)

State on the session handle, owned by the daemon so the Mac window and the
iPad page agree:

```ts
interface RemoteControlState {
  wanted: boolean;                       // the session's choice or the account default
  status: 'off' | 'connecting' | 'on' | 'error';
  sessionUrl: string | null;
  errorCode: string | null;
  error: string | null;
}
```

- `wanted` at start = the session's saved choice, else the account default.
- After every successful spawn (`start`, `restartQuery`), if `wanted` and the
  agent is Claude, send the enable. Not awaited by the start path.
- `setRemoteControl(tabId, enabled)` saves the choice, sends the request,
  updates the state. It resolves with the state rather than throwing: a
  refusal is `status:'error'` with the code.
- `bridge_state`: `connected` → `on`; `ready`/`reconnecting` → `connecting`;
  the frame is consumed by the daemon and not forwarded to the transcript.
- Process exit → `status:'off'`, `sessionUrl:null`, `wanted` kept.
- Every change is announced on `session-remote-control:<tabId>`; the current
  state is read with `session_get_remote_control`.
- The claude.ai name is the tab's title (session meta), else the project
  folder name.

Storage, no migration:

- per-session choice: `app_settings` key `remote_control.session.<cliSessionId>`
  (`1`/`0`), written only when someone toggles;
- account default: `SessionDefaults.remoteControl` in the account's existing
  `session_defaults` JSON.

### Turn

`command_lifecycle` `started` opens the turn (`setTurn` is idempotent, so
OmniFex's own prompts are unaffected), but only while Remote Control is not
`off`, to keep the change inside the feature. `cancelled` with `idle:true`
closes it. `result` closes it as today.

### Engine

A refused control request's `error_code` is kept on the rejection
(`ControlRequestError.code`).

### Renderer

- `RemoteControlStatusItem` in the status bar, after the daemon item:
  `remote off | connecting | on | failed`. Claude sessions only.
- Popover in the daemon/session style: a switch, the claude.ai link with Open
  and Copy, and the failure reason (`src/lib/remoteControl.ts` maps codes to
  sentences; an unknown code shows the CLI's own text).
- `useRemoteControl(tabId)` reads the state once and follows the event.
- Account dialog: "Remote Control on for new sessions" (Claude accounts).

### Records

- `cli-control-catalog.ts`: `remote_control` → `wired`.
- `claude-cli-review.ts`: a dated correction entry; past entries stay as the
  history they are.
- `daemon/services/sessions/CLAUDE.md`: the turn's new opener and the Remote
  Control section.

## Checked while building

- Re-enabling after a `--resume` rejoins the same claude.ai session (same
  `session_url`, epoch back at 1), so a phone bookmark survives a restart.
  Probed on 2.1.346.

## Build order

1. Engine: error code on rejected control requests.
2. `events.ts`: classify `bridge_state` and `command_lifecycle`.
3. `remote-control.ts` + handle state + spawn hook + exit reset.
4. Runtime: bridge state, lifecycle → turn, no forward.
5. Channels, handler, daemon wiring (store over `db` + accounts + session log).
6. `api.ts`, hook, status item, account dialog.
7. Catalog, review log, CLAUDE.md.
8. Gate: check, lint, build, test with coverage, coverage:diff.
