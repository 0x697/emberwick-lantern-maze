// A tiny seeded random source. The same seed always builds the same maze,
// which keeps screenshots, retries and par times honest.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function int(min, maxInclusive) {
    return min + Math.floor(next() * (maxInclusive - min + 1));
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const held = copy[i];
      copy[i] = copy[j];
      copy[j] = held;
    }
    return copy;
  }
  function chance(probability) {
    return next() < probability;
  }
  return { next, range, int, pick, shuffle, chance };
}

// Stable per-cell decoration hash: stone flecks and floor sparkle must not
// crawl between frames, so they come from the cell address, not the clock.
export function cellHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
