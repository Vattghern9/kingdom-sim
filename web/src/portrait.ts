import { elderAt, youthUntil, type Race, type Sex } from "./engine/data";

export interface PortraitSubject {
  id: number;
  race: Race;
  sex: Sex;
  age: number;
  isRuler: boolean;
  loyalty: number;
}

function mix(id: number, salt: number): number {
  let x = Math.imul(id + 1, 0x9e3779b1) ^ Math.imul(salt + 3, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0xc2b2ae35);
  return (x ^ (x >>> 13)) >>> 0;
}

function pick<T>(id: number, salt: number, items: readonly T[]): T {
  return items[mix(id, salt) % items.length];
}

const SKIN: Record<Race, readonly string[]> = {
  human: ["#f0d0b0", "#e0b48a", "#c68642", "#8d5524", "#f3d6c3"],
  elf: ["#f6e6d0", "#f3ddc4", "#e7d3b0", "#f7efe4"],
  dwarf: ["#e7b089", "#d3926a", "#c47a52", "#a86b45"],
  orc: ["#6f8f4e", "#5e7a43", "#7f9460", "#4e6a48", "#8a8f78"],
  halfling: ["#f3c9a0", "#e8b48a", "#f6d7b8", "#d9a074"],
  goblin: ["#7ea84a", "#6b9440", "#8fb85a", "#5e8a3a"],
};

const HAIR: Record<Race, readonly string[]> = {
  human: ["#3b2a1a", "#6b3a22", "#1c1c1c", "#c4a15a", "#8a4b2f", "#d8d2c8"],
  elf: ["#f4f1ea", "#e6d27a", "#c9b27a", "#efe6c9", "#b7c4c8"],
  dwarf: ["#4a2e1b", "#7a3b22", "#2a2a2a", "#a15a32", "#5c4030"],
  orc: ["#1b1b1b", "#2c241c", "#3d3328", "#111111"],
  halfling: ["#6b3e22", "#a86b3c", "#3f2a1d", "#c47a3a", "#7a4a2a"],
  goblin: ["#243018", "#1a1a1a", "#3a4a28", "#111411"],
};

export function portraitSvg(person: PortraitSubject): string {
  const skin = pick(person.id, 1, SKIN[person.race]);
  const elder = person.age >= elderAt(person.race);
  const youth = person.age < youthUntil(person.race);
  let hair = pick(person.id, 2, HAIR[person.race]);
  if (elder) hair = mix(person.id, 9) % 2 === 0 ? "#d9d6cf" : "#b7b2a8";
  const frame = person.isRuler ? "#e6c36a" : "#3a3126";
  const bg = person.isRuler ? "#2a2418" : "#1c1814";
  const stroke = person.isRuler ? 2.4 : 1.2;
  const face = faceBox(person.race);
  const ear = ears(person.race, skin, face);
  const beard = beardPath(person, hair, youth);
  const mouth = mouthPath(person.loyalty, face);
  const brows = browPath(person, face);
  const wrinkles = elder ? wrinklesPath(face) : "";
  const crown = person.isRuler ? crownPath(face) : "";
  const hairBack = hairBackPath(person, hair, face, youth);
  const hairFront = hairFrontPath(person, hair, face, youth);

  return `<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="1" y="1" width="62" height="78" rx="8" fill="${bg}" stroke="${frame}" stroke-width="${stroke}"/>
    <path d="M14 78 C18 62 22 58 32 58 C42 58 46 62 50 78 Z" fill="${cloth(person)}"/>
    <path d="M24 54 h16 v8 h-16 z" fill="${skin}"/>
    ${hairBack}
    <ellipse cx="32" cy="${face.cy}" rx="${face.rx}" ry="${face.ry}" fill="${skin}"/>
    ${wrinkles}
    ${eyes(person, face)}
    ${brows}
    ${nose(person.race, skin, face)}
    ${tusks(person.race, face)}
    <path d="${mouth}" fill="none" stroke="#5a3a32" stroke-width="1.3" stroke-linecap="round"/>
    ${beard}
    ${hairFront}
    ${ear}
    ${crown}
  </svg>`;
}

function faceBox(race: Race): { cy: number; rx: number; ry: number } {
  switch (race) {
    case "elf":
      return { cy: 36, rx: 11, ry: 16 };
    case "dwarf":
      return { cy: 40, rx: 15, ry: 13 };
    case "orc":
      return { cy: 38, rx: 14, ry: 14 };
    case "halfling":
      return { cy: 38, rx: 14, ry: 13 };
    case "goblin":
      return { cy: 38, rx: 11, ry: 13 };
    case "human":
      return { cy: 37, rx: 13, ry: 15 };
  }
}

function ears(race: Race, skin: string, face: { cy: number; rx: number }): string {
  const y = face.cy + 1;
  const x = face.rx;
  const edge = "#5c4638";
  if (race === "elf") {
    return `<path d="M${32 - x + 1} ${y - 2} l-14 -6 l3 16 z" fill="${skin}" stroke="${edge}" stroke-width="0.6"/><path d="M${32 + x - 1} ${y - 2} l14 -6 l-3 16 z" fill="${skin}" stroke="${edge}" stroke-width="0.6"/>`;
  }
  if (race === "goblin") {
    return `<ellipse cx="${32 - x - 6}" cy="${y}" rx="8" ry="11" fill="${skin}" stroke="${edge}" stroke-width="0.6"/><ellipse cx="${32 + x + 6}" cy="${y}" rx="8" ry="11" fill="${skin}" stroke="${edge}" stroke-width="0.6"/>`;
  }
  if (race === "halfling") {
    return `<path d="M${32 - x} ${y - 1} l-6 -1 l2 7 z" fill="${skin}" stroke="${edge}" stroke-width="0.5"/><path d="M${32 + x} ${y - 1} l6 -1 l-2 7 z" fill="${skin}" stroke="${edge}" stroke-width="0.5"/>`;
  }
  if (race === "orc") {
    return `<ellipse cx="${32 - x - 1}" cy="${y + 1}" rx="3.4" ry="4.2" fill="${skin}" stroke="${edge}" stroke-width="0.5"/><ellipse cx="${32 + x + 1}" cy="${y + 1}" rx="3.4" ry="4.2" fill="${skin}" stroke="${edge}" stroke-width="0.5"/>`;
  }
  return `<ellipse cx="${32 - x}" cy="${y + 1}" rx="2.2" ry="3" fill="${skin}"/><ellipse cx="${32 + x}" cy="${y + 1}" rx="2.2" ry="3" fill="${skin}"/>`;
}

function eyes(person: PortraitSubject, face: { cy: number }): string {
  const y = face.cy - 1;
  const gap = person.race === "goblin" || person.race === "orc" ? 6 : 5;
  const r = person.race === "halfling" || person.age < youthUntil(person.race) ? 2.3 : 1.9;
  const iris = person.race === "orc" ? "#d6c15a" : person.race === "elf" ? "#6f8f62" : "#3d2a1c";
  return `<circle cx="${32 - gap}" cy="${y}" r="${r}" fill="#f7f3ea"/><circle cx="${32 + gap}" cy="${y}" r="${r}" fill="#f7f3ea"/>
    <circle cx="${32 - gap}" cy="${y}" r="${r * 0.55}" fill="${iris}"/><circle cx="${32 + gap}" cy="${y}" r="${r * 0.55}" fill="${iris}"/>`;
}

function browPath(person: PortraitSubject, face: { cy: number }): string {
  const y = face.cy - 5;
  const heavy = person.race === "orc" || person.race === "dwarf" || person.loyalty < 40;
  const drop = heavy ? 2.2 : 0.4;
  const color = person.race === "elf" ? "#6d6458" : "#2a2118";
  return `<path d="M${32 - 9} ${y + drop} Q${32 - 5} ${y - 2} ${32 - 1} ${y}" fill="none" stroke="${color}" stroke-width="${heavy ? 1.6 : 1.1}" stroke-linecap="round"/>
    <path d="M${32 + 1} ${y} Q${32 + 5} ${y - 2} ${32 + 9} ${y + drop}" fill="none" stroke="${color}" stroke-width="${heavy ? 1.6 : 1.1}" stroke-linecap="round"/>`;
}

function nose(race: Race, skin: string, face: { cy: number }): string {
  if (race === "goblin") {
    return `<path d="M32 ${face.cy + 1} l4 7 l-5 1 z" fill="${shade(skin)}"/>`;
  }
  if (race === "dwarf" || race === "orc") {
    return `<path d="M31 ${face.cy + 2} q1 5 3 0" fill="none" stroke="${shade(skin)}" stroke-width="1.4"/>`;
  }
  return `<path d="M31.4 ${face.cy + 2} q0.8 3.2 2 0" fill="none" stroke="${shade(skin)}" stroke-width="1.1"/>`;
}

function mouthPath(loyalty: number, face: { cy: number }): string {
  const y = face.cy + 8;
  if (loyalty < 40) return `M${32 - 5} ${y + 1} Q32 ${y - 2} ${32 + 5} ${y + 1}`;
  if (loyalty > 72) return `M${32 - 5} ${y - 1} Q32 ${y + 3} ${32 + 5} ${y - 1}`;
  return `M${32 - 4} ${y} L${32 + 4} ${y}`;
}

function tusks(race: Race, face: { cy: number }): string {
  if (race !== "orc") return "";
  const y = face.cy + 7;
  return `<path d="M${32 - 4} ${y} l-1 4 h2 z" fill="#f4f0e4"/><path d="M${32 + 4} ${y} l1 4 h-2 z" fill="#f4f0e4"/>`;
}

function beardPath(person: PortraitSubject, hair: string, youth: boolean): string {
  if (person.race === "dwarf" && !youth) {
    const short = person.sex === "female" ? 8 : 16;
    return `<path d="M20 ${44} q12 ${short} 12 ${short + 6} q0 ${-short} 12 ${-(short + 6)} q-6 10 -12 8 q-6 2 -12 -8 z" fill="${hair}"/>
      <path d="M24 52 q2 10 -2 14" fill="none" stroke="#1a120c" stroke-width="0.7"/>
      <path d="M32 54 q0 12 0 14" fill="none" stroke="#1a120c" stroke-width="0.7"/>
      <path d="M40 52 q-2 10 2 14" fill="none" stroke="#1a120c" stroke-width="0.7"/>`;
  }
  if (youth || person.sex === "female") return "";
  if (person.race === "orc" || mix(person.id, 4) % 3 === 0) {
    return `<path d="M24 48 q8 8 16 0 q-2 6 -8 7 q-6 -1 -8 -7 z" fill="${hair}"/>`;
  }
  return "";
}

function hairBackPath(person: PortraitSubject, hair: string, face: { cy: number; rx: number; ry: number }, youth: boolean): string {
  if (person.race === "goblin" && mix(person.id, 6) % 2 === 0) return "";
  const long = person.race === "elf" || (person.sex === "female" && person.race !== "dwarf" && !youth);
  const bottom = long ? 70 : face.cy + 4;
  return `<path d="M${32 - face.rx - 1} ${face.cy} Q32 ${face.cy - face.ry - 8} ${32 + face.rx + 1} ${face.cy} L${32 + face.rx} ${bottom} Q32 ${bottom + 4} ${32 - face.rx} ${bottom} Z" fill="${hair}"/>`;
}

function hairFrontPath(person: PortraitSubject, hair: string, face: { cy: number; rx: number }, youth: boolean): string {
  const style = mix(person.id, 5) % 4;
  if (person.race === "orc" && style < 2) {
    return `<path d="M${32 - 6} ${face.cy - 12} q6 -8 12 0 l-2 6 h-8 z" fill="${hair}"/>`;
  }
  if (person.race === "halfling" || style === 3) {
    const curl = youth ? 3 : 4;
    return `<circle cx="${32 - face.rx}" cy="${face.cy - 8}" r="${curl}" fill="${hair}"/><circle cx="32" cy="${face.cy - 14}" r="${curl + 0.5}" fill="${hair}"/><circle cx="${32 + face.rx}" cy="${face.cy - 8}" r="${curl}" fill="${hair}"/>`;
  }
  return `<path d="M${32 - face.rx} ${face.cy - 2} Q32 ${face.cy - 18} ${32 + face.rx} ${face.cy - 2} Q32 ${face.cy - 8} ${32 - face.rx} ${face.cy - 2} Z" fill="${hair}"/>`;
}

function wrinklesPath(face: { cy: number }): string {
  return `<path d="M${32 - 8} ${face.cy - 8} q4 1 8 0" fill="none" stroke="#8a624c" stroke-width="0.6" opacity="0.7"/>
    <path d="M${32 - 10} ${face.cy + 1} q2 1 3 0" fill="none" stroke="#8a624c" stroke-width="0.5" opacity="0.6"/>
    <path d="M${32 + 7} ${face.cy + 1} q2 1 3 0" fill="none" stroke="#8a624c" stroke-width="0.5" opacity="0.6"/>`;
}

function crownPath(face: { cy: number; ry: number }): string {
  const y = face.cy - face.ry - 6;
  return `<path d="M${32 - 10} ${y + 8} l3 -8 l4 6 l3 -9 l3 9 l4 -6 l3 8 z" fill="#e6c36a" stroke="#8a6a28" stroke-width="0.6"/>`;
}

function cloth(person: PortraitSubject): string {
  if (person.isRuler) return "#8d6a2f";
  switch (person.race) {
    case "elf":
      return "#3d6b52";
    case "dwarf":
      return "#7a4632";
    case "orc":
      return "#4a4034";
    case "halfling":
      return "#8a6238";
    case "goblin":
      return "#3e4a32";
    case "human":
      return "#5c4636";
  }
}

function shade(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - 35);
  const g = Math.max(0, ((n >> 8) & 255) - 30);
  const b = Math.max(0, (n & 255) - 25);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
