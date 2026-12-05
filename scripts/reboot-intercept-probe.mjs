import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {run,intent,visible} from './reboot-sortie-probe.mjs';
import {restore,action,step} from '../src/reboot/model.js';
import {combatFraming} from '../src/reboot/framing.js';
import {distance,weaponStats,RULES} from '../src/reboot/content.js';

const dt=1/60,screen={w:390,h:844},precise={position:0};
const output=process.argv[2]||'output/playwright/rift-intercept-probe.json';
const captures=process.env.RIFT_ARMORY_INPUT?JSON.parse(await readFile(process.env.RIFT_ARMORY_INPUT,'utf8')):[];
if(!captures.length){
 for(const profile of(process.env.RIFT_PROFILES||'precise,human-limited').split(','))for(const seed of(process.env.RIFT_SEEDS||'27,71,109,214,411,701').split(',').map(Number))for(const gun of(process.env.RIFT_GUNS||'f,r').split(','))for(const route of(process.env.RIFT_ROUTES||'all,armory-last').split(',')){
  const record=run(seed,gun,route,profile,{capture:true,stopAtArmory:true});
  if(!record.firstArmory?.snapshot)throw Error('No natural armory snapshot: '+JSON.stringify({profile,seed,gun,route}));
  captures.push(record);
 }
 if(process.env.RIFT_ARMORY_OUTPUT)await writeFile(process.env.RIFT_ARMORY_OUTPUT,JSON.stringify(captures));
}
const rows=[];
for(const capture of captures)for(const policy of ['idle','chase']){
 const original=structuredClone(capture.firstArmory.snapshot);
 if(process.env.RIFT_USE_CURRENT==='1')original.balanceRevision=RULES.balanceRevision;
 const s=restore(original),start={t:s.t,hp:s.player.hp,x:s.player.x,y:s.player.y,kills:s.stats.kills,score:s.stats.score},ctx={};
 if(!action(s,'raid:light'))throw Error('Raid start rejected');
 let traveled=0,contactTime=0,nextSample=start.t,previous={...s.player},damage=0;
 const samples=[];
 while(s.phase==='playing'&&s.raid.state==='active'&&s.t-start.t<18){
  const input=policy==='idle'?{x:0,y:0}:intent(visible(s,precise),'all',new Set(),ctx,true).move;
  const hp=s.raid.target.hp;
  if(distance(s.player,s.raid.target)<=Math.max(...s.weapons.map(w=>weaponStats(w).range)))contactTime+=dt;
  step(s,dt,input,combatFraming(s,screen.w,screen.h).spawnView);
  traveled+=distance(previous,s.player);previous={...s.player};damage+=Math.max(0,hp-s.raid.target.hp);
  if(s.t>=nextSample){samples.push({t:s.t-start.t,hp:s.player.hp,courier:s.raid.target.hp,distance:distance(s.player,s.raid.target),x:s.player.x,y:s.player.y,nearby:s.enemies.filter(e=>!e.dead&&distance(e,s.player)<250).length});nextSample+=1;}
 }
 const row={seed:capture.seed,gun:capture.gun,route:capture.route,armoryProfile:capture.profile,policy,revision:s.balanceRevision,armory:{t:start.t,hp:start.hp,weapons:original.weapons.map(w=>({id:w.id,level:w.level,branch:w.branch,evolved:w.evolved,fusion:w.fusion})),modules:original.modules},routePoints:s.raid.route,outcome:s.raid.state,phase:s.phase,choice:s.choice?.type,seconds:s.t-start.t,hp:s.player.hp,damageTaken:start.hp-s.player.hp,courierDamage:damage,traveled,contactTime,kills:s.stats.kills-start.kills,score:s.stats.score-start.score,samples};rows.push(row);
 console.log(JSON.stringify({...row,armory:undefined,routePoints:undefined,samples:undefined}));
}
await mkdir(new URL('.',new URL(output,'file://'+process.cwd()+'/')),{recursive:true});
await writeFile(output,JSON.stringify({scope:'paired natural armory captures; coast light pursuit only, not whole-run win; idle no inputs; chase precise viewport-filtered movement only (no upgrades, dash or skill); origin armory profile labels how gear was acquired, not pursuit difficulty; no human calibration',dt,screen,rows},null,2));
