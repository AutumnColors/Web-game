'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {expeditionTest,openExpedition}=require('./browser-catalog-helper.cjs');
expeditionTest(["renormalization-stages-entry"],'Renormalization stages mobile: time above field and reversible steps',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'#renormalization-stages-entry');
 await page.waitForFunction(()=>RenormalizationStages.status().ready);
 assert.equal(await page.locator('#rsCoordinates').inputValue(),'cartesian');assert.equal(await page.locator('#rsAngle').inputValue(),'0');
 const a=await page.locator('#rsTime').boundingBox(),b=await page.locator('#rsCanvas').boundingBox();assert.ok(a.y+a.height<=b.y);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 await page.locator('#rsComponent').selectOption('combined');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().component==='combined');assert.ok(await page.locator('#rsLegend').isVisible());assert.ok(await page.locator('#rsLayer').isDisabled());
 const colors=await page.locator('#rsCanvas').evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let real=false,imag=false;for(let i=0;i<d.length;i+=4){if(d[i]===80&&d[i+1]===223)real=true;if(d[i]===243&&d[i+1]===170)imag=true;}return {real,imag};});assert.deepEqual(colors,{real:true,imag:true});
 await page.locator('#rsAngle').evaluate(el=>{el.value='45';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().angle===45);
 await page.locator('#rsCoordinates').selectOption('canonical');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().coordinates==='canonical');assert.match(await page.locator('#rsInfo').textContent(),/local inverse coverage/);
 await page.locator('#rsView').selectOption('intrinsic');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().intrinsicRadius>0);assert.ok(await page.locator('#rsIntrinsicLegend').isVisible());assert.ok(await page.locator('#rsAngle').isEnabled());assert.ok(await page.locator('#rsCanvas').evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let re=0,im=0;for(let i=0;i<d.length;i+=4){if(d[i]===80&&d[i+1]===223)re++;if(d[i]===243&&d[i+1]===170)im++;}return re>5&&im>5;}));assert.ok(await page.locator('#rsFit').isVisible());assert.match(await page.locator('#rsInfo').textContent(),/core zeros/);assert.ok(await page.evaluate(()=>RenormalizationStages.status().intrinsicBoundary>RenormalizationStages.status().intrinsicRadius));
 await page.locator('#rsView').selectOption('fundamental');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().sector===Math.PI/2);
 assert.match(await page.locator('#rsInfo').textContent(),/90.0° sector/);assert.ok(await page.locator('#rsFit').isVisible());
 await page.locator('#rsView').selectOption('intrinsic');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().intrinsicRadius>0);assert.equal(await page.evaluate(()=>RenormalizationStages.status().sector),null);
 await page.locator('#rsView').selectOption('native');await page.waitForFunction(()=>RenormalizationStages.status().ready);assert.equal(await page.locator('#rsCoordinates').inputValue(),'canonical');assert.equal(await page.locator('#rsAngle').inputValue(),'45');
 await page.locator('#rsView').selectOption('mesh');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().view==='mesh');
 assert.match(await page.locator('#rsInfo').textContent(),/Input → output/);assert.ok(!(await page.locator('#rsCoordinates').isVisible()));
 await page.locator('#rsTime').evaluate(el=>{el.value='4';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===4);
 assert.match(await page.locator('#rsInfo').textContent(),/dust RMS .*measured α/);assert.match(await page.locator('#rsProbe').textContent(),/previous normalized image/);
 assert.ok(await page.locator('#rsCanvas').evaluate(cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let teal=0,gold=0;for(let i=0;i<d.length;i+=4){if(d[i+1]>d[i]+45&&d[i+1]>d[i+2]-25)teal++;if(d[i]>d[i+1]+35&&d[i+1]>d[i+2]+30)gold++;}return teal>10&&gold>10;}));
 await page.locator('#rsView').selectOption('native');await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().view==='native');
 await page.locator('#rsExit').click();assert.equal(await page.locator('#renormalization-stages-view').isVisible(),false);assert.deepEqual(errors,[]);
 const address={d:2,m:3,p:3,c:[-.12,.74],levels:2};
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/?'+new URLSearchParams({renorm:JSON.stringify(address)}),{waitUntil:'load'});
 await page.waitForFunction(()=>RenormalizationStages.status().ready);assert.deepEqual((await page.evaluate(()=>RenormalizationStages.status())).system,address);assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

require('node:test').test('family constructors deep-link sine and universal polynomial into existing replay',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const family of ['sine','universal']){
  await page.goto('http://127.0.0.1:8765/explore/universality-machine/',{waitUntil:'load'});
  await page.locator('#constructorFamily').selectOption(family);await page.locator('#familyLevels').fill('4');await page.locator('#familyRun').click();
  await page.waitForFunction(()=>document.querySelector('#familyReplay').hasAttribute('href'));
  await page.locator('#familyReplay').click();await page.waitForURL('**/birth-of-structure-lab/?renorm=*');
  await page.waitForFunction(()=>RenormalizationStages.status().ready);
  assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.family),family);
  assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
  await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
  await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

require('node:test').test('Fibonacci machine launches the same contour replay with additive return times',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/universality-machine/?family=fibonacci',{waitUntil:'load'});
 await page.locator('#fibReplay').click();await page.waitForURL('**/birth-of-structure-lab/?renorm=*');
 await page.waitForFunction(()=>RenormalizationStages.status().ready);
 assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.recurrence),'fibonacci');assert.equal(await page.locator('#rsComponent').inputValue(),'combined');
 assert.match(await page.locator('#rsAddress').textContent(),/return 1$/);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 await page.locator('#rsTime').evaluate(el=>{el.value='8';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===8);
 assert.match(await page.locator('#rsAddress').textContent(),/return 3$/);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

expeditionTest(["renormalization-stages-entry"],'Editable polynomial replay: H, mixed preset, complex coefficients and share link',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const URL='http://127.0.0.1:8765/explore/';
 // The machine's H link uses the same replay, not a different viewer.
 await page.goto(URL+'universality-machine/',{waitUntil:'load'});
 await Promise.all([
  page.waitForURL('**/birth-of-structure-lab/?renormEdit=h',{waitUntil:'load'}),
  page.getByRole('link',{name:/Start with H/}).click()
 ]);
 assert.equal(await page.evaluate(()=>typeof window.RenormalizationStages?.status),'function',errors.join('\n'));
 // The preset is applied asynchronously at startup; wait for the actual H
 // system and worker, not merely the initial quadratic frame.
 await page.waitForFunction(()=>{const s=window.RenormalizationStages?.status();return s?.ready&&s.system.family==='editable'&&s.system.normalization==='fixed';});
 const h=await page.evaluate(()=>RenormalizationStages.status().system);
 assert.equal(h.d,12);assert.deepEqual(h.coefficients[0],[0,0]);
 assert.match(await page.locator('#rsAddress').textContent(),/degree 12/);
 assert.match(await page.locator('#rsFormula').textContent(),/fixed a =/);
 assert.ok(await page.locator('#rsView option[value=intrinsic]').isDisabled());
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);

 await page.locator('#rsEditor summary').click();
 await page.locator('#rsPreset').selectOption('mix');
 await page.locator('#rsEpsilon').fill('0.01');await page.locator('#rsLoadPreset').click();
 await page.waitForFunction(()=>document.querySelector('#rsCoefficients').value.startsWith('1,'));
 await page.locator('#rsApply').click();await page.waitForFunction(()=>{const s=RenormalizationStages.status();return s.ready&&s.system.normalization==='return'&&s.system.coefficients[0][0]===1;});
 assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.d),12);
 await page.locator('#rsEditor summary').click();await page.locator('#rsCoefficients').fill('1,,2');
 await page.locator('#rsApply').click();assert.match(await page.locator('#rsEditError').textContent(),/comma-separated/);
 assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.d),12);
 await page.locator('#rsCoefficients').fill('0:0.25, 0.1, -1, 0.02');
 await page.locator('#rsNormalization').selectOption('fixed');await page.locator('#rsScale').fill('1');
 await page.locator('#rsEditM').fill('3');await page.locator('#rsEditLevels').fill('3');
 await page.locator('#rsApply').click();await page.waitForFunction(()=>{const s=RenormalizationStages.status();return s.ready&&s.system.d===3&&s.system.m===3;});
 await page.locator('#rsTime').evaluate(el=>{el.value='4';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===4);
 assert.match(await page.locator('#rsAddress').textContent(),/degree 3\^3 = 27/);
 await page.locator('#rsEditor summary').click();
 const address=await page.locator('#rsReplayLink').evaluate(el=>el.href);
 await page.goto(address,{waitUntil:'load'});
 assert.equal(await page.evaluate(()=>typeof window.RenormalizationStages?.status),'function',errors.join('\n'));
 await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().system.d===3);
 const saved=await page.evaluate(()=>RenormalizationStages.status());
 assert.equal(saved.t,0);assert.deepEqual(saved.system.coefficients,[[0,.25],[.1,0],[-1,0],[.02,0]]);
 await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
 await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

require('node:test').test('Julia Album polynomial gallery: mobile portraits, replay, edit and native Julia preset',async()=>{
 const browser=await chromium.launch({headless:true});try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:8765/explore/';
  const entries=require('../julia-album/polynomial-gallery.json').entries;
  await page.goto(base+'julia-album/',{waitUntil:'load'});
  await Promise.all([page.waitForURL('**/julia-album/polynomials.html',{waitUntil:'load'}),page.getByRole('link',{name:'Polynomial Gallery ↗'}).click()]);
  await page.waitForFunction(n=>document.querySelectorAll('article[data-polynomial]').length===n,entries.length);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('#collection').selectOption('Taylor polynomials');
  await page.locator('#search').fill('Sine · degree 7');
  const card=page.locator('[data-polynomial="sin-7"]');
  assert.equal(await page.locator('article[data-polynomial]:visible').count(),1);
  assert.ok(await card.locator('canvas').evaluate(cv=>new Set(cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data).size>10));
  await Promise.all([page.waitForURL('**/birth-of-structure-lab/?renorm=*',{waitUntil:'load'}),card.getByRole('link',{name:/Renormalize/}).click()]);
  await page.waitForFunction(()=>window.RenormalizationStages?.status().ready);
  let s=await page.evaluate(()=>RenormalizationStages.status().system);
  assert.equal(s.d,7);assert.equal(s.normalization,'fixed');assert.equal(s.title,'Sine · degree 7');assert.equal(s.coefficients[3][0],-1/6);
  await page.locator('#rsNext').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===1);
  await page.locator('#rsPrev').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().t===0);
  await page.locator('#rsEditor summary').click();
  await page.waitForSelector('#rsPreset option[value="gallery:e4-q8"]',{state:'attached'});
  await page.locator('#rsPreset').selectOption('gallery:e4-q8');await page.locator('#rsLoadPreset').click();
  await page.waitForFunction(()=>document.querySelector('#rsCoefficients').value.startsWith('1, 0.24,'));
  await page.locator('#rsApply').click();await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().system.title?.startsWith('E₄'));
  await page.locator('#rsEditor summary').click();await page.locator('#rsCoefficients').fill('1, 0, -1');await page.locator('#rsApply').click();
  await page.waitForFunction(()=>RenormalizationStages.status().ready&&RenormalizationStages.status().system.d===2);
  assert.equal(await page.evaluate(()=>RenormalizationStages.status().system.title),undefined);
  // A direct native Julia link uses the same saved coefficients, not a screenshot.
  await page.goto(base+'julia-album/polynomials.html',{waitUntil:'load'});
  await page.locator('[data-polynomial="golden"] a.secondary').click();
  await page.waitForFunction(()=>window.FractalLab?.cfg?.fractal==='general'&&FractalLab.cfg.fk.general.coeff[1][0]===-1);
  await page.locator('#poly-editor > summary').click();
  await page.waitForSelector('#poly-model option[value="gallery:complex-perturbation"]',{state:'attached'});
  await page.locator('#poly-model').selectOption('gallery:complex-perturbation');
  await page.waitForFunction(()=>FractalLab.cfg.fk.general.coeff[3]?.[1]===.1);
  assert.deepEqual(await page.evaluate(()=>FractalLab.cfg.fk.general.coeff),[[-1,0],[0,0],[1,0],[0,.1]]);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
