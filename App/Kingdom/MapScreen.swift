import KingdomSim
import SwiftUI

struct MapScreen: View {
    @EnvironmentObject private var model: GameModel
    @State private var regionSheet: RegionSelection?

    var body: some View {
        VStack(spacing: 8) {
            map
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            settlementStrip
            legend
        }
        .padding(.bottom, 6)
        .sheet(item: $regionSheet) { selection in
            NavigationStack {
                RegionDetailView(regionID: selection.id)
                    .navigationDestination(for: Int.self) { personID in
                        PersonDetailView(personID: personID)
                    }
            }
            .presentationDetents([.medium, .large])
            .presentationDragIndicator(.visible)
        }
    }

    private var map: some View {
        GeometryReader { geo in
            let layout = HexLayout.fit(
                in: geo.size,
                columns: MapMetrics.width,
                rows: MapMetrics.height
            )
            Canvas { context, _ in
                for region in model.simulation.regions {
                    let center = layout.center(q: region.q, r: region.r)
                    let path = pointyHex(center: center, radius: layout.radius * 0.96)
                    context.fill(path, with: .color(Theme.terrain(region.terrain)))
                    let selected = region.id == model.selectedRegionID
                    let banner = Theme.banner(region.settlementID)
                    context.stroke(
                        path,
                        with: .color(selected ? Theme.parchment : banner),
                        lineWidth: selected ? 3 : 1.6
                    )
                    if let town = model.simulation.settlements.first(where: { $0.regionID == region.id }) {
                        let dot = Path(ellipseIn: CGRect(x: center.x - 5, y: center.y - 8, width: 10, height: 10))
                        context.fill(dot, with: .color(banner))
                        if layout.radius >= 16 {
                            let short = shortName(town.name)
                            context.draw(
                                Text(short)
                                    .font(.system(size: min(11, layout.radius * 0.42), weight: .semibold, design: .serif))
                                    .foregroundColor(Theme.parchment),
                                at: CGPoint(x: center.x, y: center.y + layout.radius * 0.38)
                            )
                        }
                    }
                }
            }
            .gesture(
                DragGesture(minimumDistance: 0).onEnded { value in
                    guard let id = layout.regionID(at: value.location, regions: model.simulation.regions) else {
                        return
                    }
                    model.selectRegion(id)
                    regionSheet = RegionSelection(id: id)
                }
            )
            .accessibilityElement()
            .accessibilityLabel("Map of \(model.simulation.realmName)")
            .accessibilityValue(mapValue)
            .accessibilityHint("Swipe up or down to move between settlements. Double tap to open the selected holding.")
            .accessibilityAdjustableAction { direction in
                switch direction {
                case .increment:
                    model.cycleSettlement(forward: true)
                case .decrement:
                    model.cycleSettlement(forward: false)
                @unknown default:
                    break
                }
            }
            .accessibilityAction {
                if let id = model.selectedRegionID ?? model.simulation.settlements.first?.regionID {
                    model.selectRegion(id)
                    regionSheet = RegionSelection(id: id)
                }
            }
        }
    }

    private var mapValue: String {
        guard let id = model.selectedRegionID,
              let region = model.simulation.regions.first(where: { $0.id == id }),
              let settlement = model.simulation.settlement(region.settlementID) else {
            return "Nothing selected"
        }
        return "\(region.terrain.label), held by \(settlement.name)"
    }

    private var settlementStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(model.simulation.settlements) { settlement in
                    let selected = model.selectedRegionID == settlement.regionID
                    Button {
                        model.selectRegion(settlement.regionID)
                        regionSheet = RegionSelection(id: settlement.regionID)
                    } label: {
                        HStack(spacing: 6) {
                            Circle()
                                .fill(Theme.banner(settlement.id))
                                .frame(width: 8, height: 8)
                            Text(settlement.name)
                                .font(.caption.weight(.semibold))
                            if settlement.hungry {
                                Text("hungry")
                                    .font(.caption2.weight(.bold))
                                    .foregroundStyle(Theme.bad)
                            }
                        }
                        .foregroundStyle(selected ? Theme.ink : Theme.parchment)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(selected ? Theme.gold : Theme.panel, in: Capsule())
                    }
                    .accessibilityLabel("\(settlement.name)\(settlement.isCapital ? ", capital" : "")")
                }
            }
            .padding(.horizontal, 16)
        }
    }

    private var legend: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(Terrain.allCases) { terrain in
                    HStack(spacing: 4) {
                        RoundedRectangle(cornerRadius: 2)
                            .fill(Theme.terrain(terrain))
                            .frame(width: 12, height: 12)
                            .overlay(
                                RoundedRectangle(cornerRadius: 2)
                                    .stroke(Theme.gold.opacity(0.8), lineWidth: 1)
                            )
                        Text(terrain.label)
                            .font(.caption2)
                            .foregroundStyle(Theme.faded)
                    }
                }
                Text("Edge marks the holder")
                    .font(.caption2)
                    .foregroundStyle(Theme.faded)
            }
            .padding(.horizontal, 16)
        }
    }

    private func shortName(_ name: String) -> String {
        let first = name.split(separator: " ").first.map(String.init) ?? name
        if first.count <= 8 { return first }
        return String(first.prefix(7))
    }
}

struct RegionSelection: Identifiable, Equatable {
    let id: Int
}

struct HexLayout {
    let radius: CGFloat
    let origin: CGPoint

    static func fit(in size: CGSize, columns: Int, rows: Int) -> HexLayout {
        let pad: CGFloat = 8
        let availableWidth = max(1, size.width - pad * 2)
        let availableHeight = max(1, size.height - pad * 2)
        let widthRadius = availableWidth / (CGFloat(columns) * 1.7320508 + 0.8660254)
        let heightRadius = availableHeight / (2 + 1.5 * CGFloat(max(0, rows - 1)))
        let radius = max(8, min(widthRadius, heightRadius))
        let hexWidth = 1.7320508 * radius
        let totalWidth = hexWidth * CGFloat(columns) + hexWidth * 0.5
        let totalHeight = radius * 2 + 1.5 * radius * CGFloat(max(0, rows - 1))
        let origin = CGPoint(
            x: (size.width - totalWidth) / 2 + hexWidth / 2,
            y: (size.height - totalHeight) / 2 + radius
        )
        return HexLayout(radius: radius, origin: origin)
    }

    func center(q: Int, r: Int) -> CGPoint {
        let hexWidth = 1.7320508 * radius
        let shift: CGFloat = (r & 1) == 1 ? hexWidth / 2 : 0
        return CGPoint(
            x: origin.x + CGFloat(q) * hexWidth + shift,
            y: origin.y + CGFloat(r) * radius * 1.5
        )
    }

    func regionID(at point: CGPoint, regions: [Region]) -> Int? {
        var best: (id: Int, distance: CGFloat)?
        let limit = radius * 0.98
        for region in regions {
            let hexCenter = center(q: region.q, r: region.r)
            let dx = point.x - hexCenter.x
            let dy = point.y - hexCenter.y
            let distance = (dx * dx + dy * dy).squareRoot()
            if distance <= limit, best == nil || distance < best!.distance {
                best = (region.id, distance)
            }
        }
        return best?.id
    }
}

func pointyHex(center: CGPoint, radius: CGFloat) -> Path {
    var path = Path()
    for index in 0..<6 {
        let angle = (CGFloat(index) * 60 - 90) * .pi / 180
        let point = CGPoint(
            x: center.x + radius * cos(angle),
            y: center.y + radius * sin(angle)
        )
        if index == 0 {
            path.move(to: point)
        } else {
            path.addLine(to: point)
        }
    }
    path.closeSubpath()
    return path
}

struct RegionDetailView: View {
    @EnvironmentObject private var model: GameModel
    let regionID: Int

    var body: some View {
        Group {
            if let region = model.simulation.regions.first(where: { $0.id == regionID }),
               let settlement = model.simulation.settlement(region.settlementID) {
                detail(region: region, settlement: settlement)
            } else {
                Text("This region is not on the map.")
                    .foregroundStyle(Theme.faded)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Theme.ink)
            }
        }
    }

    private func detail(region: Region, settlement: Settlement) -> some View {
        let residents = model.simulation.residents(of: settlement.id)
        let lands = model.simulation.territory(of: settlement.id)
        let appetite = residents.reduce(0) { $0 + $1.race.appetite }
        let isSeat = settlement.regionID == region.id
        return ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(isSeat ? settlement.name : region.terrain.label)
                        .font(.system(.title2, design: .serif))
                        .foregroundStyle(Theme.parchment)
                    Text(isSeat
                         ? "Seat of the holding\(settlement.isCapital ? " · capital" : "")"
                         : "\(region.terrain.label) worked from \(settlement.name)")
                        .font(.subheadline)
                        .foregroundStyle(Theme.gold)
                    if settlement.hungry {
                        Text("The granary is short.")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.bad)
                    }
                }

                Panel {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("Land")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Theme.faded)
                        Text("\(region.terrain.label) · \(region.terrain.yieldSummary)")
                            .font(.subheadline)
                            .foregroundStyle(Theme.parchment)
                        Text("\(lands.count) regions held")
                            .font(.caption)
                            .foregroundStyle(Theme.faded)
                    }
                }

                Panel {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Stores")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Theme.faded)
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], alignment: .leading, spacing: 8) {
                            ForEach(Good.allCases) { good in
                                let amount = settlement.stockpile.amount(good)
                                let low = good == .food && amount < appetite
                                HStack {
                                    Text(good.label)
                                        .foregroundStyle(Theme.faded)
                                    Spacer()
                                    Text("\(amount)")
                                        .monospacedDigit()
                                        .foregroundStyle(low ? Theme.bad : Theme.parchment)
                                }
                                .font(.subheadline)
                            }
                        }
                        Text("Mouths here eat \(appetite) food a season.")
                            .font(.caption)
                            .foregroundStyle(Theme.faded)
                    }
                }

                VStack(alignment: .leading, spacing: 8) {
                    Text("Residents")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Theme.faded)
                    if residents.isEmpty {
                        Text("Nobody keeps a house on this holding.")
                            .foregroundStyle(Theme.faded)
                    } else {
                        ForEach(residents) { person in
                            NavigationLink(value: person.id) {
                                PersonRow(person: person, settlementName: settlement.name)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
            .padding(16)
        }
        .background(Theme.ink)
        .navigationTitle(settlement.name)
        .navigationBarTitleDisplayMode(.inline)
    }
}
