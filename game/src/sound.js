// Tiny synthesized sounds for WORDWELL: no audio files, just WebAudio.
// Every effect is a few oscillators, so the game stays silent on the wire
// and still pops, dings and cheers where it counts.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  gain.gain.setValueAtTime(0.0001, ac.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(vol, ac.currentTime + start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.05);
}

// A soft pop for each tile picked in a drag.
export function playPick(step) {
  tone(420 + step * 45, 0, 0.09, 'triangle', 0.08);
}
// A bright two-note ding for a valid word.
export function playValid() {
  tone(523.25, 0, 0.12, 'sine', 0.12);
  tone(783.99, 0.07, 0.18, 'sine', 0.12);
}
// A low buzz for a word the well refuses.
export function playInvalid() {
  tone(140, 0, 0.16, 'sawtooth', 0.05);
}
// A little arpeggio when an order is finished.
export function playOrder() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.07, 0.16, 'triangle', 0.1));
}
// A rising run when the combo climbs.
export function playCombo(level) {
  const base = 440 + level * 60;
  tone(base, 0, 0.1, 'triangle', 0.09);
  tone(base * 1.25, 0.06, 0.14, 'triangle', 0.09);
}
// A warm fanfare at the end of the round.
export function playEnd() {
  [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.11));
}
