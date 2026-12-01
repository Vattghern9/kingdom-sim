import { clampInt } from "./rng";

export const RACES = ["human", "elf", "dwarf", "orc", "halfling", "goblin"] as const;
export type Race = (typeof RACES)[number];

export const TERRAINS = ["plains", "forest", "hills", "mountains", "marsh", "coast"] as const;
export type Terrain = (typeof TERRAINS)[number];

export const GOODS = ["food", "wood", "stone", "ore", "tools", "herbs"] as const;
export type Good = (typeof GOODS)[number];

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type Season = (typeof SEASONS)[number];

export const TRAITS = [
  "diligent",
  "slothful",
  "brave",
  "craven",
  "gregarious",
  "gruff",
  "pious",
  "scheming",
  "generous",
  "greedy",
  "patient",
  "hotheaded",
  "greenThumb",
  "smith",
  "hunter",
] as const;
export type Trait = (typeof TRAITS)[number];

export const ROLES = [
  "ruler",
  "noble",
  "steward",
  "captain",
  "priest",
  "farmer",
  "miner",
  "crafter",
  "hunter",
  "forester",
  "scout",
  "laborer",
] as const;
export type Role = (typeof ROLES)[number];

export const BONDS = ["spouse", "kin", "friend", "rival", "uneasy", "acquaintance"] as const;
export type Bond = (typeof BONDS)[number];

export type Sex = "female" | "male";
export type LifeStage = "youth" | "adult" | "elder";

export const MAP_WIDTH = 8;
export const MAP_HEIGHT = 6;
export const MAP_COUNT = MAP_WIDTH * MAP_HEIGHT;

export interface Relation {
  opinion: number;
  kind: Bond;
}

export interface Needs {
  food: number;
  safety: number;
  loyalty: number;
}

export interface Person {
  id: number;
  name: string;
  race: Race;
  sex: Sex;
  age: number;
  traits: Trait[];
  homeSettlementID: number;
  role: Role;
  needs: Needs;
  relations: Map<number, Relation>;
  isRuler: boolean;
  isNoble: boolean;
  spouseID: number | null;
  kinIDs: number[];
}

export interface Settlement {
  id: number;
  name: string;
  regionID: number;
  stockpile: Stockpile;
  isCapital: boolean;
  hungry: boolean;
}

export interface Region {
  id: number;
  q: number;
  r: number;
  terrain: Terrain;
  settlementID: number;
}

export interface ChronicleEntry {
  id: number;
  year: number;
  season: Season;
  text: string;
}

export class Stockpile {
  private amounts: Record<Good, number>;

  constructor() {
    this.amounts = { food: 0, wood: 0, stone: 0, ore: 0, tools: 0, herbs: 0 };
  }

  amount(good: Good): number {
    return this.amounts[good];
  }

  set(good: Good, value: number): void {
    this.amounts[good] = Math.min(storageCap(good), Math.max(0, value));
  }

  add(good: Good, value: number): void {
    if (value < 0) {
      this.remove(good, -value);
      return;
    }
    this.set(good, this.amount(good) + value);
  }

  remove(good: Good, value: number): number {
    const taken = Math.min(this.amount(good), Math.max(0, value));
    this.amounts[good] = this.amount(good) - taken;
    return taken;
  }
}

export function storageCap(good: Good): number {
  switch (good) {
    case "food":
      return 320;
    case "wood":
      return 240;
    case "stone":
      return 240;
    case "ore":
      return 160;
    case "tools":
      return 48;
    case "herbs":
      return 100;
  }
}

export function goodLabel(good: Good): string {
  switch (good) {
    case "food":
      return "Food";
    case "wood":
      return "Wood";
    case "stone":
      return "Stone";
    case "ore":
      return "Ore";
    case "tools":
      return "Tools";
    case "herbs":
      return "Herbs";
  }
}

export function seasonLabel(season: Season): string {
  switch (season) {
    case "spring":
      return "Spring";
    case "summer":
      return "Summer";
    case "autumn":
      return "Autumn";
    case "winter":
      return "Winter";
  }
}

export function nextSeason(season: Season): Season {
  switch (season) {
    case "spring":
      return "summer";
    case "summer":
      return "autumn";
    case "autumn":
      return "winter";
    case "winter":
      return "spring";
  }
}

export function raceSingular(race: Race): string {
  return race;
}

export function racePlural(race: Race): string {
  switch (race) {
    case "human":
      return "Humans";
    case "elf":
      return "Elves";
    case "dwarf":
      return "Dwarves";
    case "orc":
      return "Orcs";
    case "halfling":
      return "Halflings";
    case "goblin":
      return "Goblins";
  }
}

export function raceAdjective(race: Race): string {
  switch (race) {
    case "human":
      return "human";
    case "elf":
      return "elven";
    case "dwarf":
      return "dwarven";
    case "orc":
      return "orc";
    case "halfling":
      return "halfling";
    case "goblin":
      return "goblin";
  }
}

export function appetite(race: Race): number {
  switch (race) {
    case "human":
      return 2;
    case "elf":
      return 1;
    case "dwarf":
      return 3;
    case "orc":
      return 3;
    case "halfling":
      return 2;
    case "goblin":
      return 1;
  }
}

export function safetyRecovery(race: Race): number {
  switch (race) {
    case "human":
      return 2;
    case "elf":
      return 2;
    case "dwarf":
      return 2;
    case "orc":
      return 3;
    case "halfling":
      return 1;
    case "goblin":
      return 2;
  }
}

export function loyaltyInertia(race: Race): number {
  switch (race) {
    case "human":
      return 3;
    case "elf":
      return 4;
    case "dwarf":
      return 5;
    case "orc":
      return 2;
    case "halfling":
      return 3;
    case "goblin":
      return 2;
  }
}

export function youthUntil(race: Race): number {
  switch (race) {
    case "human":
      return 18;
    case "elf":
      return 80;
    case "dwarf":
      return 40;
    case "orc":
      return 14;
    case "halfling":
      return 22;
    case "goblin":
      return 10;
  }
}

export function elderAt(race: Race): number {
  switch (race) {
    case "human":
      return 62;
    case "elf":
      return 460;
    case "dwarf":
      return 190;
    case "orc":
      return 50;
    case "halfling":
      return 90;
    case "goblin":
      return 34;
  }
}

export function typicalAge(race: Race): [number, number] {
  switch (race) {
    case "human":
      return [22, 55];
    case "elf":
      return [110, 380];
    case "dwarf":
      return [55, 150];
    case "orc":
      return [16, 42];
    case "halfling":
      return [25, 72];
    case "goblin":
      return [12, 28];
  }
}

export function preferredTerrains(race: Race): Terrain[] {
  switch (race) {
    case "human":
      return ["plains", "coast"];
    case "elf":
      return ["forest"];
    case "dwarf":
      return ["mountains", "hills"];
    case "orc":
      return ["hills", "marsh"];
    case "halfling":
      return ["plains"];
    case "goblin":
      return ["marsh", "hills"];
  }
}

export function prefers(race: Race, terrain: Terrain): boolean {
  return preferredTerrains(race).includes(terrain);
}

export function preferenceText(race: Race): string {
  const names = preferredTerrains(race)
    .map((terrain) => terrainLabel(terrain).toLowerCase())
    .join(" and ");
  return `Prefers ${names}`;
}

export function raceBlurb(race: Race): string {
  switch (race) {
    case "human":
      return "Adaptable and ambitious. A modest gift at every craft, and a habit of writing the laws other folk live under.";
    case "elf":
      return "Long-lived foresters. They eat lightly, draw wood and herbs from living groves, and do not forget a slight.";
    case "dwarf":
      return "Delvers with long memories. Heavy appetites, and a hard gift for stone, ore, and tools.";
    case "orc":
      return "Hardy hill-folk. They eat like a warband, hunt well, and get their nerve back faster than anyone.";
    case "halfling":
      return "Growers and hosts. Fields thrive where they settle, though a raid frightens them for a long time.";
    case "goblin":
      return "Quick-fingered marsh dwellers. Clever with tools and with other people's stores, and slow to love a crown.";
  }
}

export function productionPercent(race: Race, good: Good): number {
  switch (race) {
    case "human":
      return 8;
    case "elf":
      if (good === "wood" || good === "herbs") return 28;
      if (good === "food") return 6;
      return 0;
    case "dwarf":
      if (good === "stone" || good === "ore" || good === "tools") return 30;
      return 0;
    case "orc":
      return good === "food" ? 12 : 0;
    case "halfling":
      return good === "food" ? 22 : 0;
    case "goblin":
      if (good === "tools") return 16;
      if (good === "ore") return 8;
      return 0;
  }
}

export function traitAffinity(race: Race, trait: Trait): number {
  if (race === "elf" && (trait === "patient" || trait === "greenThumb")) return 18;
  if (race === "dwarf" && (trait === "gruff" || trait === "smith" || trait === "diligent")) return 18;
  if (race === "orc" && (trait === "brave" || trait === "hotheaded" || trait === "hunter")) return 18;
  if (race === "halfling" && (trait === "generous" || trait === "gregarious" || trait === "greenThumb")) return 16;
  if (race === "goblin" && (trait === "scheming" || trait === "greedy")) return 18;
  if (race === "human") return 2;
  return 0;
}

export function realmNames(race: Race): string[] {
  switch (race) {
    case "human":
      return ["Aldermarch", "Ostmark", "Harthholm", "Ravencross", "Kingswell", "Dunley"];
    case "elf":
      return ["Lindelorn", "Sylvarael", "Elanduil", "Amberveil", "Ithrael", "Vaeloth"];
    case "dwarf":
      return ["Dun Khalir", "Irondeep", "Stonevault", "Baldrun", "Anvilrest", "Copperhall"];
    case "orc":
      return ["Grakmar", "Ashmaw", "Vorlagh", "Redfang", "Cinderhold", "Thornmaw"];
    case "halfling":
      return ["Meadowfen", "Greenbottle", "Brambleton", "Honeyhill", "Seedhollow", "Cherrydown"];
    case "goblin":
      return ["Snagpit", "Rattlekeep", "Mudcap", "Sootmarket", "Glassfang", "Muckwarren"];
  }
}

export function realmTitle(race: Race, name: string): string {
  switch (race) {
    case "human":
      return `the Kingdom of ${name}`;
    case "elf":
      return `the Sylvan Crown of ${name}`;
    case "dwarf":
      return `the Hold of ${name}`;
    case "orc":
      return `the Warband of ${name}`;
    case "halfling":
      return `the Shire of ${name}`;
    case "goblin":
      return `the Turf of ${name}`;
  }
}

export function rulerTitle(race: Race, sex: Sex): string {
  switch (race) {
    case "human":
      return sex === "female" ? "Queen" : "King";
    case "elf":
      return sex === "female" ? "Lady Warden" : "Lord Warden";
    case "dwarf":
      return "High Thane";
    case "orc":
      return "Warchief";
    case "halfling":
      return "Thain";
    case "goblin":
      return "Overboss";
  }
}

export function nobleTitle(race: Race, sex: Sex): string {
  switch (race) {
    case "human":
    case "elf":
      return sex === "female" ? "Lady" : "Lord";
    case "dwarf":
      return "Thane";
    case "orc":
    case "goblin":
      return "Boss";
    case "halfling":
      return "Elder";
  }
}

export function baselineAttitude(from: Race, toward: Race): number {
  const table: Record<Race, Record<Race, number>> = {
    human: { human: 12, elf: -8, dwarf: 6, orc: -22, halfling: 14, goblin: -28 },
    elf: { human: -6, elf: 18, dwarf: -12, orc: -32, halfling: 10, goblin: -22 },
    dwarf: { human: 8, elf: -14, dwarf: 22, orc: -18, halfling: 4, goblin: -30 },
    orc: { human: -18, elf: -34, dwarf: -16, orc: 16, halfling: -24, goblin: 2 },
    halfling: { human: 16, elf: 12, dwarf: 6, orc: -20, halfling: 20, goblin: -12 },
    goblin: { human: -24, elf: -18, dwarf: -32, orc: 6, halfling: -14, goblin: 14 },
  };
  return table[from][toward];
}

export function terrainLabel(terrain: Terrain): string {
  switch (terrain) {
    case "plains":
      return "Plains";
    case "forest":
      return "Forest";
    case "hills":
      return "Hills";
    case "mountains":
      return "Mountains";
    case "marsh":
      return "Marsh";
    case "coast":
      return "Coast";
  }
}

export function baseYield(terrain: Terrain, good: Good): number {
  if (terrain === "plains" && good === "food") return 5;
  if (terrain === "forest" && good === "food") return 2;
  if (terrain === "forest" && good === "wood") return 4;
  if (terrain === "forest" && good === "herbs") return 2;
  if (terrain === "hills" && good === "food") return 2;
  if (terrain === "hills" && good === "stone") return 3;
  if (terrain === "hills" && good === "ore") return 2;
  if (terrain === "mountains" && good === "food") return 1;
  if (terrain === "mountains" && good === "stone") return 4;
  if (terrain === "mountains" && good === "ore") return 3;
  if (terrain === "marsh" && good === "food") return 2;
  if (terrain === "marsh" && good === "wood") return 1;
  if (terrain === "marsh" && good === "herbs") return 2;
  if (terrain === "coast" && good === "food") return 5;
  return 0;
}

export function yieldSummary(terrain: Terrain): string {
  const parts: string[] = [];
  for (const good of GOODS) {
    const amount = baseYield(terrain, good);
    if (amount > 0) parts.push(`${goodLabel(good)} ${amount}`);
  }
  return parts.join(", ");
}

export function cube(q: number, r: number): [number, number, number] {
  const x = q - Math.trunc((r - (r & 1)) / 2);
  const z = r;
  const y = -x - z;
  return [x, y, z];
}

export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const a = cube(q1, r1);
  const b = cube(q2, r2);
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

export function lifeStage(person: Person): LifeStage {
  if (person.age < youthUntil(person.race)) return "youth";
  if (person.age >= elderAt(person.race)) return "elder";
  return "adult";
}

export function lifeStageLabel(stage: LifeStage): string {
  switch (stage) {
    case "youth":
      return "young";
    case "adult":
      return "in their prime";
    case "elder":
      return "an elder";
  }
}

export function ageLine(person: Person): string {
  const years = person.age === 1 ? "1 year" : `${person.age} years`;
  return `${years}, ${lifeStageLabel(lifeStage(person))}`;
}

export function rankLabel(person: Person): string {
  if (person.isRuler) return rulerTitle(person.race, person.sex);
  if (person.isNoble) return nobleTitle(person.race, person.sex);
  return roleLabel(person.role);
}

export function roleLabel(role: Role): string {
  switch (role) {
    case "ruler":
      return "Ruler";
    case "noble":
      return "Noble";
    case "steward":
      return "Steward";
    case "captain":
      return "Captain";
    case "priest":
      return "Priest";
    case "farmer":
      return "Farmer";
    case "miner":
      return "Miner";
    case "crafter":
      return "Crafter";
    case "hunter":
      return "Hunter";
    case "forester":
      return "Forester";
    case "scout":
      return "Scout";
    case "laborer":
      return "Laborer";
  }
}

export function traitLabel(trait: Trait): string {
  switch (trait) {
    case "diligent":
      return "Diligent";
    case "slothful":
      return "Slothful";
    case "brave":
      return "Brave";
    case "craven":
      return "Craven";
    case "gregarious":
      return "Gregarious";
    case "gruff":
      return "Gruff";
    case "pious":
      return "Pious";
    case "scheming":
      return "Scheming";
    case "generous":
      return "Generous";
    case "greedy":
      return "Greedy";
    case "patient":
      return "Patient";
    case "hotheaded":
      return "Hotheaded";
    case "greenThumb":
      return "Green thumb";
    case "smith":
      return "Smith";
    case "hunter":
      return "Hunter";
  }
}

export function bondLabel(bond: Bond): string {
  switch (bond) {
    case "spouse":
      return "Spouse";
    case "kin":
      return "Kin";
    case "friend":
      return "Friend";
    case "rival":
      return "Rival";
    case "uneasy":
      return "Uneasy";
    case "acquaintance":
      return "Acquaintance";
  }
}

export function relationshipsSorted(person: Person): { id: number; relation: Relation }[] {
  const keys = [...person.relations.keys()].sort((lhs, rhs) => {
    const left = person.relations.get(lhs)?.opinion ?? 0;
    const right = person.relations.get(rhs)?.opinion ?? 0;
    if (left !== right) return right - left;
    return lhs - rhs;
  });
  const links: { id: number; relation: Relation }[] = [];
  for (const key of keys) {
    const relation = person.relations.get(key);
    if (relation) links.push({ id: key, relation });
  }
  return links;
}

export function traitDelta(from: Person, toward: Person): number {
  let delta = 0;
  if (from.traits.includes("gregarious")) delta += 6;
  if (from.traits.includes("gruff")) delta -= 4;
  if (from.traits.includes("generous") && toward.traits.includes("generous")) delta += 8;
  if (from.traits.includes("generous") && toward.traits.includes("greedy")) delta -= 10;
  if (from.traits.includes("greedy") && toward.traits.includes("greedy")) delta -= 6;
  if (from.traits.includes("pious") && toward.traits.includes("pious")) delta += 8;
  if (from.traits.includes("pious") && toward.traits.includes("scheming")) delta -= 8;
  if (from.traits.includes("patient") && toward.traits.includes("hotheaded")) delta -= 6;
  if (from.traits.includes("hotheaded") && toward.traits.includes("hotheaded")) delta -= 4;
  if (from.traits.includes("brave") && toward.traits.includes("craven")) delta -= 6;
  if (from.traits.includes("scheming")) delta -= 3;
  if (from.traits.includes("gruff") && toward.traits.includes("gregarious")) delta -= 4;
  return delta;
}

export function baselineOpinion(from: Person, to: Person): number {
  let opinion = baselineAttitude(from.race, to.race);
  if (from.homeSettlementID === to.homeSettlementID) opinion += 10;
  opinion += traitDelta(from, to);
  if (from.spouseID === to.id) opinion += 36;
  if (from.kinIDs.includes(to.id)) opinion += 30;
  return opinion;
}

export function refreshedBond(current: Bond, opinion: number): Bond {
  if (current === "spouse" || current === "kin") return current;
  if (opinion >= 60) return "friend";
  if (opinion <= -40) return "rival";
  if (opinion <= -15) return "uneasy";
  return "acquaintance";
}

export function loyaltyTarget(person: Person, rulingRace: Race, opinionOfRuler: number | null): number {
  let target = 50;
  target += Math.trunc(baselineAttitude(person.race, rulingRace) / 2);
  if (person.isRuler) target += 34;
  else if (person.isNoble) target += 12;
  if (person.role === "priest" || person.traits.includes("pious")) target += 4;
  target += Math.trunc((person.needs.food - 55) / 5);
  target += Math.trunc((person.needs.safety - 55) / 5);
  if (opinionOfRuler !== null && !person.isRuler) target += Math.trunc(opinionOfRuler / 8);
  if (person.traits.includes("scheming")) target -= 4;
  if (person.traits.includes("diligent")) target += 2;
  return clampInt(target, 0, 100);
}

export function traitProduction(person: Person, good: Good): number {
  let bonus = 0;
  if (person.traits.includes("diligent")) bonus += 8;
  if (person.traits.includes("slothful")) bonus -= 8;
  if (person.traits.includes("greenThumb") && (good === "food" || good === "herbs")) bonus += 12;
  if (person.traits.includes("smith") && (good === "tools" || good === "ore" || good === "stone")) bonus += 12;
  if (person.traits.includes("hunter") && good === "food") bonus += 10;
  return bonus;
}

export function maleNames(race: Race): string[] {
  switch (race) {
    case "human":
      return ["Aldric", "Bram", "Cedric", "Dunstan", "Edric", "Florian", "Godwin", "Halward", "Ivo", "Jory", "Leof", "Merek", "Osric", "Pellin", "Rowan", "Soren", "Tovin", "Wulfric"];
    case "elf":
      return ["Aelion", "Caelith", "Elandor", "Faelar", "Ithrien", "Lethariel", "Mirthal", "Naerion", "Sylas", "Thalos", "Vaelor", "Zerath"];
    case "dwarf":
      return ["Bromli", "Kazrin", "Morgran", "Orsik", "Darrak", "Helvor", "Kragin", "Tordek", "Baldrik", "Einar", "Farin", "Gromli"];
    case "orc":
      return ["Grash", "Mogka", "Ruk", "Urgash", "Drog", "Karg", "Thok", "Vorlag", "Brakka", "Zorag", "Hesk", "Groma"];
    case "halfling":
      return ["Milo", "Tobin", "Wilbur", "Benny", "Calder", "Dodkin", "Ernie", "Nib", "Odo", "Quinby", "Roscoe", "Tam"];
    case "goblin":
      return ["Snix", "Grib", "Nackle", "Zib", "Krik", "Piv", "Yazz", "Rix", "Tack", "Vex", "Jikk", "Mog"];
  }
}

export function femaleNames(race: Race): string[] {
  switch (race) {
    case "human":
      return ["Alys", "Brenna", "Catrin", "Elspeth", "Freya", "Isolde", "Jocelyn", "Maeve", "Nesta", "Odette", "Petra", "Rosamund", "Sybil", "Tilda", "Winifred", "Anwen"];
    case "elf":
      return ["Aeris", "Elowen", "Liriel", "Miriel", "Naivara", "Sylvara", "Thessara", "Vaelith", "Yselle", "Calariel", "Seralyn", "Ithrel"];
    case "dwarf":
      return ["Bruni", "Dagna", "Helga", "Karga", "Lifa", "Morra", "Thrina", "Verna", "Yurga", "Astrid", "Nessa", "Runa"];
    case "orc":
      return ["Dregha", "Sharna", "Ugra", "Vraka", "Lazga", "Roga", "Thokka", "Vurma", "Hekka", "Brugni"];
    case "halfling":
      return ["Daisy", "Nell", "Posy", "Lila", "Biri", "Cora", "Willa", "Tansy", "Marigold", "Fern", "Pansy", "Clover"];
    case "goblin":
      return ["Nika", "Snikka", "Grippa", "Mottle", "Kree", "Pixa", "Zarla", "Yib", "Spack", "Trikki"];
  }
}

export function houses(race: Race): string[] {
  switch (race) {
    case "human":
      return ["Ashford", "Blackwood", "Dunley", "Harwick", "Kingsley", "Pell", "Redfern", "Shaw", "Underwood", "Voss", "Whitmore", "Yorke"];
    case "elf":
      return ["Silverbough", "Nightbloom", "Moonwell", "Starhollow", "Whitebirch", "Dewlight", "Amberleaf", "Frostsong"];
    case "dwarf":
      return ["Copperbrow", "Deepdelve", "Stonehand", "Goldmantle", "Flintbeard", "Anvilborn", "Coalbraid", "Hammervein", "Bronzebeard", "Ironvein"];
    case "orc":
      return ["Ashmaw", "Blacktusk", "Hillfang", "Redfang", "Ironjaw", "Stonehide", "Cinderborn", "Wolfnotch"];
    case "halfling":
      return ["Bramblefoot", "Greenbottle", "Tealeaf", "Honeyhill", "Seedpod", "Meadowlark", "Buttonwood", "Cherrycask", "Applewhistle", "Puddlebrook"];
    case "goblin":
      return ["Rustnail", "Quickfinger", "Mudcap", "Ratwire", "Sootpocket", "Glassfang", "Barrelbite", "Wicktooth"];
  }
}

export function settlementNames(terrain: Terrain): string[] {
  switch (terrain) {
    case "plains":
      return ["Greenbarrow", "Wheatford", "Goldmead", "Sunhollow", "Oakford", "Ryefield", "Millhaven", "Larkspire"];
    case "forest":
      return ["Silverglen", "Thornwood", "Hollydeep", "Ashveil", "Brackenholt", "Mossgate", "Fernwake", "Yewholt"];
    case "hills":
      return ["Highbarrow", "Redcairn", "Windridge", "Flintwatch", "Barrowdown", "Hawkridge", "Ambercairn", "Stoatfell"];
    case "mountains":
      return ["Stonevault", "Irondeep", "Coldspire", "Grimhold", "Anvilrest", "Frostgate", "Coppergate", "Deeprill"];
    case "marsh":
      return ["Muckfen", "Reedwater", "Greybog", "Siltmere", "Foghollow", "Blackreed", "Leechpool", "Marshend"];
    case "coast":
      return ["Saltmere", "Tidewatch", "Greyharbor", "Shellbay", "Stormbreak", "Fisherholme", "Keelwick", "Foamreach"];
  }
}
