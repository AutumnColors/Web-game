'use strict';
/* Universal Fixed Points in the Universal Lab (phone viewport): landing category and card, mode picker, viewer and layers,
   selected coordinate, mode switch through Layers → Computation without camera or pin reset, deep link with the pin. */
const {test}=require('node:test'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {openFamilies}=require('./browser-catalog-helper.cjs');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
const settle=page=>page.waitForFunction(()=>typeof settled==='function'&&settled(),null,{timeout:60000});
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

test('PR smoke: Universality gallery opens the Feigenbaum fixed point in native and scaled modes',()=>phone(async page=>{
  assert.equal(await page.locator('#familyLanding [data-family=universality]').count(),1);
  assert.equal(await page.locator('#universal-fixed-points-heading').count(),0);
  await openFamilies(page);await page.locator('#familyLanding [data-space=universality]').click();
  assert.equal(await page.getByLabel('Dynamics',{exact:true}).inputValue(),'native');
  await page.getByLabel('Dynamics',{exact:true}).selectOption('scaled');
  await page.locator('[data-fixed=feigenbaumfp]').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='feigenbaumfp'&&!document.querySelector('#cfg').classList.contains('on'));
  assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.fk.feigenbaumfp.mode,eng.rule.includes('g(λzₙ)')]),['ufpoutcome','scaled',true]);
  await settle(page);
  // a probe reports the orbit, its successive values and the domain state of z₀
  const text=await page.evaluate(()=>FamilyKernels.classifyPoint(cfg,1.2,0.9).text);
  assert.match(text,/attracting cycle/); assert.match(text,/z₀ ∈ Ŵ/); assert.match(text,/Raw g\(z\) domain\/measurement/); assert.match(text,/z₁ = /);
}));

test('mode switch keeps camera, selected coordinate and layer; the pin survives a deep link',()=>phone(async page=>{
  await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'feigenbaumfp',mode:'ufpdomain',fk:{...F.clone(F.cfg).fk,feigenbaumfp:{mode:'native'}}},{cx:0.6,cy:0.3,w:3,a:0});});
  await settle(page);
  await page.evaluate(()=>setMandelbrotPin({re:1.25,im:0.5}));
  const camera=()=>page.evaluate(()=>({...window.FractalLab.view}));
  const before=await camera();
  await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('#layer-computation > summary').click();
  await page.getByRole('combobox',{name:'Dynamical mode',exact:true}).selectOption('scaled');
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();
  assert.equal(await page.evaluate(()=>cfg.fk.feigenbaumfp.mode),'scaled');
  assert.deepEqual(await camera(),before);
  assert.deepEqual(await page.evaluate(()=>[cfg.mode,pin&&pin.re,pin&&pin.im,pin?.r?.state]),['ufpdomain',1.25,0.5,2]);
  await page.waitForFunction(()=>location.hash.includes('kfm=scaled')&&location.hash.includes('pc=1.25,0.5'));
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='feigenbaumfp');
  assert.deepEqual(await page.evaluate(()=>[cfg.fk.feigenbaumfp.mode,cfg.mode,pin&&pin.re,pin&&pin.im]),['scaled','ufpdomain',1.25,0.5]);
  // every universal fixed-point layer is offered by the layer registry and paints
  const layers=await page.evaluate(()=>FamilyKernels.SPACES.feigenbaumfp.layers.filter(m=>m.startsWith('ufp')));
  assert.deepEqual(layers,['ufpoutcome','ufpdomain','ufpgen','ufpzeros','ufpfmag','ufpfphase','ufpdmag','ufperror']);
  await settle(page);
  for(const m of ['ufpzeros','waves']){ await page.evaluate(m=>window.FractalLab.apply({...window.FractalLab.clone(cfg),mode:m},{...window.FractalLab.view}),m); await settle(page); assert.equal(await page.evaluate(()=>cfg.mode),m); }
}));

test('Universal Visualizer ↔ fixed-point dynamics links keep the coordinate',()=>phone(async page=>{
  await page.goto(URL+'?uv=quadratic-doubling&usrc=fixed&utf=raw&ucam=0.5,0.25,2',{waitUntil:'load'});
  const link=page.locator('#uvDynamics');
  await link.waitFor({state:'visible'});
  const href=await link.getAttribute('href');
  assert.match(href,/^\/explore\/birth-of-structure-lab\/#f=feigenbaumfp&/); assert.match(href,/kfm=native/); assert.match(href,/&x=0\.5&y=0\.25&w=2&/);
  await page.goto('http://127.0.0.1:8765'+href,{waitUntil:'load'});
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='feigenbaumfp');
  assert.deepEqual(await page.evaluate(()=>[view.cx,view.cy,view.w,location.search]),[0.5,0.25,2,'']);
  await page.getByRole('button',{name:'Navigation',exact:true}).click();
  const back=await page.locator('#ufp-visualizer-link').getAttribute('href');
  assert.match(back,/\?uv=quadratic-doubling&usrc=fixed&utf=raw&ucam=0\.5%2C0\.25%2C2#f=feigenbaumfp/);
}));


test('Stage 1: quartic Feigenbaum and GSK tripling open from the gallery, label the approximation and keep camera, pin and layer across modes',()=>phone(async page=>{
  await openFamilies(page);await page.locator('#familyLanding [data-space=universality]').click();
  assert.deepEqual(await page.locator('#systemPicker [data-fixed]').evaluateAll(es=>es.map(e=>e.dataset.fixed)),['feigenbaumfp','feigenbaum4fp','feigenbaum6fp','feigenbaum12fp','gskfp']);
  assert.ok(await page.locator('#systemPicker').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await page.locator('[data-fixed=gskfp]').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='gskfp'&&!document.querySelector('#cfg').classList.contains('on'));
  await settle(page);
  const label=page.locator('#ufp-approx-label');await label.waitFor({state:'visible'});
  assert.equal(await label.textContent(),'Finite polynomial approximation · unrestricted evaluation.');
  // continuation-specific layers are not offered for the unrestricted models
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  const panel=page.locator('#unified-panel');
  await panel.locator('#instrument-category').selectOption('family');
  for(const id of ['ufpdomain','ufpgen','ufperror','potential']) assert.equal(await page.evaluate(id=>LabInstruments.catalog(MODES,m=>allowedFor(cfg,m)).some(x=>x.id===id),id),false,id);
  await panel.locator('#instrument-observable').selectOption('ufpfphase');await settle(page);
  assert.equal(await page.evaluate(()=>cfg.mode),'ufpfphase');
  await page.evaluate(()=>setMandelbrotPin({re:0.2,im:0.1}));
  const before=await page.evaluate(()=>({...view}));
  if(!await panel.isVisible())await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('#layer-computation > summary').click();
  await page.getByRole('combobox',{name:'Dynamical mode',exact:true}).selectOption('scaled');
  await page.getByRole('button',{name:'Apply changes',exact:true}).click();await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fk.gskfp.mode,cfg.mode,pin&&pin.re,pin&&pin.im,eng.rule.includes('g(z/α)')]),['scaled','ufpfphase',0.2,0.1,true]);
  assert.deepEqual(await page.evaluate(()=>({...view})),before);
  assert.match(await page.evaluate(()=>FamilyKernels.classifyPoint(cfg,0.2,0.1).text),/^g\(z\/α\) · attracting cycle.*Finite polynomial approximation/);
  // deep link restores the quartic model, its mode and layer; the label stays, the quadratic model has none
  await page.goto(URL+'#f=feigenbaum4fp&m=ufpdmag&kfm=scaled&x=0.1&y=0&w=2.5&pc=0.3,0.2',{waitUntil:'load'});await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='feigenbaum4fp');await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.fk.feigenbaum4fp.mode,cfg.mode,view.cx,view.w,pin&&pin.re,pin&&pin.im]),['scaled','ufpdmag',0.1,2.5,0.3,0.2]);
  await label.waitFor({state:'visible'});
  await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(cfg),fractal:'feigenbaumfp',mode:'ufpoutcome'},{cx:0,cy:0,w:8,a:0});});
  await page.waitForFunction(()=>document.querySelector('#ufp-approx-label').hidden);
}));

test('Universality switches from a short model to degree 12 at the same camera and exports a truncation',()=>phone(async page=>{
  await openFamilies(page);await page.locator('#familyLanding [data-space=universality]').click();
  await page.locator('#systemPicker details summary').click();
  await page.getByRole('button',{name:'Quartic period doubling →'}).click();
  assert.equal(await page.evaluate(()=>cfg.fk.universality.model),'quartic-doubling');
  const camera=()=>page.evaluate(()=>[view.cx,view.cy,view.w]);
  const original=await camera();
  const box=page.locator('#compare-universality');
  async function compare(value){
    await page.getByRole('button',{name:'Navigation',exact:true}).click();
    await box.locator('summary').click();
    await box.getByLabel('Universal model').selectOption(value);
  }
  await compare('feigenbaum12fp');
  await box.getByRole('button',{name:'View geometry →'}).click();
  assert.equal(await page.evaluate(()=>cfg.fractal),'feigenbaum12fp');
  assert.deepEqual(await camera(),original);
  await compare('feigenbaum12fp');
  await box.getByLabel('Evaluation',{exact:true}).selectOption('series');
  await box.getByLabel('Polynomial order').fill('8');
  await box.getByRole('button',{name:'View geometry →'}).click();
  assert.deepEqual(await page.evaluate(()=>{
    const p=cfg.fk.universality.imported;
    return [cfg.fractal,p.d,p.b.length,readHash(currentLinkHash()).c.fk.universality.imported.b.length];
  }),['universality',12,9,9]);
}));
