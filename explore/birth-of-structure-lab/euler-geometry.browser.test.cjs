'use strict';
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict');
expeditionTest(["euler-geometry-entry"],'Euler geometry mobile: three native views and linked center',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#euler-geometry-entry');
 await page.waitForFunction(()=>EulerGeometry.status().ready,{},{timeout:20000});
 assert.deepEqual((await page.evaluate(()=>EulerGeometry.status())).views,['overview','cart','log']);
 await page.locator('#egLayer').selectOption('returnPhase');
 await page.waitForFunction(()=>EulerGeometry.status().ready);
 assert.deepEqual(await page.evaluate(()=>['egOverview','egCart','egLog'].map(id=>document.getElementById(id).dataset.layer)),['returnPhase','returnPhase','returnPhase']);
 const top=page.locator('#egOverview'),rect=await top.boundingBox();assert.ok(rect.width>50);
 await top.tap({position:{x:rect.width*.3,y:rect.height*.4}});
 await page.waitForFunction(()=>EulerGeometry.status().ready&&EulerGeometry.status().center.kind==='custom');
 const c=await page.evaluate(()=>EulerGeometry.status().center);assert.ok(Math.abs(c.x+.45)<.03);
 const bottom=page.locator('#egCart'),b=await bottom.boundingBox();await bottom.tap({position:{x:b.width*.65,y:b.height*.5}});
 assert.ok((await page.evaluate(()=>EulerGeometry.status())).probe);
 await page.locator('#egPrev').click();await page.waitForFunction(()=>EulerGeometry.status().ready&&EulerGeometry.status().time===255);assert.ok((await page.evaluate(()=>EulerGeometry.status())).probe);await page.locator('#egReturn').click();await page.waitForFunction(()=>EulerGeometry.status().ready&&EulerGeometry.status().time===256);await page.locator('#egReset').click();assert.equal((await page.evaluate(()=>EulerGeometry.status().center)).kind,'saddle');
 await page.locator('#egEulerStart').click();await page.waitForFunction(()=>EulerGeometry.status().ready&&EulerGeometry.status().time===0);assert.equal((await page.evaluate(()=>EulerGeometry.status().center)).y,Math.PI);assert.match(await page.locator('#egAnchors').textContent(),/iπ → -1/);await page.locator('#egNext').click();await page.waitForFunction(()=>EulerGeometry.status().ready&&EulerGeometry.status().time===1);assert.match(await page.locator('#egAnchors').textContent(),/t=1/);
 await page.locator('#egExit').click();assert.equal(await page.locator('#euler-geometry-stage').isVisible(),false);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
