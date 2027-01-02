import WebKit

/// The half of page containment no content security policy covers: WebRTC and `<link rel=preconnect>` obey none.
/// The other half, and why every page is treated as hostile, is in `src/lib/pages/pageFrame.ts`.
@MainActor
public enum PageContainment {
    /// Every frame, not only the page's own: a frame nested inside it starts with a fresh set of globals.
    static let removeWebRTC = """
    for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) { try { delete window[name]; } catch {} }
    """

    /// Tells the renderer it may run a page's scripts (`containsPages` on the bridge).
    static let announce = "Object.defineProperty(window, '__omnifexContainsPages', { value: true });"

    static let blockChildFrames = """
    [{ "trigger": { "url-filter": ".*", "load-context": ["child-frame"] }, "action": { "type": "block" } }]
    """

    /// Must finish before the app's page loads. On failure nothing is announced, so pages run without scripts.
    @discardableResult
    public static func install(on controller: WKUserContentController) async -> Bool {
        do {
            guard let rules = try await WKContentRuleListStore.default().compileContentRuleList(
                forIdentifier: "omnifex-pages", encodedContentRuleList: blockChildFrames
            ) else { return false }
            controller.add(rules)
        } catch {
            NSLog("[omnifex] page scripts stay off, the content rule did not compile: %@", error.localizedDescription)
            return false
        }
        controller.addUserScript(WKUserScript(source: removeWebRTC, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        controller.addUserScript(WKUserScript(source: announce, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        return true
    }
}
