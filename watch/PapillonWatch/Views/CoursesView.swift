import SwiftUI

struct CoursesView: View {
    @EnvironmentObject var store: WatchStore

    private var days: [(Date, [WCourse])] {
        let grouped = Dictionary(grouping: store.snapshot.courses) { Calendar.current.startOfDay(for: $0.startDate) }
        return grouped.keys.sorted().map { ($0, grouped[$0]!.sorted { $0.start < $1.start }) }
    }

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 8) {
                if days.isEmpty { EmptyState(icon: "calendar", title: "Aucun cours à venir") }
                ForEach(days, id: \.0) { day, courses in
                    SectionHeader(day.formatted(.dateTime.weekday(.wide).day().month()).capitalized)
                    ForEach(courses) { c in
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
