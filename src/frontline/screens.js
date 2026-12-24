// Menus outside the fight. Each function turns saved state into markup and changes nothing.
import { BOSSES, CAPTURES, DOCTRINES, FORMS, GRADES, GUNS, HEROES, LINKS, RELICS, STAGES, VERSION } from './data.js';
import { DOCK, stats } from './model.js';
import { researchOptions } from './profile.js';
import { SITE_STYLE, mapSiteSymbol, relicImpact } from './presentation.js';
import { icon, mark, weaponArt } from './icons.js';
import { captureIcon, recovered } from './capture-art.js';
import { fusionLine, fusionName } from './cards.js';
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
const route = (profile) =>
  `<ol class="route" aria-label="지나갈 전선">${REGION.map(
    (name, i) =>
      `<li${profile.unlocks.includes(['coast_clear', 'rail_clear', 'harbor_clear'][i]) ? ' class="done"' : ''}>${name}</li>`,
  ).join('')}</ol>`;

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
          ([id, x]) => `<button data-hero="${id}" aria-pressed="${id === hero}">${face(id)}${x.name}</button>`,
        )
        .join('')}</div>
      ${profile.gradeOpen ? gradePicker(profile) : route(profile)}
      <button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장으로 출격' : '출격'} <span>▶</span></button>`;
  return `<section class="lobby" aria-label="출격 준비"><header><b class="logo shout">RIFT</b><span class="trim"><b class="credits">${icon('credit')}${profile.credits.toLocaleString()}</b><button data-action="settings">설정</button></span></header>
    <div class="operator-display"><div class="operator-image ${hero}" role="img" aria-label="${h.name}"></div><div class="floor-mark"></div></div>
    <div class="launch-panel"><h1 class="shout">${h.name}</h1><p class="role">${h.role}</p>${choose}
      <nav class="lobby-nav" aria-label="준비 메뉴"><button data-action="loadout">${icon('rifle')}무장</button><button data-action="research">${icon('growth_wrench')}연구${news ? '<i class="notification-dot"></i>' : ''}</button><button data-action="records">${icon('medal')}기록</button><a href="./training.html">${icon('target')}훈련장</a></nav></div>
    <span class="build-version">${VERSION}<span> · 사격은 자동이에요. 움직이며 XP를 모으세요</span></span></section>`;
}

function starterButtons(profile, hero, starter) {
  const chosen = canStart(profile) && starter ? starter : HEROES[hero].gun;
  return `<div class="starting-guns" role="group" aria-label="시작 무기">${['H', 'F', 'R']
    .map(
      (id) =>
        `<button data-starter="${id}" aria-pressed="${chosen === id}" ${canStart(profile) || chosen === id ? '' : 'disabled'}>${weaponArt(id)}<span>${GUNS[id].name}</span></button>`,
    )
    .join('')}</div>`;
}
export function loadout(profile, hero, starter) {
  const h = HEROES[hero],
    seen = Math.min(2, profile.stats.weapons.length);
  return shell(
    '무장',
    `<div class="columns"><section><h2>시작 무기</h2>${starterButtons(profile, hero, starter)}
      <p class="hint">${canStart(profile) ? '고른 무기를 들고 다음 출격을 시작해요' : `무기를 두 종류 써 보면 고를 수 있어요 · ${seen}/2`}</p>
      <h2>키우는 순서</h2><ol class="growth"><li><b>L6</b><span>무기가 진화해요</span></li><li><b>첫 보스</b><span>이기면 개조권을 얻어요</span></li><li><b>합체</b><span>진화한 무기 두 개를 하나로 엮어요</span></li></ol></section>
    <section><h2 class="who">${face(hero)}${h.name}</h2><ul class="how">${h.how.map((line) => `<li>${line}</li>`).join('')}</ul></section></div>`,
    { wide: true },
  );
}

const GROUPS = { capture: '노획 도안', supply: '보급', relic: '전리품' };
function researchItem(profile, r) {
  const owned = profile.research.includes(r.id),
    ready = r.eligible && !owned,
    short = ready && profile.credits < r.cost;
  const art =
    captureIcon(r.id) ||
    (r.id === 'laser_pool' ? weaponArt('L') : icon(r.id === 'supply_control' ? 'growth_wrench' : r.id));
  const [have, need] = r.progress || [];
  const state = owned
    ? '연구를 마쳤어요'
    : ready
      ? short
        ? `${r.cost - profile.credits} C 더 필요해요`
        : r.desc
      : r.requirement;
  return `<article class="${owned ? 'owned' : ready ? 'ready' : 'locked'}"><span class="art">${art}</span><div><h3>${r.name}</h3><p>${owned || ready ? (recovered[r.id]?.[2] ?? r.desc) : r.desc}</p>${ready && !short ? '' : `<small>${state}${need && !r.eligible ? ` · ${Math.min(have, need).toLocaleString()}/${need.toLocaleString()}` : ''}</small>`}${need && !r.eligible ? `<i class="meter" style="--fill:${Math.min(100, (100 * have) / need).toFixed(0)}%"></i>` : ''}</div>${
    owned
      ? CAPTURES.some((c) => c.id === r.id)
        ? `<button class="reserve" data-reserve="${r.id}" aria-pressed="${profile.reserved === r.id}">${profile.reserved === r.id ? '첫 보급 ✓' : '첫 보급'}</button>`
        : '<span class="done" aria-hidden="true">✓</span>'
      : `<button data-research="${r.id}" ${!ready || short || profile.active ? 'disabled' : ''} aria-label="${r.name} 연구, ${r.cost} 크레딧">${ready ? '' : mark('lock')}${r.cost} C</button>`
  }</article>`;
}
export function research(profile) {
  const list = researchOptions(profile);
  return shell(
    '연구',
    `${profile.active ? '<p class="inline-note">진행 중인 판을 정산하면 연구할 수 있어요</p>' : ''}${Object.entries(GROUPS)
      .map(
        ([id, name]) =>
          `<section class="research-group"><h2>${name}<small>${list.filter((r) => r.group === id && profile.research.includes(r.id)).length}/${list.filter((r) => r.group === id).length}</small></h2><div class="research-list">${list
            .filter((r) => r.group === id)
            .map((r) => researchItem(profile, r))
            .join('')}</div></section>`,
      )
      .join('')}`,
    { wide: true, side: `<b class="credits">${icon('credit')}${profile.credits.toLocaleString()}</b>` },
  );
}

// An entry not found yet says how to get there instead of only that it is missing.
const found = ([known, art, name, line, how]) =>
  `<li class="${known ? 'known' : ''}"><span class="art">${known ? art : mark('lock')}</span><span><b>${name}</b><small>${known ? line : how}</small></span></li>`;
export function records(profile) {
  const { stats: s } = profile;
  const finds = [
    ...['H', 'F', 'R', 'S', 'D', 'L'].flatMap((id) =>
      FORMS[id].map((form, i) => [
        s.forms.includes(id + i),
        weaponArt(id),
        form.name,
        `${GUNS[id].name} 진화`,
        `${GUNS[id].name} L6`,
      ]),
    ),
    ...LINKS.map(([a, b, id]) => [
      s.fusions.includes(id),
      weaponArt(a) + weaponArt(b),
      fusionName(id),
      fusionLine(id),
      `${GUNS[a].name} + ${GUNS[b].name}`,
    ]),
    ...CAPTURES.map((c, i) => [profile.unlocks.includes(c.id), captureIcon(c.id), recovered[c.id][0], `${BOSSES[i]}에서 노획`, `${BOSSES[i]} 노획`]),
  ];
  const best = GRADES[profile.topGrade]?.name || '-';
  return shell(
    '기록',
    `<dl class="tally"><div><dt>최고 점수</dt><dd>${profile.best.toLocaleString()}</dd></div><div><dt>작전 완수</dt><dd>${profile.wins}</dd></div><div><dt>최고 등급</dt><dd>${best}</dd></div><div><dt>발견</dt><dd>${finds.filter(([k]) => k).length}/${finds.length}</dd></div></dl>
    <div class="columns records"><section><h2>발견한 무장</h2><ul class="finds">${finds.map(found).join('')}</ul></section>
    <section><h2>최근 출격</h2>${
      profile.recent.length
        ? `<ol class="record-list">${profile.recent
            .map(
              (r) =>
                `<li>${face(HEROES[r.operator] ? r.operator : 'hajin')}<span><b class="${r.won ? 'won' : ''}">${r.won ? '작전 완수' : r.extracted ? `${REGION[r.stage]}에서 귀환` : `${REGION[r.stage]}에서 쓰러짐`}</b><small>${r.grade ? `${GRADES[r.grade].name} · ` : ''}${clock(r.seconds)}${r.fusion ? ` · ${fusionName(r.fusion)}` : ''}</small></span><span class="score-cell"><b>${r.kills.toLocaleString()} KO</b><small>+${r.credits} C</small></span></li>`,
            )
            .join('')}</ol>`
        : '<p class="hint">첫 출격을 다녀오면 여기에 남아요</p>'
    }</section></div>`,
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
  const residual = run.gate && !run.residualDone && !run.residual && run.threat < 6;
  return shell(
    '잠시 멈춤',
    `<p class="where">${run.stage + 1} · ${STAGES[run.stage]}${run.grade ? ` · ${GRADES[run.grade].name}` : ''}<span>Lv.${run.level}</span><span>${run.gold} G</span>${run.threat ? `<span>위협 ${run.threat}</span>` : ''}</p>
    <div class="columns"><section><h2>무기 <small>${run.weapons.length}/3</small></h2><ul class="gear">${weapons}${
      run.capture
        ? `<li>${captureIcon(run.capture.id)}<span><b>${recovered[run.capture.id][0]}</b><small>${recovered[run.capture.id][2]}</small></span></li>`
        : ''
    }</ul>${run.fusion ? `<p class="hint">${fusionName(run.fusion)} · ${fusionLine(run.fusion)}</p>` : ''}
      <h2>전리품</h2>${relics ? `<ul class="gear">${relics}</ul>` : '<p class="hint">상자를 열거나 정예를 잡으면 나와요</p>'}${doctrines ? `<p class="chips">${doctrines}</p>` : ''}</section>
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
  return `<button class="goal${ready ? ' ready' : ''}" data-action="research" style="--fill:${Math.min(100, (100 * profile.credits) / next.cost).toFixed(0)}%"><span><small>${fresh ? (recovered[fresh.id] ? '새 도안' : '새 연구') : '다음 연구'}</small> <b>${next.name}</b></span><small>${ready ? '지금 연구할 수 있어요' : `${profile.credits} / ${next.cost} C`}</small><i></i></button>`;
}
const links = (home) =>
  `<div class="result-links"><button data-action="home">${home}</button><button data-action="research">연구</button><button data-action="records">기록</button></div>`;

// `fresh` is research this run made available, `opened` a grade it unlocked, `record` the previous best.
export function report(run, profile, { hero, starter, fresh, opened, record }) {
  const over = `${GRADES[run.grade || 0].name} · ${STAGES[run.stage]} · ${clock(run.t)}`;
  if (run.won && run.extracted) {
    const loot = RELICS.find((r) => r.id === run.harborLoot);
    return `<section class="sheet plate result-sheet finale"><div class="debrief"><span class="overline">${over}</span><h1 class="shout">작전 완수</h1>
      <p class="result-near">${opened ? `다음 등급 <b>${josa(GRADES[opened].name, '이/가')}</b> 열렸어요` : '세 전선을 모두 뚫고 돌아왔어요'}</p>${tally(run)}
      <div class="haul">${loot ? icon(loot.id) : ''}<span>Lv.${run.level} · ${run.fusion ? fusionName(run.fusion) : names(run.weapons)}<strong>항구에서 얻은 것 · ${loot ? loot.name : '50 G'}</strong></span></div></div>
      ${goal(profile, fresh)}
      <div class="rearm"><small>희귀 무장을 골라 바로 출격해요 · 1번</small>${kits()}</div>${links('나중에 쓰기')}</section>`;
  }
  return `<section class="sheet plate result-sheet"><div class="debrief"><span class="overline">${over}</span>
    <h1 class="shout">${run.won ? '항구 격파' : run.extracted ? '귀환 성공' : '전투 종료'}</h1><p class="result-near">${esc(nearMiss(run, record))}</p>${tally(run)}</div>
    ${goal(profile, fresh && recovered[fresh.id] ? fresh : null)}
    ${canStart(profile) ? `<div class="rearm"><small>시작 무기</small>${starterButtons(profile, hero, starter)}</div>` : ''}
    <button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장으로 출격' : '다시 출격'} <span>▶</span></button>${links('대원 바꾸기')}</section>`;
}
