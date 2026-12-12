const {expeditionTest}=require('./browser-catalog-helper.cjs');
const {openExpedition}=require('./browser-catalog-helper.cjs');
async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
expeditionTest(["infinite-geometry-entry"],'Expedition II: manual tutorial, period changes, accumulation and return graph',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#infinite-geometry-entry');
 const dock=page.locator('#infinite-tutorial-dock'),next=dock.locator('[data-action=next]');await dock.waitFor({state:'visible'});
 const state=()=>page.evaluate(()=>({s:InfiniteTutorial.status(),seed:FractalLab.cfg.seed}));
 let x=await state();assert.equal(x.s.route.kind,'cusp');assert.equal(x.s.route.multiplier,1);assert.equal(x.seed.re,.25);
 await page.waitForFunction(()=>InfiniteTutorial.status().mapReady);
 await next.click();x=await state();assert.equal(x.s.route.kind,'center');assert.equal(x.seed.re,0);assert.equal(x.s.mapParameter,0);
 await dock.locator('[data-action=prev]').click();assert.equal((await state()).seed.re,.25);
 await dock.locator('#inf-route').selectOption('2');x=await state();assert.equal(x.s.route.multiplier,-1);assert.equal(x.s.route.child,2);assert.equal(x.seed.re,-.75);
 const slider=dock.locator('#inf-route-slide');await slider.fill('50');x=await state();assert.ok(Math.abs(x.s.route.multiplier-.5)<1e-9);assert.equal(x.seed.re,-.875);assert.equal(x.s.mapParameter,x.seed.re);
 await dock.locator('#inf-route').selectOption('13');x=await state();assert.equal(x.s.route.kind,'limit');assert.equal(x.s.route.multiplier,null);
 await dock.locator('#infinite-controls summary').click();await dock.locator('.tutorial-jump').selectOption('1');
 assert.equal(await page.evaluate(()=>InfiniteTutorial.status().n),1);
 await dock.locator('#infinite-lesson summary').click();
 await next.click();assert.equal(await page.evaluate(()=>InfiniteTutorial.status().n),2);
 await dock.locator('#inf-period').selectOption('5');
 assert.equal(await page.evaluate(()=>InfiniteTutorial.status().internalFamilies),4);
 await dock.locator('#infinite-controls summary').click();
 await next.click();await next.click();await next.click();
 assert.equal(await page.evaluate(()=>InfiniteTutorial.status().n),0);
 assert.equal(await dock.locator('[data-layer=internal]').isDisabled(),true);
 assert.equal(await page.evaluate(()=>InfiniteTutorial.status().internalFamilies),0);
 await next.click();await next.click();await next.click();
 assert.equal(await page.evaluate(()=>InfiniteTutorial.graphActive()),true);
 assert.ok(await page.evaluate(()=>InfiniteTutorial.status().returnCount>=2));
 await dock.locator('#inf-level').selectOption('7');assert.equal(await page.evaluate(()=>InfiniteTutorial.status().returnCount),8);
 await dock.locator('#inf-normalized').uncheck();
 await dock.locator('#infinite-controls summary').click();
 await page.waitForFunction(()=>document.getElementById('c').getBoundingClientRect().bottom<=document.getElementById('infinite-tutorial-dock').getBoundingClientRect().top+2);
 await dock.locator('[data-action=stop]').click();await dock.waitFor({state:'hidden'});assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
