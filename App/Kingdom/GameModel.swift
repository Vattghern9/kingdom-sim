import Combine
import KingdomSim
import SwiftUI

enum PlaySpeed: String, CaseIterable, Identifiable {
    case slow
    case steady
    case fast

    var id: String { rawValue }

    var interval: TimeInterval {
        switch self {
        case .slow: return 1.25
        case .steady: return 0.65
        case .fast: return 0.28
        }
    }

    var label: String {
        switch self {
        case .slow: return "1×"
        case .steady: return "2×"
        case .fast: return "4×"
        }
    }

    var title: String {
        switch self {
        case .slow: return "Slow"
        case .steady: return "Steady"
        case .fast: return "Fast"
        }
    }
}

enum RealmTab: String, CaseIterable, Identifiable {
    case map = "Map"
    case people = "People"
    case chronicle = "Chronicle"

    var id: String { rawValue }
}

final class GameModel: ObservableObject {
    @Published var simulation: Simulation
    @Published var paused = true
    @Published var speed: PlaySpeed = .steady
    @Published var selectedRegionID: Int?

    private var timer: Timer?

    init(seed: UInt64) {
        simulation = Simulation(seed: seed)
    }

    /// A fresh reign. The ruling race is whatever this seed draws.
    convenience init() {
        self.init(seed: UInt64.random(in: 1...999_999_999))
    }

    func stepOnce() {
        simulation.step()
    }

    func togglePlay() {
        if paused {
            play()
        } else {
            pause()
        }
    }

    func play() {
        paused = false
        schedule()
    }

    func pause() {
        paused = true
        timer?.invalidate()
        timer = nil
    }

    func setSpeed(_ speed: PlaySpeed) {
        self.speed = speed
        if !paused {
            schedule()
        }
    }

    func newReign(seed: UInt64) {
        pause()
        simulation = Simulation(seed: seed)
        selectedRegionID = nil
    }

    func selectRegion(_ id: Int) {
        selectedRegionID = id
    }

    /// Moves the map selection from one settlement seat to the next.
    func cycleSettlement(forward: Bool) {
        let seats = simulation.settlements.map(\.regionID)
        guard !seats.isEmpty else { return }
        if let selected = selectedRegionID, let index = seats.firstIndex(of: selected) {
            let next = forward
                ? (index + 1) % seats.count
                : (index - 1 + seats.count) % seats.count
            selectedRegionID = seats[next]
        } else if let capital = simulation.settlements.first(where: \.isCapital) {
            selectedRegionID = capital.regionID
        } else {
            selectedRegionID = seats[0]
        }
    }

    private func schedule() {
        timer?.invalidate()
        let timer = Timer(timeInterval: speed.interval, repeats: true) { [weak self] _ in
            self?.stepOnce()
        }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
    }

    deinit {
        timer?.invalidate()
    }
}
