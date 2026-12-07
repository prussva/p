import SwiftUI

/// Настроение талисмана.
enum OrbMood: String, CaseIterable, Identifiable, Codable {
    case happy, thinking, sleepy, wow
    var id: String { rawValue }
    var title: String {
        switch self { case .happy: return "Content"; case .thinking: return "Réfléchit"; case .sleepy: return "Dort"; case .wow: return "Wow !" }
    }
    var eye: CGSize {
        switch self { case .happy: return .init(width: 12, height: 24); case .thinking: return .init(width: 12, height: 22)
        case .sleepy: return .init(width: 22, height: 3); case .wow: return .init(width: 20, height: 20) }
    }
    var eyeShift: CGSize { self == .thinking ? .init(width: 10, height: -6) : self == .sleepy ? .init(width: 0, height: 2) : .zero }
    var mouth: CGSize {
        switch self { case .happy: return .init(width: 36, height: 17); case .thinking: return .init(width: 20, height: 4)
        case .sleepy: return .init(width: 12, height: 12); case .wow: return .init(width: 20, height: 24) }
    }
    var cheek: Double { self == .happy ? 0.7 : self == .wow ? 0.8 : self == .sleepy ? 0.4 : 0 }
}

/// 3D-шар с лицом: плавает, дышит, моргает, вокруг вращается кольцо с «спутником».
struct OrbView: View {
    var mood: OrbMood = .happy
    var accent: Color = Color(hex: "35E0A1")
    var size: CGFloat = 150

    @State private var blink = false

    var body: some View {
        TimelineView(.animation) { tl in
            let t = tl.date.timeIntervalSinceReferenceDate
            let float = sin(t * 2 * .pi / 4.5) * 0.065 * size
            let breathe = 1 + 0.035 * sin(t * 2 * .pi / 3.2)
            let angle = (t.truncatingRemainder(dividingBy: 5)) / 5 * 360
            let blinkPhase = t.truncatingRemainder(dividingBy: 4.6)
            let eyeScale = (blinkPhase > 4.15 && blinkPhase < 4.35) ? 0.08 : 1.0

            ZStack {
                ring(angle: angle, front: false)
                orb(eyeScale: eyeScale).scaleEffect(breathe)
                ring(angle: angle, front: true)
            }
            .frame(width: size, height: size)
            .offset(y: float)
            .background(alignment: .bottom) {
                Ellipse().fill(RadialGradient(colors: [accent.opacity(0.5), .clear], center: .center, startRadius: 0, endRadius: size * 0.35))
                    .frame(width: size * 0.7, height: size * 0.1).offset(y: size * 0.22)
                    .scaleEffect(1 - 0.2 * abs(sin(t * .pi / 4.5)))
            }
        }
        .animation(.spring(response: 0.45, dampingFraction: 0.65), value: mood)
        .accessibilityLabel("Compagnon Morpho, \(mood.title)")
    }

    private func orb(eyeScale: Double) -> some View {
        let u = size / 150
        return ZStack {
            Circle().fill(RadialGradient(colors: [accent.mix(.white, 0.45), accent, accent.mix(.black, 0.55)],
                                         center: UnitPoint(x: 0.34, y: 0.28), startRadius: 0, endRadius: size * 0.75))
                .shadow(color: accent.opacity(0.55), radius: 30 * u)
            Circle().stroke(LinearGradient(colors: [.white.opacity(0.35), .clear, .black.opacity(0.35)], startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 3 * u)
                .blur(radius: 3 * u)
            Ellipse().fill(RadialGradient(colors: [.white.opacity(0.85), .clear], center: .center, startRadius: 0, endRadius: 26 * u))
                .frame(width: 52 * u, height: 28 * u).rotationEffect(.degrees(-28)).offset(x: -34 * u, y: -48 * u)
            VStack(spacing: 14 * u) {
                HStack(spacing: 34 * u) {
                    ForEach(0..<2, id: \.self) { _ in
                        Capsule().fill(Color(hex: "0A1018"))
                            .frame(width: mood.eye.width * u, height: mood.eye.height * u)
                            .scaleEffect(y: eyeScale)
                    }
                }
                RoundedRectangle(cornerRadius: min(mood.mouth.width, mood.mouth.height) / 2 * u)
                    .fill(Color(hex: "0A1018")).frame(width: mood.mouth.width * u, height: mood.mouth.height * u)
            }
            .offset(x: mood.eyeShift.width * u, y: mood.eyeShift.height * u)
            HStack {
                Ellipse().fill(Color(hex: "FF7AA8")).frame(width: 22 * u, height: 11 * u).blur(radius: 3 * u)
                Spacer()
                Ellipse().fill(Color(hex: "FF7AA8")).frame(width: 22 * u, height: 11 * u).blur(radius: 3 * u)
            }.padding(.horizontal, 20 * u).offset(y: 18 * u).opacity(mood.cheek)
        }
        .frame(width: size, height: size)
    }

    private func ring(angle: Double, front: Bool) -> some View {
        let d = size * 1.6
        return ZStack {
            Circle().stroke(accent.opacity(0.75), lineWidth: 2).shadow(color: accent.opacity(0.6), radius: 7)
            Circle().fill(.white).frame(width: size * 0.08, height: size * 0.08).shadow(color: accent, radius: 8)
                .offset(y: -d / 2).rotationEffect(.degrees(angle))
        }
        .frame(width: d, height: d)
        .mask(alignment: front ? .bottom : .top) { Rectangle().frame(height: d / 2) .frame(height: d, alignment: front ? .bottom : .top) }
        .rotation3DEffect(.degrees(72), axis: (1, 0, 0), perspective: 0.3)
        .rotation3DEffect(.degrees(-12), axis: (0, 1, 0))
    }
}

extension Color {
    func mix(_ other: Color, _ amount: Double) -> Color {
        #if canImport(UIKit)
        let a = UIColor(self), b = UIColor(other)
        var r1: CGFloat = 0, g1: CGFloat = 0, b1: CGFloat = 0, a1: CGFloat = 0, r2: CGFloat = 0, g2: CGFloat = 0, b2: CGFloat = 0, a2: CGFloat = 0
        a.getRed(&r1, green: &g1, blue: &b1, alpha: &a1); b.getRed(&r2, green: &g2, blue: &b2, alpha: &a2)
        return Color(red: r1 + (r2 - r1) * amount, green: g1 + (g2 - g1) * amount, blue: b1 + (b2 - b1) * amount)
        #else
        return self
        #endif
    }
}
