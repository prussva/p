import SwiftUI

@main
struct PapillonWatchApp: App {
    @StateObject private var store = WatchStore()

    init() { PapillonTheme.registerFonts() }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .tint(PapillonTheme.primary)
        }
    }
}
