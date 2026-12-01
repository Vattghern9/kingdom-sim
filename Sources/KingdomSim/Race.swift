public enum Race: String, CaseIterable, Identifiable, Sendable {
    case human
    case elf
    case dwarf
    case orc
    case halfling
    case goblin

    public var id: String { rawValue }

    public var singular: String {
        switch self {
        case .human: return "human"
        case .elf: return "elf"
        case .dwarf: return "dwarf"
        case .orc: return "orc"
        case .halfling: return "halfling"
        case .goblin: return "goblin"
        }
    }

    public var plural: String {
        switch self {
        case .human: return "Humans"
        case .elf: return "Elves"
        case .dwarf: return "Dwarves"
        case .orc: return "Orcs"
        case .halfling: return "Halflings"
        case .goblin: return "Goblins"
        }
    }

    public var adjective: String {
        switch self {
        case .human: return "human"
        case .elf: return "elven"
        case .dwarf: return "dwarven"
        case .orc: return "orc"
        case .halfling: return "halfling"
        case .goblin: return "goblin"
        }
    }

    /// Food eaten by one person each season.
    public var appetite: Int {
        switch self {
        case .human: return 2
        case .elf: return 1
        case .dwarf: return 3
        case .orc: return 3
        case .halfling: return 2
        case .goblin: return 1
        }
    }

    /// How quickly safety climbs back after a fright. Halflings recover slowly. Orcs do not.
    public var safetyRecovery: Int {
        switch self {
        case .human: return 2
        case .elf: return 2
        case .dwarf: return 2
        case .orc: return 3
        case .halfling: return 1
        case .goblin: return 2
        }
    }

    /// Higher inertia means loyalty moves toward its target more slowly.
    public var loyaltyInertia: Int {
        switch self {
        case .human: return 3
        case .elf: return 4
        case .dwarf: return 5
        case .orc: return 2
        case .halfling: return 3
        case .goblin: return 2
        }
    }

    public var youthUntil: Int {
        switch self {
        case .human: return 18
        case .elf: return 80
        case .dwarf: return 40
        case .orc: return 14
        case .halfling: return 22
        case .goblin: return 10
        }
    }

    public var elderAt: Int {
        switch self {
        case .human: return 62
        case .elf: return 460
        case .dwarf: return 190
        case .orc: return 50
        case .halfling: return 90
        case .goblin: return 34
        }
    }

    public var typicalAge: ClosedRange<Int> {
        switch self {
        case .human: return 22...55
        case .elf: return 110...380
        case .dwarf: return 55...150
        case .orc: return 16...42
        case .halfling: return 25...72
        case .goblin: return 12...28
        }
    }

    public var preferredTerrains: [Terrain] {
        switch self {
        case .human: return [.plains, .coast]
        case .elf: return [.forest]
        case .dwarf: return [.mountains, .hills]
        case .orc: return [.hills, .marsh]
        case .halfling: return [.plains]
        case .goblin: return [.marsh, .hills]
        }
    }

    public func prefers(_ terrain: Terrain) -> Bool {
        preferredTerrains.contains(terrain)
    }

    public var preferenceText: String {
        let names = preferredTerrains.map { $0.label.lowercased() }.joined(separator: " and ")
        return "Prefers \(names)"
    }

    public var blurb: String {
        switch self {
        case .human:
            return "Adaptable and ambitious. A modest gift at every craft, and a habit of writing the laws other folk live under."
        case .elf:
            return "Long-lived foresters. They eat lightly, draw wood and herbs from living groves, and do not forget a slight."
        case .dwarf:
            return "Delvers with long memories. Heavy appetites, and a hard gift for stone, ore, and tools."
        case .orc:
            return "Hardy hill-folk. They eat like a warband, hunt well, and get their nerve back faster than anyone."
        case .halfling:
            return "Growers and hosts. Fields thrive where they settle, though a raid frightens them for a long time."
        case .goblin:
            return "Quick-fingered marsh dwellers. Clever with tools and with other people's stores, and slow to love a crown."
        }
    }

    /// Percent bonus applied to a good when this race lives in the settlement.
    public func productionPercent(_ good: Good) -> Int {
        switch self {
        case .human:
            return 8
        case .elf:
            switch good {
            case .wood, .herbs: return 28
            case .food: return 6
            default: return 0
            }
        case .dwarf:
            switch good {
            case .stone, .ore, .tools: return 30
            default: return 0
            }
        case .orc:
            return good == .food ? 12 : 0
        case .halfling:
            return good == .food ? 22 : 0
        case .goblin:
            switch good {
            case .tools: return 16
            case .ore: return 8
            default: return 0
            }
        }
    }

    public func traitAffinity(_ trait: Trait) -> Int {
        switch (self, trait) {
        case (.elf, .patient), (.elf, .greenThumb): return 18
        case (.dwarf, .gruff), (.dwarf, .smith), (.dwarf, .diligent): return 18
        case (.orc, .brave), (.orc, .hotheaded), (.orc, .hunter): return 18
        case (.halfling, .generous), (.halfling, .gregarious), (.halfling, .greenThumb): return 16
        case (.goblin, .scheming), (.goblin, .greedy): return 18
        case (.human, _): return 2
        default: return 0
        }
    }

    public var realmNames: [String] {
        switch self {
        case .human: return ["Aldermarch", "Ostmark", "Harthholm", "Ravencross", "Kingswell", "Dunley"]
        case .elf: return ["Lindelorn", "Sylvarael", "Elanduil", "Amberveil", "Ithrael", "Vaeloth"]
        case .dwarf: return ["Dun Khalir", "Irondeep", "Stonevault", "Baldrun", "Anvilrest", "Copperhall"]
        case .orc: return ["Grakmar", "Ashmaw", "Vorlagh", "Redfang", "Cinderhold", "Thornmaw"]
        case .halfling: return ["Meadowfen", "Greenbottle", "Brambleton", "Honeyhill", "Seedhollow", "Cherrydown"]
        case .goblin: return ["Snagpit", "Rattlekeep", "Mudcap", "Sootmarket", "Glassfang", "Muckwarren"]
        }
    }

    public func realmTitle(name: String) -> String {
        switch self {
        case .human: return "the Kingdom of \(name)"
        case .elf: return "the Sylvan Crown of \(name)"
        case .dwarf: return "the Hold of \(name)"
        case .orc: return "the Warband of \(name)"
        case .halfling: return "the Shire of \(name)"
        case .goblin: return "the Turf of \(name)"
        }
    }

    public func rulerTitle(sex: Sex) -> String {
        switch (self, sex) {
        case (.human, .female): return "Queen"
        case (.human, .male): return "King"
        case (.elf, .female): return "Lady Warden"
        case (.elf, .male): return "Lord Warden"
        case (.dwarf, _): return "High Thane"
        case (.orc, _): return "Warchief"
        case (.halfling, _): return "Thain"
        case (.goblin, _): return "Overboss"
        }
    }

    public func nobleTitle(sex: Sex) -> String {
        switch self {
        case .human, .elf:
            return sex == .female ? "Lady" : "Lord"
        case .dwarf:
            return "Thane"
        case .orc, .goblin:
            return "Boss"
        case .halfling:
            return "Elder"
        }
    }

    /// How `from` typically feels about `toward`, before personal history.
    /// Positive is warmth. The ruling race uses the column of attitudes toward itself.
    public static func baselineAttitude(from: Race, toward: Race) -> Int {
        switch from {
        case .human:
            switch toward {
            case .human: return 12
            case .elf: return -8
            case .dwarf: return 6
            case .orc: return -22
            case .halfling: return 14
            case .goblin: return -28
            }
        case .elf:
            switch toward {
            case .human: return -6
            case .elf: return 18
            case .dwarf: return -12
            case .orc: return -32
            case .halfling: return 10
            case .goblin: return -22
            }
        case .dwarf:
            switch toward {
            case .human: return 8
            case .elf: return -14
            case .dwarf: return 22
            case .orc: return -18
            case .halfling: return 4
            case .goblin: return -30
            }
        case .orc:
            switch toward {
            case .human: return -18
            case .elf: return -34
            case .dwarf: return -16
            case .orc: return 16
            case .halfling: return -24
            case .goblin: return 2
            }
        case .halfling:
            switch toward {
            case .human: return 16
            case .elf: return 12
            case .dwarf: return 6
            case .orc: return -20
            case .halfling: return 20
            case .goblin: return -12
            }
        case .goblin:
            switch toward {
            case .human: return -24
            case .elf: return -18
            case .dwarf: return -32
            case .orc: return 6
            case .halfling: return -14
            case .goblin: return 14
            }
        }
    }
}
