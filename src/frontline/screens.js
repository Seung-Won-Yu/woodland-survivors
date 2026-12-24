// Menus outside the fight. Each function turns saved state into markup and changes nothing.
import { BOSSES, CAPTURES, DOCTRINES, FORMS, GRADES, GUNS, HEROES, LINKS, RELICS, SKIES, STAGES, TACTICS, VERSION, enlisted, skyName } from './data.js';
import { DOCK, skies, stats } from './model.js';
import { orderList } from './orders.js';
import { researchOptions } from './profile.js';
import { SITE_STYLE, mapSiteSymbol, relicImpact } from './presentation.js';
import { attackPreview, formPlan, icon, mark, weaponArt } from './icons.js';
import { captureIcon, recovered } from './capture-art.js';
import { fusionLine, fusionName, gunLine } from './cards.js';
import { clock, esc, josa } from './text.js';

const face = (id) => `<span class="face face-${id}" aria-hidden="true"></span>`;
const REGION = STAGES.map((name) => name.split(' ')[0]);
const names = (weapons) => weapons.map((w) => GUNS[w.id].name).join(' + ');
const kills = (run) => run.counts.kills.reduce((n, k) => n + k, 0);
const canStart = (profile) => profile.stats.weapons.length >= 2;

function shell(title, body, { back = 'home', side = '', wide = false, foot = '' } = {}) {
  return `<section class="sheet plate detail-sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="panel-title"><header><h1 id="panel-title">${title}</h1><span class="side">${side}<button class="close" data-action="${back}" aria-label="닫기">×</button></span></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`;
}
export const confirm = (title, text, action, label, back) =>
  shell(title, `<p>${text}</p>`, {
    back,
    foot: `<button class="primary" data-action="${action}">${label}</button>`,
  });

function gradePicker(profile) {
  const g = GRADES[profile.grade];
  return `<div class="grade"><div class="grades" role="group" aria-label="작전 등급">${GRADES.map(
    (x, i) =>
      `<button data-grade="${i}" aria-pressed="${i === profile.grade}" ${i > profile.gradeOpen ? `disabled aria-label="${x.name}, 앞 등급을 완수하면 열려요"` : ''}>${i > profile.gradeOpen ? mark('lock') : x.name}</button>`,
  ).join('')}</div><small>${g.note}${g.pay > 1 ? ` · 크레딧 ×${g.pay}` : ''}</small></div>`;
}
// The sortie at a glance: the three fronts, the weather waiting over them and the order in hand.
const ahead = (profile) => (profile.active ? profile.active.skies || [] : skies(profile.sequence + 1));
const cleared = (profile, i) => profile.unlocks.includes(['coast_clear', 'rail_clear', 'harbor_clear'][i]);
function mission(profile) {
  const weather = ahead(profile),
    [first] = orderList(profile);
  return `<button class="mission" data-action="briefing" aria-label="작전 보기"><span class="fronts">${REGION.map(
    (name, i) =>
      `<span class="front-pic front-${i}${cleared(profile, i) ? ' done' : ''}">${weather[i] ? icon(weather[i], 24) : ''}<b>${name}</b></span>`,
  ).join('')}</span>${first ? `<span class="order-line">${icon('order', 24)}<span>${first.text}</span><b>+${first.pay} C</b></span>` : ''}</button>`;
}
export function briefing(profile) {
  const weather = ahead(profile);
  return shell(
    '작전',
    `<ol class="fronts-wide">${STAGES.map(
      (name, i) =>
        `<li><span class="front-pic front-${i}">${cleared(profile, i) ? '<em class="stamp">격파</em>' : ''}</span><span><b>${name}</b><small>${
          weather[i] ? `${icon(weather[i], 24)}${skyName(weather[i], i)} · ${SKIES[weather[i]].line}` : `${icon('clear', 24)}맑음`
        }</small></span></li>`,
    ).join('')}</ol>
    <section class="orders"><h2>지령</h2><ul class="order-list">${orderList(profile)
      .map((o) => `<li>${icon('order')}<b>${o.text}</b><span>+${o.pay} C</span></li>`)
      .join('')}</ul><p class="hint">한 판 안에 해내면 돼요. 완수하면 다음 지령이 와요</p>${Object.entries(HEROES)
      .filter(([id]) => !enlisted(id, profile.orders.medals))
      .map(
        ([id, h]) =>
          `<div class="recruit">${face(id)}<span><b>${h.name}</b><small>지령 ${h.medals}개를 완수하면 합류해요</small></span><b>${profile.orders.medals}/${h.medals}</b></div>`,
      )
      .join('')}</section>`,
    { wide: true, side: `<b class="credits">${icon('medal')}${profile.orders.medals}</b>` },
  );
}

export function lobby(profile, hero) {
  const active = profile.active,
    h = HEROES[hero],
    news = researchOptions(profile).some(
      (x) => x.eligible && !profile.research.includes(x.id) && profile.credits >= x.cost,
    );
  const choose = active
    ? `<p class="resume-note trim">${STAGES[active.stage]} · Lv.${active.level} · ${clock(active.t)}</p>
      <button class="primary" data-action="continue">전투 계속 <span>▶</span></button>
      <button class="minor-button" data-action="replace-run">정산하고 새로 출격하기</button>`
    : `<div class="hero-switch" role="group" aria-label="출전 대원">${Object.entries(HEROES)
        .map(
          ([id, x]) =>
            enlisted(id, profile.orders.medals)
              ? `<button data-hero="${id}" aria-pressed="${id === hero}">${face(id)}${x.name}</button>`
              : `<button class="away" data-action="briefing" aria-label="${x.name}, 지령 ${x.medals}개를 완수하면 합류해요">${face(id)}<span>${icon('order', 24)}${profile.orders.medals}/${x.medals}</span></button>`,
        )
        .join('')}</div>
      ${mission(profile)}${profile.gradeOpen ? gradePicker(profile) : ''}
      <button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장으로 출격' : '출격'} <span>▶</span></button>`;
  return `<section class="lobby" aria-label="출격 준비"><header><b class="logo shout">RIFT</b><span class="trim"><b class="credits">${icon('credit')}${profile.credits.toLocaleString()}</b><button data-action="settings">설정</button></span></header>
    <div class="operator-display"><div class="operator-image ${hero}" role="img" aria-label="${h.name}"></div><div class="floor-mark"></div></div>
    <div class="launch-panel"><div class="who-line"><h1 class="shout">${h.name}</h1><p class="role">${h.role}</p></div>${choose}
      <nav class="lobby-nav" aria-label="준비 메뉴"><button data-action="loadout">${icon('rifle')}무장</button><button data-action="research">${icon('growth_wrench')}연구${news ? '<i class="notification-dot"></i>' : ''}</button><button data-action="records">${icon('medal')}기록</button><a href="./training.html">${icon('target')}훈련장</a></nav></div>
    <span class="build-version">${VERSION}<span> · 사격은 자동이에요. 움직이며 XP를 모으세요</span></span></section>`;
}

const starting = (profile, hero, starter) => (canStart(profile) && starter ? starter : HEROES[hero].gun);
function starterButtons(profile, hero, starter) {
  const chosen = starting(profile, hero, starter),
    guns = [...new Set([HEROES[hero].gun, 'H', 'F', 'R'])].slice(0, 4);
  return `<div class="starting-guns" role="group" aria-label="시작 무기" style="--n:${guns.length}">${guns
    .map(
      (id) =>
        `<button data-starter="${id}" aria-pressed="${chosen === id}" ${canStart(profile) || chosen === id ? '' : 'disabled'}>${weaponArt(id)}<span>${GUNS[id].name}</span></button>`,
    )
    .join('')}</div>`;
}
// Ten notches against the strongest gun of that column, so two guns can be compared at a glance.
const TOP = { damage: 32, frequency: 5, range: 320 };
const gauge = (name, value, top) =>
  `<div><dt>${name}</dt><dd style="--fill:${10 * Math.max(1, Math.round((10 * value) / top))}%"></dd></div>`;
export function loadout(profile, hero, starter) {
  const h = HEROES[hero],
    id = starting(profile, hero, starter),
    g = GUNS[id],
    seen = Math.min(2, profile.stats.weapons.length),
    pairs = LINKS.filter((link) => link.slice(0, 2).includes(id));
  return shell(
    '무장',
    `<div class="columns bench"><section>
      <div class="bench-gun" data-gear="${id}"><span class="kit-window" aria-hidden="true">${attackPreview(id)}${weaponArt(id)}</span>
        <div><h2>${g.name}</h2><p>${gunLine(id)}</p><dl class="gauges">${gauge('피해', g.damage, TOP.damage)}${gauge('연사', g.frequency, TOP.frequency)}${gauge('사거리', g.range, TOP.range)}</dl></div></div>
      ${starterButtons(profile, hero, starter)}
      ${canStart(profile) ? '' : `<p class="hint">무기를 두 종류 써 보면 고를 수 있어요 · ${seen}/2</p>`}
      <ul class="branches">${FORMS[id]
        .map((f, i) => `<li>${formPlan(id, i)}<span><small>L6 진화</small><b>${f.name}</b><small>${f.line}</small></span></li>`)
        .join('')}${pairs
        .map(
          ([a, b, link, name]) =>
            `<li><span class="pair">${weaponArt(a === id ? b : a)}</span><span><small>${josa(GUNS[a === id ? b : a].name, '과/와')} 합체</small><b>${name}</b><small>${fusionLine(link)}</small></span></li>`,
        )
        .join('')}</ul></section>
    <section class="who-card"><div class="who-art"><span class="operator-image ${hero}" role="img" aria-label="${h.name}"></span></div><h2>${h.name}<small>${h.trait}</small></h2><ul class="how">${h.how.map((line) => `<li>${line}</li>`).join('')}</ul></section></div>`,
    { wide: true },
  );
}

const GROUPS = { capture: '노획 도안', supply: '보급과 훈련', relic: '전리품' };
const RESEARCH_ICON = { supply_control: 'growth_wrench', early_tactic: 'order', field_dressing: 'combat_bandage', third_tactic: 'hunter' };
const researchArt = (r) =>
  captureIcon(r.id) || (r.id === 'laser_pool' ? weaponArt('L') : icon(RESEARCH_ICON[r.id] || r.id));
function researchState(profile, r) {
  const owned = profile.research.includes(r.id),
    ready = r.eligible && !owned;
  return { owned, ready, short: ready && profile.credits < r.cost };
}
// The bench: one drawing on the table, every other drawing on the shelf below it.
export function research(profile, picked) {
  const list = researchOptions(profile),
    at = (test) => list.find((r) => test(researchState(profile, r), r));
  const r =
    list.find((x) => x.id === picked) ||
    at((s) => s.ready && !s.short) ||
    at((s) => s.ready) ||
    at((s, x) => !s.owned && x.progress) ||
    list[0];
  const { owned, ready, short } = researchState(profile, r),
    [have, need] = (!r.eligible && r.progress) || [],
    capture = CAPTURES.some((c) => c.id === r.id);
  const status = owned
    ? '연구를 마쳤어요'
    : ready
      ? profile.active
        ? '진행 중인 판을 정산하면 연구할 수 있어요'
        : short
          ? `${r.cost - profile.credits} C 더 필요해요`
          : ''
      : `${r.requirement}${need ? ` · ${Math.min(have, need).toLocaleString()}/${need.toLocaleString()}` : ''}`;
  const button = !owned
    ? `<button class="primary" data-research="${r.id}" ${!ready || short || profile.active ? 'disabled' : ''}>${ready ? '연구' : `${mark('lock')}잠김`}<span>${r.cost} C</span></button>`
    : capture
      ? `<button class="reserve" data-reserve="${r.id}" aria-pressed="${profile.reserved === r.id}">${profile.reserved === r.id ? '첫 보급에 나와요 ✓' : '첫 보급에 넣기'}</button>`
      : '';
  return shell(
    '연구',
    `<section class="bench-item${ready || owned ? '' : ' locked'}"><span class="kit-window" aria-hidden="true">${researchArt(r)}</span>
      <div><h2>${r.name}</h2><p>${recovered[r.id]?.[2] ?? r.desc}</p>${status ? `<small class="${owned ? 'ok' : ''}">${status}</small>` : ''}${need ? `<i class="meter" style="--fill:${Math.min(100, (100 * have) / need).toFixed(0)}%"></i>` : ''}${button}</div></section>
    ${Object.entries(GROUPS)
      .map(([id, name]) => {
        const group = list.filter((x) => x.group === id);
        return `<section class="shelf"><h2>${name}</h2><div>${group
          .map((x) => {
            const s = researchState(profile, x);
            return `<button data-pick="${x.id}" class="${s.owned ? 'owned' : s.ready ? 'ready' : 'locked'}" aria-pressed="${x === r}"><span class="art">${researchArt(x)}</span><b>${x.name.replace(' 도안', '')}</b><small>${s.owned ? '완료' : s.ready ? `${x.cost} C` : x.progress ? `${Math.min(100, Math.floor((100 * x.progress[0]) / x.progress[1]))}%` : '잠김'}</small></button>`;
          })
          .join('')}</div></section>`;
      })
      .join('')}`,
    { wide: true, side: `<b class="credits">${icon('credit')}${profile.credits.toLocaleString()}</b>` },
  );
}

// The wall. Guns hang where they belong; the ones never fired are only an outline in the light.
function wallGun(profile, id) {
  const { stats: s } = profile,
    used = s.weapons.includes(id) || FORMS[id].some((_, i) => s.forms.includes(id + i));
  return `<li class="${used ? 'known' : ''}"><span class="kit-window" aria-hidden="true">${weaponArt(id)}</span><b>${GUNS[id].name}</b>
    <span class="plans">${FORMS[id]
      .map((f, i) =>
        s.forms.includes(id + i)
          ? `<span>${formPlan(id, i)}<small>${f.name}</small></span>`
          : `<span class="blank"><i>?</i><small>L6 진화</small></span>`,
      )
      .join('')}</span></li>`;
}
const wallSet = ([known, art, name, how]) =>
  `<li class="${known ? 'known' : ''}"><span class="kit-window" aria-hidden="true">${art}</span><b>${name}</b><small>${how}</small></li>`;
export function records(profile) {
  const { stats: s } = profile,
    best = GRADES[profile.topGrade]?.name || '-';
  return shell(
    '기록',
    `<dl class="tally"><div><dt>최고 점수</dt><dd>${profile.best.toLocaleString()}</dd></div><div><dt>작전 완수</dt><dd>${profile.wins}</dd></div><div><dt>최고 등급</dt><dd>${best}</dd></div><div><dt>지령 완수</dt><dd>${profile.orders.medals}</dd></div></dl>
    <section><h2>무기</h2><ul class="wall">${['H', 'F', 'R', 'S', 'D', 'L'].map((id) => wallGun(profile, id)).join('')}</ul></section>
    <section><h2>합체와 노획</h2><ul class="wall trophies">${[
      ...LINKS.map(([a, b, id]) => [s.fusions.includes(id), weaponArt(a) + weaponArt(b), fusionName(id), `${GUNS[a].name} + ${GUNS[b].name}`]),
      ...CAPTURES.map((c, i) => [profile.unlocks.includes(c.id), captureIcon(c.id), recovered[c.id][0], `${BOSSES[i]} 노획`]),
    ]
      .map(wallSet)
      .join('')}</ul></section>
    <section><h2>최근 출격</h2>${
      profile.recent.length
        ? `<ol class="record-list">${profile.recent
            .map(
              (r) =>
                `<li>${face(HEROES[r.operator] ? r.operator : 'hajin')}<span><b class="${r.won ? 'won' : ''}">${r.won ? '작전 완수' : r.extracted ? `${REGION[r.stage]}에서 귀환` : `${REGION[r.stage]}에서 쓰러짐`}</b><small>${r.grade ? `${GRADES[r.grade].name} · ` : ''}${clock(r.seconds)}${r.fusion ? ` · ${fusionName(r.fusion)}` : ''}</small></span><span class="score-cell"><b>${r.kills.toLocaleString()} KO</b><small>+${r.credits} C</small></span></li>`,
            )
            .join('')}</ol>`
        : '<p class="hint">첫 출격을 다녀오면 여기에 남아요</p>'
    }</section>`,
    { wide: true },
  );
}

const toggle = (id, name, on, note = '') =>
  `<label class="setting"><span><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span><input type="checkbox" role="switch" data-setting="${id}" ${on ? 'checked' : ''}></label>`;
const switches = (profile, { haptics }) =>
  `<div class="settings">${toggle('sound', '소리', profile.settings.sound)}${toggle('music', '음악', profile.settings.music, '소리를 켜야 들려요')}${haptics ? toggle('haptics', '진동', profile.settings.haptics, '맞거나 보스를 잡을 때') : ''}${toggle('reduced', '움직임 줄이기', profile.settings.reduced, '흔들림과 번쩍임을 줄여요')}</div>`;
const KEYS = [
  ['WASD', '이동'],
  ['SPACE', '회피'],
  ['Q', '지원'],
  ['E', '상자·보급 열기'],
  ['G', '병기 개조'],
  ['ESC', '잠시 멈춤'],
];
const SLIP = '조준한 공격을 회피로 피하면 지원이 더 빨리 차요';
const controlsHelp = (touch) =>
  touch
    ? `<ul class="how"><li>왼손으로 스틱을 끌어 이동해요</li><li>오른손으로 회피와 지원을 눌러요</li><li>${SLIP}</li></ul>`
    : `<dl class="keys">${KEYS.map(([k, v]) => `<div><dt><kbd>${k}</kbd></dt><dd>${v}</dd></div>`).join('')}</dl><p class="hint">${SLIP}</p>`;
export const settings = (profile, device) =>
  shell('설정', `${switches(profile, device)}<h2>조작</h2>${controlsHelp(device.touch)}<p class="hint">설정과 기록은 이 브라우저에만 남아요</p>`);

function fieldMap(run) {
  const here = (x, y, fill, size = 65) =>
    `<circle cx="${x}" cy="${y}" r="${size}" fill="${fill}" stroke="#18252c" stroke-width="30"/>`;
  const sites = run.sites.filter((o) => !o.used && mapSiteSymbol(o));
  const legend = [...new Set(sites.map((o) => o.type))];
  return `<figure class="field-map"><svg viewBox="0 0 4800 3600" role="img" aria-label="${STAGES[run.stage]} 지도"><rect width="4800" height="3600" fill="#2b444c"/>${
    run.harbor && !run.harbor.secured && run.phase === 'field'
      ? `<circle cx="${DOCK.x}" cy="${DOCK.y}" r="${DOCK.radius}" stroke="#ffce86" stroke-width="35" fill="none"/>`
      : ''
  }${
    run.rail
      ? '<path d="M2400 3050L1900 2600V1700L2400 900" stroke="#ffb051" stroke-width="42" fill="none"/><path d="M2400 3050L2800 2600V1700L2400 900" stroke="#73e4ee" stroke-width="42" fill="none"/>'
      : ''
  }${sites.map(mapSiteSymbol).join('')}${
    run.gate ? `<rect x="${run.gate.x - 60}" y="${run.gate.y - 60}" width="120" height="120" fill="#9ae0c9"/>` : ''
  }${here(run.player.x, run.player.y, '#fff2cd', 80)}</svg>
  <figcaption><span><i class="you"></i>나</span>${legend
    .map((type) => `<span><svg viewBox="-100 -100 200 200" aria-hidden="true">${mapSiteSymbol({ type, x: 0, y: 0 })}</svg>${SITE_STYLE[type].name}</span>`)
    .join('')}</figcaption></figure>`;
}
export function pause(run, profile, device) {
  const weapons = run.weapons
    .map((w) => {
      const v = stats(run, w);
      return `<li>${weaponArt(w.id)}<span><b>${GUNS[w.id].name} <span class="step">L${w.level}</span></b><small>${w.evolved ? '진화' : `진화까지 ${6 - w.level}번`}${w.overcharged ? ' · 과충전' : ''}</small></span><span class="score-cell"><b>${Math.round(v.damage)}</b><small>초당 ${v.frequency.toFixed(1)}회</small></span></li>`;
    })
    .join('');
  const relics = Object.entries(run.relics)
    .map(([id, n]) => {
      const r = RELICS.find((r) => r.id === id);
      return `<li>${icon(id)}<span><b>${r.name}${n > 1 ? ` ×${n}` : ''}</b><small>${relicImpact(run, id) || r.effect}</small></span></li>`;
    })
    .join('');
  const doctrines = Object.entries(run.doctrines)
    .map(([id, n]) => `<span>${icon(id)}${DOCTRINES[id].name} L${n}</span>`)
    .join('');
  const tactics = (run.tactics || [])
    .map((id) => `<li>${icon(id)}<span><b>${TACTICS[id].name}</b><small>${TACTICS[id].line}</small></span></li>`)
    .join('');
  const residual = run.gate && !run.residualDone && !run.residual && run.threat < 6;
  return shell(
    '잠시 멈춤',
    `<p class="where">${run.stage + 1} · ${STAGES[run.stage]}${run.grade ? ` · ${GRADES[run.grade].name}` : ''}<span>Lv.${run.level}</span><span>${run.gold} G</span>${run.threat ? `<span>위협 ${run.threat}</span>` : ''}</p>
    <div class="columns"><section><h2>무기 <small>${run.weapons.length}/3</small></h2><ul class="gear">${weapons}${
      run.capture
        ? `<li>${captureIcon(run.capture.id)}<span><b>${recovered[run.capture.id][0]}</b><small>${recovered[run.capture.id][2]}</small></span></li>`
        : ''
    }</ul>${run.fusion ? `<p class="hint">${fusionName(run.fusion)} · ${fusionLine(run.fusion)}</p>` : ''}
      ${tactics ? `<h2>전술</h2><ul class="gear">${tactics}</ul>` : ''}<h2>전리품</h2>${relics ? `<ul class="gear">${relics}</ul>` : '<p class="hint">상자를 열거나 정예를 잡으면 나와요</p>'}${doctrines ? `<p class="chips">${doctrines}</p>` : ''}</section>
    <section><h2>지도</h2>${fieldMap(run)}${switches(profile, device)}<h2>조작</h2>${controlsHelp(device.touch)}</section></div>`,
    {
      back: 'resume',
      wide: true,
      foot: `<button data-action="retreat">정산하고 귀환</button>${residual ? '<button data-action="residual">잔류 도전 · 위협 +1</button>' : ''}<button class="primary" data-action="resume">전투 계속 <span>▶</span></button>`,
    },
  );
}

const kits = () => `<div class="sortie-kits">
    <button data-kit="F">${weaponArt('F')}<span>화염방사기 + 탄화 촉매<small>불붙은 적이 쓰러지면 폭발해요</small></span><b>▶</b></button>
    <button data-kit="R">${weaponArt('R')}<span>로켓 + 분열 신관<small>로켓이 터지면 파편이 갈라져요</small></span><b>▶</b></button>
  </div>`;
export const kitScreen = (profile) =>
  shell(
    '희귀 무장',
    `<p>고르는 즉시 출격해요. ${profile.harborPass}번 남았어요.</p>${kits()}`,
    { foot: '<button data-action="keep-kit">아껴 두고 기본 무장으로 출격</button>' },
  );

const tally = (run) =>
  `<dl class="tally"><div><dt>KO</dt><dd>${kills(run).toLocaleString()}</dd></div><div><dt>점수</dt><dd>${run.counts.score.toLocaleString()}</dd></div><div><dt>연속</dt><dd>${run.counts.streak || 0}</dd></div><div class="pay"><dt>크레딧</dt><dd>+${run.payout}</dd></div></dl>`;
// The one fact that makes the next sortie worth starting.
function nearMiss(s, record) {
  if (s.won) return '보스는 잡았지만 돌아오지 못했어요';
  if (s.counts.score > record && record) return '최고 점수를 새로 썼어요';
  if (s.extracted) return '모은 것을 모두 챙겨 왔어요';
  if (s.boss) return `${BOSSES[s.stage]} 체력이 ${Math.max(1, Math.ceil((100 * s.boss.hp) / s.boss.maxHp))}% 남았어요`;
  const next = s.weapons.filter((w) => !w.evolved && w.level >= 3).sort((a, b) => b.level - a.level)[0];
  if (s.gate) return s.stage < 2 ? `다음 전선은 ${s.stage ? '항구' : '철도'}예요` : '귀환 게이트가 열려 있었어요';
  if (next) return `${GUNS[next.id].name} 진화까지 ${6 - next.level}레벨 남았어요`;
  return s.weapons.some((w) => w.evolved) ? '무기가 진화했어요. 다음엔 보스를 불러 보세요' : '같은 무기를 L6까지 키우면 진화해요';
}
function goal(profile, fresh) {
  const next =
    fresh ||
    researchOptions(profile)
      .filter((x) => x.eligible && !profile.research.includes(x.id))
      .sort((a, b) => a.cost - b.cost)[0];
  if (!next) return '';
  const ready = profile.credits >= next.cost;
  return `<button class="goal${ready ? ' ready' : ''}" data-action="research" style="--fill:${Math.min(100, (100 * profile.credits) / next.cost).toFixed(0)}%"><span><small>${fresh ? (recovered[fresh.id] ? '새 도안' : '새 연구') : '다음 연구'}</small> <b>${next.name}</b></span><small>${ready ? '연구할 수 있어요' : `${profile.credits} / ${next.cost} C`}</small><i></i></button>`;
}
const links = (home) =>
  `<div class="result-links"><button data-action="home">${home}</button><button data-action="research">연구</button><button data-action="records">기록</button></div>`;
// Orders met in this run, then the one that came closest, which is a reason to go again.
function orderReport(run, profile) {
  const met = run.ordersMet || [],
    close = orderList(profile, run)
      .filter((o) => !o.met && o.need > 1 && o.now > 0)
      .sort((a, b) => b.now / b.need - a.now / a.need)[0];
  if (!met.length && !close) return '';
  return `<ul class="order-list">${met.map((o) => `<li class="met">${icon('order')}<b>${o.text}</b><span>+${o.pay} C</span></li>`).join('')}${
    close ? `<li>${icon('order')}<b>${close.text}</b><span>${close.now.toLocaleString()}/${close.need.toLocaleString()}</span></li>` : ''
  }</ul>`;
}
// The last moment of the fight, cut from the field itself. main.js paints it into the canvas.
const lastShot = (over, title) =>
  `<div class="last-shot"><canvas id="last-shot" aria-hidden="true"></canvas><div><span class="overline">${over}</span><h1 class="shout">${title}</h1></div></div>`;

// `fresh` is research this run made available, `opened` a grade it unlocked, `record` the previous best.
export function report(run, profile, { hero, starter, fresh, opened, record, joined }) {
  const over = `${GRADES[run.grade || 0].name} · ${STAGES[run.stage]} · ${clock(run.t)}`,
    news = joined
      ? `<button class="recruit here" data-hero="${joined}">${face(joined)}<span><b>${HEROES[joined].name} 합류</b><small>${HEROES[joined].role}</small></span><b>대원 보기</b></button>`
      : '';
  if (run.won && run.extracted) {
    const loot = RELICS.find((r) => r.id === run.harborLoot);
    return `<section class="sheet plate result-sheet finale"><div class="debrief">${lastShot(over, '작전 완수')}
      <p class="result-near">${opened ? `다음 등급 <b>${josa(GRADES[opened].name, '이/가')}</b> 열렸어요` : '세 전선을 모두 뚫고 돌아왔어요'}</p>${news}${tally(run)}
      <div class="haul">${loot ? icon(loot.id) : ''}<span>Lv.${run.level} · ${run.fusion ? fusionName(run.fusion) : names(run.weapons)}<strong>항구에서 얻은 것 · ${loot ? loot.name : '50 G'}</strong></span></div></div>
      ${orderReport(run, profile)}${goal(profile, fresh)}
      <div class="rearm"><small>희귀 무장을 골라 바로 출격해요 · 1번</small>${kits()}</div>${links('나중에 쓰기')}</section>`;
  }
  return `<section class="sheet plate result-sheet"><div class="debrief">${lastShot(over, run.won ? '항구 격파' : run.extracted ? '귀환 성공' : '전투 종료')}
    <p class="result-near">${esc(nearMiss(run, record))}</p>${news}${tally(run)}</div>
    ${orderReport(run, profile)}${goal(profile, fresh && recovered[fresh.id] ? fresh : null)}
    ${canStart(profile) ? `<div class="rearm"><small>시작 무기</small>${starterButtons(profile, hero, starter)}</div>` : ''}
    <button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장으로 출격' : '다시 출격'} <span>▶</span></button>${links('대원 바꾸기')}</section>`;
}
