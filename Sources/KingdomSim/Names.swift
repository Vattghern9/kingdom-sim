enum NameBook {
    static func fullName(race: Race, sex: Sex, rng: inout SeededRNG, used: inout Set<String>) -> String {
        let givenPool = sex == .male ? maleNames(race) : femaleNames(race)
        let given = rng.pick(givenPool)
        let house = rng.pick(houses(race))
        let base = "\(given) \(house)"
        if used.insert(base).inserted {
            return base
        }
        let younger = "\(base) the Younger"
        if used.insert(younger).inserted {
            return younger
        }
        var number = 2
        while true {
            let numbered = "\(base) \(number)"
            if used.insert(numbered).inserted {
                return numbered
            }
            number += 1
        }
    }

    static func settlementName(terrain: Terrain, rng: inout SeededRNG, used: inout Set<String>) -> String {
        var pool = settlementNames(terrain)
        rng.shuffle(&pool)
        for name in pool where used.insert(name).inserted {
            return name
        }
        let base = pool[0]
        var number = 2
        while true {
            let numbered = "\(base) \(number)"
            if used.insert(numbered).inserted {
                return numbered
            }
            number += 1
        }
    }

    private static func maleNames(_ race: Race) -> [String] {
        switch race {
        case .human:
            return ["Aldric", "Bram", "Cedric", "Dunstan", "Edric", "Florian", "Godwin", "Halward", "Ivo", "Jory", "Leof", "Merek", "Osric", "Pellin", "Rowan", "Soren", "Tovin", "Wulfric"]
        case .elf:
            return ["Aelion", "Caelith", "Elandor", "Faelar", "Ithrien", "Lethariel", "Mirthal", "Naerion", "Sylas", "Thalos", "Vaelor", "Zerath"]
        case .dwarf:
            return ["Bromli", "Kazrin", "Morgran", "Orsik", "Darrak", "Helvor", "Kragin", "Tordek", "Baldrik", "Einar", "Farin", "Gromli"]
        case .orc:
            return ["Grash", "Mogka", "Ruk", "Urgash", "Drog", "Karg", "Thok", "Vorlag", "Brakka", "Zorag", "Hesk", "Groma"]
        case .halfling:
            return ["Milo", "Tobin", "Wilbur", "Benny", "Calder", "Dodkin", "Ernie", "Nib", "Odo", "Quinby", "Roscoe", "Tam"]
        case .goblin:
            return ["Snix", "Grib", "Nackle", "Zib", "Krik", "Piv", "Yazz", "Rix", "Tack", "Vex", "Jikk", "Mog"]
        }
    }

    private static func femaleNames(_ race: Race) -> [String] {
        switch race {
        case .human:
            return ["Alys", "Brenna", "Catrin", "Elspeth", "Freya", "Isolde", "Jocelyn", "Maeve", "Nesta", "Odette", "Petra", "Rosamund", "Sybil", "Tilda", "Winifred", "Anwen"]
        case .elf:
            return ["Aeris", "Elowen", "Liriel", "Miriel", "Naivara", "Sylvara", "Thessara", "Vaelith", "Yselle", "Calariel", "Seralyn", "Ithrel"]
        case .dwarf:
            return ["Bruni", "Dagna", "Helga", "Karga", "Lifa", "Morra", "Thrina", "Verna", "Yurga", "Astrid", "Nessa", "Runa"]
        case .orc:
            return ["Dregha", "Sharna", "Ugra", "Vraka", "Lazga", "Roga", "Thokka", "Vurma", "Hekka", "Brugni"]
        case .halfling:
            return ["Daisy", "Nell", "Posy", "Lila", "Biri", "Cora", "Willa", "Tansy", "Marigold", "Fern", "Pansy", "Clover"]
        case .goblin:
            return ["Nika", "Snikka", "Grippa", "Mottle", "Kree", "Pixa", "Zarla", "Yib", "Spack", "Trikki"]
        }
    }

    private static func houses(_ race: Race) -> [String] {
        switch race {
        case .human:
            return ["Ashford", "Blackwood", "Dunley", "Harwick", "Kingsley", "Pell", "Redfern", "Shaw", "Underwood", "Voss", "Whitmore", "Yorke"]
        case .elf:
            return ["Silverbough", "Nightbloom", "Moonwell", "Starhollow", "Whitebirch", "Dewlight", "Amberleaf", "Frostsong"]
        case .dwarf:
            return ["Copperbrow", "Deepdelve", "Stonehand", "Goldmantle", "Flintbeard", "Anvilborn", "Coalbraid", "Hammervein", "Bronzebeard", "Ironvein"]
        case .orc:
            return ["Ashmaw", "Blacktusk", "Hillfang", "Redfang", "Ironjaw", "Stonehide", "Cinderborn", "Wolfnotch"]
        case .halfling:
            return ["Bramblefoot", "Greenbottle", "Tealeaf", "Honeyhill", "Seedpod", "Meadowlark", "Buttonwood", "Cherrycask", "Applewhistle", "Puddlebrook"]
        case .goblin:
            return ["Rustnail", "Quickfinger", "Mudcap", "Ratwire", "Sootpocket", "Glassfang", "Barrelbite", "Wicktooth"]
        }
    }

    private static func settlementNames(_ terrain: Terrain) -> [String] {
        switch terrain {
        case .plains:
            return ["Greenbarrow", "Wheatford", "Goldmead", "Sunhollow", "Oakford", "Ryefield", "Millhaven", "Larkspire"]
        case .forest:
            return ["Silverglen", "Thornwood", "Hollydeep", "Ashveil", "Brackenholt", "Mossgate", "Fernwake", "Yewholt"]
        case .hills:
            return ["Highbarrow", "Redcairn", "Windridge", "Flintwatch", "Barrowdown", "Hawkridge", "Ambercairn", "Stoatfell"]
        case .mountains:
            return ["Stonevault", "Irondeep", "Coldspire", "Grimhold", "Anvilrest", "Frostgate", "Coppergate", "Deeprill"]
        case .marsh:
            return ["Muckfen", "Reedwater", "Greybog", "Siltmere", "Foghollow", "Blackreed", "Leechpool", "Marshend"]
        case .coast:
            return ["Saltmere", "Tidewatch", "Greyharbor", "Shellbay", "Stormbreak", "Fisherholme", "Keelwick", "Foamreach"]
        }
    }
}
