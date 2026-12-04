// Prepared firing-range diagnostic, not a natural-play completion or fun score.
import {writeFile} from 'node:fs/promises';
import {freshSortie,emptyProfile} from '../src/reboot/profile.js';
import {step,action,choose} from '../src/reboot/model.js';
import {makeWeapon,RULES} from '../src/reboot/content.js';
import {combatFraming} from '../src/reboot/framing.js';
const rows=[];
for(const [gun,branch,module] of [['h','ricochet','ricochet'],['r','homing','coil'],['f','trail','catalyst'],['s','flechette','ricochet'],['s','dragonsBreath','catalyst']])for(const rank of ['base','branch','evolved']){
 const {run:s}=freshSortie(emptyProfile(),27,null,'fio',null,null,null,'standard',true,null,true,true);
 s.blocks=[];s.enemies=[];s.spawnClock=s.director.officerClock=999;s.operation.xpIntroSeen=true;Object.assign(s.player,{x:800,y:800});
 s.weapons=[{...makeWeapon(gun),uid:'range',level:rank==='base'?1:rank==='branch'?4:6,branch:rank==='base'?null:branch}];s.modules=rank==='base'?[]:[{id:module,rank:2}];
 if(rank==='evolved'){action(s,'gear');if(!choose(s,'evolve:'+gun))throw Error('assembly failed');s.powerWave=null;}
 const seen=new WeakSet();let rounds=0,maxLive=0,push=0,burn=0,spawned=0;
 for(let i=0;i<900&&s.phase!=='result';i++){
  if(i%180===0)for(let j=0;j<24;j++){
   const lane=j%6,depth=Math.floor(j/6),x=800+Math.cos(-.5+lane*.2)*(135+depth*36),y=800+Math.sin(-.5+lane*.2)*(135+depth*36),hp=44;
   s.enemies.push({id:'range-'+spawned++,type:'rifle',x,y,r:17,hp,maxHp:hp,speed:25,timer:999,aim:Math.PI,hurt:0,walk:0,spawnAge:1,dead:false,death:0,burn:0});
  }
  step(s,1/60,{x:0,y:0},combatFraming(s,390,844).spawnView);
  for(const q of s.shots)if(!seen.has(q)){seen.add(q);rounds++;}
  maxLive=Math.max(maxLive,s.enemies.filter(e=>!e.dead).length);push=Math.max(push,s.enemies.filter(e=>e.scatterPushUntil>s.t).length);burn=Math.max(burn,s.enemies.filter(e=>e.burn>0&&!e.dead).length);
 }
 rows.push({gun,branch,rank,t:s.t,kills:s.stats.kills,spawned,hp:s.player.hp,damage:s.stats.damageTaken,volleys:s.weapons[0].shots,observedSurvivingProjectiles:rounds,maxLive,maxSimultaneousPushed:push,maxBurning:burn,scatterHits:s.stats.scatterHits||0,moduleBursts:s.stats.coilBursts,quadContacts:s.stats.quadPierces||0});
}
const result={conditions:'prepared identical 120 riflemen, HP44 speed25; 24 every3s in six lanes 135–243 units away; stationary pilot, no skill, no walls/natural spawns/power-wave; 15s normal dt; base has no module, branch/evolved have two ranks of matching module; NOT natural play, death/fun or balance verdict',rows};
await writeFile(process.argv[2]||'/tmp/rift-scatter-range.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
