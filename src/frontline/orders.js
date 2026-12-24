// Standing orders: three goals at a time, each finished inside one sortie. They pay credits and a
// medal, and the next one takes the empty place. This file reads a run and never changes it.
import { hash } from './model.js';

const boss = (stage) => (s) => (s.counts.bosses.includes(stage) ? 1 : 0);
const evolved = (id) => (s) => (s.weapons.some((w) => w.id === id && w.evolved) ? 1 : 0);
const under = (sky) => (s) => (s.counts.skies?.includes(sky) ? 1 : 0);
const won = (s) => s.won && s.extracted;

export const ORDERS = [
  // The first three teach the loop, so they always come up first and in this order.
  { id: 'evolve', text: '무기 하나를 L6로 진화시키기', need: 1, pay: 10, have: (s) => s.weapons.filter((w) => w.evolved).length },
  { id: 'line', text: '방어선 뚫기', need: 1, pay: 10, have: (s) => s.counts.lines || 0 },
  { id: 'coast', text: '강습 장갑차 잡기', need: 1, pay: 15, have: boss(0) },
  { id: 'ko', text: '한 판에 700명 쓰러뜨리기', need: 700, pay: 15, have: (s) => s.counts.kills.reduce((a, b) => a + b, 0) },
  { id: 'streak', text: '80명 연속으로 쓰러뜨리기', need: 80, pay: 15, have: (s) => s.counts.streak || 0 },
  { id: 'slips', text: '표시된 공격을 회피로 5번 흘리기', need: 5, pay: 20, have: (s) => s.counts.slips || 0 },
  { id: 'lines', text: '세 전선의 방어선 모두 뚫기', need: 3, pay: 25, have: (s) => s.counts.lines || 0 },
  { id: 'shotgun', text: '산탄총 진화시키기', need: 1, pay: 15, have: evolved('S') },
  { id: 'drone', text: '드론 진화시키기', need: 1, pay: 15, have: evolved('D') },
  { id: 'pair', text: '무기 두 개를 진화시키기', need: 2, pay: 15, have: (s) => s.weapons.filter((w) => w.evolved).length },
  { id: 'second', text: '두 번째 형태로 두 무기 진화시키기', need: 2, pay: 20, have: (s) => s.weapons.filter((w) => w.evolved && w.form === 1).length },
  { id: 'fusion', text: '무기 두 개 합체하기', need: 1, pay: 15, have: (s) => (s.fusion ? 1 : 0) },
  { id: 'shells', text: '적 박격포탄으로 적 12명 잡기', need: 12, pay: 20, have: (s) => s.counts.shellKills || 0 },
  { id: 'dazed', text: '돌진이 빗나간 방패병 6명 잡기', need: 6, pay: 20, have: (s) => s.counts.dazedKills || 0 },
  { id: 'capture', text: '보스 병기를 달고 귀환하기', need: 1, pay: 20, have: (s) => (s.extracted && s.capture ? 1 : 0) },
  { id: 'night', text: '밤인 전선에서 보스 잡기', need: 1, pay: 20, have: under('night') },
  { id: 'rain', text: '비 오는 전선에서 보스 잡기', need: 1, pay: 20, have: under('rain') },
  { id: 'storm', text: '바람이 거센 전선에서 보스 잡기', need: 1, pay: 20, have: under('storm') },
  { id: 'loot', text: '전리품 9개 모으기', need: 9, pay: 15, have: (s) => s.counts.relics },
  { id: 'elites', text: '정예 8명 잡기', need: 8, pay: 15, have: (s) => s.counts.elites.reduce((a, b) => a + b, 0) },
  { id: 'rail', text: '교차 포격 열차 잡기', need: 1, pay: 20, have: boss(1) },
  { id: 'harbor', text: '항구 지휘 병기 잡고 귀환하기', need: 1, pay: 30, have: (s) => (won(s) ? 1 : 0) },
  { id: 'steady', text: 'HP 60 넘게 남기고 작전 완수하기', need: 1, pay: 30, have: (s) => (won(s) && s.player.hp > 60 ? 1 : 0) },
  { id: 'hard', text: '강화 등급 이상에서 작전 완수하기', need: 1, pay: 40, have: (s) => (won(s) && s.grade > 0 ? 1 : 0), open: (p) => p.gradeOpen > 0 },
];
const FIRST = 3;
const find = (id) => ORDERS.find((o) => o.id === id);

// Fills the three places. A finished set starts over in a new order, so there is always a next one.
export function assign(profile) {
  const o = profile.orders;
  o.open = [...new Set(o.open)].filter(find).slice(0, FIRST);
  while (o.open.length < FIRST) {
    const free = ORDERS.filter((x) => !o.open.includes(x.id) && !o.done.includes(x.id) && (!x.open || x.open(profile)));
    if (!free.length) {
      if (!o.done.length) break;
      o.done = [];
      o.rounds++;
      continue;
    }
    const lead = !o.rounds && free.find((x) => ORDERS.indexOf(x) < FIRST);
    const seat = (x) => hash(`${o.rounds}:${x.id}`);
    o.open.push((lead || free.sort((a, b) => seat(a) - seat(b))[0]).id);
  }
}
export const emptyOrders = () => ({ open: [], done: [], medals: 0, rounds: 0 });
export function orderList(profile, run) {
  return profile.orders.open.map((id) => {
    const o = find(id),
      have = run ? Math.min(o.need, o.have(run)) : 0;
    return { ...o, now: have, met: have >= o.need };
  });
}
// Settling a finished run. Returns what was met, for the debrief.
export function fulfil(profile, run) {
  const met = orderList(profile, run).filter((o) => o.met);
  for (const o of met) {
    profile.credits += o.pay;
    profile.orders.medals++;
    profile.orders.done.push(o.id);
  }
  profile.orders.open = profile.orders.open.filter((id) => !met.some((o) => o.id === id));
  assign(profile);
  return met.map(({ id, text, pay }) => ({ id, text, pay }));
}
