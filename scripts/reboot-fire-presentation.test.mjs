import test from'node:test';import{readFile}from'node:fs/promises';import assert from'node:assert/strict';import{freshSortie,emptyProfile}from'../src/reboot/profile.js';import{step,restore,snapshot,takeEvents}from'../src/reboot/model.js';import{makeWeapon}from'../src/reboot/content.js';import{paintWake,paintWakeFlash,paintFriendlyFire,paintFriendlyImpact,paintHeatImpulse,fireOwnerPosition}from'../src/reboot/render.js';
const dt=1/60;
function quiet(){const s=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true,'r').run;s.blocks=[];s.enemies=[];s.spawnClock=s.director.officerClock=999;s.weapons=[{...makeWeapon('r'),uid:'test-r',cd:999}];Object.assign(s.player,{x:800,y:800,invuln:0});return s;}
function shot(s){s.enemies=[{id:'target',type:'rifle',x:910,y:800,r:17,hp:1000,maxHp:1000,speed:0,timer:999,aim:0,hurt:0,walk:0,spawnAge:1,dead:false,death:0,burn:0}];s.shots=[{x:900,y:800,vx:600,vy:0,life:1,damage:30,r:7,rocket:true,radius:80,source:'native',owner:'test-r',target:'target',homing:false,incendiary:false,bounces:0,hitIds:[]}];}
const withoutInk=s=>{const n=snapshot(s);n.balanceRevision='normalized';for(const f of n.effects)delete f.team;return n;};
test('outgoing rocket impact receives player provenance without changing the legacy combat result',()=>{
 const a=quiet();shot(a);const b=restore({...snapshot(a),balanceRevision:'b96-light-interception'});step(a,dt);step(b,dt);assert.equal(a.effects.find(f=>f.type==='explosion')?.team,'player');assert.equal(b.effects.find(f=>f.type==='explosion')?.team,undefined);assert.deepEqual(withoutInk(a),withoutInk(b));
});
test('both round and lane enemy impacts carry provenance and save it as optional presentation data',()=>{
 for(const lane of[false,true]){const s=quiet();s.hazards=[{x:800,y:800,r:48,timer:.001,duration:.9,age:0,...(lane?{lane:true,w:120,h:1200}:{})}];step(s,dt);assert.equal(s.effects.find(f=>f.type===(lane?'barrage':'explosion'))?.team,'enemy');assert.ok(s.player.hp<100);takeEvents(s);assert.deepEqual(snapshot(restore(snapshot(s))),snapshot(s));}
});
test('older untagged effects remain valid and do not acquire an inferred enemy role on restore',()=>{
 const s=quiet();s.effects=[{type:'explosion',x:900,y:800,r:80,life:.4,age:.1}];assert.deepEqual(restore(snapshot(s)).effects,s.effects);
});
function context(){const calls=[];const c=new Proxy({globalAlpha:1},{get:(target,key)=>key in target?target[key]:(...args)=>calls.push({name:key,args}),set:(target,key,value)=>(target[key]=value,true)});return{c,calls};}
test('friendly persistent fire and instant bursts never draw the closed danger circumference, including reduced motion',()=>{
 for(const reduced of[false,true])for(const t of[.05,.4,.8])for(const paint of[
  c=>paintWake(c,{x:100,y:100,r:72,life:1},10,reduced),c=>paintFriendlyFire(c,{x:100,y:100,r:72,life:1},10,reduced),c=>paintWakeFlash(c,{x:100,y:100,x2:150,y2:100,r:72},t,reduced),c=>paintFriendlyImpact(c,{x:100,y:100,r:140},t,reduced),c=>paintHeatImpulse(c,{x:100,y:100,r:140},t,reduced)
 ]){const {c,calls}=context();paint(c);assert.ok(calls.some(x=>x.name==='fill'||x.name==='fillRect'));assert.ok(!calls.some(x=>x.name==='arc'&&x.args[2]>=48&&Math.abs(x.args[4]-x.args[3])>=Math.PI*1.9));}
});

test('ownership cue stays near fire without covering the actual 320px HUD, pilot or incoming impact',async()=>{
 const f=JSON.parse(await readFile(new URL('./fixtures/reboot-fire-owner-small.json',import.meta.url))),at=fireOwnerPosition(f.size,f.anchor,f.radius,f.blocked);assert.ok(at);assert.ok(Math.hypot(at.x-f.anchor.x,at.y-f.anchor.y)<100);assert.ok(at.x>=40&&at.x<=f.size.w-40);assert.ok(at.y>=19&&at.y<=f.size.h-19);
 for(const b of f.blocked)assert.ok(!(at.x+32>b.left&&at.x-32<b.right&&at.y+11>b.top&&at.y-11<b.bottom));
 assert.equal(fireOwnerPosition({w:100,h:100},{x:50,y:50},20,[{left:0,top:0,right:100,bottom:100}]),null);
});
