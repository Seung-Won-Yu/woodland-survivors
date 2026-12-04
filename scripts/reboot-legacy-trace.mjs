import {step,choose,action,snapshot,restore} from '../src/reboot/model.js';
import {combatFraming} from '../src/reboot/framing.js';
import {priority} from './reboot-pilot.mjs';
export function legacyTrace(raw){
 const s=restore(raw);let last=-3;
 for(let i=0;i<30000&&s.t<90&&s.phase!=='result';i++){
  if(s.phase==='choice'){
   const card=s.choices.find(c=>c.id==='coast:break')||[...s.choices].sort((a,b)=>priority(s,b,'fire')-priority(s,a,'fire'))[0];
   const slot=s.weapons.findIndex(w=>!w.evolved&&!w.fusion);
   if(!choose(s,card.id,{branch:card.weapon==='f'?'trail':card.weapon==='r'?'homing':'ricochet',slot:card.kind==='gun'&&s.weapons.length>=3?slot:undefined,doctrine:'reserve'})){action(s,'defer-upgrade');}
   continue;
  }
  if(s.pendingLevels>=2&&s.t-last>=3){last=s.t;if(action(s,'upgrade'))continue;}
  action(s,'skill');const a=s.t*.65,goal={x:800+Math.cos(a)*190,y:800+Math.sin(a)*170};
  step(s,1/60,{x:goal.x-s.player.x,y:goal.y-s.player.y},combatFraming(s,390,844).spawnView);
 }
 return snapshot(s);
}
