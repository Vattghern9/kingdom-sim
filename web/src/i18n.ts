import type { Bond, Good, LifeStage, Race, Role, Season, Sex, Terrain, Trait } from "./engine/data";

export const ru = {
  map: "Карта",
  people: "Люди",
  chronicle: "Летопись",
  newReign: "Новое",
  season: "Сезон",
  play: "Играть",
  pause: "Пауза",
  close: "Закрыть",
  stores: "Запасы",
  land: "Земля",
  residents: "Жители",
  relationships: "Связи",
  newest: "Сначала новые",
  all: "Все",
  hungry: "голод",
  capital: "столица",
  granaryShort: "Амбар пустеет.",
  nobody: "В этом владении никто не живёт.",
  noPeople: "Такого народа в летописи нет.",
  noPerson: "Об этом человеке не осталось записей.",
  noRegion: "Этого края нет на карте.",
  noBonds: "Связей не записано.",
  emptyChronicle: "Летопись ещё не открыта.",
  chronicleNote: "Текст летописи оставлен на языке летописца.",
  edge: "Край — цвет держателя",
  seat: "Столица владения",
  holding: "Владение",
  workedFrom: "обрабатывается из",
  regionsHeld: "краёв во владении",
  mouths: "Ртов здесь",
  foodEach: "еды за сезон.",
  reignTitle: "Новое правление",
  reignBody:
    "Сейчас зерно этого правления — указанное ниже. Новое зерно заново выбирает правящий народ, а остальные начинают как меньшинства под этой короной.",
  seed: "Зерно",
  reignSeed: "Править этим зерном",
  random: "Случайное королевство",
  seedError: "Введите целое число от 0 до 18446744073709551615 или выберите случайное королевство.",
  loading: "Открываем летопись…",
  restoring: "Возвращаем правление…",
  souls: "душ",
  food: "еда",
  year: "год",
  crown: "корона",
  needsFood: "Еда",
  needsSafety: "Безопасность",
  needsLoyalty: "Верность",
  slow: "Медленно",
  steady: "Ровно",
  fast: "Быстро",
};

const racePlural: Record<Race, string> = {
  human: "Люди",
  elf: "Эльфы",
  dwarf: "Дварфы",
  orc: "Орки",
  halfling: "Полурослики",
  goblin: "Гоблины",
};

const raceAdjective: Record<Race, string> = {
  human: "человеческая",
  elf: "эльфийская",
  dwarf: "дварфийская",
  orc: "орочья",
  halfling: "полуросличья",
  goblin: "гоблинская",
};

const terrainName: Record<Terrain, string> = {
  plains: "Равнины",
  forest: "Лес",
  hills: "Холмы",
  mountains: "Горы",
  marsh: "Болото",
  coast: "Берег",
};

const goodName: Record<Good, string> = {
  food: "Еда",
  wood: "Дерево",
  stone: "Камень",
  ore: "Руда",
  tools: "Инструменты",
  herbs: "Травы",
};

const seasonName: Record<Season, string> = {
  spring: "Весна",
  summer: "Лето",
  autumn: "Осень",
  winter: "Зима",
};

const traitName: Record<Trait, string> = {
  diligent: "Усердный",
  slothful: "Ленивый",
  brave: "Храбрый",
  craven: "Трусливый",
  gregarious: "Общительный",
  gruff: "Суровый",
  pious: "Набожный",
  scheming: "Хитрый",
  generous: "Щедрый",
  greedy: "Жадный",
  patient: "Терпеливый",
  hotheaded: "Вспыльчивый",
  greenThumb: "Зелёные руки",
  smith: "Кузнец",
  hunter: "Охотник",
};

const roleName: Record<Role, string> = {
  ruler: "Правитель",
  noble: "Знать",
  steward: "Управляющий",
  captain: "Капитан",
  priest: "Жрец",
  farmer: "Земледелец",
  miner: "Рудокоп",
  crafter: "Ремесленник",
  hunter: "Охотник",
  forester: "Лесник",
  scout: "Разведчик",
  laborer: "Работник",
};

const bondName: Record<Bond, string> = {
  spouse: "Супруг",
  kin: "Родня",
  friend: "Друг",
  rival: "Соперник",
  uneasy: "Натянуто",
  acquaintance: "Знакомый",
};

const stageName: Record<LifeStage, string> = {
  youth: "молодость",
  adult: "в расцвете",
  elder: "старость",
};

const blurbs: Record<Race, string> = {
  human: "Приспособленные и честолюбивые. Скромный дар к любому ремеслу и привычка писать законы, по которым живут остальные.",
  elf: "Долгожители леса. Едят мало, берут дерево и травы из живых рощ и не забывают обиду.",
  dwarf: "Копатели с долгой памятью. Тяжёлый аппетит и твёрдый дар к камню, руде и инструментам.",
  orc: "Выносливый горный народ. Едят как военный отряд, хорошо охотятся и быстрее всех возвращают себе дух.",
  halfling: "Земледельцы и хозяева стола. Поля щедры там, где они селятся, но набег пугает их надолго.",
  goblin: "Проворные болотные жители. Ловки с инструментами и с чужими запасами и не спешат полюбить корону.",
};

const prefers: Record<Race, string> = {
  human: "Предпочитает равнины и берег",
  elf: "Предпочитает лес",
  dwarf: "Предпочитает горы и холмы",
  orc: "Предпочитает холмы и болото",
  halfling: "Предпочитает равнины",
  goblin: "Предпочитает болото и холмы",
};

export function ruRace(race: Race): string {
  return racePlural[race];
}

export function ruRaceAdj(race: Race): string {
  return raceAdjective[race];
}

export function ruTerrain(terrain: Terrain): string {
  return terrainName[terrain];
}

export function ruGood(good: Good): string {
  return goodName[good];
}

export function ruSeason(season: Season): string {
  return seasonName[season];
}

export function ruTrait(trait: Trait): string {
  return traitName[trait];
}

export function ruRole(role: Role): string {
  return roleName[role];
}

export function ruBond(bond: Bond): string {
  return bondName[bond];
}

export function ruStage(stage: LifeStage): string {
  return stageName[stage];
}

export function ruBlurb(race: Race): string {
  return blurbs[race];
}

export function ruPrefers(race: Race): string {
  return prefers[race];
}

export function ruRank(person: { isRuler: boolean; isNoble: boolean; race: Race; sex: Sex; role: Role }): string {
  if (person.isRuler) {
    switch (person.race) {
      case "human":
        return person.sex === "female" ? "Королева" : "Король";
      case "elf":
        return person.sex === "female" ? "Леди-хранительница" : "Лорд-хранитель";
      case "dwarf":
        return "Верховный тан";
      case "orc":
        return "Вождь";
      case "halfling":
        return "Тэн";
      case "goblin":
        return "Старший босс";
    }
  }
  if (person.isNoble) {
    switch (person.race) {
      case "human":
      case "elf":
        return person.sex === "female" ? "Леди" : "Лорд";
      case "dwarf":
        return "Тан";
      case "orc":
      case "goblin":
        return "Босс";
      case "halfling":
        return "Старейшина";
    }
  }
  return ruRole(person.role);
}
