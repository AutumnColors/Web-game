'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const url='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
expeditionTest(["pole-alpha-probe-entry"],'Pole alpha probe keeps the native Joukowski map fixed and reverses spatial steps',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'load'});
  await openExpedition(page,'#pole-alpha-probe-entry');
  await page.waitForURL('**/?scenario=pole-alpha-probe',{waitUntil:'load'});
  const cp=await page.evaluate(()=>birthGetInitialCheckpoint());
  assert.deepEqual(errors,[]);
  assert.equal(cp.scenario.id,'pole-alpha-probe');
  assert.equal(cp.cfg.fractal,'joukowski');
  assert.deepEqual(cp.cfg.fk.joukowski,{n:1,c:{re:0,im:0}});
  assert.equal(cp.cfg.mode,'fjouksph');assert.equal(cp.cfg.iter,64);
  assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
  const check=async i=>{
   await page.waitForFunction(i=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===i},i,{timeout:20000});
   const state=await page.evaluate(()=>({p:cfg.fk.joukowski,f:cfg.fractal,m:cfg.mode,it:cfg.iter,cam:{...view}}));
   const f=cp.scenario.frames[i];
   assert.equal(state.f,'joukowski');assert.equal(state.m,'fjouksph');assert.equal(state.it,64);
   assert.deepEqual(state.p,{n:1,c:{re:0,im:0}});
   assert.deepEqual([state.cam.cx,state.cam.cy],[0,0]);
   assert.ok(Math.abs(state.cam.w/f.width-1)<1e-8);
   assert.ok(Math.abs(Math.cos(state.cam.a)-Math.cos(f.cameraAngle))<1e-10);
  };
  const dock=page.locator('#birth-step-preview');
  await check(0);
  await dock.getByRole('button',{name:'Next step →'}).click();await check(1);
  await dock.getByRole('button',{name:'Previous step'}).click();await check(0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
