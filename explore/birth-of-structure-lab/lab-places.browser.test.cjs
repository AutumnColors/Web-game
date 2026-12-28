'use strict';
/* The way back: the arrow and the browser's back button return to the place a plane was opened from. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL=(process.env.LAB_ORIGIN||'http://127.0.0.1:8765')+'/explore/birth-of-structure-lab/';
let browser;test.after(async()=>{await browser?.close();});
async function phone(hash,fn){
  browser??=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
  try{await page.goto(URL+hash,{waitUntil:'load'});await fn(page);assert.deepEqual(errors,[]);}finally{await context.close();}
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const arrow=page=>page.locator('#birth-end-expedition');
const here=page=>page.evaluate(()=>({f:cfg.fractal,cx:view.cx,cy:view.cy,w:view.w,pin:pin&&[pin.re,pin.im],depth:LabPlaces.depth}));
const settled=(page,n)=>page.waitForFunction(n=>(history.state?.labPlace|0)===n&&LabPlaces.depth===n,n);
const START='#f=mandelbrot&x=-0.75&y=0&w=3.2&it=200',P=[-1.25066,.02012];
// zoom in on a place far from the start, and pin a point that is not at the centre of the screen
const goDeep=(page,p=P,w=.02)=>page.evaluate(([p,w])=>{applyConfig(clone(cfg),{cx:p[0]+w/5,cy:p[1]-w/6,w,a:0});setMandelbrotPin({re:p[0],im:p[1]});},[p,w]);
const atPoint=async(page,f='mandelbrot',p=P,w=.02)=>{const s=await here(page);assert.equal(s.f,f);assert.deepEqual(s.pin,p);assert.ok(Math.abs(s.cx-p[0])<1e-12&&Math.abs(s.cy-p[1])<1e-12,'centred on the point: '+JSON.stringify(s));assert.ok(Math.abs(s.w/w-1)<1e-9,'same zoom');};

test('the arrow returns from a Julia set to its point, then to the starting checkpoint, then to the menu',()=>phone(START,async page=>{
  await goDeep(page);
  await button(page,'Navigation').click();await button(page,'Open Julia at pinned c').click();
  assert.equal((await here(page)).f,'julia');await settled(page,1);
  await page.evaluate(()=>applyConfig(clone(cfg),{cx:.3,cy:.2,w:.4,a:0}));   // look around in the Julia set
  assert.equal(await arrow(page).getAttribute('aria-label'),'Back to the previous view');
  await arrow(page).click();await atPoint(page);await settled(page,0);
  await page.waitForTimeout(700);assert.match(page.url(),/#f=mandelbrot&/);
  assert.equal(await arrow(page).getAttribute('aria-label'),'Return to starting checkpoint');
  await arrow(page).click();const s=await here(page);assert.deepEqual([s.f,s.cx,s.cy,s.w],['mandelbrot',-.75,0,3.2]);
  await arrow(page).click();assert.equal(await page.locator('#cfg').evaluate(e=>e.classList.contains('on')),true);
}));

test("the browser's back button does the same, also after a reload inside the Julia set",()=>phone(START,async page=>{
  await goDeep(page);await page.evaluate(()=>QuadraticPair.openJulia(pin));await settled(page,1);
  await page.goBack();await settled(page,0);await atPoint(page);
  await page.evaluate(()=>QuadraticPair.openJulia(pin));await settled(page,1);
  await page.waitForTimeout(700);await page.reload({waitUntil:'load'});
  let s=await here(page);assert.deepEqual([s.f,s.depth],['julia',1]);
  await arrow(page).click();await atPoint(page);await settled(page,0);
  await page.waitForTimeout(700);await page.reload({waitUntil:'load'});
  s=await here(page);assert.deepEqual([s.f,s.depth],['mandelbrot',0]);assert.ok(Math.abs(s.w/.02-1)<1e-9);
}));

test('several planes deep, back goes one place at a time',()=>phone(START,async page=>{
  await goDeep(page);await page.evaluate(()=>QuadraticPair.openJulia(pin));await settled(page,1);
  await page.evaluate(()=>{applyConfig(clone(cfg),{cx:.3,cy:.2,w:.4,a:0});QuadraticPair.openMandelbrot();});await settled(page,2);
  assert.equal((await here(page)).f,'mandelbrot');
  await arrow(page).click();await settled(page,1);
  const s=await here(page);assert.deepEqual([s.f,s.cx,s.cy,s.w],['julia',.3,.2,.4]);
  await arrow(page).click();await settled(page,0);await atPoint(page);
}));

test("Path Finder's Julia player goes back to the landmark it was opened from",()=>phone(START,async page=>{
  await goDeep(page,[-1,0],1);
  await button(page,'Path Finder').click();const panel=page.locator('#unified-panel');
  await panel.locator('[data-find]').click();await panel.locator('[data-plane]').waitFor();
  await panel.locator('[data-next]').click();
  const c=await page.evaluate(()=>JuliaAlbumMarkers&&document.querySelector('[data-copy]').textContent);
  await page.evaluate(()=>{view.w=.05;view.cx=-1.2;view.cy=.01;clampView();});
  await panel.locator('[data-plane]').click();await settled(page,1);
  const start=await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]);
  await panel.locator('[data-fold]').click();await panel.locator('[data-next]').click();
  assert.notDeepEqual(await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]),start);
  await arrow(page).click();await settled(page,0);
  const s=await here(page);assert.equal(s.f,'mandelbrot');assert.deepEqual([s.cx,s.cy],start);assert.ok(Math.abs(s.w/.05-1)<1e-9);
  assert.equal(await panel.locator('[data-copy]').textContent(),c,'the panel is at the starting landmark');
  assert.equal(await panel.locator('[data-plane]').textContent(),'Open Julia player');
  // its own button goes back too, and leaves nothing behind for the arrow
  await panel.locator('[data-plane]').click();await settled(page,1);
  await panel.locator('[data-plane]').click();await settled(page,0);assert.equal((await here(page)).f,'mandelbrot');
}));

test('other families, Multibrot and the exponential plane return to their point',async t=>{
  for(const [name,hash,p,w,f] of [['Multibrot','#f=multibrot&n=4&x=0&y=0&w=3&it=80',[.4,.6],.1,'multibrot'],['sine','#f=sineparam&x=2.6&y=0&w=1.2&it=30',[2.35,.01],.2,'sineparam']])
    await t.test(name,()=>phone(hash,async page=>{
      await goDeep(page,p,w);await button(page,'Navigation').click();
      await page.getByRole('button',{name:/^Open (Julia at pinned c|dynamical plane of the pin)$/}).click();await settled(page,1);
      assert.notEqual((await here(page)).f,f);await arrow(page).click();await settled(page,0);await atPoint(page,f,p,w);
    }));
  await t.test('exponential',()=>phone('#f=expparam&x=0&y=0&w=6&it=60',async page=>{
    await page.evaluate(()=>{applyConfig(clone(cfg),{cx:.2,cy:.1,w:1,a:0});ExponentialUI.placeAt(.3,.2);ExponentialUI.openJulia(pin);});await settled(page,1);
    await arrow(page).click();await settled(page,0);await atPoint(page,'expparam',[.3,.2],1);
  }));
});

test('a new launch from the menu forgets the old places',()=>phone(START,async page=>{
  await page.evaluate(()=>{setMandelbrotPin({re:-.1,im:.7});QuadraticPair.openJulia(pin);});await settled(page,1);
  await page.evaluate(()=>openCfg());await page.locator('#useCfg').evaluate(b=>b.click());
  await page.waitForFunction(()=>!document.getElementById('cfg').classList.contains('on')&&LabPlaces.depth===0);
}));
