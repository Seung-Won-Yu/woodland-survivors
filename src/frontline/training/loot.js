// Tiny indexed sprites. The anchor is the item's ground contact.
const colors = {
  k: '#102130',
  s: '#596374',
  w: '#fff9de',
  t: '#5cf9df',
  b: '#338bc2',
  a: '#ffba37',
  r: '#ef6131',
  g: '#288886',
  v: '#b3e7ff',
};
const icons = {
  D: [
    '...kk.....kk...',
    'kwwwwwk.kwwwwwk',
    '...k..kkk..k...',
    '..kkkkssskkkk..',
    '..kswwvvvwwsk..',
    '..kkkkbbbkkkk..',
    '.....ktttk.....',
    '......kkk......',
  ],
  manual: [
    '..kkkkkkkkkkk..',
    '..kwwaaaaaawk..',
    '..kskkgggggak..',
    '..kwkggwwwggk..',
    '..kskgggagggk..',
    '..kwkggaagggk..',
    '..kskgggggggk..',
    '..kwkgggggggk..',
    '..kskkkkkkkkk..',
    '..kwwwwwwwwsk..',
    '..kkkkkkkkkkk..',
  ],
  case: [
    '.....kkkkk.....',
    '....ksswssk....',
    '..kkkkkkkkkkk..',
    '.kwaaaaaaaaask.',
    '.kakssssssskak.',
    '.kakvvkkkvvkak.',
    '.kkkkkawwakkkk.',
    '.kskkkrrrkkksk.',
    '.kakssssssskak.',
    '.kaaaaaaaaarrk.',
    '..kkkkkkkkkkk..',
  ],
  magnet: [
    '..kkkk...kkkk..',
    '..kwwk...kwwk..',
    '..kvvk...kvvk..',
    '..kkkk...kkkk..',
    '..kwtk...kwtk..',
    '..ktbk...ktbk..',
    '..ktbk...ktbk..',
    '..ktbkkkkktbk..',
    '..kwtttttttbk..',
    '...ktttttbbk...',
    '....kbbbbbk....',
    '.....kkkkk.....',
  ],
  bomb: [
    '..........a.w..',
    '.........kaka..',
    '.......kkk.ra..',
    '......kask.....',
    '.....kkkkkk....',
    '....kwwssssk...',
    '...kwsskkkkkk..',
    '...kskkkkkkkk..',
    '...kaaaaaaaak..',
    '...krrrrrrrrk..',
    '...kkkkkksskk..',
    '....kssssssk...',
    '.....kkkkkk....',
  ],
  heal: [
    '.....kkkkk.....',
    '....kkwwwkk....',
    '..kkkkkkkkkkk..',
    '.kwwwwwwwwwwwk.',
    '.kwtttgggtttwk.',
    '.kwtttgggtttwk.',
    '.kwtgggggggtwk.',
    '.kwtgggggggtwk.',
    '.kwtttgggtttwk.',
    '.kwtttgggtttwk.',
    '.kgggggggggggk.',
    '..kkkkkkkkkkk..',
  ],
  shield: [
    '.......k.......',
    '.....kkwkk.....',
    '...kkwwwwwkk...',
    '..kwwbbvbbwwk..',
    '..kwbbvvvbbwk..',
    '..kwbbvvvbbwk..',
    '..kwbbvvvbbwk..',
    '..kwbbvvvbbwk..',
    '...kwbbvbbwk...',
    '....kwbvbwk....',
    '.....kwwwk.....',
    '......kwk......',
    '.......k.......',
  ],
  xp: ['..k..', '.kwk.', 'kwttk', '.kgk.', '..k..'],
  gold: ['.kkk.', 'kwwak', 'kawak', 'karrk', '.kkk.'],
  part: ['.kk.kk.', 'kkvvvkk', 'kvbkbbk', '.vkkkb.', 'kvbkbbk', 'kkbbbkk', '.kk.kk.'],
};
const cache = {};
export function icon(type) {
  if (cache[type]) return cache[type];
  const rows = icons[type],
    tile = document.createElement('canvas');
  tile.width = rows[0].length;
  tile.height = rows.length;
  const ctx = tile.getContext('2d');
  rows.forEach((line, y) =>
    [...line].forEach((key, x) => {
      if (colors[key]) {
        ctx.fillStyle = colors[key];
        ctx.fillRect(x, y, 1, 1);
      }
    }),
  );
  return (cache[type] = tile);
}
export function receipt(s, d, [hp, shield, kills, xp], f) {
  const p = s.player,
    t = s.t,
    k = d.type;
  if (k === 'xp') {
    f.sum = (t - f.xpAt < 0.48 ? f.sum : 0) + s.counts.xpCollected - xp;
    f.xpAt = t;
    return;
  }
  if (k === 'gold') {
    f.gold = (t - f.goldAt < 0.48 ? f.gold : 0) + d.value;
    f.goldAt = t;
    return;
  }
  const diff = Math.round(p.hp - hp),
    guard = Math.round(p.shield - shield);
  const duration = ' · ' + Math.ceil(p.shieldUntil - t) + '초';
  if (k === 'heal' && diff > 0) f.heal = s.effects.findLast((e) => e.kind === 'heal');
  f.gift = {
    k,
    t,
    x: p.x,
    y: p.y,
    text: {
      magnet: '자석  ·  바닥 XP 회수',
      bomb: '폭탄  ·  ' + (s.counts.kills[s.stage] - kills) + ' KO',
      heal: diff > 0 ? '체력 +' + diff : guard > 0 ? '보호막 +' + guard + duration : '보호막 유지' + duration,
      shield: guard > 0 ? '보호막 +' + guard + duration : '보호막 유지' + duration,
      part: '부품 회수',
    }[k],
  };
}
export function paint(c, s, visible, less, scale, f) {
  c.save();
  const p = s.player,
    unit = Math.max(1.65 / scale, 2.05);
  let tails = 24;
  for (const d of s.drops) {
    if (!visible(d, 45) || !icons[d.type]) continue;
    const small = ['xp', 'gold', 'part'].includes(d.type),
      size = small ? (d.value > 5 ? unit * 1.32 : unit * 0.83) : unit;
    const sprite = icon(d.type),
      w = sprite.width * size,
      h = sprite.height * size;
    const y = d.y - (small ? h * 0.5 : h * 0.75) - (less || small ? 0 : Math.sin(s.t * 4 + d.x) * 2);
    if (!small) {
      c.fillStyle = '#30211769';
      c.fillRect(d.x - w * 0.4, d.y - 2, w * 0.8, 5);
      const remaining = d.expires - s.t;
      if (remaining <= 5) {
        c.lineWidth = 3 / scale;
        c.strokeStyle = '#202835';
        c.beginPath();
        c.arc(d.x, y + h * 0.5, w * 0.56, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * remaining) / 5);
        c.stroke();
        c.lineWidth = 1.5 / scale;
        c.strokeStyle = '#ffdd76';
        c.stroke();
      }
    }
    if (!less && d.type === 'xp' && d.magnetUntil > s.t && tails-- > 0) {
      const a = Math.atan2(d.y - p.y, d.x - p.x);
      c.save();
      c.translate(d.x, d.y);
      c.rotate(a);
      c.fillStyle = '#6df6e389';
      c.fillRect(0, -2, 20, 4);
      c.fillStyle = '#ffface';
      c.fillRect(1, -1, 11, 2);
      c.restore();
    }
    if (small && !less) c.globalAlpha = Math.min(1, 0.18 + (s.t - (d.born ?? 0)) * 2.6);
    c.drawImage(sprite, Math.round(d.x - w / 2), Math.round(y), w, h);
    c.globalAlpha = 1;
  }
  const g = f.gift,
    age = s.t - (g?.t ?? -1);
  if (age < 0.38 && !less) {
    c.save();
    c.translate(g.x, g.y);
    const bomb = g.k === 'bomb',
      u = age / 0.38;
    c.fillStyle = bomb ? '#ffe18b' : '#bcffed';
    c.globalAlpha = 1 - u;
    for (let j = 0; j < 16; j++) {
      c.rotate(Math.PI / 8);
      const r = bomb ? 24 + 300 * Math.sqrt(u) : 20 + 40 * (g.k === 'magnet' ? 1 - u : u);
      c.fillRect(r, -2, 5 + (bomb ? 28 : 5) * (1 - u), 5);
    }
    c.restore();
  }
  if (s.t - f.xpAt < 0.22 && !less) {
    c.save();
    c.translate(p.x, p.y - 4);
    const u = (s.t - f.xpAt) / 0.22;
    c.globalAlpha = 1 - u;
    c.fillStyle = '#ccfff8';
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.fillRect(12 + u * 26, -2, 9, 4);
    }
    c.restore();
  }
  c.restore();
}
