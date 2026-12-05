import {pathToFileURL} from 'node:url';
// Seeded strategy comparison. Human limits are uncalibrated hypotheses, not people or fun scores.
import {writeFile} from 'node:fs/promises';
import {freshSortie,emptyProfile,settleProfile,buyResearch} from '../src/reboot/profile.js';
import {step,choose,action,assemblyOptions,interaction,canCallGateChallenge,armoredRaidPart,armoredRaidParts,snapshot} from '../src/reboot/model.js';
import {canUseSkill} from '../src/reboot/operator.js';
import {raidAhead} from '../src/reboot/raid.js';
import {exitGate,DEFENSE_ZONE,RESEARCH} from '../src/reboot/campaign.js';
import {coastChargeLane,coastChargeExits} from '../src/reboot/coast-charge.js';
import {combatFraming} from '../src/reboot/framing.js';
import {distance,moduleRank,blastContactRadius,buildPaths} from '../src/reboot/content.js';
import {growthBudget,growthCost} from '../src/reboot/growth.js';
import {movement,priority,free} from './reboot-pilot.mjs';
import {raidCargoDetails} from '../src/reboot/raid-cargo.js';
const DT=1/60,MAX=360,SCREEN={w:390,h:844};
const CONFIG={precise:{observe:DT,reaction:0,act:DT,position:0,lapse:0,angle:0,reorient:0,jitter:0},'human-limited':{observe:.25,reaction:.2,act:.3,position:8,lapse:.12,angle:.07,reorient:.35,jitter:.05}};
const round=(n,p=100)=>Math.round(n*p)/p;
export function visible(s,cfg){
 const frame=combatFraming(s,SCREEN.w,SCREEN.h),boss=s.boss.active;
 const w=boss?frame.spawnView.w:Math.min(frame.baselineWidth,SCREEN.w/SCREEN.h*940),h=w*SCREEN.h/SCREEN.w;
 const center={x:s.player.x+(s.boss.x-s.player.x)*.35*Number(boss),y:s.player.y+(s.boss.y-s.player.y)*.35*Number(boss)};
 const shown=e=>Math.abs(e.x-center.x)<w/2+40&&Math.abs(e.y-center.y)<h/2+70;
 const p={...s.player};if(cfg.position){p.x=Math.round(p.x/cfg.position)*cfg.position;p.y=Math.round(p.y/cfg.position)*cfg.position;}
 // Static layout and mission markers are on the map. Dynamic actors/rewards require screen visibility.
 return structuredClone({...s,player:p,enemies:s.enemies.filter(shown),gems:s.gems.filter(shown),hazards:s.hazards.filter(h=>h.lane||shown(h)),enemyShots:s.enemyShots.filter(shown),rng:undefined,director:undefined,spawnClock:undefined,effects:[],events:[],shots:[]});
}
export function fieldTarget(s,route,done){
 if(route==='rush'||route==='orbit'||route==='survive')return null;
 const left=s.sites.filter(n=>n.state!=='done');
 if(route==='one')return done.size?null:s.operation.region===0?left.find(n=>n.opening):left.find(n=>n.kind==='control')||left[0];
 return left.find(n=>n.opening)||left.find(n=>n.coastApproach===s.operation.startingGun)
  ||(route==='armory-last'&&left.find(n=>n.kind!=='armory'))||left[0];
}
function danger(s,goal,careful){
 const p=s.player;if(!careful)return goal;
 const active=s.hazards.filter(h=>!h.hit),inside=g=>active.some(h=>h.lane?Math.abs(h.x-g.x)<h.w/2+24:distance(h,g)<blastContactRadius(h)+25);
 const lane=coastChargeLane(s),escape=coastChargeExits(s,lane);
 if(escape.length){const q=escape.find(q=>free(s,p.x+q.dx*q.reach,p.y+q.dy*q.reach));if(q)return {x:p.x+q.dx*q.reach,y:p.y+q.dy*q.reach};}
 const round=s.enemyShots.find(q=>distance(p,q)<75&&(p.x-q.x)*q.vx+(p.y-q.y)*q.vy>0);
 if(!inside(p)&&!round)return goal;
 const safe=Array.from({length:16},(_,i)=>({x:p.x+Math.cos(i*Math.PI/8)*105,y:p.y+Math.sin(i*Math.PI/8)*105})).filter(g=>free(s,g.x,g.y)&&!inside(g));
 return safe.sort((a,b)=>distance(a,goal)-distance(b,goal))[0]||goal;
}
export function intent(s,route,done,ctx,careful){
 const p=s.player,b=s.boss;let goal={x:800,y:350},target;
 if(s.stage==='holdout'){
  const ch=s.challenge;
  if(ch?.state==='active'){
   if(ch.secured){const e=s.enemies.filter(e=>!e.dead&&e.cohort==='holdout').sort((a,b)=>distance(a,p)-distance(b,p))[0];goal=e||exitGate(s);}
   else if(ch.type==='defend')goal=DEFENSE_ZONE;
   else goal=s.enemies.filter(e=>!e.dead&&e.cohort==='challenge').sort((a,b)=>distance(a,p)-distance(b,p))[0]||exitGate(s);
  }else if(route==='survive'||route==='stall'&&s.operation.region===2&&s.t<300)goal={x:800+Math.cos(s.t*.65)*200,y:800+Math.sin(s.t*.65)*190};
  else goal=exitGate(s);
 }else if(s.stage==='boss'&&route!=='survive'){
  if(b.mode==='recover'&&s.operation.region===0){const a=b.body+Math.PI;goal={x:b.x+Math.cos(a)*170,y:b.y+Math.sin(a)*170};}
  else if(s.operation.region===1){const lanes=s.hazards.filter(h=>h.lane&&!h.hit);goal=[300,500,650,800,950,1100,1300].filter(x=>!lanes.some(h=>Math.abs(x-h.x)<h.w/2+25)).map(x=>({x,y:Math.min(p.y,b.y+210)})).filter(g=>free(s,g.x,g.y)).sort((a,b)=>distance(a,p)-distance(b,p))[0]||goal;}
  else if(s.operation.region===2&&b.mode==='recover'){const side=p.x<b.x?-1:1;goal={x:b.x+side*145,y:b.y+145};}
  else {const a=Math.atan2(p.y-b.y,p.x-b.x)+.3;goal={x:b.x+Math.cos(a)*210,y:b.y+Math.sin(a)*210};}
 }else if(route==='orbit'||route==='survive')goal={x:800+Math.cos(s.t*.65)*200,y:800+Math.sin(s.t*.65)*190};
 else{target=fieldTarget(s,route,done);if(target){goal=target;if(target.state==='active'){const a=s.t*.8;goal={x:target.x+Math.cos(a)*90,y:target.y+Math.sin(a)*90};}}}
 if(s.raid?.state==='active'){
  // Courier marker, remaining route and HP are shown by the existing map/HUD.
  const q=s.raid.target,next=raidAhead(s.raid)[1]||s.raid.route.at(-1),a=Math.atan2(next.y-q.y,next.x-q.x);
  goal=s.raid.contract==='armored'?[-1,1].map(side=>({x:q.x-Math.sin(a)*105*side,y:q.y+Math.cos(a)*105*side})).filter(g=>free(s,g.x,g.y)).sort((a,b)=>distance(a,p)-distance(b,p))[0]||q:q;target=null;
 }
 if(s.stage==='field'&&s.raid?.state!=='active'){const xp=s.gems.filter(g=>distance(g,p)<140).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(xp&&!(target?.kind==='relay'&&target.state==='active'))goal=xp;}
 goal=danger(s,goal,careful);goal={x:Math.max(70,Math.min(1530,goal.x)),y:Math.max(70,Math.min(1130,goal.y))};
 return {goal,target,move:movement(s,goal,ctx,s.stage!=='boss')};
}
export function run(seed,gun,route,profile,{raid='keep',capture=false,stopAtArmory=false,observe=null}={}){
 const cfg=CONFIG[profile],{run:s,next}=freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true,gun),ctx={},policy=gun==='f'?'fire':'fusion';
 let wall=0,nextObserve=0,nextAction=0,lastUpgrade=-3,region=0,lastStage='field',input={x:0,y:0},seen,seenWall=0,lastDecision=null,menuSince=null,noise=seed>>>0,firstBuild=null,firstCapstone=null;
 const timing={decisions:0,minDecisionGap:null,minObservationAge:null,maxObservationAge:0};
 const rand=()=>{noise=(Math.imul(noise,1664525)+1013904223)>>>0;return noise/4294967296;};
 let firstArmory=null,raidStart=null,raidEnd=null,courierDamage=0,cargoPlan=null,cargoBranch=null,cargoEquipped=null,cargoCompleted=null;
 const selectedCargo=raid.split(':')[1],committed=()=>selectedCargo&&cargoPlan&&(s.raid?.state==='success'||cargoEquipped),wantedPath=()=>committed()?cargoPlan.path:gun==='f'?'evolve:f':'fusion:h:r';
 const cardPriority=c=>{
  if(committed()){
   if(c.kind==='module'&&c.module===cargoPlan.module&&moduleRank(s,c.module)<cargoPlan.rank)return 500;
   if(c.kind==='rank'&&cargoPlan.path.split(':').slice(1).includes(c.weapon))return 400;
  }
  return priority(s,c,policy);
 };
 const pending=[],done=new Set(),history=[],samples=[],spawnIds=new Set(),shots=new WeakSet(),usage={spawns:{},enemyRounds:0,fieldSeconds:0,bossSeconds:0,holdoutSeconds:0,scoreEvents:{},actions:{},acceptedActions:{},damage:[]};
 let previousHp=s.player.hp,previousScore=0,previousKills=0,nextSample=0,menus=0,stalled=null,frontStart=0,bossStart=null;
 const act=id=>{usage.actions[id]=(usage.actions[id]||0)+1;const ok=action(s,id);if(ok)usage.acceptedActions[id]=(usage.acceptedActions[id]||0)+1;return ok;};
 for(let tick=0;tick<MAX*120&&s.t<MAX&&s.phase!=='result';tick++,wall+=DT){
  if(s.phase==='choice'){
   menuSince??=wall;input={x:0,y:0};
   if(wall-menuSince<(profile==='human-limited'?.45:0))continue;
   if(s.choice.type==='armory'&&s.operation.region===0&&!s.raidUsed&&!firstArmory){
    const candidates=armoredRaidParts(s);
    firstArmory={t:round(s.t),hp:round(s.player.hp),level:s.level,tuning:s.tuning,weapons:structuredClone(s.weapons),modules:structuredClone(s.modules),cards:structuredClone(s.choices),automaticPart:armoredRaidPart(s),alternativePlans:candidates,...(capture?{snapshot:snapshot(s)}:{})};
    if(stopAtArmory)return {seed,gun,route,profile,scope:'capture only; no run outcome',firstArmory};
    if(raid!=='keep'){
     cargoPlan=selectedCargo?candidates.find(p=>p.module===selectedCargo):armoredRaidPart(s);
     cargoBranch=cargoPlan&&raidCargoDetails(s,cargoPlan).requiredBranch;
     if(!act('raid:'+raid)){stalled={t:s.t,action:'raid:'+raid};break;}
     raidStart={t:round(s.t),hp:s.player.hp,part:s.raid.part,quality:s.raid.quality};ctx.path=null;menuSince=null;seen=null;pending.length=0;nextObserve=wall;nextAction=wall+cfg.act;continue;
    }
   }
   const replaceable=s.weapons.map((w,i)=>({w,i})).filter(({w})=>!w.evolved&&!w.fusion)
    .sort((a,b)=>Number(a.w.id===gun)-Number(b.w.id===gun)||a.w.level-b.w.level)[0]?.i;
   const list=s.choices.filter(c=>(s.choice.type!=='level'||growthCost(c)<=growthBudget(s))
    &&!(c.kind==='gun'&&s.weapons.length>=3&&replaceable===undefined));let card;
   if(s.choice.type==='coast-boss')card=list.find(c=>c.id==='coast:break');
   else if(s.choice.type==='clear'&&route==='stay'&&s.operation.region===0&&!s.operation.challengeTier&&canCallGateChallenge(s)){act('gate-challenge');menuSince=null;continue;}
   else if(s.choice.type==='assembly')card=list.find(c=>c.id===wantedPath())||list.find(c=>c.kind==='back');
   card||=list.sort((a,b)=>cardPriority(b)-cardPriority(a))[0];
   if(!card){act('defer-upgrade');continue;}
   const args={branch:card.weapon==='s'?'flechette':card.weapon==='f'?'trail':card.weapon==='r'?'homing':'ricochet',doctrine:'reserve'};
   if(committed()&&cargoBranch&&cargoBranch.weapon===card.weapon)args.branch=cargoBranch.id;
   if(card.kind==='gun'&&s.weapons.length>=3)args.slot=replaceable;if(card.kind==='module'&&s.modules.length>=4&&!moduleRank(s,card.module))args.slot=0;
   if(!choose(s,card.id,args)){stalled={t:s.t,choice:s.choice.type,card:card.id};break;}
   menus++;menuSince=null;seen=null;pending.length=0;nextObserve=wall;nextAction=wall+cfg.act;continue;
  }
  if(s.operation.region!==region){history.push({region,seconds:round(s.t-frontStart),exit:round(s.t),hp:round(s.player.hp),level:s.level,score:s.stats.score,sites:[...done],bossStart});region=s.operation.region;frontStart=s.t;bossStart=null;done.clear();ctx.path=null;seen=null;pending.length=0;}
  for(const n of s.sites)if(n.state==='done')done.add(n.id);
  if(s.stage==='boss'&&!bossStart)bossStart={t:round(s.t),hp:round(s.player.hp),level:s.level,sites:[...done]};
  if(!firstBuild&&s.stats.completedBuild)firstBuild=round(s.t);
  if(!firstCapstone&&s.weapons.some(w=>w.evolved||w.fusion))firstCapstone=round(s.t);
  if(cargoPlan&&s.raid?.state==='success'&&moduleRank(s,cargoPlan.module)>=cargoPlan.rank&&!cargoEquipped)cargoEquipped={t:round(s.t),module:cargoPlan.module,rank:moduleRank(s,cargoPlan.module)};
  if(cargoEquipped&&!cargoCompleted){const path=buildPaths(s).find(p=>p.id===cargoPlan.path),pair=cargoPlan.path.split(':').slice(1);if(path?.complete||cargoPlan.path.startsWith('fusion:')&&s.weapons.some(w=>w.fusion&&[w.id,w.fusion.secondary].every(id=>pair.includes(id))))cargoCompleted={t:round(s.t),kills:s.stats.kills,hp:s.player.hp,weapons:structuredClone(s.weapons)};}
  if(cargoCompleted&&!cargoCompleted.after15&&s.t-cargoCompleted.t>=15)cargoCompleted.after15={t:round(s.t),kills:s.stats.kills-cargoCompleted.kills,hp:s.player.hp};
  if(lastStage!==s.stage){lastStage=s.stage;nextAction=wall+cfg.reorient;seen=null;pending.length=0;input={x:0,y:0};}
  if(wall>=nextObserve){pending.push({at:wall+cfg.reaction,sampled:wall,state:visible(s,cfg)});nextObserve=wall+cfg.observe;}
  while(pending.length&&pending[0].at<=wall){const observation=pending.shift();seen=observation.state;seenWall=observation.sampled;}
  if(seen&&wall>=nextAction){
   if(lastDecision!==null)timing.minDecisionGap=Math.min(timing.minDecisionGap??Infinity,wall-lastDecision);
   const age=wall-seenWall;timing.minObservationAge=Math.min(timing.minObservationAge??Infinity,age);timing.maxObservationAge=Math.max(timing.maxObservationAge,age);timing.decisions++;lastDecision=wall;
   nextAction=wall+cfg.act+(rand()-.5)*cfg.jitter*2;const v=seen,p=v.player,b=v.boss,careful=rand()>=cfg.lapse;
   const plan=intent(v,route,new Set(v.sites.filter(n=>n.state==='done').map(n=>n.id)),ctx,careful),item=interaction(v),wanted=assemblyOptions(v).find(c=>c.id===wantedPath());
   let command=null;
   if(wanted)command='gear';else if(v.pendingLevels>=2&&v.t-lastUpgrade>=3){command='upgrade';lastUpgrade=v.t;}
   else if(item?.id==='extract'&&route!=='survive'&&!(v.stage==='holdout'&&v.challenge?.state==='active')&&!(route==='stall'&&region===2&&v.t<300))command='interact';
   else if(item?.id==='field-kit'||item?.id==='site-engage'&&item.site.id===plan.target?.id||item?.id==='boss'&&!plan.target&&route!=='orbit'&&route!=='survive')command='interact';
   else if(careful&&p.dashCd<=0&&(distance(p,b)<b.r+35&&b.active||v.hazards.some(h=>!h.hit&&h.timer<.4&&(h.lane?Math.abs(h.x-p.x)<h.w/2+20:distance(h,p)<blastContactRadius(h)+24))||v.enemies.filter(e=>!e.dead&&distance(e,p)<50).length>=3))command='dash';
   else if(canUseSkill(v)&&(v.stage==='boss'||v.enemies.filter(e=>!e.dead&&distance(e,p)<200).length>=5))command='skill';
   if(command)act(command);
   let a=Math.atan2(plan.move.y,plan.move.x);if(profile==='human-limited')a=Math.round(a/(Math.PI/4))*Math.PI/4+(rand()-.5)*cfg.angle*2;
   input={x:Math.cos(a),y:Math.sin(a)};
   if(s.phase==='choice')continue;
  }
  const raidHp=s.raid?.target.hp;
  const stage=s.stage;usage[stage==='field'?'fieldSeconds':stage==='boss'?'bossSeconds':'holdoutSeconds']+=DT;
  step(s,DT,input,combatFraming(s,SCREEN.w,SCREEN.h).spawnView);
  if(observe)observe(s,{dt:DT,input});
  if(raidHp>0&&s.raid) courierDamage+=Math.max(0,raidHp-s.raid.target.hp);
  if(raidStart&&!raidEnd&&s.raid?.state!=='active')raidEnd={t:round(s.t),hp:s.player.hp,state:s.raid?.state,courierHp:s.raid?.target.hp};
  for(const e of s.enemies)if(!spawnIds.has(e.id)){spawnIds.add(e.id);const key=e.siteId?'garrison':e.cohort||'ambient';usage.spawns[key]=(usage.spawns[key]||0)+1;}
  for(const q of s.enemyShots)if(!shots.has(q)){shots.add(q);usage.enemyRounds++;}
  if(s.player.hp<previousHp)usage.damage.push({t:round(s.t),loss:round(previousHp-s.player.hp),x:round(s.player.x),y:round(s.player.y),stage,command:{...input}});previousHp=s.player.hp;
  if(s.stats.score>previousScore){const reason=s.boss.dead&&stage==='boss'?'boss':s.stats.kills>previousKills?'kills':'other';usage.scoreEvents[reason]=(usage.scoreEvents[reason]||0)+s.stats.score-previousScore;}previousScore=s.stats.score;previousKills=s.stats.kills;
  if(s.t>=nextSample){samples.push({t:round(s.t),region,stage:s.stage,hp:round(s.player.hp),level:s.level,kills:s.stats.kills,score:s.stats.score,enemies:s.enemies.filter(e=>!e.dead).length,pending:s.pendingLevels});nextSample+=15;}
 }
 history.push({region,seconds:round(s.t-frontStart),exit:round(s.t),hp:round(s.player.hp),level:s.level,score:s.stats.score,sites:[...done],bossStart});
 const paid=s.phase==='result'?settleProfile(next,s):null;
 const research=paid?Object.keys(RESEARCH).filter(id=>paid.milestones[id]):[],bought=paid&&buyResearch(paid,committed()&&cargoPlan.path.startsWith('fusion:')?'shrapnel':gun==='f'?'thermal':'shrapnel');
 const nextSortie=bought&&freshSortie(bought,seed+1,null,'fio',null,null,null,'standard',true,null,true,true,gun).run;
 return {seed,gun,route,profile,raidMode:raid,firstArmory,raidStart,raidEnd,courierDamage,cargoPlan,cargoEquipped,cargoCompleted,unlockedResearch:research,nextTrial:nextSortie?{trials:nextSortie.trials,exploration:!!nextSortie.operation.exploration,credits:bought.credits,modules:nextSortie.modules}:null,limits:cfg,timing,visibility:'static map and mission markers, tracked courier marker/remaining route/HP from raid map/HUD; own HUD/inventory/menu; viewport-filtered dynamic actors, rewards, rounds and hazard geometry; no director/spawn clocks/RNG/lookahead',calibration:'uncalibrated hypotheses; no human difficulty or fun verdict',won:!!s.result?.won,end:s.phase,stage:s.stage,cleared:s.operation.cleared,t:round(s.t),wall:round(wall),hp:round(s.player.hp),damage:s.stats.damageTaken,level:s.level,kills:s.stats.kills,score:s.stats.score,credits:paid?.credits||0,firstBuild,firstCapstone,goalBuild:s.weapons.some(w=>gun==='f'?w.id==='f'&&w.evolved:!!w.fusion),weapons:s.weapons.map(w=>({id:w.id,level:w.level,branch:w.branch,evolved:w.evolved,fusion:w.fusion})),modules:s.modules,choices:s.stats.choices,menus,history,samples,usage,stalled};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const rows=[];for(const profile of(process.env.RIFT_PROFILES||'precise,human-limited').split(','))for(const seed of(process.env.RIFT_SEEDS||'27,71,109').split(',').map(Number))for(const gun of(process.env.RIFT_GUNS||'f,r').split(','))for(const route of(process.env.RIFT_ROUTES||'rush,one,all,orbit,stay,stall').split(',')){
 const row=run(seed,gun,route,profile);rows.push(row);console.log(JSON.stringify({profile,seed,gun,route,won:row.won,t:row.t,hp:row.hp,level:row.level,score:row.score,stalled:row.stalled}));
}await writeFile(process.argv[2]||'/tmp/rift-sortie-probe.json',JSON.stringify({screen:SCREEN,dt:DT,maxGameSeconds:MAX,profiles:CONFIG,rows},null,2));

}
