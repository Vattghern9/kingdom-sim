import {
  MAP_COUNT,
  MAP_HEIGHT,
  MAP_WIDTH,
  RACES,
  type Person,
  type Race,
  type Region,
  type Settlement,
  type Terrain,
  Stockpile,
  baselineAttitude,
  elderAt,
  hexDistance,
  lifeStage,
  prefers,
  realmNames,
  realmTitle,
  rulerTitle,
  safetyRecovery,
  traitAffinity,
  typicalAge,
  youthUntil,
  femaleNames,
  houses,
  maleNames,
  settlementNames,
  TRAITS,
  type Trait,
  baselineOpinion,
  refreshedBond,
  loyaltyTarget,
} from "./data";
import { bySex, raceAdj, racePlural, rankTitle, realmAccusative } from "./prose";
import { SeededRNG, clampInt } from "./rng";

export interface GeneratedWorld {
  rulingRace: Race;
  realmName: string;
  realmTitle: string;
  regions: Region[];
  settlements: Settlement[];
  people: Person[];
  opening: string;
}

export function generateWorld(rng: SeededRNG): GeneratedWorld {
  const rulingRace = rng.pick(RACES);
  const realmName = rng.pick(realmNames(rulingRace));
  const title = realmTitle(rulingRace, realmName);
  const terrains = makeTerrain(rng);
  const settlements = placeSettlements(terrains, rulingRace, rng);
  const regions = assignRegions(terrains, settlements);
  const people = makePeople(rulingRace, regions, settlements, rng);
  appointLeadership(people, rulingRace, settlements, rng);
  assignRoles(people, regions, settlements, rng);
  linkFamilies(people, rng);
  seedRelations(people, rng);
  seedNeeds(people, regions, settlements, rulingRace, rng);
  const opening = coronation(people, settlements, rulingRace, realmName);
  return {
    rulingRace,
    realmName,
    realmTitle: title,
    regions,
    settlements,
    people,
    opening,
  };
}

function makeTerrain(rng: SeededRNG): Terrain[] {
  const grid: Terrain[] = Array.from({ length: MAP_COUNT }, () => "plains");
  const weights: [Terrain, number][] = [
    ["plains", 26],
    ["forest", 22],
    ["hills", 18],
    ["mountains", 12],
    ["marsh", 10],
    ["coast", 12],
  ];
  for (let row = 0; row < MAP_HEIGHT; row++) {
    for (let col = 0; col < MAP_WIDTH; col++) {
      const index = row * MAP_WIDTH + col;
      let copied = false;
      if (col > 0 && rng.chance(46)) {
        grid[index] = grid[index - 1];
        copied = true;
      } else if (row > 0 && rng.chance(46)) {
        grid[index] = grid[(row - 1) * MAP_WIDTH + col];
        copied = true;
      }
      if (!copied || rng.chance(24)) {
        const local = weights.slice();
        if (col === 0 || col === MAP_WIDTH - 1 || row === MAP_HEIGHT - 1) {
          local.push(["coast", 16]);
        }
        if (row === 0) {
          local.push(["mountains", 8]);
        }
        grid[index] = rng.pickWeighted(local);
      }
    }
  }
  return grid;
}

function placeSettlements(terrains: Terrain[], rulingRace: Race, rng: SeededRNG): Settlement[] {
  const chosen: number[] = [];
  let minDistance = 3;
  while (chosen.length < 7 && minDistance >= 1) {
    let bestIndex = -1;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < terrains.length; index++) {
      if (chosen.includes(index)) continue;
      if (!farEnough(index, chosen, minDistance)) continue;
      const score = siteScore(index, terrains, chosen, rulingRace) + rng.int(0, 8);
      if (score > bestScore || (score === bestScore && (bestIndex < 0 || index < bestIndex))) {
        bestScore = score;
        bestIndex = index;
      }
    }
    if (bestIndex >= 0) chosen.push(bestIndex);
    else minDistance -= 1;
  }
  if (chosen.length < 7) {
    for (let index = 0; index < terrains.length; index++) {
      if (chosen.includes(index)) continue;
      chosen.push(index);
      if (chosen.length === 7) break;
    }
  }

  const usedNames = new Set<string>();
  const settlements: Settlement[] = [];
  chosen.forEach((cell, offset) => {
    const terrain = terrains[cell];
    const name = settlementName(terrain, rng, usedNames);
    const stock = new Stockpile();
    const isCapital = offset === 0;
    stock.set("food", isCapital ? 92 : 64);
    stock.set("wood", isCapital ? 36 : 22);
    stock.set("stone", isCapital ? 28 : 16);
    stock.set("ore", isCapital ? 14 : 7);
    stock.set("tools", isCapital ? 8 : 3);
    stock.set("herbs", isCapital ? 10 : 5);
    settlements.push({
      id: offset + 1,
      name,
      regionID: cell,
      stockpile: stock,
      isCapital,
      hungry: false,
    });
  });
  return settlements;
}

function farEnough(index: number, chosen: number[], minDistance: number): boolean {
  const q = index % MAP_WIDTH;
  const r = Math.trunc(index / MAP_WIDTH);
  for (const other of chosen) {
    const oq = other % MAP_WIDTH;
    const orow = Math.trunc(other / MAP_WIDTH);
    if (hexDistance(q, r, oq, orow) < minDistance) return false;
  }
  return true;
}

function siteScore(index: number, terrains: Terrain[], chosen: number[], rulingRace: Race): number {
  const terrain = terrains[index];
  if (chosen.length === 0) return prefers(rulingRace, terrain) ? 40 : 0;
  let score = 0;
  if (!chosen.some((cell) => terrains[cell] === terrain)) score += 18;
  let nearest = 99;
  const q = index % MAP_WIDTH;
  const r = Math.trunc(index / MAP_WIDTH);
  for (const other of chosen) {
    const distance = hexDistance(q, r, other % MAP_WIDTH, Math.trunc(other / MAP_WIDTH));
    nearest = Math.min(nearest, distance);
  }
  score += nearest * 5;
  return score;
}

function assignRegions(terrains: Terrain[], settlements: Settlement[]): Region[] {
  const regions: Region[] = [];
  for (let index = 0; index < terrains.length; index++) {
    const q = index % MAP_WIDTH;
    const r = Math.trunc(index / MAP_WIDTH);
    let owner = settlements[0];
    let best = Number.POSITIVE_INFINITY;
    for (const settlement of settlements) {
      const sq = settlement.regionID % MAP_WIDTH;
      const sr = Math.trunc(settlement.regionID / MAP_WIDTH);
      const distance = hexDistance(q, r, sq, sr);
      if (distance < best || (distance === best && settlement.id < owner.id)) {
        best = distance;
        owner = settlement;
      }
    }
    regions.push({
      id: index,
      q,
      r,
      terrain: terrains[index],
      settlementID: owner.id,
    });
  }
  return regions;
}

function makePeople(
  rulingRace: Race,
  regions: Region[],
  settlements: Settlement[],
  rng: SeededRNG,
): Person[] {
  const people: Person[] = [];
  const usedNames = new Set<string>();
  const occupancy = new Map<number, number>();
  let nextID = 1;

  const chooseHome = (race: Race): number => {
    let bestID = settlements[0].id;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const settlement of settlements) {
      const occupied = occupancy.get(settlement.id) ?? 0;
      const cap = settlement.isCapital ? 8 : 5;
      const overflow = Math.max(0, occupied - cap + 1);
      const lands = regions.filter((region) => region.settlementID === settlement.id);
      const preferred = lands.filter((region) => prefers(race, region.terrain)).length;
      const score = preferred * 12 - occupied * 4 - overflow * 20 + (settlement.isCapital ? 1 : 0);
      if (score > bestScore || (score === bestScore && settlement.id < bestID)) {
        bestScore = score;
        bestID = settlement.id;
      }
    }
    return bestID;
  };

  const add = (race: Race, adult: boolean) => {
    const sex = rng.chance(50) ? "female" : "male";
    const name = fullName(race, sex, rng, usedNames);
    const home = chooseHome(race);
    const person: Person = {
      id: nextID,
      name,
      race,
      sex,
      age: pickAge(race, adult, rng),
      traits: pickTraits(race, rng),
      homeSettlementID: home,
      role: "laborer",
      needs: { food: 60, safety: 60, loyalty: 50 },
      relations: new Map(),
      isRuler: false,
      isNoble: false,
      spouseID: null,
      kinIDs: [],
    };
    people.push(person);
    occupancy.set(home, (occupancy.get(home) ?? 0) + 1);
    nextID += 1;
  };

  for (let i = 0; i < 11; i++) add(rulingRace, false);
  for (const race of RACES) {
    if (race === rulingRace) continue;
    for (let i = 0; i < 3; i++) add(race, false);
  }
  return people;
}

function pickAge(race: Race, adult: boolean, rng: SeededRNG): number {
  const typical = typicalAge(race);
  if (adult) {
    const lower = Math.max(youthUntil(race), typical[0]);
    const upper = Math.min(elderAt(race) - 1, typical[1]);
    if (lower <= upper) return rng.int(lower, upper);
    return rng.int(typical[0], typical[1]);
  }
  if (rng.chance(22)) {
    const upper = Math.max(1, youthUntil(race) - 1);
    const lower = Math.max(1, Math.trunc(upper / 3));
    if (lower <= upper) return rng.int(lower, upper);
  }
  return rng.int(typical[0], typical[1]);
}

function pickTraits(race: Race, rng: SeededRNG): Trait[] {
  let weights: [Trait, number][] = TRAITS.map((trait) => [trait, 10 + traitAffinity(race, trait)]);
  const chosen: Trait[] = [];
  for (let i = 0; i < 2; i++) {
    const trait = rng.pickWeighted(weights);
    chosen.push(trait);
    weights = weights.filter((item) => item[0] !== trait);
  }
  return chosen;
}

function appointLeadership(people: Person[], rulingRace: Race, settlements: Settlement[], rng: SeededRNG): void {
  const capital = settlements.find((settlement) => settlement.isCapital);
  if (!capital) return;
  const ruling = people.map((_, index) => index).filter((index) => people[index].race === rulingRace);
  if (ruling.length === 0) return;

  let best = ruling[0];
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const index of ruling) {
    let score = 0;
    if (lifeStage(people[index]) === "adult") score += 6;
    if (lifeStage(people[index]) === "elder") score += 2;
    if (people[index].traits.includes("diligent")) score += 3;
    if (people[index].traits.includes("brave")) score += 2;
    if (people[index].traits.includes("gregarious")) score += 1;
    if (people[index].traits.includes("craven")) score -= 5;
    if (people[index].traits.includes("scheming")) score -= 2;
    if (people[index].traits.includes("slothful")) score -= 2;
    score += rng.int(0, 3);
    if (score > bestScore || (score === bestScore && people[index].id < people[best].id)) {
      bestScore = score;
      best = index;
    }
  }
  people[best].isRuler = true;
  people[best].role = "ruler";
  people[best].isNoble = false;
  people[best].homeSettlementID = capital.id;
  if (lifeStage(people[best]) === "youth") {
    people[best].age = Math.max(youthUntil(people[best].race), typicalAge(people[best].race)[0]);
  }

  const picked: number[] = [];
  const pool = people
    .map((_, index) => index)
    .filter((index) => people[index].race === rulingRace && !people[index].isRuler);
  while (picked.length < 4 && picked.length < pool.length) {
    let choice = pool[0];
    let choiceScore = Number.NEGATIVE_INFINITY;
    let found = false;
    for (const index of pool) {
      if (picked.includes(index)) continue;
      let score = lifeStage(people[index]) === "youth" ? 0 : 4;
      if (people[index].traits.includes("diligent")) score += 1;
      score += rng.int(0, 2);
      if (!found || score > choiceScore || (score === choiceScore && people[index].id < people[choice].id)) {
        choiceScore = score;
        choice = index;
        found = true;
      }
    }
    if (!found) break;
    picked.push(choice);
  }
  for (const index of picked) {
    people[index].isNoble = true;
    people[index].role = "noble";
    if (lifeStage(people[index]) === "youth") {
      people[index].age = Math.max(youthUntil(people[index].race), typicalAge(people[index].race)[0]);
    }
  }

  let atCapital = picked.filter((index) => people[index].homeSettlementID === capital.id);
  let spins = 0;
  while (atCapital.length < 2) {
    const index = picked.find((item) => people[item].homeSettlementID !== capital.id);
    if (index === undefined) break;
    people[index].homeSettlementID = capital.id;
    atCapital = picked.filter((item) => people[item].homeSettlementID === capital.id);
    spins += 1;
    if (spins > 6) break;
  }
  const extras = atCapital.slice(2);
  const elsewhere = settlements.filter((settlement) => !settlement.isCapital).map((settlement) => settlement.id);
  extras.forEach((index, offset) => {
    if (offset < elsewhere.length) people[index].homeSettlementID = elsewhere[offset];
  });
}

function assignRoles(people: Person[], regions: Region[], settlements: Settlement[], rng: SeededRNG): void {
  const claim = (settlementID: number, score: (person: Person) => number): number | undefined => {
    let best: { index: number; score: number } | undefined;
    for (let index = 0; index < people.length; index++) {
      const person = people[index];
      if (person.homeSettlementID !== settlementID) continue;
      if (person.role !== "laborer" || person.isRuler || person.isNoble) continue;
      const value = score(person) + rng.int(0, 2);
      if (!best || value > best.score || (value === best.score && person.id < people[best.index].id)) {
        best = { index, score: value };
      }
    }
    return best?.index;
  };

  const territory = (settlementID: number) => regions.filter((region) => region.settlementID === settlementID);

  for (const settlement of settlements) {
    const index = claim(settlement.id, (person) => {
      let score = 0;
      if (person.traits.includes("greenThumb")) score += 4;
      if (person.race === "halfling" || person.race === "human") score += 2;
      return score;
    });
    if (index !== undefined) people[index].role = "farmer";
  }

  for (const settlement of settlements) {
    const lands = territory(settlement.id);
    if (lands.some((region) => region.terrain === "mountains" || region.terrain === "hills")) {
      const index = claim(settlement.id, (person) => {
        let score = 0;
        if (person.race === "dwarf") score += 4;
        if (person.traits.includes("smith")) score += 3;
        if (person.traits.includes("diligent")) score += 1;
        return score;
      });
      if (index !== undefined) people[index].role = "miner";
    }
    if (lands.some((region) => region.terrain === "forest")) {
      const index = claim(settlement.id, (person) => {
        let score = 0;
        if (person.race === "elf") score += 4;
        if (person.traits.includes("greenThumb")) score += 2;
        if (person.traits.includes("patient")) score += 1;
        return score;
      });
      if (index !== undefined) people[index].role = "forester";
    }
    if (lands.some((region) => ["forest", "hills", "marsh", "mountains"].includes(region.terrain))) {
      const index = claim(settlement.id, (person) => {
        let score = 0;
        if (person.race === "orc") score += 3;
        if (person.traits.includes("hunter")) score += 4;
        if (person.traits.includes("brave")) score += 1;
        return score;
      });
      if (index !== undefined) people[index].role = "hunter";
    }
  }

  const capital = settlements.find((settlement) => settlement.isCapital);
  if (capital) {
    const captain = claim(capital.id, (person) => (person.traits.includes("brave") ? 4 : 0) + (person.race === "orc" ? 2 : 0));
    if (captain !== undefined) people[captain].role = "captain";
    const crafter = claim(
      capital.id,
      (person) => (person.traits.includes("smith") ? 3 : 0) + (person.race === "dwarf" ? 3 : 0) + (person.race === "goblin" ? 2 : 0),
    );
    if (crafter !== undefined) people[crafter].role = "crafter";
    const steward = claim(capital.id, (person) => (person.traits.includes("diligent") ? 3 : 0) + (person.race === "human" ? 1 : 0));
    if (steward !== undefined) people[steward].role = "steward";
    const priest = claim(capital.id, (person) => (person.traits.includes("pious") ? 4 : 0));
    if (priest !== undefined) people[priest].role = "priest";
  }

  const smithIndex = people.findIndex(
    (person) =>
      person.role === "laborer" &&
      !person.isNoble &&
      !person.isRuler &&
      (person.race === "dwarf" || person.race === "goblin" || person.traits.includes("smith")),
  );
  if (smithIndex >= 0) {
    const home = people[smithIndex].homeSettlementID;
    const capitalID = capital?.id;
    if (home !== capitalID) {
      people[smithIndex].role = "crafter";
    } else {
      const other = people.findIndex(
        (person) =>
          person.role === "laborer" &&
          person.homeSettlementID !== capitalID &&
          (person.race === "dwarf" || person.race === "goblin" || person.traits.includes("smith")),
      );
      if (other >= 0) people[other].role = "crafter";
    }
  }

  const scout = people.findIndex((person) => person.role === "laborer" && !person.isRuler && !person.isNoble);
  if (scout >= 0) people[scout].role = "scout";
}

function linkFamilies(people: Person[], rng: SeededRNG): void {
  const homes = [...new Set(people.map((person) => person.homeSettlementID))].sort((a, b) => a - b);
  for (const home of homes) {
    const adults = people
      .map((_, index) => index)
      .filter((index) => people[index].homeSettlementID === home && lifeStage(people[index]) !== "youth");
    rng.shuffle(adults);
    let cursor = 0;
    while (cursor + 1 < adults.length) {
      const left = adults[cursor];
      const right = adults[cursor + 1];
      cursor += 2;
      if (people[left].spouseID !== null || people[right].spouseID !== null) continue;
      if (people[left].kinIDs.includes(people[right].id)) continue;
      const attitude = baselineAttitude(people[left].race, people[right].race);
      const percent = people[left].race === people[right].race ? 50 : Math.max(3, 16 + Math.trunc(attitude / 2));
      if (rng.chance(percent)) {
        people[left].spouseID = people[right].id;
        people[right].spouseID = people[left].id;
      }
    }

    const youths = people
      .map((_, index) => index)
      .filter((index) => people[index].homeSettlementID === home && lifeStage(people[index]) === "youth");
    for (const youth of youths) {
      const race = people[youth].race;
      const candidates = people
        .map((_, index) => index)
        .filter((index) => {
          const adult = people[index];
          return adult.homeSettlementID === home && adult.race === race && lifeStage(adult) !== "youth" && adult.age > people[youth].age;
        });
      if (candidates.length === 0) continue;
      const parents: number[] = [];
      const parent = candidates.find((index) => {
        const spouseID = people[index].spouseID;
        if (spouseID === null) return false;
        const spouse = people.find((person) => person.id === spouseID);
        if (!spouse) return false;
        return spouse.race === race && spouse.homeSettlementID === home && spouse.age > people[youth].age;
      });
      if (parent !== undefined) {
        parents.push(parent);
        const spouseID = people[parent].spouseID;
        if (spouseID !== null) {
          const spouseIndex = people.findIndex((person) => person.id === spouseID);
          if (
            spouseIndex >= 0 &&
            people[spouseIndex].race === race &&
            people[spouseIndex].homeSettlementID === home
          ) {
            parents.push(spouseIndex);
          }
        }
      } else if (rng.chance(65)) {
        parents.push(candidates[rng.nextInt(candidates.length)]);
      }
      for (const kin of parents) addKin(people, youth, kin);
    }
  }

  const youths = people.map((_, index) => index).filter((index) => lifeStage(people[index]) === "youth");
  for (const left of youths) {
    for (const right of youths) {
      if (people[right].id <= people[left].id) continue;
      const sharedParent = people[left].kinIDs.some((kinID) => {
        if (!people[right].kinIDs.includes(kinID)) return false;
        const kin = people.find((person) => person.id === kinID);
        if (!kin) return false;
        return lifeStage(kin) !== "youth";
      });
      if (sharedParent) addKin(people, left, right);
    }
  }
}

function addKin(people: Person[], left: number, right: number): void {
  const leftID = people[left].id;
  const rightID = people[right].id;
  if (leftID === rightID) return;
  if (!people[left].kinIDs.includes(rightID)) people[left].kinIDs.push(rightID);
  if (!people[right].kinIDs.includes(leftID)) people[right].kinIDs.push(leftID);
  people[left].kinIDs.sort((a, b) => a - b);
  people[right].kinIDs.sort((a, b) => a - b);
}

function seedRelations(people: Person[], rng: SeededRNG): void {
  for (let source = 0; source < people.length; source++) {
    for (let target = 0; target < people.length; target++) {
      if (source === target) continue;
      let opinion = baselineOpinion(people[source], people[target]);
      opinion += rng.int(-8, 8);
      opinion = clampInt(opinion, -100, 100);
      let kind = refreshedBond("acquaintance", opinion);
      if (people[source].spouseID === people[target].id) kind = "spouse";
      else if (people[source].kinIDs.includes(people[target].id)) kind = "kin";
      people[source].relations.set(people[target].id, { opinion, kind });
    }
  }
}

function seedNeeds(
  people: Person[],
  regions: Region[],
  settlements: Settlement[],
  rulingRace: Race,
  rng: SeededRNG,
): void {
  for (let index = 0; index < people.length; index++) {
    const food = 68 + rng.int(-5, 5);
    let safety = 64 + rng.int(-5, 5);
    const settlement = settlements.find((item) => item.id === people[index].homeSettlementID);
    if (settlement) {
      const region = regions.find((item) => item.id === settlement.regionID);
      if (region) {
        if (region.terrain === "mountains") safety += 4;
        if (region.terrain === "marsh") safety -= 4;
        if (region.terrain === "forest" && people[index].race === "elf") safety += 3;
      }
    }
    safety += safetyRecovery(people[index].race);
    people[index].needs.food = clampInt(food, 0, 100);
    people[index].needs.safety = clampInt(safety, 0, 100);
    const ruler = people.find((person) => person.isRuler);
    const opinion =
      ruler && people[index].id !== ruler.id ? (people[index].relations.get(ruler.id)?.opinion ?? null) : null;
    let loyalty = loyaltyTarget(people[index], rulingRace, opinion);
    loyalty += rng.int(-3, 3);
    if (people[index].isRuler) loyalty = Math.max(loyalty, 84);
    people[index].needs.loyalty = clampInt(loyalty, 0, 100);
  }
}

function coronation(people: Person[], settlements: Settlement[], rulingRace: Race, nameOfRealm: string): string {
  const ruler = people.find((person) => person.isRuler);
  const rank = ruler ? rankTitle(ruler) : rulerTitle(rulingRace, "female");
  const name = ruler?.name ?? bySex(ruler?.sex ?? "female", "безымянный наследник", "безымянная наследница");
  const took = ruler ? bySex(ruler.sex, "принял", "приняла") : "приняла";
  let sentence = `Весной первого года ${rank} ${name} ${took} ${realmAccusative(rulingRace, nameOfRealm)}. Корона ${raceAdj(rulingRace)}.`;
  const moods: string[] = [];
  for (const race of RACES) {
    if (race === rulingRace) continue;
    const members = people.filter((person) => person.race === race).sort((a, b) => a.id - b.id);
    const sample = members[0];
    if (!sample) continue;
    const home = settlements.find((settlement) => settlement.id === sample.homeSettlementID)?.name ?? "окраине";
    const attitude = baselineAttitude(race, rulingRace);
    const folk = racePlural(race);
    let mood: string;
    if (attitude >= 10) mood = `${folk} в ${home} подняли кубок за новую корону`;
    else if (attitude >= 0) mood = `${folk} в ${home} смолчали и уплатили первый налог`;
    else if (attitude >= -15) mood = `${folk} в ${home} поклонились, но не низко`;
    else mood = `${folk} в ${home} пересчитали серебро и не крикнули «слава»`;
    moods.push(mood);
  }
  if (moods.length > 0) sentence += ` ${moods.join(". ")}.`;
  return sentence;
}

function fullName(race: Race, sex: "female" | "male", rng: SeededRNG, used: Set<string>): string {
  const givenPool = sex === "male" ? maleNames(race) : femaleNames(race);
  const given = rng.pick(givenPool);
  const house = rng.pick(houses(race));
  const base = `${given} ${house}`;
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  const younger = `${base} ${sex === "female" ? "Младшая" : "Младший"}`;
  if (!used.has(younger)) {
    used.add(younger);
    return younger;
  }
  let number = 2;
  while (true) {
    const numbered = `${base} ${number}`;
    if (!used.has(numbered)) {
      used.add(numbered);
      return numbered;
    }
    number += 1;
  }
}

function settlementName(terrain: Terrain, rng: SeededRNG, used: Set<string>): string {
  const pool = settlementNames(terrain).slice();
  rng.shuffle(pool);
  for (const name of pool) {
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const base = pool[0];
  let number = 2;
  while (true) {
    const numbered = `${base} ${number}`;
    if (!used.has(numbered)) {
      used.add(numbered);
      return numbered;
    }
    number += 1;
  }
}
