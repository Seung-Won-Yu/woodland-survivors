import { actor, environmentProp, loadMissionArt, loadFieldArt, missionImageUrl } from '../mission/art.js';
import { paintCoastVehicle } from '../reboot/vehicle-art.js';
import { MAP, REGIONS, CAPTURES } from './data.js';
import { dist, nearby, clamp, stats } from './model.js';
const TAU = Math.PI * 2;
const PAL = [
  ['#b39b68', '#8c815d', '#31606b'],
  ['#696f66', '#535e58', '#3e4d4f'],
  ['#697c80', '#526971', '#254b59'],
];
export async function loadArt() {
  const [actors, field] = await Promise.all([loadMissionArt(), loadFieldArt('auto')]);
  return { ...actors, ...field };
}
function circle(c, x, y, r, fill, stroke) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke();
  }
}
const cropped = new WeakMap();
function crop(im) {
  if (!im) return null;
  if (cropped.has(im)) return cropped.get(im);
  const canvas = document.createElement('canvas');
  canvas.width = im.width;
  canvas.height = im.height;
  const cx = canvas.getContext('2d', { willReadFrequently: true });
  cx.drawImage(im, 0, 0);
  const d = cx.getImageData(0, 0, im.width, im.height).data;
  let l = im.width,
    t = im.height,
    r = 0,
    b = 0;
  for (let y = 0; y < im.height; y++)
    for (let x = 0; x < im.width; x++)
      if (d[(y * im.width + x) * 4 + 3] > 80) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  const bounds = { x: l, y: t, w: r - l + 1, h: b - t + 1 };
  cropped.set(im, bounds);
  return bounds;
}
function image(c, im, x, y, width) {
  const b = crop(im);
  if (!b) return;
  c.drawImage(im, b.x, b.y, b.w, b.h, x - width / 2, y - (width * b.h) / b.w, width, (width * b.h) / b.w);
}
export function createRenderer(canvas, art) {
  const c = canvas.getContext('2d', { alpha: false });
  let width = 0,
    height = 0,
    dpr = 1,
    cam = { x: 2400, y: 3050 },
    scale = 1,
    tiles = [];
  function resize() {
    width = innerWidth;
    height = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }
  if (art.materials) {
    for (let i = 0; i < 4; i++) {
      const tile = document.createElement('canvas');
      tile.width = 256;
      tile.height = 256;
      const t = tile.getContext('2d');
      t.drawImage(
        art.materials,
        ((i % 2) * art.materials.width) / 2,
        (Math.floor(i / 2) * art.materials.height) / 2,
        art.materials.width / 2,
        art.materials.height / 2,
        0,
        0,
        256,
        256,
      );
      tiles.push(c.createPattern(tile, 'repeat'));
    }
  }
  function draw(s, { reduced = false } = {}) {
    if (!width || width !== innerWidth || height !== innerHeight) resize();
    scale = width / (width < 650 ? 580 : 1100);
    s.view = { width: width / scale, height: height / scale };
    cam = {
      x: clamp(s.player.x, s.view.width / 2, MAP.width - s.view.width / 2),
      y: clamp(s.player.y, s.view.height / 2, MAP.height - s.view.height / 2),
    };
    const left = cam.x - s.view.width / 2,
      top = cam.y - s.view.height / 2;
    const visible = (p, r = 160) =>
      p.x > left - r && p.x < left + s.view.width + r && p.y > top - r && p.y < top + s.view.height + r;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = PAL[s.stage][0];
    c.fillRect(0, 0, width, height);
    c.save();
    c.scale(scale, scale);
    c.translate(-left, -top);
    c.imageSmoothingEnabled = false;
    // Quiet ground material; actors retain the strongest edges.
    c.fillStyle = PAL[s.stage][0];
    c.fillRect(left, top, s.view.width, s.view.height);
    if (tiles.length) {
      c.globalAlpha = 0.35;
      c.fillStyle = tiles[s.stage === 0 ? 0 : s.stage === 1 ? 1 : 2];
      c.fillRect(left, top, s.view.width, s.view.height);
      c.globalAlpha = 1;
    }
    c.fillStyle = PAL[s.stage][1];
    if (s.stage === 0) {
      c.fillStyle = PAL[0][2];
      c.fillRect(0, 0, 270, MAP.height);
      c.fillStyle = '#b8b586';
      c.fillRect(270, 0, 35, MAP.height);
      c.fillStyle = '#9a91634a';
      c.fillRect(3200, 0, 230, MAP.height);
    } else if (s.stage === 1) {
      for (const x of [1900, 2800]) {
        c.fillStyle = '#434c44';
        c.fillRect(x - 48, 0, 96, MAP.height);
        c.fillStyle = '#88918a';
        c.fillRect(x - 35, 0, 4, MAP.height);
        c.fillRect(x + 31, 0, 4, MAP.height);
        c.fillStyle = '#403c32';
        for (let y = Math.floor(top / 45) * 45; y < top + s.view.height; y += 45)
          c.fillRect(x - 45, y, 90, 9);
      }
    } else {
      c.fillStyle = PAL[2][2];
      c.fillRect(0, 0, 180, MAP.height);
      c.strokeStyle = '#bdb37b66';
      c.lineWidth = 6;
      for (let y = Math.floor(top / 320) * 320; y < top + s.view.height; y += 320) {
        c.strokeRect(900, y, 580, 270);
        c.strokeRect(3200, y, 580, 270);
      }
    }
    c.strokeStyle = '#ece1b050';
    c.lineWidth = 4;
    c.strokeRect(180, 120, MAP.width - 360, MAP.height - 240);
    for (const h of s.hazards.filter((x) => x.type === 'ember' && visible(x))) {
      c.globalAlpha = 0.25;
      c.fillStyle = '#e68a39';
      c.beginPath();
      c.ellipse(h.x, h.y, h.radius, h.radius * 0.6, 0, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + s.t * 2;
        circle(c, h.x + Math.cos(a) * h.radius * 0.6, h.y + Math.sin(a) * h.radius * 0.45, 4, '#f2b54e');
      }
    }
    const sorted = [
      ...s.props.filter((p) => visible(p)).map((p) => ({ y: p.y, draw: () => prop(p) })),
      ...s.sites.filter((o) => visible(o)).map((o) => ({ y: o.y, draw: () => site(o, s) })),
      ...s.enemies.filter((e) => visible(e)).map((e) => ({ y: e.y, draw: () => enemy(e, s) })),
      { y: s.player.y, draw: () => hero(s) },
    ];
    if (s.boss && visible(s.boss, 250)) sorted.push({ y: s.boss.y, draw: () => boss(s.boss, s) });
    if (s.wreck && visible(s.wreck)) sorted.push({ y: s.wreck.y, draw: () => wreck(s) });
    if (s.gate && visible(s.gate)) sorted.push({ y: s.gate.y, draw: () => gate(s.gate, s) });
    sorted.sort((a, b) => a.y - b.y);
    for (const o of sorted) o.draw();
    for (const p of s.projectiles.filter((p) => visible(p))) {
      c.save();
      c.translate(p.x, p.y - 15);
      c.rotate(p.angle);
      if (p.enemy) {
        circle(c, 0, 0, p.r || 5, '#ff7467', '#482329');
        c.fillStyle = '#fff4ce';
        c.fillRect(-2, -2, 4, 4);
      } else if (p.source === 'R') {
        c.fillStyle = '#eab26d';
        c.fillRect(-9, -4, 18, 8);
        c.fillStyle = '#fff0b0';
        c.fillRect(-17, -2, 8, 4);
        c.fillStyle = '#654b37';
        c.fillRect(6, -5, 4, 10);
      } else {
        c.fillStyle = p.source === 'capture' ? '#9ad9dd' : p.source === 'suppression' ? '#fff9dd' : '#ffe0a0';
        c.fillRect(
          -10,
          p.source === 'suppression' ? -3 : -1.5,
          p.source === 'suppression' ? 32 : 14,
          p.source === 'suppression' ? 6 : 3,
        );
      }
      c.restore();
    }
    for (const f of s.effects.filter((x) => visible(x, 500))) effect(f, s, reduced);
    // Hostile warning shapes stay above friendly fire and never shrink inside their hit area.
    for (const h of s.hazards.filter((x) => !['ember', 'beam', 'friendlyMortar'].includes(x.type))) {
      c.save();
      const alpha = 0.28 + 0.15 * Math.sin(s.t * 15);
      c.lineWidth = 3;
      c.strokeStyle = '#ff7467';
      c.fillStyle = `rgba(255,100,80,${alpha})`;
      if (h.type === 'line' || h.type === 'charge') {
        const a = Math.atan2(h.ty - h.y, h.tx - h.x);
        c.translate(h.x, h.y);
        c.rotate(a);
        c.fillRect(0, -h.width / 2, Math.hypot(h.tx - h.x, h.ty - h.y), h.width);
        c.strokeRect(0, -h.width / 2, Math.hypot(h.tx - h.x, h.ty - h.y), h.width);
      } else {
        circle(c, h.x, h.y, h.radius, '#ff746727', '#ff7467');
        c.beginPath();
        c.moveTo(h.x - h.radius * 0.7, h.y - h.radius * 0.7);
        c.lineTo(h.x + h.radius * 0.7, h.y + h.radius * 0.7);
        c.moveTo(h.x + h.radius * 0.7, h.y - h.radius * 0.7);
        c.lineTo(h.x - h.radius * 0.7, h.y + h.radius * 0.7);
        c.stroke();
      }
      c.restore();
    }
    for (const d of s.drops.filter((d) => visible(d, 30))) pickup(d, s);
    if (s.captureTask) {
      const t = s.captureTask;
      c.fillStyle = '#18252c';
      c.fillRect(t.x - 35, t.y - 55, 70, 8);
      c.fillStyle = '#8edaf5';
      c.fillRect(t.x - 35, t.y - 55, (70 * t.progress) / 6, 8);
    }
    if (s.residual) {
      const r = s.residual;
      if (s.stage === 0) {
        environmentProp(c, art, 1, 2, r.x, r.y, 100);
        label('회수', r.x, r.y + 20, '#f2bc5b');
      }
      if (s.stage === 1)
        for (let i = 0; i < 2; i++) {
          circle(c, r.points[i].x, r.points[i].y, 75, null, i === r.index ? '#f2bc5b' : '#9aa7a7');
          label(`${i + 1}`, r.points[i].x, r.points[i].y, '#f2bc5b');
        }
    }
    c.restore();
    drawPointer(s, left, top);
    return { camera: cam, scale, view: s.view };
  }
  function shadow(x, y, w) {
    c.fillStyle = '#17222655';
    c.beginPath();
    c.ellipse(x, y - 2, w * 0.4, w * 0.12, 0, 0, TAU);
    c.fill();
  }
  function prop(p) {
    const cells = {
      palm: [0, 0],
      bunker: [0, 1],
      rock: [3, 0],
      crate: [1, 3],
      barrel: [2, 2],
      container: [1, 0],
      wagon: [1, 2],
    };
    if (p.type === 'wagon' && art.railWagon) {
      image(c, art.railWagon, p.x, p.y, p.w);
      return;
    }
    const [r, n] = cells[p.type];
    environmentProp(c, art, r, n, p.x, p.y, p.w);
  }
  function site(o, s) {
    if (o.used) {
      c.globalAlpha = 0.38;
      environmentProp(c, art, 1, 3, o.x, o.y, 40);
      c.globalAlpha = 1;
      return;
    }
    shadow(o.x, o.y, 65);
    if (o.type === 'beacon') {
      environmentProp(c, art, 2, 1, o.x, o.y, 75);
      circle(c, o.x, o.y - 60, 4, s.phase === 'field' ? '#ff7467' : '#768784');
    } else if (o.type === 'forge') {
      c.fillStyle = '#273b42';
      c.fillRect(o.x - 38, o.y - 29, 76, 24);
      c.fillStyle = '#e0bd7f';
      c.fillRect(o.x - 35, o.y - 30, 70, 4);
      c.fillStyle = '#617b80';
      c.fillRect(o.x - 32, o.y - 3, 8, 15);
      c.fillRect(o.x + 24, o.y - 3, 8, 15);
      circle(c, o.x, o.y - 48, 6, s.forgeToken && !s.forged ? '#f2bc5b' : '#687875');
    } else if (o.type === 'risk') {
      environmentProp(c, art, 2, 2, o.x, o.y, 60);
      circle(c, o.x, o.y - 30, 6, '#c29be8');
    } else if (o.type === 'event') {
      environmentProp(c, art, 1, 2, o.x, o.y, 85);
    } else if (o.type === 'vendor') {
      environmentProp(c, art, 2, 3, o.x, o.y, 75);
      circle(c, o.x - 25, o.y - 35, 4, '#f2bc5b');
    } else {
      environmentProp(c, art, 1, 3, o.x, o.y, 55);
      if (o.type === 'supply') {
        c.fillStyle = '#f2bc5b';
        c.fillRect(o.x - 20, o.y - 36, 40, 5);
      }
      if (o.type === 'parts') {
        c.fillStyle = '#8edaf5';
        c.fillRect(o.x - 10, o.y - 28, 20, 4);
      }
    }
    if (nearby(s) === o) {
      c.strokeStyle = '#f3e9cf';
      c.lineWidth = 2;
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.moveTo(o.x + sign * 32, o.y - 8);
        c.lineTo(o.x + sign * 32, o.y + 5);
        c.lineTo(o.x + sign * 20, o.y + 5);
        c.stroke();
      }
    }
  }
  function hero(s) {
    const p = s.player;
    shadow(p.x, p.y, 38);
    if (p.shield > 0) {
      c.globalAlpha = 0.65;
      circle(c, p.x, p.y - 22, 30, null, '#9bdde5');
      c.globalAlpha = 1;
    }
    c.save();
    if (p.invincible > 0 && Math.floor(s.t * 15) % 2 === 0) c.globalAlpha = 0.6;
    actor(
      c,
      art.operators,
      (s.operator === 'fio' ? 2 : 0) + (p.moving && Math.sin(p.moveAngle) < -0.55 ? 1 : 0),
      p.moving ? Math.floor(s.t * 10) % 4 : 0,
      p.x,
      p.y,
      56,
      p.dir < -Math.PI / 2 || p.dir > Math.PI / 2,
    );
    c.restore();
    const drone = s.weapons.find((w) => w.id === 'D');
    if (drone)
      for (let i = 0, n = stats(s, drone).count; i < n; i++) {
        const a = s.t + (i * TAU) / n,
          x = p.x + Math.cos(a) * 80,
          y = p.y + Math.sin(a) * 60;
        c.fillStyle = '#8edaf5';
        c.fillRect(x - 8, y - 15, 16, 8);
        c.fillStyle = '#32454b';
        c.fillRect(x - 16, y - 18, 32, 3);
      }
  }
  function enemy(e, s) {
    shadow(e.x, e.y, e.elite ? 52 : 35);
    const row = e.elite ? 3 : e.kind === 'shield' ? 1 : e.kind === 'ranged' ? 2 : 0;
    c.save();
    if (e.hit > 0) c.globalAlpha = 0.6;
    actor(
      c,
      art.enemies,
      row,
      Math.floor(s.t * (e.kind === 'runner' ? 13 : 8) + e.id) % 4,
      e.x,
      e.y,
      e.elite ? 70 : 52,
      e.dir < -Math.PI / 2 || e.dir > Math.PI / 2,
    );
    c.restore();
    if (e.elite) {
      c.fillStyle = '#18252c';
      c.fillRect(e.x - 24, e.y - 76, 48, 4);
      c.fillStyle = '#ffac78';
      c.fillRect(e.x - 24, e.y - 76, 48 * Math.max(0, e.hp / e.maxHp), 4);
      if (!e.weakBroken)
        circle(c, e.x - Math.cos(e.dir) * 14, e.y - 30 - Math.sin(e.dir) * 9, 5, '#f2bc5b', '#21333a');
    }
    if (e.burnUntil > s.t) {
      circle(c, e.x - 8, e.y - 10, 4, '#f3a448');
      circle(c, e.x + 7, e.y - 6, 3, '#f3a448');
    }
  }
  function boss(e, s) {
    const body = e.charge?.angle ?? e.dir;
    if (s.stage === 0 && art.coastArmor)
      paintCoastVehicle(c, art.coastArmor, {
        x: e.x,
        y: e.y,
        width: 185,
        body,
        turret: e.dir,
        moving: !!e.charge,
        tread: s.t * 80,
        damaged: e.weakBroken,
        turretRemoved: e.weakBroken,
      });
    else if (s.stage === 1 && art.railBoss) image(c, art.railBoss, e.x, e.y + 25, 220);
    else if (art.portBoss) image(c, art.portBoss, e.x, e.y + 35, 240);
    if (!e.weakBroken) {
      const x = e.x - Math.cos(e.dir) * 58,
        y = e.y - Math.sin(e.dir) * 35 - 10;
      circle(c, x, y, e.exposed > s.t ? 10 : 7, '#f2bc5b', '#1c3036');
    }
    if (e.warmup > 0) {
      circle(c, e.x, e.y, 100, null, '#ff7467');
      label('접근 중', e.x, e.y - 110, '#ffb191');
    }
  }
  function wreck(s) {
    const w = s.wreck;
    if (art.coastArmor) {
      c.save();
      c.globalAlpha = 0.55;
      paintCoastVehicle(c, art.coastArmor, {
        x: w.x,
        y: w.y,
        width: 110,
        body: 0,
        turret: 0,
        wreck: true,
        damaged: true,
        turretRemoved: w.used,
      });
      c.restore();
    }
  }
  function gate(g, s) {
    c.fillStyle = '#223b44';
    c.fillRect(g.x - 45, g.y - 55, 90, 66);
    c.fillStyle = '#476870';
    c.fillRect(g.x - 50, g.y - 58, 12, 75);
    c.fillRect(g.x + 38, g.y - 58, 12, 75);
    c.fillStyle = '#8edac8';
    c.fillRect(g.x - 35, g.y - 52, 70, 4);
    c.strokeStyle = '#a6ead8';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(g.x - 16, g.y - 12);
    c.lineTo(g.x, g.y - 28);
    c.lineTo(g.x + 16, g.y - 12);
    c.stroke();
  }
  function label(text, x, y, color) {
    c.font = '14px Galmuri,sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#18252ce8';
    const w = c.measureText(text).width;
    c.fillRect(x - w / 2 - 6, y - 16, w + 12, 22);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  function pickup(d, s) {
    if (d.type === 'xp') {
      c.fillStyle = '#78dcd1';
      c.beginPath();
      const r = d.value > 5 ? 7 : 4;
      c.moveTo(d.x, d.y - r);
      c.lineTo(d.x + r, d.y);
      c.lineTo(d.x, d.y + r);
      c.lineTo(d.x - r, d.y);
      c.fill();
      return;
    }
    if (d.type === 'gold') {
      circle(c, d.x, d.y, 4, '#e4b65c', '#786544');
      return;
    }
    const y = d.y - 4 + Math.sin(s.t * 3 + d.x) * 2;
    shadow(d.x, d.y, 24);
    c.lineWidth = 3;
    if (d.type === 'part') {
      c.fillStyle = '#8edaf5';
      c.fillRect(d.x - 5, y - 6, 10, 10);
      c.fillStyle = '#263b42';
      c.fillRect(d.x - 2, y - 3, 4, 4);
    } else if (d.type === 'bomb') {
      circle(c, d.x, y, 10, '#2b3338', '#d4b886');
      c.strokeStyle = '#e4b65c';
      c.beginPath();
      c.moveTo(d.x, y - 10);
      c.lineTo(d.x + 6, y - 17);
      c.stroke();
    } else if (d.type === 'magnet') {
      c.strokeStyle = '#e6c181';
      c.lineWidth = 6;
      c.beginPath();
      c.arc(d.x, y - 2, 9, 0, Math.PI);
      c.moveTo(d.x - 9, y - 2);
      c.lineTo(d.x - 9, y - 10);
      c.moveTo(d.x + 9, y - 2);
      c.lineTo(d.x + 9, y - 10);
      c.stroke();
    } else {
      c.fillStyle = d.type === 'heal' ? '#e9e4cf' : '#8edaf5';
      c.fillRect(d.x - 10, y - 9, 20, 18);
      c.fillStyle = '#324b4c';
      c.fillRect(d.x - 2, y - 6, 4, 12);
      c.fillRect(d.x - 6, y - 2, 12, 4);
    }
    if (d.expires - s.t < 5) {
      c.strokeStyle = '#f3e9cf';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(d.x, y, 17, -Math.PI / 2, -Math.PI / 2 + (TAU * (d.expires - s.t)) / 5);
      c.stroke();
    }
  }
  function effect(f, s, reduced) {
    const k = f.life / f.maxLife;
    c.save();
    c.globalAlpha = Math.min(1, k * 1.5);
    if (f.kind === 'chain' || f.kind === 'laser') {
      c.strokeStyle = f.kind === 'chain' ? '#9de5fc' : '#c1eff8';
      c.lineWidth = f.kind === 'chain' ? 3 : 5;
      c.beginPath();
      c.moveTo(f.x, f.y);
      if (f.kind === 'chain') {
        c.lineTo((f.x + f.tx) / 2 + 9, (f.y + f.ty) / 2 - 8);
      }
      c.lineTo(f.tx, f.ty);
      c.stroke();
    } else if (f.kind === 'flame') {
      c.translate(f.x, f.y - 15);
      c.rotate(f.angle);
      c.fillStyle = '#e57b2c80';
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, f.radius, -f.width / 2, f.width / 2);
      c.closePath();
      c.fill();
      c.fillStyle = '#fbc465b0';
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, f.radius * 0.65, -f.width / 3, f.width / 3);
      c.closePath();
      c.fill();
    } else if (f.kind === 'number' || f.kind === 'heal') {
      c.font = 'bold 17px Galmuri,sans-serif';
      c.textAlign = 'center';
      c.fillStyle = f.color || '#d6f4db';
      c.fillText((f.kind === 'heal' ? '+' : '') + f.value, f.x, f.y - 20 - (1 - k) * 20);
    } else if (['blast', 'fireblast', 'pulse', 'bomb', 'hostileblast'].includes(f.kind)) {
      const radius = f.radius || 50;
      circle(
        c,
        f.x,
        f.y,
        radius * (reduced ? 1 : 0.6 + 0.4 * (1 - k)),
        f.kind === 'fireblast'
          ? '#f7a34344'
          : f.kind === 'hostileblast'
            ? '#ff746766'
            : f.kind === 'pulse'
              ? '#8edaf522'
              : '#f2bc5b33',
        f.kind === 'pulse' ? '#8edaf5' : '#f4cc85',
      );
      if (!reduced && f.kind !== 'pulse')
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          circle(c, f.x + Math.cos(a) * radius * (1 - k), f.y + Math.sin(a) * radius * (1 - k), 3, '#f1ce91');
        }
    } else if (f.kind === 'hit' || f.kind === 'weak') {
      c.strokeStyle = f.kind === 'weak' ? '#fff8c7' : '#f3d8a5';
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (f.angle || 0);
        c.beginPath();
        c.moveTo(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3);
        c.lineTo(f.x + Math.cos(a) * 11, f.y + Math.sin(a) * 11);
        c.stroke();
      }
    } else if (f.kind === 'death') {
      if (!reduced)
        for (let i = 0; i < 4; i++) {
          const a = (i * TAU) / 4;
          circle(c, f.x + Math.cos(a) * (1 - k) * 16, f.y + Math.sin(a) * (1 - k) * 12, 2, f.color);
        }
    } else if (f.kind === 'evolve' || f.kind === 'reward' || f.kind === 'break') {
      circle(c, f.x, f.y - 20, 40 * (1.5 - k), null, f.kind === 'break' ? '#ffd29c' : '#f2bc5b');
    } else if (f.kind === 'hurt') {
      circle(c, f.x, f.y - 20, 32, null, '#ff7467');
    }
    c.restore();
  }
  function drawPointer(s, left, top) {
    const target = s.phase === 'field' ? s.sites.find((o) => o.type === 'beacon') : s.gate;
    if (!target) return;
    const x = (target.x - left) * scale,
      y = (target.y - top) * scale;
    if (x > 50 && x < width - 50 && y > 75 && y < height - 110) return;
    const a = Math.atan2(y - height / 2, x - width / 2),
      px = clamp(width / 2 + Math.cos(a) * width * 0.42, 30, width - 30),
      py = clamp(height / 2 + Math.sin(a) * height * 0.36, 95, height - 120);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.save();
    c.translate(px, py);
    c.rotate(a);
    c.fillStyle = s.gate ? '#9ae0c9' : '#f2bc5b';
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(-6, -6);
    c.lineTo(-6, 6);
    c.fill();
    c.restore();
    c.font = '12px Galmuri,sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#f3e9cf';
    c.fillText(s.gate ? '게이트' : '보스 호출', px, py + 22);
  }
  return { draw, resize };
}
