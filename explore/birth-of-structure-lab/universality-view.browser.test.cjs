const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const ORIGIN='http://127.0.0.1:8765',LAB=ORIGIN+'/explore/birth-of-structure-lab/',ALBUM=ORIGIN+'/explore/julia-album/';
const SHOTS=path.join(__dirname,'../../test-artifacts/universality-view');
async function launch(){
  let options={headless:true};
  if(process.env.ALBUM_TEST_SPARTICUZ){const binary=require('@sparticuz/chromium').default;options={...options,executablePath:await binary.executablePath(),args:binary.args};}
  return chromium.launch(options);
}
async function phone(browser,width=390,height=844){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));return page;
}
const ready=page=>page.waitForFunction(()=>['1','unsupported'].includes(document.getElementById('uvView')?.dataset.ready),{},{timeout:90000});
const frameDone=(page,after=0)=>page.waitForFunction(a=>{const f=window.UniversalityView?.frame();return f&&f.done&&f.id>a;},after,{timeout:90000});
const state=page=>page.evaluate(()=>UniversalityView.state());
const shot=async(page,name)=>{fs.mkdirSync(SHOTS,{recursive:true});await page.screenshot({path:path.join(SHOTS,name+'.png')});};

test('album → viewer → reload → back keeps class, specimen, level, frame and the A/B selection',{timeout:240000},async()=>{
  const browser=await launch();
  try{
    const page=await phone(browser);
    await page.goto(ALBUM);await page.waitForSelector('.cell');
    await page.evaluate(()=>AlbumSelect.ready);
    await page.evaluate(()=>{AlbumSelect.select('acc:d2-p2');AlbumSelect.select('acc:d2-p3-upper');});
    const slots=await page.evaluate(()=>AlbumSelect.slots);
    assert.equal(slots.filter(Boolean).length,2);
    // renormalization record detail carries the same registry action
    await page.getByRole('button',{name:'Degree 4, cycle 2, 1 records',exact:true}).click();
    assert.match(await page.locator('#detailBody').innerText(),/Universality: Dictionary α, δ and coefficients exist/);
    await page.locator('#close').click();
    await page.locator('#uniTab').click();
    await page.waitForSelector('.uni-card');
    assert.equal(await page.locator('.uni-card').count(),6);
    assert.ok(new URL(page.url()).searchParams.get('view')==='universality');
    assert.equal(await page.locator('.uni-card[data-class-id="quartic-doubling"] a[data-universality]').count(),0,'unsupported classes have no viewer link');
    assert.match(await page.locator('.uni-card[data-class-id="quartic-doubling"]').innerText(),/not been validated/);
    assert.match(await page.locator('.uni-card[data-class-id="quadratic-tripling-upper"]').innerText(),/agrees with the reference/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'album fits the phone width');
    const fib=page.locator('[data-experiment-id="fibonacci"] a');assert.match(await fib.getAttribute('href'),/family=fibonacci/);
    const rotations=page.locator('#fibonacci-rotation-collection');
    await rotations.locator('summary').click();
    assert.equal(await rotations.locator('[data-fibonacci-order]').count(),11);
    for(const order of ['13','21','34','55','89','144','233','377','610','987','limit']){
      const hashes=await rotations.locator('[data-fibonacci-order="'+order+'"] a').evaluateAll(as=>as.map(a=>new URL(a.href).hash.slice(1)));
      assert.equal(hashes.length,4);
      const [m,j,dm,dj]=hashes.map(s=>new URLSearchParams(s));
      assert.equal(m.get('pc'),j.get('c'));assert.equal(dm.get('pc'),dj.get('c'));
      assert.notEqual(m.get('pc'),dm.get('pc'));assert.equal(m.get('w'),dm.get('w'));
      assert.equal(j.get('w'),dj.get('w'));
    }
    await rotations.locator('summary').click();
    await shot(page,'album-universality');
    await page.locator('.uni-card[data-class-id="quadratic-tripling-upper"] a[data-universality]').click();
    await ready(page);await frameDone(page);
    let s=await state(page);
    assert.equal(s.cls,'quadratic-tripling-upper');assert.equal(s.sp,'native-gsk-upper');assert.equal(s.n,2);assert.equal(s.src,'native');assert.equal(s.tf,'aligned');
    const lab=await page.evaluate(()=>({fractal:FractalLab.cfg.fractal,seed:FractalLab.cfg.seed}));
    assert.equal(lab.fractal,'julia');assert.equal(lab.seed.im,0.7836606508052,'the lab underneath holds the specimen');
    await page.locator('#uvStep').click();await frameDone(page);
    s=await state(page);assert.equal(s.n,3);
    const before=await page.evaluate(()=>UniversalityView.frame().hash);
    await page.reload();await ready(page);await frameDone(page);
    s=await state(page);assert.equal(s.n,3);assert.equal(s.cls,'quadratic-tripling-upper');
    assert.equal(await page.evaluate(()=>UniversalityView.frame().hash),before,'reload restores the same computed frame');
    await page.goBack();
    await page.waitForSelector('#uniCollection:not([hidden]) .uni-card',{timeout:60000});
    assert.deepEqual(await page.evaluate(()=>AlbumSelect.ready.then(()=>AlbumSelect.slots)),slots,'A/B selection preserved');
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
});

test('320 px phone: no clipping; step, play and pause; raw frames change; aligned comparison diagnostics',{timeout:240000},async()=>{
  const browser=await launch();
  try{
    const page=await phone(browser,320,640);
    await page.goto(LAB+'?uv=quadratic-tripling-upper&usp=native-gsk-upper&un=1&usrc=native&utf=raw&ucam=0,0,4#f=julia&jp=2&c=-0.0236411685377,0.7836606508052&m=escape');
    await ready(page);await frameDone(page);
    const layout=await page.evaluate(()=>{const out=[...document.querySelectorAll('#uvView button,#uvView select,#uvView input')].filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1;}).map(e=>e.id||e.textContent);
      const stage=document.getElementById('uvStage').getBoundingClientRect();return {out,scroll:document.documentElement.scrollWidth,iw:innerWidth,stage:stage.height,top:document.getElementById('uvTop').getBoundingClientRect().top};});
    assert.deepEqual(layout.out,[]);assert.ok(layout.scroll<=layout.iw);assert.ok(layout.stage>150,'field remains visible: '+layout.stage);assert.ok(layout.top>=0);
    await shot(page,'phone-320-raw');
    const h1=await page.evaluate(()=>UniversalityView.frame().hash);let id=await page.evaluate(()=>UniversalityView.frame().id);
    await page.locator('#uvStep').click();await frameDone(page,id);
    const h2=await page.evaluate(()=>UniversalityView.frame().hash);
    assert.notEqual(h1,h2,'the raw laboratory view evolves with n');
    assert.equal((await state(page)).n,2);
    id=await page.evaluate(()=>UniversalityView.frame().id);await page.locator('#uvBack').click();await frameDone(page,id);
    assert.equal((await state(page)).n,1);
    // play advances one level per finished frame and stops at the last level
    await page.locator('#uvPlay').click();
    await page.waitForFunction(()=>UniversalityView.state().n>=3,{},{timeout:90000});
    await page.locator('#uvPlay').click();
    const paused=(await state(page)).n;await page.waitForTimeout(2500);
    assert.equal((await state(page)).n,paused,'pause stops the animation');
    await page.locator('#uvPlay').click();
    await page.waitForFunction(()=>UniversalityView.state().n===4&&UniversalityView.frame().done,{},{timeout:120000});
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#uvPlay').getAttribute('aria-label'),'Play','no runaway animation after the last level');
    // aligned fixed-point model against the reference g′ on a common domain
    await page.locator('#uvSrc button[data-v="fixed"]').click();
    await page.locator('#uvTf button[data-v="aligned"]').click();
    await page.locator('#uvCmp button[data-v="split"]').click();
    await page.locator('#uvLevel').fill('3');
    await page.waitForFunction(()=>{const f=UniversalityView.frame();return f&&f.done&&f.compare&&UniversalityView.state().n===3&&UniversalityView.state().cmp==='split';},{},{timeout:120000});
    const f=await page.evaluate(()=>UniversalityView.frame());
    assert.ok(f.compare.coverage>.2&&f.compare.rms<.05,'aligned model ≈ reference: '+JSON.stringify(f.compare));
    const diag=await page.locator('#uvDiag').innerText();
    for(const k of ['N = p·mⁿ','Reference α','Model-implied α','Fixed-point residual','Frame S','rotation arg S','Actual vs reference','common coverage','Convention check','Resolution'])assert.ok(diag.includes(k),'diagnostic '+k);
    assert.match(diag,/27/);
    await shot(page,'phone-320-split-aligned');
    // δ on demand
    await page.locator('#uvDelta').evaluate(e=>e.closest('details').open=true);
    await page.locator('#uvMeasureDelta').click();
    assert.match(await page.locator('#uvDelta').innerText(),/Measured δ: 4\.60/);
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
});

test('unsupported class, lab entry and exit, and normal Julia/Mandelbrot/Explore defaults',{timeout:240000},async()=>{
  const browser=await launch();
  try{
    const page=await phone(browser);
    await page.goto(LAB+'?uv=quartic-doubling#f=julia&jp=4&c=-1.1683633962002842,0&m=escape');
    await ready(page);
    assert.equal(await page.locator('#uvView').getAttribute('data-ready'),'unsupported');
    assert.match(await page.locator('#uvBlocked').innerText(),/not been validated for critical degree 4/);
    assert.equal(await page.evaluate(()=>UniversalityView.frame()),null,'no field, no misleading values');
    assert.equal(await page.locator('#uvPlay').isDisabled(),true);
    assert.doesNotMatch(await page.locator('#uvDiag').innerText(),/Measured αₙ/);
    await shot(page,'unsupported');
    await page.locator('#uvExit').click();
    assert.equal(await page.locator('#uvView').isHidden(),true);
    assert.equal(new URL(page.url()).searchParams.has('uv'),false);
    await page.waitForFunction(()=>window.FractalLab?.cfg?.fractal==='julia'&&FractalLab.cfg.juliaPower===4&&FractalLab.layers().length>0,{},{timeout:60000});
    await page.goBack();await ready(page);assert.equal((await state(page)).cls,'quartic-doubling','back returns into the view');

    // Explore default: the landing opens without the view; the entry switches it on and back switches it off
    await page.goto(LAB);
    await page.waitForFunction(()=>!!window.FractalLab&&!!document.getElementById('universality-view-entry'));
    assert.equal(await page.evaluate(()=>!!document.getElementById('uvView')&&!document.getElementById('uvView').hidden),false);
    await page.evaluate(()=>document.getElementById('universality-view-entry').click());
    await ready(page);await frameDone(page);
    assert.equal((await state(page)).cls,'quadratic-doubling');assert.equal(new URL(page.url()).searchParams.get('uv'),'quadratic-doubling');
    await page.goBack();
    await page.waitForFunction(()=>document.getElementById('uvView').hidden);

    // ordinary renderers are untouched
    await page.goto('about:blank');await page.goto(LAB+'#f=mandelbrot&m=escape&x=-0.5&y=0&w=3.5');
    await page.waitForFunction(()=>window.FractalLab?.cfg?.fractal==='mandelbrot'&&FractalLab.layers().length>0,{},{timeout:60000});
    assert.equal(await page.evaluate(()=>document.getElementById('uvView')),null,'the view is built only when asked for');
    await page.goto('about:blank');await page.goto(LAB+'#f=julia&jp=2&c=-0.12256116687665,0.74486176661974&m=escape');
    await page.waitForFunction(()=>window.FractalLab?.cfg?.fractal==='julia'&&FractalLab.layers().length>0,{},{timeout:60000});
    assert.ok(!(await page.evaluate(()=>FractalLab.cfg.returnMap)),'ordinary escape-time Julia, no return map');
    await page.goto(ORIGIN+'/');
    await page.waitForFunction(()=>!!document.querySelector('a[href*="explore/birth-of-structure-lab/"]')&&!!document.querySelector('a[href*="explore/julia-album/"]'),{},{timeout:30000});
    assert.deepEqual(page.errors,[]);
  }finally{await browser.close();}
});
