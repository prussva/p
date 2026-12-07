import SwiftUI

private struct MealPart: Identifiable {
    let key: String
    let title: String
    var id: String { key }
}

private let courseOrder: [MealPart] = [
    MealPart(key: "entry", title: "Entrée"), MealPart(key: "main", title: "Plat principal"),
    MealPart(key: "side", title: "Accompagnement"), MealPart(key: "cheese", title: "Fromage"),
    MealPart(key: "dessert", title: "Dessert"), MealPart(key: "drink", title: "Boisson"),
]
private let allergenColor = Color(hex: "E8901C")

struct MealSections: View {
    let title: String
    let meal: WMeal

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.sn(16, .bold)).padding(.leading, 4)
            ForEach(courseOrder) { c in
                if let foods = meal[c.key], !foods.isEmpty {
                    SectionHeader(c.title)
                    VStack(alignment: .leading, spacing: 0) {
                        ForEach(Array(foods.enumerated()), id: \.offset) { _, f in
                            VStack(alignment: .leading, spacing: 3) {
                                Text(f.name).font(.sn(14, .semibold))
                                if let al = f.allergens, !al.isEmpty {
                                    HStack(spacing: 4) {
                                        ForEach(al, id: \.self) { a in
                                            Text(a).font(.sn(10, .bold)).foregroundStyle(allergenColor.adjusted(0.3))
                                                .padding(.horizontal, 6).padding(.vertical, 2)
                                                .background(allergenColor.opacity(0.18), in: Capsule())
                                        }
                                    }
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading).padding(.vertical, 6)
                            Divider().opacity(0.4)
                        }
                    }
                    .padding(.horizontal, 10).padding(.vertical, 2)
                    .background(Color(white: 0.11), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
            }
        }
    }
}

struct MenuDayView: View {
    let day: WMenuDay
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if let l = day.lunch { MealSections(title: "Midi", meal: l) }
                if let d = day.dinner { MealSections(title: "Soir", meal: d) }
                if day.lunch == nil && day.dinner == nil { EmptyState(icon: "fork.knife", title: "Pas de menu") }
            }
        }
        .navigationTitle(day.day.formatted(.dateTime.weekday(.abbreviated).day()))
    }
}

struct MenuView: View {
    @EnvironmentObject var store: WatchStore

    private var days: [WMenuDay] {
        let start = Calendar.current.startOfDay(for: Date())
        return store.snapshot.menu.filter { $0.day >= start }.sorted { $0.date < $1.date }
    }

    var body: some View {
        List {
            if days.isEmpty {
                EmptyState(icon: "fork.knife", title: "Pas de menu disponible").listRowBackground(Color.clear)
            }
            ForEach(days) { day in
                NavigationLink(value: day.date) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(relativeDay(day.day).capitalized).font(.sn(15, .bold))
                        Text(summary(day)).font(.sn(12)).foregroundStyle(.secondary).lineLimit(2)
                    }
                }
            }
        }
        .navigationDestination(for: TimeInterval.self) { t in
            if let d = days.first(where: { $0.date == t }) { MenuDayView(day: d) }
        }
        .navigationTitle("Menu")
    }

    private func summary(_ d: WMenuDay) -> String {
        (d.lunch?["main"]?.first?.name) ?? (d.dinner?["main"]?.first?.name) ?? "Voir le menu"
    }
}
