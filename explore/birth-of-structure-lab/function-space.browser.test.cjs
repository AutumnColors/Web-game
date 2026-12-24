const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
expeditionTest(["function-space-entry"],'Walk, flip and restore the native function space on mobile',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'domcontentloaded'});
  await openExpedition(page,'#function-space-entry');
  const dock=page.locator('#function-space');
  const state=()=>page.evaluate(()=>cfg.fk.universality.imported.walk);
  assert.ok(await dock.isVisible(),errors.join());
  assert.deepEqual(await state(),[0,0,0,0,0]);
  await dock.locator('input').fill('250');
  await dock.locator('[data-step]').click();
  assert.deepEqual(await state(),[.00125,0,0,1,0]);
  await dock.locator('[data-flip]').click();
  await dock.locator('select').selectOption({index:1});
  assert.deepEqual(await state(),[-.00125,0,0,1,1]);
  await dock.locator('[data-gap]').click();
  assert.equal(await dock.locator('[data-gap]').getAttribute('aria-pressed'),'true');
  await page.goto(await page.evaluate(()=>location.href.split('#')[0]+currentLinkHash()));
  await page.reload({waitUntil:'domcontentloaded'});
  assert.deepEqual(await state(),[-.00125,0,0,1,1]);
  await dock.locator('[data-back]').click();
  assert.equal((await state())[3],0);
  await dock.locator('[data-step]').click();
  assert.equal((await state())[3],1);
  await dock.locator('[data-center]').click();
  assert.deepEqual(await state(),[0,0,0,0,1]);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
