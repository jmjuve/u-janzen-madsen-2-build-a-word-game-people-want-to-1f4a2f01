// Seeded random numbers and the letter bag for WORDWELL.
// One tiny PRNG (mulberry32) drives every random draw so a seed replays the
// same well: screenshots use a fixed seed, real games seed from the clock.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Scrabble-style letter values: rare letters pay.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};
export const RARE_LETTERS = new Set(['J', 'Q', 'X', 'Z', 'K']);

// Weighted bag: common letters turn up more often, so the well stays spellable.
const BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['T', 9], ['N', 8], ['R', 8],
  ['S', 8], ['L', 7], ['D', 6], ['U', 4], ['G', 5], ['C', 5], ['P', 5],
  ['M', 5], ['B', 4], ['F', 4], ['H', 4], ['W', 4], ['Y', 4], ['V', 3],
  ['K', 3], ['J', 2], ['X', 1], ['Q', 1], ['Z', 1],
];
const BAG_FLAT = [];
for (const [letter, count] of BAG) {
  for (let i = 0; i < count; i++) BAG_FLAT.push(letter);
}

export function drawLetter(rand) {
  return BAG_FLAT[Math.floor(rand() * BAG_FLAT.length)];
}
