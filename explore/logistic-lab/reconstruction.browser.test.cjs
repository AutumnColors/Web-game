const test=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
for(const mobile of [true,false])test('Logistic reconstruction · '+(mobile?'phone':'desktop'),async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/logistic-lab/reconstruction.html?from=universal');
 const plot=page.locator('#plot'),ready=(n,s)=>page.waitForFunction(([n,s])=>{const d=document.querySelector('#plot').dataset;return d.renderedPeriod===String(n)&&d.renderedStep===String(s)},[n,s]);
 await ready(128,0);assert.match(await page.locator('#back').getAttribute('href'),/birth-of-structure-lab/);
 for(const n of [4,8,16,32,64,128]){
  await page.selectOption('#depth',String(n));await page.locator('#reset').click();await ready(n,0);
  for(let s=1;s<=7;s++){await page.locator('#next').click();await ready(n,s)}
  assert.equal(await plot.getAttribute('data-seam-error'),'0');assert.ok(await page.locator('#next').isDisabled());
  await page.locator('#previous').click();await ready(n,6);await page.locator('#next').click();await ready(n,7);
 }
 await page.locator('#more').click();
 await page.selectOption('#normalization','raw');await page.waitForFunction(()=>document.querySelector('#plot').dataset.renderedNormalization==='raw');assert.ok(+(await plot.getAttribute('data-seam-error'))>.01);
 await page.selectOption('#normalization','fixed');await page.selectOption('#links','both');await page.waitForFunction(()=>document.querySelector('#plot').dataset.renderedLinks==='both'&&document.querySelector('#plot').dataset.seamError==='0');
 await page.selectOption('#probe','upper');await page.selectOption('#direction','1');await page.selectOption('#probe','none');await page.selectOption('#links','none');await page.locator('#more').click();
 for(const viewport of mobile?[{width:320,height:568},{width:390,height:844},{width:844,height:390}]:[{width:1024,height:768},{width:1280,height:800}]){
  await page.setViewportSize(viewport);await page.waitForFunction(()=>Math.abs(document.querySelector('#space').getBoundingClientRect().bottom-document.querySelector('#dock').getBoundingClientRect().top)<2);
  const layout=await page.evaluate(()=>{const dock=document.querySelector('#dock').getBoundingClientRect(),p=document.querySelector('#plot').getBoundingClientRect();return {p:{height:p.height,bottom:p.bottom},dock:{top:dock.top,bottom:dock.bottom},w:innerWidth,h:innerHeight,buttons:[...document.querySelectorAll('#actions button')].map(e=>{const b=e.getBoundingClientRect();return {x:b.left,right:b.right,h:b.height,hit:e.disabled||e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}})}});
  assert.ok(layout.p.height>100&&layout.dock.bottom<=layout.h+1,JSON.stringify(layout));for(const b of layout.buttons)assert.ok(b.x>=0&&b.right<=layout.w+1&&b.h>=43&&b.hit,JSON.stringify(layout));
  fs.mkdirSync('test-artifacts/logistic',{recursive:true});await page.screenshot({path:'test-artifacts/logistic/'+(mobile?'phone':'desktop')+'-'+viewport.width+'x'+viewport.height+'.png'});
 }
 await page.locator('#reset').click();await ready(128,0);await page.locator('#play').click();await ready(128,1);await page.locator('#play').click();assert.equal(await page.locator('#play').textContent(),'Play');
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

test('Universal Lab links to dedicated Logistic Map Lab; reconstruction remains accessible',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const root='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
 for(const [id,destination] of [['logistic-reconstruction-entry','reconstruction.html']]){
  await page.goto(root,{waitUntil:'load'});
  const entry=page.locator('#'+id);await entry.waitFor({state:'visible'});
  assert.ok(await entry.isVisible());await entry.click();
  await page.waitForURL(url=>url.pathname.endsWith('/logistic-lab/'+destination));
  await page.waitForFunction(()=>!!document.querySelector('#plot')?.dataset.renderedPeriod);
  assert.match(await page.locator('#back').getAttribute('href'),/birth-of-structure-lab/);
  await page.locator('#back').click();await page.waitForURL(root);
 }
 // The priority menu deliberately hides lower-ranked expeditions.
 const directions=page.locator('#logistic-directions-entry'),more=page.locator('#expedition-more');
 await page.waitForFunction(()=>document.querySelector('#expedition-more')?.getAttribute('aria-expanded')==='false');
 assert.equal(await directions.isVisible(),false);
 await more.click();assert.equal(await more.getAttribute('aria-expanded'),'true');
 await directions.waitFor({state:'visible'});
 await more.click();assert.equal(await more.getAttribute('aria-expanded'),'false');
 assert.equal(await directions.isVisible(),false);
 await more.click();await directions.waitFor({state:'visible'});
 await directions.click();await page.waitForURL('**/explore/logistic-lab/');
 const entry=page.locator('#two-sided-expedition');assert.ok(await entry.isVisible());await entry.click();await page.waitForURL('**/explore/logistic-lab/directions.html');
 await page.waitForFunction(()=>!!document.querySelector('#plot')?.dataset.renderedPeriod);assert.ok(await page.locator('#flow-toggle').isVisible());
 await page.locator('#back').click();await page.waitForURL('**/explore/logistic-lab/');
 }finally{await browser.close()}
});
