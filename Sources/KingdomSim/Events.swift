enum EventKind: CaseIterable {
    case banditRaid
    case harvestFailure
    case feud
    case wedding
    case plague
    case racialTension
    case allianceFeast
    case mineCollapse
    case groveBlessing
    case goblinTheft
    case orcMuster
    case halflingFestival
    case dwarvenGrudge
    case elvenTithe
    case humanCharter
    case bountifulHunt
}

extension Simulation {
    mutating func resolveEvents() {
        let roll = rng.nextInt(100)
        guard roll < 74 else { return }
        let first = pickEvent(excluding: nil)
        if let first {
            fire(first)
        }
        if roll < 18, let second = pickEvent(excluding: first) {
            fire(second)
        }
    }

    mutating func pickEvent(excluding: EventKind?) -> EventKind? {
        var weighted: [(EventKind, Int)] = []
        for kind in EventKind.allCases {
            if kind == excluding { continue }
            let value = weight(of: kind)
            if value > 0 {
                weighted.append((kind, value))
            }
        }
        guard !weighted.isEmpty else { return nil }
        return rng.pickWeighted(weighted)
    }

    func weight(of kind: EventKind) -> Int {
        let anyHungry = settlements.contains { $0.hungry }
        let lowSafety = averageSafety() < 48
        switch kind {
        case .banditRaid:
            return 12 + (lowSafety ? 6 : 0) + (anyHungry ? 4 : 0)
        case .harvestFailure:
            let lean = season == .winter || season == .spring
            return (lean ? 12 : 8) + (anyHungry ? 4 : 0)
        case .feud:
            return people.count >= 2 ? 10 : 0
        case .wedding:
            return eligibleWeddingPairs().isEmpty ? 0 : 7
        case .plague:
            return 6
        case .racialTension:
            return 8 + (hasMixedSettlement() ? 6 : 0) + (minorityUnrest() ? 6 : 0)
        case .allianceFeast:
            return 7
        case .mineCollapse:
            return 6
        case .groveBlessing:
            return people.contains { $0.race == .elf } ? 6 : 0
        case .goblinTheft:
            return people.contains { $0.race == .goblin } ? 9 : 0
        case .orcMuster:
            return people.contains { $0.race == .orc } ? 7 : 0
        case .halflingFestival:
            return people.contains { $0.race == .halfling } ? 7 : 0
        case .dwarvenGrudge:
            return people.contains { $0.race == .dwarf } && people.count >= 2 ? 7 : 0
        case .elvenTithe:
            return people.contains { $0.race == .elf } ? 6 : 0
        case .humanCharter:
            return people.contains { $0.race == .human } ? 5 : 0
        case .bountifulHunt:
            return 8
        }
    }

    mutating func fire(_ kind: EventKind) {
        switch kind {
        case .banditRaid: fireBanditRaid()
        case .harvestFailure: fireHarvestFailure()
        case .feud: fireFeud()
        case .wedding: fireWedding()
        case .plague: firePlague()
        case .racialTension: fireRacialTension()
        case .allianceFeast: fireAllianceFeast()
        case .mineCollapse: fireMineCollapse()
        case .groveBlessing: fireGroveBlessing()
        case .goblinTheft: fireGoblinTheft()
        case .orcMuster: fireOrcMuster()
        case .halflingFestival: fireHalflingFestival()
        case .dwarvenGrudge: fireDwarvenGrudge()
        case .elvenTithe: fireElvenTithe()
        case .humanCharter: fireHumanCharter()
        case .bountifulHunt: fireBountifulHunt()
        }
    }

    mutating func fireBanditRaid() {
        guard let settlement = randomSettlement() else { return }
        guard let index = settlementIndex(settlement.id) else { return }
        let food = settlements[index].stockpile.remove(.food, 8 + rng.int(in: 0...18))
        let tools = settlements[index].stockpile.remove(.tools, rng.int(in: 0...3))
        let wood = settlements[index].stockpile.remove(.wood, rng.int(in: 0...6))
        let captain = people.first { $0.homeSettlementID == settlement.id && $0.role == .captain }
        let safetyHit = captain == nil ? -16 : -9
        affectResidents(settlement.id, safety: safetyHit, loyalty: -4)
        let loot = listGoods([(.food, food), (.tools, tools), (.wood, wood)])
        var line = "Bandits struck \(settlement.name)"
        if food + tools + wood == 0 {
            line += " and found the stores already bare. They still bloodied the watch."
        } else {
            line += " and made off with \(loot)."
        }
        if let captain {
            if captain.race == .orc {
                line += " \(captain.name) met them with a spear-wall."
            } else {
                line += " \(captain.name) held the lane."
            }
        } else {
            line += rng.pick([
                " There was no captain on the wall.",
                " The watch was only a scatter of laborers.",
                " Nobody had been set to guard the gate.",
            ])
        }
        if let shaken = residents(of: settlement.id).min(by: { $0.needs.safety < $1.needs.safety }) {
            line += " \(shaken.name) has not slept since."
        }
        record(line)
    }

    mutating func fireHarvestFailure() {
        guard let settlement = randomSettlement() else { return }
        guard let index = settlementIndex(settlement.id) else { return }
        let before = settlements[index].stockpile.amount(.food)
        let loss = max(before / 2, before > 0 ? 1 : 0)
        _ = settlements[index].stockpile.remove(.food, loss)
        affectResidents(settlement.id, food: -10, loyalty: -3)
        let left = settlements[index].stockpile.amount(.food)
        let terrain = regions.first { $0.id == settlement.regionID }?.terrain.label.lowercased() ?? "fields"
        record("Blight took the \(season.label.lowercased()) \(terrain) of \(settlement.name). The granary lost \(loss) food and now holds \(left).")
    }

    mutating func fireFeud() {
        guard let pair = feudPair() else { return }
        let drop = 16 + rng.int(in: 0...12)
        _ = changeOpinion(from: pair.0, to: people[pair.1].id, delta: -drop)
        _ = changeOpinion(from: pair.1, to: people[pair.0].id, delta: -drop)
        if people[pair.0].isNoble || people[pair.1].isNoble {
            changeNeeds(at: pair.0, loyalty: -3)
            changeNeeds(at: pair.1, loyalty: -3)
        }
        let insult = insult(for: people[pair.1].race)
        let homeA = settlementName(people[pair.0].homeSettlementID)
        let homeB = settlementName(people[pair.1].homeSettlementID)
        if people[pair.0].homeSettlementID == people[pair.1].homeSettlementID {
            record("\(people[pair.0].name) called \(people[pair.1].name) a \(insult). Words became a feud, and \(homeA) has started to take sides.")
        } else {
            record("\(people[pair.0].name) of \(homeA) called \(people[pair.1].name) of \(homeB) a \(insult). The two are at feud.")
        }
    }

    mutating func fireWedding() {
        guard let pair = weddingPair() else { return }
        let left = pair.0
        let right = pair.1
        let leftID = people[left].id
        let rightID = people[right].id
        people[left].spouseID = rightID
        people[right].spouseID = leftID
        let leftOpinion = max(people[left].relations[rightID]?.opinion ?? 0, 74)
        let rightOpinion = max(people[right].relations[leftID]?.opinion ?? 0, 74)
        setRelation(from: left, to: rightID, opinion: leftOpinion, kind: .spouse)
        setRelation(from: right, to: leftID, opinion: rightOpinion, kind: .spouse)
        changeNeeds(at: left, loyalty: 3)
        changeNeeds(at: right, loyalty: 3)
        let stay = weddingStayIndex(left, right)
        let move = stay == left ? right : left
        let townID = people[stay].homeSettlementID
        people[move].homeSettlementID = townID
        let town = settlementName(townID)
        var line = "\(people[left].name) and \(people[right].name) were wed at \(town)."
        if people[left].race != people[right].race {
            line += " A \(people[left].race.singular) and a \(people[right].race.singular) shared the cup, and not every bench cheered."
        } else {
            line += " Their \(people[left].race.adjective) kin drank until the torches leaned."
        }
        record(line)
    }

    mutating func firePlague() {
        guard let settlement = randomSettlement() else { return }
        guard let index = settlementIndex(settlement.id) else { return }
        let herbs = settlements[index].stockpile.remove(.herbs, min(4, settlements[index].stockpile.amount(.herbs)))
        let soothed = herbs >= 3
        let forest = territory(of: settlement.id).contains { $0.terrain == .forest }
        let folk = people.indices.filter { people[$0].homeSettlementID == settlement.id }
        var sickNames: [String] = []
        for personIndex in folk {
            var safety = soothed ? -6 : -12
            var food = soothed ? -4 : -8
            if people[personIndex].race == .orc {
                safety /= 2
                food /= 2
            }
            if people[personIndex].race == .elf && forest {
                safety /= 2
            }
            changeNeeds(at: personIndex, food: food, safety: safety, loyalty: soothed ? -1 : -3)
            if sickNames.count < 2 {
                sickNames.append(people[personIndex].name)
            }
        }
        let named = sickNames.isEmpty ? "the lanes" : sickNames.joined(separator: " and ")
        var line = "Fever walked through \(settlement.name). \(named) sickened."
        if soothed {
            line += " Smoke of \(herbs) herbs cut the worst of it."
        } else {
            line += " The herb stores were empty."
        }
        if folk.contains(where: { people[$0].race == .orc }) {
            line += " The orcs shook it off faster than the rest."
        }
        if forest && folk.contains(where: { people[$0].race == .elf }) {
            line += " Elves sealed the grove paths and suffered less."
        }
        record(line)
    }

    mutating func fireRacialTension() {
        guard let scene = tensionScene() else { return }
        let drop = 12 + rng.int(in: 0...8)
        let folk = people.indices.filter { people[$0].homeSettlementID == scene.settlementID }
        for source in folk where people[source].race == scene.a {
            for target in folk where people[target].race == scene.b {
                _ = changeOpinion(from: source, to: people[target].id, delta: -drop)
            }
            if people[source].race != rulingRace {
                changeNeeds(at: source, loyalty: -6)
            }
        }
        for source in folk where people[source].race == scene.b {
            for target in folk where people[target].race == scene.a {
                _ = changeOpinion(from: source, to: people[target].id, delta: -drop)
            }
            if people[source].race != rulingRace {
                changeNeeds(at: source, loyalty: -6)
            }
        }
        let town = settlementName(scene.settlementID)
        var line = "In \(town), \(scene.a.plural.lowercased()) and \(scene.b.plural.lowercased()) refused to share a well."
        if scene.a == rulingRace || scene.b == rulingRace {
            line += " The \(rulingRace.adjective) crown was cursed by name."
        } else {
            line += " Old hate needs little fuel."
        }
        record(line)
    }

    mutating func fireAllianceFeast() {
        guard let settlement = randomSettlement() else { return }
        let races = races(in: settlement.id)
        let foodEach = max(1, people.filter { $0.homeSettlementID == settlement.id }.count)
        guard let index = settlementIndex(settlement.id) else { return }
        let spent = settlements[index].stockpile.remove(.food, foodEach)
        let thin = spent < foodEach
        let chosen = Array(races.prefix(2))
        if chosen.count >= 2 {
            let folk = people.indices.filter { people[$0].homeSettlementID == settlement.id }
            let bump = thin ? 4 : 8
            for source in folk where people[source].race == chosen[0] || people[source].race == chosen[1] {
                changeNeeds(at: source, loyalty: thin ? 2 : 4)
            }
            for source in folk where people[source].race == chosen[0] {
                for target in folk where people[target].race == chosen[1] {
                    _ = changeOpinion(from: source, to: people[target].id, delta: bump)
                    _ = changeOpinion(from: target, to: people[source].id, delta: bump)
                }
            }
            if thin {
                record("The feast at \(settlement.name) was mostly speeches. \(chosen[0].plural) and \(chosen[1].plural.lowercased()) still left less angry.")
            } else {
                record("A feast at \(settlement.name) put \(chosen[0].plural.lowercased()) and \(chosen[1].plural.lowercased()) at one table. Bellies and opinions warmed.")
            }
        } else if let only = chosen.first {
            affectResidents(settlement.id, loyalty: thin ? 2 : 5)
            record("The \(only.plural.lowercased()) of \(settlement.name) feasted among themselves\(thin ? ", thinly" : ""). Loyalty climbed with the songs.")
        }
    }

    mutating func fireMineCollapse() {
        let preferred = settlements.filter { settlement in
            territory(of: settlement.id).contains { $0.terrain == .mountains || $0.terrain == .hills }
        }
        let settlement = rng.pick(preferred.isEmpty ? settlements : preferred)
        guard let index = settlementIndex(settlement.id) else { return }
        let stone = settlements[index].stockpile.remove(.stone, 6 + rng.int(in: 0...10))
        let ore = settlements[index].stockpile.remove(.ore, 3 + rng.int(in: 0...6))
        affectResidents(settlement.id, safety: -12, loyalty: -2)
        let lost = listGoods([(.stone, stone), (.ore, ore)])
        let mined = territory(of: settlement.id).contains { $0.terrain == .mountains || $0.terrain == .hills }
        var line = mined
            ? "A gallery under \(settlement.name) gave way. Lost in the dark: \(lost)."
            : "A stone-slip buried the yard at \(settlement.name). Lost in the rubble: \(lost)."
        if let dwarf = people.first(where: { $0.homeSettlementID == settlement.id && $0.race == .dwarf }) {
            line += " \(dwarf.name) swears the mountain took an insult and will answer in ore."
        } else {
            line += " The diggers will not go back down this season."
        }
        record(line)
    }

    mutating func fireGroveBlessing() {
        guard let elf = randomPerson(race: .elf) else { return }
        let homes = settlements.filter { settlement in
            people.contains { $0.homeSettlementID == settlement.id && $0.race == .elf }
        }
        let forestHomes = homes.filter { territory(of: $0.id).contains { $0.terrain == .forest } }
        let settlement = rng.pick(forestHomes.isEmpty ? (homes.isEmpty ? settlements : homes) : forestHomes)
        guard let index = settlementIndex(settlement.id) else { return }
        let herbs = 4 + rng.int(in: 0...4)
        let food = 6 + rng.int(in: 0...6)
        settlements[index].stockpile.add(.herbs, herbs)
        settlements[index].stockpile.add(.food, food)
        affectResidents(settlement.id, safety: 6)
        affectResidents(settlement.id, loyalty: 4, race: .elf)
        let grove = territory(of: settlement.id).contains { $0.terrain == .forest }
        if grove {
            record("\(elf.name) and the elves opened the grove at \(settlement.name). \(herbs) herbs and \(food) food came in with a strange calm.")
        } else {
            record("\(elf.name) sang the old grove-songs over \(settlement.name). Even without a forest, \(herbs) herbs and a quieter night followed.")
        }
    }

    mutating func fireGoblinTheft() {
        guard let thiefIndex = randomPersonIndex(race: .goblin) else { return }
        let home = people[thiefIndex].homeSettlementID
        guard let index = settlementIndex(home) else { return }
        let sneaky = people[thiefIndex].traits.contains(.scheming) && rng.chance(percent: 45)
        let food = settlements[index].stockpile.remove(.food, 4 + rng.int(in: 0...10))
        let tools = sneaky ? 0 : settlements[index].stockpile.remove(.tools, rng.int(in: 0...1))
        let town = settlements[index].name
        if sneaky {
            record("The goblin \(people[thiefIndex].name) lifted \(listGoods([(.food, food)])) from \(town) and left only a bent nail. Nobody can prove it, and everybody knows.")
        } else {
            changeNeeds(at: thiefIndex, loyalty: -3)
            for personIndex in people.indices where people[personIndex].homeSettlementID == home && personIndex != thiefIndex {
                _ = changeOpinion(from: personIndex, to: people[thiefIndex].id, delta: -14)
            }
            let victim = people.indices
                .filter { people[$0].homeSettlementID == home && $0 != thiefIndex }
                .min { lhs, rhs in
                    let left = people[lhs].relations[people[thiefIndex].id]?.opinion ?? 0
                    let right = people[rhs].relations[people[thiefIndex].id]?.opinion ?? 0
                    if left != right { return left < right }
                    return people[lhs].id < people[rhs].id
                }
            let loot = listGoods([(.food, food), (.tools, tools)])
            let verb = (food > 0 && tools > 0) ? "were" : "was"
            var line = "The goblin \(people[thiefIndex].name) was caught lightening the granary at \(town). \(loot) \(verb) gone anyway."
            if let victim {
                line += " \(people[victim].name) will remember the hands that took it."
            }
            record(line)
        }
    }

    mutating func fireOrcMuster() {
        guard let leaderIndex = randomPersonIndex(race: .orc) else { return }
        let home = people[leaderIndex].homeSettlementID
        guard let index = settlementIndex(home) else { return }
        let eaten = settlements[index].stockpile.remove(.food, 3 + rng.int(in: 0...5))
        for personIndex in people.indices where people[personIndex].homeSettlementID == home {
            if people[personIndex].race == .orc {
                changeNeeds(at: personIndex, food: -2, safety: 10)
            } else {
                changeNeeds(at: personIndex, safety: -4)
                _ = changeOpinion(from: personIndex, to: people[leaderIndex].id, delta: -8)
            }
        }
        record("The orc \(people[leaderIndex].name) beat the war-drum at \(settlements[index].name). Orc spears made the palisade feel taller, and every other race a little smaller. The muster ate \(eaten) food.")
    }

    mutating func fireHalflingFestival() {
        guard let hostIndex = randomPersonIndex(race: .halfling) else { return }
        let home = people[hostIndex].homeSettlementID
        guard let index = settlementIndex(home) else { return }
        let folkCount = people.filter { $0.homeSettlementID == home }.count
        let spent = settlements[index].stockpile.remove(.food, max(2, folkCount))
        let thin = spent < folkCount
        let folk = people.indices.filter { people[$0].homeSettlementID == home }
        let bump = thin ? 2 : 4
        for source in folk {
            changeNeeds(at: source, safety: 2, loyalty: thin ? 2 : 6)
            for target in folk where people[target].id > people[source].id {
                _ = changeOpinion(from: source, to: people[target].id, delta: bump)
                _ = changeOpinion(from: target, to: people[source].id, delta: bump)
            }
        }
        let rulerWord = rulingRace.adjective
        if thin {
            record("The halfling \(people[hostIndex].name) tried to lay a table at \(settlements[index].name), but the cellars were already scraped. The \(rulerWord) toast was polite and short.")
        } else {
            record("The halfling \(people[hostIndex].name) laid out tables at \(settlements[index].name) until even the \(rulerWord) toast was sincere. The cellars noticed.")
        }
    }

    mutating func fireDwarvenGrudge() {
        guard let dwarfIndex = randomPersonIndex(race: .dwarf) else { return }
        let dwarfID = people[dwarfIndex].id
        let homeFolk = people.indices.filter {
            people[$0].homeSettlementID == people[dwarfIndex].homeSettlementID && $0 != dwarfIndex
        }
        let pool = homeFolk.isEmpty ? people.indices.filter { $0 != dwarfIndex } : homeFolk
        guard let target = pool.min(by: { lhs, rhs in
            let left = people[dwarfIndex].relations[people[lhs].id]?.opinion ?? 0
            let right = people[dwarfIndex].relations[people[rhs].id]?.opinion ?? 0
            if left != right { return left < right }
            return people[lhs].id < people[rhs].id
        }) else { return }
        _ = changeOpinion(from: dwarfIndex, to: people[target].id, delta: -20)
        _ = changeOpinion(from: target, to: dwarfID, delta: -8)
        if let index = settlementIndex(people[dwarfIndex].homeSettlementID) {
            settlements[index].stockpile.add(.stone, 4)
            settlements[index].stockpile.add(.ore, 2)
        }
        let town = settlementName(people[dwarfIndex].homeSettlementID)
        record("The dwarf \(people[dwarfIndex].name) cut \(people[target].name)'s name into the grudge-book at \(town). The picks rang harder, and the hall went quiet when \(people[target].name) passed.")
    }

    mutating func fireElvenTithe() {
        guard let elfIndex = randomPersonIndex(race: .elf) else { return }
        let home = people[elfIndex].homeSettlementID
        guard let index = settlementIndex(home) else { return }
        let town = settlements[index].name
        if rulingRace != .elf {
            let wood = settlements[index].stockpile.remove(.wood, 4 + rng.int(in: 0...6))
            for personIndex in people.indices where people[personIndex].homeSettlementID == home && people[personIndex].race == .elf {
                changeNeeds(at: personIndex, loyalty: -6)
                if let ruler, people[personIndex].id != ruler.id {
                    _ = changeOpinion(from: personIndex, to: ruler.id, delta: -8)
                }
            }
            let rulerName = ruler.map { "\($0.rankLabel) \($0.name)" } ?? "the crown"
            record("Elves of \(town) refused \(rulerName)'s tithe, citing grove-right. \(wood) wood spoiled in a ditch, and their loyalty cooled.")
        } else {
            let taxed = settlements.filter { settlement in
                !settlement.isCapital && people.contains {
                    $0.homeSettlementID == settlement.id && $0.race != .elf
                }
            }
            let elsewhere = settlements.filter { !$0.isCapital }
            let pool = taxed.isEmpty ? elsewhere : taxed
            guard let settlement = pool.isEmpty ? nil : rng.pick(pool),
                  let taxedIndex = settlementIndex(settlement.id) else {
                record("The sylvan tithe was counted in the capital and then forgiven. Even elves tire of taxing themselves.")
                return
            }
            let others = people.indices.filter {
                people[$0].homeSettlementID == settlement.id && people[$0].race != .elf
            }
            let food = settlements[taxedIndex].stockpile.remove(.food, 3 + rng.int(in: 0...5))
            if let capital = settlements.firstIndex(where: { $0.isCapital }) {
                settlements[capital].stockpile.add(.food, food)
            }
            for personIndex in others {
                changeNeeds(at: personIndex, loyalty: -4)
            }
            for personIndex in people.indices where people[personIndex].homeSettlementID == settlement.id && people[personIndex].race == .elf {
                changeNeeds(at: personIndex, loyalty: 3)
            }
            let payer = others.first.map { people[$0].race.plural } ?? "The village"
            record("The sylvan tithe fell on \(settlement.name). \(payer) paid \(food) food and muttered under the trees.")
        }
    }

    mutating func fireHumanCharter() {
        let humanHomes = settlements.filter { settlement in
            people.contains { $0.homeSettlementID == settlement.id && $0.race == .human }
        }
        let settlement = rng.pick(humanHomes.isEmpty ? settlements : humanHomes)
        guard let index = settlementIndex(settlement.id) else { return }
        _ = settlements[index].stockpile.remove(.food, min(4, settlements[index].stockpile.amount(.food)))
        var otherRace: Race?
        for personIndex in people.indices where people[personIndex].homeSettlementID == settlement.id {
            if people[personIndex].race == .human {
                changeNeeds(at: personIndex, loyalty: 8)
            } else {
                changeNeeds(at: personIndex, loyalty: -3)
                if otherRace == nil { otherRace = people[personIndex].race }
            }
        }
        let rulerName = ruler.map { "\($0.rankLabel) \($0.name)" } ?? "The crown"
        var line = "\(rulerName) granted \(settlement.name) a human charter. Humans cheered."
        if let otherRace {
            line += " \(otherRace.plural) read every clause twice."
        }
        record(line)
    }

    mutating func fireBountifulHunt() {
        let wild = settlements.filter { settlement in
            territory(of: settlement.id).contains { [.forest, .hills, .marsh, .mountains].contains($0.terrain) }
        }
        let settlement = rng.pick(wild.isEmpty ? settlements : wild)
        guard let index = settlementIndex(settlement.id) else { return }
        let food = 8 + rng.int(in: 0...10)
        settlements[index].stockpile.add(.food, food)
        affectResidents(settlement.id, food: 4, safety: 2)
        let hunter = people.first { $0.homeSettlementID == settlement.id && ($0.role == .hunter || $0.traits.contains(.hunter)) }
        if let hunter {
            record("\(hunter.name) and the hunters of \(settlement.name) brought down a great beast. The smokehouses took in \(food) food.")
        } else {
            record("Hunters out of \(settlement.name) brought down a great beast. The smokehouses took in \(food) food.")
        }
    }

    mutating func affectResidents(_ settlementID: Int, food: Int = 0, safety: Int = 0, loyalty: Int = 0, race: Race? = nil) {
        for index in people.indices {
            if people[index].homeSettlementID != settlementID { continue }
            if let race, people[index].race != race { continue }
            changeNeeds(at: index, food: food, safety: safety, loyalty: loyalty)
        }
    }

    mutating func randomSettlement() -> Settlement? {
        guard !settlements.isEmpty else { return nil }
        var copy = settlements
        rng.shuffle(&copy)
        return copy[0]
    }

    mutating func randomPerson(race: Race) -> Person? {
        guard let index = randomPersonIndex(race: race) else { return nil }
        return people[index]
    }

    mutating func randomPersonIndex(race: Race) -> Int? {
        var matches = people.indices.filter { people[$0].race == race }
        guard !matches.isEmpty else { return nil }
        rng.shuffle(&matches)
        return matches[0]
    }

    func averageSafety() -> Int {
        guard !people.isEmpty else { return 0 }
        return people.reduce(0) { $0 + $1.needs.safety } / people.count
    }

    func hasMixedSettlement() -> Bool {
        settlements.contains { races(in: $0.id).count >= 2 }
    }

    func minorityUnrest() -> Bool {
        people.contains { !$0.isRuler && $0.race != rulingRace && $0.needs.loyalty < 42 }
    }

    func races(in settlementID: Int) -> [Race] {
        var seen: [Race] = []
        for person in people where person.homeSettlementID == settlementID {
            if !seen.contains(person.race) {
                seen.append(person.race)
            }
        }
        return seen
    }

    mutating func feudPair() -> (Int, Int)? {
        var pairs: [(Int, Int)] = []
        var fallback: [(Int, Int)] = []
        for left in people.indices {
            for right in people.indices where right > left {
                if people[left].spouseID == people[right].id { continue }
                fallback.append((left, right))
                let opinion = people[left].relations[people[right].id]?.opinion ?? 0
                if opinion > -70 {
                    pairs.append((left, right))
                }
            }
        }
        var pool = pairs.isEmpty ? fallback : pairs
        guard !pool.isEmpty else { return nil }
        rng.shuffle(&pool)
        return pool[0]
    }

    func eligibleWeddingPairs() -> [(Int, Int)] {
        var pairs: [(Int, Int)] = []
        let homes = Set(people.map(\.homeSettlementID)).sorted()
        for home in homes {
            let adults = people.indices.filter {
                people[$0].homeSettlementID == home
                    && people[$0].lifeStage != .youth
                    && people[$0].spouseID == nil
            }
            for left in adults {
                for right in adults where right > left {
                    if people[left].kinIDs.contains(people[right].id) { continue }
                    pairs.append((left, right))
                }
            }
        }
        return pairs
    }

    mutating func weddingPair() -> (Int, Int)? {
        var pairs = eligibleWeddingPairs()
        guard !pairs.isEmpty else { return nil }
        rng.shuffle(&pairs)
        return pairs[0]
    }

    func weddingStayIndex(_ left: Int, _ right: Int) -> Int {
        let leftRuler = people[left].isRuler
        let rightRuler = people[right].isRuler
        if leftRuler { return left }
        if rightRuler { return right }
        if people[left].isNoble && !people[right].isNoble { return left }
        if people[right].isNoble && !people[left].isNoble { return right }
        return people[left].id < people[right].id ? left : right
    }

    mutating func tensionScene() -> (settlementID: Int, a: Race, b: Race)? {
        var scenes: [(Int, Race, Race, Int)] = []
        for settlement in settlements {
            let local = races(in: settlement.id)
            guard local.count >= 2 else { continue }
            for left in local {
                for right in local where right != left {
                    let attitude = Race.baselineAttitude(from: left, toward: right)
                    scenes.append((settlement.id, left, right, attitude))
                }
            }
        }
        if scenes.isEmpty, people.count >= 2 {
            let present = Race.allCases.filter { race in people.contains { $0.race == race } }
            if present.count >= 2, let settlement = settlements.first {
                return (settlement.id, present[0], present[1])
            }
            return nil
        }
        let bitter = scenes.filter { $0.3 <= -10 }
        let pool = bitter.isEmpty ? scenes : bitter
        var copy = pool
        rng.shuffle(&copy)
        let scene = copy[0]
        return (scene.0, scene.1, scene.2)
    }

    mutating func insult(for race: Race) -> String {
        switch race {
        case .human:
            return rng.pick(["soft-handed clerk", "tax-fed lordling", "unscarred farmer"])
        case .elf:
            return rng.pick(["rootless twig", "moon-struck idler", "leaf-eared snob"])
        case .dwarf:
            return rng.pick(["gold-blind mole", "tunnel rat", "beard with a grudge"])
        case .orc:
            return rng.pick(["mad dog", "tusked brute", "camp raider"])
        case .halfling:
            return rng.pick(["pantry thief", "soft little mayor", "pie-addled rustic"])
        case .goblin:
            return rng.pick(["finger-taking sneak", "muck-born cheat", "knife-eared pest"])
        }
    }
}
