import Testing
@testable import OmniFexCore

@Suite struct DaemonCLITests {
    let dev = AppPaths(environment: ["HOME": "/h", "OMNIFEX_DEV_SERVER_URL": "http://localhost:5173/"], bundlePath: "/b")
    let packaged = AppPaths(environment: ["HOME": "/h"], bundlePath: "/b")

    @Test func devStopTargetsTheDevInstance() { #expect(DaemonCLI.stopArgs(dev) == ["stop", "--dev"]) }
    @Test func packagedStopTargetsTheRealInstance() { #expect(DaemonCLI.stopArgs(packaged) == ["stop"]) }

    @Test func stopCanLeaveTheVMsRunning() {
        #expect(DaemonCLI.stopArgs(packaged, keepVms: true) == ["stop", "--keep-vms"])
        #expect(DaemonCLI.stopArgs(dev, keepVms: true) == ["stop", "--dev", "--keep-vms"])
        #expect(DaemonCLI.keepVmsFlag(true) == ["--keep-vms"])
        #expect(DaemonCLI.keepVmsFlag(false) == [])
    }

    @Test func limaStartedTargetsTheSameInstance() {
        #expect(DaemonCLI.limaStartedArgs(packaged) == ["lima-started"])
        #expect(DaemonCLI.limaStartedArgs(dev) == ["lima-started", "--dev"])
    }

    @Test func readsTheVMListFromTheLastStdoutLine() {
        #expect(DaemonCLI.parseVmList("[\"management\",\"ci\"]\n") == ["management", "ci"])
        #expect(DaemonCLI.parseVmList("[lifecycle] noise\n[]\n") == [])
        #expect(DaemonCLI.parseVmList("") == [])
        #expect(DaemonCLI.parseVmList("not json") == [])
        #expect(DaemonCLI.parseVmList("[1, \"a\"]") == ["a"])
    }

    @Test func everyDaemonJoinsTheAppsGroup() { #expect(DaemonCLI.group == .callers) }

    @Test func quitOutwaitsTheStopCommand() { #expect(DaemonCLI.quitStopTimeout > 5) }
}
