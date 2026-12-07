import Foundation

enum ProviderKind: String, Codable, CaseIterable, Identifiable {
    case demo, ecoleDirecte, ics
    var id: String { rawValue }
    var title: String {
        switch self {
        case .demo: return "Compte de démonstration"
        case .ecoleDirecte: return "ÉcoleDirecte"
        case .ics: return "Pronote / ENT (lien iCal)"
        }
    }
    var subtitle: String {
        switch self {
        case .demo: return "Essayer l'app sans identifiants"
        case .ecoleDirecte: return "Emploi du temps, devoirs, notes, vie scolaire, messages"
        case .ics: return "Emploi du temps via le lien d'export iCal"
        }
    }
    var icon: String {
        switch self {
        case .demo: return "sparkles"
        case .ecoleDirecte: return "graduationcap.fill"
        case .ics: return "calendar.badge.plus"
        }
    }
}

struct Account: Identifiable, Codable, Hashable {
    var id = UUID()
    var kind: ProviderKind
    var displayName: String
    var school: String
    var className: String
    var username: String = ""      // le mot de passe / jeton est dans le Trousseau
    var icsURL: String = ""
}

enum ProviderError: LocalizedError {
    case message(String)
    case needsSecondFactor(question: String, options: [String])
    var errorDescription: String? {
        switch self {
        case .message(let m): return m
        case .needsSecondFactor: return "Une vérification supplémentaire est requise."
        }
    }
}

protocol SchoolProvider {
    func fetch(from: Date, to: Date) async throws -> Snapshot
}
