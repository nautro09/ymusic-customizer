import AppKit
import WebKit

final class SiteCheck:NSObject,WKNavigationDelegate {
    var web:WKWebView!
    var attempt=0
    func start(){
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.defaultWebpagePreferences.preferredContentMode = .desktop
        web=WKWebView(frame:NSRect(x:0,y:0,width:393,height:750),configuration:config)
        web.navigationDelegate=self
        // WKWebView without a window is always hidden. Simulate a visible document in this fixture only.
        web.loadHTMLString("""
            <!doctype html><meta charset="utf-8">
            <main class="VibePage_root__x">
              <div class="VibePlayerBar_root__x">
                <button aria-label="Следующий трек">›</button>
              </div>
            </main>
            <script>Object.defineProperty(document,'hidden',{value:false})</script>
            """,baseURL:URL(string:"https://music.yandex.ru/"))
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        guard webView.url?.host=="music.yandex.ru",webView.url?.scheme=="https" else{return}
        attempt+=1
        let current=attempt
        DispatchQueue.main.asyncAfter(deadline:.now()+0.1){
            guard current==self.attempt,webView.url?.host=="music.yandex.ru" else{return}
            let js=try! String(contentsOfFile:"build/Music.js",encoding:.utf8)
            webView.evaluateJavaScript(js+"\n;window.__ymcMobile?.settings({smartTheme:false,background:'#124366',show_next:false})"){ value,error in
                if let error {print(error.localizedDescription);exit(1)}
                webView.evaluateJavaScript("""
                  [!!window.__ymcMobile, getComputedStyle(document.querySelector('button')).display==='none',
                   getComputedStyle(document.documentElement).getPropertyValue('--ymc-start').replaceAll(' ', '').includes('18,67,102')]
                """){ result,_ in
                    let checks=result as? [Bool] ?? []
                    print("WebKit module, wave, theme",checks)
                    exit(checks == [true,true,true] ? 0 : 1)
                }
            }
        }
    }
}
let app=NSApplication.shared
app.setActivationPolicy(.prohibited)
let test=SiteCheck()
test.start()
DispatchQueue.main.asyncAfter(deadline:.now()+22){print("Fixture timeout");exit(2)}
app.run()
