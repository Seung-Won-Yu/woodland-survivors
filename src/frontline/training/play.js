import * as model from '../model.js';
import { DURATION, startDrill } from './drill.js';
import { createRun, spawnEnemy, step, weapon, choose, nearby } from '../model.js';
import { createRenderer, loadArt } from '../render.js';
const $ = id => document.getElementById(id);
const list = q => Array.from(document.querySelectorAll(q));
$('lobby').onclick = () => location.assign('./');
const art = await loadArt().catch(error => {
  $('ready').textContent = '다시 불러오기';
  const retry = $('ready').closest('button');
  retry.disabled = false;
  retry.onclick = () => location.reload();
  throw error;
});
import { receipt, icon } from './loot.js';
import { xpNeeded, action, stats, reroll } from '../model.js';
import { GUNS, QUALITY, DOCTRINES, REGIONS } from '../data.js';
const cfg = { pass: 7 },
  renderer = createRenderer($('field'), art, cfg);
const pressed = (id) => $(id).getAttribute('aria-pressed') === 'true';
const press = (el, on) => el.setAttribute('aria-pressed', String(on));
press($('less'), matchMedia('(prefers-reduced-motion: reduce)').matches);
let s,
  stage = 7,
  frame = 0,
  active = false,
  clock = 0,
  bank = 0,
  feedback,
  ctx,
  nextNote = 0;
function tone(frequency, end, len, volume = 0.045) {
  if (!ctx || !pressed('audio') || !active || cfg.pass === 6) return;
  const osc = ctx.createOscillator(),
    amp = ctx.createGain(),
    t = ctx.currentTime;
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  osc.frequency.exponentialRampToValueAtTime(end, t + len);
  amp.gain.setValueAtTime(volume, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(amp).connect(ctx.destination);
  osc.start();
  osc.stop(t + len);
}
const onCollected = (state, d, before) => {
  receipt(state, d, before, feedback);
  if (d.type === 'xp') {
    if (state.t < nextNote) return;
    nextNote = state.t + 0.065;
    const note = [523, 659, 784, 988, 1046, 1318][Math.min(5, Math.floor(feedback.sum / 3))];
    tone(note, note * 1.32, 0.11);
  } else if (d.type === 'bomb') tone(210, 36, 0.4, 0.18);
  else tone(440, 1320, 0.23, 0.08);
};
function resize() {
  cfg.w = $('stage').clientWidth;
  cfg.h = $('stage').clientHeight;
}
let drillId = 'F';
const drillResults = {};
function drillMenu() {
  openPanel('진화 돌파', '15초 동안 같은 적과 싸워요', `
    <button class="offer trial" data-drill="F">${kit('F')}<span><strong>화염 궤적</strong>움직이며 잔불로 적을 끌어들여요</span></button>
    <button class="offer trial" data-drill="R">${kit('R')}<span><strong>시차 폭격</strong>거리를 두고 두 무리를 노려요</span></button>
    <p>끌거나 방향키로 이동해요. 사격은 자동이에요</p>
    <div class="line"><button id="back">훈련장</button></div>`);
  for (const b of list('[data-drill]')) b.onclick = () => {
    drillId = b.dataset.drill;
    reset();
    resume();
  };
  $('back').onclick = home;
}
function drillResult() {
  const kills = s.counts.kills[0];
  const other = drillId === 'F' ? 'R' : 'F';
  const names = { F: '화염 궤적', R: '시차 폭격' };
  const line = id => names[id] + '　' + drillResults[id].kills + ' KO';
  const detail = id => id === 'F' ? '잔불로 ' + drillResults[id].special + '명 잡음'
    : '두 무리를 나눠 폭격 ' + drillResults[id].special + '회';
  drillResults[drillId] = {
    kills, special: (drillId === 'F' ? s.counts.emberKills : s.counts.splitVolleys) || 0,
  };
  openPanel(frame >= DURATION ? '돌파 완료' : '훈련 종료', (frame / 60).toFixed(1) + '초',
    '<div class="report"><strong>' + line(drillId) + '</strong><p class=signature>' + detail(drillId) + '</p><p>모은 XP ' +
    s.counts.xpCollected + ' · 남은 HP ' + Math.ceil(s.player.hp) + '</p></div>' +
    (other in drillResults ? '<p>앞선 도전　' + line(other) + '<br>' + detail(other) + '</p>' : '') +
    '<div class="line"><button id="swap" class="prime">' + names[other] + ' 도전</button></div>' +
    '<div class="line"><button id="again">다시 도전</button><button id="back">훈련장</button></div>');
  $('back').onclick = home;
  $('swap').onclick = () => { drillId = other; reset(); resume(); };
  $('again').onclick = () => { reset(); resume(); };
}
function init() {
  active = false;
  frame = 0;
  bank = 0;
  nextNote = 0;
  feedback = cfg.feedback = {};
  if (stage === 10) {
    started = false;
    lastGear = '';
    s = startDrill(model, 16, drillId);
    resize();
    draw();
    return;
  }
  s = createRun(16);
  s.t = s.stageTime = 12;
  s.landingGroups = 3;
  s.props = [];
  s.drops = [];
  s.sites = [];
  const p = s.player;
  Object.assign(p, { x: 515, y: 1830, invincible: 0 });
  const drop = (type, x, y, value = 1, ttl = 45) =>
    s.drops.push({ type, x: p.x + x, y: p.y + y, value, born: s.t, expires: s.t + ttl });
  for (const [x, y, count, cols] of [
    [94, -65, 16, 4],
    [-230, -202, 9, 3],
    [-160, 148, 9, 3],
    [82, 188, 6, 3],
  ]) {
    for (let i = 0; i < count; i++)
      spawnEnemy(s, 'infantry', {
        x: p.x + x + (i % cols) * 35 + Math.sin(i * 5) * 6,
        y: p.y + y + Math.floor(i / cols) * 36 + Math.cos(i * 3) * 6,
      });
  }
  s.weapons = [weapon('F'), weapon('R'), weapon('H')];
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      r = 148 + ((i * 31) % 130);
    drop('xp', Math.cos(a) * r, Math.sin(a) * r);
  }
  for (const x of [-25, 0, 25]) drop('xp', x, 62);
  drop('magnet', -144, -8);
  drop('bomb', 144, 87);
  drop('heal', -12, -148);
  drop('shield', -26, 139, 1, 4.9);
  if (stage === 7) {
    s.level = 9;
    if ($('route').selectedIndex === 2) p.hp = 55;
    s.hazards.push({ type: 'mortar', x: p.x + 95, y: p.y - 32, radius: 45, life: 1.3, damage: 8 });
    s.projectiles.push({
      enemy: true,
      x: p.x + 202,
      y: p.y - 21,
      angle: Math.PI,
      speed: 172,
      r: 6,
      life: 2.4,
      damage: 5,
    });
  } else setupLive(p, drop);
  resize();
  draw();
}
const vector = () =>
  [
    [-1, -0.055],
    [0.857, 0.518],
    [-0.08, -0.997],
    [-0.08, -0.997],
    [-0.184, 0.983],
  ][$('route').selectedIndex];
function tick() {
  const [x, y] = vector();
  step(s, 1 / 60, stage === 7 ? (frame < 42 ? { x, y } : {}) : movement(), onCollected);
  frame++;
  if (stage === 8 && frame <= 90 * 60 && frame % 6 === 0)
    routeTrace.push({ x: s.player.x, y: s.player.y });
  if (stage === 7 && s.status === 'choice') choose(s, 0);
  if (stage === 10 && (frame >= DURATION || s.status === 'result')) drillResult();
  else if (stage !== 7) checkMenu();
  if (stage === 10) {
    if (s.events.some(e => e.type === 'turret-impact')) tone(162, 38, 0.17, 0.09);
    else if (s.events.some(e => e.type === 'inferno-spread')) tone(96, 48, 0.14);
  }
  s.events.length = 0;
  if (stage === 7 && frame >= 240) active = false;
}
function draw() {
  renderer.draw(s, { reduced: pressed('less') });
  const f = feedback,
    g = f.gift;
  $('toast').hidden = cfg.pass === 6 || !g || s.t - g.t > 1.35;
  $('toast').textContent = g?.text || '';
  const subtotal = [s.t - f.xpAt < 0.85 ? 'XP +' + f.sum : '', s.t - f.goldAt < 0.85 ? 'G +' + f.gold : '']
    .filter(Boolean)
    .join('  ');
  $('gain').hidden = cfg.pass === 6 || !subtotal;
  $('gain').textContent = subtotal;
  if (stage === 7) {
    $('seek').value = frame;
    $('time').value = (frame / 60).toFixed(2) + 's';
    $('play').textContent = active ? '정지' : frame === 240 ? '다시' : '재생';
  } else hud();
}
function run() {
  active = true;
  clock = performance.now();
  bank = 0;
}
function loop(t) {
  if (active) {
    bank += Math.min(0.1, Math.max(0, (t - clock) / 1000));
    while (active && bank >= 1 / 60) {
      bank -= 1 / 60;
      tick();
    }
    draw();
  }
  clock = t;
  requestAnimationFrame(loop);
}
function scene(n) {
  previousRoute = null;
  clearMove();
  panel.close();
  $('home').hidden = true;
  document.body.dataset.page = n;
  stage = n;
  cfg.pass = n;
  $('hud').hidden = n === 7;
  $('stage').classList.toggle('live', n !== 7);
  for (const b of list('[data-n]')) press(b, +b.dataset.n === n);
  document.querySelector('footer').hidden = n !== 7;
  $('ab').textContent = 'B 후보';
  $('note').hidden = true;
  init();
  if (stage === 10) drillMenu();
}
$('route').onchange = () => {
  init();
  run();
};
$('play').onclick = () => {
  if (frame === 240) init();
  if (active) active = false;
  else run();
  draw();
};
$('ab').onclick = () => {
  active = false;
  cfg.pass = cfg.pass === 6 ? 7 : 6;
  $('ab').textContent = cfg.pass === 6 ? 'A 이전' : 'B 후보';
  draw();
};
function seek(n) {
  init();
  while (frame < n) tick();
  draw();
}
$('seek').oninput = (e) => seek(+e.target.value);
$('less').onclick = () => {
  press($('less'), !pressed('less'));
  document.body.classList.toggle('reduced', pressed('less'));
  draw();
};
$('audio').onclick = () => {
  press($('audio'), !pressed('audio'));
  if (pressed('audio')) {
    ctx ??= new AudioContext();
    ctx.resume();
  }
};
function home() {
  active = false;
  clearMove();
  panel.close();
  document.body.dataset.page = 0;
  $('home').hidden = false;
  $('home').querySelector('button').focus({ preventScroll: true });
}
$('homeKey').onclick = home;
for (const b of list('[data-open]')) b.onclick = () => scene(+b.dataset.open);
for (const b of list('[data-n]')) b.onclick = () => scene(+b.dataset.n);
window.addEventListener('resize', () => {
  resize();
  draw();
});
if (location.hash === '#check')
  window.lab = {
    get s() {
      return s;
    },
    get f() {
      return feedback;
    },
    get frame() {
      return frame;
    },
    tick,
    draw,
    init,
    scene,
    seek,
    run,
    freeze() {
      active = false;
    },
    get active() {
      return active;
    },
  };
import { RELICS } from '../data.js';
import { banish } from '../model.js';
import { relicImpact } from '../presentation.js';
import { mark } from '../icons.js';
for (const id of ['dash', 'support']) $(id).insertAdjacentHTML('afterbegin', mark(id));
const panel = $('panel'),
  held = new Set(),
  field = $('field');
let pointer = null,
  move = { x: 0, y: 0 },
  lock = null,
  choosing = false,
  started = false,
  lastGear = '';
const explain = {
  F: '가까이 모아 부채꼴로 태워요',
  H: '앞장선 적부터 빠르게 쏴요',
  R: '거리를 벌리고 무리를 터뜨려요',
  S: '파고드는 적에게 한꺼번에 쏴요',
  D: '드론 두 대가 가까운 적을 쫓아요',
  L: '긴 광선이 한 줄을 모두 맞혀요',
};
const kit = (id, alt = id) =>
  id === 'S'
    ? '<i class="kit shotgun"></i>'
    : kitUrls[id]
      ? '<i class="kit" style="background-image:url(' + kitUrls[id] + ')"></i>'
      : '<i class="kit">' + alt + '</i>';
document.head.appendChild(document.createElement('style')).textContent =
  '.kit.shotgun{background-image:url(' + art.shotgun.src + ')}';
const kitUrls = { D: icon('D').toDataURL() };
for (const key of Object.keys(DOCTRINES)) kitUrls[key] = icon('manual').toDataURL();
for (const r of RELICS) kitUrls[r.id] = icon('case').toDataURL();
for (const [i, id] of ['H', 'R', 'F'].entries()) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const size = art.kit.width / 3;
  canvas.getContext('2d').drawImage(art.kit, i * size, 0, size, size, 0, 0, 96, 96);
  kitUrls[id] = canvas.toDataURL();
}
function setupLive(p) {
  started = false;
  lastGear = '';
  s.charge = 60;
  s.weapons = [weapon('H')];
  s.sites.push({ id: 'supply', type: 'supply', x: p.x - 76, y: p.y - 35 });
  if (stage === 8) {
    routeTrace = [{ x: p.x, y: p.y }];
    firstSupply = '';
    // Two groups share one seed. Neither the formation nor the drops depend on the pick.
    s.enemies = [];
    s.drops = s.drops.filter(d => d.type !== 'xp');
    Object.assign(s.drops.find(d => d.type === 'magnet'), { x: p.x - 186, y: p.y - 211 });
    Object.assign(s.drops.find(d => d.type === 'bomb'), { x: p.x + 204, y: p.y + 194 });
    for (const [x, y, cols, rows, gap] of [
      [-154, 49, 3, 2, 32],
      [134, -172, 3, 3, 16],
      [-45, 268, 3, 2, 34],
    ]) {
      for (let i = 0; i < cols * rows; i++)
        spawnEnemy(s, 'infantry', {
          x: p.x + x + (i % cols) * gap,
          y: p.y + y + Math.floor(i / cols) * gap,
        });
    }
  }
  if (stage === 9) {
    s.weapons = [
      { ...weapon('F'), level: 5, power: 4, tempo: 3, coverage: 2 },
      { ...weapon('R'), level: 6, evolved: true, power: 4, tempo: 4, coverage: 3 },
    ];
    s.level = 8;
    s.xp = xpNeeded(s.level) - 8;
    s.drops.find((d) => d.type === 'heal').x -= 95;
    s.sites = [{ id: 'beacon', type: 'beacon', x: p.x + 12, y: p.y - 81 }];
  }
  for (const [type, x, y, w] of [
    ['palm', -214, 85, 83],
    ['rock', 208, -162, 70],
    ['palm', -160, -279, 90],
    ['bunker', 244, 352, 140],
    ['crate', 185, 353, 56],
    ['rock', -220, 317, 69],
    ['palm', -180, 462, 101],
    ['bunker', 120, -352, 164],
    ['crate', 35, -341, 53],
    ['barrel', 228, -301, 33],
  ])
    s.props.push({ x: p.x + x, y: p.y + y, type, w, solid: false });
  if (stage === 9)
    for (const [x, y] of [
      [-179, 58],
      [120, -126],
      [-102, 131],
    ])
      spawnEnemy(s, 'runner', { x: p.x + x, y: p.y + y });
  // Same call as the game. A fast first windup makes the overlap easy to repeat.
}
function clearMove() {
  held.clear();
  pointer = null;
  move = { x: 0, y: 0 };
  lock = null;
  $('stick').hidden = true;
}
function movement() {
  if (pointer) return move;
  const down = (a, b) => Number(held.has(a) || held.has(b));
  return {
    x: down('d', 'arrowright') - down('a', 'arrowleft'),
    y: down('s', 'arrowdown') - down('w', 'arrowup'),
  };
}
const stamp = (n) => String(n).padStart(2, '0');
function meter(id, v) {
  $(id).style.transform = 'scaleX(' + Math.max(0, Math.min(1, v)) + ')';
}
function txt(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function hud() {
  const p = s.player,
    delta = REGIONS[0].baseSeconds - s.stageTime,
    seconds = Math.ceil(Math.abs(delta));
  txt('level', stage === 10 ? (drillId === 'F' ? '화염' : '로켓') + ' ★6' : 'Lv.' + s.level);
  txt('hp', 'HP ' + Math.ceil(p.hp) + '/' + p.maxHp);
  $('exp').classList.toggle('lit', !pressed('less') && s.t - feedback.xpAt < 0.13);
  meter('life', p.hp / p.maxHp);
  meter('exp', s.xp / xpNeeded(s.level));
  $('guard').hidden = !(p.shield > 0 && s.t < p.shieldUntil);
  txt('guard', '방패 ' + Math.ceil(p.shield) + ' · ' + Math.ceil(p.shieldUntil - s.t - 1e-5) + '초');
  txt(
    'countdown',
    (delta > 0 ? '공세 ' : '추격 +') + stamp(Math.floor(seconds / 60)) + ':' + stamp(seconds % 60),
  );
  txt('tally', s.counts.kills[0] + ' KO　' + s.gold + ' G');
  for (const [id, ok, line] of [
    ['support', s.charge >= 60, s.charge >= 60 ? '준비' : Math.floor(s.charge) + '/60'],
    ['dash', p.dashCooldown <= 0, p.dashCooldown > 0 ? p.dashCooldown.toFixed(1) + 's' : '준비'],
  ]) {
    const b = $(id);
    b.classList.toggle('ready', ok);
    b.setAttribute('aria-disabled', String(!ok));
    b.lastChild.textContent = line;
  }
  if (stage === 10) {
    txt('countdown', (Math.max(0, DURATION - frame) / 60).toFixed(1) + '초');
    txt('tally', s.counts.kills[0] + ' KO');
    meter('exp', frame / DURATION);
    $('hint').hidden = true;
    $('near').hidden = true;
    $('gear').innerHTML = '';
    $('boss').hidden = true;
    return;
  }
  $('boss').hidden = !s.boss;
  if (s.boss) meter('enemyhp', s.boss.hp / s.boss.maxHp);
  const target = nearby(s);
  $('near').hidden = !target || (target.type === 'wreck' && !!s.captureTask);
  if (s.captureTask) txt('hint', '포탑 노획  ' + s.captureTask.progress.toFixed(1) + ' / 6초');
  $('stage').classList.toggle('fight', !!s.boss);
  if (target)
    txt(
      'near',
      { supply: '무료 보급 열기', beacon: '보스 호출', wreck: '잔해 살펴보기', gate: '귀환 게이트' }[
        target.type
      ],
    );
  const gear = s.weapons.map((w) => w.id + w.level).join() + (s.capture ? '★' : '');
  if (gear !== lastGear) {
    $('gear').innerHTML =
      s.weapons
        .map(
          (w) =>
            '<span class="' +
            (w.evolved ? 'evolved' : '') +
            '" aria-label="' +
            GUNS[w.id].name +
            ' ' +
            w.level +
            '단계">' +
            kit(w.id) +
            (w.evolved ? '★' : 'L') +
            w.level +
            '</span>',
        )
        .join('') + (s.capture ? '★' : '');
    lastGear = gear;
  }
  $('hint').hidden = started && !s.captureTask;
  if (!s.captureTask)
    txt(
      'hint',
      stage === 9
        ? '보스를 불러 이기면 귀환해요'
        : matchMedia('(pointer:coarse)').matches
          ? '끌어서 이동해요. 사격은 자동이에요'
          : 'WASD 이동 · Space 회피 · E 보급 · Q 지원',
    );
}
function openPanel(title, info, contents) {
  active = false;
  clearMove();
  panel.innerHTML = '<small>' + info + '</small><h2 id="title">' + title + '</h2>' + contents;
  if (!panel.open) panel.showModal();
  panel.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  panel.scrollTop = 0;
}
function resume() {
  if (panel.open) panel.close();
  field.focus({ preventScroll: true });
  clearMove();
  started = true;
  run();
  draw();
}
function reset() {
  clearMove();
  panel.close();
  init();
}
let firstSupply = '', routeTrace = [], previousRoute = null;
function drawMap() {
  const c = $('map').getContext('2d');
  const p = s.player,
    targets = [
      ...s.sites.filter((o) => !o.used && (o.type !== 'beacon' || s.phase === 'field')),
      s.gate && { ...s.gate, type: 'gate' },
      s.boss && { ...s.boss, type: 'boss' },
      s.wreck && !s.wreck.used && { ...s.wreck, type: 'wreck' },
    ].filter(Boolean);
  const paths = stage === 8 ? [routeTrace, previousRoute?.points || []] : [];
  const scale = Math.min(
    stage === 8 ? 0.42 : 0.18,
    ...targets.concat(...paths).map((o) => Math.min(172 / (Math.abs(o.x - p.x) || 1), 61 / (Math.abs(o.y - p.y) || 1))),
  );
  c.fillStyle = '#584e3a';
  c.fillRect(0, 0, 400, 152);
  c.fillStyle = '#164357';
  c.fillRect(0, 0, Math.max(0, 200 + (275 - p.x) * scale), 152);
  c.fillStyle = '#ffffff13';
  for (let i = 0; i < 400; i += 24) {
    c.fillRect(i, 0, 1, 152);
    c.fillRect(0, i, 400, 1);
  }
  if (stage === 8) {
    c.save();
    c.lineWidth = 3;
    for (const i of [1, 0]) {
      c.strokeStyle = i ? '#ffcf72' : '#7df4d3';
      c.setLineDash(i ? [5, 4] : []);
      c.beginPath();
      for (const point of paths[i])
        c.lineTo(200 + (point.x - p.x) * scale, 76 + (point.y - p.y) * scale);
      c.stroke();
    }
    c.restore();
  }
  for (const e of s.enemies) {
    c.fillStyle = '#fa8562';
    c.fillRect(200 + (e.x - p.x) * scale, 76 + (e.y - p.y) * scale, 3, 3);
  }
  c.font = '15px Galmuri';
  c.textAlign = 'center';
  c.fillStyle = '#ffe8a6';
  const names = { gate: '귀환', boss: '장갑차', wreck: '잔해', supply: '보급', beacon: '호출기' };
  for (const o of targets) {
    const x = 200 + (o.x - p.x) * scale,
      y = 76 + (o.y - p.y) * scale;
    c.fillRect(x - 4, y - 4, 8, 8);
  }
  $('legend').textContent = '● 내 위치　■ ' + (targets.map((o) => names[o.type]).join(' · ') || '목표 없음');
  if (stage === 8) {
    $('legend').textContent = '첫 90초 · 실선 ' + (firstSupply || '현재') +
      (previousRoute ? ' / 점선 ' + previousRoute.name : ' · 다시 고르면 이전 길과 비교');
  }
  c.fillStyle = '#7df4d3';
  c.beginPath();
  c.arc(200, 76, 5, 0, Math.PI * 2);
  c.fill();
}
function pauseGame() {
  if (stage === 7) {
    active = false;
    draw();
    return;
  }
  if (panel.open) return;
  openPanel(
    '잠시 멈춤',
    stage === 10 ? '진화 돌파' : 'Lv.' + s.level + ' · XP ' + Math.floor(s.xp) + ' / ' + xpNeeded(s.level),
    '<canvas id="map" width="400" height="152" aria-label="주변 지도"></canvas><p id="legend"></p><p>' +
      s.weapons.map((w) => GUNS[w.id].name + ' L' + w.level + (w.evolved ? ' ★' : '')).join(' · ') +
      '</p>' +
      '<p>' +
      [
        ...Object.keys(s.doctrines).map((k) => DOCTRINES[k].name + ' ' + s.doctrines[k]),
        ...Object.keys(s.relics).map((k) => RELICS.find((r) => r.id === k).name + ' ×' + s.relics[k]),
      ].join(' · ') +
      '</p>' +
      '<p>' +
      (matchMedia('(pointer:coarse)').matches
        ? '화면을 끌어 이동하고 오른손으로 회피와 지원을 눌러요. 가까이 가면 버튼이 나와요'
        : '이동 WASD · 회피 SPACE · 지원 Q · 상호작용 E') +
      '</p><div class="line"><button id="resume" class="prime">훈련 계속</button><button id="restart">다시 시작</button><button id="leave">훈련장</button></div>',
  );
  drawMap();
  $('leave').onclick = home;
  $('resume').onclick = resume;
  $('restart').onclick = stage === 10 ? drillMenu : reset;
  if (stage === 8) {
    $('restart').textContent = '다시 고르기';
    $('restart').onclick = () => {
      if (routeTrace.length > 1)
        previousRoute = { name: firstSupply || '이전', points: routeTrace };
      reset();
      use('interact');
    };
  }
}
function detail(c) {
  const w = s.weapons.find((w) => w.id === c.id);
  if (c.kind === 'weapon') return ['새 무기', GUNS[c.id].name + ' L1', explain[c.id], c.id];
  if (c.kind === 'doctrine')
    return [
      '교범',
      DOCTRINES[c.id].name + ' ' + ((s.doctrines[c.id] || 0) + 1) + '/5',
      DOCTRINES[c.id].desc,
      'Ⅱ',
    ];
  if (c.kind === 'relic') {
    const item = RELICS.find((r) => r.id === c.id);
    return ['전리품', item.name, relicImpact(s, c.id, 1) || item.effect, '◆'];
  }
  if (c.kind === 'rank') {
    const q = QUALITY[c.quality],
      next = { ...w, level: w.level + 1, evolved: w.level >= 5 };
    for (const a of c.axes) next[a] += q.points;
    const a = stats(s, w),
      b = stats(s, next);
    const delta = (name, k) => name + ' ' + +a[k].toFixed(1) + '→' + +b[k].toFixed(1);
    const values = c.axes.map(
      (axis) =>
        ({
          power: delta('피해', 'damage'),
          tempo: delta('초당', 'frequency'),
          coverage: delta('사거리', 'range'),
        })[axis],
    );
    return [
      q.name + ' 강화' + (w.level === 5 ? ' · 진화' : ''),
      GUNS[c.id].name + ' L' + w.level + ' → L' + next.level,
      values.join(' · '),
      c.id,
    ];
  }
  return {
    heal: ['회복', '응급처치', '최대 HP +4 · HP 12 회복', '+'],
    capture: ['위험 +1', '포탑 노획', '원 안에서 6초를 버텨요', '★'],
    salvage: ['즉시 정비', '분해', 'HP 30% 회복 · 주무기 강화', '+'],
    extract: ['훈련 종료', '귀환', '훈련을 마쳐요', '↑'],
    stay: ['이 전선에 남기', '더 싸우기', '남은 XP를 모아요', '↺'],
  }[c.kind];
}
function menu(exclude = false) {
  const level = s.overlay.type === 'level';
  const prize =
    (feedback.gift && s.t - feedback.gift.t < 1.2 ? feedback.gift.text + '　' : '') +
    (s.t - feedback.xpAt < 0.85 ? 'XP +' + feedback.sum : '');
  const title = { level: '강화 선택', supply: '무료 보급', wreck: '보스 잔해', gate: '다음은 어디로' }[
    s.overlay.type
  ];
  const html = s.offers
    .map((c, i) => {
      if (c.kind === 'advance') return '';
      const [tag, name, line, symbol] = detail(c);
      const enabled = !exclude || (['weapon', 'doctrine'].includes(c.kind) && !s.doctrines[c.id]);
      return (
        '<button class="offer" data-i="' +
        i +
        '" ' +
        (enabled ? '' : 'disabled') +
        '>' +
        kit(c.id, symbol) +
        '<span><small>' +
        tag +
        '</small><b>' +
        name +
        '</b><em>' +
        line +
        '</em></span><strong>' +
        (s.overlay.type === 'gate' ? i : i + 1) +
        '</strong></button>'
      );
    })
    .join('');
  const actions = level
    ? '<button id="roll" ' +
      (!s.rerolls || exclude ? 'disabled' : '') +
      '>다시 뽑기 ' +
      s.rerolls +
      '</button><button id="ban" ' +
      (!s.banishes ||
      (!exclude && !s.offers.some((c) => ['weapon', 'doctrine'].includes(c.kind) && !s.doctrines[c.id]))
        ? 'disabled'
        : '') +
      '>' +
      (exclude ? '그만 빼기' : '후보 빼기 ' + s.banishes) +
      '</button>'
    : '<button id="back">닫기</button>';
  openPanel(
    exclude ? '뺄 후보 고르기' : title,
    level
      ? 'Lv.' + s.level + (s.pendingLevels > 1 ? ' · 남은 선택 ' + s.pendingLevels : '') + (prize ? ' · ' + prize : '')
      : '하나만 골라요',
    html + '<div class="line">' + actions + '</div>',
  );
  for (const b of list('.offer'))
    b.onclick = () => {
      if (choosing) return;
      if (exclude) {
        if (banish(s, +b.dataset.i)) menu();
        return;
      }
      const pick = s.offers[+b.dataset.i];
      if (!choose(s, +b.dataset.i)) return;
      if (stage === 8 && !level && !firstSupply)
        firstSupply = ({ F: '화염', R: '로켓' })[pick.id] || '전리품';
      if (s.status === 'choice') {
        choosing = true;
        menu();
        setTimeout(() => (choosing = false), 220);
      } else if (s.status === 'result') checkMenu();
      else {
        resume();
        tone(523, 1046, 0.18);
      }
    };
  if (level) {
    $('roll').onclick = () => {
      if (reroll(s)) menu();
    };
    $('ban').onclick = () => menu(!exclude);
  } else
    $('back').onclick = () => {
      s.status = 'playing';
      s.overlay = null;
      s.offers = [];
      resume();
    };
}
function checkMenu() {
  if (s.status === 'choice') menu();
  if (s.status === 'result') {
    openPanel(
      s.extracted ? '해안 귀환' : '훈련 종료',
      '기록에는 남지 않아요',
      '<div class="report"><strong>' +
        (s.extracted ? '귀환했어요' : '쓰러졌어요') +
        '</strong><p>' +
        s.weapons.map((w) => GUNS[w.id].name + ' L' + w.level).join(' · ') +
        '</p></div><div class="summary"><span>처치<b>' +
        s.counts.kills[0] +
        '</b></span><span>모은 XP<b>' +
        s.counts.xpCollected +
        '</b></span><span>레벨<b>' +
        s.level +
        '</b></span></div><div class="line"><button class="prime" id="again">다시 훈련</button><button id="leave">훈련장</button></div>',
    );
    $('leave').onclick = home;
    $('again').onclick = reset;
  }
}
function use(id) {
  if (stage === 7 || panel.open || (stage === 10 && id !== 'dash')) return;
  const target = id === 'interact' ? nearby(s) : null;
  if (target?.type === 'wreck' && s.captureTask) return;
  if (!action(s, id)) return;
  if (target?.type === 'beacon' && s.boss) {
    target.used = true;
    Object.assign(s.boss, { warmup: 0.35, cooldown: 0.38, cycle: 2 });
  }
  field.focus({ preventScroll: true });
  if (s.status === 'choice') menu();
  else {
    started = true;
    if (!active) run();
    draw();
  }
}
// Handle each contact separately. The browser can suppress clicks during two-finger play.
for (const id of ['near', 'support', 'dash', 'pause']) {
  const button = $(id);
  const invoke = () => (id === 'pause' ? pauseGame() : use(id === 'near' ? 'interact' : id));
  let contact,
    allowClick = false;
  button.onpointerdown = (e) => {
    if (e.button !== 0 || contact != null) return;
    contact = e.pointerId;
    allowClick = false;
    button.setPointerCapture(contact);
    if (id === 'near') lock = nearby(s);
  };
  button.onpointercancel = button.onlostpointercapture = (e) => {
    if (contact === e.pointerId) contact = null;
  };
  button.onpointerup = (e) => {
    if (contact !== e.pointerId) return;
    contact = null;
    if (!button.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    if (id === 'near') {
      const target = nearby(s);
      if (!lock || target?.type !== lock.type || target.x !== lock.x || target.y !== lock.y) return;
      lock = null;
    }
    if (e.isPrimary) allowClick = true;
    else invoke();
  };
  button.onclick = (e) => {
    if (!e.detail || allowClick) invoke();
    allowClick = false;
  };
}
field.onpointerdown = (e) => {
  if (stage === 7 || pointer || panel.open) return;
  field.setPointerCapture(e.pointerId);
  field.focus({ preventScroll: true });
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
  Object.assign($('stick').style, {
    left: e.clientX - field.getBoundingClientRect().left + 'px',
    top: e.clientY - field.getBoundingClientRect().top + 'px',
  });
  $('stick').firstChild.style.transform = '';
  $('stick').hidden = false;
  started = true;
  if (!active) run();
};
field.onpointermove = (e) => {
  if (pointer?.id !== e.pointerId) return;
  const x = e.clientX - pointer.x,
    y = e.clientY - pointer.y,
    d = Math.max(32, Math.hypot(x, y));
  move = { x: x / d, y: y / d };
  $('stick').firstChild.style.transform = 'translate(' + move.x * 32 + 'px,' + move.y * 32 + 'px)';
};
field.onpointerup =
  field.onpointercancel =
  field.onlostpointercapture =
    (e) => {
      if (pointer?.id === e.pointerId) {
        pointer = null;
        move = { x: 0, y: 0 };
        $('stick').hidden = true;
      }
    };
panel.oncancel = (e) => {
  e.preventDefault();
  (
    panel.querySelector('#resume,#back') ||
    (panel.querySelector('#ban:not(:disabled)')?.textContent === '그만 빼기' && $('ban'))
  )?.click();
};
document.addEventListener('keydown', (e) => {
  if (!$('home').hidden || stage === 7 || e.altKey || e.metaKey || e.ctrlKey) return;
  const key = e.key.toLowerCase();
  if (panel.open) {
    if (!e.repeat && /^[123]$/.test(key)) list('.offer')[+key - 1]?.click();
    return;
  }
  if (key === 'escape') {
    e.preventDefault();
    pauseGame();
    return;
  }
  if (['a', 's', 'd', 'w', 'arrowleft', 'arrowright', 'arrowdown', 'arrowup'].includes(key)) {
    e.preventDefault();
    if (!e.repeat) {
      field.focus({ preventScroll: true });
      held.add(key);
      started = true;
      if (!active) run();
    }
    return;
  }
  if (e.repeat) return;
  const id = { ' ': 'dash', q: 'support', e: 'interact' }[key];
  if (id && !(key === ' ' && e.target.matches('button:focus-visible'))) {
    e.preventDefault();
    use(id);
  }
});
document.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
function loseFocus() {
  clearMove();
  if (active) pauseGame();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) loseFocus();
});
window.addEventListener('blur', loseFocus);
window.addEventListener('resize', loseFocus);
scene(7);
home();
$('ready').textContent = '진화 돌파';
for (const b of list('[data-open]')) b.disabled = false;
if (location.hash === '#evolution') scene(10);
document.activeElement?.blur();
requestAnimationFrame(loop);
