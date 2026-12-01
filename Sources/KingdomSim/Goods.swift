/// Goods the settlements produce, store, and eat.
public enum Good: String, CaseIterable, Identifiable, Sendable {
    case food
    case wood
    case stone
    case ore
    case tools
    case herbs

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .food: return "Food"
        case .wood: return "Wood"
        case .stone: return "Stone"
        case .ore: return "Ore"
        case .tools: return "Tools"
        case .herbs: return "Herbs"
        }
    }

    public static func storageCap(_ good: Good) -> Int {
        switch good {
        case .food: return 320
        case .wood: return 240
        case .stone: return 240
        case .ore: return 160
        case .tools: return 48
        case .herbs: return 100
        }
    }
}

public struct Stockpile: Equatable, Sendable {
    private var amounts: [Good: Int]

    public init() {
        var seed: [Good: Int] = [:]
        for good in Good.allCases {
            seed[good] = 0
        }
        amounts = seed
    }

    public func amount(_ good: Good) -> Int {
        amounts[good] ?? 0
    }

    mutating func set(_ good: Good, _ value: Int) {
        amounts[good] = min(Good.storageCap(good), max(0, value))
    }

    mutating func add(_ good: Good, _ value: Int) {
        if value < 0 {
            _ = remove(good, -value)
            return
        }
        set(good, amount(good) + value)
    }

    @discardableResult
    mutating func remove(_ good: Good, _ value: Int) -> Int {
        let taken = min(amount(good), max(0, value))
        amounts[good] = amount(good) - taken
        return taken
    }
}
