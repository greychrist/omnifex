# CLAUDE.md — src (renderer)

The bundle runs in the Mac app's WKWebView, and in headless Chrome for `/ui-check`.
`src/lib/remote/bootstrap.ts` installs `window.electronAPI` (an Electron-era
name): a WebSocket shim onto the daemon that, on the Mac, sends native-only
channels to the app's bridge. Feature code never cares which host it is in; if it
has to, that is a bug in the shim, not a reason to branch.

- Feature components call `src/lib/api.ts`, never `window.electronAPI.invoke()`
  directly, so the shim stays a single seam. Some older components still do.
- Strip `undefined` from optional params before they cross IPC: the daemon cannot
  tell `undefined` from missing.
- Reuse existing components, Zustand stores (`src/stores/`) and contexts before
  adding new ones.
- Show account badges wherever project or run attribution matters.

## Adding an IPC channel

1. Service method and test in `daemon/services/` and `daemon/__tests__/` (test first).
2. Wire it in `daemon/remote/daemon.ts`; add the handler and interface entry in
   `daemon/ipc/handlers.ts`.
3. Add the name to `INVOKE_CHANNELS` in `daemon/ipc/channels.ts`. That makes it
   reachable from every client; deny it in `daemon/remote/rpc-allowlist.ts` if it
   should not be.
4. If it needs the machine the window is on (a dialog, Finder, the dock,
   notifications, the bundle), it is native-only and never goes in the daemon: add
   it to `NATIVE_INVOKE_CHANNELS` in `src/lib/remote/nativeChannels.ts` and
   `macos/Sources/OmniFexCore/NativeChannels.swift`, with a handler in
   `macos/Sources/OmniFex/NativeHandlers.swift`. `ipc-channel-contract.test.ts`
   fails until all three agree.
5. Add the typed wrapper in `src/lib/api.ts`, then use it.
