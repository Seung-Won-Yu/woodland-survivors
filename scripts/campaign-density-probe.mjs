// Whole campaign, three seeds x two builds x two reaction times. Reports how full the screen is,
// how fast enemies fall and whether each run comes home. Usage:
//   [RIFT_GRADE=0..3] [RIFT_SEEDS=16,102,105] node scripts/campaign-density-probe.mjs [checkout to measure]
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(process.argv[2] || '.');
const load = (path) => import(pathToFileURL(root + '/scripts/' + path));
const { sample } = await load('coast-campaign-probe.mjs');
const { rail } = await load('rail-probe.mjs');
const { steer } = await load('harbor-steering.mjs');

const kos = (s) => s.counts.kills.reduce((a, b) => a + b, 0);
function segment(s) {
  if (s.status === 'result') return null;
  if (s.stage)
    return `${s.stage + 1} ${s.stage === 1 ? '철도' : '항구'} ${s.gate ? '격파 뒤' : s.boss ? '보스' : '돌파'}`;
  if (s.gate) return '1 해안 격파 뒤';
  if (s.boss) return '1 해안 보스';
  if (s.surge) return '1 해안 공세';
  if (s.weapons.some((w) => w.evolved)) return '1 해안 진화 뒤';
  return s.t < 30 ? '1 해안 첫 30초' : '1 해안 진화 전';
}
const totals = {};
const runs = [];
const seeds = (process.env.RIFT_SEEDS || '16,102,105').split(',').map(Number);
for (const seed of seeds)
  for (const id of ['F', 'R'])
    for (const delay of [12, 24]) {
      let last,
        done = null,
        seen = 0;
      const low = [100, 100, 100];
      const watch = (s) => {
        const key = segment(s);
        if (!key) return;
        const { view, player: p } = s;
        const on = s.enemies.filter(
          (e) => Math.abs(e.x - p.x) < view.width / 2 && Math.abs(e.y - p.y) < view.height / 2,
        ).length;
        const row = (totals[key] ??= { frames: 0, on: 0, peak: 0, ko: 0 });
        row.frames++;
        row.on += on;
        row.peak = Math.max(row.peak, on);
        row.ko += Math.max(0, kos(s) - seen);
        seen = kos(s);
        low[s.stage] = Math.min(low[s.stage], p.hp);
      };
      const harbor = (M, track) => (from) => {
        // Same autopilot as the harbor probe. The slower hand reacts late and aims loosely.
        const s = structuredClone(from),
          p = s.player,
          slow = delay === 24;
        let input = {},
          queued,
          next = 0,
          noise = seed + 17;
        const rand = () => (noise = (Math.imul(1664525, noise) + 1013904223) >>> 0) / 4294967296;
        for (let i = 0; i < 60 * 130 && s.status !== 'result'; i++) {
          if (s.status === 'choice') {
            const at =
              s.overlay.type === 'dock' && p.hp < 70
                ? 1
                : s.offers.findIndex((o) =>
                    s.overlay.type === 'gate'
                      ? o.kind === (s.stage === 1 ? 'advance' : 'extract')
                      : o.kind === 'rank' && o.id === id,
                  );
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
            const t = steer(s, id, true, !slow || rand() > 0.27);
            if (!s.boss && M.dist(p, t) < 70 && M.nearby(s)?.type === (s.gate ? 'gate' : 'beacon')) {
              M.interact(s);
              queued = null;
              input = {};
              continue;
            }
            const jitter = () => (slow ? rand() * 24 - 12 : 0);
            const a = Math.atan2(t.y - p.y + jitter(), t.x - p.x + jitter());
            queued = {
              at: i + (slow ? 12 + Math.floor(7 * rand()) : 1),
              dir: { x: Math.cos(a), y: Math.sin(a) },
              support: s.boss && s.charge >= 60 && M.dist(p, s.boss) < 280 && (!slow || rand() > 0.27),
            };
          }
          track.step(s, 1 / 60, input);
          s.events.length = 0;
        }
        done = s;
        return 0;
      };
      sample(
        seed,
        id,
        (save, M) => {
          seen = kos(save);
          const track = {
            ...M,
            step(s, ...rest) {
              M.step(s, ...rest);
              watch(s);
              last = s;
            },
          };
          rail(save, track, id, id, delay, harbor(M, track));
        },
        (s) => {
          // Harder grades can end on the coast, before the later pilots take over.
          last = s;
          if (delay === 12) watch(s);
        },
      );
      const end = done || last;
      runs.push({ seed, id, delay, home: !!(done?.won && done.extracted), seconds: Math.round(end.t), level: end.level, stage: end.stage + 1,
        hp: Math.round(end.player.hp), lowest: low.map(Math.round).join('/'), ko: kos(end), dodges: end.counts.slips || 0 });
    }
console.log('구간 | 화면 안 적 평균 | 최고 | 초당 처치');
for (const key of Object.keys(totals).sort()) {
  const t = totals[key];
  console.log(`${key} | ${(t.on / t.frames).toFixed(1)} | ${t.peak} | ${((60 * t.ko) / t.frames).toFixed(1)}`);
}
console.log(`귀환 ${runs.filter((r) => r.home).length}/${runs.length}`);
for (const run of runs) console.log(JSON.stringify(run));
