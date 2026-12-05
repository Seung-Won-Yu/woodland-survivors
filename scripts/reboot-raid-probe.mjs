// Same route/controller/budgets; only the first coast armory stake differs.
import {writeFile} from 'node:fs/promises';
import {run} from './reboot-sortie-probe.mjs';
const rows=[];
for(const profile of(process.env.RIFT_PROFILES||'precise,human-limited').split(','))for(const seed of(process.env.RIFT_SEEDS||'27,71,109,214,411,701').split(',').map(Number))for(const gun of(process.env.RIFT_GUNS||'f,r').split(','))for(const route of(process.env.RIFT_ROUTES||'all,armory-last').split(','))for(const raid of(process.env.RIFT_RAIDS||'keep,light,armored').split(',')){
 const row=run(seed,gun,route,profile,{raid,capture:process.env.RIFT_CAPTURE==='1'});rows.push(row);console.log(JSON.stringify({seed,gun,profile,route,raid,armory:row.firstArmory&&{t:row.firstArmory.t,hp:row.firstArmory.hp,part:row.firstArmory.automaticPart,alternatives:row.firstArmory.alternativePlans.map(p=>p.module+':'+p.path)},raidEnd:row.raidEnd,won:row.won,t:row.t,hp:row.hp,goalBuild:row.goalBuild,research:row.unlockedResearch,credits:row.credits,stalled:row.stalled}));
}
await writeFile(process.argv[2]||'/tmp/rift-raid-probe.json',JSON.stringify({scope:'first coast armory only; all-sites or armory-last route; identical seeds, choices, controller, dt1/60 and max360s; courier position/route/HP are map/HUD-known; human profile uncalibrated; alternativePlans are diagnostic queries only, not used to play',rows},null,2));
