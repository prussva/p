import Foundation
import SwiftUI

struct Lesson: Identifiable, Codable, Hashable {
    var id: String
    var subject: String
    var teacher: String
    var room: String
    var start: Date
    var end: Date
    var cancelled: Bool = false
    var note: String? = nil
}

struct Homework: Identifiable, Codable, Hashable {
    var id: String
    var subject: String
    var text: String
    var due: Date
    var done: Bool = false
}

struct Grade: Identifiable, Codable, Hashable {
    var id: String
    var subject: String
    var title: String
    var value: Double?          // nil = absent / non noté
    var outOf: Double
    var coef: Double
    var classAverage: Double?
    var date: Date
    var period: String
    var on20: Double? { value.map { $0 / max(outOf, 0.0001) * 20 } }
}

struct NewsItem: Identifiable, Codable, Hashable {
    var id: String
    var title: String
    var body: String
    var author: String
    var date: Date
}

enum SchoolLifeKind: String, Codable { case absence, delay, punishment, observation }

struct SchoolLifeEvent: Identifiable, Codable, Hashable {
    var id: String
    var kind: SchoolLifeKind
    var date: Date
    var detail: String
    var justified: Bool
}

struct MessageItem: Identifiable, Codable, Hashable {
    var id: String
    var from: String
    var subject: String
    var preview: String
    var date: Date
    var read: Bool
}

struct Snapshot: Codable {
    var accountName: String
    var className: String
    var school: String
    var lessons: [Lesson] = []
    var homework: [Homework] = []
    var grades: [Grade] = []
    var news: [NewsItem] = []
    var schoolLife: [SchoolLifeEvent] = []
    var messages: [MessageItem] = []
    var updated: Date = Date()

    /// Version allégée envoyée à l'Apple Watch.
    func forWatch() -> Snapshot {
        var s = self
        let cal = Calendar.current
        let from = cal.startOfDay(for: Date())
        let to = cal.date(byAdding: .day, value: 4, to: from)!
        s.lessons = lessons.filter { $0.end >= Date() && $0.start < to }
        s.homework = Array(homework.filter { !$0.done && $0.due >= from }.sorted { $0.due < $1.due }.prefix(12))
        s.grades = Array(grades.sorted { $0.date > $1.date }.prefix(30))
        s.news = []; s.messages = []; s.schoolLife = []
        return s
    }
}

// MARK: - Calculs de moyennes

enum GradeMath {
    static func subjectAverage(_ grades: [Grade]) -> Double? {
        let valid = grades.compactMap { g -> (Double, Double)? in
            guard let v = g.on20 else { return nil }
            return (v, g.coef)
        }
        let total = valid.reduce(0) { $0 + $1.1 }
        guard total > 0 else { return nil }
        return valid.reduce(0) { $0 + $1.0 * $1.1 } / total
    }

    static func bySubject(_ grades: [Grade]) -> [(subject: String, grades: [Grade], average: Double?)] {
        Dictionary(grouping: grades, by: \.subject)
            .map { ($0.key, $0.value.sorted { $0.date > $1.date }, subjectAverage($0.value)) }
            .sorted { $0.subject < $1.subject }
    }

    static func overall(_ grades: [Grade]) -> Double? {
        let avgs = bySubject(grades).compactMap(\.average)
        guard !avgs.isEmpty else { return nil }
        return avgs.reduce(0, +) / Double(avgs.count)
    }
}

// MARK: - Couleurs

extension Color {
    init(hex: String) {
        var h = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        if h.count == 3 { h = h.map { "\($0)\($0)" }.joined() }
        var v: UInt64 = 0
        Scanner(string: h).scanHexInt64(&v)
        self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }
}

enum SubjectPalette {
    static let hexes = ["29947A", "E5715A", "4C8DF6", "F2A93B", "9B6BE3", "E0547E", "3BB4C9", "7BAA3B", "C0803F", "5E6AD2"]
    static func color(for subject: String) -> Color {
        var h: UInt32 = 5381
        for u in subject.lowercased().unicodeScalars { h = h &* 33 &+ u.value }
        return Color(hex: hexes[Int(h % UInt32(hexes.count))])
    }
}

extension Double {
    var fr: String { String(format: "%.2f", self).replacingOccurrences(of: ".", with: ",") }
}

extension Date {
    var startOfDay: Date { Calendar.current.startOfDay(for: self) }
    func adding(days: Int) -> Date { Calendar.current.date(byAdding: .day, value: days, to: self)! }
    var timeText: String { formatted(date: .omitted, time: .shortened) }
    var mondayOfWeek: Date {
        var cal = Calendar(identifier: .gregorian); cal.firstWeekday = 2
        return cal.dateInterval(of: .weekOfYear, for: self)!.start
    }
}
