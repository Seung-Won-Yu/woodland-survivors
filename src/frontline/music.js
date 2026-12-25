// The score, written as data and played by a few synthesized voices. Nothing is downloaded.
// Scenes change on a bar line, layers join as the field fills up.
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function pitch(name) {
  const [, letter, mark, octave] = /^([A-G])([#b]?)(\d)$/.exec(name);
  return SEMI[letter] + (mark === '#' ? 1 : mark === 'b' ? -1 : 0) + 12 * (Number(octave) + 1);
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// Chords as [root in the bass octave, third, fifth].
const chord = (name) => {
  const minor = name.endsWith('m'),
    root = pitch((minor ? name.slice(0, -1) : name) + '2');
  return [root, root + (minor ? 3 : 4), root + 7];
};
const song = ({ chords, lead, ...rest }) => ({
  ...rest,
  chords: chords.split(' ').map(chord),
  // Eighth notes. A dash holds the note before it, a dot rests.
  lead: lead.map((bar) => {
    const at = bar.split(' '),
      notes = [];
    at.forEach((token, i) => {
      if (token === '.' || token === '-') return;
      let eighths = 1;
      while (at[i + eighths] === '-') eighths++;
      notes.push({ step: i * 2, steps: eighths * 2, midi: pitch(token) });
    });
    return notes;
  }),
});
// Drum rows are sixteenths, a digit is how hard. Bass: root, fifth, octave.
export const SONGS = {
  lobby: song({
    bpm: 84,
    trim: 1.2,
    chords: 'Dm Bb F C Gm Dm Bb A',
    lead: [
      'A4 - - - D5 - E5 -', 'F5 - - - D5 - - -', 'C5 - - - A4 - C5 -', 'G4 - - - - - - .',
      'Bb4 - - - D5 - G5 -', 'F5 - - - A4 - - -', 'D5 - - - F5 - D5 -', 'C#5 - - - - - - .',
    ],
    bass: 'r.......f.......',
    kick: '................',
    snare: '2.....1.2.1.2111',
    hat: '................',
    calm: true,
  }),
  coast: song({
    bpm: 132,
    trim: 1.15,
    chords: 'Dm Dm Bb C Dm F Gm A Bb C Dm Dm Bb C A A',
    lead: [
      'D5 . D5 E5 F5 - A5 -', 'G5 - F5 E5 D5 - - .', 'F5 . F5 G5 F5 - D5 -', 'E5 - C5 D5 E5 - - .',
      'D5 . D5 E5 F5 - A5 -', 'C6 - A5 - F5 - - .', 'Bb5 - A5 G5 F5 - G5 -', 'A5 - - - E5 - C#5 -',
      'F5 - - D5 F5 - Bb5 -', 'G5 - - E5 G5 - C6 -', 'A5 - - F5 D5 - F5 -', 'A5 - - - - . . .',
      'Bb5 - A5 - G5 - F5 -', 'G5 - F5 - E5 - C5 -', 'C#5 - E5 - A5 - G5 -', 'E5 - C#5 - A4 - - .',
    ],
    bass: 'r...r.f.r...f.r.',
    kick: '9...9...9...9...',
    snare: '..3.6.3...3.6.34',
    hat: '4.2.4.2.4.2.4.2.',
  }),
  rail: song({
    bpm: 144,
    trim: 1,
    chords: 'Em Em C D Em G Am B C D Em Em C D B B',
    lead: [
      'E5 . E5 . G5 F#5 E5 .', 'B4 - D5 - E5 - - .', 'E5 . E5 . G5 F#5 E5 .', 'F#5 - D5 - A4 - - .',
      'E5 . E5 . G5 A5 B5 .', 'B5 - A5 G5 D5 - - .', 'C5 - E5 - A5 - G5 -', 'F#5 - D#5 - B4 - - .',
      'G5 - - E5 C5 - E5 -', 'A5 - - F#5 D5 - F#5 -', 'B5 - - - G5 - E5 -', 'G5 - F#5 - E5 - - .',
      'G5 - - A5 G5 - E5 -', 'F#5 - - G5 A5 - D5 -', 'D#5 - F#5 - B5 - - -', 'A5 - F#5 - D#5 - B4 -',
    ],
    bass: 'r.rrr.rrr.rrf.ro',
    kick: '9..9..9.9..9..9.',
    snare: '....7.......7..3',
    hat: '5.325.325.325.32',
  }),
  harbor: song({
    bpm: 120,
    trim: 1.35,
    chords: 'Cm Cm Ab G Cm Eb Fm G Ab Bb Cm Cm Fm G Cm G',
    lead: [
      'G4 - C5 - Eb5 - - D5', 'C5 - - - G4 - - .', 'Ab4 - C5 - Eb5 - - F5', 'D5 - - - B4 - - .',
      'G4 - C5 - Eb5 - - F5', 'G5 - - - Eb5 - Bb4 -', 'Ab5 - G5 - F5 - C5 -', 'D5 - - - G5 - - .',
      'C5 - Eb5 - Ab5 - - G5', 'F5 - D5 - Bb4 - D5 -', 'Eb5 - - D5 C5 - - -', 'G5 - - - - - . .',
      'F5 - Ab5 - C6 - - Ab5', 'G5 - F5 - D5 - B4 -', 'C5 - - - Eb5 - D5 -', 'B4 - - - - . . .',
    ],
    bass: 'r.....r.f.....r.',
    kick: '9.....9.9.......',
    snare: '....7..3....7.35',
    hat: '4...4...4...4.4.',
  }),
  // One boss piece, moved to the key of the front it interrupts.
  boss: song({
    bpm: 152,
    trim: 1,
    chords: 'Cm Cm Db Cm Cm Cm Ab G',
    lead: [
      'C5 . . C5 . . Db5 -', 'C5 . . C5 . . Bb4 -', 'Db5 . . Db5 . . F5 -', 'C5 - - - . . . .',
      'G5 - - F#5 G5 - C6 -', 'Bb5 - Ab5 - G5 - F5 -', 'Ab5 - - G5 Ab5 - C6 -', 'G5 - - - B4 - - -',
    ],
    bass: 'r.rrr.rrr.rro.rr',
    kick: '9...9...9...9.9.',
    snare: '....8..4....8.66',
    hat: '5.3.5.3.5.3.5.3.',
  }),
};
const FRONT = ['coast', 'rail', 'harbor'],
  KEY = [2, 4, 0];

// What the field sounds like now. `before` is the level already playing, so a crowd that hovers
// around a threshold does not flip the arrangement every bar.
export function mood(run, before = 0) {
  if (!run) return { scene: 'lobby', level: 0, key: 0 };
  if (run.boss) return { scene: 'boss', level: 2, key: KEY[run.stage] };
  const crowd = run.enemies.length,
    rush = !!run.surge || run.line?.state === 'charge';
  const at = (level, up) => crowd >= (before >= level ? up * 0.6 : up);
  return { scene: FRONT[run.stage], level: rush || at(2, 60) ? 2 : at(1, 18) ? 1 : 0, key: 0 };
}

let noise = null;
function hiss(ctx) {
  if (noise?.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.sin(i * 127.1 + 19.7) * 43758.5453) % 1;
  return noise;
}
function tone(ctx, out, { midi, type, at, length, volume, attack = 0.01, cutoff, detune = 0 }) {
  const voice = ctx.createOscillator(),
    gain = ctx.createGain(),
    chain = [voice, gain];
  voice.type = type;
  voice.frequency.value = hz(midi);
  voice.detune.value = detune;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.setTargetAtTime(volume * 0.6, at + attack, 0.12);
  gain.gain.setTargetAtTime(0, at + length, 0.03);
  if (cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    voice.connect(filter).connect(gain);
    chain.push(filter);
  } else voice.connect(gain);
  gain.connect(out);
  voice.start(at);
  voice.stop(at + length + 0.2);
  voice.onended = () => chain.forEach((node) => node.disconnect());
}
function drum(ctx, out, kind, at, volume) {
  const gain = ctx.createGain();
  gain.connect(out);
  // A fresh gain node sits at 1. Without this the first sample of a hit can slip out at full scale.
  gain.gain.value = 0;
  gain.gain.setValueAtTime(volume, at);
  let voice, filter;
  if (kind === 'kick') {
    voice = ctx.createOscillator();
    voice.frequency.setValueAtTime(130, at);
    voice.frequency.exponentialRampToValueAtTime(44, at + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    voice.connect(gain);
  } else {
    voice = ctx.createBufferSource();
    voice.buffer = hiss(ctx);
    filter = ctx.createBiquadFilter();
    filter.type = kind === 'hat' ? 'highpass' : 'bandpass';
    filter.frequency.value = kind === 'hat' ? 7000 : 1900;
    filter.Q.value = 0.6;
    gain.gain.exponentialRampToValueAtTime(0.0001, at + (kind === 'hat' ? 0.04 : 0.12));
    voice.connect(filter).connect(gain);
  }
  voice.start(at);
  voice.stop(at + 0.2);
  voice.onended = () => [voice, gain, filter].forEach((node) => node?.disconnect());
}
export const stepSeconds = (name) => 15 / SONGS[name].bpm;
// Everything that starts on one sixteenth.
export function playStep(ctx, out, name, index, at, level, key = 0) {
  const s = SONGS[name],
    long = stepSeconds(name),
    step = index % 16,
    bar = Math.floor(index / 16) % s.chords.length,
    [root, third, fifth] = s.chords[bar].map((n) => n + key);
  // `trim` evens out how loud the pieces are next to each other.
  const hit = (row) => ((Number(s[row][step]) || 0) / 9) * s.trim;
  const sing = (note) => tone(ctx, out, { ...note, volume: note.volume * s.trim });
  if (s.bass[step] !== '.') {
    const midi = { r: root, f: fifth, o: root + 12 }[s.bass[step]];
    sing({ midi, type: 'triangle', at, length: long * (s.calm ? 7 : 1.6), volume: s.calm ? 0.03 : 0.042 });
    if (!s.calm) sing({ midi, type: 'square', at, length: long * 1.3, volume: 0.009, cutoff: 700 });
  }
  if (level > 0 && hit('kick')) drum(ctx, out, 'kick', at, 0.05 * hit('kick') * (level > 1 ? 1 : step % 8 ? 0.5 : 0.9));
  if (hit('snare')) drum(ctx, out, 'snare', at, (level > 0 || s.calm ? 0.032 : 0.02) * hit('snare'));
  if (hit('hat')) drum(ctx, out, 'hat', at, 0.013 * hit('hat'));
  if ((level > 0 || s.calm) && step % 2 === 0) {
    const tones = [root, third, fifth, root + 12];
    sing({
      midi: tones[[0, 2, 1, 2, 3, 2, 1, 2][step / 2]] + 24,
      type: s.calm ? 'triangle' : 'square',
      at,
      length: long * 1.2,
      volume: s.calm ? 0.009 : 0.0055,
      cutoff: s.calm ? 0 : 2400,
    });
  }
  for (const note of s.lead[bar]) {
    if (note.step !== step) continue;
    const shape = { at, length: long * note.steps * 0.88, attack: s.calm ? 0.05 : 0.018 };
    const midi = note.midi + key;
    // Two saws a few cents apart under a low filter: a small brass section.
    for (const detune of s.calm ? [0] : [-7, 7])
      sing({ ...shape, midi, type: s.calm ? 'triangle' : 'sawtooth', detune, volume: s.calm ? 0.02 : 0.011, cutoff: s.calm ? 0 : 1900 });
    if (level > 1) sing({ ...shape, midi: midi - 12, type: 'square', volume: 0.007, cutoff: 1300 });
  }
}

const AHEAD = 0.2;
// `audio` owns the context and the bus that dips under boss signals; the score plays into it.
export function createMusic(audio) {
  let gain = null,
    filter = null,
    timer = 0,
    now = null,
    next = { scene: 'lobby', level: 0, key: 0 },
    index = 0,
    at = 0,
    on = true,
    share = 1,
    muffled = false;
  // Half scale keeps the peaks of the score under the crack of a gunshot.
  const volume = () => (on ? (muffled ? 0.28 : 0.5) * share : 0);
  const settle = () => gain?.gain.setTargetAtTime(volume(), audio.context().currentTime, 0.06);
  function wire(ctx) {
    if (gain) return;
    gain = ctx.createGain();
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    gain.gain.value = volume();
    filter.frequency.value = muffled ? 480 : 16000;
    gain.connect(filter).connect(audio.bus());
  }
  function tick() {
    const ctx = audio.context();
    if (!on || ctx?.state !== 'running') return;
    wire(ctx);
    if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
    while (at < ctx.currentTime + AHEAD) {
      // A new scene starts from its first bar; a new level joins the bar that is coming up.
      if (index % 16 === 0) {
        if (now?.scene !== next.scene || now.key !== next.key) index = 0;
        now = next;
      }
      playStep(ctx, gain, now.scene, index, at, now.level, now.key);
      at += stepSeconds(now.scene);
      index++;
    }
  }
  return {
    follow(run) {
      next = mood(run, now?.level);
    },
    // Menus over the field leave the score running behind a door.
    muffle(value) {
      if (value === muffled) return;
      muffled = value;
      filter?.frequency.setTargetAtTime(value ? 480 : 16000, audio.context().currentTime, 0.08);
      settle();
    },
    enable(value) {
      on = value;
      settle();
    },
    // The player's own balance against the gunfire, 0 to 1.
    volume(value) {
      share = value;
      settle();
    },
    start() {
      timer ||= setInterval(tick, 50);
    },
    playing: () => now && { ...now, bar: Math.floor(index / 16) },
  };
}
