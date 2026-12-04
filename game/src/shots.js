// Screenshot presets for WORDWELL: deterministic states the maker shoots.
// ?shot=start shows the title screen, ?shot=play a round in progress with a
// word traced on the board, ?shot=combo an order just finished at combo x3,
// ?shot=end the final score card. Each uses a fixed seed, so the same URL
// always renders the same picture. The clock is frozen in every preset.
import { Game, SIZE } from './game.js';
import { WORD_SET } from './words.js';
import { fillEndScreen } from './render.js';

// The longest word on a board: enumerate every self-avoiding walk up to 6
// tiles and keep the dictionary words it spells. A board almost always holds
// a 6-letter word; the play preset traces the first one found.
function longestWordOnBoard(game) {
  const found = [];
  const dirs = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr || dc) dirs.push([dr, dc]);
    }
  }
  const walk = (r, c, word, seen, path) => {
    if (word.length >= 3 && WORD_SET.has(word.toLowerCase())) {
      found.push({ word, path: [...path] });
    }
    if (word.length === 6) return;
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE || seen.has(nr * SIZE + nc)) continue;
      seen.add(nr * SIZE + nc);
      path.push([nr, nc]);
      walk(nr, nc, word + game.board[nr][nc], seen, path);
      path.pop();
      seen.delete(nr * SIZE + nc);
    }
  };
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      walk(r, c, game.board[r][c], new Set([r * SIZE + c]), [[r, c]]);
    }
  }
  found.sort((a, b) => b.word.length - a.word.length || a.word.localeCompare(b.word));
  return found[0] ?? null;
}

// A board with a 6-letter word to trace: try seeds in order until one holds one.
function boardWithWord(seed) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const game = new Game(seed + attempt);
    const best = longestWordOnBoard(game);
    if (best && best.word.length >= 6) return { game, path: best.path, word: best.word };
  }
  const game = new Game(seed);
  const best = longestWordOnBoard(game);
  return { game, path: best ? best.path : null, word: best ? best.word : '' };
}

export function applyShot(shot, seed) {
  const out = {};
  if (shot === 'play' || shot === 'combo') {
    const { game, path, word } = boardWithWord(seed);
    // A round already under way: points on the board, words found, orders live.
    game.score = shot === 'combo' ? 1240 : 860;
    game.timeLeft = shot === 'combo' ? 41 : 47;
    game.wordsFound = [
      { word: 'WELL', points: 24 },
      { word: 'DIG', points: 12 },
      { word: 'GOLD', points: 36 },
      { word: 'STREAM', points: 95 },
    ];
    for (const w of game.wordsFound) game.foundSet.add(w.word);
    game.combo = shot === 'combo' ? 3 : 1;
    game.comboStreak = shot === 'combo' ? 3 : 0;
    game.lastWordAt = 1000;
    game.paused = true;
    game.startedAt = 1; // keeps the HUD live without ticking
    if (shot === 'combo') {
      game.orders[0] = { kind: 'length', n: 6, key: 'length:6', text: 'Spell a 6-letter word', done: true };
      game.ordersDone = 1;
      game.score += 150;
    }
    if (path) game.path = path;
    out.game = game;
    out.frozenWord = word;
    out.feedback = shot === 'combo'
      ? '<b>Order done!</b> Spell a 6-letter word — +150'
      : `Trace the glowing path, then release to spell <b>${word}</b>`;
    return out;
  }
  if (shot === 'end') {
    const game = new Game(seed);
    game.score = 1875;
    game.timeLeft = 0;
    game.over = true;
    game.wordsFound = [
      { word: 'WONDER', points: 150 },
      { word: 'STREAM', points: 95 },
      { word: 'GOLD', points: 36 },
      { word: 'WELL', points: 24 },
      { word: 'DIG', points: 12 },
      { word: 'BRAVE', points: 60 },
      { word: 'QUICK', points: 110 },
    ];
    for (const w of game.wordsFound) game.foundSet.add(w.word);
    game.ordersDone = 2;
    game.newBest = true;
    game.paused = true;
    out.game = game;
    out.endScreen = true;
    return out;
  }
  // 'start' and anything else: a fresh game behind the title screen.
  const game = new Game(seed);
  game.paused = true;
  out.game = game;
  out.startScreen = true;
  return out;
}
