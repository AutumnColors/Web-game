'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const ROOT='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
test('Experiment runner reuses native viewers, slider, camera and chapter lifecycle',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(ROOT);
  await page.locator('#experiments-entry').click();
  await page.getByRole('link',{name:/What does a pole change/}).click();
  const slider=page.locator('#experiment-slider');
  await page.waitForFunction(()=>!document.querySelector('#experiment-slider')?.disabled,null,{timeout:25000});
  const frame=page.frameLocator('iframe[title="z² + λ/z"]');
  const state=()=>frame.locator('body').evaluate(()=>({p:FractalLab.cfg.fk.mcmullen.lambda.re,camera:{...FractalLab.view},family:FractalLab.cfg.fractal,mode:FractalLab.cfg.mode}));
  const initial=await state();assert.equal(initial.family,'mcmullen');assert.equal(initial.mode,'fstate');assert.equal(initial.p,.1);
  await slider.fill('-2');
  await slider.dispatchEvent('change');
  assert.equal((await state()).p,.01);assert.deepEqual((await state()).camera,initial.camera);
  await page.getByRole('button',{name:'Exact zero'}).click();
  assert.equal((await state()).p,0);assert.deepEqual((await state()).camera,initial.camera);
  await page.getByRole('button',{name:'Restore value'}).click();
  assert.equal((await state()).p,.01);
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#experiment-slider')?.disabled,null,{timeout:25000});
  assert.equal(await page.locator('iframe').count(),1);
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#experiment-slider')?.disabled,null,{timeout:25000});
  assert.equal((await state()).p,.1);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('Experiment group views and unsupported native capabilities are diagnosed',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(ROOT+'experiments/?id=symmetry-and-action&step=1');
  await page.waitForFunction(()=>document.querySelectorAll('iframe').length===2&&[...document.querySelectorAll('.view .status')].every(n=>!n.textContent),null,{timeout:25000});
  assert.equal(await page.frameLocator('iframe[title="C₃ · geometry"]').locator('body').evaluate(()=>GroupViewer.active()),true);
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('iframe').length===2&&[...document.querySelectorAll('.view .status')].every(n=>!n.textContent),null,{timeout:25000});
  assert.match(await page.frameLocator('iframe[title="C₄ · action"]').locator('body').evaluate(()=>GroupViewer.hash()),/gn=4/);
  const fixture={version:1,experiments:[{id:'unsupported',title:'Unsupported',question:'Can this be measured?',steps:[{title:'Test',instruction:'Inspect reason',views:[{id:'test',title:'Unavailable layer',engine:'lab',hash:'f=mcmullen&m=coherence&kp=.1,0'}]}]}]};
  await page.route('**/experiments/catalog.json',route=>route.fulfill({json:fixture}));
  await page.goto(ROOT+'experiments/?id=unsupported');
  await page.waitForFunction(()=>document.querySelector('.view .status')?.classList.contains('error'),null,{timeout:25000});
  assert.match(await page.locator('.view .status').textContent(),/layer:coherence: This measurement is not defined/);
  assert.equal(await page.locator('iframe').isVisible(),false);
  await page.unroute('**/experiments/catalog.json');
  await page.goto(ROOT+'experiments/?id=two-engines&step=2');
  await page.waitForFunction(()=>document.querySelector('.view .status')?.textContent==='',null,{timeout:25000});
  assert.equal(await page.locator('iframe').count(),1);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
