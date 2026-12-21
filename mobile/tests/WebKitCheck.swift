import AppKit
import WebKit

final class Check: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    var web: WKWebView!
    var saved = false
    func start() throws {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self, name: "ymc")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 820), configuration: config)
        web.navigationDelegate = self
        let html = try String(contentsOfFile: "build/Customizer.html", encoding: .utf8)
        web.loadHTMLString(html, baseURL: nil)
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.absoluteString == "about:blank" ? .allow : .cancel)
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let raw = message.body as? String,
              let obj = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String:Any] else {return}
        if obj["type"] as? String == "save" {
            saved = (obj["data"] as? [String:Any])?["smartTheme"] as? Bool == false
        }
        guard obj["type"] as? String == "ready" else {return}
        web.callAsyncJavaScript("""
        window.Customizer[method](...args)
        if (!document.querySelector('#accent').disabled) throw Error('unlocked');
        document.querySelector('#smartTheme').click();
        if (document.querySelector('#accent').disabled) throw Error('locked');
        for (const button of document.querySelectorAll('nav button')) button.click();
        return document.querySelectorAll('nav button').length
        """, arguments:["method":"mount","args":[["mode":"settings"]]],in:nil,in:.page) { result in
            print(result, "saved", self.saved)
            guard case .success(let value) = result, value as? Int == 6, self.saved else { exit(1) }
            exit(0)
        }
    }
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let check = Check()
try check.start()
DispatchQueue.main.asyncAfter(deadline: .now()+12) { print("WebKit timeout"); exit(2) }
app.run()
