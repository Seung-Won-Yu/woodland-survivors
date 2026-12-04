import {regionPreview,previewLayout,sitePresentation,siteSymbol,coastOpeningBrief,railSalvagePreview} from './field-scene.js';
import {FIELD_KITS} from './coast-discovery.js';
import {REGIONS,RESEARCH,RESEARCH_PROOFS,RESEARCH_PROOF_CREDITS,researchProofProgress,pickedResearchTrials,REQUISITION_FEE,requisitionDestination,MANEUVERS,FRONT_SUPPORTS,PORT_SUPPORT,PORT_AID_INTERCEPT,COAST_STRIKES,COAST_RESPONSE,HOLDOUT,HOLDOUT_CONTRACTS,defenseSeconds,coastApproach,coastPreemptGun,isOpeningGun,COAST_SALVAGE_LEVEL,beachRoute,railGarrison,holdoutParts,SORTIE_ORDERS,sortieOrder,orderRecordScope,orderBonus,operationCredits} from './campaign.js';
import {GUNS,MODULES,RULES,CAPTURED_TURRET,bearing,distance,makeWeapon,compatible,moduleRank,weaponStats,capstoneName,isCapturedTurret,GUN_BRIEFS} from './content.js';
import {canLaunchOrder,canReserveResearch,earnsWireOrder,marcoRecord,orderUnlocked,sortieResearchTrials} from './profile.js';
import {OPERATORS,operatorOf,operatorId} from './operator.js';
import {COAST_SALVAGE,coastSalvage,coastSalvageWreck,coastRole,coastRoleRank,coastTurretReturned,isCoastRailSortie,isSalvageCampaign,carriesCoastSalvage,railSortieReturned,sortieFrontCount,coastFanPosition} from './coast-salvage.js';
import {frontElapsed,replayReference,referenceMatches,tenthsOfSecond,timeDifference,installedCapstones,harborLoadout} from './replay.js';
import {choiceDetails,growthForecast,HARBOR_PART_ACTION} from './choice-details.js';
import {RAIL_SALVAGE_ROUTES,frontEntry,mapSeed,railWorkshopEntry,railLayoutForSeed,portLayoutForSeed} from './campaign.js';
import {railRelayInvestment} from './model.js';
import {isGrowthDraft,growthBudget} from './growth.js';
export const escapeHtml=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHtml,n=v=>(Number(v)||0).toLocaleString();
export const clockText=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
const splitClockText=t=>{const tenths=tenthsOfSecond(t);return `${clockText(tenths/10)}.${tenths%10}`;};
const svg=(body,box='0 0 160 100')=>`<svg viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
export function itemArt(id,extra=''){return `<span class="kit-sprite kit-${id} ${extra}" aria-hidden="true"></span>`;}
const OBJECTIVE_DIRECTIONS={
 '↑':[0,'위'],'↗':[45,'오른쪽 위'],'→':[90,'오른쪽'],'↘':[135,'오른쪽 아래'],
 '↓':[180,'아래'],'↙':[225,'왼쪽 아래'],'←':[270,'왼쪽'],'↖':[315,'왼쪽 위']
};
export function fieldObjectiveView(text){
 const direction=OBJECTIVE_DIRECTIONS[text[0]];
 if(!direction||text[1]!==' ')return e(text);
 const [angle,label]=direction;
 return `<span class="objective-bearing" role="img" aria-label="${label} 방향">${svg(`<path transform="rotate(${angle} 12 12)" d="M12 21V4M4 12 12 4 20 12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="square" stroke-linejoin="miter"/>`,'0 0 24 24')}</span><span class="objective-label">${e(text.slice(2))}</span>`;
}
export function branchPatternView(gun,branch){
 const target=(x,y)=>`<rect x="${x-5}" y="${y-6}" width="10" height="12" rx="1" fill="#9a7960" stroke="#f0d5a5"/>`;
 const player=(x=20,y=42)=>`<circle cx="${x}" cy="${y}" r="7" fill="#9edbd1" stroke="#223c36" stroke-width="3"/>`;
 const fire=(x,y)=>`<path d="M${x-7} ${y+5}Q${x-12} ${y-4} ${x} ${y-15}Q${x-2} ${y-5} ${x+5} ${y-9}Q${x+14} ${y+3} ${x+5} ${y+7}Z" fill="#f6a358"/><path d="M${x-2} ${y+5}Q${x-5} ${y-1} ${x+2} ${y-7}L${x+5} ${y+5}Z" fill="#fff0b9"/>`;
 const patterns={
  ricochet:`${player()}<path d="M30 42L78 23L119 52L157 25" fill="none" stroke="#efcd83" stroke-width="3"/>${target(78,23)}${target(119,52)}${target(157,25)}`,
  grenade:`${player()}<path d="M30 42H108" stroke="#efcd83" stroke-width="3" stroke-dasharray="9 5"/><circle cx="133" cy="42" r="23" fill="#f3984533" stroke="#f5bf78" stroke-width="2"/>${target(132,34)}${target(148,50)}<path d="M126 17L131 29M158 29L147 35M128 66L132 54" stroke="#fff0b9" stroke-width="3"/>`,
  homing:`${player()}<path d="M30 40Q81 65 145 19M30 45Q93 15 154 60" fill="none" stroke="#efcd83" stroke-width="3"/>${target(145,19)}${target(154,60)}`,
  incendiary:`${player()}<path d="M30 42H106" stroke="#efcd83" stroke-width="3"/><ellipse cx="135" cy="47" rx="29" ry="15" fill="#d7793c44" stroke="#eab573"/>${fire(124,39)}${fire(144,42)}${target(153,43)}`,
  trail:`<path d="M19 52Q82 64 151 23" fill="none" stroke="#9edbd1" stroke-width="2" stroke-dasharray="5 5"/>${fire(45,48)}${fire(79,43)}${fire(112,34)}${player(151,23)}${target(27,43)}`,
  focused:`${player()}<path d="M30 42L158 28L158 56Z" fill="#ed94463b" stroke="#f5bf78"/><path d="M30 42H158" stroke="#fff0b9" stroke-width="4"/>${target(137,42)}`,
   flechette:`${player()}<path d="M30 42L158 26M30 42H166M30 42L158 58" stroke="#f3d6a6" stroke-width="3"/>${target(90,42)}${target(147,42)}`,
   dragonsBreath:`${player()}<path d="M30 42L145 14M30 42H159M30 42L145 70" stroke="#f3d6a6" stroke-width="3" stroke-dasharray="7 4"/>${fire(121,24)}${fire(143,52)}`
 };
 return patterns[branch]?`<div class="branch-pattern" data-pattern="${gun}-${branch}">${svg(patterns[branch],'0 0 180 76')}</div>`:'';
}
export function fieldDraftView(run,canBanish,{previous=null,reduced=false,doctrine=''}={}){
 const level=run.level-run.pendingLevels,kit=run.operation.region===0&&FIELD_KITS[run.operation.exploration?.kit],growth=isGrowthDraft(run);
 const cards=run.choices.map((card,i)=>{
  const info=choiceDetails(run,card);
  const rank=card.kind==='rank'?` L${info.after}`:card.kind==='gun'?' L1':'';
  const benefits={s:'근거리 일제 사격 · 밀쳐내기',r:'적 무리 광역 폭발',f:'가까운 적을 함께 태움'};
  const effect=card.kind==='gun'?benefits[card.weapon]||info.impact:card.id==='utility:pickup'?'XP 회수 반경 +10':info.impact;
  const link=growth?'':card.label==='H+R 합체 재료'||card.module==='coil'&&run.firstNew==='r'&&moduleRank(run,'coil')<2?'H+R 합체 재료'
   :card.module==='catalyst'&&run.firstNew==='f'&&moduleRank(run,'catalyst')<2?'인페르노 재료':'';
  const impact=link?`${effect} · ${link}`:effect;
  const icon=info.art?itemArt(info.art):moduleIcon(card.module||'gear');
  const offer=JSON.stringify([card.id,info.title,rank,impact]);
  const changed=previous&&!previous.has(offer);
  const price=info.pointCost??1;
  const costLabel=info.previewAvailable?`분화 미리보기 · 강화 ${price}개 필요`:info.blockedReason||(info.blocked?'호환 무장 필요':`강화 ${price}개 사용`);
  const forecast=growth&&!info.blocked?growthForecast(run,card):null;
  const buildNote=forecast&&(forecast.kind==='ready'||card.kind==='rank'&&info.after===6)?forecast.text:'';
  return `<button ${info.previewAvailable?'data-preview-choice':'data-choice'}="${e(card.id)}" data-offer="${e(offer)}" class="field-draft-card" aria-keyshortcuts="${i+1}"${changed?' data-refreshed':''}${info.blocked&&!info.previewAvailable?' disabled':''}>
   <span class="field-draft-art" aria-hidden="true">${icon}</span><span><strong>${e(info.title+rank)}</strong><small>${e(impact)}</small>${buildNote?`<small class="draft-build">${e(buildNote)}</small>`:''}${growth?`<small class="draft-cost"${info.blocked?' data-locked':''}>${e(costLabel)}</small>`:''}</span><kbd aria-hidden="true">${i+1}</kbd>
  </button>`;
 }).join('');
 const cannotSwitch=!growth&&!run.firstNew&&run.choices.some(card=>card.kind==='gun')&&run.excluded.some(gun=>gun==='f'||gun==='r');
 return `<section class="sheet field-menu field-draft" role="dialog" aria-modal="true" aria-labelledby="choice-title" data-level="${level}"${reduced?' data-reduced-motion':''}>
  <header><div><h2 id="choice-title">${growth?'강화 선택':`LV.${level} 개조`}</h2>${growth?`<small class="draft-budget">보유 강화 <b>${growthBudget(run)}</b>개</small>`:''}${kit?`<small class="field-draft-kit" style="--kit-ink:${kit.color}">${kit.name} 장착 중</small>`:''}</div><span class="paused">Ⅱ 전투 정지</span></header>
  ${doctrine}
  <div class="field-draft-cards">${cards}</div>
  <footer class="field-draft-actions"><button data-action="reroll"${!run.rerolls||cannotSwitch?' disabled':''}>재추첨 ${run.rerolls}</button>${canBanish?`<button data-action="banish-menu">후보 제외 ${run.banishes}</button>`:''}${growth?`<button class="draft-bank" data-action="defer-upgrade"><b>강화 ${growthBudget(run)}개 보관</b><small>손실 없이 ${run.choice.gatePrep?'게이트로':run.choice.coastPrep?'작전으로':'전투로'}</small></button>`:'<button data-action="skip">건너뛰기</button>'}</footer>
 </section>`;
}
export function readyAssemblyView(run,capstones){
 const hasFusion=capstones.some(c=>c.kind==='fusion');
 const title=hasFusion?(capstones.every(c=>c.kind==='fusion')?'무기 합체':'진화·합체'):'무기 진화';
 const cards=capstones.map(card=>{
  const detail=choiceDetails(run,card),key=run.choices.indexOf(card)+1;
  const consequence=detail.consequence?.[0]||'';
  return `<button class="field-draft-card assembly-ready-card" data-choice="${e(card.id)}" aria-keyshortcuts="${key}">
   <span class="field-draft-art" aria-hidden="true">${itemArt(detail.art)}</span>
   <span><strong>${e(detail.title)}</strong><small>${e(detail.impact)}</small>${consequence?`<small>${e(consequence)}</small>`:''}</span>
   <kbd aria-hidden="true">${key}</kbd>
  </button>`;
 }).join('');
 const maintenance=run.choices.some(c=>c.kind!=='back'&&!capstones.includes(c));
 return `<section class="sheet field-menu field-draft assembly-ready" role="dialog" aria-modal="true" aria-labelledby="choice-title">
  <header><div><h2 id="choice-title">${title}</h2><small>조율권 1개 사용</small></div><span class="paused">Ⅱ 전투 정지</span></header>
  <div class="field-draft-cards">${cards}</div>
  <footer class="field-draft-actions">${maintenance?'<button data-action="assembly-full">다른 정비</button>':''}<button data-choice="back">전투로 돌아가기</button></footer>
 </section>`;
}
function railApproachBrief(seed,site,fan,railLayout){
 const {arrival,routes}=frontEntry(mapSeed(seed,1),1,railLayout);
 const route=routes.find(item=>item.site===site),path=fan?railWorkshopEntry(route,arrival):route.path;
 return {...RAIL_SALVAGE_ROUTES[site],direction:bearing(arrival,...path[1]),side:path[1][0]<arrival.x?'왼쪽':'오른쪽'};
}
export function railTransferBrief(seed,handoff,mountOption,railLayout){
 const site=mountOption?'rail-cache':handoff.route;
 if(!site)return '';
 const fan=site==='rail-cache',{name,color,direction,side,fight,boss}=railApproachBrief(seed,site,fan,railLayout);
 const material=!mountOption&&handoff.material;
 return `<div class="transfer-route" data-transfer-route="${site}" style="--route-ink:${color}">${railSalvagePreview(seed,site,fan,railLayout)}<span><b><i role="img" aria-label="${side}">${direction}</i> ${name}</b><small>${fight}</small>${material?`<small class="transfer-material">격발망 · ${e(material)}</small>`:''}<small class="transfer-boss">${boss}</small></span></div>`;
}
export function railHandoff(s){
 const turret=s.weapons.find(isCapturedTurret),coast=coastSalvage(s);
 if(turret){
  const name=turret.evolved?capstoneName(turret):CAPTURED_TURRET.name;
  const weapon=`${weaponStats(turret).count}발 부채꼴`;
  const relay=railRelayInvestment(s);
  const route=relay.turret?'rail-relay':'rail-cache';
  const detail=relay.turret?`${weapon} · 중계기에서 격발망 재료 확보`:`${weapon} · 정비대의 양쪽 대열과 열차의 두 포대 공략`;
  return {state:'mounted',art:'turret',route,gateNote:`포탑 L${turret.level} · ${RAIL_SALVAGE_ROUTES[route].name}`,title:`${name} L${turret.level} 이월`,detail,gateDetail:weapon,material:relay.turret?relay.material:null};
 }
 if(coast.turret==='secured')return {state:'cargo',art:'turret',gateNote:'노획 포탑 운반 중',title:'포탑 운반 중',detail:'현재 무장으로 교전 · 철도 생존 귀환 시 포탑 반출'};
 if(coastSalvageWreck(s))return {state:'wreck',art:'turret',title:'포탑이 잔해에 남아 있음',detail:'잔해에서 5초간 분리하면 이번 판에 장착 가능'};
 if(coast.turret==='broken'){
  const support=FRONT_SUPPORTS[s.operation.nextSupport];
  const name=s.operation.nextSupport==='vanguard'?'후송 정비':support?.name;
  const rocket=s.weapons.find(w=>w.id==='r'&&!w.fusion);
  return {state:'broken',art:rocket?'r':support?.art||'ammo',route:'rail-relay',gateNote:rocket?`로켓 R L${rocket.level} · 통신 중계기`:'통신 중계기 · 조준 유인',title:rocket?`로켓 R L${rocket.level} 이월`:'현재 무장 이월',detail:name?`${name} 장비 이월 · 중계기 조준 유인`:'철갑 급탄 또는 후송 정비 · 통신 중계기 경유',
   gateDetail:name?`${name} 장비 이월`:'지원 장비를 골라 전진'};
 }
 return {state:'standard',art:'ammo',title:'현재 무장 이월',detail:'통신 중계기를 확보하면 열차 조준을 한 번 유인'};
}
export function railArrivalKit(s){
 const coast=coastSalvage(s),turret=s.weapons.find(isCapturedTurret);
 if(turret)return {state:'mounted',art:'turret',label:coast.mounted?'노획 장착':'반출 포탑',weapon:`L${turret.level} · 부채꼴 ${weaponStats(turret).count}발`};
 const fusion=s.weapons.find(w=>w.fusion);
 if(fusion)return {state:'fusion',art:'r',label:'합체 장착',weapon:capstoneName(fusion)};
 if(coast.turret==='secured')return {state:'cargo',art:'turret',label:'포탑 운반',weapon:'전리품'};
 if(coast.turret==='broken'){
  const rocket=s.weapons.find(w=>w.id==='r');
  return {state:'broken',art:rocket?'r':'ammo',label:'포탑 파괴',weapon:rocket?`로켓 R L${rocket.level}`:'무장 유지'};
 }
 return null;
}
export const coastRescueReward=(turret,preempted=false)=>preempted?'추가 정비':turret?'화염 F / 기관총 H 선택':'화염 F / 로켓 R 선택';
export function moduleIcon(id){
 const body=({
 medic:'<path d="M26 9h12v17h17v12H38v17H26V38H9V26h17z"/>',
 catalyst:'<path d="M31 4c6 14-2 17 6 23 0-9 8-12 8-12 0 12 11 17 11 28 0 23-47 24-47 0 0-15 18-19 22-39Z"/><path class="icon-cut" d="M32 31c-2 10-11 11-10 19 1 13 23 12 23 0 0-7-7-9-7-15-3 3-2 6-6 7z"/>',
 coil:'<path d="m39 3-25 32h15l-4 26 25-35H35z"/>',
 thermal:'<path d="m38 5-20 29h14l-5 25 23-33H36z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M12 15C0 25 0 42 12 51m43-36c12 10 12 27 0 36"/>',
 ricochet:'<path fill="none" stroke="currentColor" stroke-width="6" d="M7 52 27 32l12 13 17-29m-17 0h17v18"/>',
 magnet:'<path d="M9 9h15v27c0 12 16 12 16 0V9h15v28C55 65 9 65 9 37Z"/><path class="icon-cut" d="M12 19h9v6h-9zm31 0h9v6h-9z"/>',
 shrapnel:'<path d="m26 18 12-8 14 20-12 8zm-8 17 12 16-10 8L7 42zm23 10 10-6 8 14-9 6z"/><path fill="none" stroke="currentColor" stroke-width="4" d="m9 16 7 6M30 2v9m25 2-6 7"/>',
 overcharger:'<path d="M16 14h32v42H16zM25 6h14v7H25z"/><path class="icon-cut" d="m35 19-13 19h9l-3 13 14-20h-9z"/>',
 crate:'<path fill="none" stroke="currentColor" stroke-width="4" d="M9 16h46v40H9zm0 12h46M20 16v40m24-40v40"/>',
 route:'<path fill="none" stroke="currentColor" stroke-width="5" d="M8 48h16V30h18V12h14m-9-5 9 5-8 8"/>',
 stay:'<path fill="none" stroke="currentColor" stroke-width="4" d="M15 24V13h11m12 0h11v11m0 16v11H38m-12 0H15V40"/><path d="m32 22 10 10-10 10-10-10z"/>',
 extract:'<path fill="none" stroke="currentColor" stroke-width="4" d="M29 10H12v44h17M23 32h29m-10-10 10 10-10 10"/>',
 archive:'<path fill="none" stroke="currentColor" stroke-width="4" d="M15 7h27l9 10v41H15zm10 17h18M25 35h18M25 46h12"/>',
 gear:'<path fill="none" stroke="currentColor" stroke-width="5" d="M23 9h18l3 9 9 4v19l-9 3-3 10H23l-3-10-10-3V22l10-4z"/><circle cx="32" cy="32" r="9" fill="none" stroke="currentColor" stroke-width="4"/>'
 })[id]||'<path fill="none" stroke="currentColor" stroke-width="5" d="M12 32h40m-15-15 15 15-15 15"/>';
 return svg(`<g fill="currentColor">${body}</g>`,'0 0 64 64');
}
export const readyResearch=p=>Object.entries(RESEARCH).filter(([id,d])=>!p.active&&!p.research.includes(id)&&p.milestones[id]&&p.credits>=d.cost);
export function nextOrder(p){
 if(!p.active&&p.trials.length){const first=RESEARCH[p.trials[0]];return{title:'새 연구를 실전에',text:p.trials.length===1?first.fieldBrief:`${p.trials.map(id=>RESEARCH[id].name).join(' / ')} 실전 배치 대기`,target:'research',label:'실전 배치 지령'};}
 const available=readyResearch(p);if(available.length)return{title:`${available[0][1].name} 연구 가능`,text:`${available[0][1].cost}C로 다음 작전에 새로운 모듈 후보를 여세요.`,target:'research',label:'병기 연구실로'};
 if(!p.records.wins)return{title:'첫 작전을 완수하라',text:'세 전선의 보스를 격파하고 살아서 귀환하세요. 첫 완주에는 추가 200C가 지급됩니다.',target:'weapons',label:'성장 경로 보기'};
 if(!p.milestones.shrapnel)return{title:'다음은 격발망 합체',text:'H+R 격발망으로 보스를 격파해 분열 수류탄 연구를 여세요.',target:'weapons',label:'합체 조건 보기'};
 if(!p.milestones.thermal)return{title:'인페르노를 실증하라',text:'진화한 F로 보스를 격파해 흡열 코일 연구를 여세요.',target:'weapons',label:'진화 조건 보기'};
 if(p.research.some(id=>canReserveResearch(p,id)))return{title:'다음 항구전의 장비를 골라라',text:'다음 작전에 가져갈 연구 장비와 수령 거점을 고르세요.',target:'research',label:'정비대 예약'};
 return{title:'기록에 도전하라',text:'다른 빌드로 더 빠르게 돌파하거나, 잔류 도전에서 최고 단계를 올리세요.',target:'archive',label:'내 전투 기록'};
}
const briefCopy=[
 {terrain:'열린 해변과 벙커 우회로',supply:'구조 보급 · 이동 보급대',tactic:'돌진을 옆으로 피하고 후면 엔진을 노려라.'},
 {terrain:'화차 사이의 측면 통로',supply:'중계기 해킹 · 선로 정비창',tactic:'포격 차선을 피하고 양쪽 포대를 파괴하라.'},
 {terrain:'컨테이너 길목과 하역장',supply:'관제소 교란 · 시험 병기',tactic:'부위를 파괴한 뒤 노출된 코어에 집중하라.'}
];
function operationMap(selected,seed,order,showPreempt,openingGun,turret){
 const variant=selected===2?portLayoutForSeed(seed):railLayoutForSeed(seed),map=previewLayout(seed,selected,order,false,variant);
 return `<div class="operation-chart"><nav class="sector-selector" aria-label="전선 브리핑">${REGIONS.map((d,i)=>`<button class="sector-pin ${selected===i?'selected':''}" data-brief="${i}" aria-pressed="${selected===i}" aria-label="${d.name} 브리핑 보기"><span>${`0${i+1}`}</span><b>${d.name}</b><small>${i===0?'해안 교두보':i===1?'물자 수송로':'지휘 병기'}</small></button>`).join('')}</nav><div class="field-chart">${regionPreview(selected,seed,null,order,showPreempt,openingGun,turret,variant)}<span class="chart-direction">N ↑</span><div class="chart-legend"><strong>${REGIONS[selected].name}</strong><span class="chart-key"><i></i>투입 지점</span><span class="chart-key boss"><i></i>보스 진입</span>${map.sites.map(n=>`<span class="chart-site ${n.state==='done'?'done':''}"><svg viewBox="-30 -30 60 60" aria-hidden="true">${siteSymbol(n,0,0,21)}</svg><span>${sitePresentation(n).name}${n.state==='done'?'<small>확보 완료</small>':''}</span></span>`).join('')}</div></div></div>`;
}

function turretOpeningPlan(seed,sites,rescue,fan,showPreempt,operator){
 const battery=sites.find(site=>site.coastApproach==='r');
 const fanRail=railApproachBrief(seed,'rail-cache',true),relay=railApproachBrief(seed,'rail-relay',false);
 const preempt=showPreempt&&sites.find(site=>site.coastApproach==='f');
 return `<section class="coast-plan turret-opening-plan" aria-label="해안 첫 보급">
  <header><b>포로 구출 · 갈라진 경비</b><span>${beachRoute(seed).name}</span></header>
  <p class="replay-landing"><b>${bearing({x:800,y:1040},fan.x,fan.y)} 금색 사격 위치</b> · 양쪽 명중 시 축전 코일</p>
  <ul><li data-coast="r">${moduleIcon('coil')}<div><strong>코일 I · 포탑 유지</strong><span>다음 명중부터 전기 연쇄</span><small>${fanRail.direction} 철도 정비대 · 광각 진화</small></div></li>
  <li>${itemArt('h')}<div><strong>기관총 H · 두 무장 투자</strong><span>${bearing(rescue,battery.x,battery.y)} 박격포 진지에서 포탑 정비</span><small>${relay.direction} 철도 중계기 · 전도 격발망</small></div></li></ul>
  <p class="turret-opening-flame">구출 보급에 화염 F 포함${preempt?`<br>${bearing({x:800,y:1040},preempt.x,preempt.y)} F 기습 시 구출 보상이 현장 정비로 전환`:''} <small data-rescue-role="${operator}">${COAST_SALVAGE.roles[operator].rescue}</small></p>
 </section>`;
}
function coastPlan(seed,order,suggested=null,researchNotes={},showPreempt=false,loadout='standard',operator='fio',showLanding=false){
 const {sites}=previewLayout(seed,0,order),rescue=sites.find(site=>site.opening);
 const start={x:800,y:1040};
 const turret=loadout==='turret';
 const fan=turret&&coastFanPosition(rescue);
 if(fan&&!order&&!Object.keys(researchNotes).length)return turretOpeningPlan(seed,sites,rescue,fan,showPreempt,operator);
 const fanBrief=fan&&`${bearing(start,fan.x,fan.y)} 사격 위치 · 양쪽 경비 일제사격`;
 const rescueKit=coastRescueReward(turret);
 if(showPreempt){
  const id=coastPreemptGun(seed),site=sites.find(site=>site.coastApproach===id);
  const direction=bearing(start,site.x,site.y);
  const guards=id==='f'?'방패 호위':'박격포 2문';
  const rescueSuggested=suggested&&suggested!==id?` data-coast="${suggested}" data-suggested`:'';
  return `<section class="coast-plan" aria-label="해안 진입 경로"><header><b>첫 무장을 확보하라</b><span>${beachRoute(seed).name}</span></header><ul><li${rescueSuggested}><div><strong>포로 구출</strong><span>${fanBrief||`${bearing(start,rescue.x,rescue.y)} 경비 제압 후 접근`}</span><small>${rescueKit}</small><small data-rescue-role="${operator}">${COAST_SALVAGE.roles[operator].rescue}</small></div></li><li data-coast="${id}"${id===suggested?' data-suggested':''}><div><strong>${sitePresentation(site).name} 기습</strong><span>${direction} ${guards} 제압</span><small>${GUNS[id].short} L${COAST_SALVAGE_LEVEL} 노획</small></div></li></ul></section>`;
 }
 const stops=sites.filter(site=>site.coastApproach).map(site=>{
  const id=site.coastApproach,approach=coastApproach(site);
  if(turret&&id==='r'&&!researchNotes.r)return '<li><div><strong>기관총 H</strong><span>직선 사격 · 부채꼴 사이 빈틈 보완</span><small>포탑과 H+R 합체 가능</small></div></li>';
  if(turret&&id==='r')return `<li data-coast="r" data-suggested><div><strong>${sitePresentation(site).name}</strong><span>${bearing(rescue,site.x,site.y)} 구출 지점에서 약 ${Math.round(distance(rescue,site)/10)}m</span><small>${e(researchNotes.r)} · 보급 한 가지</small></div></li>`;
  return `<li data-coast="${id}"${id===suggested||researchNotes[id]?' data-suggested':''}><div><strong>${GUNS[id].name}</strong><span>${bearing(rescue,site.x,site.y)} 약 ${Math.round(distance(rescue,site)/10)}m · ${approach.name}</span><small>${researchNotes[id]||approach.formation}</small></div></li>`;
 }).join('');
 const landing=showLanding||fan?`<p class="replay-landing"><b>${bearing(start,rescue.x,rescue.y)} 포로 구출</b> · ${fanBrief||'경비 제압 후 무장 선택'}</p>`:'';
 return `<section class="coast-plan" aria-label="해안 첫 보급"><header><b>포로 구출 후 무장 선택</b><span>${beachRoute(seed).name}</span></header>${landing}<ul>${stops}</ul></section>`;
}

function frontIntel(index,seed){
 const rail=index===1?previewLayout(seed,index,null,true).sites.slice(0,2).map(railGarrison):null;
 const [cache,order]=rail?[`화차 정비대 · ${rail[0].name}`,`통신 중계기 · ${rail[1].name}`]:['해치 · 측면 기습','관제소 · 전술 선택'];
 return `<div class="front-intel"><div class="front-intel-heading"><span>투입 지점의 두 갈래</span><strong>${REGIONS[index].boss}</strong></div><div class="front-intel-stop"><span>${cache}</span><b>${index===1?'중거리 부채꼴 사격 · 무장 정비':'방패와 박격포 제압 · 포탑 측면 진입'}</b></div><div class="front-intel-stop"><span>${order}</span><b>${index===1?'긴 사선에서 박격포 제압 · 조준 유인 1회':'첫 장갑탄 교란 또는 화력 전술'}</b></div></div>`;
}
function railGateBrief(seed,previousPart){
 const parts=holdoutParts(seed,1);
 return `<section class="rail-gate-brief" aria-label="철도 게이트 선택">
   <h3>철도 게이트</h3>
   <p><b>전진</b> 격파 뒤 ${HOLDOUT.grace}초 내 출발 · 첫 예고 +1초</p>
   <p><b>잔류</b> 중계기 방어 ${defenseSeconds(1)}초 · 증원 ${HOLDOUT.rareKills}명 제압</p>
   <ul>${parts.map(id=>`<li><strong>${FRONT_SUPPORTS[id].name}</strong><small>${PORT_SUPPORT[id].hint}</small></li>`).join('')}</ul>
   ${previousPart?`<p>지난 판 ${FRONT_SUPPORTS[previousPart].name} · ${parts.includes(previousPart)?'이번 전장의 방어 보상으로 다시 확보 가능':'이번 전장에서는 위 두 부품 중 선택'}</p>`:''}
  </section>`;
}

function launchDock(profile,id,operator,requisition,requisitionAt,plan,loadout,canPlan,openingGun){
 const actor=OPERATORS[operator];
 const order=sortieOrder(id),request=RESEARCH[requisition];
 const delivery=request?requisitionDestination({requisition,requisitionAt}):'';
 const title=request?`${delivery} 예약 · ${request.name}`:order?`지령 · ${order.name}`:'첫 목표 · 포로 구출';
 const reward=coastRescueReward(loadout==='turret');
 const briefing=request?`출격 시 −${REQUISITION_FEE}C · 현장 보급 중 한 가지 · ${request.fitting}`:order?`${order.fee}C 선납 · 목표 확보 후 최종 귀환 +${order.bonus}C`:reward;
 const note=!plan||order||request?`<div class="launch-note"><b>${title}</b><small>${briefing}</small>${request?'<button class="text-button cancel-requisition" data-reserve="">예약 취소</button>':''}</div>`:'';
 const rescue=plan&&!canPlan?`<p class="launch-payoff"><b>포로 구출</b><span aria-hidden="true">→</span> ${reward}</p>`:'';
 const label=`${actor.name} · ${request?'예약 출격':order?'지령 출격':openingGun?`${openingGun==='f'?'화염':'로켓'} 기습 출격`:'새 출격'}`;
 const action=profile.active?`<span>${label}<small class="launch-checkpoint">이전 판 정산 후 시작</small></span>`:label;
 return `<div class="launch-dock${plan?' has-coast-plan':''}"><div class="launch-briefing">${plan}${note}</div><div class="launch-controls">${rescue}<button class="primary launch-button" data-action="launch"${loadout==='turret'?' data-coast-loadout="turret"':''}${openingGun?` data-opening-gun="${openingGun}"`:''}${order?` data-sortie="${id}"`:request?` data-requisition="${requisition}"${requisitionAt?' data-requisition-at="coast"':''}`:''}>${action}<span aria-hidden="true">▶</span></button></div></div>`;
}
function orderOptions(p,selected,operator,reserved){
 const unlocked=Object.entries(SORTIE_ORDERS).filter(([id])=>orderUnlocked(p,id));
 if(!unlocked.length||p.active)return '';
 const cards=unlocked.map(([id,order])=>{
  const record=(operator==='marco'?marcoRecord(p)?.orders:p.orderRecords)?.[id],short=Math.max(0,order.fee-p.credits);
  return `<button type="button" class="order-slip" data-order="${id}" aria-pressed="${id===selected}" ${short?'disabled':''}><span class="order-stamp" aria-hidden="true">${moduleIcon(id==='wire'?'coil':'route')}</span><span class="order-copy"><strong>${order.name}</strong><small>${order.action}</small><small>${short?`${short}C 부족`:record?.scope===orderRecordScope(p.recordScope,order.recordRevision)?`최단 ${clockText(record.time)} · 최고 ${n(record.score)}점`:`${order.fee}C 선납 · 항구 귀환 +${order.bonus}C`}</small></span></button>`;
 }).join('');
 return `<section class="sortie-orders" aria-labelledby="orders-title"><header><div><span class="section-index">${reserved?'선택하면 장비 예약을 취소합니다.':'해안 · 선택 목표'}</span><h2 id="orders-title">추가 작전 지령</h2></div>${selected?'<button class="text-button" data-order="">표준 작전으로</button>':''}</header><div class="order-options">${cards}</div></section>`;
}

function operatorSelector(operator,brief=false){
 return `<div class="operator-selector" role="group" aria-label="출전 대원 선택">${Object.entries(OPERATORS).map(([id,d])=>`<button ${brief?'data-brief-pilot':'data-pilot'}="${id}" aria-pressed="${id===operator}"><span>${d.short}</span><b>${d.name}</b><small>${brief?COAST_SALVAGE.roles[id].name:d.skill}</small></button>`).join('')}</div>`;
}
function starterSelector(p,operator,loadout){
 const ready=p.milestones.coastTurret===true,role=COAST_SALVAGE.roles[operator];
 return `<section class="sortie-kit" aria-label="출격 장비">
  <p class="sortie-role"><b>${role.name}</b> ${role.brief}</p>
  ${ready?`<div class="starter-options" role="group" aria-label="시작 무장 선택">
   <button data-starter="standard" aria-pressed="${loadout==='standard'}">${itemArt('h')}<span><strong>기관총 H</strong><small>빠른 직선 사격</small></span></button>
   <button data-starter="turret" aria-pressed="${loadout==='turret'}">${itemArt('turret')}<span><strong>${COAST_SALVAGE.turretName}</strong><small>5발 부채꼴</small></span></button>
  </div>`:`<div class="starter-default">${itemArt('h')}<b>기관총 H</b><small>수송차 포탑을 철도에서 반출하면 시작 무장 해금</small></div>`}
 </section>`;
}
function coastResearchNotes(trials,reserved,requisitionAt){
 const researchNotes={};
 for(const id of trials){
  const research=RESEARCH[id];
  if(research.fieldGun)researchNotes[research.fieldGun]=`${research.name} 시험${id==='thermal'?' · 축전 코일 준비':''}`;
 }
 if(reserved&&requisitionAt==='coast')researchNotes[RESEARCH[reserved].fieldGun]=`예약 · ${RESEARCH[reserved].name}`;
 if(researchNotes.f&&(reserved==='thermal'&&requisitionAt==='coast'||trials.includes('thermal')))
  researchNotes.r=researchNotes.r?`${researchNotes.r} / 축전 코일 후보`:'흡열 준비 · 축전 코일 후보';
 return researchNotes;
}
function missionPanel(p,brief,previewSeed,requested,operator,requisition,requisitionAt,loadout,opening){
 const actor=OPERATORS[operator],order=canLaunchOrder(p,requested)?requested:null;
 const reserved=!order&&canReserveResearch(p,requisition,requisitionAt)?requisition:null;
 const selected=brief??0,d=REGIONS[selected],copy=briefCopy[selected],goal=nextOrder(p);
 const starter=p.milestones.coastTurret&&loadout==='turret'?'turret':'standard';
 const showPreemptWeapon=starter!=='turret'||coastPreemptGun(previewSeed)!=='r';
 const trials=sortieResearchTrials(p);
 const researchNotes=coastResearchNotes(trials,reserved,requisitionAt);
 const showPreempt=showPreemptWeapon&&!order&&!reserved&&!trials.length;
 const canPlan=showPreempt&&starter==='standard';
 const openingGun=canPlan&&isOpeningGun(opening)?opening:null;
 const thermal=reserved==='thermal'||!reserved&&!order&&trials.includes('thermal');
 const shrapnel=reserved==='shrapnel'||!reserved&&!order&&trials.includes('shrapnel')&&starter==='turret'&&!thermal;
 const rescueTrial=shrapnel&&starter==='turret'&&trials.find(id=>compatible({weapons:[makeWeapon('r')],modules:[]},id))==='shrapnel';
 const approach=selected===0&&order==='wire'?wireFieldPlan(previewSeed,starter==='turret')
  :selected===0&&shrapnel?shrapnelFieldPlan(previewSeed,starter==='turret',rescueTrial,reserved?(requisitionAt||'rail'):null)
  :selected===0&&thermal?thermalFieldPlan(previewSeed,reserved==='thermal'&&requisitionAt!=='coast')
  :canPlan?openingOrders(previewSeed,openingGun,true):selected===0?coastPlan(previewSeed,order,starter==='turret'?'f':null,researchNotes,showPreempt,starter,operator):'';
 return `<div class="mission-layout"><section class="mission-board"${canPlan?' data-opening-plans':''}><header class="board-heading"><div><span class="section-index">작전 지령 · 시험 병기 수송 차단</span><h1>${selected===0?'해안에 침투하라':d.name}</h1></div></header>${operatorSelector(operator)}${!canPlan||p.milestones.coastTurret?starterSelector(p,operator,starter):''}${launchDock(p,order,operator,reserved,requisitionAt,approach,starter,canPlan,openingGun)}${orderOptions(p,order,operator,reserved)}${operationMap(selected,previewSeed,order,showPreempt,openingGun,starter==='turret')}${selected?frontIntel(selected,previewSeed):''}${selected===1?railGateBrief(previewSeed):''}<div class="sector-brief"><div><span class="sector-number">0${selected+1}</span><div><h2>${d.name}</h2><p>${copy.terrain} · ${copy.supply}</p></div></div><p class="tactic"><b>${d.boss}</b>${copy.tactic}</p></div><p class="brief-contract"><b>잔류 · ${HOLDOUT_CONTRACTS[selected].name}</b><span>${HOLDOUT_CONTRACTS[selected].goal}${selected<2?` + 증원 ${HOLDOUT.rareKills}명 제압`:''}</span></p></section><aside class="deployment"><section class="operator-station" data-operator="${operator}"><div class="operator-heading"><span>출전 대원</span><h2>${actor.name}</h2><b>${actor.skill}</b></div><canvas class="portrait" id="portrait" aria-label="${actor.name} 출격 준비 모습"></canvas><div class="operator-platform"></div><div class="starting-kit"><span>시작 무장</span><div><b>${starter==='turret'?'포탑':'H'}<small>L1</small></b></div><p>${actor.brief}</p></div></section><section class="next-assignment"><span>다음 목표</span><h3>${e(goal.title)}</h3><p>${e(goal.text)}</p><button class="text-button" data-tab="${goal.target}">${goal.label} ↗</button></section>${p.active?'<button class="danger-text" data-action="end-saved">이전 판 정산</button>':''}</aside></div>`;
}
function trialDispatch(p){
 if(p.active||!p.trials.length)return '';
 return `<section class="trial-dispatch" aria-labelledby="trial-dispatch-title"><div><span class="section-index">다음 출격 · 현장 시험</span><h2 id="trial-dispatch-title">실전 배치 지령</h2><ul>${p.trials.map(id=>`<li><b>${RESEARCH[id].name}</b><span>${RESEARCH[id].fieldBrief}</span><small>${RESEARCH_PROOFS[id].label} · 실증 +${RESEARCH_PROOF_CREDITS}C</small></li>`).join('')}</ul></div><button class="primary" data-action="trial-brief">해안 브리핑 보기 <span aria-hidden="true">▶</span></button></section>`;
}
function researchPanel(p){
 const cards=Object.entries(RESEARCH).map(([id,d])=>{
  const owned=p.research.includes(id),met=p.milestones[id],afford=p.credits>=d.cost,trial=p.trials.includes(id);
  const blocked=p.active||owned||!met||!afford;
  const label=owned?'연구 완료':p.active?'작전 정산 후 연구':!met?'실증 조건 미달':!afford?`${n(d.cost-p.credits)}C 부족`:`${n(d.cost)}C · 연구`;
  const state=owned?'complete':met&&afford&&!p.active?'ready':'locked';
  const reserve=owned&&!trial&&!p.active,short=Math.max(0,REQUISITION_FEE-p.credits);
  const coastButton=d.fieldGun&&!short?`<button class="research-reserve" data-reserve="${id}" data-requisition-at="coast" aria-label="${d.name} 해안 배치 · ${REQUISITION_FEE}C">해안 배치 · ${REQUISITION_FEE}C</button>`:'';
  const action=reserve?`<small class="trial-note">${d.fitting}</small><div class="reservation-options">${coastButton}<button class="research-reserve" aria-label="${d.name} ${short?`${n(short)}C 부족`:`정비대 예약 · ${REQUISITION_FEE}C`}" data-reserve="${id}" ${short?'disabled':''}>${short?`${n(short)}C 부족`:`정비대 예약 · ${REQUISITION_FEE}C`}</button></div>`
   :`<button ${blocked?'disabled':''} class="${state==='ready'?'primary':''}" data-research="${id}">${label}</button>`;
  return `<article class="research-docket ${state}" data-research-item="${id}"><div class="docket-art">${moduleIcon(id)}<span>${owned?'개발 완료':met?'실증 완료':'실증 대기'}</span></div><div class="docket-paper"><h2>${d.name}</h2><p>${d.detail}</p><div class="research-condition"><span>${met?'✓':'○'}</span>${d.condition}</div>${trial?'<small class="trial-note">새 연구 · 조건에 맞는 첫 보급에서 제시</small>':''}${action}</div></article>`;
 }).join('');
 const reservationNote=p.research.some(id=>!p.trials.includes(id))?'<p class="inline-note">실증을 마친 모듈 하나를 예약할 수 있습니다. 출격 때 결제하고 지정 거점의 보급 중 한 가지를 고릅니다. 지나치면 비용은 돌아오지 않습니다.</p>':'';
 return `<section class="lobby-page research-page"><header class="page-heading"><div><span class="section-index">격납고 · 병기 정비</span><h1>병기 연구실</h1><p>연구한 모듈은 전장에서 보급을 열어 한 칸에 장착합니다.</p></div><span class="paper-tag">${p.research.length}/3 연구 완료</span></header>${p.active?'<p class="inline-note">출격 화면에서 이전 판을 정산한 뒤 연구할 수 있습니다.</p>':''}${trialDispatch(p)}${reservationNote}<div class="research-deck">${cards}</div><p class="page-note">모든 기본 총·분화·진화·합체는 처음부터 가능합니다. 연구 모듈도 네 칸 중 한 칸을 사용합니다.</p></section>`;
}
function turretDocket(p){
 const ready=p.milestones.coastTurret===true;
 return `<section class="turret-docket" aria-labelledby="turret-docket-title">
  <div class="turret-docket-art">${itemArt('turret')}<span>${ready?'시작 무장 해금':'전장 노획'}</span></div>
  <div><h2 id="turret-docket-title">${CAPTURED_TURRET.name}</h2><p>해안에서 수송차 포탑을 분리해 현장 장착합니다. 로켓 R이 있으면 레벨과 분화를 이어받습니다.</p>
  <dl><div><dt>철도 · 화차 정비대</dt><dd>중거리 5발로 양쪽 대열을 쓸어냅니다.</dd></div><div><dt>항구 · 양쪽 급탄 차단</dt><dd>재장전 때 정면 사격선에서 두 부위를 직격해 다음 측면 포격을 끊습니다.</dd></div></dl></div>
  <div class="turret-docket-build"><b>${CAPTURED_TURRET.evolution} · 5 → 7발</b><small>포탑 L6 + 코일 2 또는 점화 분화의 촉매 2 + 조율권 1</small><small>${ready?'출격 준비에서 포탑 L1을 고르세요.':'철도 또는 항구에서 생존 반출하면 시작 무장 해금'}</small></div>
 </section>`;
}
function weaponsPanel(p){return `<section class="lobby-page"><header class="page-heading"><div><span class="section-index">병기 자료실</span><h1>어떤 화력으로 돌파할 것인가</h1><p>새 총은 전장에서 노획하고, 무기 레벨 4에서 발사 방식을 고릅니다.</p></div><span class="paper-tag">공격 3칸 / 모듈 4칸</span></header>${turretDocket(p)}<div class="weapon-deck">${Object.entries(GUNS).map(([id,d])=>{const stats=weaponStats(makeWeapon(id));return `<article class="weapon-docket"><div class="weapon-blueprint"><span>${d.short}</span>${itemArt(id)}<small>${GUN_BRIEFS[id].split(' · ')[0]}</small></div><div class="weapon-spec"><h2>${d.name}</h2><p>시작 피해 ${stats.damage} · 간격 ${stats.interval.toFixed(2)}초</p><dl>${Object.values(d.branches).map(([name,desc],i)=>`<div><dt><span>${i?'B':'A'}</span>${name}</dt><dd>${desc}</dd></div>`).join('')}</dl><div class="evolution-recipe"><span>단일 진화</span><h3>${d.evolution}</h3><p>${d.short} L6 + ${id==='s'?'관통: 도탄기2 / 소이: 촉매2':id==='h'?'도탄기2':id==='f'?'촉매2':'코일2 · 점화는 촉매2도 가능'} + 조율권1</p></div></div></article>`;}).join('')}</div><div class="recipe-strip"><article><b>전도 합체 · H+R</b><p>H·R 각 L4 + 축전 코일2 + 조율권1</p><small>H 사격에 R 폭발을 계승하고 무기 한 칸을 돌려받습니다.</small></article><article><b>열압 연계 · 점화 후 기폭</b><p>서로 다른 연소·폭발 총 L4 + 촉매3</p><small>F로 점화하고 유탄 H·R로 폭파합니다. 총 두 개를 유지합니다.</small></article></div></section>`;}
export function isReport(r){return !!(r&&Number.isSafeInteger(r.seed)&&r.seed>=0&&r.seed<=4294967295&&(r.sequence===undefined||Number.isSafeInteger(r.sequence))&&(!r.operation||Number.isInteger(r.operation.cleared)&&r.operation.cleared>=0&&r.operation.cleared<=3)&&Number.isFinite(r.seconds)&&r.seconds>=0&&Number.isFinite(r.score)&&Number.isFinite(r.level)&&r.stats&&['kills','challenge','raidSuccess','raidFailed','bestCombo'].every(k=>Number.isFinite(r.stats[k])&&r.stats[k]>=0)&&(!r.stats.completedBuild||Number.isFinite(r.stats.completedBuild.t))&&Array.isArray(r.weapons)&&r.weapons.every(w=>w&&GUNS[w.id]&&Number.isFinite(w.level)&&(!w.branch||GUNS[w.id].branches[w.branch])&&(!w.fusion||GUNS[w.fusion.secondary]))&&Array.isArray(r.modules)&&r.modules.every(m=>m&&MODULES[m.id]&&Number.isFinite(m.rank)));}
function archivePanel(p){const marco=marcoRecord(p);const reports=p.recent.map((r,index)=>({r,index})).filter(({r})=>isReport(r));const priorScore=Math.max(0,...(p.recordArchive||[]).map(entry=>Number(entry?.records?.score)||0));return `<section class="lobby-page"><header class="page-heading"><div><span class="section-index">전투 기록실</span><h1>다음 판에는 무엇을 바꿀까</h1><p>최근 열 번의 작전과 완성한 빌드를 비교하세요.</p></div></header><div class="archive-records"><div><b>${n(p.records.score)}</b><span>피오 완주 최고점</span></div><div><b>${p.records.time===null?'—':clockText(p.records.time)}</b><span>피오 최단 완주</span></div><div><b>D${p.records.challenge}</b><span>피오 최고 잔류</span></div><div><b>${p.records.wins}</b><span>누적 완주</span></div></div>${marco?`<p class="operator-record"><b>마르코</b><span>완주 최고 ${n(marco.score)}점</span><span>최단 ${marco.time===null?'—':clockText(marco.time)}</span><span>잔류 D${marco.challenge}</span></p>`:''}${priorScore?`<p class="inline-note">이전 규칙 최고 점수 ${n(priorScore)}점</p>`:''}${p.recent.length!==reports.length?'<p class="inline-note">읽을 수 없는 이전 보고서는 표시하지 않습니다. 크레딧과 연구는 유지됩니다.</p>':''}${reports.length?`<div class="report-list">${reports.map(({r,index})=>`<article class="report-row"><span class="report-stamp ${r.won?'won':r.reason==='prototype-failed'?'lost':''}">${r.won?'완주':r.reason==='prototype-failed'?'전사':'귀환'}</span><div><h2>작전 ${r.sequence?`#${r.sequence}`:'보고'} · ${operatorOf(r).name} <small>${r.operation?`${r.operation.cleared}/${sortieFrontCount(r)} 돌파 · `:''}${clockText(r.seconds)}</small></h2><p>${r.weapons.map(w=>`${w.fusion?`${w.id.toUpperCase()}+${w.fusion.secondary.toUpperCase()}`:w.id.toUpperCase()} L${w.level}`).join(' / ')}${sortieOrder(r.operation?.order)?` · ${sortieOrder(r.operation.order).name}`:''}${r.balanceRevision!==p.recordScope?' · 이전 규칙 기록':''}</p></div><div class="report-numbers"><b>${n(r.score)}점</b>${hasPayout(r)?`<small>+${n(r.credits)}C</small>`:''}</div><button data-report="${index}">보고서</button></article>`).join('')}</div>`:'<div class="empty-archive">'+moduleIcon('archive')+'<h2>첫 보고서를 기다립니다.</h2><p>출격해 노획한 무기와 이번 선택을 기록하세요.</p><button class="primary" data-tab="mission">출격 준비</button></div>'}</section>`;}
function quickSortie(p,operator,loadout,startingGun){
 const actor=OPERATORS[operator],turret=p.milestones.coastTurret&&loadout==='turret';
 const pending=sortieResearchTrials(p),researchHint=pending.length===1?{
  medic:'회복 시험 · 정예 처치로 회복',
  shrapnel:'분열 시험 · 로켓·유탄·포탑 연계',
  thermal:'흡열 시험 · 화염 + 축전 코일'
 }[pending[0]]:pending.length?`연구 ${pending.length}종 · 보급에서 골라 시험`:null;
 return `<section class="quick-sortie">
  <div class="quick-portrait"><canvas class="portrait" id="portrait" aria-label="${actor.name}"></canvas></div>
  <div class="quick-command">
   <h1>${actor.name}</h1>
   <p>${operator==='marco'?'약점을 노려 관통 사격':'부품을 모아 연사 강화'}</p>
   ${operatorSelector(operator)}
   <div class="quick-start">
    <div class="field-starters" role="group" aria-label="시작 무장">${[['h','기관총','빠른 연사'],['r','로켓',p.milestones.coastTurret?'광역 폭발':'원거리 폭발'],['f','화염',p.milestones.coastTurret?'근접 제압':'근거리 제압']].map(([id,name,hint])=>`<button data-field-starter="${id}" aria-pressed="${!turret&&startingGun===id}">${itemArt(id)}<b>${name}</b><small>${hint}</small></button>`).join('')}${p.milestones.coastTurret?`<button data-starter="turret" aria-pressed="${turret}">${itemArt('turret')}<b>포탑</b><small>부채꼴</small></button>`:''}</div>
    <p class="quick-goal">${researchHint||'해안에서 성장 → 보스 격파 → 다음 전선'}</p>
    <p class="quick-controls"><span class="desktop-control">WASD 이동 · SPACE 회피</span><span class="touch-control">왼쪽 스틱 이동 · 오른쪽 회피</span> · 자동 사격</p>
    <div class="launch-dock"><button class="primary launch-button" data-action="launch"${turret?' data-coast-loadout="turret"':''}>출격 <span aria-hidden="true">▶</span></button></div>
    <button class="quick-details" data-action="mission-details">작전 상세</button>
    ${p.active?'<button class="quick-details" data-action="end-saved">이전 작전 정산</button>':''}
   </div>
  </div>
 </section>`;
}
export function lobbyView(p,{tab='mission',brief=null,seed=17,order=null,operator='fio',requisition=null,requisitionAt=null,loadout='standard',openingGun=null,startingGun='h',quick=false}={}){const tabs=[['mission','출격','route'],['weapons','병기','crate'],['research','연구','gear'],['archive','기록','archive']],available=readyResearch(p).length,compact=quick&&tab==='mission',content=compact?quickSortie(p,operator,loadout,startingGun):tab==='research'?researchPanel(p):tab==='weapons'?weaponsPanel(p):tab==='archive'?archivePanel(p):missionPanel(p,brief,seed,order,operator,requisition,requisitionAt,loadout,openingGun);
 return `<section class="hangar-shell${compact?' quick-hangar':''}"><header class="command-header"><a class="rift-brand" href="./index.html" aria-label="RIFT 작전실"><b>RIFT</b><span>야전 작전실</span></a><nav class="command-nav" aria-label="작전실 메뉴">${tabs.map(([id,label,icon])=>`<button data-tab="${id}" ${tab===id?'aria-current="page"':''}>${moduleIcon(icon)}<span>${label}</span>${id==='research'&&(available||p.trials.length)?'<i aria-label="새 연구 소식"></i>':''}</button>`).join('')}</nav><div class="credit-counter"><span>보급 크레딧</span><b>${n(p.credits)}<small>C</small></b></div><button class="settings-button" data-action="settings-menu" aria-label="환경 설정">${moduleIcon('gear')}</button></header><div class="command-content" id="lobby-panel">${p.migrationNotice&&!compact?`<p class="inline-note">${e(p.migrationNotice)}</p>`:''}${content}</div>${compact?'':`<footer class="command-footer"><span>이동 WASD · 회피 SPACE · ${OPERATORS[operator].skill} E · 상황 행동 F</span></footer>`}</section>`;
}
export function loadoutChips(weapons,modules){return `<div class="loadout-chips">${weapons.map(w=>`<span><b>${e(w.fusion?`${w.id.toUpperCase()}+${w.fusion.secondary.toUpperCase()}`:isCapturedTurret(w)?'포탑':w.id.toUpperCase())}</b>${e(w.evolved?capstoneName(w):`L${w.level} ${w.branch?GUNS[w.id].branches[w.branch][0]:''}`)}</span>`).join('')}${modules.map(m=>`<span class="module-chip">${e(MODULES[m.id].name)} ${m.rank}</span>`).join('')}</div>`;}
function unlockedResearch(r,p){
 const ids=Array.isArray(r.researchUnlocked)?r.researchUnlocked.filter(id=>Object.hasOwn(RESEARCH,id)):[];
 if(!ids.length)return '';
 return `<section class="research-receipt" aria-label="이 작전에서 해금"><span class="section-index">이 작전에서 해금</span><ul>${ids.map(id=>{
  const d=RESEARCH[id],shortfall=Math.max(0,d.cost-p.credits);
  const status=p.research.includes(id)?'연구 완료':shortfall?`${n(d.cost)}C · ${n(shortfall)}C 부족`:`${n(d.cost)}C · 연구 가능`;
  return `<li><b>${d.name}</b><small>${status}</small></li>`;
 }).join('')}</ul></section>`;
}
function researchFieldReport(r){
 const stats=r.stats,tried=pickedResearchTrials(stats),proven=Array.isArray(r.researchProven)?r.researchProven:[];
 const evidence={
  shrapnel:stats.shrapnelHits>0?`파편 적중 ${n(stats.shrapnelHits)}회 · 처치 ${n(stats.shrapnelKills)}명`:stats.shrapnelBursts>0?`파쇄 발동 ${n(stats.shrapnelBursts)}회`:null,
  thermal:stats.thermalRecovered>0?`전탄 충전 +${n(Math.round(stats.thermalRecovered*10)/10)}`:null,
  medic:stats.medicRecovered>0?`체력 회복 +${n(Math.round(stats.medicRecovered*10)/10)}`:null
 };
 const ids=Object.keys(RESEARCH).filter(id=>evidence[id]||tried.includes(id));
 if(!ids.length)return '';
 return `<section class="research-receipt field-receipt" aria-label="연구 실전 기록"><span class="section-index">연구 실전 기록</span><ul>${ids.map(id=>{
  const proof=researchProofProgress(r,id);
  const tag=proven.includes(id)?`실증 +${RESEARCH_PROOF_CREDITS}C`:proof?'실증 대기':tried.includes(id)?'첫 실전':'';
  return `<li><b>${RESEARCH[id].name}${tag?` <em>${tag}</em>`:''}</b><small>${evidence[id]||'장착 · 효과 기록 없음'}</small></li>`;
 }).join('')}</ul></section>`;
}
function workshopReport(stats){
 const change=stats.railCalibration,branches=GUNS[change?.gun]?.branches;
 const from=branches?.[change?.from]?.[0],to=branches?.[change?.to]?.[0];
 const rebuild=stats.railRebuild,gun=['h','r'].includes(rebuild?.weapon)&&GUNS[rebuild.weapon];
 const rebuilt=gun&&rebuild.donor==='f'&&[rebuild.from,rebuild.to,rebuild.donorLevel].every(Number.isSafeInteger)
  ?`<p class="rail-workshop-record"><span>화차 정비 · F L${rebuild.donorLevel} 분해</span><b>${gun.short} L${rebuild.from} → L${rebuild.to}</b></p>`:'';
 const service=stats.coastService;
 const serviced=['f','r'].includes(service?.weapon)&&[service.from,service.to].every(Number.isSafeInteger)
  ?`<p class="rail-workshop-record"><span>해안 노획 부품</span><b>${GUNS[service.weapon].short} L${service.from} → L${service.to}</b></p>`:'';
 return serviced+(from&&to?`<p class="rail-workshop-record"><span>화차 개장</span><b>${e(from)} → ${e(to)}</b></p>`:'')+rebuilt;
}
function orderReceipt(r){
 const order=sortieOrder(r.operation?.order);
 if(!order)return '';
 const reward=Number.isSafeInteger(r.orderBonus)&&r.orderBonus>=0?r.orderBonus:orderBonus(r),done=r.operation.orderDone;
 const fee=Number.isSafeInteger(r.orderFee)&&r.orderFee>=0?r.orderFee:order.fee;
 return `<section class="sortie-receipt" aria-label="지령 정산"><span class="order-stamp" aria-hidden="true">${moduleIcon(r.operation.order==='wire'?'coil':'route')}</span><div><span class="section-index">해안 지령 · ${reward?'완수':done?'목표 확보':'미완료'}</span><b>${order.name}</b><small>${reward?'목표 확보 후 최종 귀환':done?'최종 귀환 조건 미달':'해안 목표 미확보'}${r.stats.wireDecoy?' · 교신 암호로 열차 조준 유인':''}</small></div><div class="sortie-pay"><b>${reward?`+${n(reward)}C`:'보너스 0C'}</b><small>출격 시 −${n(fee)}C</small></div></section>`;
}
function requisitionReceipt(r){
 const id=r.operation?.requisition;
 if(!Object.hasOwn(RESEARCH,id))return '';
 const picked=r.operation.requisitionClaimed;
 const delivery=r.operation.requisitionAt==='coast'?requisitionDestination(r.operation):'철도 정비대';
 return `<section class="sortie-receipt" aria-label="장비 예약 정산"><span class="order-stamp" aria-hidden="true">${moduleIcon(id)}</span><div><span class="section-index">${delivery} · ${picked?'예약품 장착':'미회수'}</span><b>${RESEARCH[id].name}</b><small>${picked?'이번 작전에서 장착':'이번 판에 장착하지 않음'}</small></div><div class="sortie-pay"><small>출격 시 −${n(r.requisitionFee??REQUISITION_FEE)}C</small></div></section>`;
}
function harborPayoff(r){
 const part=railReportPart(r.operation),log=r.operation?.harborPayoff;
 const labels={
  breach:[['turrets','측면 포탑 파괴'],['salvos','포탑탄 차단'],['fans','후속 탄막 차단'],['armorPreps','보조포 선제 급탄 차단'],['armorSalvos','예고 중 보조 포격 차단']],
  overrun:[['dives','코어 돌입'],['sidesteps','측면 회피'],['compressionHits','장갑 해제 중 중거리 압축 직격'],['wakeHits','배관 점화로 측면 장갑 타격'],['wakeBreaks','배관 점화로 측면 장갑 파괴'],['wakeHull','배관 점화로 차체 직격'],['arcArmor','측면 장갑 역송'],['arcTurret','포탑 역송'],['arcFanClears','발사된 포탑 탄막 제거'],['arcArmorCuts','전도 보조 포격 차단'],['arcTurretCuts','전도 포탑 사격 차단'],['arcBreaks','역송으로 부위 파괴']],
  recovery:[...Object.values(PORT_AID_INTERCEPT).map(({key,label})=>[key,label]),['counterHull','차체 반격'],['counterfire','측면 장갑 타격'],['safeAid','경고 중 안전 회수'],['aid','일반 회수']]
 };
 if(!part)return '';
 const results=labels[part].filter(([key])=>Number.isSafeInteger(log?.[key])&&log[key]>0)
  .map(([key,label])=>`${label} ${n(log[key])}회`);
 if(log?.stagedEntry)results.unshift({breach:'보조포 측면 교전',overrun:'측면 돌입선 교전',recovery:'화물 유인점 교전'}[part]);
 const rail=r.operation.region===1;
 if(!rail&&!results.length&&!isSalvageCampaign(r))return '';
 const detail=rail?`항구 투입 전 작전 종료${r.creditBreakdown?.holdout?` · 잔류 +${n(r.creditBreakdown.holdout)}C`:''}`
  :results.join(' / ')||'항구 장착 · 전술 발동 기록 없음';
 return `<section class="harbor-payoff rail-part-receipt" data-part="${part}"><span>${rail?'철도 잔류 · 부품 확보':'철도 부품 · 항구 전과'}</span><b>${FRONT_SUPPORTS[part].name}</b><p>${detail}</p></section>`;
}
function railReportPart(operation){
 const part=operation?.region===1?operation.nextSupport:operation?.region===2?operation.support:null;
 return Object.hasOwn(HARBOR_PART_ACTION,part)?part:null;
}
function crossfireReport(r){
 if(r.operation?.tactic!=='crossfire')return '';
 const count=n(r.stats.harborCrossfires),rounds=n(r.stats.harborCrossfireRounds);
 return `<section class="harbor-payoff" data-part="crossfire"><span>관제소 · 노획 포탑 전술</span><b>양쪽 급탄 차단</b><p>양쪽 직격 ${count}회 · 취소한 측면 포격 ${rounds}발</p></section>`;
}
function signalReport(r){
 if(!r.stats.harborSignalHits)return '';
 const stats=r.stats;
 const parts=[['포탑',stats.harborSignalTurretBreaks,stats.harborSignalTurretCuts],['보조포',stats.harborSignalArmorBreaks,stats.harborSignalArmorCuts]];
 const effects=parts.flatMap(([name,broken,cut])=>[broken&&`${name} 직접 파괴 ${n(broken)}문`,cut&&`${name} 포격 차단 ${n(cut)}회`]).filter(Boolean);
 return `<section class="harbor-payoff" data-part="signal"><span>관제소 · 전도 격발망 전술</span><b>측면 교신 역송</b><p>${[`역송 ${n(stats.harborSignalHits)}회`,...effects].join(' · ')}</p></section>`;
}
const payoutLabels={
 fronts:'전선 보스 격파',extraction:'생존 귀환',combat:'적 제압',supply:'보급 거점',raids:'습격 성공',
 holdout:'잔류 도전',cargo:'노획 화물',firstClear:'첫 완주 보너스',order:'추가 지령 완수'
};
function hasPayout(r){return Number.isSafeInteger(r.credits)&&r.credits>=0;}
function payoutLines(r){
 const lines=r.creditBreakdown,entries=Object.entries(payoutLabels);
 if(lines?.trial!==undefined)entries.push(['trial','연구 실증']);
 if(lines?.turret!==undefined)entries.push(['turret','포탑 반출']);
 if(lines?.counterbattery!==undefined)entries.push(['counterbattery','항구 포격 진지 노획품 반출']);
 if(!hasPayout(r)||!lines||entries.some(([id])=>!Number.isSafeInteger(lines[id])||lines[id]<0))return null;
 if(entries.reduce((sum,[id])=>sum+lines[id],0)!==r.credits)return null;
 return entries.filter(([id])=>lines[id]>0).map(([id,label])=>({id,label,value:lines[id]}));
}
function debriefRoute(operation,stats,reference){
 if(!operation)return '';
 const history=Array.isArray(operation.history)?operation.history:[];
 const front=Number.isInteger(operation.region)?operation.region:-1;
 const railReference=reference?.goal==='rail-return';
 return `<ol class="debrief-route" aria-label="전선별 진행 기록">${REGIONS.slice(0,sortieFrontCount({operation})).map((d,i)=>{
  const entry=history.find(step=>step?.region===i);
  const cleared=i<operation.cleared,elapsed=frontElapsed(operation,i);
  const state=cleared?'돌파':front===i?'도달':'미도달';
  const time=(cleared||front===i)&&Number.isFinite(elapsed)&&elapsed>=0?` · ${reference?splitClockText(elapsed):clockText(elapsed)}`:'';
  const part=Object.hasOwn(FRONT_SUPPORTS,entry?.nextSupport)?FRONT_SUPPORTS[entry.nextSupport]:null;
  const signal=i===2&&({recovered:stats.holdoutCargo?'차량 저지 · 통신 화물':'차량 저지 · 후송 구급낭',
   'left-cargo':'차량 저지 · 화물 미회수',aborted:'차량 추격 중단',escaped:'차량 이탈'})[stats.signalOutcome];
  const batteries=i===2&&Number.isSafeInteger(stats.portBatteriesCleared)&&stats.portBatteriesCleared>0?`포대 ${n(stats.portBatteriesCleared)}문 제압`:'';
  const shortRun=isCoastRailSortie({operation});
  const harborObjectives=[signal,batteries].filter(Boolean).join(' / ');
  const wager=harborObjectives||(shortRun&&part?part.name:entry?.nextSupport==='vanguard'?'선발 지원 전진':part?`잔류 · ${part.name}`:entry?.holdoutKills>0?`잔류 · 증원 ${n(entry.holdoutKills)}명 제압`:'');
  const terminal=railReference?i===1&&front===1&&operation.coastSalvage?.extracted:i===2&&operation.extracted;
  const recorded=entry||terminal;
  const pace=reference&&recorded?timeDifference(elapsed,reference.fronts[i]):null;
  return `<li class="${cleared?'done':''}"><span>${d.name}</span><small>${state}${time}</small>${pace?`<small class="front-pace" data-trend="${pace.trend}">${pace.text}</small>`:''}${wager?`<small class="debrief-wager">${e(wager)}</small>`:''}</li>`;
 }).join('')}</ol>`;
}
export function gatePace(operation,reference){
 const rail=reference?.goal==='rail-return'&&operation.region===1;
 const pace=rail?timeDifference(frontElapsed(operation,0)+operation.regionTime,reference.seconds)
  :timeDifference(operation.regionTime,reference?.fronts?.[operation.region]);
 if(!pace)return '';
 const departure=rail?'철도 귀환':operation.region+1===sortieFrontCount({operation})?'귀환':'전진';
 return `<div class="gate-pace" aria-label="같은 전장 구간 기록"><span>#${e(reference.sequence)} 대비 · 지금 ${departure} 시</span><b data-trend="${pace.trend}">${pace.text}</b></div>`;
}
function debriefPace(r,reference){
 if(!reference)return '';
 const rail=reference.goal==='rail-return';
 const time=(rail?railSortieReturned(r):r.won)?timeDifference(r.seconds,reference.seconds):null;
 const score=r.score-reference.score;
 const points=score===0?'점수 동일':`${score>0?'+':'−'}${n(Math.abs(score))}점`;
 return `<section class="debrief-pace" aria-label="같은 전장 기록 비교"><span>${rail?'철도 귀환':'같은 전장'} #${reference.sequence} 대비</span>${time?`<b data-trend="${time.trend}">전체 ${time.text}</b><b data-trend="${score>0?'ahead':score<0?'behind':'even'}">${points}</b>`:rail?`<b>${r.operation.region===2?'항구로 전진':'철도 기록 미완료'}</b>`:'<b>미완주</b>'}</section>`;
}
const buildNames=capstones=>capstones.join(' · ')||'완성 무장 없음';
const supportName=id=>FRONT_SUPPORTS[id]?.name||'지원 장비 없음';
function debriefEquipment(r,reference){
 if(!reference)return '';
 const rows=[];
 const before=reference.capstones;
 const after=installedCapstones(r.weapons);
 if(before&&(before.length!==after.length||before.some(name=>!after.includes(name))))rows.push(['완성 무장',buildNames(before),buildNames(after)]);
 const current=harborLoadout(r.operation);
 if(r.operation?.region===2&&reference.harborSupport!==undefined&&reference.harborSupport!==current)rows.push(['항구 장비',supportName(reference.harborSupport),supportName(current)]);
 return rows.length?`<dl class="debrief-equipment" aria-label="이전 작전과 장비 비교">${rows.map(([label,prior,next])=>`<div><dt>${label}</dt><dd>${e(prior)} <span>→</span> <strong>${e(next)}</strong></dd></div>`).join('')}</dl>`:'';
}
const alternateRecipes={
 r:{name:'전도 격발망',materials:'R 추적 다탄두 · H·R 각 L4 + 축전 코일 2 + 조율권 1'},
 f:{name:'인페르노',materials:'F L6 + 촉매 연료 2 + 조율권 1'}
};
function openingOrders(seed,goal,lobby=false){
 const standard=!goal,gun=goal||coastPreemptGun(seed);
 const {site,firstTurn,distance:approachLength,detour}=coastOpeningBrief(seed,gun);
 const start={x:800,y:1040},rescue=previewLayout(seed,0).sites.find(site=>site.opening);
 const range=Math.round(approachLength/10),guard=gun==='f'?'방패 측면 공략':'박격포 2문';
 const approach=`${bearing(start,...firstTurn)} ${sitePresentation(site).name} · ${range}m · ${guard}`;
 const note=standard?(lobby?'경비 제압 후 감옥에서 화염 F / 로켓 R 선택':`포로 구출에서 F/R 선택 · 기습으로 ${GUNS[gun].short} L2 확보 가능`)
  :lobby?`경비 제압 → ${GUNS[gun].short} L2 노획 · 포로 구출로 전환 가능`:`초기 경비 제압 → ${GUNS[gun].short} L2 → ${COAST_RESPONSE[gun].name}`;
 return `<section class="replay-opening" data-opening-theme="${goal||'auto'}">
  <h3>첫 무장 작전${lobby&&goal?'<small>표준 기록 별도</small>':''}</h3>
  <div class="opening-orders" role="group" aria-label="첫 무장 작전">
   ${[['auto',lobby?'포로 구출':'현장 결정'],['f','화염 기습'],['r','로켓 기습']].map(([id,label])=>`<button ${lobby?'data-lobby-opening':'data-brief-opening'}="${id}" aria-pressed="${id===(goal||'auto')}">${id==='auto'?'':itemArt(id)}<b>${label}</b></button>`).join('')}
  </div>
  <div class="opening-order-intel"><b>${standard?`${bearing(start,rescue.x,rescue.y)} 포로 구출 · ${Math.round(distance(start,rescue)/10)}m`:approach}</b><span>${note}</span>${goal&&!lobby?`<small>${detour?'구출 거점 옆으로 우회 · ':''}${bearing(start,rescue.x,rescue.y)} 포로 구출로 전환 가능</small>`:''}</div>
 </section>`;
}
function thermalFieldPlan(seed,rail){
 const [rescue,truck,battery]=previewLayout(seed,0).sites;
 const direction=site=>bearing({x:800,y:1040},site.x,site.y);
 return `<ol class="thermal-route" aria-label="흡열 코일 확보 순서">
  <li>${itemArt('f')}<div><b>포로 구출 · 화염 F 확보</b><small>${direction(rescue)} 감옥 접근 후 화염 선택</small></div></li>
  <li>${moduleIcon('coil')}<div><b>박격포 진지 · 축전 코일 장착</b><small>${direction(battery)} 포대 제압 후 보급 선택</small></div></li>
  <li>${moduleIcon('thermal')}<div><b>${rail?'화차 정비대':'이동 보급차'} · 흡열 코일 장착</b><small>${rail?'철도 진입 후 정비대에서 예약품 수령':`${direction(truck)} 보급품 장착 뒤 스킬로 충전 여유 확보`}</small></div></li>
 </ol>`;
}
function shrapnelFieldPlan(seed,turret,immediate,delivery){
 const {sites}=previewLayout(seed,0),rescue=sites.find(site=>site.opening),battery=sites.find(site=>site.coastApproach==='r');
 const start={x:800,y:1040},opening=turret?coastFanPosition(rescue):rescue;
 const first=turret?'포로 구출 · F / H 보급':'포로 구출 · 로켓 R 확보';
 const choice=immediate?'시험품도 선택 가능 · 포탑으로 즉시 실증':turret?'H를 고르면 격발망 재료 확보':'R을 확보해 파편을 발동시키세요.';
 const supply=delivery==='rail'?'화차 정비대 예약 · 분열 수류탄':delivery==='coast'?'박격포 진지 예약 · 분열 수류탄':'박격포 진지 · 분열 수류탄 장착';
 const route=delivery==='rail'?'철도 진입 후 경비 제압':`${bearing(rescue,battery.x,battery.y)} 구출 지점에서 약 ${Math.round(distance(rescue,battery)/10)}m · 보급 한 가지`;
 return `<ol class="thermal-route shrapnel-route" aria-label="분열 수류탄 확보 순서">
  <li>${itemArt(turret?'turret':'r')}<div><b>${bearing(start,opening.x,opening.y)} ${first}</b><small>${choice}</small></div></li>
  <li>${moduleIcon('shrapnel')}<div><b>${supply}</b><small>${route}</small></div></li>
 </ol>`;
}
function wireFieldPlan(seed,turret){
 const {sites}=previewLayout(seed,0,'wire'),rescue=sites.find(site=>site.opening),radio=sites.find(site=>site.id==='arsenal');
 const start={x:800,y:1040},opening=turret?coastFanPosition(rescue):rescue;
 return `<section class="wire-brief" aria-label="전파 절단 경로">
  <header><div>${moduleIcon('coil')}<b>${SORTIE_ORDERS.wire.name}</b></div><small>항구 생존 귀환 <strong>+${SORTIE_ORDERS.wire.bonus}C</strong></small></header>
  <div class="wire-brief-route">${regionPreview(0,seed,null,'wire',false,null,turret)}<ol>
   <li><b>${bearing(start,opening.x,opening.y)} 포로 구출</b><small>${coastRescueReward(turret)}</small></li>
   <li><b>${bearing(rescue,radio.x,radio.y)} 해안 통신소</b><small>박격포 제압 → 5초 해킹 → 암호 회수</small></li>
  </ol></div>
  <p><b>철도</b> 진입 시 장착 무장 정비 · 중계기 경유 없이 열차 조준 유인 1회</p>
  <small>수송차 교전 전에 암호를 회수해야 지령을 완수할 수 있습니다.</small>
 </section>`;
}
export function replayBriefingView(r,p,selection='standard',trialId=null,options={}){
 if(!isReport(r))return '';
 const remainingTrials=sortieResearchTrials(p);
 const trial=remainingTrials.includes(trialId)?RESEARCH[trialId]:null;
 const candidate=replayReference(r,p.recordScope);
 const reference=candidate?.goal==='rail-return'&&remainingTrials.length?null:candidate;
 const configurable=Number.isSafeInteger(options.freshSeed),sortie=configurable&&options.sortie;
 const experiment=configurable&&!sortie;
 const fresh=configurable&&options.route!=='same',seed=fresh?options.freshSeed:r.seed;
 const previousOperator=operatorId(r);
 const canSwitchPilot=sortie&&fresh;
 const operator=canSwitchPilot&&Object.hasOwn(OPERATORS,options.operator)?options.operator:previousOperator;
 const railPart=railReportPart(r.operation);
 const railOptions=holdoutParts(seed,1);
 const previousStarter=isSalvageCampaign(r)?coastSalvage(r).loadout:'standard';
 const starter=p.milestones.coastTurret&&(configurable?(options.starter??previousStarter):previousStarter)==='turret'?'turret':'standard';
 const matchingStart=!fresh&&starter===previousStarter;
 const orders=Object.entries(SORTIE_ORDERS).filter(([id])=>canLaunchOrder(p,id)).map(([id,order])=>({key:`order:${id}`,id,order,label:`${order.name} · ${order.fee}C`}));
 const reservations=Object.entries(RESEARCH).flatMap(([id,request])=>[null,'coast'].filter(at=>canReserveResearch(p,id,at)).map(at=>{
  const destination=requisitionDestination({requisition:id,requisitionAt:at});
  return {key:`requisition:${id}:${at||'rail'}`,id,request,at,destination,label:`${request.name} · ${at?'해안':'철도'} ${REQUISITION_FEE}C`};
 }));
 const dispatch=[...orders,...reservations].find(option=>option.key===selection);
 const canPlan=sortie&&starter==='standard'&&!dispatch&&!trial&&!remainingTrials.length;
 const openingGun=canPlan&&isOpeningGun(options.openingGun)?options.openingGun:null;
 const {id,order,request,at,destination}=dispatch||{};
 const researchNotes=coastResearchNotes(remainingTrials,request&&id,at);
 const thermalTrial=trialId==='thermal'&&!!trial||!trial&&!dispatch&&remainingTrials.includes('thermal');
 const thermalRoute=thermalTrial||request&&id==='thermal';
 const railReservation=request&&!at;
 const wire=sortie&&order&&id==='wire';
 const wireSwitch=sortie&&fresh&&!trial&&earnsWireOrder(r)&&orders.some(item=>item.id==='wire')&&(!dispatch||wire);
 const shrapnelRoute=!!(trialId==='shrapnel'&&trial||request&&id==='shrapnel'||sortie&&!dispatch&&!trial&&!thermalRoute&&starter==='turret'&&remainingTrials.includes('shrapnel'));
 const rescueTrial=!request&&shrapnelRoute&&starter==='turret'
  &&remainingTrials.find(id=>compatible({weapons:[makeWeapon('r')],modules:[]},id))==='shrapnel';
 const optionGroup=(label,list)=>list.length?`<optgroup label="${label}">${list.map(item=>`<option value="${item.key}"${item===dispatch?' selected':''}>${e(item.label)}</option>`).join('')}</optgroup>`:'';
 const selector=!trial&&(orders.length||reservations.length)?`<label class="replay-dispatch"><span>출격 조건</span><select id="replay-dispatch"><option value="standard"${dispatch?'':' selected'}>표준 작전${reference&&!experiment&&matchingStart&&!openingGun?' · 기록 비교':''}</option>${optionGroup('추가 작전 지령',orders)}${optionGroup('연구 장비 예약',reservations)}</select></label>`:'';
 const detail=order?`${order.site} · ${order.action} / 목표 확보 후 최종 귀환 +${order.bonus}C`:request?`${destination}에서 ${request.name} 회수 · 현장 보급 중 한 가지`:'';
 const trials=remainingTrials.map(key=>RESEARCH[key].name).join(' / ');
 const fee=order?.fee||(request?REQUISITION_FEE:0);
 const comparison=reference&&!experiment&&matchingStart&&!dispatch&&!openingGun;
 const attrs=order?` data-sortie="${id}"`:request?` data-requisition="${id}"${at?' data-requisition-at="coast"':''}`:comparison?` data-replay-from="${reference.sequence}"`:'';
 const fire=r.weapons.some(w=>w.id==='f'&&w.evolved),fusion=r.weapons.some(w=>w.fusion);
 const suggested=sortie?(starter==='turret'?null:'r'):fire===fusion?null:fire?'r':'f';
 const alternate=alternateRecipes[suggested];
 const showKit=sortie||shrapnelRoute;
 const pathOptions=configurable?`<div class="replay-launch-options" role="group" aria-label="전장 선택"><button data-brief-route="fresh" aria-pressed="${fresh}">새 전장${showKit?`<small>${beachRoute(options.freshSeed).name}</small>`:''}</button><button data-brief-route="same" aria-pressed="${!fresh}">같은 전장${showKit?`<small>${beachRoute(r.seed).name}</small>`:''}</button></div>${p.milestones.coastTurret?`<div class="replay-launch-options replay-starters" role="group" aria-label="시작 무장 선택">${[['standard','h','기관총 H','관통 실탄'],['turret','turret','노획 포탑','5발 부채꼴']].map(([id,art,name,attack])=>`<button data-brief-starter="${id}" aria-pressed="${starter===id}">${showKit?itemArt(art):''}<span>${name}${showKit?`<small>${attack}</small>`:''}</span></button>`).join('')}</div>`:''}`:'';
 const launchLabel=configurable?`${fresh?'새 전장':'같은 전장'} 출격`:starter==='turret'?'포탑으로 재출격':'재출격';
 const missionGoal=sortie&&railSortieReturned(r)&&!comparison?' · 항구 보스 격파 후 귀환':'';
 const footer=`<footer>
  <small>${p.active?'진행 중인 작전을 정산하고 ':''}${configurable?`${starter==='turret'?'노획 포탑':GUNS[r.operation?.startingGun||'h'].name} · 해안 LV.1`:'현재 연구로 해안 LV.1부터 시작합니다.'}${missionGoal}${wire?`<br>잔액 ${n(p.credits)} → ${n(p.credits-fee)}C`:order?' · 완수 시 지령 기록에 반영':openingGun?' · 표준 기록 별도':sortie&&comparison?` · ${reference.goal==='rail-return'?'철도 귀환':'기준'} ${splitClockText(reference.seconds)} / ${n(reference.score)}점`:sortie&&reference&&!fresh&&!matchingStart?' · 무장 변경 출격':''}</small>
  <div><button data-action="replay-brief-back">보고서로</button><button class="primary" data-starting-gun="${r.operation?.startingGun||'h'}" ${fresh?'data-action="launch"':`data-action="same-seed" data-seed="${r.seed}"`} data-actor="${operator}"${starter==='turret'?' data-coast-loadout="turret"':''}${openingGun?` data-opening-gun="${openingGun}"`:''}${attrs}>${launchLabel}${fee?` · ${fee}C`:''} <span aria-hidden="true">▶</span></button></div>
 </footer>`;
 const opening=wire?wireFieldPlan(seed,starter==='turret'):shrapnelRoute?shrapnelFieldPlan(seed,starter==='turret',rescueTrial,request?(at||'rail'):null)
  :thermalRoute?thermalFieldPlan(seed,railReservation):canPlan?openingOrders(seed,openingGun):coastPlan(seed,order?id:null,request?.fieldGun||trial?.fieldGun||suggested,researchNotes,!dispatch&&!trial&&!remainingTrials.length&&(starter!=='turret'||coastPreemptGun(seed)!=='r'),starter,operator,sortie);
 const railId=railReservation||starter==='turret'?'rail-cache':'rail-relay';
 const railTip=railReservation?`경비 제압 후 ${request.name} 수령`:starter==='turret'?'포탑을 유지하면 남쪽에서 양쪽 대열 일제사격':'로켓 R을 유지하면 후방 박격포부터 제압';
 let nextRoute='';
 const turretPlan=starter==='turret'&&!dispatch&&!trial&&!remainingTrials.length;
 if(sortie&&!wire&&(!thermalRoute||railReservation)){
  const railLayout=railLayoutForSeed(seed),fan=starter==='turret',{color,name,direction}=railApproachBrief(seed,railId,fan,railLayout);
  const conditional=!railReservation&&starter!=='turret';
  nextRoute=conditional&&openingGun!=='r'
   ?`<div class="replay-rail-target" data-replay-rail="field" style="--route-ink:#c9c8a6">${railSalvagePreview(seed,null,false,railLayout)}<div><b>철도 · 해안에서 고른 무장으로 공략</b><span>${openingGun==='f'?'화염 F를 유지하면 분사기 강화·촉매 후보':`R이면 ${direction} 통신 중계기 · 포탑이면 화차 정비대`}</span></div></div>`
   :turretPlan?`<div class="replay-rail-target" data-replay-rail="${railId}" style="--route-ink:${color}">${railSalvagePreview(seed,null,true,railLayout)}<div><b>철도 ${direction} ${name}</b><span>포탑 유지 · 금색 사격 위치</span></div></div>`
   :`<div class="replay-rail-target" data-replay-rail="${railId}" style="--route-ink:${color}">${railSalvagePreview(seed,railId,fan,railLayout)}<div><b>철도 ${direction} ${name}</b><span>${e(railTip)}</span></div></div>`;
 }
 return `<section class="sheet replay-briefing${experiment?' research-sortie-briefing':sortie?' sortie-briefing':''}" role="dialog" aria-modal="true" aria-labelledby="replay-brief-title">
  <header><div><span class="section-index">${experiment?`병기 연구 · ${OPERATORS[operator].name}`:`${trial?'실전 시험 · 같은 전장 · ':''}작전 #${r.sequence??'–'}${canSwitchPilot?'':` · ${OPERATORS[operator].name}`}`}</span><h2 id="replay-brief-title">${trial?trial.name:experiment?(shrapnelRoute?request.name:'연구 장비 배치'):sortie?'다음 출격 준비':'같은 전장 재도전'}</h2></div>${canSwitchPilot?`<button class="replay-pilot-toggle" data-action="brief-pilots" aria-expanded="${!!options.showPilots}" aria-controls="replay-pilots"><b>${OPERATORS[operator].name}</b><small>대원 변경</small></button>`:configurable?'':`<b>${splitClockText(r.seconds)}<small>${n(r.score)}점</small></b>`}</header>
  ${canSwitchPilot?`<div id="replay-pilots"${options.showPilots?'':' hidden'}>${operatorSelector(operator,true)}<p>${COAST_SALVAGE.roles[operator].brief}</p></div>`:''}
  ${configurable?'':`<p class="replay-last-kit"><strong>${r.won?'지난 완주':'지난 출격'}</strong> ${e(buildNames(installedCapstones(r.weapons)))} · ${e(supportName(harborLoadout(r.operation)))}</p>`}
  ${trial?`<p class="replay-trial-order"><strong>${RESEARCH_PROOFS[trialId].label} · 실증 +${RESEARCH_PROOF_CREDITS}C</strong>${shrapnelRoute?'':`<small>${thermalRoute?'스킬 사용 후 불붙은 적에 전기를 맞히세요.':trial.fieldBrief}</small>`}</p>`:''}
  ${sortie?'':selector}${!sortie&&detail?`<p class="replay-dispatch-note">${e(detail)}</p>`:''}
  ${pathOptions}${wireSwitch?`<div class="replay-launch-options replay-orders" role="group" aria-label="출격 조건"><button data-brief-order="standard" aria-pressed="${!wire}">표준 작전 <small>무료</small></button><button data-brief-order="wire" aria-pressed="${!!wire}">전파 절단 <small>${SORTIE_ORDERS.wire.fee}C</small></button></div>`:''}${experiment&&!thermalRoute&&!shrapnelRoute?footer:''}
  ${opening}${nextRoute}${sortie||experiment&&(thermalRoute||shrapnelRoute)?footer:''}
  ${sortie&&selector?`<details class="replay-rail-note"${dispatch||options.showDispatch?' open':''}><summary>지령·연구 장비 예약</summary>${selector}${detail?`<p class="replay-dispatch-note">${e(detail)}</p>`:''}</details>`:''}
  ${trials&&!trial?`<p class="replay-dispatch-note">실전 시험 대기 · ${e(trials)}</p>`:''}
  ${alternate&&!sortie&&!dispatch&&!trial&&!thermalRoute?`<p class="replay-route-hint" data-coast="${suggested}"><strong>${alternate.name}</strong><span>${alternate.materials}</span></p>`:''}
  <details class="replay-rail-note"${sortie?' data-rail-options':''}><summary><b>철도 잔류 보급</b>${sortie?`<small>${railOptions.map(id=>FRONT_SUPPORTS[id].name).join(' · ')}</small>`:''}</summary>${railGateBrief(seed,railPart)}</details>
  ${configurable?'':footer}
 </section>`;
}
function debriefNext(r,p){
 const unlocked=Array.isArray(r.researchUnlocked)?r.researchUnlocked:[];
 const available=readyResearch(p);
 const gun=r.weapons.some(w=>w.fusion)?'r':r.weapons.some(w=>w.id==='f'&&w.evolved)?'f':null;
 const proven=Array.isArray(r.researchProven)?r.researchProven.filter(id=>canReserveResearch(p,id)):[];
 const proved=proven.find(id=>RESEARCH[id].fieldGun===gun)||proven[0];
 if(proved){
  const at=RESEARCH[proved].fieldGun?'coast':null;
  const location=requisitionDestination({requisition:proved,requisitionAt:at});
  return {title:`${RESEARCH[proved].name} 실증 완료`,text:`실증 +${RESEARCH_PROOF_CREDITS}C 지급 · ${location} 배치 출격 ${REQUISITION_FEE}C`,
   label:'배치 출격 준비',dispatch:`requisition:${proved}:${at||'rail'}`,target:'research'};
 }
 const tried=pickedResearchTrials(r.stats);
 const trial=!p.active&&(p.trials.find(id=>tried.includes(id))||p.trials.find(id=>unlocked.includes(id)&&RESEARCH[id].fieldGun===gun)||p.trials[0]);
 if(trial){
  const proof=researchProofProgress(r,trial),previous=proof?`이번 판 ${Math.floor(proof.progress)}/${proof.amount} · `:'';
  return {title:`${RESEARCH[trial].name} 실전 시험`,text:`${previous}${RESEARCH_PROOFS[trial].label} · 실증 +${RESEARCH_PROOF_CREDITS}C`,
   label:'시험 출격 준비',trial,target:'research'};
 }
 const ready=available.find(([id,d])=>unlocked.includes(id)&&d.fieldGun===gun)
  ||available.find(([id])=>unlocked.includes(id))||available[0];
 if(ready){
  const [id,d]=ready;
  const benefit=id==='thermal'?'화염·전기 연계로 스킬 충전 회수':id==='shrapnel'?'로켓과 합체 연쇄탄에 파쇄 폭발 추가':'정예 제압 시 체력 회복';
  return {title:`${d.name} 연구 가능`,text:benefit,label:`${n(d.cost)}C · ${d.name} 연구`,purchase:id,target:'research'};
 }
 if(p.research.some(id=>canReserveResearch(p,id)))return {title:'다음 출격 장비 예약',text:'다음 작전에 가져갈 연구 장비와 수령 거점을 고르세요.',label:'다음 장비 예약',target:'research'};
 if(r.operation&&!r.won){
  const front=REGIONS[r.operation.cleared];
  return {title:front?`다음 목표 · ${front.name}`:'다음 목표 · 귀환 게이트',text:railSortieReturned(r)&&coastTurretReturned(r)?'반출한 5발 포탑을 장착하고, 다음 작전에서 항구 돌파에 도전하세요.':front?'해안부터 무장을 다시 모아 다음 전선을 돌파하세요.':'항구를 격파하고 열린 게이트에서 생존 귀환을 확정하세요.',label:'다음 작전 준비',target:'mission'};
 }
 return nextOrder(p);
}
function quickDebriefActions(r,p,reference,turretStarter){
 const next=debriefNext(r,p),experimental=next.purchase||next.dispatch||next.trial;
 const researchAttributes=next.purchase?`data-research="${next.purchase}" data-debrief-research`
  :`data-action="replay-brief" data-replay-from="${r.sequence}"${next.dispatch?` data-dispatch="${next.dispatch}"`:` data-trial-focus="${next.trial}"`}`;
 const research=experimental?`<div class="debrief-research-action">
   <div>${next.purchase?'':`<strong>${e(next.title)}</strong>`}<small>${e(next.text)}</small></div>
   <button ${researchAttributes} data-experiment>${e(next.label)}</button>
  </div>`:'';
 return `<section class="debrief-actions debrief-quick-actions" aria-label="다음 작전"${experimental?' data-research-next':''}>
  <button class="primary debrief-launch" data-action="fresh-report" data-starting-gun="${r.operation?.startingGun||'h'}" data-replay-from="${r.sequence}" data-actor="${operatorId(r)}"${turretStarter?' data-coast-loadout="turret"':''}>
   <span><b>새 전장 출격</b><small>${operatorOf(r).name} · ${turretStarter?'노획 포탑':GUNS[r.operation?.startingGun||'h'].name} L1</small></span><i aria-hidden="true">▶</i>
  </button>
  ${research}
  <div class="debrief-secondary">
   <button class="text-button" data-action="replay-brief" data-replay-from="${r.sequence}" data-replay-route="fresh">출격 설정</button>
   <button class="text-button" data-action="replay-brief" data-replay-from="${r.sequence}" data-replay-route="same">${reference?'기록 도전':'같은 전장'}</button>
   <button class="text-button" data-action="home" data-target="research">연구실</button>
  </div>
 </section>`;
}
function debriefActions(r,p,archived,compared){
 const coast=coastSalvage(r);
 if(coast&&!isSalvageCampaign(r)){
  const attributes=`data-action="same-seed" data-seed="${r.seed}" data-actor="${operatorId(r)}" data-legacy-coast`;
  const fresh=`data-action="launch" data-actor="${operatorId(r)}"`;
  const rail=isCoastRailSortie(r),objective=r.stats.railFirstSite==='rail-cache'?'화차 정비대':r.stats.railFirstSite==='rail-relay'?'통신 중계기':null;
  return `<section class="debrief-actions" aria-label="작전 재출격">
   <h2>${coastTurretReturned(r)?'포탑 반출 완료':coast.turret==='broken'?'포탑 파괴':coast.turret==='secured'?'포탑 확보 · 반출 실패':'해안 작전 정산'}</h2>
   <p>${coastRole(r).name} ${coastRoleRank(coast)}단계 · ${coast.progress}/${COAST_SALVAGE.steps.at(-1)} ${r.operator==='marco'?'약점 확인':'부품 회수'}</p>
   ${coastTurretReturned(r)?'<p>새 작전에서 5발 포탑으로 시작할 수 있습니다. 해안의 갈라진 호위를 한 번에 잡아 보세요.</p>':''}
   ${rail&&(objective||r.operation.region===1)?`<dl class="rail-debrief">
    <div><dt>철도 경유지</dt><dd>${objective||'—'}</dd></div>
    <div><dt>열차 포대 파괴</dt><dd>${n(r.stats.railGunsDestroyed)} / 2문</dd></div>
    ${r.stats.railTurretKills?`<div><dt>포탑 직접 제압</dt><dd>${n(r.stats.railTurretKills)}명</dd></div>`:''}
   </dl>`:''}
   ${r.stats.turretVolleys&&(!rail||!r.stats.railTurretKills)? `<p>${r.weapons.some(w=>isCapturedTurret(w)&&w.evolved)?'광각 포탑':'노획 포탑'} · 일제사격 ${n(r.stats.turretVolleys)}회 · 직접 제압 ${n(r.stats.turretKills)}명</p>`:''}
   <div class="debrief-replays">
    ${p.milestones.coastTurret?`<button class="primary" ${fresh} data-coast-loadout="turret">새 전장 · ${COAST_SALVAGE.turretName}</button>`:''}
    <button ${p.milestones.coastTurret?'':'class="primary"'} ${fresh} data-coast-loadout="standard">새 전장 · 기관총 H</button>
   </div>
   <button class="text-button" ${attributes} data-coast-loadout="${coast.loadout}">같은 전장 비교</button>
   <button class="text-button" data-action="home" data-target="${archived?'archive':'mission'}">작전실로</button>
  </section>`;
 }
 const candidate=replayReference(r,p.recordScope);
 const reference=candidate?.goal==='rail-return'&&sortieResearchTrials(p).length?null:candidate;
 const target=reference?`${splitClockText(reference.seconds)} · ${n(reference.score)}점`:'';
 const briefing=Number.isSafeInteger(r.sequence)&&r.sequence>0;
 const turret=p.milestones.coastTurret&&isSalvageCampaign(r);
 const newTurret=turret&&coastTurretReturned(r);
 const turretStarter=newTurret||turret&&coast.loadout==='turret';
 if(!archived&&r.operation?.roaming&&briefing&&!p.active)return quickDebriefActions(r,p,reference,turretStarter);
 const wire=briefing&&earnsWireOrder(r)&&canLaunchOrder(p,'wire');
 const wireReplay=wire?`<button class="debrief-wire" data-action="replay-brief" data-replay-from="${r.sequence}" data-replay-route="fresh" data-dispatch="order:wire">${moduleIcon('coil')}<span><b>전파 절단 준비</b><small>해안 암호 회수 · 출격비 ${SORTIE_ORDERS.wire.fee}C</small></span><i aria-hidden="true">›</i></button>`:'';
 const replay=briefing&&isSalvageCampaign(r)?`<div class="debrief-replays debrief-sortie">
   <button data-action="replay-brief" data-replay-from="${r.sequence}" data-replay-route="fresh">${itemArt(turretStarter?'turret':'h')}<span><b>새 전장 준비</b><small>${newTurret?railSortieReturned(r)?'포탑 L1 · 구출에서 연쇄 사격 준비':'반출한 포탑으로 새 동선 시험':turretStarter?'노획 포탑 L1 · 시작 무장 변경 가능':sortieResearchTrials(p).length?'해안 동선·시작 무장 확인':'해안의 첫 기습 목표 선택'}</small></span><i aria-hidden="true">›</i></button>
   ${wireReplay}
   <button data-action="replay-brief" data-replay-from="${r.sequence}" data-replay-route="same"${reference?.goal==='rail-return'?' data-rail-record':''}><span><b>${reference?.goal==='rail-return'?'철도 기록 도전':reference?'기록 도전':'같은 전장'}</b><small>${target||'같은 지형에서 공략 변경'}</small></span></button>
  </div>`:`<div class="debrief-replays"${turret?' data-has-turret':''}>
   ${turret?`<button data-action="launch" data-actor="${operatorId(r)}" data-coast-loadout="turret">${itemArt('turret')}<span>노획 포탑으로 출격<small>새 전장 · 5발 부채꼴 L1</small></span></button>`:''}
   <button data-action="launch" data-actor="${operatorId(r)}">${turret?'기관총 H로 출격<small>새 전장 · 관통 실탄 L1</small>':'새 전장 출격'}</button>
   <button ${briefing?`data-action="replay-brief" data-replay-from="${r.sequence}"`:`data-action="same-seed" data-seed="${r.seed}" data-actor="${operatorId(r)}"`}>같은 전장 · ${reference?'기록 도전':briefing?'출격 준비':'표준 작전'}${target?`<small>${target}</small>`:''}</button>
  </div>`;
 const footnote=`<p class="report-footnote">${p.active?'진행 중인 작전을 정산한 뒤 출격합니다. ':''}현재 연구로 해안 LV.1 시작</p>`;
 if(archived)return `<section class="debrief-actions" aria-label="재출격">${p.active?footnote+replay:replay+footnote}<button class="text-button" data-action="home" data-target="archive">기록실로 돌아가기</button></section>`;
 const next=debriefNext(r,p);
 const experiment=next.purchase||next.dispatch||next.trial;
 if(railSortieReturned(r)&&next.target==='mission'&&!experiment)return `<section class="debrief-actions debrief-rail-next" aria-label="다음 작전">
  <h2>다음 출격</h2>${replay}${newTurret?'':`<p class="report-footnote">${e(next.text)}</p>`}
  <button class="text-button" data-action="home" data-target="mission">작전실에서 준비</button>
 </section>`;
 const trialBrief=briefing&&(next.dispatch||next.trial);
 const attrs=next.purchase?`data-research="${next.purchase}" data-debrief-research`
  :trialBrief?`data-action="replay-brief" data-replay-from="${r.sequence}"${next.dispatch?` data-dispatch="${next.dispatch}"`:` data-trial-focus="${next.trial}"`}`
  :`data-action="home" data-target="${next.target}"`;
 const assignment=`<div class="debrief-next"><h2>${e(next.title)}</h2>${next.text?`<p>${e(next.text)}</p>`:''}
  <button class="primary" ${attrs}${experiment?' data-experiment':''}>${e(next.label)} <span aria-hidden="true">▶</span></button></div>`;
 const researchRoom='<button class="text-button" data-action="home" data-target="research">병기 연구실</button>';
 return `<section class="debrief-actions"${experiment?' data-research-next':''} aria-label="다음 작전">${experiment?assignment+replay+researchRoom:isSalvageCampaign(r)||compared?replay+footnote+assignment:assignment+footnote+replay}</section>`;
}
function salvageCampaignReport(r){
 if(!isSalvageCampaign(r))return '';
 const coast=coastSalvage(r),returned=coastTurretReturned(r),rail=railSortieReturned(r);
 const outcomes={aboard:'수송차 미확보',broken:'포탑 파괴',intact:'포탑 미회수',securing:'포탑 분리 미완료',secured:'포탑 확보 · 반출 미완료'};
 const site=r.stats.railFirstSite==='rail-cache'?'화차 정비대':r.stats.railFirstSite==='rail-relay'?'통신 중계기':null;
 if(r.won){
  const weapon=r.weapons.find(w=>w.fusion||w.evolved);
  if(weapon){
   const art=weapon.fusion?'r':isCapturedTurret(weapon)?'turret':weapon.id;
   const measures=weapon.fusion?[['합체 탄 제압',r.stats.payloadKills],['항구 역송',r.stats.harborSignalHits,'회']]
    :weapon.id==='f'?[['잔불 제압',r.stats.wakeKills],['코어 직격',r.stats.infernoCoreHits,'회']]
    :isCapturedTurret(weapon)?[['포탑 직접 제압',r.stats.turretKills],['급탄 차단 직격',r.stats.harborCrossfires,'회']]:[];
   const payoff=measures.filter(([,count])=>count>0).map(([label,count,unit='명'])=>`${label} ${n(count)}${unit}`).join(' · ');
   const returnedNote=returned?`<p>포탑 반출${r.creditBreakdown?.turret===COAST_SALVAGE.credits?` +${COAST_SALVAGE.credits}C`:''} · 새 판 시작 무장 선택</p>`:'';
   const railResult=[site,r.stats.railFanSweep===true?'양쪽 대열 명중':'',r.stats.railFanCut===true?'양쪽 포격 차단':'',r.stats.railTurretKills>0?`포탑 제압 ${n(r.stats.railTurretKills)}명`:''].filter(Boolean).join(' · ');
   return `<section class="salvage-report" data-build-summary${returned?' data-outcome="returned"':''} aria-label="완주 무장">${itemArt(art)}<div><h2>${e(capstoneName(weapon))}</h2><p>${payoff||'최종 귀환 장착 무장'}</p>${returnedNote}${returned&&railResult?`<p>철도 · ${railResult}</p>`:''}</div></section>`;
  }
 }
 if(rail){
  const decoy=r.stats.railDecoys>0,demolition=coast.turret==='broken',rocket=r.weapons.some(w=>w.id==='r'&&!isCapturedTurret(w));
  const decoyTitle=r.stats.wireDecoy?'교신 암호로 돌파':'중계기 교신으로 돌파';
  const result=[r.stats.railFanSweep===true?'정비대 양쪽 대열 명중':'',r.stats.railFanCut===true?'열차 양쪽 포격 차단':'',decoy?'열차 조준 유인 1회':''].filter(Boolean).join(' · ');
  const art=returned?'turret':rocket?'r':'ammo';
  const payout=r.creditBreakdown?.turret===COAST_SALVAGE.credits?`+${COAST_SALVAGE.credits}C · `:'';
  return `<section class="salvage-report" data-rail-return data-outcome="${returned?'returned':demolition?'rail-demolition':e(coast.turret)}" aria-label="철도 공략 성과">
   ${itemArt(art)}<div><h2>${returned?'노획 포탑 반출':demolition&&decoy?decoyTitle:outcomes[coast.turret]}</h2>
    ${result?`<p class="rail-operation-result">${result}</p>`:''}
    <p>${returned?payout+'새 전장에서 포탑 L1 선택':earnsWireOrder(r)?'전파 절단 지령 개방':coastRole(r).name+' '+coastRoleRank(coast)+'단계'}</p></div>
   <dl><div><dt>철도 첫 교전</dt><dd>${site||'보스 직행'}</dd></div><div><dt>${returned?'철도 포탑 제압':'열차 포대 파괴'}</dt><dd>${returned?`${n(r.stats.railTurretKills)}명`:`${n(r.stats.railGunsDestroyed)} / 2문`}</dd></div></dl>
  </section>`;
 }
 const status=returned?'노획 포탑 반출':outcomes[coast.turret];
 return `<section class="salvage-report" data-outcome="${returned?'returned':e(coast.turret)}" aria-label="현장 노획 성과">
  ${returned||coast.turret==='secured'?itemArt('turret'):itemArt('ammo')}
  <div><h2>${status}</h2><p>${returned?'새 출격에서 포탑 장착 가능':coastRole(r).name+' '+coastRoleRank(coast)+'단계'}</p>${r.stats.railFanSweep===true?'<p class="salvage-sweep">정비대 · 일제사격으로 양쪽 대열 명중</p>':''}${r.stats.railFanCut===true?'<p class="salvage-cut">열차 · 양쪽 포대 직격으로 포격 차단</p>':''}</div>
  ${site||returned?`<dl><div><dt>철도 첫 교전</dt><dd>${site||'보스 직행'}</dd></div><div><dt>${returned?'포탑 직접 제압 · 철도':'열차 포대 파괴'}</dt><dd>${returned?`${n(r.stats.railTurretKills)}명`:`${n(r.stats.railGunsDestroyed)} / 2문`}</dd></div></dl>`:''}
 </section>`;
}
function debriefDetails(r,p,lines,fronts=''){
 const lensUses=r.operation?.region===2&&r.operation?.tactic==='lens'?r.stats.frontTactics?.[2]:0;
 const wakeUses=r.operation?.region===2&&r.operation?.tactic==='wake'?r.stats.frontTactics?.[2]:0;
 const procs=[['도탄 적중',r.stats.ricochetHits],['전기 연쇄',r.stats.coilBursts],['열압 폭발',r.stats.heatBursts],
  ['합체 격발',r.stats.payloadBursts],['연쇄 도약',r.stats.payloadRelays],['전도 박격포 차단',r.stats.conduitMortarCuts],['합체 탄약 처치',r.stats.payloadKills],
  ['화약 유폭',r.stats.emberBursts],['회피 유폭',r.stats.emberDashBursts],['철도 병기 유폭',r.stats.emberRailBursts],['화약 유폭 처치',r.stats.emberKills],['압축 코어 직격',r.stats.infernoCoreHits],
  ['코어 재장전 지연',lensUses],['냉각 배관 점화',wakeUses],['화약 포탑탄 차단',r.stats.emberIntercepts],
  ['인페르노 장판 처치',r.stats.wakeKills],['잔불 연결 점화',r.stats.wakeFlashes],['연결 점화 처치',r.stats.wakeFlashKills],
  ['구출 양쪽 대열 명중',Number(r.stats.rescueFanSweep)],['철도 조준 유인',r.stats.railDecoys],['사중 기관포 두 번째 표적 명중',r.stats.quadPierces],['관통 사격 명중',r.stats.focusHits],['약점 직격',r.stats.focusWeakHits],
  ['철도·항구 첫 약점 관통',r.stats.focusStudy?.length]].filter(([,v])=>v>0);
 const fee=r.orderFee??r.requisitionFee,paid=Number.isSafeInteger(fee)&&fee>0,net=r.credits-fee;
 const ledger=lines?`<section class="payout-ledger"><h2>보급 크레딧 지급 내역</h2><dl>
  ${lines.map(({label,value})=>`<div><dt>${label}</dt><dd>+${n(value)}C</dd></div>`).join('')}
  <div class="payout-total"><dt>이번에 지급</dt><dd>+${n(r.credits)}C</dd></div>
  ${paid?`<div><dt>출격비 제외 순수익</dt><dd>${net>0?'+':''}${n(net)}C</dd></div>`:''}
  </dl></section>`:'';
 return `<details class="debrief-details"><summary><span>작전 상세</span><small>${fronts?'전선 · ':''}무장 · 보급 · 연구</small></summary>
  ${fronts}
  <div class="debrief-detail-grid">
   <div>${ledger}${orderReceipt(r)}${requisitionReceipt(r)}${unlockedResearch(r,p)}${researchFieldReport(r)}</div>
   <section class="build-report"><h2>이번 작전의 화력</h2>
    ${loadoutChips(r.weapons,r.modules)}
    ${isOpeningGun(r.operation?.openingGun)?`<p class="rail-workshop-record"><span>첫 무장 작전</span><b>${GUNS[r.operation.openingGun].short} 기습 · ${r.stats.coastPreempt===r.operation.openingGun?'L2 확보':'기습 노획 없음'}</b></p>`
     :Object.hasOwn(COAST_STRIKES,r.stats.coastPreempt)?`<p class="rail-workshop-record"><span>해안 기습</span><b>${GUNS[r.stats.coastPreempt].name} L${COAST_SALVAGE_LEVEL} 노획</b></p>`:''}
    ${Object.hasOwn(COAST_STRIKES,r.operation?.coastStrike)?`<p class="rail-workshop-record"><span>수송차 공략</span><b>${COAST_STRIKES[r.operation.coastStrike].name} · ${r.operation.coastStrikeUsed?'성공':'미발동'}</b></p>`:''}
    ${workshopReport(r.stats)}
    ${r.operation?.portEntry==='gantry'?'<p class="rail-workshop-record"><span>항구 진입</span><b>측면 해치 기습</b></p>':''}
    ${Object.hasOwn(MANEUVERS,r.stats.maneuver)?`<small class="inline-note">노획 교범 · ${MANEUVERS[r.stats.maneuver].name}</small>`:''}
    ${procs.length?`<div class="proc-list">${procs.map(([label,v])=>`<span>${label}<b>${n(v)}회</b></span>`).join('')}</div>`:''}
    <small>${r.stats.completedBuild?`첫 완성 ${clockText(r.stats.completedBuild.t)} · `:''}습격 ${r.stats.raidSuccess}승 / ${r.stats.raidFailed}실패 · 최고 연속 처치 ${r.stats.bestCombo}</small>
   </section>
  </div></details>`;
}
export function reportView(r,p,{archived=false}={}){
 if(!isReport(r))return '<section class="sheet compact" role="dialog" aria-modal="true" aria-labelledby="report-error"><h2 id="report-error">이 보고서를 읽지 못했습니다.</h2><p>크레딧과 연구는 유지됩니다. 다른 작전 기록을 확인하세요.</p><button class="primary" data-action="home" data-target="archive">기록실로 돌아가기</button></section>';
 const coast=coastSalvage(r),rail=railSortieReturned(r),returned=rail||r.reason==='coast-return';
 const failed=r.reason==='prototype-failed',title=rail?'철도 돌파':returned?'해안 작전 완료':r.won?(r.operation?'항구 돌파':'작전 완수'):failed?'작전 중 전사':'전선에서 복귀';
 const sameScope=r.balanceRevision===p.recordScope,lines=payoutLines(r);
 const legacyFirst=r.creditBreakdown==null&&r.won&&sameScope&&hasPayout(r)&&r.credits-operationCredits(r)===200;
 const first=lines?.find(line=>line.id==='firstClear')?.value??(legacyFirst?200:0);
 const orderPay=lines?.find(line=>line.id==='order')?.value;
 const order=orderPay&&sortieOrder(r.operation?.order);
 const reference=referenceMatches(r.reference,r,r.sequence)?r.reference:null;
 const railPace=reference?.goal==='rail-return';
 const quick=!archived&&!!r.operation?.roaming;
 const payoff=harborPayoff(r);
 const found=r.operation?.exploration?.kit;
 const fieldKit=Object.hasOwn(FIELD_KITS,found)?FIELD_KITS[found]:null;
 const fieldUses=found==='burst'?r.stats.fieldKitBursts:r.stats.fieldKitShots;
 const summary=`<section class="debrief-summary" aria-label="전선과 장비 기록">
    ${coast&&!carriesCoastSalvage(r)?'':(railPace?'':debriefPace(r,reference))+debriefRoute(r.operation,r.stats,reference)}${debriefEquipment(r,reference)}${crossfireReport(r)}${signalReport(r)}
    ${fieldKit?`<p><b>${fieldKit.name}</b> · ${found==='burst'?`파편 발동 ${n(fieldUses)}회`:`이동 연사 ${n(fieldUses)}회`}</p>`:''}
   </section>`;
 const build=salvageCampaignReport(r),primaryBuild=!quick||r.won||returned;
 return `<section class="sheet report-sheet"${quick?' data-quick-debrief':''} role="dialog" aria-modal="true" aria-labelledby="result-title">
  <header class="debrief-header"><div><span class="section-index">작전 보고${r.sequence?` / #${r.sequence}`:''}</span>
   <h1 id="result-title">${title}</h1><p>${operatorOf(r).name} · ${reference?splitClockText(r.seconds):clockText(r.seconds)} · LV.${r.level}${r.newTime&&sameScope?(quick?' · 최단 갱신':' · 최단 기록 갱신'):''}</p></div>
   <span class="debrief-stamp ${r.won||returned?'won':failed?'lost':''}">${r.won||returned?'생존 귀환':failed?'전사':'중도 귀환'}</span>
  </header>
  <div class="debrief-overview"${isSalvageCampaign(r)?' data-salvage':''}>
    <section class="debrief-scorecard" aria-label="작전 성과">
     ${hasPayout(r)?`<div class="earned-pay"><span>지급 크레딧</span><b>+${n(r.credits)}<small>C</small></b>${first?`<small class="first-clear">첫 완주 +${n(first)}C 포함</small>`:''}${order?`<small class="order-clear">${order.name} +${n(orderPay)}C 포함</small>`:''}</div>`:''}
     <div class="debrief-points"><span>작전 점수${r.newScore&&sameScope?' · 갱신':''}</span><b>${n(r.score)}</b><small>${quick?'처치':'일반 적'} ${n(r.stats.kills)}명${!quick||r.stats.challenge>0?` · 잔류 D${r.stats.challenge}`:''}</small></div>
     ${railPace?debriefPace(r,reference):''}
    </section>
   ${primaryBuild?build:''}${quick?'':payoff}${debriefActions(r,p,archived,!!reference)}${quick?'':summary}
  </div>
  ${debriefDetails(r,p,lines,quick?summary+payoff+(primaryBuild?'':build):'')}
 </section>`;
}
