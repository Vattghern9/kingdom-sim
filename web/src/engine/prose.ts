import type { Bond, Good, Race, Season, Sex, Terrain } from "./data";

export function bySex(sex: Sex, male: string, female: string): string {
  return sex === "female" ? female : male;
}

export function raceSingular(race: Race, sex: Sex): string {
  switch (race) {
    case "human":
      return bySex(sex, "человек", "женщина людского рода");
    case "elf":
      return bySex(sex, "эльф", "эльфийка");
    case "dwarf":
      return bySex(sex, "дварф", "дварфийка");
    case "orc":
      return bySex(sex, "орк", "орчиха");
    case "halfling":
      return bySex(sex, "полурослик", "полурослица");
    case "goblin":
      return bySex(sex, "гоблин", "гоблинша");
  }
}

export function racePlural(race: Race): string {
  switch (race) {
    case "human":
      return "Люди";
    case "elf":
      return "Эльфы";
    case "dwarf":
      return "Дварфы";
    case "orc":
      return "Орки";
    case "halfling":
      return "Полурослики";
    case "goblin":
      return "Гоблины";
  }
}

/** Adjective agreeing with feminine «родня» or «корона» in the nominative. */
export function raceAdj(race: Race): string {
  switch (race) {
    case "human":
      return "человеческая";
    case "elf":
      return "эльфийская";
    case "dwarf":
      return "дварфийская";
    case "orc":
      return "орочья";
    case "halfling":
      return "полуросличья";
    case "goblin":
      return "гоблинская";
  }
}

/** Accusative feminine, for «проклинали … корону» and «тост за … корону». */
export function raceAdjAcc(race: Race): string {
  switch (race) {
    case "human":
      return "человеческую";
    case "elf":
      return "эльфийскую";
    case "dwarf":
      return "дварфийскую";
    case "orc":
      return "орочью";
    case "halfling":
      return "полуросличью";
    case "goblin":
      return "гоблинскую";
  }
}

export function seasonName(season: Season): string {
  switch (season) {
    case "spring":
      return "Весна";
    case "summer":
      return "Лето";
    case "autumn":
      return "Осень";
    case "winter":
      return "Зима";
  }
}

/** Accusative of «весенняя равнина» and its kin, for «мор взял …». */
export function seasonLand(season: Season, terrain: Terrain | undefined): string {
  const stem =
    season === "spring" ? "весенн" : season === "summer" ? "летн" : season === "autumn" ? "осенн" : "зимн";
  switch (terrain) {
    case "forest":
      return `${stem}ий лес`;
    case "hills":
      return `${stem}ие холмы`;
    case "mountains":
      return `${stem}ие горы`;
    case "marsh":
      return `${stem}ее болото`;
    case "coast":
      return `${stem}ий берег`;
    case "plains":
      return `${stem}юю равнину`;
    default:
      return `${stem}ие поля`;
  }
}

export function realmAccusative(race: Race, name: string): string {
  switch (race) {
    case "human":
      return `королевство ${name}`;
    case "elf":
      return `Лесную корону ${name}`;
    case "dwarf":
      return `твердыню ${name}`;
    case "orc":
      return `рать ${name}`;
    case "halfling":
      return `предел ${name}`;
    case "goblin":
      return `делянку ${name}`;
  }
}

export function rankTitle(person: { race: Race; sex: Sex; isRuler: boolean; isNoble: boolean }): string {
  if (person.isRuler) {
    switch (person.race) {
      case "human":
        return bySex(person.sex, "король", "королева");
      case "elf":
        return bySex(person.sex, "лорд-хранитель", "леди-хранительница");
      case "dwarf":
        return "верховный тан";
      case "orc":
        return "вождь";
      case "halfling":
        return "тэн";
      case "goblin":
        return "старший босс";
    }
  }
  if (person.isNoble) {
    switch (person.race) {
      case "human":
      case "elf":
        return bySex(person.sex, "лорд", "леди");
      case "dwarf":
        return "тан";
      case "orc":
      case "goblin":
        return "босс";
      case "halfling":
        return "старейшина";
    }
  }
  return "правитель";
}

export function bondName(bond: Bond): string {
  switch (bond) {
    case "spouse":
      return "супруг";
    case "kin":
      return "родня";
    case "friend":
      return "друг";
    case "rival":
      return "соперник";
    case "uneasy":
      return "натянутость";
    case "acquaintance":
      return "знакомый";
  }
}

function ruNum(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10;
  const n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return `${n} ${one}`;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function goodName(good: Good): string {
  switch (good) {
    case "food":
      return "еда";
    case "wood":
      return "дерево";
    case "stone":
      return "камень";
    case "ore":
      return "руда";
    case "tools":
      return "инструменты";
    case "herbs":
      return "травы";
  }
}

export function goodPhrase(good: Good, amount: number): string {
  switch (good) {
    case "food":
      return ruNum(amount, "меру еды", "меры еды", "мер еды");
    case "wood":
      return ruNum(amount, "меру дерева", "меры дерева", "мер дерева");
    case "stone":
      return ruNum(amount, "меру камня", "меры камня", "мер камня");
    case "ore":
      return ruNum(amount, "меру руды", "меры руды", "мер руды");
    case "herbs":
      return ruNum(amount, "меру трав", "меры трав", "мер трав");
    case "tools":
      return ruNum(amount, "инструмент", "инструмента", "инструментов");
  }
}

export function joinList(parts: string[]): string {
  if (parts.length === 0) return "ничего ценного";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} и ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} и ${parts[parts.length - 1]}`;
}

type Insult = readonly [string, string];

export const INSULTS: Record<Race, readonly Insult[]> = {
  human: [
    ["мягкоруким писцом", "мягкорукой писарицей"],
    ["откормленным податью лорденком", "откормленной податью лордессой"],
    ["нетронутым шрамами земледельцем", "нетронутой шрамами земледелицей"],
  ],
  elf: [
    ["безродным прутиком", "безродной хворостинкой"],
    ["лунатиком-бездельником", "лунатичкой-бездельницей"],
    ["спесивцем с листьями в ушах", "спесивицей с листьями в ушах"],
  ],
  dwarf: [
    ["кротом, ослепшим от золота", "кротихой, ослепшей от золота"],
    ["пещерной крысой", "пещерной крысой"],
    ["бородой, в которой живёт обида", "косой, в которой живёт обида"],
  ],
  orc: [
    ["бешеной собакой", "бешеной собакой"],
    ["клыкастым зверем", "клыкастой зверюгой"],
    ["лагерным грабителем", "лагерной грабительницей"],
  ],
  halfling: [
    ["вором из кладовой", "воровкой из кладовой"],
    ["мягкотелым мэром", "мягкотелой хозяйкой"],
    ["пироговым простаком", "пироговой простушкой"],
  ],
  goblin: [
    ["воришкой, что таскает пальцы", "воришкой, что таскает пальцы"],
    ["болотным жуликом", "болотной жулихой"],
    ["ножеухим паразитом", "ножеухой паразиткой"],
  ],
};
