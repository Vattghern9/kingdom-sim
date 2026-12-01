# Kingdom

A step-based fantasy kingdom. You watch a small realm live season by season: a hex map of holdings, a cast of named people, stockpiles, and a chronicle of raids, feuds, weddings, and racial tension.

Each new game draws a **ruling race** from the seed. That race wears the crown and fills the nobility. Humans, elves, dwarves, orcs, halflings, and goblins are all in the realm; the others begin as minorities, and how they feel about the rulers colors loyalty, marriages, and events.

The simulation is a pure Swift package. It does not import UIKit or SwiftUI, and the same seed replays the same reign on Linux, Windows, and macOS. The iPhone app is a thin SwiftUI shell on top of that package.

## Layout

```
Package.swift                 Simulation library, CLI, and tests
Sources/KingdomSim/           Map, people, economy, events, chronicle
Sources/KingdomCLI/           `kingdom` command
Tests/KingdomSimTests/        Determinism, economy, races, events
App/Kingdom/                  SwiftUI iPhone app (iOS 16+)
App/Info.plist
project.yml                   XcodeGen project
web/                          Telegram Mini App (Vite + TypeScript)
.github/workflows/ci.yml      Linux tests and unsigned iOS build
.github/workflows/pages.yml   Web tests, build, and GitHub Pages
```

## Telegram Mini App

`web/` is the same reign in a phone-sized page for Telegram and a normal browser. The simulation is a TypeScript port of `Sources/KingdomSim`: the same seed, including `42`, replays the same events. The screen and the chronicle are in Russian. Fantasy names stay in their original spelling, so the wording no longer matches the Swift sample.

```bash
cd web
npm ci
npm test
npm run dev
```

The dev server is only for a browser. Inside Telegram, open the GitHub Pages URL as a Mini App. The page calls `Telegram.WebApp.ready()` and `expand()`, follows `themeParams`, and uses the Back button and haptics when they exist. Closing the page keeps the reign in `localStorage`, and in Telegram Cloud Storage when that API is present.

The site is published from `main` by `.github/workflows/pages.yml` with `base: /kingdom-sim/`. The public address is `https://<owner>.github.io/kingdom-sim/`. GitHub Pages has to be set to **GitHub Actions** as the source. A private repository can publish Pages only on a plan that includes it.

A season is one step. The realm starts in Spring, Year 1. Needs are food, safety, and loyalty. Settlements keep food, wood, stone, ore, tools, and herbs. People remember one another with an opinion and a bond (kin, spouse, friend, rival).

Race changes the story in three places:

- Production, appetite, and how fast loyalty moves. Elves eat lightly and draw wood and herbs. Dwarves eat more and work stone, ore, and tools. Halflings grow food and stay frightened after a raid. Orcs hunt and recover their nerve. Goblins are cheap to feed and good with tools.
- Preferred terrain, which biases where people are settled.
- A fixed attitude toward every other race. That attitude is part of every new relationship and part of loyalty toward the crown.

## Run the simulation

Install Swift 5.9 or newer. Then, from this directory:

```bash
swift test
swift run kingdom --steps 50 --seed 42
```

`--seed` is an unsigned integer. The ruling race is the first draw from that seed, so `42` is always the elven crown of Sylvarael. `--steps` is how many seasons to resolve (default 50).

The same commands work on Linux and Windows with a [Swift toolchain](https://www.swift.org/install/), and on a Mac. You do not need Xcode to run the package.

## iPhone app

The app is SwiftUI for iOS 16 or later, iPhone only. It shows:

- a map of colored hexes (fill is terrain, edge is who holds it); tap a hex or a holding chip for stores and residents
- a people list with race filters, and a person screen with need bars and relationships
- the chronicle, newest first
- pause, play, a one-season step, and a speed toggle (1×, 2×, 4×)
- **New reign**, which rolls a random ruling race or replays a seed you type

On a Mac, generate the project and open it:

```bash
brew install xcodegen
xcodegen generate
open Kingdom.xcodeproj
```

The checked-in settings build without a development team. A simulator run from Xcode may still want you to pick a team; the GitHub Action below does not.

## Build an unsigned IPA on GitHub Actions

This repo does not have to be on GitHub yet. When you create the repository and push, the workflow in `.github/workflows/ci.yml` runs on every push.

1. Push the branch to GitHub.
2. Open the **Actions** tab. Two jobs run:
   - **Swift package tests (Linux)** runs `swift test` and a 50-season CLI smoke run.
   - **Unsigned iOS device build** uses a macOS runner, installs XcodeGen, generates `Kingdom.xcodeproj`, and builds the app for a physical iPhone with code signing turned off.
3. When the iOS job is green, download the **Kingdom-unsigned-ipa** artifact. Inside it is `Kingdom-unsigned.ipa`.

The IPA is a zip whose only top-level folder is `Payload/Kingdom.app`. It is not signed. Sideloadly signs it with your Apple ID on Windows.

The device build sets `CODE_SIGNING_ALLOWED=NO`. It is not an App Store build and it will not install if you AirDrop the IPA to the phone by itself.

## Install on an iPhone from Windows

You need a Windows PC, a USB cable, and a free Apple ID. Sideloadly is the installer: [https://sideloadly.io/](https://sideloadly.io/).

1. Download and unzip the workflow artifact so you have `Kingdom-unsigned.ipa`.
2. Install Sideloadly. Install the Apple driver it offers if Windows does not see the phone.
3. On the iPhone, if you are on iOS 16 or later, turn on **Settings → Privacy & Security → Developer Mode** and reboot when asked.
4. Connect the iPhone, tap Trust, and unlock it.
5. Drag `Kingdom-unsigned.ipa` into Sideloadly. Sign in with the Apple ID when asked. Start the install.
6. On the phone, open **Settings → General → VPN & Device Management**, trust the developer certificate named for that Apple ID, and open Kingdom.

A free Apple ID sideload expires after about 7 days. Run Sideloadly again with the same IPA to refresh it. You can keep only a few sideloaded apps on a free account. The phone must be able to reach Apple once during the install so the free profile can be registered.

## Sample reign

`swift run kingdom --steps 50 --seed 42` opens an elven crown and, among other things, records this:

```
The Sylvan Crown of Sylvarael
Ruling race: Elves
Lord Warden Sylas Frostsong
Seed: 42
Souls: 26

Spring, Year 1: In the spring of year 1, Lord Warden Sylas Frostsong claimed the Sylvan Crown of Sylvarael. The crown is elven. Humans in Goldmead bowed, but not low. Dwarves in Anvilrest bowed, but not low. Orcs in Redcairn counted the silver and did not cheer. Halflings in Goldmead raised a cup to the new crown. Goblins in Redcairn counted the silver and did not cheer.
Summer, Year 1: Yselle Dewlight of Fernwake called Nika Mudcap of Anvilrest a knife-eared pest. The two are at feud.
Winter, Year 1: The dwarf Baldrik Ironvein cut Nika Mudcap's name into the grudge-book at Anvilrest. The picks rang harder, and the hall went quiet when Nika Mudcap passed.
Winter, Year 3: The goblin Nika Mudcap was caught lightening the granary at Anvilrest. 8 food and 1 tool were gone anyway. Baldrik Ironvein will remember the hands that took it.
Spring, Year 4: The orc Hesk Blacktusk beat the war-drum at Redcairn. Orc spears made the palisade feel taller, and every other race a little smaller. The muster ate 8 food.
Autumn, Year 5: The halfling Tam Puddlebrook laid out tables at Goldmead until even the elven toast was sincere. The cellars noticed.
Winter, Year 5: Fever walked through Fernwake. Ithrel Amberleaf and Thalos Moonwell sickened. Smoke of 4 herbs cut the worst of it. Elves sealed the grove paths and suffered less.
Spring, Year 13: Nessa Stonehand and Nika Mudcap were wed at Anvilrest. A dwarf and a goblin shared the cup, and not every bench cheered.
```

After 50 seasons the realm is in Autumn, Year 13. Elves hold the capital at Fernwake. Redcairn, an orc and goblin march, is the lean holding. Anvilrest is where the tools are, and where that grudge turned into a wedding.
