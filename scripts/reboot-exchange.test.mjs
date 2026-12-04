import test from 'node:test';import assert from 'node:assert/strict';
import {freshSortie,emptyProfile} from '../src/reboot/profile.js';
import {step,choose,snapshot,restore} from '../src/reboot/model.js';
import {GUNS,makeWeapon,gunEquipLevel,buildPaths} from '../src/reboot/content.js';
import {weaponExchange,replacementSlotsView,replacementBranchContext,replacementBranchOutcome} from '../src/reboot/weapon-exchange.js';
const branch={h:'ricochet',r:'homing',f:'trail',s:'flechette'};
function fixture(incoming='s',levels=[6,4,4]){
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true);
 s.weapons=Object.keys(GUNS).filter(id=>id!==incoming).map((id,i)=>({...makeWeapon(id),uid:'exchange-'+id,level:levels[i],branch:levels[i]>=4?branch[id]:null}));
 s.modules=[{id:'coil',rank:2},{id:'ricochet',rank:2},{id:'catalyst',rank:3}];
 const site=s.sites.find(n=>n.coastApproach==='f');site.state='ready';if(site.id==='supply-b')site.convoyStoppedAt=s.operation.regionTime;Object.assign(s.player,{x:site.x,y:site.y});step(s,1/60);
 const card=s.choices.find(c=>c.kind==='gun'&&c.weapon===incoming);assert.ok(card);restore(snapshot(s));return {s,card};
}

test('replacement previews match the actual transaction for every gun, slot, branch and refit budget without changing the offer',()=>{
 let cases=0;
 for(const id of Object.keys(GUNS))for(const refits of [0,1])for(const levels of [[6,4,4],[1,2,3]]){
  const {s,card}=fixture(id,levels);s.refits=refits;const untouched=snapshot(s);
  for(let slot=0;slot<3;slot++)for(const b of gunEquipLevel(s,card,s.weapons[slot])>=4?Object.keys(GUNS[id].branches):[null]){
   const before=snapshot(s),preview=weaponExchange(s,card,slot,b);assert.ok(preview);assert.deepEqual(snapshot(s),before);
   const actual=snapshot(s);assert.ok(choose(actual,card.id,{slot,branch:b,doctrine:actual.player.doctrine}));
   const w=actual.weapons[slot];assert.equal(preview.incoming.level,w.level);assert.equal(preview.incoming.branch,w.branch);assert.equal(preview.incoming.id,w.id);
   assert.equal(preview.cost.includes('무료 개장'),actual.refits<s.refits);assert.deepEqual(actual.modules,s.modules);assert.equal(actual.tuning,s.tuning);restore(snapshot(actual));cases++;
  }
  replacementSlotsView(s,card);assert.deepEqual(snapshot(s),untouched);
 }
 assert.ok(cases>=60);
});
test('replacing H transfers toward S+R and explicitly puts ready H evolution and H+R assembly on hold',()=>{
 const {s,card}=fixture(),p=weaponExchange(s,card,0,'flechette');assert.equal(p.incoming.level,5);
 assert.ok(p.losses.some(n=>n.id==='evolve:h'));assert.ok(p.losses.some(n=>n.id==='fusion:h:r'));
 assert.ok(p.newReady.some(n=>n.id==='fusion:s:r'));assert.equal(p.next.id,'fusion:s:r');
 assert.match(replacementBranchContext(s,card,0),/기관총 H L6.*샷건 S L5.*무료 개장/s);
 assert.match(replacementBranchOutcome(s,card,0,'flechette'),/전도 격발망 H\+R 준비 해제.*전도 산탄망 S\+R 조립 가능/s);
});
test('replacing F only loses active heat synergy on the non-burning branch',()=>{
 const {s,card}=fixture();assert.ok(buildPaths(s).find(p=>p.id==='heat').complete);
 const steel=weaponExchange(s,card,2,'flechette'),fire=weaponExchange(s,card,2,'dragonsBreath');
 assert.ok(steel.losses.some(n=>n.id==='heat'));assert.ok(!fire.losses.some(n=>n.id==='heat'));
 const html=replacementSlotsView(s,card);assert.match(html,/관통: 열압 해제 · 소이: 유지/);
 assert.match(replacementBranchOutcome(s,card,2,'flechette'),/열압 연계 해제/);
 assert.doesNotMatch(replacementBranchOutcome(s,card,2,'dragonsBreath'),/열압 연계 해제/);
 assert.match(replacementBranchOutcome(s,card,2,'dragonsBreath'),/열압 연계 유지/);
});
test('no-refit investment loss is shown at its actual level and previews never consume an XP point',()=>{
 const {s,card}=fixture();s.refits=0;const p=weaponExchange(s,card,0);assert.equal(p.incoming.level,3);assert.match(p.cost,/일부 투자 이전/);
 s.choice.type='level';s.pendingLevels=1;const before=snapshot(s);const q=weaponExchange(s,card,0);assert.ok(q);assert.equal(q.points,1);assert.deepEqual(snapshot(s),before);
});
test('completed weapons stay visible and locked, while eligible weapons remain selectable',()=>{
 const {s,card}=fixture();s.weapons[0].evolved=true;const before=snapshot(s),html=replacementSlotsView(s,card);
 assert.match(html,/사중 기관포.*완성 무장 · 교체 불가/s);assert.doesNotMatch(html,/data-slot="0"/);assert.match(html,/data-slot="1"/);assert.equal(weaponExchange(s,card,0,'flechette'),null);assert.deepEqual(snapshot(s),before);
 s.weapons.forEach(w=>w.evolved=true);const locked=replacementSlotsView(s,card);assert.equal((locked.match(/교체 불가/g)||[]).length,3);assert.doesNotMatch(locked,/data-slot=/);assert.match(locked,/취소 · 현재 무장 유지/);
});
test('a free slot preserves all old investments and every unchanged recipe rather than showing a false loss',()=>{
 const {s,card}=fixture();s.weapons.pop();const p=weaponExchange(s,card,null);assert.ok(p);assert.equal(p.old,null);assert.equal(p.incoming.level,1);assert.deepEqual(p.losses,[]);
 const actual=snapshot(s);choose(actual,card.id,{slot:-1});assert.deepEqual(actual.weapons.slice(0,2),s.weapons);assert.equal(actual.refits,s.refits);
 assert.match(replacementSlotsView(s,card),/data-slot="empty".*현재 무장과 투자를 모두 유지/s);
});
test('invalid or stale replacement requests produce no preview',()=>{
 const {s,card}=fixture();const before=snapshot(s);
 for(const [c,slot,b]of [[card,99,null],[card,0,'unknown'],[{...card,id:'missing'},0,'flechette']])assert.equal(weaponExchange(s,c,slot,b),null);
 assert.deepEqual(snapshot(s),before);
});

test('a newly burning replacement shows an activated heat synergy as a gain',()=>{
 const {s,card}=fixture('f');assert.ok(!buildPaths(s).find(p=>p.id==='heat').complete);
 const outcome=weaponExchange(s,card,2,'trail');assert.ok(outcome.newReady.some(p=>p.id==='heat'&&p.text==='열압 연계 발동'));
 assert.match(replacementBranchOutcome(s,card,2,'trail'),/열압 연계 발동/);
});

test('heat comparisons use the incoming family branch labels for H as well as S',()=>{
 const {s,card}=fixture('h');s.weapons.find(w=>w.id==='s').branch='dragonsBreath';
 const html=replacementSlotsView(s,card);assert.match(html,/산개: 열압 해제 · 유탄: 유지/);assert.doesNotMatch(html,/관통: 열압 해제 · 소이: 유지/);
});

test('a missing tuning permit does not hide the material-complete recipes lost by replacement',()=>{
 const {s,card}=fixture();s.tuning=0;const p=weaponExchange(s,card,0,'flechette');
 assert.ok(p.losses.some(n=>n.id==='evolve:h'));assert.ok(p.losses.some(n=>n.id==='fusion:h:r'));assert.equal(p.next.status,'permit');
 assert.ok(p.newReady.some(n=>n.id==='fusion:s:r'&&n.status==='permit'));
 assert.match(replacementBranchOutcome(s,card,0,'flechette'),/준비 해제.*조율권 1개 필요/s);
});
test('pending heat assembly is lost or retained by branch even before activation and with no permit',()=>{
 for(const tuning of [0,1]){
  const {s,card}=fixture();s.modules.find(m=>m.id==='catalyst').rank=2;s.tuning=tuning;
  assert.ok(['ready','permit'].includes(buildPaths(s).find(p=>p.id==='heat').status));
  assert.ok(weaponExchange(s,card,2,'flechette').losses.some(n=>n.id==='heat'));
  assert.ok(weaponExchange(s,card,2,'dragonsBreath').heatKept);
  assert.match(replacementBranchOutcome(s,card,2,'flechette'),/열압 조립 준비 해제/);
  assert.match(replacementBranchOutcome(s,card,2,'dragonsBreath'),/열압 조립 준비 유지/);
 }
});
