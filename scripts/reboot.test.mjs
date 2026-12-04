import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BOSS_ENTRY,beachRoute,regionLayout,exitGate,holdoutTier,holdoutTiming,holdoutParts,holdoutContract,portBatteryPositions,portBatteries,HOLDOUT,RAIL_BARRAGE,DEFENSE_ZONE,CARGO_CREDITS,SORTIE_ORDERS,orderRecordScope,orderBonus,orderTarget,coastFork,coastLead,coastPreemptSite,coastResponseCue,coastStagingPoint,coastApproach,coastEncounterCue,operationCredits,regionBoss,mapSeed,frontEntry,activeEntry,entryWaypoint,railCrewLeft,portGantry,portGantryBypass,portTurretShutter,portWakePoint,portBarrageMark,portEscapeLanes,portAidPreview,portAidBaitRisk,portAidCue,portAidCounterRound,portPartStaging,portCoreDisrupted,signalCourier,signalCargo,signalRoute,signalPosition,SIGNAL_SECONDS,railBarragePreview,railLaneBounds,railEscapeSlot,railBossGuide,portTacticKeys} from '../src/reboot/campaign.js';
import {RULES,FIELD,MODULES,INFERNO_WAKE,CONDUIT_MORTAR,COAST_FAN,coastFanAngle,makeWeapon,weaponStats,buildPaths,capstoneName,distance,moduleRank} from '../src/reboot/content.js';
import {createRun,createOperation,step,choose,action,reroll,banish,banishOptions,skip,pause,resume,finish,snapshot,restore,takeEvents,activeManeuver,assemblyOptions,gatePreparation,railWorkshopPlan,interaction,pickupReach,partPosition,portTurretInSight,portArmorLine,coastRocketVolley,coastRocketCounter,coastSignalPlan,coastFlameLine,focusPlan,conduitMortarCue,railFanCutCue,armoredRaidPart} from '../src/reboot/model.js';
import {STORAGE_KEY,buyResearch,emptyProfile,beginProfile,checkpointProfile,settleProfile,createStore,parseProfile,canLaunchOrder,freshSortie} from '../src/reboot/profile.js';
import {pilot} from './reboot-pilot.mjs';
import {coastConvoy,convoyRoute,COAST_CONVOY} from '../src/reboot/coast-convoy.js';
import {choiceDetails,growthForecast,branchBuildPreview,gateContractDetails} from '../src/reboot/choice-details.js';
import {raidRoute,raidOnNose,raidAhead} from '../src/reboot/raid.js';
import {COAST_CHARGE,coastChargeLane,coastChargeExits,planCoastCharge,coastRearCue,atCoastRear} from '../src/reboot/coast-charge.js';
import {selectRiftAudioEvents} from '../src/reboot/sound.js';
import {coastRoleTarget,coastRoleRank,coastFanPosition,COAST_TURRET_RECOVERED} from '../src/reboot/coast-salvage.js';
import {coastOpeningBrief,coastOpeningGuide} from '../src/reboot/field-scene.js';
import {COAST_RAID_PATROL_DELAY,COAST_SHIELD_BRACE,bracingCoastEscort,shieldFaces,coastService} from '../src/reboot/campaign.js';
import {createCoastSortie,railInfernoPlan,railAmmoInvestment,railRelayInvestment,coastPartOpportunity,harborFanCue} from '../src/reboot/model.js';
const dt=1/60;
function quiet(){const s=createRun(17);s.sites.forEach(n=>n.state='done');s.blocks=[];s.enemies=[];s.shots=[];s.enemyShots=[];s.spawnClock=999;s.boss.spawnClock=999;s.player.x=800;s.player.y=800;s.weapons[0].cd=999;return s;}
function tick(s,seconds,input={x:0,y:0}){for(let i=0;i<Math.round(seconds/dt);i++)step(s,dt,input);}
function supply(s,id='supply-a'){const n=s.sites.find(n=>n.id===id);n.state='ready';s.player.x=n.x;s.player.y=n.y;step(s,dt);assert.equal(s.phase,'choice');return s.choices;}
function enemy(id,x,y,type='rifle',hp=100){const d=RULES.enemies[type];return{id,type,x,y,r:17,hp,maxHp:hp,speed:0,timer:999,aim:0,hurt:0,walk:0,spawnAge:1,dead:false,death:0,burn:0};}
function bullet(s,e,damage=100){return{x:e.x,y:e.y,vx:0,vy:0,life:1,damage,r:3,rocket:false,radius:0,source:'native',owner:s.weapons[0].uid,target:e.id,homing:false,incendiary:false,bounces:0,hitIds:[]};}
function memory(){const values=new Map();let fail=false;return{values,getItem:k=>values.get(k)||null,setItem(k,v){if(fail)throw Error('quota');values.set(k,v);},setFail:v=>{fail=v;}};}

test('new research keeps ordinary full sorties in the same open coast with optional missions',()=>{
 for(const [id,gun] of [['medic','h'],['shrapnel','r'],['thermal','f']])for(const seed of [27,71,109]){
  const p=emptyProfile();p.credits=500;p.milestones[id]=true;const bought=buyResearch(p,id);
  const {run:s}=freshSortie(bought,seed,null,'fio',null,null,null,'standard',true,null,true,true,gun);
  assert.equal(s.operation.trialProof,true);assert.ok(s.operation.exploration);assert.equal(s.operation.exploration.caches.length,2);assert.deepEqual(s.trials,[id]);assert.equal(s.modules.length,0);
  const control=freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true,gun).run;
  assert.deepEqual(s.operation.exploration,control.operation.exploration);assert.equal(s.operation.trackedSite,control.operation.trackedSite);
  assert.deepEqual(s.sites,control.sites);assert.equal(coastConvoy(s).moving,true);assert.equal(restore(snapshot(s)).balanceRevision,RULES.balanceRevision);
  const opening=s.sites.find(n=>n.opening);Object.assign(s.player,{x:opening.x+80,y:opening.y});step(s,dt);
  assert.equal(opening.state,'waiting');assert.equal(interaction(s)?.id,'site-engage');
 }
});

test('open research offers require compatible gear and the accepted trial earns proof before it clears',()=>{
 const p=emptyProfile();p.credits=500;p.milestones.shrapnel=true;const {run:s,next}=freshSortie(buyResearch(p,'shrapnel'),27,null,'fio',null,null,null,'standard',true,null,true,true,'r');
 const armory=s.sites.find(n=>n.kind==='armory');Object.assign(s.player,{x:armory.x+70,y:armory.y});
 assert.match(interaction(s)?.detail||'',/현 장비 호환 · 분열 수류탄/);
 armory.state='ready';Object.assign(s.player,{x:armory.x,y:armory.y});step(s,dt);
 assert.ok(s.choices.some(c=>c.id==='module:shrapnel'&&c.trial));assert.ok(choose(s,'module:shrapnel'));
 assert.deepEqual(checkpointProfile(next,s).trials,['shrapnel']);assert.deepEqual(s.trials,[]);
 s.blocks=[];s.enemies=Array.from({length:12},(_,i)=>enemy('proof-'+i,s.player.x+(i%4)*12,s.player.y-100-Math.floor(i/4)*12,'rifle',10000));s.spawnClock=999;s.weapons[0].cd=0;
 tick(s,3);assert.ok(s.stats.shrapnelHits>=8);finish(s,false,'retreat');const paid=settleProfile(next,s);assert.deepEqual(paid.trials,[]);assert.deepEqual(paid.research,['shrapnel']);assert.deepEqual(paid.recent[0].researchProven,['shrapnel']);assert.equal(paid.recent[0].creditBreakdown.trial,120);
 assert.deepEqual(settleProfile(paid,s),paid);
 const fresh=freshSortie(paid,71,null,'fio',null,null,null,'standard',true,null,true,true,'r').run;assert.ok(fresh.operation.exploration);assert.deepEqual(fresh.trials,[]);assert.deepEqual(fresh.modules,[]);
 const t=freshSortie({...emptyProfile(),research:['thermal'],trials:['thermal']},27,null,'fio',null,null,null,'standard',true,null,true,true,'f').run;
 const crate=t.sites.find(n=>n.kind==='armory');Object.assign(t.player,{x:crate.x+70,y:crate.y});assert.doesNotMatch(interaction(t)?.detail||'',/흡열 코일/);
 t.modules.push({id:'coil',rank:1});assert.match(interaction(t)?.detail||'',/현 장비 호환 · 흡열 코일/);
 const fitting=restore(snapshot(t));t.modules=[];assert.doesNotMatch(interaction(t)?.detail||'',/흡열 코일/);crate.state='ready';Object.assign(t.player,{x:crate.x,y:crate.y});step(t,dt);assert.ok(!t.choices.some(c=>c.id==='module:thermal'));
 const compatibleCrate=fitting.sites.find(n=>n.kind==='armory');compatibleCrate.state='ready';Object.assign(fitting.player,{x:compatibleCrate.x,y:compatibleCrate.y});step(fitting,dt);assert.ok(fitting.choices.some(c=>c.id==='module:thermal'&&c.trial));
});

test('a real b93 pending research checkpoint resumes with its old coast and trial proof rules',async()=>{
 const raw=await readFile(new URL('./fixtures/reboot-b93-research.json',import.meta.url),'utf8');const p=parseProfile(raw),s=p.active.run;
 assert.equal(s.balanceRevision,'b93-moving-coast-supply');assert.equal(s.operation.exploration,undefined);assert.deepEqual(s.trials,['shrapnel']);assert.equal(s.operation.trialProof,true);assert.equal(s.weapons[0].id,'r');
 assert.deepEqual(restore(snapshot(s)),s);
});

test('coast rear opportunity opens only during recovery and follows the actual rear firing condition',()=>{
 const s=quiet(),b=s.boss;Object.assign(b,{active:true,dead:false,mode:'recover',x:800,y:600,body:0});s.player.x=650;s.player.y=600;
 const before=JSON.stringify(s),rear=coastRearCue(s);assert.equal(rear.inRear,true);assert.equal(rear.multiplier,1.5);assert.equal(rear.x,b.x-b.r*.72);assert.equal(JSON.stringify(s),before);
 for(const body of [0,.7,Math.PI,-2])for(const offset of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  b.body=body;Object.assign(s.player,{x:b.x+Math.cos(body+offset)*150,y:b.y+Math.sin(body+offset)*150});assert.equal(coastRearCue(s).inRear,offset===Math.PI);assert.equal(atCoastRear(s.player,b),offset===Math.PI);
 }
 for(const mode of ['aim','windup','charge']){b.mode=mode;assert.equal(coastRearCue(s),null);}
 b.mode='recover';b.dead=true;assert.equal(coastRearCue(s),null);b.dead=false;s.operation={region:1};assert.equal(coastRearCue(s),null);
});

test('rear opportunity multiplier matches real native boss hits and own fire does not hurt the pilot',()=>{
 const hit=(angle,mode)=>{const s=quiet(),b=s.boss;Object.assign(b,{active:true,dead:false,x:800,y:600,body:0,mode,timer:5,hp:1000,maxHp:1000});s.stage='boss';b.parts.forEach(p=>p.hp=0);Object.assign(s.player,{x:800+Math.cos(angle)*150,y:600+Math.sin(angle)*150});s.shots.push(bullet(s,b,100));step(s,dt);return 1000-b.hp;};
 assert.equal(hit(Math.PI,'recover'),150);assert.equal(hit(Math.PI/2,'recover'),100);assert.equal(hit(0,'recover'),65);assert.equal(hit(Math.PI,'aim'),100);
 const s=quiet();s.zones=[{x:s.player.x,y:s.player.y,r:50,dps:12,life:2,tick:.25,source:'dot',owner:s.weapons[0].uid}];const hp=s.player.hp;tick(s,.5);assert.equal(s.player.hp,hp);
});

test('coastal operators earn different progression by attacking or collecting',()=>{
 const marco=freshSortie(emptyProfile(),17,null,'marco',null,null,null,'standard').run;
 const fio=freshSortie(emptyProfile(),17,null,'fio',null,null,null,'standard').run;
 assert.ok(coastRoleTarget(marco).x<marco.player.x);
 assert.ok(coastRoleTarget(fio).x>fio.player.x);
 for(const s of [marco,fio]){
  s.blocks=[];s.spawnClock=999;s.sites.forEach(site=>site.state='done');s.weapons[0].cd=999;
  s.enemies=[enemy('first',900,1040,s.operator?'shield':'rifle',25),enemy('second',950,1040,s.operator?'shield':'rifle',25)];
  s.player.charge=100;
 }
 assert.equal(coastRoleTarget(marco).id,'first');
 assert.ok(action(marco,'skill',{x:1,y:0}));
 assert.equal(marco.operation.coastSalvage.progress,2);
 assert.equal(coastRoleRank(marco.operation.coastSalvage),1);
 assert.equal(marco.operation.coastSalvage.parts.length,0);

 fio.enemies.forEach(e=>e.coastCarrier=true);
 fio.shots=fio.enemies.map(e=>bullet(fio,e));
 step(fio,dt);
 assert.equal(fio.operation.coastSalvage.progress,0);
 assert.equal(fio.operation.coastSalvage.parts.length,2);
 fio.player.x=925;
 step(fio,dt);
 assert.equal(fio.operation.coastSalvage.progress,2);
 assert.equal(coastRoleRank(fio.operation.coastSalvage),1);
 assert.equal(fio.operation.coastSalvage.parts.length,0);
});

test('coast rescue teaches each operator without requiring their growth target for first supplies',()=>{
 const setup=(seed,operator)=>{
  const s=freshSortie(emptyProfile(),seed,null,operator,null,null,null,'standard',true).run;
  assert.equal(s.enemies.filter(e=>e.cohort==='ambient').length,6);
  s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
  const site=s.sites[0];
  Object.assign(s.player,{x:site.x,y:site.y+188});
  step(s,dt);
  assert.equal(site.state,'active');
  return {s,site,guards:s.enemies.filter(e=>e.siteId===site.id)};
 };
 for(const seed of [18,27]){
  const {s:marco,site,guards}=setup(seed,'marco'),armor=marco.enemies.find(e=>e.coastRescueShield);
  assert.deepEqual(guards.map(e=>e.type),['rifle','rifle','rifle','rifle']);
  assert.equal(armor.siteId,null);
  assert.equal(coastRoleTarget(marco).id,armor.id);
  const loaded=restore(snapshot(marco));
  loaded.enemies.filter(e=>e.siteId===site.id).forEach(e=>e.dead=true);
  Object.assign(loaded.player,{x:site.x,y:site.y});step(loaded,dt);
  assert.ok(loaded.choice.opening);
  assert.ok(loaded.enemies.find(e=>e.id===armor.id).hp>0);
  assert.equal(loaded.operation.coastSalvage.progress,0);
  assert.ok(choose(loaded,'gun:r'));

  marco.enemies=marco.enemies.filter(e=>e===armor);
  const inward=Math.sign(800-armor.x);
  Object.assign(marco.player,{x:armor.x+inward*85,y:armor.y,charge:100});
  const aim={x:-inward,y:0};
  const impact=focusPlan(marco,aim).impacts[0];
  assert.equal(impact.enemy.id,armor.id);
  assert.equal(impact.roleWeak,true);
  assert.equal(impact.weak,false);
  assert.equal(focusPlan(marco,aim).manualGain,1);
  const full=restore(snapshot(marco));full.operation.coastSalvage.progress=6;
  assert.equal(focusPlan(full,aim).manualGain,0);
  assert.ok(action(marco,'skill',aim));
  assert.equal(marco.stats.focusWeakHits,1);
  assert.equal(marco.operation.coastSalvage.progress,1);

  const {s:fio,guards:fioGuards}=setup(seed,'fio');
  const carriers=fioGuards.filter(e=>e.coastCarrier);
  assert.equal(carriers.length,2);
  fio.shots=carriers.map(e=>bullet(fio,e));step(fio,dt);
  assert.equal(fio.operation.coastSalvage.progress,0);
  assert.equal(coastRoleTarget(fio).name,'회수할 부품');
  for(const part of [...fio.operation.coastSalvage.parts]){
   Object.assign(fio.player,{x:part.x,y:part.y});step(fio,dt);
  }
  assert.equal(coastRoleRank(fio.operation.coastSalvage),1);
  assert.ok(fio.effects.some(f=>f.text?.includes('발사 간격 −8%')));
 }
});

test('coast patrols leave the prisoner approach open across all four campaign landings',()=>{
 for(const seed of [24,25,26,27])for(const loadout of ['standard','turret']){
  const s=createOperation(seed,[],null,null,'marco',loadout),rescue=s.sites[0];
  const patrols=s.enemies.filter(e=>e.coastArmor||e.coastCarrier);
  assert.equal(patrols.filter(e=>e.coastArmor).length,3);
  assert.equal(patrols.filter(e=>e.coastCarrier).length,3);
  assert.ok(patrols.every(e=>e.y+e.r<rescue.y-150));
  assert.equal(s.enemies.filter(e=>e.cohort==='ambient').length,6);
 }
});

test('Marco shield hits follow the incoming bullet when he moves during flight',()=>{
 for(const [degrees,move,hp,progress] of [[20,1,72,1],[34,-1,84.6,0]]){
  const s=createOperation(27,[],null,null,'marco','standard');
  s.sites.forEach(site=>{site.state='done';});
  s.blocks=[];s.spawnClock=999;s.director.officerClock=999;
  const guard={...enemy('flank-test',930,850,'shield',90),r:20,aim:Math.PI/2,spawnAge:.01,
   coastArmor:true,coastRescueShield:true,siteId:null};
  s.enemies=[guard];
  const angle=degrees*Math.PI/180;
  Object.assign(s.player,{x:guard.x+Math.cos(angle)*190,y:guard.y+Math.sin(angle)*190});
  s.weapons[0].cd=0;
  step(s,dt);
  assert.equal(s.shots.length,1);
  for(const y of [0,move]){
   const shot=restore(snapshot(s));
   shot.weapons[0].cd=999;
   tick(shot,12*dt,{x:0,y});
   assert.ok(Math.abs(shot.enemies[0].hp-hp)<1e-6);
   assert.equal(shot.operation.coastSalvage.progress,progress);
  }
 }
});

test('coastal weapon routes carry each operator’s growth into the second engagement',()=>{
 for(const seed of [16,24,27])for(const [actor,weapon] of [['fio','f'],['marco','r']]){
  const s=createOperation(seed,[],null,null,actor,'standard');
  s.enemies=[];s.spawnClock=999;s.director.officerClock=999;s.weapons[0].cd=999;
  supply(s);assert.ok(choose(s,`gun:${weapon}`));
  const site=coastLead(s);
  assert.equal(site.coastApproach,weapon);
  Object.assign(s.player,{x:site.x,y:site.y+184});
  s.weapons[1].cd=999;
  step(s,dt);
  assert.equal(site.state,'active');
  const loaded=restore(snapshot(s));
  if(actor==='fio'){
   const guards=loaded.enemies.filter(e=>e.siteId===site.id&&e.coastCarrier);
   assert.equal(guards.length,2);
   assert.equal(new Set(guards.map(e=>Math.sign(e.x-site.x))).size,2);
   loaded.shots=guards.map(e=>bullet(loaded,e));step(loaded,dt);
   assert.equal(loaded.operation.coastSalvage.progress,0);
   for(const part of [...loaded.operation.coastSalvage.parts]){
    Object.assign(loaded.player,{x:part.x,y:part.y});step(loaded,dt);
   }
   assert.equal(loaded.operation.coastSalvage.progress,2);
  }else{
   const guard=loaded.enemies.find(e=>e.coastBatteryShield),guns=loaded.enemies.filter(e=>e.siteId===site.id);
   assert.equal(guard.siteId,null);
   assert.deepEqual(guns.map(e=>e.type),['mortar','mortar']);
   assert.equal(coastRoleTarget(loaded).id,guard.id);
   assert.ok(Math.abs(guard.x-site.x)>110);
   if(site.coastPlan!=='split')assert.equal(coastRocketVolley(loaded,site)?.state,'ready');
   loaded.blocks=[];
   const direction=Math.sign(site.x-guard.x);
   Object.assign(loaded.player,{x:guard.x+direction*80,y:guard.y,charge:100});
   assert.equal(focusPlan(loaded,{x:-direction,y:0}).manualGain,1);
   assert.ok(action(loaded,'skill',{x:-direction,y:0}));
   assert.equal(loaded.operation.coastSalvage.progress,1);
  }
 }
});

test('Fio nearby part advice matches the next bonus and yields to cover and bombardment',()=>{
 const s=createOperation(27,[],null,null,'fio','standard');
 const coast=s.operation.coastSalvage;
 Object.assign(s.player,{x:800,y:1040});
 s.blocks=[];s.hazards=[];
 Object.assign(coast,{progress:5,parts:[{id:'far',x:930,y:1040},{id:'near',x:900,y:1040}]});
 assert.deepEqual(coastPartOpportunity(s),{...coast.parts[1],gap:100,until:1,bonus:24});
 s.blocks=[{x:840,y:1010,w:14,h:70,hp:-1}];
 assert.equal(coastPartOpportunity(s),null);
 s.blocks=[];s.hazards=[{x:860,y:1040,r:25,timer:.5}];
 assert.equal(coastPartOpportunity(s),null);
 s.hazards[0].hit=true;
 s.stage='holdout';
 assert.equal(coastPartOpportunity(s)?.id,'near');
 s.stage='boss';
 assert.equal(coastPartOpportunity(s),null);
});

test('a saved one-front sortie can still unlock the alternate starter at the coast gate',()=>{
 for(const plan of ['break','capture','abandon']){
  const {run:s,next}=freshSortie(emptyProfile(),17,null,'fio',null,null,null,'standard');
  delete s.operation.coastSalvage.fronts;
  s.blocks=[];s.enemies=[];s.sites.forEach(site=>site.state='done');s.weapons[0].cd=999;s.boss.spawnClock=999;
  Object.assign(s.player,{x:800,y:350});
  assert.ok(action(s,'interact'));
  assert.deepEqual(restore(snapshot(s)).choices.map(c=>c.id),['coast:break','coast:capture']);
  assert.equal(skip(s),false);
  assert.ok(choose(s,plan==='break'?'coast:break':'coast:capture'));
  const turret=s.boss.parts[0];
  s.shots=[bullet(s,{...partPosition(s,turret),id:turret.id},999)];
  step(s,dt);
  assert.equal(turret.hp,plan==='break'?0:turret.maxHp);
  s.shots=[bullet(s,s.boss,10000)];
  step(s,dt);
  assert.equal(s.stage,'holdout');
  s.gems=[];
  assert.equal(s.operation.coastSalvage.turret,plan==='break'?'broken':'intact');
  if(plan!=='break'){
   Object.assign(s.player,{x:s.boss.x+70,y:s.boss.y});
   assert.equal(interaction(s).id,'secure-turret');
   assert.ok(action(s,'interact'));
   assert.ok(s.enemies.some(e=>e.cohort==='holdout'));
   s.enemies=[];s.spawnClock=999;
   tick(s,2);
   const continued=restore(snapshot(s));
   assert.equal(continued.operation.coastSalvage.turret,'securing');
   assert.ok(continued.operation.coastSalvage.work>1.9);
   s.player.x=s.boss.x+120;
   tick(s,.5);
   assert.equal(s.operation.coastSalvage.work,continued.operation.coastSalvage.work);
   s.player.x=s.boss.x+70;
   tick(s,3.1);
   assert.equal(s.operation.coastSalvage.turret,'secured');
  }
  if(plan==='abandon')finish(s,false);
  else{
   Object.assign(s.player,exitGate(s));
   assert.ok(action(s,'interact'));
   assert.deepEqual(s.choices.map(c=>c.id),['extract','stay']);
   assert.ok(choose(s,'extract'));
   assert.equal(s.result.reason,'coast-return');
  }
  const saved=parseProfile(JSON.stringify(settleProfile(next,s)));
  assert.equal(saved.records.wins,0);
  assert.equal(saved.milestones.coastTurret===true,plan==='capture');
  assert.equal(saved.recent[0].creditBreakdown.turret,plan==='capture'?40:undefined);
  if(plan==='capture'){
   const sortie=freshSortie(saved,17,null,'fio',null,null,null,'turret').run;
   assert.deepEqual(sortie.weapons.map(w=>[w.id,w.level]),[['r',1]]);
   assert.equal(weaponStats(sortie.weapons[0]).count,5);
   assert.equal(sortie.operation.coastSalvage.progress,0);
  }else assert.throws(()=>freshSortie(saved,17,null,'fio',null,null,null,'turret'));
 }
});

test('the same seed carries both coast outcomes through the short sortie and the campaign rail gate',()=>{
 for(const [fullCampaign,plan] of [[false,'break'],[false,'capture'],[true,'break'],[true,'capture']]){
  const {run:s,next}=freshSortie(emptyProfile(),17,null,'fio',null,null,null,'standard',fullCampaign);
  const quietFront=()=>{
   s.blocks=[];s.enemies=[];s.gems=[];s.sites.forEach(site=>site.state='done');
   s.spawnClock=999;s.boss.spawnClock=999;s.weapons.forEach(w=>w.cd=999);
  };
  quietFront();
  s.weapons.push({...makeWeapon('r'),uid:'w-rocket',level:2,cd:999});
  Object.assign(s.player,{x:800,y:350});
  assert.ok(action(s,'interact'));
  assert.ok(choose(s,`coast:${plan}`));
  if(plan==='break'){
   const turret=s.boss.parts[0];
   s.shots=[bullet(s,{...partPosition(s,turret),id:turret.id},999)];
   step(s,dt);
   assert.equal(turret.hp,0);
  }
  s.shots=[bullet(s,s.boss,10000)];
  step(s,dt);
  quietFront();
  if(plan==='capture'){
   Object.assign(s.player,{x:s.boss.x+70,y:s.boss.y});
   assert.ok(action(s,'interact'));
   quietFront();
   tick(s,5.1);
   assert.deepEqual(restore(snapshot(s)).choices.map(c=>c.id),['mount:turret','carry:turret']);
   const cargo=restore(snapshot(s));
   assert.ok(choose(cargo,'carry:turret'));
   assert.equal(action(cargo,'gate-mount'),false);
   assert.equal(action(cargo,'gate-mount-advance'),false);
   Object.assign(cargo.player,exitGate(cargo));
   assert.ok(action(cargo,'interact'));
   assert.equal(gatePreparation(cargo).mounts[0].id,'mount:turret');
   const fullRack=restore(snapshot(cargo));
   fullRack.weapons=[fullRack.weapons[0],{...makeWeapon('f'),uid:'w-flame'},
    {...makeWeapon('h'),uid:'w-fused',level:6,branch:'ricochet',evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0}}];
   assert.equal(gatePreparation(fullRack).mounts.length,2);
   const beforeSelection=snapshot(fullRack);
   assert.equal(action(fullRack,'gate-mount-advance'),false);
   assert.deepEqual(snapshot(fullRack),beforeSelection);
   assert.ok(action(fullRack,'gate-mount'));
   const fullRackReload=restore(snapshot(fullRack));
   assert.ok(choose(fullRackReload,'mount:turret:1',{mountForward:true}));
   assert.equal(fullRackReload.operation.region,1);
   assert.equal(fullRackReload.weapons[1].uid,COAST_TURRET_RECOVERED);
   assert.equal(fullRackReload.weapons[1].cd,0);
   assert.equal(fullRackReload.weapons[2].uid,'w-fused');
   const loaded=restore(snapshot(cargo));
   const tooFar=restore(snapshot(cargo));
   tooFar.player.y=900;
   assert.equal(action(tooFar,'gate-mount-advance'),false);
   assert.equal(tooFar.operation.coastSalvage.mounted,undefined);
   assert.ok(action(loaded,'gate-mount-advance'));
   assert.equal(loaded.operation.region,1);
   assert.equal(loaded.phase,'playing');
   assert.equal(loaded.weapons[1].cd,0);
   assert.equal(action(loaded,'gate-mount-advance'),false);
   assert.ok(action(cargo,'gate-mount'));
   const deferred=restore(snapshot(cargo));
   const displaced=snapshot(deferred);
   displaced.player.y=900;
   assert.throws(()=>restore(displaced));
   assert.equal(choose(displaced,'mount:turret'),false);
   assert.ok(choose(deferred,'carry:turret'));
   assert.equal(deferred.choice.type,'clear');
   assert.ok(action(deferred,'gate-mount'));
   assert.ok(choose(deferred,'mount:turret'));
   assert.equal(deferred.choice.type,'clear');
   assert.equal(action(deferred,'gate-mount'),false);
   assert.deepEqual(deferred.weapons.map(w=>[w.id,w.level,!!w.capturedTurret]),[['h',1,false],['r',2,true]]);
   assert.ok(choose(deferred,'advance'));
   assert.equal(deferred.operation.region,1);
   assert.equal(deferred.weapons[1].cd,0);
   assert.equal(deferred.stats.turretVolleys,undefined);
   assert.deepEqual(restore(snapshot(loaded)),restore(snapshot(deferred)));
   assert.ok(choose(s,'mount:turret'));
   assert.deepEqual(s.weapons.map(w=>[w.id,w.level,!!w.capturedTurret]),[['h',1,false],['r',2,true]]);
   const abandoned=restore(snapshot(s));
   finish(abandoned);
   assert.notEqual(settleProfile(next,abandoned).milestones.coastTurret,true);
   if(fullCampaign){
    const coastOnly=restore(snapshot(s));
    Object.assign(coastOnly.player,exitGate(coastOnly));
    assert.ok(action(coastOnly,'interact'));
    assert.ok(choose(coastOnly,'extract'));
    assert.notEqual(settleProfile(next,coastOnly).milestones.coastTurret,true);
   }
  }
  Object.assign(s.player,exitGate(s));
  assert.ok(action(s,'interact'));
  const shoreChoices=plan==='break'?['advance:breach','advance:vanguard','stay']:['advance','stay'];
  assert.deepEqual(s.choices.map(c=>c.id),fullCampaign?[...shoreChoices,'extract']:shoreChoices);
  const advance=s.choices[0].id;
  s.weapons[1].cd=.8;
  s.player.x=800;s.player.y=900;
  assert.equal(choose(s,advance),false);
  Object.assign(s.player,exitGate(s));
  assert.ok(choose(s,advance));
  assert.equal(s.operation.region,1);
  assert.equal(s.operation.support,plan==='break'?'breach':null);
  assert.equal(s.weapons[1].cd,plan==='capture'?0:.8);
  assert.deepEqual(s.sites.slice(0,2).map(site=>[site.id,site.guardPlan]),[['rail-cache','spread'],['rail-relay','battery']]);
  assert.equal(restore(snapshot(s)).weapons.some(w=>w.capturedTurret),plan==='capture');
  quietFront();
  Object.assign(s.player,{x:800,y:350});
  assert.ok(action(s,'interact'));
  assert.equal(s.stage,'boss');
  if(plan==='break'){
   const part=s.boss.parts[0];
   s.shots=[bullet(s,{...partPosition(s,part),id:part.id},200)];
   step(s,dt);
   assert.equal(part.hp,fullCampaign?390:170);
   s.shots=[bullet(s,{...partPosition(s,part),id:part.id},999)];
   step(s,dt);
   assert.equal(s.stats.railGunsDestroyed,1);
  }
  s.shots=[bullet(s,s.boss,20000)];
  step(s,dt);
  assert.equal(s.operation.cleared,2);
  assert.equal(s.stage,'holdout');
  Object.assign(s.player,exitGate(s));
  assert.ok(action(s,'interact'));
  assert.deepEqual(s.choices.map(c=>c.id),fullCampaign?['advance','stay','extract']:['extract','stay']);
  if(fullCampaign){
   const onward=restore(snapshot(s));
   assert.ok(choose(onward,'advance'));
   assert.equal(onward.operation.region,2);
   assert.equal(onward.weapons.some(w=>w.capturedTurret),plan==='capture');
   const tooFar=restore(snapshot(s));
   Object.assign(tooFar.player,{x:800,y:1000});
   assert.equal(choose(tooFar,'extract'),false);
  }
  assert.ok(choose(s,'extract'));
  assert.equal(s.result.reason,'rail-return');
  assert.equal(restore(snapshot(s)).result.reason,'rail-return');
  const saved=parseProfile(JSON.stringify(settleProfile(next,s)));
  assert.equal(saved.records.wins,0);
  assert.equal(saved.milestones.coastTurret===true,plan==='capture');
  assert.equal(saved.recent[0].creditBreakdown.extraction,60);
  assert.equal(saved.recent[0].creditBreakdown.turret,plan==='capture'?40:undefined);
  assert.equal(settleProfile(saved,s).credits,saved.credits);
  if(fullCampaign){
   const loadout=plan==='capture'?'turret':'standard';
   const {run:fresh,next:restarted}=freshSortie(saved,27,null,'fio',null,null,null,loadout,true);
   assert.equal(fresh.seed,27);
   assert.equal(fresh.level,1);
   assert.deepEqual(fresh.weapons.map(w=>[w.id,w.level,!!w.capturedTurret]),[plan==='capture'?['r',1,true]:['h',1,false]]);
   assert.equal(restarted.credits,saved.credits);
   if(plan==='capture')assert.deepEqual(supply(fresh).filter(c=>c.kind==='gun').map(c=>c.weapon),['f','h']);
  }
 }
});

test('the captured turret inherits the boss fan and hits separated lanes, while a regular rocket reaches farther',()=>{
 const setup=(captured,angles,reach)=>{
  const p=emptyProfile();p.milestones.coastTurret=true;
  const {run:s}=freshSortie(p,17,null,'fio',null,null,null,'turret');
  if(!captured)delete s.weapons[0].capturedTurret;
  s.blocks=[];s.spawnClock=999;s.sites.forEach(site=>site.state='done');
  Object.assign(s.player,{x:800,y:800});s.weapons[0].cd=0;
  s.enemies=angles.map((offset,i)=>enemy(`target-${i}`,800+Math.sin(offset)*reach,
   800-Math.cos(offset)*(offset===0?reach-4:reach),'rifle',28));
  return s;
 };
 const bearings=Array.from({length:COAST_FAN.count},(_,i)=>coastFanAngle(i,COAST_FAN.count));
 const wide=setup(true,bearings,296),single=setup(false,bearings,296);
 step(wide,dt);step(single,dt);
 assert.equal(wide.shots.length,5);
 assert.equal(single.shots.length,1);
 assert.ok(wide.shots.every((q,i)=>q.capturedFan&&!q.homing&&
  Math.abs(Math.atan2(q.vy,q.vx)+Math.PI/2-bearings[i])<1e-8));
 assert.deepEqual(selectRiftAudioEvents(new Set(['captured-volley','captured-impact'])),['turret-volley','turret-impact']);
 tick(wide,.9);tick(single,1.01);
 assert.equal(wide.stats.turretKills,5);
 assert.ok(single.stats.kills<wide.stats.turretKills);

 const farFan=setup(true,[0],411),farRocket=setup(false,[0],411);
 tick(farFan,1.5);tick(farRocket,1.5);
 assert.equal(farFan.stats.turretVolleys,undefined);
 assert.equal(farRocket.stats.kills,1);

 const old=snapshot(setup(true,[0],250));
 delete old.weapons[0].capturedTurret;
 const restored=restore(old);
 assert.equal(weaponStats(restored.weapons[0]).count,5);
 Object.assign(restored.weapons[0],{level:6,branch:'homing'});
 restored.modules=[{id:'coil',rank:2}];
 assert.ok(action(restored,'gear'));
 assert.ok(choose(restored,'evolve:r'));
 step(restored,dt);
 assert.equal(capstoneName(restored.weapons[0]),'광각 포탑');
 assert.equal(restored.shots.length,7);
 assert.equal(restored.shots.filter(q=>q.homing).length,1);

 const fusion=restore(old);
 Object.assign(fusion.weapons[0],{level:4,branch:'homing'});
 fusion.weapons.push({...makeWeapon('h'),uid:'h-pair',level:4,branch:'ricochet'});
 fusion.modules=[{id:'coil',rank:2}];
 assert.ok(action(fusion,'gear'));
 const card=fusion.choices.find(c=>c.id==='fusion:h:r');
 assert.match(choiceDetails(fusion,card).link,/노획 포탑 분해/);
 assert.ok(choose(fusion,card.id));
 assert.equal(fusion.weapons.length,1);
 assert.equal(fusion.weapons[0].fusion.secondary,'r');
});

test('reboot runtime data stays identical to the reviewed design baseline',async()=>{assert.deepEqual(RULES,JSON.parse(await readFile('docs/design/reboot-rules.json','utf8')));});
test('a returned turret can open the rescue with two independent rays on either beach flank',()=>{
 for(const seed of [27,28]){
  let s=createOperation(seed,[],null,null,'fio','turret');
  s.enemies=[];s.spawnClock=999;
  const pad=coastFanPosition(s.sites[0]);
  assert.ok(coastOpeningGuide(s).routes.some(route=>route.fan?.x===pad.x));
  Object.assign(s.player,{x:pad.x+24,y:pad.y});
  tick(s,.56);
  assert.deepEqual(s.enemies.filter(e=>e.siteId==='supply-a').map(e=>e.rescueWing),[0,0,1,1]);
  assert.equal(s.shots.filter(q=>q.rescueFan).length,5);
  for(let i=0;i<35&&!s.rescueFanContacts;i++)step(s,dt);
  assert.ok(s.rescueFanContacts,'save after the first wing has been hit');
  s=restore(snapshot(s));
  tick(s,.6);
  assert.equal(s.stats.rescueFanSweep,true);
  assert.equal(s.sites[0].state,'ready');
  assert.equal(s.effects.filter(f=>f.type==='rescue-fan-sweep').length,1);
  assert.equal(coastOpeningGuide(s),null);
  Object.assign(s.player,s.sites[0]);
  step(s,dt);
  assert.equal(s.choice.opening,true);
  assert.deepEqual(s.choices.filter(c=>c.kind==='gun').map(c=>c.weapon),['f','h']);
  const coil=s.choices.find(c=>c.id==='rescue:coil');
  assert.equal(coil?.rank,1);
  const earlier=snapshot(s);
  earlier.balanceRevision='b68-quad-lanes';
  earlier.choices[2]={kind:'rank',id:'rank:r',weapon:'r'};
  assert.deepEqual(restore(earlier).choices,s.choices);
  const forged=snapshot(s);delete forged.stats.rescueFanSweep;
  assert.throws(()=>restore(forged));
  assert.equal(choose(forged,coil.id),false);
  const retainedTrial=createOperation(seed,['shrapnel'],['shrapnel'],null,'fio','turret');
  retainedTrial.stats.rescueFanSweep=true;retainedTrial.stats.turretVolleys=1;
  retainedTrial.sites[0].state='ready';Object.assign(retainedTrial.player,retainedTrial.sites[0]);
  step(retainedTrial,dt);
  assert.deepEqual(retainedTrial.choices.map(c=>c.id),['gun:f','gun:h','rescue:coil','module:shrapnel']);
  const invested=restore(snapshot(s));
  assert.ok(choose(invested,coil.id));
  assert.deepEqual(invested.modules,[{id:'coil',rank:1}]);
  assert.equal(invested.weapons.length,1);
  const battery=coastLead(invested);
  assert.equal(battery?.coastApproach,'r');
  assert.equal(coastService(invested,battery)?.level,3);
  invested.blocks=[];invested.shots=[];invested.enemies=[enemy('first',800,730),enemy('nearby',845,730)];
  Object.assign(invested.player,{x:800,y:880});
  invested.weapons[0].cd=999;
  invested.shots.push(bullet(invested,invested.enemies[0],25));
  step(invested,dt);
  assert.equal(invested.stats.coilBursts,1);
  assert.ok(invested.enemies[1].hp<100);
  const missed=createOperation(seed,[],null,null,'fio','turret');
  missed.sites[0].state='ready';Object.assign(missed.player,missed.sites[0]);
  step(missed,dt);
  assert.deepEqual(missed.choices.map(c=>c.id),['gun:f','gun:h','rank:r']);
  const standard=createOperation(seed,[],null,null,'fio','standard');
  Object.assign(standard.player,{x:pad.x,y:pad.y});
  tick(standard,.55);
  assert.ok(standard.enemies.some(e=>e.siteId==='supply-a'));
  assert.ok(standard.enemies.every(e=>e.rescueWing===undefined));
 }
});
test('captured outside rounds cut a live railway barrage from the center line',()=>{
 const prepare=(seed,loadout='turret',x=800,y=424)=>{
  const s=createOperation(seed,[],null,null,'fio',loadout);
  Object.assign(s.operation,{region:1,cleared:1});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  Object.assign(s,regionLayout(mapSeed(seed,1),1,null,true),{enemies:[],stage:'boss',boss:regionBoss(1,seed)});
  Object.assign(s.boss,{active:true,timer:.1,spawnClock:999});
  Object.assign(s.player,{x,y});
  if(loadout==='standard')s.weapons=[makeWeapon('r')];
  return s;
 };
 for(const [seed,x,y,evolved] of [[27,800,424,false],[28,818,432,true]]){
  const s=prepare(seed,'turret',x,y);
  if(evolved)Object.assign(s.weapons[0],{level:6,branch:'homing',evolved:true});
  assert.equal(railFanCutCue(s).state,'hold');
  tick(s,.14);
  assert.equal(railFanCutCue(s).state,'flying');
  const outside=s.shots.filter(q=>q.railFanCut);
  assert.deepEqual(outside.map(q=>q.railFanCut.gun),[0,1]);
  const volley=s.effects.find(f=>f.type==='captured-volley');
  for(const {gun,angle} of volley.cutRays){
   const q=outside.find(q=>q.railFanCut.gun===gun);
   assert.ok(Math.abs(volley.angle+angle-Math.atan2(q.vy,q.vx))<1e-9);
  }
  const restored=restore(snapshot(s));
  tick(s,.6);tick(restored,.6);
  assert.equal(s.stats.railFanCut,true);assert.equal(restored.stats.railFanCut,true);
  assert.ok(s.boss.parts.every(p=>p.hp<p.maxHp));
  assert.equal(s.hazards.filter(h=>h.lane).length,0);
  assert.equal(s.boss.mode,'recover');
  assert.equal(s.effects.filter(f=>f.railFanCut).length,1);
  tick(s,4);
  assert.ok(s.hazards.some(h=>h.lane),'subsequent warnings still run');
 }
 const rocket=prepare(27,'standard'),tooFar=prepare(27,'turret',800,470);
 assert.equal(railFanCutCue(rocket),null);
 assert.equal(railFanCutCue(tooFar).state,'approach');
 for(const s of [rocket,tooFar]){
  tick(s,.75);
  assert.equal(s.stats.railFanCut,undefined);
  assert.equal(s.hazards.filter(h=>h.lane).length,2);
 }
 for(const seed of [27,28]){
  const rear=prepare(seed,'turret',782,448);
  assert.equal(railFanCutCue(rear).state,'hold');
  tick(rear,.75);
  assert.equal(rear.stats.railFanCut,true);
  for(const y of [415,449]){
   const outside=prepare(seed,'turret',782,y);
   assert.equal(railFanCutCue(outside).state,'approach');
   tick(outside,.75);
   assert.equal(outside.stats.railFanCut,undefined);
  }
 }
 const waitingOutside=prepare(27,'turret',800,470);
 tick(waitingOutside,.14);
 waitingOutside.player.x=918;
 assert.equal(railFanCutCue(waitingOutside).state,'evade');
 assert.equal(railFanCutCue(waitingOutside).clear,false);
 const lethal=prepare(27);
 lethal.boss.parts.forEach(part=>part.hp=20);
 tick(lethal,.75);
 assert.ok(lethal.boss.parts.every(part=>part.hp===0));
 assert.equal(lethal.stats.railFanCut,true);
 assert.equal(lethal.hazards.filter(h=>h.lane).length,0);
 const blocked=prepare(27);
 tick(blocked,.14);
 const shot=blocked.shots.find(q=>q.railFanCut?.gun===1);
 blocked.blocks.push({id:'test-occlusion',x:shot.x+16,y:shot.y-65,w:30,h:44,hp:-1});
 tick(blocked,.65);
 assert.equal(blocked.stats.railFanCut,undefined);
 assert.equal(blocked.hazards.filter(h=>h.lane).length,2);
 assert.equal(blocked.boss.railFanCutHit,undefined);
});
test('rail guidance shows either the firing pad or a safe escape slot during a live salvo',()=>{
 const s=createOperation(27,[],null,null,'fio','turret');
 Object.assign(s.operation,{region:1,cleared:1});
 Object.assign(s,regionLayout(mapSeed(s.seed,1),1,null,true),{stage:'boss',boss:regionBoss(1,s.seed)});
 Object.assign(s.boss,{active:true,mode:'salvo',cycle:1});
 Object.assign(s.player,{x:800,y:432});
 s.hazards=[{x:800,y:600,w:180,h:900,r:0,lane:true,tracked:true,railGun:1,timer:1.25},
  {x:500,y:600,w:180,h:900,r:0,lane:true,railGun:0,timer:1.25}];
 const guide=()=>railBossGuide(s,railFanCutCue(s));
 assert.equal(guide().pad.state,'ready');assert.equal(guide().slot,null);
 assert.equal(guide().bait,null);
 s.boss.railDecoy={x:800,lead:1,cycle:1};
 assert.equal(guide().bait,s.hazards[0]);
 s.boss.mode='aim';s.boss.cycle=0;
 const locked=guide();
 assert.ok(locked.forecast.includes(locked.bait));
 assert.equal(locked.bait.railGun,1);
 s.boss.mode='salvo';s.boss.cycle=1;
 delete s.boss.railDecoy;
 s.weapons[0].cd=.68;
 assert.equal(railFanCutCue(s).state,'ready');
 assert.equal(guide().pad,null);assert.ok(guide().slot);
 s.weapons[0].cd=0;
 s.shots=[{railFanCut:{cycle:1}}];
 assert.equal(guide().fan.state,'flying');
 assert.equal(guide().pad,null);assert.ok(guide().slot);
 s.shots=[];
 const mortar={x:800,y:432,r:45,timer:.25};
 s.hazards.push(mortar);
 assert.equal(guide().mortar,mortar);assert.equal(guide().pad,null);assert.ok(guide().slot);
 s.player.y=518;s.hazards=[mortar];s.boss.mode='aim';
 assert.equal(guide().mortar,null);assert.equal(guide().pad,null);
 s.hazards=[];
 assert.equal(guide().pad.state,'approach');
 s.weapons=[makeWeapon('r')];
 assert.equal(guide().pad,null);
});
test('a workshop sweep requires two rays from one captured volley and survives a checkpoint between contacts',()=>{
 const prepared=seed=>{
  const s=createOperation(seed,[],null,null,'fio','turret');
  Object.assign(s.operation,{region:1,cleared:1});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  Object.assign(s,regionLayout(mapSeed(seed,1),1,null,true),{blocks:[],enemies:[],spawnClock:999,boss:regionBoss(1,seed)});
  const site=s.sites.find(site=>site.id==='rail-cache');
  s.sites.filter(other=>other!==site).forEach(other=>other.state='done');
  const workshopRoute=activeEntry(s).routes.find(route=>route.site===site.id);
  assert.deepEqual(workshopRoute.path.slice(-2),[[site.x,site.y+244],[site.x,site.y]]);
  assert.deepEqual(workshopRoute.fan,{x:site.x,y:site.y+210,dx:0,dy:1});
  Object.assign(s.player,{x:site.x-60,y:site.y+210});
  s.weapons[0].cd=999;step(s,dt);
  assert.equal(site.state,'active');
  assert.deepEqual(s.enemies.map(e=>e.railWing).sort(),[0,0,0,0,1,1,1,1]);
  assert.deepEqual(activeEntry(s).routes.find(route=>route.site===site.id).fan,workshopRoute.fan);
  s.weapons[0].cd=0;step(s,dt);s.weapons[0].cd=999;
  return s;
 };
 for(const seed of [27,28]){
  const s=prepared(seed);
  for(let i=0;i<50&&!s.railFanContacts;i++)step(s,dt);
  assert.ok(s.railFanContacts);assert.equal(s.stats.railFanSweep,undefined);
  const resumed=restore(snapshot(s));
  tick(s,.75);tick(resumed,.75);
  assert.deepEqual(resumed.stats,s.stats);assert.equal(resumed.stats.railFanSweep,true);
  assert.equal(activeEntry(resumed).routes.find(route=>route.site==='rail-cache')?.fan,undefined);
  const [event]=resumed.effects.filter(e=>e.type==='rail-fan-sweep');
  assert.ok(event);assert.notEqual(event.x,event.x2);
  const events=takeEvents(resumed);
  assert.equal(events.filter(event=>event==='rail-fan-sweep').length,1);
  assert.deepEqual(selectRiftAudioEvents(new Set([...events,'rail-lock'])),['rail-lock','turret-sweep']);
  assert.equal(restore(snapshot(resumed)).stats.railFanSweep,true);
  Object.assign(resumed.weapons[0],{level:6,branch:'homing'});
  resumed.modules=[{id:'coil',rank:2}];resumed.tuning=0;
  assert.equal(railWorkshopPlan(resumed).wide.id,'workshop:wide');
  const noSweep=restore(snapshot(resumed));delete noSweep.stats.railFanSweep;
  assert.ok(!supply(noSweep,'rail-cache').some(c=>c.id==='workshop:wide'));
  noSweep.choices.unshift(railWorkshopPlan(noSweep).wide);
  assert.equal(choose(noSweep,'workshop:wide'),false);
  assert.throws(()=>restore(snapshot(noSweep)),/체크포인트/);
  const offer=supply(resumed,'rail-cache').find(c=>c.id==='workshop:wide');
  assert.match(choiceDetails(resumed,offer).cost,/응급 보급 포기/);
  const repaired=restore(snapshot(resumed));
  repaired.player.hp=40;assert.ok(choose(repaired,'resupply:rail-workshop'));
  assert.equal(repaired.player.hp,60);assert.equal(repaired.weapons[0].evolved,false);
  const evolved=restore(snapshot(resumed)),hp=evolved.player.hp;
  assert.ok(choose(evolved,'workshop:wide'));assert.equal(evolved.tuning,0);
  assert.equal(evolved.player.hp,hp);assert.equal(weaponStats(evolved.weapons[0]).count,7);
  assert.equal(evolved.powerWave.showcase,'rocket');
  assert.equal(choose(evolved,'workshop:wide'),false);
 }
 const original=prepared(27),single=restore(snapshot(original)),untracked=restore(snapshot(original));
 const targets=[0,1].map(wing=>single.enemies.find(e=>e.railWing===wing));
 const makeImpact=(s,e,volley,ray)=>({...bullet(s,e,60),rocket:true,radius:9,capturedFan:true,speed:s.shots[0].speed,railFan:{volley,ray}});
 single.stats.turretVolleys=2;
 single.shots=targets.map((e,index)=>makeImpact(single,e,index+1,index));
 step(single,dt);
 assert.equal(single.stats.railFanSweep,undefined);assert.equal(single.railFanContacts,undefined);
 const overlap=restore(snapshot(original)),left=overlap.enemies.find(e=>e.railWing===0),right=overlap.enemies.find(e=>e.railWing===1);
 Object.assign(right,{x:left.x+11,y:left.y});
 overlap.shots=[makeImpact(overlap,left,1,0)];step(overlap,dt);
 assert.ok(left.dead&&right.dead);assert.equal(overlap.stats.railFanSweep,undefined);
 for(const e of untracked.enemies)delete e.railWing;
 for(const q of untracked.shots)delete q.railFan;
 assert.doesNotThrow(()=>restore(snapshot(untracked)));
});

test('a mounted turret saves its workshop volley while moving into the firing position',()=>{
 for(const seed of [27,28]){
  const s=createOperation(seed,[],null,null,'fio','turret');
  Object.assign(s.operation,{region:1,cleared:1});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  Object.assign(s,regionLayout(mapSeed(seed,1),1,null,true),{blocks:[],enemies:[],spawnClock:999,boss:regionBoss(1,seed)});
  const site=s.sites.find(n=>n.id==='rail-cache');
  const {fan}=activeEntry(s).routes.find(route=>route.site===site.id);
  Object.assign(s.player,{x:fan.x,y:fan.y+95});
  s.weapons[0].cd=0;
  step(s,dt,{x:0,y:-1});
  assert.equal(site.state,'active');
  assert.equal(s.stats.turretVolleys,undefined);
  const onApproach=restore(snapshot(s));
  tick(onApproach,.12,{x:0,y:-1});
  assert.equal(onApproach.stats.turretVolleys,undefined);
  tick(onApproach,.23,{x:0,y:-1});
  assert.equal(onApproach.stats.turretVolleys,1);
  tick(onApproach,.5);
  assert.equal(onApproach.stats.railFanSweep,true);
  const stationary=restore(snapshot(s));
  stationary.player.y=fan.y+60;
  step(stationary,dt);
  assert.equal(stationary.stats.turretVolleys,1);
 }
});
test('a marked coast outpost can be seized for its native gun before rescuing the prisoner',()=>{
 for(const [seed,gun,guardCount] of [[17,'r',2],[19,'f',3]]){
  const s=createOperation(seed),rescue=s.sites[0],outpost=coastPreemptSite(s);
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  assert.equal(outpost.coastApproach,gun);
  Object.assign(s.player,{x:outpost.x,y:outpost.y});
  step(s,dt);
  assert.equal(outpost.state,'waiting');
  assert.equal(rescue.state,'waiting');
  assert.equal(interaction(s)?.id,'coast-preempt');
  assert.ok(action(s,'interact'));
  step(s,dt);
  assert.equal(outpost.state,'active');
  assert.equal(s.enemies.filter(e=>e.siteId===outpost.id).length,guardCount);
  assert.equal(interaction(s),null);
  const active=restore(snapshot(s));
  active.enemies=[];
  step(active,dt);
  assert.equal(active.choice.preempt,true);
  assert.equal(active.choices.filter(c=>c.kind==='gun').length,1);
  assert.equal(reroll(active),false);
  assert.equal(banishOptions(active).length,0);
  const draft=restore(snapshot(active));
  assert.equal(choose(draft,'gun:'+gun),true);
  assert.equal(draft.stats.coastPreempt,gun);
  assert.equal(draft.weapons.find(w=>w.id===gun).level,2);
  assert.equal(coastPreemptSite(draft),null);
  const prisoner=draft.sites[0];
  prisoner.state='ready';
  Object.assign(draft.player,{x:prisoner.x,y:prisoner.y});
  step(draft,dt);
  assert.ok(draft.choices.some(c=>c.kind==='rank'));
  assert.ok(!draft.choices.some(c=>c.kind==='gun'));
  assert.equal(reroll(draft),true);
  assert.ok(!draft.choices.some(c=>c.kind==='gun'));
  takeEvents(draft);
  assert.deepEqual(restore(snapshot(draft)),draft);
  assert.equal(skip(active),true);
  assert.equal(active.stats.coastPreempt,undefined);
  const fallback=active.sites[0];
  fallback.state='ready';
  Object.assign(active.player,{x:fallback.x,y:fallback.y});
  step(active,dt);
  assert.equal(active.choice.opening,true);
  assert.deepEqual(active.choices.filter(c=>c.kind==='gun').map(c=>c.weapon).sort(),['f','r']);
 }
});
test('a coast preempt gun replaces one ambient pack with its own nearby counterattack',()=>{
 for(const [seed,gun,heavy] of [[17,'r','mortar'],[19,'f','shield']]){
  const s=createOperation(seed),outpost=coastPreemptSite(s);
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  Object.assign(s.player,{x:outpost.x,y:outpost.y});
  assert.ok(action(s,'interact'));step(s,dt);
  s.enemies=[];step(s,dt);
  assert.ok(choose(s,'gun:'+gun));
  for(const w of s.weapons)w.cd=999;
  assert.equal(s.stats.coastResponse,undefined);
  const restored=restore(snapshot(s));
  tick(restored,.4);
  const response=coastResponseCue(restored),pack=restored.enemies.filter(e=>e.coastResponse===gun);
  assert.equal(restored.stats.coastResponse,gun);
  assert.equal(response.target.type,heavy);
  assert.equal(response.count,5);
  assert.equal(pack.length,5);
  assert.ok(pack.every(e=>Math.hypot(e.x-restored.player.x,e.y-restored.player.y)>145));
  assert.equal(Object.values(restored.stats.directorSpawns).reduce((total,n)=>total+n,0),5);
  const cleared=restore(snapshot(restored)),score=cleared.stats.score;
  for(const e of cleared.enemies){e.hp=1;cleared.shots.push(bullet(cleared,e));}
  step(cleared,dt);
  assert.equal(cleared.stats.kills,5);
  assert.equal(cleared.stats.score-score,50);
  assert.equal(cleared.gems.reduce((total,g)=>total+g.value,0),5);
  const ready=restore(snapshot(restored));
  if(gun==='r'){
   tick(ready,1.2);
   const shell=ready.hazards.find(h=>h.coastMortar==='coast-response');
   assert.ok(shell&&Number.isFinite(shell.fromX)&&Number.isFinite(shell.fromY));
   assert.ok(shell.timer>0);
  }
  tick(ready,1.6);
  assert.equal(ready.enemies.filter(e=>e.coastResponse===gun).length,5);
  Object.assign(ready.player,{x:800,y:350});
  assert.equal(interaction(ready)?.id,'boss');
  assert.ok(action(ready,'interact'));
  assert.equal(coastResponseCue(ready),null);
 }
});
test('paid and research sorties preserve their briefed coast opening',()=>{
 const reservation=createOperation(19,['shrapnel']);
 reservation.operation.requisition='shrapnel';
 for(const s of [createOperation(19,[],null,'wire'),reservation,createOperation(19,['thermal'],['thermal'])]){
  assert.equal(coastPreemptSite(s),null);
  const [outpost]=s.sites.filter(site=>site.coastApproach==='f');
  s.blocks=[];
  Object.assign(s.player,{x:outpost.x,y:outpost.y});
  assert.notEqual(interaction(s)?.id,'coast-preempt');
 }
});
test('a briefing can dispatch either first-weapon raid on the same coast and recover the selected route',()=>{
 const p=emptyProfile();
 for(const gun of ['f','r']){
  const {run,next}=freshSortie(p,27,null,'fio',null,null,null,'standard',true,gun);
  const s=restore(next.active.run),outpost=coastPreemptSite(s);
  const route=coastOpeningGuide(s).routes.find(n=>n.kind==='preempt');
  const expectedGuards=gun==='f'?['shield','rifle','rifle']:['mortar','mortar'];
  assert.equal(run.level,1);
  assert.deepEqual(run.weapons.map(w=>[w.id,w.level]),[['h',1]]);
  assert.equal(outpost.coastApproach,gun);
  assert.equal(coastLead(s),outpost);
  assert.deepEqual(route.path.at(-1),[outpost.x,outpost.y]);
  assert.deepEqual(route.path[1],coastOpeningBrief(27,gun).firstTurn);
  assert.equal(route.path.length,gun==='f'?2:3);
  s.sites[0].state='active';
  assert.ok(coastOpeningGuide(s),'the guide stays visible while the rescue guards are active');
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  Object.assign(s.player,{x:outpost.x,y:outpost.y});
  assert.equal(interaction(s)?.id,'coast-preempt');
  assert.ok(action(s,'interact'));step(s,dt);
  assert.deepEqual(s.enemies.filter(e=>e.siteId===outpost.id).map(e=>e.type),expectedGuards);
  assert.throws(()=>restore({...snapshot(s),operation:{...s.operation,openingGun:gun==='f'?'r':'f'}}),/체크포인트/);
  const active=restore(snapshot(s));
  active.enemies=[];step(active,dt);
  const draft=restore(snapshot(active));
  assert.equal(draft.choice.preempt,true);
  assert.ok(choose(draft,`gun:${gun}`));
  assert.equal(draft.stats.coastPreempt,gun);
  assert.equal(draft.weapons.find(w=>w.id===gun).level,2);
  assert.equal(restore(snapshot(draft)).operation.openingGun,gun);
 }
 const {run:fallback}=freshSortie(p,27,null,'fio',null,null,null,'standard',true,'r');
 fallback.blocks=[];fallback.enemies=[];
 Object.assign(fallback.sites[0],{state:'ready'});
 Object.assign(fallback.player,{x:fallback.sites[0].x,y:fallback.sites[0].y});
 step(fallback,dt);
 assert.equal(coastPreemptSite(fallback),null);
 assert.deepEqual(fallback.choices.filter(c=>c.kind==='gun').map(c=>c.weapon).sort(),['f','r']);
 assert.ok(choose(fallback,'gun:f'));
 assert.equal(fallback.weapons.find(w=>w.id==='f').level,1);
 assert.equal(fallback.stats.coastPreempt,undefined);
 p.research=['thermal'];p.trials=['thermal'];
 assert.equal(freshSortie(p,27,null,'fio',null,null,null,'standard',true,'r').run.operation.openingGun,undefined);
});
test('a first-weapon raid pays completion and unlocks without replacing the standard record',()=>{
 const p=emptyProfile();
 Object.assign(p.records,{score:7000,time:100,challenge:2});
 const {run,next}=freshSortie(p,27,null,'fio',null,null,null,'standard',true,'r');
 Object.assign(run.operation,{region:2,cleared:3,extracted:true});
 Object.assign(run.stats,{bossKilled:true,score:12000,challenge:3});
 run.t=80;finish(run,true);
 const settled=settleProfile(next,run),report=settled.recent[0];
 assert.deepEqual(settled.records,{score:7000,time:100,challenge:2,wins:1});
 assert.equal(settled.milestones.medic,true);
 assert.equal(report.creditBreakdown.firstClear,200);
 assert.equal(report.newScore,false);
 assert.equal(report.newTime,false);
 assert.equal(report.operation.openingGun,'r');
});
test('a committed raid focuses the armed outpost guard after immediate threats',()=>{
 for(const [plan,gap,expected] of [['f',110,'guard'],['f',55,'ambient'],[null,110,'guard'],[null,55,'ambient']]){
  const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,plan);
  const site=coastPreemptSite(s);
  Object.assign(site,{preempt:true,state:'active'});
  Object.assign(s,{blocks:[],shots:[],spawnClock:999});
  Object.assign(s.player,{x:site.x,y:site.y+125});
  const enemy=(id,x,y,siteId)=>({id,type:'rifle',x,y,siteId,r:13,hp:28,maxHp:28,speed:0,walk:0,aim:0,timer:1,hurt:0,spawnAge:1,death:0});
  s.enemies=[enemy('ambient',s.player.x+gap,s.player.y,null),enemy('guard',site.x,site.y-40,site.id)];
  Object.assign(s.weapons[0],{cd:0,targetId:'guard',targetUntil:1});
  if(!plan)delete s.weapons[0].targetId;
  step(s,dt);
  assert.equal(s.shots[0]?.target,expected);
 }
});
test('fire escorts brace through restore and taking the weapon triggers a separate counterattack',()=>{
 for(const gun of ['f','r']){
  const {run}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,gun);
  const site=coastPreemptSite(run);
  Object.assign(run,{blocks:[],enemies:[],spawnClock:.1});
  Object.assign(run.player,{x:site.x,y:site.y+100});
  assert.ok(action(run,'interact'));
  assert.equal(run.spawnClock,COAST_RAID_PATROL_DELAY);
  run.weapons[0].cd=999;
  step(run,dt);
  const saved=restore(snapshot(run)),guard=saved.enemies.find(e=>e.siteId===site.id&&e.type==='shield');
  if(gun==='f'){
   assert.ok(bracingCoastEscort(guard));
   const y=guard.y;
   assert.ok(shieldFaces(guard,saved.player));
   for(const patch of [{spawnAge:-1},{spawnAge:null},{aim:0}]){
    const invalid=snapshot(saved);
    Object.assign(invalid.enemies.find(e=>e.id===guard.id),patch);
    assert.throws(()=>restore(invalid),/체크포인트/);
   }
   const front=restore(snapshot(saved)),frontGuard=front.enemies.find(e=>e.id===guard.id);
   front.shots=[bullet(front,frontGuard,20)];step(front,dt);
   assert.equal(frontGuard.hp,33);
   Object.assign(saved.player,{x:guard.x+120,y:guard.y});
   tick(saved,.5);
   assert.equal(guard.y,y);
   assert.equal(guard.aim,Math.PI/2);
   assert.equal(shieldFaces(guard,saved.player),false);
   const side=restore(snapshot(saved)),sideGuard=side.enemies.find(e=>e.id===guard.id);
   side.shots=[bullet(side,sideGuard,20)];step(side,dt);
   assert.equal(sideGuard.hp,22);
   side.enemies=[sideGuard];
   side.shots=[bullet(side,sideGuard,100)];step(side,dt);
   assert.equal(side.sites.find(n=>n.id===site.id).state,'ready');
   assert.equal(restore(snapshot(side)).enemies[0].dead,true);
   tick(saved,COAST_SHIELD_BRACE);
   assert.equal(bracingCoastEscort(guard),false);
   assert.ok(guard.aim<Math.PI/2);
  }else{
   assert.equal(guard,undefined);
   assert.equal(saved.enemies.filter(e=>e.type==='mortar').length,2);
  }
  assert.equal(saved.stats.directorSpawns,undefined);
  saved.enemies=[];
  const liveSite=saved.sites.find(n=>n.id===site.id);
  Object.assign(saved.player,{x:liveSite.x,y:liveSite.y});
  step(saved,dt);
  assert.ok(choose(saved,`gun:${gun}`));
  assert.ok(saved.spawnClock<=.36);
  tick(saved,.4);
  assert.equal(saved.stats.coastResponse,gun);
 }
 const regular=createOperation(19,[],null,null,'fio','standard'),site=coastPreemptSite(regular);
 Object.assign(regular,{blocks:[],enemies:[],spawnClock:.1});
 Object.assign(regular.player,{x:site.x,y:site.y+100});
 assert.ok(action(regular,'interact'));
 assert.equal(regular.spawnClock,COAST_RAID_PATROL_DELAY);
 step(regular,dt);
 const restored=restore(snapshot(regular));
 assert.ok(bracingCoastEscort(restored.enemies.find(e=>e.siteId===site.id&&e.type==='shield')));
 assert.equal(restored.operation.openingGun,undefined);
});
test('opening enemies respect distance and cover even near the southern boundary',()=>{
 for(const seed of [17,71,109,214,3470268883]){const s=createRun(seed);assert.equal(s.enemies.length,10);for(const e of s.enemies){assert.ok(Math.hypot(e.x-s.player.x,e.y-s.player.y)>300);assert.ok(s.enemies.every(other=>e===other||Math.hypot(e.x-other.x,e.y-other.y)>=RULES.spawn.openingGap));assert.ok(!s.blocks.some(b=>e.x+e.r>b.x&&e.x-e.r<b.x+b.w&&e.y+e.r>b.y&&e.y-e.r<b.y+b.h));}}
});
test('shield facing has a readable turn limit so movement can expose its side',()=>{
 const s=quiet(),e=enemy('shield',800,700,'shield',90);s.enemies=[e];s.player.x=700;s.player.y=700;step(s,dt);assert.ok(Math.abs(e.aim)<=RULES.enemies.shield.turnRadiansPerSecond*dt+.00001);assert.ok(Math.abs(e.aim-Math.PI)>1);
});
test('crowd separation opens readable gaps without teleporting into nearby cover',()=>{
 const s=quiet();s.enemies=Array.from({length:6},(_,i)=>enemy(`packed-${i}`,1100,800));const before=snapshot(s.enemies);step(s,dt);for(let i=0;i<6;i++)assert.ok(Math.hypot(s.enemies[i].x-before[i].x,s.enemies[i].y-before[i].y)<=RULES.combatFeel.crowdSeparationSpeed*dt+.001);tick(s,2);for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)assert.ok(Math.hypot(s.enemies[i].x-s.enemies[j].x,s.enemies[i].y-s.enemies[j].y)>25);
});
test('auto aim holds a valid target briefly and immediately releases a dead target',()=>{
 const s=quiet(),w=s.weapons[0];s.enemies=[enemy('held',1000,780,'rifle',1000),enemy('closer',1010,840,'rifle',1000)];w.cd=0;step(s,dt);assert.equal(w.targetId,'held');s.enemies[1].x=980;w.cd=0;step(s,dt);assert.equal(w.targetId,'held');tick(s,.17);w.cd=0;step(s,dt);assert.equal(w.targetId,'closer');s.enemies[1].hp=0;w.cd=0;step(s,dt);assert.equal(w.targetId,'held');
});
test('evolved H and R allocate their simultaneous projectiles to distinct living targets',()=>{
 for(const id of ['h','r']){const s=quiet(),w={...makeWeapon(id),uid:'fan',level:6,evolved:true,branch:id==='h'?'ricochet':'homing',cd:0};s.weapons=[w];s.enemies=Array.from({length:6},(_,i)=>enemy(`spread-${i}`,1000+Math.cos(i)*40,800+Math.sin(i)*60,'rifle',1000));step(s,dt);assert.equal(new Set(s.shots.map(q=>q.target)).size,weaponStats(w).count);}
});
test('evolved R keeps its primary target and aims the remaining rockets at separated clear groups',()=>{
 const s=quiet();
 s.weapons=[{...makeWeapon('r'),uid:'salvo',level:6,branch:'incendiary',evolved:true,cd:0}];
 s.blocks=[{x:771,y:669,w:60,h:25,hp:-1}];
 s.enemies=[enemy('lead',918,800),enemy('near-lead',943,800),enemy('straggler',700,665),
  enemy('left',600,800),enemy('left-2',563,813),enemy('left-3',555,790),
  enemy('rear',800,1020),enemy('rear-2',837,1030),enemy('behind-cover',800,645)];
 step(s,dt);
 assert.deepEqual(s.shots.map(q=>q.target),['lead','left','rear']);
 assert.ok(s.shots.every(q=>q.salvo&&q.incendiary));
});
test('muzzle artwork height cannot turn a small sideways target movement into a miss',()=>{
 const s=quiet(),w=s.weapons[0];w.cd=0;s.enemies=[enemy('moving',1000,800,'rifle',1000)];step(s,dt);w.cd=999;s.enemies[0].y+=12;tick(s,.4);assert.ok(s.enemies[0].hp<1000);
});
test('flame auto aim prioritizes a reachable crowd over a closer isolated soldier',()=>{
 const s=quiet();s.weapons=[{...makeWeapon('f'),uid:'flame',cd:0,level:6,evolved:true,branch:'trail'}];s.enemies=[enemy('isolated',900,800,'rifle',1000),...Array.from({length:10},(_,i)=>enemy(`crowd-${i}`,650,775+i*5,'rifle',1000))];step(s,dt);assert.equal(s.enemies[0].hp,1000);assert.ok(s.enemies.slice(1).every(e=>e.hp<1000));
});
test('fusion payload starts at its triggering impact and does not charge itself',()=>{
 const s=quiet(),w=s.weapons[0];w.level=6;w.evolved=true;w.fusion={secondary:'r',branch:'homing',overflow:0};w.payload=9;s.enemies=[enemy('impact',1000,800,'rifle',1),enemy('next',1100,800,'rifle',1000)];s.shots=[bullet(s,s.enemies[0],2)];step(s,dt);const payload=s.shots.find(q=>q.source==='payload');assert.ok(payload);assert.ok(payload.x>=1000);assert.equal(payload.target,'next');assert.ok(Math.abs(Math.hypot(payload.vx,payload.vy)-RULES.fusion.payloadSpeed)<1e-6);assert.equal(s.stats.payloadBursts,1);tick(s,.5);assert.equal(s.stats.payloadBursts,1);assert.equal(w.payload,0);
});
test('fusion flies past a surviving trigger and detonates in a second pack',()=>{
 const s=quiet(),w=s.weapons[0];Object.assign(w,{level:6,evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0},payload:9});
 const first=enemy('survivor',960,800,'rifle',1000),crowd=[enemy('second-a',1160,800,'rifle',65),enemy('second-b',1185,825,'rifle',65)];
 s.enemies=[first,...crowd];s.shots=[bullet(s,first,2)];step(s,dt);
 const q=s.shots.find(q=>q.source==='payload');assert.ok(q);assert.equal(q.target,'second-a');assert.deepEqual(q.hitIds,['survivor']);assert.equal(first.hp,998);
 tick(s,.75);assert.ok(crowd.every(e=>e.dead&&e.deathFlavor==='arc'));assert.equal(s.stats.payloadKills,2);assert.equal(s.stats.payloadBursts,1);assert.ok(takeEvents(s).includes('payload-impact'));
});
test('a saved in-flight homing payload keeps its launch speed and lifetime',()=>{
 const s=quiet(),target=enemy('ahead',1140,800,'rifle',1000);s.enemies=[target];
 s.shots=[{...bullet(s,target,80),x:920,vx:420,life:.5,rocket:true,radius:130,source:'payload',homing:true}];
 const loaded=restore(snapshot(s));step(loaded,dt);
 const [shot]=loaded.shots;
 assert.ok(Math.abs(Math.hypot(shot.vx,shot.vy)-420)<1e-6);
 assert.ok(Math.abs(shot.life-(.5-dt))<1e-6);
});
test('two payload kills send a single relay into another pack without feeding the launcher',()=>{
 const s=quiet(),w=s.weapons[0];Object.assign(w,{level:6,evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0},payload:9});
 const trigger=enemy('trigger',800,800,'rifle',1000),groups=[
  [enemy('a',960,800,'rifle',65),enemy('b',975,833,'rifle',65)],
  [enemy('c',1160,800,'rifle',60),enemy('d',1175,833,'rifle',60)],
  [enemy('e',1360,800,'rifle',60),enemy('f',1375,833,'rifle',60)]
 ];
 s.enemies=[trigger,...groups.flat()];s.shots=[bullet(s,trigger,2)];tick(s,1.1);
 assert.ok(groups.slice(0,2).flat().every(e=>e.dead));assert.ok(groups[2].every(e=>!e.dead));
 assert.equal(s.stats.payloadRelays,1);assert.equal(s.stats.payloadBursts,1);assert.equal(w.payload,0);
 assert.equal(takeEvents(s).filter(event=>event==='payload-arrival').length,1);
});
test('a relay that bursts against cover has no contact accent',()=>{
 const s=quiet();
 s.blocks=[{x:924,y:750,w:40,h:100,hp:-1}];
 s.shots=[{...bullet(s,{id:'target',x:915,y:800},80),vx:700,rocket:true,radius:130,source:'payload',relay:true}];
 step(s,dt);
 const burst=s.effects.find(effect=>effect.type==='payload-impact');
 assert.ok(burst);
 assert.equal(burst.relayArrival,undefined);
 assert.ok(!takeEvents(s).includes('payload-arrival'));
});
test('a conductive relay prefers the unhit third pack and can leave the impact pack',()=>{
 for(const scenario of ['open','blocked','legacy','retarget','mortar']){
  const s=quiet(),w=s.weapons[0],legacy=scenario==='legacy';
  const blocked=scenario==='blocked',fallback=blocked||legacy;
  if(legacy)s.balanceRevision='b31-harbor-counterattack';
  Object.assign(w,{level:6,evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0},payload:9});
  const unit=(id,x,y,hp,waveGroup)=>({...enemy(id,x,y,'rifle',hp),waveGroup,
   ...(legacy?{}:{wavePulse:4})});
  const origin=unit('origin',800,800,1000,16);
  const impact=unit('impact',980,800,60,17),wing=unit('wing',1008,834,60,17);
  const survivor=unit('survivor',1045,800,1000,17);
  const third=unit('third',1190,800,60,18),partner=unit('partner',1215,835,60,18);
  if(scenario==='mortar'){
   s.player.y=900;
   Object.assign(third,{x:1290,type:'mortar'});partner.x=1315;
   const {radius:r,warning:duration}=CONDUIT_MORTAR;
   s.hazards=[{x:800,y:800,r,timer:duration,duration,conduitGun:third.id,fromX:third.x,fromY:third.y}];
  }
  s.enemies=[origin,impact,wing,survivor,third,partner];
  if(blocked)s.blocks=[{x:1110,y:755,w:42,h:105,hp:-1}];
  s.shots=[bullet(s,origin,2)];
  for(let i=0;i<30&&!s.stats.payloadRelays;i++)step(s,dt);
  const relay=s.shots.find(q=>q.relay);
  assert.equal(relay?.target,fallback?origin.id:third.id);
  assert.equal(relay.avoidGroup,fallback?null:impact.waveGroup);
  assert.equal(!!s.effects.find(f=>f.type==='payload-relay')?.thirdPack,!fallback);
  const resumed=restore(snapshot(s));
  if(scenario==='retarget'){
   Object.assign(resumed.enemies.find(e=>e.id===third.id),{hp:0,dead:true});
   step(resumed,dt);
   assert.equal(resumed.shots.find(q=>q.relay)?.target,partner.id);
  }
  tick(resumed,.8);
  assert.equal(resumed.stats.payloadRelays,1);
  assert.equal(resumed.enemies.some(e=>e.id===third.id&&!e.dead),fallback);
  assert.equal(resumed.enemies.some(e=>e.id===partner.id&&!e.dead),fallback);
  assert.equal(resumed.stats.conduitMortarCuts,scenario==='mortar'?1:undefined);
 }
});
test('a conductive sortie stages a single marked mortar while its round is visibly locked on the pilot',()=>{
 const s=quietOperation();
 Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing'});
 s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:h:r'));
 tick(s,.72);
 const cue=conduitMortarCue(s);
 assert.equal(cue.gun.type,'mortar');
 assert.equal(cue.round.duration,CONDUIT_MORTAR.warning);
 assert.equal(cue.round.conduitGun,cue.gun.id);
 assert.deepEqual([cue.round.x,cue.round.y],[s.player.x,s.player.y]);
 assert.equal(cue.safe,false);
 assert.equal(s.enemies.filter(e=>e.showcase==='fusion').length,12);
 assert.equal(s.powerWave.remaining,48);
 s.player.hp=999;s.player.maxHp=999;
 tick(s,4);
 assert.equal(s.enemies.filter(e=>e.showcase==='fusion'&&e.type==='mortar').length,1);
});
test('a charged transfer interrupts only its live marked round after the pilot escapes with a clear shot',()=>{
 const setup=(y,wall=false)=>{
  const s=quietOperation(),contact=enemy('contact',855,800,'rifle',1000);
  Object.assign(s.weapons[0],{level:6,evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0},payload:9});
  const gun={...enemy('marked',1185,800,'mortar',45),waveGroup:18,wavePulse:4};
  s.enemies=[contact,gun];s.shots=[bullet(s,contact,1)];s.player.y=y;
  const {radius:r,warning:duration}=CONDUIT_MORTAR;
  s.hazards=[{x:800,y:800,r,duration,timer:duration,conduitGun:gun.id,fromX:gun.x,fromY:gun.y},{x:850,y:700,r:48,timer:2}];
  if(wall)s.blocks=[{x:910,y:856,w:80,h:26,hp:-1}];
  return s;
 };
 const inside=setup(800),blocked=setup(900,true),outside=setup(900);
 for(const s of [inside,blocked]){
  step(s,dt);
  assert.ok(!s.shots.some(q=>q.conduitGun));
  tick(s,1.4);
  assert.equal(s.stats.conduitMortarCuts,undefined);
 }
 assert.equal(inside.stats.damageTaken,14);assert.equal(blocked.stats.damageTaken,0);
 step(outside,dt);
 const shot=outside.shots.find(q=>q.conduitGun);
 assert.equal(shot?.target,'marked');
 assert.equal(shot.wavePulse,4);
 const resumed=restore(snapshot(outside)),late=restore(snapshot(outside));
 late.hazards[0].timer=.1;
 tick(resumed,.6);tick(late,.6);
 assert.equal(resumed.stats.conduitMortarCuts,1);
 assert.deepEqual(resumed.hazards.map(h=>h.x),[850]);
 assert.equal(late.stats.conduitMortarCuts,undefined);
 assert.ok(resumed.effects.some(f=>f.type==='barrage-cancel'&&f.conduitCut));
});
test('first fusion primes the launcher and stages three legal packs when there is room',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:4,branch:'ricochet'});s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing'});s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:h:r'));assert.equal(s.weapons[0].payload,RULES.fusion.hitsPerPayload);
 const resumed=restore(snapshot(s));tick(resumed,.72);
 const groups=[...new Set(resumed.enemies.map(e=>e.waveGroup))];
 assert.deepEqual(groups.map(id=>resumed.enemies.filter(e=>e.waveGroup===id).length),[4,4,4]);assert.ok(groups.every(Number.isInteger));assert.equal(resumed.powerWave.remaining,48);
 assert.ok(resumed.enemies.every(e=>Math.hypot(e.x-resumed.player.x,e.y-resumed.player.y)>150));
 const average=id=>{
  const pack=resumed.enemies.filter(e=>e.waveGroup===id);
  return {x:pack.reduce((sum,e)=>sum+e.x,0)/pack.length,y:pack.reduce((sum,e)=>sum+e.y,0)/pack.length};
 };
 const spacing=()=>{const a=average(groups[0]),b=average(groups[1]);return Math.hypot(a.x-b.x,a.y-b.y);};
 const before=spacing(),start=average(groups[0]);
 tick(resumed,.76);
 assert.ok(before>152);
 assert.ok(Math.abs(spacing()-before)<.001);
 const end=average(groups[0]);
 assert.ok(Math.hypot(end.x-start.x,end.y-start.y)>40);
});
test('evolved sweeping fire leaves a wake on the route while focused fire builds a stronger burn',()=>{
 const fixture=branch=>{const s=quiet();s.weapons=[{...makeWeapon('f'),uid:'flame',cd:0,level:6,evolved:true,branch}];s.enemies=[enemy('guard',970,800,'rifle',1000)];step(s,dt,{x:1,y:0});return s;};
 const sweep=fixture('trail'),jet=fixture('focused'),patch=sweep.zones[0];
 assert.equal(patch.source,'wake');assert.equal(patch.x,800);assert.ok(patch.x<sweep.player.x);assert.equal(patch.r,INFERNO_WAKE.radius);
 assert.equal(jet.zones.length,0);assert.ok(jet.enemies[0].burnDps>sweep.enemies[0].burnDps);
 const victim=enemy('crossing',patch.x,patch.y+50,'rifle',10);sweep.enemies.push(victim);sweep.weapons[0].cd=999;tick(sweep,.3);assert.equal(sweep.stats.wakeKills,1);
 assert.ok(sweep.effects.some(f=>f.type==='kill'&&f.wake&&f.x===victim.x&&f.y===victim.y));
 assert.ok(takeEvents(sweep).includes('wake-kill'));
});
test('Inferno wake spacing follows movement through empty ground and never builds against a wall',()=>{
 const s=quiet();s.weapons=[{...makeWeapon('f'),uid:'flame',cd:999,level:6,evolved:true,branch:'trail'}];
 s.blocks=[{x:816,y:730,w:48,h:130,hp:-1}];
 tick(s,.5,{x:1,y:0});
 assert.equal(s.player.x,800);assert.equal(s.zones.length,0);
 s.blocks=[];tick(s,.45,{x:1,y:0});
 assert.equal(s.zones.length,1);assert.equal(s.zones[0].x,800);
 tick(s,1.7,{x:1,y:0});
 assert.equal(s.zones.length,INFERNO_WAKE.limit);
 assert.ok(s.zones.every((z,i)=>!i||z.x-s.zones[i-1].x>=INFERNO_WAKE.spacing));
 assert.equal(s.weapons[0].shots,0);
 tick(s,2.4);assert.equal(s.zones.length,0);
});
test('linked Inferno wakes flash once when two groups enter the connected ground',()=>{
 const arena=()=>{
  const s=quiet();
  s.weapons=[{...makeWeapon('f'),uid:'trail',level:6,branch:'trail',evolved:true,cd:999}];
  s.zones=[{x:920,y:800,tick:.01},{x:1016,y:800,tick:.24}].map(point=>({
   ...point,r:INFERNO_WAKE.radius,dps:INFERNO_WAKE.dps,life:2,source:'wake',owner:'trail'
  }));
  s.enemies=[enemy('a',910,800,'rifle',28),enemy('b',1026,800,'rifle',28),enemy('overlap',960,810,'rifle',100)];
  return s;
 };
 const s=arena();
 step(s,dt);
 assert.equal(s.stats.wakeFlashes,1);
 assert.equal(s.stats.wakeFlashKills,2);
 assert.equal(s.stats.wakeKills,undefined);
 assert.equal(s.enemies.find(e=>e.id==='overlap').hp,44);
 assert.ok(s.zones.every(z=>z.flashed));
 const pulse=s.effects.find(f=>f.type==='wake-flash');
 assert.deepEqual([pulse.x,pulse.y,pulse.x2,pulse.y2],[920,800,1016,800]);
 const resumed=restore(snapshot(s));
 resumed.enemies=[enemy('second-a',910,800,'rifle',100),enemy('second-b',1026,800,'rifle',100)];
 tick(resumed,.26);
 assert.equal(resumed.stats.wakeFlashes,1);
 assert.equal(resumed.stats.wakeFlashKills,2);
 const one=arena(),blocked=arena(),swapped=arena();
 one.enemies=one.enemies.filter(e=>e.id==='overlap');
 blocked.blocks=[{x:968,y:760,w:16,h:80,hp:-1}];
 swapped.weapons[0].branch='focused';
 for(const other of [one,blocked,swapped]){
  step(other,dt);
  assert.equal(other.stats.wakeFlashes,undefined);
  assert.ok(other.zones.every(z=>!z.flashed));
 }
});
test('assembly progress distinguishes a ready recipe from an already completed weapon',()=>{
 const s=quiet();assert.ok(buildPaths(s).every(p=>!p.ready&&!p.complete));s.weapons[0].level=6;s.weapons[0].branch='ricochet';s.modules=[{id:'ricochet',rank:2}];assert.ok(buildPaths(s).some(p=>p.ready&&p.title.includes('사중')));action(s,'gear');choose(s,'evolve:h');assert.ok(buildPaths(s).some(p=>p.complete&&p.title.includes('사중')));assert.ok(buildPaths(s).every(p=>!p.ready));
});
test('workshop explains permit shortage and blocks an identical installed fusion',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:4,branch:'homing'});
 s.modules=[{id:'coil',rank:2}];s.tuning=0;
 const fusion=()=>buildPaths(s).find(path=>path.id==='fusion:h:r');
 assert.equal(fusion().status,'permit');assert.equal(fusion().missing,'조율권 1개');
 s.tuning=1;s.weapons.unshift({...makeWeapon('h'),uid:'fused',level:6,branch:'ricochet',evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0}});
 assert.equal(fusion().status,'blocked');assert.ok(!assemblyOptions(s).some(card=>card.id===fusion().id));
 s.weapons[1].branch='grenade';
 assert.equal(fusion().status,'ready');assert.ok(assemblyOptions(s).some(card=>card.id===fusion().id));
});
test('growth preview predicts the exact branch or rank without mutating the run',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:3});
 s.weapons.push({...makeWeapon('f'),uid:'flame',level:5,branch:'trail'});
 s.modules=[{id:'catalyst',rank:3}];s.phase='choice';s.choice={type:'level'};
 const rank=weapon=>({id:`rank:${weapon}`,kind:'rank',weapon});
 const [machine,flame]=s.choices=[rank('h'),rank('f')];const before=snapshot(s);
 assert.equal(growthForecast(s,machine).text,'유탄 급탄 선택 시 열압 연계 발동');
 assert.equal(growthForecast(s,machine,{branch:'grenade'}).text,'열압 연계 발동');
 assert.notEqual(growthForecast(s,machine,{branch:'ricochet'})?.kind,'ready');
 assert.equal(growthForecast(s,flame).text,'인페르노 조립 가능');
 assert.deepEqual(snapshot(s),before);
 assert.ok(choose(s,flame.id));assert.ok(assemblyOptions(s).some(card=>card.id==='evolve:f'));
 action(s,'gear');const repair=s.choices.find(card=>card.kind==='repair');
 assert.equal(growthForecast(s,repair).text,'조율권을 쓰면 인페르노 대기');
});
test('rocket branch and refit previews identify the actual fusion and its next action',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:3});
 s.modules=[{id:'coil',rank:2}];s.phase='choice';s.choice={type:'level'};
 const [rank]=s.choices=[{id:'rank:r',kind:'rank',weapon:'r'}],before=snapshot(s);
 assert.equal(growthForecast(s,rank).text,'두 분화 모두 H+R 합체 가능');
 const tracked=branchBuildPreview(s,rank,'homing'),ignition=branchBuildPreview(s,rank,'incendiary');
 assert.equal(tracked.title,'전도 격발망 H+R');
 assert.match(tracked.payoff,/추적탄.*연쇄/);
 assert.equal(ignition.title,'점화 격발망 H+R');
 assert.match(ignition.payoff,/회피 유폭/);
 assert.equal(ignition.status,'ready');
 assert.deepEqual(snapshot(s),before);
 assert.ok(choose(s,rank.id,{branch:'incendiary'}));
 s.phase='choice';s.choice={type:'raid-reward'};
 const [refit]=s.choices=[{id:'refit:field',kind:'refit'}];
 assert.equal(branchBuildPreview(s,refit,'homing',{weapon:'r'}).title,tracked.title);
 s.tuning=0;
 assert.equal(branchBuildPreview(s,refit,'homing',{weapon:'r'}).need,'필요 · 조율권 1개');
});
test('assembly previews consumed weapons and competing permits before committing',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:6,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:6,branch:'incendiary'},
  {...makeWeapon('f'),uid:'flame',level:6,branch:'focused'});
 s.modules=[{id:'coil',rank:2},{id:'ricochet',rank:2},{id:'catalyst',rank:2}];
 action(s,'gear');
 const machine=s.choices.find(c=>c.id==='evolve:h'),fusion=s.choices.find(c=>c.id==='fusion:h:r');
 fusion.title='전도 격발망 H+R'; // An older checkpoint may still contain this title.
 const before=snapshot(s),detail=choiceDetails(s,fusion);
 assert.equal(detail.title,'점화 격발망 H+R');
 assert.equal(detail.consequence[0],'현재 H·R 단일 진화 포기');
 assert.match(detail.consequence.at(-1),/조율권 소진.*압축 인페르노.*대기/);
 assert.equal(choiceDetails(s,machine).consequence[0],'현재 H로 H+R 합체 불가');
 assert.deepEqual(snapshot(s),before);
 const heat=restore(before);
 heat.weapons[0].branch='grenade';heat.weapons.pop();
 assert.equal(buildPaths(heat).find(path=>path.id==='heat').status,'ready');
 assert.ok(choiceDetails(heat,fusion).consequence.includes('열압 연계 재료 부족'));
 heat.modules.find(m=>m.id==='catalyst').rank=3;
 assert.ok(choiceDetails(heat,fusion).consequence.includes('열압 연계 해제'));
 s.tuning=2;
 assert.deepEqual(choiceDetails(s,fusion).consequence,['현재 H·R 단일 진화 포기']);
 assert.ok(choose(s,fusion.id));
 assert.equal(buildPaths(s).find(p=>p.id.startsWith('installed:')).title,detail.title);
 assert.ok(assemblyOptions(s).some(c=>c.title==='압축 인페르노'));
});
test('replacing a full module slot previews the recipe gained and the recipe lost',()=>{
 const s=quiet();Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:4,branch:'homing'},
  {...makeWeapon('f'),uid:'flame',level:6,branch:'trail'});
 s.modules=[{id:'catalyst',rank:2},{id:'magnet',rank:1},{id:'ricochet',rank:1},{id:'overcharger',rank:1}];
 s.phase='choice';s.choice={type:'armory'};
 const [coil]=s.choices=[{id:'module:coil',kind:'module',module:'coil',rank:2}];
 assert.equal(growthForecast(s,coil),null);
 assert.equal(growthForecast(s,coil,{slot:0}).text,'전도 격발망 H+R 조립 가능 · 인페르노 · 열압 연계 대기');
 assert.equal(growthForecast(s,coil,{slot:1}).text,'전도 격발망 H+R 조립 가능');
 s.modules[0].rank=3;
 assert.equal(growthForecast(s,coil,{slot:0}).text,'전도 격발망 H+R 조립 가능 · 인페르노 대기 · 열압 연계 해제');
});
test('same-seed ordinary inputs and checkpoint restoration produce identical continuation',()=>{
 const s=createRun(71);tick(s,1,{x:1,y:-1});takeEvents(s);const r=restore(snapshot(s));tick(s,.8,{x:-1,y:0});tick(r,.8,{x:-1,y:0});assert.deepEqual(snapshot(s),snapshot(r));
});
test('pause and every choice freeze attacks, clocks, carrier progress and charge',()=>{
 const s=createRun();pause(s);const before=snapshot(s);tick(s,2);assert.deepEqual(snapshot(s),before);resume(s);supply(s);const chosen=snapshot(s);tick(s,2);assert.deepEqual(snapshot(s),chosen);
});
test('first supplies show different new guns and keep an owned investment and useful module',()=>{
 const offers=new Set();for(const seed of [17,71,109,214,357]){const s=quiet();s.seed=seed;s.rng.supply=seed;const a=supply(s),first=a.find(c=>c.kind==='gun');assert.ok(first);assert.ok(a.some(c=>c.kind==='rank'));assert.ok(a.some(c=>c.kind==='module'));offers.add(first.weapon);choose(s,a.find(c=>c.kind==='module').id);const b=supply(s,'supply-b').find(c=>c.kind==='gun');assert.ok(b);assert.notEqual(b.weapon,first.weapon);}assert.equal(offers.size,2);
});
test('L4 specialization is mandatory and a rejected choice mutates nothing',()=>{
 const s=quiet();s.weapons[0].level=3;supply(s);const before=snapshot(s);assert.equal(choose(s,'rank:h'),false);assert.deepEqual(snapshot(s),before);assert.ok(choose(s,'rank:h',{branch:'grenade'}));assert.equal(s.weapons[0].branch,'grenade');
});
test('the free level-six doctrine choice cannot consume a level before it is valid',()=>{
 const s=quiet();s.level=6;s.pendingLevels=1;step(s,dt);const before=snapshot(s),c=s.choices.find(c=>c.kind==='rank');assert.equal(choose(s,c.id),false);assert.deepEqual(snapshot(s),before);assert.ok(choose(s,c.id,{doctrine:'quick'}));assert.equal(s.player.doctrine,'quick');assert.ok(s.player.branchChosen);
});
test('empty-slot equip preserves H, while opening refit preserves investment and reselects specialization',()=>{
 const s=quiet();const c=supply(s).find(c=>c.kind==='gun');assert.ok(choose(s,c.id,{slot:-1}));assert.equal(s.weapons.length,2);assert.equal(s.weapons[0].id,'h');
 const a=quiet();a.weapons[0].level=5;a.weapons[0].branch='ricochet';const n=supply(a).find(c=>c.kind==='gun'),before=snapshot(a);assert.equal(choose(a,n.id,{slot:0}),false);assert.deepEqual(snapshot(a),before);assert.ok(choose(a,n.id,{slot:0,branch:n.weapon==='r'?'homing':'trail'}));assert.equal(a.weapons[0].level,5);assert.equal(a.refits,0);
});
test('module swapping needs an explicit slot and max/unique modules cannot be upgraded',()=>{
 const s=quiet();s.modules=[{id:'coil',rank:1},{id:'catalyst',rank:1},{id:'magnet',rank:1},{id:'overcharger',rank:1}];s.phase='choice';s.choice={type:'armory'};s.choices=[{id:'module:ricochet',kind:'module',module:'ricochet',rank:2}];const before=snapshot(s);assert.equal(choose(s,'module:ricochet'),false);assert.deepEqual(snapshot(s),before);assert.ok(choose(s,'module:ricochet',{slot:0}));assert.equal(s.modules[0].rank,2);
});
test('initial tuning can finish H before a boss, but the same token cannot finish twice',()=>{
 const s=quiet();s.weapons[0].level=6;s.weapons[0].branch='ricochet';s.modules=[{id:'ricochet',rank:2}];assert.ok(action(s,'gear'));assert.ok(choose(s,'evolve:h'));assert.equal(s.tuning,0);assert.ok(s.weapons[0].evolved);assert.ok(s.powerWave);action(s,'gear');assert.equal(s.choices.some(c=>c.kind==='evolve'),false);
});
test('fusion retains H grammar, R specialization and overflow while freeing one slot',()=>{
 const s=quiet();s.weapons[0].level=5;s.weapons[0].branch='grenade';s.weapons.push({...makeWeapon('r'),uid:'test-r',level:4,branch:'incendiary'});s.modules=[{id:'coil',rank:2},{id:'catalyst',rank:1}];action(s,'gear');assert.ok(choose(s,'fusion:h:r'));assert.equal(s.weapons.length,1);assert.equal(s.weapons[0].id,'h');assert.equal(s.weapons[0].branch,'grenade');assert.equal(s.weapons[0].fusion.branch,'incendiary');assert.equal(s.weapons[0].fusion.overflow,1);assert.equal(s.modules.length,2);
});
test('synergy completion uses a token to tune a module without forcing a fusion',()=>{
 const s=quiet();s.weapons[0].level=4;s.weapons[0].branch='grenade';s.weapons.push({...makeWeapon('f'),uid:'test-f',level:4,branch:'trail'});s.modules=[{id:'catalyst',rank:2}];action(s,'gear');assert.ok(choose(s,'tune:catalyst'));assert.equal(s.stats.completedBuild.kind,'synergy');assert.equal(s.weapons.length,2);assert.equal(s.tuning,0);
});
test('a utility module or a lone incendiary weapon cannot masquerade as heat synergy',()=>{
 const s=quiet();s.weapons[0].level=4;s.weapons[0].branch='ricochet';s.weapons.push({...makeWeapon('r'),uid:'second',level:4,branch:'homing'});s.modules=[{id:'magnet',rank:2}];action(s,'gear');choose(s,'tune:magnet');assert.equal(s.stats.completedBuild,null);assert.equal(s.powerWave,null);
 const a=quiet();a.weapons=[{...makeWeapon('r'),uid:'burn-and-blast',level:4,branch:'incendiary'}];a.modules=[{id:'catalyst',rank:3}];assert.ok(!buildPaths(a).find(p=>p.title.includes('열압')).complete);
});
test('refresh preserves finite controls and banish replaces only the selected slot',()=>{
 const s=quiet();supply(s);assert.ok(reroll(s));assert.equal(s.rerolls,1);const c=s.choices.find(c=>c.kind==='module');assert.ok(c);const other=s.choices.filter(x=>x!==c);assert.ok(banishOptions(s).some(x=>x.id===c.id));assert.ok(banish(s,c.id));assert.ok(s.excluded.includes(c.module));assert.equal(s.banishes,0);for(const a of other)assert.ok(s.choices.some(b=>JSON.stringify(a)===JSON.stringify(b)));assert.ok(s.choices.some(x=>x.kind==='module'));assert.ok(!s.choices.some(x=>x.id===c.id));
});
test('the first two new-gun opportunities cannot be eliminated by banish',()=>{const s=quiet();supply(s);const c=s.choices.find(c=>c.kind==='gun');assert.equal(banish(s,c.id),false);assert.equal(s.banishes,1);});
test('module-crate refresh and banish preserve its quality and upgrade amount',()=>{
 const s=quiet();s.weapons[0].level=4;s.weapons[0].branch='grenade';s.weapons.push({...makeWeapon('f'),uid:'fire',level:4,branch:'trail'});s.phase='choice';s.choice={type:'armory',quality:'rare'};s.choices=[{id:'module:magnet',kind:'module',module:'magnet',rank:2}];assert.ok(banish(s,'module:magnet'));assert.equal(s.choices[0].rank,2);assert.ok(reroll(s));assert.equal(s.choice.quality,'rare');assert.ok(s.choices.filter(c=>c.kind==='module').every(c=>c.rank===2));assert.equal(s.rerolls,1);assert.equal(s.banishes,0);
});
test('wager start persists an actual escrow and deterministic result through restoration',()=>{
 const s=quiet();supply(s,'arsenal');const old=snapshot(s.choices);assert.ok(action(s,'raid:armored'));assert.equal(s.raid.target.hp,4200);assert.deepEqual(s.raid.wagerCards,old);takeEvents(s);const r=restore(snapshot(s));tick(s,1,{x:.5,y:0});tick(r,1,{x:.5,y:0});assert.deepEqual(snapshot(s),snapshot(r));
});
test('both convoy contracts start near every crate source and clear mirrored cover along the whole lane',()=>{
 for(const seed of [16,17,18,19]){
  for(const [front,siteId] of [[0,'arsenal'],[1,'arsenal'],[2,'arsenal'],[2,'port-control']]){
   const s=createOperation(seed);
   Object.assign(s,regionLayout(mapSeed(seed,front),front));s.operation.region=front;
   const site=s.sites.find(n=>n.id===siteId);
   Object.assign(s.player,{x:site.x,y:site.y});
   s.phase='choice';s.choice={type:'armory',quality:'rare',siteId};
   for(const contract of ['light','armored']){
    const r=snapshot(s),route=raidRoute(r,contract),[start]=route;
    assert.ok(Math.hypot(start.x-site.x,start.y-site.y)<240);
    const clear=(p,margin)=>r.blocks.every(b=>p.x+margin<=b.x||p.x-margin>=b.x+b.w||p.y+margin<=b.y||p.y-margin>=b.y+b.h);
    for(const [i,a] of route.slice(0,-1).entries()){
     const b=route[i+1],samples=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/4);
     for(let j=0;j<=samples;j++){
      const f=j/samples;
      assert.ok(clear({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f},45),`${seed} ${front} ${siteId} ${contract} segment ${i}`);
     }
    }
    assert.ok(action(r,`raid:${contract}`));assert.deepEqual(r.raid.route,route);
    assert.equal(raidOnNose(r),contract==='armored');
    const escorts=r.enemies.filter(e=>e.cohort==='raid');
    assert.equal(escorts.length,5);
    assert.ok(escorts.every(e=>clear(e,e.r)&&Math.hypot(e.x-r.player.x,e.y-r.player.y)>=105));
   }
  }
 }
});
test('convoy armor reads the arriving bullet angle and a frontal collision can hurt',()=>{
 const s=quiet();supply(s,'arsenal');assert.ok(action(s,'raid:armored'));s.enemies=[];
 const shot=(r,angle)=>{
  const target=r.raid.target,x=Math.cos(angle),y=Math.sin(angle);
  r.shots=[{...bullet(r,target),x:target.x+x*44,y:target.y+y*44,vx:-700*x,vy:-700*y}];
  step(r,dt);
 };
 const front=snapshot(s),flank=snapshot(s);
 shot(front,front.raid.target.aim);shot(flank,flank.raid.target.aim+Math.PI/2);
 assert.equal(front.raid.target.hp,4150);assert.equal(flank.raid.target.hp,4100);
 assert.ok(takeEvents(front).includes('armor-impact'));assert.ok(!takeEvents(flank).includes('armor-impact'));
 const {x,y,aim}=s.raid.target;
 Object.assign(s.player,{x:x+Math.cos(aim)*44,y:y+Math.sin(aim)*44});
 const hp=s.player.hp;step(s,dt);
 assert.equal(s.player.hp,hp-RULES.raidContracts.armored.contactDamage);
});
test('an in-flight b24 convoy resumes its saved route and wager',()=>{
 const s=quiet();supply(s,'arsenal');assert.ok(action(s,'raid:light'));
 s.balanceRevision='b24-harbor-counterplay';
 s.raid.route=[{x:340,y:470},{x:630,y:300},{x:1000,y:470},{x:1340,y:700}];
 s.raid.progress=s.raid.maxProgress*.72;Object.assign(s.raid.target,{x:1080,y:525});delete s.raid.segment;
 pause(s);const resumed=restore(snapshot(s));
 assert.deepEqual(resumed.raid.route,s.raid.route);
 assert.deepEqual(resumed.raid.wagerCards,s.raid.wagerCards);
 assert.deepEqual(raidAhead(resumed.raid),[resumed.raid.target,resumed.raid.route[3]]);
 resume(resumed);step(resumed,dt);
 assert.ok(resumed.raid.progress>s.raid.progress);assert.equal(resumed.raid.segment,2);
});
test('checkpoint rejects incomplete convoy display or reward data before resuming',()=>{
 const s=quiet();supply(s,'arsenal');assert.ok(action(s,'raid:light'));
 for(const corrupt of [r=>delete r.target.maxHp,r=>delete r.wager,r=>r.quality='missing',r=>r.target.aim='invalid']){
  const broken=snapshot(s);corrupt(broken.raid);
  assert.throws(()=>restore(broken),/체크포인트/);
 }
});
test('a courier that crosses its exit cannot be killed by a later collision in that tick',()=>{
 const s=quiet();supply(s,'arsenal');action(s,'raid:light');s.raid.progress=s.raid.maxProgress-.1;s.shots=[bullet(s,s.raid.target,9999)];step(s,dt);assert.equal(s.raid.state,'failed');assert.equal(s.stats.raidFailed,1);assert.equal(s.stats.raidSuccess,0);
});
test('withdrawal loses only the offered crate and leaves escort pressure, not a free screen wipe',()=>{
 const s=quiet();supply(s,'arsenal');action(s,'raid:light');const count=s.enemies.length,weapons=snapshot(s.weapons),hp=s.player.hp;assert.ok(action(s,'withdraw'));assert.deepEqual(s.weapons,weapons);assert.equal(s.enemies.length,count);assert.equal(s.player.hp,hp);assert.ok(s.raidUsed);
});
test('secondary electric kills cannot recursively charge themselves or double-count a death',()=>{
 const s=quiet();s.coil=17;s.modules=[{id:'coil',rank:1}];s.enemies=[enemy('a',900,800,'rifle',1),enemy('b',920,800,'rifle',1),enemy('c',940,800,'rifle',1)];s.shots=[bullet(s,s.enemies[0])];step(s,dt);assert.equal(s.stats.kills,3);assert.equal(s.stats.coilBursts,1);assert.equal(s.stats.score,30);
});
test('boss burn wears off and damages the real body rather than a temporary target copy',()=>{
 const s=quiet();s.stage='boss';s.boss.active=true;s.boss.mode='recover';s.boss.timer=999;s.boss.x=1000;s.boss.y=800;s.boss.burn=1;s.boss.burnTick=.5;s.boss.burnDps=6;const hp=s.boss.hp;tick(s,1.2);assert.ok(s.boss.hp<hp);assert.ok(s.boss.burn<=0);const after=s.boss.hp;tick(s,.5);assert.equal(s.boss.hp,after);
});
test('D1 completion in the same tick as pilot death preserves its earned record',()=>{
 const s=quiet();s.stage='holdout';s.clearPressure=0;s.player.hp=1;const e=enemy('officer',900,800,'officer',1);s.enemies=[e];s.challenge={state:'active',targets:[e.id]};s.shots=[bullet(s,e)];s.enemyShots=[{x:800,y:800,vx:0,vy:0,life:1,r:5}];step(s,dt);assert.equal(s.phase,'result');assert.equal(s.result.won,false);assert.equal(s.result.stats.challenge,1);assert.equal(s.result.score,600);
});
test('boss and pilot simultaneous death earns kill credit but cannot revive or extract',()=>{
 const s=quiet();s.player.hp=1;s.stage='boss';s.boss.active=true;s.boss.x=1000;s.boss.y=800;s.boss.hp=1;s.shots=[bullet(s,s.boss)];s.enemyShots=[{x:800,y:800,vx:0,vy:0,life:1,r:5}];step(s,dt);assert.ok(s.stats.bossKilled);assert.equal(s.phase,'result');assert.equal(s.result.won,false);assert.equal(s.player.hp,0);assert.equal(s.stats.score,1000);
});
test('living extraction grants completion score once and result cannot resume',()=>{
 const s=quiet();s.stats.bossKilled=true;s.stats.score=1000;assert.ok(finish(s,true));assert.equal(s.result.score,4000);assert.equal(finish(s,true),false);assert.equal(s.result.score,4000);const raw=snapshot(s);tick(s,2);resume(s);assert.deepEqual(snapshot(s),raw);
});
test('field guards reserve slots and never auto-award a supply at the population cap',()=>{
 const s=quiet(),node=s.sites[0];node.state='waiting';s.player.x=node.x;s.player.y=node.y;s.enemies=Array.from({length:160},(_,i)=>enemy(`ambient-${i}`,1400,100));step(s,dt);assert.equal(node.state,'active');assert.equal(s.enemies.filter(e=>e.siteId===node.id&&!e.dead).length,6);assert.notEqual(s.phase,'choice');assert.ok(s.enemies.length<=160);
});
test('failed saves do not mutate the current profile and retry settles a result once',async()=>{
 const mem=memory(),store=createStore(mem),s=quiet();await store.commit(beginProfile(store.get(),s));s.stats.bossKilled=true;finish(s,true);const next=settleProfile(store.get(),s);mem.setFail(true);await assert.rejects(store.commit(next));assert.equal(store.get().records.score,0);assert.ok(store.get().active);mem.setFail(false);await store.commit(next);assert.equal(store.get().records.score,3000);assert.equal(store.get().active,null);const again=settleProfile(store.get(),s);assert.equal(again.recent.length,1);assert.equal(again.records.score,3000);
});
test('stale tabs are rejected distinctly so the UI can reload the newer active run',async()=>{
 const mem=memory(),a=createStore(mem),b=createStore(mem);await a.commit(beginProfile(a.get(),createRun(17)));await assert.rejects(b.commit(beginProfile(b.get(),createRun(71))),e=>e.code==='CONFLICT');const newest=createStore(mem);assert.equal(newest.get().active.run.seed,17);
});
test('prototype storage never touches the legacy wallet or gameplay checkpoint',async()=>{
 const mem=memory();mem.values.set('operation-breakwater-profile-v1','legacy-data');const store=createStore(mem);await store.commit(beginProfile(store.get(),createRun()));assert.equal(mem.values.get('operation-breakwater-profile-v1'),'legacy-data');assert.ok(mem.values.has(STORAGE_KEY));assert.equal(store.get().wallet,undefined);
});
test('ordinary input pilots can complete three distinct investment paths',()=>{
 const runs=['single','fusion','fire'].map(p=>pilot(17,p));assert.ok(runs.every(r=>r.won&&!r.stalled));assert.ok(runs[0].weapons.some(w=>w.evolved&&!w.fusion));assert.ok(runs[1].weapons.some(w=>w.fusion));assert.ok(runs[2].weapons.some(w=>w.id==='f'));assert.ok(runs[2].modules.some(m=>m.id==='catalyst'&&m.rank===3));
});
test('malformed pending choices and duplicate unique modules fail restoration without silently resetting records',()=>{
 const s=quiet();supply(s);s.choices=[{id:'invalid',kind:'unknown'}];assert.throws(()=>restore(s));const a=quiet();a.modules=[{id:'overcharger',rank:3}];assert.throws(()=>restore(a));const p=emptyProfile();p.records.score='invalid';assert.throws(()=>parseProfile(JSON.stringify(p)));
});
test('broken terminal and impossible assembly checkpoints are rejected before rendering',()=>{
 const s=quiet();s.phase='result';s.result=null;assert.throws(()=>restore(s));const a=quiet();a.phase='choice';a.choice={type:'assembly'};a.choices=[{id:'evolve:h',kind:'evolve',weapon:'h',title:'invalid'}];assert.throws(()=>restore(a));a.choices.push({id:'back',kind:'back',title:'back'});assert.throws(()=>restore(a));action(quiet(),'gear');
});

function raidLoot(contract='light',configure=()=>{}){
 const s=quiet();configure(s);supply(s,'arsenal');action(s,`raid:${contract}`);s.raid.target.hp=1;s.shots=[bullet(s,s.raid.target,10000)];step(s,dt);assert.equal(s.choice.type,'raid-reward');return s;
}
test('successful contracts keep distinct workshop and completion roles through reroll and restoration',()=>{
 const configure=s=>{s.weapons[0].level=4;s.weapons[0].branch='grenade';s.weapons.push({...makeWeapon('f'),uid:'fire',level:4,branch:'trail'});};
 const light=raidLoot('light',configure);assert.ok(light.choices.some(c=>c.kind==='refit'));takeEvents(light);const saved=restore(snapshot(light));assert.ok(reroll(light));assert.ok(reroll(saved));assert.deepEqual(snapshot(light),snapshot(saved));assert.ok(light.choices.some(c=>c.kind==='refit'));assert.equal(light.choice.contract,'light');
 const armor=raidLoot('armored',configure),quality=armor.choice.quality;assert.ok(armor.choices.some(c=>c.support&&['coil','catalyst'].includes(c.module)));assert.ok(!armor.choices.some(c=>c.kind==='refit'));reroll(armor);assert.equal(armor.choice.quality,quality);assert.ok(armor.choices.some(c=>c.support));
 const early=raidLoot('light');assert.ok(early.choices.some(c=>c.kind==='rank'));assert.ok(!early.choices.some(c=>c.kind==='refit'));
});
function salvageArmory(guns,modules,{tuning=1,excluded=[]}={}){
 const s=createOperation(27,[],null,null,'fio','standard');
 s.sites.forEach(site=>site.state='done');
 s.weapons=guns.map(([id,level,branch])=>({...makeWeapon(id),uid:`test-${id}`,level,branch,cd:999}));
 Object.assign(s,{modules,tuning,excluded});
 supply(s,'arsenal');
 assert.equal(s.choice.type,'armory');
 return s;
}
function collectArmoredReward(s){
 s.shots=[bullet(s,s.raid.target,10000)];step(s,dt);
 assert.equal(s.raid.state,'success');
 assert.equal(s.choice.type,'raid-reward');
 return s.choices.find(card=>card.support);
}
test('armored contract secures the named completion rank independently of crate quality',()=>{
 for(const [guns,id,recipe] of [
  [[['h',4,'ricochet'],['r',4,'homing'],['f',1,null]],'coil','fusion:h:r'],
  [[['h',1,null],['f',6,'trail']],'catalyst','evolve:f']
 ])for(const rank of [0,1]){
  const s=salvageArmory(guns,rank?[{id,rank}]:[]);
  const before=snapshot(s),plan=armoredRaidPart(s);
  assert.equal(plan.path,recipe);
  assert.equal(plan.closes,true);
  assert.equal(plan.permit,false);
  assert.deepEqual(snapshot(s),before);
  assert.ok(action(s,'raid:armored'));
  assert.deepEqual(s.raid.part,{module:id,rank:2});
  s.raid.quality='common';
  takeEvents(s);
  const loaded=restore(snapshot(s));
  const card=collectArmoredReward(s);
  assert.deepEqual(collectArmoredReward(loaded),card);
  assert.equal(s.choice.quality,'common');
  assert.equal(card.rank,2-rank);
  assert.ok(reroll(s));assert.ok(reroll(loaded));
  assert.deepEqual(snapshot(s),snapshot(loaded));
  assert.equal(s.choices.find(item=>item.support).rank,2-rank);
  assert.ok(choose(s,card.id));
  assert.ok(assemblyOptions(s).some(option=>option.id===recipe));
  assert.ok(action(s,'gear'));assert.ok(choose(s,recipe));
 }
});
test('armored salvage preview distinguishes missing permits, legal slots and rank three heat',()=>{
 const s=salvageArmory([['h',4,'ricochet'],['r',4,'homing']],[],{tuning:0});
 assert.equal(armoredRaidPart(s).permit,true);
 const heat=salvageArmory([['f',4,'trail'],['r',4,'homing']],[{id:'catalyst',rank:2}],{tuning:0});
 assert.deepEqual(armoredRaidPart(heat),{module:'catalyst',rank:3,closes:true,remaining:0,goal:'열압 연계',path:'heat',permit:false,replace:false});
 assert.ok(action(heat,'raid:armored'));
 assert.ok(choose(heat,collectArmoredReward(heat).id));
 assert.equal(heat.stats.completedBuild.kind,'synergy');assert.equal(heat.tuning,0);
 const full=salvageArmory([['f',6,'trail'],['r',4,'homing']],[{id:'coil',rank:2},{id:'thermal',rank:1},{id:'medic',rank:1},{id:'magnet',rank:3}]);
 assert.equal(armoredRaidPart(full).replace,true);
 assert.ok(action(full,'raid:armored'));
 const card=collectArmoredReward(full);
 assert.equal(choose(full,card.id,{slot:0}),false);
 assert.ok(choose(full,card.id,{slot:2}));
 assert.ok(assemblyOptions(full).some(option=>option.id==='evolve:f'));
});
test('armored cargo honors mid-pursuit changes, voluntary banish and legacy saves',()=>{
 const setup=()=>salvageArmory([['h',4,'ricochet'],['r',4,'homing']],[]);
 for(const change of [s=>s.modules.push({id:'coil',rank:2}),s=>s.excluded.push('coil')]){
  const s=setup();assert.ok(action(s,'raid:armored'));change(s);
  assert.equal(collectArmoredReward(s),undefined);
  assert.ok(s.choices.some(c=>c.id==='resupply:mixed'&&c.label==='노획 부품 교환 보급'));
  assert.ok(reroll(s));assert.ok(s.choices.some(c=>c.label==='노획 부품 교환 보급'));
 }
 const s=setup();assert.ok(action(s,'raid:armored'));
 const old=snapshot(s);delete old.raid.part;
 assert.throws(()=>restore(old),/체크포인트/);
 old.balanceRevision='b59-carrier-prep';
 assert.ok(collectArmoredReward(restore(old)));
 assert.throws(()=>restore({...snapshot(s),raid:{...s.raid,part:{module:'coil',rank:3}}}),/체크포인트/);
 const card=collectArmoredReward(s);assert.ok(banish(s,card.id));
 assert.equal(s.raid.part,null);assert.ok(reroll(s));
 assert.ok(s.choices.every(item=>!item.support&&item.module!=='coil'));
});
test('the completed raid opens its promised part before a nearby pickup can change the loadout',()=>{
 const s=salvageArmory([['h',4,'ricochet'],['r',4,'homing']],[]);
 assert.ok(action(s,'raid:armored'));
 const supplySite=s.sites.find(site=>site.id==='supply-a');
 supplySite.state='ready';Object.assign(s.player,{x:supplySite.x,y:supplySite.y});
 const card=collectArmoredReward(s);
 assert.equal(card.module,'coil');assert.equal(card.rank,2);
 assert.equal(supplySite.state,'ready');
 const resumed=restore(snapshot(s));
 assert.ok(choose(resumed,card.id));
 step(resumed,dt);
 assert.equal(resumed.choice.type,'supply');
 assert.equal(resumed.sites.find(site=>site.id===supplySite.id).state,'done');
});
test('field workshop changes one unfinished specialization without consuming investment or tuning',()=>{
 const s=raidLoot('light',s=>{Object.assign(s.weapons[0],{level:5,branch:'ricochet',cd:.32,shots:14});s.modules=[{id:'coil',rank:2}];});
 const before=snapshot(s);for(const args of [{},{weapon:'h',branch:'ricochet'},{weapon:'h',branch:'trail'},{weapon:'f',branch:'trail'}]){assert.equal(choose(s,'refit:field',args),false);assert.deepEqual(snapshot(s),before);}
 assert.ok(choose(s,'refit:field',{weapon:'h',branch:'grenade'}));assert.equal(s.weapons[0].branch,'grenade');for(const key of ['level','cd','shots','uid'])assert.equal(s.weapons[0][key],before.weapons[0][key]);assert.equal(s.tuning,before.tuning);assert.equal(s.refits,before.refits);assert.deepEqual(s.modules,before.modules);assert.equal(s.stats.fieldRefits,1);
});
test('crate overflow is explicit charge and full module loadouts receive quality-scaled packets',()=>{
 for(const [quality,rank] of [['rare',2],['prototype',3]]){const s=quiet();s.modules=[{id:'coil',rank:2}];s.player.charge=0;s.phase='choice';s.choice={type:'armory',quality};s.choices=[{id:'module:coil',kind:'module',module:'coil',rank}];assert.ok(choose(s,'module:coil'));assert.equal(s.modules[0].rank,3);assert.equal(s.player.charge,(rank-1)*20);assert.equal(s.stats.overflowCharge,(rank-1)*20);}
 for(const [i,quality] of ['common','rare','prototype'].entries()){const s=quiet();s.weapons.push({...makeWeapon('f'),uid:'fire'});s.modules=['ricochet','coil','catalyst','magnet'].map(id=>({id,rank:3}));s.phase='choice';s.choice={type:'armory',quality};s.choices=[{id:'placeholder',kind:'resupply',heal:0,charge:0}];reroll(s);assert.equal(s.choices.length,3);assert.ok(s.choices.every(c=>c.kind==='resupply'||c.module==='overcharger'));const card=s.choices.find(c=>c.id==='resupply:medical');assert.equal(card.heal,RULES.crateRewards.medicalHeal[i]);s.player.hp=50;const max=s.player.maxHp;choose(s,card.id);assert.equal(s.player.hp,50+card.heal);assert.equal(s.player.maxHp,max);}
});
test('armored support banish preserves another reachable incomplete component',()=>{
 const s=raidLoot('armored',s=>{s.weapons[0].level=4;s.weapons[0].branch='grenade';s.weapons.push({...makeWeapon('f'),uid:'fire',level:4,branch:'trail'});});
 const c=s.choices.find(c=>c.support);const other=snapshot(s.choices.filter(x=>x!==c));assert.ok(banish(s,c.id));assert.ok(s.excluded.includes(c.module));for(const card of other)assert.ok(s.choices.some(x=>JSON.stringify(x)===JSON.stringify(card)));assert.ok(s.choices.every(c=>c.kind!=='utility'));
});
test('catalyst flame selects unburned groups while explosive aim selects a burning group',()=>{
 const make=()=>{const s=quiet();s.modules=[{id:'catalyst',rank:3}];s.enemies=[enemy('fresh',960,800,'rifle',1000),enemy('hot-a',640,790,'rifle',1000),enemy('hot-b',640,810,'rifle',1000)];for(const e of s.enemies.slice(1)){e.burn=2;e.burnDps=6;}return s;};
 const f=make();f.weapons=[{...makeWeapon('f'),uid:'flame',level:4,branch:'trail',cd:0}];step(f,dt);assert.equal(f.weapons[0].targetId,'fresh');
 const r=make();r.weapons=[{...makeWeapon('r'),uid:'rocket',level:4,branch:'homing',cd:0}];step(r,dt);assert.ok(r.weapons[0].targetId.startsWith('hot'));assert.ok(takeEvents(r).includes('rocket-shot'));
 const close=make();close.enemies[0].x=850;close.weapons=[{...makeWeapon('r'),uid:'rocket',cd:0}];step(close,dt);assert.equal(close.weapons[0].targetId,'fresh');
});
test('native explosion on burning targets emits a bounded distinct heat effect',()=>{
 const s=quiet();s.modules=[{id:'catalyst',rank:3}];s.enemies=[enemy('hot',940,800,'rifle',1000),enemy('near',955,800,'rifle',1000)];s.enemies.forEach(e=>{e.burn=2;e.burnDps=6;});s.shots=[{...bullet(s,s.enemies[0],50),rocket:true,radius:100}];step(s,dt);assert.equal(s.stats.heatBursts,1);assert.equal(s.effects.filter(e=>e.type==='heat').length,1);assert.ok(takeEvents(s).includes('heat'));assert.ok(s.stats.moduleDamage>0);tick(s,.2);assert.equal(s.stats.heatBursts,1);
});
test('heat ignition is independent of the first four targets using the coil hit budget',()=>{
 const s=quiet();s.modules=[{id:'catalyst',rank:3}];const hot=enemy('last-hot',1040,800,'rifle',1000);hot.burn=1;
 s.enemies=[...Array.from({length:4},(_,i)=>enemy(`cold-${i}`,940,760+i*27,'rifle',1000)),hot];
 s.shots=[{...bullet(s,s.enemies[0],30),rocket:true,radius:140}];step(s,dt);
 assert.equal(s.stats.heatBursts,1);assert.ok(Math.abs(s.effects.find(e=>e.type==='heat').x-hot.x)<12);
});

 test('exhausted crate banish stays quality-scaled and owned support may be excluded',()=>{
 const s=quiet();s.excluded=['coil','magnet'];s.phase='choice';s.choice={type:'armory',quality:'prototype'};s.choices=[{id:'module:ricochet',kind:'module',module:'ricochet',rank:3}];assert.ok(banish(s,'module:ricochet'));assert.equal(s.choices[0].kind,'resupply');assert.equal(s.choices[0].heal,36);
 const a=quiet();a.modules=[{id:'coil',rank:1}];a.phase='choice';a.choice={type:'raid-reward',quality:'rare',contract:'armored'};a.choices=[{id:'module:coil',kind:'module',module:'coil',rank:2,support:true}];assert.ok(banish(a,'module:coil'));assert.equal(a.modules[0].rank,1);assert.ok(!a.excluded.includes('coil'));assert.ok(!a.choices.some(c=>c.module==='coil'));
 });
 test('burning strategic targets keep flame attention and malformed packet checkpoints fail early',()=>{
 for(const type of ['boss','courier']){const s=quiet();s.modules=[{id:'catalyst',rank:3}];s.weapons=[{...makeWeapon('f'),uid:'flame',level:4,branch:'trail',cd:0}];const target=enemy('strategic',950,800,'rifle',1000);target.type=type;target.burn=2;target.burnDps=6;if(type==='boss'){s.boss.active=true;s.stage='boss';Object.assign(s.boss,target,{timer:99,parts:[],mode:'recover'});}else s.raid={state:'active',contract:'light',target,route:[{x:950,y:800},{x:1000,y:800}],progress:0,maxProgress:1400,quality:'common'};s.enemies=[enemy('a',650,780,'rifle',1000),enemy('b',650,820,'rifle',1000)];step(s,dt);assert.equal(s.weapons[0].targetId,'strategic');}
 const s=quiet();s.phase='choice';s.choice={type:'armory',quality:'rare'};s.choices=[{id:'bad',kind:'resupply',heal:-1,charge:0}];assert.throws(()=>restore(s));
 });

test('capstone contacts use the same bounded sound lanes as other weapons',async()=>{
 const {selectAudioEvents}=await import('../src/game/audio.js');
 assert.deepEqual(selectAudioEvents(new Set(['conduit-impact','power-kill','swarm-shot'])),['swarm-shot','conduit-impact']);
 assert.deepEqual(selectAudioEvents(new Set(['conduit-impact','conduit-hop','inferno-jet','flame-loop'])),['inferno-jet','conduit-hop']);
 assert.deepEqual(selectAudioEvents(new Set(['conduit-impact','inferno-jet','hurt'])),['hurt']);
});
test('heat audio stays distinct while hurt keeps foreground priority',async()=>{const {selectAudioEvents}=await import('../src/game/audio.js');assert.deepEqual(selectAudioEvents(new Set(['heat-break','power-kill'])),['heat-break']);assert.deepEqual(selectAudioEvents(new Set(['heat-break','flame-loop','hurt'])),['hurt']);});
test('RIFT keeps boss warnings over hit and pickup cues and distinguishes capstone contacts',()=>{
 const mix=(events,options)=>selectRiftAudioEvents(new Set(events),options);
 assert.deepEqual(mix(['harbor-vertical-lock','hurt','shell-land','xp-pickup']),['harbor-vertical-lock','hurt']);
 assert.deepEqual(mix(['boss-down','shell-land','xp-pickup']),['armor-collapse']);
 assert.deepEqual(mix(['boss-charge','warning','armor-impact','xp-pickup']),['coast-charge','guard-block']);
 assert.deepEqual(mix(['warning','shell-land','explosion']),['mortar-lock','shell-land']);
 assert.deepEqual(mix(['rail-decoy','shot','xp-pickup']),['rail-decoy']);
 assert.deepEqual(mix(['rail-lock','rail-decoy','shot']),['rail-lock','rail-decoy']);
 assert.deepEqual(mix(['payload-impact','payload-relay','shot','xp-pickup']),['swarm-shot','conduit-transfer']);
 assert.deepEqual(mix(['warning','shot','payload-impact']),['mortar-lock','conduit-impact']);
 assert.deepEqual(mix(['warning','armor-impact','payload-impact']),['mortar-lock','guard-block']);
 assert.deepEqual(mix(['warning','shot','payload-impact','payload-arrival']),['mortar-lock','conduit-arrival']);
 assert.deepEqual(mix(['payload-impact','payload-arrival','shot']),['conduit-arrival']);
 assert.deepEqual(mix(['flame','fire-spread','heat','kill'],{inferno:true}),['inferno-spread','heat-break']);
 assert.deepEqual(mix(['fire-spread','shot','kill','impact'],{inferno:true}),['inferno-embers']);
 assert.deepEqual(mix(['warning','wake-flash','wake-kill','flame'],{inferno:true}),['mortar-lock','heat-break']);
 assert.deepEqual(mix(['wake-kill','kill'],{inferno:true}),['inferno-embers']);
 assert.deepEqual(mix(['complete','choose'],{showcase:'flame'}),['inferno-ready']);
 assert.deepEqual(mix(['complete','choose'],{showcase:'fusion'}),['conduit-ready']);
 assert.deepEqual(mix(['complete','choose'],{showcase:'rocket'}),['salvo-ready']);
 assert.deepEqual(mix(['crowd-cleared-fire','flame','kill'],{inferno:true}),['crowd-cleared-fire']);
 assert.deepEqual(mix(['warning','crowd-cleared-arc','payload-impact']),['mortar-lock','crowd-cleared-arc']);
 assert.deepEqual(mix(['rail-lock','hurt','crowd-cleared-arc']),['rail-lock','hurt']);
});

function quietOperation(operator='fio'){const s=createOperation(17,[],null,null,operator);s.sites.forEach(n=>n.state='done');s.blocks=[];s.enemies=[];s.spawnClock=999;s.player.x=800;s.player.y=800;s.weapons[0].cd=999;return s;}
function downBoss(s){s.stage='boss';s.boss.active=true;s.boss.x=1000;s.boss.y=800;s.boss.hp=1;s.boss.timer=999;s.boss.spawnClock=999;s.boss.parts=[];s.enemies=[];s.spawnClock=999;s.player.x=800;s.player.y=800;s.shots=[bullet(s,s.boss)];step(s,dt);}
function clearRegion(s){downBoss(s);assert.equal(s.phase,'playing');assert.equal(s.stage,'holdout');Object.assign(s.player,exitGate(s));assert.ok(action(s,'interact'));assert.equal(s.choice.type,'clear');}
test('a rail gate fits a completed weapon without advancing the clock or leaving the gate',()=>{
 const s=quietOperation();
 clearRegion(s);assert.ok(choose(s,'advance'));
 s.blocks=[];s.firstNew='f';
 s.weapons.push({...makeWeapon('f'),uid:'fire',level:6,branch:'trail',cd:999});
 s.modules=[{id:'catalyst',rank:2}];
 clearRegion(s);
 const time=s.t,hold=s.holdTime,tuning=s.tuning,gate=exitGate(s);
 s.operation.nextSupport='overrun';
 assert.deepEqual(gatePreparation(s).capstones.map(c=>c.id),['evolve:f']);
 assert.ok(action(s,'gate-assemble'));
 assert.equal(action(s,'gate-assemble'),false);
 assert.deepEqual(s.choices.map(c=>c.id),['evolve:f','back']);
 const unordered=snapshot(s);
 unordered.choices.reverse();
 assert.throws(()=>restore(unordered));
 pause(s);const loaded=restore(snapshot(s));resume(loaded);
 assert.ok(choose(loaded,'back'));
 assert.equal(loaded.choice.type,'clear');
 assert.equal(loaded.tuning,tuning);
 assert.ok(action(loaded,'gate-assemble'));
 assert.ok(choose(loaded,'evolve:f'));
 assert.equal(loaded.choice.type,'clear');
 assert.equal(loaded.tuning,tuning-1);
 assert.equal(loaded.t,time);
 assert.equal(loaded.holdTime,hold);
 assert.deepEqual(exitGate(loaded),gate);
 assert.ok(loaded.weapons.some(w=>w.id==='f'&&w.evolved));
 assert.ok(choose(loaded,'advance'));
 assert.equal(loaded.operation.region,2);
 assert.equal(loaded.operation.support,'overrun');
 assert.equal(loaded.powerWave.showcase,'flame');
 assert.equal(loaded.powerWave.paired,4);
});
test('gate upgrade consumes one earned draft and restores that deal until it is resolved',()=>{
 const s=quietOperation();
 clearRegion(s);s.pendingLevels=2;
 assert.equal(gatePreparation(s).upgrades,2);
 assert.ok(action(s,'gate-upgrade'));
 assert.equal(s.pendingLevels,1);
 assert.equal(action(s,'gate-upgrade'),false);
 assert.ok(reroll(s));
 const loaded=restore(snapshot(s));
 assert.deepEqual(loaded.choices,s.choices);
 const invalid=snapshot(s);
 invalid.player.y+=100;
 assert.throws(()=>restore(invalid));
 assert.ok(choose(loaded,loaded.choices[0].id));
 assert.equal(loaded.choice.type,'clear');
 assert.equal(loaded.pendingLevels,1);
 assert.ok(action(loaded,'gate-upgrade'));
 assert.ok(skip(loaded));
 assert.equal(loaded.choice.type,'clear');
 assert.equal(loaded.pendingLevels,0);
 assert.equal(loaded.t,s.t);
 assert.equal(loaded.holdTime,s.holdTime);
 assert.deepEqual(loaded.choices.map(c=>c.id),['advance','stay','extract']);
});
test('the fusion showcase waits through the boss attack and survives a quick gate transition',()=>{
 const s=quietOperation();Object.assign(s.weapons[0],{level:4,branch:'ricochet'});s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing',cd:999});s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:h:r'));Object.assign(s.player,{x:800,y:350});assert.ok(action(s,'interact'));
 s.boss.mode='charge';s.boss.cycle=1;s.boss.timer=99;s.boss.spawnClock=99;tick(s,1);
 assert.equal(s.powerWave.paired,4);assert.ok(s.enemies.every(e=>e.waveGroup==null));
 s.boss.mode='recover';tick(s,.72);assert.equal(s.powerWave.paired,3);
 assert.ok(s.enemies.filter(e=>e.waveGroup!=null).length>=8);
 clearRegion(s);assert.ok(choose(s,'advance'));assert.equal(s.powerWave.showcase,'fusion');assert.equal(s.powerWave.paired,3);
});
function railwayCapstone(seed,build,fireBranch='trail'){
 const s=createOperation(seed,[],null,null,'fio',build==='rocket'?'turret':'standard');
 Object.assign(s.operation,{region:1,cleared:1});
 Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
 Object.assign(s,regionLayout(mapSeed(seed,1),1,null,true),{enemies:[],boss:regionBoss(1,seed)});
 s.sites.forEach(site=>site.state='done');
 if(build==='flame'){
  s.weapons.push({...makeWeapon('f'),uid:'f',level:6,branch:fireBranch});
  s.modules=[{id:'catalyst',rank:2}];
 }else if(build==='scatter'){
  s.weapons=[{...makeWeapon('s'),uid:'s',level:6,branch:'flechette'}];s.modules=[{id:'ricochet',rank:2}];
 }else if(build==='quad'){
  Object.assign(s.weapons[0],{level:6,branch:'ricochet'});
  s.modules=[{id:'ricochet',rank:2}];
 }else{
  Object.assign(s.weapons[0],{level:build==='rocket'?6:4,branch:build==='rocket'?'homing':'ricochet'});
  if(build==='fusion')s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing'});
  s.modules=[{id:'coil',rank:2}];
 }
 assert.ok(action(s,'gear'));
 assert.ok(choose(s,{flame:'evolve:f',fusion:'fusion:h:r',rocket:'evolve:r',quad:'evolve:h',scatter:'evolve:s'}[build]));
 return s;
}
test('the Quad Cannon meets two traversable columns and confirms a second target on the same bullet',()=>{
 for(const seed of [27,28]){
  const s=railwayCapstone(seed,'quad');
  Object.assign(s.player,{x:800,y:650,aim:-Math.PI/2});
  s.spawnClock=999;s.director.officerClock=999;
  tick(s,.72);
  assert.equal(s.powerWave.remaining,52);
  const troops=s.enemies.filter(e=>e.showcase==='quad');
  assert.equal(troops.length,8);
  const headings=new Set(troops.map(e=>e.formationHeading));
  assert.equal(headings.size,2);
  for(const heading of headings){
   const column=troops.filter(e=>e.formationHeading===heading);
   assert.equal(column.length,4);
   assert.ok(column.every(e=>distance(s.player,e)>150));
  }
  const loaded=restore(snapshot(s));
  tick(loaded,.4);
  assert.ok(loaded.stats.quadPierces>0);
  assert.ok(loaded.stats.kills>0);
  assert.ok(loaded.effects.some(f=>f.type==='quad-contact'));
 }
});
test('prior turret build revisions can still resume on either later front',()=>{
 for(const revision of ['b67-turret-builds','b68-quad-lanes','b69-rescue-coil','b70-relay-branch'])for(const front of [1,2]){
  const s=railwayCapstone(27,'rocket');
  Object.assign(s.operation,{region:front,cleared:front});
  Object.assign(s,regionLayout(mapSeed(s.seed,front),front,null,true),{boss:regionBoss(front,s.seed)});
  s.balanceRevision=revision;
  const p=parseProfile(JSON.stringify(beginProfile({...emptyProfile(),recordScope:s.balanceRevision,credits:120},s)));
  assert.equal(p.active?.run.runId,s.runId);
  assert.equal(p.active?.run.operation.region,front);
  assert.equal(p.credits,120);
 }
});
test('a narrow rail lane can deploy a whole split wave with a clear and safe entrance',()=>{
 const s=railwayCapstone(32,'fusion');
 Object.assign(s.player,{x:835,y:536});
 for(let i=0;i<45&&s.powerWave.paired===4;i++)step(s,dt);
 const troops=s.enemies.filter(e=>e.showcase==='fusion');
 assert.equal(troops.length,8);
 assert.equal(new Set(troops.map(e=>e.waveGroup)).size,2);
 assert.ok(troops.every(e=>Math.hypot(e.x-s.player.x,e.y-s.player.y)>=145));
 for(const [i,a] of troops.entries())assert.ok(troops.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r-.01));
 assert.equal(s.powerWave.paired,3);
 assert.equal(s.powerWave.remaining,52);
 assert.deepEqual(restore(snapshot(s)).powerWave,s.powerWave);
});
test('roaming capstones reinforce clear packs using the same reserve',()=>{
 for(const build of ['flame','fusion']){
  const s=railwayCapstone(27,build);
  s.operation.roaming=true;
  Object.assign(s.player,{x:810,y:780,aim:-Math.PI/2});
  s.spawnClock=999;s.director.officerClock=999;
  for(const weapon of s.weapons)weapon.cd=999;
  const loaded=restore(snapshot(s));
  for(let i=0;i<55&&!loaded.enemies.length;i++)step(loaded,dt);
  const troops=loaded.enemies.filter(e=>e.showcase===build);
  assert.ok(troops.length>=12);
  assert.equal(loaded.powerWave.remaining,60-troops.length);
  assert.ok(loaded.effects.some(f=>f.type==='formation'&&f.reinforced));
  assert.ok(troops.every(e=>distance(loaded.player,e)>145));
  for(const [i,e] of troops.entries())assert.ok(troops.slice(i+1).every(other=>distance(e,other)>=33.9));
  if(build==='fusion')assert.ok(new Set(troops.map(e=>e.waveGroup)).size>=2);
 }
});
test('advancing with a completed loadout leads with two formations from the existing reinforcement reserve',()=>{
 for(const build of ['flame','fusion','rocket','quad','scatter']){
  const s=railwayCapstone(27,build);
  Object.assign(s.player,{x:800,y:350});
  tick(s,7);
  assert.ok(!s.powerWave?.paired);
  clearRegion(s);
  assert.ok(choose(s,'advance'));
  assert.equal(s.operation.region,2);
  assert.deepEqual(s.powerWave,{delay:2,remaining:60,clock:0,paired:2,showcase:build});
  const loaded=restore(snapshot(s));
  const births=[];
  for(let i=0;i<245&&loaded.powerWave.paired;i++){
   const paired=loaded.powerWave.paired,previous=new Set(loaded.enemies.map(e=>e.id));
   step(loaded,dt);
   if(paired===loaded.powerWave.paired)continue;
   const troops=loaded.enemies.filter(e=>e.showcase===build&&!previous.has(e.id)),count=troops.length;
   assert.ok(count===8||['rocket','fusion'].includes(build)&&count===12,`${build}: ${count}`);
   if(build==='rocket'||build==='fusion')assert.equal(new Set(troops.map(e=>e.waveGroup)).size,count/4);
   births.push({time:loaded.operation.regionTime,count});
  }
  assert.equal(births.length,2);
  assert.ok(births[1].time-births[0].time>=1.5);
  assert.equal(loaded.powerWave.remaining,60-births.reduce((sum,packet)=>sum+packet.count,0));
  assert.equal(loaded.powerWave.paired,0);
 }
});
test('a compact Inferno lane fits two groups without spawning through walls or overlapping',()=>{
 const s=railwayCapstone(27,'flame');
 Object.assign(s.player,{x:800,y:1040,aim:-Math.PI/2});
 for(const w of s.weapons)w.cd=999;
 s.spawnClock=999;
 s.blocks=[{x:80,y:756,w:665,h:400,hp:-1},{x:855,y:756,w:665,h:400,hp:-1},{x:740,y:60,w:120,h:696,hp:-1}];
 for(let i=0;i<50&&s.powerWave.paired===4;i++)step(s,dt);
 const troops=s.enemies.filter(e=>e.showcase==='flame');
 assert.equal(troops.length,8);
 assert.equal(s.powerWave.remaining,52);
 for(const [i,a] of troops.entries()){
  assert.ok(a.x-a.r>=745&&a.x+a.r<=855&&a.y-a.r>=756);
  assert.ok(troops.slice(i+1).every(b=>Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r-.01));
 }
});
test('focused Inferno meets a broadside at harbor standoff range after resuming a railway gate',()=>{
 for(const seed of [27,28]){
  const s=railwayCapstone(seed,'flame','focused');
  Object.assign(s.player,{x:800,y:700,aim:-Math.PI/2});
  tick(s,15);
  assert.ok(!s.powerWave?.paired);
  clearRegion(s);
  s.balanceRevision='b63-rail-spares';
  const loaded=restore(snapshot(s));
  assert.ok(choose(loaded,'advance'));
  const pilot={x:loaded.player.x,y:loaded.player.y};
  for(let i=0;i<155&&loaded.powerWave.paired===2;i++)step(loaded,dt);
  const markers=loaded.effects.filter(e=>e.type==='formation');
  const troops=loaded.enemies.filter(e=>e.showcase==='flame');
  assert.equal(troops.length,8,`seed ${seed}`);
  assert.ok(troops.every(e=>distance(pilot,e)>=200&&distance(pilot,e)<300));
  assert.equal(markers.length,2);
  assert.ok(markers.every(e=>e.focused));
  const angles=troops.map(e=>Math.atan2(e.y-pilot.y,e.x-pilot.x));
  const half=weaponStats(loaded.weapons.find(w=>w.id==='f')).cone*Math.PI/360;
  assert.ok(angles.some(a=>angles.every(b=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<half)));
  assert.equal(loaded.powerWave.remaining,52);
 }
});
test('the final formation is held for another beat and deploys out of the same reserve',()=>{
 const s=quietOperation();
 Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing',cd:999});
 s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:h:r'));
 for(const [seconds,remaining] of [[.72,3],[.9,2],[.9,1]]){
  s.enemies=[];tick(s,seconds);
  assert.equal(s.powerWave.paired,remaining);
 }
 assert.equal(s.powerWave.remaining,24);
 s.enemies=[];s.stage='boss';
 Object.assign(s.boss,{x:800,y:350,active:true,mode:'charge',cycle:1,timer:99,spawnClock:99});
 tick(s,2);
 assert.equal(s.powerWave.paired,1);
 assert.equal(s.powerWave.remaining,24);
 s.boss.mode='recover';tick(s,1);
 assert.equal(s.powerWave.paired,1);
 tick(s,.58);
 assert.equal(s.powerWave.paired,0);
 assert.equal(s.powerWave.remaining,12);
 assert.equal(s.enemies.filter(e=>e.showcase==='fusion').length,12);
});
test('entering a boss keeps the staged infantry and lets a pending wave approach from behind during opening aim',()=>{
 const s=quietOperation();Object.assign(s.player,{aim:Math.PI/2});
 Object.assign(s.weapons[0],{level:4,branch:'ricochet'});s.weapons.push({...makeWeapon('r'),uid:'r',level:4,branch:'homing',cd:999});s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:h:r'));tick(s,.72);
 const first=s.enemies.filter(e=>e.showcase==='fusion').map(e=>e.id);
 assert.equal(first.length,12);
 s.enemies.push(enemy('ordinary',800,1060));
 Object.assign(s.player,{x:800,y:350});assert.ok(action(s,'interact'));
 assert.ok(first.every(id=>s.enemies.some(e=>e.id===id)));
 assert.ok(!s.enemies.some(e=>e.id==='ordinary'));
 tick(s,.95);
 assert.equal(s.boss.mode,'aim');assert.equal(s.powerWave.paired,2);
 const second=s.enemies.filter(e=>e.showcase==='fusion'&&!first.includes(e.id));
 assert.ok(second.length>=8&&second.every(e=>e.y>s.player.y+80));
});
test('Inferno forms a dense lane even when heat synergy was completed earlier',()=>{
 const s=quiet();s.powerDone=true;s.stats.completedBuild={kind:'synergy',t:0};s.weapons=[{...makeWeapon('f'),uid:'inferno',level:6,branch:'trail',cd:999}];s.modules=[{id:'catalyst',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'evolve:f'));assert.equal(s.powerWave.showcase,'flame');tick(s,.72);
 const markers=s.effects.filter(e=>e.type==='formation');assert.equal(markers.length,2);assert.ok(markers.every(e=>e.showcase==='flame'));
 assert.ok(Math.abs(Math.hypot(markers[0].x-markers[1].x,markers[0].y-markers[1].y)-74)<1e-6);
 assert.equal(s.stats.completedBuild.kind,'synergy');assert.equal(s.enemies.length,8);
});
test('Storm Launcher stages separated packs promptly and pauses them during a boss charge',()=>{
 const s=quietOperation();
 Object.assign(s.player,{x:800,y:800,aim:-Math.PI/2});
 s.weapons=[{...makeWeapon('r'),uid:'salvo',level:6,branch:'homing',cd:999}];
 s.modules=[{id:'coil',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'evolve:r'));
 assert.equal(s.powerWave.showcase,'rocket');
 const loaded=restore(snapshot(s));
 tick(loaded,.72);
 const markers=loaded.effects.filter(e=>e.type==='formation');
 assert.equal(markers.length,3);
 assert.ok(markers.every(e=>e.showcase==='rocket'));
 assert.ok(markers.slice(1).every((point,i)=>Math.hypot(point.x-markers[i].x,point.y-markers[i].y)>=weaponStats(loaded.weapons[0]).radius));
 assert.equal(loaded.powerWave.remaining,48);
 assert.equal(loaded.powerWave.paired,3);
 loaded.stage='boss';
 Object.assign(loaded.boss,{x:800,y:350,active:true,mode:'windup',cycle:1,timer:99,spawnClock:99});
 tick(loaded,1);
 assert.equal(loaded.powerWave.paired,3);
});
test('Inferno pursuit favors the traveled wake lane over the current weapon aim',()=>{
 const s=quiet();s.player.aim=Math.PI/2;
 s.weapons=[{...makeWeapon('f'),uid:'inferno',level:6,branch:'trail',cd:999}];s.modules=[{id:'catalyst',rank:2}];
 assert.ok(action(s,'gear'));assert.ok(choose(s,'evolve:f'));
 tick(s,.72,{x:1,y:0});
 const formation=s.effects.filter(e=>e.type==='formation');
 assert.equal(formation.length,2);
 assert.ok(formation.every(e=>e.x<s.player.x-155&&Math.abs(e.y-s.player.y)<1));
});
test('campaign advances real maps while retaining gear, HP, XP, tokens and earned choices',()=>{
 const s=quietOperation();s.weapons[0].level=4;s.weapons[0].branch='grenade';s.modules=[{id:'coil',rank:2}];s.player.hp=50;s.xp=4;clearRegion(s);assert.equal(s.operation.cleared,1);assert.equal(s.player.hp,65);assert.equal(s.tuning,2);const gear=snapshot(s.weapons),modules=snapshot(s.modules),hp=s.player.hp,xp=s.xp;assert.ok(choose(s,'stay'));assert.equal(s.operation.region,0);s.player.x=800;s.player.y=420;assert.equal(action(s,'interact'),false);Object.assign(s.player,exitGate(s));assert.ok(action(s,'interact'));assert.ok(choose(s,'advance'));assert.equal(s.operation.region,1);assert.equal(s.operation.regionTime,0);assert.equal(s.pressure,0);assert.deepEqual(s.weapons,gear);assert.deepEqual(s.modules,modules);assert.equal(s.player.hp,hp+20);assert.equal(s.operation.support,'vanguard');assert.equal(s.xp,xp);assert.ok(s.sites.some(n=>n.kind==='relay'));assert.ok(s.blocks.some(b=>b.id==='r1'));assert.deepEqual(restore(snapshot(s)).operation,s.operation);
});
test('intermediate return is partial and only the third clear permits full extraction once',()=>{
 const partial=quietOperation();clearRegion(partial);choose(partial,'extract');assert.equal(partial.result.won,false);assert.equal(partial.result.operation.cleared,1);
 const s=quietOperation();for(let i=0;i<3;i++){clearRegion(s);if(i<2)assert.ok(choose(s,'advance'));}assert.equal(s.tuning,3);assert.equal(s.operation.cleared,3);assert.ok(!s.choices.some(c=>c.kind==='advance'));assert.ok(choose(s,'extract'));assert.ok(s.result.won);const score=s.stats.score;assert.equal(finish(s,true),false);assert.equal(s.stats.score,score);
});
test('a simultaneous intermediate boss death cannot heal or advance a dead pilot',()=>{
 const s=quietOperation();s.player.hp=1;s.stage='boss';s.boss.active=true;s.boss.x=1000;s.boss.y=800;s.boss.hp=1;s.boss.timer=999;s.boss.spawnClock=999;s.boss.parts=[];s.shots=[bullet(s,s.boss)];s.enemyShots=[{x:800,y:800,vx:0,vy:0,life:1,r:5}];step(s,dt);assert.equal(s.phase,'result');assert.equal(s.player.hp,0);assert.equal(s.tuning,1);assert.equal(s.result.operation.cleared,1);assert.equal(s.result.won,false);
});
const overlapsCover=(s,e,r)=>s.blocks.some(b=>b.hp!==0&&e.x+r>b.x&&e.x-r<b.x+b.w&&e.y+r>b.y&&e.y-r<b.y+b.h);
function coastEncounter(hp){
 const s=quietOperation();
 s.stage='boss';Object.assign(s.boss,{active:true,timer:0});
 Object.assign(s.player,{x:800,y:470});
 s.blocks=hp===undefined?[]:[{id:'test-cover',x:740,y:350,w:120,h:60,hp,maxHp:hp}];
 return s;
}
function runLockedCharge(s){
 let ticks=0;
 while(['windup','charge'].includes(s.boss.mode)&&ticks++<120)step(s,dt);
 assert.equal(s.boss.mode,'recover');
}
test('coast boss entry is clear on both mirrored shores with live cover',()=>{
 for(const seed of [17,18,19,22]){
  const s=createOperation(seed);
  Object.assign(s.player,{x:800,y:350});
  assert.ok(action(s,'interact'));assert.equal(s.stage,'boss');
  assert.ok(!overlapsCover(s,s.player,16));
  assert.ok(s.blocks.find(b=>b.id==='b2').hp>0);
 }
});
test('coast entry preserves the chosen approach and projects the first charge from it',()=>{
 for(const seed of [17,18,22,71]){
  for(const gun of ['f','r']){
   const s=createOperation(seed);
   s.firstNew=gun;s.weapons.push({...makeWeapon(gun),uid:'staged',cd:999});
   const point=coastStagingPoint(s);
   Object.assign(s.player,{x:s.boss.x,y:s.boss.y+50});
   assert.equal(interaction(s),null);
   assert.equal(action(s,'interact'),false);
   Object.assign(s.player,{x:point.x+Math.sign(point.x-800)*20,y:point.y});
   assert.equal(interaction(s)?.id,'boss');
   Object.assign(s.player,{x:point.x,y:point.y});
   assert.ok(!overlapsCover(s,s.player,16));
   assert.equal(action(s,'interact'),true);
   const resumed=restore(snapshot(s));
   assert.deepEqual([resumed.player.x,resumed.player.y],[point.x,point.y]);
   assert.equal(coastStagingPoint(resumed),null);
   resumed.boss.timer=0;step(resumed,dt);
   const lane=coastChargeLane(resumed);
   assert.ok(Math.abs(Math.atan2(point.y-resumed.boss.y,point.x-resumed.boss.x)-resumed.boss.body)<1e-6);
   assert.equal(lane.blockId,gun==='f'?'b2':null);
   assert.equal(lane.length===300,gun==='r');
  }
 }
});
test('a locked coast charge stops at its preview against permanent cover and leaves the rear open',()=>{
 const s=coastEncounter(-1);step(s,dt);
 const lane=coastChargeLane(s);
 assert.equal(lane.blockId,'test-cover');assert.equal(lane.r,s.boss.r+16);
 assert.ok(Math.abs(lane.endY-(350-s.boss.r))<.1);
 s.player.x=1040;
 runLockedCharge(s);
 assert.ok(Math.hypot(s.boss.x-lane.endX,s.boss.y-lane.endY)<.01);
 assert.ok(!overlapsCover(s,s.boss,s.boss.r));
 assert.equal(s.blocks[0].hp,-1);
 assert.equal(s.boss.timer,COAST_CHARGE.recover+COAST_CHARGE.impactBonus);
 assert.ok(takeEvents(s).includes('charge-impact'));
});
test('coast cover breaks on impact, and an early break does not lengthen the locked lane',()=>{
 for(const clearedEarly of [false,true]){
  const s=coastEncounter(240);step(s,dt);
  const lane=coastChargeLane(s);assert.equal(lane.blockId,'test-cover');
  if(clearedEarly)s.blocks[0].hp=0;
  runLockedCharge(s);
  assert.equal(s.blocks[0].hp,0);
  assert.ok(Math.hypot(s.boss.x-lane.endX,s.boss.y-lane.endY)<.01);
  assert.equal(s.boss.timer,COAST_CHARGE.recover+(clearedEarly?0:COAST_CHARGE.impactBonus));
  assert.equal(takeEvents(s).includes('charge-impact'),!clearedEarly);
 }
});
test('a coast charge brakes at the edge and b26 embedded checkpoints keep their remaining charge',()=>{
 const edge=coastEncounter();
 Object.assign(edge.boss,{x:1430,y:400});Object.assign(edge.player,{x:1520,y:400});
 step(edge,dt);const limit=FIELD.right-edge.boss.r-25;
 assert.equal(coastChargeLane(edge).endX,limit);runLockedCharge(edge);
 assert.equal(edge.boss.x,limit);assert.equal(edge.boss.timer,COAST_CHARGE.recover);
 const old=createOperation(18);old.balanceRevision='b26-rail-gun-lock';old.stage='boss';
 Object.assign(old.boss,{active:true,mode:'charge',x:800,y:445,body:Math.PI/2,timer:.4});
 Object.assign(old.player,{x:800,y:470});
 const restored=restore(snapshot(old));
 assert.ok(!overlapsCover(restored,restored.player,16));assert.ok(!overlapsCover(restored,restored.boss,restored.boss.r));
 assert.equal(restored.boss.body,Math.PI/2);assert.equal(restored.boss.timer,.4);
 assert.equal(restored.boss.chargePath.offset,150);
 runLockedCharge(restored);assert.ok(!overlapsCover(restored,restored.boss,restored.boss.r));
 const clear=coastEncounter();Object.assign(clear.boss,{mode:'charge',timer:.4,body:Math.PI/2});
 const resumed=restore(snapshot(clear)),start=resumed.boss.y;
 runLockedCharge(resumed);assert.equal(resumed.boss.y-start,150);
 Object.assign(clear.boss,{mode:'windup',timer:.4,chargePath:{x:-10000,y:-10000,length:100,offset:0}});
 assert.throws(()=>restore(snapshot(clear)),/체크포인트/);
 const through=coastEncounter(-1);step(through,dt);
 assert.deepEqual(restore(snapshot(through)).boss.chargePath,through.boss.chargePath);
 Object.assign(through.boss.chargePath,{length:300,blockId:null});
 assert.throws(()=>restore(snapshot(through)),/체크포인트/);
});
test('rail and harbor use different telegraphs and disabled rail parts open permanent safe lanes',()=>{
 const s=quietOperation();s.operation.region=1;s.stage='boss';s.boss.active=true;s.boss.timer=0;s.boss.parts[0].hp=0;step(s,dt);assert.ok(s.hazards.some(h=>h.lane));assert.ok(!s.hazards.some(h=>h.lane&&h.x===500));assert.equal(s.boss.mode,'salvo');
 const p=quietOperation();p.operation.region=2;p.stage='boss';p.boss.active=true;p.boss.timer=0;step(p,dt);assert.ok(p.hazards.length>=3);assert.ok(p.hazards.every(h=>!h.lane));
});
function railEncounter(x=800){
 const s=quietOperation();
 s.operation.region=1;s.stage='boss';
 s.boss={...regionBoss(1,s.seed),active:true,timer:0,spawnClock:999};
 Object.assign(s.player,{x,y:470});
 return s;
}
test('rail artillery locks the first position, leaves a path out and clips the map boundary',()=>{
 const s=railEncounter(),hold=railEncounter();
 for(const r of [s,hold])step(r,dt);
 const lane=s.hazards.find(h=>h.tracked);
 assert.equal(lane.x,800);assert.equal(lane.w,RAIL_BARRAGE.width);
 assert.notEqual(lane.railGun,s.hazards.find(h=>!h.tracked).railGun);
 tick(s,.7,{x:1,y:0});
 assert.equal(lane.x,800);assert.ok(s.player.x>906);
 tick(s,.6);tick(hold,1.3);
 assert.equal(s.player.hp,100);assert.equal(hold.player.hp,86);
 const edge=railEncounter(FIELD.left+16);step(edge,dt);
 const clipped=edge.hazards.find(h=>h.tracked);
 assert.equal(clipped.x-clipped.w/2,FIELD.left);
 assert.equal(clipped.x+clipped.w/2,edge.player.x+RAIL_BARRAGE.width/2);
});
test('rail reverse signal waits for a clear lane and cuts the committed gun once per salvo',()=>{
 for(const side of [-1,1]){
  const s=railEncounter(800+side*40);
  s.operation.tactic='signal';
  s.weapons=[{...makeWeapon('r'),uid:'reverse-rocket',cd:999}];
  const hitHull=()=>{
   s.shots=[{...bullet(s,s.boss,10),rocket:true,radius:4}];
   step(s,dt);
  };
  s.boss.timer=.2;
  hitHull();
  assert.equal(s.boss.tacticCycle,undefined);
  s.boss.timer=0;
  step(s,dt);
  const tracked=s.hazards.find(h=>h.tracked),outer=s.hazards.find(h=>!h.tracked);
  assert.equal(tracked.railGun,side<0?0:1);
  hitHull();
  assert.deepEqual(s.hazards,[tracked,outer]);
  assert.equal(s.boss.tacticCycle,undefined);
  s.player.x=800-side*100;
  hitHull();
  assert.deepEqual(s.hazards,[outer]);
  assert.equal(s.boss.parts[tracked.railGun].hp,430);
  assert.equal(s.boss.parts[outer.railGun].hp,650);
  assert.equal(s.stats.frontTactics[1],1);
  assert.equal(s.effects.find(f=>f.type==='barrage-cancel').railCounter,tracked.railGun);
  hitHull();
  assert.deepEqual(s.hazards,[outer]);
  const loaded=restore(snapshot(s));
  loaded.player.x=outer.x;
  tick(loaded,1.3);
  assert.equal(loaded.player.hp,86);
  assert.equal(loaded.stats.frontTactics[1],1);
 }
});
test('rail relay forecasts the live lanes and the stop marker leaves room before the outer shell',()=>{
 const s=railEncounter();
 const map=regionLayout(mapSeed(17,1),1);
 s.blocks=map.blocks;s.sites=map.sites;
 assert.deepEqual(railBarragePreview(s),[]);
 s.sites.find(site=>site.kind==='relay').state='done';
 const preview=railBarragePreview(s);
 assert.equal(preview.length,2);
 assert.equal(s.hazards.length,0);
 step(s,dt);
 assert.deepEqual(s.hazards.map(({timer,duration,...h})=>h),preview);
 assert.deepEqual(railBarragePreview(s),[]);
 const tracked=s.hazards.find(h=>h.tracked),bounds=railLaneBounds(tracked);
 assert.deepEqual([bounds.left,bounds.right],[694,906]);
 assert.deepEqual(railEscapeSlot(s,s.hazards),{danger:true,slot:{x:670,y:470,left:606,right:694}});

 const crossing=restore(snapshot(s));
 tick(crossing,.68,{x:-1,y:0});
 assert.deepEqual(railEscapeSlot(crossing,crossing.hazards),{danger:false,slot:null});
 tick(crossing,1.03);assert.equal(crossing.player.hp,100);
 const blocked=restore(snapshot(s));
 blocked.hazards.push({x:650,y:470,r:48,timer:1});
 assert.ok(!railEscapeSlot(blocked,blocked.hazards.filter(h=>h.lane)).slot
  ||railEscapeSlot(blocked,blocked.hazards.filter(h=>h.lane)).slot.x<=586);
 tick(s,1.71,{x:-1,y:0});assert.equal(s.player.hp,86);
});
test('a captured relay can pin one rail salvo and reward moving before the first shot',()=>{
 const s=railEncounter();
 Object.assign(s,regionLayout(mapSeed(s.seed,1),1));
 s.boss.timer=1.3;
 const relay=s.sites.find(site=>site.id==='rail-relay');
 assert.equal(action(s,'interact'),false);
 relay.state='done';
 const baseline=restore(snapshot(s));
 assert.equal(interaction(s)?.id,'rail-decoy');
 assert.ok(action(s,'interact'));
 assert.equal(action(s,'interact'),false);
 const decoy=restore(snapshot(s)),pinned=railBarragePreview(decoy);
 assert.equal(pinned.find(h=>h.tracked).x,800);
 assert.equal(railEscapeSlot(decoy,pinned).slot.x,670);
 for(const run of [baseline,decoy])tick(run,.68,{x:-1,y:0});
 assert.ok(decoy.player.x<694);
 assert.deepEqual(railBarragePreview(decoy),pinned);
 assert.equal(railBarragePreview(baseline).find(h=>h.tracked).x,baseline.player.x);
 for(const run of [baseline,decoy])tick(run,.65);
 assert.deepEqual(decoy.hazards.map(({timer,duration,...h})=>h),pinned);
 assert.equal(baseline.hazards.find(h=>h.tracked).x,baseline.player.x);
 for(const run of [baseline,decoy])tick(run,1.7);
 assert.equal(decoy.player.hp,100);assert.equal(baseline.player.hp,86);
 assert.equal(decoy.stats.railDecoys,1);
 for(let i=0;i<240&&decoy.boss.cycle<2;i++)step(decoy,dt);
 assert.equal(decoy.boss.cycle,2);
 assert.equal(decoy.hazards.find(h=>h.tracked).x,decoy.player.x);
 assert.equal(decoy.stats.railDecoys,1);
});
test('a pinned rail salvo does not transfer a destroyed gun lock to the remaining gun',()=>{
 const s=railEncounter();
 s.sites=[{id:'rail-relay',kind:'relay',state:'done',x:1120,y:580,progress:5}];
 assert.ok(action(s,'interact'));
 const pinned=s.boss.railDecoy;
 s.boss.parts[pinned.lead].hp=0;
 const remaining=railBarragePreview(s);
 assert.equal(remaining.length,1);
 assert.equal(remaining[0].tracked,false);
 assert.equal(remaining[0].railGun,1-pinned.lead);
 step(s,dt);
 assert.deepEqual(s.hazards.map(({timer,duration,...h})=>h),remaining);
});
test('direct hits cancel only the destroyed gun and leave the disarmed train open',()=>{
 const s=railEncounter();step(s,dt);
 const first=s.hazards.find(h=>h.tracked),other=s.hazards.find(h=>!h.tracked);
 const breakGun=i=>{
  const part=s.boss.parts[i];
  part.hp=1;
  s.shots=[bullet(s,{id:part.id,x:s.boss.x+part.ox+Math.sign(part.ox)*22,y:s.boss.y},5)];
  step(s,dt);
  assert.equal(part.hp,0);
 };
 breakGun(first.railGun);
 assert.deepEqual(s.hazards,[other]);
 assert.ok(takeEvents(s).includes('barrage-cancel'));
 breakGun(other.railGun);
 assert.equal(s.boss.mode,'recover');assert.equal(s.hazards.length,0);
 tick(s,6);
 assert.equal(s.player.hp,100);assert.equal(s.boss.mode,'recover');assert.equal(s.hazards.length,0);
});
test('a coil burst triggered by a gun hit credits its destroyed rail part only once',()=>{
 const s=railwayCapstone(27,'rocket');
 s.stage='boss';
 s.blocks=[];s.enemies=[];s.powerWave=null;
 Object.assign(s.boss,{active:true,mode:'aim',timer:3});
 s.operation.support='breach';
 s.weapons.forEach(w=>{w.cd=999;});
 s.coil=RULES.modules.coil.threshold[1];
 const part=s.boss.parts[0];
 part.hp=10;
 s.shots=[bullet(s,{...partPosition(s,part),id:part.id},2)];
 step(s,dt);
 assert.equal(part.hp,0);
 assert.equal(s.stats.railGunsDestroyed,1);
});
test('a burning rail gun that breaks on the final warning tick cannot hit its lane',()=>{
 const s=railEncounter();step(s,dt);
 const lane=s.hazards.find(h=>h.tracked),part=s.boss.parts[lane.railGun];
 Object.assign(part,{hp:1,burn:1,burnTick:.01,burnDps:10,x:s.boss.x+part.ox,y:s.boss.y});
 lane.timer=.02;
 step(s,1/30);
 assert.equal(part.hp,0);assert.equal(s.player.hp,100);assert.ok(!s.hazards.includes(lane));
 assert.ok(takeEvents(s).includes('barrage-cancel'));
});
test('b25 checkpoint drops a dead gun warning while preserving a live and a fired lane',()=>{
 const s=railEncounter();
 Object.assign(s,regionLayout(mapSeed(s.seed,1),1));
 s.balanceRevision='b25-convoy-routes';s.boss.mode='salvo';s.boss.timer=.9;s.boss.parts[0].hp=0;
 const lane=x=>({x,y:600,w:220,h:900,r:0,lane:true,timer:.7});
 s.hazards=[lane(500),lane(800),lane(1100),{...lane(500),hit:true,timer:-.1}];
 const r=restore(snapshot(s));
 assert.deepEqual(r.hazards.map(h=>[h.x,!!h.hit]),[[800,false],[1100,false],[500,true]]);
 assert.equal(r.boss.timer,.9);
});
test('relay progresses only while in range and port control offers a real safety or loot trade',()=>{
 const s=quietOperation();s.operation.region=1;s.sites=[{id:'relay',kind:'relay',name:'relay',state:'active',x:800,y:800,progress:0}];tick(s,1);assert.ok(s.sites[0].progress>.9);s.player.x=1100;const before=s.sites[0].progress;tick(s,1);assert.equal(s.sites[0].progress,before);
 const p=quietOperation();p.operation.region=2;p.sites=[{id:'control',kind:'control',name:'control',state:'ready',x:800,y:800}];step(p,dt);assert.equal(p.choice.type,'control');const loot=restore(snapshot(p));assert.ok(choose(p,'control:jam'));assert.equal(p.operation.jammed,true);assert.ok(choose(loot,'control:loot'));assert.equal(loot.choice.type,'armory');assert.equal(loot.choice.quality,'rare');
});
test('campaign rewards settle once and research adds a future slotted candidate rather than free damage',()=>{
 const s=quietOperation();let p=beginProfile(emptyProfile(),s);for(let i=0;i<3;i++){clearRegion(s);if(i<2)choose(s,'advance');}choose(s,'extract');p=settleProfile(p,s);assert.equal(p.credits,710);assert.ok(p.milestones.medic);assert.equal(p.records.wins,1);const again=settleProfile(p,s);assert.equal(again.credits,710);const researched=buyResearch(p,'medic');assert.equal(researched.credits,410);assert.deepEqual(researched.research,['medic']);assert.deepEqual(researched.trials,['medic']);assert.equal(buyResearch(researched,'medic'),null);assert.equal(p.credits,710);
 const next=createOperation(71,researched.research,'medic');next.sites.forEach(n=>n.state='done');next.enemies=[];next.spawnClock=999;supply(next);assert.ok(next.choices.some(c=>c.module==='medic'));assert.equal(next.modules.length,0);assert.ok(choose(next,'module:medic'));assert.equal(next.modules[0].rank,1);assert.equal(next.stats.researchTrialPicked,'medic');
});
test('a settled fusion unlocks shrapnel in a fresh sortie and its payload uses the equipped research',()=>{
 const s=quietOperation(),profile=beginProfile(emptyProfile(),s);s.weapons[0].fusion={secondary:'r',branch:'homing',overflow:0};
 for(let i=0;i<3;i++){clearRegion(s);if(i<2)choose(s,'advance');}choose(s,'extract');
 const settled=settleProfile(profile,s),researched=buyResearch(settled,'shrapnel');
 assert.deepEqual(settled.recent[0].researchUnlocked,['medic','shrapnel']);
 assert.equal(settled.credits-researched.credits,350);
 const {run,next}=freshSortie(researched,16);run.enemies=[];run.spawnClock=999;run.sites.forEach(site=>site.state='done');
 assert.deepEqual(run.weapons.map(w=>[w.id,w.level]),[['h',1]]);assert.equal(run.modules.length,0);
 assert.ok(supply(run).every(c=>c.id!=='module:shrapnel'));assert.ok(choose(run,'gun:r'));
 assert.equal(supply(run,'supply-b').find(c=>c.id==='module:shrapnel')?.label,'새 연구 · 첫 실전');assert.ok(choose(run,'module:shrapnel'));
 const checkpoint=checkpointProfile(next,run);assert.deepEqual(checkpoint.research,['shrapnel']);assert.deepEqual(checkpoint.trials,['shrapnel']);
 assert.deepEqual(checkpoint.active.run.trials,[]);
 Object.assign(run.weapons[0],{level:4,branch:'ricochet',cd:999});Object.assign(run.weapons[1],{level:4,branch:'homing',cd:999});run.modules.push({id:'coil',rank:2});assert.ok(action(run,'gear'));assert.ok(choose(run,'fusion:h:r'));
 const dummy=enemy('fused-hit',run.player.x,run.player.y-100,'rifle',1000);run.enemies=[dummy];run.shots=[bullet(run,dummy,1)];step(run,dt);
 assert.equal(run.stats.payloadBursts,1);assert.equal(run.stats.shrapnelBursts,1);assert.equal(run.effects.filter(f=>f.type==='shrapnel').length,3);
 assert.equal(run.effects.filter(f=>f.type==='payload-impact').length,1);
 assert.ok(!run.effects.some(f=>f.type==='payload'));
 tick(run,.3);assert.equal(run.stats.shrapnelBursts,1);
});
test('a pending route trial keeps the signature module and prioritizes the matching experiment',()=>{
 for(const [gun,site,signature,experiment] of [
  ['r','supply-c','coil','shrapnel'],['f','supply-b','catalyst','thermal']
 ]){
  const s=quietOperation();s.research=['medic',experiment];s.trials=[...s.research];
  supply(s);assert.ok(choose(s,`gun:${gun}`));
  if(gun==='f')s.modules.push({id:'coil',rank:1});
  for(const cards of [supply(s,site),null]){
   if(!cards)assert.ok(reroll(s));
   assert.equal(s.choices.length,4);
   assert.ok(s.choices.some(c=>c.id===`coast:${gun}`));
   assert.ok(s.choices.some(c=>c.module===signature&&c.label==='이 동선의 특화 모듈'));
   assert.ok(s.choices.some(c=>c.module===experiment&&c.label==='새 연구 · 첫 실전'));
  }
  assert.ok(choose(s,`module:${signature}`));
  assert.deepEqual(s.trials,['medic',experiment]);
 }
});
test('a returned turret can field-test shrapnel at rescue or keep H and take the mortar route',()=>{
 const p=emptyProfile();p.milestones.coastTurret=true;p.research=['shrapnel'];p.trials=['shrapnel'];
 for(const opening of ['module:shrapnel','gun:h']){
  const {run}=freshSortie(p,28,null,'fio',null,null,null,'turret',true);
  run.enemies=[];run.spawnClock=999;run.weapons[0].cd=999;
  assert.ok(supply(run).find(c=>c.id==='module:shrapnel')?.trial);
  assert.ok(choose(run,opening));
  const battery=run.sites.find(site=>site.coastApproach==='r');
  if(opening==='gun:h'){
   assert.equal(coastLead(run),battery);
   assert.ok(supply(run,battery.id).find(c=>c.id==='module:shrapnel')?.trial);
   assert.ok(run.choices.some(c=>c.id==='module:coil'));
   assert.ok(choose(run,'module:shrapnel'));
  }else assert.notEqual(coastLead(run),battery);
  assert.deepEqual(run.modules,[{id:'shrapnel',rank:1}]);
  assert.equal(run.weapons.length,opening==='gun:h'?2:1);
 }
 const {run}=freshSortie(p,28,null,'fio',null,null,null,'turret',true);
 run.enemies=[];run.spawnClock=999;run.weapons[0].cd=999;supply(run);assert.ok(choose(run,'gun:f'));
 assert.equal(coastLead(run)?.coastApproach,'r');
});
test('thermal preparation keeps the coastal coil when the medic trial shares its crate',()=>{
 for(const [seed,at] of [[16,null],[17,'coast'],[18,'rail'],[27,null],[28,'coast'],[31,'rail']]){
  const paid=at!==null;
  const p=emptyProfile();
  Object.assign(p,{credits:500,research:['medic','thermal'],trials:paid?['medic']:['medic','thermal']});
  const {run}=freshSortie(p,seed,null,'fio',paid?'thermal':null,null,at==='coast'?at:null,'standard',true);
  Object.assign(run,{enemies:[],blocks:[],spawnClock:999});
  supply(run);assert.ok(choose(run,'gun:f'));
  assert.equal(coastLead(run).id,'supply-c');
  assert.equal(supply(run,'supply-c')[0].id,'module:coil');
  assert.ok(run.choices.some(c=>c.id==='module:medic'));
  assert.ok(reroll(run));
  const resumed=restore(snapshot(run));
  assert.ok(choose(resumed,'module:coil'));
  assert.equal(coastLead(resumed).id,'supply-b');
  if(at==='rail'){
   assert.ok(supply(resumed,'supply-b').every(c=>c.id!=='requisition:thermal'));
   continue;
  }
  const thermal=paid?'requisition:thermal':'module:thermal';
  assert.equal(supply(resumed,'supply-b')[0].id,thermal);
  assert.ok(choose(resumed,thermal));
  assert.deepEqual(resumed.modules,[{id:'coil',rank:1},{id:'thermal',rank:1}]);
  assert.deepEqual(resumed.trials,['medic']);
 }
});
test('the equipped thermal module retains its prerequisite coil until it is removed',()=>{
 const s=quietOperation();s.research=['thermal','medic'];s.trials=[...s.research];
 s.weapons.push({...makeWeapon('f'),uid:'fire'});
 s.modules=['coil','magnet','ricochet','catalyst'].map(id=>({id,rank:1}));
 supply(s,'supply-b');
 assert.equal(choose(s,'module:thermal',{slot:0}),false);
 assert.deepEqual(s.trials,['thermal','medic']);assert.equal(s.modules[0].id,'coil');
 assert.ok(choose(s,'module:thermal',{slot:1}));
 assert.equal(s.modules[1].id,'thermal');assert.deepEqual(s.trials,['medic']);
 supply(s,'supply-c');
 assert.equal(choose(s,'module:medic',{slot:0}),false);
 assert.ok(choose(s,'module:medic',{slot:1}));
 assert.equal(s.modules[0].id,'coil');assert.equal(s.modules[1].id,'medic');
});
test('researched effects are conditional, capped and cannot recursively trigger themselves',()=>{
 const s=quiet();s.modules=[{id:'shrapnel',rank:1}];s.enemies=[enemy('burst',940,800,'rifle',1000),enemy('fringe',1012,800,'rifle',5)];s.shots=[{...bullet(s,s.enemies[0],50),rocket:true,radius:50}];step(s,dt);assert.equal(s.stats.shrapnelBursts,1);assert.equal(s.effects.filter(f=>f.type==='shrapnel').length,3);assert.equal(s.stats.shrapnelKills,1);assert.ok(s.stats.shrapnelHits>1);
 const m=quiet();m.modules=[{id:'medic',rank:1}];m.player.hp=m.player.maxHp-4;m.enemies=[enemy('elite-a',940,800,'officer',1),enemy('elite-b',960,800,'officer',1)];m.shots=m.enemies.map(e=>bullet(m,e));step(m,dt);assert.equal(m.player.hp,m.player.maxHp);assert.equal(m.stats.medicRecovered,4);assert.ok(m.medicCd>0);
 const t=quiet();t.modules=[{id:'thermal',rank:1},{id:'coil',rank:1}];t.player.charge=100;t.coil=18;
 const burning={...enemy('burning',940,800,'rifle',1000),burn:2,burnTick:1,burnDps:10};t.enemies=[burning];t.shots=[bullet(t,burning,1)];
 step(t,dt);assert.equal(t.stats.thermalRecovered,0);
 t.player.charge=99;t.coil=18;t.coilCd=t.thermalCd=0;t.shots=[bullet(t,burning,1)];
 step(t,dt);assert.equal(t.player.charge,100);assert.ok(t.stats.thermalRecovered>.9&&t.stats.thermalRecovered<1);
});
test('final stay and menu retreat remain partial until the exit extraction decision',()=>{
 const s=quietOperation();s.operation.region=2;clearRegion(s);choose(s,'stay');const partial=snapshot(s);assert.ok(finish(partial,true,'retreat'));assert.equal(partial.result.won,false);assert.ok(!partial.stats.extractionPaid);Object.assign(s.player,exitGate(s));assert.ok(action(s,'interact'));assert.ok(choose(s,'extract'));assert.ok(s.result.won);assert.ok(s.operation.extracted);
});
test('roaming sorties let players equip from XP and activate a coastal mission before rescue',()=>{
 const {run:s}=freshSortie(emptyProfile(),17,null,'fio',null,null,null,null,true,null,true);
 s.blocks=[];s.enemies=[];s.spawnClock=999;
 const rescue=s.sites.find(site=>site.opening),battery=s.sites.find(site=>site.coastApproach==='r');
 s.level=2;s.pendingLevels=1;
 assert.ok(action(s,'upgrade'));
 assert.ok(s.choices.some(c=>c.kind==='gun'));
 assert.ok(s.choices.some(c=>c.kind==='module'));
 assert.equal(s.choices.find(c=>c.id==='rank:h').growthCost,2);
 if(!s.choices.some(c=>c.id==='gun:r'))assert.ok(reroll(s));
 assert.ok(choose(s,'gun:r'));
 Object.assign(s.player,{x:battery.x,y:battery.y});
 step(s,dt);
 assert.equal(battery.state,'waiting');
 assert.ok(!s.enemies.some(enemy=>enemy.siteId===battery.id));
 assert.equal(interaction(s)?.id,'site-engage');
 assert.ok(action(s,'interact'));
 const loaded=restore(snapshot(s));
 step(loaded,dt);
 assert.equal(rescue.state,'waiting');
 assert.equal(loaded.sites.find(site=>site.id===battery.id).state,'active');
 assert.equal(loaded.sites.find(site=>site.coastApproach==='f').state,'waiting');
});
test('coastal exploration reveals the equipment only nearby and reserves one kit for the run',()=>{
 const start=seed=>freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true).run;
 const first=start(27),second=start(31);
 for(const [run,kit] of [[first,'burst'],[second,'stride']]){
  const discovery=run.operation.exploration,[west,east]=discovery.caches;
  assert.deepEqual(discovery.caches.map(c=>c.seen),[false,false]);
  assert.equal(west.kit,kit);
  assert.notEqual(interaction(run)?.id,'field-kit');
  Object.assign(run.player,{x:west.x,y:west.y+135});
  step(run,dt);
  assert.equal(west.seen,true);
  assert.equal(east.seen,false);
  assert.equal(run.sites[0].state,'waiting');
  Object.assign(run.player,{x:west.x,y:west.y+41});
  assert.equal(interaction(run)?.id,'field-kit');
  assert.ok(action(run,'interact'));
  assert.equal(discovery.kit,kit);
  assert.equal(run.phase,'playing');
  Object.assign(run.player,{x:east.x,y:east.y+41});
  assert.notEqual(interaction(run)?.id,'field-kit');
  assert.equal(restore(snapshot(run)).operation.exploration.kit,kit);
 }
 for(const seed of [27,39]){
  const run=start(seed);run.level=2;run.pendingLevels=1;
  assert.ok(action(run,'upgrade'));
  assert.ok(run.choices.some(c=>c.kind==='gun'&&['f','r','s'].includes(c.weapon)));
  assert.ok(run.choices.some(c=>c.kind==='module'));
  assert.equal(run.choices.find(c=>c.id==='rank:h').growthLevel,4);
 }
 const rescue=start(27),prisoner=rescue.sites[0];
 Object.assign(rescue.player,{x:prisoner.x,y:prisoner.y});
 step(rescue,dt);
 assert.equal(prisoner.state,'waiting');
 assert.equal(interaction(rescue)?.site,prisoner);
 assert.ok(action(rescue,'interact'));
 step(rescue,dt);
 assert.equal(prisoner.state,'active');
});
test('exploration lets the pilot bank a point for a structural upgrade or reroll a new gun',()=>{
 const start=()=>freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true).run;
 const waiting=start();waiting.level=2;waiting.pendingLevels=1;
 assert.ok(action(waiting,'upgrade'));
 const before=snapshot(waiting);assert.equal(choose(waiting,'rank:h',{branch:'ricochet'}),false);
 assert.deepEqual(snapshot(waiting),before);
 assert.ok(action(waiting,'defer-upgrade'));assert.equal(waiting.pendingLevels,1);
 waiting.level=3;waiting.pendingLevels=2;
 assert.ok(action(waiting,'upgrade'));
 const saved=restore(snapshot(waiting));
 assert.ok(choose(saved,'rank:h',{branch:'ricochet'}));
 assert.deepEqual(saved.weapons.map(w=>[w.id,w.level,w.branch]),[['h',4,'ricochet']]);
 assert.equal(saved.pendingLevels,0);assert.equal(saved.rerolls,2);
 const redraw=start();redraw.level=2;redraw.pendingLevels=1;
 assert.ok(action(redraw,'upgrade'));
 const first=redraw.choices.find(c=>c.kind==='gun').weapon;
 assert.ok(reroll(redraw));assert.notEqual(redraw.choices.find(c=>c.kind==='gun').weapon,first);
 assert.equal(redraw.rerolls,1);
 const fixed=start();fixed.excluded=['f','s'];fixed.level=2;fixed.pendingLevels=1;
 assert.ok(action(fixed,'upgrade'));
 assert.equal(fixed.choices.find(c=>c.kind==='gun').weapon,'r');
 const module=fixed.choices.find(c=>c.kind==='module').id;
 assert.ok(reroll(fixed));
 assert.equal(fixed.choices.find(c=>c.kind==='gun').weapon,'r');
 assert.notEqual(fixed.choices.find(c=>c.kind==='module').id,module);
});
test('discovered equipment keeps its field effect without prescribing an XP recipe',()=>{
 for(const kit of ['burst','stride']){
  const {run}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true);
  const cache=run.operation.exploration.caches.find(c=>c.kit===kit);
  Object.assign(run.player,{x:cache.x,y:cache.y});assert.ok(action(run,'interact'));
  run.level=2;run.pendingLevels=1;assert.ok(action(run,'upgrade'));
  const module=run.choices.find(c=>c.kind==='module');assert.ok(module);
  assert.ok(choose(run,module.id));assert.equal(run.firstNew,null);
  assert.equal(run.operation.exploration.kit,kit);
  assert.equal(run.modules[0].id,module.module);
 }
});
test('field equipment rewards close groups or moving XP through distinct live attacks',()=>{
 const equip=kit=>{
  const {run}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true);
  const cache=run.operation.exploration.caches.find(c=>c.kit===kit);
  Object.assign(run.player,{x:cache.x,y:cache.y});
  assert.ok(action(run,'interact'));
  run.blocks=[];run.enemies=[];run.spawnClock=999;run.director.officerClock=999;
  run.sites.forEach(n=>n.state='done');
  Object.assign(run.player,{x:800,y:920});
  return run;
 };
 const burst=equip('burst'),target=enemy('primary',900,900,'rifle',10);
 const close=[enemy('neighbor-a',940,900),enemy('neighbor-b',937,936)],far=enemy('far',1070,900);
 burst.enemies=[target,...close,far];burst.weapons[0].cd=999;burst.shots=[bullet(burst,target)];
 step(burst,dt);
 assert.equal(burst.stats.fieldKitBursts,1);
 assert.ok(close.every(e=>e.hp<100));assert.equal(far.hp,100);
 const stride=equip('stride');stride.enemies=[enemy('target',1000,920)];
 stride.weapons[0].cd=999;
 stride.gems=[{x:stride.player.x,y:stride.player.y,value:1,age:0}];
 step(stride,dt);
 assert.equal(stride.operation.exploration.until,undefined);
 stride.gems=[{x:stride.player.x,y:stride.player.y,value:1,age:0}];
 step(stride,dt,{x:1,y:0});
 assert.ok(stride.operation.exploration.until>stride.t+2);
 stride.weapons[0].cd=0;
 step(stride,dt,{x:1,y:0});
 assert.ok(stride.weapons[0].cd<weaponStats(stride.weapons[0]).interval*.75);
 assert.equal(stride.stats.fieldKitShots,1);
});
test('roaming rail and harbor missions wait for a local interaction',()=>{
 for(const [region,id] of [[1,'rail-relay'],[2,'port-control']]){
  const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true);
  Object.assign(s.operation,{region,cleared:region});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  Object.assign(s,regionLayout(mapSeed(s.seed,region),region,null,true));
  s.boss=regionBoss(region,s.seed);
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  const site=s.sites.find(n=>n.id===id);
  Object.assign(s.player,{x:site.x,y:site.y+120});
  step(s,dt);
  assert.ok(s.sites.every(n=>n.state==='waiting'));
  assert.equal(interaction(s)?.site?.id,id);
  const prior=snapshot(s);
  prior.balanceRevision='b77-voluntary-coastal-missions';
  delete prior.operation.portLayout;
  const resumed=restore(prior);
  assert.ok(action(resumed,'interact'));
  const loaded=restore(snapshot(resumed));
  Object.assign(loaded.player,{x:800,y:1040});
  step(loaded,dt);
  assert.equal(loaded.sites.find(n=>n.id===id).state,'active');
  assert.ok(loaded.sites.filter(n=>n.id!==id).every(n=>n.state==='waiting'));
  assert.ok(loaded.enemies.some(e=>e.siteId===id));
 }
});
test('a roaming front starts its boss at the growth deadline without requiring a site',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true);
 s.sites.forEach(site=>{site.state='waiting';});
 s.enemies=[];s.operation.regionTime=74.98;s.spawnClock=999;
 step(s,dt);
 assert.equal(s.stage,'field');
 step(s,dt);
 assert.equal(s.stage,'boss');
 assert.equal(s.boss.active,true);
 assert.ok(s.sites.every(site=>site.state==='waiting'));
 assert.equal(s.operation.coastSalvage.plan,'break');
 assert.equal(restore(snapshot(s)).operation.roaming,true);
 for(const [region,time] of [[1,85],[2,95]]){
  const {run:front}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true);
  Object.assign(front.operation,{region,cleared:region,regionTime:time-.02});
  Object.assign(front,regionLayout(mapSeed(front.seed,region),region,null,true));
  front.boss=regionBoss(region,front.seed);
  front.enemies=[];front.spawnClock=999;
  step(front,dt);
  assert.equal(front.stage,'field');
  step(front,dt);
  assert.equal(front.stage,'boss');
  assert.equal(front.boss.active,true);
 }
});
test('roaming field supplies use distinct blast and XP effects',()=>{
 const s=quietOperation();
 s.operation.roaming=true;
 s.gems=[{x:800,y:800,value:0,age:0,pickup:'bomb'},{x:810,y:800,value:0,age:0,pickup:'magnet'},{x:1100,y:1000,value:5,age:0}];
 const near=enemy('near',935,800,'rifle',5),far=enemy('far',1250,800,'rifle',5);
 s.enemies=[near,far];
 step(s,dt);
 assert.equal(near.dead,true);
 assert.equal(far.dead,false);
 assert.ok(s.gems.some(gem=>gem.pickup==='magnet'));
 const elsewhere=s.gems.filter(gem=>!gem.pickup).reduce((sum,gem)=>sum+gem.value,0);
 step(s,dt);
 assert.equal(s.gems.length,0);
 assert.equal(s.xp,elsewhere);
});
test('roaming XP follows real movement and respects cover',()=>{
 const s=quietOperation();
 s.operation.roaming=true;
 s.blocks=[{id:'cover',x:760,y:750,w:24,h:115,hp:-1}];
 const open={x:800,y:905,value:3,age:0},behindCover={x:750,y:800,value:4,age:0};
 s.gems=[open,behindCover];
 step(s,dt,{x:-1,y:0});
 assert.equal(s.player.x,800);
 assert.equal(pickupReach(s),65);
 assert.deepEqual(s.gems.map(g=>[g.x,g.y]),[[800,905],[750,800]]);
 step(s,dt,{x:1,y:0});
 assert.equal(pickupReach(s),112);
 assert.ok(open.y<905);
 assert.deepEqual([behindCover.x,behindCover.y],[750,800]);
 tick(s,.3,{x:0,y:1});
 assert.equal(s.xp,3);
 assert.deepEqual(s.gems,[behindCover]);
 step(s,dt);
 assert.equal(pickupReach(s),65);
});
test('seed 19 can extract after all three fronts with evolved fire and no checkpoint edits',()=>{
 const run=pilot(19,'fire',{operation:true,pursuit:'all',maxSeconds:240});
 assert.ok(run.won&&!run.stalled);assert.equal(run.regions,3);assert.ok(run.hp>0);assert.ok(run.weapons.some(w=>w.id==='f'&&w.evolved));
});
test('checkpoints and settlements reject a different run instance including same-seed replay',()=>{
 const a=quietOperation(),p=beginProfile(emptyProfile(),a),other=quietOperation();const q=beginProfile({...emptyProfile(),sequence:1},other);assert.notEqual(a.runId,other.runId);for(let i=0;i<3;i++){clearRegion(other);if(i<2)choose(other,'advance');}choose(other,'extract');const before=snapshot(p);assert.throws(()=>checkpointProfile(p,other));assert.throws(()=>settleProfile(p,other));assert.deepEqual(p,before);assert.equal(q.active.runId,other.runId);
});
test('campaign holdout opens D2 after D1 with rising score and finite credit basis',()=>{
 const s=quietOperation();clearRegion(s);choose(s,'stay');assert.ok(action(s,'challenge'));assert.equal(s.challenge.tier,1);s.operation.holdoutKills=HOLDOUT.rareKills;s.challenge.targets.forEach(id=>{s.enemies.find(e=>e.id===id).dead=true;});step(s,dt);assert.equal(s.challenge.state,'complete');assert.equal(s.stats.challenge,1);const score=s.stats.score;assert.ok(choose(s,'support:breach'));assert.ok(action(s,'challenge'));assert.equal(s.challenge.tier,2);s.challenge.targets.forEach(id=>{s.enemies.find(e=>e.id===id).dead=true;});step(s,dt);assert.equal(s.stats.challenge,2);assert.equal(s.stats.score-score,1000);assert.equal(s.stats.challengeWins,2);
});
test('the paused gate can call a real contract or leave the clock and early aid uncommitted',()=>{
 const gate=quietOperation();clearRegion(gate);
 const passive=restore(snapshot(gate)),crowded=restore(snapshot(gate));
 assert.match(gateContractDetails(gate).cost,/선발 지원 포기/);
 assert.ok(choose(passive,'stay'));assert.equal(passive.challenge,null);
 assert.ok(action(passive,'interact'));assert.ok(choose(passive,'advance'));
 assert.equal(passive.operation.support,'vanguard');
 crowded.enemies=Array.from({length:159},(_,i)=>enemy(`crowd-${i}`,800,550));
 const crowdedBefore=snapshot(crowded);assert.equal(action(crowded,'gate-challenge'),false);assert.deepEqual(crowded,crowdedBefore);

 const start=gate.t;
 assert.ok(action(gate,'gate-challenge'));assert.equal(gate.phase,'playing');assert.equal(gate.t,start);
 assert.equal(gate.challenge.type,'hunt');assert.equal(gate.challenge.reserveAt,HOLDOUT.coastReserveDelay);
 assert.equal(action(gate,'gate-challenge'),false);
 const saved=restore(snapshot(gate));
 const legacy=restore(snapshot(gate));delete legacy.challenge.reserveAt;
 tick(saved,HOLDOUT.coastReserveDelay+.05);tick(legacy,HOLDOUT.coastReserveDelay+.05);
 assert.ok(saved.enemies.filter(e=>e.cohort==='holdout').length>=HOLDOUT.rareKills);
 assert.ok(!legacy.enemies.some(e=>e.cohort==='holdout'));
 assert.equal(saved.operation.holdoutKills,0);assert.equal(saved.challenge.reserveAt,undefined);
 assert.equal(saved.phase,'playing');assert.ok(takeEvents(saved).includes('hunt-reserve'));
 assert.ok(action(saved,'interact'));assert.ok(choose(saved,'advance'));
 assert.equal(saved.operation.support,null);
});
test('rare parts wait for actual reinforcements and match the fixed seed preview',()=>{
 const s=quietOperation();clearRegion(s);assert.ok(choose(s,'stay'));assert.ok(action(s,'challenge'));
 s.enemies.filter(e=>e.cohort==='challenge').forEach(e=>e.dead=true);step(s,dt);
 assert.ok(s.challenge.secured);assert.equal(s.phase,'playing');assert.equal(s.stats.challengeWins,undefined);
 s.operation.holdoutKills=HOLDOUT.rareKills-1;
 const guard={...enemy('reinforcement',1150,850,'rifle',10),cohort:'holdout'};
 s.enemies=[guard];s.shots=[bullet(s,guard)];step(s,dt);
 assert.equal(s.operation.holdoutKills,HOLDOUT.rareKills);assert.equal(s.stats.holdoutDefeated,1);
 assert.equal(s.choice.quality,'rare');
 assert.deepEqual(s.choices.filter(c=>c.kind==='front-support').map(c=>c.key),holdoutParts(s.seed,0));
 assert.ok(s.choices.some(c=>c.kind==='resupply'));
});
test('coast demolition holdout offers two parts that change the next rail fight',()=>{
 const s=createOperation(27,[],null,null,'fio','standard');
 Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
 s.operation.cleared=1;s.stage='holdout';s.boss.dead=true;s.boss.hp=0;s.boss.parts[0].hp=0;
 s.enemies=[];s.blocks=[];s.sites.forEach(site=>site.state='done');
 Object.assign(s.player,exitGate(s));assert.ok(action(s,'interact'));
 assert.deepEqual(s.choices.filter(c=>c.kind==='advance').map(c=>c.support),['breach','vanguard']);
 const preview=gateContractDetails(s);
 assert.deepEqual(preview.parts.map(part=>part.id),['overrun','recovery']);
 assert.match(preview.cost,/전진 지원 종료/);
 assert.ok(action(s,'gate-challenge'));
 s.enemies.filter(e=>e.cohort==='challenge').forEach(e=>e.dead=true);
 s.operation.holdoutKills=HOLDOUT.rareKills;
 step(s,dt);
 assert.deepEqual(s.choices.map(c=>c.id),['support:overrun','support:recovery','resupply:pursuit-mixed']);
 const dashKit=snapshot(s);
 for(const [run,part] of [[dashKit,'overrun'],[s,'recovery']]){
  assert.ok(choose(run,`support:${part}`));
  Object.assign(run.player,exitGate(run));
  assert.ok(action(run,'interact'));
  assert.deepEqual(run.choices.filter(c=>c.kind==='advance').map(c=>c.id),['advance']);
  assert.ok(choose(run,'advance'));
  assert.equal(run.operation.support,part);
  assert.equal(run.operation.region,1);
 }
});
test('fast advance gives one longer warning, while late advance skips the early kit',()=>{
 const warning=holdTime=>{
  const s=quietOperation();clearRegion(s);s.holdTime=holdTime;assert.ok(choose(s,'advance'));
  s.stage='boss';Object.assign(s.boss,{active:true,mode:'aim',timer:0});step(s,dt);
  const first=s.hazards.find(h=>h.lane).timer;
  s.hazards=[];Object.assign(s.boss,{mode:'aim',timer:0});step(s,dt);
  return {first,second:s.hazards.find(h=>h.lane).timer,uses:s.stats.supportUses?.[1]||0};
 };
 const early=warning(0),late=warning(HOLDOUT.grace);
 assert.equal(early.uses,1);assert.equal(late.uses,0);assert.equal(early.first-late.first,1);assert.equal(early.second,late.second);
});
test('advance preview matches emergency stabilization and preserves tuning',()=>{
 for(const [hp,expected] of [[25,60],[43,63],[95,100]]){
  const s=quietOperation();clearRegion(s);
  Object.assign(s.player,{hp,charge:90});
  const card=s.choices.find(c=>c.id==='advance'),tuning=s.tuning;
  assert.equal(choiceDetails(s,card).cost,`체력 ${hp} → ${expected} · 충전 90 → 100`);
  assert.ok(choose(s,'advance'));assert.equal(s.player.hp,expected);
  assert.equal(s.player.charge,100);assert.equal(s.tuning,tuning);
 }
});
test('a holdout reward carries only to the next front and survives a checkpoint',()=>{
 const s=quietOperation(),profile=beginProfile(emptyProfile(),s);
 clearRegion(s);choose(s,'stay');assert.ok(action(s,'challenge'));
 const resumed=restore(checkpointProfile(profile,s).active.run);
 resumed.operation.holdoutKills=HOLDOUT.rareKills;
 for(const target of resumed.enemies)if(resumed.challenge.targets.includes(target.id))target.dead=true;
 step(resumed,dt);assert.equal(resumed.choice.type,'pursuit-reward');assert.equal(resumed.choices.length,3);
 const offered=restore(checkpointProfile(profile,resumed).active.run),reach=pickupReach(offered);
 assert.ok(choose(offered,'support:recovery'));assert.equal(pickupReach(offered),reach);
 assert.equal(choose(offered,'support:breach'),false);
 assert.ok(action(offered,'interact'));assert.ok(choose(offered,'advance'));
 assert.equal(pickupReach(restore(snapshot(offered))),reach+55);
 clearRegion(offered);assert.ok(choose(offered,'advance'));assert.equal(pickupReach(offered),reach);
});
test('front support changes the actual damage path for armor and crowd builds',()=>{
 const armor=quietOperation();armor.operation.region=1;armor.stage='boss';armor.boss.active=true;
 armor.boss.x=1000;armor.boss.y=800;armor.boss.timer=999;armor.boss.spawnClock=999;
 armor.shots=[bullet(armor,{x:920,y:800})];
 const breach=restore(snapshot(armor));breach.operation.support='breach';
 step(armor,dt);step(breach,dt);
 assert.equal(armor.boss.parts[0].hp,350);assert.equal(breach.boss.parts[0].hp,295);

 const crowd=quietOperation();crowd.operation.support='overrun';crowd.player.dash=.01;
 crowd.enemies=[enemy('near',850,800,'rifle',100),enemy('far',1000,800,'rifle',100)];
 step(crowd,dt);assert.deepEqual(crowd.enemies.map(e=>e.hp),[15,100]);
});
function supportArena(index,support,mode){
 const s=quietOperation();Object.assign(s.operation,{region:index,support});s.stage='boss';
 Object.assign(s.boss,{active:true,x:800,y:250,mode,cycle:1,timer:999,spawnClock:999});return s;
}
test('a real captured fan can interrupt both harbor side batteries from the same reload volley',()=>{
 const setup=(seed,evolved=false)=>{
  const s=createOperation(seed,[],null,null,'fio','turret');
  Object.assign(s.operation,{region:2,cleared:2,support:null});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  s.sites=[{id:'port-control',kind:'control',state:'ready',x:800,y:535}];
  Object.assign(s.player,{x:800,y:535});
  Object.assign(s.weapons[0],{cd:999,...(evolved?{level:6,evolved:true,branch:'homing'}:{})});
  step(s,dt);
  assert.deepEqual(s.choices.map(c=>c.id),['control:crossfire','control:jam','control:loot']);
  assert.ok(choose(s,'control:crossfire'));
  s.stage='boss';s.boss={...regionBoss(2,seed),active:true,mode:'recover',cycle:1,timer:2.6,spawnClock:999};
  Object.assign(s.player,{x:800,y:388});s.weapons[0].cd=0;
  return s;
 };
 for(const [seed,evolved] of [[17,false],[18,true]]){
  const s=setup(seed,evolved);
  assert.equal(harborFanCue(s).state,'ready');
  s.weapons[0].cd=.3;
  assert.equal(harborFanCue(s).state,'loading');
  s.boss.timer=.6;
  assert.equal(harborFanCue(s).state,'late');
  s.boss.timer=2.6;
  const gun=partPosition(s,s.boss.parts[0]);
  s.blocks=[{x:(s.player.x+gun.x)/2-10,y:(s.player.y+gun.y)/2-10,w:20,h:20}];
  assert.equal(harborFanCue(s).state,'blocked');
  s.blocks=[];s.weapons[0].cd=0;
  step(s,dt);
  assert.equal(harborFanCue(s).state,'flight');
  s.boss.mode='aim';
  assert.equal(harborFanCue(s).state,'wait');
  s.boss.mode='recover';
  assert.equal(s.shots.filter(q=>q.crossfire).length,evolved?6:4);
  const resumed=restore(snapshot(s));
  tick(resumed,.5);
  assert.equal(resumed.stats.harborCrossfires,1);
  assert.ok(resumed.boss.parts.every(p=>p.hp>0));
  assert.equal(resumed.boss.crossfireCycle,2);
  assert.equal(resumed.stats.harborCrossfireRounds,undefined);
  assert.equal(takeEvents(resumed).filter(e=>e==='barrage-cancel').length,1);
  resumed.weapons[0].cd=999;
  const warning=restore(snapshot(resumed));
  tick(warning,4.05);
  assert.equal(warning.boss.cycle,2);
  assert.deepEqual(warning.hazards.map(h=>h.portRound),['lock']);
  assert.equal(warning.stats.harborCrossfireRounds,4);
  tick(warning,1.2);
  assert.ok(warning.enemyShots.some(q=>q.portFan));
 }
 const offset=setup(17,true);offset.player.x+=55;
 const late=setup(17,true);late.boss.timer=.25;
 assert.equal(harborFanCue(offset).state,'approach');
 assert.equal(harborFanCue(late).state,'late');
 for(const s of [offset,late]){
  tick(s,.55);
  assert.equal(s.stats.harborCrossfires,undefined);
 }
 const corner=setup(18,true);
 Object.assign(corner.player,{x:824,y:400});corner.boss.timer=.42;
 tick(corner,.48);
 assert.equal(corner.stats.harborCrossfires,1);
 const combined=setup(17,true);
 combined.weapons.push({...makeWeapon('h'),fusion:{secondary:'r',branch:'incendiary',overflow:0}});
 assert.deepEqual(portTacticKeys(combined),['crossfire','ember']);
 combined.weapons.at(-1).fusion.branch='homing';
 assert.deepEqual(portTacticKeys(combined),['crossfire','signal']);
 const split=setup(17,true);
 step(split,dt);
 for(const shot of split.shots)if(shot.crossfire&&shot.vx>0)shot.crossfire={...shot.crossfire,volley:2};
 split.stats.turretVolleys=2;
 tick(split,.55);
 assert.equal(split.stats.harborCrossfires,undefined);
});
test('focused Inferno holds the clear harbor core line at midrange during reload only',()=>{
 const setup=(branch='focused',mode='recover')=>{
  const s=supportArena(2,null,mode);
  s.weapons=[{...makeWeapon('f'),uid:'fire',level:6,branch,evolved:true,cd:0}];
  s.enemies=[enemy('screen',800,410,'rifle',500)];
  Object.assign(s.player,{x:800,y:535});
  return s;
 };
 const focused=setup(),before=focused.boss.hp;
 step(focused,dt);
 assert.equal(focused.stats.infernoCoreHits,1);
 assert.equal(focused.enemies[0].hp,500);
 assert.ok(Math.abs(before-focused.boss.hp-weaponStats(focused.weapons[0]).damage*1.4*1.6)<1e-9);
 const moving=setup(),sweep=setup('trail'),warning=setup('focused','aim'),blocked=setup();
 blocked.blocks=[{x:775,y:290,w:50,h:70,hp:-1}];
 step(moving,dt,{x:1,y:0});step(sweep,dt,{x:1,y:0});step(warning,dt);step(blocked,dt);
 for(const s of [moving,sweep,warning,blocked])assert.equal(s.stats.infernoCoreHits,undefined);
 assert.ok(sweep.enemies[0].hp<500);
 assert.ok(sweep.zones.some(zone=>zone.source==='wake'));
});
test('the harbor control cards match equipped capstones and focused fire extends one reload per cycle',()=>{
 const s=supportArena(2,null,'recover');
 s.stage='field';s.boss.active=false;
 Object.assign(s.weapons[0],{level:6,evolved:true,branch:'ricochet',fusion:{secondary:'r',branch:'incendiary',overflow:0}});
 s.weapons.push({...makeWeapon('f'),uid:'fire',level:6,evolved:true,branch:'focused',cd:999});
 s.sites=[{id:'port-control',kind:'control',state:'ready',x:800,y:535,name:'항구 관제소'}];
 Object.assign(s.player,{x:800,y:535});step(s,dt);
 assert.deepEqual(s.choices.map(c=>c.id),['control:lens','control:ember','control:jam','control:loot']);
 assert.ok(choose(s,'control:lens'));
 s.stage='boss';s.boss.active=true;s.boss.timer=2;
 const flame=s.weapons[1];flame.cd=0;step(s,dt);
 assert.ok(Math.abs(s.boss.timer-(2+.8-dt))<1e-9);
 flame.cd=0;step(s,dt);
 assert.ok(Math.abs(s.boss.timer-(2+.8-2*dt))<1e-9);
 assert.equal(s.stats.frontTactics[2],1);
});
test('Inferno wake ignites the harbor coolant pipe once per reload even after the side armor is gone',()=>{
 const s=supportArena(2,null,'salvo');
 s.stage='field';s.boss.active=false;
 s.weapons=[{...makeWeapon('f'),uid:'fire',level:6,evolved:true,branch:'trail',cd:999}];
 s.sites=[{id:'port-control',kind:'control',state:'ready',x:800,y:535,name:'항구 관제소'}];
 Object.assign(s.player,{x:800,y:535});step(s,dt);
 assert.deepEqual(s.choices.map(c=>c.id),['control:wake','control:signal','control:jam','control:loot']);
 assert.ok(choose(s,'control:wake'));
 s.stage='boss';s.boss.active=true;
 const point=portWakePoint(s.boss);
 Object.assign(s.player,{x:point.x+52,y:point.y});step(s,dt,{x:0,y:1});
 tick(s,.27);
 assert.equal(s.stats.frontTactics?.[2],undefined);
 s.boss.mode='recover';
 const ready=restore(snapshot(s)),blocked=restore(snapshot(s)),exposed=restore(snapshot(s));
 blocked.blocks=[{x:point.x+25,y:point.y-30,w:8,h:75,hp:-1}];
 exposed.boss.parts[1].hp=0;
 const before=ready.boss.parts[1].hp,hull=exposed.boss.hp;
 tick(ready,.26);tick(blocked,.26);tick(exposed,.26);
 assert.equal(before-ready.boss.parts[1].hp,180);
 assert.equal(hull-exposed.boss.hp,180);
 assert.equal(exposed.stats.frontTactics[2],1);
 assert.equal(ready.stats.frontTactics[2],1);
 assert.equal(blocked.stats.frontTactics?.[2],undefined);
 const resumed=restore(snapshot(ready));tick(resumed,.26);
 assert.equal(resumed.stats.frontTactics[2],1);
});
test('overrun opens the harbor pipe for Trail Inferno and shares its use with the control tactic',()=>{
 const s=supportArena(2,'overrun','recover');
 s.operation.harborPayoff={};
 s.weapons=[{...makeWeapon('f'),uid:'fire',level:6,evolved:true,branch:'trail',cd:999}];
 const point=portWakePoint(s.boss),side=Math.sign(point.x-s.boss.x);
 const armor=s.boss.parts[1],before=armor.hp;
 Object.assign(s.player,{x:s.boss.x,y:point.y});
 tick(s,.25,{x:side,y:0});
 assert.equal(armor.hp,before);
 const blocked=restore(snapshot(s)),idle=restore(snapshot(s)),withControl=restore(snapshot(s)),exposed=restore(snapshot(s));
 const open=run=>{
  assert.ok(action(run,'dash'));
  tick(run,.18,{x:side,y:0});
 };
 blocked.blocks=[{x:point.x-4,y:point.y-28,w:8,h:56,hp:-1}];
 open(blocked);tick(blocked,.28);
 assert.equal(blocked.boss.parts[1].hp,before);
 assert.equal(blocked.operation.harborPayoff.wakeHits,undefined);
 assert.ok(action(idle,'dash'));tick(idle,.5);
 assert.equal(idle.boss.parts[1].hp,before);
 assert.equal(idle.operation.harborPayoff.wakeHits,undefined);
 withControl.operation.tactic='wake';
 delete withControl.operation.harborPayoff;
 open(withControl);tick(withControl,.28);
 assert.equal(withControl.boss.parts[1].hp,before-320);
 assert.equal(withControl.operation.harborPayoff.wakeHits,1);
 assert.equal(withControl.stats.frontTactics?.[2],undefined);
 armor.hp=250;
 open(s);tick(s,.28);
 assert.equal(armor.hp,0);
 assert.deepEqual(s.operation.harborPayoff,{sidesteps:1,wakeHits:1,wakeBreaks:1});
 assert.ok(s.effects.some(e=>e.portWake&&e.text.includes('측면 장갑 파괴')));
 const resumed=restore(snapshot(withControl));tick(resumed,.3);
 assert.equal(resumed.operation.harborPayoff.wakeHits,1);
 exposed.boss.parts[1].hp=0;
 const spent=restore(snapshot(exposed));
 spent.boss.harborWakeCycle=spent.boss.cycle;
 for(const run of [exposed,spent]){open(run);tick(run,.28);}
 assert.ok(Math.abs(spent.boss.hp-exposed.boss.hp-320)<1e-6);
 assert.equal(exposed.operation.harborPayoff.wakeHull,1);
 const card=choiceDetails({...s,operation:{region:1}},{
  id:'support:overrun',key:'overrun',kind:'front-support',title:'돌격 신관'
 });
 assert.match(card.detail,/회피로 코어를 연 뒤 냉각 배관 옆을 달려/);
});
test('one soldier can trigger a port charge against a live turret with pending rounds',()=>{
 const s=supportArena(2,null,'salvo');
 s.operation.tactic='ember';
 const turret=partPosition(s,s.boss.parts[0]);
 s.zones=[{...turret,r:130,life:2,tick:0,source:'ember-charge',owner:s.weapons[0].uid}];
 s.enemies=[enemy('bait',turret.x,turret.y+50,'rifle',80)];
 s.hazards=['lock','rake','turret','turret'].map((portRound,i)=>({portRound,x:620+i*115,y:585,r:58,timer:.6}));
 const without=restore(snapshot(s));delete without.operation.tactic;step(without,dt);
 assert.equal(without.stats.emberBursts,undefined);
 step(s,dt);
 assert.deepEqual(s.hazards.map(h=>h.portRound),['lock','rake']);
 assert.equal(s.stats.emberBursts,1);
 assert.equal(s.stats.emberIntercepts,1);
 assert.equal(s.stats.frontTactics[2],1);
 assert.ok(s.boss.parts[0].hp>0);
 assert.ok(takeEvents(s).includes('barrage-cancel'));
});
test('a port charge prepared before the warning survives a checkpoint and omits just the next turret rounds',()=>{
 const s=supportArena(2,null,'aim');
 s.operation.tactic='ember';s.boss.cycle=0;s.boss.timer=.1;
 const turret=partPosition(s,s.boss.parts[0]);
 s.zones=[{...turret,r:130,life:2,tick:0,source:'ember-charge',owner:s.weapons[0].uid}];
 s.enemies=[enemy('bait',turret.x,turret.y+50,'rifle',80)];
 step(s,dt);
 assert.equal(s.boss.emberCycle,1);
 assert.equal(s.stats.emberIntercepts,undefined);
 const loaded=restore(snapshot(s));
 tick(loaded,.2);
 assert.deepEqual(loaded.hazards.map(h=>h.portRound),['lock','rake','rake']);
 assert.equal(loaded.stats.emberIntercepts,1);
 assert.ok(loaded.boss.parts[0].hp>0);
 Object.assign(loaded.boss,{mode:'aim',timer:0});loaded.hazards=[];
 step(loaded,dt);
 assert.equal(loaded.hazards.filter(h=>h.portRound==='turret').length,2);
 assert.equal(loaded.stats.emberIntercepts,1);
});
test('rail parts retain the part hit, dash and XP routes',()=>{
 const opening=supportArena(1,'overrun','recover');Object.assign(opening.player,{x:800,y:400,dash:.01});step(opening,dt);
 assert.equal(opening.boss.parts[0].hp,190);
 const recovery=supportArena(1,'recovery','salvo');recovery.boss.timer=0;step(recovery,dt);
 assert.deepEqual(recovery.gems.map(g=>[g.x,g.y,g.value,g.salvage]),[[625,470,18,true]]);
});
test('opposite coast routes offer a saved L2 salvage choice alongside the live fight',()=>{
 for(const first of ['f','r']){
  const s=quietOperation();
  supply(s);assert.ok(choose(s,`gun:${first}`));
  const main=s.sites.find(n=>n.coastApproach===first),other=s.sites.find(n=>n.coastApproach&&n!==main);
  main.state=other.state='waiting';
  assert.equal(coastFork(s).lead,main);
  assert.equal(coastFork(s).other,other);
  const contact=other.coastApproach==='r'?255:170;
  other.state='active';Object.assign(s.player,{x:other.x,y:other.y+contact+18});
  assert.equal(coastFork(s).lead,main);
  assert.equal(coastFork(s,main,other.id).lead,other);
  s.player.y=other.y+contact+30;
  assert.equal(coastFork(s,main,other.id).lead,main);
  s.player.y=other.y+contact-4;
  assert.equal(coastFork(s).lead,other);
  s.player.y=other.y;
  assert.equal(coastFork(s).lead,other);
  assert.equal(coastFork(s).other,main);
  const native=other.coastApproach;
  s.seenGuns.push(native);
  const card=supply(s,other.id).find(c=>c.id===`gun:${native}`);
  assert.equal(card.salvageLevel,2);
  assert.match(choiceDetails(s,card).cost,/빈칸에 L2/);
  assert.ok(!s.choices.some(c=>c.id===`module:${main.module}`||c.kind==='coast-strike'));
  const bad=snapshot(s);
  bad.choice.siteId=main.id;
  assert.throws(()=>restore(bad));
  const old=snapshot(s);
  old.choices=old.choices.filter(c=>c.id!==`coast-loot:${native}`);
  delete old.choices.find(c=>c.id===card.id).salvageLevel;
  const legacy=restore(old);
  assert.ok(choose(legacy,card.id));
  assert.equal(legacy.weapons.at(-1).level,1);
  const loaded=restore(snapshot(s));
  assert.ok(reroll(loaded));
  assert.equal(choose(loaded,card.id,{slot:1}),false);
  assert.equal(loaded.phase,'choice');
  assert.ok(choose(loaded,card.id));
  assert.deepEqual(loaded.weapons.map(w=>[w.id,w.level]),[['h',1],[first,1],[native,2]]);
  assert.equal(loaded.firstNew,first);
  assert.equal(loaded.refits,1);
  assert.equal(coastFork(loaded),null);
  assert.ok(supply(loaded,main.id).some(c=>c.id===`coast:${first}`));
 }
});
test('matched coastal service offers early F or R branching without removing modules or tactics',()=>{
 for(const weapon of ['f','r'])for(const from of [1,2,3,4]){
  const s=quietOperation();
  supply(s);assert.ok(choose(s,`gun:${weapon}`));
  const gun=s.weapons.find(w=>w.id===weapon);
  const branch=weapon==='f'?'focused':'homing';
  Object.assign(gun,{level:from,...(from===4?{branch}:{})});
  const site=s.sites.find(n=>n.coastApproach===weapon);
  const cards=supply(s,site.id),id=`coast-service:${weapon}`,card=cards.find(c=>c.id===id);
  assert.ok(cards.some(c=>c.id===`module:${site.module}`));
  assert.ok(cards.some(c=>c.id===`coast:${weapon}`));
  if(from===4){assert.equal(card,undefined);continue;}
  const to=Math.min(4,from+2);
  assert.equal(card.coastLevel,to);
  assert.equal(choiceDetails(s,card).after,to);
  assert.match(choiceDetails(s,card).cost,/조율권 1개 사용/);
  const modulePick=restore(snapshot(s));
  assert.ok(choose(modulePick,`module:${site.module}`));
  assert.equal(modulePick.tuning,1);
  const unpaid=snapshot(s);unpaid.tuning=0;
  assert.equal(choose(unpaid,id,{branch}),false);
  assert.throws(()=>restore(unpaid),/체크포인트/);
  const invalid=snapshot(s);
  invalid.choices.find(c=>c.id===id).coastLevel=6;
  assert.equal(choose(invalid,id,{branch}),false);
  assert.throws(()=>restore(invalid),/체크포인트/);
  const wrong=snapshot(s);wrong.choice.siteId=s.sites.find(n=>n.coastApproach&&n!==site).id;
  assert.equal(choose(wrong,id,{branch}),false);
  assert.throws(()=>restore(wrong),/체크포인트/);
  const loaded=restore(snapshot(s));
  assert.ok(reroll(loaded));
  assert.equal(loaded.choices.find(c=>c.id===id)?.coastLevel,to);
  if(to===4)assert.equal(choose(loaded,id),false);
  assert.ok(choose(loaded,id,to===4?{branch}:{}));
  assert.equal(loaded.weapons.find(w=>w.id===weapon).level,to);
  if(to===4)assert.equal(loaded.weapons.find(w=>w.id===weapon).branch,branch);
  assert.deepEqual(loaded.stats.coastService,{weapon,from,to});
  assert.equal(loaded.tuning,0);
  downBoss(loaded);
  assert.equal(loaded.tuning,1);
 }
});
test('the remaining coast site offers a one-rank trade for the other gun and carrier plan',()=>{
 for(const first of ['f','r']){
  const s=quietOperation();
  supply(s);assert.ok(choose(s,`gun:${first}`));
  const match=s.sites.find(n=>n.coastApproach===first),other=s.sites.find(n=>n.coastApproach&&n!==match);
  supply(s,match.id);assert.ok(choose(s,`module:${match.module}`));
  other.state='waiting';
  assert.equal(coastLead(s),null);
  assert.equal(coastFork(s).other,other);
  const id=`coast-loot:${other.coastApproach}`;
  supply(s,other.id);
  const card=s.choices.find(c=>c.id===id);
  assert.equal(card.salvageLevel,1);
  assert.match(choiceDetails(s,card).title,/L1/);
  const excluded=restore(snapshot(s));
  assert.deepEqual(banishOptions(excluded).filter(c=>c.weapon===other.coastApproach).map(c=>c.id),[`gun:${other.coastApproach}`]);
  assert.ok(banish(excluded,`gun:${other.coastApproach}`));
  assert.ok(!excluded.choices.some(c=>c.weapon===other.coastApproach));
  assert.deepEqual(restore(snapshot(excluded)).choices,excluded.choices);
  for(const orphan of s.choices.filter(c=>c.weapon===other.coastApproach)){
   const old=snapshot(excluded);
   old.balanceRevision='b40-coast-field-replan';
   old.choices.splice(1,0,orphan);
   assert.deepEqual(restore(old).choices,excluded.choices);
  }
  const invalid=snapshot(s);
  invalid.choices.find(c=>c.id===id).salvageLevel=2;
  assert.throws(()=>restore(invalid));
  const loaded=restore(snapshot(s));
  assert.equal(choose(loaded,id,{slot:1}),false);
  assert.ok(choose(loaded,id));
  const armed=restore(snapshot(loaded));
  assert.equal(armed.firstNew,first);
  assert.equal(armed.operation.coastStrike,other.coastApproach);
  assert.equal(armed.weapons.at(-1).level,1);
  assert.equal(coastStagingPoint(armed).color,first==='f'?'#bcece4':'#ffd0a0');
  assert.ok(!supply(armed,match.id).some(c=>c.kind==='coast-strike'));
 }
});
test('a coastal strike trades the first matching supply for a single attack window',()=>{
 const s=quietOperation();
 supply(s);assert.ok(choose(s,'gun:f'));
 assert.ok(!supply(s,'supply-c').some(c=>c.kind==='coast-strike'));assert.ok(choose(s,s.choices[0].id));
 supply(s,'supply-b');
 const candidate=restore(snapshot(s));assert.ok(choose(candidate,'coast:f'));
 const battle=restore(snapshot(candidate));assert.equal(battle.operation.coastStrike,'f');
 const premature=snapshot(battle);premature.operation.coastStrikeUsed=true;
 assert.throws(()=>restore(premature),/체크포인트/);
 Object.assign(battle.boss,{active:true,x:800,y:250,body:Math.PI/2,mode:'recover',timer:3,spawnClock:999});
 battle.stage='boss';battle.enemies=[];battle.blocks=[];
 const flame=battle.weapons.find(w=>w.id==='f');
 Object.assign(battle.player,{x:800,y:382});flame.cd=0;step(battle,dt);
 assert.equal(battle.operation.coastStrikeUsed,undefined);
 assert.equal(coastFlameLine(battle),'rear');
 Object.assign(battle.player,{x:800,y:122});flame.cd=0;
 assert.equal(coastFlameLine(battle),'ready');
 const before=battle.boss.hp,timer=battle.boss.timer;
 step(battle,dt);
 assert.ok(before-battle.boss.hp>=560);
 assert.ok(battle.boss.timer>timer+1.9);
 assert.equal(battle.operation.coastStrikeUsed,true);
 const resumed=restore(snapshot(battle)),hp=resumed.boss.hp;
 resumed.weapons.find(w=>w.id==='f').cd=0;step(resumed,dt);
 assert.ok(hp-resumed.boss.hp<100);
 downBoss(resumed);Object.assign(resumed.player,exitGate(resumed));
 assert.ok(action(resumed,'interact'));assert.ok(choose(resumed,'advance'));
 assert.equal(resumed.choice.source,'장갑 수송차 노획');
 assert.equal(restore(snapshot(resumed)).choice.coastRecovery,true);
 const duplicate=snapshot(resumed);
 duplicate.queue.push({type:'supply',source:resumed.choice.source,cards:duplicate.choices,extra:{coastRecovery:true}});
 assert.throws(()=>restore(duplicate),/체크포인트/);
 assert.ok(resumed.choices.some(c=>c.id==='module:catalyst'));
 assert.ok(reroll(resumed));assert.ok(resumed.choices.some(c=>c.id==='module:catalyst'));
});
test('a long-range rocket interrupts the fixed coastal charge, once and only during warning',()=>{
 function shot(gap,mode,weapon){
  const s=supportArena(0,null,mode);
  s.firstNew='r';s.operation.coastStrike='r';
  Object.assign(s.player,{x:800,y:250+gap});
  s.weapons=[{...makeWeapon(weapon),uid:'test',cd:999}];
  s.boss.timer=.85;step(s,dt);
  s.shots=[{...bullet(s,s.boss,20),rocket:true,radius:60}];
  step(s,dt);return s;
 }
 const applied=shot(205,'windup','r');
 assert.equal(applied.operation.coastStrikeUsed,true);
 assert.equal(applied.boss.mode,'recover');assert.equal(applied.boss.chargePath,undefined);
 assert.ok(applied.boss.maxHp-applied.boss.hp>=780);
 for(const refused of [shot(130,'windup','r'),shot(205,'aim','r'),shot(205,'windup','h')])assert.equal(refused.operation.coastStrikeUsed,undefined);
});
test('a prepared coast signal fires outside the locked lane and keeps its launch range through impact',()=>{
 const arena=(fusion=false)=>{
  const s=supportArena(0,null,'windup');
  s.firstNew='r';s.operation.coastStrike='r';
  Object.assign(s.boss,{body:Math.PI/2,timer:.85});
  Object.assign(s.player,{x:1040,y:250});
  s.boss.chargePath=planCoastCharge(s);
  s.weapons=[{...makeWeapon(fusion?'h':'r'),uid:'signal',cd:999,...(fusion?{level:6,fusion:{secondary:'r',branch:'homing',overflow:0}}:{})}];
  return s;
 };
 const s=arena(),unsafe=arena(),blocked=arena(),late=arena(),intercepted=arena(),fused=arena(true);
 Object.assign(unsafe.player,{x:800,y:490});
 assert.equal(coastSignalPlan(unsafe).state,'escape');
 step(unsafe,dt);
 assert.equal(unsafe.shots.length,0);
 blocked.blocks=[{x:920,y:254,w:35,h:20,hp:-1}];
 assert.equal(coastSignalPlan(blocked).state,'blocked');
 late.player.x=1200;
 assert.equal(coastSignalPlan(late).state,'late');
 assert.equal(coastSignalPlan(s).state,'ready');
 step(s,dt);
 assert.equal(s.shots.filter(q=>q.coastSignal).length,1);
 assert.ok(s.weapons[0].cd>998);
 assert.equal(coastSignalPlan(s).state,'flying');
 const resumed=restore(snapshot(s));
 resumed.player.x=930;
 tick(resumed,.7);
 assert.equal(resumed.operation.coastStrikeUsed,true);
 assert.equal(resumed.boss.mode,'recover');
 assert.equal(resumed.boss.chargePath,undefined);
 assert.equal(coastSignalPlan(resumed),null);
 intercepted.enemies=[enemy('screen',1005,250,'rifle',500)];
 tick(intercepted,.2);
 assert.equal(coastSignalPlan(intercepted).state,'spent');
 assert.equal(intercepted.operation.coastStrikeUsed,undefined);
 assert.equal(intercepted.shots.filter(q=>q.coastSignal).length,0);
 const nextWarning=restore(snapshot(intercepted));
 nextWarning.boss.mode='aim';nextWarning.boss.timer=0;
 step(nextWarning,dt);
 assert.equal(nextWarning.boss.coastSignalFired,undefined);
 step(fused,dt);
 assert.ok(fused.shots.some(q=>q.source==='payload'&&q.coastSignal));
 tick(fused,.45);
 assert.equal(fused.operation.coastStrikeUsed,true);
});
test('harbor armor support rewards a flank and disables the turret fan',()=>{
 const front=supportArena(2,'breach','salvo'),flank=restore(snapshot(front));
 for(const [s,x] of [[front,800],[flank,650]]){
  Object.assign(s.player,{x,y:410});s.shots=[bullet(s,{x:743,y:250},300)];step(s,dt);
  s.boss.timer=0;step(s,dt);
 }
 assert.equal(front.boss.parts[0].hp,450);assert.equal(front.enemyShots.length,9);
 assert.equal(flank.boss.parts[0].hp,0);assert.equal(flank.enemyShots.length,0);assert.equal(flank.stats.supportUses[2],1);
});
test('harbor artillery fixes its opening axis by entry and leaves a perpendicular escape',()=>{
 for(const seed of [17,18])for(const hatch of [false,true]){
  const s=supportArena(2,null,'aim');
  s.boss={...regionBoss(2,seed),active:true,timer:0,spawnClock:999};
  if(hatch){s.operation.portEntry='gantry';s.operation.portDock=true;s.sites=[{id:'port-landing',state:'done'}];}
  Object.assign(s.player,{x:800,y:470});step(s,dt);
  const aim=s.hazards.find(h=>h.portRound==='lock'),side=Math.sign(s.boss.parts[0].ox);
  assert.ok(takeEvents(s).includes(hatch?'harbor-vertical-lock':'harbor-rake-lock'));
  assert.deepEqual([aim.x,aim.y],[800,470]);
  assert.equal(aim.portAxis,hatch?'vertical':'horizontal');
  assert.equal(portBarrageMark(aim.portAxis,side),hatch?(side>0?'←':'→'):'↑↓');
  assert.equal(s.hazards.filter(h=>h.portRound==='turret'&&(h.x-aim.x)*side>0).length,2);
  const cross=hatch?{x:-side,y:0}:{x:0,y:1},parallel=hatch?{x:0,y:1}:{x:-side,y:0};
  const escape=restore(snapshot(s)),bad=restore(snapshot(s)),hp=s.player.hp;
  tick(s,1);tick(escape,1,cross);tick(bad,1,parallel);
  assert.ok(takeEvents(escape).includes('shell-land'));
  assert.equal(s.player.hp,hp-14);assert.equal(escape.player.hp,hp);assert.equal(bad.player.hp,hp-14);
  assert.deepEqual([escape.hazards.find(h=>h.portRound==='lock').x,aim.y],[800,470]);
 }
});
test('harbor jamming cancels the first rake and breaking the plate clears only unfired rake rounds',()=>{
 for(const hatch of [false,true]){
  const s=supportArena(2,null,'aim');
  s.boss={...regionBoss(2,17),active:true,timer:0,spawnClock:999};
  s.operation.jammed=true;
  if(hatch)s.operation.portEntry='gantry';
  s.boss.cycle=hatch?1:0;step(s,dt);
  assert.ok(takeEvents(s).includes('harbor-center-lock'));
  const lock=s.hazards.find(h=>h.portRound==='lock');
  assert.equal(lock.jammed,true);assert.equal(lock.portAxis,'horizontal');
  assert.equal(s.hazards.filter(h=>h.portRound==='rake').length,0);
  assert.equal(s.hazards.filter(h=>h.portRound==='turret').length,2);
  s.hazards=[];Object.assign(s.boss,{mode:'aim',timer:0,cycle:hatch?3:2});step(s,dt);
  assert.equal(s.hazards.filter(h=>h.portRound==='rake').length,2);
  const plate=partPosition(s,s.boss.parts[1]);
  s.shots=[bullet(s,{x:plate.x+22,y:plate.y},10000)];step(s,dt);
  assert.equal(s.boss.parts[1].hp,0);
  assert.deepEqual(s.hazards.map(h=>h.portRound),['lock','turret','turret']);
  assert.ok(s.effects.some(f=>f.type==='barrage-cancel'&&f.text.includes('측면 장갑')));
 }
});
test('existing harbor warnings keep their stored geometry across restore',()=>{
 const s=supportArena(2,null,'salvo');
 s.hazards=[{x:800,y:470,r:58,timer:.45,duration:.95,portRound:'lock'},
  {x:800,y:584,r:58,timer:.45,duration:.95,portRound:'battery'}];
 const loaded=restore(snapshot(s));
 assert.deepEqual(loaded.hazards,s.hazards);
 step(loaded,dt);assert.deepEqual(loaded.hazards.map(h=>h.portRound),['lock','battery']);
});
function harborLanding(seed){
 const s=createOperation(seed);s.operation.region=2;
 Object.assign(s,regionLayout(mapSeed(seed,2),2));
 s.boss=regionBoss(2,seed);s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
 for(const site of s.sites)if(site.id!=='port-landing')site.state='done';
 return s;
}
test('rail breach parts reveal a mirrored harbor firing position that keeps the launch coordinates',()=>{
 for(const seed of [24,27]){
  const s=harborLanding(seed);
  s.operation.support='breach';s.operation.harborPayoff={};
  const entry=activeEntry(s).direct,side=seed%2===0?-1:1;
  const [x,y]=entry.path.at(-1);
  assert.equal(Math.sign(x-s.boss.x),side);
  assert.equal(entry.name,side<0?'왼쪽 보조포':'오른쪽 보조포');
  const draft={...s,operation:{...s.operation,region:1}};
  const card=choiceDetails(draft,{kind:'front-support',key:'breach'});
  assert.ok(card.impact.endsWith(entry.name));
  assert.equal(card.link,'포탑 측면 피해 +65%');
  for(let i=0;i<=10;i++)assert.ok(!overlapsCover(s,{x:800+(x-800)*i/10,y:350+(y-350)*i/10},16));
  const start={x:x-side*9,y:y+12};
  const jammed=restore(snapshot(s));jammed.operation.jammed=true;
  Object.assign(jammed.player,start);
  assert.equal(interaction(jammed),null);
  assert.deepEqual(activeEntry(jammed).direct.path.at(-1),[800,350]);
  const other=restore(snapshot(s));other.operation.support='recovery';
  Object.assign(other.player,start);
  assert.equal(interaction(other),null);

  Object.assign(s.player,start);
  assert.equal(interaction(s).partStaging.part,'breach');
  assert.ok(action(s,'interact'));
  assert.deepEqual([s.player.x,s.player.y],[start.x,start.y]);
  assert.equal(s.operation.portEntry,undefined);
  assert.ok(portTurretShutter(s));
  s.weapons=[{...makeWeapon('f'),uid:'staged-flame',level:6,branch:'trail',evolved:true,cd:0}];
  const resumed=restore(snapshot(s));
  tick(resumed,1.34);
  assert.equal(resumed.operation.harborPayoff.armorPreps,1);
  assert.deepEqual(resumed.hazards.map(h=>h.portRound),['lock','turret','turret']);
 }
});
test('harbor recovery and overrun parts open different launch positions and first-cycle actions',()=>{
 for(const seed of [23,24])for(const part of ['overrun','recovery'])for(const conduction of [false,true]){
  const s=harborLanding(seed);
  s.operation.support=part;s.operation.harborPayoff={};
  s.weapons=[{...makeWeapon(conduction?'h':'f'),uid:'built',level:6,evolved:true,cd:999,
   ...(conduction?{branch:'ricochet',fusion:{secondary:'r',branch:'homing',overflow:0}}:{branch:'trail'})}];
  const staging=portPartStaging(s),{x,y}=staging;
  const path=activeEntry(s).direct.path;
  assert.deepEqual(path.at(-1),[x,y]);
  for(let i=0;i<=10;i++)assert.ok(!overlapsCover(s,{x:800+(x-800)*i/10,y},16));
  const front=restore(snapshot(s));
  Object.assign(front.player,{x:800,y:350});
  assert.equal(interaction(front).partStaging,undefined);
  assert.ok(action(front,'interact'));
  assert.deepEqual([front.player.x,front.player.y],[800,390]);
  Object.assign(s.player,{x,y});
  assert.equal(interaction(s).partStaging.part,part);
  assert.ok(action(s,'interact'));
  assert.deepEqual([s.player.x,s.player.y],[x,y]);
  assert.equal(portPartStaging(s),null);
  assert.equal(s.operation.harborPayoff.stagedEntry,1);
  const battle=restore(snapshot(s)),hp=battle.player.hp;
  tick(battle,1.32);
  const lock=battle.hazards.find(h=>h.portRound==='lock');
  assert.deepEqual([lock.x,lock.y],[x,y]);
  if(part==='recovery'){
   assert.equal(battle.boss.harborSupply.x,x);
   tick(battle,.48,{x:0,y:-1});
   assert.equal(battle.operation.harborPayoff.safeAid,1);
   assert.ok(battle.boss.harborCounter);
   assert.equal(battle.player.hp,hp);
  }else{
   assert.equal(Math.sign(x-800),Math.sign(battle.boss.parts[0].ox)*(conduction?1:-1));
   tick(battle,.46,{x:0,y:-1});
   tick(battle,.72);
   assert.equal(battle.boss.mode,'recover');
   assert.ok(action(battle,'dash'));
   tick(battle,.11,{x:-Math.sign(x-800),y:0});
   assert.ok(portCoreDisrupted(battle));
   const {sidesteps=0,dives=0}=battle.operation.harborPayoff;
   assert.equal(sidesteps+dives,1);
   assert.equal(battle.player.hp,hp);
  }
 }
});
test('the harbor landing opens a mirrored, traversable hatch only after its defenders are cleared',()=>{
 for(const seed of [17,18]){
  const s=harborLanding(seed),dock=s.sites[0];
  Object.assign(s.player,{x:dock.x,y:dock.y+200});
  assert.equal(portGantry(s),null);
  step(s,dt);
  const guards=s.enemies.filter(e=>e.siteId===dock.id);
  assert.deepEqual(guards.map(e=>e.type),['shield','shield','rifle','rifle','mortar','mortar']);
  assert.ok(guards.every(e=>!overlapsCover(s,e,e.r)));
  guards.forEach(e=>e.dead=true);
  Object.assign(s.player,dock);step(s,dt);
  assert.equal(s.phase,'playing');
  assert.equal(s.stats.sitesCleared,1);
  const gantry=portGantry(s);
  assert.ok(gantry);assert.equal(Math.sign(gantry.x-800),seed===17?-1:1);
  for(let i=1;i<gantry.path.length;i++)for(let j=0;j<=20;j++){
   const [ax,ay]=gantry.path[i-1],[bx,by]=gantry.path[i];
   assert.ok(!overlapsCover(s,{x:ax+(bx-ax)*j/20,y:ay+(by-ay)*j/20},16));
  }
  const center=restore(snapshot(s));
  Object.assign(center.player,{x:800,y:350});
  assert.ok(action(center,'interact'));assert.equal(center.operation.portEntry,undefined);
  assert.deepEqual([center.player.x,center.player.y],[800,390]);
  Object.assign(s.player,{x:gantry.x,y:gantry.y});
  assert.equal(interaction(s).gantry.x,gantry.x);
  assert.ok(action(s,'interact'));assert.equal(s.operation.portEntry,'gantry');
  assert.deepEqual([s.player.x,s.player.y],[gantry.x,gantry.y]);
  assert.equal(s.player.y,340);
  assert.ok(portGantryBypass(restore(snapshot(s))));
  assert.ok(portTurretShutter(center));
  for(const state of [s,center]){
   const turret=state.boss.parts[0],x=state.boss.x+turret.ox+Math.sign(turret.ox)*14;
   state.shots=[bullet(state,{x,y:state.boss.y})];step(state,dt);
  }
  assert.equal(s.boss.parts[0].hp,750);
  assert.equal(center.boss.parts[0].hp,834);
  s.player.x=800;assert.ok(portTurretShutter(s));
 }
});
test('an abandoned harbor landing cannot clear for free after the boss',()=>{
 const s=harborLanding(17),dock=s.sites[0];
 Object.assign(s.player,{x:dock.x,y:dock.y+200});step(s,dt);assert.equal(dock.state,'active');
 Object.assign(s.player,{x:800,y:350});assert.ok(action(s,'interact'));
 assert.equal(dock.state,'waiting');assert.ok(!s.enemies.some(e=>e.siteId===dock.id));
 s.stage='holdout';s.boss.active=false;s.boss.dead=true;s.operation.gate={x:800,y:400};
 Object.assign(s.player,dock);step(s,dt);
 assert.equal(dock.state,'waiting');assert.equal(s.operation.portDock,undefined);assert.equal(s.stats.sitesCleared,0);
});
test('a legacy harbor checkpoint preserves its earned but uncollected landing supply',()=>{
 const old=harborLanding(17);old.balanceRevision='b29-rail-workshop';
 const dock=old.sites[0];
 delete dock.gantry;dock.name='하역장 보급';
 for(const state of ['waiting','active','ready','done']){
  dock.state=state;
  const s=restore(snapshot(old));
  Object.assign(s.player,dock);step(s,dt);
  assert.equal(s.operation.portDock,undefined);
  assert.equal(portGantry(s),null);
  if(state==='waiting')assert.deepEqual(s.enemies.map(e=>e.type),['rifle','shield','rifle','rifle','rifle','rifle']);
  if(state==='active'||state==='ready')assert.equal(s.choice.type,'supply');
  if(state==='done')assert.equal(s.phase,'playing');
 }
 const early=harborLanding(18),earlyDock=early.sites[0];
 early.balanceRevision='b30-port-gantry';delete earlyDock.gantry;earlyDock.state='ready';
 const resumed=restore(snapshot(early));
 Object.assign(resumed.player,earlyDock);step(resumed,dt);
 assert.equal(resumed.operation.portDock,true);
 assert.equal(resumed.phase,'playing');
});
test('breaching the harbor turret cancels only its pending rounds and opens its flank',()=>{
 const s=supportArena(2,'breach','aim');
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:650,y:410});
 step(s,dt);
 const turret=s.boss.parts[0],pending=s.hazards.filter(h=>h.portRound!=='turret');
 assert.equal(s.hazards.length,5);
 s.shots=[bullet(s,{x:s.boss.x+turret.ox,y:s.boss.y},300)];
 step(s,dt);
 assert.equal(turret.hp,0);assert.deepEqual(s.hazards,pending);
 assert.ok(takeEvents(s).includes('barrage-cancel'));
 assert.ok(s.hazards.some(h=>h.portRound==='lock'));
 s.boss.timer=0;step(s,dt);
 assert.equal(s.enemyShots.length,0);
});
test('harbor opening shutter resists normal damage and armor only pierces from the mirrored turret flank',()=>{
 for(const seed of [17,18]){
  const b=regionBoss(2,seed),side=seed%2===0?1:-1;
  assert.equal(Math.sign(b.parts[0].ox),side);
  const probe=(support,offset,mode='salvo')=>{
   const s=supportArena(2,support,mode);
   s.boss.parts=b.parts.map(part=>({...part}));
   Object.assign(s.player,{x:800+offset*180,y:370});
   s.weapons[0].cd=0;tick(s,.4);
   return s;
  };
  const pierce=probe('breach',side),wrong=probe('breach',-side);
  const screened=probe(null,side),open=probe(null,side,'recover');
  assert.ok(pierce.stats.supportUses[2]>0);
  assert.equal(wrong.stats.supportUses?.[2]||0,0);
  assert.ok(screened.boss.parts[0].hp<b.parts[0].hp);
  assert.ok(screened.boss.parts[0].hp>open.boss.parts[0].hp);
  assert.equal(probe(null,side,'aim').boss.parts[0].hp,open.boss.parts[0].hp);
  assert.ok(pierce.boss.parts[0].hp<open.boss.parts[0].hp);
 }
});
test('harbor flank only confirms a clear shot and puts the turret ahead of a nearby rifleman',()=>{
 const s=supportArena(2,'breach','salvo');
 Object.assign(s.player,{x:650,y:900});
 assert.equal(portTurretInSight(s),false);
 s.player.y=380;
 s.blocks=[{x:670,y:285,w:68,h:35,hp:-1}];
 assert.equal(portTurretInSight(s),false);
 s.blocks=[];
 s.enemies=[enemy('closer',645,338)];
 Object.assign(s.weapons[0],{cd:0,targetId:'closer',targetUntil:1});
 assert.equal(portTurretInSight(s),true);
 step(s,dt);
 assert.equal(s.shots[0].target,s.boss.parts[0].id);
});
test('harbor breach suppresses a live turret for one barrage and leaves the main guns active',()=>{
 for(const seed of [17,18]){
  const s=supportArena(2,'breach','aim');
  s.operation.harborPayoff={};
  Object.assign(s.boss,regionBoss(2,seed),{active:true,cycle:0,timer:0,spawnClock:999});
  step(s,dt);
  const side=Math.sign(s.boss.parts[0].ox);
  const hit=x=>{
   Object.assign(s.player,{x,y:370});
   s.shots=[bullet(s,partPosition(s,s.boss.parts[0]),15)];step(s,dt);
  };
  hit(800-side*175);
  assert.equal(s.hazards.length,5);
  const missed=restore(snapshot(s));
  hit(800+side*175);
  assert.ok(s.boss.parts[0].hp>0);
  assert.equal(s.boss.turretSuppressedCycle,s.boss.cycle);
  assert.deepEqual(s.hazards.map(h=>h.portRound),['lock','rake','rake']);
  const resumed=restore(snapshot(s));
  tick(resumed,1.2);tick(missed,1.2);
  assert.equal(resumed.boss.mode,'recover');
  assert.equal(resumed.enemyShots.length,0);
  assert.equal(missed.enemyShots.length,9);
  assert.deepEqual(resumed.operation.harborPayoff,{salvos:1,fans:1});
  assert.deepEqual(missed.operation.harborPayoff,{});
  assert.ok(resumed.hazards.some(h=>h.portRound==='lock'&&h.hit));
  tick(resumed,5.5);
  assert.equal(resumed.boss.cycle,2);
  assert.equal(resumed.boss.mode,'recover');
  assert.equal(resumed.enemyShots.length,9);
  assert.deepEqual(resumed.operation.harborPayoff,{salvos:1,fans:1});
 }
});
test('harbor breach stops the auxiliary rounds from the opposite flank and keeps the other guns active',()=>{
 for(const [seed,cycle,turretAlive,round,gun,flight] of [[17,0,false,'rake','h',.22],[18,1,true,'battery','r',.5]]){
  const s=supportArena(2,'breach','aim');
  s.operation.harborPayoff={};
  Object.assign(s.boss,regionBoss(2,seed),{active:true,x:800,y:250,cycle,timer:0,spawnClock:999});
  if(!turretAlive)s.boss.parts[0].hp=0;
  Object.assign(s.player,{x:800,y:450});
  step(s,dt);
  const armor=s.boss.parts[1],side=Math.sign(armor.ox),flank={x:800+side*160,y:360};
  const rounds=state=>state.hazards.filter(h=>!h.hit).map(h=>h.portRound);
  const hit=state=>{
   state.shots=[bullet(state,partPosition(state,state.boss.parts[1]),15)];
   step(state,dt);
  };
  const keep=['lock',...(turretAlive?['turret','turret']:[])];
  const before=rounds(s);
  assert.deepEqual(before.filter(id=>id===round),[round,round]);
  assert.equal(portArmorLine(s),'flank');
  hit(s);
  assert.deepEqual(rounds(s),before);
  Object.assign(s.player,flank);
  const blocked=restore(snapshot(s));
  blocked.blocks=[{x:Math.min(flank.x,800),y:280,w:160,h:32,hp:-1}];
  assert.equal(portArmorLine(blocked),'blocked');
  hit(blocked);
  assert.deepEqual(rounds(blocked),before);

  const ordinary=restore(snapshot(s));ordinary.operation.support='overrun';
  assert.equal(portArmorLine(ordinary),null);
  hit(ordinary);
  assert.deepEqual(rounds(ordinary),before);

  assert.equal(portArmorLine(s),'ready');
  s.enemies=[enemy('closer',flank.x+side*52,flank.y)];
  s.weapons=[{...makeWeapon(gun),uid:'breach-shot',cd:0}];
  step(s,dt);
  assert.equal(s.shots[0].target,armor.id);
  assert.equal(s.shots[0].armorCycle,s.boss.cycle);
  const tagged=restore(snapshot(s));
  tagged.player.x=800-side*160;
  tagged.weapons[0].cd=999;
  tick(tagged,flight);
  assert.deepEqual(rounds(tagged),keep);
  assert.ok(tagged.boss.parts[1].hp>0);
  assert.equal(portArmorLine(tagged),null);
  const stale=restore(snapshot(s));stale.boss.cycle++;
  stale.weapons[0].cd=999;tick(stale,flight);
  assert.deepEqual(rounds(stale),before);
  const resumed=restore(snapshot(tagged));hit(resumed);
  assert.deepEqual(resumed.operation.harborPayoff,{armorSalvos:1});
  assert.equal(resumed.stats.supportUses[2],1);
  tick(resumed,.98-flight);
  assert.ok(resumed.hazards.some(h=>h.portRound==='lock'&&h.hit));
 }
});
test('harbor breach can sever the next auxiliary salvo during aim from either mirrored flank',()=>{
 for(const [seed,prior] of [[17,0],[18,1]]){
  const s=supportArena(2,'breach','aim');
  Object.assign(s.boss,regionBoss(2,seed),{active:true,mode:'aim',cycle:prior,timer:.9,spawnClock:999});
  s.operation.harborPayoff={};
  const {boss:b}=s,armor=b.parts[1],side=Math.sign(armor.ox);
  const flank={x:b.x+side*150,y:b.y+108};
  s.weapons=[{...makeWeapon('h'),uid:'aim-breach',cd:999}];
  Object.assign(s.player,{x:b.x,y:flank.y});
  assert.equal(portArmorLine(s),'flank');
  Object.assign(s.player,flank);
  assert.equal(portArmorLine(s),'ready');
  s.weapons[0].cd=0;
  step(s,dt);
  assert.equal(s.shots[0].target,armor.id);
  assert.equal(s.shots[0].armorCycle,prior+1);
  const loaded=restore(snapshot(s));
  loaded.weapons[0].cd=999;
  tick(loaded,.35);
  assert.equal(loaded.boss.armorSuppressedCycle,prior+1);
  assert.deepEqual(loaded.operation.harborPayoff,{armorPreps:1});
  assert.ok(loaded.boss.parts[1].hp>0);
  const ready=restore(snapshot(loaded));
  ready.boss.timer=0;
  step(ready,dt);
  assert.deepEqual(ready.hazards.map(h=>h.portRound),['lock','turret','turret']);
  const invalid=snapshot(ready);
  invalid.boss.armorSuppressedCycle=invalid.boss.cycle+1;
  assert.throws(()=>restore(invalid),/체크포인트/);
  delete invalid.boss.armorSuppressedCycle;
  invalid.shots=[{...bullet(ready,armor),armorCycle:invalid.boss.cycle+1}];
  assert.throws(()=>restore(invalid),/체크포인트/);
  const jammed=restore(snapshot(s));jammed.operation.jammed=true;
  if(prior===0)assert.equal(portArmorLine(jammed),null);
 }
});
test('destroying harbor side armor clears live vertical shells and leaves future lock and turret rounds',()=>{
 const s=supportArena(2,null,'aim');
 Object.assign(s.boss,regionBoss(2,18),{active:true,mode:'aim',cycle:1,timer:0,spawnClock:999});
 step(s,dt);
 assert.equal(s.hazards.filter(h=>h.portRound==='battery').length,2);
 const armor=s.boss.parts[1],point=partPosition(s,armor);
 s.shots=[bullet(s,{...point,x:point.x+Math.sign(armor.ox)*22},10000)];
 step(s,dt);
 assert.equal(armor.hp,0);
 assert.deepEqual(s.hazards.map(h=>h.portRound),['lock','turret','turret']);
 for(const cycle of [2,3]){
  s.hazards=[];
  Object.assign(s.boss,{mode:'aim',timer:0,cycle});
  step(s,dt);
  assert.deepEqual(s.hazards.map(h=>h.portRound),['lock','turret','turret']);
 }
});
test('a flank shot after the shell impacts still stops the live turret follow-up',()=>{
 const s=supportArena(2,'breach','aim');
 s.operation.harborPayoff={};
 Object.assign(s.boss,{cycle:0,timer:0});
 step(s,dt);tick(s,1);
 assert.equal(s.boss.mode,'salvo');
 assert.ok(s.hazards.every(h=>h.hit));
 Object.assign(s.player,{x:625,y:370});
 s.shots=[bullet(s,partPosition(s,s.boss.parts[0]),15)];
 step(s,dt);tick(s,.3);
 assert.ok(s.boss.parts[0].hp>0);
 assert.equal(s.boss.mode,'recover');
 assert.equal(s.enemyShots.length,0);
 assert.deepEqual(s.operation.harborPayoff,{fans:1});
});
test('Marco previews the boss part left after a harbor support strike',()=>{
 const s=supportArena(2,'recovery','recover');
 s.operator='marco';
 Object.assign(s.player,{x:800,y:470,charge:60,doctrine:'focus',moveAim:-Math.PI/2});
 s.boss.parts[0].hp=0;s.boss.parts[1].hp=100;s.boss.harborCounter=true;
 s.operation.harborPayoff={};
 const before=snapshot(s),plan=focusPlan(s);
 assert.deepEqual(plan.impacts.map(({enemy,weak})=>[enemy.id,weak]),[[s.boss.id,true]]);
 assert.deepEqual(snapshot(s),before);
 assert.equal(action(s,'skill'),true);
 assert.equal(s.boss.parts[1].hp,0);
 assert.equal(s.stats.focusWeakHits,1);
});
test('a lethal armor-piercing hit records the turret and only a salvo it actually cancels',()=>{
 const s=supportArena(2,'breach','aim');
 s.operation.harborPayoff={};
 Object.assign(s.boss,{cycle:0,timer:0});
 step(s,dt);
 Object.assign(s.player,{x:625,y:370});
 const turret=s.boss.parts[0];turret.hp=20;
 s.shots=[bullet(s,partPosition(s,turret),15)];
 step(s,dt);tick(s,1.2);
 assert.equal(turret.hp,0);
 assert.deepEqual(s.operation.harborPayoff,{salvos:1,turrets:1});
 assert.equal(s.enemyShots.length,0);
 assert.ok(s.hazards.some(h=>h.portRound==='lock'&&h.hit));
 const reloading=supportArena(2,'breach','recover');
 reloading.operation.harborPayoff={};
 Object.assign(reloading.player,{x:625,y:370});
 const exposed=reloading.boss.parts[0];exposed.hp=20;
 reloading.shots=[bullet(reloading,partPosition(reloading,exposed),15)];
 step(reloading,dt);
 assert.equal(exposed.hp,0);
 assert.deepEqual(reloading.operation.harborPayoff,{turrets:1});
});
test('a harbor rocket keeps the flank it was fired from when the player sidesteps',()=>{
 const launch=(x,direction)=>{
  const s=supportArena(2,'breach','aim');
  Object.assign(s.boss,{cycle:0,timer:0,parts:regionBoss(2,19).parts});
  s.sites=regionLayout(mapSeed(s.seed,2),2).sites;
  Object.assign(s.player,{x,y:440});
  step(s,dt);
  const rocket={...makeWeapon('r'),uid:'rocket',cd:0};
  s.weapons=[rocket];
  step(s,dt);
  const shot=s.shots[0],turret=s.boss.parts[0];
  assert.equal(shot.target,turret.id);
  assert.equal(shot.breachLane,x<695);
  const loaded=restore(snapshot(s));
  tick(loaded,.1,{x:direction,y:0});
  assert.equal(loaded.player.x<695,x>=695);
  tick(loaded,.7);
  return loaded;
 };
 const flank=launch(690,1),center=launch(700,-1);
 assert.equal(flank.boss.parts[0].hp,flank.boss.parts[0].maxHp-weaponStats(flank.weapons[0]).damage*1.65);
 assert.ok(center.boss.parts[0].hp>flank.boss.parts[0].hp);
 assert.deepEqual(flank.hazards.map(h=>h.portRound),['lock','rake','rake']);
 assert.equal(center.hazards.filter(h=>h.portRound==='turret').length,2);
});
test('harbor dash must enter the exposed core range and strikes once per recovery window',()=>{
 const aim=supportArena(2,'overrun','aim'),opening=supportArena(2,'overrun','recover');
 const rush=(s,y,input)=>{
  Object.assign(s.player,{x:800,y,dashCd:0});assert.ok(action(s,'dash'));tick(s,.2,input);
 };
 rush(aim,470,{x:0,y:-1});
 rush(opening,400,{x:0,y:0});
 assert.equal(aim.boss.hp,aim.boss.maxHp);assert.equal(opening.boss.hp,opening.boss.maxHp);
 rush(opening,470,{x:0,y:-1});
 assert.equal(opening.boss.hp,opening.boss.maxHp-320);
 assert.equal(opening.boss.parts[0].hp,450);assert.ok(opening.boss.timer>999);
 rush(opening,470,{x:0,y:-1});assert.equal(opening.stats.supportUses[2],1);
 opening.boss.cycle++;rush(opening,470,{x:0,y:-1});assert.equal(opening.stats.supportUses[2],2);
});
test('late harbor dash registers on entry and core exposure expires with the extended reload',()=>{
 const s=supportArena(2,'overrun','recover');
 Object.assign(s.player,{x:800,y:447});
 s.boss.timer=.08;
 assert.ok(action(s,'dash'));tick(s,.067,{x:0,y:-1});
 assert.ok(s.player.dash>0);
 assert.equal(s.boss.hp,s.boss.maxHp-320);
 assert.ok(s.boss.timer>.9&&s.boss.timer<1);
 assert.ok(s.boss.parts.every(p=>p.hp>0));
 s.shots=[bullet(s,s.boss)];step(s,dt);
 assert.equal(s.boss.hp,s.boss.maxHp-320-160);
 s.boss.timer=0;step(s,dt);
 assert.equal(s.boss.mode,'aim');
 s.shots=[bullet(s,s.boss)];step(s,dt);
 assert.equal(s.boss.hp,s.boss.maxHp-320-160-65);
});
test('a harbor sidestep opens the core inside the ring but vertical or blocked dashes do not',()=>{
 const arena=()=>{
  const s=supportArena(2,'overrun','recover');
  s.operation.harborPayoff={};
  Object.assign(s.player,{x:760,y:400});
  return s;
 };
 const vertical=arena();
 assert.ok(action(vertical,'dash'));tick(vertical,.18,{x:0,y:-1});
 assert.equal(vertical.boss.hp,vertical.boss.maxHp);
 const blocked=arena();
 blocked.blocks=[{x:720,y:326,w:150,h:18}];
 assert.ok(action(blocked,'dash'));tick(blocked,.18,{x:1,y:0});
 assert.equal(blocked.boss.hp,blocked.boss.maxHp);
 const s=arena();
 assert.ok(action(s,'dash'));tick(s,.05,{x:1,y:0});
 assert.equal(s.boss.hp,s.boss.maxHp);
 const loaded=restore(snapshot(s));tick(loaded,.13,{x:1,y:0});
 assert.equal(loaded.boss.hp,loaded.boss.maxHp-320);
 assert.equal(loaded.stats.supportUses[2],1);
 assert.deepEqual(loaded.operation.harborPayoff,{sidesteps:1});
 assert.ok(loaded.effects.some(e=>e.text==='측면 회피 · 코어 장갑 해제'));
 Object.assign(loaded.player,{x:760,y:400,dashCd:0});
 assert.ok(action(loaded,'dash'));tick(loaded,.18,{x:1,y:0});
 assert.equal(loaded.stats.supportUses[2],1);
 assert.deepEqual(loaded.operation.harborPayoff,{sidesteps:1});
});
test('compressed Inferno can sidestep at 22m and follow up from the same firing line',()=>{
 const arena=(branch,mode='recover')=>{
  const s=supportArena(2,'overrun',mode);
  s.operation.harborPayoff={};
  s.weapons=[{...makeWeapon('f'),uid:'fire',level:6,branch,evolved:true,cd:999}];
  Object.assign(s.player,{x:800,y:470});
  return s;
 };
 const compressed=arena('focused'),trail=arena('trail'),warning=arena('focused','aim');
 for(const s of [compressed,trail,warning]){
  assert.ok(action(s,'dash'));
  tick(s,.18,{x:1,y:0});
  s.weapons[0].cd=0;
  step(s,dt);
 }
 assert.equal(compressed.stats.infernoCoreHits,1);
 assert.deepEqual(compressed.operation.harborPayoff,{sidesteps:1,compressionHits:1});
 assert.ok(compressed.boss.timer>999);
 assert.deepEqual(trail.operation.harborPayoff,{});
 assert.deepEqual(warning.operation.harborPayoff,{});
 const card=choiceDetails({...compressed,operation:{region:1}},{
  id:'support:overrun',key:'overrun',kind:'front-support',title:'돌격 신관'
 });
 assert.match(card.detail,/20~26m.*좌우 회피.*멈춰 분사/);
});
test('conductive hits relay from a dash-opened harbor core once per reload',()=>{
 const arena=(branch='homing',support='overrun')=>{
  const s=supportArena(2,support,'recover');
  s.weapons=[{...makeWeapon('h'),uid:'fused',level:6,fusion:{secondary:'r',branch,overflow:0},cd:999}];
  s.operation.harborPayoff=support?{}:undefined;
  Object.assign(s.player,{x:760,y:400});
  return s;
 };
 const hit=(s,owner=s.weapons[0].uid)=>{
  s.shots=[{...bullet(s,s.boss,1),owner}];
  step(s,dt);
 };
 const open=s=>{
  Object.assign(s.player,{x:760,y:400,dashCd:0});
  assert.ok(action(s,'dash'));
  tick(s,.18,{x:1,y:0});
 };
 const s=arena(),hp=s.boss.parts[1].hp;
 hit(s);
 assert.deepEqual(s.operation.harborPayoff,{});
 open(s);hit(s,'other-weapon');
 assert.equal(s.boss.parts[1].hp,hp);
 hit(s);
 assert.equal(s.boss.parts[1].hp,hp-210);
 assert.deepEqual(s.operation.harborPayoff,{sidesteps:1,arcArmor:1});
 const resumed=restore(snapshot(s));
 hit(resumed);
 assert.equal(resumed.boss.parts[1].hp,hp-210);
 resumed.boss.cycle++;
 open(resumed);
 hit(resumed);
 resumed.boss.parts[1].hp=40;
 resumed.boss.cycle++;
 open(resumed);hit(resumed);
 assert.equal(resumed.boss.parts[1].hp,0);
 assert.equal(resumed.operation.harborPayoff.arcArmor,3);
 assert.equal(resumed.operation.harborPayoff.arcBreaks,1);
 const turret=resumed.boss.parts[0].hp;
 hit(resumed);
 assert.equal(resumed.boss.parts[0].hp,turret);
 resumed.boss.cycle++;
 open(resumed);hit(resumed);
 assert.equal(resumed.boss.parts[0].hp,turret-210);
 assert.equal(resumed.operation.harborPayoff.arcTurret,1);
 for(const other of [arena('incendiary'),arena('homing',null)]){
  open(other);hit(other);
  assert.equal(other.boss.parts[1].hp,hp);
  assert.equal(other.operation.harborPayoff?.arcArmor,undefined);
 }
 const card=choiceDetails({...s,operation:{region:1}},{
  id:'support:overrun',key:'overrun',kind:'front-support',title:'돌격 신관'
 });
 assert.match(card.detail,/원하는 포대 쪽에서 코어를 맞히세요.*왼쪽은 포탑, 오른쪽은 보조포/);
});
test('harbor conductive relay cuts the chosen side on the next volley only, including after restore',()=>{
 for(const turretSide of [-1,1])for(const selected of ['turret','armor']){
  const s=supportArena(2,'overrun','recover'),b=s.boss;
  b.parts[0].ox=60*turretSide;b.parts[1].ox=-60*turretSide;
  b.harborStrikeCycle=b.cycle;
  s.operation.harborPayoff={};
  s.weapons=[{...makeWeapon('h'),uid:'fused',level:6,fusion:{secondary:'r',branch:'homing',overflow:0},cd:999}];
  const turret=selected==='turret',index=turret?0:1;
  Object.assign(s.player,{x:b.x+(turret?1:-1)*turretSide*75,y:400});
  const ambient={x:500,y:500,vx:0,vy:0,r:5,life:3};
  s.enemyShots=[ambient,{...ambient,x:540,portFan:true}];
  s.shots=[bullet(s,b,1)];step(s,dt);
  assert.equal(b.harborRelayPart,selected);
  assert.equal(b.parts[index].hp,b.parts[index].maxHp-210);
  assert.equal(b.parts[1-index].hp,b.parts[1-index].maxHp);
  assert.deepEqual(s.enemyShots.map(q=>q.x),turret?[500]:[500,540]);
  assert.equal(s.operation.harborPayoff.arcFanClears,turret?1:undefined);
  const loaded=restore(snapshot(s));
  loaded.enemyShots=[];
  const fire=()=>{Object.assign(loaded.boss,{mode:'aim',timer:0});step(loaded,dt);};
  const rounds=()=>loaded.hazards.filter(h=>!h.hit).map(h=>h.portRound).sort();
  fire();
  assert.deepEqual(rounds(),turret?['battery','battery','lock']:['lock','turret','turret']);
  const key=turret?'arcTurretCuts':'arcArmorCuts';
  assert.equal(loaded.operation.harborPayoff[key],1);
  loaded.boss.timer=0;step(loaded,dt);
  assert.equal(loaded.enemyShots.length,turret?0:9);
  assert.ok(loaded.enemyShots.every(q=>q.portFan));
  loaded.hazards=[];fire();
  assert.deepEqual(rounds(),['lock','rake','rake','turret','turret']);
  assert.equal(loaded.operation.harborPayoff[key],1);
 }
});
test('harbor relay preserves old checkpoints and gives shared attack cuts to the right source',()=>{
 const arena=(part,plan)=>{
  const s=supportArena(2,'overrun','aim');
  Object.assign(s.operation,{harborPayoff:{},...plan});
  Object.assign(s.boss,{timer:0,harborArcCycle:1,harborRelayPart:part});
  return s;
 };
 const old=arena('turret');
 old.balanceRevision='b36-counterbattery';delete old.boss.harborRelayPart;
 old.sites=regionLayout(mapSeed(old.seed,2),2).sites;
 const loaded=restore(snapshot(old));step(loaded,dt);
 assert.equal(loaded.hazards.filter(h=>h.portRound==='turret').length,2);
 const ember=arena('turret',{tactic:'ember'});ember.boss.emberCycle=2;
 step(ember,dt);
 assert.equal(ember.hazards.filter(h=>h.portRound==='turret').length,0);
 assert.equal(ember.operation.harborPayoff.arcTurretCuts,undefined);
 ember.boss.timer=0;step(ember,dt);
 assert.equal(ember.enemyShots.length,0);
 assert.equal(ember.operation.harborPayoff.arcTurretCuts,1);
 const jammed=arena('armor',{jammed:true,portEntry:'gantry'});step(jammed,dt);
 assert.equal(jammed.hazards.filter(h=>h.portRound==='rake').length,0);
 assert.equal(jammed.operation.harborPayoff.arcArmorCuts,undefined);
 assert.ok(jammed.hazards.find(h=>h.portRound==='lock').jammed);
});
test('harbor medical crates alternate flanks, survive saving and require a physical pickup',()=>{
 const s=supportArena(2,'recovery','aim');Object.assign(s.boss,{cycle:0,timer:0});Object.assign(s.player,{x:700,y:335,hp:80,charge:40});
 step(s,dt);assert.equal(s.boss.mode,'salvo');assert.deepEqual(s.boss.harborSupply,{x:975,y:335});assert.equal(s.player.hp,80);assert.equal(s.gems.length,0);
 const loaded=restore(snapshot(s));
 Object.assign(loaded.boss,{mode:'salvo',cycle:2,timer:0});step(loaded,dt);
 assert.deepEqual(loaded.boss.harborSupply,{x:975,y:335});
 Object.assign(loaded.player,loaded.boss.harborSupply);step(loaded,dt);
 assert.equal(loaded.player.hp,92);assert.equal(Math.floor(loaded.player.charge),60);assert.equal(loaded.stats.supportUses[2],1);assert.equal(loaded.boss.harborSupply,undefined);
 Object.assign(s.player,s.boss.harborSupply);step(s,dt);
 s.boss.timer=0;step(s,dt);assert.equal(s.boss.harborSupply,undefined);
 Object.assign(s.boss,{mode:'salvo',cycle:2,timer:0});step(s,dt);assert.deepEqual(s.boss.harborSupply,{x:625,y:335});
 delete loaded.boss.harborSupply;Object.assign(loaded.boss,{mode:'salvo',cycle:4,timer:0});step(loaded,dt);assert.equal(loaded.boss.harborSupply,undefined);
});
test('every harbor medical drop is previewed and can be claimed during its salvo',()=>{
 const s=supportArena(2,'recovery','aim');
 s.boss.cycle=0;
 for(const [i,x] of [975,625,975].entries()){
  Object.assign(s.boss,{mode:'aim',timer:0});
  Object.assign(s.player,{x:800,y:i%2===0?435:335,hp:80,charge:10});
  assert.deepEqual(portAidPreview(s),{x,y:335});
  step(s,dt);
  assert.equal(s.boss.mode,'salvo');
  assert.deepEqual(s.boss.harborSupply,{x,y:335});
  assert.equal(portAidPreview(s),null);
  Object.assign(s.player,s.boss.harborSupply);
  step(s,dt);
  assert.equal(s.player.hp,92);
  assert.equal(Math.floor(s.player.charge),55);
  assert.equal(s.stats.supportUses[2],i+1);
 }
 assert.equal(portAidPreview(s),null);
 assert.equal(portAidPreview(supportArena(1,'recovery','aim')),null);
});
test('a b23 harbor recovery checkpoint still gets its first crate at the end of the salvo',()=>{
 const s=supportArena(2,'recovery','salvo');
 s.balanceRevision='b23-front-approaches';
 Object.assign(s,regionLayout(mapSeed(s.seed,2),2));
 s.boss.timer=0;
 const loaded=restore(snapshot(s));
 assert.deepEqual(portAidPreview(loaded),{x:975,y:335});
 step(loaded,dt);
 assert.deepEqual(loaded.boss.harborSupply,{x:975,y:335});
 assert.equal(loaded.boss.harborSupplyCycle,1);
});
test('only a fresh safe harbor pickup grants bonus charge and shortens the next dodge',()=>{
 function claim(lockX,lockY,{afterWarning=false,stale=false,full=false}={}){
  const s=supportArena(2,'recovery','aim');
  s.operation.harborPayoff={};
  Object.assign(s.boss,{cycle:0,timer:0});
  Object.assign(s.player,{x:lockX,y:lockY,hp:80,charge:10});
  const risk=portAidBaitRisk(s,portAidPreview(s));
  assert.equal(risk,lockY===335);
  step(s,dt);
  if(afterWarning)tick(s,1);
  if(stale)s.boss.cycle++;
  Object.assign(s.player,s.boss.harborSupply,{dashCd:1.8,charge:full?100:10});
  const invuln=s.player.invuln;
  step(s,dt);
  assert.equal(s.boss.harborSupply,undefined);
  assert.equal(s.stats.supportUses[2],1);
  assert.equal(s.player.invuln,Math.max(0,invuln-dt));
  return {charge:Math.floor(s.player.charge),dashCd:s.player.dashCd,payoff:s.operation.harborPayoff};
 }
 assert.deepEqual(claim(800,435),{charge:55,dashCd:.35,payoff:{safeAid:1}});
 assert.deepEqual(claim(800,435,{full:true}),{charge:100,dashCd:.35,payoff:{safeAid:1}});
 for(const regular of [claim(920,335),claim(800,435,{afterWarning:true}),claim(800,435,{stale:true})]){
  assert.deepEqual(regular,{charge:30,dashCd:1.8-dt,payoff:{aid:1}});
 }
});
test('a recovered harbor aid charge adds one counterstrike to the next operator skill',()=>{
 const s=supportArena(2,'recovery','aim');
 const [turret,armor]=s.boss.parts;
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:800,y:435,charge:10});
 step(s,dt);
 Object.assign(s.player,s.boss.harborSupply);
 step(s,dt);
 assert.equal(s.boss.harborCounter,true);
 assert.equal(action(s,'skill'),false);
 assert.equal(s.boss.harborCounter,true);

 const loaded=restore(snapshot(s));
 loaded.player.charge=100;
 loaded.player.y+=35;
 assert.ok(loaded.hazards.some(h=>h.portRound==='rake'));
 assert.ok(action(loaded,'skill'));
 assert.ok(loaded.player.overdrive>0);
 assert.equal(loaded.boss.harborCounter,undefined);
 assert.equal(loaded.boss.parts[1].hp,armor.hp-360);
 assert.equal(loaded.boss.parts[0].hp,turret.hp);
 assert.deepEqual(loaded.hazards.map(h=>h.portRound),['lock','turret','turret']);
 assert.deepEqual(loaded.operation.harborPayoff,{safeAid:1,counterfire:1,rakes:1});
 assert.ok(loaded.effects.some(e=>e.type==='aid-counter'));
 Object.assign(loaded.player,{charge:100,overdrive:0,skillCd:0});
 assert.ok(action(loaded,'skill'));
 assert.equal(loaded.boss.parts[1].hp,armor.hp-360);
 assert.equal(loaded.operation.harborPayoff.counterfire,1);
});
test('harbor aid intercepts the center of a vertical salvo and leaves the other rounds live',()=>{
 const s=supportArena(2,'recovery','aim');
 s.operation.portEntry='gantry';
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:800,y:435,charge:100});
 step(s,dt);
 Object.assign(s.player,s.boss.harborSupply);
 step(s,dt);
 const before=s.hazards.find(h=>h.portRound==='lock');
 const armor=s.boss.parts[1],hullHp=s.boss.hp;
 armor.hp=100;
 assert.equal(before.portAxis,'vertical');
 assert.ok(action(s,'skill'));
 assert.ok(s.boss.hp<hullHp);
 assert.equal(armor.hp,100);
 assert.deepEqual(s.hazards.map(h=>h.portRound),['battery','turret','battery','turret']);
 assert.equal(s.operation.harborPayoff.locks,1);
 assert.equal(s.operation.harborPayoff.counterHull,1);
 assert.ok(s.effects.some(e=>e.type==='aid-counter'&&e.x===before.x&&e.y===before.y));
});
test('harbor aid can cut the vertical battery from the edge while the lock and turret remain',()=>{
 const s=supportArena(2,'recovery','aim');
 Object.assign(s.operation,{portEntry:'gantry',portDock:true});
 s.sites=[{id:'port-landing',state:'done'}];
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:800,y:435,charge:100});
 step(s,dt);
 Object.assign(s.player,s.boss.harborSupply);
 step(s,dt);

 const [upper,lower]=s.hazards.filter(h=>h.portRound==='battery');
 Object.assign(s.player,{x:lower.x,y:lower.y+85});
 assert.equal(portAidCounterRound(s),lower);
 const armed=restore(snapshot(s));
 assert.ok(action(armed,'skill'));
 assert.deepEqual(armed.hazards.map(h=>h.portRound),['lock','turret','turret']);
 assert.deepEqual(armed.operation.harborPayoff,{safeAid:1,counterfire:1,batteries:1});
 assert.equal(armed.boss.harborCounter,undefined);
 const impact=armed.effects.find(e=>e.type==='aid-counter');
 assert.equal(impact.y,lower.y);
 assert.deepEqual(impact.secondary,[{x:upper.x,y:upper.y}]);
 assert.equal(restore(snapshot(armed)).operation.harborPayoff.batteries,1);
});
test('harbor aid intercepts the threatening round before an outlying rake',()=>{
 const s=supportArena(2,'recovery','aim');
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:800,y:570,charge:100});
 step(s,dt);
 Object.assign(s.player,s.boss.harborSupply);
 step(s,dt);
 const lock=s.hazards.find(h=>h.portRound==='lock');
 const rake=s.hazards.find(h=>h.portRound==='rake'&&(h.x-lock.x)*s.boss.parts[0].ox<0);
 const direction=Math.sign(rake.x-lock.x);
 for(const [offset,target] of [[0,'lock'],[39,'lock'],[50,'lock'],[57,'rake'],[64,'rake'],[74,'rake'],[114,'rake']]){
  s.player.x=lock.x+direction*offset;s.player.y=lock.y;
  assert.equal(portAidCounterRound(s)?.portRound,target,`offset ${offset}`);
 }
 for(const [point,target] of [[lock,'lock'],[rake,'rake']]){
  const armed=restore(snapshot(s));
  Object.assign(armed.player,{x:point.x,y:point.y});
  const hp=armed.player.hp;
  assert.ok(action(armed,'skill'));
  assert.ok(armed.hazards.every(h=>h.portRound!==target));
  assert.ok(armed.hazards.some(h=>h.portRound===(target==='rake'?'lock':'rake')));
  assert.equal(armed.hazards.filter(h=>h.portRound==='turret').length,2);
  assert.ok(armed.effects.some(e=>e.type==='aid-counter'&&e.x===point.x&&e.y===point.y));
  tick(armed,1);
  assert.equal(armed.player.hp,hp);
 }
 const overlap=restore(snapshot(s));
 Object.assign(overlap.player,{x:lock.x+direction*50,y:lock.y});
 const hp=overlap.player.hp;
 assert.ok(action(overlap,'skill'));
 assert.ok(overlap.hazards.some(h=>h.portRound==='rake'&&h.x===rake.x));
 assert.ok(overlap.hazards.every(h=>h.portRound!=='lock'));
 const dodged=restore(snapshot(overlap));
 const [lane]=portEscapeLanes(dodged,dodged.hazards);
 assert.equal(lane.dx,-direction);
 tick(dodged,Math.ceil(lane.reach/(190*dt))*dt,{x:lane.dx,y:lane.dy});
 tick(dodged,1);
 assert.equal(dodged.player.hp,hp);
 tick(overlap,1);
 assert.equal(overlap.player.hp,hp-14);
});
test('harbor aid switches a safe counterstrike from hull to armor at the horizontal rim',()=>{
 for(const seed of [23,32]){
  const s=supportArena(2,'recovery','aim');
  Object.assign(s.boss,regionBoss(2,seed),{active:true,cycle:0,timer:0,spawnClock:999});
  Object.assign(s.player,{x:800,y:555,charge:100});
  step(s,dt);
  Object.assign(s.player,s.boss.harborSupply);
  step(s,dt);
  const side=-Math.sign(s.boss.parts[0].ox);
  const rake=s.hazards.find(h=>h.portRound==='rake'&&(h.x-800)*side>0);
  const assertSafe=state=>assert.ok(state.hazards.every(h=>Math.hypot(h.x-state.player.x,h.y-state.player.y)>h.r+16));
  const far=restore(snapshot(s));
  Object.assign(far.player,{x:rake.x,y:rake.y+104});
  assertSafe(far);
  assert.equal(portAidCounterRound(far)?.portRound,'lock');
  assert.ok(action(far,'skill'));
  assert.equal(far.boss.parts[1].hp,s.boss.parts[1].hp);
  assert.ok(far.boss.hp<s.boss.hp);
  assert.deepEqual(far.hazards.map(h=>h.portRound),['rake','turret','rake','turret']);
  assert.deepEqual(far.operation.harborPayoff,{safeAid:1,locks:1,counterHull:1});

  const edge=restore(snapshot(s));
  Object.assign(edge.player,{x:rake.x,y:rake.y+85});
  assertSafe(edge);
  assert.equal(portAidCounterRound(edge),edge.hazards.find(h=>h.x===rake.x&&h.y===rake.y));
  assert.ok(action(edge,'skill'));
  assert.equal(edge.boss.parts[1].hp,s.boss.parts[1].hp-360);
  assert.equal(edge.boss.hp,s.boss.hp);
  assert.deepEqual(edge.hazards.map(h=>h.portRound),['lock','turret','turret']);
  assert.deepEqual(restore(snapshot(edge)).operation.harborPayoff,{safeAid:1,rakes:1,counterfire:1});
 }
});
test('aid charges collected after the armor breaks survive a save and a skill between salvos',()=>{
 const s=supportArena(2,'recovery','recover');
 const [turret,armor]=s.boss.parts;
 turret.hp=armor.hp=0;
 Object.assign(s.boss,{cycle:1,harborSupply:{x:975,y:335},harborSupplyCycle:1});
 Object.assign(s.player,s.boss.harborSupply,{charge:100});
 step(s,dt);
 const loaded=restore(snapshot(s));
 assert.ok(action(loaded,'skill'));
 assert.equal(loaded.boss.harborCounter,true);
 assert.equal(loaded.operation.harborPayoff.counterfire,undefined);
 Object.assign(loaded.boss,{mode:'aim',timer:0});
 Object.assign(loaded.player,{charge:100,overdrive:0,skillCd:0});
 step(loaded,dt);
 assert.ok(loaded.hazards.some(h=>h.portRound==='lock'));
 assert.ok(action(loaded,'skill'));
 assert.equal(loaded.boss.harborCounter,undefined);
 assert.equal(loaded.operation.harborPayoff.locks,1);
});
test('a dodge into a safe harbor crate clears the warning edge before auto-pickup',()=>{
 const s=supportArena(2,'recovery','aim');
 s.operation.harborPayoff={};
 Object.assign(s.boss,{cycle:0,timer:0});
 Object.assign(s.player,{x:975,y:435,charge:10});
 step(s,dt);
 assert.deepEqual(s.boss.harborSupply,{x:975,y:335});
 assert.ok(action(s,'dash'));
 tick(s,6*dt,{x:0,y:-1});
 assert.ok(s.boss.harborSupply);
 tick(s,dt,{x:0,y:-1});
 assert.equal(s.boss.harborSupply,undefined);
 assert.equal(s.player.dashCd,.35);
 assert.deepEqual(s.operation.harborPayoff,{safeAid:1});
});
test('harbor aid directions respect the actual blast margin even for an older crate',()=>{
 const s=supportArena(2,'recovery','aim');
 Object.assign(s.boss,{cycle:1,timer:0,harborSupplyCycle:1,harborSupply:{x:975,y:335}});
 Object.assign(s.player,{x:975,y:449});
 step(s,dt);
 Object.assign(s.player,{x:1040,y:335});
 assert.equal(portAidCue(s).state,'blocked');
 assert.equal(portAidCue(s).endangered,true);
 assert.ok(s.hazards.some(h=>h.portRound==='battery'&&h.x===975&&h.y===335));
 Object.assign(s.player,{x:1100,y:470});
 assert.equal(portAidCue(s).state,'blocked');
 assert.equal(portAidCue(s).endangered,false);
 s.hazards.forEach(h=>h.hit=true);
 assert.equal(portAidCue(s).state,'collect');
});
test('claiming the rail relay extends the actual attack warning by 0.4 seconds',()=>{
 const warning=state=>{const s=quietOperation();s.operation.region=1;s.sites=[{kind:'relay',state}];s.stage='boss';Object.assign(s.boss,{active:true,timer:0});step(s,dt);return s.hazards.find(h=>h.lane).timer;};
 assert.ok(Math.abs(warning('done')-warning('waiting')-.4)<1e-9);
});
test('rail relay fire halts transmission until the player reaches safe ground in range',()=>{
 const rail=quietOperation();rail.operation.region=1;downBoss(rail);
 rail.spawnClock=999;
 Object.assign(rail.player,{x:DEFENSE_ZONE.x,y:DEFENSE_ZONE.y,invuln:0});
 assert.ok(action(rail,'challenge'));
 tick(rail,.82);
 const round=rail.hazards.find(h=>h.relayDefense);
 assert.ok(round&&!round.hit);
 assert.ok(takeEvents(rail).includes('warning'));
 const initial=rail.challenge.progress,still=restore(snapshot(rail)),safe=restore(snapshot(rail));
 tick(still,.15);
 assert.equal(still.challenge.progress,initial);
 tick(safe,.38,{x:0,y:1});
 assert.ok(safe.challenge.progress>initial);
 assert.ok(Math.hypot(safe.player.x-DEFENSE_ZONE.x,safe.player.y-DEFENSE_ZONE.y)<DEFENSE_ZONE.r);
 assert.ok(safe.hazards.some(h=>h.relayDefense&&!h.hit));
 tick(safe,.58);tick(still,.84);
 assert.equal(safe.player.hp,100);
 assert.equal(still.player.hp,86);
 const bad=snapshot(rail);
 delete bad.challenge.safeTransmission;
 assert.throws(()=>restore(bad),/체크포인트/);
 bad.challenge.safeTransmission=true;
 bad.challenge.type='hunt';
 assert.throws(()=>restore(bad),/체크포인트/);
 bad.challenge.type='defend';
 bad.hazards.find(h=>h.relayDefense).x+=120;
 assert.throws(()=>restore(bad),/체크포인트/);

 const closing=restore(snapshot(rail));
 closing.challenge.progress=closing.challenge.duration-dt/2;
 closing.operation.holdoutKills=HOLDOUT.rareKills;
 closing.player.y+=70;
 step(closing,dt);
 assert.equal(closing.challenge.progress,closing.challenge.duration);
 assert.equal(closing.phase,'playing');
 assert.equal(closing.challenge.secured,undefined);
 const loaded=restore(snapshot(closing));
 loaded.player.y+=55;
 tick(loaded,1);
 assert.equal(loaded.challenge.secured,true);
 assert.equal(loaded.choice.type,'pursuit-reward');
 assert.equal(loaded.player.hp,100);
 assert.ok(loaded.hazards.every(h=>!h.relayDefense||h.hit));
});
test('rail defense pauses outside the zone and harbor interception can fail and retry',()=>{
 const rail=quietOperation();rail.operation.region=1;downBoss(rail);
 rail.spawnClock=999;rail.player.invuln=999;assert.ok(action(rail,'challenge'));
 // Older defense checkpoints continue their original timing rules.
 rail.balanceRevision='b42-harbor-counter-aim';
 rail.sites=regionLayout(mapSeed(rail.seed,1),1).sites.map(site=>({...site,state:'done'}));
 delete rail.challenge.safeTransmission;
 tick(rail,1);assert.equal(rail.challenge.progress,0);assert.equal(rail.phase,'playing');
 Object.assign(rail.player,{x:DEFENSE_ZONE.x,y:DEFENSE_ZONE.y});
 const saved=restore(snapshot(rail));tick(saved,8.2);assert.ok(saved.challenge.secured);assert.equal(saved.phase,'playing');
 saved.operation.holdoutKills=HOLDOUT.rareKills;step(saved,dt);assert.equal(saved.choice.type,'pursuit-reward');
 const port=quietOperation();port.operation.region=2;downBoss(port);
 port.spawnClock=999;port.player.invuln=999;assert.ok(action(port,'challenge'));
 const escort=port.enemies.filter(e=>e.cohort==='signal-guard').map(e=>e.id);
 assert.equal(escort.length,4);
 const y=port.challenge.target.y;tick(port,1);assert.ok(port.challenge.target.y<y);
 tick(port,17.2);assert.equal(port.challenge.state,'failed');assert.equal(port.phase,'playing');
 assert.equal(port.stats.signalOutcome,'escaped');
 assert.ok(action(port,'challenge'));assert.equal(port.challenge.tier,1);
 assert.deepEqual(port.enemies.filter(e=>e.cohort==='signal-guard').map(e=>e.id),escort);
 port.shots=[bullet(port,port.challenge.target,1200)];step(port,dt);
 assert.equal(port.phase,'playing');
 assert.equal(signalCourier(port),null);assert.ok(signalCargo(port));
 assert.equal(port.stats.challengeWins||0,0);
 assert.equal(action(port,'interact'),false);
 const legacy=snapshot(port);
 delete legacy.challenge.recoverCargo;legacy.challenge.secured=false;
 const old=restore(legacy);step(old,dt);
 assert.equal(old.choice.type,'pursuit-reward');
 const left=restore(snapshot(port));Object.assign(left.player,exitGate(left));
 assert.ok(action(left,'interact'));assert.ok(choose(left,'extract'));
 assert.equal(left.result.stats.signalOutcome,'left-cargo');
 assert.ok(left.result.won);assert.equal(left.result.stats.holdoutCargo,undefined);
 const loaded=restore(snapshot(port)),cargo=signalCargo(loaded);
 const time=loaded.challenge.timeLeft;
 Object.assign(loaded.player,{x:cargo.x+55,y:cargo.y});
 loaded.blocks.push({id:'cargo-wall',x:cargo.x+20,y:cargo.y-26,w:20,h:52,hp:-1});
 assert.equal(action(loaded,'interact'),false);
 loaded.blocks=[];
 tick(loaded,1);assert.equal(loaded.challenge.timeLeft,time);
 assert.equal(interaction(loaded).id,'signal-cargo');
 const score=loaded.stats.score,credits=operationCredits(loaded);
 assert.ok(action(loaded,'interact'));
 assert.equal(action(loaded,'interact'),false);
 assert.equal(loaded.stats.score,score+500);
 assert.equal(loaded.choice.type,'pursuit-reward');
 assert.equal(loaded.stats.signalOutcome,'recovered');
 const before=operationCredits(loaded);
 assert.equal(before-credits,20);
 assert.ok(choose(loaded,'pursuit:cargo'));assert.equal(operationCredits(loaded),before+CARGO_CREDITS);
});
test('harbor D2 uses two fixed firing positions, leaves extraction open and rotates to pursuit at D3',()=>{
 for(const seed of [19,24]){
  const s=harborLanding(seed);
  s.sites.forEach(site=>site.state='done');
  downBoss(s);
  s.spawnClock=999;s.player.invuln=999;
  assert.ok(action(s,'challenge'));
  s.shots=[bullet(s,s.challenge.target,1200)];step(s,dt);
  const cargo=signalCargo(s);
  Object.assign(s.player,{x:cargo.x,y:cargo.y});
  assert.ok(action(s,'interact'));assert.ok(choose(s,'pursuit:cargo'));
  assert.equal(holdoutContract(s).id,'battery');
  assert.match(gateContractDetails(s).goal,/양쪽 박격포/);
  Object.assign(s.player,exitGate(s));
  assert.ok(action(s,'interact'));assert.ok(action(s,'gate-challenge'));
  const positions=portBatteryPositions(seed);
  assert.equal(s.challenge.type,'battery');
  assert.deepEqual(portBatteries(s).map(({x,y})=>({x,y})),positions);
  assert.ok(portBatteries(s).every(e=>!overlapsCover(s,e,e.r)));
  const forged=snapshot(s);
  forged.enemies=forged.enemies.filter(e=>e.id!==forged.challenge.targets[0]);
  assert.throws(()=>restore(forged),/체크포인트/);
  const reload=restore(snapshot(s));
  const retreat=restore(snapshot(s));
  assert.ok(action(retreat,'interact'));assert.ok(choose(retreat,'extract'));
  assert.ok(retreat.result.won);
  assert.equal(retreat.stats.portBatteriesCleared,undefined);
  Object.assign(reload.player,{x:800,y:448});
  reload.shots=[bullet(reload,portBatteries(reload)[0],1)];
  tick(reload,2.06);
  assert.deepEqual(portBatteries(reload).map(({x,y})=>({x,y})),positions);
  assert.equal(reload.hazards.filter(h=>h.portBattery&&!h.hit).length,2);
  const hitNext=()=>{
   reload.shots=[bullet(reload,portBatteries(reload)[0],10000)];
   step(reload,dt);
  };
  hitNext();
  assert.equal(reload.challenge.state,'active');
  assert.equal(portBatteries(reload).length,1);
  assert.deepEqual(restore(snapshot(reload)).challenge.destroyed,[reload.challenge.targets[0]]);
  const score=reload.stats.score;
  hitNext();
  assert.equal(reload.challenge.state,'complete');
  assert.equal(reload.stats.portBatteriesCleared,2);
  assert.equal(reload.stats.score-score,1010);
  assert.ok(action(reload,'challenge'));
  assert.equal(reload.challenge.type,'intercept');
  assert.equal(reload.challenge.tier,3);
  reload.challenge.tier=2;reload.operation.challengeTier=1;reload.balanceRevision='b35-coast-requisition';
  const old=restore(snapshot(reload));
  assert.equal(holdoutContract(old).id,'intercept');
 }
});
test('canonical rail reserves reach the relay earlier and harbor D2 cargo is paid once on live extraction',async()=>{
 const {operationPayout,COUNTERBATTERY_CREDITS}=await import('../src/reboot/campaign.js');
 const {gateActiveContract}=await import('../src/reboot/choice-details.js');
 const fresh=createOperation(27,[],null,null,'fio','standard'),p=beginProfile(emptyProfile(),fresh);
 const leave=s=>{Object.assign(s.player,exitGate(s));assert.ok(action(s,'interact'));assert.ok(choose(s,'extract'));};
 const prepare=front=>{
  const s=restore(snapshot(fresh));
  Object.assign(s.operation,{region:front,cleared:front});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  s.blocks=regionLayout(mapSeed(s.seed,front),front).blocks;
  s.sites=regionLayout(mapSeed(s.seed,front),front).sites.map(site=>({...site,state:'done'}));
  downBoss(s);
  Object.assign(s.player,exitGate(s));
  return s;
 };
 const rail=prepare(1);
 assert.ok(action(rail,'interact'));
 assert.deepEqual(gateContractDetails(rail).parts.map(part=>part.detail),['오른쪽 보조포 · 조준 중 선제 차단','오른쪽 화물 유인점 · 회수 후 지원 포격']);
 assert.ok(action(rail,'gate-challenge'));
 const early=restore(snapshot(rail)),passive=restore(snapshot(rail));
 const withdrawn=restore(snapshot(rail));leave(withdrawn);
 assert.equal(restore(snapshot(withdrawn)).challenge.state,'withdrawn');
 delete passive.challenge;
 tick(early,HOLDOUT.railReserveDelay+.05);tick(passive,HOLDOUT.railReserveDelay+.05);
 assert.ok(early.enemies.some(e=>e.cohort==='holdout'));
 assert.ok(takeEvents(early).includes('relay-reserve'));
 assert.ok(!passive.enemies.some(e=>e.cohort==='holdout'));
 assert.match(gateActiveContract(early).leaving,/D1 종료/);

 const port=prepare(2);
 port.operation.challengeTier=1;port.stats.challengeWins=3;port.stats.holdoutCargo=true;
 assert.match(gateContractDetails(port).reward,/생존 귀환 \+60C/);
 assert.ok(action(port,'interact'));assert.ok(action(port,'gate-challenge'));
 const earlyExit=restore(snapshot(port));leave(earlyExit);
 assert.equal(operationPayout(earlyExit.result).lines.counterbattery,undefined);
 const old=restore(snapshot(port));old.balanceRevision='b53-harbor-signal';
 for(const s of [port,old]){
  s.shots=portBatteries(s).map(gun=>bullet(s,gun,10000));step(s,dt);
  assert.equal(s.challenge.state,'complete');
  assert.equal(s.stats.challengeWins,4);
 }
 const saved=restore(snapshot(port)),dead=restore(snapshot(port));
 dead.player.hp=0;finish(dead,false,'hp');
 assert.equal(operationPayout(dead.result).lines.counterbattery,undefined);
 leave(saved);
 const next=settleProfile(p,saved),r=next.recent[0];
 assert.equal(r.creditBreakdown.holdout,60);
 assert.equal(r.creditBreakdown.counterbattery,COUNTERBATTERY_CREDITS);
 assert.equal(settleProfile(next,saved).credits,next.credits);
 assert.equal(operationPayout({...r,stats:{...r.stats,portBatteriesCleared:4}}).lines.counterbattery,COUNTERBATTERY_CREDITS);
 delete old.stats.portCounterbatteryCargo;leave(old);
 assert.equal(operationPayout(old.result).lines.counterbattery,undefined);
});
test('new harbor vehicles take mirrored cover-free paths while older interceptions resume in place',()=>{
 const routes=[];
 for(const seed of [19,22]){
  const s=createOperation(seed);clearRegion(s);assert.ok(choose(s,'advance'));
  clearRegion(s);assert.ok(choose(s,'advance'));
  downBoss(s);
  const path=signalRoute(s);routes.push(path);
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i];
   for(let j=0;j<=20;j++){
    const x=a.x+(b.x-a.x)*j/20,y=a.y+(b.y-a.y)*j/20,r=34;
    assert.ok(!s.blocks.some(w=>w.hp!==0&&x+r>w.x&&x-r<w.x+w.w&&y+r>w.y&&y-r<w.y+w.h));
   }
  }
  assert.ok(action(s,'challenge'));
  assert.equal(s.challenge.target.x,path[0].x);
  tick(s,5);
  assert.ok(Math.abs(s.challenge.target.x-path[0].x)>4);
  const resumed=restore(snapshot(s));
  assert.deepEqual(signalRoute(resumed),signalRoute(s));
  step(resumed,dt);step(s,dt);assert.deepEqual(resumed.challenge,s.challenge);
  const old=snapshot(s);old.balanceRevision='b30-port-gantry';delete old.challenge.lane;delete old.challenge.recoverCargo;
  old.enemies=old.enemies.filter(e=>e.cohort!=='signal-guard');
  old.challenge.target.x=800;old.challenge.target.y=95+825*old.challenge.timeLeft/SIGNAL_SECONDS;
  const legacy=restore(old),previousY=legacy.challenge.target.y;
  assert.deepEqual(signalRoute(legacy).at(-1),{x:800,y:95});
  step(legacy,dt);
  assert.equal(legacy.challenge.target.x,800);assert.ok(legacy.challenge.target.y<previousY);
 }
 assert.deepEqual(routes[0].map(({x,y})=>({x:1600-x,y})),routes[1]);
});
test('the signal mortar stays emplaced and telegraphs the vehicle approach before impact',()=>{
 const s=quietOperation();s.operation.region=2;downBoss(s);
 assert.ok(action(s,'challenge'));
 const mortar=s.enemies.find(e=>e.type==='mortar'&&e.cohort==='signal-guard');
 const origin={x:mortar.x,y:mortar.y};
 mortar.timer=0;
 Object.assign(s.player,{x:1000,y:850});
 step(s,dt);
 assert.deepEqual({x:mortar.x,y:mortar.y},origin);
 assert.ok(!s.hazards.some(h=>h.signalCut));
 const mark=signalPosition(s.challenge.lane,s.challenge.timeLeft-1.55);
 Object.assign(s.player,{x:mark.x+70,y:mark.y});
 step(s,dt);
 const warning=s.hazards.find(h=>h.signalCut);
 assert.ok(warning);
 assert.deepEqual({x:warning.x,y:warning.y},{x:mark.x,y:mark.y});
 assert.deepEqual({x:warning.fromX,y:warning.fromY},origin);
 assert.ok(warning.timer>0);
 assert.deepEqual(restore(snapshot(s)).hazards,s.hazards);
});
test('starting a fresh sortie settles a previous run once and survives a failed write',async()=>{
 const mem=memory(),store=createStore(mem),p=store.get(),old=quietOperation();
 p.research=['medic'];p.trials=['medic'];old.research=['medic'];old.trials=['medic'];
 old.stats.researchTrialsPicked=['medic'];old.weapons[0].level=5;old.operation.cleared=1;
 await store.commit(beginProfile(p,old));
 const previous=store.get(),{run,next}=freshSortie(previous,old.seed);
 assert.equal(run.operation.region,0);assert.equal(run.weapons[0].level,1);
 assert.deepEqual(run.research,['medic']);assert.deepEqual(run.trials,[]);
 assert.notEqual(run.runId,old.runId);assert.equal(next.recent[0].reason,'new-run');assert.equal(next.credits,90);
 mem.setFail(true);await assert.rejects(store.commit(next));assert.deepEqual(store.get(),previous);
 mem.setFail(false);await store.commit(next);assert.equal(store.get().active.runId,run.runId);assert.equal(store.get().recent.length,1);
});
test('the selected replay reference survives eviction, checkpoint reload and settlement',async()=>{
 const mem=memory(),store=createStore(mem);
 const base=store.get(),original=quietOperation();
 let p=beginProfile(base,original);
 Object.assign(original.operation,{region:2,cleared:3,extracted:true,regionTime:26.5,history:[{region:0,time:50},{region:1,time:40}]});
 original.operation.support='overrun';
 original.weapons.push({...makeWeapon('f'),uid:'inferno',level:6,branch:'focused',evolved:true});
 Object.assign(original.stats,{bossKilled:true,score:7000});original.t=116.5;finish(original,true);
 p=settleProfile(p,original);
 const source=p.recent[0];
 p.sequence=p.settled=10;
 p.recent=Array.from({length:10},(_,i)=>({...source,sequence:10-i}));
 await store.commit(beginProfile(p,quietOperation()));
 const current=store.get();
 const {run,next}=freshSortie(current,source.seed,null,'fio',null,source.sequence);
 assert.equal(next.recent.some(r=>r.sequence===source.sequence),false);
 const reference={sequence:1,seed:source.seed,operator:'fio',scope:source.balanceRevision,score:10000,seconds:116.5,fronts:[50,40,26.5],capstones:['압축 인페르노'],harborSupport:'overrun'};
 assert.deepEqual(next.active.reference,reference);
 assert.equal(freshSortie(current,source.seed,null,'marco',null,1).next.active.reference,undefined);
 assert.equal(freshSortie(current,source.seed+1,null,'fio',null,1).next.active.reference,undefined);
 mem.setFail(true);await assert.rejects(store.commit(next));assert.deepEqual(store.get(),current);
 mem.setFail(false);await store.commit(next);
 step(run,dt);
 const checkpoint=checkpointProfile(store.get(),run);
 assert.deepEqual(parseProfile(JSON.stringify(checkpoint)).active.reference,reference);
 const earlier=snapshot(checkpoint);
 delete earlier.active.reference.capstones;
 delete earlier.active.reference.harborSupport;
 assert.deepEqual(parseProfile(JSON.stringify(earlier)).active.reference,earlier.active.reference);
 const damaged=snapshot(checkpoint);damaged.active.reference.fronts[1]=-5;
 assert.equal(parseProfile(JSON.stringify(damaged)).active.reference,undefined);
 assert.equal(parseProfile(JSON.stringify(damaged)).active.run.runId,run.runId);
 damaged.active.reference={...reference,harborSupport:{toString:null}};
 assert.equal(parseProfile(JSON.stringify(damaged)).active.reference,undefined);
 await store.commit(checkpoint);
 finish(run,false);
 const pending=store.get(),withoutReference=snapshot(pending);
 delete withoutReference.active.reference;
 run.result.reference={...reference,score:1};
 assert.equal(settleProfile(withoutReference,run).recent[0].reference,undefined);
 const settled=settleProfile(pending,run);
 assert.deepEqual(settled.recent[0].reference,reference);
 assert.deepEqual(settleProfile(settled,run),settled);
});
test('all region supplies and boss entrances stay reachable around permanent geometry',()=>{
 for(const seed of [16,17,18,19])for(let index=0;index<3;index++){const m=regionLayout(seed,index),free=(x,y)=>x>55&&x<1545&&y>55&&y<1145&&!m.blocks.some(b=>b.hp!==0&&x+16>b.x&&x-16<b.x+b.w&&y+16>b.y&&y-16<b.y+b.h),key=(x,y)=>`${x},${y}`,queue=[[800,1040]],seen=new Set(['800,1040']);for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy]of [[20,0],[-20,0],[0,20],[0,-20]]){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(seen.has(k)||!free(nx,ny))continue;seen.add(k);queue.push([nx,ny]);}}for(const goal of [...m.sites,{x:800,y:350}])assert.ok(queue.some(([x,y])=>Math.hypot(x-goal.x,y-goal.y)<55),`${index}/${seed} ${goal.id||'boss'}`);}
});
test('fresh roaming seeds can change the rail approach without mirroring or changing a saved sortie',()=>{
 const launch=seed=>freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true).run;
 const base=launch(27),yard=launch(31),opposite=launch(28),saved=launch(31);
 assert.equal(yard.operation.railLayout,'yard');
 assert.equal(opposite.operation.railLayout,'yard');
 delete saved.operation.railLayout;
 delete saved.operation.portLayout;
 saved.balanceRevision='b80-roaming-capstone-formations';
 for(const run of [base,yard,opposite,saved]){
  Object.assign(run.player,BOSS_ENTRY);
  assert.ok(action(run,'interact'));assert.ok(choose(run,'coast:break'));
  const turret=run.boss.parts[0];
  run.shots=[bullet(run,{...partPosition(run,turret),id:turret.id},10000)];step(run,dt);
  run.shots=[bullet(run,run.boss,20000)];step(run,dt);
  Object.assign(run.player,exitGate(run));
  assert.ok(action(run,'interact'));assert.ok(choose(run,run.choices.find(card=>card.kind==='advance')?.id));
  assert.deepEqual(restore(snapshot(run)).sites,run.sites);
 }
 const position=(run,id)=>{const {x,y}=run.sites.find(site=>site.id===id);return [x,y];};
 assert.deepEqual(position(saved,'rail-relay'),position(base,'rail-relay'));
 assert.equal(position(saved,'rail-relay')[1],580);
 assert.equal(position(yard,'rail-relay')[1],850);
 assert.equal(position(yard,'rail-cache')[1],790);
 assert.equal(position(yard,'rail-relay')[0]+position(opposite,'rail-relay')[0],1600);
 assert.notEqual(yard.blocks[0].y,base.blocks[0].y);
 for(const run of [yard,opposite]){
  const entry=activeEntry(run),paths=[entry.direct,...entry.routes];
  for(const {site} of entry.routes){
   const stop=run.sites.find(n=>n.id===site);
   stop.state='done';Object.assign(run.player,{x:stop.x,y:stop.y});
   const next=activeEntry(run);
   paths.push(next.direct,...next.routes);
   stop.state='waiting';
  }
  for(const {site,path} of paths){
   assert.deepEqual(path.at(-1),site==='rail-center'?[800,350]:position(run,site));
   for(let i=1;i<path.length;i++){
    const [[x,y],[tx,ty]]=path.slice(i-1,i+1),samples=Math.ceil(Math.hypot(tx-x,ty-y)/8);
    for(let j=0;j<=samples;j++){
     const px=x+(tx-x)*j/samples,py=y+(ty-y)*j/samples;
     assert.ok(!run.blocks.some(b=>px+16>b.x&&px-16<b.x+b.w&&py+16>b.y&&py-16<b.y+b.h),site);
    }
   }
  }
 }
});
test('new quay layouts reroute the harbor approach, hatch and convoys on both sides',()=>{
 for(const seed of [26,27])for(const old of [false,true]){
  const {run}=freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true);
  assert.equal(run.operation.portLayout,'quay');
  if(old){delete run.operation.portLayout;run.balanceRevision='b81-rail-yard-layouts';}
  const s=restore(snapshot(run));
  Object.assign(s.player,BOSS_ENTRY);
  assert.ok(action(s,'interact'));assert.ok(choose(s,'coast:break'));
  const turret=s.boss.parts[0];
  s.shots=[bullet(s,{...partPosition(s,turret),id:turret.id},10000)];step(s,dt);
  s.shots=[bullet(s,s.boss,20000)];step(s,dt);
  Object.assign(s.player,exitGate(s));
  assert.ok(action(s,'interact'));assert.ok(choose(s,s.choices.find(c=>c.kind==='advance')?.id));
  clearRegion(s);assert.ok(choose(s,s.choices.find(c=>c.kind==='advance')?.id));
  assert.equal(s.operation.region,2);
  assert.deepEqual(restore(snapshot(s)).sites,s.sites);
  const [dock,control]=s.sites;
  assert.equal(control.y,old?620:945);
  assert.equal(dock.y,old?900:770);
  const center=s.blocks.find(b=>b.id==='p2');
  if(old){assert.ok(center.x>=850||center.x+center.w<=750);continue;}
  assert.ok(center.x<800&&center.x+center.w>800);
  const validatePath=(path,r)=>{
   for(const [[x,y],[tx,ty]] of path.slice(1).map((p,i)=>[path[i],p])){
    const steps=Math.ceil(Math.hypot(tx-x,ty-y)/6);
    for(let i=0;i<=steps;i++)assert.ok(!overlapsCover(s,{x:x+(tx-x)*i/steps,y:y+(ty-y)*i/steps},r));
   }
  };
  const entry=activeEntry(s);
  for(const {path} of [...entry.routes,entry.direct])validatePath(path,16);
  control.state='done';
  Object.assign(s.player,{x:control.x,y:control.y});
  validatePath(activeEntry(s).direct.path,16);
  for(const contract of ['light','armored']){
   const route=raidRoute(s,contract);
   assert.ok(Math.hypot(route[0].x-control.x,route[0].y-control.y)<240);
   validatePath(route.map(({x,y})=>[x,y]),45);
  }
  dock.state='done';s.operation.portDock=true;
  Object.assign(s.player,{x:dock.x,y:dock.y});
  validatePath(activeEntry(s).direct.path,16);
  const hatch=portGantry(s);
  assert.deepEqual(hatch.path[0],[dock.x,dock.y]);validatePath(hatch.path,16);
  Object.assign(s.player,{x:hatch.x,y:hatch.y});
  assert.ok(action(s,'interact'));
  assert.equal(s.operation.portEntry,'gantry');
  assert.ok(portGantryBypass(s));
 }
});
test('marked later-front approaches and actual guard formations clear collision geometry',()=>{
 const clear=(s,x,y,r)=>!s.blocks.some(b=>b.hp!==0&&x+r>b.x&&x-r<b.x+b.w&&y+r>b.y&&y-r<b.y+b.h);
 for(const seed of [19,58]){
  const s=createOperation(seed);
  for(const index of [1,2]){
   clearRegion(s);assert.ok(choose(s,'advance'));
   const entry=frontEntry(mapSeed(seed,index),index);
   assert.deepEqual([s.player.x,s.player.y],[entry.arrival.x,entry.arrival.y]);
   const {direct,...visibleEntry}=activeEntry(s);
   assert.deepEqual(visibleEntry,entry);
   const routes=[...entry.routes,direct];
   if(index===1){
    for(const route of entry.routes){
     const origin=s.sites.find(site=>site.id===route.site);
     origin.state='done';Object.assign(s.player,{x:origin.x,y:origin.y});
     const returnRoute=activeEntry(s).direct;
     assert.deepEqual(returnRoute.path[0],[origin.x,origin.y]);
     const ammo=activeEntry(s).routes.find(route=>route.site==='rail-ammo');
     const p={x:origin.x,y:origin.y},[ax,ay]=ammo.path.at(-1);
     for(let i=0;i<700&&Math.hypot(ax-p.x,ay-p.y)>3;i++){
      const [x,y]=entryWaypoint(ammo.path,p),gap=Math.hypot(x-p.x,y-p.y);
      if(gap>0){p.x+=(x-p.x)*Math.min(1,2/gap);p.y+=(y-p.y)*Math.min(1,2/gap);}
      assert.ok(clear(s,p.x,p.y,16),`${origin.id} → rail-ammo`);
     }
     assert.ok(Math.hypot(ax-p.x,ay-p.y)<=3);
     routes.push(returnRoute,ammo);origin.state='waiting';
    }
   }else{
    const control=s.sites.find(site=>site.id==='port-control');
    const dock=s.sites.find(site=>site.id==='port-landing');
    control.state='done';
    s.operation.portDock=true;
    for(const origin of [control,dock]){
     Object.assign(s.player,{x:origin.x,y:origin.y});
     const returnRoute=activeEntry(s).direct;
     const p={x:origin.x,y:origin.y};
     assert.deepEqual(returnRoute.path[0],[p.x,p.y]);
     for(let i=0;i<350&&p.y>354;i++){
      const [x,y]=entryWaypoint(returnRoute.path,p),gap=Math.hypot(x-p.x,y-p.y);
      if(gap>0){p.x+=(x-p.x)*Math.min(1,3/gap);p.y+=(y-p.y)*Math.min(1,3/gap);}
      assert.ok(clear(s,p.x,p.y,16),origin.id);
     }
     assert.ok(p.y<355);
     routes.push(returnRoute);
    }
    control.state='waiting';
    delete s.operation.portDock;
   }
   for(const route of routes){
    const site=s.sites.find(n=>n.id===route.site);
    assert.deepEqual(route.path.at(-1),site?[site.x,site.y]:[800,350]);
    for(let i=1;i<route.path.length;i++){
     const [ax,ay]=route.path[i-1],[bx,by]=route.path[i],steps=Math.ceil(Math.hypot(bx-ax,by-ay)/8);
     for(let j=0;j<=steps;j++)assert.ok(clear(s,ax+(bx-ax)*j/steps,ay+(by-ay)*j/steps,16),route.site);
    }
   }
   for(const site of s.sites){
    assert.ok(clear(s,site.x,site.y,16),site.id);
    const probe=restore(snapshot(s));Object.assign(probe.player,{x:site.x,y:site.y});
    probe.enemies=[];probe.spawnClock=999;step(probe,dt);
    const guards=probe.enemies.filter(e=>e.siteId===site.id);
    assert.equal(guards.length,site.kind==='armory'?5:6);
    assert.ok(guards.every(e=>clear(probe,e.x,e.y,e.r)),site.id);
   }
  }
 }
});
test('rail garrisons swap by seed without changing their entry side and block hacking until the crew is down',()=>{
 const arrive=seed=>{
  const s=createOperation(seed);
  clearRegion(s);assert.ok(choose(s,'advance'));
  s.spawnClock=999;s.player.invuln=999;s.weapons[0].cd=999;
  for(const site of s.sites)if(site.id!=='rail-relay')site.state='done';
  return s;
 };
 for(const [seed,crew] of [[17,'mortar'],[19,'shield']]){
  const s=arrive(seed),relay=s.sites.find(site=>site.id==='rail-relay');
  assert.equal(relay.x,480);assert.equal(relay.guardPlan,crew);
  assert.notEqual(s.sites[0].guardPlan,crew);
  Object.assign(s.player,{x:relay.x,y:relay.y,hp:100});
  step(s,dt);
  assert.equal(railCrewLeft(s,relay),2);
  tick(s,1);assert.equal(relay.progress,0);
  s.shots=s.enemies.filter(e=>e.type===crew&&e.siteId===relay.id).map(e=>bullet(s,e,1000));
  step(s,dt);
  assert.equal(railCrewLeft(s,relay),0);
  tick(s,5);
  assert.equal(s.choice?.type,'control');
 }
 const legacy=arrive(17),relay=legacy.sites.find(site=>site.id==='rail-relay');
 delete relay.guardPlan;
 Object.assign(legacy.player,{x:relay.x,y:relay.y});
 const loaded=restore(snapshot(legacy));
 step(loaded,dt);assert.equal(loaded.enemies.filter(e=>e.siteId==='rail-relay').length,3);
 assert.ok(loaded.sites.find(site=>site.id==='rail-relay').progress>0);
});
test('entering a boss arena does not erase the surviving guards of an unfinished site',()=>{
 const s=createOperation(17);
 clearRegion(s);assert.ok(choose(s,'advance'));
 const relay=s.sites.find(site=>site.id==='rail-relay');
 s.spawnClock=999;s.weapons[0].cd=999;
 Object.assign(s.player,{x:relay.x,y:relay.y});step(s,dt);
 assert.equal(railCrewLeft(s,relay),2);
 Object.assign(s.player,{x:800,y:350});assert.ok(action(s,'interact'));
 assert.equal(relay.state,'active');
 assert.equal(railCrewLeft(s,relay),2);
 assert.equal(restore(snapshot(s)).enemies.filter(e=>!e.dead&&e.siteId===relay.id).length,6);
});
test('route bearings advance past traversed corners and unfinished routes remain after a detour',()=>{
 const s=createOperation(18);
 clearRegion(s);assert.ok(choose(s,'advance'));
 s.operation.regionTime=45;
 Object.assign(s.player,{x:985,y:950});
 const entry=activeEntry(s);
 const relay=entry.routes.find(route=>route.site==='rail-relay');
 assert.deepEqual(entryWaypoint(relay.path,s.player),[1120,835]);
 s.sites.find(site=>site.id==='rail-cache').state='done';
 assert.deepEqual(activeEntry(s).routes.map(route=>route.site),[relay.site,'rail-ammo']);
 s.sites.find(site=>site.id==='rail-relay').state='done';
 assert.deepEqual(activeEntry(s).routes.map(route=>route.site),['rail-ammo']);
 s.weapons[0].evolved=true;
 assert.deepEqual(activeEntry(s).routes,[]);
 assert.equal(activeEntry(s).direct.site,'rail-center');
});
test('previous later-front placements are settled once with earned credits',()=>{
 const s=createOperation(19);
 clearRegion(s);assert.ok(choose(s,'advance'));
 s.balanceRevision='b22-capstone-impact';
 assert.doesNotThrow(()=>restore(snapshot(s)));
 const relay=s.sites.find(n=>n.id==='rail-relay');
 Object.assign(relay,{x:550,y:650});
 const p=beginProfile(emptyProfile(),s);
 assert.throws(()=>restore(p.active.run),/이전 규칙/);
 const migrated=parseProfile(JSON.stringify(p));
 assert.equal(migrated.active,null);
 assert.equal(migrated.recent[0].reason,'rules-updated');
 assert.ok(migrated.credits>=90);
 assert.equal(parseProfile(JSON.stringify(migrated)).credits,migrated.credits);
});
test('every beach and garrison combination offers both opening guns, safe guards and the matching module',()=>{
 for(let seed=16;seed<32;seed++)for(const weapon of ['f','r']){
  const s=createOperation(seed),route=beachRoute(seed);
  assert.deepEqual(s.sites.map(site=>[site.x,site.y]),route.points);
  const [first,truck]=s.sites;
  assert.ok(Math.abs(Math.hypot(first.x-800,first.y-1040)-245)<10);
  for(const site of s.sites){
   const drift=site===truck?55:0;
   const formation=coastApproach(site)?.guards||Array.from({length:site.kind==='armory'?5:4},(_,i)=>['rifle',Math.cos(i*Math.PI/3)*85,Math.sin(i*Math.PI/3)*65]);
   for(const [type,dx,dy] of formation){
    const x=site.x+dx,y=site.y+dy,r=type==='shield'?21:19;
    assert.ok(!s.blocks.some(b=>x+r+drift>b.x&&x-r-drift<b.x+b.w&&y+r>b.y&&y-r<b.y+b.h),site.id);
   }
  }
  s.sites.forEach(site=>site.state='done');s.enemies=[];s.spawnClock=999;
  assert.deepEqual(supply(s).filter(c=>c.kind==='gun').map(c=>c.weapon),[route.gun,route.gun==='r'?'f':'r']);
  const site=s.sites.find(n=>n.coastApproach===weapon),approach=coastApproach(site);
  const other=s.sites.find(n=>n.coastApproach&&n!==site);
  site.state=other.state='waiting';
  const opening=choiceDetails(s,s.choices.find(c=>c.id===`gun:${weapon}`));
  assert.match(opening.impact,new RegExp(`[→↘↓↙←↖↑↗] \\d+m · ${approach.name}`));
  assert.ok(opening.detail.includes(approach.formation));
  assert.ok(opening.link.includes(`${MODULES[approach.module].name} 후보`));
  assert.ok(opening.cost.includes(`${other.coastApproach.toUpperCase()} L2 교차 노획 후보`));
  other.state='done';
  const card=s.choices.find(c=>c.id===`gun:${weapon}`);
  assert.equal(choiceDetails(s,card).cost,'');
  assert.equal(choiceDetails({...s,stage:'holdout',excluded:[approach.module]},card).link,'');
  assert.equal(reroll(s),false);assert.ok(choose(s,`gun:${weapon}`));
  site.state='waiting';s.player.x=site.x;s.player.y=site.y+160;step(s,dt);
  assert.deepEqual(s.enemies.filter(e=>e.siteId===site.id).map(e=>e.type),approach.guards.map(([type])=>type));
  assert.ok(supply(s,site.id).some(c=>c.id===`module:${approach.module}`));
 }
});
test('a rescue draft after a prior relay weapon shows the existing route without promising a second salvage',()=>{
 const s=createOperation(22,[],null,'wire');
 s.sites.forEach(site=>site.state='done');s.enemies=[];s.spawnClock=999;
 assert.ok(supply(s,'arsenal').some(c=>c.id==='gun:f'));
 assert.ok(choose(s,'gun:f'));
 assert.ok(supply(s).some(c=>c.id==='gun:r'));
 s.sites.filter(site=>site.coastApproach).forEach(site=>site.state='waiting');
 const preview=choiceDetails(s,s.choices.find(c=>c.id==='gun:r'));
 assert.match(preview.link,/첫 노획 F · 이동 보급차 경로 유지/);
 assert.doesNotMatch(preview.cost,/교차 노획/);
 assert.ok(choose(s,'gun:r'));assert.equal(s.firstNew,'f');
});
test('spaced garrisons survive an opening shot that hits all guards in the packed deployment',()=>{
 for(const [id,splitSeed,range,affected] of [['f',21,130,[6,3]],['r',25,155,[2,1]]]){
  const shot=(seed,legacy=false)=>{
   const s=createOperation(seed);
   s.enemies=[];s.spawnClock=999;
   s.sites.forEach(site=>site.state='done');
   const site=s.sites.find(site=>site.coastApproach===id);
   if(legacy)delete site.coastPlan;
   site.state='waiting';
   Object.assign(s.player,{x:site.x,y:site.y+range});
   s.weapons=[{...makeWeapon(id),uid:id,cd:999}];
   const loaded=restore(snapshot(s));step(loaded,dt);
   loaded.weapons[0].cd=0;
   step(loaded,dt);loaded.weapons[0].cd=999;
   tick(loaded,.7);
   assert.equal(loaded.weapons[0].shots,1);
   return loaded.enemies.filter(e=>e.siteId===site.id&&(id==='f'?e.burn>0:e.dead)).length;
  };
  assert.deepEqual(beachRoute(17),beachRoute(splitSeed));
  assert.deepEqual([shot(17),shot(splitSeed),shot(splitSeed,true)],[...affected,affected[0]]);
 }
});
test('a clear standoff shot bursts between clustered mortars and preserves its aim through a checkpoint',()=>{
 const s=quietOperation(),site=s.sites.find(n=>n.coastApproach==='r');
 site.state='waiting';
 Object.assign(s.player,{x:site.x,y:site.y+180});
 s.weapons=[{...makeWeapon('r'),uid:'r',cd:999}];
 s.firstNew='r';
 step(s,dt);
 const [left,right]=s.enemies;
 const point={x:(left.x+right.x)/2,y:left.y};
 assert.deepEqual(coastRocketVolley(s),{...point,state:'ready'});
 const backup=restore(snapshot(s));backup.firstNew='f';backup.weapons.unshift({...makeWeapon('f'),uid:'f',cd:999});
 assert.deepEqual(coastRocketVolley(backup),{...point,state:'ready'});
 const close=restore(snapshot(s));close.player.y=point.y+100;
 assert.equal(coastRocketVolley(close).state,'close');
 const outside=restore(snapshot(s));Object.assign(outside.player,{x:point.x-260,y:point.y+85});
 assert.equal(coastRocketVolley(outside).state,'blocked');
 const covered=restore(snapshot(s));covered.blocks=[{x:point.x-20,y:point.y+80,w:40,h:25,hp:-1}];
 assert.equal(coastRocketVolley(covered).state,'blocked');
 covered.sites.find(n=>n.id===site.id).coastPlan='split';
 assert.equal(coastRocketVolley(covered),null);

 s.weapons[0].cd=0;step(s,dt);
 assert.deepEqual(s.shots[0].coastFuse,point);
 assert.deepEqual(coastRocketVolley(s),{...point,state:'inflight'});
 const restored=restore(snapshot(s));tick(restored,.75);
 assert.equal(restored.enemies.filter(e=>e.dead).length,2);
 assert.ok(restored.effects.some(f=>f.type==='coast-volley'&&f.x===point.x&&f.y===point.y));
 restored.pendingLevels=1;step(restored,dt);
 assert.equal(restored.phase,'playing');
 assert.ok(action(restored,'upgrade'));
 const atPickup=restore(snapshot(s));Object.assign(atPickup.player,{x:site.x,y:site.y});
 tick(atPickup,.75);
 assert.equal(atPickup.sites.find(n=>n.id===site.id).state,'ready');
 assert.equal(atPickup.phase,'playing');
 tick(atPickup,.55);
 assert.equal(atPickup.choice.type,'supply');
 const intercepted=restore(snapshot(s));
 intercepted.enemies.push({...enemy('intercept',point.x,point.y+120,'rifle',28),speed:0});
 tick(intercepted,.75);
 assert.ok(intercepted.enemies.filter(e=>e.type==='mortar').every(e=>!e.dead));
 assert.ok(!intercepted.effects.some(f=>f.type==='coast-volley'));
});
test('split escorts keep both wings visible in motion before converging on the pilot',()=>{
 const s=quietOperation(),site=s.sites.find(n=>n.coastApproach==='f');
 Object.assign(site,{state:'waiting',coastPlan:'split'});
 Object.assign(s.player,{x:site.x,y:site.y+206,invuln:9});
 step(s,dt);
 const sides=new Map(s.enemies.map(e=>[e.id,e.coastWing]));
 assert.deepEqual([...sides.values()],[-1,-1,-1,1,1,1]);
 const legacy=restore(snapshot(s));
 for(const e of legacy.enemies)delete e.coastWing;
 const gap=state=>[-1,1].map(side=>state.enemies.filter(e=>sides.get(e.id)===side)
  .reduce((sum,e)=>sum+e.x/3,0)).reduce((a,b)=>b-a);
 tick(s,1);tick(legacy,1);
 const spread=gap(s);
 assert.ok(spread>100);
 assert.ok(spread>gap(legacy)+35);
 const saved=restore(snapshot(s));
 tick(saved,1);tick(s,1);
 assert.deepEqual(saved.enemies,s.enemies);
 assert.ok(gap(s)<spread-25);
});
test('the split convoy shield screens its own rear rank from frontal flame until flanked or destroyed',()=>{
 const s=quietOperation(),site=s.sites.find(n=>n.coastApproach==='f');
 Object.assign(site,{state:'waiting',coastPlan:'split'});
 Object.assign(s.player,{x:site.x-64,y:site.y+150});
 s.weapons=[{...makeWeapon('f'),uid:'f',cd:999}];
 step(s,dt);
 const left=run=>run.enemies.filter(e=>e.coastWing===-1);
 const shoot=run=>{run.weapons[0].cd=0;step(run,dt);};
 const side=restore(snapshot(s)),opened=restore(snapshot(s)),behind=restore(snapshot(s)),inferno=restore(snapshot(s)),unshielded=restore(snapshot(s));
 shoot(s);
 assert.deepEqual(left(s).map(e=>e.burn>0),[true,false,false]);
 assert.ok(s.effects.some(f=>f.coastScreen===site.id));
 assert.ok(s.effects.some(f=>f.type==='flame'&&f.screen));
 assert.match(coastEncounterCue(s,site),/방패에 막힘/);
 left(s)[0].dead=true;
 assert.doesNotMatch(coastEncounterCue(s,site),/방패에 막힘/);
 assert.match(coastEncounterCue(s,{...site,state:'ready'}),/접근해 회수/);
 Object.assign(side.player,{x:site.x-155,y:site.y+90});
 shoot(side);
 assert.deepEqual(left(side).map(e=>e.burn>0),[true,true,true]);
 assert.ok(!side.effects.some(f=>f.coastScreen));
 opened.enemies=left(opened);
 left(opened)[0].hp=1;
 shoot(opened);
 assert.ok(left(opened)[0].dead);
 assert.ok(left(opened).slice(1).every(e=>e.burn>0));
 Object.assign(left(behind)[0],{x:behind.player.x,y:behind.player.y+12,aim:-Math.PI/2});
 shoot(behind);
 assert.ok(left(behind).slice(1).every(e=>e.burn>0));
 Object.assign(inferno.weapons[0],{evolved:true,level:6,branch:'trail'});
 shoot(inferno);
 assert.ok(left(inferno).slice(1).every(e=>e.burn>0||e.dead));
 Object.assign(unshielded.player,{x:site.x+64,y:site.y+150});
 shoot(unshielded);
 assert.ok(unshielded.enemies.filter(e=>e.coastWing===1).every(e=>e.burn>0));
 const centered=quietOperation(),convoy=centered.sites.find(n=>n.coastApproach==='f');
 Object.assign(convoy,{state:'waiting',coastPlan:'split'});
 Object.assign(centered.player,{x:convoy.x,y:convoy.y+120});
 centered.weapons=[{...makeWeapon('f'),uid:'f',cd:999}];
 step(centered,dt);
 shoot(centered);
 assert.equal(centered.enemies.find(e=>e.id===centered.weapons[0].targetId).coastWing,1);
 assert.equal(centered.enemies.filter(e=>e.burn>0&&e.coastWing===1).length,3);
});
test('split mortars stagger locks even after re-entry and preserve shots from a defeated gun',()=>{
 const s=quietOperation(),site=s.sites.find(n=>n.coastApproach==='r');
 Object.assign(site,{state:'waiting',coastPlan:'split'});
 Object.assign(s.player,{x:site.x-80,y:site.y+180,invuln:9});
 step(s,dt);
 const [near,far]=s.enemies;
 assert.equal(near.timer,.6);
 assert.equal(far.timer,1.45);
 Object.assign(s.player,{x:site.x-400,y:site.y+300});
 tick(s,1.6);
 assert.equal(s.hazards.length,0);
 Object.assign(s.player,{x:site.x,y:site.y+190});
 step(s,dt);
 const first=s.hazards.find(h=>h.coastMortar===site.id);
 assert.ok(first);assert.equal(first.fromX,near.x);assert.equal(s.hazards.length,1);
 const resumed=restore(snapshot(s));
 resumed.shots=[bullet(resumed,resumed.enemies[0],2000)];step(resumed,dt);
 assert.ok(resumed.enemies[0].dead);
 assert.ok(resumed.hazards.some(h=>h.fromX===first.fromX&&!h.hit));
 Object.assign(resumed.player,{x:site.x+90,y:site.y+190});
 tick(resumed,.7);
 assert.equal(resumed.hazards.length,1);
 tick(resumed,.18);
 const second=resumed.hazards.find(h=>h.fromX!==first.fromX);
 assert.ok(second);assert.equal(second.x,resumed.player.x);
});
test('a split mortar sidestep fires one real counter rocket from outside the warning',()=>{
 const s=quietOperation(),site=s.sites.find(n=>n.coastApproach==='r');
 Object.assign(site,{state:'waiting',coastPlan:'split'});
 Object.assign(s.player,{x:site.x-55,y:site.y+235});
 s.firstNew='r';
 s.weapons=[{...makeWeapon('r'),uid:'r',cd:999}];
 step(s,dt);
 tick(s,.61);
 const [near,far]=s.enemies,round=s.hazards.find(h=>h.coastGun===near.id);
 assert.ok(round);
 assert.equal(coastRocketCounter(s).state,'escape');
 assert.match(coastEncounterCue(s,site,null,coastRocketCounter(s)),/포격 원 옆으로/);
 const dx=round.x-round.fromX,dy=round.y-round.fromY,len=Math.hypot(dx,dy);
 const escape={x:round.x+dy/len*80,y:round.y-dx/len*80};
 const forward=restore(snapshot(s)),blocked=restore(snapshot(s)),reserved=restore(snapshot(s)),old=restore(snapshot(s)),upgraded=restore(snapshot(s));
 Object.assign(forward.player,{x:round.x-dx/len*80,y:round.y-dy/len*80});
 step(forward,dt);
 assert.equal(coastRocketCounter(forward).state,'sidestep');
 assert.equal(forward.shots.length,0);
 Object.assign(blocked.player,escape);
 blocked.blocks=[{x:site.x-400,y:site.y+75,w:800,h:20,hp:-1}];
 assert.equal(coastRocketCounter(blocked).state,'blocked');
 Object.assign(old.player,escape);
 delete old.hazards[0].coastGun;
 assert.equal(coastRocketCounter(old),null);
 Object.assign(reserved.player,escape);
 reserved.shots=[{...bullet(reserved,reserved.enemies[1]),rocket:true}];
 assert.equal(coastRocketCounter(reserved).target.id,near.id);
 Object.assign(upgraded.player,escape);
 upgraded.weapons[0].level=3;
 step(upgraded,dt);
 assert.equal(upgraded.shots.length,2);
 assert.equal(upgraded.shots.filter(q=>q.coastCounter).length,1);
 Object.assign(s.player,escape);
 const counter=coastRocketCounter(s);
 assert.equal(counter.state,'ready');
 assert.equal(counter.target.id,far.id);
 step(s,dt);
 assert.equal(site.counterFired,true);
 assert.equal(s.shots.length,1);
 assert.equal(s.shots[0].target,far.id);
 assert.equal(s.shots[0].coastCounter,true);
 assert.ok(s.hazards.some(h=>h===round&&!h.hit));
 const loaded=restore(snapshot(s));
 tick(loaded,.8);
 assert.equal(loaded.weapons[0].shots,1);
 assert.equal(loaded.enemies.some(e=>e.id===far.id&&!e.dead),false);
 assert.equal(coastRocketCounter(loaded),null);
});
test('opening combat reserves earned upgrades through the rescue and a short weapon window',()=>{
 const run=quietOperation();
 const rescue=run.sites.find(site=>site.opening);
 rescue.state='waiting';
 Object.assign(run.player,{x:rescue.x,y:rescue.y+140});
 Object.assign(run,{level:2,pendingLevels:1});
 step(run,dt);
 assert.equal(rescue.state,'active');
 assert.ok(run.enemies.length>0&&run.enemies.every(guard=>guard.type==='rifle'));
 assert.equal(run.phase,'playing');
 assert.equal(run.pendingLevels,1);
 const urgent=restore(snapshot(run));urgent.player.hp=44;step(urgent,dt);
 assert.equal(urgent.choice.type,'level');
 const late=restore(snapshot(run));late.t=15;step(late,dt);
 assert.equal(late.choice.type,'level');
 run.enemies=[];Object.assign(run.player,{x:rescue.x,y:rescue.y});step(run,dt);
 assert.equal(run.choice.opening,true);
 assert.ok(choose(run,'gun:f'));
 assert.equal(run.phase,'playing');
 assert.equal(run.pendingLevels,1);
 const resumed=restore(snapshot(run));tick(resumed,2.4);
 assert.equal(resumed.phase,'playing');
 assert.equal(action(resumed,'upgrade'),false);
 tick(resumed,.2);
 assert.equal(resumed.phase,'playing');
 const immediate=restore(snapshot(resumed));
 assert.ok(action(immediate,'upgrade'));
 assert.equal(immediate.choice.type,'level');
 tick(resumed,.5);
 assert.equal(resumed.choice.type,'level');
 assert.equal(resumed.pendingLevels,0);
});
test('the first coastal engagement defers automatic drafts through the nearby supply pickup',()=>{
 const run=quietOperation();
 assert.ok(supply(run).some(c=>c.id==='gun:f'));assert.ok(choose(run,'gun:f'));
 const truck=run.sites.find(site=>site.coastApproach==='f');truck.state='active';
 Object.assign(run.player,{x:truck.x,y:truck.y+175});
 run.enemies=[{...enemy('truck-guard',truck.x,truck.y,'shield'),siteId:truck.id}];
 run.level=2;run.pendingLevels=1;run.t=run.openingFireUntil+.6;
 for(const weapon of run.weapons)weapon.cd=999;
 const ready=restore(snapshot(run));step(run,dt);
 assert.equal(run.phase,'playing');assert.equal(run.pendingLevels,1);
 assert.ok(action(run,'upgrade'));assert.equal(run.choice.type,'level');
 const limit=restore(snapshot(ready));limit.t=limit.openingFireUntil+3.5;step(limit,dt);
 assert.equal(limit.choice.type,'level');
 const hurt=restore(snapshot(ready));hurt.player.hp=44;step(hurt,dt);
 assert.equal(hurt.choice.type,'level');
 const leave=restore(snapshot(ready));Object.assign(leave.player,{x:120,y:1050});step(leave,dt);
 assert.equal(leave.choice.type,'level');
 const cleared=restore(snapshot(ready));cleared.enemies=[];step(cleared,dt);
 assert.equal(cleared.sites.find(site=>site.id===truck.id).state,'ready');
 assert.equal(cleared.phase,'playing');assert.equal(cleared.pendingLevels,1);
 const collecting=restore(snapshot(cleared));
 Object.assign(collecting.player,{x:truck.x,y:truck.y});step(collecting,dt);
 assert.equal(collecting.choice.type,'supply');assert.equal(collecting.pendingLevels,1);
 const linger=restore(snapshot(cleared));linger.t=linger.openingFireUntil+3.5;step(linger,dt);
 assert.equal(linger.choice.type,'level');
});
test('campaign level drafts leave combat time between choices without consuming banked XP',()=>{
 const s=quietOperation();s.level=4;s.pendingLevels=2;
 step(s,dt);
 assert.equal(s.choice.type,'level');
 assert.equal(s.pendingLevels,1);
 assert.ok(choose(s,'rank:h'));
 const next=restore(snapshot(s)),x=next.player.x;
 tick(next,1,{x:1,y:0});
 assert.equal(next.phase,'playing');
 assert.ok(next.player.x>x);
 assert.equal(next.pendingLevels,1);
 const manual=restore(snapshot(next));
 assert.ok(action(manual,'upgrade'));
 assert.equal(manual.choice.type,'level');
 assert.equal(manual.pendingLevels,0);
 assert.equal(action(manual,'upgrade'),false);
 tick(next,RULES.levelChoiceSpacing-1+.1);
 assert.equal(next.choice.type,'level');
 assert.equal(next.pendingLevels,0);
});
test('coast XP can be spent before choosing a carrier tactic without starting the boss',()=>{
 const s=createOperation(27,[],null,null,'fio','standard');
 Object.assign(s.player,BOSS_ENTRY);
 Object.assign(s,{level:4,pendingLevels:3,t:8});
 assert.ok(action(s,'interact'));
 assert.ok(action(s,'coast-upgrade'));
 assert.equal(s.choice.source,'LEVEL 2');
 assert.equal(s.choice.coastPrep,true);
 assert.equal(s.pendingLevels,2);
 const loaded=restore(snapshot(s));
 assert.ok(choose(loaded,'rank:h'));
 assert.equal(loaded.weapons[0].level,2);
 assert.equal(loaded.choice.type,'coast-boss');
 assert.equal(loaded.t,8);
 assert.equal(loaded.boss.active,false);
 assert.equal(loaded.operation.coastSalvage.plan,undefined);
 assert.ok(action(loaded,'coast-upgrade'));
 assert.equal(loaded.choice.source,'LEVEL 3');
 assert.ok(skip(loaded));
 assert.ok(choose(loaded,'coast:capture'));
 assert.equal(loaded.stage,'boss');
 assert.equal(loaded.pendingLevels,1);
 assert.equal(loaded.operation.coastSalvage.plan,'capture');
});
test('automatic coast boss drafts wait for reload while manual XP upgrades remain available',()=>{
 const s=createOperation(27,[],null,null,'fio','standard');
 Object.assign(s,{level:3,pendingLevels:2,stage:'boss',t:11});
 s.operation.coastSalvage.plan='break';
 Object.assign(s.boss,{active:true,mode:'windup',timer:1.2,spawnClock:100});
 step(s,dt);
 assert.equal(s.phase,'playing');
 assert.equal(s.pendingLevels,2);
 const manual=restore(snapshot(s));
 assert.ok(action(manual,'upgrade'));
 assert.equal(manual.choice.type,'level');
 assert.equal(manual.boss.mode,'windup');
 assert.equal(manual.pendingLevels,1);
 s.boss.mode='recover';
 step(s,dt);
 assert.equal(s.choice.type,'level');
 assert.equal(s.pendingLevels,1);
});
test('field supplies still open while routine level drafts are banked',()=>{
 const s=quietOperation();s.level=2;s.pendingLevels=1;
 const site=s.sites.find(site=>site.id==='supply-b');site.state='ready';
 Object.assign(s.player,{x:site.x,y:site.y+95});
 step(s,dt);
 assert.equal(s.phase,'playing');
 assert.equal(s.pendingLevels,1);
 supply(s,site.id);
 assert.equal(s.choice.type,'supply');
 assert.equal(s.pendingLevels,1);
 assert.ok(choose(s,s.choices[0].id));
 assert.equal(s.phase,'playing');
 assert.equal(s.pendingLevels,1);
});
test('a gate carries banked upgrades into the next front',()=>{
 const s=quietOperation();clearRegion(s);
 assert.ok(choose(s,'stay'));
 s.level=4;s.pendingLevels=2;s.levelReadyAt=s.t;
 const gate=exitGate(s);
 Object.assign(s.player,{x:gate.x,y:gate.y});
 step(s,dt);
 assert.equal(s.phase,'playing');
 assert.ok(action(s,'interact'));
 assert.ok(choose(s,'advance'));
 const loaded=restore(snapshot(s));
 assert.equal(loaded.operation.region,1);
 assert.equal(loaded.pendingLevels,2);
 assert.ok(action(loaded,'upgrade'));
 assert.equal(loaded.choice.type,'level');
 assert.equal(loaded.pendingLevels,1);
});
test('coast rockets interrupt the battery at range and address enemies that close the gap',()=>{
 for(const gap of [75,140]){
  const s=quietOperation(),rocket={...makeWeapon('r'),uid:'r',cd:0};
  s.weapons.push(rocket);
  const p=s.player,rifle=enemy('rifle',p.x+gap,p.y),mortar=enemy('battery',p.x+225,p.y-100,'mortar',45);
  Object.assign(mortar,{cohort:'coast-guard',siteId:'supply-c'});
  s.enemies=[rifle,mortar];step(s,dt);
  assert.equal(s.shots.find(q=>q.owner==='r')?.target,gap<90?rifle.id:mortar.id);
 }
});
test('rail tactics are chosen at the relay and heat rewards a close flank during reload',()=>{
 const base=quietOperation();base.operation.region=1;
 base.sites=[{id:'rail-relay',kind:'relay',name:'중계기',state:'ready',x:800,y:800}];
 step(base,dt);
 assert.deepEqual(base.choices.map(c=>c.id),['control:heat','control:signal','control:supply']);
 assert.ok(choose(base,'control:heat'));
 const hit=(x,y,mode,heat=true)=>{
  const s=restore(snapshot(base));s.stage='boss';
  if(!heat)delete s.operation.tactic;
  Object.assign(s.player,{x,y});Object.assign(s.boss,{active:true,mode,timer:99,spawnClock:99});
  s.weapons.push({...makeWeapon('f'),uid:'inferno',level:6,branch:'trail',evolved:true,cd:0});
  step(s,dt);return {count:s.stats.frontTactics?.[1]||0,damage:s.boss.maxHp-s.boss.hp,events:takeEvents(s)};
 };
 const hot=hit(685,267,'recover'),cold=hit(685,267,'recover',false);
 assert.equal(hot.count,1);
 assert.ok(hot.events.includes('overheat')&&!hot.events.includes('heat'));
 assert.ok(cold.damage>0&&Math.abs(hot.damage-cold.damage*1.45)<1e-6);
 assert.equal(hit(800,325,'recover').count,0);
 assert.equal(hit(685,267,'salvo').count,0);
});
function quietRailWorkshop(){
 const s=quietOperation();s.operation.region=1;
 Object.assign(s,regionLayout(mapSeed(s.seed,1),1));s.blocks=[];s.boss=regionBoss(1,s.seed);
 s.sites.forEach(site=>site.state='done');
 return s;
}
test('rail workshop protects a weak build from a random new weapon and provides the needed part',()=>{
 const s=quietRailWorkshop();s.firstNew='f';
 s.weapons.push({...makeWeapon('f'),uid:'fire',level:6,branch:'trail',cd:999});
 s.modules=[{id:'catalyst',rank:1}];const ready=s.tuning;
 assert.deepEqual(supply(s,'rail-cache').map(c=>c.id),['module:catalyst','rank:h','resupply:rail-workshop']);
 assert.equal(s.choice.type,'rail-workshop');
 assert.equal(reroll(s),false);
 assert.ok(choose(s,'module:catalyst'));assert.equal(s.tuning,ready);
 assert.ok(assemblyOptions(s).some(c=>c.id==='evolve:f'));
});
test('a thermal build can follow the second rail stop and finish Inferno with the permits shown',()=>{
 for(const seed of [27,28]){
  const s=createOperation(seed,['thermal'],null,null,'fio','standard');
  Object.assign(s.operation,{region:1,cleared:1});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  const layout=regionLayout(mapSeed(seed,1),1,null,true);
  Object.assign(s,layout,{enemies:[],spawnClock:999,boss:regionBoss(1,seed),firstNew:'f',tuning:2});
  s.weapons.push({...makeWeapon('f'),uid:'flame',level:5,branch:'trail',cd:999});
  s.modules=[{id:'coil',rank:1},{id:'thermal',rank:1},{id:'catalyst',rank:1}];
  const [workshop,relay]=s.sites;
  relay.state='done';
  const path=activeEntry(s).routes.find(route=>route.site===workshop.id).path;
  assert.deepEqual(path[0],[relay.x,relay.y]);
  assert.deepEqual(path.at(-1),[workshop.x,workshop.y]);
  for(let i=1;i<path.length;i++){
   const [[x,y],[tx,ty]]=path.slice(i-1,i+1);
   assert.ok(layout.blocks.every(b=>Math.max(x,tx)+24<=b.x||Math.min(x,tx)-24>=b.x+b.w
    ||Math.max(y,ty)+24<=b.y||Math.min(y,ty)-24>=b.y+b.h));
  }
  const plan=railWorkshopPlan(s);
  assert.equal(railInfernoPlan(s,plan).supply,'F L6');
  assert.equal(railInfernoPlan(s,plan).permits,2);
  assert.ok(action(s,'gear'));
  assert.match(choiceDetails(s,s.choices.find(c=>c.id==='tune:repair')).consequence.join(' '),/인페르노.*촉매 보급/);
  assert.ok(choose(s,'back'));
  supply(s,workshop.id);
  assert.match(growthForecast(s,s.choices.find(c=>c.id==='rank:f')).text,/조율권 2개/);
  const resumed=restore(snapshot(s));
  assert.ok(choose(resumed,'rank:f'));
  assert.equal(railInfernoPlan(resumed).action,'tune');
  assert.equal(railInfernoPlan({...resumed,tuning:1}),null);
  assert.ok(action(resumed,'gear'));assert.ok(choose(resumed,'tune:catalyst'));
  assert.ok(action(resumed,'gear'));assert.ok(choose(resumed,'evolve:f'));
  assert.equal(resumed.tuning,0);assert.equal(resumed.weapons[1].evolved,true);
  assert.equal(railAmmoInvestment(resumed),null);
  const spare=restore(snapshot(s));spare.tuning=1;spare.balanceRevision='b62-rail-firing-pad';
  assert.ok(choose(spare,'module:catalyst'));
  const ammo=spare.sites.find(site=>site.id==='rail-ammo');
  const withSidearm=restore(snapshot(spare));
  Object.assign(withSidearm.weapons[0],{level:6,branch:'ricochet',evolved:true});
  assert.ok(activeEntry(withSidearm).routes.some(route=>route.site===ammo.id));
  assert.deepEqual(supply(spare,ammo.id).slice(0,1).map(({id,label})=>[id,label]),[['rank:f','분사기 예비 부품']]);
  assert.ok(reroll(spare));
  assert.equal(spare.choices[0].id,'rank:f');
  const saved=restore(snapshot(spare));
  assert.ok(choose(saved,'rank:f'));
  assert.ok(assemblyOptions(saved).some(c=>c.id==='evolve:f'));
 }
});
test('relay and harbor equipment reward committed fire builds while the other tactics remain selectable',()=>{
 const rail=quietRailWorkshop();
 rail.weapons.push({...makeWeapon('f'),uid:'flame',level:4,branch:'focused',cd:999});
 rail.modules=[{id:'catalyst',rank:2}];
 const relay=supply(rail,'rail-relay');
 const equipment=relay.find(c=>c.id==='control:supply');
 assert.equal(equipment.infernoRank,5);
 assert.match(choiceDetails(rail,equipment).link,/인페르노까지 한 단계/);
 const tactics=restore(snapshot(rail));
 assert.ok(choose(tactics,'control:heat'));
 assert.equal(tactics.operation.tactic,'heat');assert.equal(tactics.weapons[1].level,4);
 assert.ok(choose(rail,'control:supply'));
 assert.equal(rail.choice.siteId,'rail-relay');
 assert.equal(rail.choices.filter(c=>c.id==='rank:f').length,1);
 assert.ok(reroll(rail));
 assert.equal(rail.choices.find(c=>c.id==='rank:f').label,'인페르노 준비');
 const loaded=restore(snapshot(rail));assert.ok(choose(loaded,'rank:f'));
 assert.equal(loaded.weapons[1].level,5);assert.equal(loaded.operation.tactic,undefined);

 Object.assign(loaded.operation,{region:2,regionTime:0});
 Object.assign(loaded,regionLayout(mapSeed(loaded.seed,2),2));
 loaded.boss=regionBoss(2,loaded.seed);loaded.blocks=[];
 loaded.sites.forEach(site=>site.state='done');
 const port=supply(loaded,'port-control'),loot=port.find(c=>c.id==='control:loot');
 assert.equal(loot.infernoRank,6);
 const jam=restore(snapshot(loaded));assert.ok(choose(jam,'control:jam'));
 assert.equal(jam.operation.jammed,true);assert.equal(jam.weapons[1].level,5);
 assert.ok(choose(loaded,'control:loot'));
 assert.ok(reroll(loaded));
 assert.equal(loaded.choices.find(c=>c.id==='rank:f').label,'인페르노 조립 재료');
 const final=restore(snapshot(loaded)),permits=final.tuning;
 assert.ok(choose(final,'rank:f'));assert.equal(final.operation.jammed,false);
 assert.equal(final.weapons[1].level,6);assert.equal(final.tuning,permits);
 assert.ok(action(final,'gear'));assert.ok(choose(final,'evolve:f'));
 assert.equal(final.weapons[1].branch,'focused');assert.equal(final.tuning,permits-1);
 assert.equal(final.powerWave.showcase,'flame');
});
test('standard railway relay exposes competing growth parts without giving up the tactic until chosen',()=>{
 const build=(gun,level,rank)=>{
  const s=createOperation(16,['medic'],['medic'],null,'fio','standard');
  Object.assign(s.operation,{region:1,cleared:1});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  Object.assign(s,regionLayout(mapSeed(s.seed,1),1,null,true),{firstNew:gun,blocks:[],enemies:[],spawnClock:999,boss:regionBoss(1,s.seed),supplyCount:2});
  Object.assign(s.weapons[0],{level:3,cd:999});
  s.weapons.push({...makeWeapon(gun),uid:'primary',level,branch:level===3?null:gun==='f'?'trail':'homing',cd:999});
  s.modules=rank?[{id:gun==='f'?'catalyst':'coil',rank}]:[];
  s.sites.forEach(site=>site.state='done');return s;
 };
 const fire=build('f',5,1),menu=supply(fire,'rail-relay');
 const option=menu.find(c=>c.id==='control:supply');
 assert.match(option.desc,/F L6.*촉매/);
 assert.match(choiceDetails(fire,option).detail,/전술 포기/);
 const tactic=restore(snapshot(fire));assert.ok(choose(tactic,'control:heat'));
 assert.equal(tactic.operation.tactic,'heat');assert.equal(tactic.weapons[1].level,5);
 assert.ok(choose(fire,option.id));
 const wanted=['rank:f','module:catalyst','module:medic'];
 assert.deepEqual(fire.choices.map(c=>c.id),wanted);
 const after=restore(snapshot(fire));assert.ok(reroll(after));
 assert.equal(after.choice.relayRepair,true);
 assert.deepEqual(after.choices.map(c=>c.id),wanted);
 assert.ok(choose(after,'module:catalyst'));
 assert.equal(after.operation.tactic,undefined);assert.equal(after.weapons[1].level,5);assert.equal(after.modules[0].rank,2);
 const fuse=build('r',6,2);supply(fuse,'rail-relay');
 assert.ok(choose(fuse,'control:supply'));assert.equal(fuse.choices[0].id,'rank:h');
 assert.ok(choose(fuse,'rank:h',{branch:'ricochet'}));assert.ok(assemblyOptions(fuse).some(c=>c.id==='fusion:h:r'));
 const excluded=build('f',3,0);excluded.excluded.push('catalyst');
 supply(excluded,'rail-relay');assert.ok(choose(excluded,'control:supply'));
 assert.ok(!excluded.choices.some(c=>c.module==='catalyst'));
 assert.ok(choose(excluded,'rank:f',{branch:'focused'}));assert.equal(excluded.weapons[1].branch,'focused');
});
test('rail workshop previews and offers the missing H branch for a rocket-first fusion',()=>{
 const s=quietRailWorkshop();s.firstNew='r';
 Object.assign(s.weapons[0],{level:3});
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:4,branch:'homing',cd:999});
 s.modules=[{id:'coil',rank:2}];
 const before=snapshot(s),plan=railWorkshopPlan(s);
 assert.deepEqual(s,before);
 assert.deepEqual(plan.cards.map(c=>c.id),['module:ricochet','rank:h','resupply:rail-workshop']);
 assert.equal(plan.finish.recipe.id,'fusion:h:r');
 assert.equal(plan.finish.needsPermit,false);
 assert.deepEqual(supply(s,'rail-cache'),plan.cards);
 assert.equal(choose(s,'rank:r'),false);
 assert.ok(choose(s,'rank:h',{branch:'ricochet'}));
 assert.ok(assemblyOptions(s).some(c=>c.id==='fusion:h:r'));

 const noPermit=restore(before);
 noPermit.tuning=0;noPermit.research=['thermal'];noPermit.operation.requisition='thermal';
 const reservation=railWorkshopPlan(noPermit);
 assert.equal(reservation.finish.needsPermit,true);
 assert.deepEqual(reservation.cards.map(c=>c.id),['requisition:thermal','rank:h','resupply:rail-workshop']);
 assert.deepEqual(supply(noPermit,'rail-cache'),reservation.cards);
 assert.ok(choose(noPermit,'rank:h',{branch:'grenade'}));
 assert.equal(assemblyOptions(noPermit).some(c=>c.id==='fusion:h:r'),false);
 clearRegion(noPermit);
 assert.ok(gatePreparation(noPermit).capstones.some(c=>c.id==='fusion:h:r'));
});
test('turret starters can tune the captured gun on the beach and finish either build on the railway',()=>{
 const legacy=createCoastSortie(27,'fio','turret');
 legacy.firstNew='h';
 assert.equal(coastService(legacy,legacy.sites.find(site=>site.coastApproach==='r')),null);
 const s=createOperation(27,[],null,null,'fio','turret');
 s.enemies=[];s.blocks=[];s.spawnClock=999;
 assert.ok(supply(s).some(c=>c.id==='gun:h'));
 assert.ok(choose(s,'gun:h'));
 Object.assign(s.weapons[0],{level:2,cd:999});
 const battery=s.sites.find(site=>site.coastApproach==='r');
 assert.equal(coastLead(s),battery);
 const options=supply(s,battery.id),service=options.find(c=>c.id==='coast-service:r');
 assert.equal(service.coastLevel,4);
 assert.ok(options.some(c=>c.id==='module:coil'));
 const loaded=restore(snapshot(s)),before=loaded.tuning;
 assert.ok(choose(loaded,service.id,{branch:'homing'}));
 assert.equal(loaded.tuning,before-1);
 assert.ok(loaded.weapons[0].capturedTurret);
 assert.equal(loaded.weapons[0].level,4);
 Object.assign(loaded.player,BOSS_ENTRY);
 assert.ok(action(loaded,'interact'));
 assert.ok(choose(loaded,'coast:break'));
 const turret=loaded.boss.parts[0];
 loaded.shots=[bullet(loaded,{...partPosition(loaded,turret),id:turret.id},10000)];
 step(loaded,dt);
 loaded.shots=[bullet(loaded,loaded.boss,20000)];
 step(loaded,dt);
 Object.assign(loaded.player,exitGate(loaded));
 assert.ok(action(loaded,'interact'));
 assert.ok(choose(loaded,'advance:breach'));
 loaded.blocks=[];loaded.enemies=[];loaded.sites.forEach(site=>site.state='done');
 loaded.modules=[{id:'coil',rank:2}];
 const underleveled=snapshot(loaded);
 Object.assign(underleveled.weapons[0],{level:3,branch:null});
 assert.equal(railRelayInvestment(underleveled).material,'포탑 L4');
 const tooEarly=snapshot(underleveled);tooEarly.weapons[0].level=2;
 assert.deepEqual(railRelayInvestment(tooEarly).cards,[]);
 for(const branch of ['homing','incendiary']){
  const short=restore(snapshot(underleveled));
  Object.assign(short.weapons[1],{level:4,branch:'ricochet'});
  const dispatch=supply(short,'rail-relay').find(c=>c.id==='control:supply');
  assert.match(dispatch.desc,/포탑 L4/);
  assert.ok(choose(short,dispatch.id));
  assert.equal(choose(short,'rank:r'),false);
  const saved=restore(snapshot(short));
  assert.ok(choose(saved,'rank:r',{branch}));
  assert.ok(action(saved,'gear'));
  assert.ok(choose(saved,'fusion:h:r'));
  assert.equal(saved.weapons[0].fusion.branch,branch);
 }
 Object.assign(loaded.weapons[0],{level:5,cd:999});
 Object.assign(loaded.weapons[1],{level:3,cd:999});
 const wide=restore(snapshot(loaded)),fusion=restore(snapshot(loaded));
 assert.equal(railWorkshopPlan(wide).finish.recipe.id,'evolve:r');
 assert.ok(supply(wide,'rail-cache').some(c=>c.id==='rank:r'));
 assert.ok(choose(wide,'rank:r'));
 assert.ok(action(wide,'gear'));
 const evolve=wide.choices.find(c=>c.id==='evolve:r');
 assert.equal(choiceDetails(wide,evolve).art,'turret');
 assert.ok(choose(wide,evolve.id));
 assert.equal(weaponStats(wide.weapons[0]).count,7);
 assert.ok(!assemblyOptions(wide).some(c=>c.id==='fusion:h:r'));
 const relay=supply(fusion,'rail-relay').find(c=>c.id==='control:supply');
 assert.equal(relay.relayInvestment,'r');
 assert.match(relay.desc,/H L4/);
 assert.ok(choose(fusion,relay.id));
 assert.ok(reroll(fusion));
 const saved=restore(snapshot(fusion));
 assert.ok(choose(saved,'rank:h',{branch:'ricochet'}));
 assert.ok(action(saved,'gear'));
 assert.ok(choose(saved,'fusion:h:r'));
 assert.equal(saved.weapons.length,1);
 assert.equal(saved.weapons[0].fusion.branch,'homing');
 assert.equal(restore(snapshot(saved)).weapons[0].fusion.secondary,'r');
});
test('the railway rebuild trades F for two ranks and uses the real L4 branch before saving',()=>{
 const s=quietRailWorkshop();s.firstNew='f';
 s.weapons[0].level=2;
 s.weapons.push({...makeWeapon('r'),uid:'rocket',level:4,branch:'homing',cd:999},{...makeWeapon('f'),uid:'flame',level:2,cd:999});
 s.modules=[{id:'coil',rank:2}];
 const workshop=railWorkshopPlan(s);
 assert.equal(workshop.finish?.card.id,'rail-strip:h');
 const rebuild=supply(s,'rail-cache').find(c=>c.id==='rail-strip:h');
 assert.ok(rebuild);
 assert.match(choiceDetails(s,rebuild).cost,/화염방사기 소모/);
 const forged=snapshot(s);forged.choices.find(c=>c.id===rebuild.id).railDonor='rocket';
 assert.equal(choose(forged,rebuild.id,{branch:'ricochet'}),false);
 assert.throws(()=>restore(forged),/체크포인트/);
 const kept=restore(snapshot(s));assert.ok(choose(kept,'resupply:rail-workshop'));
 assert.equal(kept.weapons.length,3);
 const loaded=restore(snapshot(s));
 assert.equal(choose(loaded,rebuild.id),false);
 assert.equal(loaded.weapons.length,3);
 assert.ok(choose(loaded,rebuild.id,{branch:'ricochet'}));
 assert.deepEqual(loaded.weapons.map(w=>[w.id,w.level]),[['h',4],['r',4]]);
 assert.deepEqual(loaded.modules,s.modules);
 assert.equal(loaded.tuning,s.tuning);
 assert.deepEqual(restore(snapshot(loaded)).stats.railRebuild,{weapon:'h',from:2,to:4,donor:'f',donorLevel:2});
 assert.ok(assemblyOptions(loaded).some(c=>c.id==='fusion:h:r'));
});
test('a paid rail reservation competes with workshop supplies and survives checkpoint and settlement',()=>{
 const base=emptyProfile();Object.assign(base,{credits:500,research:['thermal'],trials:['thermal']});base.records.wins=1;
 assert.throws(()=>freshSortie(base,17,null,'fio','thermal'),/예약 조건/);
 base.trials=[];
 assert.throws(()=>freshSortie(base,17,'wire','fio','thermal'),/예약 조건/);
 const {run,next}=freshSortie(base,17,null,'fio','thermal');
 assert.equal(base.credits,500);assert.equal(next.credits,380);
 assert.deepEqual(run.modules,[]);assert.equal(run.level,1);
 assert.equal(parseProfile(JSON.stringify(next)).active.run.operation.requisition,'thermal');
 assert.throws(()=>freshSortie(next,18,null,'fio','thermal'),/예약 조건/);
 clearRegion(run);assert.ok(choose(run,'advance'));
 run.enemies=[];run.spawnClock=999;run.weapons[0].cd=999;
 const cards=supply(run,'rail-cache');
 assert.deepEqual(cards.map(c=>c.id),['requisition:thermal','module:ricochet','resupply:rail-workshop']);
 assert.match(choiceDetails(run,cards[0]).link,/장착 후 대기 · 축전 코일과 연소 무장 필요/);
 const invalid=snapshot(run);invalid.choices[0].rank=3;
 assert.throws(()=>restore(invalid),/체크포인트/);assert.equal(choose(invalid,'requisition:thermal'),false);
 const fitted=restore(snapshot(run));assert.ok(choose(fitted,'requisition:thermal'));
 assert.deepEqual(fitted.modules,[{id:'thermal',rank:1}]);assert.equal(fitted.operation.requisitionClaimed,true);
 assert.ok(choose(run,'resupply:rail-workshop'));assert.equal(run.operation.requisitionClaimed,undefined);
 for(const [s,claimed] of [[run,false],[fitted,true]]){
  finish(s,false);
  const settled=settleProfile(next,s);
  assert.equal(settled.credits,380+settled.recent[0].credits);
  assert.equal(settled.recent[0].requisitionFee,120);
  assert.equal(!!settled.recent[0].operation.requisitionClaimed,claimed);
 }
});
test('a paid coast shipment opens at its own outpost, survives reload and leaves the rail draft intact',()=>{
 const p=emptyProfile();Object.assign(p,{credits:500,research:['thermal','shrapnel','medic']});
 assert.throws(()=>freshSortie(p,24,null,'fio','medic',null,'coast'),/예약 조건/);
 for(const [id,gun,station,signature] of [['shrapnel','r','supply-c','coil'],['thermal','f','supply-b','catalyst']]){
  const {run,next}=freshSortie(p,24,null,'fio',id,null,'coast');
  assert.equal(next.credits,380);
  assert.deepEqual(run.modules,[]);
  assert.equal(parseProfile(JSON.stringify(next)).active.run.operation.requisitionAt,'coast');
  run.firstNew=gun;
  run.weapons.push({...makeWeapon(gun),uid:gun,cd:999});
  run.weapons[0].cd=999;run.enemies=[];run.spawnClock=999;
  if(id==='thermal'){
   run.sites[0].state='done';
   assert.equal(coastLead(run)?.id,'supply-c');
   run.modules.push({id:'coil',rank:1});
   assert.equal(coastLead(run)?.id,'supply-b');
   run.modules=[];
  }
  const wrong=station==='supply-c'?'supply-b':'supply-c';
  run.sites.forEach(site=>site.state='done');
  const wrongCards=supply(run,wrong);
  assert.ok(!wrongCards.some(c=>c.id===`requisition:${id}`));
  assert.ok(choose(run,'rank:h')||choose(run,'rank:'+gun));
  const cards=supply(run,station);
  const booked=cards.find(c=>c.id===`requisition:${id}`);
  assert.ok(booked);
  assert.ok(cards.some(c=>c.id===`module:${signature}`));
  if(id==='thermal')assert.match(choiceDetails(run,booked).link,/장착 후 대기/);
  const forged=snapshot(run);forged.choice.siteId=wrong;
  assert.throws(()=>restore(forged),/체크포인트/);
  assert.equal(choose(forged,booked.id),false);
  const draft=restore(snapshot(run));
  assert.ok(reroll(draft));
  assert.ok(choose(draft,booked.id));
  assert.equal(restore(snapshot(draft)).operation.requisitionClaimed,true);
  assert.equal(draft.modules.find(m=>m.id===id)?.rank,1);
  assert.ok(choose(run,`module:${signature}`));
  clearRegion(run);assert.ok(choose(run,'advance'));
  const plain=restore(snapshot(run));delete plain.operation.requisition;delete plain.operation.requisitionAt;
  assert.deepEqual(railWorkshopPlan(run),railWorkshopPlan(plain));
 }
 assert.equal(p.credits,500);
});
test('rail refit retains fire evolution and changes the actual reach of the next shot',()=>{
 const s=quietRailWorkshop();s.firstNew='f';
 s.weapons.push({...makeWeapon('f'),uid:'fire',level:6,branch:'trail',evolved:true,cd:999});
 const oldRange=weaponStats(s.weapons[1]).range;
 const c=supply(s,'rail-cache').find(c=>c.kind==='calibrate');
 const kept=restore(snapshot(s)),swapped=restore(snapshot(s)),tuning=swapped.tuning;
 assert.match(choiceDetails(swapped,c).impact,/연료 살포 → 압축 분사/);
 assert.ok(choose(kept,'resupply:rail-workshop'));
 assert.ok(choose(swapped,c.id));assert.equal(swapped.tuning,tuning);
 assert.equal(swapped.weapons[1].evolved,true);
 assert.equal(swapped.weapons[1].branch,'focused');
 assert.equal(weaponStats(swapped.weapons[1]).range,oldRange+70);
 for(const state of [kept,swapped]){
  const p=state.player;
  state.weapons[1].cd=0;state.enemies=[enemy('far',p.x+oldRange+45,p.y,'rifle',500)];
  step(state,dt);
 }
 assert.ok(!kept.effects.some(f=>f.type==='flame'));
 assert.ok(swapped.effects.some(f=>f.type==='flame'&&f.r===oldRange+70));
});
test('rail refit converts the inherited rocket, while guarding against duplicate fusion',()=>{
 const s=quietRailWorkshop();s.firstNew='r';
 Object.assign(s.weapons[0],{level:6,evolved:true,branch:'ricochet',fusion:{secondary:'r',branch:'homing',overflow:2},payload:10});
 const duplicate=restore(snapshot(s));
 duplicate.weapons.push({...duplicate.weapons[0],uid:'other-fusion',fusion:{...duplicate.weapons[0].fusion,branch:'incendiary'}});
 assert.ok(supply(duplicate,'rail-cache').every(c=>c.kind!=='calibrate'));
 const c=supply(s,'rail-cache').find(c=>c.kind==='calibrate');
 assert.ok(choose(s,c.id));assert.equal(s.weapons[0].fusion.overflow,2);assert.equal(s.weapons[0].branch,'ricochet');
 assert.equal(s.weapons[0].fusion.branch,'incendiary');
 const p=s.player,a=enemy('hit',p.x,p.y-110,'rifle',500),b=enemy('relay',p.x,p.y-230,'rifle',500);
 s.enemies=[a,b];s.shots=[bullet(s,a,1)];step(s,dt);
 assert.ok(s.shots.some(q=>q.source==='payload'&&q.incendiary&&!q.homing));
});
test('incendiary payload arms a saved charge and two hostiles in its clear radius trigger it once',()=>{
 const s=quiet(),w=s.weapons[0],center={x:1000,y:800};
 Object.assign(w,{level:6,evolved:true,branch:'ricochet',fusion:{secondary:'r',branch:'incendiary',overflow:0}});
 s.enemies=[enemy('impact',center.x,center.y,'rifle',25),enemy('first',1112,800,'rifle',80),enemy('behind',1000,916,'rifle',80)];
 s.shots=[{...bullet(s,s.enemies[0],80),source:'payload',rocket:true,radius:130,incendiary:true}];
 step(s,dt);
 assert.equal(s.enemies[0].dead,true);
 assert.deepEqual(s.enemies.slice(1).map(e=>e.hp),[80,80]);
 assert.equal(s.zones[0].source,'ember-charge');
 assert.equal(s.stats.payloadRelays,undefined);
 const loaded=restore(snapshot(s));
 loaded.blocks=[{x:975,y:850,w:50,h:30,hp:-1}];
 tick(loaded,.6);
 assert.equal(loaded.stats.emberBursts,undefined);
 assert.equal(loaded.zones.length,1);
 loaded.blocks=[];
 step(loaded,dt);
 assert.equal(loaded.stats.emberBursts,1);
 assert.equal(loaded.stats.emberKills,2);
 assert.ok(loaded.enemies.filter(e=>e.dead).every(e=>e.deathFlavor==='fire'));
 assert.equal(loaded.zones.length,0);
 tick(loaded,.6);
 assert.equal(loaded.stats.emberBursts,1);
});
test('moving through an armed charge ignites it once per dash against one living target',()=>{
 const s=quiet();s.weapons[0].cd=999;
 const charge=x=>({x,y:800,r:130,life:3,tick:0,source:'ember-charge',owner:s.weapons[0].uid});
 s.zones=[charge(900),charge(930)];s.enemies=[enemy('lone',960,800,'rifle',400)];
 const still=restore(snapshot(s)),outside=restore(snapshot(s)),covered=restore(snapshot(s));
 outside.player.x=700;covered.blocks=[{x:865,y:760,w:6,h:80,hp:-1}];
 for(const f of [still,outside,covered])assert.ok(action(f,'dash'));
 step(still,dt);step(outside,dt,{x:1,y:0});step(covered,dt,{x:1,y:0});
 for(const f of [still,outside,covered])assert.equal(f.stats.emberDashBursts,undefined);
 step(s,dt,{x:1,y:0});assert.equal(s.stats.emberDashBursts,undefined);
 assert.ok(action(s,'dash'));step(s,dt,{x:1,y:0});
 assert.equal(s.stats.emberDashBursts,1);assert.equal(s.zones.length,1);
 assert.ok(s.enemies[0].hp<400);assert.ok(s.effects.some(f=>f.type==='ember-dash'));
 const resumed=restore(snapshot(s));tick(resumed,.16,{x:1,y:0});
 assert.equal(resumed.stats.emberDashBursts,1);assert.equal(resumed.zones.length,1);
 tick(resumed,1.9);assert.ok(action(resumed,'dash'));step(resumed,dt,{x:1,y:0});
 assert.equal(resumed.stats.emberDashBursts,2);
});
test('rail reload lets a dash ignite charge against a gun or an exposed hull without infantry',()=>{
 const s=supportArena(1,null,'recover');s.weapons[0].cd=999;
 const part=s.boss.parts[0],point=partPosition(s,part);
 Object.assign(s.player,{x:point.x,y:point.y+100});
 s.zones=[{...point,r:130,life:3,tick:0,source:'ember-charge',owner:s.weapons[0].uid}];
 const aiming=restore(snapshot(s)),stripped=restore(snapshot(s)),unarmed=restore(snapshot(s));
 aiming.boss.mode='aim';stripped.boss.parts.forEach(p=>p.hp=0);unarmed.zones[0].tick=.45;
 for(const f of [s,aiming,stripped,unarmed]){assert.ok(action(f,'dash'));step(f,dt,{x:0,y:1});}
 assert.equal(part.hp,part.maxHp-105);assert.equal(s.stats.emberRailBursts,1);
 assert.equal(stripped.boss.hp,stripped.boss.maxHp-105*1.5);assert.equal(stripped.stats.emberRailBursts,1);
 for(const f of [aiming,unarmed])assert.equal(f.stats.emberDashBursts,undefined);
});
test('incendiary payload at cover leaves an armed charge on its approach side',()=>{
 const s=quiet();s.weapons[0].cd=999;
 s.blocks=[{x:935,y:755,w:60,h:90,hp:-1}];
 s.shots=[{...bullet(s,{x:927,y:800},80),source:'payload',rocket:true,r:7,vx:640,radius:130,incendiary:true}];
 step(s,dt);
 assert.equal(s.shots.length,0);assert.equal(s.zones[0].source,'ember-charge');
 assert.equal(s.zones[0].x,927);
});
test('a ranged signal arcs once to the other part and changes the next boss action',()=>{
 for(const index of [1,2]){
  const s=quietOperation();s.operation.region=index;s.operation.tactic='signal';s.stage='boss';
  Object.assign(s.player,{x:800,y:445});
  Object.assign(s.boss,{active:true,mode:index===1?'salvo':'recover',cycle:1,timer:99,spawnClock:1,parts:s.boss.parts.map(p=>({...p,hp:500,maxHp:500}))});
  s.weapons[0].fusion={secondary:'r',branch:'homing',overflow:0};
  const hit=()=>{s.shots=[bullet(s,s.boss,20)];step(s,dt);};
  hit();hit();
  assert.equal(s.stats.frontTactics[index],1);
  assert.equal(s.boss.parts[0].hp,index===1?280:220);
  assert.equal(s.boss.parts[1].hp,500);
  if(index===1){s.boss.timer=0;step(s,dt);assert.equal(s.boss.timer,3);}
  else assert.ok(s.boss.spawnClock>2.9);
 }
});
test('the standard campaign conductive signal interrupts the selected side on the next harbor barrage',()=>{
 const arena=(seed,index)=>{
  const s=createOperation(seed,[],null,null,'fio','standard');
  Object.assign(s.operation,{region:2,cleared:2,support:'vanguard'});
  Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
  s.blocks=[];s.enemies=[];s.spawnClock=999;
  s.sites=[{id:'port-control',kind:'control',state:'ready',x:800,y:535}];
  Object.assign(s.player,{x:800,y:535});
  Object.assign(s.weapons[0],{level:4,branch:'ricochet',cd:999,fusion:{secondary:'r',branch:'homing',overflow:0},payload:0,payloadCd:0});
  step(s,dt);
  assert.deepEqual(s.choices.map(c=>c.id),['control:signal','control:jam','control:loot']);
  assert.equal(s.choices.find(c=>c.id==='control:signal').title,'측면 교신 역송');
  assert.ok(choose(s,'control:signal'));
  s.stage='boss';s.boss={...regionBoss(2,seed),active:true,mode:'recover',cycle:1,timer:2.6,spawnClock:999};
  Object.assign(s.player,{x:800+Math.sign(s.boss.parts[index].ox)*125,y:440});
  return s;
 };
 for(const seed of [17,18])for(const index of [0,1]){
  const s=arena(seed,index),part=index===0?'turret':'armor';
  const near=restore(snapshot(s));near.player.y=360;near.shots=[bullet(near,near.boss,10)];step(near,dt);
  assert.equal(near.stats.harborSignalHits,undefined);
  const covered=restore(snapshot(s));covered.blocks=[{x:690,y:265,w:220,h:95,hp:-1}];covered.shots=[bullet(covered,covered.boss,10)];step(covered,dt);
  assert.equal(covered.stats.harborSignalHits,undefined);
  const alternate=restore(snapshot(s));alternate.weapons.push({...makeWeapon('r'),uid:'ordinary-r',cd:999});
  alternate.shots=[{...bullet(alternate,alternate.boss,10),owner:'ordinary-r'}];step(alternate,dt);
  assert.equal(alternate.stats.harborSignalHits,undefined);

  s.weapons[0].cd=0;
  for(let i=0;i<30&&!s.stats.harborSignalHits;i++)step(s,dt);
  assert.equal(s.stats.harborSignalHits,1);
  assert.deepEqual(s.boss.portSignal,{cycle:1,part});
  assert.equal(s.boss.parts[index].hp,s.boss.parts[index].maxHp-210);
  assert.equal(s.boss.parts[1-index].hp,s.boss.parts[1-index].maxHp);
  s.weapons[0].cd=999;
  s.shots=[bullet(s,s.boss,10)];step(s,dt);
  assert.equal(s.stats.harborSignalHits,1);
  const restored=restore(snapshot(s));
  const key=index===0?'harborSignalTurretCuts':'harborSignalArmorCuts';
  restored.boss.mode='aim';restored.boss.timer=0;step(restored,dt);
  assert.deepEqual(restored.hazards.map(h=>h.portRound),index===0?['lock','battery','battery']:['lock','turret','turret']);
  assert.equal(restored.stats[key],1);
  restored.boss.timer=0;step(restored,dt);
  assert.equal(restored.enemyShots.filter(q=>q.portFan).length,index===0?0:9);
  restored.boss.mode='aim';restored.boss.timer=0;step(restored,dt);
  assert.equal(restored.stats[key],1);
 }
 const broken=arena(17,0);
 broken.boss.parts[0].hp=100;broken.shots=[bullet(broken,broken.boss,10)];step(broken,dt);
 assert.equal(broken.boss.parts[0].hp,0);
 broken.boss.mode='aim';broken.boss.timer=0;step(broken,dt);
 assert.equal(broken.stats.harborSignalHits,1);
 assert.equal(broken.stats.harborSignalTurretBreaks,1);
 assert.equal(broken.stats.harborSignalTurretCuts,undefined);

 const breach=arena(17,0);
 breach.operation.support='breach';breach.operation.harborPayoff={};
 breach.shots=[bullet(breach,breach.boss,10)];step(breach,dt);
 breach.boss.mode='aim';breach.boss.timer=0;step(breach,dt);
 const turret=breach.boss.parts[0];
 breach.shots=[{...bullet(breach,partPosition(breach,turret),10),breachLane:true}];step(breach,dt);
 assert.equal(breach.boss.turretSuppressedCycle,undefined);
 breach.boss.timer=0;step(breach,dt);
 assert.equal(breach.stats.harborSignalTurretCuts,1);
 assert.equal(breach.operation.harborPayoff.fans,undefined);
});
test('harbor armor parts change actual body vulnerability and rare unique banish keeps crate quality',()=>{
 const hit=broken=>{const s=quietOperation();s.operation.region=2;s.stage='boss';s.boss.active=true;s.boss.x=1000;s.boss.y=800;s.boss.mode='aim';s.boss.timer=999;s.boss.spawnClock=999;if(broken)s.boss.parts.forEach(p=>p.hp=0);const hp=s.boss.hp;s.shots=[bullet(s,s.boss,100)];step(s,dt);return hp-s.boss.hp;};assert.ok(hit(true)>hit(false)*1.5);
 const s=quietOperation();s.research=['medic'];s.phase='choice';s.choice={type:'armory',quality:'rare'};s.choices=[{id:'module:medic',kind:'module',module:'medic',rank:1}];assert.ok(banish(s,'module:medic'));assert.equal(s.choices[0].rank,2);
});

test('research trial selection checkpoints atomically and two holdout completions add exactly forty credits',async()=>{
 const {operationCredits}=await import('../src/reboot/campaign.js');const s=createOperation(17,['medic'],'medic'),base=emptyProfile();base.research=['medic'];base.trials=['medic'];const p=beginProfile(base,s);s.sites.forEach(n=>n.state='done');s.enemies=[];s.spawnClock=999;supply(s);choose(s,'module:medic');const next=checkpointProfile(p,s);assert.deepEqual(next.active.run.trials,[]);assert.deepEqual(next.trials,['medic']);assert.deepEqual(p.trials,['medic']);
 const r={operation:{cleared:1},stats:{kills:0,elites:0,sitesCleared:0,raidSuccess:0,challenge:2,challengeWins:2},won:false};assert.equal(operationCredits(r),130);r.stats.challengeWins=0;r.stats.challenge=0;assert.equal(operationCredits(r),90);
});
function directorFixture(index){const s=quietOperation();for(let i=0;i<index;i++){clearRegion(s);choose(s,'advance');}s.enemies=[];s.sites.forEach(n=>n.state='done');s.blocks=[];s.player.x=800;s.player.y=800;s.player.invuln=1000;s.weapons[0].cd=999;s.spawnClock=0;s.pendingLevels=0;return s;}
test('campaign swarm packets are mostly infantry with separately capped ambient specialists',()=>{
 const s=directorFixture(2);tick(s,30);const c=t=>s.enemies.filter(e=>!e.dead&&e.cohort==='ambient'&&e.type===t).length;assert.ok(c('rifle')>s.enemies.length*.7);for(const id of ['officer','mortar','shield'])assert.ok(c(id)<=RULES.campaignDirector.ambientCaps[id]);assert.ok(s.enemies.length<=160);assert.ok(s.stats.directorSpawns.rifle>70);
});
test('pressure adds infantry density while specialist cadence and restoration stay deterministic',()=>{
 const a=directorFixture(1),b=directorFixture(1);b.pressure=2;b.operation.regionTime=120;tick(a,8);tick(b,8);assert.ok(b.stats.directorSpawns.rifle>a.stats.directorSpawns.rifle);assert.equal(b.stats.directorSpawns.mortar,a.stats.directorSpawns.mortar);assert.equal(b.stats.directorSpawns.shield,a.stats.directorSpawns.shield);takeEvents(a);const r=restore(snapshot(a));tick(a,5);tick(r,5);assert.deepEqual(snapshot(a),snapshot(r));
});
test('a new beach push arrives in two directions, pauses, and resumes from its saved cadence',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.blocks=[];s.enemies=[];s.player.invuln=100;s.player.y=730;s.weapons[0].cd=999;
 s.t=s.operation.regionTime=13;s.director.pack=5;s.spawnClock=0;
 const old={...snapshot(s),balanceRevision:'b85-field-opening-draft'};
 const prior=restore(old);
 step(s,dt);step(prior,dt);
 assert.ok(s.enemies.length>prior.enemies.length);
 const firstIds=new Set(s.enemies.map(e=>e.id));
 takeEvents(s);
 const loaded=restore(snapshot(s));
 tick(s,1.1);tick(loaded,1.1);
 assert.deepEqual(snapshot(loaded),snapshot(s));
 const arrivals=s.enemies.filter(e=>!firstIds.has(e.id));
 const angle=e=>Math.atan2(e.y-s.player.y,e.x-s.player.x);
 assert.ok(arrivals.length>=11);
 assert.ok(arrivals.some(e=>Math.cos(angle(e)-angle(arrivals[0]))<.55));
 const before=s.enemies.length;
 tick(s,3.5);assert.equal(s.enemies.length,before);
 tick(s,.65);assert.ok(s.enemies.length>before);
});
test('coastal exploration drops one early bomb and defers its only magnet across reloads',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.blocks=[];s.sites.forEach(site=>{site.state='done';if(site.id==='supply-b')site.convoyStoppedAt=0;});
 Object.assign(s.player,{x:800,y:800});s.weapons[0].cd=999;s.spawnClock=999;
 const kill=(run,threshold)=>{
  run.stats.kills=threshold-run.seed%7-1;
  const e=enemy('supply-proof',890,800,'rifle',1);
  run.enemies=[e];run.shots=[bullet(run,e)];step(run,dt);
  const pickup=run.gems.find(g=>g.pickup)?.pickup;
  run.gems=[];return pickup;
 };
 const previous=restore({...snapshot(s),balanceRevision:'b87-linked-field-drafts'});
 assert.equal(kill(previous,35),'magnet');
 assert.equal(kill(s,15),'bomb');
 const restored=restore(snapshot(s));
 assert.equal(kill(restored,35),undefined);
 assert.equal(kill(restored,77),undefined);
 assert.equal(kill(restored,97),'magnet');
 assert.equal(kill(restore(snapshot(restored)),159),undefined);
});
test('coastal capstones stage denser formations with space before the next sweep',()=>{
 for(const kind of ['flame','fusion']){
  const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
  s.blocks=[];s.enemies=[];s.sites.forEach(site=>{site.state='done';if(site.id==='supply-b')site.convoyStoppedAt=0;});s.spawnClock=999;
  Object.assign(s.player,{x:800,y:580,aim:0});
  Object.assign(s.weapons[0],{level:4,branch:'ricochet',cd:999});
  const fused=kind==='fusion';
  s.weapons.push({...makeWeapon(fused?'r':'f'),uid:'coast-completion',level:fused?4:6,branch:fused?'homing':'trail',cd:999});
  s.modules=[{id:fused?'coil':'catalyst',rank:2}];
  s.firstNew=fused?'r':'f';
  const prior=restore({...snapshot(s),balanceRevision:'b87-linked-field-drafts'});
  for(const run of [s,prior]){
   assert.ok(action(run,'gear'));assert.ok(choose(run,fused?'fusion:h:r':'evolve:f'));
   run.weapons.forEach(w=>w.cd=999);
   tick(run,.72);
  }
  const troops=s.enemies.filter(e=>e.showcase===kind);
  assert.ok(troops.length>prior.enemies.filter(e=>e.showcase===kind).length,kind);
  assert.ok(troops.every(e=>distance(s.player,e)>145));
  assert.equal(s.powerWave.remaining,72-troops.length);
  assert.equal(s.powerWave.paired,3);
  const saved=restore(snapshot(s));
  tick(saved,1);assert.equal(saved.powerWave.paired,3);
  tick(saved,.65);assert.equal(saved.powerWave.paired,2);
 }
});
test('crowd payoff accents require a real nearby four-enemy capstone sweep',()=>{
 for(const kind of ['fire','arc']){
  const read=count=>{
   const s=quietOperation();s.operation.roaming=true;
   const points=[[916,782],[948,816],[978,780],[965,846]];
   s.enemies=points.slice(0,count).map(([x,y],i)=>enemy(`sweep-${i}`,x,y,'rifle',1));
   if(kind==='fire')s.weapons=[{...makeWeapon('f'),uid:'inferno',cd:0,level:6,evolved:true,branch:'trail'}];
   else {
    Object.assign(s.weapons[0],{level:6,evolved:true,fusion:{secondary:'r',branch:'homing',overflow:0}});
    s.shots=[{...bullet(s,s.enemies[0]),rocket:true,radius:140,source:'payload'}];
   }
   step(s,dt);assert.equal(s.stats.kills,count);
   return takeEvents(s).filter(event=>event.startsWith('crowd-cleared-'));
  };
  assert.deepEqual(read(3),[]);
  assert.deepEqual(read(4),[`crowd-cleared-${kind}`]);
 }
});
test('ambient population caps do not remove protected encounter targets',()=>{
 const s=directorFixture(2);s.enemies=Array.from({length:158},(_,i)=>enemy(`protected-${i}`,1400,100,'rifle',999));s.enemies.forEach(e=>{e.siteId='guarded';e.cohort='guard';});step(s,dt);assert.equal(s.enemies.filter(e=>e.cohort==='guard').length,158);assert.ok(s.enemies.length<=160);s.sites=[{id:'new-site',kind:'supply',name:'supply',state:'waiting',x:800,y:800}];step(s,dt);assert.equal(s.enemies.filter(e=>e.cohort==='guard').length,158);assert.equal(s.sites[0].state,'waiting');
});
test('generic XP discoveries can build a fusion without guaranteeing its missing recipe',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 Object.assign(s.weapons[0],{level:4,branch:'ricochet'});
 s.weapons.push({...makeWeapon('r'),uid:'test-rocket',level:4,branch:'homing'});
 s.firstNew='r';s.level=31;s.pendingLevels=30;
 let unrelated=0;
 for(let i=0;i<30&&moduleRank(s,'coil')<2;i++){
  assert.ok(action(s,'upgrade'));
  assert.ok(!s.choices.some(c=>['H+R 합체 재료','조립 직전'].includes(c.label)));
  const coil=s.choices.find(c=>c.id==='module:coil');
  if(!coil)unrelated++;
  const card=coil||s.choices.find(c=>c.kind!=='rank');
  assert.ok(choose(s,card.id,{doctrine:'reserve'}));
 }
 assert.ok(unrelated>0);
 const loaded=restore(snapshot(s));assert.equal(moduleRank(loaded,'coil'),2);
 assert.ok(action(loaded,'gear'));assert.ok(choose(loaded,'fusion:h:r'));
 assert.equal(loaded.weapons.find(w=>w.fusion).fusion.branch,'homing');
 assert.equal(loaded.tuning,0);assert.equal(loaded.powerWave.showcase,'fusion');
});

test('structural upgrade costs are atomic across a locked card, branch selection and save restore',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.level=2;s.pendingLevels=1;
 assert.ok(action(s,'upgrade'));
 const before=snapshot(s);
 assert.equal(choose(s,'rank:h',{branch:'ricochet'}),false);
 assert.deepEqual(snapshot(s),before);
 const hp=s.player.hp,charge=s.player.charge;
 assert.ok(action(s,'defer-upgrade'));
 assert.equal(s.pendingLevels,1);assert.equal(s.player.hp,hp);assert.equal(s.player.charge,charge);
 s.level=3;s.pendingLevels=2;
 assert.ok(action(s,'upgrade'));
 const loaded=restore(snapshot(s)),offered=snapshot(loaded);
 assert.equal(choose(loaded,'rank:h'),false);
 assert.deepEqual(snapshot(loaded),offered);
 assert.ok(choose(loaded,'rank:h',{branch:'grenade'}));
 assert.equal(loaded.weapons[0].level,4);assert.equal(loaded.weapons[0].branch,'grenade');
 assert.equal(loaded.pendingLevels,0);assert.equal(loaded.stats.choices.at(-1).growthCost,2);
 const invalid=snapshot(s);invalid.choices.find(c=>c.id==='rank:h').growthCost=1;
 assert.throws(()=>restore(invalid));
 const forged=snapshot(s);forged.choices.find(c=>c.id==='rank:h').growthLevel=6;
 assert.throws(()=>restore(forged));
 const removed=snapshot(s),card=removed.choices.find(c=>c.id==='rank:h');
 delete card.growthLevel;delete card.growthCost;
 assert.throws(()=>restore(removed));
 removed.choices.find(c=>c.id==='rank:h').id='legacy-rank:h';
 assert.throws(()=>restore(removed));
});

test('a b90 already-open one-point offer keeps its price and later draws use structural upgrades',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.level=3;s.pendingLevels=2;assert.ok(action(s,'upgrade'));
 const old=snapshot(s);old.balanceRevision='b90-player-timed-upgrades';delete old.operation.xpIntroSeen;
 const card=old.choices.find(c=>c.id==='rank:h');delete card.growthLevel;delete card.growthCost;
 const loaded=restore(old);
 assert.ok(choose(loaded,'rank:h'));assert.equal(loaded.weapons[0].level,2);
 assert.equal(loaded.pendingLevels,1);
 assert.ok(action(loaded,'upgrade'));
 assert.equal(loaded.choices.find(c=>c.id==='rank:h').growthLevel,4);
 assert.equal(loaded.choices.find(c=>c.id==='rank:h').growthCost,2);
});

test('coast and gate preparation can bank an upgrade without consuming XP or moving time',()=>{
 const start=()=>freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true).run;
 const coast=start();Object.assign(coast.player,BOSS_ENTRY);coast.level=3;coast.pendingLevels=2;
 assert.ok(action(coast,'interact'));assert.equal(coast.choice.type,'coast-boss');
 assert.ok(action(coast,'coast-upgrade'));assert.equal(coast.pendingLevels,1);
 const saved=restore(snapshot(coast)),time=saved.t;
 assert.ok(action(saved,'defer-upgrade'));
 assert.equal(saved.choice.type,'coast-boss');assert.equal(saved.pendingLevels,2);assert.equal(saved.t,time);
 const gate=start();gate.pendingLevels=0;gate.blocks=[];gate.enemies=[];gate.spawnClock=999;
 gate.stage='boss';gate.operation.coastSalvage.plan='break';
 Object.assign(gate.boss,{active:true,hp:1,x:1000,y:800,timer:999,spawnClock:999});
 gate.boss.parts.forEach(part=>{part.hp=0;part.dead=true;});
 Object.assign(gate.player,{x:800,y:800});gate.shots=[bullet(gate,gate.boss)];step(gate,dt);
 assert.equal(gate.stage,'holdout');Object.assign(gate.player,exitGate(gate));assert.ok(action(gate,'interact'));
 gate.level=4;gate.pendingLevels=3;
 assert.ok(action(gate,'gate-upgrade'));assert.equal(gate.pendingLevels,2);
 const checkpoint=restore(snapshot(gate)),hold=checkpoint.holdTime;
 assert.ok(action(checkpoint,'defer-upgrade'));
 assert.equal(checkpoint.choice.type,'clear');assert.equal(checkpoint.pendingLevels,3);
 assert.equal(checkpoint.holdTime,hold);assert.equal(checkpoint.t,gate.t);
});

test('deferring the first automatic upgrade preserves it without repeating the teaching interruption',()=>{
 const {run:s}=freshSortie(emptyProfile(),71,null,'fio',null,null,null,null,true,null,true,true);
 s.enemies=[];s.blocks=[];s.spawnClock=999;s.weapons[0].cd=999;s.sites.forEach(site=>{site.state='done';if(site.id==='supply-b')site.convoyStoppedAt=0;});
 s.level=2;s.pendingLevels=1;step(s,dt);
 assert.equal(s.choice.type,'level');assert.ok(action(s,'defer-upgrade'));
 const loaded=restore(snapshot(s));tick(loaded,20);
 assert.equal(loaded.phase,'playing');assert.equal(loaded.pendingLevels,1);
 assert.ok(action(loaded,'upgrade'));assert.equal(loaded.pendingLevels,0);
 assert.ok(action(loaded,'defer-upgrade'));assert.equal(loaded.pendingLevels,1);
});

test('a two-point upgrade crossing level six defers the stance to the next visible choice',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.level=10;s.pendingLevels=6;assert.ok(action(s,'upgrade'));
 assert.equal(s.level-s.pendingLevels,5);
 assert.ok(choose(s,'rank:h',{branch:'ricochet'}));
 assert.equal(s.level-s.pendingLevels,6);assert.equal(s.player.branchChosen,undefined);
 assert.ok(action(s,'upgrade'));
 const card=s.choices.find(c=>c.kind!=='rank');
 const before=snapshot(s);assert.equal(choose(s,card.id),false);assert.deepEqual(snapshot(s),before);
 assert.ok(choose(s,card.id,{doctrine:'quick'}));assert.equal(s.player.doctrine,'quick');
});
test('jam reduces the actual mortar pressure and final infantry has a fixed XP value',()=>{
 const probe=jam=>{const s=directorFixture(2);s.operation.jammed=jam;s.stage='boss';s.boss.active=true;s.boss.timer=999;s.boss.spawnClock=0;tick(s,6.1);return s.enemies.filter(e=>e.cohort==='boss');};const jam=probe(true),normal=probe(false);assert.equal(jam.length,normal.length/2);assert.equal(jam.filter(e=>e.type==='mortar').length,1);assert.equal(normal.filter(e=>e.type==='mortar').length,2);
 const s=directorFixture(2),previousXp=s.stats.xpGenerated;s.spawnClock=999;s.enemies=[enemy('rifle',950,800,'rifle',1)];s.shots=[bullet(s,s.enemies[0])];step(s,dt);assert.equal(s.stats.xpGenerated-previousXp,2);assert.equal(s.gems[0].value,2);
});
test('previous active revisions settle secured rewards once without entering the new director or records',async()=>{
 const s=quietOperation();let p=beginProfile(emptyProfile(),s);s.stats.kills=30;clearRegion(s);p=checkpointProfile(p,s);p.recordScope='b05-campaign';delete p.active.run.balanceRevision;delete p.active.run.director;p.active.run.enemies.forEach(e=>delete e.cohort);const raw=JSON.stringify(p);assert.throws(()=>restore(p.active.run));const migrated=parseProfile(raw);assert.equal(migrated.active,null);assert.equal(migrated.credits,92);assert.equal(migrated.recordScope,RULES.balanceRevision);assert.equal(migrated.records.score,0);assert.equal(migrated.recent[0].reason,'rules-updated');assert.equal(migrated.recent[0].won,false);assert.ok(migrated.migrationNotice);assert.equal(parseProfile(JSON.stringify(migrated)).credits,92);
 const mem=memory();mem.values.set(STORAGE_KEY,raw);const store=createStore(mem);await store.commit(store.get());assert.equal(createStore(mem).get().credits,92);
});
test('record revision changes preserve credits, research and lifetime wins without repeating first-win cash',()=>{
 const old=emptyProfile();old.recordScope='previous';old.records={score:1234,time:100,challenge:2,wins:1};old.sequence=1;old.settled=1;old.credits=500;old.milestones.medic=true;old.research=['medic'];const p=parseProfile(JSON.stringify(old));assert.equal(p.records.score,0);assert.equal(p.records.wins,1);assert.equal(p.recordArchive[0].records.score,1234);assert.equal(p.credits,500);assert.deepEqual(p.research,['medic']);const s=quietOperation();let next=beginProfile(p,s);for(let i=0;i<3;i++){clearRegion(s);if(i<2)choose(s,'advance');}choose(s,'extract');next=settleProfile(next,s);assert.equal(next.credits,1010);assert.equal(next.records.wins,2);
});
test('multiple research trials retain their own completion state through checkpoint and settlement',()=>{
 const base=emptyProfile();base.research=['thermal','medic'];base.trials=['thermal','medic'];
 const {run:s,next}=freshSortie(base,17);
 s.sites.forEach(n=>n.state='done');s.enemies=[];s.spawnClock=999;
 supply(s);assert.ok(choose(s,'module:medic'));
 assert.deepEqual(s.trials,['thermal']);
 s.weapons.push({...makeWeapon('f'),uid:'fire'});s.modules.push({id:'coil',rank:1});
 supply(s,'supply-b');assert.ok(choose(s,'module:thermal'));
 assert.deepEqual(s.trials,[]);
 assert.deepEqual(s.stats.researchTrialsPicked,['medic','thermal']);
 const p=checkpointProfile(next,s);
 assert.deepEqual(p.trials,base.trials);
 const before=restore(p.active.run);
 const old=restore(p.active.run);delete old.operation.trialProof;
 assert.deepEqual(checkpointProfile(p,old).trials,[]);
 finish(before,false);assert.deepEqual(settleProfile(p,before).trials,base.trials);
 Object.assign(s.stats,{medicRecovered:1,thermalRecovered:7.9});
 const saved=checkpointProfile(p,s),resumed=restore(saved.active.run);
 finish(resumed,false);
 const settled=settleProfile(saved,resumed),report=settled.recent[0];
 assert.deepEqual(settled.trials,['thermal']);
 assert.deepEqual(report.researchProven,['medic']);
 assert.equal(report.creditBreakdown.trial,120);
 assert.equal(settleProfile(settled,resumed).credits,settled.credits);
 assert.equal(freshSortie(saved,18).next.credits,settled.credits);
 const {run:retry,next:trial}=freshSortie(settled,18);
 Object.assign(retry.stats,{researchTrialsPicked:['thermal'],thermalRecovered:8,medicRecovered:12});
 finish(retry,false);
 const final=settleProfile(trial,retry);
 assert.deepEqual(final.trials,[]);
 assert.deepEqual(final.recent[0].researchProven,['thermal']);
 assert.equal(final.recent[0].creditBreakdown.trial,120);
});
test('coast charge previews only show a crossing the pilot can clear before cover',()=>{
 const s=quietOperation();
 Object.assign(s.boss,{active:true,mode:'windup',body:0,x:600,y:600});
 Object.assign(s.player,{x:720,y:600});
 s.boss.chargePath=planCoastCharge(s);
 const lane=coastChargeLane(s);
 assert.deepEqual(coastChargeExits(s,lane).map(exit=>exit.dy),[-1,1]);
 s.blocks=[{x:690,y:623,w:65,h:45,hp:-1}];
 assert.deepEqual(coastChargeExits(s,lane).map(exit=>exit.dy),[-1]);
 s.blocks.push({x:690,y:530,w:65,h:45,hp:-1});
 assert.deepEqual(coastChargeExits(s,lane),[]);
 s.blocks=[];s.player.y=720;
 assert.deepEqual(coastChargeExits(s,lane),[]);
});
test('a real boss contact confirms active dodge once and excludes other immunity',()=>{
 function arena(front){
  const s=quietOperation();
  s.stage='boss';s.operation.region=front;
  Object.assign(s.boss,{active:true,mode:front?'salvo':'charge',timer:front?2:.5,x:front?600:730,y:800,body:0});
  if(front===1)s.hazards=[{lane:true,x:800,y:800,w:180,h:340,timer:dt/2,duration:1.25}];
  if(front===2)s.hazards=[0,12].map(dx=>({x:800+dx,y:800,r:58,portRound:'lock',timer:dt/2,duration:.95}));
  return s;
 }
 for(const front of [0,1,2]){
  const hit=arena(front);step(hit,dt);
  assert.equal(hit.player.hp,front?86:84);
  assert.ok(!takeEvents(hit).includes('boss-evade'));

  const dodge=arena(front);assert.ok(action(dodge,'dash'));step(dodge,dt);
  assert.equal(dodge.player.hp,100);
  assert.equal(takeEvents(dodge).filter(event=>event==='boss-evade').length,1);
  assert.ok(selectRiftAudioEvents(new Set(['shell-land','boss-evade'])).includes('boss-evade'));
  tick(dodge,.25);assert.equal(dodge.player.dodgeFrom,undefined);

  const immune=arena(front);immune.player.invuln=.4;assert.ok(action(immune,'dash'));step(immune,dt);
  assert.equal(immune.player.hp,100);assert.ok(!takeEvents(immune).includes('boss-evade'));
 }
 const clear=arena(2);clear.player.x=950;assert.ok(action(clear,'dash'));step(clear,dt);
 assert.ok(!takeEvents(clear).includes('boss-evade'));
});
test('boss telegraphs render safely from their first warning frame through impact',async()=>{
 const {createRenderer}=await import('../src/reboot/render.js'),saved={innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight,devicePixelRatio:globalThis.devicePixelRatio};let arcs=0;
 const gradient=()=>({addColorStop(){}}),context=new Proxy({arc(x,y,r){assert.ok(Number.isFinite(r)&&r>=0,`unsafe canvas radius ${r}`);arcs++;},createRadialGradient:gradient,createLinearGradient:gradient},{get:(target,key)=>key in target?target[key]:()=>{}});
 try{Object.assign(globalThis,{innerWidth:960,innerHeight:540,devicePixelRatio:1});const canvas={getContext:()=>context},renderer=createRenderer(canvas,null),s=createOperation(17);s.operation.region=2;s.stage='boss';s.boss.active=true;s.hazards=[{x:800,y:500,r:58,timer:.95,duration:.95},{x:500,y:600,r:48,timer:1.2}];for(const timer of [.95,.94,.5,0]){s.hazards[0].timer=timer;renderer.draw(s);renderer.draw(s,true);}assert.ok(arcs>0);}finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});

test('the cleared boss opens a physical gate and recoverable XP without pausing',()=>{
 const s=quietOperation(),profile=beginProfile(emptyProfile(),s);downBoss(s);
 const gate=exitGate(s),drop=s.gems.reduce((n,g)=>n+g.value,0);
 assert.equal(s.phase,'playing');assert.equal(s.choice,null);assert.equal(s.stage,'holdout');
 assert.ok(Math.hypot(gate.x-s.boss.x,gate.y-s.boss.y)<130);assert.equal(drop,32);
 assert.equal(action(s,'interact'),false);assert.equal(choose(s,'advance'),false);
 const loaded=parseProfile(JSON.stringify(checkpointProfile(profile,s))).active.run;
 assert.deepEqual(exitGate(loaded),gate);assert.equal(loaded.operation.cleared,1);
 assert.equal(loaded.tuning,s.tuning);assert.deepEqual(loaded.gems,s.gems);assert.deepEqual(loaded.events,[]);
 loaded.player.x=s.gems[0].x;loaded.player.y=s.gems[0].y;step(loaded,dt);
 assert.ok(loaded.gems.reduce((n,g)=>n+g.value,0)<drop);
 while(loaded.phase==='choice')assert.ok(skip(loaded));
 loaded.player.x=gate.x;loaded.player.y=gate.y;assert.ok(action(loaded,'interact'));assert.ok(choose(loaded,'advance'));
 assert.equal(exitGate(loaded),null);assert.equal(loaded.holdTime,0);assert.equal(loaded.gems.length,0);
});
test('XP picked up together displays its exact total and plays a single cue per streak',()=>{
 const s=quietOperation(),{x,y}=s.player;
 s.gems=[{x,y,age:0,value:2},{x:x+1,y,age:0,value:3,salvage:true}];step(s,dt);
 assert.equal(s.xp,5);assert.equal(s.gems.length,0);
 assert.deepEqual(takeEvents(s),['xp-pickup']);
 s.gems.push({x,y,age:0,value:1});step(s,dt);
 assert.equal(s.xp,6);assert.equal(s.effects.find(f=>f.type==='xp-pickup').value,6);
 assert.equal(s.effects.find(f=>f.type==='xp-pickup').salvage,true);assert.deepEqual(takeEvents(s),[]);
 tick(s,.7);assert.equal(s.effects.some(f=>f.type==='xp-pickup'),false);
});
test('staying at the gate keeps an active wager while departing counts its withdrawal once',()=>{
 const s=quietOperation();downBoss(s);Object.assign(s.player,exitGate(s));
 s.raidUsed=true;s.raid={state:'active'};
 assert.ok(action(s,'interact'));assert.ok(choose(s,'stay'));
 assert.equal(s.raid.state,'active');assert.equal(s.stats.raidFailed,0);
 assert.ok(action(s,'interact'));assert.ok(choose(s,'advance'));
 assert.equal(s.raid,null);assert.equal(s.stats.raidFailed,1);
});
test('remaining on the field escalates waves, armor and mortars on the same clock after stay or resume',()=>{
 const s=quietOperation();downBoss(s);s.player.invuln=200;
 tick(s,HOLDOUT.grace-.1);assert.equal(s.enemies.length,0);
 tick(s,.2);const first=s.enemies.filter(e=>e.cohort==='holdout');
 assert.ok(first.length>=10);assert.equal(holdoutTier(s.holdTime),1);assert.ok(first.every(e=>e.type!=='mortar'));
 const lightHp=first.find(e=>e.type==='rifle').maxHp;
 s.player.x=exitGate(s).x;s.player.y=exitGate(s).y;assert.ok(action(s,'interact'));
 const time=s.holdTime;tick(s,3);assert.equal(s.holdTime,time);assert.ok(choose(s,'stay'));
 assert.equal(s.holdTime,time);const r=restore(snapshot(s));assert.deepEqual(r.operation.gate,s.operation.gate);
 r.enemies=[];r.holdTime=HOLDOUT.grace+HOLDOUT.tierSeconds*2;r.spawnClock=0;step(r,dt);
 assert.equal(holdoutTier(r.holdTime),3);assert.ok(r.enemies.length>first.length);
 assert.ok(r.enemies.some(e=>e.type==='officer'));assert.ok(r.enemies.some(e=>e.type==='mortar'));
 assert.ok(r.enemies.find(e=>e.type==='rifle').maxHp>lightHp);assert.deepEqual(exitGate(r),exitGate(s));
});
test('the roaming holdout warning agrees with the first wave and the next escalation',()=>{
 const s=quietOperation();s.operation.roaming=true;
 downBoss(s);s.player.invuln=200;
 assert.match(s.effects.find(f=>f.type==='gate-open').text,/2초 후 증원/);
 assert.deepEqual(holdoutTiming(s),{tier:0,wait:2});
 tick(s,1.8);assert.equal(s.enemies.length,0);
 assert.deepEqual(holdoutTiming(s),{tier:0,wait:1});
 tick(s,.3);assert.ok(s.enemies.some(e=>e.cohort==='holdout'));
 assert.deepEqual(holdoutTiming(s),{tier:1,wait:14});
 s.holdTime=16;
 assert.deepEqual(holdoutTiming(s),{tier:2,wait:10});
});
test('last-version boss clear checkpoints resume at the physical gate without removing earned supplies',()=>{
 const s=quietOperation();clearRegion(s);s.balanceRevision='b06-swarms';delete s.operation.gate;
 pause(s);const previous=emptyProfile();previous.recordScope=s.balanceRevision;previous.records.score=456;
 const p=parseProfile(JSON.stringify(beginProfile(previous,s)));const loaded=p.active.run;
 assert.equal(loaded.phase,'paused');assert.equal(loaded.resumePhase,'playing');assert.equal(loaded.choice,null);
 assert.ok(loaded.operation.gate);assert.equal(loaded.tuning,2);assert.equal(p.recordArchive[0].records.score,456);
 resume(loaded);assert.ok(action(loaded,'interact'));assert.ok(choose(loaded,'advance'));
});
test('opening XP levels can pick a working module ahead of a gun rank',()=>{
 const candidates=new Set();
 for(const seed of [17,71,109,214,300]){
  const s=quietOperation();s.rng.supply=seed;s.gems=[{x:s.player.x,y:s.player.y,age:0,value:8}];step(s,dt);
  assert.equal(s.choice.type,'level');assert.ok(s.choices.some(c=>c.id==='rank:h'));
  const module=s.choices.find(c=>c.kind==='module');assert.ok(module);candidates.add(module.id);
  assert.ok(choose(s,module.id));assert.equal(s.weapons[0].level,1);assert.deepEqual(s.modules,[{id:module.module,rank:1}]);
 }
 assert.ok(candidates.size>=2);
});
test('a level draft can finish an assembled recipe without taking away the ordinary rank or sustain',()=>{
 for(const seed of [17,18,19,21]){
  const s=quietOperation();s.rng.supply=seed;s.level=8;s.player.branchChosen=true;s.pendingLevels=1;
  Object.assign(s.weapons[0],{level:2});
  s.weapons.push({...makeWeapon('r'),uid:'r',level:2},{...makeWeapon('f'),uid:'f',level:5,branch:'trail'});
  s.modules=[{id:'catalyst',rank:2},{id:'magnet',rank:1}];
  s.offeredWeapons=[['f'],['f']];
  assert.ok(action(s,'upgrade'));
  assert.equal(s.choices[0].kind,'rank');
  assert.notEqual(s.choices[0].weapon,'f');
  assert.ok(s.choices.some(c=>c.id==='rank:f'));
  assert.equal(s.choices[2].kind,'utility');
  const resumed=restore(snapshot(s));
  assert.deepEqual(resumed.choices,s.choices);
  assert.ok(choose(resumed,'rank:f'));
  assert.ok(assemblyOptions(resumed).some(c=>c.id==='evolve:f'));
  assert.ok(choose(s,s.choices[0].id));
  assert.ok(!assemblyOptions(s).some(c=>c.id==='evolve:f'));
 }
});
test('a new draft replaces incompatible and padding cards while keeping a saved draft intact',()=>{
 const s=quietOperation();s.level=7;s.player.branchChosen=true;s.pendingLevels=2;s.boosts.pickup=3;
 s.modules=[{id:'catalyst',rank:1},{id:'magnet',rank:3}];
 s.phase='choice';s.choice={type:'level',source:'LEVEL 7'};
 const saved={id:'module:catalyst',kind:'module',module:'catalyst',rank:1};
 s.choices=[saved,{id:'utility:health',kind:'utility',key:'health'}];
 const resumed=restore(snapshot(s));
 assert.deepEqual(resumed.choices,s.choices);
 assert.equal(choiceDetails(resumed,saved).impact,'호환 무장 필요');
 assert.equal(choiceDetails(resumed,saved).cost,'');
 assert.equal(choose(resumed,saved.id),false);
 assert.ok(choose(resumed,'utility:health'));
 assert.ok(resumed.choices.some(c=>c.id==='rank:h'));
 assert.ok(resumed.choices.some(c=>c.id==='module:ricochet'||c.id==='module:coil'));
 assert.ok(!resumed.choices.some(c=>c.id===saved.id));
 assert.equal(resumed.choices.filter(c=>c.kind==='utility').length,1);
});
test('a closing draft offers the installed module that completes a recipe with every slot full',()=>{
 const s=quietOperation();s.level=8;s.player.branchChosen=true;s.pendingLevels=1;
 s.weapons.push({...makeWeapon('f'),uid:'f',level:6,branch:'focused'});
 s.modules=['catalyst','magnet','ricochet','coil'].map(id=>({id,rank:1}));
 assert.ok(action(s,'upgrade'));
 assert.ok(s.choices.some(c=>c.id==='module:catalyst'));
 assert.ok(choose(s,'module:catalyst'));
 assert.equal(s.modules.length,4);
 assert.equal(s.modules[0].rank,2);
 assert.ok(assemblyOptions(s).some(c=>c.id==='evolve:f'));
});
test('a cleared pursuit unlocks one free maneuver with distinct stationary and moving effects',()=>{
 const s=quietOperation();downBoss(s);s.tuning=0;
 assert.equal(assemblyOptions(s).length,0);assert.ok(action(s,'challenge'));
 s.enemies.filter(e=>e.cohort==='challenge').forEach(e=>e.dead=true);s.operation.holdoutKills=HOLDOUT.rareKills;step(s,dt);
 assert.equal(s.stats.challengeWins,1);assert.ok(choose(s,'support:breach'));assert.ok(action(s,'gear'));
 const assault=restore(snapshot(s));assert.ok(choose(s,'maneuver:brace'));assert.ok(choose(assault,'maneuver:assault'));
 assert.equal(s.tuning,0);assert.equal(assemblyOptions(s).length,0);assert.equal(activeManeuver(s.player),null);
 s.enemies=[enemy('range',1100,800)];tick(s,.5);assert.equal(activeManeuver(s.player),'brace');
 s.weapons[0].cd=0;step(s,dt);assert.equal(s.shots[0].damage,weaponStats(s.weapons[0]).damage*1.25);
 step(s,dt,{x:1,y:0});assert.equal(activeManeuver(s.player),null);
 assault.enemies=[enemy('range',1100,800)];assert.ok(action(assault,'dash'));assault.weapons[0].cd=0;step(assault,dt,{x:1,y:0});
 assert.equal(activeManeuver(assault.player),'assault');assert.equal(assault.weapons[0].cd,weaponStats(assault.weapons[0]).interval*.78);
 step(assault,dt);assert.equal(activeManeuver(assault.player),null);
});

test('coast orders are optional, debit once on committed launch, and keep a fresh loadout',async()=>{
 const base=emptyProfile(),fee=SORTIE_ORDERS.wire.fee;
 assert.equal(canLaunchOrder({...base,credits:900},'wire'),false);
 const p={...base,records:{...base.records,wins:1},credits:900, research:['medic'],trials:['medic'],milestones:{medic:true}};
 assert.throws(()=>freshSortie(p,19,'bogus'));
 assert.throws(()=>freshSortie({...p,credits:fee-1},19,'wire'));
 const {run,next}=freshSortie(p,19,'wire');
 assert.equal(run.level,1);assert.deepEqual(run.weapons.map(w=>[w.id,w.level]),[['h',1]]);
 assert.deepEqual(run.trials,['medic']);assert.equal(next.credits,900-fee);assert.equal(p.credits,900);
 assert.equal(orderTarget(run).kind,'relay');assert.equal(restore(snapshot(run)).operation.order,'wire');
 assert.equal(freshSortie(p,19).run.sites.find(n=>n.id==='arsenal').kind,'armory');
 assert.equal(canLaunchOrder(next,'convoy'),false);
 const mem=memory();mem.setItem(STORAGE_KEY,JSON.stringify(p));const store=createStore(mem);
 mem.setFail(true);await assert.rejects(store.commit(next));assert.equal(store.get().credits,900);
 mem.setFail(false);await store.commit(next);assert.equal(store.get().credits,900-fee);
 const saved=checkpointProfile(store.get(),run);await store.commit(saved);assert.equal(store.get().credits,900-fee);
});

test('a demolition rail return with a decoy earns wire before the first harbor win',()=>{
 for(const [turret,decoys,reason,earned] of [
  ['broken',1,'rail-return',true],['broken',0,'rail-return',false],
  ['secured',1,'rail-return',false],['broken',1,'retreat',false]
 ]){
  const {run,next}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true);
  Object.assign(run.operation,{region:1,cleared:2});
  Object.assign(run.operation.coastSalvage,{turret,extracted:reason==='rail-return'});
  run.stats.railDecoys=decoys;
  finish(run,false,reason);
  const settled=settleProfile(next,run);
  assert.equal(settled.records.wins,0);
  assert.equal(settled.milestones.wireOrder===true,earned);
  const legacy=structuredClone(settled);
  delete legacy.milestones.wireOrder;
  const restored=parseProfile(JSON.stringify(legacy));
  assert.equal(restored.milestones.wireOrder===true,earned);
  assert.equal(canLaunchOrder({...restored,credits:70},'convoy'),false);
  if(!earned){assert.equal(canLaunchOrder({...restored,credits:70},'wire'),false);continue;}
  assert.equal(canLaunchOrder({...restored,credits:69},'wire'),false);
  const {run:sortie,next:paid}=freshSortie({...restored,credits:70},28,'wire','fio',null,null,null,'standard',true);
  assert.equal(paid.credits,0);
  assert.equal(sortie.level,1);
  assert.equal(orderTarget(sortie).name,'해안 통신소');
  assert.equal(parseProfile(JSON.stringify({...restored,recent:[]})).milestones.wireOrder,true);
 }
});

test('wire order requires recovering the completed relay and pays only after the final gate',()=>{
 const base=emptyProfile(),p={...base,records:{...base.records,wins:1,score:999},credits:900,milestones:{medic:true}};
 const {run:s,next}=freshSortie(p,19,'wire'),relay=orderTarget(s);
 s.blocks=[];s.enemies=[];s.spawnClock=999;s.player.invuln=999;
 s.weapons[0].cd=999;
 for(const n of s.sites)if(n!==relay)n.state='done';
 Object.assign(s.player,{x:relay.x+100,y:relay.y});tick(s,1.35);
 const mortar=s.enemies.find(e=>e.siteId===relay.id&&e.type==='mortar');
 assert.ok(mortar?.hp>0);assert.equal(relay.progress,0);
 assert.ok(s.hazards.some(h=>h.coastMortar===relay.id));
 s.shots=[bullet(s,mortar,10000)];tick(s,5.1);
 assert.equal(relay.state,'ready');assert.equal(s.operation.orderDone,false);
 Object.assign(s.player,relay);step(s,dt);
 assert.equal(s.operation.orderDone,true);assert.equal(orderTarget(s),null);
 const abandoned=restore(snapshot(s));finish(abandoned,false);
 const partial=settleProfile(next,abandoned);
 assert.equal(partial.recent[0].orderBonus,0);assert.equal(partial.orderRecords,undefined);
 assert.equal(partial.records.score,999);
 assert.ok(skip(s));
 for(let i=0;i<3;i++){clearRegion(s);if(i<2)assert.ok(choose(s,'advance'));}
 assert.ok(choose(s,'extract'));assert.equal(orderBonus(s.result),SORTIE_ORDERS.wire.bonus);
 const complete=settleProfile(next,s),r=complete.recent[0];
 assert.equal(complete.credits,next.credits+r.credits);assert.equal(complete.records.score,999);
 assert.equal(complete.orderRecords.wire.wins,1);assert.equal(complete.orderRecords.wire.score,r.score);
 assert.equal(complete.orderRecords.wire.scope,orderRecordScope(complete.recordScope,SORTIE_ORDERS.wire.recordRevision));
 assert.notEqual(complete.orderRecords.wire.scope,complete.recordScope);
 assert.equal(r.orderFee,70);assert.equal(r.orderBonus,180);assert.ok(r.newTime);
 assert.deepEqual(settleProfile(complete,s),complete);
 assert.equal(parseProfile(JSON.stringify(complete)).orderRecords.wire.time,r.seconds);
});

test('recovered coast codes allow one rail decoy without the relay and preserve the shorter warning',()=>{
 const start=(done,legacy=false)=>{
  const s=createOperation(19,[],null,'wire');
  const relay=orderTarget(s);
  if(legacy)delete s.operation.orderRevision;
  if(done){relay.state='done';s.operation.orderDone=true;}
  clearRegion(s);assert.ok(choose(s,'advance'));
  Object.assign(s.player,{x:800,y:350});assert.ok(action(s,'interact'));
  return s;
 };
 const missed=start(false);
 assert.equal(interaction(missed),null);
 assert.deepEqual(railBarragePreview(missed),[]);
 const legacy=restore(snapshot(start(true,true)));
 assert.equal(interaction(legacy),null);
 assert.deepEqual(railBarragePreview(legacy),[]);
 const s=start(true);
 assert.ok(railBarragePreview(s).some(h=>h.tracked));
 assert.equal(interaction(s)?.label,'암호로 조준 유인');
 assert.ok(action(s,'interact'));assert.equal(action(s,'interact'),false);
 const loaded=restore(snapshot(s));
 assert.equal(loaded.stats.wireDecoy,1);
 assert.equal(loaded.sites.find(site=>site.id==='rail-relay').state,'waiting');
 loaded.player.x=620;loaded.boss.timer=0;step(loaded,dt);
 const tracked=loaded.hazards.find(h=>h.tracked);
 assert.equal(tracked.x,800);
 assert.equal(tracked.duration,RAIL_BARRAGE.warning+1);
});

test('the coastal cipher provides one loadout-specific supply on rail arrival and leaves relay control optional',()=>{
 for(const build of ['fusion','coil','flame']){
  for(const order of ['current','with-recovery','no-cipher','previous']){
   const s=createOperation(28,[],null,'wire','fio','standard');
   if(order==='previous')s.operation.orderRevision='rail-lure';
   if(order!=='no-cipher'){
    orderTarget(s).state='done';
    s.operation.orderDone=true;
   }
   const flame=build==='flame';
   s.firstNew=flame?'f':'r';
   const rifle=s.weapons[0];
   Object.assign(rifle,build==='coil'?{level:4,branch:'ricochet'}:{level:3});
   s.weapons.push({...makeWeapon(s.firstNew),uid:'opening-weapon',level:flame?5:4,branch:flame?'trail':'homing'});
   s.modules=flame?[{id:'catalyst',rank:2}]:[{id:'coil',rank:build==='coil'?1:2}];
   s.stage='holdout';
   Object.assign(s.boss,{dead:true,hp:0});
   Object.assign(s.operation,{cleared:1});
   Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken'});
   if(order==='with-recovery')Object.assign(s.operation,{coastStrike:s.firstNew,coastStrikeUsed:true});
   Object.assign(s.player,exitGate(s));
   assert.ok(action(s,'interact'));
   assert.ok(choose(s,'advance:breach'));
   let draft=restore(snapshot(s));
   if(order==='with-recovery'){
    assert.equal(draft.choice.coastRecovery,true);
    assert.ok(skip(draft));
    draft=restore(snapshot(draft));
   }
   if(order==='no-cipher'||order==='previous'){
    assert.notEqual(draft.choice?.wireSupply,true);
    continue;
   }
   assert.equal(draft.choice.wireSupply,true);
   assert.equal(draft.operation.regionTime,0);
   assert.equal(draft.sites.find(site=>site.id==='rail-relay').state,'waiting');
   const upgrade=build==='coil'?'module:coil':flame?'rank:f':'rank:h';
   assert.equal(draft.choices[0].id,upgrade);
   assert.equal(reroll(draft),false);
   assert.deepEqual(banishOptions(draft),[]);
   const corrupted=snapshot(draft);
   corrupted.choices[0].weapon='r';
   assert.throws(()=>restore(corrupted));
   assert.ok(choose(draft,upgrade,build==='fusion'?{branch:'ricochet'}:{}));
   assert.notEqual(draft.choice?.wireSupply,true);
   assert.ok(assemblyOptions(draft).some(c=>c.id===(flame?'evolve:f':'fusion:h:r')));
  }
 }
});

test('an older wire checkpoint preserves its active coastal hack and original record scope',()=>{
 const base=emptyProfile(),p={...base,records:{...base.records,wins:1},credits:900};
 const {run:s,next}=freshSortie(p,19,'wire');
 delete s.operation.orderRevision;
 const relay=orderTarget(s);
 Object.assign(relay,{state:'active',progress:3});
 s.blocks=[];s.enemies=[];s.spawnClock=999;
 for(const n of s.sites)if(n!==relay)n.state='done';
 Object.assign(s.player,{x:relay.x+100,y:relay.y});
 const loaded=restore(snapshot(s));
 tick(loaded,2.1);
 const ready=orderTarget(loaded);
 assert.equal(ready.state,'ready');
 assert.ok(!loaded.enemies.some(e=>e.siteId===ready.id&&e.type==='mortar'));
 Object.assign(loaded.player,ready);step(loaded,dt);assert.ok(skip(loaded));
 for(let i=0;i<3;i++){clearRegion(loaded);if(i<2)assert.ok(choose(loaded,'advance'));}
 assert.ok(choose(loaded,'extract'));
 assert.equal(settleProfile(next,loaded).orderRecords.wire.scope,base.recordScope);
});

test('only the designated light coast convoy secures the convoy order',()=>{
 for(const contract of ['light','armored']){
  const s=createOperation(22,[],null,'convoy'),site=orderTarget(s);
  s.enemies=[];s.blocks=[];s.spawnClock=999;
  for(const n of s.sites)n.state=n===site?'ready':'done';
  Object.assign(s.player,site);step(s,dt);
  assert.equal(s.choice.type,'armory');assert.ok(action(s,`raid:${contract}`));
  const loaded=restore(snapshot(s));loaded.shots=[bullet(loaded,loaded.raid.target,10000)];step(loaded,dt);
  assert.equal(loaded.raid.state,'success');
  assert.equal(loaded.operation.orderDone,contract==='light');
  assert.equal(restore(snapshot(loaded)).operation.orderDone,contract==='light');
 }
});

test('missing the coast objective still permits standard extraction without an order bonus',()=>{
 const base=emptyProfile(),p={...base,records:{...base.records,wins:1},credits:900,milestones:{medic:true}};
 const {run:s,next}=freshSortie(p,17,'convoy');
 for(let i=0;i<3;i++){clearRegion(s);if(i<2)assert.ok(choose(s,'advance'));}
 assert.ok(choose(s,'extract'));assert.equal(s.result.won,true);
 const settled=settleProfile(next,s);
 assert.equal(settled.recent[0].orderBonus,0);assert.equal(settled.orderRecords,undefined);
 assert.equal(settled.records.wins,2);assert.equal(settled.records.time,null);
});

test('Marco earns a single bounded charge from nearby direct hits and keeps that charge through saving',()=>{
 const s=quietOperation('marco'),p=s.player;
 assert.equal(p.charge,RULES.marco.initialCharge);assert.equal(p.doctrine,'focus');
 tick(s,.5);assert.equal(p.charge,40);
 const close=enemy('close',900,800,'rifle',1000),second=enemy('second',920,810,'rifle',1000),far=enemy('far',1200,800,'rifle',1000);
 s.enemies=[close,second,far];s.shots=[bullet(s,close,1),bullet(s,second,1)];step(s,dt);
 assert.equal(p.charge,45);
 const saved=restore(snapshot(s));saved.shots=[bullet(saved,close,1)];step(saved,dt);
 assert.equal(saved.player.charge,45);
 tick(s,.35);s.shots=[bullet(s,far,1)];step(s,dt);assert.equal(p.charge,45);
 s.blocks=[{x:850,y:780,w:15,h:45,hp:-1}];s.shots=[bullet(s,close,1)];step(s,dt);assert.equal(p.charge,45);
 s.blocks=[];s.shots=[{...bullet(s,close,1),source:'payload'}];step(s,dt);assert.equal(p.charge,45);
 s.shots=[bullet(s,close,1)];step(s,dt);assert.equal(p.charge,50);
});

test('Marco shoots along movement, clips the first cover and pays charge even on a missed shot',()=>{
 const s=quietOperation('marco'),p=s.player;
 const front=enemy('front',925,800),side=enemy('side',925,860),behind=enemy('behind',1060,800),rear=enemy('rear',700,800);
 s.enemies=[front,side,behind,rear];
 s.blocks=[{id:'cover',x:985,y:770,w:40,h:60,hp:-1}];
 step(s,dt,{x:1,y:0});p.aim=Math.PI;p.charge=60;
 const before=snapshot(s),preview=focusPlan(s);
 assert.equal(preview.lane.blocked,true);
 assert.equal(preview.lane.length,985-p.x);
 assert.deepEqual(preview.impacts.map(hit=>hit.enemy.id),['front']);
 assert.deepEqual(snapshot(s),before);
 assert.ok(action(s,'skill'));assert.equal(p.charge,0);assert.equal(p.overdrive,0);
 assert.equal(front.hp,0);assert.equal(side.hp,100);assert.equal(behind.hp,100);assert.equal(rear.hp,100);
 const shot=s.effects.find(f=>f.type==='focus-shot');assert.equal(shot.angle,0);assert.ok(Math.abs(shot.x+shot.length-985)<1e-9);
 assert.equal(s.stats.focusHits,1);assert.equal(s.stats.focusKills,1);assert.equal(s.stats.focusGained,undefined);
 assert.equal(action(s,'skill'),false);
 p.charge=60;p.skillCd=0;p.moveAim=Math.PI/2;assert.ok(action(s,'skill'));assert.equal(p.charge,0);assert.equal(s.stats.focusHits,1);
});

test('Marco uses current input before the first movement tick and can save a charge interrupt',()=>{
 const s=quietOperation('marco');
 Object.assign(s.player,{x:600,y:800,charge:60});
 Object.assign(s.boss,{x:800,y:800,hp:1,active:true,mode:'windup',body:0});
 s.stage='boss';
 s.boss.chargePath=planCoastCharge(s);
 assert.equal(s.player.moveAim,-Math.PI/2);
 assert.ok(action(s,'skill',{x:1,y:0}));
 assert.equal(s.player.moveAim,0);
 assert.equal(s.boss.dead,true);
 assert.equal(s.boss.chargePath,undefined);
 const loaded=restore(snapshot(s));
 step(loaded,dt);
 assert.equal(loaded.stage,'holdout');
 assert.ok(exitGate(loaded));
});
test('focused aim hits one exposed boss plate and sweep covers a wider infantry line',()=>{
 const railShot=(x,mode,doctrine='focus')=>{
  const s=quietOperation('marco');s.operation.region=1;s.stage='boss';
  Object.assign(s.boss,regionBoss(1,19),{active:true,mode,x:800,y:620});
  Object.assign(s.player,{x,y:800,charge:60,doctrine});
  const before=s.boss.hp,gun=s.boss.parts[0],gunHp=gun.hp;
  const saved=snapshot(s),preview=focusPlan(s,{x:0,y:-1});
  assert.equal(preview.impacts.length,1);
  assert.equal(preview.impacts[0].enemy,x===800?s.boss:gun);
  assert.deepEqual(snapshot(s),saved);
  assert.ok(action(s,'skill',{x:0,y:-1}));
  return [before-s.boss.hp,gunHp-gun.hp,s.stats.focusWeakHits];
 };
 assert.deepEqual(railShot(800,'recover'),[55,0,0]);
 assert.deepEqual(railShot(740,'aim'),[0,110,0]);
 assert.deepEqual(railShot(740,'recover'),[0,297,1]);
 const sweep=railShot(740,'recover','sweep');
 assert.ok(Math.abs(sweep[1]-150.8)<1e-6);assert.equal(sweep[2],1);
 const wider=quietOperation('marco'),e=enemy('side',852,680);
 wider.enemies=[e];wider.player.doctrine='sweep';wider.player.charge=60;
 assert.ok(action(wider,'skill'));assert.equal(e.hp,0);
});

test('Marco studies one real reload weak point per later front and keeps the limit after saving',()=>{
 const s=createOperation(27,[],null,null,'marco','standard');
 Object.assign(s.operation,{region:1,cleared:1});
 Object.assign(s.operation.coastSalvage,{plan:'break',turret:'broken',progress:3});
 Object.assign(s,regionLayout(mapSeed(s.seed,1),1,null,true),{stage:'boss',enemies:[],boss:regionBoss(1,s.seed)});
 Object.assign(s.boss,{active:true,mode:'aim',cycle:1});
 const aim={x:0,y:-1};
 Object.assign(s.player,{x:740,y:345,charge:60});
 assert.equal(focusPlan(s,aim).impacts[0]?.study,undefined);
 assert.ok(action(s,'skill',aim));assert.equal(s.player.charge,0);
 assert.equal(s.stats.focusStudy,undefined);
 Object.assign(s.player,{charge:60,skillCd:0});
 s.boss.mode='recover';
 assert.ok(focusPlan(s,aim).impacts.some(hit=>hit.study));
 assert.ok(action(s,'skill',aim));
 assert.equal(s.player.charge,RULES.marco.studyRefund);
 assert.equal(s.operation.coastSalvage.progress,4);
 assert.deepEqual(s.stats.focusStudy,[1]);
 const loaded=restore(snapshot(s));
 Object.assign(loaded.player,{x:860,charge:60,skillCd:0});
 assert.equal(focusPlan(loaded,aim).impacts[0]?.study,undefined);
 assert.ok(action(loaded,'skill',aim));assert.equal(loaded.player.charge,0);
 assert.equal(loaded.operation.coastSalvage.progress,4);
 assert.deepEqual(loaded.stats.focusStudy,[1]);
 clearRegion(loaded);
 assert.ok(choose(loaded,'advance'));
 Object.assign(loaded.boss,{active:true,mode:'recover',cycle:1});
 loaded.stage='boss';
 Object.assign(loaded.player,{x:loaded.boss.x+loaded.boss.parts[1].ox,y:355,charge:60,skillCd:0});
 assert.ok(action(loaded,'skill',aim));
 assert.deepEqual(loaded.stats.focusStudy,[1,2]);
 assert.equal(loaded.operation.coastSalvage.progress,5);
});

test('Marco wins keep a separate standard and order record and preserve Fio marks',()=>{
 const base=emptyProfile();base.records.score=1111;base.records.time=88;base.records.wins=1;base.credits=500;base.milestones.medic=true;
 function played(p,order){
  const {run:s,next}=freshSortie(p,17,order,'marco');
  if(order){s.sites.find(site=>site.id==='arsenal').state='done';s.operation.orderDone=true;}
  for(let i=0;i<3;i++){clearRegion(s);if(i<2)assert.ok(choose(s,'advance'));}
  assert.ok(choose(s,'extract'));
  return settleProfile(next,s);
 }
 const standard=played(base,null),ordered=played(standard,'convoy');
 assert.equal(ordered.records.score,1111);assert.equal(ordered.records.time,88);assert.equal(ordered.records.wins,3);
 assert.equal(ordered.marcoRecords.wins,1);assert.equal(ordered.marcoRecords.orders.convoy.wins,1);assert.equal(ordered.orderRecords,undefined);
 assert.equal(ordered.recent[0].operator,'marco');assert.equal(parseProfile(JSON.stringify(ordered)).lastOperator,'marco');
 assert.equal(freshSortie(ordered,17).run.operator,undefined);
});

test('field starters preserve the chosen gun, recipe options and tracked target through restore',async()=>{
 const {trackedObjective}=await import('../src/reboot/campaign.js');
 for(const gun of ['h','r','f']){
  const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true,gun);
  assert.equal(s.weapons[0].id,gun);
  const rescue=s.sites.find(site=>site.opening);
  assert.equal(trackedObjective(s).id,rescue.id);
  const saved=restore(snapshot(s));
  assert.equal(saved.weapons[0].id,gun);
  assert.ok(action(saved,'track'));
  assert.notEqual(trackedObjective(saved).id,rescue.id);
  assert.equal(trackedObjective(restore(snapshot(saved))).id,trackedObjective(saved).id);
  saved.level=2;saved.pendingLevels=1;
  assert.ok(action(saved,'upgrade'));
  assert.ok(saved.choices.some(c=>c.kind==='gun'&&c.weapon!==gun));
  assert.ok(saved.choices.some(c=>c.kind==='rank'&&c.weapon===gun));
 }
});

test('after the first roaming XP choice banked upgrades never force another combat pause',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
 s.level=3;s.pendingLevels=2;
 assert.ok(action(s,'upgrade'));assert.ok(choose(s,s.choices.find(c=>c.kind==='gun').id));
 const readyAt=s.levelReadyAt;
 assert.ok(readyAt>=s.t+12);
 tick(s,8);
 assert.equal(s.phase,'playing');
 assert.equal(s.pendingLevels,1);
 assert.ok(action(s,'upgrade'));
});

test('each roaming starter teaches one XP choice, then keeps banked levels through the boss arrival',()=>{
 for(const gun of ['h','r','f']){
  const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true,gun);
  s.enemies=[];s.blocks=[];s.spawnClock=999;s.weapons[0].cd=999;s.player.invuln=999;
  s.sites.forEach(site=>{site.state='done';if(site.id==='supply-b')site.convoyStoppedAt=0;});
  s.level=2;s.pendingLevels=1;
  step(s,dt);
  assert.equal(s.choice.type,'level',gun);
  assert.ok(action(s,'defer-upgrade'),gun);
  s.level=8;s.pendingLevels=6;s.t=61;s.operation.regionTime=61;
  tick(s,20);
  assert.equal(s.stage,'boss',gun);
  assert.equal(s.phase,'playing',gun);
  assert.equal(s.pendingLevels,6,gun);
  const loaded=restore(snapshot(s));
  tick(loaded,4);
  assert.equal(loaded.phase,'playing',gun);
  assert.equal(loaded.pendingLevels,6,gun);
  assert.ok(action(loaded,'upgrade'),gun);
  assert.equal(loaded.choice.type,'level',gun);
  assert.equal(loaded.pendingLevels,5,gun);
 }
});

test('skipping the teaching choice does not bring back automatic roaming upgrades',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
 s.level=2;s.pendingLevels=1;step(s,dt);
 assert.ok(skip(s));
 s.level=4;s.pendingLevels=2;
 tick(s,16);
 assert.equal(s.phase,'playing');assert.equal(s.pendingLevels,2);
 assert.ok(action(s,'upgrade'));
 assert.ok(skip(s));
 assert.equal(s.phase,'playing');assert.equal(s.pendingLevels,1);
});

test('a v0.181 active roaming save resumes with banked XP and player-timed upgrades',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
 Object.assign(s,{balanceRevision:'b89-reviewed-sorties',level:5,pendingLevels:3});
 const p=beginProfile({...emptyProfile(),recordScope:s.balanceRevision,credits:120},s);
 const profile=parseProfile(JSON.stringify(p)),loaded=profile.active.run;
 assert.equal(loaded.runId,s.runId);
 assert.equal(profile.credits,120);
 assert.equal(profile.migrationNotice,null);
 assert.equal(loaded.pendingLevels,3);
 tick(loaded,15);
 assert.equal(loaded.phase,'playing');assert.equal(loaded.pendingLevels,3);
 assert.ok(action(loaded,'upgrade'));assert.equal(loaded.pendingLevels,2);
});

test('banking XP does not silently choose an operator stance before its sixth upgrade',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.level=12;s.pendingLevels=10;
 assert.ok(action(s,'upgrade'));
 assert.equal(s.level-s.pendingLevels,3);
 assert.ok(choose(s,'rank:h',{branch:'ricochet'}));
 assert.equal(s.player.branchChosen,undefined);
 s.pendingLevels=7;
 assert.ok(action(s,'upgrade'));
 assert.equal(s.level-s.pendingLevels,6);
 const card=s.choices.find(c=>c.kind==='module')||s.choices[0];
 assert.ok(card);
 const before=snapshot(s);
 assert.equal(choose(s,card.id),false);
 assert.deepEqual(snapshot(s),before);
 assert.ok(choose(s,card.id,{doctrine:'quick'}));
 assert.equal(s.player.branchChosen,true);
 assert.equal(s.player.doctrine,'quick');
});

test('scores reward each front boss and restart the elite allowance per front',()=>{
 for(const front of [0,1,2]){
  const s=quietOperation();s.operation.region=front;
  const before=s.stats.score;
  downBoss(s);
  assert.equal(s.stats.score-before,RULES.score.bosses[front]);
 }
 const s=quietOperation();s.levelReadyAt=999;
 for(const front of [0,1,2]){
  s.operation.region=front;
  const before=s.stats.score;
  for(let i=0;i<9;i++){
   const e=enemy('elite-'+front+'-'+i,900,800,'officer',1);
   s.enemies=[e];s.shots=[bullet(s,e)];step(s,dt);
  }
  assert.equal(s.stats.score-before,RULES.score.eliteCapPerRegion*RULES.score.elite);
 }
});

test('a seventh holdout clear records the tier without increasing a capped score',async()=>{
 const {challengeScore}=await import('../src/reboot/campaign.js');
 const s=quietOperation();clearRegion(s);assert.ok(choose(s,'stay'));
 s.operation.challengeTier=6;s.operation.holdoutKills=20;
 assert.equal(challengeScore(6),3000);assert.equal(challengeScore(7),0);assert.equal(challengeScore(100),0);
 assert.ok(action(s,'challenge'));
 for(const e of s.enemies)if(s.challenge.targets.includes(e.id)){e.dead=true;e.hp=0;}
 const score=s.stats.score;
 step(s,dt);
 assert.equal(s.stats.score,score);
 assert.equal(s.stats.challenge,7);
 assert.equal(s.challenge.state,'complete');
});

test('failed sortie scores leave completed records intact and still record the holdout tier',()=>{
 const s=quietOperation(),base=emptyProfile();
 base.records.score=4000;
 const p=beginProfile(base,s);s.stats.score=90000;s.stats.challenge=7;
 finish(s,false,'retreat');
 const settled=settleProfile(p,s);
 assert.equal(settled.records.score,4000);
 assert.equal(settled.records.challenge,7);
 assert.equal(settled.recent[0].score,90000);
 assert.equal(settled.recent[0].newScore,false);
});

test('a research trial keeps the chosen starting weapon and fails replay matching when it changes',async()=>{
 const {run:s}=freshSortie({...emptyProfile(),research:['thermal'],trials:['thermal']},27,null,'fio',null,null,null,null,true,null,true,true,'f');
 assert.equal(s.weapons[0].id,'f');assert.equal(s.operation.startingGun,'f');
 assert.deepEqual(s.trials,['thermal']);
 const {referenceMatches}=await import('../src/reboot/replay.js');
 const ref={sequence:1,seed:27,operator:'fio',scope:RULES.balanceRevision,score:10,seconds:120,fronts:[40,40,40],loadout:'standard'};
 s.runId='2:27';
 assert.equal(referenceMatches(ref,s,2),false);
 assert.equal(referenceMatches({...ref,startingGun:'f'},s,2),true);
});

test('banked XP keeps the first earned field upgrades compact',async()=>{
 const {earlyFieldDraft}=await import('../src/reboot/coast-discovery.js');
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,null,true,null,true,true);
 s.level=9;s.pendingLevels=6;
 assert.ok(action(s,'upgrade'));
 assert.equal(earlyFieldDraft(s),true);
 s.pendingLevels=2;
 assert.equal(earlyFieldDraft(s),false);
});

test('coastal garrisons return to their own posts without healing or granting remote loot',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true,'f');
 s.blocks=[];s.enemies=[];s.spawnClock=999;s.director.officerClock=999;s.weapons[0].cd=999;s.player.invuln=999;
 const site=s.sites.find(n=>n.opening);Object.assign(s.player,{x:site.x,y:site.y+100});
 assert.equal(interaction(s)?.id,'site-engage');assert.ok(action(s,'interact'));step(s,dt);
 const guards=s.enemies.filter(e=>e.siteId===site.id);assert.equal(guards.length,4);assert.ok(guards.every(e=>e.guardHome));
 const survivor=guards[0];survivor.hp=7;survivor.x+=190;
 const saved=restore(snapshot(s));assert.deepEqual(saved.enemies.find(e=>e.id===survivor.id).guardHome,survivor.guardHome);
 Object.assign(s.player,{x:100,y:1050});const score=s.stats.score;
 for(let i=0;i<10/dt;i++)step(s,dt);
 assert.ok(guards.every(e=>distance(e,e.guardHome)<8),JSON.stringify(guards));
 assert.equal(survivor.hp,7);assert.equal(site.state,'active');assert.equal(s.stats.score,score);assert.equal(s.stats.sitesCleared,0);
 const bad=snapshot(s);bad.enemies.find(e=>e.guardHome).guardHome.x=Infinity;assert.throws(()=>restore(bad));
 const missing=snapshot(s);delete missing.enemies.find(e=>e.guardHome).guardHome;assert.throws(()=>restore(missing));
});

test('a starter gun cannot disable a garrison by standing just outside the old short leash',()=>{
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true,'h');
 s.blocks=[];s.enemies=[];s.spawnClock=999;s.director.officerClock=999;
 const site=s.sites.find(n=>n.opening);Object.assign(s.player,{x:site.x,y:site.y+100});action(s,'interact');step(s,dt);
 const guard=s.enemies.find(e=>e.siteId===site.id);Object.assign(s.player,{x:site.x-296,y:site.y});
 for(let i=0;i<.5/dt;i++)step(s,dt);
 assert.ok(distance(guard,guard.guardHome)>10||guard.dead,'guards must advance or die fighting, rather than turn off');
 // At the actual boundary, a stationary guard is out of reach of every starter.
 for(const gun of ['h','r','f']){
  const {run:q}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true,gun);
  q.blocks=[];q.enemies=[];q.spawnClock=999;q.director.officerClock=999;
  const post=q.sites.find(n=>n.opening);Object.assign(q.player,{x:post.x,y:post.y+100});action(q,'interact');step(q,dt);
  Object.assign(q.player,{x:post.x-601,y:post.y});
  const hp=q.enemies.filter(e=>e.siteId===post.id).reduce((n,e)=>n+e.hp,0);
  for(let i=0;i<8/dt;i++)step(q,dt);
  assert.equal(q.enemies.filter(e=>e.siteId===post.id).reduce((n,e)=>n+e.hp,0),hp);
  assert.equal(post.state,'active');
 }
});

test('garrison retreat leaves ambient hordes pursuing and keeps unfinished posts available after the boss',()=>{
 const {run:s}=freshSortie(emptyProfile(),71,null,'fio',null,null,null,'standard',true,null,true,true,'f');
 s.blocks=[];s.enemies=[];s.spawnClock=999;s.director.officerClock=999;s.weapons[0].cd=999;s.player.invuln=999;
 const site=s.sites.find(n=>n.opening);Object.assign(s.player,{x:site.x,y:site.y+100});action(s,'interact');step(s,dt);
 const guard=s.enemies.find(e=>e.siteId===site.id);
 const pursuer={...structuredClone(guard),id:'ambient-control',siteId:null,cohort:'ambient',x:800,y:900};delete pursuer.guardHome;
 s.enemies.push(pursuer);Object.assign(s.player,{x:100,y:1050});const before=distance(pursuer,s.player);
 for(let i=0;i<3/dt;i++)step(s,dt);
 assert.ok(distance(pursuer,s.player)<before-100);assert.equal(site.state,'active');
 Object.assign(s.player,{x:800,y:350});assert.equal(interaction(s)?.id,'boss');action(s,'interact');choose(s,'coast:break');
 assert.equal(s.stage,'boss');assert.ok(s.enemies.some(e=>e.id===guard.id));
 s.boss.hp=0;s.boss.dead=true;s.stats.bossKilled=true;step(s,dt);assert.equal(s.stage,'holdout');
 Object.assign(s.player,{x:site.x,y:site.y+35});s.weapons[0].cd=0;
 for(let i=0;i<12/dt&&s.phase==='playing';i++)step(s,dt);
 assert.equal(site.state,'done');assert.equal(s.phase,'choice');assert.equal(s.choice.type,'supply');
});

test('prior b91 field checkpoints keep their pursuit rules and structural upgrade validation',()=>{
 const {run:s}=freshSortie(emptyProfile(),109,null,'fio',null,null,null,'standard',true,null,true,true,'f');
 s.balanceRevision='b91-milestone-investments';s.blocks=[];s.enemies=[];s.spawnClock=999;s.weapons[0].cd=999;
 const site=s.sites.find(n=>n.opening);Object.assign(s.player,{x:site.x,y:site.y+100});action(s,'interact');step(s,dt);
 assert.ok(s.enemies.filter(e=>e.siteId===site.id).every(e=>!e.guardHome));assert.doesNotThrow(()=>restore(snapshot(s)));
 s.t=10;s.level=4;s.pendingLevels=3;s.operation.xpIntroSeen=true;Object.assign(s.player,{x:100,y:1050});assert.ok(action(s,'upgrade'));
 const rank=s.choices.find(c=>c.kind==='rank');assert.ok(rank);delete rank.growthCost;delete rank.growthLevel;
 assert.equal(choose(s,rank.id,{branch:'trail'}),false);
});

function convoyFixture(seed=27){
 const {run:s}=freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true,'f');
 s.blocks=[];s.enemies=[];s.weapons[0].cd=999;s.player.invuln=999;s.spawnClock=999;s.director.officerClock=999;return s;
}
function engageConvoy(s){
 const site=s.sites.find(n=>n.id==='supply-b');Object.assign(s.player,{x:site.x,y:site.y+140});
 assert.ok(['site-engage','coast-preempt'].includes(interaction(s)?.id));assert.ok(action(s,'interact'));step(s,dt);
 assert.equal(site.state,'active');return site;
}
test('coastal supply actually crosses the field and resumes the same motion after reload',()=>{
 const s=convoyFixture(),site=s.sites.find(n=>n.id==='supply-b'),x=site.x;
 tick(s,2);assert.ok(Math.abs(site.x-x-2*COAST_CONVOY.speed)<.01);
 takeEvents(s);const loaded=restore(snapshot(s));tick(s,2);tick(loaded,2);assert.deepEqual(snapshot(s),snapshot(loaded));
 const bad=snapshot(s);bad.sites.find(n=>n.id==='supply-b').x+=20;assert.throws(()=>restore(bad));
 const before=snapshot(s);pause(s);tick(s,4);assert.equal(s.operation.regionTime,before.operation.regionTime);resume(s);
});
test('engaging a moving supply does not park it; defeating its escorts does',()=>{
 const s=convoyFixture();tick(s,1);const site=engageConvoy(s),x=site.x;
 const forged=snapshot(s),fake=forged.sites.find(n=>n.id===site.id);fake.state='ready';fake.convoyStoppedAt=s.operation.regionTime;
 assert.throws(()=>restore(forged));
 tick(s,1);assert.ok(site.x>x+80);assert.ok(s.enemies.some(e=>e.siteId===site.id&&!e.dead));
 for(const e of s.enemies.filter(e=>e.siteId===site.id)){e.hp=0;e.dead=true;e.death=.3;}
 step(s,dt);assert.equal(site.state,'ready');const parked=site.x;
 assert.equal(s.stats.sitesCleared,1);const score=s.stats.score;
 assert.doesNotThrow(()=>restore(snapshot(s)));tick(s,2);assert.equal(site.x,parked);assert.equal(s.stats.score,score);
 Object.assign(s.player,{x:site.x,y:site.y+30});step(s,dt);assert.equal(site.state,'done');assert.equal(s.phase,'choice');
 assert.equal(s.stats.sitesCleared,1);assert.doesNotThrow(()=>restore(snapshot(s)));
});
test('tagging supply then leaving loses only that reward and leaves existing escorts as ordinary enemies',()=>{
 const s=convoyFixture();tick(s,1);const site=engageConvoy(s),guards=s.enemies.filter(e=>e.siteId===site.id).map(e=>e.id);
 s.operation.trackedSite=site.id;Object.assign(s.player,{x:800,y:1100});tick(s,convoyRoute(s).seconds+1);
 assert.equal(s.sites.some(n=>n.id===site.id),false);assert.equal(s.stats.coastConvoyMissed,true);
 assert.equal(s.stats.sitesCleared,0);assert.equal(s.stats.score,0);assert.equal(s.operation.trackedSite,'boss');
 assert.ok(guards.every(id=>s.enemies.some(e=>e.id===id&&!e.siteId&&!e.guardHome&&!e.coastRaidShield&&e.cohort==='ambient')));
 assert.doesNotThrow(()=>restore(snapshot(s)));assert.ok(s.sites.some(n=>n.opening&&n.state==='waiting'));
});
test('boss entry does not freeze an unclaimed supply convoy',()=>{
 const s=convoyFixture();Object.assign(s.player,BOSS_ENTRY);action(s,'interact');assert.ok(choose(s,'coast:break'));
 assert.equal(s.stage,'boss');tick(s,convoyRoute(s).seconds+1);
 assert.equal(s.stats.coastConvoyMissed,true);assert.equal(s.sites.some(n=>n.id==='supply-b'),false);
 assert.doesNotThrow(()=>restore(snapshot(s)));
});
test('a last-moment interception remains collectible at either field edge',()=>{
 for(const seed of [27,109]){
  const s=convoyFixture(seed),site=engageConvoy(s),route=convoyRoute(s);
  for(const e of s.enemies.filter(e=>e.siteId===site.id)){e.hp=0;e.dead=true;e.death=.3;}
  s.t=s.operation.regionTime=route.seconds-.001;site.x=route.x+route.direction*COAST_CONVOY.speed*s.t;
  Object.assign(s.player,{x:route.direction>0?FIELD.right-16:FIELD.left+16,y:site.y});step(s,dt);
  assert.equal(site.state,'done');assert.equal(s.phase,'choice');assert.equal(s.stats.coastConvoyMissed,undefined);
  assert.equal(site.convoyStoppedAt,route.seconds);assert.doesNotThrow(()=>restore(snapshot(s)));
 }
});
test('b92 saves keep their stationary supply and captured history cannot be forged early',()=>{
 const old=convoyFixture();old.balanceRevision='b92-local-garrisons';tick(old,20);
 assert.ok(old.sites.some(n=>n.id==='supply-b'));assert.equal(old.stats.coastConvoyMissed,undefined);assert.doesNotThrow(()=>restore(snapshot(old)));
 const s=convoyFixture(),missing=snapshot(s);missing.sites=missing.sites.filter(n=>n.id!=='supply-b');missing.stats.coastConvoyMissed=true;
 assert.throws(()=>restore(missing));const parked=snapshot(s),site=parked.sites.find(n=>n.id==='supply-b');site.state='ready';site.convoyStoppedAt=20;
 assert.throws(()=>restore(parked));
});
test('convoy routes cross open horizontal lanes and vary direction across seeds',()=>{
 const directions=new Set();
 for(let seed=0;seed<32;seed++){
  const s=convoyFixture(seed),route=convoyRoute(s);directions.add(route.direction);
  assert.ok(route.seconds>10&&route.seconds<16);
  const {blocks}=regionLayout(seed);assert.ok(blocks.every(b=>route.y+20<b.y||route.y-20>b.y+b.h));
 }
 assert.equal(directions.size,2);
});

test('a late convoy ambush stores valid guard posts and advertises its remaining interception window',()=>{
 for(const seed of [27,109]){
  const s=convoyFixture(seed),route=convoyRoute(s);tick(s,route.seconds-.4);
  const site=s.sites.find(n=>n.id==='supply-b');Object.assign(s.player,{x:route.direction>0?FIELD.right-16:FIELD.left+16,y:site.y});
  assert.match(interaction(s).detail,/이탈 \d+초/);action(s,'interact');step(s,dt);
  assert.equal(site.state,'active');assert.ok(s.enemies.some(e=>e.siteId===site.id));assert.doesNotThrow(()=>restore(snapshot(s)));
 }
 const s=convoyFixture(),armory=s.sites.find(n=>n.id==='arsenal');Object.assign(s.player,{x:armory.x,y:armory.y+90});
 assert.match(interaction(s).detail,/희귀 이상 25%/);
});
test('convoy radio notices do not repeat each frame or after a checkpoint reload',()=>{
 const s=convoyFixture();step(s,dt);assert.equal(takeEvents(s).filter(e=>e==='convoy-moving').length,1);
 step(s,dt);assert.equal(takeEvents(s).includes('convoy-moving'),false);
 const loaded=restore(snapshot(s));tick(loaded,convoyRoute(s).seconds+1);
 assert.equal(takeEvents(loaded).filter(e=>e==='convoy-departed').length,1);
 step(loaded,dt);assert.equal(takeEvents(loaded).includes('convoy-departed'),false);
});
