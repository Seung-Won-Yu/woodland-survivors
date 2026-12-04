// Diagnostic oracle only. This compares route mechanisms, never human difficulty or fun.
import {writeFile} from 'node:fs/promises';
import {freshSortie,emptyProfile} from '../src/reboot/profile.js';
import {step,choose,action,assemblyOptions,interaction} from '../src/reboot/model.js';
import {distance,moduleRank} from '../src/reboot/content.js';
import {growthBudget,growthCost} from '../src/reboot/growth.js';
import {movement,priority,free} from './reboot-pilot.mjs';
import {combatFraming} from '../src/reboot/framing.js';
const reports=[];
function probe(seed,gun,route){
 const {run:s}=freshSortie(emptyProfile(),seed,null,'fio',null,null,null,'standard',true,null,true,true,gun),ctx={},policy=gun==='f'?'fire':'fusion';
 let lastUpgrade=-3,firstBoss=null,firstBuild=null,menus=0,stalled=null,firstDamage=null,maxQuiet=0,quiet=0,bossStart=null;const sites=new Map(),cells=new Set();
 for(let tick=0;tick<30000&&s.t<180&&s.stage!=='holdout'&&s.phase!=='result';tick++){
  for(const n of s.sites)if(n.state==='done'&&!sites.has(n.id))sites.set(n.id,Number(s.t.toFixed(2)));
  if(s.phase==='choice'){
   let candidates=s.choices.filter(c=>growthCost(c)<=growthBudget(s)||s.choice.type!=='level');
   const forced=s.choice.type==='coast-boss'?candidates.find(c=>c.id==='coast:break'):s.choice.type==='assembly'?candidates.find(c=>c.id===(gun==='f'?'evolve:f':'fusion:h:r')):null;
   const c=forced||candidates.sort((a,b)=>priority(s,b,policy)-priority(s,a,policy))[0];
   if(!c){action(s,'defer-upgrade');continue;}
   const args={branch:c.weapon==='s'?'flechette':c.weapon==='f'?'trail':c.weapon==='r'?'homing':'ricochet',doctrine:'reserve'};
   if(c.kind==='gun'&&s.weapons.length>=3)args.slot=0;if(c.kind==='module'&&s.modules.length>=4&&!moduleRank(s,c.module))args.slot=0;
   if(!choose(s,c.id,args)){stalled={type:s.choice.type,card:c.id,t:s.t};break;}menus++;continue;
  }
  if(!firstBuild&&s.stats.completedBuild)firstBuild=Number(s.t.toFixed(2));
  if(!firstBoss&&s.stage==='boss'){firstBoss=Number(s.t.toFixed(2));bossStart={hp:s.player.hp,level:s.level,sites:[...sites.keys()],weapons:s.weapons.map(w=>[w.id,w.level,w.evolved||w.fusion||null]),modules:structuredClone(s.modules)};}
  const p=s.player,b=s.boss,passive=route==='idle';
  if(!passive){
   const wanted=assemblyOptions(s).find(c=>c.id===(gun==='f'?'evolve:f':'fusion:h:r'));
   if(wanted){action(s,'gear');continue;}
   if(s.pendingLevels>=2&&s.t-lastUpgrade>=3){lastUpgrade=s.t;if(action(s,'upgrade'))continue;}
   const imminent=s.hazards.some(h=>!h.hit&&h.timer<.4&&(h.lane?Math.abs(h.x-p.x)<h.w/2+18:distance(h,p)<h.r+24));
   if((imminent||s.stage==='boss'&&b.mode==='windup'&&b.timer<.4||s.enemies.filter(e=>!e.dead&&distance(e,p)<50).length>=3)&&p.dashCd<=0)action(s,'dash');
   if(p.charge>=60&&(s.stage==='boss'||s.enemies.filter(e=>!e.dead&&distance(e,p)<200).length>=5))action(s,'skill');
  }
  let goal={x:800,y:350},target=null;
  if(s.stage==='boss'){
   if(b.mode==='recover'){const a=b.body+Math.PI;goal={x:b.x+Math.cos(a)*160,y:b.y+Math.sin(a)*160};}
   else {const a=Math.atan2(p.y-b.y,p.x-b.x)+.3;goal={x:b.x+Math.cos(a)*210,y:b.y+Math.sin(a)*210};}
   const pending=s.hazards.filter(h=>!h.hit&&!h.lane);
   if(pending.some(h=>distance(h,p)<h.r+24)){const safe=Array.from({length:12},(_,i)=>({x:p.x+Math.cos(i*Math.PI/6)*100,y:p.y+Math.sin(i*Math.PI/6)*100})).filter(g=>free(s,g.x,g.y)&&!pending.some(h=>distance(g,h)<h.r+30));if(safe.length)goal=safe.sort((a,b)=>distance(a,goal)-distance(b,goal))[0];}
  }else if(route==='orbit'||passive)goal={x:800+Math.cos(s.t*.65)*200,y:800+Math.sin(s.t*.65)*190};
  else{
   const left=s.sites.filter(n=>route==='tour'?n.state==='waiting':n.state!=='done'),limit=route==='one'?1:['all','tour','truck-first','armory-first'].includes(route)?99:0;
   if(sites.size<limit)target=(route==='truck-first'?left.find(n=>n.id==='supply-b'):route==='armory-first'?left.find(n=>n.id==='arsenal'):null)||left.find(n=>n.opening)||left.find(n=>n.coastApproach===gun)||left[0];
   if(target){goal=target;if(target.state==='active'){const a=s.t*.8;goal={x:target.x+Math.cos(a)*90,y:target.y+Math.sin(a)*90};}}
   const item=interaction(s);
   if(item?.id==='site-engage'&&item.site.id===target?.id||item?.id==='boss'&&!target){action(s,'interact');continue;}
  }
  if(!passive){const xp=s.gems.filter(g=>distance(g,p)<140).sort((a,b)=>distance(a,p)-distance(b,p))[0];if(s.stage==='field'&&route!=='tour'&&!process.env.RIFT_NO_XP_DETOUR&&xp)goal=xp;}
  goal={x:Math.max(70,Math.min(1530,goal.x)),y:Math.max(70,Math.min(1130,goal.y))};
  const v=passive?{x:0,y:0}:movement(s,goal,ctx,s.stage!=='boss');
  step(s,1/60,v,combatFraming(s,390,844).spawnView);
  if(s.stats.damageTaken&&!firstDamage)firstDamage=Number(s.t.toFixed(2));cells.add(Math.floor(p.x/200)+':'+Math.floor(p.y/200));
  if(s.enemies.some(e=>!e.dead&&distance(p,e)<400)||s.boss.active)quiet=0;else{quiet+=1/60;maxQuiet=Math.max(maxQuiet,quiet);}
 }
 return {seed,gun,route,profile:'oracle: full state, exact per-tick controls; no human pacing claim',xpDetours:!process.env.RIFT_NO_XP_DETOUR,t:+s.t.toFixed(2),stage:s.stage,phase:s.phase,hp:+s.player.hp.toFixed(1),damage:s.stats.damageTaken,kills:s.stats.kills,score:s.stats.score,firstBoss,bossStart,firstBuild,level:s.level,completed:s.stats.completedBuild,sites:[...sites],convoyMissed:!!s.stats.coastConvoyMissed,choices:s.stats.choices,posts:s.sites.map(n=>({id:n.id,state:n.state,alive:s.enemies.filter(e=>!e.dead&&e.siteId===n.id).length,maxDistance:Math.max(0,...s.enemies.filter(e=>!e.dead&&e.siteId===n.id).map(e=>distance(e,n)))})),weapons:s.weapons.map(w=>[w.id,w.level,w.evolved||w.fusion||null]),modules:s.modules,menus,firstDamage,maxQuiet:+maxQuiet.toFixed(2),cells:cells.size,bossHp:s.boss.hp,stalled};
}
for(const seed of [27,71,109])for(const gun of ['f','r'])for(const route of (process.env.RIFT_ROUTES?.split(',')||['rush','one','all','tour','orbit','idle','truck-first','armory-first'])){const r=probe(seed,gun,route);reports.push(r);console.log(JSON.stringify(r));}
await writeFile(process.argv[2]||'/tmp/rift-route-report.json',JSON.stringify(reports,null,2));
