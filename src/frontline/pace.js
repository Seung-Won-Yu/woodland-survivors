// Decides once per visit whether a slow screen should give up sharpness for steady motion.
// A phone in power saving holds every page near 30 frames a second. Fewer pixels cannot help
// there, so the trial is undone unless the frames really came sooner than before.
const LATE = 0.021,
  GONE = 0.6, // a tab coming back, not a frame
  GAIN = 0.88;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
export function createPace() {
  let state = 'watch',
    score = 0,
    before = 0,
    frames = [];
  return (dt) => {
    if (state === 'done' || !(dt > 0) || dt >= GONE) return null;
    frames.push(dt);
    if (state === 'watch') {
      if (frames.length > 90) frames.shift();
      score = Math.max(0, score + (dt > LATE ? 1 : -2));
      if (score <= 90) return null;
      state = 'trial';
      before = middle(frames);
      frames = [];
      return 'relax';
    }
    // The first frames after a resize also pay for rebuilding the sprite cache.
    if (frames.length < 110) return null;
    state = 'done';
    return middle(frames.slice(20)) > before * GAIN ? 'restore' : null;
  };
}
