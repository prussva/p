import Foundation
import SwiftUI
import LocalAuthentication

@MainActor
final class AppStore: ObservableObject {
    @Published var accounts: [Account] = [] { didSet { save(accounts, "accounts") } }
    @Published var currentID: UUID? { didSet { UserDefaults.standard.set(currentID?.uuidString, forKey: "currentID") } }
    @Published var snapshot: Snapshot?
    @Published var isLoading = false
    @Published var error: String?
    @Published var doneHomework: Set<String> { didSet { UserDefaults.standard.set(Array(doneHomework), forKey: "doneHW") } }

    // Réglages
    @Published var accentHex: String { didSet { UserDefaults.standard.set(accentHex, forKey: "accent") } }
    @Published var appearance: Int { didSet { UserDefaults.standard.set(appearance, forKey: "appearance") } }   // 0 auto, 1 clair, 2 sombre
    @Published var lockEnabled: Bool { didSet { UserDefaults.standard.set(lockEnabled, forKey: "lock") } }
    @Published var lessonReminders: Bool { didSet { UserDefaults.standard.set(lessonReminders, forKey: "lessonRem"); Task { await reschedule() } } }
    @Published var homeworkReminders: Bool { didSet { UserDefaults.standard.set(homeworkReminders, forKey: "hwRem"); Task { await reschedule() } } }
    @Published var reminderLead: Int { didSet { UserDefaults.standard.set(reminderLead, forKey: "lead"); Task { await reschedule() } } }
    @Published var unlocked = false

    var accent: Color { Color(hex: accentHex) }
    var scheme: ColorScheme? { appearance == 1 ? .light : appearance == 2 ? .dark : nil }
    var current: Account? { accounts.first { $0.id == currentID } ?? accounts.first }

    init() {
        let d = UserDefaults.standard
        accentHex = d.string(forKey: "accent") ?? "29947A"
        appearance = d.integer(forKey: "appearance")
        lockEnabled = d.bool(forKey: "lock")
        lessonReminders = d.bool(forKey: "lessonRem")
        homeworkReminders = d.bool(forKey: "hwRem")
        reminderLead = d.object(forKey: "lead") as? Int ?? 10
        doneHomework = Set(d.stringArray(forKey: "doneHW") ?? [])
        if let data = d.data(forKey: "accounts"), let acc = try? JSONDecoder().decode([Account].self, from: data) { accounts = acc }
        currentID = d.string(forKey: "currentID").flatMap(UUID.init)
        unlocked = !lockEnabled
        if let cur = current { snapshot = loadCache(cur.id) }
        PhoneSync.shared.start()
    }

    // MARK: Comptes

    func addAccount(_ account: Account, secret: Data?) {
        if let secret { Keychain.set(secret, for: account.id.uuidString) }
        accounts.append(account)
        currentID = account.id
        snapshot = nil
        Task { await refresh() }
    }

    func remove(_ account: Account) {
        Keychain.delete(account.id.uuidString)
        try? FileManager.default.removeItem(at: cacheURL(account.id))
        accounts.removeAll { $0.id == account.id }
        currentID = accounts.first?.id
        snapshot = current.flatMap { loadCache($0.id) }
    }

    func switchTo(_ account: Account) {
        currentID = account.id
        snapshot = loadCache(account.id)
        Task { await refresh() }
    }

    func provider(for a: Account) -> SchoolProvider? {
        switch a.kind {
        case .demo: return DemoProvider()
        case .ics: return URL(string: a.icsURL).map { ICSProvider(url: $0, name: a.displayName, school: a.school) }
        case .ecoleDirecte:
            guard let data = Keychain.get(a.id.uuidString),
                  let creds = try? JSONDecoder().decode(EcoleDirecteProvider.Credentials.self, from: data) else { return nil }
            return EcoleDirecteProvider(credentials: creds)
        }
    }

    // MARK: Données

    func refresh() async {
        guard let acc = current, let p = provider(for: acc) else { return }
        isLoading = true; error = nil
        defer { isLoading = false }
        do {
            let from = Date().mondayOfWeek.adding(days: -7)
            var snap = try await p.fetch(from: from, to: from.adding(days: 35))
            if snap.accountName.isEmpty { snap.accountName = acc.displayName }
            for i in snap.homework.indices where doneHomework.contains(snap.homework[i].id) { snap.homework[i].done = true }
            snapshot = snap
            saveCache(snap, acc.id)
            PhoneSync.shared.push(snap)
            await reschedule()
        } catch {
            self.error = error.localizedDescription
        }
    }

    func toggleHomework(_ h: Homework) {
        if doneHomework.contains(h.id) { doneHomework.remove(h.id) } else { doneHomework.insert(h.id) }
        if let i = snapshot?.homework.firstIndex(where: { $0.id == h.id }) {
            snapshot?.homework[i].done.toggle()
            if let s = snapshot { PhoneSync.shared.push(s) }
        }
    }

    func reschedule() async {
        guard let s = snapshot, lessonReminders || homeworkReminders else {
            if !(lessonReminders || homeworkReminders) { UNUserNotificationCenterShim.clear() }
            return
        }
        if await Notifier.requestAccess() {
            await Notifier.schedule(lessonReminders ? s : Snapshot(accountName: "", className: "", school: "", homework: s.homework),
                                    lessonLead: reminderLead, homework: homeworkReminders)
        }
    }

    // MARK: Face ID

    func unlock() {
        guard lockEnabled, !unlocked else { return }
        let ctx = LAContext()
        var err: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &err) else { unlocked = true; return }
        ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Déverrouiller Morpho") { ok, _ in
            Task { @MainActor in self.unlocked = ok }
        }
    }

    // MARK: Persistance

    private func save<T: Encodable>(_ v: T, _ key: String) {
        if let d = try? JSONEncoder().encode(v) { UserDefaults.standard.set(d, forKey: key) }
    }
    private func cacheURL(_ id: UUID) -> URL {
        FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("snap-\(id.uuidString).json")
    }
    private func saveCache(_ s: Snapshot, _ id: UUID) {
        let e = JSONEncoder(); e.dateEncodingStrategy = .iso8601
        try? e.encode(s).write(to: cacheURL(id))
    }
    private func loadCache(_ id: UUID) -> Snapshot? {
        let d = JSONDecoder(); d.dateDecodingStrategy = .iso8601
        return (try? Data(contentsOf: cacheURL(id))).flatMap { try? d.decode(Snapshot.self, from: $0) }
    }
}

import UserNotifications
enum UNUserNotificationCenterShim {
    static func clear() { UNUserNotificationCenter.current().removeAllPendingNotificationRequests() }
}
