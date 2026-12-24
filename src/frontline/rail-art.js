// Junction markings are part of the world, not screen-space controls.
import { railVent, YARD, TOWERS } from './model.js';

const hot = '#ffb051',
  cold = '#73e4ee',
  ink = '#17232b';
function track(c, x, start, end, accent) {
  c.fillStyle = '#373f3d';
  c.fillRect(x - 50, start, 100, end - start);
  for (let y = Math.floor(start / 42) * 42; y < end; y += 42) {
    c.fillStyle = '#241f1e';
    c.fillRect(x - 47, y, 94, 15);
    c.fillStyle = '#786048';
    c.fillRect(x - 47, y, 94, 10);
    c.fillStyle = accent;
    if (y % 168 === 0) for (const side of [-1, 1]) c.fillRect(x + side * 57 - 4, y, 8, 22);
  }
  for (const side of [-1, 1]) {
    const rx = x + side * 31;
    c.fillStyle = ink;
    c.fillRect(rx - 6, start, 12, end - start);
    c.fillStyle = '#838f88';
    c.fillRect(rx - 4, start, 8, end - start);
    c.fillStyle = '#c9c6ae';
    c.fillRect(rx - 3, start, 3, end - start);
  }
}
function pad(c, p, active, t, reduced, label, caption) {
  c.save();
  c.translate(p.x, p.y);
  c.fillStyle = active ? '#fe90243b' : '#10212e55';
  c.strokeStyle = active ? hot : '#b6bab5';
  c.lineWidth = 4;
  c.setLineDash([15, 8]);
  c.beginPath();
  c.arc(0, 0, 71, 0, 2 * Math.PI);
  c.fill();
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = ink;
  c.fillRect(-33, -20, 66, 40);
  c.fillStyle = active ? hot : '#76827b';
  for (let i = -2; i <= 2; i++) c.fillRect(i * 12 - 3, -15, 6, 30);
  if (active) {
    const h = reduced ? 0 : 4 * Math.sin(t * 6);
    c.fillStyle = '#ffec9e';
    for (let i = 0; i < 5; i++) c.fillRect(-20 + i * 8, -43 + h + 4 * (2 - Math.abs(i - 2)), 8, 6);
    label(caption, 0, -76, '#ffdc95');
  }
  c.restore();
}
export function railGround(c, s, top, reduced, label) {
  const r = s.rail;
  track(c, 1900, top, top + s.view.height, hot);
  track(c, 2800, top, top + s.view.height, cold);
  c.save();
  c.translate(0, 620);
  c.rotate(-Math.PI / 2);
  track(c, 0, 1300, 3500, '#dec887');
  c.restore();
  if (!r) return;
  if (s.phase === 'field' && !r.route) {
    if (s.stageTime < 3 && s.player.y > 2670) {
      label('↖ 화염', 2250, 2845, hot);
      label('로켓 ↗', 2550, 2845, cold);
    }
    for (const [i, p] of YARD.entries()) pad(c, p, i === r.passes % 2, s.t, reduced, label, '통과');
    if (!r.armed) for (const p of TOWERS) paintRelay(c, p, s.t, reduced);
    for (const [x, color, text] of [
      [1900, hot, '차량기지'],
      [2800, cold, '신호소'],
    ]) {
      const a = Math.atan2(-450, x - 2400);
      for (let j = 1; j < 7; j++) {
        c.save();
        c.translate(2400 + ((x - 2400) * j) / 7, 3050 - (450 * j) / 7);
        c.rotate(a);
        c.strokeStyle = ink;
        c.lineWidth = 13;
        c.beginPath();
        c.moveTo(-7, -15);
        c.lineTo(4, 0);
        c.lineTo(-7, 15);
        c.stroke();
        c.lineWidth = 7;
        c.strokeStyle = color;
        c.stroke();
        c.restore();
      }
      label(text, x, 2600, color);
    }
  }
  if (s.boss && r.route === 'F') {
    const ready = s.t >= r.cooldown;
    pad(c, railVent(s), ready, s.t, reduced, label, '점화');
  }
  if (s.boss && r.route === 'R') {
    c.save();
    c.setLineDash([9, 7]);
    c.strokeStyle = cold;
    c.lineWidth = 4;
    for (const e of s.enemies.filter((e) => e.relay === 'train' && e.hp > 0)) {
      c.beginPath();
      c.moveTo(e.x, e.y - 44);
      c.lineTo(s.boss.x, s.boss.y - 12);
      c.stroke();
    }
    c.restore();
  }
}
export function paintRelay(c, e, t, reduced) {
  c.save();
  c.translate(e.x, e.y);
  c.fillStyle = ink;
  c.fillRect(-24, -20, 48, 32);
  c.fillRect(-10, -71, 20, 55);
  c.fillRect(-21, -83, 42, 43);
  c.fillStyle = '#526b77';
  c.fillRect(-20, -17, 40, 21);
  c.fillRect(-6, -42, 12, 24);
  c.fillRect(-17, -79, 34, 34);
  c.fillStyle = '#94aab2';
  c.fillRect(-20, -17, 40, 4);
  c.fillRect(-17, -79, 34, 4);
  c.fillStyle = ink;
  c.fillRect(-12, -73, 24, 24);
  c.fillStyle = e.hit > 0 ? 'white' : cold;
  c.fillRect(-8, -69, 16, 16);
  c.fillRect(-2, -69, 4, 16);
  c.strokeStyle = cold;
  c.lineWidth = 4;
  c.globalAlpha = reduced ? 1 : 0.7 + 0.3 * Math.sin(t * 6);
  for (const side of [0, Math.PI]) {
    c.beginPath();
    c.arc(0, -61, 30, side - 0.57, side + 0.57);
    c.stroke();
  }
  c.globalAlpha = 1;
  if (e.maxHp) {
    if (e.chargedUntil > t) {
      c.fillStyle = '#fffbd1';
      c.beginPath();
      c.moveTo(1, -82);
      c.lineTo(-13, -58);
      c.lineTo(-2, -58);
      c.lineTo(-6, -40);
      c.lineTo(13, -66);
      c.lineTo(3, -66);
      c.lineTo(9, -82);
      c.fill();
    }
    c.fillStyle = ink;
    c.fillRect(-33, -98, 66, 10);
    c.fillStyle = cold;
    c.fillRect(-30, -95, (60 * e.hp) / e.maxHp, 4);
  }
  c.restore();
}
export function railGuide(s, preferred) {
  const r = s.rail,
    p = s.player;
  const west = p.x < 2170,
    east = p.x > 2600;
  const line = west ? 'F' : east ? 'R' : preferred;
  if (r.route && s.t - r.rewardAt < 2.5)
    return [null, r.route === 'F' ? '차량기지 확보' : '신호소 확보', 'XP 회수 · HP +12', r.route];
  if (r.route || p.y < 1650 || (!west && !east && p.y < 2580)) {
    const message = r.route === 'F' ? '양옆 배기구 점화' : r.route === 'R' ? '중계기 파괴' : '바로 도전';
    return [s.sites.find((o) => o.type === 'beacon'), '열차 호출', message, 'rail'];
  }
  if (!west && !east) return [null, '↖ 차량기지 · 화염', '로켓 · 신호소 ↗', line || 'rail'];
  if (line === 'F')
    return [YARD[r.passes % 2], '차량기지', '교대 점화 ' + Math.min(10, r.charge) + '/10', 'F'];
  const alive = s.enemies.filter((e) => e.relay === 'yard' && e.hp > 0);
  return [
    alive.length === 1 ? alive[0] : { x: 2800, y: 2250 },
    '신호소',
    '중계기 파괴 ' + r.broken + '/2',
    'R',
  ];
}

// One lane of a rolling barrage. It fills from the middle as its turn comes up, which shows the
// order they fire in. Four of these cover the screen, so each stays thin enough to see through.
// The red lies on the ground so nobody standing in it is washed out. Only the edges go on top.
export function paintLaneFloor(c, h, due) {
  const reach = Math.hypot(h.tx - h.x, h.ty - h.y),
    half = h.width / 2;
  c.translate(h.x, h.y);
  c.rotate(Math.atan2(h.ty - h.y, h.tx - h.x));
  c.fillStyle = '#d8382a3d';
  c.fillRect(0, -half, reach, h.width);
  c.fillStyle = '#ff4e363d';
  c.fillRect(0, -half * due, reach, h.width * due);
}
export function paintShelledLane(c, h) {
  const reach = Math.hypot(h.tx - h.x, h.ty - h.y),
    half = h.width / 2;
  for (const side of [-1, 1]) {
    c.fillStyle = '#4b201d';
    c.fillRect(0, side * half - 3, reach, 6);
    c.fillStyle = '#ff9a76';
    for (let x = 0; x < reach; x += 34) c.fillRect(x, side * half - 1.5, 22, 3);
  }
}
// The one lane a rolling barrage leaves alone. Arrows run along it around the player.
export function paintOpenLane(c, h, s, reduced) {
  const upright = h.x === h.tx,
    p = s.player;
  c.translate(upright ? h.x : p.x, upright ? p.y : h.y);
  if (!upright) c.rotate(-Math.PI / 2);
  const half = h.width / 2;
  c.fillStyle = '#39fffe1f';
  c.fillRect(-half, -700, h.width, 1400);
  for (const [color, wide] of [['#17333a', 8], ['#9ff4ea', 4]]) {
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(side * half, -700);
      c.lineTo(side * half, 700);
    }
    const drift = reduced ? 0 : (s.t * 60) % 90;
    for (let y = -630 - drift; y < 700; y += 90) {
      c.moveTo(-14, y + 12);
      c.lineTo(0, y);
      c.lineTo(14, y + 12);
    }
    c.stroke();
  }
}
// Lead into the crossing before the call. Position-based framing also works on
// a resumed run, without a camera jump when the boss appears or dies.
export function junctionView(width, height, player, baseScale) {
  const scale = Math.max(width / 4800, Math.min(baseScale, height / 820));
  const dy = player.y - 620;
  const fade = Math.max(0, Math.min(1, (850 - Math.abs(dy)) / 440));
  const reserve = width <= 700 && height > 500 ? 64 : 20;
  const lead = Math.max(-125, Math.min(height / scale * 0.205, dy * 0.52 + reserve));
  return { scale, y: player.y - lead * fade };
}
