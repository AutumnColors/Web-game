const test=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Critical slide expedition builds and injects exact batches',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/logistic-lab/');
 await page.locator('#critical-slide-expedition').click();await page.waitForURL('**/slides.html');
 const p=page.locator('#plot'),ready=(n,b)=>page.waitForFunction(([n,b])=>{const d=document.querySelector('#plot').dataset;return d.period===String(n)&&d.built===String(b)},[n,b]);
 await ready(4,0);assert.ok(await page.locator('#send-one').isDisabled());
 for(const b of [1,2,4]){await page.locator('#next').click();await ready(4,b)}
 await page.locator('#send-one').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.arrived==='1',null,{timeout:18000});
 assert.equal(await p.getAttribute('data-launched'),'1');assert.ok(+(await p.getAttribute('data-total-a'))>=0);assert.ok(+(await p.getAttribute('data-total-l'))>0);
 await page.locator('#send-batch').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.arrived==='1001',null,{timeout:45000});
 assert.equal(await p.getAttribute('data-histogram-total'),'1001');assert.equal(await p.getAttribute('data-histogram-a'),'1001');assert.equal(await p.getAttribute('data-histogram-l'),'1001');assert.equal(await p.getAttribute('data-queued'),'0');
 await page.locator('#clear').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.arrived==='0');
 await page.locator('#depth').selectOption('128');await ready(128,0);await page.locator('#all').click();await ready(128,128);
 await page.locator('#previous').click();await ready(128,64);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});