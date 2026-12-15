// Render-only ordnance vocabulary. No combat RNG or authoritative positions are changed.
import { CAPTURES } from './data.js';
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
