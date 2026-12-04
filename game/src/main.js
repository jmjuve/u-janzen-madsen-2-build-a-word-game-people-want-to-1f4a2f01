// WORDWELL bootstrap: screens, drag + keyboard input, the clock loop, and
// the screenshot presets (?shot=start|play|combo|end&seed=N).
import { Game, MIN_WORD, SIZE } from './game.js';
import { Renderer, showScreen, fillEndScreen } from './render.js';
import { applyShot } from './shots.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id);
const BEST_KEY = 'wordwell-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '') || (Date.now() % 2147483647);

let game;
let renderer;
let dragging = false;
let typed = '';
let rafId = 0;
let lastTick = 0;

function best() {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? 'null') ?? { score: 0, word: '—' };
  } catch {
    return { score: 0, word: '—' };
  }
}

function saveBest() {
  const prev = best();
  const bestWord = game.bestWord;
  if (game.score > prev.score) {
    game.newBest = true;
    try {
      window.localStorage.setItem(BEST_KEY, JSON.stringify({
        score: game.score,
        word: bestWord ? bestWord.word : '—',
      }));
    } catch { /* private mode: the score just lives for the round */ }
  }
}

function showBest() {
  const b = best();
  $('best-score').textContent = String(b.score);
  $('best-word').textContent = b.word;
}

function announce(msg) {
  $('status').textContent = msg;
}

// ---- the clock ----
function loop(nowMs) {
  if (!game.over) {
    game.tick(nowMs);
    renderer.updateHud(nowMs);
    if (game.over) endRound();
    else rafId = requestAnimationFrame(loop);
  }
}

function startRound() {
  game = new Game((Math.random() * 2147483647) | 0);
  renderer = new Renderer(game);
  window.__wordwell = { ready: true, game };
  showScreen('game');
  renderer.renderOrders();
  renderer.renderFound();
  renderer.updateHud(performance.now());
  renderer.setFeedback('Drag letters or type a word — the well is listening.');
  typed = '';
  game.start(performance.now());
  lastTick = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
  announce('Round started. 90 seconds on the clock.');
}

function endRound() {
  cancelAnimationFrame(rafId);
  sound.playEnd();
  saveBest();
  fillEndScreen(game);
  showScreen('end');
  announce(`Time. You scored ${game.score} points with ${game.wordsFound.length} words.`);
}

// ---- submitting a word ----
function submitCurrentPath(nowMs) {
  const path = [...game.path];
  const outcome = game.submitPath(nowMs);
  renderer.clearPath();
  if (!outcome.ok) {
    sound.playInvalid();
    renderer.showCurrentWord(outcome.word, 'bad');
    renderer.shakeCells(path);
    const why = outcome.reason === 'short'
      ? 'Too short — words need 3+ letters.'
      : outcome.reason === 'repeat'
        ? `<b>${outcome.word}</b> already dug up — find a fresh one.`
        : `<b>${outcome.word}</b> is not in the well's dictionary.`;
    renderer.setFeedback(why);
    return;
  }
  sound.playValid();
  if (outcome.combo > 1) sound.playCombo(outcome.combo);
  renderer.showCurrentWord(outcome.word, 'good');
  const [lr, lc] = path[path.length - 1];
  renderer.markPopped(path);
  renderer.floatScore(lr, lc, `+${outcome.points}`);
  renderer.setFeedback(
    `<b>${outcome.word}</b> +${outcome.points}` +
    (outcome.combo > 1 ? ` · combo ×${outcome.combo}!` : '') +
    (outcome.finished.length ? ` · order done +${outcome.finished.length * 150}!` : ''),
  );
  window.setTimeout(() => {
    const { fresh } = game.popPath(path);
    renderer.refreshBoard(fresh);
    renderer.renderOrders();
    renderer.renderFound();
    if (outcome.finished.length) {
      sound.playOrder();
      const [fr, fc] = path[Math.floor(path.length / 2)];
      renderer.floatScore(fr, fc, `ORDER +${outcome.finished.length * 150}`, 'order');
    }
  }, 320);
  announce(`${outcome.word} for ${outcome.points} points.`);
}

// ---- pointer drag ----
function tileFromEvent(e) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (!el) return null;
  const tile = el.closest('.tile');
  if (!tile) return null;
  return [Number(tile.dataset.r), Number(tile.dataset.c)];
}

function bindBoard() {
  const board = $('board');
  board.addEventListener('pointerdown', (e) => {
    if (game.over || game.paused) return;
    const cell = tileFromEvent(e);
    if (!cell) return;
    e.preventDefault();
    dragging = true;
    game.path = [];
    if (game.addToPath(cell[0], cell[1])) {
      sound.playPick(0);
      renderer.showCurrentWord(game.pathWord());
      renderer.drawPath();
    }
    board.setPointerCapture(e.pointerId);
  });
  board.addEventListener('pointermove', (e) => {
    if (!dragging || game.over || game.paused) return;
    const cell = tileFromEvent(e);
    if (!cell) return;
    if (game.addToPath(cell[0], cell[1])) {
      sound.playPick(game.path.length);
      renderer.showCurrentWord(game.pathWord());
      renderer.drawPath();
    }
  });
  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (game.path.length >= MIN_WORD) submitCurrentPath(performance.now());
    else if (game.path.length > 0) {
      renderer.clearPath();
      renderer.showCurrentWord('');
    }
  };
  board.addEventListener('pointerup', finishDrag);
  board.addEventListener('pointercancel', () => {
    dragging = false;
    renderer.clearPath();
    renderer.showCurrentWord('');
  });
}

// ---- keyboard play: type the word, Enter submits ----
function bindKeyboard() {
  window.addEventListener('keydown', (e) => {
    if ($('screen-game').classList.contains('hidden') || game.over || game.paused) return;
    if (e.key === 'Enter') {
      const word = typed.toUpperCase();
      typed = '';
      if (!word) return;
      const path = game.findPath(word);
      if (!path) {
        sound.playInvalid();
        renderer.showCurrentWord(word, 'bad');
        renderer.setFeedback(`<b>${word}</b> is not on the board — trace it with the mouse instead.`);
        return;
      }
      game.path = path;
      renderer.drawPath();
      submitCurrentPath(performance.now());
      return;
    }
    if (e.key === 'Backspace') {
      typed = typed.slice(0, -1);
      renderer.showCurrentWord(typed.toUpperCase());
      return;
    }
    if (/^[a-zA-Z]$/.test(e.key) && typed.length < SIZE + 2) {
      typed += e.key.toUpperCase();
      renderer.showCurrentWord(typed);
    }
  });
}

// ---- buttons ----
function bindButtons() {
  $('btn-play').addEventListener('click', () => {
    sound.playValid();
    startRound();
  });
  $('btn-again').addEventListener('click', startRound);
  $('btn-menu').addEventListener('click', () => {
    showBest();
    showScreen('start');
  });
  $('btn-sound').addEventListener('click', () => {
    sound.setMuted(!sound.isMuted());
    $('btn-sound').textContent = sound.isMuted() ? '🔇' : '🔊';
  });
  $('btn-help').addEventListener('click', () => $('help-pop').classList.remove('hidden'));
  $('btn-help-close').addEventListener('click', () => $('help-pop').classList.add('hidden'));
  window.addEventListener('resize', () => renderer && renderer.drawPath());
}

// ---- boot ----
function boot() {
  showBest();
  bindButtons();
  bindKeyboard();
  if (shot) {
    // Screenshot mode: a frozen preset state, no clock, no input.
    const preset = applyShot(shot, seed);
    game = preset.game;
    renderer = new Renderer(game);
    showScreen('game');
    renderer.renderOrders();
    renderer.renderFound();
    renderer.updateHud(1000);
    renderer.drawPath();
    if (preset.frozenWord) renderer.showCurrentWord(preset.frozenWord, 'good');
    if (preset.feedback) renderer.setFeedback(preset.feedback);
    if (preset.endScreen) {
      fillEndScreen(game);
      showScreen('end');
    } else if (preset.startScreen) {
      showScreen('start');
    }
    bindBoard();
    window.__wordwell = { ready: true, game };
    return;
  }
  game = new Game(seed);
  renderer = new Renderer(game);
  showScreen('start');
  bindBoard();
  window.__wordwell = { ready: true, game };
}

boot();
