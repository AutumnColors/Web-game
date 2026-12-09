const {expeditionTest}=require('./browser-catalog-helper.cjs');
const {openExpedition}=require('./browser-catalog-helper.cjs');
async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
expeditionTest(["universality-tutorial-entry"],'Expedition III manual lessons, controls and return to geometry',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#universality-tutorial-entry');
 const dock=page.locator('#universality-tutorial-dock'),next=dock.locator('[data-act=next]');await dock.waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>UniversalityTutorial.status().stage),0);
 await dock.locator('#uni-lesson summary').click();assert.equal(await dock.locator('#uni-lesson').evaluate(e=>e.open),false);
 await dock.locator('#uni-controls summary').click();await dock.locator('#uni-conjugacy').check();
 await next.click();assert.equal(await page.evaluate(()=>UniversalityTutorial.status().viewMode),'delta');
 await dock.locator('#uni-normalize').uncheck();assert.equal(await page.evaluate(()=>UniversalityTutorial.status().normalized),false);
 await next.click();await next.click();await dock.locator('#uni-time').selectOption('single');assert.equal(await page.evaluate(()=>UniversalityTutorial.status().timeMode),'single');
 await next.click();await dock.locator('#uni-operator').check();assert.ok(await page.evaluate(()=>UniversalityTutorial.status().seriesCount>=4));
 await next.click();await dock.locator('#uni-eigen').check();assert.equal(await page.evaluate(()=>UniversalityTutorial.status().eigen),true);
 await next.click();assert.equal(await page.evaluate(()=>UniversalityTutorial.status().shown.quartic),true);
 await next.click();assert.equal(await page.evaluate(()=>UniversalityTutorial.status().viewMode),'geometry');assert.ok(await page.evaluate(()=>UniversalityTutorial.status().rayCount>0));
 await dock.locator('#uni-view').selectOption('return');assert.equal(await page.evaluate(()=>UniversalityTutorial.graphActive()),true);
 await dock.locator('#uni-controls summary').click();
 await page.waitForFunction(()=>document.getElementById('c').getBoundingClientRect().bottom<=document.getElementById('universality-tutorial-dock').getBoundingClientRect().top+2);
 await dock.locator('[data-act=stop]').click();await dock.waitFor({state:'hidden'});assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
