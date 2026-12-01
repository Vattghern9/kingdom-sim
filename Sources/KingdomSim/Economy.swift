extension Simulation {
    func seasonFactor(_ good: Good, season: Season) -> Int {
        switch (good, season) {
        case (.food, .spring): return 75
        case (.food, .summer): return 115
        case (.food, .autumn): return 145
        case (.food, .winter): return 40
        case (.herbs, .winter): return 45
        case (.herbs, .spring): return 80
        case (.herbs, _): return 110
        case (.wood, .winter): return 70
        case (.wood, _): return 100
        default: return 100
        }
    }

    func yields(for settlement: Settlement, season: Season, tools: Bool) -> [Good: Int] {
        var totals: [Good: Int] = [:]
        for good in Good.allCases {
            totals[good] = 0
        }
        let lands = regions.filter { $0.settlementID == settlement.id }
        let folk = people.filter { $0.homeSettlementID == settlement.id }
        for land in lands {
            for good in Good.allCases {
                let base = land.terrain.baseYield(good)
                guard base > 0 else { continue }
                var scaled = (base * seasonFactor(good, season: season) + 50) / 100
                if good == .food && scaled < 1 {
                    scaled = 1
                }
                totals[good, default: 0] += scaled
            }
        }

        func bump(_ good: Good, _ percent: Int) {
            let current = totals[good] ?? 0
            totals[good] = max(0, current * (100 + percent) / 100)
        }

        let farmers = folk.filter { $0.role == .farmer }.count
        bump(.food, min(50, farmers * 12))
        let foresters = folk.filter { $0.role == .forester }.count
        bump(.wood, min(40, foresters * 15))
        bump(.herbs, min(30, foresters * 10))
        let miners = folk.filter { $0.role == .miner }.count
        bump(.stone, min(50, miners * 15))
        bump(.ore, min(50, miners * 15))
        let hunters = folk.filter { $0.role == .hunter || $0.traits.contains(.hunter) }.count
        if lands.contains(where: { [.forest, .hills, .marsh, .mountains].contains($0.terrain) }) {
            bump(.food, min(30, hunters * 12))
        }
        if !folk.isEmpty {
            for good in Good.allCases {
                let sum = folk.reduce(0) { partial, person in
                    partial + person.race.productionPercent(good) + Social.traitProduction(person, good)
                }
                bump(good, sum / folk.count)
            }
        }
        if tools {
            for good in Good.allCases where good != .tools {
                bump(good, 15)
            }
        }
        return totals
    }

    mutating func runEconomy() {
        if !suppressProduction {
            var pending: [[Good: Int]] = []
            var useTool: [Bool] = []
            for settlement in settlements {
                let tools = settlement.stockpile.amount(.tools) > 0
                useTool.append(tools)
                pending.append(yields(for: settlement, season: season, tools: tools))
            }
            for index in settlements.indices {
                if useTool[index] {
                    _ = settlements[index].stockpile.remove(.tools, 1)
                }
                for good in Good.allCases {
                    settlements[index].stockpile.add(good, pending[index][good] ?? 0)
                }
                craft(at: index)
            }
            collectTithe()
        }
        consumeFood()
    }

    mutating func craft(at index: Int) {
        let settlementID = settlements[index].id
        let crafters = people.filter { person in
            person.homeSettlementID == settlementID
                && (person.role == .crafter || person.traits.contains(.smith))
        }.sorted { $0.id < $1.id }
        for crafter in crafters {
            let woodCost = crafter.race == .goblin ? 1 : (crafter.race == .dwarf ? 3 : 2)
            let oreCost = crafter.race == .dwarf ? 2 : 1
            let made = crafter.race == .dwarf ? 2 : 1
            guard settlements[index].stockpile.amount(.wood) >= woodCost,
                  settlements[index].stockpile.amount(.ore) >= oreCost else { continue }
            _ = settlements[index].stockpile.remove(.wood, woodCost)
            _ = settlements[index].stockpile.remove(.ore, oreCost)
            settlements[index].stockpile.add(.tools, made)
        }
    }

    mutating func collectTithe() {
        guard let capitalIndex = settlements.firstIndex(where: { $0.isCapital }) else { return }
        for index in settlements.indices where !settlements[index].isCapital {
            let settlementID = settlements[index].id
            let appetite = people.reduce(0) { partial, person in
                partial + (person.homeSettlementID == settlementID ? person.race.appetite : 0)
            }
            let reserve = appetite * 2
            let surplus = max(0, settlements[index].stockpile.amount(.food) - reserve)
            let tithe = surplus * 12 / 100
            guard tithe > 0 else { continue }
            let taken = settlements[index].stockpile.remove(.food, tithe)
            settlements[capitalIndex].stockpile.add(.food, taken)
        }
    }

    mutating func consumeFood() {
        for index in settlements.indices {
            let settlementID = settlements[index].id
            let folk = people.indices.filter { people[$0].homeSettlementID == settlementID }
            let need = folk.reduce(0) { $0 + people[$1].race.appetite }
            guard need > 0 else { continue }
            let have = settlements[index].stockpile.amount(.food)
            if have >= need {
                _ = settlements[index].stockpile.remove(.food, need)
                let left = settlements[index].stockpile.amount(.food)
                let seasonsLeft = left / need
                let target: Int
                if seasonsLeft >= 8 {
                    target = 86
                } else if seasonsLeft >= 4 {
                    target = 74
                } else if seasonsLeft >= 2 {
                    target = 62
                } else {
                    target = 50
                }
                for personIndex in folk {
                    let current = people[personIndex].needs.food
                    let diff = target - current
                    if diff != 0 {
                        let step = max(1, abs(diff) / 3)
                        let moved = diff > 0 ? step : -step
                        people[personIndex].needs.food = clampInt(current + moved, 0, 100)
                    }
                }
                if settlements[index].hungry && settlements[index].stockpile.amount(.food) >= need {
                    settlements[index].hungry = false
                    record("Bread is back in \(settlements[index].name). The worst of the hunger has passed.")
                }
            } else {
                _ = settlements[index].stockpile.remove(.food, have)
                let missingPct = (need - have) * 100 / need
                let drop = 6 + missingPct / 8
                for personIndex in folk {
                    people[personIndex].needs.food = clampInt(people[personIndex].needs.food - drop, 0, 100)
                    if people[personIndex].race == .dwarf {
                        people[personIndex].needs.loyalty = clampInt(people[personIndex].needs.loyalty - 2, 0, 100)
                    }
                    if people[personIndex].race == .halfling {
                        people[personIndex].needs.safety = clampInt(people[personIndex].needs.safety - 1, 0, 100)
                    }
                }
                if !settlements[index].hungry {
                    settlements[index].hungry = true
                    record(hungerLine(settlementIndex: index, folk: folk))
                }
            }
        }
    }

    func hungerLine(settlementIndex: Int, folk: [Int]) -> String {
        let town = settlements[settlementIndex].name
        let hungriest = folk.min { lhs, rhs in
            if people[lhs].needs.food != people[rhs].needs.food {
                return people[lhs].needs.food < people[rhs].needs.food
            }
            return people[lhs].id < people[rhs].id
        }
        guard let hungriest else {
            return "The granary at \(town) ran short."
        }
        let person = people[hungriest]
        var line = "The granary at \(town) ran short. \(person.name) went to bed unfed."
        switch person.race {
        case .dwarf:
            line += " A hungry dwarf starts a grudge without meaning to."
        case .goblin:
            line += " \(person.name) was seen measuring the neighbors' sacks."
        case .orc:
            line += " Empty pots make orcs look at the road."
        case .elf:
            line += " The elves called it a poor season for guests."
        case .halfling:
            line += " For a halfling, an empty pantry is a kind of fear."
        case .human:
            line += " Talk in the lane turned to the crown's tithe."
        }
        return line
    }
}
