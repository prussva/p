import SwiftUI

/// A line's code on its color, round like the station signs (④ ⑪ ②).
struct LineBadge: View {
    let line: WLine
    var size: CGFloat = 20
    var body: some View {
        Text(line.code)
            .font(.sn(size * 0.62, .bold))
            .foregroundStyle(Color(hex: line.textColor))
            .lineLimit(1)
            .padding(.horizontal, line.code.count > 2 ? size * 0.25 : 0)
            .frame(minWidth: size, minHeight: size)
            .background(Capsule().fill(Color(hex: line.color)))
    }
}

/// "Ⓜ ④ ⑪ ②": the network sign, then the lines.
struct LineBadges: View {
    let lines: [WLine]
    var size: CGFloat = 20
    var max = 3
    var body: some View {
        HStack(spacing: 3) {
            if let first = lines.first {
                if first.mode == "metro" {
                    Text("M").font(.sn(size * 0.58, .bold)).foregroundStyle(.secondary)
                        .frame(width: size, height: size)
                        .overlay(Circle().stroke(.secondary, lineWidth: size * 0.09))
                } else {
                    Image(systemName: first.mode == "tram" ? "tram.fill" : first.mode == "train" || first.mode == "rer" ? "train.side.front.car" : "bus.fill")
                        .font(.system(size: size * 0.7)).foregroundStyle(.secondary)
                }
            }
            ForEach(Array(lines.prefix(max).enumerated()), id: \.offset) { _, line in
                LineBadge(line: line, size: size)
            }
            if lines.count > max {
                Text("+\(lines.count - max)").font(.sn(size * 0.58, .bold)).foregroundStyle(.secondary)
                    .padding(.horizontal, 5).frame(height: size)
                    .overlay(Capsule().stroke(.secondary, lineWidth: 1))
            }
        }
    }
}

private func alertColor(_ level: String?) -> Color {
    level == "blocking" ? Color(hex: "D93A3A") : Color(hex: "E8901C")
}

/// Compact row for the home page, like the calendar row on the phone.
struct TripRow: View {
    let trip: WTrip
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 5) {
                LineBadges(lines: trip.lines, size: 18)
                Text(trip.destination).font(.sn(14, .semibold)).foregroundStyle(.secondary).lineLimit(1)
            }
            HStack(spacing: 4) {
                if trip.disrupted != nil {
                    Image(systemName: "exclamationmark.triangle.fill").font(.system(size: 11)).foregroundStyle(alertColor(trip.disrupted))
                }
                Text("\(trip.isDeparture ? "Partez à" : "Départ à") \(trip.leaveDate.formatted(date: .omitted, time: .shortened))")
                    .font(.sn(15, .bold))
                    .foregroundStyle(trip.disrupted != nil ? alertColor(trip.disrupted) : .primary)
            }
        }
        .padding(.horizontal, 10).padding(.vertical, 9)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(white: 0.12)))
    }
}

/// "Départ": when to leave, the lines, the disruptions, then each step.
struct TransitView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        TimelineView(.periodic(from: .now, by: 30)) { tl in
            ScrollView {
                if let trip = store.snapshot.transit {
                    content(trip, now: tl.date)
                } else {
                    EmptyState(icon: "tram", title: "Active le transport dans Papillon sur ton iPhone")
                }
            }
            .containerBackground(Color(hex: "E8901C").adjusted(-0.8).gradient, for: .tabView)
            .navigationTitle("Départ")
        }
    }

    @ViewBuilder
    private func content(_ trip: WTrip, now: Date) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text(trip.isDeparture ? "Partez à" : "Départ à").font(.sn(13, .semibold)).foregroundStyle(.secondary)
                Text(trip.leaveDate.formatted(date: .omitted, time: .shortened))
                    .font(.sn(36, .black))
                    .foregroundStyle(trip.disrupted != nil ? alertColor(trip.disrupted) : Color(hex: "E8901C").adjusted(0.3))
                Text(countdown(trip.leaveDate, now)).font(.sn(13, .medium)).foregroundStyle(.secondary)
            }
            .padding(.leading, 4)

            HStack(spacing: 5) {
                LineBadges(lines: trip.lines, size: 20, max: 4)
                Spacer(minLength: 0)
            }.padding(.leading, 4)

            Label(trip.destination, systemImage: trip.isDeparture ? "graduationcap.fill" : "house.fill")
                .font(.sn(14, .semibold)).lineLimit(2).padding(.leading, 4)
            Text("Arrivée \(trip.arriveDate.formatted(date: .omitted, time: .shortened))")
                .font(.sn(12)).foregroundStyle(.secondary).padding(.leading, 4)

            if let alert = trip.alert {
                HStack(alignment: .top, spacing: 6) {
                    Image(systemName: "exclamationmark.triangle.fill")
                    Text(alert).font(.sn(12, .semibold)).lineLimit(4)
                }
                .foregroundStyle(alertColor(trip.disrupted))
                .padding(9)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(alertColor(trip.disrupted).opacity(0.18)))
            }

            SectionHeader("Itinéraire")
            ForEach(Array(trip.steps.enumerated()), id: \.offset) { _, step in
                StepRow(step: step)
            }
        }
    }

    private func countdown(_ date: Date, _ now: Date) -> String {
        let m = Int(date.timeIntervalSince(now) / 60)
        if m < 0 { return "Déjà parti ?" }
        if m == 0 { return "Maintenant" }
        if m < 60 { return "Dans \(m) min" }
        return "Dans \(m / 60) h \(String(format: "%02d", m % 60))"
    }
}

private struct StepRow: View {
    let step: WStep
    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Group {
                if let line = step.line {
                    LineBadge(line: line, size: 22)
                } else {
                    Image(systemName: step.kind == "walk" ? "figure.walk" : "clock")
                        .font(.system(size: 15, weight: .semibold)).foregroundStyle(.secondary)
                        .frame(width: 22, height: 22)
                }
            }
            VStack(alignment: .leading, spacing: 1) {
                switch step.kind {
                case "transit":
                    Text(step.detail.map { "Dir. \($0)" } ?? step.title).font(.sn(14, .bold)).lineLimit(2)
                    Text("\(step.date.formatted(date: .omitted, time: .shortened)) · \(step.title)")
                        .font(.sn(12)).foregroundStyle(.secondary).lineLimit(2)
                case "walk":
                    Text("Marche · \(step.minutes) min").font(.sn(14, .semibold))
                    if !step.title.isEmpty {
                        Text("vers \(step.title)").font(.sn(12)).foregroundStyle(.secondary).lineLimit(2)
                    }
                default:
                    Text("Attente · \(step.minutes) min").font(.sn(14, .semibold)).foregroundStyle(.secondary)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 8).padding(.vertical, 7)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color(white: 0.1)))
    }
}
