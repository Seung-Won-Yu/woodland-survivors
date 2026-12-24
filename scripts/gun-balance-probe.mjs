// Model only. Plays the whole campaign with each gun in hand from the first second, same seeds and
// same pilot, so a gun that quietly loses runs shows up next to the others. The pilot chases XP and
// does not avoid enemies on the coast; it is a yardstick between guns, not a stand-in for a player.
// node scripts/gun-balance-probe.mjs [guns] [seeds] [grade] [form] [tactic] [sky] [operator]   e.g. S,D 16,102 2 1
// `tactic` holds one tactic from the first second (`none` for neither), `sky` lays one weather over all fronts.
import { pathToFileURL } from 'node:url';
import * as M from '../src/frontline/model.js';
import { rail } from './rail-probe.mjs';
import { steer } from './harbor-steering.mjs';

const VIEW = { width: 580, height: 1255 };
const kills = (s) => s.counts.kills.reduce((a, b) => a + b, 0);
// Which of the two L6 forms the fed gun takes.
const FORM = import.meta.url === pathToFileURL(process.argv[1]).href ? Number(process.argv[5] || 0) : 0;
const MAIN = import.meta.url === pathToFileURL(process.argv[1]).href,
  TACTIC = MAIN && process.argv[6] !== '-' && process.argv[6],
  SKY = MAIN && process.argv[7] !== '-' && process.argv[7],
  PILOT = (MAIN && process.argv[8]) || 'hajin';
const offer = (s, test) => s.offers.findIndex(test);
// Feed one gun until it evolves, then the starting rifle.
function pick(s, gun) {
  const done = s.weapons.find((w) => w.id === gun)?.evolved;
  const id = done && s.offers.some((o) => o.kind === 'rank' && o.id === 'H') ? 'H' : gun;
  const exact = offer(s, (o) => o.kind === 'rank' && o.id === id && (o.form == null || o.form === (id === gun ? FORM : 0)));
  return Math.max(0, exact < 0 ? offer(s, (o) => o.kind === 'rank') : exact);
}
const toward = (p, t) => {
  const d = M.dist(p, t) || 1;
  return { x: (t.x - p.x) / d, y: (t.y - p.y) / d };
};

export function coast(seed, gun, grade = 0) {
  const s = M.createRun(seed, PILOT, {}, grade),
    p = s.player,
    log = { lowest: p.hp, evolved: null };
  s.view = { ...VIEW };
  if (TACTIC) s.tactics = [TACTIC, 'none'];
  if (SKY) s.skies = [SKY, SKY, SKY];
  s.sites.find((o) => o.type === 'supply').used = true;
  if (gun !== s.weapons[0].id) s.weapons.push(M.weapon(gun));
  const beacon = s.sites.find((o) => o.type === 'beacon');
  let input = {};
  for (let i = 0; i < 60 * 230 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      if (!M.choose(s, pick(s, gun))) M.choose(s, 0);
      continue;
    }
    log.lowest = Math.min(log.lowest, p.hp);
    if (s.weapons.some((w) => w.evolved && w.id === gun)) log.evolved ??= s.t;
    if (s.phase === 'clear') {
      log.boss = s.t - log.called;
      if (s.forgeToken && M.action(s, 'forge')) {
        const link = offer(s, (o) => o.kind === 'fusion');
        M.choose(s, Math.max(0, link < 0 ? offer(s, (o) => o.id === gun) : link));
      }
      return { s, log, alive: true };
    }
    if (i % 12 === 0) {
      let t;
      if (s.boss) {
        const b = s.boss,
          a = Math.atan2(p.y - b.y, p.x - b.x) + 0.36;
        t = { x: b.x + 125 * Math.cos(a), y: b.y + 125 * Math.sin(a) };
        if (b.windupUntil > s.t && b.windupUntil - s.t < 0.6) M.action(s, 'dash');
        if (s.charge >= 60) M.action(s, 'support');
      } else if (s.t >= 100) {
        t = beacon;
        if (M.dist(p, beacon) < 68) {
          M.interact(s);
          log.called ??= s.t;
        }
      } else
        t =
          s.drops
            .filter((q) => q.type === 'xp' && M.dist(p, q) < 260)
            .sort((a, b) => M.dist(p, a) - M.dist(p, b))[0] ||
          { x: 800 + 170 * Math.cos(s.t), y: 2600 + 170 * Math.sin(s.t) };
      input = toward(p, t);
    }
    M.step(s, 1 / 60, input);
    s.events.length = 0;
  }
  return { s, log, alive: false };
}

// `slow` reacts later, misses some warnings and points a little off.
const harbor = (seed, gun, slow, out) => (from) => {
  const s = structuredClone(from),
    p = s.player,
    route = ['F', 'S', 'D'].includes(gun) ? 'F' : 'R';
  let input = {},
    queued,
    next = 0,
    noise = seed + 17;
  const rand = () => (noise = (Math.imul(1664525, noise) + 1013904223) >>> 0) / 4294967296;
  const wobble = () => (slow ? rand() * 24 - 12 : 0);
  const notices = () => !slow || rand() > 0.27;
  out.stage = 3;
  for (let i = 0; i < 60 * 130 && s.status !== 'result'; i++) {
    if (s.status === 'choice') {
      const at =
        s.overlay.type === 'dock' && p.hp < 70
          ? 1
          : s.overlay.type === 'gate'
            ? offer(s, (o) => o.kind === (s.stage === 1 ? 'advance' : 'extract'))
            : pick(s, gun);
      M.choose(s, Math.max(0, at));
      continue;
    }
    if (queued && i >= queued.at) {
      input = queued.dir;
      if (queued.support) M.action(s, 'support');
      queued = null;
    }
    if (i >= next) {
      next = i + (slow ? 22 + Math.floor(6 * rand()) : 12);
      const t = steer(s, route, true, notices());
      if (!s.boss && M.dist(p, t) < 70 && M.nearby(s)?.type === (s.gate ? 'gate' : 'beacon')) {
        M.interact(s);
        queued = null;
        input = {};
        continue;
      }
      const a = Math.atan2(t.y - p.y + wobble(), t.x - p.x + wobble());
      queued = {
        at: i + (slow ? 12 + Math.floor(7 * rand()) : 1),
        dir: { x: Math.cos(a), y: Math.sin(a) },
        support: s.boss && s.charge >= 60 && M.dist(p, s.boss) < 280 && notices(),
      };
    }
    M.step(s, 1 / 60, input);
    s.events.length = 0;
  }
  out.home = !!(s.won && s.extracted);
  out.seconds = s.t;
  out.kills = kills(s);
  out.bosses = s.counts.bossSeconds || [];
  return 0;
};

const middle = (list) => {
  const a = list.filter((x) => x != null).sort((x, y) => x - y);
  return a.length ? Math.round(a[a.length >> 1]) : '-';
};
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const guns = (process.argv[2] || 'H,F,R,S,D,L').split(','),
    seeds = (process.argv[3] || '16,102,105,7,33,58,81,27').split(',').map(Number),
    grade = Number(process.argv[4] || 0);
  console.log('무기 | 해안 생존 | 끝까지 귀환 | 멈춘 전선 1/2/3 | 진화 | 보스 해안/철도/항구 | 해안 최저 HP | 귀환한 판의 처치 · 시간');
  for (const gun of guns) {
    const starts = [],
      runs = [];
    for (const seed of seeds) {
      const start = coast(seed, gun, grade);
      starts.push(start);
      for (const delay of [12, 24]) {
        const out = { stage: start.alive ? 2 : 1, home: false };
        if (start.alive) rail(start.s, M, gun, 'mid', delay, harbor(seed, gun, delay === 24, out));
        runs.push(out);
      }
    }
    const home = runs.filter((r) => r.home),
      log = (key) => middle(starts.map((c) => c.log[key]));
    console.log(
      [
        gun + (FORM ? '′' : ''),
        `${starts.filter((c) => c.alive).length}/${starts.length}`,
        `${home.length}/${runs.length}`,
        [1, 2, 3].map((k) => runs.filter((r) => !r.home && r.stage === k).length).join('/'),
        `${log('evolved')}초`,
        [0, 1, 2].map((k) => middle(runs.map((r) => r.bosses?.[k]))).join('/') + '초',
        log('lowest'),
        `${middle(home.map((r) => r.kills))} · ${middle(home.map((r) => r.seconds))}초`,
      ].join(' | '),
    );
  }
}
