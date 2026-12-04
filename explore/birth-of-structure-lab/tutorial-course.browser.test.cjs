const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Shared course dock: switch expeditions, collapse, landscape, jump and stop',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 const ids=['basilica','infinite','universality'];
 const fit=()=>page.waitForFunction(()=>{const dock=TutorialShell.activeDock(),c=document.getElementById('c');return dock&&!dock.hidden&&Math.abs(c.getBoundingClientRect().bottom-dock.getBoundingClientRect().top)<3;});
 for(const [i,id] of ids.entries()){
  await page.evaluate(i=>[BasilicaTutorial,InfiniteTutorial,UniversalityTutorial][i].start(),i);
  const dock=page.locator('#'+id+'-tutorial-dock');await dock.waitFor({state:'visible'});await fit();
  assert.equal(await page.locator('.tutorial-dock:visible').count(),1);
  await dock.locator('details').first().locator('summary').click();await fit();
  await dock.locator('details').nth(1).locator('summary').click();
  await dock.locator('.tutorial-jump').selectOption('2');await fit();
  assert.match(await dock.locator('details').first().locator('summary').textContent(),/^3 \//);
  await dock.locator('details').nth(1).locator('summary').click();
  await page.setViewportSize({width:844,height:390});await fit();
  await page.setViewportSize({width:390,height:844});await fit();
 }
 await page.evaluate(()=>{UniversalityTutorial.stop();});await page.waitForFunction(()=>!TutorialShell.activeDock()&&!document.body.classList.contains('tutorial-running'));
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
