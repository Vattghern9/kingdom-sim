import KingdomSim
import SwiftUI

enum Theme {
    static let ink = Color(red: 0.09, green: 0.075, blue: 0.055)
    static let panel = Color(red: 0.16, green: 0.13, blue: 0.10)
    static let panelRaised = Color(red: 0.23, green: 0.18, blue: 0.13)
    static let parchment = Color(red: 0.95, green: 0.90, blue: 0.78)
    static let faded = Color(red: 0.73, green: 0.66, blue: 0.52)
    static let gold = Color(red: 0.84, green: 0.66, blue: 0.34)
    static let good = Color(red: 0.49, green: 0.64, blue: 0.38)
    static let warn = Color(red: 0.80, green: 0.56, blue: 0.28)
    static let bad = Color(red: 0.76, green: 0.36, blue: 0.28)

    static func terrain(_ terrain: Terrain) -> Color {
        switch terrain {
        case .plains: return Color(red: 0.78, green: 0.66, blue: 0.36)
        case .forest: return Color(red: 0.20, green: 0.42, blue: 0.26)
        case .hills: return Color(red: 0.55, green: 0.45, blue: 0.30)
        case .mountains: return Color(red: 0.45, green: 0.48, blue: 0.54)
        case .marsh: return Color(red: 0.28, green: 0.42, blue: 0.36)
        case .coast: return Color(red: 0.22, green: 0.46, blue: 0.58)
        }
    }

    static func race(_ race: Race) -> Color {
        switch race {
        case .human: return Color(red: 0.78, green: 0.64, blue: 0.45)
        case .elf: return Color(red: 0.48, green: 0.74, blue: 0.62)
        case .dwarf: return Color(red: 0.78, green: 0.48, blue: 0.30)
        case .orc: return Color(red: 0.45, green: 0.58, blue: 0.32)
        case .halfling: return Color(red: 0.88, green: 0.70, blue: 0.36)
        case .goblin: return Color(red: 0.58, green: 0.70, blue: 0.30)
        }
    }

    static func banner(_ settlementID: Int) -> Color {
        let palette: [Color] = [
            Color(red: 0.84, green: 0.66, blue: 0.34),
            Color(red: 0.45, green: 0.64, blue: 0.78),
            Color(red: 0.74, green: 0.40, blue: 0.38),
            Color(red: 0.55, green: 0.70, blue: 0.46),
            Color(red: 0.64, green: 0.50, blue: 0.76),
            Color(red: 0.86, green: 0.55, blue: 0.38),
            Color(red: 0.76, green: 0.74, blue: 0.66),
        ]
        let index = max(0, settlementID - 1) % palette.count
        return palette[index]
    }

    static func need(_ value: Int) -> Color {
        if value < 35 { return bad }
        if value < 60 { return warn }
        return good
    }

    static func opinion(_ value: Int) -> Color {
        if value >= 40 { return good }
        if value <= -15 { return bad }
        return faded
    }
}

struct NeedBar: View {
    let title: String
    let value: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                Spacer()
                Text("\(value)")
                    .monospacedDigit()
            }
            .font(.caption)
            .foregroundStyle(Theme.faded)
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.white.opacity(0.08))
                    Capsule()
                        .fill(Theme.need(value))
                        .frame(width: max(0, geo.size.width * CGFloat(value) / 100))
                }
            }
            .frame(height: 8)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("\(title) \(value) of 100")
        }
    }
}

struct RaceCapsule: View {
    let race: Race

    var body: some View {
        Text(race.singular)
            .font(.caption.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .padding(.horizontal, 8)
            .padding(.vertical, 3)
            .background(Theme.race(race), in: Capsule())
    }
}

struct Panel<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.panel, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}
