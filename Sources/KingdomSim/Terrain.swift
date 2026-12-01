public enum Terrain: String, CaseIterable, Identifiable, Sendable {
    case plains
    case forest
    case hills
    case mountains
    case marsh
    case coast

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .plains: return "Plains"
        case .forest: return "Forest"
        case .hills: return "Hills"
        case .mountains: return "Mountains"
        case .marsh: return "Marsh"
        case .coast: return "Coast"
        }
    }

    /// Per-region seasonal base, before labor, race, and tools.
    public func baseYield(_ good: Good) -> Int {
        switch (self, good) {
        case (.plains, .food): return 5
        case (.forest, .food): return 2
        case (.forest, .wood): return 4
        case (.forest, .herbs): return 2
        case (.hills, .food): return 2
        case (.hills, .stone): return 3
        case (.hills, .ore): return 2
        case (.mountains, .food): return 1
        case (.mountains, .stone): return 4
        case (.mountains, .ore): return 3
        case (.marsh, .food): return 2
        case (.marsh, .wood): return 1
        case (.marsh, .herbs): return 2
        case (.coast, .food): return 5
        default: return 0
        }
    }

    public var yieldSummary: String {
        let parts = Good.allCases.compactMap { good -> String? in
            let amount = baseYield(good)
            guard amount > 0 else { return nil }
            return "\(good.label) \(amount)"
        }
        return parts.joined(separator: ", ")
    }
}

public enum MapMetrics {
    public static let width = 8
    public static let height = 6
    public static var count: Int { width * height }
}

/// Odd-r offset hexes: odd rows are shifted east. Pointy-top neighborhood.
public enum Hex {
    public static func cube(_ q: Int, _ r: Int) -> (x: Int, y: Int, z: Int) {
        let x = q - (r - (r & 1)) / 2
        let z = r
        let y = -x - z
        return (x, y, z)
    }

    public static func distance(q1: Int, r1: Int, q2: Int, r2: Int) -> Int {
        let a = cube(q1, r1)
        let b = cube(q2, r2)
        return max(abs(a.x - b.x), abs(a.y - b.y), abs(a.z - b.z))
    }
}
