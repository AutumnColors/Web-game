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
 assert.equal(await page.locator('#rsCoordinates').inputValue(),'cartesian');assert.equal(await page.locator('#rsAngle').inputValue(),'0');
 const a=await page.locator('#rsTime').boundingBox(),b=await page.locator('#rsCanvas').boundingBox();assert.ok(a.y+a.height<=b.y);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 await page.locator('#rsComponent').selectOption('combined');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().component==='combined');assert.ok(await page.locator('#rsLegend').isVisible());assert.ok(await page.locator('#rsLayer').isDisabled());
 const colors=await page.locator('#rsCanvas').evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let real=false,imag=false;for(let i=0;i<d.length;i+=4){if(d[i]===80&&d[i+1]===223)real=true;if(d[i]===243&&d[i+1]===170)imag=true;}return {real,imag};});assert.deepEqual(colors,{real:true,imag:true});
 await page.locator('#rsAngle').evaluate(el=>{el.value='45';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().angle===45);
 await page.locator('#rsCoordinates').selectOption('canonical');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().coordinates==='canonical');assert.match(await page.locator('#rsInfo').textContent(),/local inverse coverage/);
 await page.locator('#rsView').selectOption('intrinsic');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().intrinsicRadius>0);assert.ok(await page.locator('#rsIntrinsicLegend').isVisible());assert.ok(await page.locator('#rsAngle').isEnabled());assert.ok(await page.locator('#rsCanvas').evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let re=0,im=0;for(let i=0;i<d.length;i+=4){if(d[i]===80&&d[i+1]===223)re++;if(d[i]===243&&d[i+1]===170)im++;}return re>5&&im>5;}));assert.ok(await page.locator('#rsFit').isVisible());assert.match(await page.locator('#rsInfo').textContent(),/core zeros/);assert.ok(await page.evaluate(()=>RenormalizationStages.status().intrinsicBoundary>RenormalizationStages.status().intrinsicRadius));
 await page.locator('#rsView').selectOption('fundamental');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().sector===Math.PI/2);
 assert.match(await page.locator('#rsInfo').textContent(),/90.0° sector/);assert.ok(await page.locator('#rsFit').isVisible());
 await page.locator('#rsView').selectOption('intrinsic');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().intrinsicRadius>0);assert.equal(await page.evaluate(()=>RenormalizationStages.status().sector),null);
 await page.locator('#rsView').selectOption('native');await page.waitForFunction(()=>RenormalizationStages.status().ready);assert.equal(await page.locator('#rsCoordinates').inputValue(),'canonical');assert.equal(await page.locator('#rsAngle').inputValue(),'45');
 await page.locator('#rsExit').click();assert.equal(await page.locator('#renormalization-stages-view').isVisible(),false);assert.deepEqual(errors,[]);
 const address={d:2,m:3,p:3,c:[-.12,.74],levels:2};
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/?'+new URLSearchParams({renorm:JSON.stringify(address)}),{waitUntil:'load'});
 await page.waitForFunction(()=>RenormalizationStages.status().ready);assert.deepEqual((await page.evaluate(()=>RenormalizationStages.status())).system,address);assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

require('node:test').test('family constructors deep-link sine and universal polynomial into existing replay',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const family of ['sine','universal']){
  await page.goto('http://127.0.0.1:8765/explore/universality-machine/',{waitUntil:'load'});
  await page.locator('#constructorFamily').selectOption(family);await page.locator('#familyLevels').fill('4');await page.locator('#familyRun').click();
  await page.waitForFunction(()=>document.querySelector('#familyReplay').hasAttribute('href'));
  await page.locator('#familyReplay').click();await page.waitForURL('**/birth-of-structure-lab/?renorm=*');
  await page.waitForFunction(()=>RenormalizationStages.status().ready);
  assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.family),family);
  assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
  await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
  await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

require('node:test').test('Fibonacci machine launches the same contour replay with additive return times',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/universality-machine/?family=fibonacci',{waitUntil:'load'});
 await page.locator('#fibReplay').click();await page.waitForURL('**/birth-of-structure-lab/?renorm=*');
 await page.waitForFunction(()=>RenormalizationStages.status().ready);
 assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.recurrence),'fibonacci');assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
 assert.match(await page.locator('#rsAddress').textContent(),/return 1$/);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 await page.locator('#rsTime').evaluate(el=>{el.value='8';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===8);
 assert.match(await page.locator('#rsAddress').textContent(),/return 3$/);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
