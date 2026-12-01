enum Social {
    static func traitDelta(from: Person, toward: Person) -> Int {
        var delta = 0
        if from.traits.contains(.gregarious) { delta += 6 }
        if from.traits.contains(.gruff) { delta -= 4 }
        if from.traits.contains(.generous) && toward.traits.contains(.generous) { delta += 8 }
        if from.traits.contains(.generous) && toward.traits.contains(.greedy) { delta -= 10 }
        if from.traits.contains(.greedy) && toward.traits.contains(.greedy) { delta -= 6 }
        if from.traits.contains(.pious) && toward.traits.contains(.pious) { delta += 8 }
        if from.traits.contains(.pious) && toward.traits.contains(.scheming) { delta -= 8 }
        if from.traits.contains(.patient) && toward.traits.contains(.hotheaded) { delta -= 6 }
        if from.traits.contains(.hotheaded) && toward.traits.contains(.hotheaded) { delta -= 4 }
        if from.traits.contains(.brave) && toward.traits.contains(.craven) { delta -= 6 }
        if from.traits.contains(.scheming) { delta -= 3 }
        if from.traits.contains(.gruff) && toward.traits.contains(.gregarious) { delta -= 4 }
        return delta
    }

    /// Opinion before the personal random nudge. Drift pulls back toward this.
    static func baselineOpinion(from: Person, to: Person) -> Int {
        var opinion = Race.baselineAttitude(from: from.race, toward: to.race)
        if from.homeSettlementID == to.homeSettlementID {
            opinion += 10
        }
        opinion += traitDelta(from: from, toward: to)
        if from.spouseID == to.id {
            opinion += 36
        }
        if from.kinIDs.contains(to.id) {
            opinion += 30
        }
        return opinion
    }

    static func refreshedBond(current: Bond, opinion: Int) -> Bond {
        switch current {
        case .spouse, .kin:
            return current
        default:
            if opinion >= 60 { return .friend }
            if opinion <= -40 { return .rival }
            if opinion <= -15 { return .uneasy }
            return .acquaintance
        }
    }

    static func loyaltyTarget(person: Person, rulingRace: Race, opinionOfRuler: Int?) -> Int {
        var target = 50
        target += Race.baselineAttitude(from: person.race, toward: rulingRace) / 2
        if person.isRuler {
            target += 34
        } else if person.isNoble {
            target += 12
        }
        if person.role == .priest || person.traits.contains(.pious) {
            target += 4
        }
        target += (person.needs.food - 55) / 5
        target += (person.needs.safety - 55) / 5
        if let opinionOfRuler, !person.isRuler {
            target += opinionOfRuler / 8
        }
        if person.traits.contains(.scheming) { target -= 4 }
        if person.traits.contains(.diligent) { target += 2 }
        return clampInt(target, 0, 100)
    }

    static func traitProduction(_ person: Person, _ good: Good) -> Int {
        var bonus = 0
        if person.traits.contains(.diligent) { bonus += 8 }
        if person.traits.contains(.slothful) { bonus -= 8 }
        if person.traits.contains(.greenThumb) && (good == .food || good == .herbs) { bonus += 12 }
        if person.traits.contains(.smith) && (good == .tools || good == .ore || good == .stone) { bonus += 12 }
        if person.traits.contains(.hunter) && good == .food { bonus += 10 }
        return bonus
    }
}
