// Render-only ordnance vocabulary. No combat RNG or authoritative positions are changed.
import { GUNS } from './data.js';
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
  if (o.type === 'parts') detail = s.operator === 'fio' ? `부품 +1 · ${s.parts}/6` : '군수품 매각 · +5 G';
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
  if (o.type === 'gate') detail = '전진 / 정산 또는 계속 전투';
  if (o.type === 'wreck')
    detail = s.captureTask ? '피격 없이 근처에서 6초 회수' : '노획: 별도 병기 / 분해: 회복·강화';
  return { ...style, detail, blocked };
}
export const EVOLUTION_COPY = {
  H: '관통 +2 · 대열을 꿰뚫는다',
  F: '넓어진 분사 · 퇴로에 잔불',
  R: '추가 탄두 · 두 무리를 동시에',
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
export function paintFlame(c, f, time, reduced = false) {
  c.save();
  c.translate(f.x, f.y - 15);
  c.rotate(f.angle);
  const fade = Math.min(1, f.life / Math.min(0.08, f.maxLife));
  c.globalAlpha *= fade;
  // Scalloped tongues of fuel, advected along the stream instead of a solid sector.
  for (const p of plumePieces(f, time, reduced)) {
    const r = p.size,
      k = p.phase,
      tip = r * (1.2 + 0.2 * Math.sin(time * 18 + p.lane));
    c.globalAlpha = fade * (0.9 - k * 0.28);
    poly(
      c,
      [
        [p.x - r, p.y - r * 0.35],
        [p.x - r * 0.4, p.y - r * 0.85],
        [p.x + r * 0.3, p.y - r * 0.65],
        [p.x + tip, p.y],
        [p.x + r * 0.3, p.y + r * 0.75],
        [p.x - r * 0.6, p.y + r * 0.8],
      ],
      k > 0.65 ? '#e46d25' : '#f59c3d',
    );
    poly(
      c,
      [
        [p.x - r * 0.65, p.y - r * 0.2],
        [p.x + r * 0.2, p.y - r * 0.5],
        [p.x + r * 0.75, p.y],
        [p.x, p.y + r * 0.4],
      ],
      k > 0.7 ? '#f7b84a' : '#ffe194',
    );
  }
  c.globalAlpha = fade;
  const length = f.radius * (f.evolved ? 0.65 : 0.48),
    half = Math.min(16, f.radius * 0.06);
  const points = [[8, -3]];
  for (let i = 1; i < 6; i++) {
    const t = i / 5;
    points.push([8 + t * length, -half * (1 - t * 0.8) + Math.sin(time * 22 + i * 3) * 2]);
  }
  for (let i = 5; i >= 1; i--) {
    const t = i / 5;
    points.push([8 + t * length, half * (1 - t * 0.8) + Math.cos(time * 20 + i * 2) * 2]);
  }
  points.push([8, 3]);
  poly(c, points, f.evolved ? '#fff4c8' : '#ffe3a0');
  c.fillStyle = '#fff8dc';
  c.fillRect(10, -3, 17, 6);
  c.fillStyle = '#e88631';
  c.fillRect(4, -5, 7, 10);
  if (f.fusion === 'thermobaric') {
    c.strokeStyle = '#fff1c1';
    c.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const x = 35 + ((time * 100 + i * 35) % 65);
      c.beginPath();
      c.moveTo(x, -8);
      c.lineTo(x + 4, 0);
      c.lineTo(x, 8);
      c.stroke();
    }
  }
  if (!reduced) {
    c.fillStyle = '#ffd58a';
    for (let i = 0; i < 5; i++) {
      const t = (time * 1.9 + i * 0.21) % 1,
        x = t * f.radius * 0.9,
        y = Math.sin(i * 3.7 + time * 7) * x * Math.sin(f.width * 0.35);
      c.fillRect(x, y, 2, 2);
    }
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
  const n = reduced ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = wobble(i, h.x) * h.radius * 0.85,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r * 0.6,
      flame = 5 + Math.sin(time * 10 + i * 3) * 2;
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
export function paintSupply(c, o, s, art, drawKit) {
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
    const guns = ['F', 'R', 'H'].filter((id) => !s.weapons.some((w) => w.id === id));
    drawKit(guns[0] || 'H', -2, -15, 68);
    if (guns[1]) drawKit(guns[1], 15, -45, 48);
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
  if (waterPattern) {
    c.fillStyle = waterPattern;
    c.globalAlpha = 0.5;
    c.fillRect(0, top, 270, view.height);
    c.globalAlpha = 1;
  }
  for (let y = Math.floor(top / 130) * 130; y < top + view.height + 100; y += 130) {
    const t = reduced ? 0 : s.t * 0.65,
      drift = Math.sin(t + y * 0.011) * 7;
    c.strokeStyle = '#d7ddbd66';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(261 + drift, y);
    c.quadraticCurveTo(278 + drift, y + 28, 265 + drift, y + 64);
    c.stroke();
    c.strokeStyle = '#73979a88';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(235 + drift, y + 12);
    c.quadraticCurveTo(250 + drift, y + 44, 238 + drift, y + 73);
    c.stroke();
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
