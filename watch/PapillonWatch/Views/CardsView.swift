import SwiftUI
import CoreImage.CIFilterBuiltins

func qrImage(_ text: String) -> Image? {
    let f = CIFilter.qrCodeGenerator()
    f.message = Data(text.utf8)
    f.correctionLevel = "M"
    guard let out = f.outputImage?.transformed(by: CGAffineTransform(scaleX: 8, y: 8)),
          let cg = CIContext().createCGImage(out, from: out.extent) else { return nil }
    return Image(decorative: cg, scale: 1)
}

struct CardDetailView: View {
    let card: WCard
    var body: some View {
        ScrollView {
            VStack(spacing: 8) {
                if let qr = card.qr, let img = qrImage(qr) {
                    img.resizable().interpolation(.none).scaledToFit()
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
