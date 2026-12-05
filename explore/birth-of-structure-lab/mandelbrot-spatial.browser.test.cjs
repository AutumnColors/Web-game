const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Simple Mandelbrot expedition starts on the full parameter plane, fixes either point and magnifies on mobile',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await page.locator('#expedition-more').click();await page.locator('#mandelbrot-spatial-entry').click();
  const dock=page.locator('#mandelbrot-spatial-dock'),act=k=>dock.locator('[data-act='+k+']');
  const state=()=>page.evaluate(()=>({s:MandelbrotSpatial.status(),v:{...FractalLab.view},fractal:FractalLab.cfg.fractal,mode:FractalLab.cfg.mode,engine:{kind:eng.kind,pw:eng.pw},size:FractalLab.size()}));
  const fit=()=>page.waitForFunction(()=>{const c=document.querySelector('#c');return Math.abs(c.getBoundingClientRect().bottom-TutorialShell.activeDock().getBoundingClientRect().top)<3&&c.width===Math.round(c.clientWidth*DPR)&&c.height===Math.round(c.clientHeight*DPR);});
  await fit();const initial=await state();assert.equal(initial.fractal,'mandelbrot');assert.equal(initial.mode,'escape');assert.deepEqual(initial.engine,{kind:0,pw:2});assert.equal(initial.s.center.re,-1.4011551890920506);assert.equal(initial.v.cx,initial.s.center.re);assert.ok(initial.v.w>=4.2);assert.ok(initial.v.cx+initial.v.w/2>.5);
  // Verify the settled worker output, not just the selected fractal in configuration.
  await page.waitForFunction(()=>FractalLab.settled()&&base?.kind===0&&base.pw===2&&base.W===Wd&&base.H===Hd);
  const samples=await page.evaluate(()=>[0,-1,.6].map(re=>{const [x,y]=FractalLab.toScreen(re,0);return base.T[Math.floor(y)*base.W+Math.floor(x)]===NO;}));
  assert.deepEqual(samples,[true,true,false]);
  await page.waitForFunction(()=>document.querySelector('[data-act=point]').options.length===6);assert.equal(await dock.locator('button').count(),4);assert.equal(await dock.locator('select').count(),1);assert.equal(await dock.locator('input,details').count(),0);
  for(const a of ['point','pick','back','next','stop'])assert.equal(await act(a).isVisible(),true);
  await act('next').click();const next=await state();assert.equal(next.s.level,1);assert.equal(next.v.cx,initial.v.cx);assert.equal(next.v.cy,initial.v.cy);assert.ok(Math.abs(initial.v.w/next.v.w-next.s.factor)<1e-12);
  await act('back').click();assert.deepEqual((await state()).v,initial.v);
  await act('next').click();await act('pick').click();await fit();assert.equal((await state()).s.picking,true);assert.ok((await state()).v.w>=4.2);
  const canvas=page.locator('#c');const rect=await canvas.boundingBox();const pos={x:rect.width*.46,y:rect.height*.45};
  const expected=await page.evaluate(({x,y})=>FractalLab.toWorld(x*DPR,y*DPR),pos);
  await canvas.tap({position:pos});const selected=await state();assert.equal(selected.s.picking,false);assert.ok(Math.abs(selected.s.center.re-expected[0])<.02);assert.ok(Math.abs(selected.s.center.im-expected[1])<.02);
  assert.equal(selected.v.cx,selected.s.center.re);assert.equal(selected.v.cy,selected.s.center.im);
  await act('next').click();const zoomed=await state();assert.equal(zoomed.v.cx,selected.v.cx);assert.equal(zoomed.v.cy,selected.v.cy);assert.ok(Math.abs(selected.v.w/zoomed.v.w-zoomed.s.factor)<1e-12);
  await act('point').selectOption('doubling');const restored=await state();assert.equal(restored.v.cx,initial.v.cx);assert.equal(restored.v.cy,0);assert.equal(restored.s.level,0);
  await act('point').selectOption('tripling-upper');const upper=await state();
  await act('next').click();const rotated=await state();assert.equal(rotated.s.level,1);assert.ok(Math.abs(upper.v.w/rotated.v.w-Math.hypot(4.60022558,8.98122473))<1e-11);assert.ok(Math.abs(rotated.v.a+Math.atan2(8.98122473,4.60022558))<1e-12);
  await act('back').click();assert.deepEqual((await state()).v,upper.v);
  await act('point').selectOption('tripling-lower');await act('next').click();assert.ok((await state()).v.a>0);
  await act('point').selectOption('fibonacci');await act('next').click();const fib1=await state();await act('next').click();const fib2=await state();assert.equal(fib2.s.level,2);assert.ok(Math.abs(fib1.v.w/fib2.v.w-11.866)<.01);
  await act('point').selectOption('doubling');
  await page.setViewportSize({width:844,height:390});await fit();await act('next').click();const landscape=await state();assert.equal(landscape.v.cx,initial.v.cx);assert.equal(landscape.v.cy,0);assert.equal(landscape.s.level,1);assert.equal(landscape.fractal,'mandelbrot');
  for(const a of ['point','pick','back','next','stop']){
   const el=act(a);assert.equal(await el.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button,select')===e;}),true);
  }
  await act('stop').click();assert.equal(await page.evaluate(()=>TutorialShell.activeDock()),null);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
