'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
expeditionTest(["composition-clocks-entry"],'Composition clocks prepare and reverse paired finite returns',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#composition-clocks-entry');
 await page.waitForURL('**/?scenario=composition-clocks**',{waitUntil:'load'});
 assert.equal(await page.evaluate(()=>birthGetInitialCheckpoint().scenario.id),'composition-clocks');
 await page.waitForFunction(()=>CompositionClocks.status().frame?.generation===1);
 assert.equal(await page.evaluate(()=>birthPrepareStepPreview()),true);
 const ready=n=>page.waitForFunction(n=>{const s=birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n&&CompositionClocks.status().frame?.generation===n+1},n);
 await ready(0);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
