import XCTest
@testable import KingdomSim

final class SimulationTests: XCTestCase {
    func testSplitMixIsStable() {
        var first = SeededRNG(seed: 42)
        var second = SeededRNG(seed: 42)
        var values: [UInt64] = []
        for _ in 0..<5 {
            let value = first.next()
            XCTAssertEqual(value, second.next())
            values.append(value)
        }
        var other = SeededRNG(seed: 43)
        XCTAssertNotEqual(values[0], other.next())
        XCTAssertEqual(values[0], 13_679_457_532_755_275_413)
    }

    func testRulingRaceIsTheFirstDraw() {
        for seed in UInt64(0)...30 {
            var rng = SeededRNG(seed: seed)
            let expected = rng.pick(Race.allCases)
            XCTAssertEqual(Simulation(seed: seed).rulingRace, expected, "seed \(seed)")
        }
    }

    func testRulingRaceVariesAcrossSeeds() {
        let races = Set((UInt64(1)...40).map { Simulation(seed: $0).rulingRace })
        XCTAssertGreaterThanOrEqual(races.count, 4)
    }

    func testCastSizeRacesAndCrown() {
        for seed in [UInt64(1), 2, 7, 42, 99] {
            let sim = Simulation(seed: seed)
            XCTAssertGreaterThanOrEqual(sim.people.count, 20, "seed \(seed)")
            XCTAssertLessThanOrEqual(sim.people.count, 30, "seed \(seed)")
            XCTAssertEqual(sim.people.count, 26, "seed \(seed)")
            XCTAssertEqual(Set(sim.people.map(\.race)), Set(Race.allCases), "seed \(seed)")
            let rulers = sim.people.filter(\.isRuler)
            XCTAssertEqual(rulers.count, 1)
            XCTAssertEqual(rulers[0].race, sim.rulingRace)
            let nobles = sim.people.filter(\.isNoble)
            XCTAssertEqual(nobles.count, 4)
            XCTAssertTrue(nobles.allSatisfy { $0.race == sim.rulingRace })
            XCTAssertTrue(sim.people.contains { $0.race != sim.rulingRace })
            XCTAssertEqual(sim.population(of: sim.rulingRace), 11)
            for race in Race.allCases where race != sim.rulingRace {
                XCTAssertEqual(sim.population(of: race), 3, "\(race) seed \(seed)")
            }
        }
    }

    func testLoyaltyTracksAttitudeTowardTheCrown() {
        for seed in [UInt64(3), 8, 15, 42] {
            let sim = Simulation(seed: seed)
            let hostile = Race.allCases
                .filter { $0 != sim.rulingRace }
                .min { lhs, rhs in
                    Race.baselineAttitude(from: lhs, toward: sim.rulingRace)
                        < Race.baselineAttitude(from: rhs, toward: sim.rulingRace)
                }
            guard let hostile else {
                XCTFail("missing minority")
                return
            }
            let same = sim.people.filter { $0.race == sim.rulingRace && !$0.isRuler && !$0.isNoble }
            let other = sim.people.filter { $0.race == hostile }
            XCTAssertFalse(same.isEmpty)
            XCTAssertFalse(other.isEmpty)
            let sameAverage = average(same.map(\.needs.loyalty))
            let otherAverage = average(other.map(\.needs.loyalty))
            XCTAssertGreaterThan(
                sameAverage,
                otherAverage + 8,
                "seed \(seed) \(sim.rulingRace) \(sameAverage) vs \(hostile) \(otherAverage)"
            )
        }
    }

    func testCrossRaceOpinionsFollowTheMatrix() {
        var sameTotal = 0
        var sameCount = 0
        var hostileTotal = 0
        var hostileCount = 0
        for seed in UInt64(1)...20 {
            let sim = Simulation(seed: seed)
            for person in sim.people {
                for other in sim.people where other.id > person.id {
                    guard let opinion = person.relations[other.id]?.opinion else { continue }
                    if person.race == other.race {
                        sameTotal += opinion
                        sameCount += 1
                    } else if Race.baselineAttitude(from: person.race, toward: other.race) <= -20 {
                        hostileTotal += opinion
                        hostileCount += 1
                    }
                }
            }
        }
        XCTAssertGreaterThan(sameCount, 0)
        XCTAssertGreaterThan(hostileCount, 0)
        let sameAverage = Double(sameTotal) / Double(sameCount)
        let hostileAverage = Double(hostileTotal) / Double(hostileCount)
        XCTAssertGreaterThan(sameAverage, hostileAverage + 15)
    }

    func testAttitudesAreKindToKinAndColdToEnemies() {
        for race in Race.allCases {
            XCTAssertGreaterThan(Race.baselineAttitude(from: race, toward: race), 0)
        }
        XCTAssertLessThan(Race.baselineAttitude(from: .orc, toward: .elf), 0)
        XCTAssertLessThan(Race.baselineAttitude(from: .goblin, toward: .dwarf), 0)
        XCTAssertGreaterThan(
            Race.baselineAttitude(from: .dwarf, toward: .dwarf),
            Race.baselineAttitude(from: .goblin, toward: .dwarf)
        )
    }

    func testMapAndFamilies() {
        let sim = Simulation(seed: 42)
        XCTAssertEqual(sim.regions.count, MapMetrics.width * MapMetrics.height)
        XCTAssertGreaterThanOrEqual(sim.settlements.count, 6)
        XCTAssertEqual(sim.settlements.filter(\.isCapital).count, 1)
        let seats = Set(sim.settlements.map(\.regionID))
        XCTAssertEqual(seats.count, sim.settlements.count)
        let settlementIDs = Set(sim.settlements.map(\.id))
        for region in sim.regions {
            XCTAssertTrue(settlementIDs.contains(region.settlementID))
            XCTAssertEqual(region.id, region.r * MapMetrics.width + region.q)
        }
        for person in sim.people {
            XCTAssertNotNil(sim.settlement(person.homeSettlementID))
            XCTAssertEqual(person.relations.count, sim.people.count - 1)
            XCTAssertFalse(person.name.isEmpty)
            XCTAssertEqual(person.traits.count, 2)
            if let spouseID = person.spouseID {
                XCTAssertEqual(sim.person(spouseID)?.spouseID, person.id)
                XCTAssertEqual(person.relations[spouseID]?.kind, .spouse)
                XCTAssertFalse(person.kinIDs.contains(spouseID))
            }
            for kinID in person.kinIDs {
                XCTAssertTrue(sim.person(kinID)?.kinIDs.contains(person.id) == true)
                XCTAssertEqual(person.relations[kinID]?.kind, .kin)
            }
            for relation in person.relations.values {
                XCTAssertGreaterThanOrEqual(relation.opinion, -100)
                XCTAssertLessThanOrEqual(relation.opinion, 100)
            }
        }
        let names = sim.people.map(\.name)
        XCTAssertEqual(Set(names).count, names.count)
    }

    func testHexDistances() {
        XCTAssertEqual(Hex.distance(q1: 0, r1: 0, q2: 0, r2: 0), 0)
        XCTAssertEqual(Hex.distance(q1: 0, r1: 0, q2: 1, r2: 0), 1)
        XCTAssertEqual(Hex.distance(q1: 0, r1: 0, q2: 0, r2: 1), 1)
        XCTAssertEqual(Hex.distance(q1: 0, r1: 0, q2: 2, r2: 0), 2)
        XCTAssertEqual(
            Hex.distance(q1: 1, r1: 4, q2: 5, r2: 2),
            Hex.distance(q1: 5, r1: 2, q2: 1, r2: 4)
        )
    }

    func testCalendarAndAging() {
        var sim = Simulation(seed: 1)
        XCTAssertEqual(sim.season, .spring)
        XCTAssertEqual(sim.year, 1)
        XCTAssertEqual(sim.chronicle.first?.season, .spring)
        XCTAssertEqual(sim.chronicle.first?.year, 1)
        let ages = sim.people.map(\.age)
        let opening = sim.chronicle.count
        sim.testingFire(.banditRaid)
        XCTAssertGreaterThan(sim.chronicle.count, opening)
        XCTAssertEqual(sim.chronicle.last?.season, .spring)
        XCTAssertEqual(sim.chronicle.last?.year, 1)
        sim.step()
        XCTAssertEqual(sim.season, .summer)
        sim.step()
        sim.step()
        sim.step()
        XCTAssertEqual(sim.season, .spring)
        XCTAssertEqual(sim.year, 2)
        for (person, age) in zip(sim.people, ages) {
            XCTAssertEqual(person.age, age + 1)
        }
    }

    func testAutumnFeedsBetterThanWinter() {
        let sim = Simulation(seed: 5)
        for settlement in sim.settlements {
            let autumn = sim.testingFoodYield(settlementID: settlement.id, season: .autumn)
            let winter = sim.testingFoodYield(settlementID: settlement.id, season: .winter)
            XCTAssertGreaterThan(autumn, winter, settlement.name)
        }
    }

    func testHungerDropsFoodNeed() {
        var sim = Simulation(seed: 9)
        sim.suppressProduction = true
        sim.suppressEvents = true
        for settlement in sim.settlements {
            sim.testingSetStock(settlementID: settlement.id, good: .food, amount: 0)
        }
        let before = sim.people.reduce(0) { $0 + $1.needs.food }
        sim.step()
        let after = sim.people.reduce(0) { $0 + $1.needs.food }
        XCTAssertLessThan(after, before)
        XCTAssertTrue(sim.chronicle.contains { $0.text.contains("granary") })
        XCTAssertTrue(sim.settlements.contains { $0.hungry })
    }

    func testBanditRaidCutsStoresAndSafety() {
        var sim = Simulation(seed: 4)
        for settlement in sim.settlements {
            sim.testingSetStock(settlementID: settlement.id, good: .food, amount: 100)
            sim.testingSetStock(settlementID: settlement.id, good: .tools, amount: 10)
        }
        let beforeFood = sim.total(.food)
        let beforeSafety = average(sim.people.map(\.needs.safety))
        let beforeCount = sim.chronicle.count
        sim.testingFire(.banditRaid)
        XCTAssertLessThan(sim.total(.food), beforeFood)
        XCTAssertLessThan(average(sim.people.map(\.needs.safety)), beforeSafety)
        XCTAssertGreaterThan(sim.chronicle.count, beforeCount)
        XCTAssertTrue(sim.chronicle.last?.text.lowercased().contains("bandit") == true)
    }

    func testFeudDropsOpinionAndWeddingRaisesIt() {
        var sim = Simulation(seed: 6)
        let beforeOpinions = opinionSum(sim)
        let beforeSpouses = sim.people.filter { $0.spouseID != nil }.count
        sim.testingFire(.feud)
        XCTAssertLessThan(opinionSum(sim), beforeOpinions)
        XCTAssertTrue(sim.chronicle.last?.text.lowercased().contains("feud") == true)

        guard !sim.eligibleWeddingPairs().isEmpty else {
            XCTFail("expected an unmarried pair")
            return
        }
        sim.testingFire(.wedding)
        XCTAssertGreaterThan(sim.people.filter { $0.spouseID != nil }.count, beforeSpouses)
        XCTAssertTrue(sim.chronicle.last?.text.lowercased().contains("wed") == true)
    }

    func testRaceFlavoredEvents() {
        var sim = Simulation(seed: 11)
        let start = sim.chronicle.count
        sim.testingFire(.goblinTheft)
        sim.testingFire(.orcMuster)
        sim.testingFire(.halflingFestival)
        sim.testingFire(.dwarvenGrudge)
        sim.testingFire(.groveBlessing)
        sim.testingFire(.elvenTithe)
        sim.testingFire(.humanCharter)
        sim.testingFire(.racialTension)
        let text = sim.chronicle.dropFirst(start).map(\.text).joined(separator: "\n").lowercased()
        XCTAssertTrue(text.contains("goblin") || text.contains("lifted") || text.contains("granary"))
        XCTAssertTrue(text.contains("orc"))
        XCTAssertTrue(text.contains("halfling") || text.contains(sim.people.first { $0.race == .halfling }?.name.lowercased() ?? "___"))
        XCTAssertTrue(text.contains("grudge"))
        XCTAssertTrue(text.contains("elf") || text.contains("grove") || text.contains("sylvan") || text.contains("tithe"))
        XCTAssertTrue(text.contains("human"))
        XCTAssertGreaterThan(sim.chronicle.count, start + 5)
    }

    func testPlagueAndHarvestTouchNeedsOrStores() {
        var sim = Simulation(seed: 12)
        for settlement in sim.settlements {
            sim.testingSetStock(settlementID: settlement.id, good: .food, amount: 80)
            sim.testingSetStock(settlementID: settlement.id, good: .herbs, amount: 6)
        }
        let foodBefore = sim.total(.food)
        let safetyBefore = average(sim.people.map(\.needs.safety))
        sim.testingFire(.harvestFailure)
        XCTAssertLessThan(sim.total(.food), foodBefore)
        sim.testingFire(.plague)
        XCTAssertLessThan(average(sim.people.map(\.needs.safety)), safetyBefore)
        XCTAssertTrue(sim.chronicle.contains { $0.text.lowercased().contains("fever") })
    }

    func testLongRunStaysInsideBoundsAndIsDeterministic() {
        func fingerprint(_ seed: UInt64, steps: Int) -> String {
            var sim = Simulation(seed: seed)
            for _ in 0..<steps {
                sim.step()
            }
            assertInBounds(sim)
            return sim.chronicleText() + "\n" + sim.summaryText()
        }
        XCTAssertEqual(fingerprint(42, steps: 40), fingerprint(42, steps: 40))
        XCTAssertNotEqual(fingerprint(1, steps: 15), fingerprint(2, steps: 15))
        var longRun = Simulation(seed: 42)
        for _ in 0..<50 {
            longRun.step()
        }
        assertInBounds(longRun)
        XCTAssertGreaterThan(longRun.chronicle.count, 8)
        XCTAssertEqual(longRun.stepsTaken, 50)
        XCTAssertEqual(longRun.season, .autumn)
        XCTAssertEqual(longRun.year, 13)
    }

    func testNeedsAndStockNeverLeaveRange() {
        for seed in [UInt64(1), 2, 42] {
            var sim = Simulation(seed: seed)
            assertInBounds(sim)
            for _ in 0..<80 {
                sim.step()
            }
            assertInBounds(sim)
        }
    }

    private func average(_ values: [Int]) -> Double {
        guard !values.isEmpty else { return 0 }
        return Double(values.reduce(0, +)) / Double(values.count)
    }

    private func opinionSum(_ sim: Simulation) -> Int {
        sim.people.reduce(0) { partial, person in
            partial + person.relations.values.reduce(0) { $0 + $1.opinion }
        }
    }

    private func assertInBounds(_ sim: Simulation, file: StaticString = #filePath, line: UInt = #line) {
        for settlement in sim.settlements {
            for good in Good.allCases {
                let amount = settlement.stockpile.amount(good)
                XCTAssertGreaterThanOrEqual(amount, 0, file: file, line: line)
                XCTAssertLessThanOrEqual(amount, Good.storageCap(good), file: file, line: line)
            }
        }
        for person in sim.people {
            XCTAssertGreaterThanOrEqual(person.needs.food, 0, file: file, line: line)
            XCTAssertLessThanOrEqual(person.needs.food, 100, file: file, line: line)
            XCTAssertGreaterThanOrEqual(person.needs.safety, 0, file: file, line: line)
            XCTAssertLessThanOrEqual(person.needs.safety, 100, file: file, line: line)
            XCTAssertGreaterThanOrEqual(person.needs.loyalty, 0, file: file, line: line)
            XCTAssertLessThanOrEqual(person.needs.loyalty, 100, file: file, line: line)
        }
    }
}
