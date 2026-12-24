// Kills in a row, counted on the run's own clock so a card or a pause never breaks one.
// Presentation only: the model does not read it.
// 1.2 s breaks about five times a minute and lets a run reach 100 about twice.
export const STREAK = { window: 1.2, shown: 5, heat: [15, 40, 100] };
export function createStreak() {
  let count = 0,
    until = 0;
  const heat = () => STREAK.heat.filter((n) => count >= n).length;
  return {
    // Returns true when this frame carried the streak into a hotter step.
    add(falls, t) {
      if (!falls) return false;
      const before = t < until ? heat() : 0;
      count = t < until ? count + falls : falls;
      until = t + STREAK.window;
      return heat() > before;
    },
    read(t) {
      if (t >= until) count = 0;
      return { count, heat: heat(), left: count ? Math.min(1, (until - t) / STREAK.window) : 0 };
    },
    reset() {
      count = until = 0;
    },
  };
}
