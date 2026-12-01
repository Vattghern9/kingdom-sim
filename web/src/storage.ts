import { allowCloudWrites, cloudGet, cloudSet } from "./telegram";

export type Speed = "slow" | "steady" | "fast";
export type Tab = "map" | "people" | "chronicle";

export interface SaveGame {
  v: 1;
  seed: string;
  steps: number;
  savedAt: number;
  speed: Speed;
}

const LOCAL_KEY = "kingdom-sim-reign";
const MAX_SEED = (1n << 64n) - 1n;

export function parseSeed(text: string): bigint | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  try {
    const value = BigInt(trimmed);
    if (value < 0n || value > MAX_SEED) return null;
    return value;
  } catch {
    return null;
  }
}

export function randomSeed(): bigint {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  const value = (buffer[0] % 999_999_999) + 1;
  return BigInt(value);
}

export async function loadSave(): Promise<SaveGame | null> {
  const local = readLocal();
  const cloudRead = await cloudGet();
  allowCloudWrites(cloudRead.available);
  const cloud = cloudRead.value ? parseSave(cloudRead.value) : null;
  if (local && cloud) return local.savedAt >= cloud.savedAt ? local : cloud;
  return cloud ?? local;
}

export function writeSave(save: SaveGame): void {
  const raw = JSON.stringify(save);
  try {
    localStorage.setItem(LOCAL_KEY, raw);
  } catch {
    /* Private mode can refuse storage. The reign still runs. */
  }
  cloudSet(raw);
}

function readLocal(): SaveGame | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? parseSave(raw) : null;
  } catch {
    return null;
  }
}

function parseSave(raw: string): SaveGame | null {
  try {
    const value = JSON.parse(raw) as Partial<SaveGame>;
    if (value.v !== 1 || typeof value.seed !== "string" || typeof value.steps !== "number") return null;
    if (!parseSeed(value.seed)) return null;
    if (!Number.isInteger(value.steps) || value.steps < 0 || value.steps > 20000) return null;
    const speed: Speed = value.speed === "slow" || value.speed === "fast" ? value.speed : "steady";
    return {
      v: 1,
      seed: value.seed,
      steps: value.steps,
      savedAt: typeof value.savedAt === "number" ? value.savedAt : 0,
      speed,
    };
  } catch {
    return null;
  }
}
