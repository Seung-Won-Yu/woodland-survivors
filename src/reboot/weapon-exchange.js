import {GUNS,GUN_BRIEFS,CAPTURED_TURRET,gunEquipLevel,buildPaths,isCapturedTurret,capstoneName} from './content.js';
import {snapshot,choose} from './model.js';
import {growthCost} from './growth.js';
import {escapeHtml as e,itemArt} from './interface.js';

export const weaponLabel=w=>w.fusion||w.evolved?capstoneName(w):isCapturedTurret(w)?CAPTURED_TURRET.name:GUNS[w.id].name;
const materialReady=p=>!!(p?.ready||p?.status==='permit');
const ownPath=(path,id)=>path.id===`evolve:${id}`||path.id.startsWith('fusion:')&&path.id.split(':').slice(1).includes(id);
const role=w=>isCapturedTurret(w)?'중거리 부채꼴 포격':w.branch?GUNS[w.id].branches[w.branch]?.[0]:GUN_BRIEFS[w.id].split(' · ')[0];

// Use the actual transaction on a copy. No spending, RNG draw or persistence in previews.
export function weaponExchange(s,card,slot,branch){
 if(card?.kind!=='gun'||!GUNS[card.weapon]||!s.choices.some(c=>c.id===card.id))return null;
 const old=Number.isInteger(slot)&&slot>=0?s.weapons[slot]:null;
 if(old&&(old.evolved||old.fusion))return null;
 if(!old&&s.weapons.length>=3||Number.isInteger(slot)&&slot>=0&&!old)return null;
 const level=gunEquipLevel(s,card,old);
 if(old&&level>=4&&!Object.hasOwn(GUNS[card.weapon].branches,branch))return null;
 const draft=snapshot(s),before=buildPaths(s);
 if(!choose(draft,card.id,{slot:old?slot:-1,branch,doctrine:s.player.doctrine}))return null;
 const incoming=draft.weapons.find(w=>w.id===card.weapon&&!w.fusion);
 const after=buildPaths(draft),byId=new Map(after.map(p=>[p.id,p]));
 const heatBefore=before.find(p=>p.id==='heat'),heatAfter=byId.get('heat');
 const heatPrepared=p=>!!(p?.complete||materialReady(p));
 const losses=before.filter(p=>p.id==='heat'?heatPrepared(p)&&!heatPrepared(heatAfter):materialReady(p)&&!materialReady(byId.get(p.id))&&!byId.get(p.id)?.complete)
  .map(p=>({id:p.id,text:p.id==='heat'?(p.complete?'열압 연계 해제':'열압 조립 준비 해제'):`${p.title} 준비 해제`}));
 const ready=after.filter(p=>ownPath(p,incoming.id)&&materialReady(p));
 const newReady=ready.filter(p=>!materialReady(before.find(b=>b.id===p.id))).map(p=>({id:p.id,status:p.status,text:`${p.title} ${p.ready?'조립 가능':'조율권 필요'}`}));
 if(heatAfter?.complete&&!heatBefore?.complete)newReady.push({id:'heat',status:'active',text:'열압 연계 발동'});
 else if(materialReady(heatAfter)&&!heatPrepared(heatBefore))newReady.push({id:'heat',status:heatAfter.status,text:'열압 조립 준비'});
 const next=[...after.filter(p=>ownPath(p,incoming.id)&&!p.complete&&p.status!=='blocked')]
  .sort((a,b)=>Number(b.ready)-Number(a.ready)||a.remaining-b.remaining)[0];
 const cost=old?`${draft.refits<s.refits?'무료 개장 1회 사용':'일부 투자 이전'}${old.branch?' · 기존 분화 해제':''}`:'공격 빈칸 1개 사용';
 return {slot:old?slot:null,old:old?{id:old.id,name:weaponLabel(old),level:old.level,branch:old.branch,role:role(old)}:null,
  incoming:{id:incoming.id,name:weaponLabel(incoming),level:incoming.level,branch:incoming.branch,role:role(incoming)},
  cost,losses,newReady,heatKept:heatPrepared(heatBefore)&&heatPrepared(heatAfter),heatActive:!!heatAfter?.complete,heatWasActive:!!heatBefore?.complete,
  next:next?{id:next.id,title:next.title,status:next.status,text:next.ready?`${next.title} 조립 가능`:`${next.title} · ${next.missing||'재료 확인'}${next.status==='progress'&&!draft.tuning?' · 조율권 1개 필요':''}`}:null,
  points:s.choice.type==='level'?growthCost(card):0};
}
function cases(s,c,index){
 const old=s.weapons[index],level=gunEquipLevel(s,c,old);
 return (old&&level>=4?Object.keys(GUNS[c.weapon].branches):[null]).map(b=>weaponExchange(s,c,index,b)).filter(Boolean);
}
function commonNotes(results,key){
 return results[0]?.[key].filter(note=>results.every(result=>result[key].some(other=>other.id===note.id)))||[];
}
const note=(text,state,full='')=>`<small class="exchange-note" data-state="${state}"${full?` aria-label="${e(full)}" title="${e(full)}"`:''}>${e(text)}</small>`;
const shortPlan=id=>id==='heat'?'열압 연계':id.startsWith('evolve:')?`${GUNS[id.split(':')[1]].short} 진화`:`${id.split(':').slice(1).map(id=>GUNS[id].short).join('+')} 합체`;
function lossNotes(losses){
 const blocked=losses.filter(p=>p.id!=='heat');
 return `${blocked.length?note('준비 해제 · '+blocked.map(p=>shortPlan(p.id)).join(' / '),'loss',blocked.map(p=>p.text).join(' · ')):''}${losses.filter(p=>p.id==='heat').map(p=>note(p.text,'loss')).join('')}`;
}
export function replacementSlotsView(s,c){
 const incoming=GUNS[c.weapon],canAdd=s.weapons.length<3,point=s.choice.type==='level'?` · 강화 ${growthCost(c)}개 사용`:'';
 const empty=canAdd?`<button class="exchange-empty" data-slot="empty">${itemArt(c.weapon)}<span><b>빈칸에 ${e(incoming.short)} L${gunEquipLevel(s,c)} 추가</b><small>현재 무장과 투자를 모두 유지</small></span><span aria-hidden="true">＋</span></button>`:'';
 const rows=s.weapons.map((w,index)=>{
  if(w.evolved||w.fusion)return `<li class="exchange-locked">${itemArt(isCapturedTurret(w)?'turret':w.id)}<div><b>${e(weaponLabel(w))}</b><small>완성 무장 · 교체 불가</small></div><span aria-hidden="true">유지</span></li>`;
  const results=cases(s,c,index),first=results[0];if(!first)return '';
  const losses=commonNotes(results,'losses'),gains=commonNotes(results,'newReady');
  const conditional=results.length>1&&results.some(r=>r.losses.some(n=>!losses.some(common=>common.id===n.id))||r.newReady.some(n=>!gains.some(common=>common.id===n.id)));
  const heatChoice=conditional&&results.some(r=>r.losses.some(n=>n.id==='heat'))&&results.some(r=>r.heatKept);
  const branchLabel=r=>GUNS[c.weapon].branches[r.incoming.branch][0].split(' ')[0];
  const heatChange=heatChoice?`${results.filter(r=>r.losses.some(n=>n.id==='heat')).map(branchLabel).join('/')}: ${results[0].heatWasActive?'열압':'열압 준비'} 해제 · ${results.filter(r=>r.heatKept).map(branchLabel).join('/')}: 유지`:'';
  const feedback=[lossNotes(losses),...gains.slice(0,1).map(n=>note(n.id==='heat'?n.text:`${n.status==='permit'?'조율권 필요':'조립 가능'} · ${shortPlan(n.id)}`,n.status==='permit'?'conditional':'gain',n.text)),
   conditional?note(heatChoice?heatChange:'분화별로 조립 결과 다름','conditional'):''].filter(Boolean).join('');
  return `<li><button class="exchange-option" data-slot="${index}">
   <span class="exchange-row-head">${itemArt(isCapturedTurret(w)?'turret':w.id)}<span><b>${e(weaponLabel(w))} L${w.level}</b><small>${e(first.old.role)}</small></span><strong><span aria-hidden="true">→ </span>${e(incoming.short)} L${first.incoming.level}<small class="exchange-inline-action">${first.incoming.level>=4?'분화 선택':'교체'}</small></strong></span>
   <span class="exchange-row-body">${feedback}</span>
   <span class="exchange-commit">${first.incoming.level>=4?'분화를 고른 뒤 교체':'이 무장과 교체'}</span>
  </button></li>`;
 }).join('');
 return `<section class="sheet field-menu weapon-exchange" role="dialog" aria-modal="true" aria-labelledby="slot-title">
  <header class="exchange-heading">${itemArt(c.weapon)}<div><span class="eyebrow">현장 노획${point}</span><h2 id="slot-title">${e(incoming.name)} 확보</h2><p>${e(GUN_BRIEFS[c.weapon].split(' · ')[0])}</p></div><span class="paused">Ⅱ 전투 정지</span></header>
  <p class="exchange-question">${canAdd?'빈칸에 추가하거나 무장을 바꾸세요.':'어느 무장을 바꿀까요?'}<small>${s.refits>0&&s.stage==='field'?'교체 시 무료 개장 1회 사용':'교체 시 투자 일부 이전'} · 기존 분화 해제</small></p>${empty}
  <ul class="exchange-options" aria-label="현재 무장과 교체 결과">${rows}</ul>
  <footer class="exchange-footer"><small>모듈·조율권 유지</small><button data-action="choice-back">취소 · 현재 무장 유지</button></footer>
 </section>`;
}
export function replacementBranchContext(s,c,slot){
 const result=cases(s,c,slot)[0];if(!result?.old)return '';
 return `<div class="exchange-branch-context"><span><b>${e(result.old.name)} L${result.old.level}</b><small>${e(result.old.role)}</small></span><span aria-hidden="true">→</span><span><b>${e(GUNS[c.weapon].name)} L${result.incoming.level}</b><small>${e(result.cost)}</small></span></div>`;
}
export function replacementBranchOutcome(s,c,slot,branch){
 const result=weaponExchange(s,c,slot,branch);if(!result)return '';
 const keptHeat=result.heatKept&&cases(s,c,slot).some(r=>r.losses.some(n=>n.id==='heat'));
 return `<span class="exchange-branch-result">${lossNotes(result.losses)}${keptHeat?note(result.heatActive?'열압 연계 유지':'열압 조립 준비 유지','gain'):''}${result.newReady.filter(n=>n.id==='heat').map(n=>note(n.text,n.status==='permit'?'conditional':'gain')).join('')}${result.next?note(result.next.status==='ready'?`조립 가능 · ${shortPlan(result.next.id)}`:result.next.status==='permit'?`${shortPlan(result.next.id)} · 조율권 1개 필요`:result.next.text,result.next.status==='ready'?'gain':'progress',result.next.text):''}</span>`;
}
