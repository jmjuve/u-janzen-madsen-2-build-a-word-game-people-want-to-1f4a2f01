// Orders: the side quests that pay +150 in WORDWELL.
// An order names one thing to do; the game checks it after every valid word.
// Kinds: spell a word of at least N letters, use a given letter, start with a
// given letter, spell a word with no E, spell K words in a row (chain).
import { RARE_LETTERS } from './rng.js';

export const ORDER_REWARD = 150;

const COMMON_STARTERS = ['S', 'T', 'C', 'B', 'P', 'M', 'R', 'F', 'W', 'G', 'H', 'D', 'L'];
const CHAIN_LENGTHS = [2, 3, 3];

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

// Build one order. `boardLetters` is the set of letters currently on the
// board, so a "use letter X" order only asks for a letter that is actually there.
// `usedKeys` holds the keys of the orders already live, so no two orders
// ever ask the same thing.
export function makeOrder(rand, boardLetters, usedKeys) {
  const kinds = ['length', 'letter', 'start', 'noE', 'chain'];
  // Try kinds in random order until one yields a fresh key.
  for (let attempt = 0; attempt < kinds.length * 2; attempt++) {
    const kind = pick(rand, kinds);
    const order = buildOrder(rand, kind, boardLetters);
    if (!usedKeys.has(order.key)) return order;
  }
  // Every kind collided (rare): fall back to a length order with a fresh size.
  for (const n of [5, 6, 7, 8]) {
    if (!usedKeys.has(`length:${n}`)) {
      return { kind: 'length', n, key: `length:${n}`, text: `Spell a ${n}-letter word`, done: false };
    }
  }
  return { kind: 'length', n: 8, key: 'length:8', text: 'Spell an 8-letter word', done: false };
}

function buildOrder(rand, kind, boardLetters) {
  if (kind === 'length') {
    const n = pick(rand, [5, 6, 6, 7]);
    return { kind, n, key: `length:${n}`, text: `Spell a ${n}-letter word`, done: false };
  }
  if (kind === 'letter') {
    const rareOnBoard = [...boardLetters].filter((l) => RARE_LETTERS.has(l));
    const pool = rareOnBoard.length ? rareOnBoard : [...boardLetters].filter((l) => !'AEIOU'.includes(l));
    const letter = pick(rand, pool.length ? pool : [...boardLetters]);
    return { kind, letter, key: `letter:${letter}`, text: `Use the letter ${letter}`, done: false };
  }
  if (kind === 'start') {
    const letter = pick(rand, COMMON_STARTERS);
    return { kind, letter, key: `start:${letter}`, text: `Start a word with ${letter}`, done: false };
  }
  if (kind === 'noE') {
    return { kind, key: 'noE', text: 'Spell a word with no E in it', done: false };
  }
  // chain
  const n = pick(rand, CHAIN_LENGTHS);
  return { kind, n, key: `chain:${n}`, text: `Spell ${n} words in a row`, done: false, progress: 0 };
}

// Does this word finish the order? `streak` is the current combo streak
// (valid words in a row without a miss).
export function orderFinished(order, word, streak) {
  if (order.kind === 'length') return word.length >= order.n;
  if (order.kind === 'letter') return word.includes(order.letter);
  if (order.kind === 'start') return word.startsWith(order.letter);
  if (order.kind === 'noE') return !word.includes('E');
  if (order.kind === 'chain') return streak >= order.n;
  return false;
}

// For chain orders, how far along is the streak?
export function orderProgress(order, streak) {
  if (order.kind === 'chain') return Math.min(streak, order.n);
  return order.done ? 1 : 0;
}
