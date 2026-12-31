'use strict';
/* Renormalization circle in every dynamical family of the registry: return maps in the native renderer. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const FK=require('./family-kernels.js'),A=require('./renormalization-adapters.js'),saved=require('../../shared/universality/classes.json');
const URL=(process.env.LAB_ORIGIN||'http://127.0.0.1:8765')+'/explore/birth-of-structure-lab/';
let browser;test.after(async()=>{await browser?.close();});
async function phone(hash,fn,viewport={width:390,height:844}){
  browser??=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
  try{await page.goto(URL+hash,{waitUntil:'load'});await settle(page);await fn(page);assert.deepEqual(errors,[]);}finally{await context.close();}
}
const settle=page=>page.waitForFunction(()=>settled(),null,{timeout:120000});
const circle=page=>page.getByRole('button',{name:'Renormalization',exact:true});
const open=async page=>{await circle(page).click();await page.evaluate(()=>RenormalizationPanel.load());return page.locator('#renormalization-panel');};
const read=page=>page.evaluate(()=>{const s=RenormalizationPanel.state();return {...s,map:cfg.renorm?{N:cfg.renorm.period,q:cfg.renorm.q,s:cfg.renorm.scale}:null,ret:eng.ret?.period??null,layer:cfg.mode,cam:{...view}};});
const same=(a,b)=>{for(const k of ['cx','cy','w'])assert.ok(Math.abs(a[k]-b[k])<=1e-9*Math.max(1,b.w),k+': '+a[k]+' vs '+b[k]);assert.ok(Math.abs(Math.sin((a.a-b.a)/2))<1e-9);};
const LAMBDA=Math.PI*saved.classes.find(k=>k.id==='real-doubling-2').members.find(m=>m.name==='Sine').accumulation;
const SINE='#f=sine&kp='+LAMBDA+',0&x=1.2&y=0.1&w=5&it=60';

test('every family: capability, one honest step, and back',async t=>{
  for(const f of Object.values(FK.FAMILIES))await t.test(f.id,()=>phone('#f='+f.spaces.dynamical.id+'&it=12'+(f.id==='newton'?'&kp=0.2,0.1':''),async page=>{
    const cap=A.capability({fractal:f.spaces.dynamical.id,fk:FK.defaults()});
    if(cap.status==='unavailable'){await circle(page).waitFor({state:'hidden'});assert.match(await page.evaluate(()=>RenormalizationPanel.step(1)),/No renormalization provider/);return;}
    const panel=await open(page),start=await read(page),space=!cap.modes.includes('time');
    assert.equal(await panel.locator('#renorm-mode-time').isDisabled(),space);
    assert.equal(await panel.locator('#renorm-reason').isVisible(),['henon','ikeda','tangent','general','expinversion','logarithm','logsquared','logsine','logchirp','competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision'].includes(f.id));
    // a typed α works everywhere, so this step does not depend on a cascade
    await panel.getByLabel('Renormalization scale source').selectOption('manual');assert.equal((await read(page)).source==='manual',false,'no α is assumed');
    await panel.getByLabel('Typed alpha').fill('-1.5+0.2i');await panel.getByLabel('Typed alpha').press('Enter');
    await panel.locator('#renorm-step').click();const s=await read(page),m=s.m;
    assert.equal(s.n,1,await panel.locator('#renorm-status').innerText());assert.equal(s.source,'manual');
    if(space){assert.equal(s.map,null);assert.ok(Math.abs(s.cam.w*Math.hypot(1.5,.2)-start.cam.w)<1e-9);}
    else{
      assert.deepEqual([s.map.N,s.ret],[m,m]);assert.ok(Math.abs(s.cam.w-start.cam.w)<1e-9,'the window is kept in w');
      assert.ok(await page.evaluate(()=>FamilyKernels.RETURN_LAYERS.has(cfg.mode)));
      // the finished picture is the return map: states agree with the kernel evaluated point by point
      await settle(page);
      const bad=await page.evaluate(()=>{const L=base,g=gridFor(L,L.W,L.H,L.sx),P=FamilyKernels.workerParams(cfg.fractal,cfg.fk,{maxIt:L.maxIt,ret:FamilyKernels.returnOf(cfg)}),bad=[],seen=new Set();
        for(let y=9;y<L.H;y+=97)for(let x=9;x<L.W;x+=61){const i=y*L.W+x,q=FamilyKernels.kernel.sampleFamily(g.or+x*g.exr+y*g.eyr,g.oi+x*g.exi+y*g.eyi,P,new Float64Array(20));seen.add(L.K[i]);if(L.K[i]!==q[4]||L.T[i]!==q[0])bad.push([x,y,L.K[i],q[4]]);}
        return {bad:bad.slice(0,3),seen:seen.size};});
      assert.deepEqual(bad.bad,[]);assert.ok(bad.seen>=1);
      // Space only: the native map, then back to the same return map
      await panel.locator('#renorm-mode-space').click();const z=await read(page);assert.equal(z.map,null,await panel.locator('#renorm-status').innerText());assert.equal(z.layer,start.layer,'the layer of f comes back');
      await panel.locator('#renorm-mode-time').click();same((await read(page)).cam,s.cam);
    }
    await panel.locator('#renorm-reset').click();const end=await read(page);assert.deepEqual([end.n,end.map],[0,null]);same(end.cam,start.cam);
  }));
});

test('sine: π/2, the quadratic class confirmed by measurement, diagnostics, playback and rapid steps',()=>phone(SINE,async page=>{
  const panel=await open(page);await page.waitForFunction(()=>RenormalizationPanel.state().source==='class:quadratic-doubling');
  let s=await read(page);assert.equal(s.center.re,Math.PI/2);assert.equal(s.center.order,2);assert.match(await panel.locator('#renorm-source-note').innerText(),/^Measured αₖ of this orbit agree/);
  const camera=s.cam;
  // unfinished pictures are abandoned: five quick steps end on the fifth map
  for(let i=0;i<5;i++)await panel.locator('#renorm-step').click();
  s=await read(page);assert.deepEqual([s.n,s.map.N],[5,32]);assert.ok(Math.abs(s.cam.w-camera.w)<1e-9);await settle(page);assert.equal(await page.evaluate(()=>base.job===cur.id&&eng.ret.period),32);
  assert.deepEqual((await panel.locator('#renorm-readout dd').allTextContents()).slice(2,5),['32','32','2']);
  await panel.locator('#renorm-diagnostics > summary').click();
  await page.waitForFunction(()=>/universal function/.test(document.querySelector('#renorm-probe').textContent));const text=await panel.locator('#renorm-probe').innerText(),d=+/universal function: ([\d.e+-]+)/.exec(text)[1],c=+/max ([\d.e+-]+)/.exec(text)[1];
  assert.ok(d<1e-5&&c<1e-3,text);assert.match(text,/Precision: good/);assert.equal(await panel.locator('#renorm-plot').isVisible(),true);
  await panel.locator('#renorm-undo').click();assert.equal((await read(page)).n,4);
  await panel.locator('#renorm-reset').click();same((await read(page)).cam,camera);
  await panel.locator('#renorm-play').click();assert.equal(await panel.locator('#renorm-play').innerText(),'Pause');
  await page.waitForFunction(()=>RenormalizationPanel.state().n>=2,null,{timeout:30000});await panel.locator('#renorm-play').click();
  const n=(await read(page)).n;await page.waitForTimeout(2200);assert.equal((await read(page)).n,n,'paused');
}));

test('links restore level, centre, α source and mode; an edited parameter or another family drops the map',()=>phone(SINE,async page=>{
  const panel=await open(page);await panel.getByLabel('Critical centre',{exact:true}).selectOption('k-1');
  await panel.getByLabel('Renormalization scale source').selectOption('measured');await panel.locator('#renorm-step').click();await panel.locator('#renorm-step').click();
  for(const mode of ['time','space']){
    await panel.locator('#renorm-mode-'+mode).click();const before=await read(page);
    await page.waitForFunction(m=>location.hash.includes('rl='+m+'~2~1~2~measured~k-1~'),mode==='time'?'t':'s');
    await page.reload({waitUntil:'load'});await settle(page);await page.waitForFunction(()=>RenormalizationPanel.state().n===2);
    const after=await read(page);assert.deepEqual([after.mode,after.source,after.center.id,after.map],[mode,'measured','k-1',before.map]);same(after.cam,before.cam);
    await open(page);
  }
  await panel.locator('#renorm-mode-time').click();
  await page.evaluate(()=>{const F=FractalLab,c=F.clone(cfg);c.fk.sine.lambda={re:2,im:0};F.apply(c,{...view});});
  assert.equal((await read(page)).map,null);await page.waitForFunction(()=>RenormalizationPanel.state().n===0&&!/r[kql]=/.test(currentLinkHash()));
  await panel.locator('#renorm-step').click();assert.equal((await read(page)).n,1);
  await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(cfg),fractal:'cubic',mode:'escape'});});await page.waitForFunction(()=>RenormalizationPanel.state().n===0);
  assert.equal((await read(page)).map,null);
}));

test('a critical point is chosen on the picture; pins and markers move with the plane',()=>phone('#f=cubic&kp=-1.5,0&x=0&y=0&w=4&it=40',async page=>{
  let panel=await open(page);assert.equal((await read(page)).center.id,'c0');
  await panel.locator('#renorm-pick').click();assert.equal(await panel.isVisible(),false);
  await page.evaluate(()=>placePin(...toScreen(-.68,.05)));await page.waitForFunction(()=>RenormalizationPanel.state().center.id==='c1');
  await page.evaluate(()=>{pin=null;placePin(...toScreen(-.4,.2));});const z=await page.evaluate(()=>({re:pin.re,im:pin.im}));
  panel=await open(page);await panel.locator('#renorm-step').click();
  const r=await page.evaluate(()=>({pin:{re:pin.re,im:pin.im},native:RenormalizationPanel.nativePoint(pin),q:FamilyKernels.markers(cfg,'critical-points',{x0:-5,x1:5,y0:-5,y1:5}).map(m=>[m.x,m.y]),orbit:FamilyKernels.orbit(cfg,pin.re,pin.im,2).slice(0,4)}));
  assert.ok(Math.hypot(r.native.re-z.re,r.native.im-z.im)<1e-9,'same native point');assert.ok(Math.hypot(r.pin.re-z.re,r.pin.im-z.im)>.05);
  assert.ok(r.q.some(p=>Math.hypot(...p)<1e-9),'the centre sits at w = 0');assert.equal(r.orbit.length,4);
  await panel.locator('#renorm-reset').click();const back=await page.evaluate(()=>({re:pin.re,im:pin.im}));assert.ok(Math.hypot(back.re-z.re,back.im-z.im)<1e-9);
}));

test('tangent and Hénon explain themselves; an unsupported layer is replaced and returned',()=>phone('#f=tangent&kp=0.4,1.2&x=0&y=0&w=5&it=20',async page=>{
  let panel=await open(page);assert.match(await panel.locator('#renorm-reason').innerText(),/^Experimental.*asymptotic values/);
  await panel.locator('#renorm-step').click();assert.match(await panel.locator('#renorm-status').innerText(),/measured scale is undefined/);assert.equal((await read(page)).n,0);
  const names=await panel.getByLabel('Renormalization scale source').locator('option').evaluateAll(os=>os.map(o=>o.value));assert.deepEqual(names,['auto','measured','manual'],'no universality class is offered');
  await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(cfg),fractal:'universality',mode:'ugeometry'},{cx:0,cy:0,w:2.4,a:0});});await settle(page);
  await page.evaluate(()=>document.querySelector('#unified-panel [aria-label="Close panel"]').click());panel=await open(page);await panel.locator('#renorm-step').click();
  assert.match(await panel.locator('#renorm-status').innerText(),/describes f itself/);assert.notEqual((await read(page)).layer,'ugeometry');
  await panel.locator('#renorm-reset').click();assert.equal((await read(page)).layer,'ugeometry');
}));

for(const viewport of [{width:320,height:568},{width:844,height:390}])test('controls fit '+viewport.width+'×'+viewport.height,()=>phone(SINE,async page=>{
  const panel=await open(page);
  for(const id of ['#renorm-mode-time','#renorm-mode-space','#renorm-undo','#renorm-step','#renorm-play','#renorm-reset','#renorm-center','#renorm-source']){const b=panel.locator(id);await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=viewport.width&&r.height>=40,id+JSON.stringify(r));}
  assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
},viewport));

test('an undeclared renormalizer cannot restore a stale return map or execute a step',()=>phone(SINE,async page=>{
  const panel=await open(page);
  await panel.getByLabel('Renormalization scale source').selectOption('manual');
  await panel.getByLabel('Typed alpha').fill('-2.5');await panel.getByLabel('Typed alpha').press('Enter');
  await panel.locator('#renorm-step').click();assert.equal((await read(page)).map.N,2);
  const why=await page.evaluate(()=>{
    const F=FractalLab, old=RenormalizationAdapters.RULES.sine,c=F.clone(cfg);
    window.testRestoreSine=()=>{RenormalizationAdapters.RULES.sine=old;};
    delete RenormalizationAdapters.RULES.sine;
    F.apply(c,{...view});return RenormalizationPanel.step(1);
  });
  assert.match(why,/No renormalization provider/);
  await page.waitForFunction(()=>!cfg.renorm&&!eng.ret&&RenormalizationPanel.state().n===0);
  await circle(page).waitFor({state:'hidden'});
  await page.evaluate(()=>window.testRestoreSine());
}));
