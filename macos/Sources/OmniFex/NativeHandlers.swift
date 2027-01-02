import AppKit
import WebKit
import UniformTypeIdentifiers
import OmniFexCore

/// Params arrive camelCase or snake_case, sometimes a bare string: accept every form.
@MainActor
enum NativeHandlers {
    static func register(on r: BridgeRouter<BridgeCaller>, services s: AppServices) {
        r.register("dialog:open") { p, caller in
            let config = DialogConfig.open(BridgeParams.dict(p) ?? [:], isDirectory: DialogConfig.diskIsDirectory)
            let panel = NSOpenPanel()
            apply(config, to: panel)
            panel.canChooseFiles = config.canChooseFiles
            panel.canChooseDirectories = config.canChooseDirectories
            panel.allowsMultipleSelection = config.allowsMultipleSelection
            guard await run(panel, over: caller.window) else { return nil }
            return panel.urls.map(\.path)
        }
        r.register("dialog:save") { p, caller in
            let config = DialogConfig.save(BridgeParams.dict(p) ?? [:], isDirectory: DialogConfig.diskIsDirectory)
            let panel = NSSavePanel()
            apply(config, to: panel)
            if let label = config.nameFieldLabel { panel.nameFieldLabel = label }
            if let name = config.nameFieldValue { panel.nameFieldStringValue = name }
            guard await run(panel, over: caller.window), let url = panel.url else { return nil }
            return url.path
        }
        // `browser` is a bundle id: an account's sign-in links go to the browser signed in as it.
        r.register("shell:openExternal") { p, _ in
            guard let raw = BridgeParams.string(p, "url"), let url = URL(string: raw),
                  url.scheme == "https" || url.scheme == "http"
            else { throw BridgeError("Unsafe protocol") }
            if let browser = (p as? [String: Any])?["browser"] as? String, !browser.isEmpty,
               let app = NSWorkspace.shared.urlForApplication(withBundleIdentifier: browser) {
                _ = try await NSWorkspace.shared.open([url], withApplicationAt: app, configuration: NSWorkspace.OpenConfiguration())
            } else {
                NSWorkspace.shared.open(url)
            }
            return nil
        }
        r.register("shell:listBrowsers") { _, _ in
            guard let probe = URL(string: "https://example.com") else { return [] }
            let raw = NSWorkspace.shared.urlsForApplications(toOpen: probe).compactMap { app -> BrowserList.Entry? in
                guard let bundle = Bundle(url: app), let id = bundle.bundleIdentifier else { return nil }
                let name = FileManager.default.displayName(atPath: app.path).replacingOccurrences(of: ".app", with: "")
                return BrowserList.Entry(bundleId: id, name: name)
            }
            return BrowserList.bridgeValue(BrowserList.entries(raw, excluding: Bundle.main.bundleIdentifier))
        }
        r.register("reveal_path_in_finder") { p, _ in
            guard let path = BridgeParams.string(p, "path"), !path.isEmpty else { throw BridgeError("reveal_path_in_finder: path is required") }
            NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
            return nil
        }
        // Without the grant, `screencapture` silently leaves out every other app's windows.
        r.register("screenshot:capture") { p, _ in
            guard let arguments = ScreenshotCommand.arguments(to: BridgeParams.string(p, "to")) else {
                throw BridgeError("screenshot:capture: `to` must be clipboard or file")
            }
            guard CGPreflightScreenCaptureAccess() || CGRequestScreenCaptureAccess() else {
                if let pane = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture") {
                    NSWorkspace.shared.open(pane)
                }
                throw BridgeError("OmniFex needs Screen Recording permission. Turn it on in System Settings, then relaunch OmniFex.")
            }
            let output = try await Spawn.output("/usr/sbin/screencapture", arguments, timeout: 300)
            if ScreenshotCommand.failed(stderr: output.stderr) {
                throw BridgeError("macOS could not take the screenshot: \(output.stderrTail)")
            }
            return nil
        }
        r.register("open_path") { p, caller in
            guard let raw = BridgeParams.string(p, "path"), !raw.isEmpty else { throw BridgeError("open_path: path is required") }
            let cwd = BridgeParams.string(p, "cwd", "project_path")
            var problem: String?
            switch OpenPathPlanner.plan(raw, cwd: cwd, homeDir: NSHomeDirectory(), stat: OpenPathPlanner.diskStat) {
            case .reveal(let path): NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: path)])
            case .open(let path):
                if let browser = BridgeParams.string(p, "browser") {
                    let chosen = NSWorkspace.shared.urlForApplication(withBundleIdentifier: browser)
                    guard let app = chosen ?? URL(string: "https://example.com").flatMap(NSWorkspace.shared.urlForApplication(toOpen:)) else {
                        throw BridgeError("No browser is installed.")
                    }
                    _ = try await NSWorkspace.shared.open([URL(fileURLWithPath: path)], withApplicationAt: app, configuration: NSWorkspace.OpenConfiguration())
                } else if !NSWorkspace.shared.open(URL(fileURLWithPath: path)) { problem = "No application could open \(path)." }
            case .error(let message): problem = message
            }
            if let problem {
                let alert = NSAlert()
                alert.alertStyle = .warning
                alert.messageText = "Couldn't open the file"
                alert.informativeText = problem
                if let window = caller.window { alert.beginSheetModal(for: window, completionHandler: nil) } else { alert.runModal() }
            }
            return nil
        }

        r.register("window:minimize") { _, caller in (caller.window ?? NSApp.keyWindow)?.miniaturize(nil); return nil }
        r.register("window:maximize") { _, caller in (caller.window ?? NSApp.keyWindow)?.zoom(nil); return nil }
        r.register("window:close") { _, caller in (caller.window ?? NSApp.keyWindow)?.performClose(nil); return nil }
        r.register("get_app_version") { _, _ in s.version }

        r.register("updater:check") { _, _ in await s.updates.check() }
        r.register("updater:download") { p, caller in
            guard let url = BridgeParams.string(p, "url") else { throw BridgeError("updater:download: url is required") }
            return try await s.updates.download(url: url, assetName: BridgeParams.string(p, "assetName", "asset_name"), to: caller.webView)
        }
        r.register("updater:open") { p, _ in
            guard let path = BridgeParams.string(p, "filePath", "file_path") else { throw BridgeError("updater:open: filePath is required") }
            try await s.updates.open(path)
            return nil
        }
        r.register("updater:install") { p, _ in
            guard let zip = BridgeParams.string(p, "zipPath", "zip_path", "url"),
                  let version = BridgeParams.string(p, "version", "expectedVersion", "expected_version")
            else { throw BridgeError("updater:install: zipPath and version are required") }
            try await s.updates.install(zipPath: zip, version: version, force: BridgeParams.bool(p, "force"))
            return ["success": true]
        }
        r.register("updater:install-cancel") { _, _ in s.updates.cancelInstall(); return ["success": true] }

        r.register("cost_report_export_pdf") { p, _ in
            guard let savePath = BridgeParams.string(p, "savePath", "save_path"), !savePath.isEmpty else {
                throw BridgeError("cost_report_export_pdf: savePath is required")
            }
            guard let hash = BridgeParams.string(p, "hash"), !hash.isEmpty else {
                throw BridgeError("cost_report_export_pdf: hash is required")
            }
            return try await s.pdf.export(hash: hash, savePath: savePath)
        }
        // Sender-scoped: the print view identifies itself by being the caller.
        r.register("cost_report_print_ready") { p, caller in
            s.pdf.reportReady(sourceId: caller.sourceId, metrics: BridgeParams.dict(p) ?? [:])
            return nil
        }

        r.register("preview_notification_sound") { p, _ in
            let id = BridgeParams.string(p, "id") ?? ""
            guard NotificationSound.isValid(id),
                  let path = NotificationSound.resolve(id, resourcesPath: s.paths.resourcesPath).playPath
            else { return ["played": false, "path": NSNull()] }
            s.notifier.play(path)
            return ["played": true, "path": path]
        }
        r.register("notify:show") { p, _ in
            s.notifier.show(
                title: BridgeParams.string(p, "title") ?? "OmniFex",
                subtitle: BridgeParams.string(p, "subtitle"),
                body: BridgeParams.string(p, "body") ?? "",
                isError: BridgeParams.bool(p, "isError"),
                tabId: BridgeParams.string(p, "tabId"),
                windowFocused: s.anyWindowFocused,
                id: BridgeParams.string(p, "id"),
                deliverAtMs: BridgeParams.double(p, "deliverAt")
            )
            return nil
        }
        r.register("notify:remove") { p, _ in
            s.notifier.remove(ids: BridgeParams.strings(p, "ids"))
            return nil
        }

        // The page has no async clipboard: WebKit treats plain http as an insecure context.
        r.register("clipboard:write") { p, _ in
            let entries = ClipboardPayload.parse(p)
            guard !entries.isEmpty else { throw BridgeError("clipboard:write: nothing to write") }
            let item = NSPasteboardItem()
            for entry in entries {
                switch entry {
                case .text(let text): item.setString(text, forType: .string)
                case .html(let html): item.setString(html, forType: .html)
                case .png(let data): item.setData(data, forType: .png)
                }
            }
            NSPasteboard.general.clearContents()
            guard NSPasteboard.general.writeObjects([item]) else { throw BridgeError("clipboard:write: the pasteboard refused the write") }
            return nil
        }

        r.register("drop:paths") { _, _ in
            s.dropStash.take(now: Date().timeIntervalSince1970)
        }

        r.register("tab_status_publish") { p, caller in
            guard let summary = BridgeParams.dict(p, "summary") else { throw BridgeError("tab_status_publish requires summary.tabId") }
            do { try s.tabStatus.publishChecked(summary, source: caller.sourceId) }
            catch { throw BridgeError("tab_status_publish requires summary.tabId") }
            return ["success": true]
        }
        r.register("tab_status_remove") { p, _ in
            guard let tabId = BridgeParams.string(p, "tabId", "tab_id") else { throw BridgeError("tab_status_remove requires tabId") }
            s.tabStatus.remove(tabId)
            return ["success": true]
        }
        r.register("tab_status_list") { _, _ in s.tabStatus.list() }

        r.register("remote:url") { _, _ in
            if let url = s.daemon.url { return url }
            return try? await s.daemon.ensure().get()
        }
        r.register("remote:restart") { params, _ in
            ["url": (await s.daemon.restart(keepVms: BridgeParams.bool(params, "keepVms"))) as Any? ?? NSNull()]
        }
    }

    private static func apply(_ c: DialogConfig, to panel: NSSavePanel) {
        if let title = c.title { panel.title = title; panel.message = title }
        if let prompt = c.prompt { panel.prompt = prompt }
        panel.canCreateDirectories = c.canCreateDirectories
        panel.showsHiddenFiles = c.showsHiddenFiles
        if let exts = c.allowedExtensions {
            panel.allowedContentTypes = exts.compactMap { UTType(filenameExtension: $0) }
        }
        if let dir = c.directoryPath { panel.directoryURL = URL(fileURLWithPath: dir, isDirectory: true) }
    }

    private static func run(_ panel: NSSavePanel, over window: NSWindow?) async -> Bool {
        guard let window else { return panel.runModal() == .OK }
        return await withCheckedContinuation { cont in
            panel.beginSheetModal(for: window) { cont.resume(returning: $0 == .OK) }
        }
    }
}
