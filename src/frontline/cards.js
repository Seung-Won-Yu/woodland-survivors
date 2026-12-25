// Every choice the field stops for: supplies, level cards, forge, gate and trades.
import { BOSSES, CAPTURES, DOCTRINES, FORMS, GUNS, LINKS, QUALITY, RELICS, RISKS, SKIES, STAGES, TACTICS, skyName } from './data.js';
import { railPreference, stats } from './model.js';
import { relicImpact } from './presentation.js';
import { attackPreview, formPlan, icon, weaponArt } from './icons.js';
import { captureIcon, recovered } from './capture-art.js';
import { forgeHint } from './guide.js';
import { esc, josa } from './text.js';

const RARITY = ['common', 'rare', 'epic', 'legendary'];
const rarityOf = (relic) => RARITY.indexOf(relic.rarity);
export const rarity = (relic) =>
  `<small class="quality" style="--quality:${QUALITY[rarityOf(relic)].color}">${'●'.repeat(rarityOf(relic) + 1)} ${QUALITY[rarityOf(relic)].name}</small>`;
const names = (weapons) => weapons.map((w) => GUNS[w.id].name).join(' + ');

const GEAR = {
  F: ['근접', '가까이 모아 부채꼴로 태워요'],
  R: ['원거리', '거리를 벌리고 무리를 터뜨려요'],
  S: ['근접', '붙은 적을 한꺼번에 쏴 밀쳐내요'],
  H: ['중거리', '앞장선 적부터 빠르게 쏴요'],
  D: ['중거리', '드론 두 대가 가까운 적을 쫓아요'],
  L: ['원거리', '긴 광선이 한 줄을 모두 맞혀요'],
};
export const gunLine = (id) => GEAR[id][1];
const formNames = (id) => `진화 · ${FORMS[id].map((f) => f.name).join(' / ')}`;
const FUSION = {
  conduction: ['로켓이 터지면 최대 6번 전기가 번져요', '기관총과 로켓이 피해·연사 ×1.1'],
  thermobaric: ['불붙은 무리에 로켓이 닿으면 한 번 더 터져요', '화염방사기와 로켓이 피해·연사 ×1.1'],
  incendiary: ['기관총이 맞은 자리에 불이 남아요', '기관총과 화염방사기가 피해·연사 ×1.1'],
};
const OVERCHARGE = { H: '이중 급탄', F: '고압 노즐', R: '연속 발사관', S: '이중 장전', D: '편대 비행', L: '과열 렌즈' };
export const fusionName = (id) => LINKS.find((link) => link[2] === id)?.[3];
export const fusionLine = (id) => FUSION[id][0];

// A number that changes reads as "before → after" in its own column.
const change = (name, before, after, unit = '') => ({ name, before, after, unit });
function rankCard(run, c) {
  const w = run.weapons.find((w) => w.id === c.id),
    before = stats(run, w),
    next = { ...w, level: w.level + 1, evolved: w.level + 1 >= 6, form: c.form ?? w.form };
  for (const a of c.axes) next[a] += QUALITY[c.quality].points;
  const after = stats(run, next),
    evolving = w.level === 5;
  const form = evolving && FORMS[c.id][c.form || 0];
  return {
    title: form ? form.name : GUNS[c.id].name,
    step: [w.level, w.level + 1],
    rows: [
      ...(form ? [form.line] : []),
      ...c.axes.map((a) =>
        a === 'power'
          ? change('피해', +before.damage.toFixed(1), +after.damage.toFixed(1))
          : a === 'tempo'
            ? change('초당', before.frequency.toFixed(1), after.frequency.toFixed(1), '회')
            : c.id === 'R'
              ? change('폭발', Math.round(before.radius), Math.round(after.radius))
              : change('사거리', Math.round(before.range), Math.round(after.range)),
      ),
    ],
    detail: evolving ? '' : w.level < 5 ? `진화까지 ${6 - w.level}번` : '바로 적용돼요',
    image: form ? formPlan(c.id, c.form || 0) : weaponArt(c.id),
    kind: evolving ? `${GUNS[c.id].name} 진화` : c.focus ? '집중 성장' : '무기 강화',
    quality: c.quality,
    rail: w.level < 6 ? w.level : 0,
    tone: evolving ? 'power-step' : c.focus ? 'plan-step' : '',
  };
}
function relicCard(run, c) {
  const r = RELICS.find((x) => x.id === c.id),
    owned = run.relics[c.id] || 0,
    received = c.kind === 'received',
    dock = run.overlay.type === 'dock';
  return {
    title: r.name + (received && owned > 1 ? ` ×${owned}` : ''),
    rows: [relicImpact(run, c.id, owned + (received ? 0 : 1)) || r.effect],
    detail: dock
      ? c.alarm
        ? '위협 +1 · 보스 HP +5% · 격파 점수 +10%'
        : 'HP 32도 함께 회복해요'
      : `${r.condition}${owned && !received ? ` · ${owned}개 → ${owned + 1}개` : ''}`,
    image: icon(c.id),
    kind: `전리품 · ${QUALITY[rarityOf(r)].name}`,
    quality: rarityOf(r),
    loss: !!c.alarm,
  };
}
function gateCard(run, c) {
  if (c.kind === 'advance') {
    const next = run.stage + 1,
      weather = run.skies?.[next];
    return {
      title: STAGES[next],
      rows: [
        ...(weather ? [`${skyName(weather, next)} · ${SKIES[weather].line}`] : []),
        run.stage
          ? '왼쪽 부두에 희귀 보급이 있어요'
          : { F: '왼쪽 차량기지가 화염에 유리해요', R: '오른쪽 신호소가 로켓에 유리해요' }[railPreference(run)] ||
            '차량기지와 신호소 중 하나를 골라요',
      ],
      detail: 'HP 15%를 채우고 떠나요. 바닥에 남은 것은 두고 가요',
      kind: '다음 전선',
      image: `<span class="front-pic front-${next}"></span>`,
      tone: 'plan-step',
    };
  }
  if (c.kind === 'extract')
    return {
      title: '귀환',
      rows: [run.stage === 2 ? '다음 출격에 쓸 희귀 무장을 챙겨요' : '모은 크레딧과 도안을 챙겨요'],
      detail: '다음 판은 새 지형에서 Lv.1로 시작해요',
      kind: '여기서 마치기',
      image: icon('extract'),
    };
  return {
    title: '더 싸우기',
    rows: ['남은 보급과 XP를 모아요'],
    detail: '오래 머물수록 추격이 거세져요',
    kind: '이 전선에 남기',
    image: icon('stay'),
  };
}
function salvageCard(run) {
  const id = CAPTURES[run.stage].id,
    w = run.weapons[0],
    healed = Math.round(Math.min(run.player.maxHp * 0.3, run.player.maxHp - run.player.hp));
  return {
    title: `${recovered[id][0]} 분해`,
    rows: [`HP +${healed}`, w.level >= 10 ? '40 G' : change(GUNS[w.id].name, `L${w.level}`, `L${w.level + 1}`)],
    detail: run.capture?.id === id ? '이미 같은 병기를 달고 있어요' : '위협은 오르지 않아요',
    kind: '바로 정비',
    image: icon('growth_wrench'),
  };
}
function captureCard(run, c) {
  const [title, , pattern, tip] = recovered[c.id],
    field = c.kind === 'capture';
  return {
    title,
    rows: [pattern],
    detail:
      field && run.threat >= 6
        ? '위협이 최대라 노획할 수 없어요'
        : run.capture
          ? `${recovered[run.capture.id][0]} 대신 달아요 · ${tip}`
          : tip,
    kind: field ? `${BOSSES[run.stage]} 노획 · 위협 +1` : '노획 병기',
    image: captureIcon(c.id),
  };
}
export function describe(run, c) {
  switch (c.kind) {
    case 'rank':
      return rankCard(run, c);
    case 'weapon': {
      const last = run.overlay.type === 'level' && run.weapons.length === 2;
      return {
        title: GUNS[c.id].name,
        rows: [GEAR[c.id][1]],
        detail: formNames(c.id),
        kind: last ? '세 번째 무기 · 빈 자리' : `새 무기 · ${GEAR[c.id][0]}`,
        image: weaponArt(c.id),
        tone: last ? 'plan-step' : '',
      };
    }
    case 'tactic':
      return {
        title: TACTICS[c.id].name,
        rows: [TACTICS[c.id].line],
        detail: TACTICS[c.id].tip,
        kind: '',
        image: icon(c.id),
        tone: 'tactic-step',
      };
    case 'doctrine': {
      const n = run.doctrines[c.id] || 0;
      return {
        title: DOCTRINES[c.id].name,
        step: [n, n + 1],
        rows: [n ? DOCTRINES[c.id].desc : DOCTRINES[c.id].first],
        detail: n ? '모든 무기에 적용돼요 · 최대 L5' : '첫 단계는 두 배로 올라요',
        kind: '교범',
        image: icon(c.id),
      };
    }
    case 'relic':
    case 'received':
      return relicCard(run, c);
    case 'risk': {
      const r = RISKS.find((r) => r.id === c.id);
      return { title: r.name, rows: [r.gain], detail: r.loss, loss: true, kind: '위험 거래', image: icon('reinforced_casing') };
    }
    case 'tune': {
      const w = run.weapons.find((w) => w.id === c.id);
      return {
        title: w.level === 5 ? FORMS[c.id][c.form || 0].name : GUNS[c.id].name,
        step: [w.level, w.level + 1],
        rows: [w.level === 5 ? FORMS[c.id][c.form || 0].line : '화력과 연사가 함께 올라요'],
        detail: '한 번 무료예요. 개조권은 그대로 남아요',
        kind: '보스 전리품',
        image: w.level === 5 ? formPlan(c.id, c.form || 0) : weaponArt(c.id),
        tone: 'plan-step',
      };
    }
    case 'fusion':
      return {
        title: fusionName(c.id),
        rows: [FUSION[c.id][0]],
        detail: FUSION[c.id][1],
        kind: '무기 합체 · 개조권 1',
        image: c.pair.map(weaponArt).join(''),
        tone: 'power-step',
      };
    case 'overcharge':
      return {
        title: OVERCHARGE[c.id],
        rows: ['피해 ×1.2 · 연사 ×1.2'],
        detail: `${GUNS[c.id].name} 하나에 힘을 모두 실어요`,
        kind: '집중 개조 · 개조권 1',
        image: weaponArt(c.id),
      };
    case 'emergency':
      return {
        title: '긴급 보급',
        rows: ['희귀 이상 전리품 1개', 'HP 30% 회복'],
        detail: '합체 대신 버티는 쪽을 골라요',
        kind: '생존 개조 · 개조권 1',
        image: icon('combat_bandage'),
      };
    case 'capture':
    case 'capture-supply':
      return captureCard(run, c);
    case 'salvage':
      return salvageCard(run);
    case 'heal':
      return { title: '야전 정비', rows: ['최대 HP +4', 'HP 12 회복'], detail: '바로 적용돼요', kind: '정비', image: icon('combat_bandage') };
    case 'decline':
      return { title: '지나가기', rows: ['지금 장비 그대로'], detail: '아무것도 잃지 않아요', kind: '거절', image: icon('decline') };
    default:
      return gateCard(run, c);
  }
}

const row = (r) =>
  typeof r === 'string'
    ? `<span class="effect">${esc(r)}</span>`
    : `<span class="effect delta"><span>${r.name}</span><i>${r.before}</i><em>→</em><strong>${r.after}${r.unit}</strong></span>`;
function offer(run, c, index, banishing) {
  const d = describe(run, c),
    canBanish = banishing && (c.kind === 'weapon' || (c.kind === 'doctrine' && !run.doctrines[c.id])),
    disabled =
      (c.price && run.gold < c.price) || (c.kind === 'capture' && run.threat >= 6) || (banishing && !canBanish),
    verb = c.price ? `${c.price} G` : banishing ? '제외' : c.kind === 'received' ? '받기' : '선택';
  const rail = d.rail
    ? `<i class="rank-rail" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="${i < d.rail ? 'owned' : i === d.rail ? 'gain' : ''}"></i>`).join('')}</i>`
    : '';
  return `<button class="offer ${d.tone || ''}" data-choice="${index}" data-quality="${d.quality || 0}" style="--quality:${QUALITY[d.quality || 0].color}" ${disabled ? 'disabled' : ''}>
    <span class="offer-art">${d.image}</span>
    <span class="offer-content">${d.kind ? `<small>${d.kind}</small>` : ''}
      <strong>${esc(d.title)}${d.step ? ` <span class="step">L${d.step[0]} → L${d.step[1]}</span>` : ''}</strong>
      ${d.rows.map(row).join('')}
      ${d.detail ? `<span class="offer-detail${d.loss ? ' loss' : ''}">${esc(d.detail)}</span>` : ''}${rail}</span>
    <span class="offer-verb"${c.price || banishing ? ' data-price' : ''}>${verb} <kbd>${index + 1}</kbd></span></button>`;
}
// The opening rack shows how a weapon fires, because nothing has been fired yet.
function supply(run, c, index) {
  const d = describe(run, c),
    weapon = c.kind === 'weapon';
  const link =
    weapon &&
    !run.forged &&
    LINKS.find(([a, b]) => run.weapons.some((w) => (w.id === a && c.id === b) || (w.id === b && c.id === a)));
  const partner = link && GUNS[link[0] === c.id ? link[1] : link[0]].name;
  return `<button class="kit-option${link ? ' kit-linked' : ''}" data-choice="${index}" data-gear="${weapon ? c.id : 'item'}">
    <span class="kit-window" aria-hidden="true">${weapon ? attackPreview(c.id) : ''}${d.image}</span>
    <span class="kit-text"><small class="kit-type">${weapon ? GEAR[c.id][0] : d.kind}</small>
      <strong>${esc(d.title)}</strong>${d.rows.map(row).join('')}
      <small>${link ? `${josa(partner, '과/와')} 합체하면 ${link[3]}` : esc(weapon ? formNames(c.id) : d.detail)}</small></span>
    <kbd aria-hidden="true">${index + 1}</kbd></button>`;
}

const TITLE = {
  level: '레벨 업',
  gate: '다음은 어디로',
  wreck: '보스 잔해',
  forge: '병기 개조',
  dock: '부두 보급',
  emergency: '긴급 보급',
  risk: '위험 거래',
  vendor: '야전 상점',
  residual: '잔류 보상',
  loot: '전리품',
  supply: '무장 보급',
};
export function choiceScreen(run, banishing) {
  const type = run.overlay.type,
    level = type === 'level',
    supplying = type === 'supply',
    drilling = level && run.offers[0]?.kind === 'tactic';
  const over = level
    ? `Lv.${run.level - run.pendingLevels + 1} · ${drilling ? '싸우는 방식을 골라요' : '하나를 골라요'}`
    : type === 'dock'
      ? 'XP +48 · 바닥 XP 회수'
      : `${run.stage + 1} · ${STAGES[run.stage]}`;
  const side = supplying
    ? '무료 · 하나만'
    : type === 'vendor'
      ? `보유 ${run.gold} G`
      : type === 'loot'
        ? ''
        : '';
  const note =
    type === 'wreck' && run.offers.length > 1
      ? '노획은 원 안에서 6초를 버텨야 해요. 맞으면 1초가 깎이고 20초가 지나면 사라져요.'
      : type === 'forge' && !run.offers.some((c) => c.kind === 'fusion')
        ? forgeHint(run)
        : '';
  const foot = level
    ? `<button data-action="reroll" ${run.rerolls ? '' : 'disabled'}>다시 뽑기 ${run.rerolls}</button>${drilling ? '' : `<button data-action="banish" aria-pressed="${!!banishing}" ${run.banishes ? '' : 'disabled'}>${banishing ? '제외 취소' : `후보 빼기 ${run.banishes}`}</button>`}`
    : ['emergency', 'residual', 'loot', 'dock'].includes(type)
      ? ''
      : `<button data-action="close-choice">${type === 'forge' ? '개조권 아껴 두기' : supplying ? '나중에 받기' : '전투로 돌아가기'}</button>`;
  return `<section class="sheet plate choice-sheet ${type}-sheet" role="dialog" aria-modal="true" aria-labelledby="choice-title">
    <header><div><span class="overline">${over}</span><h1 class="shout" id="choice-title">${level && run.offers.some((c) => c.form != null) ? '무기 진화' : drilling ? '전술' : TITLE[type] || '보급 선택'}</h1></div>${side ? `<span class="side-note">${side}</span>` : ''}</header>
    ${note ? `<p class="inline-note">${note}</p>` : ''}
    <div class="${supplying ? 'kit-options' : 'offers'}">${run.offers.map((c, i) => (supplying ? supply : offer)(run, c, i, banishing)).join('')}</div>
    ${foot ? `<footer>${supplying ? `<span>지금 든 무기 · ${names(run.weapons)}</span>` : ''}${foot}</footer>` : ''}</section>`;
}
