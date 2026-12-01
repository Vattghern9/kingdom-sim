/// SplitMix64. Every random choice in the simulation goes through this generator
/// so a seed replays the same reign on Linux and on Apple platforms.
public struct SeededRNG: RandomNumberGenerator, Sendable {
    private var state: UInt64

    public init(seed: UInt64) {
        // A zero seed is allowed. Bias it so the first mix still changes state.
        self.state = seed == 0 ? 0x9E37_79B9_7F4A_7C15 : seed
    }

    public mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }

    /// Uniform value in `0..<upper`.
    public mutating func nextInt(_ upper: Int) -> Int {
        precondition(upper > 0)
        return Int(next() % UInt64(upper))
    }

    public mutating func int(in range: ClosedRange<Int>) -> Int {
        let span = range.upperBound - range.lowerBound + 1
        precondition(span > 0)
        return range.lowerBound + nextInt(span)
    }

    /// `percent` is clamped to 0...100. 0 never passes, 100 always does.
    public mutating func chance(percent: Int) -> Bool {
        let p = min(100, max(0, percent))
        return nextInt(100) < p
    }

    public mutating func pick<T>(_ items: [T]) -> T {
        precondition(!items.isEmpty)
        return items[nextInt(items.count)]
    }

    public mutating func pickWeighted<T>(_ items: [(T, Int)]) -> T {
        var total = 0
        for item in items where item.1 > 0 {
            total += item.1
        }
        precondition(total > 0, "pickWeighted requires a positive weight")
        var roll = nextInt(total)
        for item in items where item.1 > 0 {
            roll -= item.1
            if roll < 0 {
                return item.0
            }
        }
        for item in items.reversed() where item.1 > 0 {
            return item.0
        }
        preconditionFailure("pickWeighted failed")
    }

    public mutating func shuffle<T>(_ items: inout [T]) {
        guard items.count > 1 else { return }
        for index in stride(from: items.count - 1, through: 1, by: -1) {
            let swap = nextInt(index + 1)
            if index != swap {
                items.swapAt(index, swap)
            }
        }
    }
}

public func clampInt(_ value: Int, _ lower: Int, _ upper: Int) -> Int {
    min(upper, max(lower, value))
}
