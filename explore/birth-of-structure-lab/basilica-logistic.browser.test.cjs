const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Course opens, traverses shared checkpoint and starts part II independently',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 let card=page.locator('#courseChoices details').first();
 await card.getByRole('button',{name:'Play course'}).click();
 const dock=page.locator('#basilica-logistic-dock');
 await dock.waitFor({state:'visible'});
 const status=()=>page.evaluate(()=>BasilicaLogisticTutorial.status());
 assert.equal((await status()).id,'basilica');
 await dock.locator('select').selectOption('2');assert.equal((await status()).id,'restriction');
 await dock.locator('[data-control=epsilon] input').evaluate(el=>{el.value=0.4;el.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal((await status()).epsilon,.4);
 await dock.locator('select').selectOption('5');assert.equal((await status()).id,'instance');
 await dock.locator('[data-act=next]').click();assert.equal((await status()).id,'parameter-plane');
 await dock.locator('[data-act=back]').click();const a=await status();assert.equal(a.id,'instance');
 await dock.locator('[data-act=stop]').click();
 assert.equal(await page.evaluate(()=>!!TutorialShell.activeDock()),false);
 await page.evaluate(()=>BasilicaLogisticTutorial.start(1,false));
 const b=await status();assert.equal(b.id,'instance');assert.equal(b.r,a.r);assert.equal(b.iteration,a.iteration);
 await dock.locator('select').selectOption('4');assert.equal((await status()).id,'sweep');
 await dock.locator('select').selectOption('5');assert.equal((await status()).coverage,1);
 await page.setViewportSize({width:844,height:390});
 await page.waitForFunction(()=>Math.abs(document.querySelector('#c').getBoundingClientRect().bottom-TutorialShell.activeDock().getBoundingClientRect().top)<3);
 await dock.locator('[data-act=stop]').click();
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('Corn course parts II and III open independently at the same fitted physical checkpoint',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  assert.equal(await page.locator('#corn-course-status').count(),0);
  const checkpoint=async part=>{
   assert.equal(await page.evaluate(p=>CourseCatalog.launchCorn(p,false),part),true);
   await page.waitForFunction(()=>{const s=birthExpeditionStatus();return s.actionStage==='radial-fit'&&!s.stepPending;},{},{timeout:60000});
   await page.waitForFunction(()=>document.querySelector('#birth-step-preview #corn-course-status'));
   return page.evaluate(()=>({seed:FractalLab.cfg.seed,camera:{...FractalLab.view},mode:window.cornOuterMode,part:CourseCatalog.status().part}));
  };
  const a=await checkpoint(1);
  await page.evaluate(()=>birthEndExpedition());
  await page.waitForFunction(()=>!CourseCatalog.status()&&!document.querySelector('#corn-course-status'));
  const b=await checkpoint(2);
  assert.deepEqual(a.seed,b.seed);assert.deepEqual(a.camera,b.camera);
  assert.equal(a.mode,false);assert.equal(b.mode,true);assert.equal(b.part,2);
  await page.evaluate(()=>birthEndExpedition());
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
