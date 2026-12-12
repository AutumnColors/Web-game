'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const base='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
const status=page=>page.evaluate(()=>window.TwoSidedCascade.status());
const stepReady=(page,n)=>page.waitForFunction(n=>{
 const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n&&TwoSidedCascade.status().ready;
},n,{timeout:25000});
const next=page=>page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();
const previous=page=>page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();
expeditionTest(["two-sided-cascade-entry"],'Two-sided cascade opens, synchronizes and reverses two checkpoints on mobile',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'load'});
  await openExpedition(page,'#two-sided-cascade-entry');
  await page.waitForURL('**/?scenario=two-sided-cascade**',{waitUntil:'load'});
  const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());
  assert.deepEqual(errors,[],'prepared link has no page errors');
  assert.equal(cp.scenario.id,'two-sided-cascade');
  assert.equal(cp.scenario.frames.length,129);
  assert.equal(cp.cfg.mode,'ridges');
  assert.deepEqual((await status(page)).parameter,cp.scenario.frames[0].at);
  assert.equal(await page.evaluate(()=>window.birthPrepareStepPreview()),true);
  await stepReady(page,0);assert.equal((await status(page)).generation,'0 · cusp');assert.deepEqual((await status(page)).multiplier,[1,0]);
  const hide=page.getByRole('button',{name:'Hide Mandelbrot overlay'});await hide.click();assert.equal((await status(page)).collapsed,true);
  await next(page);await stepReady(page,1);
  assert.deepEqual((await status(page)).parameter,cp.scenario.frames[1].at);
  assert.equal((await status(page)).K,cp.scenario.frames[1].K);assert.equal((await status(page)).landmark,false);assert.equal((await status(page)).label,'Angle 2.813°');assert.equal((await status(page)).collapsed,true);
  await page.getByRole('button',{name:'Show Mandelbrot overlay'}).click();assert.equal((await status(page)).collapsed,false);
  await next(page);await stepReady(page,2);assert.equal((await status(page)).generation,'1/32');
  await previous(page);await stepReady(page,1);assert.equal((await status(page)).label,'Angle 2.813°');
  await previous(page);await stepReady(page,0);
  assert.deepEqual((await status(page)).parameter,cp.scenario.frames[0].at);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

// Full/nightly test: check the actual shared scheduler across every checkpoint,
// including the junction and terminal frame, without expensive production resolution.
test('Two-sided cascade records all 129 discrete paired frames and ends normally',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:480,height:400},acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'?scenario=two-sided-cascade',{waitUntil:'load'});
  const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());
  assert.equal(cp.scenario.id,'two-sided-cascade');
  const frames=await page.evaluate(()=>{
   const s=ScenarioEngine.scenarios.find(s=>s.id==='two-sided-cascade');
   // Test-only orbit budget: preserve exact numerical parameters and metadata.
   for(const f of s.frames)f.iterations=96;
   if(!LabRecall.prepare(s.id))throw Error('Cannot prepare scenario');
   return s.frames.map(f=>({generation:f.generation,at:f.at,K:f.K}));
  });
  assert.equal(await page.evaluate(()=>window.birthLaunchCheckpoint(true)),true);
  await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle'&&!window.birthRecordingActive(),undefined,{timeout:240000});
  assert.equal((await status(page)).generation,'Feigenbaum');
  const json=await page.evaluate(async()=>{
   const link=document.querySelector('#birth-record-dock a[download]');
   if(!link?.href)throw Error('No recording JSON');
   return await (await fetch(link.href)).json();
  });
  assert.equal(json.completion,'completed');
  assert.equal(json.samples.length,129);
  assert.equal(json.intervalMs,600);
  assert.deepEqual(json.samples.map(x=>x.t),Array.from({length:129},(_,i)=>600*i));
  assert.deepEqual(json.samples.map(x=>({generation:x.evolution.frame.generation,at:[x.config.seed.re,x.config.seed.im],K:x.evolution.frame.K})),frames);
  assert.ok(json.samples.every(x=>x.image.startsWith('data:image/')));
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
