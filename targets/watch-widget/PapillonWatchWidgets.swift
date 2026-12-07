import SwiftUI
import WidgetKit

// Complications for the watch faces: when to leave, the next course, the average.
// They read the snapshot the watch app saved in the app group (SharedSnapshot).

struct SnapshotEntry: TimelineEntry {
    let date: Date
    let snapshot: WatchSnapshot
}

struct SnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> SnapshotEntry { SnapshotEntry(date: .now, snapshot: .preview) }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        completion(SnapshotEntry(date: .now, snapshot: context.isPreview ? .preview : SharedSnapshot.load()))
    }

    /// One entry per course boundary and per departure, so the face moves on by itself.
    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        let snap = SharedSnapshot.load()
        let now = Date()
        var dates: Set<Date> = [now]
        for c in snap.courses.prefix(12) {
            dates.insert(c.startDate); dates.insert(c.endDate)
        }
        if let trip = snap.transit { dates.insert(trip.leaveDate); dates.insert(trip.arriveDate) }
        let entries = dates.filter { $0 >= now.addingTimeInterval(-1) }.sorted().prefix(30).map { SnapshotEntry(date: $0, snapshot: snap) }
        completion(Timeline(entries: Array(entries), policy: .after(now.addingTimeInterval(30 * 60))))
    }
}

private extension WatchSnapshot {
    func nextCourse(after date: Date) -> WCourse? { courses.first { $0.endDate > date && !$0.canceled } }
    func trip(at date: Date) -> WTrip? {
        guard let t = transit, t.arriveDate > date else { return nil }
        return t
    }

    static let preview: WatchSnapshot = {
        var s = WatchSnapshot.empty
        s.updated = Date().timeIntervalSince1970
        let start = Date().addingTimeInterval(17 * 60).timeIntervalSince1970
        s.courses = [WCourse(id: "1", name: "Mathématiques", room: "B204", teacher: nil, color: "1E6FD6", start: start, end: start + 3600, canceled: false)]
        s.grades = WGrades(average: 14.82, classAverage: 12.4, recent: [])
        s.transit = WTrip(isDeparture: true, leave: Date().addingTimeInterval(12 * 60).timeIntervalSince1970, arrive: start - 300,
                          destination: "Lycée", lines: [WLine(code: "4", color: "#CF009E", textColor: "#FFFFFF", mode: "metro")],
                          disrupted: nil, alert: nil, steps: [])
        return s
    }()
}

private let primary = Color(hex: "29947A")

// MARK: - Départ

struct DepartureView: View {
    @Environment(\.widgetFamily) var family
    let entry: SnapshotEntry

    var body: some View {
        if let trip = entry.snapshot.trip(at: entry.date) {
            let color = trip.disrupted == "blocking" ? Color(hex: "D93A3A") : Color(hex: "E8901C")
            switch family {
            case .accessoryCircular:
                VStack(spacing: 0) {
                    Image(systemName: trip.disrupted != nil ? "exclamationmark.triangle.fill" : "tram.fill").font(.system(size: 11))
                    Text(trip.leaveDate, style: .time).font(.system(size: 13, weight: .bold)).minimumScaleFactor(0.6)
                }
                .widgetAccentable()
            case .accessoryInline:
                Text("\(trip.isDeparture ? "Partez à" : "Départ à") \(trip.leaveDate.formatted(date: .omitted, time: .shortened))\(trip.lines.first.map { " · \($0.code)" } ?? "")")
            case .accessoryCorner:
                Image(systemName: "tram.fill")
                    .widgetLabel { Text(trip.leaveDate, style: .time) }
            default:
                VStack(alignment: .leading, spacing: 1) {
                    HStack(spacing: 3) {
                        ForEach(Array(trip.lines.prefix(4).enumerated()), id: \.offset) { _, l in
                            Text(l.code).font(.system(size: 11, weight: .bold)).foregroundStyle(Color(hex: l.textColor))
                                .frame(minWidth: 16, minHeight: 16).padding(.horizontal, l.code.count > 2 ? 3 : 0)
                                .background(Capsule().fill(Color(hex: l.color)))
                        }
                        Text(trip.destination).font(.system(size: 13, weight: .semibold)).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Text("\(trip.isDeparture ? "Partez à" : "Départ à") \(trip.leaveDate.formatted(date: .omitted, time: .shortened))")
                        .font(.system(size: 16, weight: .bold)).foregroundStyle(trip.disrupted != nil ? color : .primary)
                    Text(trip.leaveDate, style: .relative).font(.system(size: 12)).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        } else {
            Image(systemName: "tram").foregroundStyle(.secondary)
        }
    }
}

// MARK: - Prochain cours

struct NextCourseView: View {
    @Environment(\.widgetFamily) var family
    let entry: SnapshotEntry

    var body: some View {
        if let c = entry.snapshot.nextCourse(after: entry.date) {
            let color = Color(hex: c.color).adjusted(0.2)
            let ongoing = c.startDate <= entry.date
            switch family {
            case .accessoryCircular:
                Gauge(value: progress(c), in: 0...1) {
                    Text(String(c.name.prefix(3)))
                } currentValueLabel: {
                    Text(ongoing ? c.endDate : c.startDate, style: .time).minimumScaleFactor(0.5)
                }
                .gaugeStyle(.accessoryCircular).tint(color)
            case .accessoryInline:
                Text("\(c.name) · \(c.startDate.formatted(date: .omitted, time: .shortened))\(c.room.map { " · \($0)" } ?? "")")
            case .accessoryCorner:
                Text(c.startDate, style: .time).widgetLabel { Text(c.name) }
            default:
                HStack(spacing: 6) {
                    Capsule().fill(color).frame(width: 4)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(ongoing ? "En cours" : "Prochain cours").font(.system(size: 11, weight: .semibold)).foregroundStyle(.secondary)
                        Text(c.name).font(.system(size: 15, weight: .bold)).foregroundStyle(color).lineLimit(1)
                        Text("\(c.startDate.formatted(date: .omitted, time: .shortened))\(c.room.map { " · \($0)" } ?? "")")
                            .font(.system(size: 12)).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                }
            }
        } else {
            Image(systemName: "moon.stars").foregroundStyle(.secondary)
        }
    }

    private func progress(_ c: WCourse) -> Double {
        let total = c.endDate.timeIntervalSince(c.startDate)
        guard total > 0, c.startDate <= entry.date else { return 0 }
        return min(1, entry.date.timeIntervalSince(c.startDate) / total)
    }
}

// MARK: - Moyenne

struct AverageView: View {
    @Environment(\.widgetFamily) var family
    let entry: SnapshotEntry

    var body: some View {
        if let avg = entry.snapshot.grades.average {
            switch family {
            case .accessoryInline:
                Text("Moyenne \(avg.frGrade)/20")
            default:
                Gauge(value: avg, in: 0...20) {
                    Image(systemName: "chart.pie.fill")
                } currentValueLabel: {
                    Text(avg.frGrade).minimumScaleFactor(0.5)
                }
                .gaugeStyle(.accessoryCircular).tint(primary)
            }
        } else {
            Image(systemName: "chart.pie").foregroundStyle(.secondary)
        }
    }
}

struct DepartureComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "papillon.departure", provider: SnapshotProvider()) { entry in
            DepartureView(entry: entry).containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Départ")
        .description("Quand partir pour arriver à l'heure en cours.")
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryInline, .accessoryCorner])
    }
}

struct NextCourseComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "papillon.nextcourse", provider: SnapshotProvider()) { entry in
            NextCourseView(entry: entry).containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Prochain cours")
        .description("Le prochain cours, sa salle et son heure.")
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryInline, .accessoryCorner])
    }
}

struct AverageComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "papillon.average", provider: SnapshotProvider()) { entry in
            AverageView(entry: entry).containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Moyenne")
        .description("Ta moyenne générale.")
        .supportedFamilies([.accessoryCircular, .accessoryInline])
    }
}

@main
struct PapillonWatchWidgets: WidgetBundle {
    var body: some Widget {
        DepartureComplication()
        NextCourseComplication()
        AverageComplication()
    }
}
