import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSortie,emptyProfile} from '../src/reboot/profile.js';
import {step,action,choose,reroll,snapshot,restore,takeEvents,armoredRaidPart,armoredRaidParts,assemblyOptions} from '../src/reboot/model.js';
import {makeWeapon,moduleRank} from '../src/reboot/content.js';
import {raidCargoDetails} from '../src/reboot/raid-cargo.js';

function armory({early=false,tuning=1}={}){
 const {run:s}=freshSortie(emptyProfile(),71,null,'fio',null,null,null,'standard',true,null,true,true,'f');
 s.weapons=(early?[['f',4,'trail']]:[['h',6,'ricochet'],['r',4,'homing'],['f',6,'trail']])
  .map(([id,level,branch])=>({...makeWeapon(id),uid:'cargo-'+id,level,branch,cd:999}));
 s.modules=[];s.tuning=tuning;s.spawnClock=999;s.enemies=[];
 const site=s.sites.find(n=>n.kind==='armory');site.state='ready';Object.assign(s.player,{x:site.x,y:site.y});step(s,1/60);
 assert.equal(s.choice.type,'armory');takeEvents(s);return s;
}
function recover(s){
 s.blocks=[];s.enemies=[];s.shots=[{x:s.raid.target.x,y:s.raid.target.y,vx:0,vy:0,life:1,damage:10000,r:3,rocket:false,radius:0,source:'native',owner:s.weapons[0].uid,target:'courier',homing:false,incendiary:false,bounces:0,hitIds:[]}];
 step(s,1/60);assert.equal(s.choice.type,'raid-reward');return s.choices.find(c=>c.support);
}
test('cargo alternatives are unique, legal and observational; the old contract keeps its default',()=>{
 const s=armory(),before=snapshot(s),plans=armoredRaidParts(s);
 assert.equal(plans.length,3);assert.equal(new Set(plans.map(p=>p.module)).size,3);
 assert.deepEqual(armoredRaidPart(s),plans[0]);
 for(const p of plans)assert.ok(raidCargoDetails(s,p));
 assert.deepEqual(snapshot(s),before);
 const explicit=restore(before);assert.ok(action(s,'raid:armored'));assert.ok(action(explicit,'raid:armored:'+plans[0].module));
 assert.deepEqual(snapshot(s),snapshot(explicit));
});
test('choosing each cargo pins the rank through save, reward quality and rerolls',()=>{
 const source=snapshot(armory());
 for(const p of armoredRaidParts(source)){
  const s=restore(source);assert.ok(action(s,'raid:armored:'+p.module));
  assert.deepEqual(s.raid.part,{module:p.module,rank:p.rank});s.raid.quality='common';takeEvents(s);
  const saved=restore(snapshot(s)),card=recover(s);assert.deepEqual(recover(saved),card);
  assert.equal(card.module,p.module);assert.equal(moduleRank(s,p.module)+card.rank,p.rank);
  assert.ok(reroll(s));assert.ok(reroll(saved));assert.deepEqual(snapshot(s),snapshot(saved));
  assert.equal(s.choices.find(c=>c.support).module,p.module);
  assert.ok(choose(s,card.id));assert.equal(moduleRank(s,p.module),p.rank);
  assert.ok(assemblyOptions(s).some(c=>c.id===p.path));
 }
});
test('different promised cargo opens different real assemblies from the same armory',()=>{
 const base=snapshot(armory()),outcomes={};
 for(const id of ['coil','catalyst','ricochet']){
  const s=restore(base),plan=armoredRaidParts(s).find(p=>p.module===id);action(s,'raid:armored:'+id);const card=recover(s);choose(s,card.id);
  action(s,'gear');assert.ok(choose(s,plan.path));outcomes[id]=s.weapons.map(w=>({id:w.id,evolved:w.evolved,fusion:w.fusion}));
 }
 assert.equal(outcomes.coil[0].fusion.secondary,'r');assert.equal(outcomes.catalyst.find(w=>w.id==='f').evolved,true);assert.equal(outcomes.ricochet.find(w=>w.id==='h').evolved,true);
});
test('invalid, unavailable, stale and wrong-contract cargo cannot spend a crate or RNG',()=>{
 for(const command of ['raid:armored:magnet','raid:armored:','raid:armored:coil:extra','raid:light:coil','raid:unknown:coil']){
  const s=armory(),before=snapshot(s);assert.equal(action(s,command),false);assert.deepEqual(snapshot(s),before);
 }
 const s=armory();s.excluded.push('coil');const before=snapshot(s);assert.equal(action(s,'raid:armored:coil'),false);assert.deepEqual(snapshot(s),before);
 s.excluded=[];s.modules.push({id:'coil',rank:2});const ranked=snapshot(s);assert.equal(action(s,'raid:armored:coil'),false);assert.deepEqual(snapshot(s),ranked);
});
test('early and complete inventories do not invent cargo alternatives',()=>{
 const s=armory({early:true});assert.equal(armoredRaidParts(s).length,1);
 assert.match(raidCargoDetails(s,armoredRaidPart(s)).need,/F L6 추가 필요/);
 assert.ok(action(s,'raid:armored'));assert.deepEqual(s.raid.part,{module:'catalyst',rank:2});
 const complete=armory();complete.weapons.forEach(w=>w.evolved=true);complete.modules=[{id:'catalyst',rank:3}];
 assert.deepEqual(armoredRaidParts(complete),[]);assert.equal(armoredRaidPart(complete),null);
 assert.ok(action(complete,'raid:armored'));assert.equal(complete.raid.part,null);
});
test('permit and heat previews distinguish readiness from immediate activation',()=>{
 const noPermit=armory({tuning:0}),p=armoredRaidParts(noPermit).find(p=>p.module==='catalyst');
 assert.equal(p.permit,true);assert.match(raidCargoDetails(noPermit,p).need,/조율권 1개 필요/);
 const heat=armory({tuning:0});heat.weapons[2].level=4;heat.modules=[{id:'catalyst',rank:2}];
 const h=armoredRaidParts(heat).find(p=>p.module==='catalyst');assert.equal(h.rank,3);assert.equal(h.path,'heat');assert.equal(raidCargoDetails(heat,h).need,'장착하면 연계 발동');
 action(heat,'raid:armored:catalyst');choose(heat,recover(heat).id);assert.equal(heat.tuning,0);assert.equal(heat.stats.completedBuild.kind,'synergy');
});
test('an unbranched evolution promise names the branch that can actually consume its cargo',()=>{
 const s=armory();s.weapons=[{...makeWeapon('r'),uid:'r-unbranched',level:2},{...makeWeapon('f'),uid:'f-compat',level:1}];
 const catalyst=armoredRaidParts(s).find(p=>p.module==='catalyst');
 const d=raidCargoDetails(s,catalyst);assert.match(d.need,/R L6 추가 필요/);assert.match(d.need,/점화 탄두 분화 필요/);
 assert.deepEqual(d.requiredBranch,{weapon:'r',id:'incendiary',name:'점화 탄두'});
 const coiled=raidCargoDetails(s,armoredRaidParts(s).find(p=>p.module==='coil'));assert.equal(coiled.requiredBranch,null);
 const branch={...s.weapons[0],level:6,branch:d.requiredBranch.id};
 const ready={...s,weapons:[branch],modules:[{id:'catalyst',rank:2}]};assert.ok(assemblyOptions(ready).some(c=>c.id==='evolve:r'));
 ready.weapons[0].branch='homing';assert.ok(!assemblyOptions(ready).some(c=>c.id==='evolve:r'));
 const flame=armory({early:true});flame.weapons[0].branch=null;assert.equal(raidCargoDetails(flame,armoredRaidPart(flame)).requiredBranch,null);
});
test('loss and withdrawal grant no selected cargo and cannot repeat the gamble',()=>{
 for(const withdraw of [true,false]){
  const s=armory();action(s,'raid:armored:coil');const modules=snapshot(s.modules);
  if(withdraw)assert.ok(action(s,'withdraw'));else{s.raid.progress=s.raid.maxProgress-.1;step(s,1/60);}
  assert.equal(s.stats.raidSuccess,0);assert.equal(s.stats.raidFailed,1);assert.deepEqual(s.modules,modules);assert.notEqual(s.choice?.type,'raid-reward');
  assert.equal(action(s,'raid:armored:catalyst'),false);
 }
});
