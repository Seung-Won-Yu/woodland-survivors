// Each silhouette is shared by the wreck, offer, equipped slot and field companion.
export const recovered = {
  fan_turret: [
    '광각 포탑',
    '광각',
    '달리는 쪽으로 5발, 회피하면 한 번 더 쏴요',
    '열차 쪽으로 회피하면 가운데 포격을 막아요',
  ],
  cross_battery: ['교차 포대', '교차', '양옆으로 번갈아 꿰뚫어요', '적 사이를 가로질러 달리세요'],
  siege_mortar: ['공성 박격포', '공성', '가장 뭉친 무리를 폭격해요', '청록 표식 안으로 무리를 끌어들이세요'],
};
const colors = [
  '#101c29',
  '#3d5060',
  '#788d98',
  '#ced4bb',
  '#ac6335',
  '#f4b34c',
  '#ffdf88',
  '#47d8dd',
  '#e7ffff',
];
const hull = [
  [3, 11, 18, 4, 0],
  [4, 11, 16, 2, 2],
  [5, 13, 14, 1, 1],
  [7, 10, 10, 3, 0],
  [8, 10, 8, 2, 4],
  [4, 6, 16, 5, 0],
  [6, 4, 12, 6, 0],
  [7, 3, 10, 2, 0],
  [7, 4, 10, 5, 2],
  [7, 4, 9, 1, 3],
  [5, 7, 14, 3, 1],
  [6, 6, 3, 4, 4],
  [6, 6, 3, 1, 6],
  [15, 6, 3, 4, 4],
  [15, 6, 3, 1, 6],
  [9, 6, 6, 4, 0],
  [10, 7, 4, 2, 7],
  [10, 7, 2, 1, 8],
  [4, 12, 3, 1, 5],
  [17, 12, 3, 1, 5],
];
const guns = {
  fan_turret: [
    [14, 1, 9, 4, 0],
    [15, 2, 7, 1, 3],
    [15, 3, 7, 1, 2],
    [20, 1, 2, 4, 4],
    [20, 1, 2, 1, 6],
    [16, 5, 7, 3, 0],
    [17, 6, 5, 1, 5],
    [2, 3, 4, 6, 0],
    [3, 4, 2, 4, 5],
    [3, 4, 2, 1, 6],
  ],
  cross_battery: [
    [0, 4, 8, 4, 0],
    [1, 5, 6, 1, 3],
    [1, 6, 6, 1, 2],
    [2, 4, 2, 3, 5],
    [16, 4, 8, 4, 0],
    [17, 5, 6, 1, 3],
    [17, 6, 6, 1, 2],
    [20, 4, 2, 3, 5],
    [9, 1, 6, 4, 0],
    [10, 2, 4, 2, 7],
  ],
  siege_mortar: [
    [8, 0, 8, 6, 0],
    [9, 1, 6, 4, 4],
    [9, 1, 6, 1, 6],
    [10, 1, 4, 2, 0],
    [4, 2, 4, 6, 0],
    [5, 3, 2, 3, 3],
    [16, 2, 4, 6, 0],
    [17, 3, 2, 3, 3],
  ],
};
const models = Object.fromEntries(Object.keys(guns).map((k) => [k, [...hull, ...guns[k]]]));
const icons = Object.fromEntries(
  Object.entries(models).map(([k, rects]) => [
    k,
    `<svg class="capture-art" viewBox="0 0 24 16" aria-hidden="true" shape-rendering="crispEdges">${rects.map(([x, y, w, h, i]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colors[i]}"/>`).join('')}</svg>`,
  ]),
);
export const captureIcon = (id) => icons[id] || '';
export function moduleAt(c, id, x, y, width, flip = false) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(((flip ? -1 : 1) * width) / 24, width / 24);
  c.translate(-12, -8);
  for (const [a, b, w, h, i] of models[id]) {
    c.fillStyle = colors[i];
    c.fillRect(a, b, w, h);
  }
  c.restore();
}
export function companion(c, s, reduced) {
  const gun = s.capture,
    p = s.player;
  const angle = gun.angle ?? p.dir;
  const flash = gun.flash > s.t;
  const y = p.y - 75 + (reduced ? 0 : 2 * Math.sin(s.t * 5));
  moduleAt(c, gun.id, p.x, y, 34, Math.cos(angle) < 0);
  c.save();
  c.fillStyle = '#152434';
  c.fillRect(p.x - 12, y + 10, 24, 4);
  c.fillStyle = flash ? '#fff4ae' : '#82f0f2';
  c.fillRect(p.x - 11, y + 11, 22 * (1 - Math.min(1, Math.max(0, gun.cooldown) / (gun.interval || 3))), 2);
  if (flash && gun.id === 'fan_turret') {
    c.translate(p.x, p.y - 15);
    c.rotate(angle);
    c.globalAlpha = reduced ? 0.55 : Math.min(1, (gun.flash - s.t) * 5);
    c.lineWidth = 2;
    c.strokeStyle = '#9cf8fa';
    for (let n = -2; n <= 2; n++) {
      const a = (n * Math.PI) / 9;
      c.beginPath();
      c.moveTo(Math.cos(a) * 24, Math.sin(a) * 24);
      c.lineTo(Math.cos(a) * 55, Math.sin(a) * 55);
      c.stroke();
    }
  }
  c.restore();
}
