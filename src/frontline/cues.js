// Sounds only this game makes: the few moments that must never be mistaken for one another.
// `k` is the kit from game/audio.js: note(from, to, wave, at, length, volume) and transient(at, length, volume, hz).
const NOTE = (midi) => 440 * 2 ** ((midi - 69) / 12);
const brass = (k, midi, at, length, volume) => {
  k.note(NOTE(midi), NOTE(midi), 'square', at, length, volume * 0.5);
  k.note(NOTE(midi - 12), NOTE(midi - 12), 'triangle', at, length, volume);
};
export const CUES = {
  tap(k) {
    k.note(520, 390, 'triangle', k.now, 0.05, 0.02);
  },
  choose(k) {
    k.transient(k.now, 0.05, 0.03, 900);
    k.note(NOTE(64), NOTE(64), 'triangle', k.now, 0.08, 0.035);
    k.note(NOTE(71), NOTE(71), 'triangle', k.now + 0.06, 0.12, 0.035);
  },
  level(k) {
    [67, 72].forEach((midi, i) => k.note(NOTE(midi), NOTE(midi), 'triangle', k.now + i * 0.07, 0.16, 0.035));
  },
  magnet(k) {
    k.note(300, 1250, 'sine', k.now, 0.3, 0.03);
  },
  // A weapon changing shape: a heavy latch, then five steps up that hold on the top.
  evolve(k) {
    k.transient(k.now, 0.12, 0.07, 480);
    k.note(120, 42, 'triangle', k.now, 0.26, 0.07);
    [55, 60, 64, 67, 72].forEach((midi, i) => brass(k, midi, k.now + 0.08 + i * 0.075, i === 4 ? 0.5 : 0.11, 0.045));
  },
  'forge-union'(k) {
    k.transient(k.now, 0.16, 0.08, 380);
    k.note(96, 34, 'triangle', k.now, 0.34, 0.08);
    [48, 55, 60, 64, 67, 72, 76].forEach((midi, i) => brass(k, midi, k.now + 0.1 + i * 0.065, i === 6 ? 0.65 : 0.1, 0.045));
  },
  // Five charges going off along the hull, then the field is yours.
  'boss-defeated'(k) {
    [0, 0.14, 0.27, 0.4].forEach((d, i) => {
      k.transient(k.now + d, 0.14, 0.055, 520 + i * 60);
      k.note(130, 44, 'triangle', k.now + d, 0.18, 0.05);
    });
    k.transient(k.now + 0.58, 0.2, 0.1, 340);
    k.note(92, 26, 'triangle', k.now + 0.58, 0.6, 0.1);
    [60, 64, 67].forEach((midi, i) => brass(k, midi, k.now + 0.86 + i * 0.11, 0.1, 0.05));
    brass(k, 72, k.now + 1.19, 0.7, 0.055);
    brass(k, 67, k.now + 1.19, 0.7, 0.035);
  },
  burst(k) {
    k.note(1400, 320, 'sine', k.now, 0.1, 0.022);
    [0.04, 0.12, 0.2, 0.28, 0.37].forEach((d, i) => {
      k.transient(k.now + d, 0.13, 0.05, 460 + (i % 3) * 120);
      k.note(118 - i * 6, 38, 'triangle', k.now + d, 0.18, 0.045);
    });
  },
  lost(k) {
    k.transient(k.now, 0.2, 0.08, 420);
    k.note(110, 30, 'triangle', k.now, 0.5, 0.08);
    [62, 60, 57, 50].forEach((midi, i) => k.note(NOTE(midi), NOTE(midi), 'triangle', k.now + 0.28 + i * 0.17, i === 3 ? 0.7 : 0.2, 0.04));
  },
  won(k) {
    [60, 60, 60, 67].forEach((midi, i) => brass(k, midi, k.now + [0, 0.12, 0.24, 0.36][i], i === 3 ? 0.34 : 0.09, 0.05));
    [65, 67, 72].forEach((midi, i) => brass(k, midi, k.now + 0.72 + i * 0.13, i === 2 ? 0.9 : 0.11, 0.05));
    brass(k, 76, k.now + 0.98, 0.9, 0.035);
  },
};
