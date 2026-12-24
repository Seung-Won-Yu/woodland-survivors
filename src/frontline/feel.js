// One owner for shake, hit-stop and the danger edge. Everything here runs on real time and
// outside the model, so a run replays identically with every effect switched off.
const DECAY = 1.9;
const REACH = 11;
// [trauma, stop in ms]. Routine kills stay silent; only a whole pack earns a beat.
const TIERS = {
  hurt: [0.5, 50],
  burst: [0.55, 60],
  'elite-break': [0.4, 45],
  'turret-impact': [0.22, 0],
  'line-charge': [0.34, 0],
  'line-broken': [0.7, 90],
  'boss-arrival': [0.45, 0],
  'boss-defeated': [1, 140],
  slip: [0.06, 45],
  evolve: [0.4, 0],
  'forge-union': [0.6, 0],
  crowd: [0.3, 0],
  rout: [0.48, 45],
};
export function createFeel() {
  let trauma = 0,
    last = 0,
    stopUntil = 0,
    rested = 0,
    hurtAt = -1e9;
  return {
    // A stop never extends another one and always leaves the player moving between beats.
    hit(type, now, reduced = false) {
      const tier = TIERS[type];
      if (!tier) return;
      if (type === 'hurt') hurtAt = now;
      if (reduced) return;
      trauma = Math.min(1, Math.max(trauma, tier[0]) + tier[0] * 0.15);
      if (tier[1] && now >= rested) {
        stopUntil = now + tier[1];
        rested = stopUntil + 260;
      }
    },
    frozen: (now) => now < stopUntil,
    offset(now) {
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      trauma = Math.max(0, trauma - DECAY * dt);
      if (!trauma) return { x: 0, y: 0 };
      const push = trauma * trauma * REACH;
      return { x: Math.sin(now * 0.071) * push, y: Math.sin(now * 0.093 + 1.3) * push };
    },
    // 0 to 1: a fresh wound flashes the edge, low health keeps a faint one.
    danger(now, health) {
      const wound = Math.max(0, 1 - (now - hurtAt) / 420);
      const low = health > 0 && health < 0.3 ? 0.42 + (0.3 - health) : 0;
      return Math.max(wound * 0.85, low);
    },
    reset() {
      trauma = stopUntil = rested = 0;
      hurtAt = -1e9;
    },
  };
}
// The counts worth a shout. Returns the highest mark crossed since the previous frame.
export const MARKS = [100, 250, 500, 750, 1000, 1500, 2000];
export const markPassed = (before, after) => MARKS.findLast((n) => before < n && after >= n) || 0;
