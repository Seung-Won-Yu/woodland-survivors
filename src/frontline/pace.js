// Decides once per visit whether a slow screen should give up sharpness for steady motion.
// A phone in power saving holds every page near 30 frames a second. Fewer pixels cannot help
// there, so the trial is undone when the frames stay just as late.
const LATE = 0.021;
export function createPace() {
  let state = 'watch',
    score = 0,
    frames = 0,
    late = 0;
  return (dt) => {
    if (state === 'done' || !(dt > 0) || dt >= 0.1) return null;
    const slow = dt > LATE;
    if (state === 'watch') {
      score = Math.max(0, score + (slow ? 1 : -2));
      if (score <= 90) return null;
      state = 'trial';
      return 'relax';
    }
    // The first frames after a resize also pay for rebuilding the sprite cache.
    if (++frames <= 20) return null;
    late += slow;
    if (frames < 110) return null;
    state = 'done';
    return late > 45 ? 'restore' : null;
  };
}
