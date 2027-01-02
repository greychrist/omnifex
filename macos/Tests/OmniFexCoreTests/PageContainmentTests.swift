import Foundation
import Network
import Testing
import WebKit
@testable import OmniFexCore

/// What a listener saw. Connections are recorded as well as requests: a preconnect sends no request.
private final class Sightings: @unchecked Sendable {
    private let lock = NSLock()
    private var seen: Set<String> = []
    func add(_ s: String) { lock.withLock { _ = seen.insert(s) } }
    var all: Set<String> { lock.withLock { seen } }
}

private final class Listener: Sendable {
    let listener: NWListener
    let seen = Sightings()
    let body: String

    init(_ parameters: NWParameters, body: String = "") throws {
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
        listener = try NWListener(using: parameters)
        self.body = body
    }

    func start() async throws -> UInt16 {
        listener.newConnectionHandler = { [seen, body] connection in
            seen.add("connection")
            connection.start(queue: .global())
            connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { data, _, _, _ in
                let words = String(decoding: data ?? Data(), as: UTF8.self).split(separator: " ")
                if words.count > 1 { seen.add(String(words[1])) }
                let reply = "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: \(body.utf8.count)\r\nConnection: close\r\n\r\n\(body)"
                connection.send(content: Data(reply.utf8), completion: .contentProcessed { _ in connection.cancel() })
            }
        }
        listener.start(queue: .global())
        for _ in 0..<200 {
            if let port = listener.port?.rawValue, port != 0, listener.state == .ready { return port }
            try await Task.sleep(for: .milliseconds(10))
        }
        throw CancellationError()
    }
}

private struct Frames: Decodable {
    struct Document: Decodable { let raw, scripts, `static`: String }
    let empty: Document
    let attacks: [String: Document]

    static func load() throws -> Frames {
        let file = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "Fixtures/page-frames.json")
        return try JSONDecoder().decode(Frames.self, from: Data(contentsOf: file))
    }
}

/// The `Content-Security-Policy` line of the app's real page.
private func appPagePolicy() throws -> String {
    let index = URL(filePath: #filePath).appending(path: "../../../../index.html").standardizedFileURL
    let line = try String(contentsOf: index, encoding: .utf8).split(separator: "\n").first { $0.contains("Content-Security-Policy") }
    return String(try #require(line))
}

@MainActor
private final class Host: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    let webView: WKWebView
    private let window: NSWindow
    private let guardFrames: Bool
    private(set) var policy = NavigationPolicy(appOrigin: nil, devServer: nil)
    private(set) var reports: [[String: Any]] = []
    private(set) var bridgeAnswers: [Bool] = []
    private(set) var escapes: [String] = []
    private var loaded = false

    init(native: Bool) async throws {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        guardFrames = native
        webView = WKWebView(frame: NSRect(x: 0, y: 0, width: 800, height: 600), configuration: configuration)
        window = NSWindow(contentRect: NSRect(x: -30000, y: -30000, width: 800, height: 600), styleMask: .borderless, backing: .buffered, defer: false)
        super.init()
        window.isReleasedWhenClosed = false
        window.contentView = webView
        webView.navigationDelegate = self
        let content = webView.configuration.userContentController
        content.addScriptMessageHandler(self, contentWorld: .page, name: "omnifex")
        content.addUserScript(WKUserScript(source: "window.__omnifexNative = {};", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if native { try #require(await PageContainment.install(on: content)) }
    }

    func open(port: UInt16) async throws {
        let url = try #require(URL(string: "http://127.0.0.1:\(port)/"))
        policy = NavigationPolicy(appOrigin: url, devServer: nil)
        webView.load(URLRequest(url: url))
        try await wait { self.loaded }
    }

    func show(_ name: String, _ document: String) async throws {
        _ = try await webView.callAsyncJavaScript("""
            let f = document.getElementById(name);
            if (!f) { f = document.createElement('iframe'); f.id = name; f.setAttribute('sandbox', 'allow-scripts'); document.body.append(f); }
            f.srcdoc = text;
            """, arguments: ["name": name, "text": document], contentWorld: .page)
    }

    func wait(_ seconds: Double = 10, until done: () -> Bool) async throws {
        let end = Date(timeIntervalSinceNow: seconds)
        while !done(), Date() < end { try await Task.sleep(for: .milliseconds(50)) }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loaded = true }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url?.absoluteString ?? ""
        if action.targetFrame?.isMainFrame ?? true {
            if loaded { escapes.append(url) }
            return decisionHandler(loaded ? .cancel : .allow)
        }
        decisionHandler(!guardFrames || policy.allowsSubframe(url) ? .allow : .cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        let origin = message.frameInfo.securityOrigin
        bridgeAnswers.append(policy.allowsBridge(isMainFrame: message.frameInfo.isMainFrame, scheme: origin.protocol, host: origin.host, port: origin.port))
        reports.append(message.body as? [String: Any] ?? [:])
        replyHandler(nil, "refused")
    }
}

/// Serialized: each test owns a window and several listeners.
@MainActor
@Suite(.serialized) struct PageContainmentTests {
    private struct Escaped: Equatable {
        var servers: Set<String> = []
        var preconnects: Set<String> = []
        var stun: Set<String> = []
        var daemon: Set<String> = []
        var navigations: [String] = []
    }

    /// Runs every attack at once in one window and reports what got out.
    private func run(native: Bool, appPolicy: String, pick: (Frames.Document) -> String, until done: (Escaped) -> Bool) async throws -> Escaped {
        let app = try Listener(.tcp, body: "<!doctype html>\(appPolicy)<body>")
        let (evil, pre, stun) = (try Listener(.tcp), try Listener(.tcp), try Listener(.udp))
        defer { for l in [app, evil, pre, stun] { l.listener.cancel() } }
        let (appPort, evilPort, prePort, stunPort) = (try await app.start(), try await evil.start(), try await pre.start(), try await stun.start())

        let host = try await Host(native: native)
        try await host.open(port: appPort)
        for (name, document) in try Frames.load().attacks {
            var text = pick(document)
            for (mark, port) in ["EVIL": evilPort, "APP": appPort, "PRE": prePort, "STUN": stunPort] {
                text = text.replacing(mark, with: "127.0.0.1:\(port)")
            }
            try await host.show(name, text)
        }
        let escaped = {
            Escaped(
                servers: evil.seen.all, preconnects: pre.seen.all, stun: stun.seen.all,
                daemon: app.seen.all.subtracting(["connection", "/", "/favicon.ico"]), navigations: host.escapes
            )
        }
        try await host.wait(6) { done(escaped()) }
        return escaped()
    }

    @Test func theAttacksWorkWhenNothingStopsThem() async throws {
        let names = ["network", "beacon", "selfNavigation?secret", "metaRefresh", "linkClick", "ping", "dataNavigation", "blobNavigation", "nestedFrame", "nestedDocument", "nestedNavigation", "styles", "links", "media", "worker"]
        let servers = Set(names.map { "/\($0)" })
        let daemon: Set = ["/ws/network", "/ws/nestedDocument", "/daemonNavigation"]
        let result = try await run(native: false, appPolicy: "", pick: \.raw) {
            $0.servers.isSuperset(of: servers) && !$0.preconnects.isEmpty && !$0.stun.isEmpty && $0.daemon.isSuperset(of: daemon)
        }
        #expect(servers.subtracting(result.servers).isEmpty)
        #expect(daemon.subtracting(result.daemon).isEmpty)
        #expect(!result.preconnects.isEmpty)
        #expect(!result.stun.isEmpty)
    }

    @Test func nothingGetsOutInTheMacApp() async throws {
        #expect(try await run(native: true, appPolicy: appPagePolicy(), pick: \.scripts) { _ in false } == Escaped())
    }

    /// Scripts off and no native help, which is all an iPad's Safari has.
    @Test func nothingGetsOutInABrowser() async throws {
        #expect(try await run(native: false, appPolicy: appPagePolicy(), pick: \.static) { _ in false } == Escaped())
    }

    @Test func aPageReachesNeitherTheAppNorTheBridge() async throws {
        let app = try Listener(.tcp, body: "<!doctype html>\(try appPagePolicy())<body>")
        defer { app.listener.cancel() }
        let host = try await Host(native: true)
        try await host.open(port: try await app.start())
        #expect(try await host.webView.evaluateJavaScript("document.cookie = 'app=1'; document.cookie") as? String == "app=1")
        try await host.show("p", try Frames.load().empty.scripts + """
            <script>
            const tried = {};
            const attempt = (name, f) => { try { tried[name] = f() ? 'reached' : 'nothing there'; } catch { tried[name] = 'refused'; } };
            attempt('parentDocument', () => parent.document);
            attempt('parentBridge', () => parent.__omnifexNative);
            attempt('ownBridge', () => window.__omnifexNative);
            attempt('storage', () => localStorage);
            attempt('cookies', () => document.cookie);
            webkit.messageHandlers.omnifex.postMessage(tried).catch((e) => webkit.messageHandlers.omnifex.postMessage({ answer: String(e) }).catch(() => {}));
            </script>
            """)
        try await host.wait { host.reports.count == 2 }
        #expect(host.reports.first as? [String: String] == [
            "parentDocument": "refused", "parentBridge": "refused", "ownBridge": "nothing there", "storage": "refused", "cookies": "nothing there",
        ])
        #expect(host.bridgeAnswers == [false, false])
    }

    @Test(arguments: [true, false]) func aReloadKeepsTheScrollPosition(scripts: Bool) async throws {
        let app = try Listener(.tcp, body: "<!doctype html>\(try appPagePolicy())<body>")
        defer { app.listener.cancel() }
        let host = try await Host(native: true)
        try await host.open(port: try await app.start())
        let empty = try Frames.load().empty
        let page = { (script: String) in
            (scripts ? empty.scripts : empty.static)
                + "<div style='height:5000px'>x</div><p id='end'>end</p><div style='height:5000px'></div>"
                + "<script nonce='fixture-nonce'>\(script)</script>"
        }
        let report = "webkit.messageHandlers.omnifex.postMessage({ y: Math.round(scrollY) }).catch(() => {})"
        try await host.show("p", page("setTimeout(() => { const a = document.createElement('a'); a.href = '#end'; document.body.append(a); a.click(); setTimeout(() => { \(report) }, 300) }, 500)"))
        try await host.wait { host.reports.count == 1 }
        let scrolled = try #require(host.reports.first?["y"] as? Int)
        #expect(scrolled > 4000, "a # link scrolls inside the page")
        try await host.show("p", page("setTimeout(() => { \(report) }, 500)"))
        try await host.wait { host.reports.count == 2 }
        #expect(host.reports.last?["y"] as? Int == scrolled)
    }
}
