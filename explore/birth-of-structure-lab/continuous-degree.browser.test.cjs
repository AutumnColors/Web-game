const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const accumulation=require('./continuous-degree.js');
expeditionTest(["continuous-degree-entry"],'Continuous degree preserves camera and restores both lenses on mobile',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(5000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/');
  await openExpedition(page,'#continuous-degree-entry');
  const dock=page.locator('#continuous-degree'),slider=dock.getByLabel('Exponent');
  const mode=dock.getByLabel('Parameter mode'),lens=dock.getByLabel('Power lens');
  const state=()=>page.evaluate(()=>[eng.pw,eng.even,eng.kr,eng.ki,view.w]);
  assert.equal(await dock.isVisible(),true,errors.join());
  await page.evaluate(()=>applyConfig(cfg,{...view,w:1.5}));
  await slider.fill('3.189');
  assert.deepEqual(await state(),[3.189,false,accumulation(2),0,1.5]);
  await mode.selectOption('follow');
  assert.ok(await lens.isDisabled());
  await slider.fill('4');
  assert.ok(Math.abs(accumulation(4)+1.1683633962)<1e-8);
  assert.deepEqual(await state(),[4,true,accumulation(4),0,1.5]);
  await mode.selectOption('free');
  await dock.getByLabel('Imaginary c').fill('0.2');
  await dock.getByLabel('Imaginary c').blur();
  await slider.fill('3.189');
  const saved=await state();
  assert.equal(saved[3],.2);
  await page.goto(await page.evaluate(()=>location.href.split('#')[0]+currentLinkHash()));
  await page.reload();
  assert.deepEqual(await state(),saved);
  await lens.selectOption('complex');assert.equal((await state())[1],false);
  await lens.selectOption('even');assert.deepEqual(await state(),saved);
  await dock.getByText('Reset').click();
  assert.equal((await state())[0],2);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
