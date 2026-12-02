import Foundation

public enum DaemonCLI {
    /// A dev build always passes `--dev`, so quitting it never stops the installed app's daemon.
    public static func stopArgs(_ paths: AppPaths, keepVms: Bool = false) -> [String] {
        ["stop"] + (paths.isDev ? ["--dev"] : []) + keepVmsFlag(keepVms)
    }

    public static func keepVmsFlag(_ keep: Bool) -> [String] {
        keep ? ["--keep-vms"] : []
    }

    public static func limaStartedArgs(_ paths: AppPaths) -> [String] {
        ["lima-started"] + (paths.isDev ? ["--dev"] : [])
    }

    public static func parseVmList(_ stdout: String) -> [String] {
        guard let last = stdout.split(whereSeparator: \.isNewline).last,
              let data = last.data(using: .utf8),
              let array = try? JSONSerialization.jsonObject(with: data) as? [Any] else { return [] }
        return array.compactMap { $0 as? String }
    }

    /// The daemon `ensure` spawns must land in the app's process group.
    public static let group: LauncherProcessGroup = .callers

    /// Outwaits `stop`'s own 5s, so Quit & Reopen never adopts a daemon still closing.
    public static let quitStopTimeout: TimeInterval = 6
}
