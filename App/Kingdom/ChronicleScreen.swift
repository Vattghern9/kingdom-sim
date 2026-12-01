import KingdomSim
import SwiftUI

struct ChronicleScreen: View {
    @EnvironmentObject private var model: GameModel

    var body: some View {
        Group {
            if model.simulation.chronicle.isEmpty {
                Text("The chronicle has not opened.")
                    .foregroundStyle(Theme.faded)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 10) {
                        Text("Newest first")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Theme.faded)
                            .padding(.horizontal, 4)
                        ForEach(Array(model.simulation.chronicle.reversed())) { entry in
                            VStack(alignment: .leading, spacing: 6) {
                                Text("\(entry.season.label), Year \(entry.year)")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(Theme.gold)
                                Text(entry.text)
                                    .font(.system(.body, design: .serif))
                                    .foregroundStyle(Theme.parchment)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Theme.panel, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }
                    }
                    .padding(16)
                }
            }
        }
        .background(Theme.ink)
    }
}
