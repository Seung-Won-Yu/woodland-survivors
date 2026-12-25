// Marked ground: beams, embers and everything that lands after a warning.
import { dist, fx, segmentDistance } from './core.js';
import { blast, damage, dodged, hitPlayer, slip, targets } from './combat.js';
import { SHELL } from './foes.js';

// Tide bands use the player's centre. An identical pair of radii drives the warning and hit test.
export function inWedge(h, o) {
  if (h.gap == null) return false;
  const off = Math.atan2(o.y - h.y, o.x - h.x) - h.gap;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < h.half;
}

// Harbour fire. Standing inside the tide's wedge is worth a shield.
function landSalvo(s, h) {
  const p = s.player;
  if (!s.boss) return;
  const d = dist(h, p);
  const inside = (o) =>
    h.type === 'tide'
      ? dist(h, o) >= h.inner && dist(h, o) <= h.radius && !inWedge(h, o)
      : dist(h, o) < h.radius + 14;
  const danger = inside(p);
  if (dodged(s, inside)) slip(s);
  if (danger && p.dash <= 0) {
    s.boss.hitCycle = s.boss.cycle;
    hitPlayer(s, h.damage, h.type === 'tide' ? 'tide' : 'shell');
  }
  else if (h.type === 'tide' && d < 330) {
    p.shield = Math.max(p.shield, 10);
    p.shieldUntil = Math.max(p.shieldUntil, s.t + 3.5);
  }
  // All locked circles belong to one salvo. A later miss must not erase an earlier hit.
  s.boss.exposed = s.t + (s.boss.hitCycle === s.boss.cycle ? 0.35 : 1.45);
  if (h.type === 'mortar') fx(s, 'hostileblast', h.x, h.y, { radius: h.radius });
  else fx(s, 'pulse', h.x, h.y, { radius: h.radius });
}

function land(s, h) {
  const p = s.player;
  const inside = (o) =>
    h.type === 'line'
      ? segmentDistance(h, { x: h.tx, y: h.ty }, o) < h.width / 2 + 14
      : dist(h, o) < h.radius + 14;
  if (dodged(s, inside)) slip(s);
  if (inside(p)) hitPlayer(s, h.damage, h.type === 'line' ? 'track' : 'shell');
  if (h.shell)
    for (const e of targets(s))
      if (!e.boss && !e.relay && !e.elite && dist(h, e) < h.radius + e.r) damage(s, e, SHELL.friendly, 'shell');
  fx(s, 'hostileblast', h.x, h.y, {
    radius: h.radius || h.width,
    tx: h.tx,
    ty: h.ty,
    life: 0.2,
    maxLife: 0.2,
  });
}

export function hazardStep(s, dt) {
  for (const h of s.hazards) {
    h.life -= dt;
    if (h.type === 'beam') {
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.2;
        for (const e of targets(s))
          if (segmentDistance(h, { x: h.tx, y: h.ty }, e) < e.r + h.width)
            damage(s, e, h.damage, 'residual-beam');
      }
      fx(s, 'laser', h.x, h.y, { tx: h.tx, ty: h.ty, life: 0.1, maxLife: 0.1 });
    } else if (h.type === 'ember') {
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.2;
        for (const e of targets(s))
          if (dist(h, e) < h.radius + e.r) {
            if (h.trail) {
              if (e.nextTrailHit > s.t) continue;
              e.nextTrailHit = s.t + 0.19;
            }
            e.burnUntil = Math.max(e.burnUntil, s.t + 0.4);
            damage(s, e, h.damage * 0.2, 'embers');
          }
      }
    } else if (h.life <= 0 && !h.done) {
      h.done = true;
      if (h.harbor) landSalvo(s, h);
      else if (h.type === 'charge' && s.boss) {
        if (dodged(s, (o) => segmentDistance(h, { x: h.tx, y: h.ty }, o) < h.width / 2)) slip(s);
        s.boss.charge = { angle: h.angle, left: 1, again: h.again };
        s.boss.exposed = s.t + 3;
      } else if (h.type === 'open') continue;
      else if (h.type === 'friendlyMortar') blast(s, h.x, h.y, h.radius, h.damage, h.source || 'capture');
      else land(s, h);
    }
  }
}
