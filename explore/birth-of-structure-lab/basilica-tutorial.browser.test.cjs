const {expeditionTest}=require('./browser-catalog-helper.cjs');
const {openExpedition}=require('./browser-catalog-helper.cjs');
async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
expeditionTest(["basilica-ray-entry"],'Basilica tutorial: manual steps, layers and dock',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#basilica-ray-entry');
 const dock=page.locator('#basilica-tutorial-dock');
 await dock.waitFor({state:'visible'});
 assert.equal(await page.evaluate(()=>FractalLab.cfg.seed.re),-1);
 assert.match(await dock.locator('summary').first().textContent(),/1 \/ 10/);
 await dock.locator('#basilica-lesson summary').click();assert.equal(await dock.locator('#basilica-lesson').evaluate(e=>e.open),false);
 await dock.locator('[data-act=next]').click();await dock.locator('[data-act=next]').click();
 assert.match(await dock.locator('summary').first().textContent(),/3 \/ 10/);
 await dock.locator('#basilica-controls summary').click();
 assert.equal(await dock.locator('[data-layer=external]').isChecked(),true);
 await dock.locator('[data-layer=external]').uncheck();
 assert.equal(await dock.locator('[data-layer=external]').isChecked(),false);
 await dock.locator('#basilica-controls summary').click();
 await dock.locator('[data-act=restore]').click();
 assert.equal(await dock.locator('[data-layer=external]').isChecked(),true);
 await page.waitForFunction(()=>document.getElementById('c').getBoundingClientRect().bottom<=document.getElementById('basilica-tutorial-dock').getBoundingClientRect().top+2);
 await dock.locator('[data-act=stop]').click();await dock.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
