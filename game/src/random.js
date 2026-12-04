// Starlight Survey — deterministic randomness, so a seed always builds the same sector.
// One clear job: a small seeded generator and the helpers that draw from it.

/** Mulberry32: a tiny seeded PRNG with a long, even period. */
export function makeRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) drawn from `random`. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** An integer in [min, max] drawn from `random`. */
export function rangeInt(random, min, max) {
  return Math.floor(range(random, min, max + 1));
}

/** One element of `items`, drawn from `random`; undefined when there is nothing to pick. */
export function pick(random, items) {
  if (items.length === 0) return undefined;
  return items[Math.floor(random() * items.length)];
}
