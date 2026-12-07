import Foundation
import WatchConnectivity

/// Envoie un instantané allégé à l'Apple Watch.
final class PhoneSync: NSObject, WCSessionDelegate {
    static let shared = PhoneSync()
    private override init() { super.init() }

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func push(_ snapshot: Snapshot) {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated, WCSession.default.isPaired else { return }
        let enc = JSONEncoder(); enc.dateEncodingStrategy = .iso8601
        guard let data = try? enc.encode(snapshot.forWatch()) else { return }
        try? WCSession.default.updateApplicationContext(["snapshot": data])
    }

    func session(_ s: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {}
    func sessionDidBecomeInactive(_ s: WCSession) {}
    func sessionDidDeactivate(_ s: WCSession) { s.activate() }
}
