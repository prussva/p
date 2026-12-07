import SwiftUI

/// Настраиваемая тёмная тема: акцент + фон. Хранится в AppStore, применяется через EnvironmentObject.
struct MorphoTheme: Equatable {
    static let accents: [(name: String, hex: String)] = [("Menthe", "35E0A1"), ("Cobalt", "6C8CFF"), ("Violet", "B07CFF"),
                                                         ("Rose", "FF6FA5"), ("Ambre", "FFB347"), ("Glace", "4DD8F0")]
    static let backgrounds: [(name: String, hex: String)] = [("Nuit", "0D1117"), ("AMOLED", "000000"), ("Minuit", "120C26")]
    var accent: Color
    var background: Color
}

struct ThemedBackground: View {
    @Environment(\.morphoTheme) private var theme
    var body: some View {
        ZStack(alignment: .top) {
            theme.background
            RadialGradient(colors: [theme.accent.opacity(0.30), .clear], center: .top, startRadius: 0, endRadius: 380)
        }.ignoresSafeArea()
    }
}

/// Карточка «стекло».
struct GlassCard<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content.padding(14)
            .background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .background(.ultraThinMaterial.opacity(0.5), in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(.white.opacity(0.1)))
    }
}

private struct ThemeKey: EnvironmentKey { static let defaultValue = MorphoTheme(accent: Color(hex: "35E0A1"), background: Color(hex: "0D1117")) }
extension EnvironmentValues { var morphoTheme: MorphoTheme { get { self[ThemeKey.self] } set { self[ThemeKey.self] = newValue } } }
