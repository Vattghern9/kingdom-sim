// swift-tools-version:5.9
import PackageDescription

let package = Package(
    name: "KingdomSim",
    platforms: [
        .iOS(.v16),
        .macOS(.v13),
    ],
    products: [
        .library(name: "KingdomSim", targets: ["KingdomSim"]),
        .executable(name: "kingdom", targets: ["KingdomCLI"]),
    ],
    targets: [
        .target(name: "KingdomSim"),
        .executableTarget(
            name: "KingdomCLI",
            dependencies: ["KingdomSim"]
        ),
        .testTarget(
            name: "KingdomSimTests",
            dependencies: ["KingdomSim"]
        ),
    ],
    swiftLanguageVersions: [.v5]
)
