import Foundation

struct DemoProvider: SchoolProvider {
    private let subjects: [(String, String, String)] = [
        ("Mathématiques", "M. Laurent", "B204"), ("Français", "Mme Dubois", "A102"),
        ("Histoire-Géographie", "M. Moreau", "A108"), ("Anglais LV1", "Mme Smith", "C011"),
        ("Physique-Chimie", "Mme Garnier", "L03"), ("SVT", "M. Roux", "L05"),
        ("EPS", "M. Petit", "Gymnase"), ("Espagnol LV2", "Mme Alvarez", "C014")
    ]
    // jour (2=lundi) -> (heure, minute, durée, index matière)
    private let week: [Int: [(Int, Int, Int, Int)]] = [
        2: [(8, 0, 55, 0), (9, 0, 55, 1), (10, 10, 55, 3), (11, 5, 55, 2), (14, 0, 55, 4)],
        3: [(8, 0, 55, 1), (9, 0, 55, 5), (10, 10, 55, 0), (13, 0, 110, 6)],
        4: [(8, 0, 55, 3), (9, 0, 55, 7), (10, 10, 55, 2)],
        5: [(8, 0, 55, 4), (9, 0, 55, 0), (10, 10, 55, 1), (14, 0, 55, 7), (15, 0, 55, 5)],
        6: [(8, 0, 55, 2), (9, 0, 55, 3), (10, 10, 55, 0), (11, 5, 55, 1)]
    ]

    func fetch(from: Date, to: Date) async throws -> Snapshot {
        let cal = Calendar.current
        var lessons: [Lesson] = []
        var day = from.startOfDay
        while day <= to {
            let wd = cal.component(.weekday, from: day)
            for (i, slot) in (week[wd] ?? []).enumerated() {
                let s = cal.date(bySettingHour: slot.0, minute: slot.1, second: 0, of: day)!
                let sub = subjects[slot.3]
                var l = Lesson(id: "demo-\(Int(day.timeIntervalSince1970))-\(i)", subject: sub.0, teacher: sub.1, room: sub.2,
                               start: s, end: s.addingTimeInterval(Double(slot.2) * 60))
                if wd == 5 && i == 4 { l.cancelled = true; l.note = "Professeur absent" }
                lessons.append(l)
            }
            day = day.adding(days: 1)
        }
        let today = Date().startOfDay
        let hw = [
            Homework(id: "h1", subject: "Mathématiques", text: "Exercices 12 à 15 p. 143 — dérivées.", due: today.adding(days: 1)),
            Homework(id: "h2", subject: "Français", text: "Lire le chapitre 4 et préparer le commentaire.", due: today.adding(days: 2)),
            Homework(id: "h3", subject: "Anglais LV1", text: "Learn the irregular verbs, list 5.", due: today.adding(days: 2)),
            Homework(id: "h4", subject: "Histoire-Géographie", text: "Fiche de révision : la Guerre froide.", due: today.adding(days: 5)),
            Homework(id: "h5", subject: "SVT", text: "Compte-rendu du TP n°3.", due: today.adding(days: 6))
        ]
        var grades: [Grade] = []
        for (i, s) in subjects.enumerated() {
            for k in 0..<3 {
                let v = Double((i * 7 + k * 5) % 11) + 8.5
                grades.append(Grade(id: "g\(i)\(k)", subject: s.0, title: ["Contrôle", "Devoir maison", "Interrogation"][k],
                                    value: min(v, 20), outOf: 20, coef: k == 0 ? 2 : 1, classAverage: 12.1 + Double(k) * 0.4,
                                    date: today.adding(days: -(i * 3 + k * 9) - 1), period: "Trimestre 1"))
            }
        }
        let news = [
            NewsItem(id: "n1", title: "Conseils de classe", body: "Les conseils de classe du premier trimestre auront lieu du 8 au 15 décembre.", author: "Direction", date: today.adding(days: -1)),
            NewsItem(id: "n2", title: "Sortie au musée", body: "Merci de rendre l'autorisation signée avant vendredi.", author: "Mme Dubois", date: today.adding(days: -3))
        ]
        let life = [
            SchoolLifeEvent(id: "s1", kind: .delay, date: today.adding(days: -6), detail: "Retard de 5 min", justified: true),
            SchoolLifeEvent(id: "s2", kind: .absence, date: today.adding(days: -20), detail: "Absence — rendez-vous médical", justified: true),
            SchoolLifeEvent(id: "s3", kind: .observation, date: today.adding(days: -12), detail: "Oubli de matériel (EPS)", justified: false)
        ]
        let msgs = [
            MessageItem(id: "m1", from: "Mme Dubois", subject: "Rendu du devoir", preview: "Bonjour, n'oubliez pas de rendre votre copie…", date: Date().addingTimeInterval(-7200), read: false),
            MessageItem(id: "m2", from: "Vie scolaire", subject: "Changement d'emploi du temps", preview: "Le cours de vendredi est annulé.", date: today.adding(days: -2), read: true)
        ]
        return Snapshot(accountName: "Léa Martin", className: "2nde 4", school: "Lycée Jean Moulin (démo)",
                        lessons: lessons, homework: hw, grades: grades, news: news, schoolLife: life, messages: msgs)
    }
}
