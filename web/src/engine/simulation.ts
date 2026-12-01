import {
  GOODS,
  RACES,
  type Bond,
  type ChronicleEntry,
  type Good,
  type Person,
  type Race,
  type Region,
  type Season,
  type Settlement,
  appetite,
  baselineAttitude,
  bondLabel,
  goodLabel,
  lifeStage,
  loyaltyInertia,
  loyaltyTarget,
  productionPercent,
  raceAdjective,
  racePlural,
  raceSingular,
  rankLabel,
  refreshedBond,
  safetyRecovery,
  seasonLabel,
  traitProduction,
  baseYield,
  baselineOpinion,
  nextSeason,
  terrainLabel,
} from "./data";
import { SeededRNG, clampInt, idiv } from "./rng";
import { generateWorld } from "./world";

export const EVENT_KINDS = [
  "banditRaid",
  "harvestFailure",
  "feud",
  "wedding",
  "plague",
  "racialTension",
  "allianceFeast",
  "mineCollapse",
  "groveBlessing",
  "goblinTheft",
  "orcMuster",
  "halflingFestival",
  "dwarvenGrudge",
  "elvenTithe",
  "humanCharter",
  "bountifulHunt",
] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

const WILD: readonly string[] = ["forest", "hills", "marsh", "mountains"];

export class Simulation {
  readonly seed: bigint;
  year = 1;
  season: Season = "spring";
  stepsTaken = 0;
  readonly rulingRace: Race;
  readonly realmName: string;
  readonly realmTitle: string;
  regions: Region[];
  settlements: Settlement[];
  people: Person[];
  chronicle: ChronicleEntry[] = [];
  rng: SeededRNG;
  nextChronicleID = 0;
  suppressProduction = false;
  suppressEvents = false;

  constructor(seed: bigint) {
    const rng = new SeededRNG(seed);
    const world = generateWorld(rng);
    this.seed = seed;
    this.rulingRace = world.rulingRace;
    this.realmName = world.realmName;
    this.realmTitle = world.realmTitle;
    this.regions = world.regions;
    this.settlements = world.settlements;
    this.people = world.people;
    this.rng = rng;
    this.record(world.opening);
  }

  get ruler(): Person | undefined {
    return this.people.find((person) => person.isRuler);
  }

  person(id: number): Person | undefined {
    return this.people.find((person) => person.id === id);
  }

  settlement(id: number): Settlement | undefined {
    return this.settlements.find((settlement) => settlement.id === id);
  }

  residents(settlementID: number): Person[] {
    return this.people
      .filter((person) => person.homeSettlementID === settlementID)
      .sort((lhs, rhs) => {
        if (lhs.isRuler !== rhs.isRuler) return lhs.isRuler ? -1 : 1;
        if (lhs.isNoble !== rhs.isNoble) return lhs.isNoble ? -1 : 1;
        if (lhs.name !== rhs.name) return lhs.name < rhs.name ? -1 : 1;
        return lhs.id - rhs.id;
      });
  }

  territory(settlementID: number): Region[] {
    return this.regions
      .filter((region) => region.settlementID === settlementID)
      .sort((lhs, rhs) => (lhs.r !== rhs.r ? lhs.r - rhs.r : lhs.q - rhs.q));
  }

  population(race: Race): number {
    return this.people.reduce((count, person) => count + (person.race === race ? 1 : 0), 0);
  }

  total(good: Good): number {
    return this.settlements.reduce((sum, settlement) => sum + settlement.stockpile.amount(good), 0);
  }

  step(): void {
    this.runEconomy();
    this.updateNeeds();
    this.driftRelations();
    if (!this.suppressEvents) this.resolveEvents();
    const leaving = this.season;
    this.season = nextSeason(this.season);
    if (leaving === "winter") {
      this.year += 1;
      for (const person of this.people) person.age += 1;
    }
    this.stepsTaken += 1;
  }

  chronicleText(): string {
    return this.chronicle
      .map((entry) => `${seasonLabel(entry.season)}, Year ${entry.year}: ${entry.text}`)
      .join("\n");
  }

  summaryText(): string {
    const lines: string[] = [];
    lines.push(`Now: ${seasonLabel(this.season)}, Year ${this.year}`);
    lines.push(`Seasons resolved: ${this.stepsTaken}`);
    lines.push("Population:");
    for (const race of RACES) lines.push(`  ${racePlural(race)}: ${this.population(race)}`);
    const count = Math.max(1, this.people.length);
    const food = idiv(
      this.people.reduce((sum, person) => sum + person.needs.food, 0),
      count,
    );
    const safety = idiv(
      this.people.reduce((sum, person) => sum + person.needs.safety, 0),
      count,
    );
    const loyalty = idiv(
      this.people.reduce((sum, person) => sum + person.needs.loyalty, 0),
      count,
    );
    lines.push(`Average needs: food ${food}, safety ${safety}, loyalty ${loyalty}`);
    lines.push("Stockpiles:");
    for (const settlement of this.settlements) {
      const bits = GOODS.map((good) => `${goodLabel(good).toLowerCase()} ${settlement.stockpile.amount(good)}`);
      const capital = settlement.isCapital ? " (capital)" : "";
      const hunger = settlement.hungry ? " [hungry]" : "";
      lines.push(`  ${settlement.name}${capital}${hunger}: ${bits.join(", ")}`);
    }
    const grievance = this.sharpestGrievance();
    if (grievance) lines.push(`Sharpest grievance: ${grievance}`);
    const bond = this.warmestBond();
    if (bond) lines.push(`Warmest bond: ${bond}`);
    return lines.join("\n");
  }

  fullReport(): string {
    const lines: string[] = [];
    lines.push(this.realmTitle.charAt(0).toUpperCase() + this.realmTitle.slice(1));
    lines.push(`Ruling race: ${racePlural(this.rulingRace)}`);
    if (this.ruler) lines.push(`${rankLabel(this.ruler)} ${this.ruler.name}`);
    lines.push(`Seed: ${this.seed.toString()}`);
    lines.push(`Souls: ${this.people.length}`);
    lines.push("");
    lines.push("--- Chronicle ---");
    lines.push(this.chronicleText());
    lines.push("");
    lines.push("--- Summary ---");
    lines.push(this.summaryText());
    return lines.join("\n");
  }

  record(text: string): void {
    this.chronicle.push({ id: this.nextChronicleID, year: this.year, season: this.season, text });
    this.nextChronicleID += 1;
  }

  personIndex(id: number): number | undefined {
    const index = this.people.findIndex((person) => person.id === id);
    return index >= 0 ? index : undefined;
  }

  settlementIndex(id: number): number | undefined {
    const index = this.settlements.findIndex((settlement) => settlement.id === id);
    return index >= 0 ? index : undefined;
  }

  changeNeeds(index: number, food = 0, safety = 0, loyalty = 0): void {
    const needs = this.people[index].needs;
    needs.food = clampInt(needs.food + food, 0, 100);
    needs.safety = clampInt(needs.safety + safety, 0, 100);
    needs.loyalty = clampInt(needs.loyalty + loyalty, 0, 100);
  }

  changeOpinion(index: number, otherID: number, delta: number): { becameRival: boolean; becameFriend: boolean } {
    const relation = this.people[index].relations.get(otherID) ?? { opinion: 0, kind: "acquaintance" as Bond };
    const before = relation.opinion;
    const oldKind = relation.kind;
    relation.opinion = clampInt(before + delta, -100, 100);
    relation.kind = refreshedBond(relation.kind, relation.opinion);
    this.people[index].relations.set(otherID, relation);
    return {
      becameRival: oldKind !== "rival" && relation.kind === "rival",
      becameFriend: oldKind !== "friend" && relation.kind === "friend",
    };
  }

  setRelation(index: number, otherID: number, opinion: number, kind: Bond): void {
    this.people[index].relations.set(otherID, { opinion: clampInt(opinion, -100, 100), kind });
  }

  name(id: number): string {
    return this.person(id)?.name ?? "someone";
  }

  settlementName(id: number): string {
    return this.settlement(id)?.name ?? "a nameless holding";
  }

  testingSetStock(settlementID: number, good: Good, amount: number): void {
    const index = this.settlementIndex(settlementID);
    if (index === undefined) return;
    this.settlements[index].stockpile.set(good, amount);
  }

  testingFoodYield(settlementID: number, season: Season): number {
    const settlement = this.settlement(settlementID);
    if (!settlement) return 0;
    const tools = settlement.stockpile.amount("tools") > 0;
    return this.yields(settlement, season, tools).food;
  }

  testingFire(kind: EventKind): void {
    this.fire(kind);
  }

  eligibleWeddingPairs(): [number, number][] {
    const pairs: [number, number][] = [];
    const homes = [...new Set(this.people.map((person) => person.homeSettlementID))].sort((a, b) => a - b);
    for (const home of homes) {
      const adults = this.people
        .map((_, index) => index)
        .filter(
          (index) =>
            this.people[index].homeSettlementID === home &&
            lifeStage(this.people[index]) !== "youth" &&
            this.people[index].spouseID === null,
        );
      for (const left of adults) {
        for (const right of adults) {
          if (right <= left) continue;
          if (this.people[left].kinIDs.includes(this.people[right].id)) continue;
          pairs.push([left, right]);
        }
      }
    }
    return pairs;
  }

  private seasonFactor(good: Good, season: Season): number {
    if (good === "food" && season === "spring") return 75;
    if (good === "food" && season === "summer") return 115;
    if (good === "food" && season === "autumn") return 145;
    if (good === "food" && season === "winter") return 40;
    if (good === "herbs" && season === "winter") return 45;
    if (good === "herbs" && season === "spring") return 80;
    if (good === "herbs") return 110;
    if (good === "wood" && season === "winter") return 70;
    if (good === "wood") return 100;
    return 100;
  }

  private yields(settlement: Settlement, season: Season, tools: boolean): Record<Good, number> {
    const totals: Record<Good, number> = { food: 0, wood: 0, stone: 0, ore: 0, tools: 0, herbs: 0 };
    const lands = this.regions.filter((region) => region.settlementID === settlement.id);
    const folk = this.people.filter((person) => person.homeSettlementID === settlement.id);
    for (const land of lands) {
      for (const good of GOODS) {
        const base = baseYield(land.terrain, good);
        if (base <= 0) continue;
        let scaled = idiv(base * this.seasonFactor(good, season) + 50, 100);
        if (good === "food" && scaled < 1) scaled = 1;
        totals[good] += scaled;
      }
    }
    const bump = (good: Good, percent: number) => {
      totals[good] = Math.max(0, idiv(totals[good] * (100 + percent), 100));
    };
    bump("food", Math.min(50, folk.filter((person) => person.role === "farmer").length * 12));
    const foresters = folk.filter((person) => person.role === "forester").length;
    bump("wood", Math.min(40, foresters * 15));
    bump("herbs", Math.min(30, foresters * 10));
    const miners = folk.filter((person) => person.role === "miner").length;
    bump("stone", Math.min(50, miners * 15));
    bump("ore", Math.min(50, miners * 15));
    const hunters = folk.filter((person) => person.role === "hunter" || person.traits.includes("hunter")).length;
    if (lands.some((land) => WILD.includes(land.terrain))) bump("food", Math.min(30, hunters * 12));
    if (folk.length > 0) {
      for (const good of GOODS) {
        const sum = folk.reduce((partial, person) => partial + productionPercent(person.race, good) + traitProduction(person, good), 0);
        bump(good, idiv(sum, folk.length));
      }
    }
    if (tools) {
      for (const good of GOODS) {
        if (good !== "tools") bump(good, 15);
      }
    }
    return totals;
  }

  private runEconomy(): void {
    if (!this.suppressProduction) {
      const pending: Record<Good, number>[] = [];
      const useTool: boolean[] = [];
      for (const settlement of this.settlements) {
        const tools = settlement.stockpile.amount("tools") > 0;
        useTool.push(tools);
        pending.push(this.yields(settlement, this.season, tools));
      }
      for (let index = 0; index < this.settlements.length; index++) {
        if (useTool[index]) this.settlements[index].stockpile.remove("tools", 1);
        for (const good of GOODS) this.settlements[index].stockpile.add(good, pending[index][good]);
        this.craft(index);
      }
      this.collectTithe();
    }
    this.consumeFood();
  }

  private craft(index: number): void {
    const settlementID = this.settlements[index].id;
    const crafters = this.people
      .filter(
        (person) =>
          person.homeSettlementID === settlementID && (person.role === "crafter" || person.traits.includes("smith")),
      )
      .sort((a, b) => a.id - b.id);
    for (const crafter of crafters) {
      const woodCost = crafter.race === "goblin" ? 1 : crafter.race === "dwarf" ? 3 : 2;
      const oreCost = crafter.race === "dwarf" ? 2 : 1;
      const made = crafter.race === "dwarf" ? 2 : 1;
      if (this.settlements[index].stockpile.amount("wood") < woodCost) continue;
      if (this.settlements[index].stockpile.amount("ore") < oreCost) continue;
      this.settlements[index].stockpile.remove("wood", woodCost);
      this.settlements[index].stockpile.remove("ore", oreCost);
      this.settlements[index].stockpile.add("tools", made);
    }
  }

  private collectTithe(): void {
    const capitalIndex = this.settlements.findIndex((settlement) => settlement.isCapital);
    if (capitalIndex < 0) return;
    for (let index = 0; index < this.settlements.length; index++) {
      if (this.settlements[index].isCapital) continue;
      const settlementID = this.settlements[index].id;
      const need = this.people.reduce(
        (partial, person) => partial + (person.homeSettlementID === settlementID ? appetite(person.race) : 0),
        0,
      );
      const reserve = need * 2;
      const surplus = Math.max(0, this.settlements[index].stockpile.amount("food") - reserve);
      const tithe = idiv(surplus * 12, 100);
      if (tithe <= 0) continue;
      const taken = this.settlements[index].stockpile.remove("food", tithe);
      this.settlements[capitalIndex].stockpile.add("food", taken);
    }
  }

  private consumeFood(): void {
    for (let index = 0; index < this.settlements.length; index++) {
      const settlementID = this.settlements[index].id;
      const folk = this.people.map((_, personIndex) => personIndex).filter((personIndex) => this.people[personIndex].homeSettlementID === settlementID);
      const need = folk.reduce((sum, personIndex) => sum + appetite(this.people[personIndex].race), 0);
      if (need <= 0) continue;
      const have = this.settlements[index].stockpile.amount("food");
      if (have >= need) {
        this.settlements[index].stockpile.remove("food", need);
        const left = this.settlements[index].stockpile.amount("food");
        const seasonsLeft = idiv(left, need);
        let target: number;
        if (seasonsLeft >= 8) target = 86;
        else if (seasonsLeft >= 4) target = 74;
        else if (seasonsLeft >= 2) target = 62;
        else target = 50;
        for (const personIndex of folk) {
          const current = this.people[personIndex].needs.food;
          const diff = target - current;
          if (diff !== 0) {
            const step = Math.max(1, idiv(Math.abs(diff), 3));
            this.people[personIndex].needs.food = clampInt(current + (diff > 0 ? step : -step), 0, 100);
          }
        }
        if (this.settlements[index].hungry && this.settlements[index].stockpile.amount("food") >= need) {
          this.settlements[index].hungry = false;
          this.record(`Bread is back in ${this.settlements[index].name}. The worst of the hunger has passed.`);
        }
      } else {
        this.settlements[index].stockpile.remove("food", have);
        const missingPct = idiv((need - have) * 100, need);
        const drop = 6 + idiv(missingPct, 8);
        for (const personIndex of folk) {
          this.people[personIndex].needs.food = clampInt(this.people[personIndex].needs.food - drop, 0, 100);
          if (this.people[personIndex].race === "dwarf") {
            this.people[personIndex].needs.loyalty = clampInt(this.people[personIndex].needs.loyalty - 2, 0, 100);
          }
          if (this.people[personIndex].race === "halfling") {
            this.people[personIndex].needs.safety = clampInt(this.people[personIndex].needs.safety - 1, 0, 100);
          }
        }
        if (!this.settlements[index].hungry) {
          this.settlements[index].hungry = true;
          this.record(this.hungerLine(index, folk));
        }
      }
    }
  }

  private hungerLine(settlementIndex: number, folk: number[]): string {
    const town = this.settlements[settlementIndex].name;
    let hungriest: number | undefined;
    for (const personIndex of folk) {
      if (hungriest === undefined) {
        hungriest = personIndex;
        continue;
      }
      const leftFood = this.people[personIndex].needs.food;
      const bestFood = this.people[hungriest].needs.food;
      if (leftFood < bestFood || (leftFood === bestFood && this.people[personIndex].id < this.people[hungriest].id)) {
        hungriest = personIndex;
      }
    }
    if (hungriest === undefined) return `The granary at ${town} ran short.`;
    const person = this.people[hungriest];
    let line = `The granary at ${town} ran short. ${person.name} went to bed unfed.`;
    switch (person.race) {
      case "dwarf":
        line += " A hungry dwarf starts a grudge without meaning to.";
        break;
      case "goblin":
        line += ` ${person.name} was seen measuring the neighbors' sacks.`;
        break;
      case "orc":
        line += " Empty pots make orcs look at the road.";
        break;
      case "elf":
        line += " The elves called it a poor season for guests.";
        break;
      case "halfling":
        line += " For a halfling, an empty pantry is a kind of fear.";
        break;
      case "human":
        line += " Talk in the lane turned to the crown's tithe.";
        break;
    }
    return line;
  }

  private updateNeeds(): void {
    const rulerID = this.ruler?.id;
    for (let index = 0; index < this.people.length; index++) {
      let safetyDelta = safetyRecovery(this.people[index].race) - 1;
      const home = this.people[index].homeSettlementID;
      const hasCaptain = this.people.some((person) => person.homeSettlementID === home && person.role === "captain");
      if (hasCaptain) safetyDelta += 1;
      const settlement = this.settlement(home);
      if (settlement) {
        const region = this.regions.find((item) => item.id === settlement.regionID);
        if (region) {
          if (region.terrain === "marsh") safetyDelta -= 1;
          if (region.terrain === "mountains") safetyDelta += 1;
        }
      }
      if (this.people[index].traits.includes("brave")) safetyDelta += 1;
      if (this.people[index].traits.includes("craven")) safetyDelta -= 1;
      if (this.people[index].needs.food < 28) safetyDelta -= 2;
      this.people[index].needs.safety = clampInt(this.people[index].needs.safety + safetyDelta, 0, 100);

      let opinion: number | null = null;
      if (rulerID !== undefined && this.people[index].id !== rulerID) {
        opinion = this.people[index].relations.get(rulerID)?.opinion ?? null;
      }
      const target = loyaltyTarget(this.people[index], this.rulingRace, opinion);
      const diff = target - this.people[index].needs.loyalty;
      if (diff !== 0) {
        const inertia = Math.max(1, loyaltyInertia(this.people[index].race));
        const step = Math.max(1, idiv(Math.abs(diff), inertia));
        this.people[index].needs.loyalty = clampInt(
          this.people[index].needs.loyalty + (diff > 0 ? step : -step),
          0,
          100,
        );
      }
    }
  }

  private driftRelations(): void {
    if (this.people.length < 2) return;
    let logged = false;
    for (let n = 0; n < 3; n++) {
      const source = this.rng.nextInt(this.people.length);
      let target = this.rng.nextInt(this.people.length - 1);
      if (target >= source) target += 1;
      if (this.people[source].homeSettlementID !== this.people[target].homeSettlementID && this.rng.chance(60)) continue;
      let delta = 0;
      if (this.people[source].traits.includes("gregarious")) delta += 2;
      if (this.people[source].traits.includes("hotheaded") && this.rng.chance(35)) delta -= 3;
      if (this.people[source].traits.includes("generous") && this.people[target].traits.includes("generous")) delta += 1;
      const baseline = baselineOpinion(this.people[source], this.people[target]);
      const current = this.people[source].relations.get(this.people[target].id)?.opinion ?? 0;
      if (current > baseline + 18) delta -= 1;
      if (current < baseline - 18) delta += 1;
      if (delta === 0) continue;
      const result = this.changeOpinion(source, this.people[target].id, delta);
      if (!logged && result.becameRival) {
        this.record(`${this.people[source].name} now counts ${this.people[target].name} a rival.`);
        logged = true;
      } else if (!logged && result.becameFriend) {
        this.record(`${this.people[source].name} has started to call ${this.people[target].name} a friend.`);
        logged = true;
      }
    }
  }

  private sharpestGrievance(): string | undefined {
    let best: { opinion: number; from: number; toward: number } | undefined;
    for (const person of this.people) {
      const keys = [...person.relations.keys()].sort((a, b) => a - b);
      for (const otherID of keys) {
        const opinion = person.relations.get(otherID)?.opinion;
        if (opinion === undefined) continue;
        if (
          !best ||
          opinion < best.opinion ||
          (opinion === best.opinion && (person.id < best.from || (person.id === best.from && otherID < best.toward)))
        ) {
          best = { opinion, from: person.id, toward: otherID };
        }
      }
    }
    if (!best) return undefined;
    const kind = this.person(best.from)?.relations.get(best.toward)?.kind ?? "acquaintance";
    return `${this.name(best.from)} toward ${this.name(best.toward)} (${best.opinion}, ${bondLabel(kind).toLowerCase()})`;
  }

  private warmestBond(): string | undefined {
    let best: { opinion: number; from: number; toward: number } | undefined;
    for (const person of this.people) {
      const keys = [...person.relations.keys()].sort((a, b) => a - b);
      for (const otherID of keys) {
        const opinion = person.relations.get(otherID)?.opinion;
        if (opinion === undefined) continue;
        if (
          !best ||
          opinion > best.opinion ||
          (opinion === best.opinion && (person.id < best.from || (person.id === best.from && otherID < best.toward)))
        ) {
          best = { opinion, from: person.id, toward: otherID };
        }
      }
    }
    if (!best) return undefined;
    const kind = this.person(best.from)?.relations.get(best.toward)?.kind ?? "acquaintance";
    return `${this.name(best.from)} toward ${this.name(best.toward)} (${best.opinion}, ${bondLabel(kind).toLowerCase()})`;
  }

  private resolveEvents(): void {
    const roll = this.rng.nextInt(100);
    if (roll >= 74) return;
    const first = this.pickEvent(null);
    if (first) this.fire(first);
    if (roll < 18) {
      const second = this.pickEvent(first);
      if (second) this.fire(second);
    }
  }

  private pickEvent(excluding: EventKind | null): EventKind | null {
    const weighted: [EventKind, number][] = [];
    for (const kind of EVENT_KINDS) {
      if (kind === excluding) continue;
      const value = this.weight(kind);
      if (value > 0) weighted.push([kind, value]);
    }
    if (weighted.length === 0) return null;
    return this.rng.pickWeighted(weighted);
  }

  private weight(kind: EventKind): number {
    const anyHungry = this.settlements.some((settlement) => settlement.hungry);
    const lowSafety = this.averageSafety() < 48;
    switch (kind) {
      case "banditRaid":
        return 12 + (lowSafety ? 6 : 0) + (anyHungry ? 4 : 0);
      case "harvestFailure":
        return (this.season === "winter" || this.season === "spring" ? 12 : 8) + (anyHungry ? 4 : 0);
      case "feud":
        return this.people.length >= 2 ? 10 : 0;
      case "wedding":
        return this.eligibleWeddingPairs().length === 0 ? 0 : 7;
      case "plague":
        return 6;
      case "racialTension":
        return 8 + (this.hasMixedSettlement() ? 6 : 0) + (this.minorityUnrest() ? 6 : 0);
      case "allianceFeast":
        return 7;
      case "mineCollapse":
        return 6;
      case "groveBlessing":
        return this.people.some((person) => person.race === "elf") ? 6 : 0;
      case "goblinTheft":
        return this.people.some((person) => person.race === "goblin") ? 9 : 0;
      case "orcMuster":
        return this.people.some((person) => person.race === "orc") ? 7 : 0;
      case "halflingFestival":
        return this.people.some((person) => person.race === "halfling") ? 7 : 0;
      case "dwarvenGrudge":
        return this.people.some((person) => person.race === "dwarf") && this.people.length >= 2 ? 7 : 0;
      case "elvenTithe":
        return this.people.some((person) => person.race === "elf") ? 6 : 0;
      case "humanCharter":
        return this.people.some((person) => person.race === "human") ? 5 : 0;
      case "bountifulHunt":
        return 8;
    }
  }

  private fire(kind: EventKind): void {
    switch (kind) {
      case "banditRaid":
        this.fireBanditRaid();
        break;
      case "harvestFailure":
        this.fireHarvestFailure();
        break;
      case "feud":
        this.fireFeud();
        break;
      case "wedding":
        this.fireWedding();
        break;
      case "plague":
        this.firePlague();
        break;
      case "racialTension":
        this.fireRacialTension();
        break;
      case "allianceFeast":
        this.fireAllianceFeast();
        break;
      case "mineCollapse":
        this.fireMineCollapse();
        break;
      case "groveBlessing":
        this.fireGroveBlessing();
        break;
      case "goblinTheft":
        this.fireGoblinTheft();
        break;
      case "orcMuster":
        this.fireOrcMuster();
        break;
      case "halflingFestival":
        this.fireHalflingFestival();
        break;
      case "dwarvenGrudge":
        this.fireDwarvenGrudge();
        break;
      case "elvenTithe":
        this.fireElvenTithe();
        break;
      case "humanCharter":
        this.fireHumanCharter();
        break;
      case "bountifulHunt":
        this.fireBountifulHunt();
        break;
    }
  }

  private fireBanditRaid(): void {
    const settlement = this.randomSettlement();
    if (!settlement) return;
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const food = this.settlements[index].stockpile.remove("food", 8 + this.rng.int(0, 18));
    const tools = this.settlements[index].stockpile.remove("tools", this.rng.int(0, 3));
    const wood = this.settlements[index].stockpile.remove("wood", this.rng.int(0, 6));
    const captain = this.people.find((person) => person.homeSettlementID === settlement.id && person.role === "captain");
    this.affectResidents(settlement.id, 0, captain ? -9 : -16, -4);
    const loot = this.listGoods([
      ["food", food],
      ["tools", tools],
      ["wood", wood],
    ]);
    let line = `Bandits struck ${settlement.name}`;
    if (food + tools + wood === 0) line += " and found the stores already bare. They still bloodied the watch.";
    else line += ` and made off with ${loot}.`;
    if (captain) {
      line += captain.race === "orc" ? ` ${captain.name} met them with a spear-wall.` : ` ${captain.name} held the lane.`;
    } else {
      line += this.rng.pick([
        " There was no captain on the wall.",
        " The watch was only a scatter of laborers.",
        " Nobody had been set to guard the gate.",
      ]);
    }
    const shaken = this.residents(settlement.id).reduce<Person | undefined>((best, person) => {
      if (!best || person.needs.safety < best.needs.safety) return person;
      return best;
    }, undefined);
    if (shaken) line += ` ${shaken.name} has not slept since.`;
    this.record(line);
  }

  private fireHarvestFailure(): void {
    const settlement = this.randomSettlement();
    if (!settlement) return;
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const before = this.settlements[index].stockpile.amount("food");
    const loss = Math.max(idiv(before, 2), before > 0 ? 1 : 0);
    this.settlements[index].stockpile.remove("food", loss);
    this.affectResidents(settlement.id, -10, 0, -3);
    const left = this.settlements[index].stockpile.amount("food");
    const terrainName = this.regions.find((region) => region.id === settlement.regionID)?.terrain;
    const terrain = terrainName ? terrainLabel(terrainName).toLowerCase() : "fields";
    this.record(
      `Blight took the ${seasonLabel(this.season).toLowerCase()} ${terrain} of ${settlement.name}. The granary lost ${loss} food and now holds ${left}.`,
    );
  }

  private fireFeud(): void {
    const pair = this.feudPair();
    if (!pair) return;
    const drop = 16 + this.rng.int(0, 12);
    this.changeOpinion(pair[0], this.people[pair[1]].id, -drop);
    this.changeOpinion(pair[1], this.people[pair[0]].id, -drop);
    if (this.people[pair[0]].isNoble || this.people[pair[1]].isNoble) {
      this.changeNeeds(pair[0], 0, 0, -3);
      this.changeNeeds(pair[1], 0, 0, -3);
    }
    const insult = this.insult(this.people[pair[1]].race);
    const homeA = this.settlementName(this.people[pair[0]].homeSettlementID);
    const homeB = this.settlementName(this.people[pair[1]].homeSettlementID);
    if (this.people[pair[0]].homeSettlementID === this.people[pair[1]].homeSettlementID) {
      this.record(
        `${this.people[pair[0]].name} called ${this.people[pair[1]].name} a ${insult}. Words became a feud, and ${homeA} has started to take sides.`,
      );
    } else {
      this.record(
        `${this.people[pair[0]].name} of ${homeA} called ${this.people[pair[1]].name} of ${homeB} a ${insult}. The two are at feud.`,
      );
    }
  }

  private fireWedding(): void {
    const pair = this.weddingPair();
    if (!pair) return;
    const left = pair[0];
    const right = pair[1];
    const leftID = this.people[left].id;
    const rightID = this.people[right].id;
    this.people[left].spouseID = rightID;
    this.people[right].spouseID = leftID;
    const leftOpinion = Math.max(this.people[left].relations.get(rightID)?.opinion ?? 0, 74);
    const rightOpinion = Math.max(this.people[right].relations.get(leftID)?.opinion ?? 0, 74);
    this.setRelation(left, rightID, leftOpinion, "spouse");
    this.setRelation(right, leftID, rightOpinion, "spouse");
    this.changeNeeds(left, 0, 0, 3);
    this.changeNeeds(right, 0, 0, 3);
    const stay = this.weddingStayIndex(left, right);
    const move = stay === left ? right : left;
    const townID = this.people[stay].homeSettlementID;
    this.people[move].homeSettlementID = townID;
    let line = `${this.people[left].name} and ${this.people[right].name} were wed at ${this.settlementName(townID)}.`;
    if (this.people[left].race !== this.people[right].race) {
      line += ` A ${raceSingular(this.people[left].race)} and a ${raceSingular(this.people[right].race)} shared the cup, and not every bench cheered.`;
    } else {
      line += ` Their ${raceAdjective(this.people[left].race)} kin drank until the torches leaned.`;
    }
    this.record(line);
  }

  private firePlague(): void {
    const settlement = this.randomSettlement();
    if (!settlement) return;
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const herbs = this.settlements[index].stockpile.remove("herbs", Math.min(4, this.settlements[index].stockpile.amount("herbs")));
    const soothed = herbs >= 3;
    const forest = this.territory(settlement.id).some((region) => region.terrain === "forest");
    const folk = this.people.map((_, personIndex) => personIndex).filter((personIndex) => this.people[personIndex].homeSettlementID === settlement.id);
    const sickNames: string[] = [];
    for (const personIndex of folk) {
      let safety = soothed ? -6 : -12;
      let food = soothed ? -4 : -8;
      if (this.people[personIndex].race === "orc") {
        safety = idiv(safety, 2);
        food = idiv(food, 2);
      }
      if (this.people[personIndex].race === "elf" && forest) safety = idiv(safety, 2);
      this.changeNeeds(personIndex, food, safety, soothed ? -1 : -3);
      if (sickNames.length < 2) sickNames.push(this.people[personIndex].name);
    }
    const named = sickNames.length === 0 ? "the lanes" : sickNames.join(" and ");
    let line = `Fever walked through ${settlement.name}. ${named} sickened.`;
    line += soothed ? ` Smoke of ${herbs} herbs cut the worst of it.` : " The herb stores were empty.";
    if (folk.some((personIndex) => this.people[personIndex].race === "orc")) line += " The orcs shook it off faster than the rest.";
    if (forest && folk.some((personIndex) => this.people[personIndex].race === "elf")) {
      line += " Elves sealed the grove paths and suffered less.";
    }
    this.record(line);
  }

  private fireRacialTension(): void {
    const scene = this.tensionScene();
    if (!scene) return;
    const drop = 12 + this.rng.int(0, 8);
    const folk = this.people.map((_, index) => index).filter((index) => this.people[index].homeSettlementID === scene.settlementID);
    for (const source of folk) {
      if (this.people[source].race !== scene.a) continue;
      for (const target of folk) {
        if (this.people[target].race !== scene.b) continue;
        this.changeOpinion(source, this.people[target].id, -drop);
      }
      if (this.people[source].race !== this.rulingRace) this.changeNeeds(source, 0, 0, -6);
    }
    for (const source of folk) {
      if (this.people[source].race !== scene.b) continue;
      for (const target of folk) {
        if (this.people[target].race !== scene.a) continue;
        this.changeOpinion(source, this.people[target].id, -drop);
      }
      if (this.people[source].race !== this.rulingRace) this.changeNeeds(source, 0, 0, -6);
    }
    let line = `In ${this.settlementName(scene.settlementID)}, ${racePlural(scene.a).toLowerCase()} and ${racePlural(scene.b).toLowerCase()} refused to share a well.`;
    line +=
      scene.a === this.rulingRace || scene.b === this.rulingRace
        ? ` The ${raceAdjective(this.rulingRace)} crown was cursed by name.`
        : " Old hate needs little fuel.";
    this.record(line);
  }

  private fireAllianceFeast(): void {
    const settlement = this.randomSettlement();
    if (!settlement) return;
    const races = this.racesIn(settlement.id);
    const foodEach = Math.max(1, this.people.filter((person) => person.homeSettlementID === settlement.id).length);
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const spent = this.settlements[index].stockpile.remove("food", foodEach);
    const thin = spent < foodEach;
    const chosen = races.slice(0, 2);
    if (chosen.length >= 2) {
      const folk = this.people.map((_, personIndex) => personIndex).filter((personIndex) => this.people[personIndex].homeSettlementID === settlement.id);
      const bump = thin ? 4 : 8;
      for (const source of folk) {
        if (this.people[source].race === chosen[0] || this.people[source].race === chosen[1]) {
          this.changeNeeds(source, 0, 0, thin ? 2 : 4);
        }
      }
      for (const source of folk) {
        if (this.people[source].race !== chosen[0]) continue;
        for (const target of folk) {
          if (this.people[target].race !== chosen[1]) continue;
          this.changeOpinion(source, this.people[target].id, bump);
          this.changeOpinion(target, this.people[source].id, bump);
        }
      }
      if (thin) {
        this.record(
          `The feast at ${settlement.name} was mostly speeches. ${racePlural(chosen[0])} and ${racePlural(chosen[1]).toLowerCase()} still left less angry.`,
        );
      } else {
        this.record(
          `A feast at ${settlement.name} put ${racePlural(chosen[0]).toLowerCase()} and ${racePlural(chosen[1]).toLowerCase()} at one table. Bellies and opinions warmed.`,
        );
      }
    } else if (chosen.length === 1) {
      this.affectResidents(settlement.id, 0, 0, thin ? 2 : 5);
      this.record(
        `The ${racePlural(chosen[0]).toLowerCase()} of ${settlement.name} feasted among themselves${thin ? ", thinly" : ""}. Loyalty climbed with the songs.`,
      );
    }
  }

  private fireMineCollapse(): void {
    const preferred = this.settlements.filter((settlement) =>
      this.territory(settlement.id).some((region) => region.terrain === "mountains" || region.terrain === "hills"),
    );
    const settlement = this.rng.pick(preferred.length === 0 ? this.settlements : preferred);
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const stone = this.settlements[index].stockpile.remove("stone", 6 + this.rng.int(0, 10));
    const ore = this.settlements[index].stockpile.remove("ore", 3 + this.rng.int(0, 6));
    this.affectResidents(settlement.id, 0, -12, -2);
    const lost = this.listGoods([
      ["stone", stone],
      ["ore", ore],
    ]);
    const mined = this.territory(settlement.id).some((region) => region.terrain === "mountains" || region.terrain === "hills");
    let line = mined
      ? `A gallery under ${settlement.name} gave way. Lost in the dark: ${lost}.`
      : `A stone-slip buried the yard at ${settlement.name}. Lost in the rubble: ${lost}.`;
    const dwarf = this.people.find((person) => person.homeSettlementID === settlement.id && person.race === "dwarf");
    line += dwarf
      ? ` ${dwarf.name} swears the mountain took an insult and will answer in ore.`
      : " The diggers will not go back down this season.";
    this.record(line);
  }

  private fireGroveBlessing(): void {
    const elf = this.randomPerson("elf");
    if (!elf) return;
    const homes = this.settlements.filter((settlement) =>
      this.people.some((person) => person.homeSettlementID === settlement.id && person.race === "elf"),
    );
    const forestHomes = homes.filter((settlement) => this.territory(settlement.id).some((region) => region.terrain === "forest"));
    const pool = forestHomes.length > 0 ? forestHomes : homes.length > 0 ? homes : this.settlements;
    const settlement = this.rng.pick(pool);
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const herbs = 4 + this.rng.int(0, 4);
    const food = 6 + this.rng.int(0, 6);
    this.settlements[index].stockpile.add("herbs", herbs);
    this.settlements[index].stockpile.add("food", food);
    this.affectResidents(settlement.id, 0, 6, 0);
    this.affectResidents(settlement.id, 0, 0, 4, "elf");
    const grove = this.territory(settlement.id).some((region) => region.terrain === "forest");
    if (grove) {
      this.record(
        `${elf.name} and the elves opened the grove at ${settlement.name}. ${herbs} herbs and ${food} food came in with a strange calm.`,
      );
    } else {
      this.record(
        `${elf.name} sang the old grove-songs over ${settlement.name}. Even without a forest, ${herbs} herbs and a quieter night followed.`,
      );
    }
  }

  private fireGoblinTheft(): void {
    const thiefIndex = this.randomPersonIndex("goblin");
    if (thiefIndex === undefined) return;
    const home = this.people[thiefIndex].homeSettlementID;
    const index = this.settlementIndex(home);
    if (index === undefined) return;
    const sneaky = this.people[thiefIndex].traits.includes("scheming") && this.rng.chance(45);
    const food = this.settlements[index].stockpile.remove("food", 4 + this.rng.int(0, 10));
    const tools = sneaky ? 0 : this.settlements[index].stockpile.remove("tools", this.rng.int(0, 1));
    const town = this.settlements[index].name;
    if (sneaky) {
      this.record(
        `The goblin ${this.people[thiefIndex].name} lifted ${this.listGoods([["food", food]])} from ${town} and left only a bent nail. Nobody can prove it, and everybody knows.`,
      );
    } else {
      this.changeNeeds(thiefIndex, 0, 0, -3);
      for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
        if (this.people[personIndex].homeSettlementID !== home || personIndex === thiefIndex) continue;
        this.changeOpinion(personIndex, this.people[thiefIndex].id, -14);
      }
      let victim: number | undefined;
      for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
        if (this.people[personIndex].homeSettlementID !== home || personIndex === thiefIndex) continue;
        if (victim === undefined) {
          victim = personIndex;
          continue;
        }
        const left = this.people[personIndex].relations.get(this.people[thiefIndex].id)?.opinion ?? 0;
        const right = this.people[victim].relations.get(this.people[thiefIndex].id)?.opinion ?? 0;
        if (left < right || (left === right && this.people[personIndex].id < this.people[victim].id)) victim = personIndex;
      }
      const loot = this.listGoods([
        ["food", food],
        ["tools", tools],
      ]);
      const verb = food > 0 && tools > 0 ? "were" : "was";
      let line = `The goblin ${this.people[thiefIndex].name} was caught lightening the granary at ${town}. ${loot} ${verb} gone anyway.`;
      if (victim !== undefined) line += ` ${this.people[victim].name} will remember the hands that took it.`;
      this.record(line);
    }
  }

  private fireOrcMuster(): void {
    const leaderIndex = this.randomPersonIndex("orc");
    if (leaderIndex === undefined) return;
    const home = this.people[leaderIndex].homeSettlementID;
    const index = this.settlementIndex(home);
    if (index === undefined) return;
    const eaten = this.settlements[index].stockpile.remove("food", 3 + this.rng.int(0, 5));
    for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
      if (this.people[personIndex].homeSettlementID !== home) continue;
      if (this.people[personIndex].race === "orc") this.changeNeeds(personIndex, -2, 10, 0);
      else {
        this.changeNeeds(personIndex, 0, -4, 0);
        this.changeOpinion(personIndex, this.people[leaderIndex].id, -8);
      }
    }
    this.record(
      `The orc ${this.people[leaderIndex].name} beat the war-drum at ${this.settlements[index].name}. Orc spears made the palisade feel taller, and every other race a little smaller. The muster ate ${eaten} food.`,
    );
  }

  private fireHalflingFestival(): void {
    const hostIndex = this.randomPersonIndex("halfling");
    if (hostIndex === undefined) return;
    const home = this.people[hostIndex].homeSettlementID;
    const index = this.settlementIndex(home);
    if (index === undefined) return;
    const folkCount = this.people.filter((person) => person.homeSettlementID === home).length;
    const spent = this.settlements[index].stockpile.remove("food", Math.max(2, folkCount));
    const thin = spent < folkCount;
    const folk = this.people.map((_, personIndex) => personIndex).filter((personIndex) => this.people[personIndex].homeSettlementID === home);
    const bump = thin ? 2 : 4;
    for (const source of folk) {
      this.changeNeeds(source, 0, 2, thin ? 2 : 6);
      for (const target of folk) {
        if (this.people[target].id <= this.people[source].id) continue;
        this.changeOpinion(source, this.people[target].id, bump);
        this.changeOpinion(target, this.people[source].id, bump);
      }
    }
    const rulerWord = raceAdjective(this.rulingRace);
    if (thin) {
      this.record(
        `The halfling ${this.people[hostIndex].name} tried to lay a table at ${this.settlements[index].name}, but the cellars were already scraped. The ${rulerWord} toast was polite and short.`,
      );
    } else {
      this.record(
        `The halfling ${this.people[hostIndex].name} laid out tables at ${this.settlements[index].name} until even the ${rulerWord} toast was sincere. The cellars noticed.`,
      );
    }
  }

  private fireDwarvenGrudge(): void {
    const dwarfIndex = this.randomPersonIndex("dwarf");
    if (dwarfIndex === undefined) return;
    const dwarfID = this.people[dwarfIndex].id;
    const homeFolk = this.people
      .map((_, index) => index)
      .filter((index) => this.people[index].homeSettlementID === this.people[dwarfIndex].homeSettlementID && index !== dwarfIndex);
    const pool = homeFolk.length === 0 ? this.people.map((_, index) => index).filter((index) => index !== dwarfIndex) : homeFolk;
    let target: number | undefined;
    for (const personIndex of pool) {
      if (target === undefined) {
        target = personIndex;
        continue;
      }
      const left = this.people[dwarfIndex].relations.get(this.people[personIndex].id)?.opinion ?? 0;
      const right = this.people[dwarfIndex].relations.get(this.people[target].id)?.opinion ?? 0;
      if (left < right || (left === right && this.people[personIndex].id < this.people[target].id)) target = personIndex;
    }
    if (target === undefined) return;
    this.changeOpinion(dwarfIndex, this.people[target].id, -20);
    this.changeOpinion(target, dwarfID, -8);
    const homeIndex = this.settlementIndex(this.people[dwarfIndex].homeSettlementID);
    if (homeIndex !== undefined) {
      this.settlements[homeIndex].stockpile.add("stone", 4);
      this.settlements[homeIndex].stockpile.add("ore", 2);
    }
    this.record(
      `The dwarf ${this.people[dwarfIndex].name} cut ${this.people[target].name}'s name into the grudge-book at ${this.settlementName(this.people[dwarfIndex].homeSettlementID)}. The picks rang harder, and the hall went quiet when ${this.people[target].name} passed.`,
    );
  }

  private fireElvenTithe(): void {
    const elfIndex = this.randomPersonIndex("elf");
    if (elfIndex === undefined) return;
    const home = this.people[elfIndex].homeSettlementID;
    const index = this.settlementIndex(home);
    if (index === undefined) return;
    const town = this.settlements[index].name;
    if (this.rulingRace !== "elf") {
      const wood = this.settlements[index].stockpile.remove("wood", 4 + this.rng.int(0, 6));
      for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
        if (this.people[personIndex].homeSettlementID !== home || this.people[personIndex].race !== "elf") continue;
        this.changeNeeds(personIndex, 0, 0, -6);
        if (this.ruler && this.people[personIndex].id !== this.ruler.id) this.changeOpinion(personIndex, this.ruler.id, -8);
      }
      const rulerName = this.ruler ? `${rankLabel(this.ruler)} ${this.ruler.name}` : "the crown";
      this.record(`Elves of ${town} refused ${rulerName}'s tithe, citing grove-right. ${wood} wood spoiled in a ditch, and their loyalty cooled.`);
    } else {
      const taxed = this.settlements.filter(
        (settlement) =>
          !settlement.isCapital &&
          this.people.some((person) => person.homeSettlementID === settlement.id && person.race !== "elf"),
      );
      const elsewhere = this.settlements.filter((settlement) => !settlement.isCapital);
      const pool = taxed.length === 0 ? elsewhere : taxed;
      if (pool.length === 0) {
        this.record("The sylvan tithe was counted in the capital and then forgiven. Even elves tire of taxing themselves.");
        return;
      }
      const settlement = this.rng.pick(pool);
      const taxedIndex = this.settlementIndex(settlement.id);
      if (taxedIndex === undefined) return;
      const others = this.people
        .map((_, personIndex) => personIndex)
        .filter((personIndex) => this.people[personIndex].homeSettlementID === settlement.id && this.people[personIndex].race !== "elf");
      const food = this.settlements[taxedIndex].stockpile.remove("food", 3 + this.rng.int(0, 5));
      const capital = this.settlements.findIndex((item) => item.isCapital);
      if (capital >= 0) this.settlements[capital].stockpile.add("food", food);
      for (const personIndex of others) this.changeNeeds(personIndex, 0, 0, -4);
      for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
        if (this.people[personIndex].homeSettlementID === settlement.id && this.people[personIndex].race === "elf") {
          this.changeNeeds(personIndex, 0, 0, 3);
        }
      }
      const payer = others.length > 0 ? racePlural(this.people[others[0]].race) : "The village";
      this.record(`The sylvan tithe fell on ${settlement.name}. ${payer} paid ${food} food and muttered under the trees.`);
    }
  }

  private fireHumanCharter(): void {
    const humanHomes = this.settlements.filter((settlement) =>
      this.people.some((person) => person.homeSettlementID === settlement.id && person.race === "human"),
    );
    const settlement = this.rng.pick(humanHomes.length === 0 ? this.settlements : humanHomes);
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    this.settlements[index].stockpile.remove("food", Math.min(4, this.settlements[index].stockpile.amount("food")));
    let otherRace: Race | undefined;
    for (let personIndex = 0; personIndex < this.people.length; personIndex++) {
      if (this.people[personIndex].homeSettlementID !== settlement.id) continue;
      if (this.people[personIndex].race === "human") this.changeNeeds(personIndex, 0, 0, 8);
      else {
        this.changeNeeds(personIndex, 0, 0, -3);
        if (!otherRace) otherRace = this.people[personIndex].race;
      }
    }
    const rulerName = this.ruler ? `${rankLabel(this.ruler)} ${this.ruler.name}` : "The crown";
    let line = `${rulerName} granted ${settlement.name} a human charter. Humans cheered.`;
    if (otherRace) line += ` ${racePlural(otherRace)} read every clause twice.`;
    this.record(line);
  }

  private fireBountifulHunt(): void {
    const wild = this.settlements.filter((settlement) =>
      this.territory(settlement.id).some((region) => WILD.includes(region.terrain)),
    );
    const settlement = this.rng.pick(wild.length === 0 ? this.settlements : wild);
    const index = this.settlementIndex(settlement.id);
    if (index === undefined) return;
    const food = 8 + this.rng.int(0, 10);
    this.settlements[index].stockpile.add("food", food);
    this.affectResidents(settlement.id, 4, 2, 0);
    const hunter = this.people.find(
      (person) => person.homeSettlementID === settlement.id && (person.role === "hunter" || person.traits.includes("hunter")),
    );
    if (hunter) {
      this.record(`${hunter.name} and the hunters of ${settlement.name} brought down a great beast. The smokehouses took in ${food} food.`);
    } else {
      this.record(`Hunters out of ${settlement.name} brought down a great beast. The smokehouses took in ${food} food.`);
    }
  }

  private affectResidents(settlementID: number, food = 0, safety = 0, loyalty = 0, race?: Race): void {
    for (let index = 0; index < this.people.length; index++) {
      if (this.people[index].homeSettlementID !== settlementID) continue;
      if (race && this.people[index].race !== race) continue;
      this.changeNeeds(index, food, safety, loyalty);
    }
  }

  private randomSettlement(): Settlement | undefined {
    if (this.settlements.length === 0) return undefined;
    const copy = this.settlements.slice();
    this.rng.shuffle(copy);
    return copy[0];
  }

  private randomPerson(race: Race): Person | undefined {
    const index = this.randomPersonIndex(race);
    return index === undefined ? undefined : this.people[index];
  }

  private randomPersonIndex(race: Race): number | undefined {
    const matches = this.people.map((_, index) => index).filter((index) => this.people[index].race === race);
    if (matches.length === 0) return undefined;
    this.rng.shuffle(matches);
    return matches[0];
  }

  private averageSafety(): number {
    if (this.people.length === 0) return 0;
    return idiv(
      this.people.reduce((sum, person) => sum + person.needs.safety, 0),
      this.people.length,
    );
  }

  private hasMixedSettlement(): boolean {
    return this.settlements.some((settlement) => this.racesIn(settlement.id).length >= 2);
  }

  private minorityUnrest(): boolean {
    return this.people.some((person) => !person.isRuler && person.race !== this.rulingRace && person.needs.loyalty < 42);
  }

  private racesIn(settlementID: number): Race[] {
    const seen: Race[] = [];
    for (const person of this.people) {
      if (person.homeSettlementID !== settlementID) continue;
      if (!seen.includes(person.race)) seen.push(person.race);
    }
    return seen;
  }

  private feudPair(): [number, number] | undefined {
    const pairs: [number, number][] = [];
    const fallback: [number, number][] = [];
    for (let left = 0; left < this.people.length; left++) {
      for (let right = left + 1; right < this.people.length; right++) {
        if (this.people[left].spouseID === this.people[right].id) continue;
        fallback.push([left, right]);
        const opinion = this.people[left].relations.get(this.people[right].id)?.opinion ?? 0;
        if (opinion > -70) pairs.push([left, right]);
      }
    }
    const pool = pairs.length === 0 ? fallback : pairs;
    if (pool.length === 0) return undefined;
    this.rng.shuffle(pool);
    return pool[0];
  }

  private weddingPair(): [number, number] | undefined {
    const pairs = this.eligibleWeddingPairs();
    if (pairs.length === 0) return undefined;
    this.rng.shuffle(pairs);
    return pairs[0];
  }

  private weddingStayIndex(left: number, right: number): number {
    if (this.people[left].isRuler) return left;
    if (this.people[right].isRuler) return right;
    if (this.people[left].isNoble && !this.people[right].isNoble) return left;
    if (this.people[right].isNoble && !this.people[left].isNoble) return right;
    return this.people[left].id < this.people[right].id ? left : right;
  }

  private tensionScene(): { settlementID: number; a: Race; b: Race } | undefined {
    const scenes: { settlementID: number; a: Race; b: Race; attitude: number }[] = [];
    for (const settlement of this.settlements) {
      const local = this.racesIn(settlement.id);
      if (local.length < 2) continue;
      for (const left of local) {
        for (const right of local) {
          if (right === left) continue;
          scenes.push({
            settlementID: settlement.id,
            a: left,
            b: right,
            attitude: baselineAttitude(left, right),
          });
        }
      }
    }
    if (scenes.length === 0 && this.people.length >= 2) {
      const present = RACES.filter((race) => this.people.some((person) => person.race === race));
      if (present.length >= 2 && this.settlements[0]) {
        return { settlementID: this.settlements[0].id, a: present[0], b: present[1] };
      }
      return undefined;
    }
    const bitter = scenes.filter((scene) => scene.attitude <= -10);
    const pool = bitter.length === 0 ? scenes.slice() : bitter.slice();
    this.rng.shuffle(pool);
    const scene = pool[0];
    return { settlementID: scene.settlementID, a: scene.a, b: scene.b };
  }

  private insult(race: Race): string {
    switch (race) {
      case "human":
        return this.rng.pick(["soft-handed clerk", "tax-fed lordling", "unscarred farmer"]);
      case "elf":
        return this.rng.pick(["rootless twig", "moon-struck idler", "leaf-eared snob"]);
      case "dwarf":
        return this.rng.pick(["gold-blind mole", "tunnel rat", "beard with a grudge"]);
      case "orc":
        return this.rng.pick(["mad dog", "tusked brute", "camp raider"]);
      case "halfling":
        return this.rng.pick(["pantry thief", "soft little mayor", "pie-addled rustic"]);
      case "goblin":
        return this.rng.pick(["finger-taking sneak", "muck-born cheat", "knife-eared pest"]);
    }
  }

  private listGoods(amounts: [Good, number][]): string {
    const parts: string[] = [];
    for (const good of GOODS) {
      const amount = amounts.find((item) => item[0] === good)?.[1] ?? 0;
      if (amount > 0) parts.push(quantityPhrase(good, amount));
    }
    if (parts.length === 0) return "nothing of value";
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
    return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
  }
}

function quantityPhrase(good: Good, amount: number): string {
  if (good === "tools") return amount === 1 ? "1 tool" : `${amount} tools`;
  return `${amount} ${goodLabel(good).toLowerCase()}`;
}
