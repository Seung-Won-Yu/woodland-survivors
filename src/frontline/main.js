import {recovered,captureIcon} from './capture-art.js';
import { railGuide } from './rail-art.js';
import {
  VERSION,
  STAGES,
  BOSSES,
  REGIONS,
  RELICS,
  CAPTURES,
  QUALITY,
  GUNS,
  LINKS,
  DOCTRINES,
  RISKS,
} from './data.js';
import {
  DOCK, RECOVERY, redeemHarborPass, railPreference, lineLeft,
  coastPlan,
  createRun,
  step,
  choose,
  reroll,
  banish,
  action,
  nearby,
  stats,
  bonuses,
  xpNeeded,
  startResidual,
  finish,
} from './model.js';
import { emptyProfile, readProfile, saveProfile, settle, buyResearch, researchOptions } from './profile.js';
import { createRenderer, loadArt } from './render.js';
import { siteInfo, EVOLUTION_COPY, mapSiteSymbol, relicImpact } from './presentation.js';
import { icon, weaponArt, uiIcon, attackPreview } from './icons.js';
import { bindTouchControls } from '../game/touch-controls.js';
import { createAudio } from '../game/audio.js';
import { createFeel, markPassed } from './feel.js';
const $ = (id) => document.getElementById(id),
  ui = $('ui'),
  keys = new Set(),
  audio = createAudio({ fieldMix: true }),
  feel = createFeel(),
  danger = document.createElement('div'),
  esc = (t) =>
    String(t).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
danger.id = 'danger';
$('hud').before(danger);
const clock = (t) =>
  `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;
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
  hero = 'marco',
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
  starter = null;
function save() {
  if (run && run.status !== 'result') profile.active = run;
  if (!saveProfile(profile, storage)) notify('이 기기에 저장할 수 없어요. 창을 닫으면 기록이 사라져요');
}
function notify(text) {
  $('toast').textContent = text;
  toastUntil = performance.now() + 3500;
}
function resetInput() {
  keys.clear();
  touch = { x: 0, y: 0 };
  controls?.reset();
}
function panel(html, focus = true) {
  pointerButton = null;
  ui.innerHTML = html;
  resetInput();
  ui.hidden = false;
  requestAnimationFrame(() => {
    if (focus) {
      const first = ui.querySelector('h1,h2') || ui.querySelector('button');
      if (first) {
        if (first.tagName.startsWith('H')) first.tabIndex = -1;
        first.focus({ preventScroll: true });
      }
    }
  });
}
function shell(title, body, back = 'home') {
  return `<section class="sheet detail-sheet" role="dialog" aria-modal="true" aria-labelledby="panel-title"><header><h1 id="panel-title">${title}</h1><button data-action="${back}" aria-label="닫기">×</button></header>${body}</section>`;
}
function home() {
  view = 'lobby';
  run = null;
  menuStamp = '';
  document.body.dataset.scene = 'lobby';
  $('hud').hidden = true;
  $('controls').hidden = true;
  audio.suspend();
  const active = profile.active;
  panel(
    `<section class="lobby" aria-label="출격 준비"><header><b class="logo">RIFT</b><span>크레딧 ${profile.credits.toLocaleString()} <button data-action="settings">설정</button></span></header><div class="operator-display"><div class="operator-image ${hero}" role="img" aria-label="${hero === 'marco' ? '마르코' : '피오'}"></div><div class="floor-mark"></div></div><div class="launch-panel"><small class="overline">전선 돌파</small><h1>${hero === 'marco' ? '마르코' : '피오'}</h1><p class="role">${hero === 'marco' ? '옆으로 달려 표적 적중 · 관통탄' : '부품을 주워 XP 흡수 · 추가 전리품'}</p><div class="hero-switch" role="group" aria-label="출전 대원"><button data-hero="marco" aria-pressed="${hero === 'marco'}">마르코${hero === 'marco' ? ' ✓' : ''}</button><button data-hero="fio" aria-pressed="${hero === 'fio'}">피오${hero === 'fio' ? ' ✓' : ''}</button></div><div class="stage-entry"><span><small>STAGE 1</small><b>해안 교두보</b></span><span class="stage-dots" aria-label="세 전선 중 첫 번째">●○○</span></div>${active ? `<button class="primary" data-action="continue">전투 계속 <span>▶</span></button><button class="minor-button" data-action="replace-run">새 출격 준비</button>` : `<button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장 선택 · 출격' : '출격'} <span>▶</span></button>`}<nav class="lobby-nav" aria-label="준비 메뉴"><button data-action="loadout">무장</button><button data-action="research">연구${researchOptions(profile).some((x) => x.eligible && !profile.research.includes(x.id)) ? '<i class="notification-dot"></i>' : ''}</button><button data-action="records">기록</button><a href="./training.html">훈련장</a></nav></div><span class="build-version">${VERSION} · 사격은 자동이에요. 움직이며 XP를 모으세요</span></section>`,
  );
}
function prepareArt() {
  if (!artPromise)
    artPromise = loadArt()
      .then((a) => {
        art = a;
        renderer = createRenderer($('world'), art);
        return a;
      })
      .catch((error) => {
        artPromise = null;
        throw error;
      });
  return artPromise;
}
async function launch(continuing = false, kit = null) {
  if (loadBusy) return;
  loadBusy = true;
  panel(
    `<section class="sheet loading"><h1>스테이지 1 · 출격 준비</h1><p>대원과 전장을 불러오고 있어요</p></section>`,
  );
  try {
    await prepareArt();
    if (continuing && profile.active) {
      run = profile.active;
      run.events = [];
      if (run.status === 'playing' || run.status === 'paused') run.status = 'paused';
    } else {
      profile.sequence++;
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      run = createRun(seed, hero, profile);
      run.reserved = profile.reserved;
      if (!redeemHarborPass(profile, run, kit) && starter && profile.stats.weapons.length >= 2) {
        run.weapons = [{ ...run.weapons[0], id: starter }];
        run.usedWeapons = [starter];
      }
      profile.active = run;
    }
    view = 'play';
    document.body.dataset.scene = 'field';
    $('hud').hidden = false;
    $('controls').hidden = false;
    ui.hidden = true;
    menuStamp = '';
    resetInput();
    feel.reset();
    koSeen = run.counts.kills.reduce((a, b) => a + b, 0);
    save();
    if (profile.settings.sound) audio.unlock();
    sync();
  } catch (error) {
    panel(
      shell(
        '전장을 불러오지 못했어요',
        `<p>연결을 확인하고 다시 시도해 주세요. 기록은 그대로 있어요.</p><button class="primary" data-action="home">로비로</button>`,
      ),
    );
    console.error(error);
  } finally {
    loadBusy = false;
  }
}
function rarity(relic) {
  const index = ['common', 'rare', 'epic', 'legendary'].indexOf(relic.rarity);
  return `<small class="quality" style="--quality:${QUALITY[index].color}">${'●'.repeat(index + 1)} ${QUALITY[index].name}</small>`;
}
const gear = {
  F: ['근접', '가까이 모아 부채꼴로 점화', '진화 · 지나온 길에 잔불'],
  R: ['원거리', '거리를 벌려 밀집한 무리 폭파', '진화 · 두 무리 시차 폭격'],
  S: ['근접', '파고드는 적에게 산탄을 한꺼번에', '진화 · 산탄 2발 추가'],
  H: ['중거리', '앞장선 적부터 빠르게 제압', '진화 · 두 명 더 관통'],
  D: ['중거리', '양쪽 드론이 가까운 적을 추격 사격', '진화 · 드론 1기 추가'],
};
function supplyCard(c, index, title, effect, detail, image, category) {
  const weapon = c.kind === 'weapon';
  let linked = false;
  if (weapon) {
    [category, effect, detail] = gear[c.id];
    title = GUNS[c.id].name;
    const link =
      !run.forged &&
      LINKS.find(([a, b]) =>
        run.weapons.some((w) => (w.id === a && c.id === b) || (w.id === b && c.id === a)),
      );
    linked = !!link;
    if (link) detail = `${link[0] === c.id ? link[1] : link[0]} + ${c.id} → ${link[3]}`;
  } else if (c.kind === 'relic') {
    category = `전리품 · ${category}`;
  }
  return `<button class="kit-option${linked ? ' kit-linked' : ''}" data-choice="${index}" data-gear="${weapon ? c.id : 'item'}">
    <span class="kit-window" aria-hidden="true">${weapon ? attackPreview(c.id) : ''}${image}</span>
    <span class="kit-text"><span class="kit-type">${category}${weapon ? ' · ' + c.id : ''}</span>
    <strong>${esc(title)}</strong><span>${esc(effect)}</span><small>${esc(detail)}</small></span>
    <kbd aria-hidden="true">${index + 1}</kbd></button>`;
}
// Non-breaking, so a narrow card moves the whole step to the next line.
const levelUp = (n) => `L${n}\u00a0→\u00a0L${n + 1}`;
function card(c, index) {
  let title = '',
    effect = '',
    detail = '',
    image = '',
    category = '',
    quality = 'common';
  if (c.kind === 'rank') {
    const w = run.weapons.find((w) => w.id === c.id),
      before = stats(run, w),
      next = { ...w, level: w.level + 1, evolved: w.level + 1 >= 6 };
    for (const a of c.axes) next[a] += QUALITY[c.quality].points;
    const after = stats(run, next);
    title = `${GUNS[c.id].name} ${c.id} ${levelUp(w.level)}`;
    effect = c.axes
      .map((a) =>
        a === 'power'
          ? `피해 ${+before.damage.toFixed(1)} → ${+after.damage.toFixed(1)}`
          : a === 'tempo'
            ? `초당 ${before.frequency.toFixed(1)} → ${after.frequency.toFixed(1)}회`
            : c.id === 'R'
              ? `폭발 반경 ${Math.round(before.radius)} → ${Math.round(after.radius)}`
              : `사거리 ${Math.round(before.range)} → ${Math.round(after.range)}`,
      )
      .join('\n');
    detail =
      w.level === 5
        ? {
            H: '진화 · 관통 +2',
            F: '진화 · 넓은 불길 · 이동 경로 점화',
            R: '진화 · 두 무리 추적 · 시차 폭발',
            S: '진화 · 산탄 +2',
            D: '진화 · 드론 +1',
            L: '진화 · 잔류 광선',
          }[c.id]
        : '선택 즉시 적용';
    image = weaponArt(c.id);
    category =
      (w.level === 5 ? '★ 지금 진화' : c.focus ? '집중 성장' : '강화') + ' · ' + QUALITY[c.quality].name;
    if (w.level < 5) detail = '진화까지 ' + (6 - w.level) + '회 · ' + EVOLUTION_COPY[c.id].split(' · ')[0];
    quality = c.quality;
  } else if (c.kind === 'weapon') {
    title = `${GUNS[c.id].name} ${c.id} L1`;
    effect = {
      H: '빠른 직선 사격 · 관통 성장',
      F: '가까운 무리를 부채꼴로 점화',
      R: '멀리 있는 군집에 폭발',
      S: '가까운 적을 넓게 밀어냄',
      D: '대원 양옆에서 교차 사격',
      L: '긴 사선의 적을 한 번에',
    }[c.id];
    image = weaponArt(c.id);
    category = '새 무기';
    detail = `무기 ${run.weapons.length}/3 → ${run.weapons.length + 1}/3`;
  } else if (c.kind === 'doctrine') {
    const d = DOCTRINES[c.id],
      n = run.doctrines[c.id] || 0;
    title = `${d.name} ${levelUp(n)}`;
    effect = d.desc;
    image = `<span class="doctrine-art">${{ power: '↟', tempo: '»', coverage: '⋔', pickup: '∪', learning: '▤', luck: '✦', armor: '▱', precision: '⌖' }[c.id]}</span>`;
    category = '전술 교범';
    detail = '공용 능력 · 최대 5단계';
  } else if (c.kind === 'relic' || c.kind === 'received') {
    const r = RELICS.find((x) => x.id === c.id);
    title = r.name + (c.kind === 'received' ? ` ×${run.relics[c.id]}` : '');
    effect = relicImpact(run, c.id, (run.relics[c.id] || 0) + (c.kind === 'received' ? 0 : 1)) || r.effect;
    detail = `${r.condition}${run.relics[c.id] && c.kind !== 'received' ? ` · x${run.relics[c.id]} → x${run.relics[c.id] + 1}` : ''}`;
    image = icon(c.id);
    category = rarity(r);
    if (run.overlay.type === 'dock') {
      detail = c.alarm ? '위협 +1 · 보스 HP +5% / 격파 점수 +10%' : '정비 · HP 32 회복';
    }
    quality = ['common', 'rare', 'epic', 'legendary'].indexOf(r.rarity);
  } else if (c.kind === 'risk') {
    const r = RISKS.find((r) => r.id === c.id);
    title = r.name;
    effect = r.gain;
    detail = `위험 · ${r.loss}`;
    image = icon('reinforced_casing');
    category = '위험 거래';
  } else if (c.kind === 'tune') {
    const w = run.weapons.find((w) => w.id === c.id);
    title = `${GUNS[c.id].name} ${c.id} ${levelUp(w.level)}`;
    category = '보스 전리품 · 현장 보정';
    effect = w.level === 5 ? EVOLUTION_COPY[c.id] : '화력과 연사 강화';
    detail = '해안에서 한 번 무료 · 개조권 유지';
    image = weaponArt(c.id);
  } else if (c.kind === 'fusion') {
    title = LINKS.find((link) => link[2] === c.id)[3];
    effect = {
      conduction: 'R 폭발에서 최대 6회 연쇄 전도',
      thermobaric: '연소 무리에 R이 닿으면 추가 폭압',
      incendiary: 'H 사격 지점에 잔불 생성',
    }[c.id];
    detail = `${c.pair.join(' + ')} 두 칸 연결 · 기존 공격 유지`;
    image = c.pair.map(weaponArt).join('');
    category = '무기 합체 · 개조권 1';
  } else if (c.kind === 'overcharge') {
    title = `${GUNS[c.id].name} 과충전`;
    effect = '피해 ×1.2 · 발사 빈도 ×1.2';
    detail = '합체 대신 이 무기 하나에 집중';
    image = weaponArt(c.id);
    category = '집중 개조 · 개조권 1';
  } else if (c.kind === 'emergency') {
    title = '긴급 보급';
    effect = '희귀 이상 전리품 선택\nHP 30% 회복';
    detail = '합체·과충전 대신 살아남기';
    image = icon('combat_bandage');
    category = '생존 개조 · 개조권 1';
  } else if (c.kind === 'capture' || c.kind === 'capture-supply') {
    const [name, , pattern, tip] = recovered[c.id];
    const field = c.kind === 'capture';
    title = name;
    effect = pattern;
    detail =
      field && run.threat >= 6
        ? '위협 최대 · 노획 불가'
        : run.capture
          ? recovered[run.capture.id][0] + ' 교체 · ' + tip
          : tip;
    image = captureIcon(c.id);
    category = field ? '노획 · 위협 +1' : '노획 병기 · 별도 칸';
  } else {
    const copy = {
      advance: [
        `스테이지 ${run.stage + 2} · ${STAGES[run.stage + 1]}`,
        run.stage
          ? '왼쪽 부두에서 희귀 보급 · 중앙은 보스 직행'
          : railPreference(run) === 'F'
            ? '왼쪽 차량기지 · 점화로 포격 차단'
            : railPreference(run) === 'R'
              ? '오른쪽 신호소 · 중계기 동시 폭파'
              : '차량기지와 신호소 중 자유 선택',
        '최대HP 15% 정비 회복 · 남은 바닥 보상은 두고 이동',
      ],
      extract: [
        '귀환',
        run.stage === 2 ? '다음 출격용 희귀 무장 1세트 확보' : '이번 성과 정산 · 연구 자격 반출',
        '다음 출격은 새 시드·L1',
      ],
      stay: ['계속 전투', '남은 보급·XP·잔류 보상을 노림', '시간이 갈수록 추격이 거세져요'],
      salvage: [recovered[CAPTURES[run.stage].id][0] + ' 분해', '', ''],
      heal: ['야전 정비', '최대HP +4 · HP 12 회복', '선택 즉시 적용'],
      decline: ['지나가기', '현재 장비 유지', '위험을 받지 않음'],
    };
    [title, effect, detail] = copy[c.kind] || ['확인', '', ''];
    category = '전술 선택';
    image = ['advance', 'extract', 'stay', 'decline'].includes(c.kind)
      ? uiIcon(c.kind)
      : icon(c.kind === 'salvage' ? 'growth_wrench' : 'combat_bandage');
  }
  if (c.kind === 'salvage') {
    const w = run.weapons[0];
    category = '분해 · 즉시 정비';
    effect =
      'HP +' +
      Math.round(Math.min(run.player.maxHp * 0.3, run.player.maxHp - run.player.hp)) +
      (w.level >= 10 ? ' · 40 G 추가' : ' · ' + w.id + ' L' + w.level + ' → L' + (w.level + 1));
    detail =
      run.capture?.id === CAPTURES[run.stage].id
        ? '같은 병기 장착 중 · 정비만 가능'
        : '위협 유지 · 잔해 소모';
  }
  if (run.overlay.type === 'supply') return supplyCard(c, index, title, effect, detail, image, category);
  const canBanish = choiceBanish && (c.kind === 'weapon' || (c.kind === 'doctrine' && !run.doctrines[c.id])),
    disabled =
      (c.price && run.gold < c.price) ||
      (c.kind === 'capture' && run.threat >= 6) ||
      (choiceBanish && !canBanish);
  const level = c.kind === 'rank' ? run.weapons.find(w => w.id === c.id).level : 0;
  const rail = level && level < 6 ? '<i class="rank-rail" aria-hidden="true">' +
    Array.from({length:6}, (_,i) => '<i class="' + (i < level ? 'owned' : i === level ? 'gain' : '') + '"></i>').join('') + '</i>' : '';
  return `<button class="offer${level === 5 || c.kind === 'fusion' ? ' power-step' : c.focus || c.kind === 'tune' ? ' plan-step' : ''}" data-choice="${index}" style="--quality:${QUALITY[Number(quality) || 0].color}" ${disabled ? 'disabled' : ''}><span class="offer-art">${image}</span><span class="offer-content"><small>${category}</small><strong>${esc(title)}</strong><b>${effect.split(/\n| · /).map((line) => `<span>${esc(line)}</span>`).join('')}</b><span class="offer-detail${c.kind === 'risk' || c.alarm ? ' loss' : ''}">${esc(detail)}</span>${rail}</span><span class="offer-verb">${c.price ? `${c.price} G` : choiceBanish ? '제외' : c.kind === 'received' ? '장착 완료' : '선택'} <kbd>${index + 1}</kbd></span></button>`;
}
function forgeHint() {
  const plan = coastPlan(run);
  if (plan?.next && plan.pair) return plan.pair[3] + ' · ' + plan.next.id +
      ' L' + plan.next.level + ' → L6 필요 · 개조권 보관 가능';
  return '짝이 맞는 무기 두 개를 L6까지 키우면 합체할 수 있어요.';
}
function showChoice() {
  const type = run.overlay.type,
    title =
      {
        level: '강화 선택',
        gate: '전선 돌파',
        wreck: '잔해 회수',
        forge: '병기 개조',
        dock: '부두 보급',
        emergency: '긴급 보급',
        risk: '위험 거래',
        vendor: '야전 거래',
        residual: '잔류 도전 보상',
        loot: '전리품 확보',
      }[type] || '보급 선택';
  if (type === 'supply') {
    panel(`<section class="field-kit" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <header><h1 id="choice-title">현장 무장 보급</h1><b>무료 · 1개 선택</b></header>
      <div class="kit-options">${run.offers.map(card).join('')}</div>
      <footer><span>무기 ${run.weapons.length}/3　${run.weapons.map((w) => w.id).join(' + ')}</span>
      <button data-action="close-choice">나중에 받기</button></footer></section>`);
    return;
  }
  panel(
    `<section class="sheet choice-sheet${type === 'loot' ? ' loot-sheet' : ''}" role="dialog" aria-modal="true" aria-labelledby="choice-title"><header><div><span class="overline">${type === 'dock' ? 'XP +48 · 바닥 XP 회수' : type === 'level' ? `Lv.${run.level - run.pendingLevels + 1}` : `STAGE ${run.stage + 1}`}</span><h1 id="choice-title">${title}</h1></div><span class="paused-label">Ⅱ 전투 정지</span></header>${type === 'wreck' && run.offers.length>1 ? '<p class="inline-note">제한 20초 · 원 안에서 총 6초 · 피격 시 1초 차감</p>' : ''}${type === 'forge' && !run.offers.some((c) => c.kind === 'fusion') ? `<p class="inline-note">${forgeHint()}</p>` : ''}<div class="offers">${run.offers.map(card).join('')}</div><footer>${type === 'level' ? `<button data-action="reroll" ${!run.rerolls ? 'disabled' : ''}>재추첨 ${run.rerolls}</button><button data-action="banish" ${!run.banishes ? 'disabled' : ''}>${choiceBanish ? '제외 취소' : `후보 제외 ${run.banishes}`}</button>` : ['emergency', 'residual', 'loot', 'dock'].includes(type) ? '' : `<button data-action="close-choice">${type === 'forge' ? '개조권 보관' : '전투로 돌아가기'}</button>`}</footer></section>`,
  );
}
function pauseMenu(inventory = false) {
  const b = bonuses(run);
  panel(
    shell(
      inventory ? '장비와 전장' : '전투 정지',
      inventory
        ? `<div class="inventory-summary"><b>STAGE ${run.stage + 1} · ${STAGES[run.stage]}</b><span>Lv.${run.level} · ${run.gold} G · 위협 ${run.threat}</span></div><div class="inventory-weapons">${run.weapons.map((w) => `<div>${weaponArt(w.id)}<b>${GUNS[w.id].name} L${w.level}${w.evolved ? ' · 진화' : ''}</b><small>피해 ${Math.round(stats(run, w).damage)} · 초당 ${stats(run, w).frequency.toFixed(1)}회${w.overcharged ? ' · 과충전' : ''}</small></div>`).join('')}</div><div class="inventory-relics">${
            Object.entries(run.relics)
              .map(
                ([id, n]) =>
                  `<div>${icon(id)}<span><b>${RELICS.find((r) => r.id === id).name} ×${n}</b><small>${RELICS.find((r) => r.id === id).effect}</small></span></div>`,
              )
              .join('') || '<p>군수 상자를 열거나 정예를 잡으면 전리품이 나와요.</p>'
          }</div><div class="doctrine-list">${
            Object.entries(run.doctrines)
              .map(([id, n]) => `${DOCTRINES[id].name} L${n}`)
              .join(' / ') || '교범 없음'
          }</div><p class="inline-note">노획: ${run.capture ? recovered[run.capture.id][0] : '빈 칸'} · 회수 ${Math.round(b.pickup)} · 방어 ${b.armor}</p>${mapView()}<p>총 모양: 무료 무장 · 상자: 유료 전리품 · 붉은 삼각형: 보스 호출<br>준비됐으면 바로 보스를 부를 수 있어요.</p>`
        : `<p>사격은 자동이에요. 움직이는 데 집중하세요.<br>${matchMedia('(pointer: coarse)').matches ? '왼손으로 이동하고 오른손으로 회피와 지원을 써요.' : '이동 WASD · 회피 SPACE · 지원 Q · 상호작용 E'}</p>`,
      'resume',
    ).replace(
      '</section>',
      `<div class="pause-actions"><button class="primary" data-action="resume">전투 계속</button>${run.gate && !run.residualDone && !run.residual ? '<button data-action="residual">잔류 도전 · 위협 +1 / 희귀 이상 보상</button>' : ''}<button data-action="retreat">성과 정산하고 귀환</button></div></section>`,
    ),
  );
}
function mapView() {
  return `<svg class="field-map" viewBox="0 0 4800 3600" role="img" aria-label="현재 전장 지도: 무장 랙, 잠긴 전리품 상자, 부품, 보스 호출"><rect width="4800" height="3600" fill="#334b52"/>${run.harbor && !run.harbor.secured && run.phase === 'field' ? `<circle cx="${DOCK.x}" cy="${DOCK.y}" r="${DOCK.radius}" stroke="#ffce86" stroke-width="35" fill="none"/><text x="1220" y="2310" font-size="165" fill="#ffce86">부두</text>` : ''}${run.rail ? '<path d="M2400 3050L1900 2600V1700L2400 900" stroke="#ffb051" stroke-width="42" fill="none"/><path d="M2400 3050L2800 2600V1700L2400 900" stroke="#73e4ee" stroke-width="42" fill="none"/><g font-size="165" font-weight="bold"><text x="1150" y="2160" fill="#ffce86">차량기지</text><text x="3050" y="2160" fill="#92f2ff">신호소</text></g>' : ''}${run.sites
    .filter((o) => !o.used)
    .map(mapSiteSymbol)
    .join(
      '',
    )}${run.gate ? `<rect x="${run.gate.x - 60}" y="${run.gate.y - 60}" width="120" height="120" fill="#9ae0c9"/>` : ''}<circle cx="${run.player.x}" cy="${run.player.y}" r="65" fill="#fff2cd" stroke="#18252c" stroke-width="30"/></svg>`;
}
function kitChoices() {
  return `<div class="sortie-kits">
    <button data-kit="F">${weaponArt('F')}<span>화염 + 탄화 촉매<small>연소 처치 시 주변 폭발</small></span><b>출격</b></button>
    <button data-kit="R">${weaponArt('R')}<span>로켓 + 분열 신관<small>폭발 시 파편 추가 발사</small></span><b>출격</b></button>
  </div>`;
}
function victoryReport(unlocked) {
  const loot = RELICS.find((r) => r.id === run.harborLoot);
  const build = LINKS.find((link) => link[2] === run.fusion)?.[3] || run.weapons.map((w) => w.id).join(' + ');
  return `<section class="sheet result-sheet finale">
    <span class="overline">STAGE 3 / 3　·　항구 지휘부</span>
    <h1>작전 완수 <small>+${run.payout} C</small></h1>
    <div class="score-line">${run.counts.kills.reduce((n, k) => n + k, 0).toLocaleString()} KO　${run.counts.score.toLocaleString()}점　${clock(run.t)}</div>
    <div class="haul">${loot ? icon(loot.id) : ''}<span>Lv.${run.level} · ${build}<strong>이번 판 한정　${loot ? loot.name : '50 G'}</strong></span></div>
    <b class="overline">희귀 무장으로 바로 재출격</b>
    <p>새 시드 · Lv.1 · 한 세트만 1회 사용</p>
    ${kitChoices()}
    <div class="result-links"><button data-action="home">보관 후 로비</button><button data-action="research">${unlocked ? '연구 해금 · ' + unlocked.name : '연구 보기'}</button><button data-action="records">기록</button></div>
  </section>`;
}
function showResult() {
  const eligible = new Set(researchOptions(profile).filter(x => x.eligible).map(x=>x.id));
  const record = profile.best;
  settle(profile, run);
  saveProfile(profile, storage);
  view = 'result';
  document.body.dataset.scene = 'report';
  $('controls').hidden = true;
  $('hud').hidden = true;
  audio.suspend();
  const unlocked = researchOptions(profile).find(x => x.eligible && !eligible.has(x.id));
  const blueprint = unlocked && recovered[unlocked.id] ? unlocked : null;
  if (run.won && run.extracted) {
    panel(victoryReport(unlocked));
    return;
  }
  const kills = run.counts.kills.reduce((a, b) => a + b, 0);
  panel(`<section class="sheet result-sheet"><div class="debrief">
    <span class="overline">STAGE ${run.stage + 1} · ${STAGES[run.stage]}</span>
    <h1>${run.won ? '항구 격파' : run.extracted ? '귀환 성공' : '전투 종료'}</h1>
    <p class="result-near">${nearMiss(run, record)}</p>
    <dl class="tally"><div><dt>KO</dt><dd>${kills.toLocaleString()}</dd></div><div><dt>점수</dt><dd>${run.counts.score.toLocaleString()}</dd></div><div><dt>시간</dt><dd>${clock(run.t)}</dd></div><div class="pay"><dt>크레딧</dt><dd>+${run.payout}</dd></div></dl></div>
    ${researchGoal(blueprint)}
    ${profile.stats.weapons.length >= 2 ? `<div class="rearm"><small>시작 무기</small>${starterButtons()}</div>` : ''}
    <button class="primary" data-action="launch">${profile.harborPass ? '희귀 무장 선택 · 출격' : '다시 출격'} <span>▶</span></button>
    <div class="result-links"><button data-action="home">대원 바꾸기</button><button data-action="research">연구</button><button data-action="records">기록</button></div>
  </section>`);
}
// The one fact that makes the next sortie worth starting.
function nearMiss(s, record) {
  if (s.won) return '보스는 잡았지만 돌아오지 못했어요';
  if (s.counts.score > record && record) return '최고 점수를 새로 썼어요';
  if (s.extracted) return '모은 성과를 모두 챙겨 왔어요';
  if (s.boss) return `${BOSSES[s.stage]} 체력이 ${Math.max(1, Math.ceil((100 * s.boss.hp) / s.boss.maxHp))}% 남았어요`;
  const next = s.weapons.filter((w) => !w.evolved && w.level >= 3).sort((a, b) => b.level - a.level)[0];
  if (s.gate) return s.stage < 2 ? `다음 전선은 ${STAGES[s.stage + 1]}이에요` : '귀환 게이트가 열려 있었어요';
  if (next) return `${GUNS[next.id].name} 진화까지 ${6 - next.level}레벨 남았어요`;
  return s.weapons.some((w) => w.evolved) ? '무기가 진화했어요. 다음엔 보스를 불러 보세요' : '같은 무기를 L6까지 키우면 진화해요';
}
function researchGoal(blueprint) {
  const next =
    blueprint ||
    researchOptions(profile)
      .filter((x) => x.eligible && !profile.research.includes(x.id))
      .sort((a, b) => a.cost - b.cost)[0];
  if (!next) return '';
  const ready = profile.credits >= next.cost;
  return `<button class="goal${ready ? ' ready' : ''}" data-action="research" style="--fill:${Math.min(100, (100 * profile.credits) / next.cost).toFixed(0)}%"><span><small>${blueprint ? '새 도안' : '다음 연구'}</small> <b>${next.name}</b></span><small>${ready ? '지금 연구할 수 있어요' : `${profile.credits} / ${next.cost} C`}</small><i></i></button>`;
}
function starterButtons() {
  const chosen = starter || createRun(1, hero).weapons[0].id;
  return `<div class="starting-guns">${['H', 'F', 'R'].map((id) => `<button data-starter="${id}" aria-pressed="${chosen === id}" ${profile.stats.weapons.length < 2 ? 'disabled' : ''}>${weaponArt(id)}${GUNS[id].name}</button>`).join('')}</div>`;
}
function bossHint(s) {
  const b = s.boss;
  if (s.stage === 2) {
    const h = s.hazards.find((h) => h.harbor);
    if (h?.type === 'tide') return h.inner ? '외곽 폭발 · 안으로 진입' : '중심 폭발 · 밖으로 이탈';
    if (h) return '포격 고정 · 옆으로 이동';
    if (b.exposed > s.t) {
      if (b.hitCycle === b.cycle) return '피격 · 핵이 곧 닫혀요';
      const d = Math.hypot(s.player.x - b.x, s.player.y - b.y);
      if (railPreference(s) === 'F') return d < 165 ? '핵 노출 · 화염 ×2.25' : '핵 노출 · 더 가까이';
      if (railPreference(s) === 'R') return d >= 180 ? '핵 노출 · 로켓 ×3' : '핵 노출 · 거리 벌리기';
      return '핵 노출 · 집중 공격';
    }
    return railPreference(s) === 'R'
      ? '핵 노출 · 원거리 로켓 ×3'
      : railPreference(s) === 'F'
        ? '핵 노출 · 근접 화염 ×2.25'
        : '폭발 회피 후 핵 공략';
  }
  if (s.stage === 1) {
    const line = s.hazards.find(h => h.type === 'line' && h.rail);
    if (
      line &&
      s.capture?.id === 'fan_turret' &&
      s.player.dashCooldown <= 0 &&
      s.hazards.some((h) => h.rail && h.center)
    )
      return '열차 쪽으로 회피 · 중앙 차단';
    if (s.rail?.counterUntil > s.t) return line ? '중앙 차단 · 붉은 선 주의' : '포격 차단 성공';
    if (line) return line.x === line.tx ? '세로 경보 · 좌우로 회피' : '가로 경보 · 위아래로 회피';
    if (s.rail?.route === 'F') {
      if (s.t < s.rail.cooldown) return '반대편으로 이동';
      return s.weapons.some(w => w.id === 'F') ? '배기구 점화 · 포격 차단' : '빛나는 배기구 통과';
    }
    if (s.rail?.route === 'R' && s.enemies.some(e => e.relay)) return '거리를 벌려 중계기 파괴';
    return b.exposed > s.t ? '장갑 노출 · 집중 공격' : '교차 포격 주의';
  }
  if (!s.stage) {
    if (b.charge) return '돌진 중 · 측면으로 회피';
    if (b.windupUntil > s.t) return '돌진 예고 · 붉은 사선 밖으로';
    if (b.recoveringUntil > s.t) return '과열 · 후면 피해 ×2.1';
  }
  if (b.weakBroken) return '부위 파괴 · 공격 패턴 약화';
  return s.stage ? '낙하 지점에서 이탈 · 재장전 때 약점 공략' : '부채 탄막 · 측후면으로 우회';
}
function fieldSignal() {
  const el = $('coast-signal');
  if (run.captureTask) {
    const t = run.captureTask,
      dx = t.x - run.player.x,
      dy = t.y - run.player.y,
      inside = Math.hypot(dx, dy) <= RECOVERY.radius;
    el.hidden = false;
    el.dataset.mode = inside ? 'R' : 'F';
    el.firstElementChild.hidden = inside;
    el.firstElementChild.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    el.querySelector('span').textContent =
      (inside ? '노획 ' : '원으로 복귀 ') + t.progress.toFixed(1) + ' / 6초';
    el.lastElementChild.textContent = '남은 시간 ' + Math.ceil(t.left ?? 20) + '초';
    return;
  }
  if (
    run.gate &&
    run.wreck &&
    !run.wreck.used &&
    !run.residual &&
    (run.t - run.clearedAt < 6 || Math.hypot(run.wreck.x - run.player.x, run.wreck.y - run.player.y) < 180) &&
    !(run.forgeToken && !run.forgeSaved && !run.forged && run.stage === 0)
  ) {
    const w = run.wreck,
      dx = w.x - run.player.x,
      dy = w.y - run.player.y;
    el.hidden = false;
    el.dataset.mode = 'R';
    el.firstElementChild.hidden = false;
    el.firstElementChild.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    el.querySelector('span').textContent = '잔해 ' + Math.ceil(Math.hypot(dx, dy) / 22) + 'm';
    el.lastElementChild.textContent =
      run.capture?.id === CAPTURES[run.stage].id || run.threat >= 6
        ? '분해 가능'
        : run.stage === 2
          ? '노획 또는 귀환'
          : '노획 또는 전진';
    return;
  }
  if (run.gate && run.stage === 1 && !run.residual) {
    const dx = run.gate.x - run.player.x,
      dy = run.gate.y - run.player.y;
    el.hidden = el.firstElementChild.hidden = false;
    el.dataset.mode = 'clear';
    el.firstElementChild.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    el.querySelector('span').textContent = '게이트 ' + Math.ceil(Math.hypot(dx, dy) / 22) + 'm';
    el.lastElementChild.textContent = '항구 전진 / 귀환';
    return;
  }
  const left = lineLeft(run);
  if (left) {
    const dx = run.line.x - run.player.x,
      dy = run.line.y - run.player.y;
    el.hidden = false;
    el.dataset.mode = 'surge';
    el.firstElementChild.hidden = run.line.state !== 'hold';
    el.firstElementChild.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    el.querySelector('span').textContent = '방어선 · ' + left + '명 남음';
    el.lastElementChild.textContent = run.line.state === 'hold' ? '다가가면 돌격해요' : '뚫으면 XP 회수 · HP +12';
    return;
  }
  if (run.stage === 2 && !run.boss && !run.captureTask && !run.residual) {
    const dock = run.harbor,
      p = run.player;
    const optional = dock && !dock.secured && !run.gate && p.y > 1850;
    const west = optional && p.x < 2240;
    const point = run.gate || (west ? DOCK : run.sites.find((o) => o.type === 'beacon'));
    const d = Math.hypot(point.x - p.x, point.y - p.y);
    el.hidden = false;
    el.dataset.mode = run.gate ? 'clear' : west ? 'F' : 'field';
    const arrow = el.firstElementChild;
    arrow.hidden = !!(west && d <= DOCK.radius);
    arrow.style.transform = 'rotate(' + Math.atan2(point.y - p.y, point.x - p.x) + 'rad)';
    el.querySelector('span').textContent = west
      ? '부두 안에서 처치 ' + dock.progress + '/' + DOCK.goal
      : (run.gate ? '귀환' : '최종 보스') + ' ' + Math.ceil(d / 22) + 'm';
    el.lastElementChild.textContent = run.gate
      ? '희귀 무장 반출'
      : west
        ? '희귀 보급'
        : optional
          ? '↖ 부두 · 희귀 보급'
          : '폭발 회피 후 반격';
    return;
  }
  if (run.rail && run.phase === 'field') {
    el.hidden = false;
    const [point, title, detail, mode] = railGuide(run, railPreference(run));
    const dx = point && point.x - run.player.x,
      dy = point && point.y - run.player.y;
    const arrow = el.firstElementChild;
    arrow.hidden = !point;
    el.dataset.mode = mode;
    arrow.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
    const m = Math.ceil(Math.hypot(dx, dy) / 22);
    el.querySelector('span').textContent = title + (point && m > 4 ? ' ' + m + 'm' : '');
    el.lastElementChild.textContent = detail;
    return;
  }
  el.firstElementChild.hidden = false;
  el.hidden = run.stage !== 0 || !!run.boss || !!run.residual || !!run.captureTask;
  if (el.hidden) return;
  const rack = run.sites.find((o) => o.type === 'supply' && !o.used);
  const plan = coastPlan(run);
  const target = run.gate || (run.stageTime < 24 && rack) || run.sites.find((o) => o.type === 'beacon');
  if (!target) {
    el.hidden = true;
    return;
  }
  const dx = target.x - run.player.x,
    dy = target.y - run.player.y;
  const distance = Math.hypot(dx, dy);
  const reward = run.gate && run.forgeToken && !run.forged && !run.forgeSaved;
  const growth =
    !run.gate &&
    !run.surge &&
    target !== rack &&
    distance > 460 &&
    run.stageTime < 90 &&
    !(plan?.lead.evolved ?? run.weapons.some((w) => w.evolved));
  let name = run.gate ? '전진 게이트' : rack === target ? '무료 보급' : '보스 호출';
  let text = plan?.ready
    ? plan.pair[3] + ' 준비'
    : plan?.next
      ? plan.next.id + ' L' + plan.next.level + ' → L6'
      : '도전 가능';
  if (rack === target) text = '이동 시 자동 사격';
  if (run.surge) text = '증원 ' + Math.max(1, run.surge.wave) + '/7';
  if (run.gate) text = run.surge?.fusion ? '잔류 증원 ' + Math.max(1, run.surge.wave) + '/4' : '해안 돌파';
  if (reward) {
    name = '보스 격파';
    text = plan?.ready ? plan.pair[3] + ' 합체 가능' : '개조권 사용 가능';
  } else if (growth) {
    name = 'XP ' + Math.floor(run.xp) + ' / ' + xpNeeded(run.level);
    if (!plan?.next) text = '이동하며 XP 수집';
    if (run.stageTime < 24) {
      if (run.operator === 'marco' && run.weakHits < 3 && run.enemies.some(e=>e.marked))
        text = run.enemies.some(e=>e.marked && e.openUntil>run.t) ? '표적 노출!' : '표적 옆으로 달리기';
      if (run.operator === 'fio' && !run.partRewards && run.drops.some(d=>d.type==='part'))
        text = '파란 부품으로 XP 끌기';
    }
  } else name += distance < 95 ? ' 도착' : ' ' + Math.ceil(distance / 22) + 'm';
  el.dataset.mode = reward
    ? 'reward'
    : growth
      ? 'growth'
      : run.gate
        ? 'clear'
        : run.surge
          ? 'surge'
          : 'field';
  el.firstElementChild.style.transform = reward || growth ? '' : 'rotate(' + Math.atan2(dy, dx) + 'rad)';
  el.querySelector('span').textContent = name;
  el.lastElementChild.textContent = text;
}
function sync() {
  if (!run || view !== 'play') return;
  const key = `${run.status}:${run.overlay?.type}:${run.offers.map((c) => `${c.kind}:${c.id}:${c.quality}`).join()}:${run.rerolls}:${choiceBanish}`;
  if (run.status === 'result') {
    showResult();
    return;
  }
  if (key !== menuStamp) {
    menuStamp = key;
    if (run.status === 'choice') showChoice();
    else if (run.status === 'paused') pauseMenu();
    else {
      ui.hidden = true;
      ui.innerHTML = '';
      resetInput();
    }
  }
  const p = run.player;
  $('hero-name').textContent = run.operator === 'marco' ? '마르코' : '피오';
  $('hero-level').textContent = `Lv.${run.level}`;
  $('hp-fill').style.width = `${(p.hp / p.maxHp) * 100}%`;
  $('hud').dataset.low = p.hp < p.maxHp * 0.3 ? 'true' : '';
  $('hp-text').textContent =
    `${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)}${p.shield > 0 ? ` +${Math.ceil(p.shield)}` : ''}`;
  $('xp-fill').style.width = `${(run.xp / xpNeeded(run.level)) * 100}%`;
  $('role-progress').textContent =
    run.operator === 'fio'
      ? run.partRewards >= 8
        ? '부품 → 5 G'
        : `부품 ${run.parts}/6${run.speedUntil > run.t ? ' · 가속' : ''}`
      : run.suppression
        ? '관통탄 준비'
        : run.suppressionUntil > run.t
          ? '관통탄 발사!'
          : `관통탄 ${run.weakHits % 3}/3${run.weakBreaks ? ' · +' + run.weakBreaks * 2 + '%' : ''}`;
  const left = REGIONS[run.stage].baseSeconds - run.stageTime;
  $('stage-clock').textContent =
    `${run.stage + 1} · ${STAGES[run.stage].split(' ')[0]}  ${left > 0 ? clock(left) : `추격 +${clock(-left)}`}`;
  $('ko').textContent = `${run.counts.kills.reduce((a, b) => a + b, 0)} KO`;
  $('gold').textContent = `${run.gold} G`;
  const weapons =
    run.weapons.map((w) => `${w.id}:${w.level}:${w.evolved}:${w.overcharged}`).join() +
    run.capture?.id +
    run.fusion;
  if ($('weapons').dataset.key !== weapons) {
    $('weapons').dataset.key = weapons;
    $('weapons').innerHTML =
      run.weapons
        .map(
          (w) =>
            `<span class="weapon-slot${w.evolved ? ' evolved' : ''}${run.fusionPair?.includes(w.id) ? ' linked' : ''}">${weaponArt(w.id)}<b>${w.id}</b><small>L${w.level}${w.evolved ? ' ◆' : ''}${w.overcharged ? ' ↑' : ''}</small></span>`,
        )
        .join('') +
      (run.capture ? `<span class="weapon-slot captured">${captureIcon(run.capture.id)}<small>${recovered[run.capture.id][1]}</small></span>` : '');
  }
  fieldSignal();
  $('forge').hidden = !run.forgeToken || run.forged;
  if (!$('forge').hidden) {
    const label = coastPlan(run)?.ready ? '무기 합체' : '병기 개조';
    $('forge').classList.toggle('reward', !run.stage && !run.forgeSaved);
    if ($('forge').dataset.label !== label) {
      $('forge').dataset.label = label;
      $('forge').innerHTML = label + ' <span>1</span>';
    }
  }
  $('boss-hud').hidden = !run.boss;
  if (run.boss) {
    $('boss-name').textContent = BOSSES[run.stage] + (run.stage === 2 && run.boss.hp <= run.boss.maxHp/2 ? ' · 폭주' : '');
    $('boss-hp').value = run.boss.hp / run.boss.maxHp;
    $('boss-hint').textContent = bossHint(run);
  }
  const o = nearby(run),
    info = siteInfo(run, o);
  if (o?.type === 'beacon' && run.stage === 2)
    info.detail = '안팎으로 폭발 회피 · 핵 노출 때 반격';
  if (o?.type === 'beacon' && !run.stage) {
    const plan = coastPlan(run);
    info.detail = plan?.ready ? plan.pair[3] + ' · 격파 후 합체' :
      plan?.pair ? '합체 재료 진화 ' + (+plan.lead.evolved + +plan.partner.evolved) + '/2 · 바로 도전 가능' : '격파 시 개조권 획득';
  }
  if (o?.type === 'beacon' && run.rail) {
    const route = run.rail.route;
    info.detail =
      route === 'F'
        ? '배기구 교대 통과 · 점화 시 보호막'
        : route === 'R'
          ? '양쪽 중계기 파괴 · 로켓으로 과부하'
          : '측선 보상 없이 바로 도전';
  }
  $('interact').hidden = !info;
  $('interact').disabled = !!info?.blocked;
  $('interact').innerHTML = info
    ? `<b>${esc(info.action)}</b><span class="interact-why">${esc(info.detail)}</span><small>상호작용 E</small>`
    : '';
  if (info) $('interact').style.setProperty('--site-color', info.color);
  $('support').disabled = run.charge < 60;
  $('support').innerHTML = run.charge>=60 ? '지원<small>준비</small>' : `지원<small>${Math.floor(run.charge)}/60</small>`;
  $('dash').disabled = p.dashCooldown > 0;
  $('dash').innerHTML =
    `${run.capture?.id==='fan_turret'?'회피 사격':'회피'}<small>${p.dashCooldown > 0 ? p.dashCooldown.toFixed(1) + '초' : '준비'}</small>`;
  $('residual-hud').hidden = !run.residual;
  if (run.residual)
    $('residual-hud').textContent =
      `잔류 ${Math.ceil(run.residual.left)}초 · ${run.residual.progress.toFixed(0)}/${run.stage === 2 ? 3 : 10}`;
  if (performance.now() > toastUntil) $('toast').textContent = '';
  if (performance.now() > bannerUntil || (!run.stage && run.stageTime < 1 && run.player.moving))
    $('stage-banner').textContent = '';

}
function research() {
  view = 'research';
  document.body.dataset.scene = 'detail';
  panel(
    shell(
      '병기 연구',
      `<p class="balance">보유 ${profile.credits} C</p><div class="research-list">${researchOptions(profile)
        .map((r) => {
          const owned = profile.research.includes(r.id);
          return `<article><span>${captureIcon(r.id) || icon(r.id === 'supply_control' ? 'growth_wrench' : r.id === 'laser_pool' ? 'precision_scope' : 'capture_lens')}</span><div><h2>${r.name}</h2><p>${recovered[r.id]?.[2] || r.desc}</p><small>${owned ? '연구 완료' : r.eligible ? recovered[r.id] ? '연구 시 첫 보급 예약' : '자격 확보' : r.requirement || '이 병기를 노획해 귀환'}</small></div><button data-research="${r.id}" ${owned || !r.eligible || profile.credits < r.cost || profile.active ? 'disabled' : ''}>${owned ? '완료' : `${r.cost} C`}</button>${owned && CAPTURES.some((c) => c.id === r.id) ? `<button class="reserve" data-reserve="${r.id}" aria-pressed="${profile.reserved === r.id}">${profile.reserved === r.id ? '첫 보급 예약됨' : '첫 보급 예약'}</button>` : ''}</article>`;
        })
        .join('')}</div>${profile.active ? '<p>진행 중인 판을 정산하면 연구할 수 있어요.</p>' : ''}`,
    ),
  );
}
function records() {
  view = 'records';
  document.body.dataset.scene = 'detail';
  panel(
    shell(
      '전투 기록',
      `<p>최고 ${profile.best.toLocaleString()}점 · 완수 ${profile.wins}회</p>${profile.recent.length ? `<div class="record-list">${profile.recent.map((r) => `<article><b>${r.won ? '작전 완수' : r.extracted ? '귀환' : '전투 종료'} · STAGE ${r.stage + 1}</b><p>${r.kills} KO · ${r.score}점 · ${clock(r.seconds)} · +${r.credits} C</p><small>시드 ${r.seed}${r.fusion ? ' · ' + r.fusion : ''}</small></article>`).join('')}</div>` : '<p>아직 기록이 없어요. 첫 출격을 다녀오세요.</p>'}`,
    ),
  );
}
function loadout() {
  view = 'loadout';
  document.body.dataset.scene = 'detail';
  panel(
    shell(
      '출격 무장',
      `<h2>${hero === 'marco' ? '마르코' : '피오'}</h2><p>${hero === 'marco' ? '주황 표적을 단 적 옆으로 달리면 약점이 드러나요. 표적과 약점을 3번 맞힐 때마다 관통탄이 나가고, 정예나 보스의 약점을 부수면 피해가 2%씩 늘어요.' : '파란 표식을 단 적, 정예, 군수함에서 부품이 나와요. 주우면 주변 XP가 따라오고 3초 동안 빨라져요. 6개마다 전리품을 하나씩, 최대 8번 얻어요.'}</p>${starterButtons()}<p>${profile.stats.weapons.length >= 2 ? '고른 무기는 다음 새 출격부터 들고 나가요.' : '한 판에서 무기 두 종류를 들어 보면 시작 무기를 고를 수 있어요.'}</p><p>무기 3칸 · L6 진화 · L10 최대<br>첫 보스 뒤 개조권으로 합체 / 과충전 / 긴급 보급</p>`,
    ),
  );
}
function settings() {
  view = 'settings';
  document.body.dataset.scene = 'detail';
  panel(
    shell(
      '환경 설정',
      `<label class="setting"><input type="checkbox" data-setting="sound" ${profile.settings.sound ? 'checked' : ''}>전투 효과음</label><label class="setting"><input type="checkbox" data-setting="reduced" ${profile.settings.reduced ? 'checked' : ''}>플래시·흔들림 줄이기</label><p>설정과 기록은 이 브라우저에 저장돼요.</p>`,
    ),
  );
}
ui.addEventListener('pointerdown', (e) => {
  pointerButton = e.target.closest('button');
});
ui.addEventListener('pointercancel', () => (pointerButton = null));
ui.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (e.detail > 0 && pointerButton !== b) return;
  pointerButton = null;
  if (profile.settings.sound) audio.unlock();
  if (b.dataset.kit) {
    if (profile.harborPass && !profile.active) await launch(false, b.dataset.kit);
  } else if (b.dataset.hero) {
    hero = b.dataset.hero;
    home();
  } else if (b.dataset.starter) {
    starter = b.dataset.starter;
    if (view === 'result')
      for (const option of ui.querySelectorAll('[data-starter]')) option.setAttribute('aria-pressed', option === b);
    else loadout();
  } else if (b.dataset.research) {
    if (buyResearch(profile, b.dataset.research)) {
      saveProfile(profile, storage);
      research();
    }
  } else if (b.dataset.reserve) {
    profile.reserved = b.dataset.reserve;
    saveProfile(profile, storage);
    research();
  } else if (b.dataset.choice !== undefined) {
    const i = Number(b.dataset.choice);
    if (choiceBanish) {
      if (banish(run, i)) choiceBanish = false;
    } else choose(run, i);
    save();
    menuStamp = '';
    sync();
  } else {
    switch (b.dataset.action) {
      case 'home':
        home();
        break;
      case 'launch':
        if (!profile.harborPass) await launch();
        else panel(shell('희귀 무장 출격', `<p>보유 ${profile.harborPass}회 · 선택 즉시 Lv.1 출격</p>${kitChoices()}
          <button data-action="keep-kit">보관하고 기본 무장으로 출격</button>`));
        break;
      case 'keep-kit':
        await launch();
        break;
      case 'continue':
        await launch(true);
        break;
      case 'replace-run':
        panel(
          shell(
            '새 출격 준비',
            `<p>진행 중인 판을 끝내고 성과를 정산해요. 무장과 레벨은 처음으로 돌아가요.</p><button class="primary" data-action="replace-confirm">정산하고 새 출격 준비</button>`,
          ),
        );
        break;
      case 'replace-confirm':
        run = profile.active;
        finish(run, false);
        settle(profile, run);
        saveProfile(profile, storage);
        home();
        break;
      case 'research':
        research();
        break;
      case 'records':
        records();
        break;
      case 'loadout':
        loadout();
        break;
      case 'settings':
        settings();
        break;
      case 'resume':
        action(run, 'resume');
        menuStamp = '';
        sync();
        break;
      case 'reroll':
        reroll(run);
        save();
        menuStamp = '';
        sync();
        break;
      case 'banish':
        choiceBanish = !choiceBanish;
        menuStamp = '';
        sync();
        break;
      case 'close-choice':
        if (run.overlay?.type === 'forge') run.forgeSaved = true;
        run.status = 'playing';
        run.overlay = null;
        run.offers = [];
        save();
        menuStamp = '';
        sync();
        break;
      case 'retreat':
        panel(
          shell(
            '귀환 정산',
            `<p>무장과 레벨은 다음 판에 처음으로 돌아가요. 성과와 발견 기록은 남아요.</p><button class="primary" data-action="retreat-confirm">정산하고 귀환</button>`,
            'resume',
          ),
        );
        break;
      case 'retreat-confirm':
        finish(run, false);
        showResult();
        break;
      case 'residual':
        action(run, 'resume');
        startResidual(run);
        menuStamp = '';
        save();
        sync();
        break;
    }
  }
});
ui.addEventListener('change', (e) => {
  const id = e.target.dataset.setting;
  if (!id) return;
  profile.settings[id] = e.target.checked;
  if (id === 'sound') {
    if (e.target.checked) audio.unlock();
    else audio.suspend();
  }
  saveProfile(profile, storage);
});
$('pause').onclick = () => {
  action(run, 'pause');
  menuStamp = '';
  sync();
  save();
};
$('inventory').onclick = () => {
  action(run, 'pause');
  menuStamp = 'inventory';
  pauseMenu(true);
  save();
};
$('forge').onclick = () => {
  action(run, 'forge');
  menuStamp = '';
  sync();
  save();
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
  if (view !== 'play') return;
  if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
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
    if (run.status === 'playing') action(run, 'pause');
    else if (run.status === 'paused') action(run, 'resume');
    menuStamp = '';
    sync();
    return;
  }
  if (run.status === 'choice' && /^[1-5]$/.test(e.key)) {
    ui.querySelector(`[data-choice="${Number(e.key) - 1}"]`)?.click();
    return;
  }
  if (run.status !== 'playing') return;
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  if (!e.repeat) {
    if (e.code === 'Space') action(run, 'dash');
    if (e.key.toLowerCase() === 'q') action(run, 'support');
    if (e.key.toLowerCase() === 'e') action(run, 'interact');
    if (e.key.toLowerCase() === 'g') action(run, 'forge');
  }
  sync();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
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
window.addEventListener('resize', () => {
  if (run?.status === 'playing') {
    action(run, 'pause');
    menuStamp = '';
    sync();
  }
  renderer?.resize();
});
let lastCrowdSound = 0;
let last = 0,
  accumulator = 0,
  hudAt = 0,
  slowFrames = 0,
  koSeen = 0,
  dangerShown = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.12, (now - (last || now)) / 1000);
  last = now;
  // Two seconds of mostly late frames, not a single hitch, lowers the canvas resolution.
  if (run?.status === 'playing' && dt < 0.1) {
    slowFrames = Math.max(0, slowFrames + (dt > 0.021 ? 1 : -2));
    if (slowFrames > 90) {
      renderer?.relax();
      slowFrames = 0;
    }
  }
  if (view === 'play' && run) {
    const reduced = profile.settings.reduced || calm.matches;
    // A stop holds the picture, not the hands: held keys and a dash press still count.
    if (run.status === 'playing' && !feel.frozen(now)) {
      accumulator += dt;
      let count = 0;
      while (accumulator >= 1 / 60 && count++ < 7) {
        const x =
            (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
            (keys.has('a') || keys.has('arrowleft') ? 1 : 0) +
            touch.x,
          y =
            (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
            (keys.has('w') || keys.has('arrowup') ? 1 : 0) +
            touch.y;
        step(run, 1 / 60, { x, y });
        accumulator -= 1 / 60;
        if (run.status !== 'playing') break;
      }
    } else accumulator = 0;
    renderer?.draw(run, { reduced, shake: feel.offset(now) });
    const events = run.events.splice(0);
    const sounds = new Set();
    for (const e of events) {
      feel.hit(e.type, now, reduced);
      if (e.type === 'notice') notify(e.text);
      else if (e.type === 'stage') {
        $('stage-banner').innerHTML = `<small data-stage="${run.stage}">STAGE ${run.stage + 1}</small><b>${STAGES[run.stage]}</b>`;
        bannerUntil = now + (run.stage === 2 ? 1200 : 600);
      } else if (e.type === 'relic') {
        const r = RELICS.find((x) => x.id === e.id);
        $('toast').innerHTML =
          `<span class="loot-toast-art">${icon(e.id)}</span><span><b>${e.origin === 'parts' ? '부품 6개 · ' : run.harborLoot === e.id && run.t-run.clearedAt<1 ? '항구 · '+rarity(r)+' ' : ''}${esc(r.name)} ×${run.relics[e.id]}</b><small>${esc(relicImpact(run, e.id) || r.effect)}</small></span>`;
        toastUntil = now + 3500;
      } else if (e.type === 'evolve') {
        $('stage-banner').innerHTML =
          `<small>무기 진화</small><b>${GUNS[e.id].name} ${e.id}</b><span>${EVOLUTION_COPY[e.id]}</span>`;
        bannerUntil = now + 2300;
      } else if (e.type === 'forge-union') {
        $('stage-banner').innerHTML =
          `<small>연계 합체</small><b>${{ conduction: '전도 탄막', thermobaric: '열압 소각', incendiary: '소이 관통' }[run.fusion]}</b><span>${{ conduction: '폭발 지점에서 적 사이로 전도', thermobaric: '불붙은 적에게 추가 폭압', incendiary: '사격 지점에 잔불 생성' }[run.fusion]}</span>`;
        bannerUntil = now + 2300;
      } else if (e.type === 'capture') notify(recovered[e.id][0] + ' 장착 · ' + (e.id === 'fan_turret' ? '회피 사격 준비' : recovered[e.id][2]));
      else if (e.type === 'weapon') notify(`${GUNS[e.id].name} 장착`);
      else if (e.type === 'line-broken') {
        $('stage-banner').innerHTML = '<small>방어선 돌파</small><b>전진!</b><span>XP 회수 · HP +12</span>';
        bannerUntil = now + 1500;
      }
      sounds.add(
        { stage: 'front-entry', weapon: 'choose', relic: 'relic-proc', part: 'relic-proc', suppression:'turret-sweep', 'mark-hit':'xp', capture: 'forge-union', 'line-charge': 'horde', 'line-broken': 'crowd-break' }[
          e.type
        ] || e.type,
      );
    }
    const falls = events.filter((e) => e.type === 'kill').length;
    if (falls >= 4 && now - lastCrowdSound > 220) {
      sounds.add('crowd-break');
      feel.hit(falls >= 8 ? 'rout' : 'crowd', now, reduced);
      lastCrowdSound = now;
    }
    if (falls) {
      const total = run.counts.kills.reduce((a, b) => a + b, 0),
        mark = markPassed(koSeen, total);
      koSeen = total;
      if (mark) {
        $('ko').dataset.mark = mark;
        $('ko').getAnimations?.().forEach((a) => a.cancel());
        if (!reduced)
          $('ko').animate(
            [{ transform: 'scale(1.7)', color: '#fff6dc' }, { transform: 'scale(1)' }],
            { duration: 520, easing: 'cubic-bezier(.2,1.4,.4,1)' },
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
      const priority = [
        'hurt',
        'boss-warning',
        'boss-arrival',
        'boss-defeated',
        'forge-union',
        'evolve',
        'burst',
        'elite-break',
        'horde',
        'front-entry',
        'rampage',
        'level',
        'heal',
        'relic-proc',
        'whoosh',
        'crowd-break',
        'turret-impact',
        'turret-sweep',
        'inferno-spread',
        'turret-volley',
        'inferno-jet',
        'rifle-hit',
        'xp',
        'kill',
      ].find((x) => sounds.has(x));
      if (priority) audio.play(priority);
    }
    if (now > hudAt || run.status !== 'playing') {
      sync();
      hudAt = now + 80;
    }
    if (now > saveAt && run.status !== 'result') {
      saveAt = now + 5000;
      save();
    }
  }
}
home();
// Fetch the field while the player reads the lobby, after its own picture has arrived.
const warmUp = () => prepareArt().catch(() => {});
if (document.readyState === 'complete') warmUp();
else addEventListener('load', warmUp, { once: true });
if (loaded.warning) notify(loaded.warning);
requestAnimationFrame(frame);
