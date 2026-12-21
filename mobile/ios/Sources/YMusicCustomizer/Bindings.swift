import UIKit

/// Retain alongside the view controller. Register views after applying the stock appearance.
@MainActor public final class Bindings: CustomizerHost {
    public enum Item: String {
        case portrait, cover = "show_cover", artist = "show_artist", title = "show_title"
        case previous = "show_previous", next = "show_next", like = "show_like"
        case dislike = "show_dislike", more = "show_more", hints, notifications, filters, search
    }

    public enum Surface: String {
        case panel = "opacity", navigation = "navOpacity", button = "buttonOpacity"
        case player = "controls", playlist = "playlistButtons", progress, likedColor
    }

    private typealias Config = [String: Any]
    private var setters: [(Config?) -> Void] = []
    private var last: Config?
    public var onSeek: ((String, Double) -> Void)?
    public init() {}

    private func bind(_ change: @escaping (Config?) -> Void) {
        setters.append(change)
        if let last { change(last) }
    }

    public func visibility(_ view: UIView, _ role: Item) {
        let hidden = view.isHidden
        bind { [weak view] config in
            view?.isHidden = hidden || (config?[role.rawValue] as? Bool == false)
        }
    }

    private static func color(_ value: Any?, alpha: CGFloat = 1) -> UIColor? {
        guard let hex = value as? String, hex.count == 7, hex.first == "#",
              let n = UInt32(hex.dropFirst(), radix: 16) else { return nil }
        return UIColor(red: CGFloat(n >> 16) / 255, green: CGFloat((n >> 8) & 255) / 255,
                       blue: CGFloat(n & 255) / 255, alpha: alpha)
    }

    public func text(_ label: UILabel) {
        let ink = label.textColor
        let font = label.font
        bind { [weak label] config in
            let scale = CGFloat(config?["scale"] as? Int ?? 100) / 100
            label?.textColor = Self.color(config?["text"]) ?? ink
            if let font { label?.font = font.withSize(font.pointSize * scale) }
        }
    }

    /// Use the background layer alone so the icons retain their original opacity.
    public func background(_ view: UIView, _ role: Surface) {
        let original = view.backgroundColor
        let radius = view.layer.cornerRadius
        bind { [weak view] config in
            let colorOnly = role == .progress || role == .likedColor
            let alpha = CGFloat(config?[role.rawValue] as? Int ?? 100) / 100
            view?.backgroundColor = Self.color(config?[colorOnly ? role.rawValue : "panel"], alpha: alpha) ?? original
            view?.layer.cornerRadius = config == nil ? radius : CGFloat(config?["radius"] as? Int ?? 0)
        }
    }

    public func applyCustomizer(_ resolved: [String: Any]) {
        last = resolved["enabled"] as? Bool == true ? resolved : nil
        for change in setters { change(last) }
    }
    public func seek(trackID: String, seconds: Double) { onSeek?(trackID, seconds) }
    public func close() {
        applyCustomizer([:])
        setters.removeAll()
        onSeek = nil
    }
}
