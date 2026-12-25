// The page: saved state, input, the frame loop and which screen is up. Markup lives in
// screens.js, cards.js and hud.js; the rules live in model.js.
import { recovered } from './capture-art.js';
import { BOSSES, BOSS_TURNS, STAGES, STAGE_TIPS, RELICS, GUNS, FORMS, HEROES, GRADES, SKIES, TACTICS, enlisted, skyName } from './data.js';
import {
  redeemHarborPass,
  createRun,
  step,
  choose,
  reroll,
  banish,
  action,
  startResidual,
  finish,
  sky,
} from './model.js';
import { STORAGE_KEY, readProfile, saveProfile, settle, stillMine, buyResearch, packUp, researchOptions, startGuns } from './profile.js';
import { painted, wear } from './paint.js';
import { orderList } from './orders.js';
import { dailyPlan, dailyRun, dayKey, shareText } from './daily.js';
import { createRenderer } from './render.js';
import { artUrl, loadArt } from './art.js';
import { relicImpact } from './presentation.js';
import { icon } from './icons.js';
import { bindTouchControls } from '../game/touch-controls.js';
import { createAudio } from '../game/audio.js';
import { createMusic } from './music.js';
import { CUES } from './cues.js';
import { createFeel, markPassed } from './feel.js';
import { createStreak } from './streak.js';
import { createPace } from './pace.js';
import { createHud } from './hud.js';
import { choiceScreen, fusionLine, fusionName, rarity } from './cards.js';
import * as screens from './screens.js';
import { esc } from './text.js';

const $ = (id) => document.getElementById(id),
  ui = $('ui'),
  danger = $('danger'),
  keys = new Set(),
  audio = createAudio({ fieldMix: true, cues: CUES }),
  music = createMusic(audio),
  feel = createFeel(),
  streak = createStreak(),
  pace = createPace(),
  hud = createHud(),
  calm = matchMedia('(prefers-reduced-motion: reduce)'),
  coarse = matchMedia('(pointer: coarse)');
const device = {
  haptics: coarse.matches && 'vibrate' in navigator,
  get touch() {
    return coarse.matches;
  },
};
// Model events that borrow a sound from the shared set, then every cue in order of importance.
const CUE = {
  stage: 'front-entry',
  weapon: 'choose',
  relic: 'relic-proc',
  part: 'relic-proc',
  suppression: 'turret-sweep',
  'mark-hit': 'xp',
  capture: 'forge-union',
  tactic: 'evolve',
  'boss-turn': 'rampage',
  'line-charge': 'horde',
  'line-broken': 'crowd-break',
  slip: 'guard-block',
};
const LOUDEST = [
  'boss-defeated', 'hurt', 'boss-warning', 'warning', 'boss-arrival', 'forge-union', 'evolve', 'burst', 'elite-break',
  'guard-block', 'horde', 'front-entry', 'rampage', 'forge-evolve', 'level', 'heal', 'choose', 'salvo-ready', 'relic-proc', 'magnet', 'whoosh',
  'crowd-break', 'turret-impact', 'turret-sweep', 'inferno-spread', 'turret-volley', 'inferno-jet',
  'rifle-hit', 'xp', 'kill',
];
const POP = { duration: 380, easing: 'cubic-bezier(.2,1.4,.4,1)' };
const BUZZ = { hurt: 35, slip: 12, burst: 30, evolve: 30, 'line-broken': 60, 'boss-defeated': [50, 40, 110] };

let storage;
try {
  storage = localStorage;
} catch {
  storage = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
}
const loaded = readProfile(storage);
let profile = loaded.profile,
  run = null,
  hero = HEROES[profile.active?.operator] ? profile.active.operator : HEROES[profile.hero] ? profile.hero : 'hajin',
  view = 'lobby',
  art = null,
  renderer = null,
  artPromise = null,
  touch = { x: 0, y: 0 },
  controls,
  menuStamp = '',
  loadBusy = false,
  choiceBanish = false,
  pointerButton = null,
  saveAt = 0,
  toastUntil = 0,
  bannerUntil = 0,
  shownAt = 0,
  curtain = 0,
  report = null,
  waiting = [],
  unsaved = false,
  starter = null,
  ordersMet = new Set(),
  lastDraw = null;

const onDisk = () => {
  try {
    return storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};
// What this tab last read or wrote. Any other text in the store came from another tab.
let seen = onDisk();
function keep() {
  const kept = saveProfile(profile, storage);
  if (kept) seen = onDisk();
  return kept;
}
// Called before anything here is spent, settled or saved. True when the screen moved on and the act is off.
function catchUp() {
  const text = onDisk();
  if (!text || text === seen || profile.storageBlocked) return false;
  // The books of this run are closed and saved. Its last picture has nothing left to write.
  if (report) return true;
  const stored = readProfile(storage).profile;
  if (stored.storageBlocked) return false;
  seen = text;
  profile = stored;
  applyVolume();
  music.enable(profile.settings.music);
  if (view === 'play' && run) {
    if (stillMine(run, stored)) {
      profile.active = run;
      return false;
    }
    waiting = [];
    bannerUntil = toastUntil = 0;
    $('stage-banner').textContent = '';
    danger.style.opacity = 0;
    home();
    notify('다른 탭에서 이 판을 이어 갔어요');
    return true;
  }
  run = null;
  // An open menu shows the new numbers in place.
  if (view !== 'lobby' && view !== 'result' && ACTIONS[view]) ACTIONS[view]();
  else home();
  return true;
}
function save() {
  if (catchUp()) return;
  if (run && run.status !== 'result') profile.active = run;
  if (keep()) unsaved = false;
  else if (!unsaved) {
    // Said once. The run saves every few seconds, and the line would never leave the screen.
    unsaved = true;
    notify('이 기기에 저장할 수 없어요. 창을 닫으면 기록이 사라져요');
  }
}
// One line of news at a time. While a banner is up the line waits, so neither covers the other.
function say(html, { ms = 3500, patient = false, sound = '' } = {}) {
  const now = performance.now();
  if (view === 'play' && (now < bannerUntil || (patient && now < toastUntil))) return void waiting.push({ html, ms, sound });
  $('toast').innerHTML = html;
  toastUntil = now + ms;
  if (sound && profile.settings.sound) audio.play(sound);
}
function nextNews(now) {
  if (!waiting.length || now < bannerUntil || now < toastUntil) return;
  // Only the newest few are still worth reading after a long banner.
  waiting.splice(0, waiting.length - 3);
  const { html, ...how } = waiting.shift();
  say(html, how);
}
const notify = (text) => say(esc(text));
// Orders pay at the debrief. Meeting one is still news the moment it happens.
function checkOrders(quiet) {
  for (const o of orderList(profile, run))
    if (o.met && !ordersMet.has(o.id)) {
      ordersMet.add(o.id);
      if (quiet) continue;
      say(
        `<span class="order-toast">${icon('order', 24)}<span><small>지령 완수</small><b>${o.text}</b></span><b class="pay">+${o.pay}\u00a0C</b></span>`,
        { ms: 3000, patient: true, sound: 'level' },
      );
    }
}
function banner(over, title, line, until, low = false) {
  // A line that was already up steps aside and gets the rest of its time afterwards.
  if (toastUntil > performance.now()) toastUntil = Math.max(toastUntil, until + 2000);
  $('stage-banner').className = low ? 'low' : '';
  $('stage-banner').innerHTML = `${over ? `<small>${over}</small>` : ''}<b class="shout">${title}</b>${line ? `<span>${line}</span>` : ''}`;
  bannerUntil = until;
}
function buzz(pattern) {
  if (device.haptics && profile.settings.haptics) navigator.vibrate(pattern);
}
function resetInput() {
  keys.clear();
  touch = { x: 0, y: 0 };
  controls?.reset();
}
function panel(html, focus) {
  pointerButton = null;
  ui.innerHTML = html;
  ui.scrollTop = 0;
  resetInput();
  ui.hidden = false;
  requestAnimationFrame(() => {
    const first = (focus && ui.querySelector(focus)) || ui.querySelector('h1,h2') || ui.querySelector('button');
    if (!first) return;
    if (first.tagName.startsWith('H')) first.tabIndex = -1;
    first.focus({ preventScroll: true });
  });
}
// Swapping one control inside the same screen keeps the reader's place and the keyboard's.
function refresh(html, selector) {
  const top = ui.querySelector('.body')?.scrollTop || 0;
  ui.innerHTML = html;
  const body = ui.querySelector('.body');
  if (body) body.scrollTop = top;
  const next = ui.querySelector(selector) || ui.querySelector('h1');
  if (next.tagName === 'H1') next.tabIndex = -1;
  next.focus({ preventScroll: true });
}
function detail(name, html) {
  view = name;
  document.body.dataset.scene = 'detail';
  panel(html);
}
function home() {
  const from = view;
  view = 'lobby';
  run = null;
  menuStamp = '';
  dress(profile.paint.worn);
  document.body.dataset.scene = 'lobby';
  $('hud').hidden = true;
  $('controls').hidden = true;
  music.follow(null);
  music.muffle(false);
  // Closing a menu hands focus back to the button that opened it.
  panel(screens.lobby(profile, hero), `[data-action=${from}]`);
}
// The operators in their coats: the menus read the sheet from CSS, the field from the loaded art.
let sheet = null,
  dressed = '';
async function dress(worn) {
  const key = JSON.stringify(Object.entries(worn).filter(([, id]) => id).sort());
  if (key === dressed) return;
  dressed = key;
  if (key === '[]') return hang('');
  sheet ??= Object.assign(new Image(), { src: artUrl('operators-v214') });
  await sheet.decode();
  const blob = await new Promise((done) => painted(sheet, worn).toBlob(done)),
    url = URL.createObjectURL(blob),
    ready = Object.assign(new Image(), { src: url });
  await ready.decode();
  // Someone may have tried on another coat while this one was drying.
  if (key === dressed) hang(url);
  else URL.revokeObjectURL(url);
}
// One painted sheet at a time: the one that comes off the hook is let go.
let hung = '';
function hang(url) {
  const style = document.documentElement.style;
  if (url) style.setProperty('--operators', `url(${url})`);
  else style.removeProperty('--operators');
  if (hung) URL.revokeObjectURL(hung);
  hung = url;
}
let artShare = 0;
function prepareArt() {
  if (!artPromise)
    artPromise = loadArt((share) => {
      artShare = share;
      $('load')?.style.setProperty('--at', share);
    })
      .then((a) => {
        art = a;
        art.plain = a.operators;
        renderer = createRenderer($('world'), art);
        return a;
      })
      .catch((error) => {
        artPromise = null;
        throw error;
      });
  return artPromise;
}
// `day` is the plan of the day, or nothing for a sortie of your own.
async function launch(continuing = false, kit = null, day = null) {
  if (loadBusy) return;
  loadBusy = true;
  // The machines arrive behind the first field. A run that is already past it waits for them a moment.
  const late = continuing && (profile.active?.stage || profile.active?.phase !== 'field') && !art?.whole;
  // Usually the field is already here. Only a slow connection sees this.
  if (!art || late)
    panel('<section class="sheet loading"><h1>출격 준비</h1><p>대원과 전장을 불러오고 있어요</p><i id="load"></i></section>');
  $('load')?.style.setProperty('--at', artShare);
  try {
    await prepareArt();
    if (late) await Promise.race([art.fill(), new Promise((done) => setTimeout(done, 4000))]);
    if (catchUp()) return;
    if (continuing && !profile.active) return home();
    art.operators = { ...art.plain, image: painted(art.plain.image, profile.paint.worn) };
    if (continuing) {
      run = profile.active;
      run.events = [];
      if (run.status === 'playing' || run.status === 'paused') run.status = 'paused';
    } else {
      profile.sequence++;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      run = day ? dailyRun(day, profile) : createRun(seed, hero, profile, profile.grade);
      if (!day) run.reserved = profile.reserved;
      if (!day && !redeemHarborPass(profile, run, kit) && startGuns(profile, HEROES[run.operator].gun).includes(starter) && profile.stats.weapons.length >= 2) {
        run.weapons = [{ ...run.weapons[0], id: starter }];
        run.usedWeapons = [starter];
      }
      // Packed last, so what is in it fits the gun that goes out.
      if (!day) packUp(profile, run);
      profile.active = run;
    }
    if (!run.daily) hero = run.operator;
    view = 'play';
    document.body.dataset.scene = 'field';
    $('hud').hidden = false;
    $('controls').hidden = false;
    ui.hidden = true;
    menuStamp = '';
    choiceBanish = false;
    resetInput();
    feel.reset();
    streak.reset();
    hud.reset();
    koSeen = run.counts.kills.reduce((a, b) => a + b, 0);
    chargeSeen = run.charge;
    report = null;
    waiting = [];
    ordersMet = new Set();
    checkOrders(true);
    save();
    if (profile.settings.sound) audio.unlock();
    sync();
  } catch (error) {
    panel(
      screens.confirm(
        '전장을 불러오지 못했어요',
        '연결을 확인하고 다시 시도해 주세요. 기록은 그대로 있어요.',
        'home',
        '로비로',
      ),
    );
    console.error(error);
  } finally {
    loadBusy = false;
  }
}
// The phone's own share sheet where there is one, the clipboard everywhere else.
async function share(key) {
  const text = shareText(key, profile.daily.days[key], location.href.split(/[?#]/)[0]);
  try {
    if (device.touch && navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      notify('결과를 복사했어요. 붙여 넣어 공유하세요');
    }
  } catch (error) {
    if (error.name !== 'AbortError') notify('이 브라우저에서는 공유할 수 없어요');
  }
}
function showPause() {
  panel(screens.pause(run, profile, device));
}
// The books close the moment a run ends. Only the screen waits, so a tab closed in between loses nothing.
const HOLD = { lost: 1100, won: 1500, left: 0 };
function closeRun() {
  if (report || !run || catchUp()) return;
  const before = new Set(researchOptions(profile).filter((x) => x.eligible).map((x) => x.id)),
    record = profile.best,
    gradeOpen = profile.gradeOpen,
    medals = profile.orders.medals;
  settle(profile, run);
  const opened = profile.gradeOpen > gradeOpen ? profile.gradeOpen : 0;
  // The door that just opened is the one the next sortie goes through, unless another is picked.
  if (opened && !run.daily) profile.grade = opened;
  keep();
  report = {
    hero,
    starter,
    record,
    fresh: researchOptions(profile).find((x) => x.eligible && !before.has(x.id)),
    opened,
    joined: Object.keys(HEROES).find((id) => !enlisted(id, medals) && enlisted(id, profile.orders.medals)),
  };
  const end = run.won && run.extracted ? 'won' : run.player.hp <= 0 ? 'lost' : 'left';
  curtain = performance.now() + HOLD[end];
  if (end === 'left') return;
  hud.sync(run);
  document.body.dataset.end = end;
  $('controls').hidden = true;
  resetInput();
  waiting = [];
  if (end === 'won') banner(STAGES[run.stage], '작전 완수', '', curtain);
  if (profile.settings.sound) audio.play(end);
}
function showResult() {
  closeRun();
  if (!report) return;
  const shot = cutLastShot(),
    facts = report;
  report = null;
  delete document.body.dataset.end;
  toastUntil = 0;
  waiting = [];
  $('toast').textContent = '';
  view = 'result';
  document.body.dataset.scene = 'report';
  $('controls').hidden = true;
  $('hud').hidden = true;
  music.follow(null);
  music.muffle(false);
  panel(screens.report(run, profile, facts));
  if (!profile.settings.reduced && !calm.matches) countUp(ui.querySelectorAll('[data-count]'));
  const frame = $('last-shot');
  if (!shot || !frame) return;
  frame.width = shot.width;
  frame.height = shot.height;
  frame.getContext('2d').drawImage(shot, 0, 0);
}
// Numbers of the debrief run up one after another. The page already holds the final text.
function countUp(cells) {
  const began = performance.now() + 180,
    list = [...cells].map((cell, i) => ({ cell, text: cell.textContent, to: Number(cell.dataset.count), from: began + i * 130 }));
  const tick = (now) => {
    let busy = false;
    for (const x of list) {
      const k = Math.min(1, Math.max(0, (now - x.from) / 480));
      x.cell.textContent = k === 1 ? x.text : x.text.replace(/[\d,]+/, Math.round(x.to * (1 - (1 - k) ** 3)).toLocaleString());
      busy ||= k < 1;
    }
    if (busy && view === 'result') requestAnimationFrame(tick);
  };
  tick(performance.now());
}
// The strip of the field around the player, pixel for pixel, taken before the scene changes.
function cutLastShot() {
  const world = $('world'),
    dpr = world.width / innerWidth || 1;
  if (!lastDraw || !world.width) return null;
  const { camera, scale } = lastDraw,
    out = document.createElement('canvas');
  out.width = Math.min(world.width, Math.round(600 * dpr));
  out.height = Math.min(world.height, Math.round(200 * dpr));
  const within = (v, size, full) => Math.round(Math.min(full - size, Math.max(0, v - size / 2)));
  // Right of centre where there is room and a little high, so the title keeps the lower left.
  const x = within(((run.player.x - camera.x) * scale + innerWidth / 2) * dpr - out.width * 0.2, out.width, world.width),
    y = within(((run.player.y - camera.y) * scale + innerHeight / 2 - 22 * scale) * dpr + out.height * 0.14, out.height, world.height);
  out.getContext('2d').drawImage(world, x, y, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
function sync() {
  if (!run || view !== 'play') return;
  if (run.status === 'result') {
    closeRun();
    if (performance.now() >= curtain) showResult();
    return;
  }
  const key = `${run.status}:${run.overlay?.type}:${run.offers.map((c) => `${c.kind}:${c.id}:${c.quality}`).join()}:${run.rerolls}:${choiceBanish}`;
  if (key !== menuStamp) {
    menuStamp = key;
    if (run.status === 'choice') {
      if (ui.hidden) shownAt = performance.now();
      panel(choiceScreen(run, choiceBanish));
    }
    else if (run.status === 'paused') showPause();
    else {
      ui.hidden = true;
      ui.innerHTML = '';
      resetInput();
    }
  }
  hud.sync(run);
  hud.streak(streak.read(run.t));
  document.body.classList.toggle('calm', profile.settings.reduced);
  const now = performance.now();
  if (now > toastUntil) $('toast').textContent = '';
  nextNews(now);
  if (now > bannerUntil || (!run.stage && run.stageTime < 1 && run.player.moving)) $('stage-banner').textContent = '';
}
// The run changed under an open screen, or the screen itself must be drawn again.
function redraw(keep = true) {
  if (keep) save();
  menuStamp = '';
  sync();
}

const ACTIONS = {
  home,
  launch: () =>
    profile.harborPass ? detail('kit', screens.kitScreen(profile)) : launch(),
  'keep-kit': () => launch(),
  continue: () => launch(true),
  'replace-run': () =>
    panel(
      screens.confirm(
        '새로 출격하기',
        '지금 판을 끝내고 성과를 정산해요. 무장과 레벨은 처음으로 돌아가요.',
        'replace-confirm',
        '정산하기',
      ),
    ),
  'replace-confirm'() {
    const ended = profile.active;
    if (!ended) return home();
    finish(ended, false);
    settle(profile, ended);
    keep();
    home();
  },
  briefing: () => detail('briefing', screens.briefing(profile)),
  research: () => detail('research', screens.research(profile)),
  records: () => detail('records', screens.records(profile)),
  loadout: () => detail('loadout', screens.loadout(profile, hero, starter)),
  settings: () => detail('settings', screens.settings(profile, device)),
  daily: () => detail('daily', screens.daily(profile, dayKey())),
  // The day on the button, which past midnight is not the day on the clock.
  'daily-launch': ({ day }) => launch(false, null, dailyPlan(day)),
  share: ({ day }) => share(day),
  resume() {
    action(run, 'resume');
    redraw(false);
  },
  reroll() {
    reroll(run);
    redraw();
  },
  banish() {
    choiceBanish = !choiceBanish;
    redraw(false);
  },
  'close-choice'() {
    if (run.overlay?.type === 'forge') run.forgeSaved = true;
    run.status = 'playing';
    run.overlay = null;
    run.offers = [];
    redraw();
  },
  retreat: () =>
    panel(
      screens.confirm(
        '정산하고 귀환',
        '크레딧과 발견한 것은 남고, 무장과 레벨은 처음으로 돌아가요.',
        'retreat-confirm',
        '귀환하기',
        'pause-again',
      ),
    ),
  'pause-again': showPause,
  'retreat-confirm'() {
    finish(run, false);
    showResult();
  },
  residual() {
    action(run, 'resume');
    startResidual(run);
    redraw();
  },
};
function press(b) {
  if (catchUp()) return;
  const d = b.dataset;
  if (d.kit) return profile.harborPass && !profile.active && launch(false, d.kit);
  if (d.hero) {
    hero = profile.hero = d.hero;
    keep();
    // The debrief offers a new operator too, and the lobby has its own scene.
    if (view !== 'lobby') home();
    return refresh(screens.lobby(profile, hero), `[data-hero="${hero}"]`);
  }
  if (d.grade) {
    profile.grade = Math.min(profile.gradeOpen, GRADES.length - 1, Number(d.grade));
    keep();
    if (view !== 'result') return refresh(screens.lobby(profile, hero), `[data-grade="${profile.grade}"]`);
    ui.querySelector('.grade').outerHTML = screens.gradePicker(profile);
    return ui.querySelector(`[data-grade="${profile.grade}"]`).focus({ preventScroll: true });
  }
  if (d.clause) {
    const on = profile.clauses.includes(d.clause);
    profile.clauses = on ? profile.clauses.filter((id) => id !== d.clause) : [...profile.clauses, d.clause];
    keep();
    return refresh(screens.briefing(profile), `[data-clause="${d.clause}"]`);
  }
  if (d.pack) {
    profile.pack = profile.pack === d.pack ? null : d.pack;
    keep();
    return refresh(screens.loadout(profile, hero, starter), `[data-pack="${d.pack}"]`);
  }
  if (d.coat !== undefined || d.buyCoat) {
    const id = d.coat ?? d.buyCoat,
      owned = !id || profile.paint.owned.includes(`${hero}:${id}`);
    if ((owned || d.buyCoat) && wear(profile, hero, id)) {
      keep();
      if (d.buyCoat && profile.settings.sound) audio.play('choose');
    }
    dress({ ...profile.paint.worn, [hero]: id });
    return refresh(screens.loadout(profile, hero, starter, id), `[data-coat="${id}"]`);
  }
  if (d.starter) {
    starter = d.starter;
    if (view === 'loadout') return refresh(screens.loadout(profile, hero, starter), `[data-starter="${starter}"]`);
    for (const option of ui.querySelectorAll('[data-starter]')) option.setAttribute('aria-pressed', option === b);
    return;
  }
  if (d.research || d.reserve) {
    if (d.research && !buyResearch(profile, d.research)) return;
    if (d.reserve) profile.reserved = d.reserve;
    keep();
    if (profile.settings.sound) audio.play('choose');
    return refresh(screens.research(profile, d.research || d.reserve), `[data-pick="${d.reserve || d.research}"]`);
  }
  if (d.pick) {
    refresh(screens.research(profile, d.pick), `[data-pick="${d.pick}"]`);
    // On a phone the shelf can be far below the bench it changes.
    return ui.querySelector('.bench-item').scrollIntoView({ block: 'nearest' });
  }
  if (d.choice !== undefined) {
    if (choiceBanish) {
      if (banish(run, Number(d.choice))) choiceBanish = false;
    } else choose(run, Number(d.choice));
    return redraw();
  }
  return ACTIONS[d.action]?.(d);
}
// A card opens under a thumb that was still dodging. What lands in the first moment was not meant for it.
const SETTLE = 400;
ui.addEventListener('pointerdown', (e) => {
  pointerButton = view === 'play' && run?.status === 'choice' && performance.now() - shownAt < SETTLE ? null : e.target.closest('button');
});
// Five steps on a curve the ear hears as even.
function applyVolume() {
  audio.volume((profile.settings.soundLevel / 5) ** 2);
  music.volume((profile.settings.musicLevel / 5) ** 2);
}
ui.addEventListener('pointercancel', () => (pointerButton = null));
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (e.detail > 0 && pointerButton !== b) return;
  pointerButton = null;
  if (profile.settings.sound) {
    audio.unlock();
    if (b.dataset.choice === undefined) audio.play('tap');
  }
  press(b);
});
ui.addEventListener('input', (e) => {
  const id = e.target.dataset.setting;
  if (!id || catchUp()) return;
  // A slider is a switch as well: all the way down is off, and the last level is kept for later.
  if (e.target.type === 'range') {
    const n = Number(e.target.value);
    profile.settings[id] = n > 0;
    if (n) profile.settings[id + 'Level'] = n;
    e.target.style.setProperty('--at', n / 5);
    applyVolume();
    if (n && profile.settings.sound) audio.unlock();
    if (id === 'sound') n ? audio.play('choose') : audio.suspend();
    if (id === 'music') music.enable(n > 0);
    return void keep();
  }
  profile.settings[id] = e.target.checked;
  if (id === 'sound') {
    if (e.target.checked) audio.unlock();
    else audio.suspend();
  }
  if (id === 'music') music.enable(e.target.checked);
  if (id === 'haptics') buzz(30);
  keep();
});
$('pause').onclick = () => {
  action(run, 'pause');
  redraw();
};
$('forge').onclick = () => {
  action(run, 'forge');
  redraw();
};
controls = bindTouchControls({
  stick: $('stick'),
  actions: { dash: $('dash'), support: $('support'), interact: $('interact') },
  canPlay: () => view === 'play' && run?.status === 'playing',
  onMove: (v) => {
    touch = v;
    if (!v.x && !v.y && view === 'play' && run?.status === 'playing') save();
  },
  onAction: (id) => {
    action(run, id);
    sync();
  },
  onUnlock: () => {
    if (profile.settings.sound) audio.unlock();
  },
});
window.addEventListener('keydown', (e) => {
  if (view !== 'play') {
    if (e.key === 'Escape') ui.querySelector('.close')?.click();
    return;
  }
  if (e.key === 'Tab' && !ui.hidden) {
    const focus = [...ui.querySelectorAll('button:not(:disabled),input,a')];
    if (focus.length) {
      const at = focus.indexOf(document.activeElement);
      if (e.shiftKey && at <= 0) {
        e.preventDefault();
        focus.at(-1).focus();
      } else if (!e.shiftKey && at === focus.length - 1) {
        e.preventDefault();
        focus[0].focus();
      }
    }
    return;
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (run.status === 'choice') return ui.querySelector('[data-action="close-choice"]')?.click();
    if (run.status === 'playing') action(run, 'pause');
    else if (run.status === 'paused') {
      action(run, 'resume');
      if (profile.settings.sound) audio.unlock();
    }
    menuStamp = '';
    sync();
    return;
  }
  if (run.status === 'choice' && /^(Digit|Numpad)[1-5]$/.test(e.code)) {
    ui.querySelector(`[data-choice="${Number(e.code.at(-1)) - 1}"]`)?.click();
    return;
  }
  if (run.status !== 'playing') return;
  // Keys are read by place, not by letter: with Korean input on, W arrives as ㅈ.
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  keys.add(e.code);
  const order = { Space: 'dash', KeyQ: 'support', KeyE: 'interact', KeyG: 'forge' }[e.code];
  if (order && !e.repeat) action(run, order);
  sync();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
// Another tab wrote the record.
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) catchUp();
});
window.addEventListener('blur', () => {
  resetInput();
  if (run?.status === 'playing') {
    action(run, 'pause');
    menuStamp = '';
    sync();
    save();
  }
  audio.suspend();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetInput();
    if (run?.status === 'playing') action(run, 'pause');
    save();
    audio.suspend();
  }
});
window.addEventListener('pagehide', save);
// Turning the phone pauses. An address bar sliding away only changes the height a little.
let shape = { w: innerWidth, h: innerHeight };
window.addEventListener('resize', () => {
  const small = innerWidth === shape.w && Math.abs(innerHeight - shape.h) < 120;
  shape = { w: innerWidth, h: innerHeight };
  if (run?.status === 'playing' && !small) {
    action(run, 'pause');
    menuStamp = '';
    sync();
  }
  renderer?.resize();
});
let lastCrowdSound = 0,
  last = 0,
  accumulator = 0,
  hudAt = 0,
  koSeen = 0,
  chargeSeen = 0,
  dangerShown = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.12, (now - (last || now)) / 1000);
  last = now;
  const change = run?.status === 'playing' && renderer ? pace(dt) : null;
  if (change) renderer.relax(change === 'relax');
  if (view !== 'play' && toastUntil && now > toastUntil) {
    toastUntil = 0;
    $('toast').textContent = '';
  }
  if (view === 'play' && run) {
    const reduced = profile.settings.reduced || calm.matches;
    // A stop holds the picture, not the hands: held keys and a dash press still count.
    if (run.status === 'playing' && !feel.frozen(now)) {
      accumulator += dt;
      let count = 0;
      while (accumulator >= 1 / 60 && count++ < 7) {
        const x =
            (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
            (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) +
            touch.x,
          y =
            (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
            (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) +
            touch.y;
        step(run, 1 / 60, { x, y });
        accumulator -= 1 / 60;
        if (run.status !== 'playing') break;
      }
    } else accumulator = 0;
    lastDraw = renderer?.draw(run, { reduced, shake: feel.offset(now) });
    const events = run.events.splice(0);
    const sounds = new Set();
    for (const e of events) {
      feel.hit(e.type, now, reduced);
      if (e.type === 'notice') notify(e.text);
      else if (e.type === 'stage') {
        const weather = sky(run);
        banner(
          `${run.daily ? '오늘의 작전 · ' : ''}STAGE ${run.stage + 1}`,
          STAGES[run.stage],
          weather ? `${skyName(weather, run.stage)} · ${SKIES[weather].line}` : STAGE_TIPS[run.stage],
          now + (weather ? 2600 : 1900),
        );
        $('stage-banner').firstElementChild.dataset.stage = run.stage;
      } else if (e.type === 'relic') {
        const r = RELICS.find((x) => x.id === e.id),
          harbor = run.harborLoot === e.id && run.t - run.clearedAt < 1,
          from = e.origin === 'parts' ? '부품 6개 · ' : harbor ? `항구 · ${rarity(r)} ` : '';
        say(`<span class="loot-toast-art">${icon(e.id)}</span>
          <span><b>${from}${esc(r.name)} ×${run.relics[e.id]}</b><small>${esc(relicImpact(run, e.id) || r.effect)}</small></span>`);
      } else if (e.type === 'evolve') banner(`${GUNS[e.id].name} 진화`, FORMS[e.id][e.form || 0].name, FORMS[e.id][e.form || 0].line, now + 2300);
      else if (e.type === 'forge-union')
        banner('무기 합체', fusionName(run.fusion), fusionLine(run.fusion), now + 2300);
      else if (e.type === 'capture') notify(`${recovered[e.id][0]} 장착 · ${recovered[e.id][2]}`);
      else if (e.type === 'weapon') notify(`${GUNS[e.id].name} 장착`);
      else if (e.type === 'boss-arrival') banner('보스 등장', BOSSES[run.stage], '', now + 1700, true);
      else if (e.type === 'boss-defeated') banner(BOSSES[run.stage], '격파', '', now + 2100, true);
      else if (e.type === 'boss-turn') banner('', '형태 전환', BOSS_TURNS[run.stage], now + 2000, true);
      else if (e.type === 'tactic') notify(`${TACTICS[e.id].name} · ${TACTICS[e.id].tip}`);
      else if (e.type === 'line-broken') banner('방어선 돌파', '전진!', 'XP 회수 · HP +12', now + 1500);
      if (e.type in BUZZ) buzz(BUZZ[e.type]);
      sounds.add(CUE[e.type] || e.type);
    }
    // The call filling up is worth a glance away from the crowd.
    if (run.charge >= 60 && chargeSeen < 60) {
      sounds.add('salvo-ready');
      if (!reduced) $('support').animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], POP);
    }
    chargeSeen = run.charge;
    const falls = events.filter((e) => e.type === 'kill').length;
    if (falls >= 4 && now - lastCrowdSound > 220) {
      sounds.add('crowd-break');
      feel.hit(falls >= 8 ? 'rout' : 'crowd', now, reduced);
      lastCrowdSound = now;
    }
    if (falls) {
      const hotter = streak.add(falls, run.t);
      run.counts.streak = Math.max(run.counts.streak || 0, streak.read(run.t).count);
      if (hotter && !reduced) $('streak').animate([{ transform: 'scale(1.8)' }, { transform: 'none' }], POP);
      const total = run.counts.kills.reduce((a, b) => a + b, 0),
        mark = markPassed(koSeen, total);
      koSeen = total;
      if (mark) {
        $('ko').dataset.mark = mark;
        $('ko').getAnimations?.().forEach((a) => a.cancel());
        if (!reduced)
          $('ko').animate(
            [{ transform: 'scale(1.7)', color: '#fff6dc' }, { transform: 'scale(1)' }],
            { ...POP, duration: 520 },
          );
        sounds.add('rampage');
      }
    }
    const edge = feel.danger(now, run.player.hp / run.player.maxHp);
    if (Math.abs(edge - dangerShown) > 0.02 || (!edge && dangerShown)) {
      danger.style.opacity = edge.toFixed(2);
      dangerShown = edge;
    }
    if (profile.settings.sound) {
      const priority = LOUDEST.find((x) => sounds.has(x));
      if (priority) audio.play(priority);
    }
    if (now > hudAt || run.status !== 'playing') {
      if (run.status !== 'result') {
        music.follow(run);
        music.muffle(run.status !== 'playing');
        checkOrders();
      }
      art.fill();
      sync();
      hudAt = now + 80;
    }
    if (run && now > saveAt && run.status !== 'result') {
      saveAt = now + 5000;
      save();
    }
  }
}
home();
applyVolume();
music.enable(profile.settings.music);
music.start();
// Fetch the field while the player reads the lobby, after its own picture has arrived.
const warmUp = () => prepareArt().catch(() => {});
if (document.readyState === 'complete') warmUp();
else addEventListener('load', warmUp, { once: true });
if (loaded.warning) notify(loaded.warning);
requestAnimationFrame(frame);
