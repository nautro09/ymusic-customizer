import UIKit
import WebKit

/// Add one row to the host's Settings data source, then call open(from:) on selection.
@MainActor public enum CustomizerSettings {
    public static func row() -> UITableViewCell {
        let cell = UITableViewCell(style: .default, reuseIdentifier: nil)
        var content = cell.defaultContentConfiguration()
        content.text = "Customizer"
        content.image = UIImage(systemName: "slider.horizontal.3")
        cell.contentConfiguration = content
        cell.accessoryType = .disclosureIndicator
        return cell
    }

    public static func open(from parent: UIViewController) {
        let screen = SettingsController()
        if let navigation = parent.navigationController {
            navigation.pushViewController(screen, animated: true)
        } else {
            screen.navigationItem.rightBarButtonItem = UIBarButtonItem(
                barButtonSystemItem: .done, target: screen, action: #selector(SettingsController.done))
            parent.present(UINavigationController(rootViewController: screen), animated: true)
        }
    }
}

@MainActor private final class SettingsController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Customizer"
        view.backgroundColor = UIColor(white: 0.065, alpha: 1)
        overrideUserInterfaceStyle = .dark
        let editor = CustomizerView(mode: .settings)
        editor.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(editor)
        let edges = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            editor.topAnchor.constraint(equalTo: edges.topAnchor),
            editor.bottomAnchor.constraint(equalTo: edges.bottomAnchor),
            editor.leadingAnchor.constraint(equalTo: edges.leadingAnchor),
            editor.trailingAnchor.constraint(equalTo: edges.trailingAnchor)
        ])
    }
    @objc func done() { dismiss(animated: true) }
}

@MainActor public protocol CustomizerHost: AnyObject {
    func applyCustomizer(_ resolved: [String: Any])
    func seek(trackID: String, seconds: Double)
}

// The script controller retains the receiver, so it must not retain the view.
@MainActor private final class Endpoint: NSObject, WKScriptMessageHandler {
    weak var owner: CustomizerView?
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let raw = message.body as? String,
              raw.utf8.count < 32768,
              let event = try? JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String: Any]
        else { return }
        owner?.receive(event)
    }
}

@MainActor public final class CustomizerView: UIView, WKNavigationDelegate {
    public enum Mode: String { case settings, home, playlist, fullscreen, lyrics }
    public weak var host: CustomizerHost?
    private static let key = "ymc.local.settings.v1"
    private static let changed = Notification.Name("ymc.local.settings.changed")
    private let mode: Mode
    private let web: WKWebView
    private var ready = false
    private var track: [String: Any] = [:]
    private var pending: [Any]?
    private var preferences: [String: Any] {
        UserDefaults.standard.dictionary(forKey: Self.key) ?? [:]
    }

    public init(mode: Mode, host: CustomizerHost? = nil) {
        self.mode = mode
        self.host = host
        let endpoint = Endpoint()
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(endpoint, name: "ymc")
        web = WKWebView(frame: .zero, configuration: config)
        super.init(frame: .zero)
        endpoint.owner = self
        web.navigationDelegate = self
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.frame = bounds
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = mode == .settings
        isUserInteractionEnabled = mode == .settings || mode == .lyrics
        addSubview(web)
        if mode != .settings {
            NotificationCenter.default.addObserver(self, selector: #selector(refresh),
                name: Self.changed, object: nil)
        }
        guard let url = Bundle.module.url(forResource: "Customizer", withExtension: "html"),
              let page = try? String(contentsOf: url, encoding: .utf8) else {
            assertionFailure("Missing Customizer resource")
            return
        }
        web.loadHTMLString(page, baseURL: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    public func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.absoluteString == "about:blank" ? .allow : .cancel)
    }

    @objc private func refresh() { call("settings", [preferences]) }

    public func setTrack(_ data: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(data) else { return }
        track = data
        pending = nil
        call("track", [data])
    }

    public func position(id: String, seconds: Double, playing: Bool, bass: Double = 0, bands: [Double] = []) {
        guard id == track["id"] as? String, seconds.isFinite, bass.isFinite else { return }
        let args: [Any] = [id, seconds, playing, bass, Array(bands.prefix(128))]
        pending = args
        call("position", args)
    }

    private func call(_ name: String, _ arguments: [Any]) {
        guard ready, JSONSerialization.isValidJSONObject(arguments) else { return }
        web.callAsyncJavaScript("window.Customizer[method](...args)",
            arguments: ["method": name, "args": arguments], in: nil, in: .page,
            completionHandler: nil)
    }

    fileprivate func receive(_ event: [String: Any]) {
        if event["type"] as? String == "ready" {
            ready = true
            let config: [String: Any] = ["mode": mode.rawValue, "prefs": preferences, "track": track]
            call("mount", [config])
            if let pending { call("position", pending) }
            return
        }
        guard let data = event["data"] as? [String: Any] else { return }
        switch event["type"] as? String {
        case "save" where mode == .settings:
            guard PropertyListSerialization.propertyList(data, isValidFor: .binary) else { return }
            UserDefaults.standard.set(data, forKey: Self.key)
            NotificationCenter.default.post(name: Self.changed, object: nil)
        case "theme":
            host?.applyCustomizer(data)
        case "seek" where mode == .lyrics:
            if let id = data["id"] as? String, id == track["id"] as? String,
               let seconds = data["seconds"] as? Double, seconds.isFinite, seconds >= 0 {
                host?.seek(trackID: id, seconds: seconds)
            }
        default: break
        }
    }
}
