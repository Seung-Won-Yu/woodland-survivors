import {GUNS,RULES,isCapturedTurret} from './content.js';

export const isGrowthDraft=s=>!!s.operation?.roaming&&s.choice?.type==='level';
export const growthBudget=s=>s.pendingLevels+(isGrowthDraft(s)?1:0);
export const growthCost=card=>card.growthCost??1;

export function milestoneUpgrade(weapon){
 if(!weapon||weapon.evolved||weapon.fusion||isCapturedTurret(weapon)||weapon.level>=6)return null;
 const level=weapon.level<4?4:6;
 return {growthLevel:level,growthCost:Math.min(2,level-weapon.level)};
}

export function validMilestoneCard(s,card){
 const weapon=s.weapons.find(w=>w.id===card.weapon&&!w.fusion),expected=milestoneUpgrade(weapon);
 if(card.growthLevel===undefined&&card.growthCost===undefined){
  // An already-open offer from an earlier ruleset keeps its original one-point price.
  return !([RULES.balanceRevision,'b96-light-interception','b95-scatter-discovery','b94-open-research-sorties','b93-moving-coast-supply','b92-local-garrisons','b91-milestone-investments'].includes(s.balanceRevision)&&isGrowthDraft(s)&&card.kind==='rank'
   &&expected&&card.coastLevel===undefined&&card.railLevel===undefined);
 }
 return isGrowthDraft(s)&&card.kind==='rank'&&card.id===`rank:${card.weapon}`&&!!GUNS[card.weapon]
  &&card.coastLevel===undefined&&card.railLevel===undefined&&card.railDonor===undefined
  &&!!expected&&card.growthLevel===expected.growthLevel&&card.growthCost===expected.growthCost;
}
