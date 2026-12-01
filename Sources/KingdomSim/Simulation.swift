public struct Simulation {
    public let seed: UInt64
    public internal(set) var year: Int
    public internal(set) var season: Season
    public internal(set) var stepsTaken: Int
    public let rulingRace: Race
    public let realmName: String
    public let realmTitle: String
    public internal(set) var regions: [Region]
    public internal(set) var settlements: [Settlement]
    public internal(set) var people: [Person]
    public internal(set) var chronicle: [ChronicleEntry]

    var rng: SeededRNG
    var nextChronicleID: Int
    var suppressProduction: Bool
    var suppressEvents: Bool

    public init(seed: UInt64) {
        var rng = SeededRNG(seed: seed)
        let world = WorldGenerator.generate(rng: &rng)
        self.seed = seed
        self.year = 1
        self.season = .spring
        self.stepsTaken = 0
        self.rulingRace = world.rulingRace
        self.realmName = world.realmName
        self.realmTitle = world.realmTitle
        self.regions = world.regions
        self.settlements = world.settlements
        self.people = world.people
        self.chronicle = []
        self.rng = rng
        self.nextChronicleID = 0
        self.suppressProduction = false
        self.suppressEvents = false
        record(world.opening)
    }

    public var ruler: Person? {
        people.first { $0.isRuler }
    }

    public func person(_ id: Int) -> Person? {
        people.first { $0.id == id }
    }

    public func settlement(_ id: Int) -> Settlement? {
        settlements.first { $0.id == id }
    }

    public func residents(of settlementID: Int) -> [Person] {
        people.filter { $0.homeSettlementID == settlementID }.sorted { lhs, rhs in
            if lhs.isRuler != rhs.isRuler { return lhs.isRuler }
            if lhs.isNoble != rhs.isNoble { return lhs.isNoble }
            if lhs.name != rhs.name { return lhs.name < rhs.name }
            return lhs.id < rhs.id
        }
    }

    public func territory(of settlementID: Int) -> [Region] {
        regions.filter { $0.settlementID == settlementID }.sorted { lhs, rhs in
            if lhs.r != rhs.r { return lhs.r < rhs.r }
            return lhs.q < rhs.q
        }
    }

    public func population(of race: Race) -> Int {
        people.reduce(0) { $0 + ($1.race == race ? 1 : 0) }
    }

    public func total(_ good: Good) -> Int {
        settlements.reduce(0) { $0 + $1.stockpile.amount(good) }
    }

    public func opinion(from: Int, toward: Int) -> Int? {
        person(from)?.relations[toward]?.opinion
    }

    public mutating func step() {
        runEconomy()
        updateNeeds()
        driftRelations()
        if !suppressEvents {
            resolveEvents()
        }
        let leaving = season
        season = season.next
        if leaving == .winter {
            year += 1
            for index in people.indices {
                people[index].age += 1
            }
        }
        stepsTaken += 1
    }

    public func chronicleText() -> String {
        chronicle.map { entry in
            "\(entry.season.label), Year \(entry.year): \(entry.text)"
        }.joined(separator: "\n")
    }

    public func summaryText() -> String {
        var lines: [String] = []
        lines.append("Now: \(season.label), Year \(year)")
        lines.append("Seasons resolved: \(stepsTaken)")
        lines.append("Population:")
        for race in Race.allCases {
            lines.append("  \(race.plural): \(population(of: race))")
        }
        let count = max(1, people.count)
        let food = people.reduce(0) { $0 + $1.needs.food } / count
        let safety = people.reduce(0) { $0 + $1.needs.safety } / count
        let loyalty = people.reduce(0) { $0 + $1.needs.loyalty } / count
        lines.append("Average needs: food \(food), safety \(safety), loyalty \(loyalty)")
        lines.append("Stockpiles:")
        for settlement in settlements {
            var bits: [String] = []
            for good in Good.allCases {
                bits.append("\(good.label.lowercased()) \(settlement.stockpile.amount(good))")
            }
            let capital = settlement.isCapital ? " (capital)" : ""
            let hunger = settlement.hungry ? " [hungry]" : ""
            lines.append("  \(settlement.name)\(capital)\(hunger): \(bits.joined(separator: ", "))")
        }
        if let grievance = sharpestGrievance() {
            lines.append("Sharpest grievance: \(grievance)")
        }
        if let bond = warmestBond() {
            lines.append("Warmest bond: \(bond)")
        }
        return lines.joined(separator: "\n")
    }

    public func fullReport() -> String {
        var lines: [String] = []
        lines.append(realmTitle.prefix(1).uppercased() + realmTitle.dropFirst())
        lines.append("Ruling race: \(rulingRace.plural)")
        if let ruler {
            lines.append("\(ruler.rankLabel) \(ruler.name)")
        }
        lines.append("Seed: \(seed)")
        lines.append("Souls: \(people.count)")
        lines.append("")
        lines.append("--- Chronicle ---")
        lines.append(chronicleText())
        lines.append("")
        lines.append("--- Summary ---")
        lines.append(summaryText())
        return lines.joined(separator: "\n")
    }

    mutating func record(_ text: String) {
        chronicle.append(ChronicleEntry(id: nextChronicleID, year: year, season: season, text: text))
        nextChronicleID += 1
    }

    func personIndex(_ id: Int) -> Int? {
        people.firstIndex { $0.id == id }
    }

    func settlementIndex(_ id: Int) -> Int? {
        settlements.firstIndex { $0.id == id }
    }

    mutating func changeNeeds(at index: Int, food: Int = 0, safety: Int = 0, loyalty: Int = 0) {
        people[index].needs.food = clampInt(people[index].needs.food + food, 0, 100)
        people[index].needs.safety = clampInt(people[index].needs.safety + safety, 0, 100)
        people[index].needs.loyalty = clampInt(people[index].needs.loyalty + loyalty, 0, 100)
    }

    @discardableResult
    mutating func changeOpinion(from index: Int, to otherID: Int, delta: Int) -> (before: Int, after: Int, becameRival: Bool, becameFriend: Bool) {
        var relation = people[index].relations[otherID] ?? Relation(opinion: 0, kind: .acquaintance)
        let before = relation.opinion
        let oldKind = relation.kind
        relation.opinion = clampInt(before + delta, -100, 100)
        relation.kind = Social.refreshedBond(current: relation.kind, opinion: relation.opinion)
        people[index].relations[otherID] = relation
        return (
            before,
            relation.opinion,
            oldKind != .rival && relation.kind == .rival,
            oldKind != .friend && relation.kind == .friend
        )
    }

    mutating func setRelation(from index: Int, to otherID: Int, opinion: Int, kind: Bond) {
        people[index].relations[otherID] = Relation(
            opinion: clampInt(opinion, -100, 100),
            kind: kind
        )
    }

    func name(_ id: Int) -> String {
        person(id)?.name ?? "someone"
    }

    func settlementName(_ id: Int) -> String {
        settlement(id)?.name ?? "a nameless holding"
    }

    func listGoods(_ amounts: [(Good, Int)]) -> String {
        var parts: [String] = []
        for good in Good.allCases {
            let amount = amounts.first { $0.0 == good }?.1 ?? 0
            if amount > 0 {
                parts.append(quantityPhrase(good, amount))
            }
        }
        if parts.isEmpty { return "nothing of value" }
        if parts.count == 1 { return parts[0] }
        if parts.count == 2 { return "\(parts[0]) and \(parts[1])" }
        let head = parts.dropLast().joined(separator: ", ")
        return "\(head), and \(parts.last ?? "")"
    }

    func quantityPhrase(_ good: Good, _ amount: Int) -> String {
        switch good {
        case .tools:
            return amount == 1 ? "1 tool" : "\(amount) tools"
        default:
            return "\(amount) \(good.label.lowercased())"
        }
    }

    private func sharpestGrievance() -> String? {
        var best: (opinion: Int, from: Int, toward: Int)?
        for person in people {
            for otherID in person.relations.keys.sorted() {
                guard let opinion = person.relations[otherID]?.opinion else { continue }
                if best == nil || opinion < best!.opinion
                    || (opinion == best!.opinion && (person.id < best!.from || (person.id == best!.from && otherID < best!.toward))) {
                    best = (opinion, person.id, otherID)
                }
            }
        }
        guard let best else { return nil }
        let kind = person(best.from)?.relations[best.toward]?.kind.label ?? "tie"
        return "\(name(best.from)) toward \(name(best.toward)) (\(best.opinion), \(kind.lowercased()))"
    }

    private func warmestBond() -> String? {
        var best: (opinion: Int, from: Int, toward: Int)?
        for person in people {
            for otherID in person.relations.keys.sorted() {
                guard let opinion = person.relations[otherID]?.opinion else { continue }
                if best == nil || opinion > best!.opinion
                    || (opinion == best!.opinion && (person.id < best!.from || (person.id == best!.from && otherID < best!.toward))) {
                    best = (opinion, person.id, otherID)
                }
            }
        }
        guard let best else { return nil }
        let kind = person(best.from)?.relations[best.toward]?.kind.label ?? "tie"
        return "\(name(best.from)) toward \(name(best.toward)) (\(best.opinion), \(kind.lowercased()))"
    }

    mutating func updateNeeds() {
        let rulerID = ruler?.id
        for index in people.indices {
            var safetyDelta = people[index].race.safetyRecovery - 1
            let home = people[index].homeSettlementID
            let hasCaptain = people.contains { $0.homeSettlementID == home && $0.role == .captain }
            if hasCaptain { safetyDelta += 1 }
            if let settlement = settlement(home),
               let region = regions.first(where: { $0.id == settlement.regionID }) {
                if region.terrain == .marsh { safetyDelta -= 1 }
                if region.terrain == .mountains { safetyDelta += 1 }
            }
            if people[index].traits.contains(.brave) { safetyDelta += 1 }
            if people[index].traits.contains(.craven) { safetyDelta -= 1 }
            if people[index].needs.food < 28 { safetyDelta -= 2 }
            people[index].needs.safety = clampInt(people[index].needs.safety + safetyDelta, 0, 100)

            let opinion: Int?
            if let rulerID, people[index].id != rulerID {
                opinion = people[index].relations[rulerID]?.opinion
            } else {
                opinion = nil
            }
            let target = Social.loyaltyTarget(
                person: people[index],
                rulingRace: rulingRace,
                opinionOfRuler: opinion
            )
            let diff = target - people[index].needs.loyalty
            if diff != 0 {
                let inertia = max(1, people[index].race.loyaltyInertia)
                let step = max(1, abs(diff) / inertia)
                people[index].needs.loyalty = clampInt(
                    people[index].needs.loyalty + (diff > 0 ? step : -step),
                    0,
                    100
                )
            }
        }
    }

    mutating func driftRelations() {
        guard people.count >= 2 else { return }
        var logged = false
        for _ in 0..<3 {
            let source = rng.nextInt(people.count)
            var target = rng.nextInt(people.count - 1)
            if target >= source { target += 1 }
            if people[source].homeSettlementID != people[target].homeSettlementID && rng.chance(percent: 60) {
                continue
            }
            var delta = 0
            if people[source].traits.contains(.gregarious) { delta += 2 }
            if people[source].traits.contains(.hotheaded) && rng.chance(percent: 35) { delta -= 3 }
            if people[source].traits.contains(.generous) && people[target].traits.contains(.generous) { delta += 1 }
            let baseline = Social.baselineOpinion(from: people[source], to: people[target])
            let current = people[source].relations[people[target].id]?.opinion ?? 0
            if current > baseline + 18 { delta -= 1 }
            if current < baseline - 18 { delta += 1 }
            if delta == 0 { continue }
            let otherID = people[target].id
            let result = changeOpinion(from: source, to: otherID, delta: delta)
            if !logged && result.becameRival {
                record("\(people[source].name) now counts \(people[target].name) a rival.")
                logged = true
            } else if !logged && result.becameFriend {
                record("\(people[source].name) has started to call \(people[target].name) a friend.")
                logged = true
            }
        }
    }

    mutating func testingSetStock(settlementID: Int, good: Good, amount: Int) {
        guard let index = settlementIndex(settlementID) else { return }
        settlements[index].stockpile.set(good, amount)
    }

    func testingFoodYield(settlementID: Int, season: Season) -> Int {
        guard let settlement = settlement(settlementID) else { return 0 }
        let tools = settlement.stockpile.amount(.tools) > 0
        return yields(for: settlement, season: season, tools: tools)[.food] ?? 0
    }

    mutating func testingFire(_ kind: EventKind) {
        fire(kind)
    }
}
