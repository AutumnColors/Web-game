'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
expeditionTest(["regeneration-entry"],'Regeneration links three tracks and reverses a real checkpoint',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await openExpedition(page,'#regeneration-entry');
  await page.waitForURL('**/?scenario=regeneration**',{waitUntil:'load'});
  assert.equal(await page.evaluate(()=>birthGetInitialCheckpoint().scenario.id),'regeneration');
  await page.waitForFunction(()=>Regeneration.status().generation===0);
  assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
  const ready=n=>page.waitForFunction(n=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n&&Regeneration.status().generation===n},n);
  await ready(0);
  const first=await page.evaluate(()=>Regeneration.status().tracks);
  await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1);
  assert.deepEqual(await page.evaluate(()=>Regeneration.status().tracks.map(t=>t.c)),first.map(t=>t.next));
  await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
