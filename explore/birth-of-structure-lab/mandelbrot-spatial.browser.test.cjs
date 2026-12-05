const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Mandelbrot expedition fixes, scales, compares, picks and exits on phone and landscape',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await page.locator('#expedition-more').click();await page.locator('#mandelbrot-spatial-entry').click();
  const dock=page.locator('#mandelbrot-spatial-dock'),act=k=>dock.locator('[data-act='+k+']');
  const state=()=>page.evaluate(()=>({s:MandelbrotSpatial.status(),v:{...FractalLab.view},fractal:FractalLab.cfg.fractal}));
  const fit=()=>page.waitForFunction(()=>Math.abs(document.querySelector('#c').getBoundingClientRect().bottom-TutorialShell.activeDock().getBoundingClientRect().top)<3);
  await fit();const initial=await state();assert.equal(initial.fractal,'mandelbrot');assert.equal(initial.s.center.re,-1.4011551890920506);
  await act('next').click();const next=await state();assert.equal(next.s.level,1);assert.equal(next.v.cx,initial.v.cx);assert.equal(next.v.cy,initial.v.cy);assert.ok(Math.abs(initial.v.w/next.v.w-next.s.factor)<1e-12);
  await act('back').click();assert.deepEqual((await state()).v,initial.v);
  await act('next').click();await dock.locator('details').nth(2).locator('summary').click();await act('compare').click();assert.match(await dock.locator('[data-difference]').textContent(),/Different samples:/);
  await dock.locator('details').nth(2).locator('summary').click();
  await act('overview').click();await fit();
  const canvas=page.locator('#c');const rect=await canvas.boundingBox();const pos={x:rect.width*.46,y:rect.height*.45};
  const expected=await page.evaluate(({x,y})=>FractalLab.toWorld(x*DPR,y*DPR),pos);
  await canvas.tap({position:pos});const selected=await state();assert.equal(selected.s.picking,false);assert.ok(Math.abs(selected.s.center.re-expected[0])<.01);assert.ok(Math.abs(selected.s.center.im-expected[1])<.01);
  assert.equal(selected.v.cx,selected.s.center.re);assert.equal(selected.v.cy,selected.s.center.im);
  await dock.locator('details').nth(1).locator('summary').click();await dock.locator('[data-preset]').selectOption('complex');
  await dock.locator('[data-factor]').fill('3');await act('factor').click();await act('next').click();const complex=await state();
  assert.equal(complex.s.factor,3);assert.equal(complex.v.cx,-.125);assert.equal(complex.v.cy,3*Math.sqrt(3)/8);assert.ok(Math.abs(complex.v.w-.4)<1e-12);
  await page.setViewportSize({width:844,height:390});await fit();await act('next').click();assert.equal((await state()).v.cy,complex.v.cy);
  await act('stop').click();assert.equal(await page.evaluate(()=>TutorialShell.activeDock()),null);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
