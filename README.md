# WORDWELL — dig words out of a living letter well

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jmjuve/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/jmjuve/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original word game for the make.fun bounty
**"Build a Word Game People Want to Play"**. No install, no network, no
account — just you and the well.

## The game

A 6×6 well of letter tiles. **Drag** a path through touching letters to spell
a word (3+ letters), or **type** it and press **Enter**. Valid words **pop**:
the letters vanish, the ones above fall, and fresh letters rain in.

**The twist:** the board is alive. Spelling a word reshapes the well — the
letters you leave behind decide what you can spell next. Plan the pop, not
just the word.

- **Scoring** — letters carry Scrabble-style values; longer words multiply
  (3 letters ×1 … 8 letters ×4).
- **Combo** — a valid word within 10 seconds of the last one raises the
  multiplier, up to ×5.
- **Orders** — three side quests (spell a 6-letter word, use the letter Z,
  start a word with S, spell a word with no E, spell 3 in a row…) each pay
  **+150** and are replaced when finished.
- **Clock** — 90 seconds a round. End screen shows score, words found, best
  word, longest word and orders done, with a Play Again button.
- **Sound** — tiny synthesized pops, dings and fanfares (WebAudio, no files);
  mute with the 🔊 button.

## How to play

1. Drag through touching letters (up, down, sideways or diagonal) — or type
   a word and press Enter.
2. Release on 3+ letters. If the word is in the well's dictionary it pops
   and scores; if not, the well shakes its head.
3. Watch the orders on the right: finishing one is worth 150 points.
4. Keep the combo alive — a word every 10 seconds keeps the multiplier up.

## Run

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html`.
Screenshots are deterministic presets: open
`game/index.html?shot=start|play|combo|end&seed=1`.

## Layout

- `game/index.html` — page shell
- `game/styles.css` — the deep-well look
- `game/src/main.js` — bootstrap, drag + keyboard input, clock loop
- `game/src/game.js` — board, scoring, combos, orders, timer
- `game/src/render.js` — DOM drawing: tiles, path line, HUD, found words
- `game/src/orders.js` — order kinds and completion checks
- `game/src/rng.js` — seeded random, letter values and the letter bag
- `game/src/sound.js` — synthesized WebAudio effects
- `game/src/shots.js` — deterministic screenshot presets
- `game/src/words.js` — the dictionary (6,942 common English words, 3–8 letters)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` and writes
  `dossier.json` with the vendored make.fun library
- `screenshots/` — 3–4 real renders of the game (cover first)

## License

MIT — see LICENSE.
