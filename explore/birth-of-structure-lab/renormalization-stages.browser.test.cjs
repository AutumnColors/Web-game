'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
expeditionTest(["renormalization-stages-entry"],'Renormalization stages mobile: time above field and reversible steps',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#renormalization-stages-entry');
 await page.waitForFunction(()=>RenormalizationStages.status().ready);
 const a=await page.locator('#rsTime').boundingBox(),b=await page.locator('#rsCanvas').boundingBox();assert.ok(a.y+a.height<=b.y);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 await page.locator('#rsExit').click();assert.equal(await page.locator('#renormalization-stages-view').isVisible(),false);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
