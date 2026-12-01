struct GeneratedWorld {
    var rulingRace: Race
    var realmName: String
    var realmTitle: String
    var regions: [Region]
    var settlements: [Settlement]
    var people: [Person]
    var opening: String
}

enum WorldGenerator {
    static func generate(rng: inout SeededRNG) -> GeneratedWorld {
        // First draw is the ruling race, so tests can replay it from the seed alone.
        let rulingRace = rng.pick(Race.allCases)
        let realmName = rng.pick(rulingRace.realmNames)
        let realmTitle = rulingRace.realmTitle(name: realmName)

        let terrains = makeTerrain(rng: &rng)
        let settlements = placeSettlements(terrains: terrains, rulingRace: rulingRace, rng: &rng)
        let regions = assignRegions(terrains: terrains, settlements: settlements)
        var people = makePeople(
            rulingRace: rulingRace,
            regions: regions,
            settlements: settlements,
            rng: &rng
        )
        appointLeadership(
            people: &people,
            rulingRace: rulingRace,
            settlements: settlements,
            rng: &rng
        )
        assignRoles(
            people: &people,
            regions: regions,
            settlements: settlements,
            rng: &rng
        )
        linkFamilies(people: &people, rng: &rng)
        seedRelations(people: &people, rng: &rng)
        seedNeeds(
            people: &people,
            regions: regions,
            settlements: settlements,
            rulingRace: rulingRace,
            rng: &rng
        )
        let opening = coronation(
            people: people,
            settlements: settlements,
            rulingRace: rulingRace,
            realmTitle: realmTitle
        )
        return GeneratedWorld(
            rulingRace: rulingRace,
            realmName: realmName,
            realmTitle: realmTitle,
            regions: regions,
            settlements: settlements,
            people: people,
            opening: opening
        )
    }

    private static func makeTerrain(rng: inout SeededRNG) -> [Terrain] {
        var grid = Array(repeating: Terrain.plains, count: MapMetrics.count)
        let weights: [(Terrain, Int)] = [
            (.plains, 26),
            (.forest, 22),
            (.hills, 18),
            (.mountains, 12),
            (.marsh, 10),
            (.coast, 12),
        ]
        for row in 0..<MapMetrics.height {
            for col in 0..<MapMetrics.width {
                let index = row * MapMetrics.width + col
                var copied = false
                if col > 0, rng.chance(percent: 46) {
                    grid[index] = grid[index - 1]
                    copied = true
                } else if row > 0, rng.chance(percent: 46) {
                    grid[index] = grid[(row - 1) * MapMetrics.width + col]
                    copied = true
                }
                if !copied || rng.chance(percent: 24) {
                    var local = weights
                    if col == 0 || col == MapMetrics.width - 1 || row == MapMetrics.height - 1 {
                        local.append((.coast, 16))
                    }
                    if row == 0 {
                        local.append((.mountains, 8))
                    }
                    grid[index] = rng.pickWeighted(local)
                }
            }
        }
        return grid
    }

    private static func placeSettlements(
        terrains: [Terrain],
        rulingRace: Race,
        rng: inout SeededRNG
    ) -> [Settlement] {
        var chosen: [Int] = []
        var minDistance = 3
        while chosen.count < 7 && minDistance >= 1 {
            var bestIndex = -1
            var bestScore = Int.min
            for index in 0..<terrains.count {
                if chosen.contains(index) { continue }
                if !farEnough(index, from: chosen, minDistance: minDistance) { continue }
                let score = siteScore(
                    index,
                    terrains: terrains,
                    chosen: chosen,
                    rulingRace: rulingRace
                ) + rng.int(in: 0...8)
                if score > bestScore || (score == bestScore && (bestIndex < 0 || index < bestIndex)) {
                    bestScore = score
                    bestIndex = index
                }
            }
            if bestIndex >= 0 {
                chosen.append(bestIndex)
            } else {
                minDistance -= 1
            }
        }
        if chosen.count < 7 {
            for index in 0..<terrains.count where !chosen.contains(index) {
                chosen.append(index)
                if chosen.count == 7 { break }
            }
        }

        var usedNames = Set<String>()
        var settlements: [Settlement] = []
        for (offset, cell) in chosen.enumerated() {
            let terrain = terrains[cell]
            let name = NameBook.settlementName(terrain: terrain, rng: &rng, used: &usedNames)
            var stock = Stockpile()
            let isCapital = offset == 0
            stock.set(.food, isCapital ? 92 : 64)
            stock.set(.wood, isCapital ? 36 : 22)
            stock.set(.stone, isCapital ? 28 : 16)
            stock.set(.ore, isCapital ? 14 : 7)
            stock.set(.tools, isCapital ? 8 : 3)
            stock.set(.herbs, isCapital ? 10 : 5)
            settlements.append(
                Settlement(
                    id: offset + 1,
                    name: name,
                    regionID: cell,
                    stockpile: stock,
                    isCapital: isCapital,
                    hungry: false
                )
            )
        }
        return settlements
    }

    private static func farEnough(_ index: Int, from chosen: [Int], minDistance: Int) -> Bool {
        let q = index % MapMetrics.width
        let r = index / MapMetrics.width
        for other in chosen {
            let oq = other % MapMetrics.width
            let orow = other / MapMetrics.width
            if Hex.distance(q1: q, r1: r, q2: oq, r2: orow) < minDistance {
                return false
            }
        }
        return true
    }

    private static func siteScore(
        _ index: Int,
        terrains: [Terrain],
        chosen: [Int],
        rulingRace: Race
    ) -> Int {
        let terrain = terrains[index]
        if chosen.isEmpty {
            return rulingRace.prefers(terrain) ? 40 : 0
        }
        var score = 0
        if !chosen.contains(where: { terrains[$0] == terrain }) {
            score += 18
        }
        var nearest = 99
        let q = index % MapMetrics.width
        let r = index / MapMetrics.width
        for other in chosen {
            let distance = Hex.distance(
                q1: q,
                r1: r,
                q2: other % MapMetrics.width,
                r2: other / MapMetrics.width
            )
            nearest = min(nearest, distance)
        }
        score += nearest * 5
        return score
    }

    private static func assignRegions(terrains: [Terrain], settlements: [Settlement]) -> [Region] {
        var regions: [Region] = []
        for index in 0..<terrains.count {
            let q = index % MapMetrics.width
            let r = index / MapMetrics.width
            var owner = settlements[0]
            var best = Int.max
            for settlement in settlements {
                let sq = settlement.regionID % MapMetrics.width
                let sr = settlement.regionID / MapMetrics.width
                let distance = Hex.distance(q1: q, r1: r, q2: sq, r2: sr)
                if distance < best || (distance == best && settlement.id < owner.id) {
                    best = distance
                    owner = settlement
                }
            }
            regions.append(
                Region(
                    id: index,
                    q: q,
                    r: r,
                    terrain: terrains[index],
                    settlementID: owner.id
                )
            )
        }
        return regions
    }

    private static func makePeople(
        rulingRace: Race,
        regions: [Region],
        settlements: [Settlement],
        rng: inout SeededRNG
    ) -> [Person] {
        var people: [Person] = []
        var usedNames = Set<String>()
        var occupancy: [Int: Int] = [:]
        var nextID = 1

        func chooseHome(race: Race) -> Int {
            var bestID = settlements[0].id
            var bestScore = Int.min
            for settlement in settlements {
                let occupied = occupancy[settlement.id, default: 0]
                let cap = settlement.isCapital ? 8 : 5
                let overflow = max(0, occupied - cap + 1)
                let lands = regions.filter { $0.settlementID == settlement.id }
                let preferred = lands.filter { race.prefers($0.terrain) }.count
                let score = preferred * 12 - occupied * 4 - overflow * 20 + (settlement.isCapital ? 1 : 0)
                if score > bestScore || (score == bestScore && settlement.id < bestID) {
                    bestScore = score
                    bestID = settlement.id
                }
            }
            return bestID
        }

        func add(race: Race, adult: Bool) {
            let sex: Sex = rng.chance(percent: 50) ? .female : .male
            let name = NameBook.fullName(race: race, sex: sex, rng: &rng, used: &usedNames)
            let home = chooseHome(race: race)
            let person = Person(
                id: nextID,
                name: name,
                race: race,
                sex: sex,
                age: pickAge(race: race, adult: adult, rng: &rng),
                traits: pickTraits(race: race, rng: &rng),
                homeSettlementID: home,
                role: .laborer,
                needs: Needs(food: 60, safety: 60, loyalty: 50),
                relations: [:],
                isRuler: false,
                isNoble: false,
                spouseID: nil,
                kinIDs: []
            )
            people.append(person)
            occupancy[home, default: 0] += 1
            nextID += 1
        }

        for _ in 0..<11 {
            add(race: rulingRace, adult: false)
        }
        for race in Race.allCases where race != rulingRace {
            for _ in 0..<3 {
                add(race: race, adult: false)
            }
        }
        return people
    }

    private static func pickAge(race: Race, adult: Bool, rng: inout SeededRNG) -> Int {
        if adult {
            let lower = max(race.youthUntil, race.typicalAge.lowerBound)
            let upper = min(race.elderAt - 1, race.typicalAge.upperBound)
            if lower <= upper {
                return rng.int(in: lower...upper)
            }
            return rng.int(in: race.typicalAge)
        }
        if rng.chance(percent: 22) {
            let upper = max(1, race.youthUntil - 1)
            let lower = max(1, upper / 3)
            if lower <= upper {
                return rng.int(in: lower...upper)
            }
        }
        return rng.int(in: race.typicalAge)
    }

    private static func pickTraits(race: Race, rng: inout SeededRNG) -> [Trait] {
        var weights = Trait.allCases.map { trait in
            (trait, 10 + race.traitAffinity(trait))
        }
        var chosen: [Trait] = []
        for _ in 0..<2 {
            let trait = rng.pickWeighted(weights)
            chosen.append(trait)
            weights.removeAll { $0.0 == trait }
        }
        return chosen
    }

    private static func appointLeadership(
        people: inout [Person],
        rulingRace: Race,
        settlements: [Settlement],
        rng: inout SeededRNG
    ) {
        guard let capital = settlements.first(where: { $0.isCapital }) else { return }
        let ruling = people.indices.filter { people[$0].race == rulingRace }
        guard !ruling.isEmpty else { return }

        var best = ruling[0]
        var bestScore = Int.min
        for index in ruling {
            var score = 0
            if people[index].lifeStage == .adult { score += 6 }
            if people[index].lifeStage == .elder { score += 2 }
            if people[index].traits.contains(.diligent) { score += 3 }
            if people[index].traits.contains(.brave) { score += 2 }
            if people[index].traits.contains(.gregarious) { score += 1 }
            if people[index].traits.contains(.craven) { score -= 5 }
            if people[index].traits.contains(.scheming) { score -= 2 }
            if people[index].traits.contains(.slothful) { score -= 2 }
            score += rng.int(in: 0...3)
            if score > bestScore || (score == bestScore && people[index].id < people[best].id) {
                bestScore = score
                best = index
            }
        }
        people[best].isRuler = true
        people[best].role = .ruler
        people[best].isNoble = false
        people[best].homeSettlementID = capital.id
        if people[best].lifeStage == .youth {
            people[best].age = max(people[best].race.youthUntil, people[best].race.typicalAge.lowerBound)
        }

        var picked: [Int] = []
        let pool = people.indices.filter { people[$0].race == rulingRace && !people[$0].isRuler }
        while picked.count < 4 && picked.count < pool.count {
            var choice = pool[0]
            var choiceScore = Int.min
            var found = false
            for index in pool where !picked.contains(index) {
                var score = people[index].lifeStage == .youth ? 0 : 4
                if people[index].traits.contains(.diligent) { score += 1 }
                score += rng.int(in: 0...2)
                if !found || score > choiceScore || (score == choiceScore && people[index].id < people[choice].id) {
                    choiceScore = score
                    choice = index
                    found = true
                }
            }
            if !found { break }
            picked.append(choice)
        }
        for index in picked {
            people[index].isNoble = true
            people[index].role = .noble
            if people[index].lifeStage == .youth {
                people[index].age = max(people[index].race.youthUntil, people[index].race.typicalAge.lowerBound)
            }
        }

        var atCapital = picked.filter { people[$0].homeSettlementID == capital.id }
        var spins = 0
        while atCapital.count < 2, let index = picked.first(where: { people[$0].homeSettlementID != capital.id }) {
            people[index].homeSettlementID = capital.id
            atCapital = picked.filter { people[$0].homeSettlementID == capital.id }
            spins += 1
            if spins > 6 { break }
        }
        let extras = Array(atCapital.dropFirst(2))
        let elsewhere = settlements.filter { !$0.isCapital }.map(\.id)
        for (offset, index) in extras.enumerated() where offset < elsewhere.count {
            people[index].homeSettlementID = elsewhere[offset]
        }
    }

    private static func assignRoles(
        people: inout [Person],
        regions: [Region],
        settlements: [Settlement],
        rng: inout SeededRNG
    ) {
        func claim(in settlementID: Int, score: (Person) -> Int) -> Int? {
            var best: (index: Int, score: Int)?
            for index in people.indices {
                let person = people[index]
                if person.homeSettlementID != settlementID { continue }
                if person.role != .laborer || person.isRuler || person.isNoble { continue }
                let value = score(person) + rng.int(in: 0...2)
                if best == nil || value > best!.score || (value == best!.score && person.id < people[best!.index].id) {
                    best = (index, value)
                }
            }
            return best?.index
        }

        func territory(_ settlementID: Int) -> [Region] {
            regions.filter { $0.settlementID == settlementID }
        }

        for settlement in settlements {
            if let index = claim(in: settlement.id, score: { person in
                var score = 0
                if person.traits.contains(.greenThumb) { score += 4 }
                if person.race == .halfling || person.race == .human { score += 2 }
                return score
            }) {
                people[index].role = .farmer
            }
        }

        for settlement in settlements {
            let lands = territory(settlement.id)
            if lands.contains(where: { $0.terrain == .mountains || $0.terrain == .hills }) {
                if let index = claim(in: settlement.id, score: { person in
                    var score = 0
                    if person.race == .dwarf { score += 4 }
                    if person.traits.contains(.smith) { score += 3 }
                    if person.traits.contains(.diligent) { score += 1 }
                    return score
                }) {
                    people[index].role = .miner
                }
            }
            if lands.contains(where: { $0.terrain == .forest }) {
                if let index = claim(in: settlement.id, score: { person in
                    var score = 0
                    if person.race == .elf { score += 4 }
                    if person.traits.contains(.greenThumb) { score += 2 }
                    if person.traits.contains(.patient) { score += 1 }
                    return score
                }) {
                    people[index].role = .forester
                }
            }
            if lands.contains(where: { [.forest, .hills, .marsh, .mountains].contains($0.terrain) }) {
                if let index = claim(in: settlement.id, score: { person in
                    var score = 0
                    if person.race == .orc { score += 3 }
                    if person.traits.contains(.hunter) { score += 4 }
                    if person.traits.contains(.brave) { score += 1 }
                    return score
                }) {
                    people[index].role = .hunter
                }
            }
        }

        if let capital = settlements.first(where: { $0.isCapital }) {
            if let index = claim(in: capital.id, score: { person in
                (person.traits.contains(.brave) ? 4 : 0) + (person.race == .orc ? 2 : 0)
            }) {
                people[index].role = .captain
            }
            if let index = claim(in: capital.id, score: { person in
                (person.traits.contains(.smith) ? 3 : 0) + (person.race == .dwarf ? 3 : 0) + (person.race == .goblin ? 2 : 0)
            }) {
                people[index].role = .crafter
            }
            if let index = claim(in: capital.id, score: { person in
                (person.traits.contains(.diligent) ? 3 : 0) + (person.race == .human ? 1 : 0)
            }) {
                people[index].role = .steward
            }
            if let index = claim(in: capital.id, score: { person in
                person.traits.contains(.pious) ? 4 : 0
            }) {
                people[index].role = .priest
            }
        }

        if let index = people.indices.first(where: { idx in
            let person = people[idx]
            return person.role == .laborer && !person.isNoble && !person.isRuler
                && (person.race == .dwarf || person.race == .goblin || person.traits.contains(.smith))
        }) {
            // Prefer a non-capital seat when the capital already has a crafter.
            let home = people[index].homeSettlementID
            let capitalID = settlements.first(where: { $0.isCapital })?.id
            if home != capitalID {
                people[index].role = .crafter
            } else if let other = people.indices.first(where: { idx in
                let person = people[idx]
                return person.role == .laborer && person.homeSettlementID != capitalID
                    && (person.race == .dwarf || person.race == .goblin || person.traits.contains(.smith))
            }) {
                people[other].role = .crafter
            }
        }

        if let index = people.indices.first(where: { people[$0].role == .laborer && !people[$0].isRuler && !people[$0].isNoble }) {
            people[index].role = .scout
        }
    }

    private static func linkFamilies(people: inout [Person], rng: inout SeededRNG) {
        let homes = Set(people.map(\.homeSettlementID)).sorted()
        for home in homes {
            var adults = people.indices.filter {
                people[$0].homeSettlementID == home && people[$0].lifeStage != .youth
            }
            rng.shuffle(&adults)
            var cursor = 0
            while cursor + 1 < adults.count {
                let left = adults[cursor]
                let right = adults[cursor + 1]
                cursor += 2
                if people[left].spouseID != nil || people[right].spouseID != nil { continue }
                if people[left].kinIDs.contains(people[right].id) { continue }
                let attitude = Race.baselineAttitude(from: people[left].race, toward: people[right].race)
                let percent = people[left].race == people[right].race ? 50 : max(3, 16 + attitude / 2)
                if rng.chance(percent: percent) {
                    people[left].spouseID = people[right].id
                    people[right].spouseID = people[left].id
                }
            }

            let youths = people.indices.filter {
                people[$0].homeSettlementID == home && people[$0].lifeStage == .youth
            }
            for youth in youths {
                let race = people[youth].race
                let candidates = people.indices.filter { index in
                    let adult = people[index]
                    return adult.homeSettlementID == home
                        && adult.race == race
                        && adult.lifeStage != .youth
                        && adult.age > people[youth].age
                }
                guard !candidates.isEmpty else { continue }
                var parents: [Int] = []
                if let parent = candidates.first(where: { index in
                    guard let spouseID = people[index].spouseID else { return false }
                    guard let spouse = people.first(where: { $0.id == spouseID }) else { return false }
                    return spouse.race == race && spouse.homeSettlementID == home && spouse.age > people[youth].age
                }) {
                    parents.append(parent)
                    if let spouseID = people[parent].spouseID,
                       let spouseIndex = people.firstIndex(where: { $0.id == spouseID }),
                       people[spouseIndex].race == race,
                       people[spouseIndex].homeSettlementID == home {
                        parents.append(spouseIndex)
                    }
                } else if rng.chance(percent: 65) {
                    parents.append(candidates[rng.nextInt(candidates.count)])
                }
                for parent in parents {
                    addKin(people: &people, youth, parent)
                }
            }
        }

        let youths = people.indices.filter { people[$0].lifeStage == .youth }
        for left in youths {
            for right in youths where people[right].id > people[left].id {
                let sharedParent = people[left].kinIDs.contains { kinID in
                    guard people[right].kinIDs.contains(kinID) else { return false }
                    guard let kin = people.first(where: { $0.id == kinID }) else { return false }
                    return kin.lifeStage != .youth
                }
                if sharedParent {
                    addKin(people: &people, left, right)
                }
            }
        }
    }

    private static func addKin(people: inout [Person], _ left: Int, _ right: Int) {
        let leftID = people[left].id
        let rightID = people[right].id
        if leftID == rightID { return }
        if !people[left].kinIDs.contains(rightID) {
            people[left].kinIDs.append(rightID)
        }
        if !people[right].kinIDs.contains(leftID) {
            people[right].kinIDs.append(leftID)
        }
        people[left].kinIDs.sort()
        people[right].kinIDs.sort()
    }

    private static func seedRelations(people: inout [Person], rng: inout SeededRNG) {
        for source in people.indices {
            for target in people.indices where source != target {
                var opinion = Social.baselineOpinion(from: people[source], to: people[target])
                opinion += rng.int(in: -8...8)
                opinion = clampInt(opinion, -100, 100)
                let kind: Bond
                if people[source].spouseID == people[target].id {
                    kind = .spouse
                } else if people[source].kinIDs.contains(people[target].id) {
                    kind = .kin
                } else {
                    kind = Social.refreshedBond(current: .acquaintance, opinion: opinion)
                }
                people[source].relations[people[target].id] = Relation(opinion: opinion, kind: kind)
            }
        }
    }

    private static func seedNeeds(
        people: inout [Person],
        regions: [Region],
        settlements: [Settlement],
        rulingRace: Race,
        rng: inout SeededRNG
    ) {
        for index in people.indices {
            let food = 68 + rng.int(in: -5...5)
            var safety = 64 + rng.int(in: -5...5)
            if let settlement = settlements.first(where: { $0.id == people[index].homeSettlementID }),
               let region = regions.first(where: { $0.id == settlement.regionID }) {
                if region.terrain == .mountains { safety += 4 }
                if region.terrain == .marsh { safety -= 4 }
                if region.terrain == .forest && people[index].race == .elf { safety += 3 }
            }
            safety += people[index].race.safetyRecovery
            people[index].needs.food = clampInt(food, 0, 100)
            people[index].needs.safety = clampInt(safety, 0, 100)
            let ruler = people.first { $0.isRuler }
            let opinion = ruler.flatMap { ruler in
                people[index].id == ruler.id ? nil : people[index].relations[ruler.id]?.opinion
            }
            var loyalty = Social.loyaltyTarget(
                person: people[index],
                rulingRace: rulingRace,
                opinionOfRuler: opinion
            )
            loyalty += rng.int(in: -3...3)
            if people[index].isRuler {
                loyalty = max(loyalty, 84)
            }
            people[index].needs.loyalty = clampInt(loyalty, 0, 100)
        }
    }

    private static func coronation(
        people: [Person],
        settlements: [Settlement],
        rulingRace: Race,
        realmTitle: String
    ) -> String {
        let ruler = people.first { $0.isRuler }
        let title = ruler?.rankLabel ?? rulingRace.rulerTitle(sex: .female)
        let name = ruler?.name ?? "an unnamed heir"
        var sentence = "In the spring of year 1, \(title) \(name) claimed \(realmTitle). The crown is \(rulingRace.adjective)."
        var moods: [String] = []
        for race in Race.allCases where race != rulingRace {
            let members = people.filter { $0.race == race }.sorted { $0.id < $1.id }
            guard let sample = members.first else { continue }
            let home = settlements.first { $0.id == sample.homeSettlementID }?.name ?? "the marches"
            let attitude = Race.baselineAttitude(from: race, toward: rulingRace)
            let mood: String
            if attitude >= 10 {
                mood = "\(race.plural) in \(home) raised a cup to the new crown"
            } else if attitude >= 0 {
                mood = "\(race.plural) in \(home) kept their counsel and paid the first tax"
            } else if attitude >= -15 {
                mood = "\(race.plural) in \(home) bowed, but not low"
            } else {
                mood = "\(race.plural) in \(home) counted the silver and did not cheer"
            }
            moods.append(mood)
        }
        if !moods.isEmpty {
            sentence += " " + moods.joined(separator: ". ") + "."
        }
        return sentence
    }
}
