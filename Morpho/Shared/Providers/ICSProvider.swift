import Foundation

/// Importe un emploi du temps depuis un lien iCal (Pronote « Exporter au format iCal », ENT, Google Agenda…).
struct ICSProvider: SchoolProvider {
    var url: URL
    var name: String
    var school: String

    func fetch(from: Date, to: Date) async throws -> Snapshot {
        let (data, _) = try await URLSession.shared.data(from: url)
        guard let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1), text.contains("BEGIN:VCALENDAR") else {
            throw ProviderError.message("Ce lien ne renvoie pas un calendrier iCal valide.")
        }
        let lessons = Self.parse(text).filter { $0.end >= from && $0.start <= to }.sorted { $0.start < $1.start }
        return Snapshot(accountName: name, className: "", school: school, lessons: lessons)
    }

    static func parse(_ text: String) -> [Lesson] {
        // dépliage des lignes
        var lines: [String] = []
        for raw in text.components(separatedBy: .newlines) {
            if (raw.hasPrefix(" ") || raw.hasPrefix("\t")), !lines.isEmpty { lines[lines.count - 1] += raw.dropFirst() }
            else { lines.append(raw) }
        }
        var out: [Lesson] = []
        var cur: [String: String]? = nil
        for line in lines {
            if line == "BEGIN:VEVENT" { cur = [:]; continue }
            if line == "END:VEVENT" {
                if let c = cur, let s = c["DTSTART"].flatMap(parseDate), let e = c["DTEND"].flatMap(parseDate) {
                    let status = (c["STATUS"] ?? "").uppercased()
                    let desc = (c["DESCRIPTION"] ?? "").replacingOccurrences(of: "\\n", with: " ").replacingOccurrences(of: "\\,", with: ",")
                    let cancelled = status == "CANCELLED" || desc.lowercased().contains("annul")
                    out.append(Lesson(id: c["UID"] ?? UUID().uuidString,
                                      subject: (c["SUMMARY"] ?? "Cours").replacingOccurrences(of: "\\,", with: ",").capitalized,
                                      teacher: "", room: (c["LOCATION"] ?? "").replacingOccurrences(of: "\\,", with: ","),
                                      start: s, end: e, cancelled: cancelled, note: desc.isEmpty ? nil : desc))
                }
                cur = nil; continue
            }
            guard cur != nil, let colon = line.firstIndex(of: ":") else { continue }
            let key = String(line[..<colon]).components(separatedBy: ";")[0].uppercased()
            cur![key] = String(line[line.index(after: colon)...])
        }
        return out
    }

    private static func parseDate(_ s: String) -> Date? {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        if s.hasSuffix("Z") { f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyyMMdd'T'HHmmss'Z'" }
        else if s.contains("T") { f.dateFormat = "yyyyMMdd'T'HHmmss" }
        else { f.dateFormat = "yyyyMMdd" }
        return f.date(from: s)
    }
}

/// Export de l'emploi du temps vers Calendrier (.ics).
enum ICSExport {
    static func make(_ lessons: [Lesson], calendarName: String = "Morpho") -> String {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyyMMdd'T'HHmmss'Z'"
        var s = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Morpho//FR\r\nX-WR-CALNAME:\(calendarName)\r\n"
        for l in lessons {
            s += "BEGIN:VEVENT\r\nUID:\(l.id)@morpho\r\nDTSTAMP:\(f.string(from: Date()))\r\n"
            s += "DTSTART:\(f.string(from: l.start))\r\nDTEND:\(f.string(from: l.end))\r\n"
            s += "SUMMARY:\(l.subject)\(l.cancelled ? " (annulé)" : "")\r\nLOCATION:\(l.room)\r\nDESCRIPTION:\(l.teacher)\r\n"
            s += "STATUS:\(l.cancelled ? "CANCELLED" : "CONFIRMED")\r\nEND:VEVENT\r\n"
        }
        return s + "END:VCALENDAR\r\n"
    }
}
