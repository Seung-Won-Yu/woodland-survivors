// Test controller. Reads the same fixed dock positions and warnings on both versions.
export function steer(s, id, detour, react = true) {
  const p = s.player,
    b = s.boss;
  if (s.phase === 'clear') return s.gate;
  if (!b) {
    if (detour && !s.harbor?.secured && s.stageTime < 23)
      return { x: 2040 + 100 * Math.cos(s.t * 1.65), y: 2240 + 110 * Math.sin(s.t * 1.65) };
    return { x: 2400, y: 900 };
  }
  const wave = react && s.hazards.find((h) => h.type === 'tide');
  // A flood leaves one dry wedge.
  if (wave?.gap != null) return { x: b.x + Math.cos(wave.gap) * 210, y: b.y + Math.sin(wave.gap) * 210 };
  const a = Math.atan2(p.y - b.y, p.x - b.x) + 0.72;
  const r = wave ? (wave.inner ? 108 : 255) : id === 'F' ? 128 : 238;
  return { x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r };
}
