import { describe, expect, it } from "vitest";
import {
  GOODS,
  MAP_HEIGHT,
  MAP_WIDTH,
  RACES,
  SeededRNG,
  Simulation,
  baselineAttitude,
  hexDistance,
  storageCap,
  type Race,
} from "../src/engine/index";

describe("kingdom simulation", () => {
  it("matches SplitMix64", () => {
    const first = new SeededRNG(42n);
    const second = new SeededRNG(42n);
    const values: bigint[] = [];
    for (let i = 0; i < 5; i++) {
      const value = first.next();
      expect(value).toBe(second.next());
      values.push(value);
    }
    const other = new SeededRNG(43n);
    expect(values[0]).not.toBe(other.next());
    expect(values[0]).toBe(13679457532755275413n);
  });

  it("draws the ruling race first", () => {
    for (let seed = 0n; seed <= 30n; seed++) {
      const rng = new SeededRNG(seed);
      const expected = rng.pick(RACES);
      expect(new Simulation(seed).rulingRace).toBe(expected);
    }
  });

  it("varies the ruling race across seeds", () => {
    const races = new Set<Race>();
    for (let seed = 1n; seed <= 40n; seed++) races.add(new Simulation(seed).rulingRace);
    expect(races.size).toBeGreaterThanOrEqual(4);
  });

  it("builds a cast of 26 with one crown and four nobles", () => {
    for (const seed of [1n, 2n, 7n, 42n, 99n]) {
      const sim = new Simulation(seed);
      expect(sim.people.length).toBe(26);
      expect(new Set(sim.people.map((person) => person.race))).toEqual(new Set(RACES));
      const rulers = sim.people.filter((person) => person.isRuler);
      expect(rulers).toHaveLength(1);
      expect(rulers[0].race).toBe(sim.rulingRace);
      const nobles = sim.people.filter((person) => person.isNoble);
      expect(nobles).toHaveLength(4);
      expect(nobles.every((person) => person.race === sim.rulingRace)).toBe(true);
      expect(sim.population(sim.rulingRace)).toBe(11);
      for (const race of RACES) {
        if (race !== sim.rulingRace) expect(sim.population(race)).toBe(3);
      }
    }
  });

  it("keeps crown-folk more loyal than the coldest minority", () => {
    for (const seed of [3n, 8n, 15n, 42n]) {
      const sim = new Simulation(seed);
      const hostile = RACES.filter((race) => race !== sim.rulingRace).reduce((best, race) => {
        if (!best) return race;
        return baselineAttitude(race, sim.rulingRace) < baselineAttitude(best, sim.rulingRace) ? race : best;
      });
      const same = sim.people.filter((person) => person.race === sim.rulingRace && !person.isRuler && !person.isNoble);
      const other = sim.people.filter((person) => person.race === hostile);
      expect(same.length).toBeGreaterThan(0);
      expect(other.length).toBeGreaterThan(0);
      const sameAverage = average(same.map((person) => person.needs.loyalty));
      const otherAverage = average(other.map((person) => person.needs.loyalty));
      expect(sameAverage).toBeGreaterThan(otherAverage + 8);
    }
  });

  it("follows the attitude matrix in opinions", () => {
    let sameTotal = 0;
    let sameCount = 0;
    let hostileTotal = 0;
    let hostileCount = 0;
    for (let seed = 1n; seed <= 20n; seed++) {
      const sim = new Simulation(seed);
      for (const person of sim.people) {
        for (const other of sim.people) {
          if (other.id <= person.id) continue;
          const opinion = person.relations.get(other.id)?.opinion;
          if (opinion === undefined) continue;
          if (person.race === other.race) {
            sameTotal += opinion;
            sameCount += 1;
          } else if (baselineAttitude(person.race, other.race) <= -20) {
            hostileTotal += opinion;
            hostileCount += 1;
          }
        }
      }
    }
    expect(sameCount).toBeGreaterThan(0);
    expect(hostileCount).toBeGreaterThan(0);
    expect(sameTotal / sameCount).toBeGreaterThan(hostileTotal / hostileCount + 15);
  });

  it("is kind to kin and cold to enemies", () => {
    for (const race of RACES) expect(baselineAttitude(race, race)).toBeGreaterThan(0);
    expect(baselineAttitude("orc", "elf")).toBeLessThan(0);
    expect(baselineAttitude("goblin", "dwarf")).toBeLessThan(0);
    expect(baselineAttitude("dwarf", "dwarf")).toBeGreaterThan(baselineAttitude("goblin", "dwarf"));
  });

  it("maps holdings and families", () => {
    const sim = new Simulation(42n);
    expect(sim.regions).toHaveLength(MAP_WIDTH * MAP_HEIGHT);
    expect(sim.settlements.length).toBeGreaterThanOrEqual(6);
    expect(sim.settlements.filter((settlement) => settlement.isCapital)).toHaveLength(1);
    expect(new Set(sim.settlements.map((settlement) => settlement.regionID)).size).toBe(sim.settlements.length);
    const settlementIDs = new Set(sim.settlements.map((settlement) => settlement.id));
    for (const region of sim.regions) {
      expect(settlementIDs.has(region.settlementID)).toBe(true);
      expect(region.id).toBe(region.r * MAP_WIDTH + region.q);
    }
    for (const person of sim.people) {
      expect(sim.settlement(person.homeSettlementID)).toBeDefined();
      expect(person.relations.size).toBe(sim.people.length - 1);
      expect(person.name.length).toBeGreaterThan(0);
      expect(person.traits).toHaveLength(2);
      if (person.spouseID !== null) {
        expect(sim.person(person.spouseID)?.spouseID).toBe(person.id);
        expect(person.relations.get(person.spouseID)?.kind).toBe("spouse");
        expect(person.kinIDs.includes(person.spouseID)).toBe(false);
      }
      for (const kinID of person.kinIDs) {
        expect(sim.person(kinID)?.kinIDs.includes(person.id)).toBe(true);
        expect(person.relations.get(kinID)?.kind).toBe("kin");
      }
      for (const relation of person.relations.values()) {
        expect(relation.opinion).toBeGreaterThanOrEqual(-100);
        expect(relation.opinion).toBeLessThanOrEqual(100);
      }
    }
    expect(new Set(sim.people.map((person) => person.name)).size).toBe(sim.people.length);
  });

  it("measures odd-r hex distance", () => {
    expect(hexDistance(0, 0, 0, 0)).toBe(0);
    expect(hexDistance(0, 0, 1, 0)).toBe(1);
    expect(hexDistance(0, 0, 0, 1)).toBe(1);
    expect(hexDistance(0, 0, 2, 0)).toBe(2);
    expect(hexDistance(1, 4, 5, 2)).toBe(hexDistance(5, 2, 1, 4));
  });

  it("advances the calendar and ages people after winter", () => {
    const sim = new Simulation(1n);
    expect(sim.season).toBe("spring");
    expect(sim.year).toBe(1);
    expect(sim.chronicle[0]?.season).toBe("spring");
    expect(sim.chronicle[0]?.year).toBe(1);
    const ages = sim.people.map((person) => person.age);
    const opening = sim.chronicle.length;
    sim.testingFire("banditRaid");
    expect(sim.chronicle.length).toBeGreaterThan(opening);
    expect(sim.chronicle.at(-1)?.season).toBe("spring");
    expect(sim.chronicle.at(-1)?.year).toBe(1);
    sim.step();
    expect(sim.season).toBe("summer");
    sim.step();
    sim.step();
    sim.step();
    expect(sim.season).toBe("spring");
    expect(sim.year).toBe(2);
    sim.people.forEach((person, index) => expect(person.age).toBe(ages[index] + 1));
  });

  it("feeds better in autumn than winter", () => {
    const sim = new Simulation(5n);
    for (const settlement of sim.settlements) {
      expect(sim.testingFoodYield(settlement.id, "autumn")).toBeGreaterThan(sim.testingFoodYield(settlement.id, "winter"));
    }
  });

  it("drops food need when the granary is empty", () => {
    const sim = new Simulation(9n);
    sim.suppressProduction = true;
    sim.suppressEvents = true;
    for (const settlement of sim.settlements) sim.testingSetStock(settlement.id, "food", 0);
    const before = sim.people.reduce((sum, person) => sum + person.needs.food, 0);
    sim.step();
    const after = sim.people.reduce((sum, person) => sum + person.needs.food, 0);
    expect(after).toBeLessThan(before);
    expect(sim.chronicle.some((entry) => entry.text.includes("амбар"))).toBe(true);
    expect(sim.settlements.some((settlement) => settlement.hungry)).toBe(true);
  });

  it("lets a raid cut stores and safety", () => {
    const sim = new Simulation(4n);
    for (const settlement of sim.settlements) {
      sim.testingSetStock(settlement.id, "food", 100);
      sim.testingSetStock(settlement.id, "tools", 10);
    }
    const beforeFood = sim.total("food");
    const beforeSafety = average(sim.people.map((person) => person.needs.safety));
    const beforeCount = sim.chronicle.length;
    sim.testingFire("banditRaid");
    expect(sim.total("food")).toBeLessThan(beforeFood);
    expect(average(sim.people.map((person) => person.needs.safety))).toBeLessThan(beforeSafety);
    expect(sim.chronicle.length).toBeGreaterThan(beforeCount);
    expect(sim.chronicle.at(-1)?.text.toLowerCase().includes("разбойник")).toBe(true);
  });

  it("drops opinion in a feud and raises it at a wedding", () => {
    const sim = new Simulation(6n);
    const beforeOpinions = opinionSum(sim);
    const beforeSpouses = sim.people.filter((person) => person.spouseID !== null).length;
    sim.testingFire("feud");
    expect(opinionSum(sim)).toBeLessThan(beforeOpinions);
    expect(sim.chronicle.at(-1)?.text.toLowerCase().includes("вражд")).toBe(true);
    expect(sim.eligibleWeddingPairs().length).toBeGreaterThan(0);
    sim.testingFire("wedding");
    expect(sim.people.filter((person) => person.spouseID !== null).length).toBeGreaterThan(beforeSpouses);
    expect(sim.chronicle.at(-1)?.text.toLowerCase().includes("сочетал")).toBe(true);
  });

  it("writes the race-flavored events", () => {
    const sim = new Simulation(11n);
    const start = sim.chronicle.length;
    sim.testingFire("goblinTheft");
    sim.testingFire("orcMuster");
    sim.testingFire("halflingFestival");
    sim.testingFire("dwarvenGrudge");
    sim.testingFire("groveBlessing");
    sim.testingFire("elvenTithe");
    sim.testingFire("humanCharter");
    sim.testingFire("racialTension");
    const text = sim.chronicle
      .slice(start)
      .map((entry) => entry.text)
      .join("\n")
      .toLowerCase();
    const halfling = sim.people.find((person) => person.race === "halfling")?.name.toLowerCase() ?? "___";
    expect(text.includes("гоблин") || text.includes("амбар")).toBe(true);
    expect(text.includes("орк")).toBe(true);
    expect(text.includes("полуросли") || text.includes(halfling)).toBe(true);
    expect(text.includes("обид")).toBe(true);
    expect(text.includes("эльф") || text.includes("рощ") || text.includes("десятин")).toBe(true);
    expect(text.includes("люд") || text.includes("харти")).toBe(true);
    expect(sim.chronicle.length).toBeGreaterThan(start + 5);
  });

  it("lets plague and a failed harvest touch needs or stores", () => {
    const sim = new Simulation(12n);
    for (const settlement of sim.settlements) {
      sim.testingSetStock(settlement.id, "food", 80);
      sim.testingSetStock(settlement.id, "herbs", 6);
    }
    const foodBefore = sim.total("food");
    const safetyBefore = average(sim.people.map((person) => person.needs.safety));
    sim.testingFire("harvestFailure");
    expect(sim.total("food")).toBeLessThan(foodBefore);
    sim.testingFire("plague");
    expect(average(sim.people.map((person) => person.needs.safety))).toBeLessThan(safetyBefore);
    expect(sim.chronicle.some((entry) => entry.text.toLowerCase().includes("лихорадк"))).toBe(true);
  });

  it("stays inside bounds for 50 seasons and replays seed 42", () => {
    const fingerprint = (seed: bigint, steps: number) => {
      const sim = new Simulation(seed);
      for (let i = 0; i < steps; i++) sim.step();
      assertInBounds(sim);
      return `${sim.chronicleText()}\n${sim.summaryText()}`;
    };
    expect(fingerprint(42n, 40)).toBe(fingerprint(42n, 40));
    expect(fingerprint(1n, 15)).not.toBe(fingerprint(2n, 15));
    const longRun = new Simulation(42n);
    for (let i = 0; i < 50; i++) longRun.step();
    assertInBounds(longRun);
    expect(longRun.chronicle.length).toBeGreaterThan(8);
    expect(longRun.stepsTaken).toBe(50);
    expect(longRun.season).toBe("autumn");
    expect(longRun.year).toBe(13);
    expect(longRun.rulingRace).toBe("elf");
    expect(longRun.realmName).toBe("Sylvarael");
    expect(longRun.ruler?.name).toBe("Sylas Frostsong");
    expect(longRun.ruler?.race).toBe("elf");
    const text = longRun.chronicle.map((entry) => entry.text).join("\n");
    for (const name of [
      "Yselle Dewlight",
      "Nika Mudcap",
      "Fernwake",
      "Baldrik Ironvein",
      "Anvilrest",
      "Hesk Blacktusk",
      "Redcairn",
      "Tam Puddlebrook",
      "Goldmead",
      "Nessa Stonehand",
    ]) {
      expect(text).toContain(name);
    }
    const nessa = longRun.people.find((person) => person.name === "Nessa Stonehand");
    const nika = longRun.people.find((person) => person.name === "Nika Mudcap");
    expect(nessa?.spouseID).toBe(nika?.id);
    expect(text).not.toMatch(/\b(the|bandits|fever|feud|granary|wedding)\b/i);
    expect(longRun.total("food")).toBeGreaterThan(0);
    expect(longRun.chronicle.length).toBeGreaterThan(8);
  });

  it("keeps needs and stock in range over a long run", () => {
    for (const seed of [1n, 2n, 42n]) {
      const sim = new Simulation(seed);
      assertInBounds(sim);
      for (let i = 0; i < 80; i++) sim.step();
      assertInBounds(sim);
    }
  });
});

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function opinionSum(sim: Simulation): number {
  return sim.people.reduce((partial, person) => {
    let sum = 0;
    for (const relation of person.relations.values()) sum += relation.opinion;
    return partial + sum;
  }, 0);
}

function assertInBounds(sim: Simulation): void {
  for (const settlement of sim.settlements) {
    for (const good of GOODS) {
      const amount = settlement.stockpile.amount(good);
      expect(amount).toBeGreaterThanOrEqual(0);
      expect(amount).toBeLessThanOrEqual(storageCap(good));
    }
  }
  for (const person of sim.people) {
    expect(person.needs.food).toBeGreaterThanOrEqual(0);
    expect(person.needs.food).toBeLessThanOrEqual(100);
    expect(person.needs.safety).toBeGreaterThanOrEqual(0);
    expect(person.needs.safety).toBeLessThanOrEqual(100);
    expect(person.needs.loyalty).toBeGreaterThanOrEqual(0);
    expect(person.needs.loyalty).toBeLessThanOrEqual(100);
  }
}
