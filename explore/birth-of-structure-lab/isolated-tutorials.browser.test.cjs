const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('standalone tutorials preserve viewer state and have independent controls',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
 const snap=()=>page.evaluate(()=>JSON.stringify({cfg:FractalLab.cfg,view:FractalLab.view,draft:FractalLab.draft}));
 const before=await snap();
 await page.locator('#tutorialChoices a').first().click();
 const frame=page.frameLocator('#isolated-tutorial iframe');
 await frame.locator('#alpha-next').click();await frame.locator('#delta-next').click();
 assert.match(await frame.locator('#alpha-read').textContent(),/Return 8/);
 assert.match(await frame.locator('#delta-read').textContent(),/Period 8/);
 await frame.locator('#machine').selectOption('1');
 for(let i=0;i<3;i++)await frame.locator('#orbit-next').click();
 assert.match(await frame.locator('#orbit').textContent(),/Escape confirmed/);
 assert.equal(await frame.locator('main').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
 await frame.locator('#finish').click();
 await page.locator('#isolated-tutorial').waitFor({state:'hidden'});
 assert.equal(await snap(),before);
 await page.locator('#zero-deviation-entry').click();
 await frame.locator('[data-next]').click();
 assert.match(await frame.locator('#zero-deviation-dock summary').first().textContent(),/2 \/ 6/);
 await frame.locator('[data-stop]').click();
 await page.locator('#isolated-tutorial').waitFor({state:'hidden'});
 assert.equal(await snap(),before);
 await page.locator('#line-circle-entry').click();
 await frame.locator('#next').click();
 await page.locator('#isolated-tutorial > div > header button').click();
 assert.equal(await snap(),before);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
