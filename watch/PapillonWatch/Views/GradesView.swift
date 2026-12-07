import SwiftUI

struct GradesView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                if let avg = store.snapshot.grades.average {
                    VStack(alignment: .leading, spacing: 0) {
                        SectionHeader("Moyenne générale")
                        HStack(alignment: .firstTextBaseline, spacing: 2) {
                            Text(avg.frGrade).font(.sn(40, .black)).foregroundStyle(PapillonTheme.primary.adjusted(0.2))
                            Text("/20").font(.sn(15)).foregroundStyle(.secondary)
                        }.padding(.leading, 4)
                        if let c = store.snapshot.grades.classAverage {
                            Text("Classe : " + c.frGrade).font(.sn(12)).foregroundStyle(.secondary).padding(.leading, 4)
                        }
                    }
                } else {
                    EmptyState(icon: "chart.pie", title: "Pas encore de notes")
                }
                if !store.snapshot.grades.recent.isEmpty { SectionHeader("Dernières notes") }
                ForEach(store.snapshot.grades.recent) { g in
                    let tint = Color(hex: g.color).adjusted(0.5)
                    HStack(spacing: 8) {
                        Text(g.emoji).font(.system(size: 18))
                        VStack(alignment: .leading, spacing: 0) {
                            Text(g.title).font(.sn(14, .bold)).foregroundStyle(tint).lineLimit(1)
                            Text(g.subject).font(.sn(11)).foregroundStyle(tint.opacity(0.6)).lineLimit(1)
                        }
                        Spacer(minLength: 0)
                        HStack(alignment: .firstTextBaseline, spacing: 1) {
                            Text(g.value.map { $0.frGrade } ?? "–").font(.sn(18, .black)).foregroundStyle(tint)
                            Text("/" + g.outOf.frGrade).font(.sn(10)).foregroundStyle(tint.opacity(0.6))
                        }
                    }
                    .padding(10)
                    .background {
                        RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(white: 0.11))
                            .overlay { LinearGradient(colors: [Color(hex: g.color).opacity(0.25), Color(hex: g.color).opacity(0.04)], startPoint: .topLeading, endPoint: .bottomTrailing).clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous)) }
                    }
                }
            }
        }
        .navigationTitle("Notes")
    }
}
