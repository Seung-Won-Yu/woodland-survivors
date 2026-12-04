import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {freshSortie,emptyProfile} from '../src/reboot/profile.js';
import {step,snapshot,restore,action,choose,assemblyOptions} from '../src/reboot/model.js';
import {makeWeapon,weaponStats,gunPoolForRun,buildPaths,capstoneName,RULES} from '../src/reboot/content.js';
import {choiceDetails,branchBuildPreview} from '../src/reboot/choice-details.js';
import {weaponPlans} from '../src/reboot/weapon-plan.js';
import {branchPatternView,lobbyView} from '../src/reboot/interface.js';
import {selectRiftAudioEvents} from '../src/reboot/sound.js';
import {legacyTrace} from './reboot-legacy-trace.mjs';
// libm/Math differs between macOS ARM Node20 and Linux Node24. Keep every
// choice, ID, RNG, HP, XP and timer exact; allow sub-pixel drift only in geometry.
function sameLegacy(actual,expected,path='run'){
 const key=path.split('.').at(-1),epsilon=['x','y','vx','vy'].includes(key)?.01:['aim','body','angle'].includes(key)?.00002:0;
 if(epsilon&&typeof actual==='number'&&typeof expected==='number'){
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=epsilon,`${path}: ${actual} vs ${expected}`);return;
 }
 if(expected&&typeof expected==='object'){
  assert.ok(actual&&typeof actual==='object',path);assert.equal(Array.isArray(actual),Array.isArray(expected),path);
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),path);
  for(const key of Object.keys(expected))sameLegacy(actual[key],expected[key],path+'.'+key);
 }else assert.deepEqual(actual,expected,path);
}
const dt=1/60;
const tick=(s,n)=>{for(let i=0;i<Math.round(n/dt);i++)step(s,dt);};
function field(){const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true);s.blocks=[];s.enemies=[];s.spawnClock=s.director.officerClock=999;s.weapons=[{...makeWeapon('s'),uid:'scatter-test',cd:0}];Object.assign(s.player,{x:800,y:800});return s;}
function soldier(id,x=910,y=800,hp=1000,type='rifle'){return{id,type,x,y,r:17,hp,maxHp:hp,speed:0,timer:999,aim:0,hurt:0,walk:0,spawnAge:1,dead:false,death:0,burn:0};}
function pellet(s,e,extra={}){return{x:e.x,y:e.y,vx:650,vy:0,life:1,damage:10,r:3,rocket:false,radius:0,source:'native',owner:s.weapons[0].uid,target:e.id,homing:false,incendiary:false,bounces:0,hitIds:[],scatter:true,scatterOrigin:{x:800,y:800},scatterBurn:false,scatterClose:0,scatterMultiplier:1,...extra};}

test('only new open exploration adds a fourth family; the actual b94 90-second outcomes and subpixel geometry remain compatible',async()=>{
 const old=JSON.parse(await readFile(new URL('./fixtures/reboot-b94-open-sortie.json',import.meta.url))).active.run;
 const golden=JSON.parse(await readFile(new URL('./fixtures/reboot-b94-open-trace.json',import.meta.url)));
 assert.deepEqual(gunPoolForRun(field()),['h','r','f','s']);assert.deepEqual(gunPoolForRun(old),['h','r','f']);
 const special={...field(),operation:{region:0}};assert.deepEqual(gunPoolForRun(special),['h','r','f']);
 sameLegacy(legacyTrace(old),golden);
});
test('S fires one fixed cone with five independent pellets instead of auto-spreading across targets',()=>{
 const s=field();s.enemies=[soldier('forward',950),soldier('outside',800,950)];step(s,dt);
 const rays=s.shots.filter(q=>q.scatter);assert.equal(rays.length,5);assert.equal(new Set(rays.map(q=>q.target)).size,1);
 const angles=rays.map(q=>Math.atan2(q.vy,q.vx));assert.ok(Math.abs(angles[0]+Math.PI/8)<1e-9);assert.ok(Math.abs(angles[4]-Math.PI/8)<1e-9);
 assert.ok(rays.every(q=>Math.abs(Math.hypot(q.vx,q.vy)-650)<.001));
 assert.ok(s.effects.some(f=>f.type==='shotgun-shot'));assert.deepEqual(restore(snapshot(s)).shots,s.shots);
 assert.ok(selectRiftAudioEvents(new Set(['shotgun-shot'])).includes('shotgun-shot'));
 assert.deepEqual(selectRiftAudioEvents(new Set(['warning','hurt','shotgun-shot'])),['mortar-lock','hurt']);
});
test('living infantry receives one bounded shove per volley, shield bracing is heavier, walls and bosses stay solid',()=>{
 for(const [type,limit] of [['rifle',24],['shield',8]]){
  const s=field(),e=soldier('hit',910,800,1000,type);s.weapons[0].cd=999;s.enemies=[e];s.shots=[pellet(s,e),pellet(s,e)];step(s,dt);
  assert.ok(e.x<=910+limit+.001);assert.ok(e.x>910);assert.ok(e.scatterPushUntil>s.t);
 }
 const wall=field(),e=soldier('wall',910);wall.weapons[0].cd=999;wall.enemies=[e];wall.blocks=[{x:932,y:760,w:30,h:80,hp:-1}];wall.shots=[pellet(wall,e)];step(wall,dt);assert.ok(e.x+e.r<=932);
 const boss=field();boss.weapons[0].cd=999;Object.assign(boss.boss,{active:true,x:910,y:800,mode:'aim',timer:99});boss.boss.parts.forEach(p=>p.hp=0);boss.stage='boss';boss.shots=[pellet(boss,boss.boss)];step(boss,dt);assert.equal(boss.boss.x,910);assert.equal(boss.boss.scatterPushUntil,undefined);
});
test('evolved close bonus uses launch origin and only short-range victims get it; corpse displacement is visual',()=>{
 for(const [x,expected] of [[900,14],[960,10]]){
  const s=field(),e=soldier('close',x);s.weapons[0].cd=999;s.enemies=[e];s.shots=[pellet(s,e,{scatterClose:130,scatterMultiplier:1.4})];s.player.x=500;step(s,dt);assert.ok(Math.abs(e.hp-(1000-expected))<.001);
 }
 const s=field(),e=soldier('dead',910,800,1);s.weapons[0].cd=999;s.enemies=[e];s.shots=[pellet(s,e)];step(s,dt);assert.ok(e.dead);assert.equal(e.x,910);assert.equal(e.scatterDeathAngle,0);assert.ok(s.gems.some(g=>g.x===910));
});
test('flechette traverses two soldiers and dragon breath ignites without claiming H quad contacts',()=>{
 const s=field();s.weapons[0].branch='flechette';s.weapons[0].level=4;s.weapons[0].cd=999;const a=soldier('a',900),b=soldier('b',950);s.enemies=[a,b];s.shots=[pellet(s,a,{pierce:1})];tick(s,.1);assert.ok(a.hp<1000&&b.hp<1000);assert.equal(s.stats.quadPierces,undefined);
 const fire=field(),e=soldier('burn');fire.weapons[0].cd=999;fire.enemies=[e];fire.shots=[pellet(fire,e,{scatterBurn:true})];step(fire,dt);assert.ok(e.burn>0);
 assert.equal(weaponStats({...makeWeapon('s'),branch:'flechette'}).cone,24);assert.equal(weaponStats({...makeWeapon('s'),branch:'flechette'}).range,300);
});
test('each S branch evolves through its own module and offers actual S+R fusion in the weapon plan',()=>{
 for(const [branch,module] of [['flechette','ricochet'],['dragonsBreath','catalyst']]){
  const s=field();Object.assign(s.weapons[0],{level:6,branch});s.modules=[{id:module,rank:2}];
  assert.ok(assemblyOptions(s).some(c=>c.id==='evolve:s'));assert.ok(action(s,'gear'));assert.ok(choose(s,'evolve:s'));
  assert.equal(s.powerWave.showcase,'scatter');assert.equal(capstoneName(s.weapons[0]),'파쇄 산탄포');assert.equal(weaponStats(s.weapons[0]).count,11);
  assert.deepEqual(restore(snapshot(s)).weapons,s.weapons);
 }
 const s=field();Object.assign(s.weapons[0],{level:4,branch:'flechette'});s.weapons.push({...makeWeapon('r'),uid:'r-test',level:4,branch:'homing'});s.modules=[{id:'coil',rank:2}];
 assert.ok(weaponPlans(s,0).some(p=>p.id==='fusion:s:r'&&p.ready));assert.ok(weaponPlans(s,1).some(p=>p.id==='fusion:s:r'&&p.ready));
 assert.ok(action(s,'gear'));assert.ok(choose(s,'fusion:s:r'));assert.equal(s.weapons.length,1);assert.equal(capstoneName(s.weapons[0]),'전도 산탄망');
 s.enemies=[soldier('payload',900,800,2000),soldier('relay',950,860,2000)];tick(s,2);
 assert.ok(s.stats.scatterHits>0);assert.ok(s.stats.payloadBursts>0);assert.deepEqual(restore(snapshot(s)).weapons,s.weapons);
});
test('S descriptions, branch preview, armory art and locked evolution agree with the combat',()=>{
 const s=field();s.weapons[0].level=3;s.pendingLevels=2;assert.ok(action(s,'upgrade'));
 const c=s.choices.find(c=>c.id==='rank:s');assert.ok(c);
 for(const b of ['flechette','dragonsBreath']){assert.ok(branchPatternView('s',b).includes(`s-${b}`));assert.ok(branchBuildPreview(s,c,b));}
 assert.match(choiceDetails(s,{kind:'gun',weapon:'s'}).impact,/일제 사격/);
 assert.match(lobbyView(emptyProfile(),{tab:'weapons'}),/kit-s.*관통: 도탄기2 \/ 소이: 촉매2/s);
 s.weapons[0].evolved=true;assert.ok(buildPaths(s).find(p=>p.id==='evolve:s').complete);
});
test('corrupted scatter geometry is rejected rather than resuming a NaN projectile',()=>{
 const s=field();s.enemies=[soldier('target',960)];step(s,dt);const raw=snapshot(s);raw.shots[0].scatterOrigin.x=null;assert.throws(()=>restore(raw));
});

test('S can fuse with grenade H; evolving S excludes the same fusion while keeping the partner weapon',()=>{
 const s=field();Object.assign(s.weapons[0],{level:4,branch:'dragonsBreath'});s.weapons.push({...makeWeapon('h'),uid:'h-test',level:4,branch:'grenade'});s.modules=[{id:'coil',rank:2}];
 assert.ok(weaponPlans(s,0).some(p=>p.id==='fusion:s:h'&&p.ready));assert.ok(action(s,'gear'));assert.match(choiceDetails(s,s.choices.find(c=>c.id==='fusion:s:h')).impact,/산탄 적중/);assert.ok(choose(s,'fusion:s:h'));assert.equal(s.weapons.length,1);assert.equal(s.weapons[0].fusion.secondary,'h');assert.deepEqual(restore(snapshot(s)).weapons,s.weapons);
 const single=field();Object.assign(single.weapons[0],{level:6,branch:'flechette'});single.weapons.push({...makeWeapon('r'),uid:'partner',level:4,branch:'homing'});single.modules=[{id:'coil',rank:2},{id:'ricochet',rank:2}];
 assert.ok(action(single,'gear'));assert.ok(choose(single,'evolve:s'));assert.equal(single.weapons.length,2);assert.ok(!assemblyOptions(single).some(c=>c.id==='fusion:s:r'));assert.equal(buildPaths(single).find(p=>p.id==='fusion:s:r').status,'blocked');
});

test('fixed harbor battery remains anchored under scatter fire',()=>{
 const s=field(),e={...soldier('anchored',910,800,1000,'mortar'),cohort:'port-battery'};s.weapons[0].cd=999;s.enemies=[e];s.shots=[pellet(s,e)];step(s,dt);assert.ok(e.hp<1000);assert.equal(e.x,910);assert.equal(e.y,800);assert.equal(e.scatterPushUntil,undefined);
});
