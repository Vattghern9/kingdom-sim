import "./style.css";
import {
  GOODS,
  RACES,
  TERRAINS,
  Simulation,
  type Good,
  type Person,
  type Race,
  type Region,
  appetite,
  lifeStage,
  relationshipsSorted,
  baseYield,
} from "./engine/index";
import {
  ru,
  ruBlurb,
  ruBond,
  ruGood,
  ruPrefers,
  ruRace,
  ruRaceAdj,
  ruRank,
  ruSeason,
  ruStage,
  ruTerrain,
  ruTrait,
} from "./i18n";
import { loadSave, parseSeed, randomSeed, writeSave, type SaveGame, type Speed, type Tab } from "./storage";
import { portraitSvg, type PortraitSubject } from "./portrait";
import { bindBack, bootTelegram, haptic, syncBack } from "./telegram";

const SPEEDS: Record<Speed, { ms: number; label: string }> = {
  slow: { ms: 1250, label: "1×" },
  steady: { ms: 650, label: "2×" },
  fast: { ms: 280, label: "4×" },
};

const TERRAIN_COLOR: Record<string, string> = {
  plains: "#c7a85c",
  forest: "#336b42",
  hills: "#8c734d",
  mountains: "#737a8a",
  marsh: "#476b5c",
  coast: "#387594",
};

const RACE_COLOR: Record<Race, string> = {
  human: "#c7a373",
  elf: "#7abd9e",
  dwarf: "#c77a4d",
  orc: "#739452",
  halfling: "#e0b35c",
  goblin: "#94b34d",
};

const BANNERS = ["#d6a857", "#73a3c7", "#bd6661", "#8cb375", "#a380c2", "#db8c61", "#c2bda8"];

type Overlay =
  | { kind: "holding"; regionId: number }
  | { kind: "person"; personId: number; back?: Overlay }
  | { kind: "reign" };

const state: {
  sim: Simulation | null;
  tab: Tab;
  speed: Speed;
  paused: boolean;
  race: Race | null;
  selected: number | null;
  overlay: Overlay | null;
  seedError: string;
  seedDraft: string;
  timer: number;
  ready: boolean;
} = {
  sim: null,
  tab: "map",
  speed: "steady",
  paused: true,
  race: null,
  selected: null,
  overlay: null,
  seedError: "",
  seedDraft: "",
  timer: 0,
  ready: false,
};

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("missing #app");
const app: HTMLElement = root;

bootTelegram(() => render());
bindBack(() => {
  if (!state.overlay) return;
  state.overlay = state.overlay.kind === "person" ? (state.overlay.back ?? null) : null;
  haptic("tap");
  render();
});
app.innerHTML = `<div class="loading"><p>${ru.loading}</p></div>`;

void start();

async function start(): Promise<void> {
  const save = await loadSave();
  if (save && save.steps > 400) app.innerHTML = `<div class="loading"><p>${ru.restoring}</p></div>`;
  state.sim = save ? await restore(save) : new Simulation(randomSeed());
  if (save) state.speed = save.speed;
  state.ready = true;
  render();
  window.addEventListener("pagehide", () => persist(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") persist(true);
  });
}

async function restore(save: SaveGame): Promise<Simulation> {
  const sim = new Simulation(BigInt(save.seed));
  const chunk = 250;
  for (let done = 0; done < save.steps; done += chunk) {
    const end = Math.min(save.steps, done + chunk);
    for (let step = done; step < end; step++) sim.step();
    if (end < save.steps) await new Promise((resolve) => window.setTimeout(resolve, 0));
  }
  return sim;
}

function sim(): Simulation {
  if (!state.sim) throw new Error("simulation is not ready");
  return state.sim;
}

function render(): void {
  if (!state.sim) return;
  const viewScroll = app.querySelector(".view")?.scrollTop ?? 0;
  const sheetScroll = app.querySelector(".sheet-body")?.scrollTop ?? 0;
  const current = sim();
  app.innerHTML = `
    <div class="shell">
      <header class="header">
        <div class="title-row">
          ${current.ruler ? portrait(current.ruler, "md") : ""}
          <div class="title-copy">
            <h1 class="realm">${esc(current.realmName)}</h1>
            <div class="crown">${esc(ruRaceAdj(current.rulingRace))} ${ru.crown} · ${esc(rulerLine(current))}</div>
            <div class="status">${esc(ruSeason(current.season))}, ${ru.year} ${current.year} · ${current.people.length} ${ru.souls} · ${ru.food} ${current.total("food")} · ${ru.seed.toLowerCase()} ${current.seed}</div>
          </div>
          <button class="text-btn solid" data-action="reign">${ru.newReign}</button>
        </div>
      </header>
      <nav class="tabs" aria-label="Разделы">
        ${(["map", "people", "chronicle"] as Tab[]).map((tab) => `<button class="tab${state.tab === tab ? " active" : ""}" data-tab="${tab}">${ru[tab]}</button>`).join("")}
      </nav>
      <main class="view">${view(current)}</main>
      <footer class="controls">
        <div class="control-row">
          <button class="ghost" data-action="step">${ru.season}</button>
          <button class="primary" data-action="play">${state.paused ? ru.play : ru.pause}</button>
          ${(Object.keys(SPEEDS) as Speed[]).map((speed) => `<button class="speed${state.speed === speed ? " active" : ""}" data-speed="${speed}" aria-label="${speedLabel(speed)}">${SPEEDS[speed].label}</button>`).join("")}
        </div>
      </footer>
    </div>
    ${sheet(current)}
  `;
  const viewEl = app.querySelector(".view");
  const sheetEl = app.querySelector(".sheet-body");
  if (viewEl) viewEl.scrollTop = viewScroll;
  if (sheetEl) sheetEl.scrollTop = sheetScroll;
  syncBack(state.overlay !== null);
  wire();
}

function view(current: Simulation): string {
  if (state.tab === "people") return peopleView(current);
  if (state.tab === "chronicle") return chronicleView(current);
  return mapView(current);
}

function mapView(current: Simulation): string {
  return `
    <div class="map-wrap">${mapSvg(current)}</div>
    <div class="chips"><div class="chip-row">
      ${current.settlements
        .map((settlement) => {
          const selected = state.selected === settlement.regionID;
          return `<button class="chip${selected ? " active" : ""}" data-region="${settlement.regionID}">
            <i class="dot" style="background:${banner(settlement.id)}"></i>${esc(settlement.name)}
            ${settlement.hungry ? `<span class="hungry">${ru.hungry}</span>` : ""}
          </button>`;
        })
        .join("")}
    </div></div>
    <div class="legend"><div class="legend-row">
      ${TERRAINS.map((terrain) => `<span class="legend-item"><i class="swatch" style="background:${TERRAIN_COLOR[terrain]}"></i>${ruTerrain(terrain)}</span>`).join("")}
      <span class="legend-item hint">${ru.edge}</span>
    </div></div>
  `;
}

function mapSvg(current: Simulation): string {
  const width = 360;
  const height = 300;
  const layout = fitHex(width, height, 8, 6);
  const shapes = current.regions
    .map((region) => {
      const center = hexCenter(layout, region.q, region.r);
      const selected = region.id === state.selected;
      const town = current.settlements.find((settlement) => settlement.regionID === region.id);
      const stroke = selected ? "var(--parchment)" : banner(region.settlementID);
      const label =
        town && layout.radius >= 16
          ? `<text class="hex-label" x="${center.x}" y="${center.y + layout.radius * 0.42}">${esc(shortName(town.name))}</text>`
          : "";
      const dot = town
        ? `<circle cx="${center.x}" cy="${center.y - 8}" r="5" fill="${banner(town.id)}"></circle>`
        : "";
      return `<polygon data-region="${region.id}" points="${hexPoints(center.x, center.y, layout.radius * 0.96)}" fill="${TERRAIN_COLOR[region.terrain]}" stroke="${stroke}" stroke-width="${selected ? 3 : 1.6}"></polygon>${dot}${label}`;
    })
    .join("");
  return `<svg viewBox="0 0 ${width} ${height}" data-map="1" role="img" aria-label="Карта ${esc(current.realmName)}">${shapes}</svg>`;
}

function peopleView(current: Simulation): string {
  const people = [...current.people].sort(personOrder).filter((person) => !state.race || person.race === state.race);
  const chips = `<div class="chips"><div class="chip-row">
    <button class="chip${!state.race ? " active" : ""}" data-race="">${ru.all} ${current.people.length}</button>
    ${RACES.map((race) => `<button class="chip${state.race === race ? " active" : ""}" data-race="${race}">${ruRace(race)} ${current.population(race)}</button>`).join("")}
  </div></div>`;
  if (people.length === 0) return `${chips}<p class="pad hint">${ru.noPeople}</p>`;
  return `${chips}<div class="list">${people.map((person) => personButton(current, person)).join("")}</div>`;
}

function chronicleView(current: Simulation): string {
  if (current.chronicle.length === 0) return `<p class="pad hint">${ru.emptyChronicle}</p>`;
  const entries = [...current.chronicle].reverse();
  return `<div class="list"><p class="hint">${ru.newest}</p>${entries
    .map(
      (entry) => `<article class="entry"><div class="when">${esc(ruSeason(entry.season))}, ${ru.year} ${entry.year}</div><p>${esc(entry.text)}</p></article>`,
    )
    .join("")}</div>`;
}

function sheet(current: Simulation): string {
  if (!state.overlay) return "";
  if (state.overlay.kind === "reign") return reignSheet(current);
  if (state.overlay.kind === "person") return personSheet(current, state.overlay.personId);
  return holdingSheet(current, state.overlay.regionId);
}

function reignSheet(current: Simulation): string {
  return sheetFrame(
    ru.reignTitle,
    `<p>${esc(ru.reignBody.replace("указанное ниже", String(current.seed)))}</p>
     <label class="hint" for="seed">${ru.seed}</label>
     <input id="seed" class="field" inputmode="numeric" autocomplete="off" placeholder="${ru.seed}" value="${esc(state.seedDraft)}" />
     ${state.seedError ? `<p class="error">${esc(state.seedError)}</p>` : ""}
     <div class="stack">
       <button class="primary" data-action="apply-seed">${ru.reignSeed}</button>
       <button class="ghost" data-action="random">${ru.random}</button>
     </div>`,
  );
}

function holdingSheet(current: Simulation, regionId: number): string {
  const region = current.regions.find((item) => item.id === regionId);
  const settlement = region ? current.settlement(region.settlementID) : undefined;
  if (!region || !settlement) return sheetFrame(ru.map, `<p class="hint">${ru.noRegion}</p>`);
  const residents = current.residents(settlement.id);
  const lands = current.territory(settlement.id);
  const mouths = residents.reduce((sum, person) => sum + appetite(person.race), 0);
  const seat = settlement.regionID === region.id;
  const title = seat ? settlement.name : ruTerrain(region.terrain);
  const subtitle = seat
    ? `${ru.holding}${settlement.isCapital ? ` · ${ru.capital}` : ""}`
    : `${ruTerrain(region.terrain)} ${ru.workedFrom} ${settlement.name}`;
  return sheetFrame(
    settlement.name,
    `<h2>${esc(title)}</h2>
     <p class="crown">${esc(subtitle)}</p>
     ${settlement.hungry ? `<p class="error">${ru.granaryShort}</p>` : ""}
     <section class="panel"><div class="hint">${ru.land}</div><p>${esc(ruTerrain(region.terrain))} · ${esc(russianYield(region.terrain))}</p><p class="hint">${lands.length} ${ru.regionsHeld}</p></section>
     <section class="panel"><div class="hint">${ru.stores}</div><div class="stores">${GOODS.map((good) => storeLine(settlement.stockpile.amount(good), good, mouths)).join("")}</div><p class="hint">${ru.mouths} ${mouths} ${ru.foodEach}</p></section>
     <h3 class="hint">${ru.residents}</h3>
     ${residents.length === 0 ? `<p class="hint">${ru.nobody}</p>` : residents.map((person) => personButton(current, person, settlement.name)).join("")}`,
  );
}

function personSheet(current: Simulation, personId: number): string {
  const person = current.person(personId);
  if (!person) return sheetFrame(ru.people, `<p class="hint">${ru.noPerson}</p>`);
  const home = current.settlement(person.homeSettlementID)?.name ?? "…";
  const links = relationshipsSorted(person);
  return sheetFrame(
    ruRank(person),
    `${portrait(person, "lg")}
     <h2>${esc(person.name)}</h2>
     <div class="sub"><span class="race-pill" style="color:${RACE_COLOR[person.race]}">${ruRace(person.race)}</span><span class="crown">${esc(ruRank(person))}</span></div>
     <p class="meta">${person.age} лет · ${ruStage(lifeStage(person))} · ${esc(home)}</p>
     <p>${esc(ruBlurb(person.race))}</p>
     <p class="hint">${esc(ruPrefers(person.race))}. ${appetite(person.race)} ${ru.foodEach}</p>
     <div class="traits">${person.traits.map((trait) => `<span class="trait">${esc(ruTrait(trait))}</span>`).join("")}</div>
     <section class="panel">
       ${needBar(ru.needsFood, person.needs.food)}
       ${needBar(ru.needsSafety, person.needs.safety)}
       ${needBar(ru.needsLoyalty, person.needs.loyalty)}
     </section>
     <h3 class="hint">${ru.relationships}</h3>
     ${
       links.length === 0
         ? `<p class="hint">${ru.noBonds}</p>`
         : links
             .map((link) => {
               const other = current.person(link.id);
               if (!other) return "";
               return `<button class="rel" data-person="${other.id}"><span><strong>${esc(other.name)}</strong><span class="meta"> ${esc(ruRace(other.race))} · ${esc(ruBond(link.relation.kind))}</span></span><span class="score" style="color:${opinionColor(link.relation.opinion)}">${signed(link.relation.opinion)}</span></button>`;
             })
             .join("")
     }`,
  );
}

function sheetFrame(title: string, body: string): string {
  return `<div class="sheet" data-action="dismiss"><section class="sheet-card" data-sheet="1"><div class="handle"></div><div class="sheet-head"><strong>${esc(title)}</strong><button class="text-btn" data-action="close">${ru.close}</button></div><div class="sheet-body">${body}</div></section></div>`;
}

function personButton(current: Simulation, person: Person, homeName?: string): string {
  const home = homeName ?? current.settlement(person.homeSettlementID)?.name ?? "";
  return `<button class="card person" data-person="${person.id}">
    ${portrait(person, "sm")}
    <span class="grow"><h3>${esc(person.name)}</h3><span class="sub"><span class="race-pill" style="color:${RACE_COLOR[person.race]}">${ruRace(person.race)}</span><span class="crown">${esc(ruRank(person))}</span><span class="hint">${esc(home)}</span></span></span>
    <span class="mini-needs">${mini(person.needs.food)}${mini(person.needs.safety)}${mini(person.needs.loyalty)}</span>
  </button>`;
}

function needBar(title: string, value: number): string {
  return `<div class="need"><div class="need-label"><span>${title}</span><span>${value}</span></div><div class="need-track"><span style="width:${value}%;background:${needColor(value)}"></span></div></div>`;
}

function mini(value: number): string {
  return `<span class="bar"><span style="width:${value}%;background:${needColor(value)}"></span></span>`;
}

function storeLine(amount: number, good: Good, mouths: number): string {
  const low = good === "food" && amount < mouths;
  return `<div class="store"><span class="hint">${ruGood(good)}</span><strong class="${low ? "low" : ""}">${amount}</strong></div>`;
}

function wire(): void {
  app.querySelectorAll<HTMLElement>("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab as Tab;
      haptic("tap");
      render();
    });
  });
  app.querySelectorAll<HTMLElement>("[data-speed]").forEach((button) => {
    button.addEventListener("click", () => {
      state.speed = button.dataset.speed as Speed;
      if (!state.paused) schedule();
      haptic("tap");
      persist();
      render();
    });
  });
  app.querySelectorAll<HTMLElement>("[data-action]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const action = button.dataset.action;
      if (action === "step") stepOnce();
      else if (action === "play") togglePlay();
      else if (action === "reign") openReign();
      else if (action === "close" || action === "dismiss") closeTop();
      else if (action === "random") beginReign(randomSeed());
      else if (action === "apply-seed") applySeed();
    });
  });
  const sheetCard = app.querySelector("[data-sheet]");
  sheetCard?.addEventListener("click", (event) => event.stopPropagation());
  app.querySelectorAll<HTMLElement>("[data-region]").forEach((button) => {
    button.addEventListener("click", () => openRegion(Number(button.dataset.region)));
  });
  app.querySelectorAll<HTMLElement>("[data-race]").forEach((button) => {
    button.addEventListener("click", () => {
      state.race = button.dataset.race ? (button.dataset.race as Race) : null;
      haptic("tap");
      render();
    });
  });
  app.querySelectorAll<HTMLElement>("[data-person]").forEach((button) => {
    button.addEventListener("click", () => openPerson(Number(button.dataset.person)));
  });
  const map = app.querySelector<SVGSVGElement>("[data-map]");
  map?.addEventListener("pointerdown", (event) => {
    const point = svgPoint(map, event);
    const region = hitRegion(point.x, point.y);
    if (region) openRegion(region.id);
  });
}

function openRegion(regionId: number): void {
  state.selected = regionId;
  state.overlay = { kind: "holding", regionId };
  haptic("tap");
  render();
}

function openPerson(personId: number): void {
  const back = state.overlay?.kind === "holding" ? state.overlay : undefined;
  state.overlay = { kind: "person", personId, back };
  haptic("tap");
  render();
}

function openReign(): void {
  pause();
  state.seedError = "";
  state.seedDraft = "";
  state.overlay = { kind: "reign" };
  haptic("tap");
  render();
}

function closeTop(): void {
  if (!state.overlay) return;
  state.overlay = state.overlay.kind === "person" ? (state.overlay.back ?? null) : null;
  haptic("tap");
  render();
}

function applySeed(): void {
  const input = app.querySelector<HTMLInputElement>("#seed");
  state.seedDraft = input?.value ?? "";
  const seed = parseSeed(state.seedDraft);
  if (seed === null) {
    state.seedError = ru.seedError;
    haptic("error");
    render();
    return;
  }
  beginReign(seed);
}

function beginReign(seed: bigint): void {
  pause();
  state.sim = new Simulation(seed);
  state.selected = null;
  state.race = null;
  state.overlay = null;
  state.seedError = "";
  state.seedDraft = "";
  haptic("success");
  persist(true);
  render();
}

function stepOnce(): void {
  sim().step();
  haptic("step");
  persist();
  render();
}

function togglePlay(): void {
  if (state.paused) {
    state.paused = false;
    schedule();
    haptic("play");
  } else pause();
  render();
}

function pause(): void {
  state.paused = true;
  window.clearInterval(state.timer);
  state.timer = 0;
}

function schedule(): void {
  window.clearInterval(state.timer);
  state.timer = window.setInterval(() => {
    if (!state.sim || state.paused) return;
    state.sim.step();
    persist();
    render();
  }, SPEEDS[state.speed].ms);
}

let persistTimer = 0;
function persist(immediate = false): void {
  if (!state.ready || !state.sim) return;
  window.clearTimeout(persistTimer);
  const write = () => {
    writeSave({
      v: 1,
      seed: state.sim!.seed.toString(),
      steps: state.sim!.stepsTaken,
      savedAt: Date.now(),
      speed: state.speed,
    });
  };
  if (immediate) write();
  else persistTimer = window.setTimeout(write, 250);
}

function portrait(person: Person, size: "sm" | "md" | "lg"): string {
  const subject: PortraitSubject = {
    id: person.id,
    race: person.race,
    sex: person.sex,
    age: person.age,
    isRuler: person.isRuler,
    loyalty: person.needs.loyalty,
  };
  return `<span class="portrait ${size}">${portraitSvg(subject)}</span>`;
}

function rulerLine(current: Simulation): string {
  const ruler = current.ruler;
  return ruler ? `${ruRank(ruler)} ${ruler.name}` : "—";
}

function personOrder(lhs: Person, rhs: Person): number {
  if (lhs.isRuler !== rhs.isRuler) return lhs.isRuler ? -1 : 1;
  if (lhs.isNoble !== rhs.isNoble) return lhs.isNoble ? -1 : 1;
  if (lhs.name !== rhs.name) return lhs.name < rhs.name ? -1 : 1;
  return lhs.id - rhs.id;
}

function speedLabel(speed: Speed): string {
  if (speed === "slow") return ru.slow;
  if (speed === "fast") return ru.fast;
  return ru.steady;
}

function needColor(value: number): string {
  if (value < 35) return "var(--bad)";
  if (value < 60) return "var(--warn)";
  return "var(--good)";
}

function opinionColor(value: number): string {
  if (value >= 40) return "var(--good)";
  if (value <= -15) return "var(--bad)";
  return "var(--faded)";
}

function banner(settlementId: number): string {
  return BANNERS[Math.max(0, settlementId - 1) % BANNERS.length];
}

function shortName(name: string): string {
  const first = name.split(" ")[0] ?? name;
  return first.length <= 11 ? first : `${first.slice(0, 10)}…`;
}

function russianYield(terrain: Region["terrain"]): string {
  const parts = GOODS.flatMap((good) => {
    const amount = baseYield(terrain, good);
    return amount > 0 ? [`${ruGood(good)} ${amount}`] : [];
  });
  return parts.join(", ");
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

interface HexLayout {
  radius: number;
  originX: number;
  originY: number;
}

function fitHex(width: number, height: number, columns: number, rows: number): HexLayout {
  const pad = 8;
  const availableWidth = Math.max(1, width - pad * 2);
  const availableHeight = Math.max(1, height - pad * 2);
  const widthRadius = availableWidth / (columns * 1.7320508 + 0.8660254);
  const heightRadius = availableHeight / (2 + 1.5 * Math.max(0, rows - 1));
  const radius = Math.max(8, Math.min(widthRadius, heightRadius));
  const hexWidth = 1.7320508 * radius;
  const totalWidth = hexWidth * columns + hexWidth * 0.5;
  const totalHeight = radius * 2 + 1.5 * radius * Math.max(0, rows - 1);
  return {
    radius,
    originX: (width - totalWidth) / 2 + hexWidth / 2,
    originY: (height - totalHeight) / 2 + radius,
  };
}

function hexCenter(layout: HexLayout, q: number, r: number): { x: number; y: number } {
  const hexWidth = 1.7320508 * layout.radius;
  const shift = (r & 1) === 1 ? hexWidth / 2 : 0;
  return { x: layout.originX + q * hexWidth + shift, y: layout.originY + r * layout.radius * 1.5 };
}

function hexPoints(cx: number, cy: number, radius: number): string {
  const points: string[] = [];
  for (let index = 0; index < 6; index++) {
    const angle = ((index * 60 - 90) * Math.PI) / 180;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

function svgPoint(svg: SVGSVGElement, event: PointerEvent): { x: number; y: number } {
  const rect = svg.getBoundingClientRect();
  const view = svg.viewBox.baseVal;
  const x = rect.width === 0 ? 0 : ((event.clientX - rect.left) / rect.width) * view.width;
  const y = rect.height === 0 ? 0 : ((event.clientY - rect.top) / rect.height) * view.height;
  return { x, y };
}

function hitRegion(x: number, y: number): Region | undefined {
  const layout = fitHex(360, 300, 8, 6);
  const limit = layout.radius * 0.98;
  let best: { region: Region; distance: number } | undefined;
  for (const region of sim().regions) {
    const center = hexCenter(layout, region.q, region.r);
    const distance = Math.hypot(x - center.x, y - center.y);
    if (distance <= limit && (!best || distance < best.distance)) best = { region, distance };
  }
  return best?.region;
}
