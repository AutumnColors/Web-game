'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition,openFamilies}=require('./browser-catalog-helper.cjs');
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
 await ready(0,0);assert.deepEqual(await page.evaluate(()=>HenonPlanes.status().rects.map(r=>r.plane)),['present','memory']);await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1,.001);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0,0);
}));
test('Hénon family launches both native slices, layer and memory deep-link round trip',()=>phone(async page=>{
 for(const id of ['henonparam','henon']){
  await page.goto(URL,{waitUntil:'load'});await openFamilies(page);const card=page.locator('#familyLanding [data-space='+id+']');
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

test('Hénon family launches synchronized planes, probes, clock, expansion and link on phone',()=>phone(async page=>{
 await page.goto(URL+'#f=henon&kp=-1,0&kha=0.5&khw=0.1,0.2&m=fhenonboth&x=0&y=0&w=3.5',{waitUntil:'load'});
 await page.waitForFunction(()=>HenonPlanes.ready()&&FractalLab.settled());
 const status=()=>page.evaluate(()=>HenonPlanes.status());
 let q=await status();assert.equal(q.layout,'both');assert.equal(q.rects.length,2);assert.ok(q.rects[1].y>q.rects[0].y);
 const tap=async(plane,x,y)=>{
  const point=await page.evaluate(([plane,x,y])=>{const r=HenonPlanes.status().rects.find(r=>r.plane===plane),b=document.querySelector('#c').getBoundingClientRect();return {x:b.left+(r.x+r.w*x)/DPR,y:b.top+(r.y+r.h*y)/DPR};},[plane,x,y]);
  await page.touchscreen.tap(point.x,point.y);
 };
 await tap('present',.65,.55);q=await status();assert.notEqual(q.state[0],0);assert.deepEqual(q.state.slice(2),[.1,.2]);
 const z=q.state.slice(0,2);await tap('memory',.35,.6);q=await status();assert.deepEqual(q.state.slice(0,2),z);assert.notDeepEqual(q.state.slice(2),[.1,.2]);
 const initial=q.state;const expected=await page.evaluate(s=>FamilyKernels.kernel.henonStep(s,[-1,0],.5),initial);
 await page.locator('#henon-next').click();q=await status();assert.deepEqual(q.state,expected);assert.equal(q.time,1);
 await page.locator('#henon-back').click();q=await status();assert.deepEqual(q.state,initial);assert.equal(q.time,0);
 await page.locator('#henon-planes-controls [data-plane=memory]').click();
 await page.waitForFunction(()=>HenonPlanes.ready());q=await status();assert.deepEqual(q.rects.map(r=>r.plane),['memory']);assert.deepEqual(q.state,initial);
 await page.evaluate(()=>{setMode('fhenondust');HenonPlanes.sync();});await page.waitForFunction(()=>HenonPlanes.ready()&&FractalLab.settled());
 const link=await page.evaluate(()=>currentLinkHash());
 await page.goto('about:blank');await page.goto(URL+link,{waitUntil:'load'});
 q=await status();assert.equal(q.layout,'memory');assert.deepEqual(q.state,initial);
 assert.equal(await page.evaluate(()=>cfg.mode),'fhenondust');
 await page.locator('#henon-planes-controls [data-plane=both]').click();
 await page.waitForFunction(()=>HenonPlanes.ready());
 assert.equal((await status()).rects.length,2);
 await page.setViewportSize({width:1024,height:720});
 await page.waitForFunction(()=>{const r=HenonPlanes.status().rects;return r.length===2&&r[1].x>r[0].x&&r[1].y===r[0].y;});
 await page.evaluate(()=>{const c=FractalLab.clone(cfg);c.fk.henon.memory=0;c.henonTime=0;FractalLab.apply(c,{...view});});
 await page.waitForFunction(()=>document.querySelector('#henon-back').disabled);
 const baseline=(await status()).state;
 await page.locator('#henon-next').click();assert.equal((await status()).time,1);
 await page.locator('#henon-back').click();assert.deepEqual((await status()).state,baseline);
}));
