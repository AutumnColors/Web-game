'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
test('Physics Dynamics opens from Universal Lab on phone and all five modes evolve',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
  await page.locator('#landing-tutorials > summary').click();await page.locator('#physics-dynamics-entry').click();
  await page.waitForURL('**/physics-dynamics.html?*');
  for(const f of ['henon','standard','baker','quantum-baker','walk']){
   await page.locator('#family').selectOption(f);
   assert.equal(await page.locator('#clock').textContent(),'t = 0');
   assert.equal(await page.locator('#back').isDisabled(),f==='walk'||f==='quantum-baker');
   await page.locator('#next').click();assert.equal(await page.locator('#clock').textContent(),'t = 1');
   await page.locator('#back').click();assert.equal(await page.locator('#clock').textContent(),'t = 0');
   if(!['walk','quantum-baker'].includes(f)){await page.locator('#back').click();assert.equal(await page.locator('#clock').textContent(),'t = -1');await page.locator('#reset').click();}
   assert.ok(await page.locator('#surface').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===1&&v>100)));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(f==='walk'||f==='quantum-baker')assert.match(await page.locator('#stats').textContent(),/Total probability1\.00000/);
  }
  await page.locator('#family').selectOption('henon');await page.locator('#a').fill('0');await page.locator('#a').press('Tab');
  await page.locator('#next').click();assert.equal(await page.locator('#back').isDisabled(),true);
  assert.match(await page.locator('#stats').textContent(),/G− estimateundefined/);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
