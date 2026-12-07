// Copy of targets/watch/Theme.swift: keep both in sync (npm run watch:sync).
import SwiftUI
import CoreText

enum PapillonTheme {
    static let primary = Color(hex: "29947A")

    /// Papillon's SN Pro. Falls back to the system font if the files are missing from the target.
    static func registerFonts() {
        for name in ["SNPro-Medium", "SNPro-Semibold", "SNPro-Bold", "SNPro-Black"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "ttf") {
                CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
            }
        }
    }
}

extension Font {
    static func sn(_ size: CGFloat, _ weight: Weight = .medium) -> Font {
        let name: String
        switch weight {
        case .black, .heavy: name = "SNPro-Black"
        case .bold: name = "SNPro-Bold"
        case .semibold: name = "SNPro-Semibold"
        default: name = "SNPro-Medium"
        }
        return .custom(name, size: size)
    }
}

extension Color {
    init(hex: String) {
        let h = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var v: UInt64 = 0
        Scanner(string: h).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }

    /// Same maths as Papillon's `adjustColor`: percent > 0 moves toward white, < 0 toward black.
    func adjusted(_ percent: Double) -> Color {
        #if canImport(UIKit)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        UIColor(self).getRed(&r, green: &g, blue: &b, alpha: &a)
        #else
        let r = 0.0, g = 0.0, b = 0.0
        #endif
        let t: Double = percent < 0 ? 0 : 1
        let p = abs(percent)
        return Color(red: Double(r) + (t - Double(r)) * p, green: Double(g) + (t - Double(g)) * p, blue: Double(b) + (t - Double(b)) * p)
    }
}

extension Double {
    var frGrade: String {
        let s = String(format: "%.2f", self).replacingOccurrences(of: ".", with: ",")
        return s.hasSuffix(",00") ? String(s.dropLast(3)) : (s.hasSuffix("0") ? String(s.dropLast()) : s)
    }
}

func relativeDay(_ date: Date) -> String {
    let cal = Calendar.current
    if cal.isDateInToday(date) { return "aujourd'hui" }
    if cal.isDateInTomorrow(date) { return "demain" }
    if cal.isDateInYesterday(date) { return "hier" }
    return date.formatted(.dateTime.weekday(.abbreviated).day())
}
