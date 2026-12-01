import SwiftUI

@main
struct KingdomApp: App {
    @StateObject private var model = GameModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .preferredColorScheme(.dark)
        }
    }
}
