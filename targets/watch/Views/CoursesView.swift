import SwiftUI

private struct CourseDay: Identifiable {
    let day: Date
    let courses: [WCourse]
    var id: Date { day }
}

struct CoursesView: View {
    @EnvironmentObject var store: WatchStore

    private var days: [CourseDay] {
        let grouped = Dictionary(grouping: store.snapshot.courses) { Calendar.current.startOfDay(for: $0.startDate) }
        return grouped.keys.sorted().map { key in
            CourseDay(day: key, courses: (grouped[key] ?? []).sorted { $0.start < $1.start })
        }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 8) {
                if days.isEmpty { EmptyState(icon: "calendar", title: "Aucun cours à venir") }
                ForEach(days) { d in
                    SectionHeader(d.day.formatted(.dateTime.weekday(.wide).day().month()).capitalized)
                    ForEach(d.courses) { c in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(c.startDate.formatted(date: .omitted, time: .shortened) + " – " + c.endDate.formatted(date: .omitted, time: .shortened))
                                .font(.sn(12, .semibold)).foregroundStyle(.secondary).padding(.leading, 6)
                            CourseCard(course: c, compact: true)
                        }
                    }
                }
            }
        }
        .navigationTitle("Calendrier")
    }
}
