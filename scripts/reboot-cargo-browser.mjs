// Normal-clock integration probe. The controller reads full state: this is an oracle, not a player.
// Requires explicit Playwright module and headless-shell paths; never launches system Chrome.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {intent} from './reboot-sortie-probe.mjs';
import {priority} from './reboot-pilot.mjs';
import {armoredRaidParts,assemblyOptions,interaction} from '../src/reboot/model.js';
import {buildPaths,moduleRank,distance,blastContactRadius} from '../src/reboot/content.js';
import {canUseSkill} from '../src/reboot/operator.js';
import {researchProofProgress} from '../src/reboot/campaign.js';
import {raidCargoDetails} from '../src/reboot/raid-cargo.js';

assert.ok(process.env.RIFT_PLAYWRIGHT_MODULE,'Set RIFT_PLAYWRIGHT_MODULE to an installed Playwright module.');
assert.ok(process.env.RIFT_CHROMIUM_EXECUTABLE,'Set RIFT_CHROMIUM_EXECUTABLE to an installed Chromium headless shell.');
const {chromium}=await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const cargo=process.env.RIFT_CARGO||'coil',seed=Number(process.env.RIFT_SEED||71);
const contract=process.env.RIFT_CONTRACT||'armored',startingGun=process.env.RIFT_STARTING_GUN||'f';
const proof=process.env.RIFT_RESEARCH_PROOF||null;
const earned=process.env.RIFT_PROFILE_REPORT?JSON.parse(await readFile(process.env.RIFT_PROFILE_REPORT,'utf8')).purchased:null;
if(proof){assert.ok(earned?.research.includes(proof)&&earned.trials.includes(proof),'Proof runs require the actually purchased profile from a completed browser report.');}
const base=process.argv[2]||'http://127.0.0.1:4200/';
const folder=resolve(process.env.RIFT_QA_OUTPUT||`output/playwright/rift-195-${cargo}`);
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.RIFT_CHROMIUM_EXECUTABLE});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[],samples=[],menus=[],stages=[],ctx={};
let page,input,state,plan,branchCommitment=null,armory,completed,outcome,pursuit=null,proofEquipped=null,held=false,secured=false,lastUpgrade=-10,nextSample=0,lastStage='',lastLive=0,unexpectedPlans=0;
const file=(name,extension='png')=>resolve(folder,`${name}.${extension}`);
const read=()=>page.evaluate(()=>JSON.parse(JSON.stringify(globalThis.riftQA)));
const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('operation-rift-profile-v2')));
async function stop(){
 if(held)await input.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 held=false;
}
async function tap(selector){
 await stop();
 const button=page.locator(selector).first();
 if(!await button.isVisible()||!await button.isEnabled())return false;
 const box=await button.boundingBox();if(!box)return false;
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await page.waitForTimeout(70);
 return true;
}
async function move(vector){
 if(held&&!await page.locator('#stick').evaluate(n=>n.classList.contains('active')))await stop();
 const box=await page.locator('#stick').boundingBox();if(!box)return;
 const length=Math.hypot(vector.x,vector.y)||1;
 await input.send('Input.dispatchTouchEvent',{type:held?'touchMove':'touchStart',touchPoints:[{id:1,x:box.x+box.width/2+vector.x/length*33,y:box.y+box.height/2+vector.y/length*33}]});
 held=true;
}
const committed=s=>plan&&(secured||s.raid?.state==='success');
const targetPath=s=>committed(s)?plan.path:startingGun==='r'?'fusion:h:r':'evolve:f';
function score(s,c){
 if(proof){if(c.module===proof&&c.trial)return 1000;if(proof==='thermal'&&c.module==='coil'&&!moduleRank(s,'coil'))return 700;}
 if(committed(s)){
  if(c.kind==='module'&&c.module===plan.module&&moduleRank(s,c.module)<plan.rank)return 600;
  if(c.kind==='rank'&&plan.path.split(':').slice(1).includes(c.weapon))return 500;
 }
 if(c.kind==='gun'&&['h','r'].includes(c.weapon)&&!s.weapons.some(w=>w.id===c.weapon))return 400;
 return priority(s,c,startingGun==='r'?'fusion':'fire');
}
try{
 if(earned)await context.addInitScript(p=>localStorage.setItem('operation-rift-profile-v2',JSON.stringify(p)),earned);
 await context.route('**/src/reboot/main.js*',async route=>{
  const response=await route.fetch();
  const source=(await response.text()).replace('()=>crypto.getRandomValues(new Uint32Array(1))[0]',`()=>${seed}`)
   .replace('function frame(now){',"Object.defineProperty(globalThis,'riftQA',{get:()=>run});\nfunction frame(now){");
  await route.fulfill({response,body:source});
 });
 page=await context.newPage();input=await context.newCDPSession(page);
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 process.on('SIGTERM',()=>context.close());
 await page.goto(base);await page.locator(`[data-field-starter=${startingGun}]`).click();
 await page.locator('.launch-dock [data-action=launch]').click();await page.locator('#controls').waitFor({state:'visible'});
 for(const deadline=Date.now()+420000;Date.now()<deadline;){
  state=await read();if(!state){await page.waitForTimeout(80);continue;}
  assert.equal(state.seed,seed);assert.deepEqual(errors,[]);
  if(Date.now()-lastLive>=5000){lastLive=Date.now();await writeFile(file('live','json'),JSON.stringify({t:state.t,phase:state.phase,ui:await page.locator('#ui').innerText()}));}
  if(plan&&state.raid?.state==='success'&&moduleRank(state,plan.module)>=plan.rank)secured=true;
  if(state.raid?.state==='active'&&!pursuit)pursuit={t:state.t,from:{x:state.player.x,y:state.player.y},last:{x:state.player.x,y:state.player.y},traveled:0,route:state.raid.route};
  if(pursuit&&!pursuit.end){pursuit.traveled+=distance(pursuit.last,state.player);pursuit.last={x:state.player.x,y:state.player.y};if(state.raid?.state!=='active')pursuit.end={t:state.t,state:state.raid?.state,hp:state.player.hp};}
  if(state.phase==='result')break;
  if(await page.locator('body.is-saving').count()){await stop();await page.waitForTimeout(80);continue;}
  if(proof&&moduleRank(state,proof)&&!proofEquipped){proofEquipped={t:state.t,module:proof,modules:state.modules,exploration:!!state.operation.exploration};await page.screenshot({path:file('research-equipped')});}
  const proven=proof&&researchProofProgress(state,proof)?.done;
  if(proof&&proven&&state.phase==='playing'){
   await tap('#pause');await page.locator('[data-action=retreat]').tap();await page.locator('[data-action=retreat-confirm]').tap();
   await page.waitForFunction(()=>riftQA.phase==='result');state=await read();break;
  }
  if(await page.locator('[data-branch]').count()){
   await stop();const promised=branchCommitment&&page.locator(`[data-branch=${branchCommitment.id}]`);
   if(promised&&await promised.count())await promised.tap();
   else await page.locator('[data-branch=trail],[data-branch=homing],[data-branch=ricochet],[data-branch=flechette]').first().tap();
   await page.waitForTimeout(150);continue;
  }
  if(await page.locator('[data-slot]').count()){
   await stop();const empty=page.locator('[data-slot=empty]');
   if(await empty.count())await empty.tap();
   else{const slot=state.weapons.findIndex(w=>!w.evolved&&!w.fusion&&w.id==='s');
    if(slot>=0&&await page.locator(`[data-slot="${slot}"]`).count())await page.locator(`[data-slot="${slot}"]`).tap();
    else await page.locator('[data-action=choice-back]').tap();
   }
   await page.waitForTimeout(150);continue;
  }
  if(state.phase==='choice'){
   await stop();
   if(!proof&&state.choice.type==='armory'&&state.operation.region===0&&!state.raidUsed){
    if(await page.locator('[data-action=raid-menu]').count()){
     const parts=armoredRaidParts(state);plan=contract==='armored'?parts.find(p=>p.module===cargo):null;
     branchCommitment=plan&&raidCargoDetails(state,plan).requiredBranch;
     armory={t:state.t,hp:state.player.hp,weapons:state.weapons,modules:state.modules,parts};
     if(contract==='armored')assert.ok(plan,`Naturally reached armory has no ${cargo} cargo: ${JSON.stringify(parts)}`);
     await page.screenshot({path:file('armory')});await page.locator('[data-action=raid-menu]').tap();continue;
    }
    if(contract==='light'&&await page.locator('[data-action="raid:light"]').count()){
     armory.brief=await page.locator('.raid-brief').innerText();await page.screenshot({path:file('pursuit-brief')});
     await page.locator('[data-action="raid:light"]').tap();await page.waitForFunction(()=>riftQA.raid?.state==='active'&&riftQA.phase==='playing');continue;
    }
    if(await page.locator('[data-raid-cargo]').count()){
     await page.locator(`[data-raid-cargo=${cargo}]`).tap();await page.screenshot({path:file('cargo-selected')});
     await page.locator(`[data-action="raid:armored:${cargo}"]`).tap();
     await page.waitForFunction(()=>riftQA.raid?.state==='active'&&riftQA.phase==='playing');continue;
    }
    if(await page.locator('[data-action="raid:armored"]').count()){
     await page.locator('[data-action="raid:armored"]').tap();
     if(armory.parts.length===1)await page.waitForFunction(()=>riftQA.raid?.state==='active');continue;
    }
   }
   const choices=[];
   for(const card of state.choices){
    const button=page.locator(`[data-choice="${card.id}"]`).first();
    if(await button.count()&&await button.isVisible()&&await button.isEnabled()
     &&!(card.kind==='gun'&&state.weapons.length>=3&&!state.weapons.some(w=>w.id==='s'&&!w.evolved&&!w.fusion)))choices.push(card);
   }
   let card;
   if(state.choice.type==='assembly')card=choices.find(c=>c.id===targetPath(state))||choices.find(c=>c.id==='back');
   if(state.choice.type==='coast-boss')card=choices.find(c=>c.id==='coast:break');
   card||=choices.sort((a,b)=>score(state,b)-score(state,a))[0];
   if(!card){if(await tap('[data-action=defer-upgrade]'))continue;throw Error(`No actionable ${state.choice.type} menu`);}
   menus.push({t:state.t,type:state.choice.type,id:card.id,...(card.trial?{trial:true}:{})});await page.locator(`[data-choice="${card.id}"]`).first().tap();await page.waitForTimeout(150);continue;
  }
  if(state.phase==='paused'){
   if(await page.locator('[data-action=plan-close]').count()){unexpectedPlans++;await tap('[data-action=plan-close]');}
   else await tap('[data-action=continue]');
   continue;
  }
  if(pursuit&&state.raid?.state==='active'&&!pursuit.captured&&state.t-pursuit.t>=2){pursuit.captured=true;await page.screenshot({path:file('pursuit-active')});}
  const stage=state.operation.region+':'+state.stage;
  if(stage!==lastStage){lastStage=stage;ctx.path=null;stages.push({stage,t:state.t,hp:state.player.hp});console.log(JSON.stringify(stages.at(-1)));await page.screenshot({path:file(stage.replace(':','-'))});}
  if(state.t>=nextSample){samples.push({t:state.t,hp:state.player.hp,stage,level:state.level,kills:state.stats.kills,raid:state.raid?.state,weapons:state.weapons.map(w=>({id:w.id,level:w.level,evolved:w.evolved,fusion:w.fusion})),modules:state.modules});nextSample+=15;console.log(JSON.stringify(samples.at(-1)));}
  const goal=targetPath(state),path=buildPaths(state).find(p=>p.id===goal),pair=goal.split(':').slice(1);
  if((secured||contract==='light')&&!completed&&(path?.complete||goal.startsWith('fusion:')&&state.weapons.some(w=>w.fusion&&[w.id,w.fusion.secondary].every(id=>pair.includes(id))))){
   completed={t:state.t,kills:state.stats.kills,hp:state.player.hp};await page.screenshot({path:file('build')});
  }
  if(completed&&!completed.after15&&state.t-completed.t>=15){completed.after15={t:state.t,kills:state.stats.kills-completed.kills,hp:state.player.hp};await page.screenshot({path:file('build-15')});}
  if(assemblyOptions(state).some(c=>c.id===targetPath(state))&&await tap('#gear'))continue;
  if(state.pendingLevels>=2&&state.t-lastUpgrade>=3&&await page.locator('#field-upgrade:visible:not(:disabled)').count()){
   lastUpgrade=state.t;if(await tap('#field-upgrade'))continue;
  }
  const movePlan=intent(state,proof?'all':'armory-last',new Set(state.sites.filter(n=>n.state==='done').map(n=>n.id)),ctx,true);
  const item=interaction(state),p=state.player;
  if(item&&(item.id==='extract'&&(!completed||completed.after15)||item.id==='field-kit'||item.id==='site-engage'&&item.site.id===movePlan.target?.id||item.id==='boss'&&!movePlan.target)){
   if(await tap('#interact'))continue;
  }
  if(p.dashCd<=0&&(state.hazards.some(h=>!h.hit&&h.timer<.4&&(h.lane?Math.abs(h.x-p.x)<h.w/2+24:distance(h,p)<blastContactRadius(h)+25))||state.enemies.filter(e=>!e.dead&&distance(e,p)<50).length>=3))await tap('#dash');
  if(canUseSkill(state)&&(state.stage==='boss'||state.enemies.filter(e=>!e.dead&&distance(e,p)<200).length>=5))await tap('#skill');
  await move(movePlan.move);await page.waitForTimeout(180);
 }
 await stop();assert.equal(state.phase,'result','Controller deadline reached before a result.');
 outcome={base,cargo,contract,startingGun,seed,scope:'fresh 390x844 normal-clock CDP touch; full-state oracle; no HP/gear/XP/time mutations; same intention policy, wall-clock inputs not identical',armory,plan,branchCommitment,pursuit,secured,completed,stages,samples,menus,unexpectedPlans,errors,result:state.result,t:state.t,hp:state.player.hp,stats:state.stats};
 await page.screenshot({path:file('return')});outcome.settled=await profile();
 if(proof){
  outcome.scope+='; restored the completed report purchased profile without changing credits/research; ordinary free-exploration dispatch';outcome.proofEquipped=proofEquipped;
  assert.ok(proofEquipped);assert.ok(menus.some(m=>m.id===`module:${proof}`&&m.trial));
  assert.ok(outcome.settled.recent[0].researchProven.includes(proof));assert.equal(outcome.settled.recent[0].creditBreakdown.trial,120);
  assert.ok(!outcome.settled.trials.includes(proof));
 }else if(state.result?.won){
  const expected=plan?plan.path.startsWith('fusion:')?'shrapnel':plan.path==='evolve:f'?'thermal':'medic'
   :startingGun==='r'&&outcome.settled.milestones.shrapnel?'shrapnel':startingGun==='f'&&outcome.settled.milestones.thermal?'thermal':'medic';
  const research=expected;
  assert.equal(outcome.settled.milestones[research],true,`Actual boss kills did not unlock ${research}.`);
  await page.locator('[data-action=home][data-target=research]').click();
  await page.locator(`[data-research=${research}]:not(:disabled)`).click();
  await page.waitForFunction(id=>JSON.parse(localStorage.getItem('operation-rift-profile-v2')).research.includes(id),research);
  outcome.purchased=await profile();assert.equal(outcome.purchased.credits,outcome.settled.credits-(research==='medic'?300:350));
  await page.locator('[data-tab=mission]').click();await page.locator('.launch-dock [data-action=launch]').click();
  await page.waitForFunction(()=>riftQA.phase==='playing'&&riftQA.t<2);
  const next=await read();outcome.relaunch={seed:next.seed,trials:next.trials,exploration:!!next.operation.exploration,weapons:next.weapons.map(w=>w.id),modules:next.modules};
  assert.notEqual(next.seed,seed);assert.ok(next.operation.exploration);assert.ok(next.trials.includes(research));assert.deepEqual(next.modules,[]);
  await page.screenshot({path:file('research-relaunch')});
 }
 console.log(JSON.stringify({event:'end',cargo,result:state.result,completed,relaunch:outcome.relaunch}));
}catch(error){
 if(page&&!page.isClosed())await page.screenshot({path:file('failure')}).catch(()=>{});
 outcome={...outcome,error:error.stack,state,plan,armory,secured,completed,stages,samples,menus,unexpectedPlans,errors};throw error;
}finally{
 await context.close();await browser.close();await writeFile(file('report','json'),JSON.stringify(outcome,null,2));
}
