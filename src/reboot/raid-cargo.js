import {buildPaths,canReplaceModule,moduleRank,GUNS,RULES,isCapturedTurret} from './content.js';

// Preview the promised rank, not a loot roll. The pursuit and reward still use model actions.
export function raidCargoDetails(s,part){
 if(!part)return null;
 const modules=s.modules.map(m=>({...m}));
 let slot=modules.findIndex(m=>m.id===part.module);
 if(slot<0)slot=modules.length<4?modules.length:modules.findIndex((_,i)=>canReplaceModule(s,part.module,i));
 if(slot<0)return null;
 modules[slot]={id:part.module,rank:part.rank};
 const path=buildPaths({...s,modules}).find(path=>path.id===part.path);
 if(!path)return null;
 const short=part.path.startsWith('evolve:')?`${part.path.split(':')[1].toUpperCase()} 진화`
  :part.path.startsWith('fusion:')?`${part.path.split(':').slice(1).join('+').toUpperCase()} 합체`:'열압 연계';
 const weapon=part.path.startsWith('evolve:')&&s.weapons.find(w=>w.id===part.path.split(':')[1]&&!w.fusion);
 const branches=weapon&&!weapon.branch&&!isCapturedTurret(weapon)?Object.keys(GUNS[weapon.id].branches):[];
 const allowed=branches.filter(id=>RULES.weapons[weapon.id].evolution.moduleByBranch[id].includes(part.module));
 const requiredBranch=allowed.length&&allowed.length<branches.length?{weapon:weapon.id,id:allowed[0],name:allowed.map(id=>GUNS[weapon.id].branches[id][0]).join(' 또는 ')}:null;
 const progress=[path.missing&&`${path.missing} 추가 필요`,requiredBranch&&`${requiredBranch.name} 분화 필요`].filter(Boolean).join(' · ');
 const need=path.complete?'장착하면 연계 발동':path.ready?'조립 가능 · 조율권 1개 사용'
  :path.status==='permit'?'재료 충족 · 조율권 1개 필요':progress;
 return {short,title:path.title,need,requiredBranch,current:moduleRank(s,part.module),rank:part.rank,replace:part.replace};
}
