# Review instructions

Failure in this repo means a session is lost or misattributed: a live CLI session
killed, a prompt or transcript dropped, a session run under the wrong account, or
OmniFex spending money (Brain, summaries) it does not record. Any of those is always
Important.

- A claim about behavior needs a file and a line as evidence.
- If a bug is part of a pattern, say so, so every case gets fixed.
- When account resolution changes, check that nothing falls back to a default
  account and that two accounts holding one folder still returns `null`.
- When session status or the turn changes, check it against the invariants in
  `daemon/services/sessions/CLAUDE.md`.
- When a channel is added, check whether it should be denied in
  `daemon/remote/rpc-allowlist.ts`: new channels are reachable from the network.
- Skip `package-lock.json`, generated code, and anything `npm run check`, lint or
  the tests already catch.
- Style and naming are a Nit. Report five of those at most.
