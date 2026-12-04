import {GUNS,MODULES,RULES,MODULE_LINKS,isFocusedInferno,isTrailInferno,isConductiveFusion,capstoneName,fusionTitle,bearing,distance,makeWeapon,moduleRank,weaponStats,gunEquipLevel,rankChoiceLevel,moduleGain,buildPaths,evolutionParts,railCalibration,compatible,CAPTURED_TURRET,isCapturedTurret} from './content.js';
import {canAdvanceFront,isSalvageCampaign,carriesCoastSalvage,RESCUE_COIL} from './coast-salvage.js';
import {REGIONS,RESEARCH,RESEARCH_PROOFS,RESEARCH_PROOF_CREDITS,requisitionStation,MANEUVERS,FRONT_SUPPORTS,PORT_SUPPORT,FRONT_TACTICS,CARGO_CREDITS,COUNTERBATTERY_CREDITS,COAST_APPROACHES,COAST_STRIKES,COAST_SALVAGE_LEVEL,coastApproach,coastService,COAST_SERVICE_COST,coastCrossGun,HOLDOUT,holdoutRewardParts,challengeScore,canAdvanceWithVanguard,vanguardAid,holdoutContract,groundXp,holdoutTier,supportTactic,portCompressionRange,regionBoss,portTurretSide,portSideName,signalLane,signalLaneLabel,defenseSeconds,SIGNAL_SECONDS,SIGNAL_ESCORT_COUNT,signalCargo,signalGuardCount} from './campaign.js';
import {choose,snapshot,railInfernoPlan,railWorkshopPlan,WORKSHOP_WIDE} from './model.js';
import {chargeLabel} from './operator.js';
import {isGrowthDraft,growthBudget,growthCost} from './growth.js';
const pct=(a,b)=>Math.round((b/a-1)*100),num=n=>Number(n.toFixed(2));
export const HARBOR_PART_ACTION={
 breach:'보조포 선제 사격',
 overrun:'회피로 코어 개방',
 recovery:'화물 회수 후 지원 포격'
};
function harborPartAction(s,id){
 if(id==='breach'||id==='recovery'){
  const side=portSideName(-portTurretSide(regionBoss(2,s.seed)));
  return id==='breach'?`${side} 보조포 · 조준 중 선제 차단`:`${side} 화물 유인점 · 회수 후 지원 포격`;
 }
 if(s.weapons.some(isFocusedInferno))return `${portCompressionRange}에서 좌우 회피 → 멈춰 코어 분사`;
 if(s.weapons.some(isTrailInferno))return '회피로 코어 개방 → 냉각 배관에 잔불';
 if(s.weapons.some(isConductiveFusion))return '회피로 코어 개방 · 코어 명중 후 포대로 역송';
 return HARBOR_PART_ACTION.overrun;
}
const coastBearing=(s,site)=>`${bearing(s.player,site.x,site.y)} ${Math.round(distance(s.player,site)/10)}m`;
function openingGunRoute(s,gun){
 const site=s.sites.find(n=>n.coastApproach===gun&&n.state!=='done');
 const approach=coastApproach(site);
 if(!approach||s.weapons.length>=3)return null;
 if(s.firstNew&&s.firstNew!==gun){
  return s.weapons.some(w=>w.id===s.firstNew)&&COAST_APPROACHES[s.firstNew]
   ?{link:`첫 노획 ${GUNS[s.firstNew].short} · ${COAST_APPROACHES[s.firstNew].name} 경로 유지`}:null;
 }
 const equipped={...s,firstNew:gun,weapons:[...s.weapons,makeWeapon(gun)]};
 const other=s.sites.find(n=>n.coastApproach&&n.coastApproach!==gun&&n.state!=='done');
 const cross=coastCrossGun(equipped,other),module=approach.module;
 const delivery=site===requisitionStation(s)?RESEARCH[s.operation.requisition]:null;
 const trial=s.trials?.find(id=>RESEARCH[id].fieldGun===gun);
 const supply=!s.excluded.includes(module)&&moduleRank(s,module)<3&&compatible(equipped,module)
  ?MODULES[module].name:s.stage==='field'&&!s.operation.coastStrike?COAST_STRIKES[gun].name:'';
 const service=coastService(equipped,site);
 const rewards=[service&&`${GUNS[gun].short} L${service.level} 정비`,supply&&`${supply} 후보`].filter(Boolean);
 return {impact:`${coastBearing(s,site)} · ${approach.name}`,detail:`${approach.formation} · ${approach.hint}`,
  link:delivery?`예약 · ${delivery.name}`:trial?`실전 시험 · ${RESEARCH[trial].name}`:rewards.length?`맞춤 보급 · ${rewards.join(' / ')}`:'',cost:cross?`${coastBearing(s,other)} · ${GUNS[cross].short} L${COAST_SALVAGE_LEVEL} 교차 노획 후보`:''};
}
export function gateContractDetails(s){
 const front=s.operation.region,tier=(s.operation.challengeTier||0)+1,contract=holdoutContract(s);
 const rare=front<2&&tier===1;
 const goal=contract.id==='defend'?`포격 원 밖에서 중계기 송신 ${defenseSeconds(tier)}초`:contract.id==='intercept'?`${signalLaneLabel[signalLane(s.seed)]} · ${SIGNAL_SECONDS}초 안에 차량 저지`:contract.goal;
 const quota=rare?` · 증원 ${Math.min(s.operation.holdoutKills||0,HOLDOUT.rareKills)}/${HOLDOUT.rareKills}`:'';
 const available=rare?holdoutRewardParts(s):[];
 const reward=rare?available.map(id=>FRONT_SUPPORTS[id].name).join(' / ')
  :tier===1?`화물 ${CARGO_CREDITS}C 또는 후송 구급낭`:tier===2&&front===2&&isSalvageCampaign(s)?`생존 귀환 +${COUNTERBATTERY_CREDITS}C · +1,000점`:challengeScore(tier)?`완료 점수 +${challengeScore(tier).toLocaleString()}`:'점수 보상 완료 · 잔류 기록 도전';
 const railPartAction={breach:'열차 포대 집중 사격',overrun:'재장전 중 회피 충격파',recovery:'측면 화물로 회복'};
 const parts=available.map(id=>({id,title:FRONT_SUPPORTS[id].name,detail:front===1?harborPartAction(s,id):railPartAction[id]}));
 const escort=s.challenge?.recoverCargo?signalGuardCount(s):SIGNAL_ESCORT_COUNT;
 const coastSupport=rare&&front===0&&isSalvageCampaign(s)&&s.operation.coastSalvage.turret==='broken';
 const cost=contract.id==='battery'?'동·서 교차 포격 · 귀환로는 계속 열림':front===2&&tier===1?`${escort?`호위 ${escort}명 · `:''}정지 후 잔해에서 회수`:canAdvanceWithVanguard(s)?'호출 시 선발 지원 포기':coastSupport?'부품 장착 시 즉시 전진 지원 종료':'';
 return {title:`D${tier} · ${contract.name} 호출`,goal:goal+quota,reward,cost,parts};
}

export function gateActiveContract(s){
 const c=s.challenge;
 if(!s.operation||c?.state!=='active')return null;
 const {name}=holdoutContract(s,c.tier),title=`D${c.tier} · ${name} 계속`;
 const quota=s.operation.region<2&&c.tier===1?` · 증원 ${Math.min(s.operation.holdoutKills||0,HOLDOUT.rareKills)}/${HOLDOUT.rareKills}`:'';
 const progress=c.type==='defend'?`${c.secured?'송신 완료':`송신 ${c.progress.toFixed(1)}/${c.duration}초`}${quota}`
  :c.type==='battery'?`포대 ${c.destroyed.length}/${c.targets.length}문 제압`
  :c.type==='intercept'?signalCargo(s)?'차량 정지 · 화물 미회수':`차량 이탈까지 ${Math.ceil(c.timeLeft)}초`
  :`지휘관 ${c.targets.filter(id=>!s.enemies.some(e=>e.id===id&&!e.dead)).length}/${c.targets.length}명 제압${quota}`;
 const leaving=signalCargo(s)?'귀환하면 미회수 화물 포기':`귀환하면 D${c.tier} 종료 · 확보 보상 유지`;
 return {title,progress,leaving};
}

function projectedGrowth(s,c,args,before){
 const draft=snapshot(s);
 if(!choose(draft,c.id,{doctrine:draft.player.doctrine,...args}))return null;
 const paths=buildPaths(draft);
 const delayed=paths.filter(p=>before.get(p.id)?.ready&&!p.ready&&!p.complete);
 const lost=[delayed.length?`${delayed.map(p=>p.title).join(' · ')} 대기`:'',
  before.get('heat')?.complete&&!paths.find(p=>p.id==='heat')?.complete?'열압 연계 해제':''].filter(Boolean).join(' · ');
 const suffix=lost?` · ${lost}`:'';
 const gained=paths.filter(p=>!before.get(p.id)?.complete&&p.complete);
 if(gained.length)return {kind:'ready',text:`${gained[0].title} 발동${suffix}`};
 const ready=paths.filter(p=>!before.get(p.id)?.ready&&p.ready);
 if(ready.length)return {kind:'ready',ids:ready.map(p=>p.id),text:ready.map(p=>`${p.title} ${p.id==='heat'?'조율로 발동 가능':'조립 가능'}`).join(' · ')+suffix};
 if(lost){
  const reason=c.railDonor?'분해하면':c.kind==='refit'?'개장하면':['module','gun'].includes(c.kind)?'교체하면':'조율권을 쓰면';
  return {kind:'cost',text:`${reason} ${lost}`};
 }
 const advanced=paths.filter(p=>p.remaining<(before.get(p.id)?.remaining??0)&&p.status!=='blocked');
 if(!advanced.length)return null;
 const inferno=railInfernoPlan(draft);
 if(c.id==='rank:f'&&inferno?.action==='tune')return {kind:'progress',text:inferno.missing};
 const closest=advanced.sort((a,b)=>a.remaining-b.remaining)[0];
 return {kind:'progress',text:`${closest.title}까지 ${closest.missing||'분화 조건 확인'}`};
}

export function growthForecast(s,c,args={}){
 if(!['rank','module','tune','repair','gun','refit','calibrate'].includes(c.kind)||s.phase!=='choice'||!s.choices.some(card=>card.id===c.id))return null;
 if(c.kind==='gun'&&!Number.isInteger(args.slot)||c.kind==='refit'&&!args.weapon)return null;
 if(c.kind==='rank'&&s.weapons.length===1&&!s.modules.length)return null;
 const before=new Map(buildPaths(s).map(path=>[path.id,path]));
 const weapon=c.kind==='rank'&&s.weapons.find(w=>w.id===c.weapon&&!w.fusion);
 if(weapon&&rankChoiceLevel(weapon,c)===4&&!args.branch){
  const results=Object.entries(GUNS[weapon.id].branches).map(([branch,[name]])=>({name,result:projectedGrowth(s,c,{branch},before)}));
  const first=results[0].result;
  if(first&&results.every(({result})=>result?.text===first.text))return first;
  if(weapon.id==='r'&&results.every(({result})=>result?.ids?.includes('fusion:h:r')))return {kind:'ready',text:'두 분화 모두 H+R 합체 가능'};
  const branch=results.find(({result})=>result?.kind==='ready');
  return branch?{kind:'progress',text:`${branch.name} 선택 시 ${branch.result.text}`}:null;
 }
 return projectedGrowth(s,c,args,before);
}

const branchPayoff={
 h:{ricochet:'관통 실탄이 다른 적에게 도탄',grenade:'관통 실탄과 8회 사격마다 유탄'},
 r:{homing:'다탄두가 움직이는 적을 추적',incendiary:'다탄두가 터진 자리에 연소 지대'},
 f:{trail:'이동 중 잔불 연결 · 두 곳에 적이 닿으면 점화',focused:'중거리에서 멈춰 항구 코어 직격'},
 s:{flechette:'좁힌 산탄으로 두 줄을 관통 · 가까우면 추가 피해',dragonsBreath:'넓은 소이 산탄 · 가까운 적 밀쳐내며 점화'}
};
export function branchBuildPreview(s,c,branch,args={}){
 const gun=c.weapon??args.weapon;
 if(!Object.hasOwn(branchPayoff[gun]||{},branch))return null;
 const draft=snapshot(s);
 if(!choose(draft,c.id,{doctrine:draft.player.doctrine,...args,branch}))return null;
 const paths=buildPaths(draft);
 const own=paths.find(p=>p.id===`evolve:${gun}`);
 const pair=gun==='s'?paths.find(p=>p.id.startsWith('fusion:s:')&&p.status!=='blocked'):
 ['h','r'].includes(gun)&&['h','r'].every(id=>draft.weapons.some(w=>w.id===id&&!w.evolved&&!w.fusion))
  ?paths.find(p=>p.id==='fusion:h:r'&&p.status!=='blocked'):null;
 const path=pair&&(pair.ready||!own?.ready&&pair.remaining<=own?.remaining)?pair:own;
 if(!path)return null;
 const payoff=path===pair
  ?gun==='s'?`${GUNS.s.branches[branch][0]} 유지 · 연쇄 폭발 추가`:gun==='h'?`${GUNS.h.branches[branch][0]} 유지 · R 폭발 추가`
   :branch==='incendiary'?'화약 원을 지나 회피 유폭':'추적탄으로 떨어진 무리까지 연쇄'
  :gun==='r'&&branch==='homing'&&draft.weapons.some(isCapturedTurret)?'가운데 탄 추적 · 바깥 탄은 부채꼴':branchPayoff[gun][branch];
 const need=path.ready?'분화 후 조립 가능':`필요 · ${[path.missing,path.status==='progress'&&!draft.tuning?'조율권 1개':''].filter(Boolean).join(' · ')}`;
 return {title:path.title,payoff,status:path.status,need};
}

function assemblyConsequence(s,c){
 if(s.phase!=='choice'||s.choice?.type!=='assembly'&&c.id!==WORKSHOP_WIDE)return [];
 const draft=snapshot(s);
 if(!choose(draft,c.id))return [];
 const before=buildPaths(s),after=new Map(buildPaths(draft).map(path=>[path.id,path]));
 const lock=c.kind==='evolve'&&['h','r'].includes(c.weapon)&&(c.id!==WORKSHOP_WIDE||s.weapons.some(w=>w.id==='h'&&!w.evolved&&!w.fusion));
 const delayed=before.filter(path=>path.ready&&after.get(path.id)?.status==='permit');
 const cache=c.kind==='repair'&&s.operation?.region===1&&s.stage==='field'&&s.sites.some(site=>site.id==='rail-cache'&&site.state!=='done');
 const inferno=c.kind==='repair'&&railInfernoPlan(s,cache?railWorkshopPlan(s):null);
 const losesTune=inferno?.permits===2&&s.tuning===2;
 const readyWide=c.kind==='repair'&&delayed.some(path=>path.id==='evolve:r')&&s.weapons.some(isCapturedTurret)&&isSalvageCampaign(s);
 const wideRecovery=readyWide&&(s.operation.region===0||s.operation.region===1&&cache);
 const heatBefore=before.find(path=>path.id==='heat'),heatAfter=after.get('heat');
 const heatCost=heatBefore?.complete&&!heatAfter?.complete?'열압 연계 해제'
  :heatBefore?.ready&&heatAfter?.status==='progress'?'열압 연계 재료 부족':'';
 return [c.kind==='evolve'&&c.weapon==='s'?'현재 S 단일 진화 · 산탄 합체 포기':c.kind==='fusion'?`현재 ${GUNS[c.primary].short}·${GUNS[c.secondary].short} 단일 진화 포기`:lock?`현재 ${GUNS[c.weapon].short}로 H+R 합체 불가`:'',
  heatCost,
  delayed.length?`조율권 소진 · ${delayed.map(path=>path.title).join(' · ')} 대기`:'',
  wideRecovery?'철도 정비대에서 양쪽 대열을 맞히면 현장 개장 가능':'',
  losesTune?`${inferno.title} 진화에 촉매 보급 또는 조율권 추가 필요`:''].filter(Boolean);
}

export function choiceDetails(s,c){
 const w=s.weapons.find(w=>w.id===c.weapon&&!w.fusion),out={art:c.weapon||null,title:c.title,impact:c.desc||'',detail:'',link:'',cost:'선택 즉시 적용',before:0,after:0};
 if(c.kind==='rank'&&w){
  const a=weaponStats(w),b=weaponStats({...w,level:rankChoiceLevel(w,c)});out.before=w.level;out.after=rankChoiceLevel(w,c);out.title=isCapturedTurret(w)?CAPTURED_TURRET.name:GUNS[w.id].name;
  if(isCapturedTurret(w))out.art='turret';
  const rate=pct(a.damage*a.count/a.interval,b.damage*b.count/b.interval);out.impact=out.after===4?'발사 방식 분화':b.count>a.count?`동시 사격 ${a.count} → ${b.count}발`:b.radius>a.radius?`폭발 반경 +${pct(a.radius,b.radius)}%`:b.range>a.range?`사거리 ${a.range} → ${b.range}`:b.cone>a.cone?`분사각 ${num(a.cone)}° → ${num(b.cone)}°`:rate?`연사 화력 +${rate}%`:'발사 성능 개조';
  if(c.growthLevel)out.impact=out.after===4?Object.values(GUNS[w.id].branches).map(([name])=>name).join(' / '):`${GUNS[w.id].short} 최대 화력 · ${b.count>a.count?`${b.count}발 동시 사격`:'진화 준비'}`;
  out.detail=c.desc||'';const hp=RULES.enemies.rifle.hp*(s.operation?[1,1.35,1.8][s.operation.region]:1)*1.05**Math.min(s.pressure,12),power=1+s.boosts.power*.01,before=Math.ceil(hp/(a.damage*power)),after=Math.ceil(hp/(b.damage*power));
  if(w.id==='h'&&before!==after&&!(s.operation&&s.stage==='holdout'&&holdoutTier(s.holdTime)))out.detail=`일반병 직격 ${before} → ${after}발 · 피해 ${num(a.damage)} → ${num(b.damage)}`;
  const modules=evolutionParts(w).map(id=>`${MODULES[id].name}2`).join(' 또는 ');
  out.link=out.after<4?`L4 분화까지 ${4-out.after}회 강화`:out.after===4?Object.values(GUNS[w.id].branches).map(([name])=>name).join(' / '):`진화 · L6 + ${modules} + 조율권1`;
  out.cost=`L${w.level} → L${out.after} · 무기 칸 유지`;
  if(c.coastLevel){
   out.title=`${out.title} 정비`;
   out.impact=`L${w.level} → L${out.after} · ${out.impact}`;
   out.detail='';
   out.cost=`조율권 ${COAST_SERVICE_COST}개 사용 · 수송차 격파 시 +1`;
  }
  if(c.railDonor){
   const donor=s.weapons.find(gun=>gun.uid===c.railDonor);
   out.title=`F 분해 · ${GUNS[w.id].short} 재정비`;
   out.impact=`${GUNS[w.id].short} L${w.level} → L${out.after}`;
   out.detail=`화염방사기 L${donor?.level??1}를 분해합니다.`;
   out.cost='화염방사기 소모 · 무기 칸 하나 확보';
  }
 }else if(c.kind==='gun'){
  out.title=GUNS[c.weapon].name;out.impact=c.weapon==='s'?'근거리 일제 사격 · 보병 밀쳐내기':c.weapon==='r'?'무리째 날리는 광역 폭발':c.weapon==='f'?'가까운 적을 태우는 부채 화염':'끊임없이 쏟는 실탄 연사';out.detail=c.weapon==='s'?'산탄 일제 사격 · 짧은 사거리':c.weapon==='r'?'높은 한 발 피해 · 느린 발사':c.weapon==='f'?'연소를 남겨 폭발 연계를 준비':'도탄 또는 유탄으로 분화';out.link=`L4 · ${Object.values(GUNS[c.weapon].branches).map(b=>b[0]).join(' / ')}`;out.cost=s.weapons.length<3?`새 총 L${1+(s.operation?.region||0)} · 공격 한 칸 사용`:s.refits>0&&s.stage==='field'?'기존 총 교체 · 무료 개장으로 L5까지 유지':'기존 총 교체 · 투자 일부 이전';
  if(c.salvageLevel){
   const plan=c.id===`coast-loot:${c.weapon}`?COAST_STRIKES[c.weapon]:null;
   const level=gunEquipLevel(s,c);
   out.title=plan?`${GUNS[c.weapon].short} L${level} · ${plan.name}`:`${GUNS[c.weapon].name} L${level}`;
   out.detail=plan?.hint||(c.weapon==='r'?'화염에 로켓 폭발 추가':'로켓에 연소를 더해 열압 재료 확보');
   out.link=plan?'수송차에서 성공 시 철도 노획 보급':'';
   out.cost=`빈칸에 L${level} 장착`;
   if(plan)out.impact=plan.impact;
   if(s.choice?.preempt){
    out.detail='포로 구출 시 정비 보급';
    out.link='특화 모듈 · 이후 보급 및 레벨업';
   }
  }
  if(s.choice?.opening&&s.operation?.region===0)Object.assign(out,openingGunRoute(s,c.weapon));
 }else if(c.module){
  const g=moduleGain(s,c.module,c.kind==='tune'?1:c.rank),m=MODULES[c.module];out.title=m.name;out.impact=m.detail(g.next);out.detail=m.desc;out.link=MODULE_LINKS[c.module];out.art=['coil','thermal'].includes(c.module)?'coil':c.module==='medic'?'medic':c.module==='shrapnel'?'ammo':null;
  if(c.kind==='module'&&!c.id?.startsWith('requisition:')&&!compatible(s,c.module)){
   return {...out,blocked:true,impact:'호환 무장 필요',detail:'현재 무장으로 장착할 수 없습니다.',link:'',cost:''};
  }
  if(c.module==='shrapnel'){out.impact='폭발 외곽에 파쇄탄 3발';out.detail='포탑·로켓·유탄·합체 연쇄탄 · 파편당 피해 20 · 재사용 0.65초';}
  out.cost=c.kind==='tune'?'조율권 1개 사용':g.current?`${g.current} → ${g.next}강화 · 같은 칸 유지${g.charge?` · 초과 충전 +${g.charge}`:''}`:`새 모듈 ${g.next}강화 · ${s.modules.length<4?'모듈 한 칸 사용':'기존 모듈 교체'}`;
  if(c.id===RESCUE_COIL){out.title='축전 코일 I';out.impact='첫 명중에 방전 · 주변 적에게 전기 피해';}
  const proof=s.operation?.trialProof&&s.trials.includes(c.module)&&RESEARCH_PROOFS[c.module];
  if(proof)out.link=`${proof.label} · 실증 +${RESEARCH_PROOF_CREDITS}C`;
  if(c.id?.startsWith('requisition:')&&!compatible(s,c.module))out.link=`장착 후 대기 · ${RESEARCH[c.module].fitting}`;
 }else if(c.id==='utility:health'||c.kind==='repair'||c.id==='resupply:medical'){
  const extra=c.kind==='repair'?15:c.kind==='utility'?6:0,heal=c.kind==='repair'?35:c.kind==='utility'?6:c.heal;out.art='medic';out.impact=extra?`최대 체력 +${extra}`:`체력 +${Math.min(heal,s.player.maxHp-s.player.hp)}`;out.detail=`${Math.ceil(s.player.hp)}/${s.player.maxHp} → ${Math.ceil(Math.min(s.player.maxHp+extra,s.player.hp+heal))}/${s.player.maxHp+extra}`;out.link=c.kind==='repair'?'최대 체력과 체력을 함께 정비':'';out.cost=c.kind==='repair'?'조율권 1개 사용':'';
  if(c.kind==='repair')out.consequence=assemblyConsequence(s,c);
 }else if(c.id==='utility:charge'||c.kind==='resupply'){
  const amount=c.charge??10,before=Math.floor(s.player.charge),after=Math.min(100,before+amount),hpBefore=s.player.hp,hpAfter=Math.min(s.player.maxHp,hpBefore+(c.heal||0)),healed=Math.ceil(hpAfter)-Math.ceil(hpBefore);
  out.art='ammo';out.impact=healed?`체력 +${healed}${after>before?` · 충전 +${after-before}`:''}`:after>before?`${chargeLabel(s)} 충전 +${after-before}`:`${chargeLabel(s)} 충전 최대`;out.detail=`${c.heal?`체력 ${Math.ceil(hpBefore)}/${s.player.maxHp} → ${Math.ceil(hpAfter)}/${s.player.maxHp} · `:''}충전 ${before} → ${after} / 100`;out.link='';out.cost='';
 }else if(c.kind==='calibrate'){
  const installed=s.weapons.find(weapon=>weapon.uid===c.uid);
  const change=installed&&railCalibration(s,installed);
  if(change){
   const branches=GUNS[change.gun].branches;
   out.title=capstoneName(installed);
   out.impact=`${branches[change.from][0]} → ${branches[change.to][0]}`;
   if(installed.fusion){
    out.detail=change.to==='incendiary'?'보병 둘이 모이면 자동 유폭 · 한 명이면 원 안을 이동하며 회피해 점화':'살아 있는 표적을 추적하고 한 폭발로 둘을 잡으면 도약합니다.';
    out.link=change.to==='incendiary'?'재장전 중 철도 포대도 회피 유폭으로 타격':'움직이는 적과 떨어진 두 무리에 유리';
   }
   else if(installed.id==='f'){
    const before=weaponStats(installed),after=weaponStats({...installed,branch:change.to});
    out.detail=`사거리 ${before.range} → ${after.range} · 분사각 ${num(before.cone)}° → ${num(after.cone)}°`;
    out.link=change.to==='focused'?'항구 재장전 중 · 중거리에서 멈춰 코어 직격':'달린 자리에 불길 · 항구에서 냉각 배관 점화';
   }else out.detail=branches[change.to][1];
   out.cost='완성·투자 유지 · 귀환까지 적용';
  }
 }else if(c.kind==='evolve'){
  if(w)out.title=capstoneName(w);
  out.impact=c.weapon==='s'?'11발 일제 사격 · 근거리 피해 ×1.4':c.weapon==='f'?w?.branch==='focused'?'멀리 닿는 고열 분사':'지나간 전선에 화염 장판':c.weapon==='h'?'동시 사격 · 탄환 첫 표적 관통':'탄두 3발 · 떨어진 무리 우선';
  out.link=c.weapon==='s'?'130 거리 안의 무리를 관통·점화':c.weapon==='f'?w?.branch==='focused'?'항구 재장전 중 · 중거리에서 멈춰 코어 직격':'달린 자리에 불길 · 추격병을 불길로 유도':'강화한 모듈과 발사 방식을 유지합니다.';if(c.weapon==='f')out.detail='진화 후 밀집 보병이 접근합니다.';out.cost='조율권 1개 사용';
  if(c.weapon==='r'){
   out.detail='진화 직후 갈라진 편대가 접근합니다.';
   out.link='엄폐를 돌아 여러 무리의 사선을 여세요.';
  }
  if(isCapturedTurret(w)){
   out.art='turret';
   out.impact='부채꼴 5발 → 7발 · 바깥 사선 확장';
   out.link=isSalvageCampaign(s)?'항구 관제소에서 양쪽 급탄 차단 전술 선택 가능':'중거리에서 두 무리를 부채꼴 안에 두세요.';
  }
  if(c.id===WORKSHOP_WIDE){
   out.title='현장 개장 · 광각 포탑';
   const hasReservation=s.choices.some(card=>card.id.startsWith('requisition:'));
   out.cost=`조율권 소비 없음 · ${hasReservation?'예약품과 ':''}차내 응급 보급 포기`;
  }
  out.consequence=assemblyConsequence(s,c);
 }else if(c.kind==='fusion'){
  const secondary=s.weapons.find(w=>w.id===c.secondary&&!w.fusion),branch=secondary?.branch,incendiary=branch==='incendiary',conductive=c.secondary==='r'&&branch==='homing';
  out.title=fusionTitle(c.primary,c.secondary,branch);
  out.art=c.primary;out.impact=incendiary?'보병 둘이 모이면 자동 유폭':conductive?'연쇄탄이 두 명을 잡으면 한 번 더 도약':'산탄 적중을 모아 폭발 탄두 발사';out.detail=incendiary?'보병 한 명이면 화약 원 안을 이동하며 회피해 점화':conductive?'첫 연쇄탄 장전 · 탄착원 밖에서 박격포에 도약':'명중한 무리에서 다음 적으로 탄두 비행';out.link='총 두 개를 합치고 무기 한 칸 회수';out.cost='조율권 1개 사용';
  out.consequence=assemblyConsequence(s,c);
  if(isCapturedTurret(secondary))out.link=`노획 포탑 분해 · ${incendiary?'화약 유폭':'연쇄탄'}으로 전환 · 무장 1칸 회수`;
 }else if(c.kind==='maneuver'){
  const m=MANEUVERS[c.key];out.art=c.key==='assault'?'ammo':'h';out.impact=m.impact;out.detail=m.detail;out.link='다음 전선에도 이어집니다.';out.cost='이번 작전에 하나 · 조율권 소비 없음';
 }else if(c.kind==='permit'){
  out.impact=`조율권 ${s.tuning} → ${s.tuning+1}`;out.detail='진화·합체·모듈 강화 또는 응급 정비에 사용합니다.';out.link='병기 개조에서 사용';out.cost='다음 전선까지 보관';
 }else if(c.kind==='coast-strike'){
  const plan=COAST_STRIKES[c.key];
  if(plan){out.art=c.key;out.impact=plan.impact;out.detail=plan.hint;out.link=plan.detail;out.cost=`지금 모듈 대신 선택 · 성공 시 철도에서 ${MODULES[COAST_APPROACHES[c.key].module].name} 보급 후보`;}
 }else if(c.kind==='control'){
  const tactic=FRONT_TACTICS[s.operation?.region]?.[c.key];
  out.art=c.infernoRank||c.relayInvestment==='f'||['heat','lens','wake'].includes(c.key)?'f':c.relayInvestment==='r'||c.key==='signal'||c.key==='ember'?'coil':'ammo';
  out.cost='';
  if(tactic){out.detail=c.hint||tactic.hint;out.link='포격 주기마다 1회';}
  if(c.key==='crossfire'){
   out.art='turret';out.link='발밑 포격과 후속 탄막은 계속 발사';
  }
  if(c.infernoRank){
   out.detail='이 보급을 고르면 이번 전선의 보스 전술을 포기합니다.';
   out.link=c.infernoRank===6?'L6 장착 후 조율권 1개로 인페르노 조립':'F L5 장착 · 인페르노까지 한 단계';
  }
  if(c.relayInvestment){
   out.detail='한 가지 장착 · 특수 전술 포기 · 조준 유인 1회 유지';
   out.link=c.relayInvestment==='f'?'인페르노 · F L6와 촉매 2':'격발망 · H·R 각 L4와 축전 코일 2';
  }
 }else if(c.kind==='front-support'){
  const kit=FRONT_SUPPORTS[c.key];
  const index=s.operation.region+1;
  const effect=index===2?PORT_SUPPORT[c.key]||kit:kit;
  out.art=kit.art;out.impact=effect.impact.replaceAll('전탄',chargeLabel(s));out.detail=effect.detail.replaceAll('전탄',chargeLabel(s));out.link=supportTactic(c.key,index);out.cost=`${REGIONS[index].name}에서만 장착`;
  if(index===1&&c.key==='breach'&&carriesCoastSalvage(s)){
   out.impact='직접 사격 부위 피해 +30%';out.detail='가까운 열차 포대를 우선 조준합니다.';
  }
  if(index===2&&c.key==='breach'){
   const turret=portTurretSide(regionBoss(2,s.seed));
   out.impact=`${portSideName(turret)} 포탑 · ${portSideName(-turret)} 보조포`;
   out.detail='보조포 표식에서 교전을 시작해 급탄을 끊거나, 해치로 포탑을 선점하세요.';
   out.link=`포탑 측면 피해 +${pct(1,effect.boost)}%`;
  }else if(index===2&&c.key==='recovery'){
   const side=portSideName(-portTurretSide(regionBoss(2,s.seed)));
   out.impact=`${side} 화물 유인점 · 지원 포격`;
   out.detail=`${side} 표식에서 교전하고 조준원이 고정되면 위쪽 화물을 회수하세요.`;
   out.link=`체력 +${effect.heal} · 안전 회수 ${chargeLabel(s)} +${effect.warningCharge}`;
  }else if(index===2&&c.key==='overrun'&&s.weapons.some(isFocusedInferno)){
   out.detail=`압축 인페르노 장착 중 · 코어에서 ${portCompressionRange} 떨어져 좌우 회피한 뒤 멈춰 분사하세요.`;
   out.link='장갑 해제 · 재장전 +0.9초';
  }else if(index===2&&c.key==='overrun'&&s.weapons.some(isTrailInferno)){
   out.detail='연료 살포 인페르노 · 회피로 코어를 연 뒤 냉각 배관 옆을 달려 불길을 남기세요.';
   out.link=`장갑 또는 차체 피해 ${effect.wakeDamage} · 재장전마다 한 번`;
  }else if(index===2&&c.key==='overrun'&&s.weapons.some(isConductiveFusion)){
   const side=portTurretSide(regionBoss(2,s.seed));
   out.detail=`회피로 코어를 열고 원하는 포대 쪽에서 코어를 맞히세요. ${portSideName(side)}은 포탑, ${portSideName(-side)}은 보조포입니다.`;
   out.link='포탑 탄막 소거 · 선택한 포대의 다음 사격 차단';
  }
  if(index===2&&c.key==='overrun')out.impact=`측면 돌입선 · 회피 직격 ${effect.damage}`;
 }else if(c.kind==='cargo'){
  out.impact=`정산 +${CARGO_CREDITS}C`;out.detail='통신 화물을 확보해 이번 작전 정산에 더합니다.';out.cost='이번 판의 무장과 체력 유지';
 }else if(c.kind==='advance'){
  const support=FRONT_SUPPORTS[s.operation?.nextSupport];
  const vanguard=canAdvanceWithVanguard(s);
  out.impact=support?`${support.name} 장착 후 전진`:vanguard?'선발 지원 받고 전진':'무장과 레벨을 이어 전진';
  out.detail=vanguard?`지원 마감까지 ${Math.ceil(HOLDOUT.grace-s.holdTime)}초 · 남겨둘 XP ${groundXp(s)}`:`남겨둘 바닥 XP ${groundXp(s)} · 미회수 보급`;
  out.link=s.raid?.state==='active'?'진행 중인 습격 철수 · 건 상자 소실':s.challenge?.state==='active'?'진행 중인 잔류 도전 종료':vanguard?'다음 보스 첫 포격 경고 +1초':supportTactic(s.operation?.nextSupport,s.operation.region+1)||'새 전선에 도착';
  if(s.operation.region===1&&Object.hasOwn(HARBOR_PART_ACTION,s.operation.nextSupport))out.link=harborPartAction(s,s.operation.nextSupport);
  if(s.operation.region===0&&s.operation.coastStrikeUsed)out.detail+=' · 수송차 노획 보급 이월';
  if(s.operation.region===0&&s.operation.order==='wire'&&s.operation.orderRevision&&s.operation.orderDone)out.detail+=' · 교신 암호로 철도 조준 유인';
  if(s.operation?.region===0&&s.operation.order&&!s.operation.orderDone)out.link=s.raid?.state==='active'?'습격 철수 · 상자 소실 · 지령 보너스 없음':'해안 지령 미완료 · 전진 시 추가 보상 없음';
 const aid=(vanguard||c.support==='vanguard')?vanguardAid(s.player):null;
  const changes=aid?[Math.ceil(aid.hp)>Math.ceil(s.player.hp)?`체력 ${Math.ceil(s.player.hp)} → ${Math.ceil(aid.hp)}`:'',Math.floor(aid.charge)>Math.floor(s.player.charge)?`충전 ${Math.floor(s.player.charge)} → ${Math.floor(aid.charge)}`:''].filter(Boolean):[];
  out.cost=changes.length?changes.join(' · '):'현재 무장·모듈·체력·XP 유지';
 }
 else if(c.kind==='stay'){
  if(c.id==='carry:turret'){
   out.impact='현재 무장 유지';
   out.detail=s.choice?.gatePrep?'전진하면 포탑을 화물로 가져갑니다.':'전진 게이트에서 다시 장착할 수 있습니다.';
   return out;
  }
  const active=gateActiveContract(s);
  if(active){out.title=active.title;out.impact=active.progress;out.detail=active.progress;out.link='';return out;}
  if(s.operation?.coastSalvage&&(!isSalvageCampaign(s)||c.title!=='전장 복귀 · XP 회수')){out.impact=c.desc;out.detail=c.desc;out.link=canAdvanceFront(s)?'전진 게이트는 열려 있습니다.':'귀환 게이트는 열려 있습니다.';return out;}
  out.title='전장 복귀 · XP 회수';
  out.impact='바닥 XP 회수';
  out.detail=`남은 바닥 XP ${groundXp(s)}`;
  out.link='게이트는 계속 열려 있습니다.';out.cost='';
 }
 else if(c.kind==='coast-boss'){
  const breakTurret=c.id==='coast:break',rail=carriesCoastSalvage(s);
  out.impact=breakTurret?'재장전 탄막 5발 → 3발':'5발 탄막 유지 · 차체 조준';
  out.detail=breakTurret?(rail?'철갑 급탄 / 후송 정비 선택':'격파 뒤 바로 귀환 가능')
   :'격파 후 증원 속에서 5초간 분리';
  out.link=breakTurret?'':rail?'현장 장착 · 생존 반출 +40C와 시작 무장 해금':'+40C · 귀환 시 시작 무장 개방';
 }
 else if(c.kind==='coast-mount'){out.detail=c.detail;out.link='철도 정비대에서 양쪽 대열을 함께 공격';out.cost='이번 판 무장 변경';}
 else if(c.kind==='back'){out.impact='장비를 유지하고 전투 계속';out.detail='';out.cost='조율권 소비 없음';}
 else if(c.kind==='extract'){out.impact='이번 작전을 정산';out.detail=c.desc||'';out.link=s.raid?.state==='active'?'진행 중인 습격 철수 · 건 상자 소실':signalCargo(s)?'잔해의 미회수 화물을 두고 귀환':s.challenge?.state==='active'?'진행 중인 잔류 도전 종료':'크레딧·연구·기록 유지';out.cost='다음 판은 해안 · LV.1에서 시작';}
 if(isGrowthDraft(s)){
  out.pointCost=growthCost(c);
  out.cost=`강화 ${out.pointCost}개 사용 · ${out.cost}`;
  if(out.pointCost>growthBudget(s)){
   out.blocked=true;out.blockedReason=`강화 ${out.pointCost}개 필요 · 현재 ${growthBudget(s)}개`;
   out.previewAvailable=c.growthLevel===4;
  }
 }
 return out;
}
export const isQuickMod=s=>s.choice.type==='level'&&s.level<4&&s.weapons.length<=2&&!s.modules.length;
