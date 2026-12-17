'use strict';
/* Pin orbit (phone): one switch in the Layers panel for every plane, the orbit's first values in the pin label,
   the link key po=1 across reload, a disabled switch where no orbit exists, and the declared zoom-out range. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
async function phone(fn){
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(URL,{waitUntil:'load'});
    await fn(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
const apply=(page,patch,cam)=>page.evaluate(([patch,cam])=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),...patch},cam);},[patch,cam]);
const layers=async page=>{ await page.getByRole('button',{name:'Layers',exact:true}).click(); return page.locator('#pinOrbitToggle'); };

test('PR smoke: pin orbit switch on the Mandelbrot plane shows the critical orbit and survives reload',()=>phone(async page=>{
  await apply(page,{fractal:'mandelbrot',mode:'escape'},{cx:-0.5,cy:0,w:3,a:0});
  await page.evaluate(()=>setMandelbrotPin({re:-1,im:0}));
  const toggle=await layers(page);
  assert.equal(await toggle.isEnabled(),true); assert.equal(await toggle.isChecked(),false);
  assert.match(await page.locator('#pin-orbit-panel small').textContent(),/Parameter plane: the critical orbit of 0/);
  await toggle.check();
  assert.deepEqual(await page.evaluate(()=>PinOrbit.lines()),['z₁ = -1 + 0i','z₂ = 0 + 0i','z₃ = -1 + 0i','200 steps drawn']);
  await page.waitForFunction(()=>location.hash.includes('po=1')&&location.hash.includes('pc=-1,0'));
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='mandelbrot'&&!!pin);
  assert.equal(await page.evaluate(()=>PinOrbit.enabled),true);
  assert.equal((await page.evaluate(()=>PinOrbit.lines()))[0],'z₁ = -1 + 0i');
  await page.waitForTimeout(700); assert.match(await page.evaluate(()=>location.hash),/po=1/);
}));

test('pin orbit follows z₀ on Julia and kernel planes, is disabled on constructions; Feigenbaum zooms out to its working range',()=>phone(async page=>{
  await apply(page,{fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:'escape'},{cx:0,cy:0,w:3,a:0});
  await page.evaluate(()=>{pin={re:0.5,im:0,d:6,r:classify(0.5,0,eng)};PinOrbit.setEnabled(true);});
  assert.equal((await page.evaluate(()=>PinOrbit.lines()))[0],'z₁ = -0.75 + 0i');
  await apply(page,{fractal:'feigenbaumfp',mode:'ufpoutcome',fk:{...(await page.evaluate(()=>cfg.fk)),feigenbaumfp:{mode:'native'}}},{cx:0,cy:0,w:8,a:0});
  await page.evaluate(()=>{pin={re:0,im:0,d:6,r:classify(0,0,eng)};});
  assert.deepEqual((await page.evaluate(()=>PinOrbit.lines())).slice(0,2),['z₁ = 1 + 0i','z₂ = -0.399535 + 0i']);
  assert.equal(await page.evaluate(()=>{view.w=1e6;clampView();return view.w;}),2e4);
  await apply(page,{fractal:'mandelbrot',mode:'escape'},{cx:-0.5,cy:0,w:3,a:0});
  assert.ok(await page.evaluate(()=>{view.w=1e6;clampView();return Math.abs(view.w-HOME.w*2.2)<1e-9;}),'other planes keep 2.2 × home');
  await apply(page,{fractal:'koch',mode:'construction',geometryDepth:3},{cx:0,cy:0,w:1.4,a:0});
  const toggle=await layers(page);
  assert.equal(await toggle.isDisabled(),true); assert.match(await page.locator('#pin-orbit-panel small').textContent(),/no orbit/);
}));
