import { createRun, spawnEnemy, step, weapon, choose, nearby, summonBoss } from './model.js';
import { sheet } from '../mission/art.js';
import { createRenderer } from './render.js';
const $ = (id) => document.getElementById(id);
const list = (q) => Array.from(document.querySelectorAll(q));
const art = {};
await Promise.all(
  Object.entries(globalThis.framesArt).map(async ([name, src]) => {
    const im = new Image();
    im.src = src;
    await im.decode();
    const key = name.split('-')[0];
    if (key === 'coast') art.coastArmor = im;
    else if (key === 'front') art.materials = im;
    else if (key === 'field') art.kit = im;
    else art[key] = sheet(im);
  }),
);
const scenes = {
  3: ['첫 대원 · 앞', '첫 대원 · 뒤', '둘째 대원 · 앞', '둘째 대원 · 뒤', '피격과 XP'],
  4: ['편대', '혼전'],
  5: ['접근 전', '보급 앞', '지나친 뒤'],
  6: ['화염', '로켓', '교차 공격', '진화 화염', '연계 폭발', '보스 돌진'],
};
const labels = {
  3: ['72 · 기본', '72 · 윤곽'],
  4: ['공유 동작', '돌격 자세'],
  5: ['상시 이름표', '깃발 · 근접 안내'],
  6: ['기존 효과', '타격 · 위험 분리'],
};
const notes = {
  3: '무리 속 대원의 머리와 발을 찾아보세요. 앞뒤 동작과 흑백 화면에서도 윤곽을 비교할 수 있습니다.',
  4: '위에서부터 일반병, 돌격병, 방패병, 정예병입니다. 재생하면 돌격병이 빠르게 좁혀 옵니다.',
  5: '해안에서는 노란 깃발을 찾아보세요. 보급대에 닿을 때만 무료 보급 안내가 나타납니다.',
  6: '화염이 닿는 방향과 로켓이 터진 지점을 비교하세요. 눈금이 있는 원과 붉은 탄은 피할 대상입니다.',
};
let stage = 3,
  variant = 0,
  frame = 0,
  playing = false,
  limit = 240,
  side = 1,
  s,
  screen = 390;
const opt = [{}, {}],
  renderers = list('canvas').map((c, i) => createRenderer(c, art, opt[i]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('less').setAttribute('aria-pressed', String(reduced));
const pressed = (id) => $(id).getAttribute('aria-pressed') === 'true';
const set = (el, val) => el.setAttribute('aria-pressed', String(val));
function add(kind, x, y) {
  const e = spawnEnemy(s, kind, { x: s.player.x + x, y: s.player.y + y });
  e.dir = Math.atan2(-y, -x);
  return e;
}
function group(x, y, count, cols, kind = 'infantry') {
  for (let i = 0; i < count; i++)
    add(kind, x + (i % cols) * 35 + Math.sin(i * 5) * 6, y + Math.floor(i / cols) * 36 + Math.cos(i * 3) * 6);
}
function init() {
  frame = 0;
  s = createRun(16, stage === 3 && variant >= 2 ? 'fio' : 'marco');
  const width = screen === 1280 ? 1100 : 580;
  const height = { 320: 568, 390: 844, 1280: 800 }[screen];
  s.view = { width, height: (width * height) / screen };
  s.stageTime = s.t = 12;
  s.landingGroups = 3;
  s.status = 'playing';
  s.player.invincible = 0;
  s.weapons = [weapon('H')];
  const p = s.player;
  if (stage !== 5) {
    s.props = [];
    s.drops = [];
    s.sites = [];
    p.x = 550;
    p.y = 1830;
  }
  if (stage === 3) {
    p.moveAngle = variant % 2 ? -Math.PI / 2 : Math.PI / 2;
    p.dir = 0;
    p.moving = true;
    if (variant === 4) {
      p.invincible = 0.6;
      for (const [dx, dy] of [
        [-19, -2],
        [23, 4],
        [7, -78],
      ])
        s.drops.push({ type: 'xp', x: p.x + dx, y: p.y + dy, value: 1, expires: 99 });
      s.effects.push({ kind: 'hurt', x: p.x, y: p.y, life: 0.3, maxLife: 0.3 });
    }
    group(-93, -65, 6, 3);
    group(54, -20, 4, 2);
    group(-69, 39, 2, 2);
  } else if (stage === 4) {
    if (!variant) {
      for (const [i, kind] of ['infantry', 'runner', 'shield', 'elite'].entries()) {
        for (const x of [-200, -150, 150, 200]) add(kind, x, -153 + i * 104);
      }
    } else {
      group(-197, -138, 12, 4);
      group(100, 7, 9, 3);
      group(-180, 92, 4, 2, 'shield');
      for (const [x, y] of [
        [126, -136],
        [-176, 27],
        [30, 213],
      ])
        add('runner', x, y);
      add('elite', 80, -182);
    }
    s.weapons[0].cooldown = 30;
  } else if (stage === 5) {
    p.x = [565, 451, 455][variant];
    p.y = [3105, 2988, 3162][variant];
    group(366 - p.x, 2760 - p.y, 12, 4);
    group(559 - p.x, 2855 - p.y, 8, 4);
    group(666 - p.x, 2960 - p.y, 8, 4);
    group(482 - p.x, 3155 - p.y, 5, 2);
    group(318 - p.x, 3008 - p.y, 4, 2);
    for (const [x, y] of [
      [411, 3080],
      [395, 3094],
      [408, 3108],
      [553, 3016],
      [569, 3030],
      [586, 3025],
      [466, 2906],
    ])
      s.drops.push({ x, y, type: 'xp', value: 1, born: 11, expires: 1e12 });
  } else {
    const gun = (id) => ({ ...weapon(id), level: variant >= 3 ? 6 : 1, evolved: variant >= 3 });
    s.weapons = (
      variant === 0 || variant === 3
        ? ['F']
        : variant === 1
          ? ['R']
          : variant === 4
            ? ['F', 'R']
            : ['F', 'R', 'H']
    ).map(gun);
    if (variant === 4) s.fusion = 'thermobaric';
    group(94, -65, 16, 4);
    group(-230, -202, 9, 3);
    group(-160, 148, 9, 3);
    group(82, 188, 6, 3);
    if (variant === 5) {
      summonBoss(s);
      Object.assign(s.boss, { warmup: 0, cooldown: 0.08, cycle: 2 });
    }
    if (variant === 2) {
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
    }
  }
}
function next() {
  frame++;
  const p = s.player;
  if (stage === 3) {
    s.t += 1 / 60;
    p.y += variant % 2 ? -0.34 : 0.34;
    p.invincible = Math.max(0, p.invincible - 1 / 60);
    for (const f of s.effects) f.life -= 1 / 60;
    s.effects = s.effects.filter((f) => f.life > 0);
  } else if (stage === 5) {
    s.t += 1 / 60;
    p.moving = true;
    p.x += variant === 0 ? -0.88 : 0.54;
    p.y += variant === 0 ? -0.78 : 0.74;
    p.moveAngle = variant === 0 ? -2.4 : 0.93;
    p.dir = p.moveAngle;
  } else {
    step(s, 1 / 60, stage === 6 && frame > 65 ? { x: -0.3, y: 0.62 } : {});
    if (s.status === 'choice' && s.overlay.type === 'level') choose(s, 0);
    s.events.length = 0;
  }
}
function draw() {
  const less = pressed('less');
  let i = 0;
  for (const renderer of renderers) {
    const cfg = opt[i];
    cfg.pass = stage - 1 + i;
    cfg.w = screen;
    cfg.h = { 320: 568, 390: 844, 1280: 800 }[screen];
    renderer.draw(s, { reduced: less });
    if (stage === 5 && nearby(s)?.type === 'supply') {
      const ctx = list('canvas')[i].getContext('2d');
      ctx.save();
      ctx.resetTransform();
      const wide = screen === 1280;
      ctx.font = wide ? 'bold 21px system-ui' : 'bold 14px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#172633';
      ctx.fillRect(
        screen / 2 - (wide ? 113 : 78),
        cfg.h - (wide ? 87 : 76),
        wide ? 226 : 156,
        wide ? 58 : 44,
      );
      ctx.fillStyle = '#ffda87';
      ctx.fillText('보급 열기 · 무료', screen / 2, cfg.h - 49);
      ctx.restore();
    }
    i++;
  }
  $('timeline').value = frame;
  $('time').value = (frame / 60).toFixed(2) + 's';
  const count = s.enemies.length;
  $('readout').textContent =
    '01–0' +
    stage +
    '　/　' +
    scenes[stage][variant] +
    '　·　적 ' +
    count +
    '명' +
    (stage === 6 ? '　·　HP ' + s.player.hp : '');
}
let raf;
function pause() {
  cancelAnimationFrame(raf);
  playing = false;
  $('play').textContent = '재생';
}
function seek(f) {
  pause();
  init();
  while (frame < f) next();
  draw();
}
function select(st, v = 0) {
  stage = st;
  variant = v;
  screen = Number($('screen').value);
  limit = { 3: 120, 4: 108, 5: 180, 6: v === 3 || v === 4 ? 900 : 240 }[stage];
  $('timeline').max = limit;
  const ratio = screen / { 320: 568, 390: 844, 1280: 800 }[screen];
  $('views').style.setProperty('--width', screen + 'px');
  $('views').style.setProperty('--ratio', ratio);
  $('before').textContent = labels[stage][0];
  $('after').textContent = labels[stage][1];
  $('note').textContent =
    stage === 6 && (variant === 3 || variant === 4)
      ? '진화·연계 장비를 갖춘 상태에서 15초간 재생합니다. 적과 XP가 다시 보이는 순간을 비교하세요.'
      : stage === 6 && variant === 5
        ? '보스가 돌진할 때 예고선 양쪽의 빈 공간을 확인하세요.'
        : stage === 6 && variant !== 2
          ? '피격이 시작되는 순간부터 잔상이 사라질 때까지 한 프레임씩 확인할 수 있습니다.'
          : stage === 4 && variant
            ? '뒤로 뻗은 천과 기울어진 몸을 따라 돌격병 셋을 찾아보세요.'
            : notes[stage];
  for (const b of list('[data-stage]')) set(b, +b.dataset.stage === stage);
  if ($('choices').dataset.stageNo !== String(stage)) {
    $('choices').dataset.stageNo = stage;
    $('choices').replaceChildren();
    scenes[stage].forEach((name, j) => {
      const b = document.createElement('button');
      b.textContent = name;
      b.dataset.choice = j;
      b.onclick = () => select(stage, j);
      $('choices').append(b);
    });
  }
  for (const b of list('[data-choice]')) set(b, +b.dataset.choice === v);
  seek(stage === 6 ? [9, 16, 20, 9, 16, 32][v] : 0);
}
let last,
  acc = 0;
function play() {
  if (playing) return pause();
  if (frame >= limit) seek(0);
  last = performance.now();
  acc = 0;
  playing = true;
  $('play').textContent = '정지';
  raf = requestAnimationFrame(loop);
}
function loop(t) {
  if (!playing) return;
  acc += Math.max(0, Math.min(0.1, (t - last) / 1000));
  last = t;
  while (acc >= 1 / 60 && frame < limit) {
    next();
    acc -= 1 / 60;
  }
  draw();
  if (frame >= limit) return pause();
  raf = requestAnimationFrame(loop);
}
function pane(i) {
  side = i;
  list('figure').forEach((f, j) => f.classList.toggle('show', j === i));
  for (const b of list('[data-ab]')) set(b, +b.dataset.ab === side);
}
for (const b of list('[data-stage]')) b.onclick = () => select(+b.dataset.stage);
for (const b of list('[data-ab]')) b.onclick = () => pane(+b.dataset.ab);
for (const id of ['gray', 'less', 'zoom'])
  $(id).onclick = () => {
    set($(id), !pressed(id));
    $('views').classList.toggle('gray', pressed('gray'));
    $('views').classList.toggle('zoom', pressed('zoom'));
    draw();
  };
$('screen').onchange = () => select(stage, variant);
$('play').onclick = play;
$('play').disabled = false;
$('reset').onclick = () => seek(0);
$('timeline').oninput = (e) => seek(Number(e.target.value));
for (const c of list('canvas')) c.onclick = play;
window.addEventListener('keydown', (e) => {
  if (e.target.matches('select,input')) return;
  if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    seek(Math.max(0, Math.min(limit, frame + (e.key === 'ArrowRight' ? 1 : -1))));
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
pane(1);
select(3);
// Test-only access in a local copy. The board never reads the player's saves.
if (location.hash === '#check')
  window.lab = {
    select,
    seek,
    init,
    next,
    draw,
    get state() {
      return s;
    },
    get frame() {
      return frame;
    },
    get playing() {
      return playing;
    },
    drawOne(i) {
      renderers[i].draw(s, { reduced: pressed('less') });
    },
  };
