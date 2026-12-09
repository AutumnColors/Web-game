'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {openExpedition,latestExpeditions}=require('./browser-catalog-helper.cjs');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
async function phone(fn){
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(URL,{waitUntil:'load',timeout:15000});
  await fn(page);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}
test('PR smoke: catalog ordering and expansion',()=>phone(async page=>{
 const section=page.locator('#landing-expeditions');
 if(!await section.evaluate(e=>e.open))await section.locator(':scope > summary').click();
 const cards=page.locator('#entryChoices > .opt');
 const entries=await cards.evaluateAll(es=>es.map(e=>({id:e.dataset.expedition||e.id,index:Number(e.dataset.displayIndex),visible:getComputedStyle(e).display!=='none'})));
 const ranked=entries.filter(e=>e.id!=='birth');
 assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.deepEqual(ranked.map(e=>e.index),ranked.map((_,i)=>i+1));
 assert.deepEqual(ranked.filter(e=>e.visible).map(e=>e.id),latestExpeditions());
 const more=page.locator('#expedition-more');
 await more.click();assert.equal(await page.locator('#entryChoices > .opt:visible').count(),entries.length);
 await more.click();assert.equal(await page.locator('#entryChoices > .opt:visible').count(),Math.min(3,ranked.length)+1);
}));
test('PR smoke: Explore opens viewer and mobile toolbar',()=>phone(async page=>{
 const advanced=page.locator('#advancedSetup');
 assert.equal(await advanced.evaluate(e=>e.open),false);
 await advanced.locator('summary').first().click();
 assert.equal(await page.locator('#gMode').isVisible(),true);
 await advanced.locator('summary').first().click();
 assert.equal(await page.locator('#gMode').isVisible(),false);
 const toolbar=page.locator('#tools.unified-tools > button');
 assert.deepEqual(await toolbar.evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),['Picture','Expedition','Layers','Fractal controls','Current layer','Navigation','Tools']);
 await openExpedition(page,'[data-expedition=birth]');
 await page.locator('#useCfg').click();
 await page.waitForFunction(()=>!document.querySelector('#cfg').classList.contains('on'),null,{timeout:8000});
 await toolbar.nth(2).click();
 assert.equal(await page.locator('#unified-panel').isVisible(),true);
 await toolbar.nth(6).click();
 assert.equal(await page.locator('#unified-panel strong').textContent(),'Tools');
 await toolbar.nth(6).click();
 assert.equal(await page.locator('#unified-panel').isVisible(),false);
}));
