'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const base='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
expeditionTest(["feigenbaum-two-directions-entry"],'Feigenbaum gallery opens native Julia, alternates bands and points, and reverses',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'load'});
  await openExpedition(page,'#feigenbaum-two-directions-entry');
  await page.waitForURL('**/?scenario=feigenbaum-two-directions',{waitUntil:'load'});
  const cp=await page.evaluate(()=>birthGetInitialCheckpoint());
  assert.deepEqual(errors,[],'prepared link has no page errors');
  assert.equal(cp.scenario.id,'feigenbaum-two-directions');
  assert.equal(cp.scenario.frames.length,15);
  assert.equal(cp.cfg.fractal,'julia');assert.equal(cp.cfg.juliaPower,2);assert.equal(cp.cfg.mode,'escape');
  assert.equal(cp.cfg.returnMap,null);assert.deepEqual(cp.cfg.seed,{re:cp.scenario.frames[0].at[0],im:0});
  assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
  const ready=i=>page.waitForFunction(i=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===i},i,{timeout:20000});
  const check=async i=>{
   await ready(i);
   const f=cp.scenario.frames[i],v=await page.evaluate(()=>{
    const c=FractalLab.cfg,w=FractalLab.view;
    return {seed:c.seed,mode:c.mode,width:w.w,angle:w.a,period:JuliaAlbumMarkers.cycle(c)?.period??null,bands:ChaoticBandOverlay.result(c).period??null};
   });
   assert.deepEqual(v.seed,{re:f.at[0],im:0});assert.equal(v.mode,'escape');
   assert.ok(Math.abs(v.width-f.width)<1e-8*f.width, f.label+': expected camera width '+f.width+', got '+v.width);
   assert.ok(Math.abs(Math.cos(v.angle)-Math.cos(f.cameraAngle))<1e-10);
   assert.equal(v.period,f.side==='periodic'?f.period:null);
   assert.equal(v.bands,f.side==='chaotic'?f.period:null);
  };
  const dock=page.locator('#birth-step-preview');
  await check(0);
  await dock.getByRole('button',{name:'Next step →'}).click();await check(1);
  await dock.getByRole('button',{name:'Next step →'}).click();await check(2);
  await dock.getByRole('button',{name:'Previous step'}).click();await check(1);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
