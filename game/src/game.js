// WORDWELL game state: the board, the drag path, scoring, combos, orders
// and the 90-second clock. No DOM in here — render.js draws what this holds.
import { WORD_SET } from './words.js';
import { drawLetter, LETTER_VALUES, mulberry32 } from './rng.js';
import { makeOrder, orderFinished, ORDER_REWARD } from './orders.js';

export const SIZE = 6;
export const ROUND_SECONDS = 90;
export const MIN_WORD = 3;
export const COMBO_WINDOW_MS = 10000;

// Length pays: a 3-letter word is worth its letters, an 8-letter word four times them.
export const LENGTH_MULT = { 3: 1, 4: 1.5, 5: 2, 6: 2.5, 7: 3, 8: 4 };

export function lengthMultiplier(len) {
  return LENGTH_MULT[Math.min(len, 8)] ?? 4;
}

export function scoreWord(word, combo) {
  const letters = [...word].reduce((sum, ch) => sum + (LETTER_VALUES[ch] ?? 1), 0);
  return Math.round(letters * lengthMultiplier(word.length) * combo);
}

function neighbours(r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) out.push([nr, nc]);
    }
  }
  return out;
}

export class Game {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rand = mulberry32(this.seed);
    this.board = [];
    this.path = []; // [[row, col], ...] in drag order
    this.score = 0;
    this.wordsFound = []; // { word, points } newest last
    this.foundSet = new Set();
    this.combo = 1;
    this.comboStreak = 0;
    this.lastWordAt = 0;
    this.orders = [];
    this.ordersDone = 0;
    this.timeLeft = ROUND_SECONDS;
    this.over = false;
    this.startedAt = 0;
    this.paused = false;
    this.newBest = false;
    this.fillBoard();
    this.refreshOrders(true);
  }

  fillBoard() {
    this.board = [];
    for (let r = 0; r < SIZE; r++) {
      const row = [];
      for (let c = 0; c < SIZE; c++) row.push(drawLetter(this.rand));
      this.board.push(row);
    }
  }

  boardLetters() {
    return new Set(this.board.flat());
  }

  refreshOrders(initial = false) {
    const used = new Set();
    const keep = initial ? [] : this.orders.filter((o) => !o.done);
    for (const o of keep) used.add(o.key ?? o.kind);
    while (keep.length < 3) {
      keep.push(makeOrder(this.rand, this.boardLetters(), used));
      used.add(keep[keep.length - 1].key ?? keep[keep.length - 1].kind);
    }
    this.orders = keep;
  }

  letterAt(r, c) {
    return this.board[r][c];
  }

  pathWord() {
    return this.path.map(([r, c]) => this.board[r][c]).join('');
  }

  canAdd(r, c) {
    if (this.path.length === 0) return true;
    if (this.path.some(([pr, pc]) => pr === r && pc === c)) return false;
    const [lr, lc] = this.path[this.path.length - 1];
    return Math.abs(lr - r) <= 1 && Math.abs(lc - c) <= 1;
  }

  addToPath(r, c) {
    if (this.canAdd(r, c)) {
      this.path.push([r, c]);
      return true;
    }
    return false;
  }

  // Keyboard play: find a path spelling `word` on the board (depth-first,
  // touching tiles only, no reuse). Returns the path or null.
  findPath(word) {
    const letters = [...word];
    const seen = new Set();
    const path = [];
    const dfs = (r, c, i) => {
      if (this.board[r][c] !== letters[i]) return false;
      const key = r * SIZE + c;
      if (seen.has(key)) return false;
      seen.add(key);
      path.push([r, c]);
      if (i === letters.length - 1) return true;
      for (const [nr, nc] of neighbours(r, c)) {
        if (dfs(nr, nc, i + 1)) return true;
      }
      path.pop();
      seen.delete(key);
      return false;
    };
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (dfs(r, c, 0)) return [...path];
      }
    }
    return null;
  }

  // Submit the current path. Returns an outcome object the renderer reads.
  submitPath(nowMs) {
    const word = this.pathWord();
    this.path = [];
    return this.submitWord(word, nowMs);
  }

  submitWord(word, nowMs) {
    if (word.length < MIN_WORD) {
      return { ok: false, reason: 'short', word };
    }
    if (!WORD_SET.has(word.toLowerCase())) {
      this.combo = 1;
      this.comboStreak = 0;
      return { ok: false, reason: 'unknown', word };
    }
    if (this.foundSet.has(word)) {
      return { ok: false, reason: 'repeat', word };
    }
    // Combo: a valid word inside the window raises the multiplier.
    if (nowMs - this.lastWordAt <= COMBO_WINDOW_MS && this.lastWordAt > 0) {
      this.combo = Math.min(this.combo + 1, 5);
    } else {
      this.combo = 1;
    }
    this.comboStreak += 1;
    this.lastWordAt = nowMs;
    const points = scoreWord(word, this.combo);
    this.score += points;
    this.wordsFound.push({ word, points });
    this.foundSet.add(word);

    // Orders pay +150 and are replaced.
    const finished = [];
    for (const order of this.orders) {
      if (!order.done && orderFinished(order, word, this.comboStreak)) {
        order.done = true;
        finished.push(order);
      }
    }
    if (finished.length) {
      this.score += finished.length * ORDER_REWARD;
      this.ordersDone += finished.length;
    }
    return { ok: true, word, points, combo: this.combo, finished };
  }

  // Remove the used tiles, let the letters above fall, rain in fresh ones.
  // Returns the popped cells and the fresh cells that rained in, so the
  // renderer can animate both.
  popPath(path) {
    const popped = [...path];
    const used = new Set(path.map(([r, c]) => r * SIZE + c));
    const fresh = [];
    for (let c = 0; c < SIZE; c++) {
      const column = [];
      let poppedInColumn = 0;
      for (let r = SIZE - 1; r >= 0; r--) {
        if (!used.has(r * SIZE + c)) column.push(this.board[r][c]);
        else poppedInColumn++;
      }
      while (column.length < SIZE) column.push(drawLetter(this.rand));
      for (let r = SIZE - 1; r >= 0; r--) {
        this.board[r][c] = column[SIZE - 1 - r];
      }
      for (let r = 0; r < poppedInColumn; r++) fresh.push([r, c]);
    }
    if (this.orders.some((o) => o.done)) this.refreshOrders();
    return { popped, fresh };
  }

  tick(nowMs) {
    if (this.over || this.paused || !this.startedAt) return;
    this.timeLeft = Math.max(0, ROUND_SECONDS - (nowMs - this.startedAt) / 1000);
    if (this.timeLeft <= 0) this.over = true;
    // Combo decays when the window passes with no word.
    if (this.lastWordAt > 0 && nowMs - this.lastWordAt > COMBO_WINDOW_MS) {
      this.combo = 1;
      this.comboStreak = 0;
    }
  }

  start(nowMs) {
    this.startedAt = nowMs;
  }

  get bestWord() {
    let best = null;
    for (const w of this.wordsFound) {
      if (!best || w.points > best.points) best = w;
    }
    return best;
  }

  get longestWord() {
    let best = 0;
    for (const w of this.wordsFound) best = Math.max(best, w.word.length);
    return best;
  }
}
