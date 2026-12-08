'use strict';
async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
async function csvFrom(page,click){const [d]=await Promise.all([page.waitForEvent('download'),click()]);const fs=require('fs');return {name:d.suggestedFilename(),text:fs.readFileSync(await d.path(),'utf8')};}
const rows=text=>text.trim().split('\n\n')[0].split('\n').slice(1).map(l=>l.split(','));
test('From Ripples to Geometry: second expedition, ten reachable chapters, computed results and complete CSV on a phone',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(URL,{waitUntil:'load'});await page.evaluate(()=>localStorage.removeItem('ripples-geometry-prefs-v1'));await page.reload({waitUntil:'load'});
  const first=page.locator('#entryChoices > .opt').nth(1);
  assert.equal(await first.getAttribute('id'),'ripples-geometry-entry');assert.equal(await first.locator('b').textContent(),'02 · From Ripples to Geometry');
  const ids=await page.locator('#entryChoices > .opt').evaluateAll(es=>es.map(e=>Number(e.dataset.preferredIndex)).filter(Boolean));
  assert.equal(ids.filter(i=>i===1).length,1,'no other expedition shares the first preferred index');
  await expandLanding(page,'expeditions');await first.click();
  const dock=page.locator('#ripples-geometry-dock'),act=k=>dock.locator('[data-act="'+k+'"]'),status=()=>page.evaluate(()=>RipplesGeometry.status());
  await page.waitForFunction(()=>RipplesGeometry.status().active&&TutorialShell.activeDock()?.id==='ripples-geometry-dock');
  // Chapter 1 uses the lab's own Mandelbrot renderer.
  let s=await status();assert.equal(s.chapter,0);assert.equal(s.stageVisible,false);
  assert.deepEqual(await page.evaluate(()=>({f:FractalLab.cfg.fractal,m:FractalLab.cfg.mode,it:FractalLab.cfg.iter})),{f:'mandelbrot',m:'waves',it:30});
  await dock.getByRole('button',{name:'Sensitivity ridges'}).click();assert.equal(await page.evaluate(()=>FractalLab.cfg.mode),'ridges');
  await dock.getByRole('button',{name:'400'}).click();assert.equal(await page.evaluate(()=>FractalLab.cfg.iter),400);
  assert.equal(await act('csv').isDisabled(),true);
  // Walk through every chapter with the chapter button.
  const seen=[];
  for(let i=0;i<10;i++){
   s=await status();assert.equal(s.chapter,i);seen.push(i);
   assert.match(await dock.locator('[data-objective]').textContent(),new RegExp('^'+(i+1)+'/10 · '));
   if(i>0&&i<9){assert.equal(s.stageVisible,true,'stage in chapter '+(i+1));await page.waitForFunction(()=>RipplesGeometry.status().panels.length>0);}
   if(s.maxTime>0&&i!==9){const t0=s.time;await act('fwd').click();assert.ok((await status()).time>t0,'step forward in chapter '+(i+1));await act('back').click();assert.equal((await status()).time,t0);}
   assert.equal(await dock.locator('[data-theory] summary').textContent(),i===0?'Explanation · established theory':(s.maxTime>0&&i!==9?'Explanation · established theory':'Explanation · try the experiment first'),'chapter '+(i+1));
   if(i<9)await act('next-ch').click();
  }
  assert.deepEqual((await status()).visited,[0,1,2,3,4,5,6,7,8,9]);assert.equal(await act('next-ch').isDisabled(),true);
  // Chapter 10 builds progressively and returns to the Mandelbrot set.
  for(let t=1;t<=6;t++)await act('fwd').click();
  s=await status();assert.equal(s.time,6);assert.equal(s.stageVisible,false);assert.equal(await page.evaluate(()=>FractalLab.cfg.fractal),'mandelbrot');
  await act('back').click();assert.equal((await status()).stageVisible,true);
  await act('back').click();s=await status();assert.deepEqual(s.prefs.components,{rho:true,rot:true,time:true,beta:true});
  const read=await dock.locator('[data-read]').textContent();assert.match(read,/q\|Im β\| = [\d.]+ vs measured Bq\(1024\) = [\d.]+/);
  // Chapter 4: play/pause, tap a probe, complete CSV with all probes.
  await dock.locator('[data-act=chapter]').selectOption('3');s=await status();assert.equal(s.chapter,3);
  await act('play').click();await page.waitForFunction(()=>RipplesGeometry.status().time>=3);await act('play').click();assert.equal((await status()).playing,false);
  const stage=page.locator('#ripples-geometry-stage canvas'),box=await stage.boundingBox();
  await stage.tap({position:{x:box.width*.5,y:box.height*.05+20}});s=await status();assert.equal(s.prefs.probeView,'one');assert.equal(s.prefs.probe,1);
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.wheel(0,-300);
  const c4=await csvFrom(page,()=>act('csv').click());assert.match(c4.name,/ch4/);const r4=rows(c4.text);
  assert.deepEqual([...new Set(r4.map(r=>r[0]))],['0','1','2','3','4','5','6','7','8','9','10','11']);assert.equal(r4.length,12*161);
  // The numbers are computed in the page, not stored: compare one entry with a fresh computation and with another radius.
  const fresh=await page.evaluate(()=>{const t=RipplesMath.trajectory(RipplesMath.polar(.75,2*Math.PI*5/12),200);return t.lS[100];});
  const row=r4.find(r=>r[0]==='5'&&r[3]==='100');assert.ok(Math.abs(Number(row[8])-fresh)<1e-12);
  await page.evaluate(()=>{const i=document.querySelector('#ripples-geometry-dock input[aria-label="radius r"]');i.value='0.5';i.dispatchEvent(new Event('input'));});
  const r4b=rows((await csvFrom(page,()=>act('csv').click())).text);assert.notEqual(r4b.find(r=>r[0]==='5'&&r[3]==='100')[8],row[8]);
  // Chapter 6: the real radiation gallery and linked parameter viewer use computed samples.
  await dock.locator('[data-act=chapter]').selectOption('5');
  await page.waitForFunction(()=>RipplesGeometry.status().panels.length===9);
  await dock.getByRole('button',{name:'Late window k=1024'}).click();
  assert.equal((await status()).time,1024);
  const dust=await page.evaluate(()=>RipplesGeometry.exportCSV());
  assert.match(dust.name,/radiation-window/);
  const shown=dust.text.split('\n\n')[0].split('\n');
  assert.match(shown[0],/c_re,c_im,source,normalization,k,plot_re,plot_im/);
  const d=shown[1].split(',');
  const measured=await page.evaluate(([a,b])=>{const t=RipplesMath.trajectory(RipplesMath.cx(4*(+a+1),4*+b),1100);return RipplesMath.radiationWindow(t,{start:1024,count:1})[0];},[d[1],d[2]]);
  assert.ok(Math.hypot(+d[6]-measured.re,+d[7]-measured.im)<1e-8);
  await dock.getByRole('button',{name:'Orbit dust',exact:true}).click();
  assert.match((await page.evaluate(()=>RipplesGeometry.exportCSV())).text.split('\n')[1],/,E,phase,/);
  const map=dock.getByRole('button',{name:'On Mandelbrot'});
  await map.click();assert.equal((await status()).stageVisible,false);
  assert.equal(await page.evaluate(()=>FractalLab.cfg.fractal),'mandelbrot');
  await map.click();assert.equal((await status()).stageVisible,true);
  await page.waitForFunction(()=>RipplesGeometry.status().panels.length===9);
  // Chapter 7: the hidden input stays sealed until the geometer answers.
  await dock.locator('[data-act=chapter]').selectOption('6');
  const reveal=dock.getByRole('button',{name:'Reveal hidden input'});await dock.getByRole('button',{name:'Draw hidden case'}).click();
  assert.equal(await reveal.isDisabled(),true);assert.match(await dock.locator('[data-read]').textContent(),/sealed/);
  await dock.getByRole('button',{name:'Run geometer'}).click();assert.equal(await reveal.isDisabled(),false);await reveal.click();assert.match(await dock.locator('[data-read]').textContent(),/Hidden: .* (PASS|FAIL)/);
  await dock.getByRole('button',{name:/Run full suite/}).click();await dock.locator('[data-measured] summary').click();
  await page.waitForFunction(()=>/19 \/ 19 pass/.test(document.querySelector('#ripples-geometry-dock [data-measured]').textContent));
  // Chapter 8 export covers all 18 configurations.
  await dock.locator('[data-act=chapter]').selectOption('7');const r8=rows((await csvFrom(page,()=>act('csv').click())).text);assert.equal(new Set(r8.map(r=>r[0])).size,18);assert.equal(r8.length,18*1024);
  // Clean view and restore.
  await act('clean').click();assert.equal(await dock.isHidden(),true);await page.locator('#ripples-geometry-restore').click();assert.equal(await dock.isVisible(),true);
  // Landscape phone.
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(200);await page.waitForFunction(()=>RipplesGeometry.status().panels.length>0);
  // Preferences persist across a reload.
  await page.setViewportSize({width:390,height:844});await page.goto(URL,{waitUntil:'load'});
  await expandLanding(page,'expeditions');await page.locator('#ripples-geometry-entry').click();s=await status();assert.equal(s.chapter,7);assert.equal(s.prefs.radius,.5);
  await act('stop').click();assert.equal(await page.evaluate(()=>TutorialShell.activeDock()),null);assert.equal(await page.locator('#ripples-geometry-stage').isVisible(),false);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
