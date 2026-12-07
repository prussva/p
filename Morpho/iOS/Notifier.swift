import Foundation
import UserNotifications

enum Notifier {
    static func requestAccess() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
    }

    /// Rappels : 10 min avant chaque cours (48 h), et devoirs la veille à 18h.
    static func schedule(_ snap: Snapshot, lessonLead: Int, homework: Bool) async {
        let c = UNUserNotificationCenter.current()
        c.removeAllPendingNotificationRequests()
        let now = Date()
        var count = 0
        for l in snap.lessons where !l.cancelled && l.start.addingTimeInterval(-Double(lessonLead) * 60) > now
            && l.start < now.addingTimeInterval(48 * 3600) && count < 40 {
            let content = UNMutableNotificationContent()
            content.title = "\(l.subject) dans \(lessonLead) min"
            content.body = [l.room.isEmpty ? nil : "Salle \(l.room)", l.teacher.isEmpty ? nil : l.teacher].compactMap { $0 }.joined(separator: " · ")
            content.sound = .default
            let fire = l.start.addingTimeInterval(-Double(lessonLead) * 60)
            add(content, id: "lesson-\(l.id)", at: fire, center: c); count += 1
        }
        guard homework else { return }
        for h in snap.homework where !h.done && count < 60 {
            guard let fire = Calendar.current.date(bySettingHour: 18, minute: 0, second: 0, of: h.due.adding(days: -1)), fire > now else { continue }
            let content = UNMutableNotificationContent()
            content.title = "Devoir pour demain — \(h.subject)"
            content.body = h.text
            content.sound = .default
            add(content, id: "hw-\(h.id)", at: fire, center: c); count += 1
        }
    }

    private static func add(_ content: UNNotificationContent, id: String, at date: Date, center: UNUserNotificationCenter) {
        let comps = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: comps, repeats: false)))
    }
}
