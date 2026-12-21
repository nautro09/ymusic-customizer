// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "YMusicCustomizer",
    platforms: [.iOS(.v16)],
    products: [.library(name: "YMusicCustomizer", targets: ["YMusicCustomizer"])],
    targets: [.target(name: "YMusicCustomizer", resources: [.process("Resources")])]
)
