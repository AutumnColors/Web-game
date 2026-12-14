'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
async function phone(fn){
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await fn(page);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
expeditionTest(["henon-memory-entry"],'Hénon expedition prepares Basilica and reverses memory checkpoint',()=>phone(async page=>{
 await page.goto(URL,{waitUntil:'load'});
 await openExpedition(page,'#henon-memory-entry');
 await page.waitForURL('**/?scenario=henon-memory**',{waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[birthGetInitialCheckpoint().scenario.id,cfg.fractal,cfg.fk.henon.memory,cfg.fk.henon.c.re]),['henon-memory','henon',0,-1]);
 assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
 const ready=(n,a)=>page.waitForFunction(([n,a])=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n&&cfg.fk.henon.memory===a;},[n,a]);
 await ready(0,0);await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1,.001);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0,0);
}));
test('Hénon family launches both native slices, layer and memory deep-link round trip',()=>phone(async page=>{
 for(const id of ['henonparam','henon']){
  await page.goto(URL,{waitUntil:'load'});const card=page.locator('#familyLanding [data-space='+id+']');
  await card.click();await page.getByRole('button',{name:'Open default →'}).click();
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.fk.henon.memory]),[id,'fhenonplus',.12]);
 }
 const link=await page.evaluate(()=>FamilyKernels.hashFor('henon',{c:{re:-1,im:0},memory:.5,w:{re:.1,im:.2}},{layer:'fhenonboth'}));
 // The viewer reads its hash on document initialization, not on same-document fragment changes.
 // Match the existing family deep-link tests: leave the document before reopening the shared URL.
 await page.goto('about:blank');
 await page.goto(URL+'#'+link,{waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.fk.henon.memory,cfg.fk.henon.w]),['henon','fhenonboth',.5,{re:.1,im:.2}]);
 await page.waitForFunction(()=>FractalLab.settled());
}));
