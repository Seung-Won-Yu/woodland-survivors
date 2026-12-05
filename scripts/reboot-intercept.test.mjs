import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {freshSortie,emptyProfile,parseProfile,beginProfile} from '../src/reboot/profile.js';
import {restore,snapshot,action,step,takeEvents} from '../src/reboot/model.js';
import {raidRoute,raidMoveBrief,interceptsCoastLight} from '../src/reboot/raid.js';
import {combatFraming} from '../src/reboot/framing.js';
import {RULES} from '../src/reboot/content.js';
import {intent,visible} from './reboot-sortie-probe.mjs';

const fresh=seed=>freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true,'f').run;
test('natural armory snapshot needs interception while the same gear can catch the light convoy',async()=>{
 const raw=JSON.parse(await readFile(new URL('./fixtures/reboot-b95-light-armory.json',import.meta.url)));
 function pursue(revision,chase){
  const s=restore({...structuredClone(raw),balanceRevision:revision}),ctx={};assert.ok(action(s,'raid:light'));
  for(let i=0;i<1080&&s.phase==='playing'&&s.raid.state==='active';i++){
   const input=chase?intent(visible(s,{position:0}),'all',new Set(),ctx,true).move:{x:0,y:0};
   step(s,1/60,input,combatFraming(s,390,844).spawnView);
  }
  return s.raid.state;
 }
 assert.equal(pursue('b95-scatter-discovery',false),'success');
 assert.equal(pursue(RULES.balanceRevision,false),'failed');
 assert.equal(pursue(RULES.balanceRevision,true),'success');
});
function intersects(a,b,box,padding){
 let lo=0,hi=1;
 for(const [axis,size]of[['x','w'],['y','h']]){
  const d=b[axis]-a[axis],min=box[axis]-padding,max=box[axis]+box[size]+padding;
  if(Math.abs(d)<1e-9){if(a[axis]<min||a[axis]>max)return false;}
  else{const t1=(min-a[axis])/d,t2=(max-a[axis])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>hi)return false;}
 }
 return true;
}
function closeGeometry(actual,expected,key='state'){
 const leaf=key.split('.').at(-1),epsilon=['x','y','vx','vy'].includes(leaf)?.01:['aim','body','angle'].includes(leaf)?.00002:0;
 if(epsilon&&typeof actual==='number'&&typeof expected==='number'){assert.ok(Math.abs(actual-expected)<=epsilon,key);return;}
 if(expected&&typeof expected==='object'){
  assert.deepEqual(Object.keys(actual).sort(),Object.keys(expected).sort(),key);
  for(const k of Object.keys(expected))closeGeometry(actual[k],expected[k],key+'.'+k);
 }else assert.deepEqual(actual,expected,key);
}
test('new light route clears actual coast cover over every segment including visible vehicle width',()=>{
 for(const seed of [0,1,27,28,71,109,214,411,701,4294967295]){
  const s=fresh(seed),before=snapshot(s),points=raidRoute(s,'light');assert.ok(interceptsCoastLight(s));
  assert.ok(points.length>=3);assert.deepEqual(points[0],{x:800,y:1050});
  for(let i=1;i<points.length;i++)for(const block of s.blocks)assert.equal(intersects(points[i-1],points[i],block,58),false,`${seed} ${i} ${block.id}`);
  assert.deepEqual(snapshot(s),before);
 }
});
test('legacy coast checkpoints and later fronts retain their original routes',()=>{
 for(const seed of [27,214]){
  const s=fresh(seed),armory=s.sites.find(n=>n.kind==='armory');s.balanceRevision='b95-scatter-discovery';
  assert.equal(interceptsCoastLight(s),false);assert.deepEqual(raidRoute(s,'light')[0],{x:armory.x,y:armory.y+125});
  const current={...s,balanceRevision:RULES.balanceRevision};assert.deepEqual(raidRoute(s,'armored'),raidRoute(current,'armored'));
  for(const front of [1,2]){s.operation.region=front;current.operation={...s.operation};assert.deepEqual(raidRoute(s,'light'),raidRoute(current,'light'));}
 }
});
test('b95 active pursuit resumes without migrating its choices, route, RNG or combat trace',async()=>{
 const raw=JSON.parse(await readFile(new URL('./fixtures/reboot-b95-light-pursuit.json',import.meta.url))),gold=JSON.parse(await readFile(new URL('./fixtures/reboot-b95-light-trace.json',import.meta.url)));
 const s=restore(raw);assert.deepEqual(snapshot(s),{...raw,events:[]});
 for(let i=0;i<60;i++)step(s,1/60,{x:1,y:0},combatFraming(s,390,844).spawnView);
 closeGeometry(snapshot(s),{...gold,events:gold.events.slice(raw.events.length)});
 const p=emptyProfile();Object.assign(p,{credits:456,research:['shrapnel'],trials:['shrapnel'],recordScope:'b95-scatter-discovery',records:{score:1234,time:100,challenge:1,wins:2}});
 const parsed=parseProfile(JSON.stringify(beginProfile(p,structuredClone(raw))));assert.equal(parsed.active.run.balanceRevision,'b95-scatter-discovery');assert.deepEqual(parsed.active.run.raid.route,raw.raid.route);assert.equal(parsed.credits,456);assert.deepEqual(parsed.research,['shrapnel']);assert.deepEqual(parsed.trials,['shrapnel']);assert.equal(parsed.recordArchive.at(-1).records.score,1234);assert.equal(parsed.records.score,0);
});
test('starting interception stores the advertised route and restoration continues the same path',()=>{
 const s=fresh(71),site=s.sites.find(n=>n.kind==='armory');s.enemies=[];s.spawnClock=999;site.state='ready';Object.assign(s.player,{x:site.x,y:site.y});step(s,1/60);
 const route=raidRoute(s,'light'),brief=raidMoveBrief(s,'light');assert.match(brief,/가로채기/);assert.match(brief,/m$/);
 assert.ok(action(s,'raid:light'));assert.deepEqual(s.raid.route,route);assert.equal(s.raid.target.hp,900);
 takeEvents(s);const saved=restore(snapshot(s));for(let i=0;i<60;i++){step(s,1/60,{x:1,y:0});step(saved,1/60,{x:1,y:0});}assert.deepEqual(snapshot(s),snapshot(saved));
 assert.ok(s.raid.target.y<route[0].y);assert.equal(s.raid.maxProgress,800);
});
