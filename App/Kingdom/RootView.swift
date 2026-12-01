import KingdomSim
import SwiftUI

struct RootView: View {
    @EnvironmentObject private var model: GameModel
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @State private var tab: RealmTab = .map
    @State private var showingReign = false

    var body: some View {
        VStack(spacing: 0) {
            header
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 8)
            Picker("Realm", selection: $tab) {
                ForEach(RealmTab.allCases) { item in
                    Text(item.rawValue).tag(item)
                }
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, 16)
            .padding(.bottom, 8)

            Group {
                switch tab {
                case .map:
                    MapScreen()
                case .people:
                    PeopleScreen()
                case .chronicle:
                    ChronicleScreen()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            ControlsBar()
        }
        .background(Theme.ink.ignoresSafeArea())
        .tint(Theme.gold)
        .sheet(isPresented: $showingReign) {
            NewReignSheet()
                .environmentObject(model)
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline) {
                Text(model.simulation.realmName)
                    .font(.system(.title2, design: .serif).weight(.semibold))
                    .foregroundStyle(Theme.parchment)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 8)
                Button("New reign") {
                    showingReign = true
                }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.ink)
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(Theme.gold, in: Capsule())
            }
            Text(crownLine)
                .font(.subheadline)
                .foregroundStyle(Theme.gold)
                .lineLimit(verticalSizeClass == .compact ? 1 : 2)
            if verticalSizeClass != .compact {
                Text(statusLine)
                    .font(.caption)
                    .foregroundStyle(Theme.faded)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var crownLine: String {
        let sim = model.simulation
        let ruler = sim.ruler.map { "\($0.rankLabel) \($0.name)" } ?? "No ruler"
        return "\(sim.rulingRace.adjective.capitalized) crown · \(ruler)"
    }

    private var statusLine: String {
        let sim = model.simulation
        return "\(sim.season.label), Year \(sim.year)  ·  \(sim.people.count) souls  ·  food \(sim.total(.food))  ·  seed \(sim.seed)"
    }
}

struct ControlsBar: View {
    @EnvironmentObject private var model: GameModel

    var body: some View {
        HStack(spacing: 8) {
            Button {
                model.stepOnce()
            } label: {
                Label("Season", systemImage: "forward.frame.fill")
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.bordered)
            .tint(Theme.parchment)
            .accessibilityHint("Resolves a single season")

            Button {
                model.togglePlay()
            } label: {
                Label(model.paused ? "Play" : "Pause", systemImage: model.paused ? "play.fill" : "pause.fill")
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .tint(Theme.gold)
            .foregroundStyle(Theme.ink)

            Menu {
                ForEach(PlaySpeed.allCases) { speed in
                    Button {
                        model.setSpeed(speed)
                    } label: {
                        if speed == model.speed {
                            Label("\(speed.title) \(speed.label)", systemImage: "checkmark")
                        } else {
                            Text("\(speed.title) \(speed.label)")
                        }
                    }
                }
            } label: {
                Text(model.speed.label)
                    .font(.subheadline.weight(.semibold).monospacedDigit())
                    .frame(minWidth: 44)
            }
            .buttonStyle(.bordered)
            .tint(Theme.parchment)
            .accessibilityLabel("Speed \(model.speed.title)")
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(Theme.panel)
    }
}

struct NewReignSheet: View {
    @EnvironmentObject private var model: GameModel
    @Environment(\.dismiss) private var dismiss
    @State private var seedText = ""
    @State private var seedError: String?

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 16) {
                Text("The current reign is seed \(model.simulation.seed). A new seed draws a new ruling race, and the other peoples start as minorities under that crown.")
                    .font(.body)
                    .foregroundStyle(Theme.parchment)
                    .fixedSize(horizontal: false, vertical: true)

                TextField("Seed", text: $seedText)
                    .keyboardType(.numberPad)
                    .textFieldStyle(.roundedBorder)
                    .font(.body.monospacedDigit())
                    .accessibilityLabel("Seed number")

                if let seedError {
                    Text(seedError)
                        .font(.footnote)
                        .foregroundStyle(Theme.bad)
                }

                Button("Reign this seed") {
                    applySeed()
                }
                .buttonStyle(.borderedProminent)
                .tint(Theme.gold)
                .foregroundStyle(Theme.ink)

                Button("Random kingdom") {
                    model.newReign(seed: UInt64.random(in: 1...999_999_999))
                    dismiss()
                }
                .buttonStyle(.bordered)
                .tint(Theme.parchment)

                Spacer()
            }
            .padding(20)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Theme.ink.ignoresSafeArea())
            .navigationTitle("New reign")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func applySeed() {
        let trimmed = seedText.trimmingCharacters(in: .whitespaces)
        guard let value = UInt64(trimmed) else {
            seedError = "Enter a whole number, or choose a random kingdom."
            return
        }
        seedError = nil
        model.newReign(seed: value)
        dismiss()
    }
}

struct RootView_Previews: PreviewProvider {
    static var previews: some View {
        RootView()
            .environmentObject(GameModel(seed: 42))
            .preferredColorScheme(.dark)
    }
}
