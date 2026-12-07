import Foundation

/// Where the watch app keeps the last snapshot, shared with the complications
/// through an app group. Add this file, Models.swift and Theme.swift to both targets.
enum SharedSnapshot {
    static let group = "group.xyz.getpapillon.ios.watch"
    static let key = "papillon.watch.snapshot"

    static var defaults: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    static func load() -> WatchSnapshot {
        guard let json = defaults.string(forKey: key), let data = json.data(using: .utf8),
              let snap = try? JSONDecoder().decode(WatchSnapshot.self, from: data) else { return .empty }
        return snap
    }
}
