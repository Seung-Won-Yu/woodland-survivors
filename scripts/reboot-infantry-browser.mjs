// Same prepared field, real held touch, normal clock. Only the before renderer is substituted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
assert.ok(process.env.RIFT_PLAYWRIGHT_MODULE&&process.env.RIFT_CHROMIUM_EXECUTABLE&&process.env.RIFT_RENDER_BEFORE);
const {chromium}=await import(pathToFileURL(resolve(process.env.RIFT_PLAYWRIGHT_MODULE)).href);
const before=await readFile(process.env.RIFT_RENDER_BEFORE,'utf8');
const fixture=JSON.parse(await readFile(process.env.RIFT_INFANTRY_FIXTURE||'scripts/fixtures/reboot-b97-flame-field.json'));
const out=resolve(process.env.RIFT_QA_OUTPUT||'output/playwright/rift-infantry'),base=process.argv[2]||'http://127.0.0.1:5200/';
const trials=Number(process.env.RIFT_TRIALS||5),cpuRate=Number(process.env.RIFT_CPU_RATE||4),window=15;
assert.ok(Number.isSafeInteger(trials)&&trials>0&&trials<=10);assert.ok(cpuRate>=1&&cpuRate<=8);
await mkdir(out,{recursive:true});
const stateHash=raw=>{const state=JSON.parse(raw);delete state.runId;return createHash('sha256').update(JSON.stringify(state)).digest('hex');};
const rows=[],browser=await chromium.launch({headless:true,executablePath:process.env.RIFT_CHROMIUM_EXECUTABLE});
try{
 for(let trial=1;trial<=trials;trial++)for(const variant of trial%2?['before','after']:['after','before']){
  const errors=[],context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/src/reboot/main.js*',async route=>{
   const response=await route.fetch(),source=await response.text();
   assert.ok(source.includes('function frame(now){')&&source.includes(' const starting=firstBattleFrame;'));
   const body=source.replace('()=>crypto.getRandomValues(new Uint32Array(1))[0]',`()=>${fixture.seed}`).replace('function frame(now){',"Object.defineProperty(globalThis,'qaRun',{get:()=>run});globalThis.qaTicks=0;globalThis.qaFrames=[];\nfunction frame(now){")
    .replace(' const starting=firstBattleFrame;',`if(!globalThis.qaPrepared){run=restore({...${JSON.stringify(fixture)},runId:run.runId});globalThis.qaPrepared=true;} const starting=firstBattleFrame;`)
    .replace("if(!starting&&run.phase==='playing'&&!busy&&!pending)","if(!globalThis.qaStarted)accumulator=0;if(globalThis.qaStarted&&!globalThis.qaDone&&!starting&&run.phase==='playing'&&!busy&&!pending)")
    .replace("while(accumulator>=1/60&&run.phase==='playing')","while(accumulator>=1/60&&run.phase==='playing'&&globalThis.qaTicks<900)")
    .replace('step(run,1/60,input,renderer.view());','step(run,1/60,input,renderer.view());globalThis.qaTicks++;')
    .replace(' const entry=fieldEntry(run);',"if(globalThis.qaStarted&&!globalThis.qaDone){globalThis.qaFrames.push({wall:now,t:run.t,ticks:globalThis.qaTicks});if(globalThis.qaTicks===900){globalThis.qaDone=true;globalThis.qaEndState=JSON.stringify(run);}} const entry=fieldEntry(run);");
   await route.fulfill({response,body});
  });
  if(variant==='before')await context.route('**/src/reboot/render.js*',async route=>{
   const response=await route.fetch();await route.fulfill({response,body:before});
  });
  await page.goto(base);await page.locator('.launch-dock [data-action=launch]').tap();
  await page.locator('#stick').waitFor({state:'visible'});
  const input=await context.newCDPSession(page);await input.send('Emulation.setCPUThrottlingRate',{rate:cpuRate});
  const box=await page.locator('#stick').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});
  await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x+32,y:y-6.4}]});
  const initial=await page.evaluate(()=>JSON.stringify(qaRun)),initialState=JSON.parse(initial);
  const start={t:initialState.t,x:initialState.player.x,y:initialState.player.y};
  await page.evaluate(()=>{globalThis.qaStarted=true;});
  await page.waitForFunction(()=>globalThis.qaDone,null,{timeout:45000});
  const read=await page.evaluate(()=>({raw:globalThis.qaEndState,frames:globalThis.qaFrames.filter(f=>f.ticks>0)})),state=JSON.parse(read.raw);
  const end={t:state.t,x:state.player.x,y:state.player.y,hp:state.player.hp,kills:state.stats.kills,frames:read.frames};
  await input.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  const gaps=end.frames.slice(1).map((f,i)=>f.wall-end.frames[i].wall).sort((a,b)=>a-b);
  assert.ok(Math.abs(end.t-start.t-window)<1e-7);assert.ok(Math.hypot(end.x-start.x,end.y-start.y)>100);assert.deepEqual(errors,[]);
  rows.push({trial,variant,startHash:stateHash(initial),endHash:stateHash(read.raw),start,end:{t:end.t,x:end.x,y:end.y,hp:end.hp,kills:end.kills},frames:gaps.length,
   median:gaps[Math.floor(gaps.length*.5)],p95:gaps[Math.floor(gaps.length*.95)],errors});
  await page.screenshot({path:resolve(out,`${trial}-${variant}.png`)});await context.close();
  const pair=rows.filter(r=>r.trial===trial);if(pair.length===2){assert.equal(pair[0].startHash,pair[1].startHash,'Start state differs');assert.equal(pair[0].endHash,pair[1].endHash,'900-step workload differs');}
 }
}finally{
 await browser.close();await writeFile(resolve(out,'report.json'),JSON.stringify({base,fixtureRevision:fixture.balanceRevision,cpuRate,
  scope:'prepared mature field,390x844; model held until actual touch vector(32,-6.4) is set, then900 normal-clock steps=15game seconds; start/end state hashes, excluding only runId ownership identity, must match each pair; no repeated full-state reads/PNG/video in measurement; alternating trial order; not natural growth, physical phone/GPU or human difficulty evidence',rows},null,2));
}
const bands=['before','after'].map(variant=>{const values=rows.filter(r=>r.variant===variant).map(r=>r.p95);return{variant,n:values.length,min:Math.min(...values),max:Math.max(...values)};});
console.log(JSON.stringify({bands}));
for(let trial=1;trial<=trials;trial++){
 const before=rows.find(r=>r.trial===trial&&r.variant==='before'),after=rows.find(r=>r.trial===trial&&r.variant==='after');
 assert.ok(after.p95<=before.p95*1.1+.2,`Trial${trial}: after-render p95 regresses beyond10% plus.2ms tolerance.`);
}
if(process.env.RIFT_FRAME_TARGET_MS)assert.ok(bands[1].max<=Number(process.env.RIFT_FRAME_TARGET_MS),'After-render p95 exceeds the requested frame target.');
