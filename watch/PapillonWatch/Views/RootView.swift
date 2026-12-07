import SwiftUI

/// Same tabs as the phone app: Accueil, Départ, Calendrier, Tâches, Notes, Menu, Cartes.
struct RootView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        TabView {
            NavigationStack { HomeView() }
            if store.snapshot.transit != nil {
                NavigationStack { TransitView() }
            }
            NavigationStack { CoursesView() }
            NavigationStack { TasksView() }
            NavigationStack { GradesView() }
            NavigationStack { MenuView() }
            NavigationStack { CardsView() }
        }
        .tabViewStyle(.verticalPage)
        .overlay {
            if !store.hasData {
                VStack(spacing: 6) {
                    Text("Papillon").font(.sn(18, .bold))
                    Text("Ouvre l'app sur ton iPhone pour synchroniser.")
                        .font(.sn(13)).multilineTextAlignment(.center).foregroundStyle(.secondary)
                }
                .padding().background(.black)
            }
        }
    }
}
