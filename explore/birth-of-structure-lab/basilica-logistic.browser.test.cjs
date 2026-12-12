async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Course opens, traverses shared checkpoint and starts part II independently',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await expandLanding(page,'courses');let card=page.locator('#courseChoices details').first();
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

test('Geometry course connects the three existing tutorials and preserves independent playback',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  assert.equal(await page.locator('#geometry-course-status').count(),0);
  await expandLanding(page,'courses');await page.locator('#courseChoices details').nth(1).locator('summary').click();
  await page.locator('#courseChoices details').nth(1).getByRole('button',{name:'Play course'}).click();
  const bar=page.locator('#geometry-course-status');
  const ids=['basilica-tutorial-dock','infinite-tutorial-dock','universality-tutorial-dock'];
  for(let part=0;part<3;part++){
   const dock=page.locator('#'+ids[part]);
   await dock.waitFor({state:'visible'});
   await dock.locator('#geometry-course-status').waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>CourseCatalog.status().part),part);
   const controls=dock.locator('details').nth(1);
   if(!await controls.evaluate(el=>el.open))await controls.locator('summary').click();
   await dock.locator('.tutorial-jump').selectOption(String([9,8,7][part]));
   if(part<2){
    const next=bar.locator('[data-course=next]');
    await page.waitForFunction(()=>{const b=document.querySelector('#geometry-course-status [data-course=next]');if(!b||b.hidden)return false;const r=b.getBoundingClientRect(),d=b.closest('.tutorial-dock').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));});
    await next.click();
   }
  }
  await page.locator('#universality-tutorial-dock [data-act=stop]').click();
  await bar.waitFor({state:'detached'});
  for(let part=0;part<3;part++){
   assert.equal(await page.evaluate(p=>CourseCatalog.launchGeometry(p,false),part),true);
   const dock=page.locator('#'+ids[part]);
   await dock.waitFor({state:'visible'});
   assert.equal(await dock.locator('.tutorial-jump').inputValue(),'0');
   assert.equal(await bar.count(),0);
   await page.evaluate(()=>TutorialShell.stopActive());
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
