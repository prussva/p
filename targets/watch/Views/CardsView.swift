import SwiftUI

/// Draws a QR code from the module matrix sent by the iPhone.
struct QRMatrixView: View {
    let matrix: WQRMatrix
    var body: some View {
        Canvas { context, size in
            let n = matrix.size
            guard n > 0, matrix.bits.count == n * n else { return }
            let cell = min(size.width, size.height) / CGFloat(n)
            var path = Path()
            for (i, bit) in matrix.bits.enumerated() where bit == "1" {
                path.addRect(CGRect(x: CGFloat(i % n) * cell, y: CGFloat(i / n) * cell, width: cell, height: cell))
            }
            context.fill(path, with: .color(.black))
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

struct CardDetailView: View {
    let card: WCard
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if let matrix = card.qrMatrix {
                    QRMatrixView(matrix: matrix)
                        .padding(8).background(.white, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
                Text(card.label).font(.sn(14, .semibold)).foregroundStyle(.secondary)
                if card.lunchRemaining > 0 {
                    Text("\(Int(card.lunchRemaining)) repas").font(.sn(22, .black))
                }
                if card.amount != 0 || card.lunchRemaining == 0 {
                    Text(String(format: "%.2f", card.amount).replacingOccurrences(of: ".", with: ",") + " " + (card.currency == "EUR" ? "€" : card.currency))
                        .font(.sn(card.lunchRemaining > 0 ? 14 : 22, .bold))
                }
            }
        }
        .navigationTitle("Carte")
    }
}

struct CardsView: View {
    @EnvironmentObject var store: WatchStore

    var body: some View {
        List {
            if store.snapshot.cards.isEmpty {
                EmptyState(icon: "creditcard", title: "Aucune carte").listRowBackground(Color.clear)
            }
            ForEach(store.snapshot.cards) { c in
                NavigationLink(value: c.id) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(c.label).font(.sn(14, .bold)).lineLimit(1)
                        Text(c.lunchRemaining > 0 ? "\(Int(c.lunchRemaining)) repas" :
                                String(format: "%.2f", c.amount).replacingOccurrences(of: ".", with: ",") + " €")
                            .font(.sn(18, .black)).foregroundStyle(PapillonTheme.primary.adjusted(0.2))
                    }
                }
            }
        }
        .navigationDestination(for: String.self) { id in
            if let c = store.snapshot.cards.first(where: { $0.id == id }) { CardDetailView(card: c) }
        }
        .navigationTitle("Cartes")
    }
}
