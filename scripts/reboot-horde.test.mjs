import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';
import{freshSortie,emptyProfile}from'../src/reboot/profile.js';import{step,snapshot,restore,takeEvents}from'../src/reboot/model.js';import{makeWeapon,RULES,distance}from'../src/reboot/content.js';import{combatFraming}from'../src/reboot/framing.js';
const dt=1/60;
function same(a,b,key='state'){const k=key.split('.').at(-1),eps=['x','y','vx','vy'].includes(k)?.01:['aim','body','angle'].includes(k)?.00002:0;if(eps&&typeof a==='number'&&typeof b==='number'){assert.ok(Math.abs(a-b)<=eps,key);return;}if(b&&typeof b==='object'){assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),key);for(const k of Object.keys(b))same(a[k],b[k],key+'.'+k);}else assert.deepEqual(a,b,key);}
const fresh=()=>freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true,'f').run;
function packet(id='f',fusion=false){const s=fresh();s.blocks=[];s.enemies=[];s.sites.forEach(n=>{n.state='done';if(n.id==='supply-b')n.convoyStoppedAt=0;});Object.assign(s.player,{x:800,y:650,invuln:100});s.t=s.operation.regionTime=40;s.director.pack=2;s.spawnClock=0;s.powerWave=null;s.pendingLevels=0;s.weapons=[{...makeWeapon(id),uid:'test-final',level:6,branch:{h:'ricochet',f:'trail',r:'homing',s:'flechette'}[id],evolved:true,cd:999,...(fusion?{fusion:{secondary:'r',branch:'homing',overflow:0}}:{})}];return s;}
test('completed field packets send bounded paired approaches with safe distinct attack formations',()=>{
 for(const[id,fusion,kind]of[['f',false,'flame'],['h',true,'fusion'],['r',false,'rocket'],['h',false,'quad'],['s',false,'scatter']]){
  const s=packet(id,fusion);step(s,dt);const troops=s.enemies.filter(e=>e.showcase===kind);assert.ok(troops.length>=8&&troops.length<=26,kind);assert.equal(troops.length,s.enemies.length);assert.ok(troops.every(e=>distance(e,s.player)>=145));assert.equal(s.spawnClock,1);assert.ok(s.effects.some(f=>f.type==='formation'&&f.showcase===kind));assert.equal(s.powerWave,null);assert.equal(troops.filter(e=>e.type==='shield').length,1);assert.ok(s.enemies.every(e=>Number.isFinite(e.formationHeading)));
 }
});
test('unfinished weapons, first completion wave and old b96 keep ordinary patrols',()=>{
 for(const state of['unfinished','reveal','previous']){const s=packet();if(state==='unfinished')s.weapons[0].evolved=false;if(state==='previous')s.balanceRevision='b96-light-interception';if(state==='reveal')s.powerWave={delay:999,remaining:72,clock:999,paired:4,showcase:'flame'};step(s,dt);assert.ok(s.enemies.length);assert.ok(s.enemies.every(e=>!e.showcase),state);}
});
test('clearing two mature attacks hands off early while occupied ground and recovery patrol retain their gap',()=>{
 for(const mode of['clear','occupied','recovery','unfinished','reveal','previous']){
  const s=packet();s.spawnClock=4.1;s.director.pack=mode==='recovery'?2:1;
  if(mode==='occupied')s.enemies=[{id:'remaining',type:'rifle',x:1100,y:650,r:17,hp:1000,maxHp:1000,speed:0,timer:999,aim:0,hurt:0,walk:0,spawnAge:2,dead:false,burn:0}];
  if(mode==='unfinished')s.weapons[0].evolved=false;
  if(mode==='reveal')s.powerWave={delay:999,remaining:72,clock:999,paired:4,showcase:'flame'};
  if(mode==='previous')s.balanceRevision='b96-light-interception';
  for(let i=0;i<45;i++)step(s,dt);
  const incoming=s.enemies.filter(e=>e.id!=='remaining');
  if(mode==='clear')assert.ok(incoming.length>=4);else{assert.equal(incoming.length,0,mode);assert.ok(s.spawnClock>3,mode);}
 }
});
test('formation fallback respects blocking cover, crowded cap and saved continuation',()=>{
 const s=packet();s.blocks=[{id:'closed-test',x:50,y:50,w:1500,h:1100}];step(s,dt);assert.equal(s.enemies.length,0);
 const a=packet('h',true);step(a,dt);takeEvents(a);const b=restore(snapshot(a));for(let i=0;i<180;i++){step(a,dt,{x:1,y:0});step(b,dt,{x:1,y:0});}assert.deepEqual(snapshot(a),snapshot(b));assert.ok(a.enemies.filter(e=>!e.dead).length<=160);
});
test('b96 completed field checkpoint keeps its old 180-frame combat trace',async()=>{
 const raw=JSON.parse(await readFile(new URL('./fixtures/reboot-b96-completed-field.json',import.meta.url))),gold=JSON.parse(await readFile(new URL('./fixtures/reboot-b96-completed-trace.json',import.meta.url)));assert.equal(raw.balanceRevision,'b96-light-interception');const s=restore(raw);for(let i=0;i<180;i++)step(s,dt,{x:1,y:0},combatFraming(s,390,844).spawnView);same(snapshot(s),gold);
});
test('the same natural completed checkpoint brings its next infantry packet into engagement range',async()=>{
 const raw=JSON.parse(await readFile(new URL('./fixtures/reboot-b96-completed-field.json',import.meta.url))),old=restore(raw),current=restore({...structuredClone(raw),balanceRevision:RULES.balanceRevision});let a=0,b=0;
 for(let i=0;i<12*60;i++){for(const[s,key]of[[old,'old'],[current,'new']]){step(s,dt,{x:1,y:-.2},combatFraming(s,390,844).spawnView);const n=s.enemies.filter(e=>!e.dead&&distance(e,s.player)<240).length;if(key==='old')a+=n;else b+=n;}}
 assert.ok(b>a*1.15,`${a} -> ${b}`);
});

test('overlapping repeated approaches keep distinct relay pulses and the original shield slots',()=>{
 const s=packet('h',true);step(s,dt);const first=new Set(s.enemies.map(e=>e.wavePulse));assert.ok(first.size>=2);assert.ok([...first].every(Number.isSafeInteger));
 const ids=new Set(s.enemies.map(e=>e.id));s.spawnClock=0;s.director.pack=0;step(s,dt);
 const next=s.enemies.filter(e=>!ids.has(e.id));assert.ok(next.length);assert.ok(next.every(e=>!first.has(e.wavePulse)));assert.equal(next.filter(e=>e.type==='shield').length,2);
});
test('boss transition culls far ordinary formations but preserves the original reveal escort',()=>{
 const s=packet('h',true);step(s,dt);assert.ok(s.enemies.every(e=>e.ordinaryFormation));
 const ordinary={...s.enemies[0],id:'far-ordinary',x:400,y:1000},reveal={...s.enemies[1],id:'far-reveal',x:500,y:1000};delete reveal.ordinaryFormation;s.enemies=[ordinary,reveal];s.operation.regionTime=75;s.spawnClock=999;step(s,dt);
 assert.equal(s.stage,'boss');assert.ok(!s.enemies.some(e=>e.id==='far-ordinary'));assert.ok(s.enemies.some(e=>e.id==='far-reveal'));
});
