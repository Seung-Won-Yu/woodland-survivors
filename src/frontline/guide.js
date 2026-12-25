// What the field asks of the player right now. Pure reads of a run, no DOM.
import { CAPTURES, GUNS } from './data.js';
import { DOCK, RECOVERY, coastPlan, lineLeft, railPreference, xpNeeded } from './model.js';
import { railGuide } from './rail-art.js';
import { josa } from './text.js';

// What took the most health, and what to do about it next time.
const WOUNDS = {
  touch: ['병사와 부딪쳐', '둘러싸이기 전에 회피로 뚫고 나가세요'],
  ram: ['장갑차 돌진에', '붉은 길이 깔리면 옆으로 비켜요'],
  rush: ['방패병 돌진에', '붉은 줄이 보이면 옆으로 한 걸음 비켜요'],
  bullet: ['부채 탄막에', '뒤로 물러나면 탄 사이가 벌어져요'],
  shell: ['포탄에', '바닥의 붉은 원이 다 차기 전에 벗어나요'],
  track: ['철도 포격에', '붉은 선이 깔리면 선 밖으로 나가요'],
  tide: ['항구 충격파에', '고리 안쪽이나 푸른 틈으로 피해요'],
};
export function cause(run) {
  const [why, lost] = Object.entries(run.counts.hurt || {}).sort((a, b) => b[1] - a[1])[0] || [];
  return WOUNDS[why] ? { lost: Math.round(lost), by: WOUNDS[why][0], advice: WOUNDS[why][1] } : null;
}
const metres = (dx, dy) => Math.ceil(Math.hypot(dx, dy) / 22);

export function bossHint(s) {
  const b = s.boss;
  if (b.turnUntil > s.t) return '형태 전환 중';
  if (s.stage === 2) {
    const h = s.hazards.find((h) => h.harbor);
    if (h?.gap != null) return '푸른 틈으로 피하기';
    if (h?.type === 'tide') return h.inner ? '바깥이 터져요 · 안으로' : '가운데가 터져요 · 밖으로';
    if (h) return '포격 고정 · 옆으로 피하기';
    if (b.exposed > s.t) {
      if (b.hitCycle === b.cycle) return '핵이 곧 닫혀요';
      const d = Math.hypot(s.player.x - b.x, s.player.y - b.y);
      if (railPreference(s) === 'F') return d < 165 ? '핵 노출 · 화염 ×2.25' : '핵 노출 · 더 가까이';
      if (railPreference(s) === 'R') return d >= 180 ? '핵 노출 · 로켓 ×3' : '핵 노출 · 거리 벌리기';
      return '핵 노출 · 집중 공격';
    }
    return '폭발을 피하면 핵이 열려요';
  }
  if (s.stage === 1) {
    const line = s.hazards.find((h) => h.type === 'line' && h.rail);
    if (
      line &&
      s.capture?.id === 'fan_turret' &&
      s.player.dashCooldown <= 0 &&
      s.hazards.some((h) => h.rail && h.center)
    )
      return '열차 쪽으로 회피 · 중앙 차단';
    if (line?.lane) return '차례로 떨어져요 · 푸른 길로';
    if (s.rail?.counterUntil > s.t) return line ? '중앙 차단 · 붉은 선 주의' : '포격을 막았어요';
    if (line) return line.x === line.tx ? '세로 포격 · 좌우로' : '가로 포격 · 위아래로';
    if (s.rail?.route === 'F') {
      if (s.t < s.rail.cooldown) return '반대편으로 이동';
      return s.weapons.some((w) => w.id === 'F') ? '배기구에 불붙이기 · 포격 차단' : '빛나는 배기구 지나가기';
    }
    if (s.rail?.route === 'R' && s.enemies.some((e) => e.relay)) return '거리를 벌려 중계기 파괴';
    return b.exposed > s.t ? '장갑 열림 · 집중 공격' : '교차 포격 주의';
  }
  if (b.charge) return '돌진 중 · 옆으로';
  if (b.windupUntil > s.t) return b.turned ? '연속 돌진 · 붉은 선 밖으로' : '돌진 준비 · 붉은 선 밖으로';
  if (b.recoveringUntil > s.t) return '과열 · 뒤쪽 피해 ×2.1';
  if (b.turned && s.hazards.some((h) => h.type === 'mortar')) return '포탄 낙하 · 원 밖으로';
  return b.weakBroken ? '약점 파괴 · 공격이 느려졌어요' : '부채 탄막 · 뒤로 돌아가기';
}

// { mode, name, note, angle }. `angle` null hides the pointer, undefined shows the mode's own mark.
export function fieldGuide(s) {
  const p = s.player;
  const toward = (o) => ({
    angle: Math.atan2(o.y - p.y, o.x - p.x),
    m: metres(o.x - p.x, o.y - p.y),
    d: Math.hypot(o.x - p.x, o.y - p.y),
  });
  if (s.captureTask) {
    const t = s.captureTask,
      { angle, d } = toward(t),
      inside = d <= RECOVERY.radius;
    return {
      mode: inside ? 'R' : 'F',
      name: `${inside ? '노획' : '원 안으로'} ${t.progress.toFixed(1)} / 6초`,
      note: `남은 시간 ${Math.ceil(t.left ?? 20)}초`,
      angle: inside ? null : angle,
    };
  }
  const forging = s.forgeToken && !s.forgeSaved && !s.forged;
  if (s.gate && s.wreck && !s.wreck.used && !s.residual && !(forging && s.stage === 0)) {
    const { angle, m, d } = toward(s.wreck);
    if (s.t - s.clearedAt < 6 || d < 180)
      return {
        mode: 'R',
        name: `잔해 ${m}m`,
        note: s.capture?.id === CAPTURES[s.stage].id || s.threat >= 6 ? '분해할 수 있어요' : '보스 병기 노획',
        angle,
      };
  }
  if (s.gate && s.stage === 1 && !s.residual) {
    const { angle, m } = toward(s.gate);
    return { mode: 'clear', name: `게이트 ${m}m`, note: '항구로 전진', angle };
  }
  const left = lineLeft(s);
  if (left) {
    const holding = s.line.state === 'hold';
    return {
      mode: 'surge',
      name: `방어선 ${left}명`,
      note: holding ? '다가가면 돌격해요' : '뚫으면 XP 회수 · HP +12',
      angle: holding ? toward(s.line).angle : null,
    };
  }
  if (s.stage === 2 && !s.boss && !s.residual) return harborGuide(s, toward);
  if (s.rail && s.phase === 'field') {
    const [point, name, note, mode] = railGuide(s, railPreference(s));
    const to = point && toward(point);
    return { mode, name: to && to.m > 4 ? `${name} ${to.m}m` : name, note, angle: to ? to.angle : null };
  }
  return s.stage || s.boss || s.residual ? null : coastGuide(s, toward, forging);
}

function harborGuide(s, toward) {
  const dock = s.harbor,
    p = s.player,
    optional = dock && !dock.secured && !s.gate && p.y > 1850,
    west = optional && p.x < 2240,
    point = s.gate || (west ? DOCK : s.sites.find((o) => o.type === 'beacon')),
    { angle, m, d } = toward(point);
  if (west)
    return {
      mode: 'F',
      name: `부두에서 처치 ${dock.progress}/${DOCK.goal}`,
      note: '희귀 보급',
      angle: d <= DOCK.radius ? null : angle,
    };
  return {
    mode: s.gate ? 'clear' : 'field',
    name: `${s.gate ? '귀환' : '최종 보스'} ${m}m`,
    note: s.gate ? '희귀 무장 확보' : optional ? '왼쪽 부두에 희귀 보급' : '피한 뒤에 반격',
    angle,
  };
}

function coastGuide(s, toward, forging) {
  const rack = s.sites.find((o) => o.type === 'supply' && !o.used),
    plan = coastPlan(s),
    toRack = !s.gate && s.stageTime < 24 && rack,
    target = s.gate || toRack || s.sites.find((o) => o.type === 'beacon');
  if (!target) return null;
  if (s.gate && forging)
    return {
      mode: 'reward',
      name: '보스 격파',
      note: plan?.ready ? `${plan.pair[3]} 합체 가능` : '개조권을 쓸 수 있어요',
    };
  const { angle, m, d } = toward(target);
  const grown = plan?.lead.evolved ?? s.weapons.some((w) => w.evolved);
  if (!s.gate && !s.surge && !toRack && d > 460 && s.stageTime < 90 && !grown) {
    let note = plan?.next ? `${GUNS[plan.next.id].name} L${plan.next.level} → L6` : '움직이며 XP 모으기';
    if (s.stageTime < 24) {
      if (s.operator === 'hajin' && s.weakHits < 3 && s.enemies.some((e) => e.marked))
        note = s.enemies.some((e) => e.marked && e.openUntil > s.t) ? '약점이 열렸어요' : '표적 옆으로 달리기';
      if (s.operator === 'daon' && !s.partRewards && s.drops.some((d) => d.type === 'part'))
        note = '파란 부품 줍기';
    }
    return { mode: 'growth', name: `XP ${Math.floor(s.xp)} / ${xpNeeded(s.level)}`, note };
  }
  const place = s.gate ? '전진 게이트' : toRack ? '무료 보급' : '보스 호출';
  const wave = s.surge && Math.max(1, s.surge.wave);
  return {
    mode: s.gate ? 'clear' : s.surge ? 'surge' : 'field',
    name: `${place} ${d < 95 ? '도착' : `${m}m`}`,
    note: s.gate
      ? s.surge?.fusion
        ? `남은 적 ${wave}/4`
        : '철도로 전진'
      : toRack
        ? '사격은 자동이에요'
        : s.surge
          ? `증원 ${wave}/7`
          : plan?.ready
            ? `${plan.pair[3]} 준비`
            : plan?.next
              ? `${GUNS[plan.next.id].name} L${plan.next.level} → L6`
              : '지금 도전할 수 있어요',
    angle,
  };
}

// The beacon's own line, once the player is close enough to press it.
export function beaconNote(s) {
  if (s.stage === 2) return '안팎으로 피하고 핵이 열리면 반격해요';
  if (s.stage === 1)
    return { F: '배기구를 번갈아 지나가요', R: '양쪽 중계기를 부숴요' }[s.rail?.route] || '보상 없이 바로 도전해요';
  const plan = coastPlan(s);
  if (plan?.ready) return `이기면 ${plan.pair[3]} 합체`;
  if (plan?.pair) return `합체 재료 진화 ${+plan.lead.evolved + +plan.partner.evolved}/2`;
  return '이기면 개조권을 얻어요';
}
export function forgeHint(s) {
  const plan = coastPlan(s);
  return plan?.next && plan.pair
    ? `${josa(GUNS[plan.next.id].name, '을/를')} L6까지 키우면 ${plan.pair[3]}으로 합체해요. 개조권은 아껴 둘 수 있어요.`
    : '짝이 맞는 무기 두 개를 L6까지 키우면 합체할 수 있어요.';
}
