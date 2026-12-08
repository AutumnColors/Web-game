async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('four external-ray lessons work on mobile and preserve Universal Lab state',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
  const snapshot=()=>page.evaluate(()=>JSON.stringify({cfg:FractalLab.cfg,view:FractalLab.view,draft:FractalLab.draft}));
  const before=await snapshot();
  await expandLanding(page,'tutorials');await page.locator('#bottcher-ray-entry').click();
  const frame=page.frameLocator('#isolated-tutorial iframe'),action=frame.locator('#action'),read=frame.locator('#read');
  for(let i=0;i<5;i++)await action.click();
  assert.match(await read.textContent(),/1\.6784/);
  await frame.locator('#next').click();
  for(const [key,fraction] of [['0:0','1/3'],['0:1','2/3'],['1:0','3/7'],['1:1','4/7']]){
   await frame.locator('#jump').selectOption('1');await frame.locator('#ray').selectOption(key);
   await frame.locator('#next').click();await action.click();
   while(await action.isEnabled())await action.click();
   assert.match(await read.textContent(),/Far enough/);
   await frame.locator('#next').click();assert.match(await read.textContent(),/^0\//);
   while(await action.isEnabled())await action.click();
   assert.match(await read.textContent(),/Recovered Φ/);
   assert.ok((await frame.locator('#note').textContent()).includes(fraction));
   await frame.locator('#next').click();
   assert.ok((await read.textContent()).includes(fraction));
   await frame.locator('#potential').fill('-1.2');
   assert.ok((await read.textContent()).includes(fraction));
   await frame.locator('#next').click();
   for(let i=0;i<6;i++)await action.click();
   assert.match(await read.textContent(),/After 0 doublings/);
   await action.click();assert.match(await read.textContent(),/After 1 doublings/);
   assert.equal(await frame.locator('body').evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  }
  await frame.locator('#next').click();
  await page.locator('#isolated-tutorial').waitFor({state:'hidden'});
  assert.equal(await snapshot(),before);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
