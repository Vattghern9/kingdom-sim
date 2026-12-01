/** SplitMix64. Every random choice goes through this generator so a seed
 * replays the same reign as the Swift package. Arithmetic is wrapping uint64. */
const MASK = 0xffffffffffffffffn;
const GOLDEN = 0x9e3779b97f4a7c15n;

export class SeededRNG {
  private state: bigint;

  constructor(seed: bigint) {
    const value = seed & MASK;
    this.state = value === 0n ? GOLDEN : value;
  }

  next(): bigint {
    this.state = (this.state + GOLDEN) & MASK;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK;
    return (z ^ (z >> 31n)) & MASK;
  }

  /** Uniform value in `0..<upper`. */
  nextInt(upper: number): number {
    if (upper <= 0) throw new Error("nextInt requires a positive upper bound");
    return Number(this.next() % BigInt(upper));
  }

  int(lower: number, upper: number): number {
    const span = upper - lower + 1;
    if (span <= 0) throw new Error("int range is empty");
    return lower + this.nextInt(span);
  }

  /** `percent` is clamped to 0...100. 0 never passes, 100 always does. */
  chance(percent: number): boolean {
    const p = Math.min(100, Math.max(0, percent));
    return this.nextInt(100) < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error("pick requires items");
    return items[this.nextInt(items.length)];
  }

  pickWeighted<T>(items: readonly (readonly [T, number])[]): T {
    let total = 0;
    for (const item of items) {
      if (item[1] > 0) total += item[1];
    }
    if (total <= 0) throw new Error("pickWeighted requires a positive weight");
    let roll = this.nextInt(total);
    for (const item of items) {
      if (item[1] <= 0) continue;
      roll -= item[1];
      if (roll < 0) return item[0];
    }
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i][1] > 0) return items[i][0];
    }
    throw new Error("pickWeighted failed");
  }

  shuffle<T>(items: T[]): void {
    if (items.length <= 1) return;
    for (let index = items.length - 1; index >= 1; index--) {
      const swap = this.nextInt(index + 1);
      if (index !== swap) {
        const tmp = items[index];
        items[index] = items[swap];
        items[swap] = tmp;
      }
    }
  }
}

export function clampInt(value: number, lower: number, upper: number): number {
  return Math.min(upper, Math.max(lower, value));
}

/** Swift integer division truncates toward zero. */
export function idiv(value: number, divisor: number): number {
  return Math.trunc(value / divisor);
}
