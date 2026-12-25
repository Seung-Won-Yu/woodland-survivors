// Every card the game stops for, and what happens when one is picked.
import { DOCTRINES, GUNS, LINKS, QUALITY, RISKS, TACTIC_AT, TACTICS } from '../data.js';
import { emit, finish, fx, open, pick, random, stream, weapon } from './core.js';
import { buildStage, railPreference } from './world.js';
import { grantRelic, quality, twoRelics } from './relics.js';
import { heal } from './combat.js';

// The first rack anchors one upgrade slot. A third pickup cannot silently replace
// the selected pair. The other slots still roll from the full unlocked pool.
export function coastPlan(s) {
  if (s.stage !== 0 || s.forged || !s.coastPick) return null;
  const lead = s.weapons.find(w => w.id === s.coastPick);
  if (!lead) return null;
  const pair = LINKS.find(([a,b,key]) =>
    (!s.coastLink || key === s.coastLink) && [a,b].includes(lead.id) && s.weapons.some(w => w !== lead && [a,b].includes(w.id)));
  const partner = pair && s.weapons.find(w => w !== lead && pair.slice(0,2).includes(w.id));
  const next = [lead, partner].find(w => w && !w.evolved && !s.excluded.includes(w.id));
  return { lead, partner, next, pair, ready: !!partner && lead.evolved && partner.evolved };
}

// Training moves the first one up to Lv.3 and adds a third.
export const tacticLevels = (s) => [
  s.research?.includes('early_tactic') ? 3 : TACTIC_AT[0],
  TACTIC_AT[1],
  ...(s.research?.includes('third_tactic') ? [17] : []),
];

// A tactic is due once its level is reached. A run saved before 0.214 gets the ones it missed.
function tacticOffers(s) {
  const now = s.level - Math.max(0, s.pendingLevels - 1),
    held = s.tactics || [];
  // The order of the day hands one out before the first level.
  if (s.fixedDrill || held.length - (s.issued || 0) >= tacticLevels(s).filter((at) => now >= at).length) return null;
  // Its own draw, so a tactic never reshuffles the gun cards that follow. A reroll moves it on.
  const r = stream(`${s.seed}:tactic:${held.length}:${s.rerolls}`),
    pool = Object.keys(TACTICS).filter((id) => !held.includes(id));
  return Array.from({ length: 3 }, () => ({ kind: 'tactic', id: pool.splice(Math.floor(random(r) * pool.length), 1)[0] }));
}

export function levelOffers(s) {
  const tactics = tacticOffers(s);
  if (tactics) return tactics;
  const r = stream(`${s.seed}:level:${s.level - s.pendingLevels}:${s.offerSequence++}`),
    available = s.weapons.filter((w) => w.level < 10 && !s.excluded.includes(w.id)),
    guns = Object.keys(GUNS).filter(
      (id) =>
        !s.weapons.some((w) => w.id === id) &&
        !s.excluded.includes(id) &&
        (id !== 'L' || s.research.includes('laser_pool')),
    ),
    doctrines = Object.keys(DOCTRINES).filter(
      (id) =>
        !s.excluded.includes(id) &&
        (s.doctrines[id] || 0) < 5 &&
        ((!s.doctrines[id] && Object.keys(s.doctrines).length < 3) || s.doctrines[id]),
    );
  const offers = [],
    // The level this card belongs to: several can be waiting at once.
    due = s.level - Math.max(0, s.pendingLevels - 1);
  let steered = false;
  const upgrade = (w, extra = 0) => {
    const axes = ['power', 'tempo', 'coverage'],
      a = pick(r, axes),
      b = pick(
        r,
        axes.filter((x) => x !== a),
      );
    const card = { kind: 'rank', id: w.id, axes: [a, b], quality: Math.min(3, Math.max(0, quality(s, r)) + extra) };
    if (w.level === 5) card.form = pick(r, [0, 1]);
    return card;
  };
  if (available.length) {
    const priority =
      coastPlan(s)?.next ||
      (s.stage === 2 && (available.find(w => w.id === railPreference(s)) ||
        available.find(w => s.fusionPair?.includes(w.id)))) ||
      (s.stage === 1 &&
        s.rail &&
        (available.find((w) => w.id === s.rail.route) || available.find((w) => w.id === railPreference(s))));
    steered = !!priority;
    const first = upgrade(priority || pick(r, available));
    // The mark is for a gun one or two cards short of its new shape. Past that, any card is as good.
    if (priority && priority.level >= 3 && priority.level < 5) first.focus = true;
    offers.push(first);
    // The step to L6 puts both forms on the table.
    if (first.form != null) {
      first.form = 0;
      offers.push({ ...first, form: 1 });
    }
  }
  const led = offers.length > 0 && steered;
  // Lv.2 opens the second gun, Lv.8 the third for whoever still carries two.
  if ((due === 2 || (due === 8 && s.weapons.length === 2)) && s.weapons.length < 3 && guns.length)
    offers.push({ kind: 'weapon', id: pick(r, guns) });
  if (due === 2 && doctrines.length) offers.push({ kind: 'doctrine', id: pick(r, doctrines) });
  for (let attempts = 0; offers.length < 3 && attempts < 30; attempts++) {
    const n = random(r);
    let offer;
    // Leaving the main gun behind is slower, so the other card pays more on the spot.
    if (n < 0.5 && available.length) offer = upgrade(pick(r, available), led ? 1 : 0);
    else if (n < 0.7 && s.weapons.length < 3 && guns.length) offer = { kind: 'weapon', id: pick(r, guns) };
    else if (doctrines.length) offer = { kind: 'doctrine', id: pick(r, doctrines) };
    if (offer && !offers.some((x) => x.id === offer.id)) offers.push(offer);
  }
  if (offers.length < 3) offers.push({ kind: 'heal', id: 'heal' });
  return offers;
}

// Every card stops the fight. After the opening levels the stops keep a distance, and a new shape of
// a gun gets a stretch of play to itself: levels earned meanwhile wait and are dealt together.
const STOP = { from: 4, gap: 7, evolved: 9 };

export function openLevel(s) {
  if (s.pendingLevels > 0 && s.status === 'playing') open(s, 'level', levelOffers(s));
}

export function forgeOffers(s) {
  const evolved = s.weapons.filter((w) => w.evolved),
    offers = [];
  for (const [a, b, id] of LINKS)
    if (evolved.some((w) => w.id === a) && evolved.some((w) => w.id === b))
      offers.push({ kind: 'fusion', id, pair: [a, b] });
  if (s.coastLink) offers.sort((a,b) => Number(b.id === s.coastLink) - Number(a.id === s.coastLink));
  const pending = coastPlan(s)?.next;
  if (pending && !s.coastTuned && s.forgeToken)
    for (const form of pending.level === 5 ? [0, 1] : [0]) offers.push({ kind: 'tune', id: pending.id, form });
  for (const w of evolved) offers.push({ kind: 'overcharge', id: w.id });
  offers.push({ kind: 'emergency', id: 'emergency' });
  return offers;
}

export function takeRisk(s, id) {
  s.risks.push(id);
  if (id !== 'pressure') return;
  s.player.maxHp *= 0.85;
  s.player.hp = Math.min(s.player.hp, s.player.maxHp);
}

function evolve(s, w, form = 0) {
  w.evolved = true;
  w.form = form;
  w.cooldown = 0;
  emit(s, 'evolve', { id: w.id, form });
  fx(s, 'evolve', s.player.x, s.player.y, { life: 0.8, maxLife: 0.8 });
  if (['F', 'R'].includes(w.id) && s.phase === 'field' && !s.surge)
    s.surge = { start: s.t, wave: 0 };
}

export function equipCapture(s, id) {
  s.capture = { id, cooldown: 0, equippedAt: s.t };
  if (!s.capturesUsed.includes(id)) s.capturesUsed.push(id);
  emit(s, 'capture', { id });
}

export function choose(s, index) {
  if (s.status !== 'choice') return false;
  const c = s.offers[index];
  if (!c) return false;
  const overlay = s.overlay;
  if (c.price && s.gold < c.price) return false;
  if (c.price) {
    s.gold -= c.price;
    s.counts.goldSpent = (s.counts.goldSpent || 0) + c.price;
  }
  if (c.kind === 'rank') {
    const w = s.weapons.find((w) => w.id === c.id);
    if (!w || w.level >= 10) return false;
    w.level++;
    for (const axis of c.axes) w[axis] += QUALITY[c.quality].points;
    if (w.level === 6) evolve(s, w, c.form);
  }
  if (c.kind === 'weapon') {
    if (s.weapons.length >= 3 || s.weapons.some((w) => w.id === c.id)) return false;
    s.weapons.push(weapon(c.id));
    if (s.stage === 0 && overlay.type === 'supply' && !s.coastLink) {
      // The pass already committed a lead. The free rack chooses its partner.
      s.coastPick = s.kit || c.id;
      s.coastLink = coastPlan(s)?.pair?.[2];
    }
    if (!s.usedWeapons.includes(c.id)) s.usedWeapons.push(c.id);
    emit(s, 'weapon', { id: c.id });
  }
  if (c.kind === 'tactic') {
    s.tactics = [...(s.tactics || []), c.id];
    emit(s, 'tactic', { id: c.id });
  }
  if (c.kind === 'doctrine') {
    s.doctrines[c.id] = (s.doctrines[c.id] || 0) + 1;
    if (c.id === 'armor') {
      s.player.maxHp += 4;
      s.player.hp += 4;
    }
    emit(s, 'choose');
  }
  if (c.kind === 'heal') {
    s.player.maxHp += 4;
    heal(s, 12);
    if (
      s.weapons.every((w) => w.level >= 10) &&
      Object.values(s.doctrines).length === 3 &&
      Object.values(s.doctrines).every((v) => v === 5)
    )
      s.overgrowth++;
  }
  if (c.kind === 'relic') {
    if (overlay.type === 'dock') {
      if (c.alarm) s.threat = Math.min(6, s.threat + 1);
      else heal(s, 32);
    }
    grantRelic(s, c.id);
  }
  if (c.kind === 'risk') {
    takeRisk(s, c.id);
    emit(s, 'notice', { text: RISKS.find(r => r.id === c.id).name + ' · 위험 거래 적용' });
  }
  if (c.kind === 'tune') {
    const w = coastPlan(s)?.next;
    if (!s.forgeToken || s.coastTuned || overlay.type !== 'forge' || !w || w.id !== c.id) return false;
    s.coastTuned = true;
    w.power++;
    w.tempo++;
    if (++w.level === 6) evolve(s, w, c.form);
    // Keep the voucher and immediately surface the newly available combinations.
    open(s, 'forge', forgeOffers(s));
    return true;
  }
  if (c.kind === 'fusion') {
    s.fusion = c.id;
    s.fusionPair = c.pair;
    s.forged = true;
    s.forgeToken = false;
    if (s.stage === 0 && s.gate) s.surge = { start: s.t, wave: 0, fusion: true };
    emit(s, 'forge-union');
  }
  if (c.kind === 'overcharge') {
    s.weapons.find((w) => w.id === c.id).overcharged = true;
    s.forged = true;
    s.forgeToken = false;
    emit(s, 'forge-evolve');
  }
  if (c.kind === 'emergency') {
    s.forged = true;
    s.forgeToken = false;
    heal(s, s.player.maxHp * 0.3);
    open(s, 'emergency', twoRelics(s, 'emergency', 1));
    return true;
  }
  if (overlay.type === 'wreck' && (!s.wreck || s.wreck.used || s.captureTask)) return false;
  if (c.kind === 'salvage') {
    s.wreck.used = true;
    heal(s, s.player.maxHp * 0.3);
    const w = s.weapons[0];
    if (w.level < 10) {
      w.level++;
      w.power++;
      w.tempo++;
      if (w.level === 6) evolve(s, w);
    } else s.gold += 40;
    emit(s, 'choose');
  }
  if (c.kind === 'capture') {
    if (s.threat >= 6) return false;
    s.captureTask = { id: c.id, x: s.wreck.x, y: s.wreck.y, progress: 0, left: 20 };
    s.surge = null;
    s.threat++;
  }
  if (c.kind === 'capture-supply') {
    equipCapture(s, c.id);
  }
  if (overlay.type === 'supply' && s.stage === 0) s.reservationUsed = true;
  if (c.kind === 'advance') {
    s.stage++;
    buildStage(s);
    heal(s, s.player.maxHp * 0.15);
    emit(s, 'stage');
  }
  if (c.kind === 'extract') {
    finish(s, true);
    return true;
  }
  if (overlay.site && c.kind !== 'decline') s.sites.find((o) => o.id === overlay.site).used = true;
  // A tactic comes on top of the level's own card, so taking one never delays a gun.
  if (overlay.type === 'level' && c.kind !== 'tactic') s.pendingLevels = Math.max(0, s.pendingLevels - 1);
  s.status = 'playing';
  s.overlay = null;
  s.offers = [];
  // Cards that were dealt together are read together. A gun that just changed is played first.
  if (s.pendingLevels && c.form == null) openLevel(s);
  else if (overlay.type === 'level' && s.level >= STOP.from) s.nextStop = s.t + (c.form == null ? STOP.gap : STOP.evolved);
  return true;
}

export function reroll(s) {
  if (s.overlay?.type !== 'level' || !s.rerolls) return false;
  s.rerolls--;
  s.offers = levelOffers(s);
  return true;
}

export function banish(s, index) {
  if (s.overlay?.type !== 'level' || !s.banishes) return false;
  const c = s.offers[index];
  if (!c || (c.kind !== 'weapon' && c.kind !== 'doctrine') || s.doctrines[c.id]) return false;
  s.banishes--;
  s.excluded.push(c.id);
  s.offers = levelOffers(s);
  return true;
}
