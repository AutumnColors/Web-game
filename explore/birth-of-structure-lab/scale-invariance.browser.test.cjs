'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
const api=require('./scale-invariance.js');
expeditionTest(["scale-invariance-entry"],'Scale invariance microscope resolves growing frequency',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await openExpedition(page,'#scale-invariance-entry');
  await page.waitForURL('**/scale-invariance.html');
  const text=id=>page.locator('#'+id).textContent();
  assert.equal(await text('invariant-cycles'),'1.00');
  assert.equal(await text('changing-cycles'),api.cycles('changing',0,api.TAU).toFixed(2));
  const pixels=id=>page.locator('#'+id).evaluate(c=>c.toDataURL());
  const initial=await pixels('invariant-ring'),changing=await pixels('changing-ring');
  await page.locator('#next').click();
  assert.equal(await text('invariant-cycles'),'1.00');
  assert.equal(await text('changing-cycles'),api.cycles('changing',api.TAU,api.TAU).toFixed(2));
  assert.equal(await pixels('invariant-ring'),initial);
  assert.notEqual(await pixels('changing-ring'),changing);
  await page.locator('#detail').click();
  assert.ok(Math.abs(Number(await text('changing-cycles'))-3)<.05);
  await page.locator('#full-window').click();
  await page.locator('#previous').click();
  assert.equal(await pixels('changing-ring'),changing);
  await page.locator('#depth').fill('6');assert.equal(await page.locator('#next').isDisabled(),true);
  await page.locator('#detail').click();assert.ok(Math.abs(Number(await text('changing-cycles'))-3)<.15);
  await page.locator('#reset').click();assert.equal(await text('magnification'),'1×');
  await page.locator('#projection').selectOption('cartesian');
  const before=await pixels('invariant-ring');
  await page.locator('#next').click();
  assert.equal(await pixels('invariant-ring'),before);
  await page.locator('#layer').selectOption('mismatch');
  assert.equal(await text('legend-max'),'+2');
  assert.notEqual(await pixels('invariant-ring'),before);
  await page.locator('#field').selectOption('changing');
  assert.equal(await page.locator('.specimen:visible').count(),1);
  await page.locator('#detail').click();
  assert.equal(await page.locator('#projection').inputValue(),'log');

  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.getByRole('link',{name:'← Universal Lab · Expeditions'}).click();
  await page.waitForURL('**/birth-of-structure-lab/');
 }finally{await browser.close();}
});
