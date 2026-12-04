import {GUNS,buildPaths,capstoneName,fusionTitle,isCapturedTurret} from './content.js';
import {assemblyOptions,canOpenLevel} from './model.js';
import {escapeHtml as e,itemArt} from './interface.js';

export function weaponPlans(run,index){
 const weapon=run.weapons[index];
 if(!weapon)return [];
 const own=weapon.fusion?`installed:${weapon.uid}`:`evolve:${weapon.id}`;
 return buildPaths(run).filter(path=>path.id===own||!weapon.fusion&&!isCapturedTurret(weapon)
  &&path.id.startsWith('fusion:')&&path.id.split(':').slice(1).includes(weapon.id));
}

export function weaponPlanView(run,index){
 const w=run.weapons[index];if(!w)return '';
 const installed=w.fusion?fusionTitle(w.id,w.fusion.secondary,w.fusion.branch):w.evolved?capstoneName(w):isCapturedTurret(w)?'노획 포탑':GUNS[w.id].name;
 const choices=assemblyOptions(run),plans=weaponPlans(run,index);
 const upgradeReady=canOpenLevel({...run,phase:'playing'});
 const upgradeWait=run.queue.length?'보급 수령 후 강화':'교전 후 강화 가능';
 const readyPlans=plans.filter(path=>choices.some(c=>c.id===path.id));
 const assemblyLabel=readyPlans.some(p=>p.id.startsWith('fusion:'))?(readyPlans.some(p=>p.id.startsWith('evolve:'))?'진화·합체 선택 화면':'합체 선택 화면'):'진화 선택 화면';
 const labels={active:'장착 완료',ready:'조립 가능',permit:'조율권 필요',blocked:'선택 불가',progress:'재료 수집 중'};
 const cards=plans.map(path=>{
  const blocked=path.status==='blocked';
  return `<article class="weapon-plan-recipe" data-plan="${e(path.id)}" data-state="${path.status}">
   <header><div><span>${path.id.startsWith('fusion:')?'두 무기 합체':'단일 진화'}</span><h3>${e(path.title)}</h3></div><b>${labels[path.status]}</b></header>
   ${path.complete?'<p class="plan-installed">이 무장은 이미 완성됐습니다.</p>':`<ul>${path.requirements.map(r=>{
    const gun=Object.keys(GUNS).find(id=>r.detail.startsWith(`${GUNS[id].short} `));
    const name=gun&&(run.weapons.some(w=>w.id===gun&&isCapturedTurret(w))?'노획 포탑':GUNS[gun].name);
    const detail=gun?`${name} ${r.detail.slice(2)}`:r.detail;
    return `<li data-met="${r.remaining===0}"><span aria-hidden="true">${r.remaining===0?'✓':'○'}</span><span>${e(detail)}</span></li>`;
   }).join('')}${blocked?`<p class="plan-warning">${e(path.detail)}</p>`:''}`}
  </article>`;
 }).join('');
 return `<section class="sheet weapon-plan" role="dialog" aria-modal="true" aria-labelledby="weapon-plan-title">
  <header class="weapon-plan-heading">${itemArt(isCapturedTurret(w)?'turret':w.id)}<div><span class="eyebrow">병기 도면 · Ⅱ 전투 정지</span><h2 id="weapon-plan-title">${e(installed)}${!w.evolved&&!w.fusion?` L${w.level}`:''}</h2></div></header>
  <div class="weapon-plan-recipes">${cards}</div>
  ${plans.some(p=>!p.complete&&p.status!=='blocked')?`<p class="plan-permit">조율권 ${run.tuning}개 보유 · 조립 확정 시 1개 사용</p>`:''}
  ${plans.some(p=>!p.complete&&p.status!=='blocked')?'<p class="plan-source">강화 후보는 무작위입니다. 필요한 모듈은 강화·현장 보급에서 발견합니다.</p>':''}
  <footer>${readyPlans.length?`<button class="primary" data-action="plan-assemble">${assemblyLabel}</button>`:run.pendingLevels>0?`<button data-action="plan-upgrade"${upgradeReady?'':' disabled'}>${upgradeReady?'강화 후보 보기':upgradeWait} · ${run.pendingLevels}개</button>`:''}<button data-action="plan-close">전투로 돌아가기</button></footer>
 </section>`;
}
