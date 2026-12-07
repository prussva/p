import SwiftUI

/// Course card: same recipe as Papillon's `Course` component (tinted gradient, 6 pt bar, tinted text).
struct CourseCard: View {
    let course: WCourse
    var compact = false

    var body: some View {
        let base = Color(hex: course.color)
        let text = course.canceled ? Color.secondary : base.adjusted(0.1)
        HStack(spacing: 8) {
            Capsule().fill(text).frame(width: 5)
            VStack(alignment: .leading, spacing: 1) {
                Text(course.name).font(.sn(compact ? 15 : 17, .bold)).foregroundStyle(text)
                    .strikethrough(course.canceled).lineLimit(2)
                if let room = course.room, !room.isEmpty {
                    Label(room, systemImage: "mappin.and.ellipse").font(.sn(12, .semibold)).foregroundStyle(text).labelStyle(.titleAndIcon)
                }
                if course.canceled {
                    Text("Cours annulé").font(.sn(12, .bold)).foregroundStyle(Color(hex: "DC1400").adjusted(0.4))
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10).padding(.vertical, 9)
        .background {
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(course.canceled ? AnyShapeStyle(Color(white: 0.1)) : AnyShapeStyle(LinearGradient(
                    colors: [base.adjusted(-0.7).opacity(0.7), base.adjusted(-0.8).opacity(0.7)], startPoint: .top, endPoint: .bottom)))
        }
        .overlay { RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(base.adjusted(0.7).opacity(0.21), lineWidth: 1) }
    }
}

struct TimesLabel: View {
    let course: WCourse
    var body: some View {
        VStack(spacing: 0) {
            Text(course.startDate.formatted(date: .omitted, time: .shortened)).font(.sn(13, .bold))
            Text(course.endDate.formatted(date: .omitted, time: .shortened)).font(.sn(11)).foregroundStyle(.secondary)
        }
    }
}

struct SectionHeader: View {
    let title: String
    init(_ t: String) { title = t }
    var body: some View {
        Text(title).font(.sn(13, .semibold)).foregroundStyle(.secondary).padding(.leading, 4)
    }
}

struct EmptyState: View {
    let icon: String
    let title: String
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: icon).font(.system(size: 26)).foregroundStyle(.secondary)
            Text(title).font(.sn(15, .semibold)).multilineTextAlignment(.center)
        }.frame(maxWidth: .infinity).padding(.top, 20)
    }
}
