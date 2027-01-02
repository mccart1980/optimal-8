"""Prepare an unsigned, disposable simulator-only film measurement build.

The actual app, its React components, packaged MP4s and Capacitor URL handler
are unchanged. An isolated checkout receives a driver script and a Swift
result collector; these never go into any release build.
"""
from pathlib import Path
import shutil, sys

root=Path(sys.argv[1]).resolve()
driver=Path(sys.argv[2]).resolve()
if ".git" not in [x.name for x in root.iterdir()]:
    raise SystemExit("Expected isolated worktree")
html=root/"index.html"
s=html.read_text()
anchor='<script type="module" src="/src/main.jsx"></script>'
assert s.count(anchor)==1
s=s.replace(anchor,'<script src="/native-film-proof-driver.js"></script>\n    '+anchor)
html.write_text(s)
shutil.copyfile(driver,root/"public/native-film-proof-driver.js")

swift=root/"ios/App/App/FighterStorePlugin.swift"
s=swift.read_text()
assert "import Capacitor" in s
s=s.replace("import Capacitor","import Capacitor\n#if targetEnvironment(simulator)\nimport WebKit\nimport UIKit\n#endif",1)
anchor="bridge?.registerPluginInstance(FighterDistancePlugin())"
assert s.count(anchor)==1
s=s.replace(anchor,anchor+"\n        #if targetEnvironment(simulator)\n        readFilmProofResult(attempt: 0)\n        #endif")
s+="""

#if targetEnvironment(simulator)
// Proof collector only: reads a completed JSON result from the real WKWebView
// and writes one file into this disposable simulator app's Documents directory.
private extension FighterBridgeController {
    func proofWebView(_ v: UIView) -> WKWebView? {
        if let web = v as? WKWebView { return web }
        for child in v.subviews { if let web = proofWebView(child) { return web } }
        return nil
    }
    func readFilmProofResult(attempt: Int) {
        guard attempt < 180 else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in
            guard let self else { return }
            guard let web = self.proofWebView(self.view) else {
                self.readFilmProofResult(attempt: attempt + 1); return
            }
            // Independent heartbeat makes missing navigation and a missing result collector distinguishable.
            web.evaluateJavaScript("window.__FIGHTER_FILM_PROOF_PROGRESS__ || null") { answer, error in
                if let json = answer as? String, let data = json.data(using: .utf8),
                   let docs = try? FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true) {
                    try? data.write(to: docs.appendingPathComponent("native-film-proof-progress.json"), options: .atomic)
                }
            }
            web.evaluateJavaScript("window.__FIGHTER_FILM_PROOF_RESULT__ || null") { answer, error in
                if let json = answer as? String, let data = json.data(using: .utf8),
                   let docs = try? FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true) {
                    do {
                        guard var report = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
                        report["nativeWrapper"] = [
                            "allowsInlineMediaPlayback": web.configuration.allowsInlineMediaPlayback,
                            "mediaTypesRequiringUserActionForPlaybackRaw": Int(web.configuration.mediaTypesRequiringUserActionForPlayback.rawValue),
                            "lowPowerMode": ProcessInfo.processInfo.isLowPowerModeEnabled,
                            "reduceMotion": UIAccessibility.isReduceMotionEnabled
                        ]
                        let exact = try JSONSerialization.data(withJSONObject: report)
                        try exact.write(to: docs.appendingPathComponent("native-film-proof.json"), options: .atomic)
                    }
                    catch { self.readFilmProofResult(attempt: attempt + 1) }
                } else {
                    self.readFilmProofResult(attempt: attempt + 1)
                }
            }
        }
    }
}
#endif
"""
swift.write_text(s)
print("Prepared test-only native film driver; production playback modules untouched.")
