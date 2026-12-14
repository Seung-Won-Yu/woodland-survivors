// Render-only ordnance vocabulary. No combat RNG or authoritative positions are changed.
import { CAPTURES, GUNS } from './data.js';
export const SITE_STYLE = {
  supply: { name: '무장 보급', color: '#f2bc5b', symbol: 'weapon', action: '보급 열기' },
  chest: { name: '전리품 상자', color: '#e1be7f', symbol: 'case', action: '상자 열기' },
  parts: { name: '군수 부품', color: '#8edaf5', symbol: 'bolt', action: '부품 회수' },
  forge: { name: '병기 개조대', color: '#f2bc5b', symbol: 'wrench', action: '무기 개조' },
  risk: { name: '위험 거래', color: '#c29be8', symbol: 'risk', action: '거래 확인' },
  vendor: { name: '야전 상인', color: '#b9d8bf', symbol: 'shop', action: '상점 열기' },
  event: { name: '증원 요청', color: '#ffb191', symbol: 'signal', action: '증원 도전' },
  beacon: { name: '보스 호출기', color: '#ff8d76', symbol: 'radio', action: '보스 호출' },
  gate: { name: '전진 게이트', color: '#9ae0c9', symbol: 'gate', action: '전진 / 귀환' },
  wreck: { name: '노획 포탑', color: '#8edaf5', symbol: 'turret', action: '노획 / 분해' },
};
export const chestPrice = (s) => 20 + 8 * s.opened + 2 * s.opened ** 2;
export function siteInfo(s, o) {
  if (!o) return null;
  const style = SITE_STYLE[o.type];
  if (!style) return null;
  let detail = '',
    blocked = false;
  if (o.type === 'supply') detail = '무료 · 무기 / 장비 하나 선택';
  if (o.type === 'chest') {
    const price = chestPrice(s);
    detail = `${price} G · 보유 ${s.gold} G`;
    blocked = s.gold < price;
  }
  if (o.type === 'parts') detail = s.operator === 'fio' ? (s.partRewards >= 8 ? '5 G · XP 흡수' : `부품 +1 · ${s.parts}/6`) : '군수품 매각 · +5 G';
  if (o.type === 'forge') {
    blocked = !s.forgeToken || s.forged;
    detail = s.forged
      ? '이번 판 개조 완료'
      : s.forgeToken
        ? '개조권 1 · 합체 / 과충전 / 보급'
        : '첫 보스 격파 후 개조권';
  }
  if (o.type === 'beacon') {
    blocked = s.phase !== 'field';
    detail = '지금 호출 가능 · 보스 격파 시 게이트';
  }
  if (o.type === 'risk') detail = '이득과 불이익을 보고 선택';
  if (o.type === 'vendor') detail = 'G로 전리품 구매';
  if (o.type === 'event') detail = '위협 +1 · 정예 3명 / 희귀 이상';
  if (o.type === 'gate' && s.captureTask)
    return { ...style, action:'게이트 이용', detail:'떠나면 진행 중인 노획 포기', blocked };
  if (o.type === 'gate' && s.stage === 2)
    return { ...style, name: '귀환 게이트', action: '귀환 / 잔류', detail: '귀환 시 희귀 무장 1회 확보', blocked };
  if (o.type === 'gate') detail = '전진 / 정산 또는 계속 전투';
  if (o.type === 'wreck') {
    if (s.capture?.id === CAPTURES[s.stage].id || s.threat >= 6)
      return { ...style, action: '잔해 분해', detail: '회복 · 주무기 강화 또는 금화', blocked };
    detail = '노획 6초 · 분해 즉시 정비';
  }
  return { ...style, detail, blocked };
}
export const EVOLUTION_COPY = {
  H: '관통 +2 · 대열을 꿰뚫는다',
  F: '화염 궤적 · 지나온 길을 점화',
  R: '시차 폭격 · 두 무리를 추적',
  S: '산탄 +2 · 근접 대열 밀어내기',
  D: '드론 +1 · 교차 사격 확대',
  L: '잔류 광선 · 지나간 사선도 공격',
};
const TAU = Math.PI * 2;
const poly = (c, points, fill, stroke) => {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke();
  }
};
function ring(c, x, y, r, color) {
  c.strokeStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
}
const wobble = (x, y) => Math.sin(x * 1.71 + y * 4.13) * 0.5 + 0.5;
// Puffs remain inside the attack's range; the outer haze never hides enemy tells.
export function plumePieces(f, time, reduced = false) {
  const pieces = [],
    lanes = reduced ? 1 : f.evolved ? 3 : 2,
    steps = reduced ? 5 : 7;
  for (let lane = 0; lane < lanes; lane++)
    for (let j = 0; j < steps; j++) {
      const t = (((j / steps + time * 2.7 + lane * 0.23) % 1) + 1) % 1;
      const spread = lanes === 1 ? 0 : (lane / (lanes - 1) - 0.5) * f.width * 0.7;
      const size = (4 + 18 * t) * (f.evolved ? 1.08 : 1);
      const reach = Math.max(0, f.radius - size * 1.5 - 2) * t;
      const angle = spread + Math.sin(time * 13 + j * 2 + lane) * Math.min(0.06, f.width * 0.06);
      pieces.push({ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, size, phase: t, lane });
    }
  return pieces;
}
// Projectiles are already in local flight coordinates. Life/age are simulation time.
export function paintShot(c, p, time, reduced) {
  const age = Math.max(0, time - (p.born ?? 0));
  const path = age * p.speed;
  const clock = reduced ? 0 : Math.floor(time * 18);
  if (p.source === 'R') {
    const charged = p.fusion === 'conduction';
    const color = charged ? '#60dcff' : p.fusion === 'thermobaric' ? '#ff612c' : '#ffb33f';
    if (!reduced) {
      // Each smoke knot stays behind at the point where it was emitted.
      for (let i = 0; i < 7; i++) {
        const d = 17 + i * 12 + (path % 12);
        if (d > path) break;
        const knot = Math.floor(path / 12) - i;
        const side = Math.round((wobble(knot, p.id) - 0.5) * (5 + i * 2));
        const size = 4 + i;
        c.fillStyle = i < 2 ? '#fff5c191' : i < 5 ? '#e4d4b479' : '#56443938';
        c.fillRect(-d - size, side - size, size * 2, size * 2);
        c.fillRect(-d - size - 3, side - size + 3, size * 2 + 6, size * 2 - 6);
      }
    }
    const tail = Math.min(path + 10, (p.evolved ? 50 : 35) + (clock % 3) * 4);
    poly(
      c,
      [
        [-9, -5],
        [-tail * 0.7, -3],
        [-tail, 0],
        [-tail * 0.65, 3],
        [-10, 5],
      ],
      color,
    );
    poly(
      c,
      [
        [-10, -3],
        [-tail * 0.77, 0],
        [-10, 3],
      ],
      '#fff8cb',
    );
    // Dark casing, clipped nose, contrasting fins and a hot exhaust.
    poly(
      c,
      [
        [-14, -8],
        [-5, -5],
        [5, -5],
        [13, 0],
        [5, 5],
        [-5, 5],
        [-14, 8],
        [-11, 0],
      ],
      '#393437',
      '#231f24',
    );
    c.fillStyle = '#b1bfc0';
    c.fillRect(-7, -4, 11, 7);
    c.fillStyle = '#f8efcd';
    c.fillRect(-6, -4, 10, 2);
    c.fillStyle = color;
    c.fillRect(-10, -5, 3, 10);
    poly(
      c,
      [
        [4, -4],
        [11, 0],
        [4, 4],
      ],
      color,
    );
    if (p.evolved) {
      c.fillStyle = charged ? '#d8faff' : '#fff1b9';
      c.fillRect(-2, -5, 3, 10);
      for (const side of [-1, 1]) c.fillRect(-Math.min(32, path), side * 7, Math.min(20, path), 2);
    }
    return;
  }
  const cold = ['D', 'capture', 'lens'].includes(p.source);
  const scatter = ['S', 'split'].includes(p.source);
  if (p.source === 'suppression') {
    const span = Math.min(path + 6, reduced ? 32 : 115);
    poly(c,[[-span,0],[-10,-8],[4,-8],[14,0],[4,8],[-10,8]],'#a12c19');
    poly(c,[[-span,0],[-8,-5],[3,-5],[11,0],[3,5],[-8,5]],'#ffb42b');
    c.fillStyle='#fffde3';
    c.fillRect(-span*0.65,-2,span*0.65+5,4);
    for(const sign of [-1,1]) c.fillRect(-span*0.72,sign*10-1,span*0.49,2);
    return;
  }
  const heavy = p.evolved;
  const length = Math.min(path + 4, reduced ? 13 : scatter ? 12 : heavy ? 44 : cold ? 24 : 30);
  const w = heavy ? 3.5 : scatter ? 1.8 : 2.5;
  const color = cold ? '#62d6ff' : p.fusion === 'incendiary' ? '#ff8037' : '#ffbd49';
  if (!reduced && !scatter)
    poly(
      c,
      [
        [-length, 0],
        [-2, -w * 1.6],
        [3, 0],
        [-2, w * 1.6],
      ],
      cold ? '#245e8da3' : '#a54b1e99',
    );
  poly(
    c,
    [
      [-length, 0],
      [-4, -w],
      [3, -w],
      [6, 0],
      [3, w],
      [-4, w],
    ],
    color,
  );
  c.fillStyle = cold ? '#e1fcff' : '#fff9cf';
  c.fillRect(-Math.min(8, length * 0.55), -1.4, Math.min(8, length * 0.55) + 4, 2.8);
  if (p.source === 'capture') c.fillRect(-length, -3, 3, 6);
  if (p.fusion === 'incendiary' && !reduced) {
    c.fillStyle = '#ff8c3a';
    c.fillRect(-length * 0.75, clock % 2 ? 4 : -6, 4, 3);
  }
}

// Three overlapping stages: ignition, rolling fire, then a clear centre with flying flecks.
export function paintDetonation(c, f, reduced) {
  const t = clamp01(1 - f.life / f.maxLife),
    r = f.radius,
    rim = r * (1 - (1 - t) ** 3);
  c.translate(f.x, f.y - 12);
  c.lineWidth = 2;
  ring(c, 0, 0, reduced ? r : rim, '#ffebaa');
  if (reduced) {
    ring(c, 0, 0, r * 0.63, '#ffab44');
    return;
  }
  const seed = Math.floor(f.x + f.y);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + seed;
    const d = r * (0.17 + t * 0.54) * (0.65 + 0.35 * wobble(seed, i));
    const x = Math.cos(a) * d,
      y = Math.sin(a) * d;
    const size = r * (0.24 + 0.13 * wobble(i, seed)) * (1 - t * t);
    const hot = t < 0.28 + 0.28 * wobble(i + 2, seed);
    c.fillStyle = hot ? '#a64025' : '#543b32ae';
    c.fillRect(x - size, y - size * 0.64, size * 2, size * 1.28);
    c.fillRect(x - size * 0.68, y - size, size * 1.36, size * 2);
    c.fillStyle = hot ? '#ff8c24' : '#a974478f';
    c.fillRect(x - size * 0.73, y - size * 0.72, size * 1.36, size * 1.14);
    c.fillStyle = hot ? '#ffe176' : '#f7a846';
    c.fillRect(x - size * 0.51, y - size * 0.8, size * 0.87, size * 0.53);
    const range = r * (0.22 + 0.76 * t);
    c.save();
    c.rotate(a);
    c.fillStyle = '#fff0aa';
    c.fillRect(range * 0.79, -1, range * 0.2, 2);
    c.fillStyle = '#773822';
    c.fillRect(range, 0, 3, 3);
    c.restore();
  }
  if (t < 0.46) {
    const points = [];
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18,
        size = r * (i % 2 ? 0.25 : 0.88) * (1 - t / 0.46);
      points.push([size * Math.cos(a), size * Math.sin(a)]);
    }
    poly(c, points, '#fff5bd');
  }
}
const clamp01 = (n) => Math.max(0, Math.min(1, n));

export function paintFlame(c, f, time, reduced = false, player = f) {
  c.save();
  c.translate(f.x, f.y - 15);
  c.rotate(f.angle);
  const clock = reduced ? 0 : Math.floor(time * 22) / 22;
  let fade = Math.min(1, f.life / 0.075);
  // Bend the root toward a moving player, keeping the far end anchored to the hit.
  const dx = player.x - f.x,
    dy = player.y - f.y;
  const length = f.radius;
  const drift = Math.hypot(dx, dy);
  if (drift > 1) {
    const x = dx * Math.cos(f.angle) + dy * Math.sin(f.angle);
    const y = dy * Math.cos(f.angle) - dx * Math.sin(f.angle);
    const root = Math.min(1, (length * 0.48) / drift);
    fade *= root;
    c.transform(1 - (root * x) / length, (-root * y) / length, 0, 1, root * x, root * y);
  }
  const hot = f.fusion === 'thermobaric';
  const lanes = reduced ? 1 : f.evolved ? 3 : 2;
  const pieces = plumePieces(f, clock, reduced);
  c.globalAlpha = fade * 0.9;
  // Join all the jets at the muzzle. Each core tapers into a separately moving tongue.
  for (let lane = 0; lane < lanes; lane++) {
    const a = lanes === 1 ? 0 : (lane / (lanes - 1) - 0.5) * f.width * 0.66;
    c.save();
    c.rotate(a);
    const jet = length * (0.8 + 0.09 * Math.sin(clock * 16 + lane * 5));
    const w = Math.min(jet * 0.1, 14);
    poly(
      c,
      [
        [13, -2],
        [jet * 0.42, -w],
        [jet * 0.6, -w * 0.62],
        [jet * 0.86, -w * 1.3],
        [jet, 0],
        [jet * 0.77, w],
        [jet * 0.5, w * 0.7],
        [13, 3],
      ],
      hot ? '#e7521d' : '#f37520',
    );
    c.restore();
  }
  // Layer whole colour passes to keep the front connected instead of a string of beads.
  for (const [scale, shade] of [
    [1, '#bc3c18'],
    [0.86, '#ff791b'],
    [0.6, '#ffc43e'],
    [0.32, '#fff3a0'],
  ]) {
    c.fillStyle = shade;
    for (const p of pieces) {
      if (p.x < 14 || (p.phase > 0.82 && scale < 0.4)) continue;
      const r = p.size * scale,
        x = Math.round(p.x - r * (1 - scale)),
        y = Math.round(p.y);
      c.fillRect(x - r, y - r * 0.56, 2 * r, 1.12 * r);
      c.fillRect(x - r * 0.64, y - r * 0.82, r * 1.24, r * 1.64);
      c.fillRect(x + r * 0.68, y - r * 0.28, r * 0.68, r * 0.55);
    }
  }
  c.globalAlpha = fade;
  for (let lane = 0; lane < lanes; lane++) {
    const tilt = lanes === 1 ? 0 : (lane / (lanes - 1) - 0.5) * f.width * 0.64;
    c.save();
    c.rotate(tilt);
    const tip = length * (0.54 + 0.08 * Math.sin(clock * 19 + lane));
    poly(
      c,
      [
        [15, -2],
        [tip * 0.56, -6],
        [tip * 0.48, -1],
        [tip, -3],
        [tip * 0.7, 2],
        [tip * 0.73, 6],
        [15, 2],
      ],
      hot ? '#fffbee' : '#fff7b7',
    );
    c.restore();
  }
  if (!reduced)
    for (let i = 0; i < 12; i++) {
      const t = (clock * 1.75 + i * 0.173) % 1;
      const angle = Math.sin(i * 7.72) * f.width * 0.46;
      const reach = length * (0.28 + 0.69 * t);
      c.fillStyle = i % 2 ? '#ffb533' : '#fff2a2';
      c.fillRect(Math.cos(angle) * reach - 5, Math.sin(angle) * reach, 5, 2.5);
    }
  c.restore();
}
export function paintEmbers(c, h, time, reduced = false) {
  c.save();
  c.translate(h.x, h.y);
  c.fillStyle = '#3f352c55';
  c.beginPath();
  c.ellipse(0, 0, h.radius, h.radius * 0.6, 0, 0, TAU);
  c.fill();
  if (h.trail) {
    c.globalAlpha = Math.min(1, h.life * 3);
    // Broken charcoal edges and alternating sparks connect overlapping steps.
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + h.x;
      const r = h.radius * Math.sqrt((i + 1) / 22);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      c.fillStyle = i % 3 ? '#5a2418a0' : '#aa391993';
      c.fillRect(x - 9, y - 5, 18, 10);
      c.fillStyle = i % 4 ? '#ff741c' : '#fff7a1';
      c.fillRect(x - 3, y - 2, 6, 3);
    }
  }
  const n = reduced ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = wobble(i, h.x) * h.radius * 0.85,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r * 0.6,
      flame = (h.trail ? 12 : 5) + Math.sin((reduced ? 0 : time * 10) + i * 3) * 4;
    c.fillStyle = '#422e23';
    c.fillRect(x - 4, y, 9, 3);
    poly(
      c,
      [
        [x - 4, y],
        [x - 3, y - flame],
        [x, y - flame - 4],
        [x + 1, y - flame * 0.4],
        [x + 5, y - 2],
        [x + 3, y + 2],
      ],
      '#ef8b30',
    );
    c.fillStyle = '#fbd77b';
    c.fillRect(x - 1, y - 3, 3, 4);
  }
  c.restore();
}
export function paintSupply(c, o, s, art, drawKit, guns) {
  c.save();
  c.translate(o.x, o.y);
  c.lineWidth = 2;
  if (o.type === 'supply') {
    for (const [x, y] of [
      [-37, 9],
      [34, 9],
      [0, -12],
    ]) {
      poly(
        c,
        [
          [x - 4, y - 5],
          [x + 4, y - 5],
          [x + 7, y + 10],
          [x - 7, y + 10],
        ],
        '#263b44',
        '#8b9993',
      );
    }
    poly(
      c,
      [
        [-47, -12],
        [16, -24],
        [48, -11],
        [-15, 3],
      ],
      '#758881',
      '#c2ccb5',
    );
    poly(
      c,
      [
        [-47, -12],
        [-15, 3],
        [-15, 19],
        [-47, 4],
      ],
      '#364d54',
      '#1c3038',
    );
    poly(
      c,
      [
        [-15, 3],
        [48, -11],
        [48, 6],
        [-15, 19],
      ],
      '#273e46',
      '#1c3038',
    );
    c.strokeStyle = '#879d9c';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-36, -11);
    c.lineTo(-44, -65);
    c.lineTo(35, -77);
    c.lineTo(42, -17);
    c.stroke();
    c.strokeStyle = '#badbd566';
    c.lineWidth = 2;
    c.strokeRect(-34, -64, 67, 35);
    if (guns.length) {
      drawKit(guns[0], -2, -12, 60);
      if (guns[1]) drawKit(guns[1], 7, -46, 48);
    } else {
      c.fillStyle = '#f2bc5b';
      c.fillRect(-6, -51, 12, 35);
      c.fillRect(-17, -40, 34, 12);
    }
    c.fillStyle = '#f2bc5b';
    c.fillRect(-49, -54, 7, 25);
    poly(
      c,
      [
        [-42, -54],
        [-21, -49],
        [-42, -43],
      ],
      '#f2bc5b',
    );
    c.fillStyle = '#fff0bd';
    c.fillRect(38, -31, 6, 9);
  } else if (o.type === 'chest') {
    poly(
      c,
      [
        [-31, -27],
        [19, -34],
        [36, -24],
        [-15, -16],
      ],
      '#7b8264',
      '#252f32',
    );
    poly(
      c,
      [
        [-31, -27],
        [-15, -16],
        [-15, 9],
        [-31, -1],
      ],
      '#455346',
      '#263333',
    );
    poly(
      c,
      [
        [-15, -16],
        [36, -24],
        [36, 1],
        [-15, 9],
      ],
      '#54604a',
      '#263333',
    );
    c.strokeStyle = '#a9ad83';
    c.lineWidth = 3;
    for (const x of [-7, 23]) {
      c.beginPath();
      c.moveTo(x, -29);
      c.lineTo(x + 3, -7);
      c.stroke();
    }
    c.fillStyle = '#1c2c30';
    c.fillRect(4, -17, 12, 14);
    c.fillStyle = chestPrice(s) <= s.gold ? '#f2bc5b' : '#9c9d7c';
    c.fillRect(8, -13, 4, 6);
    ring(c, 25, -11, 6, '#dec482');
    c.font = 'bold 9px Galmuri';
    c.fillStyle = '#f1dbab';
    c.fillText('G', 22, -8);
  } else if (o.type === 'parts') {
    poly(
      c,
      [
        [-22, -22],
        [19, -25],
        [28, -15],
        [22, 8],
        [-21, 10],
        [-29, -8],
      ],
      '#3b626e',
      '#203c46',
    );
    c.fillStyle = '#829a94';
    c.fillRect(-25, -14, 49, 5);
    c.fillStyle = '#91d8e7';
    for (const [x, y] of [
      [-13, -22],
      [3, -27],
      [14, -17],
    ]) {
      poly(
        c,
        [
          [x - 5, y],
          [x - 3, y - 6],
          [x + 4, y - 6],
          [x + 7, y],
          [x + 4, y + 5],
          [x - 3, y + 5],
        ],
        '#b0d5d5',
        '#344d54',
      );
      c.fillStyle = '#34525d';
      c.fillRect(x, y - 2, 3, 3);
    }
    c.strokeStyle = '#d2dbbf';
    c.strokeRect(-8, -2, 14, 10);
  } else if (o.type === 'forge') {
    c.fillStyle = '#2c414a';
    c.fillRect(-39, -30, 78, 24);
    c.fillStyle = '#919b87';
    c.fillRect(-43, -33, 86, 6);
    c.fillStyle = '#3c555c';
    c.fillRect(-33, -6, 8, 20);
    c.fillRect(25, -6, 8, 20);
    c.strokeStyle = '#667e83';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-33, -33);
    c.lineTo(-33, -76);
    c.lineTo(34, -76);
    c.lineTo(34, -33);
    c.stroke();
    c.strokeStyle = s.forgeToken && !s.forged ? '#f2bc5b' : '#758685';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-8, -44);
    c.lineTo(13, -65);
    c.moveTo(9, -68);
    c.lineTo(18, -61);
    c.stroke();
    c.fillStyle = '#dec392';
    c.fillRect(-15, -28, 33, 4);
    c.fillStyle = '#d6c69b';
    c.fillRect(-27, -75, 54, 4);
  } else if (o.type === 'risk') {
    c.fillStyle = '#2d424c';
    c.fillRect(-27, -6, 55, 15);
    for (const x of [-15, 14]) {
      c.fillStyle = '#765d7b';
      c.fillRect(x - 10, -43, 20, 40);
      c.fillStyle = '#b5a2a8';
      c.fillRect(x - 9, -45, 18, 7);
      c.fillStyle = '#cba4de';
      c.fillRect(x - 10, -24, 20, 6);
      c.fillStyle = '#253b43';
      c.fillRect(x - 4, -50, 8, 6);
    }
    poly(
      c,
      [
        [-13, -14],
        [0, -35],
        [13, -14],
      ],
      '#c29be8',
      '#233943',
    );
    c.fillStyle = '#263a43';
    c.fillRect(-2, -28, 4, 9);
    c.fillRect(-2, -17, 4, 3);
  } else if (o.type === 'vendor') {
    c.fillStyle = '#3c5257';
    c.fillRect(-33, -31, 66, 37);
    c.fillStyle = '#adb5a0';
    c.fillRect(-38, -36, 76, 7);
    poly(
      c,
      [
        [-42, -57],
        [23, -66],
        [43, -42],
        [-31, -33],
      ],
      '#69856d',
      '#263f44',
    );
    c.strokeStyle = '#263a42';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-32, -33);
    c.lineTo(-32, 9);
    c.moveTo(30, -41);
    c.lineTo(30, 9);
    c.stroke();
    drawKit('H', 0, -28, 48);
    c.fillStyle = '#dfc286';
    c.font = 'bold 15px Galmuri';
    c.fillText('G', -23, -12);
  }
  c.restore();
}
export function paintCoastDetails(c, s, left, top, view, waterPattern, reduced) {
  if (s.stage !== 0) return;
  c.save();
  if (left < 325) {
    const t = reduced ? 0 : s.t * 0.75;
    c.fillStyle = '#245465';
    c.fillRect(0, top, 205, view.height);
    if (waterPattern) {
      c.globalAlpha = 0.55;
      c.fillStyle = waterPattern;
      c.fillRect(0, top, 205, view.height);
      c.globalAlpha = 1;
    }
    const row = 6 + 1 / c.getTransform().a;
    // Step the surf in world coordinates so the waterline stays put while the camera pans.
    for (let y = Math.floor(top / 6) * 6; y < top + view.height; y += 6) {
      const shore = 264 + Math.round((Math.sin(y * 0.018) * 12 + Math.sin(y * 0.047) * 5) / 3) * 3;
      const crest = shore + Math.round(Math.sin(t + y * 0.029) * 2) * 3;
      c.fillStyle = '#a7996f';
      c.fillRect(204, y, shore - 166, row);
      c.fillStyle = '#c7bc89';
      c.fillRect(205, y, crest - 180, row);
      c.fillStyle = '#326e7a';
      c.fillRect(204, y, crest - 204, row);
      c.fillStyle = '#508f90';
      c.fillRect(crest - 32, y, 39, row);
      c.fillStyle = '#8cb6a8';
      c.fillRect(crest - 5, y, 16, row);
      if (Math.sin(y * 0.08 + t) > -0.65) {
        c.fillStyle = '#d6dfbc';
        c.fillRect(crest + 6, y, 6, row);
        c.fillRect(crest - 40 + Math.round(Math.sin(y * 0.07) * 4), y, 4, 3);
      }
    }
  }
  // Landfall wheel marks and driftwood are environmental evidence, never a prescribed route.
  for (const o of s.sites.filter((o) => ['supply', 'beacon', 'event'].includes(o.type))) {
    if (o.x < left - 150 || o.x > left + view.width + 150 || o.y < top - 150 || o.y > top + view.height + 150)
      continue;
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.type === 'beacon' ? 0.4 : -0.2);
    c.fillStyle = '#6b603d24';
    for (const side of [-1, 1]) for (let j = 0; j < 9; j++) c.fillRect(side * 29, -20 + j * 12, 10, 5);
    c.restore();
  }
  c.fillStyle = '#4a514336';
  for (let y = Math.floor(top / 210) * 210; y < top + view.height; y += 210) {
    c.save();
    c.translate(320 + Math.sin(y * 0.03) * 14, y);
    c.rotate(Math.sin(y) * 0.25);
    c.fillRect(-9, -4, 21, 5);
    c.fillRect(-3, 1, 30, 3);
    c.restore();
  }
  c.restore();
}
export function mapSiteSymbol(o) {
  const style = SITE_STYLE[o.type];
  if (!style) return '';
  const color = style.color;
  const shape = {
    supply: 'M-80-25H45V5H10V50H-15V5H-80Z M45-10H85',
    chest: 'M-70-45H70V45H-70Z M-70-12H70 M-12-12V18H12V-12',
    parts: 'M-35-60H35L70 0 35 60H-35L-70 0Z M-12-12H12V12H-12Z',
    forge: 'M-40 60 30-10 10-30 25-65 65-25 30 10-40 80Z',
    beacon: 'M0-80-65 65H65Z M0-35V20',
    risk: 'M0-75 65 0 0 75-65 0Z M0-35V15',
    vendor: 'M-75-40H75L60 0H-60Z M-50 0V60H50V0',
    event: 'M-60-45H60V40H-60Z M-80 40H80',
  }[o.type];
  return `<g transform="translate(${o.x} ${o.y})" fill="${color}" stroke="${color}" stroke-width="14"><path d="${shape}" fill="none"/></g>`;
}
export function relicImpact(s, id, n = s.relics[id] || 1) {
  const text = {
    feed_link: () => `공격 속도 +${4 * n}%`,
    reinforced_casing: () => `피해 +${6 * n}%`,
    expanding_warhead: () => `공격 범위 +${Math.round((80 * n) / (n + 4))}%`,
    magnetic_ring: () => `XP 회수 반경 +${Math.round((200 * n) / (n + 5))}%`,
    reinforced_armor: () => `방어 +${5 * n}`,
    luck_patch: () => `행운 +${4 * n}`,
    conduction_coil: () => `적중 확률 발동 · 최대 3명 연쇄`,
    carbon_catalyst: () => `연소 처치 → 반경 ${50 + 5 * n} 폭발`,
    pickup_drone: () => `XP 회수 6충전 → 주변 펄스`,
    combat_bandage: () => `정예 처치 시 HP ${8 + 3 * (n - 1)} 회복`,
    growth_wrench: () => `획득 후 ${Math.max(5, 11 - n)}레벨마다 추가 전리품`,
  };
  return text[id]?.() || null;
}
