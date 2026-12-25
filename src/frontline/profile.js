import { assign, emptyOrders, fulfil } from './orders.js';
import { emptyDaily, readDaily, settleDaily } from './daily.js';
import { VERSION, CAPTURES, CLAUSES, GRADES, GUNS, OLD_HEROES, PACKS, RELICS } from './data.js';
import { unpack } from './model.js';
import { josa } from './text.js';
import { emptyPaint, readPaint } from './paint.js';
export const STORAGE_KEY = 'rift-frontline-profile-1.1';
// A record whose run could not be read is kept here as it was.
export const RESCUE_KEY = STORAGE_KEY + '-rescue';
export const emptyProfile = () => ({
  version: 1,
  sequence: 0,
  credits: 0,
  research: [],
  unlocks: [],
  reserved: null,
  harborPass: 0,
  hero: 'hajin',
  grade: 0,
  gradeOpen: 0,
  topGrade: -1,
  // Clauses switched on for the last grade, and the most ever brought home.
  clauses: [],
  topClauses: 0,
  // What to pack before the next sortie, and the coats of paint.
  pack: null,
  paint: emptyPaint(),
  wins: 0,
  best: 0,
  recent: [],
  settled: [],
  orders: emptyOrders(),
  daily: emptyDaily(),
  active: null,
  stats: {
    relics: 0,
    weakHits: 0,
    procKills: 0,
    evolutions: [],
    forms: [],
    weapons: [],
    convoys: 0,
    captureElite: 0,
    railWeakHits: 0,
    fusions: [],
    // Highest grade a gun was brought home from in its L6 shape, counted from one.
    marks: Object.fromEntries(Object.keys(GUNS).map((id) => [id, 0])),
  },
  settings: { sound: true, music: true, soundLevel: 5, musicLevel: 5, reduced: false, haptics: true },
});
// A run in progress survives an update. Every release since 0.200 reads the ones before it, so
// this is a range: a hand-kept list lost the runs of 0.211 when 0.212 forgot to add it.
const release = (version) => Number(/^0\.(\d+)\.\d+$/.exec(version)?.[1]);
const carriesOver = (version) => release(version) >= 200 && release(version) <= release(VERSION);
// The run in progress is read on its own: one that cannot go on costs that run and nothing else.
function readActive(p, raw, storage) {
  const r = p.active;
  if (!r) return '';
  // Existing stages keep their saved sites and any open choice.
  if (carriesOver(r.version)) r.version = VERSION;
  if (r.version !== VERSION) {
    p.active = null;
    return '전장 규칙이 바뀌어 새 출격을 준비했어요. 연구와 크레딧은 그대로예요.';
  }
  const whole =
    [0, 1, 2].includes(r.stage) &&
    ['playing', 'paused', 'choice'].includes(r.status) &&
    r.player &&
    ['weapons', 'enemies', 'projectiles', 'drops', 'sites', 'hazards', 'effects', 'events', 'offers'].every((k) => Array.isArray(r[k])) &&
    [r.player.x, r.player.y, r.player.hp, r.player.maxHp, r.level, r.t].every(Number.isFinite) &&
    r.player.maxHp > 0 &&
    r.level >= 1;
  if (whole) return '';
  p.active = null;
  storage.setItem(RESCUE_KEY, raw);
  return '진행 중이던 판을 읽지 못해 비웠어요. 연구와 크레딧은 그대로예요.';
}
export function readProfile(storage) {
  let p = emptyProfile(),
    warning = '';
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      const value = JSON.parse(raw);
      if (
        value.version !== 1 ||
        !Number.isSafeInteger(value.credits) ||
        value.credits < 0 ||
        !Array.isArray(value.research) ||
        !Array.isArray(value.settled)
      )
        throw Error('기록 형식');
      p = {
        ...p,
        ...value,
        settings: { ...p.settings, ...value.settings },
        stats: { ...p.stats, ...value.stats },
      };
    } else {
      const legacy = JSON.parse(storage.getItem('operation-rift-profile-v2') || 'null');
      if (legacy) {
        if (Number.isSafeInteger(legacy.credits) && legacy.credits >= 0) p.credits = legacy.credits;
        if (legacy.settings && typeof legacy.settings.sound === 'boolean')
          p.settings.sound = legacy.settings.sound;
        p.legacyImported = true;
      }
    }
    if (
      !Number.isSafeInteger(p.sequence) ||
      p.sequence < 0 ||
      !Array.isArray(p.unlocks) ||
      !Array.isArray(p.recent) ||
      !Array.isArray(p.stats.weapons) ||
      !Array.isArray(p.stats.evolutions)
    )
      throw Error('프로필 형식');
    if (!Number.isSafeInteger(p.harborPass) || p.harborPass < 0) p.harborPass = 0;
    p.stats.fusions = [
      ...new Set([...(Array.isArray(p.stats.fusions) ? p.stats.fusions : []), ...p.recent.map((r) => r.fusion)]),
    ].filter(Boolean);
    // Evolutions found before 0.213 were all the first form.
    if (!Array.isArray(p.stats.forms) || !p.stats.forms.length) p.stats.forms = p.stats.evolutions.map((id) => id + 0);
    // Anyone who already brought the campaign home starts with the second grade open.
    const top = GRADES.length - 1;
    if (!Number.isInteger(p.gradeOpen) || p.gradeOpen < 0 || p.gradeOpen > top) p.gradeOpen = 0;
    if (!Number.isInteger(p.topGrade)) p.topGrade = -1;
    if (p.wins > 0) {
      p.gradeOpen = Math.max(1, p.gradeOpen);
      p.topGrade = Math.max(0, p.topGrade);
    }
    if (!Number.isInteger(p.grade) || p.grade < 0 || p.grade > p.gradeOpen) p.grade = 0;
    for (const o of [p.active, ...p.recent]) if (o) o.operator = OLD_HEROES[o.operator] || o.operator;
    p.hero = OLD_HEROES[p.hero] || p.hero;
    // Orders came with 0.214. A list that does not read as one starts fresh, the medals stay if they can.
    const o = p.orders;
    if (!o || !Array.isArray(o.open) || !Array.isArray(o.done) || !(o.medals >= 0) || !Number.isSafeInteger(o.rounds))
      p.orders = { ...emptyOrders(), medals: Math.max(0, Math.floor(Number(o?.medals)) || 0) };
    for (const key of ['soundLevel', 'musicLevel'])
      if (!(Number.isInteger(p.settings[key]) && p.settings[key] > 0 && p.settings[key] <= 5)) p.settings[key] = 5;
    for (const r of p.recent)
      for (const key of ['kills', 'score', 'credits', 'seconds', 'clauses', 'grade', 'stage']) r[key] = Number(r[key]) || 0;
    assign(p);
    p.daily = readDaily(p.daily);
    p.paint = readPaint(p.paint);
    p.clauses = Array.isArray(p.clauses) ? CLAUSES.map((c) => c.id).filter((id) => p.clauses.includes(id)) : [];
    if (!Number.isInteger(p.topClauses) || p.topClauses < 0) p.topClauses = 0;
    if (!PACKS.some((x) => x.id === p.pack)) p.pack = null;
    const marks = p.stats.marks || {};
    p.stats.marks = Object.fromEntries(Object.keys(GUNS).map((id) => [id, Math.min(GRADES.length, Math.max(0, Math.floor(Number(marks[id])) || 0))]));
    warning = readActive(p, raw, storage);
  } catch {
    p = emptyProfile();
    warning = '저장 기록을 읽지 못했어요. 기존 기록은 덮어쓰지 않아요. 이번 판은 저장되지 않아요.';
    p.storageBlocked = true;
  }
  return { profile: p, warning };
}
export function saveProfile(p, storage) {
  if (p.storageBlocked) return false;
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify(p, (_k, v) => (v === Infinity ? 1e12 : v)),
    );
    return true;
  } catch {
    return false;
  }
}
// Another tab wrote `stored`. A run open here goes on only while it is the same run and no other tab took
// it further or settled it. Everything else in the record is always the newer one.
export const stillMine = (run, stored) =>
  !stored.settled.includes(run.id) && stored.active?.id === run.id && stored.active.t <= run.t;
// `progress` is [have, need] for goals that add up over several sorties.
export function researchOptions(p) {
  const list = CAPTURES.map((x, i) => ({
    id: x.id,
    group: 'capture',
    name: ['광각 포탑', '교차 포대', '공성 박격포'][i] + ' 도안',
    cost: x.researchCredits,
    eligible: p.unlocks.includes(x.id),
    desc: '첫 보급에 이 병기가 나와요',
    requirement: '이 병기를 노획해서 귀환하기',
  }));
  for (const id of ['S', 'D', 'L'])
    list.push({
      id: `start_${id}`,
      group: 'gun',
      gun: id,
      name: `${GUNS[id].name} 허가`,
      cost: 80,
      eligible: p.stats.evolutions.includes(id),
      desc: `${josa(GUNS[id].name, '을/를')} 들고 출격할 수 있어요`,
      requirement: `${GUNS[id].name} L6 진화시키기`,
    });
  list.push(
    {
      id: 'supply_control',
      group: 'supply',
      name: '보급 통제',
      cost: 40,
      eligible: p.stats.relics >= 10,
      desc: '강화 선택을 한 판에 3번까지 다시 뽑아요',
      requirement: '전리품 10개 얻기',
      progress: [p.stats.relics, 10],
    },
    {
      id: 'laser_pool',
      group: 'supply',
      name: '레이저 무장',
      cost: 60,
      eligible: p.stats.railWeakHits >= 20,
      desc: '보급과 강화에 레이저가 나와요',
      requirement: '철도 보스 약점 20번 맞히기',
      progress: [p.stats.railWeakHits, 20],
    },
    // Training is paid for with orders done, so the two lists feed each other.
    ...[
      ['early_tactic', '전술 교본', 40, 3, '첫 전술을 Lv.3에 골라요'],
      ['field_dressing', '야전 치료', 60, 6, '보스를 잡으면 HP를 25 회복해요'],
      ['third_tactic', '세 번째 전술', 90, 10, 'Lv.17에 전술을 하나 더 골라요'],
    ].map(([id, name, cost, need, desc]) => ({
      id,
      group: 'supply',
      name,
      cost,
      eligible: p.orders.medals >= need,
      desc,
      requirement: `지령 ${need}개 완수하기`,
      progress: [p.orders.medals, need],
    })),
  );
  for (const [id, cost, requirement, progress] of [
    ['recycling_belt', 20, '한 판에서 300 G 쓰기'],
    ['speed_boots', 20, '수송차 3번 회수하기', [p.stats.convoys, 3]],
    ['precision_scope', 30, '약점 100번 맞히기', [p.stats.weakHits, 100]],
    ['heavy_weight', 30, '무기 3종 진화시키기', [p.stats.evolutions.length, 3]],
    ['capture_lens', 35, '노획 병기로 정예 30명 잡기', [p.stats.captureElite, 30]],
    ['resonance_transmitter', 40, '연쇄 효과로 보병 2,000명 잡기', [p.stats.procKills, 2000]],
  ]) {
    const r = RELICS.find((r) => r.id === id);
    list.push({
      id,
      group: 'relic',
      name: r.name,
      cost,
      eligible: p.unlocks.includes(id),
      desc: `${r.condition} ${r.effect}`.replace(/^항상 /, ''),
      requirement,
      progress,
    });
  }
  return list;
}
export function buyResearch(p, id) {
  const item = researchOptions(p).find((x) => x.id === id);
  if (p.active || !item?.eligible || p.credits < item.cost || p.research.includes(id)) return false;
  p.credits -= item.cost;
  p.research.push(id);
  if (CAPTURES.some((c) => c.id === id)) p.reserved = id;
  return true;
}
// The pack is paid for when the sortie starts. Too few credits, and the sortie goes without.
export const packed = (p) => {
  const pack = PACKS.find((x) => x.id === p.pack);
  return pack && p.credits >= pack.cost && !idlePack(p, pack.id) ? pack : null;
};
// Under fixed choices a spare blueprint has nothing to do, so it is not sold.
export const idlePack = (p, id) => id === 'reroll' && p.grade === GRADES.length - 1 && p.clauses.includes('fixed');
export function packUp(p, s) {
  const pack = packed(p);
  if (!pack || s.t || s.stage || s.pack) return false;
  p.credits -= pack.cost;
  // One pack for one sortie. The next one is picked again, never charged on its own.
  p.pack = null;
  unpack(s, pack.id);
  return true;
}
export const startGuns = (p, own) => [
  ...new Set([own, 'H', 'F', 'R', ...['S', 'D', 'L'].filter((id) => p.research.includes(`start_${id}`))]),
];
// The next empty place on a gun's row of marks: one this run carried first, the lowest grade first.
export function nextMark(p, run) {
  const row = Object.keys(GUNS)
    .filter((id) => (id !== 'L' || p.research.includes('laser_pool')) && p.stats.marks[id] < GRADES.length)
    .map((id) => ({ id, grade: p.stats.marks[id], used: run?.weapons.some((w) => w.id === id) }))
    .filter((x) => x.grade <= p.gradeOpen);
  return row.sort((a, b) => b.used - a.used || a.grade - b.grade)[0] || null;
}
export function settle(p, s) {
  if (s.status !== 'result' || p.settled.includes(s.id)) return false;
  p.settled.push(s.id);
  p.credits += s.payout;
  s.ordersMet = fulfil(p, s);
  s.day = settleDaily(p, s);
  if (s.won && s.extracted) p.harborPass++;
  if (s.won) {
    p.topGrade = Math.max(p.topGrade, s.grade || 0);
    p.gradeOpen = Math.min(GRADES.length - 1, Math.max(p.gradeOpen, p.topGrade + 1));
  }
  s.newMarks = [];
  if (s.won && s.extracted) {
    for (const w of s.weapons)
      if (w.evolved && (p.stats.marks[w.id] || 0) <= (s.grade || 0)) {
        p.stats.marks[w.id] = (s.grade || 0) + 1;
        s.newMarks.push(w.id);
      }
    p.topClauses = Math.max(p.topClauses, s.clauses?.length || 0);
  }
  p.wins += s.won ? 1 : 0;
  p.best = Math.max(p.best, s.counts.score);
  p.stats.relics += s.counts.relics;
  p.stats.weakHits += s.counts.weakHits;
  p.stats.procKills += s.counts.procKills;
  p.stats.convoys += s.counts.convoys || 0;
  p.stats.captureElite += s.counts.captureElite || 0;
  p.stats.railWeakHits += s.counts.railWeakHits || 0;
  p.stats.forms = [
    ...new Set([...p.stats.forms, ...s.weapons.filter((w) => w.evolved).map((w) => w.id + (w.form || 0))]),
  ];
  p.stats.evolutions = [
    ...new Set([...p.stats.evolutions, ...s.weapons.filter((w) => w.evolved).map((w) => w.id)]),
  ];
  p.stats.weapons = [...new Set([...p.stats.weapons, ...s.usedWeapons])];
  if (s.fusion) p.stats.fusions = [...new Set([...p.stats.fusions, s.fusion])];
  for (const i of s.counts.bosses) {
    const id = ['coast_clear', 'rail_clear', 'harbor_clear'][i];
    if (!p.unlocks.includes(id)) p.unlocks.push(id);
  }
  if (s.extracted) for (const id of s.capturesUsed) if (!p.unlocks.includes(id)) p.unlocks.push(id);
  const relicConditions = {
    recycling_belt: (s.counts.goldSpent || 0) >= 300,
    speed_boots: p.stats.convoys >= 3,
    precision_scope: p.stats.weakHits >= 100,
    heavy_weight: p.stats.evolutions.length >= 3,
    capture_lens: p.stats.captureElite >= 30,
    resonance_transmitter: p.stats.procKills >= 2000,
  };
  // Locked extra relics stay outside the candidate pool until their action qualification is met.
  for (const r of RELICS.filter((x) => x.unlock))
    if (relicConditions[r.id] && !p.research.includes(r.id)) p.unlocks.push(r.id);
  p.unlocks = [...new Set(p.unlocks)];
  p.recent.unshift({
    id: s.id,
    seed: s.seed,
    operator: s.operator,
    grade: s.grade || 0,
    daily: s.daily,
    clauses: s.clauses?.length || 0,
    stage: s.stage,
    kills: s.counts.kills.reduce((a, b) => a + b, 0),
    score: s.counts.score,
    credits: s.payout,
    won: s.won,
    extracted: s.extracted,
    seconds: s.t,
    fusion: s.fusion,
  });
  p.recent = p.recent.slice(0, 12);
  p.active = null;
  return true;
}
