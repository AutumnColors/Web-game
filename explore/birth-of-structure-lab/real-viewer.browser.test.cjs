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
 // Check rendered colors, not just whether the controls exist.
 const contrast=await page.locator('#realViewer button, #realViewMode').evaluateAll(nodes=>{
  const lum=c=>{const a=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
  return nodes.map(e=>{const s=getComputedStyle(e),a=lum(s.color),b=lum(s.backgroundColor);return {name:e.textContent.trim(),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),opacity:Number(s.opacity),height:e.getBoundingClientRect().height};});
 });
 for(const c of contrast){assert.ok(c.ratio>=4.5,c.name+' contrast '+c.ratio);assert.equal(c.opacity,1,c.name+' opacity');assert.ok(c.height>=44,c.name+' touch target');}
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
