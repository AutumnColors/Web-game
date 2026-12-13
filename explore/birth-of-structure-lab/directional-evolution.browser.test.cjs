'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
expeditionTest(["directional-evolution-entry"],'Directional portrait prepares and reverses its logarithmic time checkpoints',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#directional-evolution-entry');
 await page.waitForURL('**/?scenario=directional-evolution**',{waitUntil:'load'});
 assert.equal(await page.evaluate(()=>birthGetInitialCheckpoint().scenario.id),'directional-evolution');
 await page.waitForFunction(()=>DirectionalEvolution.status().iterations===1);
 assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
 const ready=n=>page.waitForFunction(n=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n&&DirectionalEvolution.status().iterations===2**n},n);
 await ready(0);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
