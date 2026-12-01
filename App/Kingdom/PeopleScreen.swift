import KingdomSim
import SwiftUI

struct PeopleScreen: View {
    @EnvironmentObject private var model: GameModel
    @State private var raceFilter: Race?

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                raceFilters
                if filtered.isEmpty {
                    Text("No one of that people is recorded.")
                        .foregroundStyle(Theme.faded)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    List(filtered) { person in
                        NavigationLink(value: person.id) {
                            PersonRow(
                                person: person,
                                settlementName: model.simulation.settlement(person.homeSettlementID)?.name ?? "Unknown"
                            )
                        }
                        .listRowBackground(Theme.panel)
                        .listRowSeparatorTint(Theme.ink)
                    }
                    .listStyle(.plain)
                    .scrollContentBackground(.hidden)
                }
            }
            .background(Theme.ink)
            .navigationTitle("People")
            .navigationBarTitleDisplayMode(.inline)
            .navigationDestination(for: Int.self) { personID in
                PersonDetailView(personID: personID)
            }
        }
    }

    private var filtered: [Person] {
        let people = model.simulation.people.sorted { lhs, rhs in
            if lhs.isRuler != rhs.isRuler { return lhs.isRuler }
            if lhs.isNoble != rhs.isNoble { return lhs.isNoble }
            if lhs.name != rhs.name { return lhs.name < rhs.name }
            return lhs.id < rhs.id
        }
        guard let raceFilter else { return people }
        return people.filter { $0.race == raceFilter }
    }

    private var raceFilters: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                filterChip(title: "All \(model.simulation.people.count)", selected: raceFilter == nil) {
                    raceFilter = nil
                }
                ForEach(Race.allCases) { race in
                    let count = model.simulation.population(of: race)
                    filterChip(title: "\(race.plural) \(count)", selected: raceFilter == race) {
                        raceFilter = race
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
        }
    }

    private func filterChip(title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.caption.weight(.semibold))
                .foregroundStyle(selected ? Theme.ink : Theme.parchment)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(selected ? Theme.gold : Theme.panel, in: Capsule())
        }
    }
}

struct PersonRow: View {
    let person: Person
    let settlementName: String

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(person.name)
                    .font(.body.weight(.semibold))
                    .foregroundStyle(Theme.parchment)
                    .lineLimit(1)
                HStack(spacing: 6) {
                    RaceCapsule(race: person.race)
                    Text(person.rankLabel)
                        .font(.caption)
                        .foregroundStyle(Theme.gold)
                    Text(settlementName)
                        .font(.caption)
                        .foregroundStyle(Theme.faded)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 2) {
                miniNeed("Food", person.needs.food)
                miniNeed("Safety", person.needs.safety)
                miniNeed("Loyalty", person.needs.loyalty)
            }
            .frame(width: 74)
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }

    private func miniNeed(_ title: String, _ value: Int) -> some View {
        HStack(spacing: 4) {
            Text(title.prefix(1))
                .font(.caption2)
                .foregroundStyle(Theme.faded)
                .frame(width: 10, alignment: .leading)
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.white.opacity(0.08))
                    Capsule()
                        .fill(Theme.need(value))
                        .frame(width: max(0, geo.size.width * CGFloat(value) / 100))
                }
            }
            .frame(height: 5)
        }
    }
}

struct PersonDetailView: View {
    @EnvironmentObject private var model: GameModel
    let personID: Int

    var body: some View {
        Group {
            if let person = model.simulation.person(personID) {
                content(person)
            } else {
                Text("No record of this person remains.")
                    .foregroundStyle(Theme.faded)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Theme.ink)
            }
        }
    }

    private func content(_ person: Person) -> some View {
        let home = model.simulation.settlement(person.homeSettlementID)?.name ?? "an unknown holding"
        return ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 6) {
                    Text(person.name)
                        .font(.system(.title2, design: .serif))
                        .foregroundStyle(Theme.parchment)
                    HStack(spacing: 8) {
                        RaceCapsule(race: person.race)
                        Text(person.rankLabel)
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.gold)
                    }
                    Text("\(person.ageLine) · \(home)")
                        .font(.subheadline)
                        .foregroundStyle(Theme.faded)
                    Text(person.race.blurb)
                        .font(.footnote)
                        .foregroundStyle(Theme.parchment.opacity(0.9))
                        .fixedSize(horizontal: false, vertical: true)
                    Text("\(person.race.preferenceText). Eats \(person.race.appetite) food each season.")
                        .font(.caption)
                        .foregroundStyle(Theme.faded)
                }

                if !person.traits.isEmpty {
                    HStack(spacing: 6) {
                        ForEach(person.traits) { trait in
                            Text(trait.label)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(Theme.parchment)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(Theme.panelRaised, in: Capsule())
                        }
                    }
                }

                Panel {
                    VStack(spacing: 10) {
                        NeedBar(title: "Food", value: person.needs.food)
                        NeedBar(title: "Safety", value: person.needs.safety)
                        NeedBar(title: "Loyalty", value: person.needs.loyalty)
                    }
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text("Relationships")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Theme.faded)
                    if person.relations.isEmpty {
                        Text("No bonds are recorded.")
                            .foregroundStyle(Theme.faded)
                    } else {
                        ForEach(person.relationshipsSorted()) { item in
                            if let other = model.simulation.person(item.id) {
                                HStack(alignment: .firstTextBaseline) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(other.name)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(Theme.parchment)
                                        HStack(spacing: 6) {
                                            Text(other.race.singular)
                                                .foregroundStyle(Theme.race(other.race))
                                            Text(item.relation.kind.label)
                                                .foregroundStyle(Theme.faded)
                                        }
                                        .font(.caption)
                                    }
                                    Spacer()
                                    Text(signed(item.relation.opinion))
                                        .font(.subheadline.monospacedDigit().weight(.semibold))
                                        .foregroundStyle(Theme.opinion(item.relation.opinion))
                                }
                                .padding(.vertical, 4)
                            }
                        }
                    }
                }
            }
            .padding(16)
        }
        .background(Theme.ink)
        .navigationTitle(person.rankLabel)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func signed(_ value: Int) -> String {
        value > 0 ? "+\(value)" : "\(value)"
    }
}
