import {regionLayout} from './campaign.js';
import {RULES} from './content.js';

export const COAST_CONVOY={speed:90,exitInset:70,pickup:140};
export const movingCoastSupply=s=>!!s.operation?.exploration&&s.operation.region===0
 &&[RULES.balanceRevision,'b96-light-interception','b95-scatter-discovery','b94-open-research-sorties','b93-moving-coast-supply'].includes(s.balanceRevision);
export function convoyRoute(s){
 const start=regionLayout(s.seed).sites.find(n=>n.id==='supply-b');
 const direction=start.x<800?1:-1,exitX=direction>0?1600+COAST_CONVOY.exitInset:-COAST_CONVOY.exitInset;
 return {x:start.x,y:start.y,direction,exitX,seconds:Math.abs(exitX-start.x)/COAST_CONVOY.speed};
}
export function coastConvoy(s,site=s.sites.find(n=>n.id==='supply-b')){
 if(!movingCoastSupply(s)||!site||site.id!=='supply-b')return null;
 const route=convoyRoute(s),moving=site.state==='waiting'||site.state==='active';
 return {...route,moving,remaining:Math.max(0,route.seconds-s.operation.regionTime),site};
}
export function validConvoyState(s){
 if(!movingCoastSupply(s))return true;
 const route=convoyRoute(s),site=s.sites.find(n=>n.id==='supply-b');
 if(s.stats.coastConvoyMissed!==undefined&&s.stats.coastConvoyMissed!==true)return false;
 if(!site)return s.stats.coastConvoyMissed===true&&s.operation.regionTime>=route.seconds;
 if(s.stats.coastConvoyMissed)return false;
 const stopped=site.state==='ready'||site.state==='done';
 if(stopped&&s.enemies.some(e=>!e.dead&&e.siteId===site.id))return false;
 const time=stopped?site.convoyStoppedAt:s.operation.regionTime;
 if(stopped&&(!Number.isFinite(time)||time<0||time>s.operation.regionTime||time>route.seconds))return false;
 if(!stopped&&site.convoyStoppedAt!==undefined)return false;
 return site.y===route.y&&Number.isFinite(site.x)
  &&Math.abs(site.x-(route.x+route.direction*COAST_CONVOY.speed*time))<.05;
}
