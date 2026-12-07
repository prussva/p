import Foundation
import WatchConnectivity

/// Receives the snapshot pushed by the iPhone app and keeps the last one for offline use.
final class WatchStore: NSObject, ObservableObject, WCSessionDelegate {
    @Published private(set) var snapshot: WatchSnapshot = .empty
    @Published private(set) var hasData = false

    private let key = "papillon.watch.snapshot"

    override init() {
        super.init()
        if let json = UserDefaults.standard.string(forKey: key) { decode(json, persist: false) }
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    private func decode(_ json: String, persist: Bool) {
        guard let data = json.data(using: .utf8),
              let snap = try? JSONDecoder().decode(WatchSnapshot.self, from: data) else { return }
        if persist { UserDefaults.standard.set(json, forKey: key) }
        DispatchQueue.main.async {
            self.snapshot = snap
            self.hasData = snap.updated > 0
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        if let json = session.receivedApplicationContext["snapshot"] as? String { decode(json, persist: true) }
    }

    func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
        if let json = context["snapshot"] as? String { decode(json, persist: true) }
    }
}
