// Small seeded random source (xorshift32). Same seed, same race, every time:
// the staged screenshots and the trackside decoration depend on it.
export function rng32(seed) {
  let s = ((seed * 2654435761) >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
