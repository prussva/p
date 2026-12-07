import SwiftUI

@main
struct MorphoApp: App {
    @StateObject private var store = AppStore()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            ZStack {
                if store.accounts.isEmpty {
                    LoginView()
                } else {
                    RootView()
                }
                if store.lockEnabled && !store.unlocked { LockView() }
            }
            .environmentObject(store)
            .tint(store.accent)
            .preferredColorScheme(store.scheme)
            .task { await store.refresh() }
            .onChange(of: phase) { _, new in
                if new == .background { store.unlocked = !store.lockEnabled }
                if new == .active { store.unlock(); Task { await store.refresh() } }
            }
        }
    }
}
