// The combat overlay: markup, state and the two action buttons. Text only where a shape cannot say it.
import { BOSSES, GUNS, HEROES, REGIONS, STAGES, TACTICS, skyName } from './data.js';
import { coastPlan, edge, nearby, sky, xpNeeded } from './model.js';
import { siteInfo } from './presentation.js';
import { icon, mark, weaponArt } from './icons.js';
import { captureIcon, recovered } from './capture-art.js';
import { beaconNote, bossHint, fieldGuide } from './guide.js';
import { clock, esc } from './text.js';
import { STREAK } from './streak.js';

const pips = (n) => '<i></i>'.repeat(n);

export function createHud() {
  const $ = (id) => document.getElementById(id);
  $('hud').innerHTML = `<div class="xp-strip"><i id="xp-fill"></i></div>
    <section class="vitals trim"><span class="portrait"><i id="hero-face"></i></span><div>
      <p><b id="hero-level"></b><span id="hero-name"></span></p>
      <div class="hp-bar"><i id="hp-fill"></i><span id="hp-text"></span></div>
      <div class="trait"><small id="role-progress"></small><span class="pips" id="role-pips"></span></div></div></section>
    <section class="score"><div><span id="sky" role="img"></span><span id="stage-clock" class="trim"></span><button id="pause" aria-label="잠시 멈춤">Ⅱ</button></div>
      <b id="ko" class="shout"></b><div class="tally-line"><b id="streak" hidden></b><b id="gold"></b></div></section>
    <div id="coast-signal" class="trim" hidden><i aria-hidden="true"></i><span></span><b></b></div>
    <section id="boss-hud" class="trim" hidden><div><b id="boss-name"></b><small id="boss-hint"></small></div>
      <div id="boss-hp" role="progressbar" aria-label="보스 내구" aria-valuemin="0" aria-valuemax="100"><i class="ghost"></i><i class="fill"></i></div></section>
    <div class="equipment"><div id="tactics"></div><div id="weapons"></div><button id="forge" hidden></button></div>
    <div id="residual-hud" class="trim" hidden></div><div id="stage-banner"></div>`;
  $('controls').innerHTML = `<div id="stick" aria-label="이동 스틱" role="group"><i></i></div>
    <div class="action-buttons"><button id="interact" hidden></button><div>
      <button id="dash" class="gauge">${mark('dash')}<span>회피</span><kbd>SPACE</kbd></button>
      <button id="support" class="gauge">${mark('support')}<span>지원</span><kbd>Q</kbd></button></div></div>`;
  const shown = new Map();
  // Touch the page only when a value really changed.
  const once = (key, value, apply) => {
    if (shown.get(key) === value) return false;
    shown.set(key, value);
    apply(value);
    return true;
  };
  const text = (id, value) => once(id, value, (v) => ($(id).textContent = v));
  const html = (id, value) => once(id, value, (v) => ($(id).innerHTML = v));
  const style = (id, name, value) => once(id + name, value, (v) => $(id).style.setProperty(name, v));
  const hide = (id, value) => once(id + '?', value, (v) => ($(id).hidden = v));
  const flag = (id, name, value) =>
    once(id + '.' + name, value, (v) => (v ? $(id).setAttribute(name, v) : $(id).removeAttribute(name)));

  function trait(run) {
    const { trait: name, steps } = HEROES[run.operator];
    const daon = run.operator === 'daon',
      spent = daon && run.partRewards >= 8,
      armed = run.operator === 'hajin' && run.suppression,
      lit = armed
        ? steps
        : daon
          ? run.parts
          : (run.operator === 'maru' ? run.closeKills || 0 : run.weakHits) % steps;
    html('role-pips', spent ? '' : pips(steps));
    [...$('role-pips').children].forEach((pip, i) => (pip.className = i < lit ? 'on' : ''));
    flag('role-pips', 'data-ready', armed ? 'true' : '');
    text('role-progress', spent ? '부품 하나에 5 G' : armed ? `${name} 준비` : name);
  }
  function weapons(run) {
    html(
      'weapons',
      run.weapons
        .map(
          (w) =>
            `<span class="weapon-slot slot${w.evolved ? ' evolved' : ''}${run.fusionPair?.includes(w.id) ? ' linked' : ''}" aria-label="${GUNS[w.id].name} L${w.level}${w.evolved ? ' 진화' : ''}">${weaponArt(w.id)}<small>${w.evolved ? '★' : 'L'}${w.level}${w.overcharged ? ' ↑' : ''}</small><span class="pips" style="--n:${Math.min(6, w.level)}"></span></span>`,
        )
        .join('') +
        (run.capture
          ? `<span class="weapon-slot slot captured" aria-label="${recovered[run.capture.id][0]}">${captureIcon(run.capture.id)}<small>${recovered[run.capture.id][1]}</small></span>`
          : ''),
    );
  }
  // A tactic lights up for exactly as long as it pays out.
  function tactics(run) {
    const held = run.tactics || [];
    html(
      'tactics',
      held.map((id) => `<span class="slot" role="img" aria-label="${TACTICS[id].name}">${icon(id, 24)}</span>`).join(''),
    );
    held.forEach((id, i) =>
      once('tactic' + i, edge(run, id), (on) => $('tactics').children[i].classList.toggle('on', on)),
    );
  }
  function guide(run) {
    const g = fieldGuide(run);
    hide('coast-signal', !g);
    if (!g) return;
    const el = $('coast-signal'),
      arrow = el.firstElementChild;
    flag('coast-signal', 'data-mode', g.mode);
    arrow.hidden = g.angle === null;
    arrow.style.transform = g.angle == null ? '' : `rotate(${g.angle}rad)`;
    once('guide-name', g.name, (v) => (el.children[1].textContent = v));
    once('guide-note', g.note, (v) => (el.children[2].textContent = v));
  }
  function boss(run) {
    hide('boss-hud', !run.boss);
    if (!run.boss) return;
    const left = Math.max(0, run.boss.hp / run.boss.maxHp);
    text('boss-name', BOSSES[run.stage]);
    text('boss-hint', bossHint(run));
    style('boss-hp', '--left', left.toFixed(3));
    flag('boss-hp', 'aria-valuenow', String(Math.ceil(left * 100)));
    // The notch at half health is where the machine changes its pattern.
    flag('boss-hp', 'data-phase', run.boss.turned ? 'late' : 'early');
  }
  function interact(run) {
    const o = nearby(run),
      info = siteInfo(run, o);
    hide('interact', !info);
    if (!info) return;
    $('interact').disabled = !!info.blocked;
    html(
      'interact',
      `<b>${esc(info.action)}<kbd>E</kbd></b><span>${esc(o.type === 'beacon' && !info.blocked ? beaconNote(run) : info.detail)}</span>`,
    );
    style('interact', '--site-color', info.color);
  }
  return {
    // Values seen on the previous run must not mask the first frame of the next one.
    reset() {
      shown.clear();
    },
    // Kills in a row, shown once they are worth a look.
    streak({ count, heat, left }) {
      hide('streak', count < STREAK.shown);
      if (count < STREAK.shown) return;
      html('streak', `${count}<small>연속</small>`);
      flag('streak', 'data-heat', String(heat));
      style('streak', '--left', left.toFixed(2));
    },
    sync(run) {
      const p = run.player,
        left = REGIONS[run.stage].baseSeconds - run.stageTime;
      text('hero-name', HEROES[run.operator].name);
      flag('hero-face', 'class', `face face-${run.operator}`);
      text('hero-level', `Lv.${run.level}`);
      style('hp-fill', 'width', `${((100 * p.hp) / p.maxHp).toFixed(1)}%`);
      text('hp-text', `${Math.ceil(p.hp)} / ${Math.ceil(p.maxHp)}${p.shield > 0 ? ` +${Math.ceil(p.shield)}` : ''}`);
      flag('hud', 'data-low', p.hp < p.maxHp * 0.3 ? 'true' : '');
      style('xp-fill', 'width', `${((100 * run.xp) / xpNeeded(run.level)).toFixed(1)}%`);
      trait(run);
      text(
        'stage-clock',
        `${STAGES[run.stage].split(' ')[0]} ${left > 0 ? clock(left) : `추격 +${clock(-left)}`}`,
      );
      text('ko', `${run.counts.kills.reduce((a, b) => a + b, 0)} KO`);
      text('gold', String(run.gold));
      weapons(run);
      tactics(run);
      const weather = sky(run);
      html('sky', weather ? icon(weather, 24) : '');
      flag('sky', 'aria-label', weather ? skyName(weather, run.stage) : '');
      guide(run);
      boss(run);
      interact(run);
      hide('forge', !run.forgeToken || run.forged);
      if (run.forgeToken && !run.forged) {
        text('forge', coastPlan(run)?.ready ? '무기 합체' : '병기 개조');
        flag('forge', 'class', !run.stage && !run.forgeSaved ? 'reward' : '');
      }
      // Cooldown and charge rise from the bottom of each button.
      $('dash').disabled = p.dashCooldown > 0;
      style('dash', '--fill', (1 - p.dashCooldown / 2).toFixed(2));
      flag('dash', 'data-counter', run.capture?.id === 'fan_turret' ? 'true' : '');
      $('support').disabled = run.charge < 60;
      style('support', '--fill', Math.min(1, run.charge / 60).toFixed(2));
      hide('residual-hud', !run.residual);
      if (run.residual)
        text(
          'residual-hud',
          `남은 ${Math.ceil(run.residual.left)}초 · ${run.residual.progress.toFixed(0)}/${run.stage === 2 ? 3 : 10}`,
        );
    },
  };
}
