import SwiftUI

struct HomeView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        TimelineView(.periodic(from: .now, by: 60)) { tl in
            let now = tl.date
            let next = store.snapshot.courses.first { $0.endDate > now && !$0.canceled }
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    if let trip = store.snapshot.transit,
                       trip.leaveDate.timeIntervalSince(now) < 3 * 3600,
                       trip.arriveDate > now {
                        SectionHeader(trip.isDeparture ? "Pour aller en cours" : "Retour à la maison")
                        NavigationLink { TransitView() } label: { TripRow(trip: trip) }
                            .buttonStyle(.plain)
                    }
                    if let c = next {
                        SectionHeader(c.startDate <= now ? "En cours" : "Prochain cours · " + untilText(c.startDate, now))
                        CourseCard(course: c)
                    } else {
                        EmptyState(icon: "moon.stars", title: "Plus de cours pour aujourd'hui")
                    }
                    if let task = store.snapshot.tasks.first {
                        SectionHeader("À faire")
                        TaskRow(task: task)
                    }
                    if let avg = store.snapshot.grades.average {
                        SectionHeader("Moyenne générale")
                        HStack(alignment: .firstTextBaseline, spacing: 2) {
                            Text(avg.frGrade).font(.sn(30, .black)).foregroundStyle(PapillonTheme.primary.adjusted(0.2))
                            Text("/20").font(.sn(13)).foregroundStyle(.secondary)
                        }.padding(.leading, 4)
                    }
                }
            }
            .containerBackground(PapillonTheme.primary.adjusted(-0.75).gradient, for: .tabView)
            .navigationTitle("Accueil")
        }
    }

    private func untilText(_ date: Date, _ now: Date) -> String {
        let m = Int(date.timeIntervalSince(now) / 60)
        if m < 1 { return "maintenant" }
        if m < 60 { return "\(m) min" }
        return date.formatted(date: .omitted, time: .shortened)
    }
}
