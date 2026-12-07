import Foundation

/// Client ÉcoleDirecte (API non officielle, comme Papillon). La version `v` peut
/// nécessiter une mise à jour si ÉcoleDirecte la change.
final class EcoleDirecteProvider: SchoolProvider {
    struct Credentials: Codable { var username: String; var password: String; var fa: [[String: String]] = [] }
    struct Login { var accountId: String; var name: String; var school: String; var className: String; var fa: [[String: String]] }

    static let version = "4.75.0"
    private let base = "https://api.ecoledirecte.com/v3"
    private let session: URLSession
    private var token = ""
    private var accountId = ""
    private var creds: Credentials
    private var info = ("", "", "")

    init(credentials: Credentials) {
        self.creds = credentials
        let cfg = URLSessionConfiguration.default
        cfg.httpCookieStorage = HTTPCookieStorage()
        cfg.httpAdditionalHeaders = [
            "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
            "Origin": "https://www.ecoledirecte.com", "Referer": "https://www.ecoledirecte.com/"
        ]
        session = URLSession(configuration: cfg)
    }

    // MARK: Connexion

    /// Connexion. Lance `.needsSecondFactor` si ÉcoleDirecte demande la double authentification.
    @discardableResult
    func login() async throws -> Login {
        // 1. cookie GTK
        _ = try? await session.data(from: URL(string: "\(base)/login.awp?gtk=1&v=\(Self.version)")!)
        let gtk = session.configuration.httpCookieStorage?.cookies?.first { $0.name == "GTK" }?.value ?? ""

        let pw = creds.password.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? creds.password
        let payload: [String: Any] = ["identifiant": creds.username, "motdepasse": pw, "isReLogin": false, "uuid": "", "fa": creds.fa]
        let json = try await post("login.awp", payload: payload, extraHeaders: gtk.isEmpty ? [:] : ["X-GTK": gtk], needsToken: false, allowCodes: [250])

        let code = json["code"] as? Int ?? 0
        if code == 250 {
            if let t = json["token"] as? String { token = t }
            let (q, opts) = try await secondFactorQuestion()
            throw ProviderError.needsSecondFactor(question: q, options: opts)
        }
        guard let data = json["data"] as? [String: Any],
              let acc = (data["accounts"] as? [[String: Any]])?.first else {
            throw ProviderError.message("Réponse inattendue d'ÉcoleDirecte.")
        }
        accountId = "\(acc["id"] ?? "")"
        let name = "\(acc["prenom"] as? String ?? "") \(acc["nom"] as? String ?? "")".trimmingCharacters(in: .whitespaces)
        let cls = ((acc["profile"] as? [String: Any])?["classe"] as? [String: Any])?["libelle"] as? String ?? ""
        let school = acc["nomEtablissement"] as? String ?? ""
        info = (name, cls, school)
        return Login(accountId: accountId, name: name, school: school, className: cls, fa: creds.fa)
    }

    private func secondFactorQuestion() async throws -> (String, [String]) {
        let json = try await post("connexion/doubleauth.awp", query: "verbe=get", payload: [:])
        let d = json["data"] as? [String: Any] ?? [:]
        let q = Self.b64(d["question"] as? String ?? "")
        let opts = (d["propositions"] as? [String] ?? []).map(Self.b64)
        return (q, opts)
    }

    /// Valide la réponse à la question de sécurité puis se reconnecte.
    func answerSecondFactor(_ answer: String) async throws -> Login {
        let enc = Data(answer.utf8).base64EncodedString()
        let json = try await post("connexion/doubleauth.awp", query: "verbe=post", payload: ["choix": enc])
        let d = json["data"] as? [String: Any] ?? [:]
        guard let cn = d["cn"] as? String, let cv = d["cv"] as? String else {
            throw ProviderError.message("Mauvaise réponse à la question de sécurité.")
        }
        creds.fa = [["cn": cn, "cv": cv]]
        return try await login()
    }

    var credentials: Credentials { creds }

    // MARK: Données

    func fetch(from: Date, to: Date) async throws -> Snapshot {
        if accountId.isEmpty { try await login() }
        var firstError: Error?
        func safe<T>(_ def: T, _ f: () async throws -> T) async -> T {
            do { return try await f() } catch { firstError = firstError ?? error; return def }
        }
        let lessons = await safe([Lesson]()) { try await fetchTimetable(from: from, to: to) }
        let homework = await safe([Homework]()) { try await fetchHomework() }
        let grades = await safe([Grade]()) { try await fetchGrades() }
        let life = await safe([SchoolLifeEvent]()) { try await fetchSchoolLife() }
        let msgs = await safe([MessageItem]()) { try await fetchMessages() }
        if lessons.isEmpty && homework.isEmpty && grades.isEmpty, let e = firstError { throw e }
        return Snapshot(accountName: info.0, className: info.1, school: info.2, lessons: lessons, homework: homework,
                        grades: grades, news: [], schoolLife: life, messages: msgs)
    }

    private static let dayFmt: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f
    }()
    private static let dateTimeFmt: DateFormatter = {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd HH:mm"; return f
    }()

    private func fetchTimetable(from: Date, to: Date) async throws -> [Lesson] {
        let json = try await post("E/\(accountId)/emploidutemps.awp", query: "verbe=get",
                                  payload: ["dateDebut": Self.dayFmt.string(from: from), "dateFin": Self.dayFmt.string(from: to), "avecTrous": false])
        return (json["data"] as? [[String: Any]] ?? []).compactMap { d in
            guard let s = (d["start_date"] as? String).flatMap(Self.dateTimeFmt.date),
                  let e = (d["end_date"] as? String).flatMap(Self.dateTimeFmt.date) else { return nil }
            let cancelled = d["isAnnule"] as? Bool ?? false
            return Lesson(id: "ed-\(d["id"] ?? UUID().uuidString)", subject: (d["matiere"] as? String ?? d["text"] as? String ?? "Cours").capitalized,
                          teacher: (d["prof"] as? String ?? "").capitalized, room: d["salle"] as? String ?? "",
                          start: s, end: e, cancelled: cancelled, note: cancelled ? "Cours annulé" : nil)
        }.sorted { $0.start < $1.start }
    }

    private func fetchHomework() async throws -> [Homework] {
        let summary = try await post("Eleves/\(accountId)/cahierdetexte.awp", query: "verbe=get", payload: [:])
        let days = (summary["data"] as? [String: Any] ?? [:]).keys.sorted().prefix(14)
        var out: [Homework] = []
        for day in days {
            guard let date = Self.dayFmt.date(from: day) else { continue }
            let json = try await post("Eleves/\(accountId)/cahierdetexte/\(day).awp", query: "verbe=get", payload: [:])
            for m in (json["data"] as? [String: Any])?["matieres"] as? [[String: Any]] ?? [] {
                guard let todo = m["aFaire"] as? [String: Any] else { continue }
                let text = Self.b64(todo["contenu"] as? String ?? "")
                    .replacingOccurrences(of: "<[^>]+>", with: " ", options: .regularExpression)
                    .replacingOccurrences(of: "&nbsp;", with: " ")
                    .trimmingCharacters(in: .whitespacesAndNewlines)
                out.append(Homework(id: "ed-hw-\(m["id"] ?? todo["idDevoir"] ?? UUID().uuidString)",
                                    subject: (m["matiere"] as? String ?? "").capitalized, text: text, due: date,
                                    done: todo["effectue"] as? Bool ?? false))
            }
        }
        return out
    }

    private func fetchGrades() async throws -> [Grade] {
        let json = try await post("eleves/\(accountId)/notes.awp", query: "verbe=get", payload: ["anneeScolaire": ""])
        let notes = (json["data"] as? [String: Any])?["notes"] as? [[String: Any]] ?? []
        return notes.enumerated().map { i, n in
            func num(_ k: String) -> Double? {
                (n[k] as? String).flatMap { Double($0.replacingOccurrences(of: ",", with: ".")) } ?? (n[k] as? Double)
            }
            return Grade(id: "ed-g-\(i)-\(n["devoir"] ?? "")", subject: (n["libelleMatiere"] as? String ?? "").capitalized,
                         title: n["devoir"] as? String ?? "Note", value: num("valeur"), outOf: num("noteSur") ?? 20,
                         coef: num("coef") ?? 1, classAverage: num("moyenneClasse"),
                         date: (n["date"] as? String).flatMap(Self.dayFmt.date) ?? Date(), period: n["codePeriode"] as? String ?? "")
        }
    }

    private func fetchSchoolLife() async throws -> [SchoolLifeEvent] {
        let json = try await post("eleves/\(accountId)/viescolaire.awp", query: "verbe=get", payload: [:])
        let items = (json["data"] as? [String: Any])?["absencesRetards"] as? [[String: Any]] ?? []
        return items.map { d in
            let type = (d["typeElement"] as? String ?? "").lowercased()
            let kind: SchoolLifeKind = type.contains("retard") ? .delay : type.contains("punition") ? .punishment
                : type.contains("observation") ? .observation : .absence
            return SchoolLifeEvent(id: "ed-v-\(d["id"] ?? UUID().uuidString)", kind: kind,
                                   date: (d["date"] as? String).flatMap(Self.dayFmt.date) ?? Date(),
                                   detail: [d["libelle"] as? String, d["motif"] as? String].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " — "),
                                   justified: d["justifie"] as? Bool ?? false)
        }
    }

    private func fetchMessages() async throws -> [MessageItem] {
        let q = "force=false&typeRecuperation=received&idClasseur=0&orderBy=date&order=desc&query=&onlyRead=&page=0&itemsPerPage=20&getAll=0"
        let json = try await post("eleves/\(accountId)/messages.awp", query: q, payload: [:])
        let list = ((json["data"] as? [String: Any])?["messages"] as? [String: Any])?["received"] as? [[String: Any]] ?? []
        return list.map { m in
            MessageItem(id: "ed-m-\(m["id"] ?? UUID().uuidString)", from: (m["from"] as? [String: Any])?["name"] as? String ?? "",
                        subject: m["subject"] as? String ?? "", preview: "",
                        date: (m["date"] as? String).flatMap(Self.dateTimeFmt.date) ?? Date(), read: m["read"] as? Bool ?? true)
        }
    }

    // MARK: Réseau

    private func post(_ path: String, query: String = "", payload: [String: Any], extraHeaders: [String: String] = [:],
                      needsToken: Bool = true, allowCodes: Set<Int> = []) async throws -> [String: Any] {
        var comps = URLComponents(string: "\(base)/\(path)")!
        comps.query = (query.isEmpty ? "" : query + "&") + "v=\(Self.version)"
        var req = URLRequest(url: comps.url!)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        if needsToken { req.setValue(token, forHTTPHeaderField: "X-Token") }
        extraHeaders.forEach { req.setValue($1, forHTTPHeaderField: $0) }
        let json = String(data: try JSONSerialization.data(withJSONObject: payload), encoding: .utf8) ?? "{}"
        var allowed = CharacterSet.alphanumerics; allowed.insert(charactersIn: "-._~")
        req.httpBody = Data(("data=" + (json.addingPercentEncoding(withAllowedCharacters: allowed) ?? json)).utf8)

        let (data, resp) = try await session.data(for: req)
        if let t = (resp as? HTTPURLResponse)?.value(forHTTPHeaderField: "x-token"), !t.isEmpty { token = t }
        guard let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw ProviderError.message("Réponse illisible d'ÉcoleDirecte.")
        }
        if let t = obj["token"] as? String, !t.isEmpty { token = t }
        let code = obj["code"] as? Int ?? 0
        if code != 200 && !allowCodes.contains(code) {
            throw ProviderError.message(obj["message"] as? String ?? "Erreur ÉcoleDirecte (\(code)).")
        }
        return obj
    }

    private static func b64(_ s: String) -> String {
        Data(base64Encoded: s).flatMap { String(data: $0, encoding: .utf8) } ?? s
    }
}
