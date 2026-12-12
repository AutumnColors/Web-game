const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Golden Bridge launches from the Lab and reversibly synchronizes circle and native Julia orbit on mobile',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
  await page.locator('#landing-tutorials > summary').click();
  await page.locator('#golden-bridge-entry').click();
  const f=page.frameLocator('#isolated-tutorial iframe');
  assert.match(await f.locator('#summary').textContent(),/5\/8/);
  const j=f.frameLocator('#j'),m=f.frameLocator('#m');
  await j.locator('canvas').first().waitFor({state:'attached'});
  await m.locator('canvas').first().waitFor({state:'attached'});
  await f.locator('#reset').click();assert.equal(await f.locator('#time-value').textContent(),'0 / 8');
  assert.equal(await f.locator('#orbit').textContent(),'0.000000');
  await f.locator('#step').click();assert.equal(await f.locator('#time-value').textContent(),'1 / 8');
  assert.notEqual(await f.locator('#orbit').textContent(),'0.000000');
  assert.match(await f.locator('#j-open').getAttribute('href'),/golden,3,1,critical/);
  assert.equal(await j.locator('body').evaluate(()=>GoldenBridge.overlayTime()),1);
  assert.equal(await j.locator('body').evaluate(()=>FractalLab.cfg.fractal),'julia');
  assert.equal(await m.locator('body').evaluate(()=>FractalLab.cfg.fractal),'mandelbrot');
  await f.locator('#reset').click();assert.equal(await f.locator('#time-value').textContent(),'0 / 8');
  await f.locator('#next').click();assert.match(await f.locator('#summary').textContent(),/8\/13/);
  await f.locator('#prev').click();assert.match(await f.locator('#summary').textContent(),/5\/8/);
  await f.locator('#probe').selectOption('perturbed');assert.match(await f.locator('#j').getAttribute('src'),/perturbed/);
  await f.locator('#mode').selectOption('fermat');assert.match(await f.locator('#summary').textContent(),/1\/257/);assert.equal(await f.locator('#probe').isDisabled(),true);
  assert.match(await f.locator('#linear').textContent(),/Not an internal rotation/);
  assert.equal(await f.locator('body').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  await f.locator('#close').click();await page.locator('#isolated-tutorial').waitFor({state:'hidden'});
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});
