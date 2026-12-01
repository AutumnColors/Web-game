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
 const contrast=await page.locator('#realViewer button, #realViewer select').evaluateAll(nodes=>{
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
 // Free navigation is independent from mathematical actions and survives view switching.
 await act('reset').click();
 await page.waitForFunction(()=>document.querySelector('#realReadout').textContent.includes('δ 0 · α 0'));
 const camera=()=>page.evaluate(()=>window.RealDynamicsViewer.camera());
 const home=await camera(),box=await page.locator('#realCanvas').boundingBox(),px=box.x+box.width*.55,py=box.y+box.height*.5;
 await page.mouse.move(px,py);await page.mouse.down();await page.mouse.move(px+30,py+35,{steps:3});await page.mouse.up();
 const moved=await camera();assert.notEqual(moved.r,home.r);assert.notEqual(moved.x,home.x);assert.equal(moved.rSpan,home.rSpan);
 await page.locator('#realAxis').selectOption('r');await act('zoom-in').click();
 const zoomed=await camera();assert.ok(zoomed.rSpan<moved.rSpan);assert.equal(zoomed.xSpan,moved.xSpan);
 await page.locator('#realAnchor').selectOption('center');await act('alpha').click();
 const scaled=await camera();assert.equal(scaled.x,zoomed.x);assert.equal(scaled.orientation,-zoomed.orientation);assert.equal(scaled.rSpan,zoomed.rSpan);
 await act('back').click();assert.deepEqual(await camera(),zoomed);
 await page.locator('#realViewMode').selectOption('return-map');
 await act('zoom-in').click();
 await page.locator('#realViewMode').selectOption('bifurcation');assert.deepEqual(await camera(),zoomed);
 // Two real touch contacts, using Chromium's touch input rather than synthetic DOM events.
 await page.locator('#realAxis').selectOption('both');
 const client=await page.context().newCDPSession(page),touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[{x:px-25,y:py,id:1},{x:px+25,y:py,id:2}]);
 await touch('touchMove',[{x:px-60,y:py,id:1},{x:px+60,y:py,id:2}]);
 await touch('touchEnd',[]);
 await page.waitForFunction(old=>window.RealDynamicsViewer.camera().rSpan<old,zoomed.rSpan);
 const pinched=await camera();assert.ok(pinched.xSpan<zoomed.xSpan);
 // Whole-domain overview and portable checkpoint round-trip.
 const cp=await page.evaluate(()=>window.RealDynamicsViewer.capture());
 await act('overview').click();const overview=await camera();assert.equal(overview.r,4);assert.equal(overview.rSpan,4);
 await act('back').click();assert.deepEqual(await camera(),pinched);
 await page.locator('#realViewMode').selectOption('return-map');
 await act('both').click();const doubled=await page.evaluate(()=>window.RealDynamicsViewer.capture());
 await act('zoom-in').click();await act('back').click();
 assert.deepEqual(await page.evaluate(()=>window.RealDynamicsViewer.capture()),doubled);
 await page.evaluate(c=>window.RealDynamicsViewer.restore(c),cp);
 assert.deepEqual(await page.evaluate(()=>window.RealDynamicsViewer.capture()),cp);
 const bounds=await act('both').boundingBox();assert.ok(bounds.y+bounds.height<=844);
 await act('clean').click();assert.equal(await page.locator('#realControls').isVisible(),false);
 await act('clean').click();await act('close').click();assert.equal(await page.locator('#realViewer').isVisible(),false);
 assert.deepEqual(await legacy(),before);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
