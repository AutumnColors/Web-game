const test=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
for(const mobile of [true,false])test('Two-sided accumulation · '+(mobile?'phone':'desktop'),async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/logistic-lab/directions.html?from=universal');
 const plot=page.locator('#plot'),ready=(n,mode='generation',view='cascade')=>page.waitForFunction(([n,mode,view])=>{const d=document.querySelector('#plot').dataset;return d.renderedPeriod===String(n)&&d.match===mode&&d.renderedView===view},[n,mode,view]);
 await ready(4);assert.equal(await page.locator('#back').getAttribute('href'),'./');
 for(const n of [4,8,16,32,64,128]){
  if(n!==4){await page.locator('#next').click();await ready(n)}
  assert.equal(+(await plot.getAttribute('data-right-count')),n);assert.ok(+(await plot.getAttribute('data-lambda'))>0);assert.ok(+(await plot.getAttribute('data-band-residual'))<1e-10);assert.ok(+(await plot.getAttribute('data-column-count'))>100);
 }
 await page.locator('#more').click();
 assert.equal(await plot.getAttribute('data-seam'),'joined');
 assert.ok(await page.locator('#critical').isDisabled());
 await page.selectOption('#seam','physical');
 await page.waitForFunction(()=>document.querySelector('#plot').dataset.seam==='physical');
 assert.ok(!(await page.locator('#critical').isDisabled()));
 await page.selectOption('#seam','joined');
 await page.waitForFunction(()=>document.querySelector('#plot').dataset.seam==='joined');
 await page.selectOption('#field','edges');
 await page.waitForFunction(()=>document.querySelector('#plot').dataset.field==='edges');
 await page.selectOption('#field','both');
 await page.selectOption('#match','distance');await ready(128,'distance');
 const d=await plot.evaluate(e=>e.dataset);assert.ok(Math.abs(+d.gapLeft-+d.gapRight)<1e-13);assert.notEqual(d.rightCount,'128');
 await page.selectOption('#view','phase');await ready(128,'distance','phase');await page.selectOption('#match','generation');await ready(128,'generation','phase');await page.selectOption('#view','cascade');await ready(128);await page.locator('#more').click();
 for(const viewport of mobile?[{width:320,height:568},{width:844,height:390}]:[{width:1280,height:800}]){
  await page.setViewportSize(viewport);await page.waitForFunction(()=>Math.abs(document.querySelector('#space').getBoundingClientRect().bottom-document.querySelector('#dock').getBoundingClientRect().top)<2);
  const ok=await page.evaluate(()=>[...document.querySelectorAll('#actions button')].every(e=>{const b=e.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth+1&&b.height>=43&&(e.disabled||e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))}));assert.ok(ok);
  fs.mkdirSync('test-artifacts/logistic',{recursive:true});await page.screenshot({path:'test-artifacts/logistic/directions-'+viewport.width+'x'+viewport.height+'.png'});
 }
 await page.locator('#reset').click();await ready(4);
 await page.locator('#flow-toggle').click();await ready(4,'generation','flow');assert.equal(await plot.getAttribute('data-flow-arrived'),'0');
 const bounds=await plot.evaluate(e=>e.dataset);assert.ok(+bounds.flowStateLo<+bounds.flowDataLo&&+bounds.flowStateHi>+bounds.flowDataHi);assert.ok(+bounds.flowTopMargin>0&&+bounds.flowBottomMargin>0);
 await page.locator('#flow-one').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.flowArrived==='1',null,{timeout:18000});
 assert.equal(await plot.getAttribute('data-flow-launched'),'1');
 await page.locator('#flow-send').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.flowArrived==='1001',null,{timeout:40000});
 assert.equal(await plot.getAttribute('data-flow-launched'),'1001');assert.equal(await plot.getAttribute('data-flow-histogram-total'),'1001');assert.equal(await plot.getAttribute('data-flow-queued'),'0');
 await page.locator('#flow-clear').click();await page.waitForFunction(()=>document.querySelector('#plot').dataset.flowArrived==='0');
 await page.locator('#flow-toggle').click();await ready(4);
 await page.locator('#play').click();await ready(8);await page.locator('#play').click();assert.equal(await page.locator('#play').textContent(),'Play inward');assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
