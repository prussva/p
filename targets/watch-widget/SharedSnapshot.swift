// Copy of targets/watch/SharedSnapshot.swift: keep both in sync (npm run watch:sync).
import Foundation

/// Where the watch app keeps the last snapshot, shared with the complications
/// through an app group. targets/watch-widget keeps a copy of this file, Models.swift and Theme.swift.
enum SharedSnapshot {
    /// group.<iPhone app id>.watch — derived from this target's bundle id
    /// (<app id>.watchkitapp[.widgets]) so personal builds with another id work too.
    static let group: String = {
        let id = Bundle.main.bundleIdentifier ?? "xyz.getpapillon.ios.watchkitapp"
        let app = id.components(separatedBy: ".watchkitapp").first ?? id
        return "group.\(app).watch"
    }()
    static let key = "papillon.watch.snapshot"

    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static func load() -> WatchSnapshot {
        guard let json = defaults.string(forKey: key), let data = json.data(using: .utf8),
              let snap = try? JSONDecoder().decode(WatchSnapshot.self, from: data) else { return .empty }
        return snap
    }
}
