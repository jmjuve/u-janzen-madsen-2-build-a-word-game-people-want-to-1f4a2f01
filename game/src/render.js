// WORDWELL renderer: turns a Game into DOM. The board is a grid of tiles,
// the drag path is an SVG polyline over it, and points float up where the
// word popped. All game numbers come from the Game; this file only draws.
import { LETTER_VALUES, RARE_LETTERS } from './rng.js';
import { ORDER_REWARD } from './orders.js';
import { COMBO_WINDOW_MS, ROUND_SECONDS, SIZE } from './game.js';

const $ = (id) => document.getElementById(id);

export class Renderer {
  constructor(game) {
    this.game = game;
    this.boardEl = $('board');
    this.tileEls = [];
    this.buildBoard();
  }

  buildBoard() {
    this.boardEl.innerHTML = '';
    this.tileEls = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const tile = document.createElement('div');
        tile.className = 'tile';
        tile.dataset.r = String(r);
        tile.dataset.c = String(c);
        tile.textContent = this.game.letterAt(r, c);
        const val = document.createElement('span');
        val.className = 'val';
        val.textContent = String(LETTER_VALUES[this.game.letterAt(r, c)] ?? 1);
        tile.appendChild(val);
        if (RARE_LETTERS.has(this.game.letterAt(r, c))) tile.classList.add('rare');
        this.boardEl.appendChild(tile);
        this.tileEls.push(tile);
      }
    }
  }

  tileAt(r, c) {
    return this.tileEls[r * SIZE + c];
  }

  // Redraw letters after a pop; `fresh` cells get the drop-in animation.
  refreshBoard(fresh = []) {
    const freshSet = new Set(fresh.map(([r, c]) => r * SIZE + c));
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const tile = this.tileAt(r, c);
        const letter = this.game.letterAt(r, c);
        tile.childNodes[0].textContent = letter;
        tile.querySelector('.val').textContent = String(LETTER_VALUES[letter] ?? 1);
        tile.classList.toggle('rare', RARE_LETTERS.has(letter));
        tile.classList.remove('sel', 'pop', 'shake');
        if (freshSet.has(r * SIZE + c)) {
          tile.classList.remove('drop');
          void tile.offsetWidth; // restart the animation
          tile.classList.add('drop');
        }
      }
    }
  }

  markPopped(cells) {
    for (const [r, c] of cells) this.tileAt(r, c).classList.add('pop');
  }

  shakeCells(cells) {
    for (const [r, c] of cells) {
      const tile = this.tileAt(r, c);
      tile.classList.remove('shake');
      void tile.offsetWidth;
      tile.classList.add('shake');
    }
  }

  // Paint the drag path: selected tiles glow and an SVG line joins them.
  drawPath() {
    const path = this.game.path;
    for (const tile of this.tileEls) tile.classList.remove('sel');
    for (const [r, c] of path) this.tileAt(r, c).classList.add('sel');
    const svg = $('path-line');
    svg.innerHTML = '';
    if (path.length < 2) return;
    const wrap = $('board-wrap').getBoundingClientRect();
    const points = path.map(([r, c]) => {
      const rect = this.tileAt(r, c).getBoundingClientRect();
      return `${rect.left - wrap.left + rect.width / 2},${rect.top - wrap.top + rect.height / 2}`;
    });
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', points.join(' '));
    svg.appendChild(poly);
    // Keep the line honest when the window resizes mid-drag.
    svg.setAttribute('viewBox', `0 0 ${wrap.width} ${wrap.height}`);
  }

  clearPath() {
    this.game.path = [];
    this.drawPath();
  }

  showCurrentWord(word, state = '') {
    const el = $('current-word');
    el.classList.remove('bad', 'good');
    if (!word) {
      el.innerHTML = '<span class="placeholder">Drag letters or type a word…</span>';
      return;
    }
    el.textContent = word;
    if (state) el.classList.add(state);
  }

  setFeedback(html) {
    $('feedback').innerHTML = html;
  }

  updateHud(nowMs) {
    $('hud-score').textContent = String(this.game.score);
    $('hud-words').textContent = String(this.game.wordsFound.length);
    const secs = Math.ceil(this.game.timeLeft);
    $('hud-time').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    const pct = Math.max(0, (this.game.timeLeft / ROUND_SECONDS) * 100);
    const fill = $('time-fill');
    fill.style.width = `${pct}%`;
    fill.classList.toggle('low', this.game.timeLeft <= 10);
    $('hud-time').parentElement.classList.toggle('low', this.game.timeLeft <= 10);
    $('hud-combo').textContent = `×${this.game.combo}`;
    const comboPct = this.game.lastWordAt > 0
      ? Math.max(0, 100 - ((nowMs - this.game.lastWordAt) / COMBO_WINDOW_MS) * 100)
      : 0;
    $('combo-fill').style.width = `${comboPct}%`;
  }

  renderOrders() {
    const ul = $('orders');
    ul.innerHTML = '';
    for (const order of this.game.orders) {
      const li = document.createElement('li');
      if (order.done) li.className = 'done';
      li.innerHTML = `${order.text} <span class="ord-reward">+${ORDER_REWARD}</span>`;
      ul.appendChild(li);
    }
  }

  renderFound() {
    const list = $('found-list');
    list.innerHTML = '';
    const found = [...this.game.wordsFound].reverse();
    for (const { word, points } of found) {
      const li = document.createElement('li');
      li.innerHTML = `<b>${word}</b> <span class="pts">+${points}</span>`;
      list.appendChild(li);
    }
    $('found-count').textContent = String(this.game.wordsFound.length);
  }

  // A "+points" bubble that floats up from a board cell.
  floatScore(r, c, text, kind = '') {
    const layer = $('float-layer');
    const wrap = $('board-wrap').getBoundingClientRect();
    const rect = this.tileAt(r, c).getBoundingClientRect();
    const bubble = document.createElement('div');
    bubble.className = `float-score ${kind}`;
    bubble.textContent = text;
    bubble.style.left = `${rect.left - wrap.left + rect.width / 2}px`;
    bubble.style.top = `${rect.top - wrap.top}px`;
    layer.appendChild(bubble);
    window.setTimeout(() => bubble.remove(), 1050);
  }
}

export function showScreen(name) {
  for (const id of ['screen-start', 'screen-game', 'screen-end']) {
    $(id).classList.toggle('hidden', id !== `screen-${name}`);
  }
}

export function fillEndScreen(game) {
  $('end-score').textContent = String(game.score);
  $('end-words').textContent = String(game.wordsFound.length);
  const best = game.bestWord;
  $('end-best').textContent = best ? best.word : '—';
  $('end-longest').textContent = String(game.longestWord);
  $('end-orders').textContent = String(game.ordersDone);
  $('end-list').textContent = game.wordsFound.length
    ? game.wordsFound.map((w) => w.word).join(' · ')
    : 'No words this time — the well keeps its secrets.';
  $('end-newbest').classList.toggle('hidden', !game.newBest);
  $('end-title').textContent = game.score >= 1500 ? 'Well master!' : game.score >= 800 ? 'Fine digging!' : "Time's up!";
}
