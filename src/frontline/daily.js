// The order of the day. The date alone decides the run, so everyone who opens the game today gets
// the same operator, gun, weather and crowd without a server. Nothing here draws or saves.
import { GRADES, GUNS, HEROES, RISKS, SKIES, STAGES, TACTICS } from './data.js';
import { createRun, hash, random, weapon } from './model.js';

export const dayKey = (now = new Date()) =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const isDay = (key) => /^\d{4}-\d\d-\d\d$/.test(key);
// Noon, so a clock change never moves the date.
const noon = (key) => new Date(`${key}T12:00:00`);
export const dayLabel = (key) => `${noon(key).getMonth() + 1}월 ${noon(key).getDate()}일`;
export const weekday = (key) => '일월화수목금토'[noon(key).getDay()];
const shift = (key, days) => {
  const d = noon(key);
  d.setDate(d.getDate() + days);
  return dayKey(d);
};
// Monday to Sunday around `key`.
export const weekOf = (key) => Array.from({ length: 7 }, (_, i) => shift(key, i - ((noon(key).getDay() + 6) % 7)));

const STARTERS = ['H', 'F', 'R', 'S', 'D'];
// Dealt from a shuffled deck, one card a day, so nothing comes back before the rest had a turn.
const dayNumber = (key) => Math.round(Date.UTC(...key.split('-').map((n, i) => (i === 1 ? n - 1 : +n))) / 864e5);
function dealt(name, cards, key) {
  const n = dayNumber(key),
    deck = [...cards],
    r = { rng: hash(`rift-day:${name}:${Math.floor(n / cards.length)}`) };
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random(r) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck[n % cards.length];
}
export function dailyPlan(key) {
  const r = { rng: hash(`rift-day:${key}`) },
    kinds = Object.keys(SKIES);
  random(r);
  const hero = dealt('hero', Object.keys(HEROES), key),
    gun = dealt('gun', STARTERS, key),
    own = HEROES[hero].gun;
  return {
    key,
    seed: hash(`rift-day-seed:${key}`),
    hero,
    // The gun of the day next to the operator's own. When they are the same one, the rifle joins in.
    guns: own === gun ? [own, own === 'H' ? 'S' : 'H'] : [own, gun],
    tactic: dealt('tactic', Object.keys(TACTICS), key),
    risk: dealt('risk', RISKS.map((x) => x.id), key),
    skies: STAGES.map(() => (random(r) < 0.55 ? kinds.splice(Math.floor(random(r) * kinds.length), 1)[0] : null)),
    // Weekends are a step harder.
    grade: '토일'.includes(weekday(key)) ? 2 : 1,
  };
}
// Everyone starts level: research and reserved gear stay home, on this run only.
export function dailyRun(plan, profile) {
  // The bargain is struck before the coast is laid out, so the coast never offers it a second time.
  const s = createRun(plan.seed, plan.hero, { sequence: profile.sequence, wins: 1, risks: [plan.risk] }, plan.grade);
  s.daily = plan.key;
  s.skies = [...plan.skies];
  s.weapons = plan.guns.map(weapon);
  s.usedWeapons = [...plan.guns];
  s.tactics = [plan.tactic];
  s.issued = 1;
  return s;
}

// Fast and unhurt beats staying out to farm: every second under eight minutes is worth more than the crowd in it.
function dailyScore(run) {
  const home = run.won && run.extracted;
  return run.counts.score + (home ? 500 + Math.max(0, Math.round(480 - run.t)) * 8 + Math.round(run.player.hp) * 5 : 0);
}
// One stripe for each front taken.
export const stripes = (run) => run.counts.bosses.length;

export const emptyDaily = () => ({ days: {} });
export function readDaily(value) {
  const days = value?.days;
  if (!days || typeof days !== 'object' || Array.isArray(days)) return emptyDaily();
  const good = Object.entries(days).filter(
    ([key, d]) => isDay(key) && d && [d.score, d.tries, d.stripes, d.kills, d.seconds].every((n) => Number.isSafeInteger(n) && n >= 0),
  );
  return { days: Object.fromEntries(good.sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 60)) };
}
// The first try of a day pays, whatever came of it. Later tries can only better the score.
export const DAILY_PAY = [10, 15, 20, 30];
export function settleDaily(profile, run) {
  if (!run.daily) return null;
  const book = (profile.daily = readDaily(profile.daily)),
    before = book.days[run.daily],
    score = dailyScore(run),
    won = stripes(run),
    paid = Math.max(0, DAILY_PAY[won] - (before ? DAILY_PAY[before.stripes] : 0)),
    better = !before || score > before.score;
  book.days[run.daily] = {
    score: Math.max(score, before?.score || 0),
    stripes: Math.max(won, before?.stripes || 0),
    seconds: better ? Math.round(run.t) : before.seconds,
    kills: better ? run.counts.kills.reduce((a, b) => a + b, 0) : before.kills,
    home: !!(before?.home || (run.won && run.extracted)),
    tries: (before?.tries || 0) + 1,
  };
  profile.credits += paid;
  return { score, paid, better: !!before && better, previous: before?.score || 0, tries: book.days[run.daily].tries };
}
export function shareText(key, day, url) {
  const plan = dailyPlan(key),
    fronts = STAGES.map((name, i) => `${name.split(' ')[0]} ${i < day.stripes ? '■' : '□'}`).join('  ');
  return [
    `RIFT 오늘의 작전 · ${dayLabel(key)}`,
    `${HEROES[plan.hero].name} · ${plan.guns.map((id) => GUNS[id].name).join('과 ')} · ${GRADES[plan.grade].name}`,
    fronts,
    `${day.score.toLocaleString('ko-KR')}점 · ${day.kills.toLocaleString('ko-KR')} KO · ${Math.floor(day.seconds / 60)}:${String(day.seconds % 60).padStart(2, '0')}`,
    url,
  ].join('\n');
}
