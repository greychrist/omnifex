# Remote (daemon transport and lifetime)

- Loopback is the security boundary. There is no login, so the daemon binds `127.0.0.1` only and `server.json` has no `host`: any local process that reaches it is treated as the user.
- Websites can dial loopback too, so `/ws` takes only the daemon's own page, the dev server on a dev daemon, and callers that send no `Origin` (not a browser). Every request must also name a loopback host, which stops DNS rebinding. Never answer with `access-control-allow-origin: *`.
- Config: `~/.omnifex/server.json` (`port` 47700, `webRoot`, `ringSize`, `permissionTimeoutMs` with null = never, `rpcAllow`, `rpcDeny`). Logs: `~/Library/Logs/omnifex-server.log`. Commands: `start`, `stop`, `status --json`, `ensure`, `restart`, `config`.
- The daemon re-derives `PATH` from the login shell on every start (`fixPath`) and refuses to start without `claude`.
- Idle watch: stops the daemon 30 s after the last client disconnects, but only once no turn is running; 2 min after start if no client ever connected. A disconnected client with a running CLI is an app reloading.
- On launch the app replaces a daemon whose `/healthz` version differs: at once when idle, otherwise it rechecks every 30 s. The updater's idle gate counts daemon turns too, and it stops the daemon before the bundle swap.
- `scripts/remote-smoke.mjs --url ws://127.0.0.1:47700/ws --project <dir>` drives one full turn over the protocol; `--resume <sessionId>` reuses one.
