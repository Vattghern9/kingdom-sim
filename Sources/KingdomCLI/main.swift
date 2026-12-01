import Foundation
import KingdomSim

let help = """
kingdom — run a seeded reign and print the chronicle.

Usage:
  kingdom [--steps N] [--seed N]

Options:
  --steps N   Seasons to resolve (default 50).
  --seed N    Unsigned integer seed (default 42). The ruling race is drawn from it.
  --help      Show this text.
"""

func fail(_ message: String) -> Never {
    fputs("error: \(message)\n\n\(help)\n", stderr)
    exit(1)
}

var steps = 50
var seed: UInt64 = 42
var index = 1
let args = CommandLine.arguments
while index < args.count {
    let arg = args[index]
    switch arg {
    case "--help", "-h":
        print(help)
        exit(0)
    case "--steps":
        index += 1
        guard index < args.count, let value = Int(args[index]), value >= 0 else {
            fail("expected a non-negative integer after --steps")
        }
        steps = value
    case "--seed":
        index += 1
        guard index < args.count, let value = UInt64(args[index]) else {
            fail("expected an integer after --seed")
        }
        seed = value
    default:
        fail("unknown argument \(arg)")
    }
    index += 1
}

var simulation = Simulation(seed: seed)
for _ in 0..<steps {
    simulation.step()
}
print(simulation.fullReport())
