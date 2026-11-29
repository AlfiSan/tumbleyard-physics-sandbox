// A tiny seeded random generator (mulberry32) so the screenshot scenes
// play out the same way on every load: same seed, same tower, same collapse.
// The live game uses the same generator with a seed from the clock, so every
// player's yard feels a little different while the demos stay reproducible.

export function makeRandom(seed) {
  let state = seed >>> 0;
  return {
    // Next float in [0, 1).
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Next float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // Next integer in [min, max].
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    // Pick one element of an array.
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}

// A seed from the wall clock, for live play (never used by the demo shots).
export function clockSeed() {
  return (Date.now() % 2147483647) | 1;
}
