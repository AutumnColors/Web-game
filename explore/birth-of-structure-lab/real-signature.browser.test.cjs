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
expeditionTest(["real-signature-entry"],'Logistic signature opens in Julia and reverses the first perturbation',()=>phone(async page=>{
 await page.goto(URL);
 await openExpedition(page,'#real-signature-entry');
 await page.waitForURL('**/?scenario=real-signature**',{waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[birthGetInitialCheckpoint().scenario.id,cfg.fractal,cfg.seed.re,cfg.signature.r]),['real-signature','julia',0,2]);
 await page.locator('#real-signature button').click();
 await ready(page,0);
 const bar=page.locator('#birth-step-preview');
 await bar.getByRole('button',{name:'Next step →'}).click();
 await ready(page,1);
 assert.equal(await page.evaluate(()=>cfg.signature.steps),1);
 await bar.getByRole('button',{name:'Previous step'}).click();
 await ready(page,0);
 assert.equal(await page.evaluate(()=>cfg.signature.steps),0);
}));
test('Real signature deep link, controls and all native checkpoints',()=>phone(async page=>{
 await page.goto(URL+'?scenario=real-signature');
 assert.equal(await page.evaluate(()=>birthGetInitialCheckpoint().scenario.id),'real-signature');
 await page.locator('#real-signature button').click();
 await ready(page,0);
 const next=page.locator('#birth-step-preview .step-next');
 for(let i=1;i<=14;i++){
  await next.click();
  await ready(page,i);
  if(i===1){
   await page.getByText('Experiment · r, point & depth').click();
   await page.locator('#real-signature input').nth(1).fill('0.5');
   await page.locator('#real-signature output').filter({hasText:'+ 0.0000i'}).waitFor();
   await page.locator('#real-signature input').first().fill('3.5');
   assert.equal(await page.evaluate(()=>cfg.seed.re),-1.3125);
  }
  if(i===4)assert.ok(await page.evaluate(()=>RealSignature.curves(cfg.seed.re,2).slice(1).every(line=>line.every(([a,b])=>Math.abs(a*a-b*b+cfg.seed.re)<1e-10))));
  if(i===12)assert.ok(await page.evaluate(()=>view.w<.06&&cfg.signature.zoom===5));
 }
 assert.equal(await page.evaluate(()=>cfg.seed.re),-2);
}));
