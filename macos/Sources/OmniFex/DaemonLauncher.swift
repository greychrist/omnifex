import Foundation
import OmniFexCore

/// Drives the daemon through its own CLI: the replace-outdated rules live in TypeScript, never a Swift copy.
@MainActor
final class DaemonLauncher {
    let paths: AppPaths
    let version: String
    private(set) var url: String?
    private var inFlight: Task<Result<String, Error>, Never>?
    private var upgradeTimer: Timer?

    init(paths: AppPaths, version: String) {
        self.paths = paths
        self.version = version
    }

    var pageURL: URL? {
        if let dev = paths.devServerURL { return dev }
        return url.flatMap(DaemonEnsure.pageURL(fromWebSocket:))
    }

    private var devFlags: [String] {
        guard paths.isDev else { return [] }
        // The dev version never moves between builds, so the script's mtime tells a stale dev daemon apart.
        let mtime = (try? FileManager.default.attributesOfItem(atPath: paths.daemonScript)[.modificationDate] as? Date)
            .map { String(Int($0.timeIntervalSince1970 * 1000)) }
        return ["--dev"] + (mtime.map { ["--app-build", $0] } ?? [])
    }

    func ensure() async -> Result<String, Error> {
        if let inFlight { return await inFlight.value }
        let task = Task { await self.run(["ensure", "--app-version", version] + devFlags) }
        inFlight = task
        let result = await task.value
        inFlight = nil
        return result
    }

    func restart(keepVms: Bool = false) async -> String? {
        try? await run(["restart"] + devFlags + DaemonCLI.keepVmsFlag(keepVms)).get()
    }

    /// The Lima VMs this instance started that are still running: the ones quitting would stop.
    func startedRunningVms() async -> [String] {
        guard let out = try? await Spawn.output(paths.node, [paths.daemonScript] + DaemonCLI.limaStartedArgs(paths), timeout: 3) else { return [] }
        return DaemonCLI.parseVmList(out.stdout)
    }

    private func run(_ args: [String]) async -> Result<String, Error> {
        do {
            let out = try await Spawn.output(paths.node, [paths.daemonScript] + args, timeout: 60, group: DaemonCLI.group)
            guard let result = DaemonEnsure.parse(stdout: out.stdout) else {
                throw BridgeError("The daemon launcher gave no answer (exit \(out.status)). \(out.stderrTail)")
            }
            guard let url = result.url else {
                throw BridgeError("The OmniFex daemon did not start. \(out.stderrTail)")
            }
            self.url = url
            armUpgradeCheck(result.outdated)
            return .success(url)
        } catch {
            return .failure(error)
        }
    }

    /// An outdated daemon mid-turn is kept; the CLI that answered has exited, so the 30 s retry lives here.
    private func armUpgradeCheck(_ outdated: Bool) {
        upgradeTimer?.invalidate()
        upgradeTimer = nil
        guard outdated else { return }
        upgradeTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in
            Task { @MainActor in _ = await self?.ensure() }
        }
    }

    /// Synchronous: `applicationWillTerminate` cannot await, and the updater's bundle swap waits for this process to exit.
    func stopSync(timeout: TimeInterval, keepVms: Bool) {
        Spawn.runAndWait(paths.node, [paths.daemonScript] + DaemonCLI.stopArgs(paths, keepVms: keepVms), timeout: timeout)
    }

    func remoteInFlight() async -> Int? {
        guard let url, let health = DaemonEnsure.healthURL(fromWebSocket: url) else { return nil }
        var req = URLRequest(url: health)
        req.timeoutInterval = 1.5
        guard let (data, _) = try? await URLSession.shared.data(for: req) else { return nil }
        return DaemonEnsure.inFlight(fromHealth: data)
    }
}
