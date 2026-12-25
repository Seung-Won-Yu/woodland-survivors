import { paintRack, paintCase, workstation } from './field-cache.js';
import { paintFlame, paintDetonation, paintEmbers, paintDefeat } from './impact-art.js';
import { FALL, fallShake, paintBarrage, paintEvolve, paintFall } from './moments.js';
import { patrolBadge, partBadge, recoveryPulse } from './patrol-art.js';
import {moduleAt,companion} from './capture-art.js';
import { harborGround, paintTide } from './harbor-art.js';
import { paintBurning, paintScorch } from './boss-art.js';
import { railGround, paintLaneFloor, paintOpenLane, paintShelledLane, paintRelay, junctionView } from './rail-art.js';
import { paintSky } from './sky-art.js';
import * as V from './combat-art.js';
import { landingView, landfall } from './landfall.js';
import { paint as paintLoot, icon as lootIcon } from './loot-art.js';
import { boxOf } from './art.js';
import { GUN_BOXES } from './atlas.js';
import { actor, blit, environmentProp, outlineActor } from './sprites.js';
import { paintCoastVehicle } from './vehicle-art.js';
import { paintLine } from './line-art.js';
import { paintDrone } from './drone.js';
import { paintLane, paintOpening } from './rush-art.js';
import { wornGround } from './ground-art.js';
import { MAP, CAPTURES, HEROES } from './data.js';
import { RECOVERY, segmentDistance, dist, nearby, clamp, stats, supplyWeapons, droneAt, TURN } from './model.js';
import {
  paintShot,
  chestPrice,
  siteInfo,
} from './presentation.js';
const TAU = Math.PI * 2;
// Main and highlight cloth of each front, for the helmet a fallen soldier leaves in the air.
const HELMET = [
  ['#3f6e42', '#93b86c'],
  ['#76869a', '#dfe8ec'],
  ['#343c46', '#7a8894'],
];
const PAL = [
  ['#b39b68', '#8c815d', '#31606b'],
  ['#696f66', '#535e58', '#3e4d4f'],
  ['#697c80', '#526971', '#254b59'],
];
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
function image(c, im, x, y, width) {
  const b = im && boxOf(im);
  if (!b) return;
  blit(c, im, b, x - width / 2, y - (width * b.h) / b.w, width, (width * b.h) / b.w);
}
export function createRenderer(canvas, art, training = null) {
  const c = canvas.getContext('2d', { alpha: false });
  let width = 0,
    height = 0,
    dpr = 1,
    cam = { x: 2400, y: 3050 },
    scale = 1,
    tiles = [],
    reducedFrame = false,
    ratioCap = 3,
    steps = [];
  function resize() {
    width = training?.w || innerWidth;
    height = training?.h || innerHeight;
    dpr = Math.min(devicePixelRatio || 1, ratioCap);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (training) return;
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
  let lastBoss = null;
  function draw(s, { reduced = false, shake = null } = {}) {
    reducedFrame = reduced;
    if (!width || width !== (training?.w || innerWidth) || height !== (training?.h || innerHeight)) resize();
    scale = width / (width < 650 ? 580 : 1100);
    if (training && width > height) scale = Math.min(scale, height / 725);
    const frame = !training && (s.stage === 0
      ? landingView(width, height, scale, s.player, s.spawn)
      : (s.rail || s.stage === 2) && junctionView(width, height, s.player, scale));
    if (frame) scale = frame.scale;
    s.view = { width: width / scale, height: height / scale };
    cam = {
      x: clamp(s.player.x, s.view.width / 2, MAP.width - s.view.width / 2),
      y: clamp(frame ? frame.y : s.player.y, s.view.height / 2, MAP.height - s.view.height / 2),
    };
    // Shake moves the whole picture by whole device pixels, never a body or its hit area.
    const left = cam.x - s.view.width / 2 + (shake ? Math.round(shake.x * dpr) / dpr / scale : 0),
      top = cam.y - s.view.height / 2 + (shake ? Math.round(shake.y * dpr) / dpr / scale : 0);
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
      landfall(c, s, left, top, tiles[3], reduced, art);
    } else if (s.stage === 1) {
      wornGround(c, 1, left, top, s.view);
      railGround(c,s,top,reduced,label);
    } else {
      wornGround(c, 2, left, top, s.view);
      harborGround(c,s,top,label);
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
    if (!s.stage) {
      // Beach props are passable. Keep them below combat and off the working piers.
      for (const p of s.props) {
        if (!visible(p) || (p.x < 390 && p.type !== 'palm')) continue;
        if (p.type !== 'bunker' && p.type !== 'palm' &&
            s.props.some(b => b.type === 'bunker' && dist(b, p) < 105)) continue;
        prop(p);
      }
    }
    if (s.stage !== 0) c.strokeRect(180, 120, MAP.width - 360, MAP.height - 240);
    if (s.line && Math.abs(s.line.y - cam.y) < s.view.height) paintLine(c, art, s, reduced);
    for (const h of s.hazards.filter((x) => x.type === 'ember' && visible(x)))
      paintEmbers(c, h, s.t, reduced);
    if (s.wreck && !s.wreck.used && !(s.t - s.clearedAt <= FALL.hull)) {
      const w = s.wreck;
      c.save();
      c.lineWidth = 3;
      c.setLineDash([13, 8]);
      circle(c, w.x, w.y, RECOVERY.radius, '#39fffe12', '#9afaff');
      c.setLineDash([]);
      if (s.captureTask) {
        c.beginPath();
        c.arc(w.x, w.y, RECOVERY.radius, -TAU / 4, TAU * (s.captureTask.progress / RECOVERY.seconds - 0.25));
        c.strokeStyle = '#ffda81';
        c.lineWidth = 6;
        c.stroke();
      }
      c.restore();
    }
    for (const h of s.hazards)
      if (h.type === 'friendlyMortar') {
        c.save();
        c.lineWidth = 3;
        circle(c, h.x, h.y, h.radius, '#26faff19', '#71ecfb');
        circle(c, h.x, h.y, (h.radius * h.life) / (h.duration || 0.7), null, '#e1ffff');
        c.restore();
      }
    for (const h of s.hazards) {
      if (h.type !== 'tide' && !h.lane) continue;
      c.save();
      if (h.lane) paintLaneFloor(c, h, clamp(1 - h.life / h.duration, 0, 1));
      else paintTide(c, h, reduced, true);
      c.restore();
    }
    const sorted = [
      ...(s.stage ? s.props : []).filter((p) => visible(p)).map((p) => ({ y: p.y, draw: () => prop(p) })),
      ...s.sites.filter((o) => visible(o)).map((o) => ({ y: o.y, draw: () => site(o, s) })),
      ...s.enemies.filter((e) => visible(e)).map((e) => ({ y: e.y, draw: () => enemy(e, s) })),
      { y: s.player.y, draw: () => shadow(s.player.x, s.player.y, 38) },
    ];
    if (s.boss) lastBoss = { body: s.boss, run: s.seed, stage: s.stage };
    if (s.boss && visible(s.boss, 250)) sorted.push({ y: s.boss.y, draw: () => boss(s.boss, s) });
    // The model is done with a beaten machine at once. The picture takes a second to come apart.
    const since = !training && s.phase === 'clear' && lastBoss?.run === s.seed && lastBoss.stage === s.stage ? s.t - s.clearedAt : 99,
      hull = since < FALL.hull ? lastBoss.body : null;
    if (hull)
      sorted.push({
        y: hull.y,
        draw() {
          c.save();
          if (!reduced) c.translate(fallShake(since), 0);
          boss({ ...hull, charge: null, warmup: 0, turnUntil: 0, recoveringUntil: 0, exposed: 0 }, s);
          c.restore();
        },
      });
    if (s.wreck && !hull && visible(s.wreck)) sorted.push({ y: s.wreck.y, draw: () => wreck(s) });
    if (s.gate && !hull && visible(s.gate)) sorted.push({ y: s.gate.y, draw: () => gate(s.gate, s) });
    sorted.sort((a, b) => a.y - b.y);
    for (const o of sorted) o.draw();
    for (const p of s.projectiles) {
      if (p.enemy || p.delay > 0 || !visible(p)) continue;
      c.save();
      c.translate(p.x, p.y - 15);
      c.rotate(p.angle);
      c.lineWidth = 1.5;
      if (p.source === 'R' && (training || p.evolved)) V.rocket(c, p, s.t, reduced);
      else paintShot(c, p, s.t, reduced);
      c.restore();
    }
    if (s.capture) companion(c,s,reduced);
    const latestFlame = s.effects.findLast((f) => f.kind === 'flame');
    const effects = s.effects.filter((f) => visible(f, 500));
    for (const f of effects) {
      if (f.kind === 'death' || (f.kind === 'flame' && f !== latestFlame)) continue;
      effect(f, s, reduced);
    }
    // Show the last contacts over the blast, then the operator and incoming attacks.
    for (let i = effects.length - 1, count = 0; i >= 0 && count < 16; i--) {
      const f = effects[i];
      if (f.kind !== 'death' || !visible(f, 60)) continue;
      paintDefeat(c, f, reduced, count++ < 8, HELMET[s.stage]);
    }
    if (since < FALL.seconds) paintFall(c, lastBoss.body, since, reduced);
    hero(s);
    if (training) {
      V.contacts(c, s, visible, reduced);
      if (training.pass >= 7) paintLoot(c, s, visible, reduced, scale, training.feedback);
    }
    for (const shot of s.projectiles) {
      if (!shot.order || !shot.target || !visible(shot.target)) continue;
      c.save();
      if (s.hazards.some(h => h.type === 'charge' &&
          segmentDistance(h, {x:h.tx, y:h.ty}, shot.target) < h.width / 2 + 30)) c.globalAlpha = 0.25;
      V.lockMarker(c, shot);
      c.restore();
    }
    if (!training) paintSky(c, s, left, top, reduced);
    // Hostile warning shapes stay above friendly fire and never shrink inside their hit area.
    for (const e of s.enemies) if (e.rushAt && e.hp > 0) paintLane(c, e, s.t, reduced);
    for (const h of s.hazards.filter((x) => !['ember', 'beam', 'friendlyMortar'].includes(x.type))) {
      c.save();
      if (h.type === 'open') {
        paintOpenLane(c, h, s, reduced);
        c.restore();
        continue;
      }
      if (h.type === 'tide') {
        paintTide(c,h,reduced);
        c.restore();
        continue;
      }
      if (training && ['mortar', 'circle'].includes(h.type)) {
        c.restore();
        continue;
      }
      const alpha = reduced ? 0.28 : 0.28 + 0.15 * Math.sin(s.t * 15);
      c.lineWidth = 3;
      c.strokeStyle = '#ff7467';
      c.fillStyle = `rgba(255,100,80,${h.type === 'charge' ? 0.12 : alpha})`;
      if (h.rail && h.type === 'line' && h.center && h.triple) {
        // Only the spaces between this particular salvo are clear of its hitbox.
        c.save();
        const vertical = h.x === h.tx;
        c.translate(vertical ? h.x : s.player.x, vertical ? s.player.y : h.y);
        if (!vertical) c.rotate(Math.PI / 2);
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(62 * side, -9);
          c.lineTo(74 * side, 0);
          c.lineTo(62 * side, 9);
          c.strokeStyle = '#203b44';
          c.lineWidth = 8;
          c.stroke();
          c.strokeStyle = '#b1e7ee';
          c.lineWidth = 4;
          c.stroke();
        }
        c.restore();
      }
      if (h.type === 'line' || h.type === 'charge') {
        const a = Math.atan2(h.ty - h.y, h.tx - h.x);
        c.translate(h.x, h.y);
        c.rotate(a);
        if (h.lane) {
          paintShelledLane(c, h);
          c.restore();
          continue;
        }
        c.fillRect(0, -h.width / 2, Math.hypot(h.tx - h.x, h.ty - h.y), h.width);
        const reach = Math.hypot(h.tx - h.x, h.ty - h.y);
        c.strokeRect(0, -h.width / 2, reach, h.width);
        if (h.rail) {
          c.fillStyle = '#be302c33';
          c.fillRect(0, -h.width / 2 - 14, reach, h.width + 28);
          for (const sign of [-1, 1]) {
            c.fillStyle = '#4b201d';
            c.fillRect(0, sign * (h.width / 2 + 14) - 4, reach, 8);
            c.fillStyle = '#ffae7e';
            for (let x = 0; x < reach; x += 34) c.fillRect(x, sign * (h.width / 2 + 14) - 2, 23, 4);
          }
          c.fillStyle = '#ffe4bb';
          c.fillRect(0, -2, reach, 4);
        }
        if (h.type === 'charge') {
          c.fillStyle = '#ba271533';
          c.fillRect(0, -h.width / 2, reach, h.width);
          for (const sign of [-1, 1]) {
            const y = sign * h.width / 2;
            c.fillStyle = '#6a241e';
            c.fillRect(0, y - 4, reach, 8);
            c.fillStyle = '#ff8b6e';
            for (let x=0; x<reach; x+=24) c.fillRect(x, y-2, Math.min(16,reach-x), 4);
          }
          c.strokeStyle = '#fff2ac';
          c.lineWidth = 3;
          for (let i = 1; i < 5; i++) {
            const x = (i * reach) / 5;
            c.beginPath();
            c.moveTo(x - 12, -14);
            c.lineTo(x, 0);
            c.lineTo(x - 12, 14);
            c.stroke();
          }
        }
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
    // Keep incoming rounds legible through player explosions and flames.
    c.save();
    c.lineWidth = 2;
    for (const p of s.projectiles) {
      if (training || !p.enemy || !visible(p)) continue;
      circle(c, p.x, p.y - 15, (p.r || 5) + 1, '#ff6257', '#482329');
      c.fillStyle = '#fff4ce';
      c.fillRect(p.x - 2, p.y - 17, 4, 4);
    }
    c.restore();
    if (training) {
      V.threats(c, s, visible);
      V.hostileRound(c, s, visible);
    }
    for (const e of s.enemies) if (e.marked && visible(e)) patrolBadge(c,e,s);
    const nearbyPowerup = s.drops
      .filter((d) => ['bomb', 'magnet', 'heal', 'shield'].includes(d.type) && dist(d, s.player) < 150)
      .sort((a, b) => dist(a, s.player) - dist(b, s.player))[0];
    if (!training || training.pass < 7) for (const d of s.drops.filter((d) => visible(d, 35))) pickup(d, s, d === nearbyPowerup);
    if (s.wreck && !hull && !s.wreck.used && !s.captureTask && !s.residual && visible(s.wreck)) {
      label(s.capture?.id===CAPTURES[s.stage].id || s.threat>=6 ? '분해' : '노획 / 분해',s.wreck.x,s.wreck.y+45,'#9bf3f6');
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
    environmentProp(c, art, r, n, p.x, p.y, p.w, training && !p.solid ? 0.65 : 1);
  }
  function drawKit(id, x, y, w) {
    if (id === 'D') {
      paintDrone(c, x, y - w * 0.1, w);
      return;
    }
    if (id === 'S') {
      image(c, art.shotgun, x, y, w);
      return;
    }
    const b = GUN_BOXES[id];
    if (b && art.kit) blit(c, art.kit, b, x - w / 2, y - (w * b.h) / b.w, w, (w * b.h) / b.w);
  }
  function site(o, s) {
    if (o.used) {
      if (o.type === 'supply') return paintRack(c, o);
      c.save();
      c.globalAlpha = 0.3;
      c.fillStyle = '#4d5146';
      c.fillRect(o.x - 18, o.y - 7, 36, 10);
      c.restore();
      return;
    }
    shadow(o.x, o.y, 65);
    const focus = nearby(s) === o;
    if (o.type === 'supply') paintRack(c, o, supplyWeapons(s), drawKit, s.t, reducedFrame, focus);
    else if (o.type === 'chest' || o.type === 'parts') paintCase(c, o, chestPrice(s) <= s.gold);
    else if (['forge', 'risk', 'vendor'].includes(o.type)) workstation(c, art, o, s.forgeToken && !s.forged);
    else if (o.type === 'beacon') {
      environmentProp(c, art, 2, 1, o.x, o.y, 75);
      const live = s.phase === 'field';
      c.save();
      c.translate(o.x, o.y - 68);
      c.fillStyle = '#192c36';
      c.fillRect(-4, -10, 8, 36);
      c.fillRect(-11, -7, 22, 14);
      c.fillStyle = live ? '#ffae42' : '#768784';
      c.fillRect(-8, -5, 16, 10);
      if (live) {
        c.fillStyle = '#fffacf';
        c.fillRect(-5, -4, 8, 5);
        for (const side of [0, Math.PI]) {
          for (const radius of [16, 25, 34]) {
            c.globalAlpha = reducedFrame ? 1 : 0.7 + 0.3 * Math.cos(s.t * 6 - radius / 6);
            c.beginPath();
            c.arc(0, 0, radius, side - 0.78, side + 0.78);
            c.strokeStyle = '#3d2e21';
            c.lineWidth = 6;
            c.stroke();
            c.strokeStyle = '#ffe284';
            c.lineWidth = 3;
            c.stroke();
          }
        }
      }
      c.restore();
    } else if (o.type === 'event') environmentProp(c, art, 1, 2, o.x, o.y, 85);
    const info = siteInfo(s, o);
    if (focus) {
      c.strokeStyle = info.color;
      c.lineWidth = 2;
      const span = o.type === 'supply' ? 65 : 42;
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.moveTo(o.x + sign * span, o.y - 8);
        c.lineTo(o.x + sign * span, o.y + 8);
        c.lineTo(o.x + sign * (span - 14), o.y + 8);
        c.stroke();
      }
    }
    const guided = !s.stage && s.stageTime < 24 && width > height;
    if (!training && !guided && o.type === 'supply' && !focus && dist(o, s.player) < 350) {
      label('무료 보급', o.x, o.y + 29 / scale, info.color);
    }
  }
  // Afterimages and kicked-up dust mark where the dodge began and which way it went.
  function dashTrail(s, pose, mirror) {
    const p = s.player;
    if (steps.length && (steps[0].run !== s.seed || steps.at(-1).t > s.t)) steps = [];
    if (reducedFrame) return;
    if (p.dash > 0 && (!steps.length || Math.hypot(steps.at(-1).x - p.x, steps.at(-1).y - p.y) > 34))
      steps.push({ run: s.seed, x: p.x, y: p.y, pose, mirror, t: s.t });
    steps = steps.filter((o) => s.t - o.t < 0.32);
    for (const o of steps) {
      const age = (s.t - o.t) / 0.32;
      c.save();
      c.globalAlpha = 0.72 * (1 - age);
      actor(c, art.operators, ...o.pose, o.x, o.y, 72, o.mirror, 'ghost');
      c.globalAlpha = 0.75 * (1 - age);
      for (let i = -1; i <= 1; i++) {
        const size = 4 + 5 * age - Math.abs(i);
        c.fillStyle = i ? '#ead6a4' : '#fff2cf';
        c.fillRect(o.x + i * (6 + 13 * age) - size / 2, o.y - 3 - 8 * age - size / 2, size, size);
      }
      c.restore();
    }
  }
  // Down on the spot, cap over boots, while the field goes grey around it.
  function fallen(s) {
    const p = s.player,
      left = Math.cos(p.dir) < 0;
    c.save();
    c.translate(p.x + (left ? -26 : 26), p.y - 10);
    c.rotate(left ? TAU / 4 : -TAU / 4);
    outlineActor(c, art.operators, HEROES[s.operator].row, 0, 0, 0, 72, left);
    c.restore();
  }
  function hero(s) {
    const p = s.player;
    if (s.status === 'result' && p.hp <= 0) return fallen(s);
    if (p.shield > 0) {
      c.globalAlpha = 0.65;
      circle(c, p.x, p.y - 22, 30, null, '#9bdde5');
      c.globalAlpha = 1;
    }
    if (s.weapons.some((w) => w.id === 'F')) {
      c.save();
      c.translate(p.x, p.y - 27);
      if (Math.cos(p.dir) < 0) c.scale(-1, 1);
      c.fillStyle = '#394b42';
      c.fillRect(-23, -18, 12, 25);
      c.fillStyle = '#bc935a';
      c.fillRect(-23, -15, 4, 20);
      c.fillRect(-17, -15, 4, 20);
      c.fillStyle = '#d8ba72';
      c.fillRect(-23, -8, 10, 3);
      c.restore();
    }
    const pose = [
      HEROES[s.operator].row + (p.moving && Math.sin(p.moveAngle) < -0.55 ? 1 : 0),
      p.moving ? Math.floor(s.t * 10) % 4 : 0,
    ];
    const mirror = p.dir < -Math.PI / 2 || p.dir > Math.PI / 2;
    dashTrail(s, pose, mirror);
    c.save();
    if (p.invincible > 0 && p.dash <= 0 && Math.floor(s.t * 15) % 2 === 0) c.globalAlpha = 0.6;
    const lit = !reducedFrame && s.effects.some((f) => f.kind === 'evolve' && f.life > f.maxLife * 0.84);
    outlineActor(c, art.operators, ...pose, p.x, p.y, 72, mirror, lit ? 'hit' : '');
    c.restore();
    const drone = s.weapons.find((w) => w.id === 'D');
    if (drone) {
      const { count, frequency } = stats(s, drone),
        flash = drone.cooldown > 1 / frequency - 0.07;
      for (let i = 0; i < count; i++) {
        const { x, y } = droneAt(s, drone, i, count);
        shadow(x, y + 30, 34);
        paintDrone(c, x, y, 44, {
          spin: reducedFrame ? 0 : Math.floor(s.t * 24) + i,
          flash,
          blades: drone.evolved && drone.form === 1,
        });
      }
    }
  }
  function enemy(e, s) {
    if (e.retreatUntil) {
      c.save();
      c.globalAlpha *= clamp((e.retreatUntil - s.t) / 0.8, 0, 1);
      paintEnemy(e, s);
      c.restore();
    } else paintEnemy(e, s);
  }
  function paintEnemy(e, s) {
    shadow(e.x, e.y, e.elite ? 52 : 35);
    if (e.relay) return paintRelay(c,e,s.t,reducedFrame);
    // Each front dresses its own infantry. Mortar crews and officers look the same everywhere.
    if (e.kind === 'runner') return V.runner(c, { atlas: art.fronts, row: s.stage }, e, s.t, reducedFrame);
    const dock = s.stage === 2 && e.kind === 'shield',
      special = e.elite ? 3 : e.kind === 'shield' ? 1 : e.kind === 'ranged' ? 2 : 0,
      [atlas, row] = dock ? [art.fronts, 3] : special ? [art.enemies, special] : [art.fronts, s.stage];
    c.save();
    if (e.hit > 0) {
      if (!reducedFrame)
        c.translate(
          (Math.cos(e.hitAngle || 0) * 2.5 * e.hit) / 0.09,
          (Math.sin(e.hitAngle || 0) * 2.5 * e.hit) / 0.09,
        );
    }
    actor(
      c,
      atlas,
      row,
      e.hold || e.rushAt || e.dazedUntil > s.t ? 0 : Math.floor(s.t * (e.rushing ? 16 : 8) + e.id) % 4,
      e.x,
      e.y,
      e.elite ? 70 : 52,
      e.dir < -Math.PI / 2 || e.dir > Math.PI / 2,
      e.hit > 0 ? (reducedFrame ? 'soft' : 'hit') : '',
    );
    c.restore();
    if (e.dazedUntil > s.t) paintOpening(c, e, s.t, reducedFrame);
    if (e.elite) {
      c.fillStyle = '#18252c';
      c.fillRect(e.x - 24, e.y - 76, 48, 4);
      c.fillStyle = '#ffac78';
      c.fillRect(e.x - 24, e.y - 76, 48 * Math.max(0, e.hp / e.maxHp), 4);
      if (!e.weakBroken)
        circle(c, e.x - Math.cos(e.dir) * 14, e.y - 30 - Math.sin(e.dir) * 9, 5, '#f2bc5b', '#21333a');
    }
    if (e.burnUntil > s.t) {
      for (const side of [-1, 1]) {
        const lift = reducedFrame ? 0 : (s.t * 24 + side * 4 + e.id) % 10;
        c.fillStyle = '#da5926';
        c.fillRect(e.x + side * 8 - 3, e.y - 14 - lift, 6, 9);
        c.fillStyle = '#ffe377';
        c.fillRect(e.x + side * 8 - 2, e.y - 12 - lift, 4, 5);
      }
    }
  }
  function boss(e, s) {
    c.save();
    const body = s.stage === 0 ? (e.charge?.angle ?? e.hullAngle ?? e.dir) : e.dir;
    const cooling = s.stage === 0 && e.recoveringUntil > s.t,
      core = s.stage === 2 && e.exposed > s.t,
      // The grille rides on the hull. A tank facing the camera hides its own back.
      [reach, rise, lift] = s.stage ? [s.stage === 1 ? 84 : 92, 14, 10] : [58, 35, -10],
      vent = { x: e.x - Math.cos(body) * reach, y: e.y - Math.sin(body) * rise + lift },
      hidden = !s.stage && Math.sin(body) > 0.3 && !cooling;
    const grille = () => {
      if (core || (e.weakBroken && !cooling)) return;
      c.save();
      c.translate(vent.x, vent.y);
      if (!s.stage) c.rotate(body);
      c.fillStyle = '#303d38';
      c.fillRect(-11, -9, 22, 18);
      c.fillStyle = e.exposed > s.t ? '#fff1ac' : '#c39958';
      for (let i = 0; i < 3; i++) c.fillRect(-7 + i * 6, -6, 3, 12);
      c.restore();
    };
    if (e.turnUntil > s.t) {
      const k = clamp((e.turnUntil - s.t) / TURN.seconds, 0, 1);
      circle(c, e.x, e.y, 96 + 30 * k, null, '#ffcf6e');
      if (!reducedFrame) c.translate(Math.sin(s.t * 70) * 3 * k, 0);
    }
    if (e.turned) paintScorch(c, e, s.stage, s.t, reducedFrame);
    if (hidden) grille();
    if (!machine(s.stage)) plainHull(e.x, e.y + 38, 200, s.stage);
    else if (s.stage === 0)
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
    else if (s.stage === 1) image(c, art.railBoss, e.x, e.y + 25, 220);
    else image(c, art.portBoss, e.x, e.y + 35, 240);
    if (!hidden) grille();
    if (e.turned && !core) paintBurning(c, e, s.stage, s.t, reducedFrame);
    if (core) {
      circle(c,e.x,e.y-25,23,'#1f454b','#95ffef');
      circle(c,e.x,e.y-25,12,'#fff1ac','#ffe085');
      label('핵 노출',e.x,e.y-62,'#95ffef');
    }
    if (cooling) {
      const { x, y } = vent;
      label('후면 엔진', x, y - 32, '#ffe3a0');
      c.fillStyle = '#203038';
      c.fillRect(x - 28, y - 22, 56, 8);
      c.fillStyle = '#ffcf5f';
      c.fillRect(x - 26, y - 20, 52 * clamp((e.recoveringUntil - s.t) / 2.5, 0, 1), 4);
    }
    if (e.charge && !reducedFrame) {
      c.save();
      c.globalAlpha = 0.32;
      c.fillStyle = '#c9b580';
      for (let i = 0; i < 5; i++) {
        const t = (s.t * 3 + i * 0.21) % 1;
        c.beginPath();
        c.ellipse(
          e.x - Math.cos(body) * (65 + t * 45),
          e.y - Math.sin(body) * (42 + t * 30) + 10,
          7 + t * 8,
          4 + t * 4,
          0,
          0,
          TAU,
        );
        c.fill();
      }
      c.restore();
    }
    if (e.warmup > 0) {
      circle(c, e.x, e.y, 100, null, '#ff7467');
      label('접근 중', e.x, e.y - 110, '#ffb191');
    }
    if (e.turnUntil > s.t) label('형태 전환', e.x, e.y - 110, '#ffe3a0');
    c.restore();
  }
  const machine = (stage) => [art.coastArmor, art.railBoss, art.portBoss][stage];
  // A boss whose picture has not arrived still has to be seen: a plain hull in its own colours.
  function plainHull(x, y, w, stage) {
    const h = Math.round(w * 0.48),
      [side, top] = [['#66673c', '#8d8c55'], ['#4f4b45', '#7b756b'], ['#3d4866', '#6878a3']][stage];
    c.save();
    c.translate(x - w / 2, y - h);
    c.fillStyle = '#14181a';
    c.fillRect(w * 0.28, -4, w * 0.44, h * 0.4);
    c.fillRect(-4, h * 0.24, w + 8, h * 0.76 + 4);
    c.fillStyle = side;
    c.fillRect(w * 0.3, 0, w * 0.4, h * 0.34);
    c.fillRect(0, h * 0.28, w, h * 0.42);
    c.fillStyle = top;
    c.fillRect(w * 0.3, 0, w * 0.4, 6);
    c.fillRect(0, h * 0.28, w, 6);
    c.fillStyle = '#2b3032';
    c.fillRect(0, h * 0.72, w, h * 0.28);
    c.fillStyle = '#545c5c';
    for (let i = 0; i < 6; i++) c.fillRect(w * (0.05 + i * 0.16), h * 0.78, w * 0.1, h * 0.14);
    c.restore();
  }
  function wreck(s) {
    const w = s.wreck;
    c.save();
    c.globalAlpha = 0.68;
    if (!machine(s.stage)) plainHull(w.x, w.y + 16, 110, s.stage);
    else if (!s.stage)
      paintCoastVehicle(c, art.coastArmor, {
        x: w.x,
        y: w.y,
        width: 104,
        body: 0,
        turret: 0,
        wreck: true,
        damaged: true,
        turretRemoved: true,
      });
    else image(c, machine(s.stage), w.x, w.y + 14, 126);
    c.restore();
    if (!w.used) moduleAt(c, CAPTURES[s.stage].id, w.x, w.y - 24, 58);
  }
  // The way out is a lit loading gantry: same ironwork as the port, lamps in the exit colour.
  function gate(g, s) {
    const pulse = reducedFrame ? 1 : 0.72 + 0.28 * Math.sin(s.t * 5);
    c.save();
    shadow(g.x, g.y + 6, 150);
    c.globalAlpha = 0.24 * pulse;
    for (const [w, h] of [[64, 22], [46, 15], [28, 8]]) {
      c.fillStyle = '#8edac8';
      c.beginPath();
      c.ellipse(g.x, g.y + 2, w, h, 0, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
    environmentProp(c, art, 3, 3, g.x, g.y + 10, 150);
    for (let i = 0; i < 3; i++) {
      const y = g.y + 2 - i * 13 - (reducedFrame ? 0 : (s.t * 16) % 13);
      c.globalAlpha = 0.9 - i * 0.26;
      for (const [color, wide] of [['#17333a', 9], ['#a6ead8', 5]]) {
        c.strokeStyle = color;
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(g.x - 15, y);
        c.lineTo(g.x, y - 11);
        c.lineTo(g.x + 15, y);
        c.stroke();
      }
    }
    c.restore();
  }
  // All world captions share the HUD's small size and sit on whole device pixels.
  function label(text, x, y, color) {
    const m = c.getTransform(),
      px = Math.round(m.a * x + m.c * y + m.e),
      py = Math.round(m.b * x + m.d * y + m.f);
    c.save();
    c.setTransform(dpr, 0, 0, dpr, px, py);
    c.font = '12px Galmuri,sans-serif';
    c.textAlign = 'left';
    const w = Math.ceil(c.measureText(text).width),
      left = -Math.round(w / 2);
    c.fillStyle = '#18252ce8';
    c.fillRect(left - 6, -13, w + 12, 18);
    c.fillStyle = color;
    c.fillText(text, left, 0);
    c.restore();
  }
  function pickup(d, s, caption = false) {
    if (d.type === 'xp') {
      if (d.pulled && !reducedFrame) {
        const a = Math.atan2(d.y - s.player.y, d.x - s.player.x);
        c.strokeStyle = '#92fff3a0';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(d.x,d.y);
        c.lineTo(d.x+Math.cos(a)*15,d.y+Math.sin(a)*15);
        c.stroke();
      }
      c.fillStyle = '#78ead6';
      c.beginPath();
      const reveal = reducedFrame ? 1 : Math.min(1, 0.3 + (s.t - (d.born ?? 0)) * 2.2);
      const r = (d.value > 5 ? 7 : 4) * reveal;
      c.moveTo(d.x, d.y - r);
      c.lineTo(d.x + r, d.y);
      c.lineTo(d.x, d.y + r);
      c.lineTo(d.x - r, d.y);
      c.closePath();
      c.strokeStyle = '#183937';
      c.lineWidth = 2;
      c.stroke();
      c.fill();
      return;
    }
    if (d.type === 'gold') {
      circle(c, d.x, d.y, 4, '#e4b65c', '#786544');
      return;
    }
    const y = d.y - 4 + (reducedFrame ? 0 : Math.sin(s.t * 3 + d.x) * 2);
    shadow(d.x, d.y, 24);
    c.lineWidth = 3;
    if (d.type === 'part') {
      c.lineWidth=2;
      circle(c,d.x,y,22,'#092c4560','#adf7ff');
      partBadge(c,d.x,y);
    } else if (d.type === 'bomb' || d.type === 'magnet') {
      const item = lootIcon(d.type);
      c.drawImage(item, d.x - 22.5, y - 20, 45, item.height * 3);
    } else {
      c.fillStyle = d.type === 'heal' ? '#e9e4cf' : '#8edaf5';
      c.fillRect(d.x - 10, y - 9, 20, 18);
      c.fillStyle = '#324b4c';
      c.fillRect(d.x - 2, y - 6, 4, 12);
      c.fillRect(d.x - 6, y - 2, 12, 4);
    }
    if (caption && !training) {
      const text = { bomb: '폭탄', magnet: '자석', heal: '구급', shield: '보호막' }[d.type];
      label(text, d.x, y - 28, '#fff0c9');
    }
    if (d.expires - s.t < 5) {
      c.strokeStyle = '#f3e9cf';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(d.x, y, 17, -Math.PI / 2, -Math.PI / 2 + (TAU * (d.expires - s.t)) / 5);
      c.stroke();
    }
  }
  // An aimed attack passed through the dash: the ring opens and the call it fed is named.
  function slip(f, t, reduced) {
    const out = reduced ? 44 : 34 + 26 * (1 - (1 - t) ** 3);
    for (let i = 0; i < 10; i++) {
      c.save();
      c.translate(f.x, f.y - 22);
      c.rotate((i * TAU) / 10 + 0.2);
      c.fillStyle = i % 2 ? '#fff6dc' : '#78dcd1';
      const long = i % 2 ? 7 : 13;
      c.fillRect(out, -1.5, reduced ? long : long * (1.2 - t), 3);
      c.restore();
    }
    label('지원 +6', f.x, f.y - 78 - 12 / scale - (reduced ? 0 : 10 * t), '#9ff0e6');
  }
  function effect(f, s, reduced) {
    if (training && (f.kind === 'hit' || (training.pass >= 7 &&
        (f.kind === 'bomb' || f === training.feedback.heal)))) return;
    const k = f.life / f.maxLife;
    c.save();
    c.globalAlpha = Math.min(1, k * 1.5);
    if (f.kind === 'salvage-ring') recoveryPulse(c,f,reduced);
    else if (f.kind === 'chain' || f.kind === 'laser') {
      const chain = f.kind === 'chain';
      const line = () => {
        c.beginPath();
        c.moveTo(f.x, f.y);
        if (chain) {
          const dx = f.tx - f.x,
            dy = f.ty - f.y,
            l = Math.hypot(dx, dy) || 1;
          for (let i = 1; i < 4; i++) {
            const offset = (i % 2 ? 1 : -1) * Math.min(9, l * 0.1);
            c.lineTo(f.x + (dx * i) / 4 - (dy / l) * offset, f.y + (dy * i) / 4 + (dx / l) * offset);
          }
        }
        c.lineTo(f.tx, f.ty);
        c.stroke();
      };
      c.strokeStyle = chain ? '#79bfdc' : '#86d7e7';
      c.lineWidth = chain ? 4 : 5;
      line();
      c.strokeStyle = '#e2f8ff';
      c.lineWidth = chain ? 1.5 : 2;
      line();
      if (chain) circle(c, f.tx, f.ty, 4, '#e5faff');
    } else if (f.kind === 'flame') {
      paintFlame(c, f, s.t, reduced, s.player);
    } else if (f.kind === 'number' || f.kind === 'heal') {
      c.font = `bold ${(width < 701 ? 16 : 18) / scale}px Galmuri,sans-serif`;
      c.textAlign = 'center';
      c.fillStyle = f.color || '#d6f4db';
      c.fillText((f.kind === 'heal' ? '+' : '') + f.value, f.x, f.y - 20 - (1 - k) * 20);
    } else if (f.kind === 'blast' && f.source === 'support' && !training) {
      c.globalAlpha = 1;
      paintBarrage(c, f, reduced);
    } else if (f.kind === 'blast' && f.source === 'R') {
      paintDetonation(c, f, reduced);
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
      if (training && f.source === 'thermo') {
        V.ripple(c, f, reduced);
        c.restore();
        return;
      }
      if (f.source === 'thermo' || f.source === 'heart') {
        c.lineWidth = 2;
        circle(c, f.x, f.y, radius, null, '#fce0b0');
        circle(c, f.x, f.y, radius * (1 - k) * 0.85, '#ffdc9a44', '#fff0ce');
        if (!reduced) {
          c.strokeStyle = '#6c493a66';
          c.lineWidth = 7;
          circle(c, f.x, f.y, radius * 0.78, null, '#6c493a66');
        }
      }
      if (!reduced && f.kind !== 'pulse')
        for (let i = 0; i < 8; i++) {
          const a = (i * TAU) / 8;
          circle(c, f.x + Math.cos(a) * radius * (1 - k), f.y + Math.sin(a) * radius * (1 - k), 3, '#f1ce91');
        }
    } else if (f.kind === 'hit' || f.kind === 'weak') {
      c.translate(f.x, f.y);
      c.rotate(f.angle || 0);
      const weak = f.kind === 'weak';
      c.fillStyle = weak ? '#fff5ac' : f.source === 'D' || f.source === 'capture' ? '#adf5ff' : '#ffda78';
      const spread = (weak ? 22 : 13) * (reduced ? 0.7 : 1.3 - k * 0.65);
      for (const a of [-1.3, -0.55, 0.15, 0.82, 1.55]) {
        c.save();
        c.rotate(a);
        c.fillRect(3 + spread * (1 - k) * 0.33, -1.3, spread * k, 2.6);
        c.restore();
      }
      c.fillStyle = '#fff9d7';
      c.fillRect(-3, -3, 6, 6);
    } else if (f.kind === 'evolve' && !training) {
      paintEvolve(c, f, reduced);
    } else if (f.kind === 'evolve' || f.kind === 'reward' || f.kind === 'break') {
      circle(c, f.x, f.y - 20, 40 * (1.5 - k), null, f.kind === 'break' ? '#ffd29c' : '#f2bc5b');
    } else if (f.kind === 'slip') {
      slip(f, 1 - k, reduced);
    } else if (f.kind === 'hurt') {
      if (training) V.hurt(c, f, reduced);
      else circle(c, f.x, f.y - 20, 32, null, '#ff7467');
    }
    c.restore();
  }
  function drawPointer(s, left, top) {
    if (!training && (!s.stage || s.stage === 2 || (s.rail && !s.gate))) return;
    if (
      !s.stage &&
      s.phase === 'field' &&
      s.stageTime < 30 &&
      s.sites.some((o) => o.type === 'supply' && !o.used)
    )
      return;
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
  // Phones draw every device pixel. A slow one can trade sharpness for steady motion.
  // Returns whether the picture changed.
  function relax(on = true) {
    const cap = on ? 2 : 3;
    if (cap === ratioCap || (on && dpr <= 2)) return false;
    ratioCap = cap;
    resize();
    return true;
  }
  return { draw, resize, relax };
}
