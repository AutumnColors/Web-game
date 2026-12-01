const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
test('native viewer switches observation without modifying the legacy draft or camera',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 const legacy=()=>page.evaluate(()=>({draft:JSON.stringify(draft),cfg:JSON.stringify(window.FractalLab.cfg),view:JSON.stringify(window.FractalLab.view)}));
 const before=await legacy();
 await page.locator('#openRealViewer').click();
 await page.locator('#realViewer').waitFor({state:'visible'});
 const read=page.locator('#realReadout'),act=a=>page.locator('#realViewer [data-action="'+a+'"]');
 await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 0 · α 0'));
 await act('alpha').click();await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 0 · α 1 · orientation -1'));
 await act('delta').click();await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 1 · α 1'));
 await act('back').click();await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 0 · α 1'));
 await page.locator('#realViewMode').selectOption('return-map');await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('Return 2^0'));
 await act('both').click();await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('Return 2^1'));
 await page.locator('#realViewMode').selectOption('bifurcation');await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 0 · α 1'));
 const bounds=await act('both').boundingBox();assert.ok(bounds.y+bounds.height<=844);
 await act('clean').click();assert.equal(await page.locator('#realControls').isVisible(),false);
 await act('clean').click();await act('close').click();assert.equal(await page.locator('#realViewer').isVisible(),false);
 assert.deepEqual(await legacy(),before);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
