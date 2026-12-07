import ExpoModulesCore
import WatchConnectivity

/// WatchConnectivity session owner. The latest snapshot is sent as the application
/// context, so the watch always opens on fresh data even if it was asleep when we sent it.
final class PapillonWatchSession: NSObject, WCSessionDelegate {
  static let shared = PapillonWatchSession()

  private var pending: String?

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  func send(_ json: String) -> Bool {
    guard WCSession.isSupported() else { return false }
    activate()
    let session = WCSession.default
    guard session.activationState == .activated else {
      pending = json   // flushed once activation completes
      return false
    }
    guard session.isPaired, session.isWatchAppInstalled else { return false }
    do {
      try session.updateApplicationContext(["snapshot": json])
      return true
    } catch {
      return false
    }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated, let json = pending {
      pending = nil
      _ = send(json)
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}
  func sessionDidDeactivate(_ session: WCSession) { session.activate() }
}

public class PapillonWatchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PapillonWatch")

    OnCreate { PapillonWatchSession.shared.activate() }

    Function("isSupported") { () -> Bool in
      WCSession.isSupported()
    }

    Function("isWatchAppInstalled") { () -> Bool in
      WCSession.isSupported() && WCSession.default.isWatchAppInstalled
    }

    /// Returns true when the snapshot was handed to the system, false when there is no watch to send to.
    Function("send") { (json: String) -> Bool in
      PapillonWatchSession.shared.send(json)
    }
  }
}
