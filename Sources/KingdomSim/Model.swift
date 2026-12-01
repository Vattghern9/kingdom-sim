public enum Sex: String, Sendable {
    case female
    case male
}

public enum Season: String, CaseIterable, Identifiable, Sendable {
    case spring
    case summer
    case autumn
    case winter

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .spring: return "Spring"
        case .summer: return "Summer"
        case .autumn: return "Autumn"
        case .winter: return "Winter"
        }
    }

    public var next: Season {
        switch self {
        case .spring: return .summer
        case .summer: return .autumn
        case .autumn: return .winter
        case .winter: return .spring
        }
    }
}

public enum LifeStage: String, Sendable {
    case youth
    case adult
    case elder

    public var label: String {
        switch self {
        case .youth: return "young"
        case .adult: return "in their prime"
        case .elder: return "an elder"
        }
    }
}

public enum Trait: String, CaseIterable, Identifiable, Sendable {
    case diligent
    case slothful
    case brave
    case craven
    case gregarious
    case gruff
    case pious
    case scheming
    case generous
    case greedy
    case patient
    case hotheaded
    case greenThumb
    case smith
    case hunter

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .diligent: return "Diligent"
        case .slothful: return "Slothful"
        case .brave: return "Brave"
        case .craven: return "Craven"
        case .gregarious: return "Gregarious"
        case .gruff: return "Gruff"
        case .pious: return "Pious"
        case .scheming: return "Scheming"
        case .generous: return "Generous"
        case .greedy: return "Greedy"
        case .patient: return "Patient"
        case .hotheaded: return "Hotheaded"
        case .greenThumb: return "Green thumb"
        case .smith: return "Smith"
        case .hunter: return "Hunter"
        }
    }
}

public enum Role: String, CaseIterable, Identifiable, Sendable {
    case ruler
    case noble
    case steward
    case captain
    case priest
    case farmer
    case miner
    case crafter
    case hunter
    case forester
    case scout
    case laborer

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .ruler: return "Ruler"
        case .noble: return "Noble"
        case .steward: return "Steward"
        case .captain: return "Captain"
        case .priest: return "Priest"
        case .farmer: return "Farmer"
        case .miner: return "Miner"
        case .crafter: return "Crafter"
        case .hunter: return "Hunter"
        case .forester: return "Forester"
        case .scout: return "Scout"
        case .laborer: return "Laborer"
        }
    }
}

public enum Bond: String, Sendable {
    case spouse
    case kin
    case friend
    case rival
    case uneasy
    case acquaintance

    public var label: String {
        switch self {
        case .spouse: return "Spouse"
        case .kin: return "Kin"
        case .friend: return "Friend"
        case .rival: return "Rival"
        case .uneasy: return "Uneasy"
        case .acquaintance: return "Acquaintance"
        }
    }
}

public struct Relation: Equatable, Sendable {
    public var opinion: Int
    public var kind: Bond

    public init(opinion: Int, kind: Bond) {
        self.opinion = opinion
        self.kind = kind
    }
}

public struct RelationshipLink: Identifiable, Equatable, Sendable {
    public let id: Int
    public let relation: Relation
}

public struct Needs: Equatable, Sendable {
    public var food: Int
    public var safety: Int
    public var loyalty: Int

    public init(food: Int, safety: Int, loyalty: Int) {
        self.food = food
        self.safety = safety
        self.loyalty = loyalty
    }
}

public struct Person: Identifiable, Equatable, Sendable {
    public let id: Int
    public let name: String
    public let race: Race
    public let sex: Sex
    public var age: Int
    public var traits: [Trait]
    public var homeSettlementID: Int
    public var role: Role
    public var needs: Needs
    public var relations: [Int: Relation]
    public var isRuler: Bool
    public var isNoble: Bool
    public var spouseID: Int?
    public var kinIDs: [Int]

    public var lifeStage: LifeStage {
        if age < race.youthUntil { return .youth }
        if age >= race.elderAt { return .elder }
        return .adult
    }

    public var ageLine: String {
        let years = age == 1 ? "1 year" : "\(age) years"
        return "\(years), \(lifeStage.label)"
    }

    public var rankLabel: String {
        if isRuler { return race.rulerTitle(sex: sex) }
        if isNoble { return race.nobleTitle(sex: sex) }
        return role.label
    }

    public var traitLabels: [String] {
        traits.map(\.label)
    }

    public func relationshipsSorted() -> [RelationshipLink] {
        let keys = relations.keys.sorted { lhs, rhs in
            let left = relations[lhs]?.opinion ?? 0
            let right = relations[rhs]?.opinion ?? 0
            if left != right { return left > right }
            return lhs < rhs
        }
        return keys.compactMap { key in
            guard let relation = relations[key] else { return nil }
            return RelationshipLink(id: key, relation: relation)
        }
    }
}

public struct Settlement: Identifiable, Equatable, Sendable {
    public let id: Int
    public let name: String
    public let regionID: Int
    public var stockpile: Stockpile
    public let isCapital: Bool
    public var hungry: Bool
}

public struct Region: Identifiable, Equatable, Sendable {
    public let id: Int
    public let q: Int
    public let r: Int
    public let terrain: Terrain
    /// Settlement that works this land and receives its yields.
    public let settlementID: Int
}

public struct ChronicleEntry: Identifiable, Equatable, Sendable {
    public let id: Int
    public let year: Int
    public let season: Season
    public let text: String
}
