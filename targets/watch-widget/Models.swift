// Copy of targets/watch/Models.swift: keep both in sync (npm run watch:sync).
import Foundation

/// Mirror of `WatchSnapshot` in `utils/watch/syncWatch.ts`. Dates are epoch seconds.
struct WatchSnapshot: Codable, Equatable {
    var version: Int
    var updated: TimeInterval
    var courses: [WCourse]
    var tasks: [WTask]
    var grades: WGrades
    var menu: [WMenuDay]
    var cards: [WCard]
    /// Next trip between home and school (absent when transport is off).
    var transit: WTrip?

    static let empty = WatchSnapshot(version: 1, updated: 0, courses: [], tasks: [], grades: WGrades(average: nil, classAverage: nil, recent: []), menu: [], cards: [])
}

struct WCourse: Codable, Equatable, Identifiable {
    var id: String
    var name: String
    var room: String?
    var teacher: String?
    var color: String
    var start: TimeInterval
    var end: TimeInterval
    var canceled: Bool
    var startDate: Date { Date(timeIntervalSince1970: start) }
    var endDate: Date { Date(timeIntervalSince1970: end) }
}

struct WTask: Codable, Equatable, Identifiable {
    var id: String
    var subject: String
    var emoji: String
    var color: String
    var title: String
    var due: TimeInterval
    var done: Bool
    /// Textbook page it points at, e.g. "p. 143 · ex. 12 à 15".
    var ref: String?
    var dueDate: Date { Date(timeIntervalSince1970: due) }
}

struct WGrade: Codable, Equatable, Identifiable {
    var id: String
    var subject: String
    var emoji: String
    var color: String
    var title: String
    var value: Double?
    var outOf: Double
    var date: TimeInterval
}

struct WGrades: Codable, Equatable {
    var average: Double?
    var classAverage: Double?
    var recent: [WGrade]
}

struct WFood: Codable, Equatable {
    var name: String
    var allergens: [String]?
}

typealias WMeal = [String: [WFood]]

struct WMenuDay: Codable, Equatable, Identifiable {
    var date: TimeInterval
    var lunch: WMeal?
    var dinner: WMeal?
    var id: TimeInterval { date }
    var day: Date { Date(timeIntervalSince1970: date) }
}

struct WCard: Codable, Equatable, Identifiable {
    var id: String
    var label: String
    var amount: Double
    var currency: String
    var lunchRemaining: Double
    var qr: String?
    var qrMatrix: WQRMatrix?
}

/// QR code modules computed on the iPhone (watchOS has no CoreImage).
struct WQRMatrix: Codable, Equatable {
    var size: Int
    /// size × size characters, "1" = dark module, row by row.
    var bits: String
}

struct WLine: Codable, Equatable, Hashable {
    var code: String
    var color: String
    var textColor: String
    var mode: String
}

struct WStep: Codable, Equatable {
    var kind: String // "walk" | "transit" | "wait"
    var time: TimeInterval
    var minutes: Int
    var title: String
    var detail: String?
    var line: WLine?
    var date: Date { Date(timeIntervalSince1970: time) }
}

struct WTrip: Codable, Equatable {
    var isDeparture: Bool
    var leave: TimeInterval
    var arrive: TimeInterval
    var destination: String
    var lines: [WLine]
    var disrupted: String? // "warning" | "blocking"
    var alert: String?
    var steps: [WStep]
    var leaveDate: Date { Date(timeIntervalSince1970: leave) }
    var arriveDate: Date { Date(timeIntervalSince1970: arrive) }
}
