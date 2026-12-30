'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
expeditionTest(["singularity-emergence-entry"],'Singularity Emergence uses the live viewer and keeps the camera during a λ sweep',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(URL,{waitUntil:'load'});
  await openExpedition(page,'#singularity-emergence-entry');
  const dock=page.locator('#singularity-emergence');
  await dock.waitFor({state:'visible'});
  const state=()=>page.evaluate(()=>({params:cfg.fk.mcmullen,plane:cfg.fractal,mode:cfg.mode,camera:{...view}}));
  let initial=await state();
  assert.equal(initial.plane,'mcmullen');assert.equal(initial.params.n,3);assert.equal(initial.params.m,2);
  const slider=dock.getByRole('slider',{name:'Lambda strength'});
  assert.equal(await slider.getAttribute('min'),'-4');assert.equal(await slider.getAttribute('max'),'0');
  await page.evaluate(()=>{applyConfig({...cfg,mode:'waves'},{...view,cx:.1,cy:-.1,w:1.6});});
  const before=await state();
  await slider.evaluate(e=>{e.value='-3';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.waitForFunction(()=>cfg.fk.mcmullen.lambda.re===.001);
  let after=await state();assert.deepEqual(after.camera,before.camera);assert.equal(after.mode,'waves');
  await dock.getByRole('checkbox',{name:'Remove pole'}).check();
  assert.equal((await state()).params.lambda.re,0);
  assert.equal(await slider.isDisabled(),true);
  await dock.getByRole('checkbox',{name:'Remove pole'}).uncheck();
  assert.equal((await state()).params.lambda.re,.001);
  await dock.getByLabel('Polynomial degree').selectOption('4');
  await dock.getByLabel('Pole order').selectOption('1');
  after=await state();assert.deepEqual([after.params.n,after.params.m],[4,1]);assert.deepEqual(after.camera,before.camera);
  await dock.getByLabel('Singularity plane').selectOption('mcmparam');
  const param=await state();assert.equal(param.plane,'mcmparam');
  await slider.evaluate(e=>{e.value='-2';e.dispatchEvent(new Event('change',{bubbles:true}));});
  after=await state();assert.equal(after.params.lambda.re,.01);assert.deepEqual(after.camera,param.camera);
  await dock.getByLabel('Singularity plane').selectOption('mcmullen');
  assert.deepEqual((await state()).camera,before.camera);
  const link=await page.evaluate(()=>currentLinkHash());await page.goto(URL+link,{waitUntil:'load'});await page.reload({waitUntil:'load'});
  await dock.waitFor({state:'visible'});assert.deepEqual((await state()).params,after.params);
  await slider.evaluate(e=>{e.value='-3';e.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal((await state()).params.lambda.re,.001);
  await slider.evaluate(e=>{e.value='-2';e.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal((await state()).params.lambda.re,.01);
  // Zero must restore the complete complex coefficient, not merely its norm.
  await page.evaluate(()=>{const next=clone(cfg);next.fk.mcmullen.lambda={re:.003,im:.004};applyConfig(next,{...view});});
  const complex=await state();
  await dock.getByRole('checkbox',{name:'Remove pole'}).check();
  assert.deepEqual((await state()).params.lambda,{re:0,im:0});
  // Save the view at exact zero. Its remembered coefficient is view metadata,
  // not part of the Atlas map, and must survive a fresh page and the store.
  const saved=await page.evaluate(async()=>{
   const from=AtlasLinks.fromConfig(cfg,null);
   const object=await AtlasStore.save({...from,kind:'system',title:'Exact zero research'});
   const saved=await AtlasStore.saveView({object:object.id,title:'Zero view',hash:currentLinkHash().slice(1)});
   return {id:saved.id,object:object.id,hash:saved.hash,coords:object.coords};
  });
  assert.deepEqual(saved.coords.lambda,{re:0,im:0});
  assert.match(saved.hash,/rsv=1,singularity-emergence,0\.003,0\.004/);
  await page.goto(URL+'#'+saved.hash,{waitUntil:'load'});await page.reload({waitUntil:'load'});
  await dock.waitFor({state:'visible'});
  assert.deepEqual((await state()).params.lambda,{re:0,im:0});
  const stored=await page.evaluate(async id=>{await AtlasStore.open();return AtlasStore.views().find(v=>v.id===id);},saved.id);
  assert.equal(stored.hash,saved.hash);
  await dock.getByRole('checkbox',{name:'Remove pole'}).uncheck();
  assert.deepEqual((await state()).params.lambda,complex.params.lambda);
  assert.deepEqual((await page.evaluate(id=>AtlasStore.get(id),saved.object)).coords.lambda,{re:0,im:0},'moving the slider does not mutate the saved map');
  await slider.evaluate(e=>{e.value='-2';e.dispatchEvent(new Event('change',{bubbles:true}));});
  const changed=await state();
  assert.ok(Math.hypot(changed.params.lambda.re-.006,changed.params.lambda.im-.008)<1e-16);
  assert.deepEqual(changed.camera,complex.camera);
  // Existing family viewer has a direct entry; the legacy λ-plane still opens as before.
  await page.goto(URL+'#f=mcmullen&kp=0.125,0&kn=3&km=2&x=0&y=0&w=3.2',{waitUntil:'load'});
  await page.reload({waitUntil:'load'});
  assert.equal((await state()).params.slice,undefined);
  await page.getByRole('button',{name:'Navigation',exact:true}).click();
  await page.locator('#singularity-emergence-open').click();
  await dock.waitFor({state:'visible'});
  assert.equal((await state()).params.slice,'c');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
