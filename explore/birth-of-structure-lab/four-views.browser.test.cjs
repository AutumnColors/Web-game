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
async function ready(page,i){
 await page.waitForFunction(i=>{
  const s=birthExpeditionStatus();
  return s.manualStep&&!s.stepPending&&s.step===i&&cfg.signature?.label===birthGetInitialCheckpoint().scenario.frames[i].label;
 },i,{timeout:6000});
}
expeditionTest(["four-views-entry"],'Four views links the tree and Julia, then reverses the first doubling',()=>phone(async page=>{
 await page.goto(URL);
 await openExpedition(page,'#four-views-entry');
 await page.waitForURL('**/?scenario=four-views**',{waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[birthGetInitialCheckpoint().scenario.id,cfg.fractal,cfg.signature.r,cfg.seed.re]),['four-views','julia',2,0]);
 await page.locator('#four-views [data-start]').click();
 await ready(page,0);
 const bar=page.locator('#birth-step-preview');
 await bar.getByRole('button',{name:'Next step →'}).click();
 await ready(page,1);
 assert.deepEqual(await page.locator('#four-views main output').allTextContents(),['r 3.0000000','c -0.7500000']);
 await bar.getByRole('button',{name:'Previous step'}).click();
 await ready(page,0);
 assert.equal(await page.evaluate(()=>cfg.seed.re),0);
 // At c=0 the tiny critical neighborhood lies strictly inside the disk.
 // Do not draw a false Julia boundary; allow the optional straight probe.
 const four=page.locator('#four-views');
 await four.getByRole('button',{name:'Returns',exact:true}).click();
 await four.getByLabel('Return time',{exact:true}).selectOption('1');
 const geometry=four.getByLabel('Return geometry',{exact:true});
 assert.equal(await geometry.inputValue(),'boundary');
 await four.locator('[data-geometry-status]').filter({hasText:'No boundary resolved'}).waitFor();
 await geometry.selectOption('line');
 await four.locator('[data-geometry-status]').filter({hasText:'straight probe'}).waitFor();
 assert.equal(await page.evaluate(()=>cfg.signature.geometry),'line');
 await geometry.selectOption('boundary');
 await four.locator('[data-geometry-status]').filter({hasText:'No boundary resolved'}).waitFor();
 // The accumulation landmark has a resolved, genuinely fractal contour.
 const tree=four.getByLabel('Logistic parameter',{exact:true}),box=await tree.boundingBox();
 await page.touchscreen.tap(box.x+box.width*(3.569945671870945-2)/2,box.y+box.height/2);
 await four.locator('[data-geometry-status]').filter({hasText:'local escape contour'}).waitFor();
 assert.ok(await page.evaluate(()=>Math.abs(cfg.signature.r-3.569945671870945)<.02));
}));
test('Four views deep link, two-way parameter picks, lifted orbit and return scaling',()=>phone(async page=>{
 await page.goto(URL+'?scenario=four-views');
 assert.equal(await page.evaluate(()=>birthGetInitialCheckpoint().scenario.id),'four-views');
 const pick=async(name,u)=>{
  const canvas=page.getByLabel(name,{exact:true}),box=await canvas.boundingBox();
  await page.touchscreen.tap(box.x+box.width*u,box.y+box.height/2);
 };
 await pick('Logistic parameter',.5);
 assert.equal(await page.evaluate(()=>cfg.seed.re),-.75);
 await pick('Mandelbrot parameter',1.45/3.5);
 assert.equal(await page.evaluate(()=>cfg.signature.r),1+Math.sqrt(5));
 await pick('Real dynamics',.3);
 await page.locator('#four-views footer input').first().fill('0.01');
 assert.ok(await page.evaluate(()=>cfg.signature.x<.4&&cfg.signature.y===.01));
 await page.locator('#four-views [data-start]').click();
 await ready(page,0);
 const total=await page.evaluate(()=>birthGetInitialCheckpoint().scenario.frames.length);
 for(let i=1;i<total;i++){
  await page.locator('#birth-step-preview .step-next').click();
  await ready(page,i);
  if(i===6)assert.equal(await page.evaluate(()=>cfg.signature.level),4);
  if(i===12){
   const state=()=>page.evaluate(()=>[cfg.signature.r,cfg.signature.zoom,cfg.signature.level,view.w/cfg.signature.r,cfg.seed.re]);
   const after=await state();
   const cross=page.getByRole('button',{name:'Cross accumulation'});
   await cross.click();
   const before=await state();
   assert.ok(before[0]<3.569945671870945&&after[0]>3.569945671870945&&before[4]>after[4]);
   assert.deepEqual(before.slice(1,3),[5,4]);
   assert.ok(Math.abs(before[3]-after[3])<1e-12);
   await cross.click();
   assert.deepEqual(await state(),after);
   assert.ok(await page.locator('#four-views article canvas').evaluate(c=>c.getContext('2d').getImageData(10,100,700,80).data.some((x,i)=>i%4===1&&x>200)));
  }
  if(i===11){
   assert.equal(await page.getByLabel('Return time',{exact:true}).inputValue(),'5');
   assert.ok(await page.evaluate(()=>view.w<.06));
   const four=page.locator('#four-views');
   assert.equal(await four.getByLabel('Return geometry',{exact:true}).inputValue(),'boundary');
   await four.locator('[data-geometry-status]').filter({hasText:'local escape contour'}).waitFor();
  }
 }
 assert.equal(await page.evaluate(()=>cfg.seed.re),-2);
}));


expeditionTest(["four-views-entry"],'Real axis preserves the Julia camera and narrows the fine range',()=>phone(async page=>{
 await page.goto(URL+'?scenario=four-views');
 const panel=page.locator('#four-views');
 await panel.locator('summary').click();
 const camera=()=>page.evaluate(()=>[view.cx,view.cy,view.w,view.a]);
 const before=await camera();
 await panel.getByLabel('Full real axis').fill('-1.4');
 const fine=panel.getByLabel('Fine real axis');
 const c=()=>page.evaluate(()=>cfg.seed.re);
 assert.ok(Math.abs(await c()+1.4)<1e-12);
 await fine.fill('6000');
 const step=await c()+1.4;
 assert.ok(step>0);
 await panel.getByLabel('Narrow fine range').click();
 const center=await c();
 await fine.fill('6000');
 assert.ok(Math.abs(await c()-center-step/10)<1e-12);
 assert.deepEqual(await camera(),before);
 assert.equal(await page.evaluate(()=>cfg.seed.im),0);
}));
