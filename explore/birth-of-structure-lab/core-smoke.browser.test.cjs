'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {openExpedition,latestExpeditions,openFamilies}=require('./browser-catalog-helper.cjs');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
// Share only Chromium's process. Each test owns its cookies, storage, pages and workers.
let browser
test.after(async()=>{await browser?.close()})
// Overlap independent mobile pages inside the PR budget. Keep a single launch
// promise so simultaneous starts cannot create competing browser processes.
let launching;
const concurrency=process.env.EXPEDITION_REGRESSION==='latest'?2:1;
async function phone(fn,url=URL){
 if(!browser?.isConnected())browser=await (launching??=chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})}).finally(()=>{launching=null}));
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  const page=await context.newPage();
  page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'load',timeout:15000});
  await fn(page);
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
}
// Keep the PR gate bounded. Node selects every child of a matching suite.
// Longer journeys run on nightly and manual full runs, or directly by name.
function journey(name,fn){
 if(process.env.EXPEDITION_REGRESSION!=='latest') test(name,fn);
}
test.describe('PR smoke: mobile viewer',{concurrency},()=>{
test('PR smoke: catalog ordering and expansion',()=>phone(async page=>{
 const section=page.locator('#landing-expeditions');
 assert.equal(await section.evaluate(e=>e.open),true,'Expeditions is the default landing section');
 assert.ok(await page.evaluate(()=>document.getElementById('landing-expeditions').getBoundingClientRect().top<document.getElementById('familyLanding').getBoundingClientRect().top));
 const cards=page.locator('#entryChoices > .opt');
 const entries=await cards.evaluateAll(es=>es.map(e=>({id:e.dataset.expedition||e.id,index:Number(e.dataset.displayIndex),visible:getComputedStyle(e).display!=='none'})));
 const ranked=entries.filter(e=>e.id!=='birth');
 assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.deepEqual(ranked.map(e=>e.index),ranked.map((_,i)=>i+1));
 assert.deepEqual(ranked.filter(e=>e.visible).map(e=>e.id),latestExpeditions());
 const more=page.locator('#expedition-more');
 await more.click();assert.equal(await page.locator('#entryChoices > .opt:visible').count(),entries.length);
 await more.click();assert.equal(await page.locator('#entryChoices > .opt:visible').count(),Math.min(3,ranked.length)+1);
}));
test('PR smoke: Explore opens viewer and mobile toolbar',()=>phone(async page=>{
 // The landing is a launcher: Advanced setup appears only while preparing an expedition.
 const advanced=page.locator('#advancedSetup');
 assert.equal(await advanced.isVisible(),false);
 assert.equal(await page.locator('#gMode').isVisible(),false);
 const toolbar=page.locator('#tools.unified-tools > button');
 assert.deepEqual(await toolbar.evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),['Picture','Expedition','Layers','Navigation','Path Finder','Renormalization','Tools']);
 await openExpedition(page,'[data-expedition=birth]');
 assert.equal(await advanced.isVisible(),true);
 assert.equal(await advanced.evaluate(e=>e.open),false);
 await page.locator('#useCfg').click();
 await page.waitForFunction(()=>!document.querySelector('#cfg').classList.contains('on'),null,{timeout:8000});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.equal(await page.locator('#unified-panel').isVisible(),true);
 assert.equal(await page.locator('#returnContoursReal').isChecked(),false);
 const panel=page.locator('#unified-panel'),expanded=await panel.boundingBox();
 const toggle=panel.getByRole('button',{name:'Collapse panel'});
 await toggle.click();
 assert.equal(await panel.getByRole('button',{name:'Expand panel'}).getAttribute('aria-expanded'),'false');
 assert.equal(await panel.locator('#unified-panel-actions').isVisible(),false);
 assert.equal(await panel.isVisible(),true);
 assert.ok((await panel.boundingBox()).height<expanded.height/2);
 await panel.getByRole('button',{name:'Expand panel'}).click();
 assert.equal(await panel.locator('#returnContoursReal').isVisible(),true);
 assert.equal(await panel.locator('#returnContoursReal').isChecked(),false);
 const tools=page.getByRole('button',{name:'Tools',exact:true});
 await tools.click();
 assert.equal(await page.locator('#unified-panel strong').textContent(),'Tools');
 await tools.click();
 assert.equal(await page.locator('#unified-panel').isVisible(),false);
}));

test('PR smoke: shared orbit history legend follows the Julia base layer',()=>phone(async page=>{
 const legend=page.locator('#layerLegend');
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.iter]),['joukowski','orbitDestination',40],'deep link must restore the requested layer before rendering');
 await page.waitForFunction(()=>settled()&&base.OH&&base.maxIt===40,null,{timeout:15000});
 assert.equal(await legend.evaluate(e=>e.open),false);
 await legend.locator('summary').click();
 assert.match(await legend.innerText(),/Finite attracting cycle/);
 assert.match(await legend.innerText(),/Infinity/);
 const job=await page.evaluate(()=>{window.__orbitHistoryTestBuffer=base.OH;return cur.id;});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const camera=await page.evaluate(()=>({...view}));
 const pole=page.locator('#landmark-controls [data-marker=poles]');assert.equal(await pole.isChecked(),true);
 const probe=()=>page.evaluate(()=>{
  pin=null;const [x,y]=toScreen(0,0);placePin(x+4*DPR,y+3*DPR);
  return [pin.re,pin.im,pin.landmarkLabel||''];
 });
 const hit=await probe();assert.deepEqual(hit.slice(0,2),[0,0]);assert.match(hit[2],/pole/i);
 assert.deepEqual(await page.evaluate(()=>JuliaAlbumMarkers.snapWorld(.001,.001,cfg,1000)),{re:0,im:0});
 const fixed=page.locator('#landmark-controls [data-marker=fixed-points]');
 await fixed.check();
 const fixedHit=await page.evaluate(()=>{pin=null;const [x,y]=toScreen(1,0);placePin(x+3*DPR,y);return [pin.re,pin.im,pin.landmarkLabel];});
 assert.deepEqual(fixedHit.slice(0,2),[1,0]);assert.match(fixedHit[2],/fixed point/i);
 await fixed.uncheck();
 const ticks=page.locator('#axisCoordinateTicks');assert.equal(await ticks.isChecked(),true);
 await ticks.uncheck();assert.equal(await page.evaluate(()=>readHash(currentLinkHash()).c.axisTicks),false);
 await ticks.check();assert.equal(await page.evaluate(()=>readHash(currentLinkHash()).c.axisTicks!==false),true);
 await pole.uncheck();
 const noPole=await page.evaluate(()=>FamilyUI.pointTargets().some(p=>p.kind==='poles'));assert.equal(noPole,false);
 await page.evaluate(()=>{pin=null;needDraw=true;});
 await page.locator('#instrument-observable').selectOption('orbitJourney');
 assert.equal(await pole.isChecked(),false);assert.deepEqual(await page.evaluate(()=>({...view})),camera);
 assert.equal(await legend.evaluate(e=>e.open),true);
 assert.match(await legend.innerText(),/Pole → distant → critical/);
 await page.locator('#instrument-observable').selectOption('orbitTime');await page.getByRole('button',{name:'Close panel'}).click();
 assert.match(await legend.innerText(),/40/);
 assert.match(await legend.innerText(),/logarithmic/);
 // The address bar intentionally updates after the shared 250 ms hash debounce.
 await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('m')==='orbitTime');
 assert.equal(await page.evaluate(()=>readHash(location.hash).c.mode),'orbitTime','the selected diagnostic survives the URL reader');
 assert.equal(await page.evaluate(()=>readHash(location.hash).c.landmarkPrefs.kinds.includes('poles')),false,'explicit landmark preference survives the URL reader');
 assert.equal(await page.evaluate(j=>cur.id===j&&base.OH===window.__orbitHistoryTestBuffer,job),true);
 await legend.locator('summary').click();
 await page.evaluate(()=>setMode('orbitDestination'));
 assert.equal(await legend.evaluate(e=>e.open),false);
 await page.evaluate(()=>applyConfig({...cfg,fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:'orbitJourney'},{cx:0,cy:0,w:4,a:0}));
 await page.waitForFunction(()=>settled()&&base.OH&&cfg.fractal==='julia',null,{timeout:15000});
 await legend.locator('summary').click();assert.doesNotMatch(await legend.innerText(),/Pole neighborhood/);
 assert.equal(await page.evaluate(()=>OrbitHistory.MODES.every(({v})=>!allowedFor({...cfg,fractal:'mandelbrot'},v)&&!allowedFor({...cfg,fractal:'joukowskiparam'},v))),true);
},URL+'#f=joukowski&m=orbitDestination&kp=-1,0&it=40&x=2&y=0&w=7&r=0'));

journey('colored sensitivity ridges share geometry and lock range',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const panel=page.locator('#unified-panel');
 await panel.locator('#instrument-encoding').selectOption('Phase');
 await page.waitForFunction(()=>settled());
 const result=await page.evaluate(()=>{
  const black=RidgeColors.BLACK,W=base.W,H=base.H;
  const pixels=m=>new Uint32Array(paint(base,m).getContext('2d').getImageData(0,0,W,H).data.buffer);
  const [a,b,c]=RidgeColors.modes.map(pixels);let count=0,bad=0,colors=new Set();
  for(let i=0;i<a.length;i++){if(a[i]!==black){count++;colors.add(b[i]);}if((a[i]===black)!==(b[i]===black)||(a[i]===black)!==(c[i]===black))bad++;}
  return {count,bad,colors:colors.size,mode:cfg.mode};
 });
 assert.equal(result.mode,'ridgephase');assert.ok(result.count>10&&result.colors>1);assert.equal(result.bad,0);
 await panel.locator('#instrument-encoding').selectOption('Magnitude'); // stays on the ridge representation
 const lock=page.getByRole('button',{name:'Lock current scale',exact:true});await lock.click();
 const range=await page.evaluate(()=>cfg.ridgeMagnitudeRange);assert.ok(range[1]>range[0]);
 await page.waitForFunction(()=>location.hash.includes('rmr='));
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>settled(),null,{timeout:15000});
 assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.ridgeMagnitudeRange,base.rng.ridgemagnitude]),['ridgemagnitude',range,range]);
},URL+'#f=mandelbrot&m=ridges&it=40&x=-0.5&y=0&w=3.4'));

journey('optical cavity experiment uses native viewer',()=>phone(async page=>{
 assert.equal(await page.locator('#experiments-heading').textContent(),'Experiments');
 await openFamilies(page);await page.locator('#familyLanding [data-space=ikeda]').click();
 await page.getByRole('button',{name:'Open default →'}).click();
 assert.equal(await page.evaluate(()=>cfg.fractal),'ikeda');
}));

 journey('standalone field viewer evolves on mobile',()=>phone(async page=>{
  await page.locator('#chooseEM').click();
  await page.locator('#startingField').selectOption('twoNegative');
  await page.locator('#openExplore').click();
  assert.equal(await page.locator('#seed').inputValue(),'twoNegative');
  await page.locator('#step').click();
  assert.equal(await page.locator('#timeValue').textContent(),'0.10');
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  await page.locator('#layer').selectOption('B');
  assert.ok(await page.locator('#field').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===1&&v>20)));
  await page.getByRole('button',{name:'Coordinates',exact:true}).click();
  await page.locator('#coord').selectOption('polar');
  await page.locator('#back').click();
  assert.ok(await page.locator('#openDoubleSlit').isVisible());
  await page.locator('#openDoubleSlit').click();
  await page.locator('#step').click();
  assert.equal(await page.locator('#timeValue').textContent(),'0.076 m');
  await page.locator('#detectorButton').click();
  assert.match(await page.locator('#detectorStats').textContent(),/1.986 mm/);
  await page.locator('#back').click();
  await page.locator('#openCharges').click();
  assert.equal(await page.locator('#timeControls').isVisible(),false);
  assert.match(await page.locator('#forceReadout').textContent(),/5\.768e-25/);
  await page.locator('#chargePreset').selectOption('like');
  assert.match(await page.locator('#forceReadout').textContent(),/-5\.768e-25/);
  assert.equal(await page.locator('#chargeValue').textContent(),'+e');
  assert.equal(await page.locator('#chargeValue').evaluate(e=>e.tagName),'OUTPUT');
  await page.locator('#chargeAction').selectOption('addNegative');
  await page.locator('#field').click({position:{x:40,y:40}});
  assert.equal(await page.locator('#chargeSelect option').count(),3);
  assert.equal(await page.locator('#chargeValue').textContent(),'−e');
  await page.locator('#removeCharge').click();
  assert.equal(await page.locator('#chargeSelect option').count(),2);
  assert.equal(await page.locator('#overlay').isVisible(),true);
  await page.locator('#chargeLines').uncheck();await page.locator('#chargeEquip').uncheck();await page.locator('#chargeLines').check();
  await page.locator('#chargeAction').selectOption('probe');
  const box=await page.locator('#field').boundingBox(),s=Math.min(box.width,box.height),cx=box.x+box.width/2,cy=box.y+box.height/2;
  await page.mouse.move(cx-.3*s,cy-.3*s);await page.mouse.down();for(let k=1;k<=12;k++)await page.mouse.move(cx-.3*s+k*.05*s,cy-.3*s+.04*s*k);await page.mouse.up();
  const work=await page.locator('#probeReadout').textContent();
  assert.match(work,/V\(a\) − V\(b\)/);
  assert.ok(Number(work.match(/Agreement: ([0-9.e+-]+)/)[1])<1e-4,work);
  await page.locator('#clearProbe').click();
  assert.equal(await page.locator('#probeReadout').textContent(),'No path yet');
  await page.locator('#chargePreset').selectOption('imageSphere');
  assert.match(await page.locator('#conductorReadout').textContent(),/1: Q = -0\.5[5-6]\d e/);
  await page.locator('#chargeAction').selectOption('gauss');
  const gb=await page.locator('#field').boundingBox(),gs=Math.min(gb.width,gb.height),gx=gb.x+gb.width/2,gy=gb.y+gb.height/2;
  await page.mouse.move(gx,gy);await page.mouse.down();await page.mouse.move(gx+.07*gs,gy);await page.mouse.move(gx+.14*gs,gy);await page.mouse.up();
  const flux=await page.locator('#gaussReadout').textContent();
  assert.match(flux,/free \+ induced/);assert.ok(Number(flux.match(/Agreement ([0-9.e+-]+)/)[1])<1e-6,flux);
  await page.locator('#chargePreset').selectOption('capacitor');
  assert.match(await page.locator('#conductorReadout').textContent(),/Capacitance C = Q\/ΔV = 1\.4\d+e\+0 pF/);
  await page.locator('#conductorMode').selectOption('floating');
  assert.equal(await page.locator('#conductorV').isDisabled(),true);
  await page.locator('#removeConductor').click();
  assert.equal(await page.locator('#conductorSelect option').count(),1);
  await page.locator('#chargePreset').selectOption('orbit');
  assert.equal(await page.locator('#motionControls').isVisible(),true);
  await page.locator('#motionStep').click();await page.locator('#motionStep').click();
  assert.notEqual(await page.locator('#motionTime').textContent(),'t = 0');
  const orbit=await page.locator('#motionReadout').textContent();
  assert.ok(Math.abs(Number(orbit.match(/drift ([0-9.e+-]+)/)[1]))<1e-6,orbit);
  await page.locator('#motionReset').click();
  assert.equal(await page.locator('#motionTime').textContent(),'t = 0');
  await page.locator('#chargePreset').selectOption('capacitorAccel');
  await page.locator('#motionSpeed').fill('0');
  for(let k=0;k<4&&!(await page.locator('#motionReadout').textContent()).includes('absorbed');k++)await page.locator('#motionStep').click();
  assert.match(await page.locator('#motionReadout').textContent(),/absorbed by conductor 1/);
  await page.locator('#chargePreset').selectOption('parallel');
  assert.equal(await page.locator('#layer').inputValue(),'B');
  assert.match(await page.locator('#wireForces').textContent(),/1: 1 A ⊙ out · force per length \(1\.000e-5 N\/m, 0 N\/m\)/);
  await page.locator('#chargePreset').selectOption('ampere');
  const amp=await page.locator('#ampereReadout').textContent();
  assert.match(amp,/I_enc = 1 A/);assert.ok(Number(amp.match(/Agreement ([0-9.e+-]+)/)[1])<1e-6,amp);
  await page.locator('#chargePreset').selectOption('cyclotron');
  await page.locator('#motionStep').click();
  assert.match(await page.locator('#motionReadout').textContent(),/Fastest 100 m\/s/);
  await page.locator('#back').click();
  await page.locator('#openRadiation').click();
  assert.equal(await page.locator('#radPanel').isVisible(),true);
  await page.locator('#radPreset').selectOption('stop');
  await page.locator('#step').click();await page.locator('#step').click();
  assert.equal(await page.locator('#timeValue').textContent(),'t = 0.50');
  await page.locator('#radPreset').selectOption('circle');
  assert.match(await page.locator('#radReadout').textContent(),/β = 0\.500 · γ = 1\.155/);
  await page.locator('#radPreset').selectOption('hand');
  const rb=await page.locator('#field').boundingBox();
  await page.mouse.move(rb.x+rb.width/2,rb.y+rb.height/2);await page.mouse.down();await page.mouse.move(rb.x+rb.width*.7,rb.y+rb.height/2);await page.waitForTimeout(400);await page.mouse.up();
  await page.locator('#play').click();
  assert.match(await page.locator('#radReadout').textContent(),/Path recorded: \d+ samples/);
  await page.locator('#radPreset').selectOption('radio');
  await page.locator('#step').click();
  const fd=await page.locator('#pickupReadout').textContent();
  assert.match(fd,/EMF now = ∮E·dl/);assert.ok(Number(fd.match(/agreement ([0-9.e+-]+)/)[1])<5e-3,fd);
  await page.locator('#back').click();
  await page.locator('#menuBack').click();
  assert.ok(await page.locator('#chooseEM').isVisible());
 },'http://127.0.0.1:8765/explore/field-viewer/'));

journey('gravitational field mode on mobile',()=>phone(async page=>{
  await page.locator('#chooseGravity').click();
  await page.waitForURL(/gravity\.html$/);
  assert.equal(await page.locator('#viewerTitle').textContent(),'Gravitational field');
  assert.match(await page.locator('#readout').textContent(),/\|g\| .* m\/s²/);
  await page.locator('#preset').selectOption('earth');
  assert.equal(await page.locator('#bodySelect option').count(),2);
  await page.locator('#motionStep').click();
  assert.notEqual(await page.locator('#motionTime').textContent(),'t = 0.000 yr');
  const drift=await page.locator('#motionReadout').textContent();
  assert.ok(Math.abs(Number(drift.match(/= ([0-9.e+-]+)\n/)[1]))<1e-6,drift);
  await page.locator('#motionReset').click();
  assert.equal(await page.locator('#motionTime').textContent(),'t = 0.000 yr');
  await page.locator('#action').selectOption('addMass');
  await page.locator('#field').click({position:{x:40,y:40}});
  assert.equal(await page.locator('#bodySelect option').count(),3);
  await page.locator('#removeBody').click();
  assert.equal(await page.locator('#bodySelect option').count(),2);
  await page.locator('#action').selectOption('throw');
  const b=await page.locator('#field').boundingBox();
  await page.mouse.move(b.x+b.width*.5,b.y+b.height*.2);await page.mouse.down();await page.mouse.move(b.x+b.width*.7,b.y+b.height*.2,{steps:4});await page.mouse.up();
  assert.match(await page.locator('#motionReadout').textContent(),/1 test particles/);
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  await page.locator('#layer').selectOption('g');
  assert.ok(await page.locator('#field').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===1&&v>60)));
  await page.locator('#back').click();
  assert.ok(await page.locator('#chooseEM').isVisible());
 },'http://127.0.0.1:8765/explore/field-viewer/'));

journey('external rays in native Mandelbrot navigation',()=>phone(async page=>{
 assert.equal(await page.locator('#parameter-rays-entry').count(),0);
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 const rays=page.locator('#native-external-rays');
 await rays.locator('summary').click();
 await rays.getByLabel('External angle').fill('1/7');
 await rays.getByRole('button',{name:'Send ray'}).click();
 assert.match(await rays.locator('#native-ray-result').textContent(),/Known landing.*0\.649519/);
 await rays.getByLabel('External angle').fill('1/33');
 await rays.getByRole('button',{name:'Send ray'}).click();
 assert.match(await rays.locator('#native-ray-result').textContent(),/Numerical landing candidate.*0\.441490290.*period 10/);
 assert.deepEqual(await page.evaluate(()=>ParameterRays.results().map(r=>r.label)),['1/7','1/33']);
 await rays.getByRole('button',{name:'Zoom to landing'}).click();
 assert.ok(await page.evaluate(()=>Math.abs(FractalLab.view.cx-.44149029)<1e-7&&Math.abs(FractalLab.view.w-.12)<1e-7));
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await rays.locator('summary').click();
 await rays.getByRole('button',{name:'Remove ray 1/7'}).click();
 assert.deepEqual(await page.evaluate(()=>ParameterRays.results().map(r=>r.label)),['1/33']);
 await rays.getByRole('button',{name:'Clear rays'}).click();
 assert.equal(await page.evaluate(()=>ParameterRays.results().length),0);
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=escape'));

test('PR smoke: coordinate jump centers and pins exact Mandelbrot destination',()=>phone(async page=>{
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 const jump=page.locator('#navigation-goto');
 await jump.locator('summary').click();
 await jump.getByLabel('Go to coordinate',{exact:true}).fill('nonsense');
 await jump.getByRole('button',{name:'Go to',exact:true}).click();
 assert.match(await jump.getByRole('status').textContent(),/valid complex/);
 await jump.getByLabel('Go to coordinate',{exact:true}).fill('i');
 await jump.getByLabel('Go to view width').fill('0.12');
 await jump.getByRole('button',{name:'Go to',exact:true}).click();
 assert.deepEqual(await page.evaluate(()=>[view.cx,view.cy,view.w,pin.re,pin.im]),[0,1,.12,0,1]);
 await page.waitForFunction(()=>location.hash.includes('x=0&y=1&w=0.12'));
 await page.reload({waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[view.cx,view.cy,view.w]),[0,1,.12]);
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=escape'));

journey('rotation resonance and reciprocal quadratic navigation',()=>phone(async page=>{
 await openFamilies(page);
 const launcher=page.locator('#familyLanding [data-family=polynomial]');
 await launcher.locator('[data-space=julia]').click();
 const picker=page.locator('#systemPicker .resonance-picker');
 assert.ok(await picker.isVisible());
 assert.equal(await picker.evaluate(e=>e.open),false,'collapsed until asked for');await picker.locator('summary').click();
 await picker.getByLabel('Numerator p').fill('3');await picker.getByLabel('Denominator q').fill('9');
 assert.match(await picker.getByRole('status').textContent(),/primitive order 3, not 9/);
 await picker.getByLabel('Numerator p').fill('9');assert.ok(await picker.getByRole('button',{name:'Open resonance Julia →'}).isDisabled());
 await picker.getByRole('button',{name:'6/11',exact:true}).click();
 await picker.getByRole('button',{name:'Conjugate (q − p)/q'}).click();
 assert.equal(await picker.getByLabel('Numerator p').inputValue(),'5');
 await picker.getByRole('button',{name:'Open resonance Julia →'}).click();
 const initial=await page.evaluate(()=>({seed:{...cfg.seed},mode:cfg.mode,iter:cfg.iter,view:{...view},expected:ResonanceLab.probe(5,11,true)}));
 assert.deepEqual(initial.seed,initial.expected.c);assert.equal(initial.mode,'ridges');assert.equal(initial.iter,40000);
 assert.ok(Math.abs(initial.view.cx-initial.expected.fixed.re)<1e-12&&Math.abs(initial.view.cy-initial.expected.fixed.im)<1e-12);
 const nav=page.getByRole('button',{name:'Navigation',exact:true});
 await nav.click();await page.getByRole('button',{name:'Open Mandelbrot at this c'}).click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin.re,pin.im,view.cx,view.cy]),['mandelbrot',initial.seed.re,initial.seed.im,initial.seed.re,initial.seed.im]);
 await nav.click();await page.getByRole('button',{name:'Open Julia at pinned c'}).click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.iter,cfg.seed,view.cx,view.cy]),['julia','ridges',40000,initial.seed,initial.view.cx,initial.view.cy]);
 await nav.click();await page.getByRole('button',{name:'Open Mandelbrot at this c'}).click();
 await page.waitForFunction(()=>location.hash.includes('pc='));
 await page.reload({waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin.re,pin.im]),['mandelbrot',initial.seed.re,initial.seed.im]);
 await nav.click();await page.getByRole('button',{name:'Open Julia at pinned c'}).click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.seed]),['julia',initial.seed]);
}));

journey('exact rational root opens paired native planes',()=>phone(async page=>{
 await openFamilies(page);
 const picker=page.locator('#familyLanding [data-family=polynomial] .resonance-picker');
 await picker.locator('summary').click();
 await picker.getByRole('button',{name:'1/5',exact:true}).click();
 const mode=picker.getByLabel('Rotation mode');
 await mode.selectOption('exact');assert.match(await picker.getByRole('status').textContent(),/exact rotation.*no detuning/);
 await mode.selectOption('resonance');assert.match(await picker.getByRole('status').textContent(),/angular detuning/);
 await mode.selectOption('exact');
 await picker.getByRole('button',{name:'Open exact Mandelbrot →'}).click();
 const s=await page.evaluate(()=>({p:ResonanceLab.probe(1,5,false,'exact'),f:cfg.fractal,pin:{re:pin.re,im:pin.im}}));
 assert.equal(s.f,'mandelbrot');assert.deepEqual(s.pin,s.p.c);
 const nav=page.getByRole('button',{name:'Navigation',exact:true});await nav.click();await page.getByRole('button',{name:'Open Julia at pinned c'}).click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.seed,cfg.mode,cfg.iter,view.cx,view.cy]),['julia',s.p.c,'ridges',40000,s.p.fixed.re,s.p.fixed.im]);
}));

journey('Farey arithmetic launch, generators and silver replay',()=>phone(async page=>{
 assert.equal(await page.locator('#landing-tutorials > summary').textContent(),'Laboratories');
 await page.locator('#landing-tutorials > summary').click();
 await page.locator('#farey-arithmetic-entry').click();
 const f=page.frameLocator('#isolated-tutorial iframe');
 await f.locator('#a').waitFor();
 assert.equal(await f.locator('#a').textContent(),'1/2');
 assert.equal(await f.locator('#markers').evaluate(c=>getComputedStyle(c).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.ok(await f.locator('#field').evaluate(c=>{
  const ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
  return d.some((v,i)=>i%4===0&&v<20)&&d.some((v,i)=>i%4===0&&v>180);
 }));
 await f.locator('#U').click();
 assert.match(await f.locator('#parent').textContent(),/Basilica/);
 assert.equal(await f.locator('#a').textContent(),'1/2');
 assert.equal(await f.locator('#a-period').textContent(),'Period 4');
 assert.equal(await f.locator('#med-period').textContent(),'Period 6');
 await f.locator('#U').click();
 assert.match(await f.locator('#parent').textContent(),/P = 4/);
 await f.locator('#up').click();
 assert.match(await f.locator('#parent').textContent(),/P = 2/);
 await f.locator('#up').click();
 assert.match(await f.locator('#parent').textContent(),/P = 1/);
 await f.locator('#T').click();
 assert.equal(await f.locator('#a').textContent(),'1/3');
 await f.locator('#S').click();
 assert.equal(await f.locator('#a').textContent(),'0/1');
 assert.equal(await f.locator('#b').textContent(),'1/3');
 await f.locator('#undo').click();
 assert.equal(await f.locator('#a').textContent(),'1/3');
 await f.locator('#mode').selectOption('2');
 await f.locator('#next').click();
 assert.equal(await f.locator('#a').textContent(),'2/5');
 await f.locator('#next').click();
 assert.equal(await f.locator('#a').textContent(),'5/12');
 assert.match(await f.locator('#det').textContent(),/\|det\| = 1/);
 await f.locator('#camera').selectOption('follow');
 assert.ok(await f.locator('#field').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return new Set(d.filter((_,i)=>i%4===0)).size>10;}));
 assert.ok(await f.locator('body').evaluate(b=>b.scrollWidth<=innerWidth));
 await page.getByRole('button',{name:'Close laboratory ✕'}).click();
 assert.equal(await page.locator('#isolated-tutorial').isVisible(),false);
}));

 journey('research notes reader and return on mobile',()=>phone(async page=>{
 assert.equal(await page.locator('#landing-research-notes').count(),0,'notes live in the Research Journal');
 await page.goto(URL+'../research-journal/');
 await page.locator('#topic-notes summary').click();
 await page.getByRole('link',{name:/Periodic transitions and rational rotation/}).click();
 assert.equal(await page.locator('h1').textContent(),'Periodic transitions and rational rotation');
 assert.equal(await page.locator('.grid svg').count(),4);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.getByRole('link',{name:'Research Notes',exact:true}).click();
 await page.getByRole('link',{name:'← Research Journal',exact:true}).click();
 assert.equal(await page.locator('#topic-notes').count(),1);
 }));

 test('PR smoke: Julia probe verifies primitive period and global multiplier',()=>phone(async page=>{
 const result=await page.evaluate(()=>{
  const e={kind:1,pw:2,kr:-1.309395208302,ki:.06175421505,R2:4};
  return [[-.0675321,-.02055],[-.0669965,-.0212578],[3,0]].map(([x,y])=>classify(x,y,e));
 });
 for(const r of result.slice(0,2)){assert.equal(r.kind,'inside');assert.equal(r.period,16);assert.ok(Math.abs(r.lam-.8988172263)<1e-7);assert.ok(Math.abs(r.theta-74.9443)<.001);assert.ok(Math.abs(r.gamma+Math.log(r.lam)/16)<1e-12);}
 assert.notEqual(result[0].phase,result[1].phase);assert.equal(result[2].kind,'escape');
 const quartic=await page.evaluate(()=>{
   const c={re:-1.001818382281,im:.001623},config={...cfg,juliaPower:4,seed:c};
   const known=JuliaAlbumMarkers.cycle(config),markers=JuliaAlbumMarkers.juliaLandmarks(config);
   const e={kind:1,pw:4,kr:c.re,ki:c.im,R2:4};
   const yes=classifyPolynomialProbe(0,0,e,26),unknown=classifyPolynomialProbe(0,0,e,1);
   return {period:known.period,markers:markers.length,shared:yes.cycle===known,yes:yes.kind,unknown:unknown.kind};
 });
 assert.deepEqual(quartic,{period:2,markers:2,shared:true,yes:'inside',unknown:'open'});
},URL+'#f=julia&jp=2&c=-1.309395208302,0.06175421505&x=-.067&y=-.021&w=.00175&m=escape&it=1400'));

journey('full Julia orbit reveals false convergence without moving camera',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 const snapshot=()=>page.evaluate(()=>({camera:[view.cx,view.cy,view.w,view.a],seed:[cfg.seed.re,cfg.seed.im],iter:cfg.iter,mode:cfg.mode,full:!!cfg.fullOrbit,centre:base.T[Math.floor(base.H/2)*base.W+Math.floor(base.W/2)]}));
 const before=await snapshot();assert.equal(before.centre,65535);assert.equal(before.full,false);
 const open=async()=>{await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('#layer-computation > summary').click();};   // iterations and precision live in Layers → Computation
 await open();await page.getByRole('checkbox',{name:'Precision mode',exact:true}).check();
 await page.getByRole('button',{name:'Apply changes',exact:true}).click();
 await page.waitForFunction(()=>settled()&&cfg.fullOrbit,null,{timeout:15000});
 const after=await snapshot();assert.deepEqual(after.camera,before.camera);assert.deepEqual(after.seed,before.seed);assert.equal(after.iter,before.iter);assert.equal(after.mode,before.mode);assert.ok(after.centre>100&&after.centre<400);
 await page.waitForFunction(()=>location.hash.includes('fo=1'));
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>settled(),null,{timeout:15000});
 assert.deepEqual(await snapshot(),after);
 await open();await page.getByRole('checkbox',{name:'Precision mode',exact:true}).uncheck();await page.getByRole('button',{name:'Apply changes',exact:true}).click();
 await page.waitForFunction(()=>settled()&&!cfg.fullOrbit,null,{timeout:15000});assert.deepEqual(await snapshot(),before);
},URL+'#f=julia&jp=2&c=0.36636298342276434,0.59153377326144523&x=4.14e-9&y=-5.46e-9&w=4.49e-7&it=400&m=potential'));

test('PR smoke: deep-link checkpoint, default known centers and persistent magnetic pins',()=>phone(async page=>{
 const initial=await page.evaluate(()=>({...view}));
 const layers=page.getByRole('button',{name:'Layers',exact:true});
 await layers.click();assert.equal(await page.locator('#juliaAlbumMarkers').isChecked(),true);
 assert.deepEqual(await page.evaluate(()=>[JuliaAlbumMarkers.axesEnabled(cfg),JuliaAlbumMarkers.snapWorld(-.7,.003,cfg,1000),JuliaAlbumMarkers.snapWorld(.003,.7,cfg,1000),JuliaAlbumMarkers.snapWorld(-1.002,.001,cfg,1000)]),[true,{re:-.7,im:0},{re:0,im:.7},{re:-1,im:0}]);
 await page.locator('#juliaAlbumMarkers').uncheck();
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.snapWorld(-.7,.003,cfg,1000)),null);
 await page.locator('#juliaAlbumMarkers').check();await layers.click();
 await page.evaluate(()=>setMandelbrotPin({re:-0.65,im:0.42}));
 const toggle=page.locator('#mandelbrot-pin-toggle');
 await toggle.click();assert.equal(await toggle.textContent(),'Unpin point');
 await page.waitForFunction(()=>location.hash.includes('pc='));
 await page.reload({waitUntil:'load'});
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved({re:-0.65,im:0.42})),true);
 assert.deepEqual(await page.evaluate(()=>{const p={re:-0.65,im:0.42},[x,y]=toScreen(p.re,p.im);return JuliaAlbumMarkers.snap(x/DPR+3,y/DPR,cfg,spots);}),{re:-0.65,im:0.42});
 await toggle.click();assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved({re:-0.65,im:0.42})),false);
 await page.evaluate(()=>applyConfig(clone(cfg),{...view,cx:-1.2,w:.2}));
 await page.locator('#birth-end-expedition').click();
 assert.deepEqual(await page.evaluate(()=>({...view})),initial);
 assert.equal(await page.locator('#cfg').evaluate(e=>e.classList.contains('on')),false);
 await page.locator('#birth-end-expedition').click();
 assert.equal(await page.locator('#cfg').evaluate(e=>e.classList.contains('on')),true);
},URL+'#f=mandelbrot&x=-0.75&y=0&w=3.2'));

journey('minimap pins the exact center down to its renderer precision limit',()=>phone(async page=>{
 assert.equal(await page.locator('#juliaFieldControls').count(),0);
 const layers=page.getByRole('button',{name:'Layers',exact:true});
 await layers.click();
 const landmarks=page.locator('#juliaAlbumMarkers');
 assert.equal(await landmarks.isChecked(),true);
 assert.deepEqual(await page.evaluate(()=>JuliaAlbumMarkers.juliaLandmarks(cfg).map(p=>[p.re,p.im])),[[-1,0],[0,0]]);
 assert.deepEqual(await page.evaluate(()=>[JuliaAlbumMarkers.snapAxes(-.25,.001,cfg,1000),JuliaAlbumMarkers.snapWorld(-1.002,.002,cfg,1000),JuliaAlbumMarkers.snapWorld(.002,.001,cfg,1000),JuliaAlbumMarkers.snapWorld(-.25,.03,cfg,1000)]),[{re:-.25,im:0},{re:-1,im:0},{re:0,im:0},null]);
 await landmarks.uncheck();
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.juliaLandmarks(cfg).length),0);
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.snapWorld(-.25,.001,cfg,1000)),null);
 await landmarks.check();
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.juliaLandmarks(cfg).length),2);
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.juliaLandmarks({...cfg,returnMap:{period:2,scale:{re:1,im:0}}}).length),0);
 await layers.click();
 // Main-view probe snaps to the real axis, and a settled camera snaps in world coordinates.
 const magnets=await page.evaluate(()=>{
   const old={...view},oldPin=pin;
   const [px,py]=toScreen(-.25,.001);
   placePin(px,py);const probe={re:pin.re,im:pin.im};
   view.cx=-.25;view.cy=.001;snapCameraCenter();
   const camera={cx:view.cx,cy:view.cy};
   Object.assign(view,old);pin=oldPin;dirty=true;needDraw=true;
   return {probe,camera};
 });
 assert.ok(Math.abs(magnets.probe.re+.25)<1e-12);assert.equal(magnets.probe.im,0);
 assert.deepEqual(magnets.camera,{cx:-.25,cy:0});
 // Test the production cycle helper on a non-superstable fixed point and on a very narrow real window.
 const cycles=await page.evaluate(()=>{
   const get=c=>JuliaAlbumMarkers.cycle({...cfg,seed:{re:c,im:0}});
   return [get(-.5)?.period,get(-1.40523074783125)?.period,get(-2),get(FeigenbaumDirections.center),
     JuliaAlbumMarkers.juliaLandmarks({...cfg,seed:{re:FeigenbaumDirections.center,im:0}})];
 });
 assert.deepEqual(cycles.slice(0,4),[1,152,null,null]);
 assert.equal(cycles[4].length,1);assert.equal(cycles[4][0].accumulation,true);
 // Tap slightly off the Basilica center in the parameter minimap; the seed must land on the exact landmark.
 await page.evaluate(()=>{LabMinimap.show();LabMinimap.tab('parameter');});
 const parameterMini=page.locator('#lab-minimap canvas');
 const miniBox=await parameterMini.boundingBox();
 assert.ok(miniBox);
 await parameterMini.click({position:{x:miniBox.width*(.5+(-1.03+.75)/3.1),y:miniBox.height*(.5-.03/3.1)}});
 assert.deepEqual(await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]),[-1,0]);
 await page.evaluate(()=>LabMinimap.hide());
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:'Evolution minimap',exact:true}).click();
 assert.equal(await page.locator('#locE').count(),0);
 const before=await page.locator('#birthPlayer .birthActions output').first().textContent();
 assert.match(before,/center -0\.123456789012345/);
 assert.match(before,/attracting P2/);
 await page.locator('#birthZoomLimit').click();
 assert.match(await page.locator('#birthPrecision').textContent(),/1\.00× remaining/);
 await page.getByRole('button',{name:'Zoom into selection'}).click();
 const result=await page.evaluate(()=>({camera:{...view},floor:precisionWidth(view)}));
 assert.equal(result.camera.cx,-0.123456789012345);
 assert.equal(result.camera.cy,0.234567890123456);
 assert.ok(Math.abs(result.camera.w/result.floor-1)<1e-8);
},URL+'#f=julia&jp=2&c=-1,0&x=-0.123456789012345&y=0.234567890123456&w=0.4'));

test('PR smoke: Measure tool reads distances in plane coordinates at the current scale',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 await page.getByRole('button',{name:'Tools',exact:true}).click();
 await page.locator('#unified-panel').getByRole('button',{name:'Measure',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.LabMeasure.tool),true);
 const box=await page.locator('#c').boundingBox();
 const A=[100,300],B=[280,520];
 await page.touchscreen.tap(box.x+A[0],box.y+A[1]);
 await page.waitForFunction(()=>!!window.LabMeasure.state().A);
 await page.touchscreen.tap(box.x+B[0],box.y+B[1]);
 await page.waitForFunction(()=>!!window.LabMeasure.state().B);
 const r=await page.evaluate(([A,B])=>{const a=toWorld(A[0]*DPR,A[1]*DPR),b=toWorld(B[0]*DPR,B[1]*DPR),s=window.LabMeasure.state();return {expect:Math.hypot(b[0]-a[0],b[1]-a[1]),distance:s.result.distance,unc:s.result.uncertainty,pix:view.w/(Wd/DPR),pin:!!pin};},[A,B]);
 assert.ok(Math.abs(r.distance-r.expect)<=1e-12*r.expect,JSON.stringify(r));
 assert.ok(Math.abs(r.unc-2*r.pix)<=1e-9*r.pix,'resolution is one screen pixel per endpoint at this zoom');
 assert.equal(r.pin,false,'measuring taps do not place the pin');
 assert.equal(await page.evaluate(()=>window.LabMeasure.format(0.0042170001,2e-6)),'0.004217');
 assert.equal(await page.evaluate(()=>window.LabMeasure.format(3.14159e-9,2e-12)),'3.142 × 10⁻⁹');
 // the same two plane points keep their distance in the polar view
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),polar:true},{...F.view});});
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 assert.equal(await page.evaluate(()=>window.LabMeasure.state().result.distance),r.distance);
 await page.keyboard.press('Escape');
 assert.deepEqual(await page.evaluate(()=>{const s=window.LabMeasure.state();return [s.tool,s.A,s.B];}),[false,null,null]);
 // Nearby rapid taps must complete a ruler without scheduling a camera glide.
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),polar:false},{...F.view});});
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 await page.keyboard.press('m');
 const before=await page.evaluate(()=>({...view}));
 await page.touchscreen.tap(box.x+160,box.y+350);
 await page.touchscreen.tap(box.x+173,box.y+358);
 const close=await page.evaluate(()=>({state:LabMeasure.state(),camera:{...view},glide:!!glide,pin:!!pin}));
 assert.ok(close.state.A&&close.state.B,'rapid nearby taps set both endpoints immediately');
 assert.deepEqual(close.camera,before);assert.equal(close.glide,false);assert.equal(close.pin,false);
 // A vertical line longer than the portrait width is not a polar seam.
 const stroke=await page.evaluate(()=>{
  LabMeasure.clear();LabMeasure.tap(Wd*.5,Hd*.1);LabMeasure.tap(Wd*.5,Hd*.9);
  const calls=[],original=ctx.lineTo,fill=ctx.fillText;let closeAt=null;
  ctx.lineTo=function(x,y){calls.push([x,y]);return original.call(this,x,y);};
  ctx.fillText=function(t,x,y,...args){if(t==='×')closeAt=[x*DPR,y*DPR];return fill.call(this,t,x,y,...args);};
  ctx.save();try{LabMeasure.draw();}finally{ctx.restore();ctx.lineTo=original;ctx.fillText=fill;}
  const match=(x,y)=>calls.some(p=>Math.hypot(p[0]-x,p[1]-y)<1e-6);
  return {long:Hd*.8>Wd,mid:match(Wd/DPR*.5,Hd/DPR*.5),end:match(Wd/DPR*.5,Hd/DPR*.9),closeAt};
 });
 assert.ok(stroke.long&&stroke.mid&&stroke.end&&stroke.closeAt,JSON.stringify(stroke));
 // Böttcher does not support this ruler: discard the previous points and hit targets.
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('combobox',{name:'Navigation coordinate system'}).selectOption('bottcher');
 const inactive=await page.evaluate(closeAt=>{
  const s=LabMeasure.state();
  return {bottcher:cfg.bottcher,tool:s.tool,A:s.A,B:s.B,aim:cv.classList.contains('aim'),
    hit:LabMeasure.hitLabel(...closeAt),button:document.getElementById('bMeasure').getAttribute('aria-label')};
 },stroke.closeAt);
 assert.deepEqual(inactive,{bottcher:true,tool:false,A:null,B:null,aim:false,hit:false,button:'Measure'});
 // Configuration apply (including deep links/recall) follows the same lifecycle.
 const applied=await page.evaluate(()=>{
  const F=window.FractalLab;F.apply({...F.clone(F.cfg),bottcher:false},{...F.view});
  LabMeasure.setTool(true);LabMeasure.tap(Wd*.2,Hd*.4);LabMeasure.tap(Wd*.3,Hd*.6);
  F.apply({...F.clone(F.cfg),bottcher:true},{...F.view});
  const s=LabMeasure.state();return [cfg.bottcher,s.tool,s.A,s.B];
 });
 assert.deepEqual(applied,[true,false,null,null]);
},URL+'#f=mandelbrot&m=escape&it=64&x=-0.5&y=0&w=3.4'));

journey('circular ruler resolution remains conservative at both annulus edges',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 const edges=await page.evaluate(()=>{
  const {inner,outer}=circularLogBounds(Wd,Hd),k=DPR;
  // Check points just inside the outer and inner edges, with an invalid forward sample.
  const check=(x,y)=>{
   LabMeasure.clear();LabMeasure.tap(x,y);
   const a=LabMeasure.state().A,p=toWorld(x,y),forward=toWorld(x+k,y);
   let largest=0;
   for(let j=0;j<360;j++){
    const angle=j*Math.PI/180,q=toWorld(x+k*Math.cos(angle),y+k*Math.sin(angle));
    if(q.every(Number.isFinite))largest=Math.max(largest,Math.hypot(q[0]-p[0],q[1]-p[1]));
   }
   return {pix:a.pix,largest,invalid:!forward.every(Number.isFinite)};
  };
  return [check(Wd/2+outer-k*.25,Hd/2),check(Wd/2-inner-k*.25,Hd/2)];
 });
 for(const e of edges){
  assert.equal(e.invalid,true,'test must cross a radial boundary');
  assert.ok(e.largest>1e-12,JSON.stringify(e));
  assert.ok(e.pix>=e.largest*(1-1e-12)&&e.pix<e.largest*10,JSON.stringify(e));
 }
},URL+'#f=julia&jp=2&c=-1,0&m=escape&it=64&x=0&y=0&w=4&polar=1&lp=1&ld=circular&lo=0.693147181&ls=4.605170186'));

test('PR smoke: touch navigation stays anchored with Green potential and contours',()=>phone(async page=>{
 await page.waitForFunction(()=>settled()&&base.contourSegments.length>0,null,{timeout:15000});
 // Dispatch controlled input times: unlike event delivery times they remain
 // spaced even when the full contour grid occupies the main thread.
 const result=await page.evaluate(async()=>{
   const cv=document.getElementById('c'),rect=cv.getBoundingClientRect(),ox=rect.left,oy=rect.top;
   const x=rect.width*.48,y=rect.height*.44;
   const capture=cv.setPointerCapture;cv.setPointerCapture=()=>{};
   const camera=()=>({...view}),at=(x,y)=>toWorld(x*DPR,y*DPR);
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),out=[];
   let stamp=performance.now();
   const send=(type,id,x,y,ms=16)=>{
    stamp+=ms;const e=new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:ox+x,clientY:oy+y,bubbles:true,cancelable:true});
    Object.defineProperty(e,'timeStamp',{value:stamp});cv.dispatchEvent(e);
   };
   try{
    for(const mode of ['potential','escape']){
     if(mode==='escape')setMode(mode);
     // A cancelled touch and a stationary two-finger gesture must never
     // be converted into a delayed pin or an accidental 2.5x zoom.
     const initial=camera();
     send('pointerdown',1,x,y);send('pointercancel',1,x,y);
     send('pointerdown',1,x,y);send('pointerdown',2,x+45,y);send('pointerup',2,x+45,y);send('pointerup',1,x,y);
     const afterCancel=camera(),cancelGlide=!!glide,cancelTap=tapT;
     // Pan with real elapsed input time. Releasing after a pause must not fling.
     send('pointerdown',1,x,y);const anchor=at(x,y);
     send('pointermove',1,x+20,y+12,100);const panAnchor=at(x+20,y+12);
     const pan=camera();send('pointerup',1,x+20,y+12,100);
     const afterPan=camera(),panGlide=!!glide;
     // A symmetric pinch doubles the pixel separation around its midpoint.
     const mid=at(x,y),beforePinch=camera();
     send('pointerdown',1,x-30,y);send('pointerdown',2,x+30,y);
     send('pointermove',1,x-60,y);send('pointermove',2,x+60,y);
     const pinch=camera(),pinchAnchor=at(x,y);
     send('pointerup',2,x+60,y);send('pointerup',1,x-60,y);
     // A fresh render must preserve the camera, not overwrite it with a tile camera.
     const released=camera();await wait(350);const later=camera(),stillGliding=!!glide;
     // Wheel zoom has the same anchor and supersedes any single-tap timer.
     send('pointerdown',1,x,y);send('pointerup',1,x,y);
     const wheelRect=cv.getBoundingClientRect(),wheelRequested=[wheelRect.left+x,wheelRect.top+y];
     const event=new WheelEvent('wheel',{clientX:wheelRequested[0],clientY:wheelRequested[1],deltaY:-120,bubbles:true,cancelable:true});
     // A synthetic WheelEvent can quantize fractional client coordinates.
     // Measure the actual input anchor, not the unrounded constructor arguments
     // (PointerEvent coordinates above need not have the same precision).
     const wheelDelivered=[event.clientX,event.clientY],wx=event.clientX-wheelRect.left,wy=event.clientY-wheelRect.top;
     const wheelBefore=camera(),wheelAnchor=at(wx,wy),nominalBefore=at(x,y);
     cv.dispatchEvent(event);
     const wheel=camera(),wheelAfterAnchor=at(wx,wy),nominalAfter=at(x,y),wheelTap=tapT;
     await wait(350);
     out.push({mode,initial,afterCancel,cancelGlide,cancelTap,anchor,panAnchor,pan,afterPan,panGlide,mid,beforePinch,pinch,pinchAnchor,released,later,glide:stillGliding,overlay:cfg.contourOverlay,wheelBefore,wheel,wheelAnchor,wheelAfterAnchor,wheelTap,wheelRequested,wheelDelivered,nominalBefore,nominalAfter,wheelLater:camera(),wheelGlide:!!glide});
    }
    return out;
   }finally{cv.setPointerCapture=capture;}
 });
 const near=(a,b)=>Math.abs(a-b)<1e-10;
 for(const r of result){
   assert.deepEqual(r.afterCancel,r.initial,r.mode+' cancelled gesture moved camera');
   assert.equal(r.cancelGlide,false);assert.equal(r.cancelTap,0);
   assert.ok(r.anchor.every((v,i)=>near(v,r.panAnchor[i])),r.mode+' pan lost finger anchor');
   assert.deepEqual(r.afterPan,r.pan);assert.equal(r.panGlide,false);
   assert.ok(near(r.pinch.w,r.beforePinch.w/2),r.mode+' pinch did not halve width');
   assert.ok(r.mid.every((v,i)=>near(v,r.pinchAnchor[i])),r.mode+' pinch lost midpoint');
   assert.deepEqual(r.released,r.pinch);assert.deepEqual(r.later,r.released);assert.equal(r.glide,false);
   assert.ok(near(r.wheel.w,r.wheelBefore.w/Math.exp(.216)),r.mode+' incorrect wheel zoom factor');
   assert.ok(r.wheelRequested.every((v,i)=>Math.abs(v-r.wheelDelivered[i])<=1),r.mode+' unexpected wheel input coordinates');
   assert.ok(r.wheelAnchor.every((v,i)=>near(v,r.wheelAfterAnchor[i])),r.mode+' wheel lost anchor: '+JSON.stringify({requested:r.wheelRequested,delivered:r.wheelDelivered,before:r.wheelAnchor,after:r.wheelAfterAnchor}));
   // Diagnose the old fractional-coordinate assertion separately, without
   // relaxing the exact anchor tolerance for the delivered event.
   if(r.wheelRequested.some((v,i)=>v!==r.wheelDelivered[i]))console.log(r.mode+' WheelEvent coordinates: '+JSON.stringify({requested:r.wheelRequested,delivered:r.wheelDelivered,nominalAnchorDrift:r.nominalAfter.map((v,i)=>v-r.nominalBefore[i])}));
   assert.equal(r.wheelTap,0);
   assert.deepEqual(r.wheelLater,r.wheel,r.mode+' camera moved after wheel render');assert.equal(r.wheelGlide,false);
 }
 assert.equal(result[1].overlay,true);
 await page.waitForFunction(()=>settled()&&base.contourSegments.length>0,null,{timeout:15000});
 assert.deepEqual(await page.evaluate(()=>({...view})),result.at(-1).wheel,'completed contour render moved camera');
},URL+'#f=julia&jp=2&c=-1,0&m=potential&co=1&it=64&x=.5&y=.35&w=3.8'));

journey('independent ray and equipotential overlays persist with a primary measurement',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const panel=page.locator('#unified-panel');
 await panel.getByRole('checkbox',{name:'External rays',exact:true}).check();
 const slider=panel.getByRole('slider',{name:'Ray density'});
 await slider.evaluate(el=>{el.value='16';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.equal(await panel.getByRole('spinbutton',{name:'Ray count'}).inputValue(),'16');
 await panel.getByRole('checkbox',{name:'Equipotential contours',exact:true}).check();
 await page.waitForFunction(()=>settled()&&cfg.rayOverlay&&cfg.contourOverlay&&base.contourSegments.length>0,null,{timeout:15000});
 assert.equal(await page.evaluate(()=>cfg.mode),'binary');
 const rendered=await page.evaluate(()=>{
  const {W,H}=base,rgba=base.imgs[0].getContext('2d').getImageData(0,0,W,H).data;
  let blue=0,green=0;
  for(let i=0;i<rgba.length;i+=4){
   const [r,g,b]=[rgba[i],rgba[i+1],rgba[i+2]];
   if(b-r>40&&b-g>20)blue++;
   if(g-r>30&&g-b>20)green++;
  }return {blue,green};
 });
 assert.ok(rendered.blue>20&&rendered.green>20,JSON.stringify(rendered));
 await page.evaluate(()=>setMode('sens'));
 await page.waitForFunction(()=>settled()&&cfg.mode==='sens'&&cfg.rayOverlay&&cfg.contourOverlay,null,{timeout:15000});
 await page.waitForFunction(()=>location.hash.includes('er=1')&&location.hash.includes('go=1')&&location.hash.includes('en=16'));
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>settled()&&cfg.mode==='sens'&&cfg.rayOverlay&&cfg.contourOverlay,null,{timeout:15000});
 const result=await page.evaluate(()=>{
  const s=toScreen(1,0),p=ParameterRays.pick(s[0]/DPR,s[1]/DPR,cfg,spots);
  const saved=pin,oldSnap=JuliaAlbumMarkers.snap;
  try{
   // A marker at the same screen location wins over the external ray.
   JuliaAlbumMarkers.snap=()=>({re:1.001,im:0.001});pin=null;placePin(s[0],s[1]);
   const marker=pin.re===1.001&&!pin.overlayLabel;
   JuliaAlbumMarkers.snap=()=>null;pin=null;placePin(s[0],s[1]);const chosen=pin?.overlayLabel;
   cfg.rayOverlay=false;repaint();const disabled=ParameterRays.pick(s[0]/DPR,s[1]/DPR,cfg,spots);
   // Select a visible contour segment inside the current viewport.
   const L=base,co=Math.cos(L.a||0),si=Math.sin(L.a||0);
   let contour=null;
   for(const seg of L.contourSegments){
    const u=((seg[0]+seg[2])/2-L.W/2)*L.sx,v=((seg[1]+seg[3])/2-L.H/2)*L.sx;
    const pt=toScreen(L.cx+u*co+v*si,L.cy+u*si-v*co);
    if(pt[0]<Wd*.15||pt[0]>Wd*.85||pt[1]<Hd*.15||pt[1]>Hd*.85)continue;
    pin=null;placePin(...pt);contour=pin?.overlayLabel;if(contour)break;
   }
   cfg.contours=false;repaint();pin=null;placePin(...s);
   return {ray:p?.label,marker,chosen,disabled,contour,ordinary:!pin.overlayLabel};
  }finally{JuliaAlbumMarkers.snap=oldSnap;pin=saved;}
 });
 assert.match(result.ray,/External ray/);assert.match(result.chosen,/External ray/);assert.equal(result.disabled,null);assert.equal(result.marker,true);assert.match(result.contour,/Equipotential/);assert.equal(result.ordinary,true);
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=binary&it=160'));

journey('legacy external-ray measurement links migrate to binary plus ray overlay',()=>phone(async page=>{
 await page.waitForFunction(()=>settled()&&cfg.mode==='binary'&&cfg.rayOverlay,null,{timeout:15000});
 assert.equal(await page.evaluate(()=>cfg.rayCount),64);
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=externalRays&it=160'));

journey('exterior coordinate measurements share data and retain geometric overlays',()=>phone(async page=>{
 await page.waitForFunction(()=>settled()&&base.CQ&&base.CA&&base.contourSegments.length>0,null,{timeout:15000});
 const samples=await page.evaluate(()=>{
  window.coordinateSmokeBase=base;
  let valid=0,masked=0;
  for(let i=0;i<base.CQ.length;i++){
   if(Number.isFinite(base.CQ[i])&&Number.isFinite(base.CA[i])&&Number.isFinite(base.G[i]))valid++;
   else masked++;
  }
  const expected=rangeOf(base.CQ.length,i=>base.CQ[i]-base.G[i],.02,.98);
  const actual=base.coordinateRange;
  const raw=rangeOf(base.CQ.length,i=>base.CQ[i],.02,.98);
  return {valid,masked,ray:cfg.rayOverlay,contour:cfg.contourOverlay,count:cfg.rayCount,expected,actual,raw};
 });
 assert.ok(samples.valid>100&&samples.masked>100,JSON.stringify(samples));
 assert.ok(samples.ray&&samples.contour);assert.equal(samples.count,73);
 assert.deepEqual(samples.actual,samples.expected);assert.notDeepEqual(samples.actual,samples.raw);
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 await page.locator('#instrument-observable').selectOption('coordRotation');
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordRotation');
 assert.equal(await page.evaluate(()=>base===window.coordinateSmokeBase),true);
 await page.evaluate(()=>setMode('coordField'));
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordField'&&cfg.rayOverlay&&cfg.contourOverlay);
 assert.equal(await page.evaluate(()=>base===window.coordinateSmokeBase),true);
 await page.locator('#instrument-observable').selectOption('coordBalance');   // the panel stays open: colour and coordinates live in Layers
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordBalance');
 await page.locator('#balanceVertical').click();
 assert.equal(await page.evaluate(()=>cfg.balanceAngle),90);
 assert.equal(await page.evaluate(()=>base===window.coordinateSmokeBase),true);
 assert.deepEqual(await page.evaluate(()=>base.rng.coordBalance),[-1,1]);
 await page.waitForFunction(()=>location.hash.includes('m=coordBalance')&&location.hash.includes('cba=90'));
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordBalance'&&cfg.balanceAngle===90&&base.CQ&&cfg.rayOverlay&&cfg.contourOverlay&&cfg.rayCount===73,null,{timeout:15000});
},URL+'#f=mandelbrot&m=coordStretch&x=-0.65&y=0&w=3.8&it=160&er=1&en=73&go=1&co=1&cn=6&cc=green'));

journey('Julia coordinate field uses fixed parameter and shares data across modes',()=>phone(async page=>{
 await page.waitForFunction(()=>settled()&&base.CQ&&base.CA&&cfg.mode==='coordStretch',null,{timeout:15000});
 const result=await page.evaluate(()=>{
  window.juliaCoordinateBase=base;
  let checked=0,err=0,masked=0;
  const L=base,g=gridFor({cx:L.cx,cy:L.cy,a:L.a},L.W,L.H,L.sx);
  for(let y=0;y<L.H;y+=5)for(let x=0;x<L.W;x+=5){
   const i=y*L.W+x,zr=g.or+x*g.exr+y*g.eyr,zi=g.oi+x*g.exi+y*g.eyi,mag=Math.hypot(zr,zi);
   if(mag<.9&&!Number.isFinite(L.CQ[i]))masked++;
   if(mag>1.1&&Number.isFinite(L.CQ[i])){checked++;err=Math.max(err,Math.abs(L.CQ[i]+Math.log(mag)),Math.abs(Math.atan2(Math.sin(L.CA[i]+Math.atan2(zi,zr)),Math.cos(L.CA[i]+Math.atan2(zi,zr)))));}
  }
  return {checked,masked,err};
 });
 assert.ok(result.checked>20&&result.masked>10&&result.err<1e-9,JSON.stringify(result));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 await page.locator('#instrument-observable').selectOption('coordRotation');
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordRotation');
 assert.equal(await page.evaluate(()=>base===window.juliaCoordinateBase),true);
 await page.evaluate(()=>setMode('coordField'));
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordField');
 assert.equal(await page.evaluate(()=>base===window.juliaCoordinateBase),true);
 await page.evaluate(()=>setMode('coordBalance'));
 await page.waitForFunction(()=>settled()&&cfg.mode==='coordBalance');
 assert.equal(await page.evaluate(()=>base===window.juliaCoordinateBase),true);
 assert.deepEqual(await page.evaluate(()=>base.rng.coordBalance),[-1,1]);
 // Each existing layer-local color choice must repaint cached measurements (the Layers panel is still open).
 for(const mode of ['coordField','coordRotation','coordStretch']){
  await page.evaluate(m=>setMode(m),mode);
  await page.waitForFunction(m=>cfg.mode===m,mode);
  const imageKey=()=>page.evaluate(()=>{
   const L=base,im=L.imgs[0].getContext('2d').getImageData(0,0,L.W,L.H).data;
   let sum=0,black=0;
   for(let i=0;i<im.length;i+=4){sum=(sum+im[i]*3+im[i+1]*5+im[i+2]*7)>>>0;if(!(im[i]||im[i+1]||im[i+2]))black++;}
   return {sum,black,same:L===window.juliaCoordinateBase};
  });
  await page.locator('#qPal').getByRole('button',{name:'Grayscale',exact:true}).click();
  const gray=await imageKey();
  await page.locator('#qPal').getByRole('button',{name:'OKLCH · Oceanic',exact:true}).click();
  const ocean=await imageKey();
  assert.notEqual(gray.sum,ocean.sum);assert.ok(gray.same&&ocean.same);
 }
},URL+'#f=julia&jp=4&c=0,0&m=coordStretch&it=100&x=0&y=0&w=4'));

journey('Julia geometric overlays render, snap and persist in dynamic space',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const panel=page.locator('#unified-panel');
 await panel.getByRole('spinbutton',{name:'Ray count'}).fill('12');
 await panel.getByRole('spinbutton',{name:'Ray count'}).press('Tab');
 await panel.getByRole('checkbox',{name:'External rays',exact:true}).check();
 await panel.getByRole('checkbox',{name:'Equipotential contours',exact:true}).check();
 await page.waitForFunction(()=>settled()&&cfg.rayOverlay&&cfg.contourOverlay&&base.contourSegments.length>0,null,{timeout:15000});
 const result=await page.evaluate(()=>{
  const rays=ParameterRays.juliaCollectionFor(-1,0,2,12),p=rays[4].points.find(p=>p.g<.2),s=toScreen(p.re,p.im);
  const hit=ParameterRays.pick(s[0]/DPR,s[1]/DPR,cfg,spots);
  const {W,H}=base,rgba=base.imgs[0].getContext('2d').getImageData(0,0,W,H).data;
  let blue=0,green=0;for(let i=0;i<rgba.length;i+=4){
   if(rgba[i+2]-rgba[i]>40&&rgba[i+2]-rgba[i+1]>20)blue++;
   if(rgba[i+1]-rgba[i]>30&&rgba[i+1]-rgba[i+2]>20)green++;
  }
  const L=base,co=Math.cos(L.a||0),si=Math.sin(L.a||0);
  let contour=null;
  for(const seg of L.contourSegments){
   const u=((seg[0]+seg[2])/2-L.W/2)*L.sx,v=((seg[1]+seg[3])/2-L.H/2)*L.sx;
   const pt=toScreen(L.cx+u*co+v*si,L.cy+u*si-v*co);
   if(pt[0]<Wd*.15||pt[0]>Wd*.85||pt[1]<Hd*.15||pt[1]>Hd*.85)continue;
   contour=pickGreenContour(...pt);if(contour)break;
  }
  return {hit:hit?.label,contour:contour?.label,blue,green,mode:cfg.mode,count:cfg.rayCount};
 });
 assert.match(result.hit,/External ray/);assert.match(result.contour,/Equipotential/);
 assert.ok(result.blue>20&&result.green>20,JSON.stringify(result));assert.equal(result.mode,'binary');assert.equal(result.count,12);
 await page.waitForFunction(()=>location.hash.includes('er=1')&&location.hash.includes('en=12'));
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>settled()&&cfg.rayOverlay&&cfg.rayCount===12&&base.juliaRays,null,{timeout:15000});
},URL+'#f=julia&jp=2&c=-1,0&x=0&y=0&w=4&m=binary&it=160'));
journey('Yoccoz puzzle layer at c = i shows the exact critical nest',()=>phone(async page=>{
 await page.waitForFunction(()=>settled()&&window.YoccozPuzzle?.supported(),null,{timeout:15000});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const panel=page.locator('#unified-panel');
 await panel.locator('#yoccoz-puzzle > summary').click();
 await panel.getByRole('checkbox',{name:'Show puzzle',exact:true}).check();
 await panel.getByRole('slider',{name:'Puzzle depth n'}).fill('4');
 await page.waitForFunction(()=>YoccozPuzzle.state().ready&&YoccozPuzzle.state().depth===4,null,{timeout:15000});
 const rows=await panel.locator('#yoccozNest tr').allInnerTexts();
 assert.equal(rows.length,6);
 assert.match(rows[2],/1\/14, 1\/7\s+touches/);
 assert.match(rows[5],/9\/112, 11\/112\s+annulus ✓/);
 assert.match(await panel.locator('#yoccozStatus').innerText(),/Depth 4 · 33 pieces/);
 // an exterior point leaves the nest exactly where its potential reaches G0/2^d
 const outside=await page.evaluate(()=>{YoccozPuzzle.set({depth:12});YoccozPuzzle.pickWorld(0.9,0.3);const s=YoccozPuzzle.state(),rows=YoccozPuzzle.nestRows(12);
  return {G:s.point.G,G0:s.G0,first:rows.findIndex(r=>r.outside),inside:rows.filter(r=>r.pieceId!==undefined).length};});
 assert.ok(outside.G>0&&outside.first>0,JSON.stringify(outside));
 assert.ok(outside.G>=outside.G0/2**outside.first&&outside.G<outside.G0/2**(outside.first-1),JSON.stringify(outside));
 // turning the layer off disarms point picking and stops ray tracing
 await page.evaluate(()=>YoccozPuzzle.arm());
 assert.equal(await page.evaluate(()=>YoccozPuzzle.state().armed),true);
 await panel.getByRole('checkbox',{name:'Show puzzle',exact:true}).uncheck();
 assert.deepEqual(await page.evaluate(()=>{const s=YoccozPuzzle.state();return [s.armed,s.rayQueue,s.enabled];}),[false,0,false]);
},URL+'#f=julia&jp=2&c=0,1&x=0&y=0&w=3.6'));

journey('renormalization circle steps z² + c through the album α on the engine return map',()=>phone(async page=>{
 await page.waitForFunction(()=>settled(),null,{timeout:15000});
 const circle=page.getByRole('button',{name:'Renormalization',exact:true});
 await circle.click();
 const panel=page.locator('#renormalization-panel');
 await page.waitForFunction(()=>window.RenormalizationPanel.state().source==='class:quadratic-doubling');
 const camera=await page.evaluate(()=>({...view}));
 const step=panel.locator('#renorm-step');
 await step.click();await step.click();
 const s=await page.evaluate(()=>({st:RenormalizationPanel.state(),rm:cfg.returnMap,cam:{...view}}));
 assert.equal(s.st.n,2);assert.equal(s.rm.period,4);
 assert.ok(Math.abs(s.rm.scale.re*2.5029079987208442**2-1)<1e-12&&s.rm.scale.im===0,JSON.stringify(s.rm.scale));
 assert.deepEqual(s.cam,camera,'the screen keeps its window in renormalized coordinates');
 assert.equal(await panel.locator('#renorm-mode-time').getAttribute('aria-pressed'),'true');
 assert.deepEqual((await panel.locator('#renorm-readout dd').allTextContents()).slice(0,5),['2','α² = 6.26455','4','4','2']);
 await page.waitForFunction(()=>settled()&&eng.name==='Normalized finite return map',null,{timeout:15000});
 await panel.locator('#renorm-undo').click();
 assert.equal(await page.evaluate(()=>cfg.returnMap.period),2);
 await panel.locator('#renorm-reset').click();
 assert.deepEqual(await page.evaluate(()=>[cfg.returnMap,RenormalizationPanel.state().n]),[null,0]);
 // the circle belongs to the dynamics: hidden in a parameter plane
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(cfg),fractal:'mandelbrot',mode:'escape'},{cx:-.75,cy:0,w:3,a:0});});
 await page.waitForFunction(()=>document.querySelector('#tools.unified-tools > button[aria-label="Renormalization"]').hidden);
},URL+'#f=julia&jp=2&c=-1.4011551890920506,0&x=0&y=0&w=3.6&m=escape&it=200'));

// The degree chooses the law, the mode chooses what is rescaled: one short check of both in the PR gate.
// Every degree, links, layers and resets: renormalization-modes.browser.test.cjs (nightly).
test('PR smoke: degree 4 renormalizes space and time and switches to space only in place',()=>phone(async page=>{
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.waitForFunction(()=>RenormalizationPanel.state().source==='class:quartic-doubling');
 const panel=page.locator('#renormalization-panel'),start=await page.evaluate(()=>({...view}));
 for(const N of [2,4,8]){
  await panel.locator('#renorm-step').click();
  assert.deepEqual(await page.evaluate(()=>[cfg.returnMap.degree,cfg.returnMap.period,eng.pw]),[4,N,4]);
 }
 assert.deepEqual(await page.evaluate(()=>({...view})),start);
 await panel.locator('#renorm-mode-space').click();
 const s=await page.evaluate(()=>({n:RenormalizationPanel.state().n,map:cfg.returnMap,w:view.w,time:labEscapeTimeScale}));
 assert.equal(s.n,3);assert.equal(s.map,null);assert.equal(s.time,1);
 assert.ok(Math.abs(s.w*1.6903137473175158**3-start.w)<1e-9);
 await panel.locator('#renorm-mode-time').click();
 const back=await page.evaluate(()=>({period:cfg.returnMap.period,cam:{...view}}));
 assert.equal(back.period,8);
 for(const k of ['cx','cy','w','a'])assert.ok(Math.abs(back.cam[k]-start[k])<1e-12,k);
},URL+'#f=julia&jp=4&c=-1.1683633962002842,0&x=0.05&y=0.02&w=2.4&m=escape&it=60'));

test('PR smoke: sine renormalizes its own return map about π/2 and restores it from the link',()=>phone(async page=>{
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.waitForFunction(()=>RenormalizationPanel.state().source==='class:quadratic-doubling');
 await page.locator('#renorm-step').click();await page.locator('#renorm-step').click();
 const read=()=>page.evaluate(()=>[RenormalizationPanel.state().n,cfg.renorm?.period,cfg.renorm?.q.re,eng.ret?.period,view.w]);
 assert.deepEqual(await read(),[2,4,Math.PI/2,4,5]);
 await page.waitForFunction(()=>/rk=4&/.test(location.hash)&&/rl=t~2~1~2~auto/.test(location.hash));
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().n===2);
 assert.deepEqual(await read(),[2,4,Math.PI/2,4,5]);
},URL+'#f=sine&kp=2.7192974720202567,0&x=1&y=0&w=5&m=waves&it=30'));

test('PR smoke: sine parameter plane → accumulation point → dynamical plane → renormalization',()=>phone(async page=>{
 await page.getByRole('button',{name:'Layers',exact:true}).click();assert.equal(await page.locator('#juliaAlbumMarkers').isChecked(),true);
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const [x,y]=await page.evaluate(()=>{const [x,y]=toScreen(2.7192974720202567,0);const r=ctx.canvas.getBoundingClientRect();return [r.left+x/DPR+4,r.top+y/DPR+3];});
 await page.touchscreen.tap(x,y);
 await page.waitForFunction(()=>pin?.re===2.7192974720202567&&pin.im===0);
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:'Open dynamical plane of the pin',exact:true}).click();
 await page.waitForFunction(()=>cfg.fractal==='sine'&&cfg.fk.sine.lambda.re===2.7192974720202567);
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.waitForFunction(()=>RenormalizationPanel.state().known==='sine-doubling'&&RenormalizationPanel.state().source==='class:quadratic-doubling');
 assert.deepEqual(await page.evaluate(()=>{const s=RenormalizationPanel.state();return [s.n,s.p,s.m,s.center.re,cfg.renorm??null];}),[0,1,2,Math.PI/2,null]);
 await page.locator('#renorm-step').click();
 assert.deepEqual(await page.evaluate(()=>[RenormalizationPanel.state().n,cfg.renorm.period,cfg.fk.sine.lambda.re]),[1,2,2.7192974720202567]);
},URL+'#f=sineparam&x=2.6&y=0&w=1.2&it=30'));

journey('Modular Worlds opens and edits a lattice inside the Lab',()=>phone(async page=>{
 await openFamilies(page);
 const rows=page.locator('#familyLanding [data-family]')
 assert.deepEqual(await rows.evaluateAll(es=>es.slice(0,3).map(e=>e.dataset.family)),['polynomial','universality','modular'])
 const modular=page.locator('#familyLanding [data-family=modular]')
 await modular.getByRole('button',{name:'Modular Worlds',exact:true}).click()
 const f=page.locator('#modular-viewer')
 await f.waitFor()
 assert.equal(await page.locator('#isolated-tutorial').isVisible(),false)
 const layers=page.locator('#tools [aria-label=Layers]')
 const nav=page.locator('#tools [aria-label=Navigation]')
 const panel=page.locator('#unified-panel')
 await layers.click()
 const color=panel.locator('#color')
 assert.equal(await color.inputValue(),'Grayscale')
 const field=f.locator('#field')
 const sample=()=>field.evaluate(async c=>{
  await new Promise(requestAnimationFrame)
  const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let gray=true,hash=0
  for(let i=0;i<pixels.length;i+=68){
   gray &&= pixels[i]===pixels[i+1]&&pixels[i]===pixels[i+2]
   hash=(hash*31+pixels[i])|0
  }
  return {gray,hash}
 })
 const initial=await sample()
 assert.ok(initial.gray)
 const hashes=new Set([initial.hash])
 for(const mode of ['Topographic','Relief','Real','Imaginary','Tiles','Phase','Phase + size','Magnitude']){
  await color.selectOption(mode)
  const {hash}=await sample()
  assert.ok(!hashes.has(hash),mode)
  hashes.add(hash)
 }
 const check=await field.evaluate(()=>{
  const {equivalents,snap,forms}=window.modularViewer.geometry
  const orbit=equivalents(0,1,-1.1,1.1,.4,1.1)
  const z=equivalents(.23,1.16,-2,2,.04,3)
  const j=forms(.23,1.16)[0]
  return {square:orbit.length,half:orbit.some(([a,b])=>a===.5&&b===.5),
   invariant:z.length>20&&z.every(([a,b])=>{
    const [l,t]=forms(a,b)[0]
    return Math.abs(l-j[0])<1e-8&&Math.abs(Math.sin((t-j[1])/2))<1e-8
   }),arc:Math.hypot(...snap(.25,.97).slice(0,2)),side:snap(.49,1.6)[0]}
 })
 assert.equal(check.square,5)
 assert.ok(check.half&&check.invariant)
 assert.ok(Math.abs(check.arc-1)<1e-12)
 assert.equal(check.side,.5)
 await panel.locator('#magnet').uncheck()
 assert.equal(await field.evaluate(()=>window.modularViewer.geometry.snap(.49,1.6)[0]),.49)
 await panel.locator('#magnet').check()
 await layers.click()
 const near=await field.evaluate(()=>({x:innerWidth/2+5,y:innerHeight/2+(window.modularViewer.geometry.camera.y-1)*innerWidth/window.modularViewer.geometry.camera.width}))
 await field.tap({position:near})
 assert.equal(await f.locator('#pointTitle').innerText(),'Square')
 await field.evaluate(()=>new Promise(requestAnimationFrame))
 assert.ok(await field.evaluate(()=>window.modularViewer.geometry.state.count>1))
 await layers.click()
 await panel.locator('#links').uncheck()
 await field.evaluate(()=>new Promise(requestAnimationFrame))
 assert.equal(await field.evaluate(()=>window.modularViewer.geometry.state.count),0)
 await panel.locator('#links').check()
 const coordinates=panel.locator('#coordinates')
 for(const mode of ['inverse','disk','q','half']){
  await coordinates.selectOption(mode)
  const result=await field.evaluate(async()=>{
   await new Promise(requestAnimationFrame)
   const {snap,project,unproject,state:{x,y,chart,count}}=window.modularViewer.geometry
   const [a,b]=unproject(...project(.21,1.22))
   const boundary=snap(...project(.5,1.65))
   return {a,b,x,y,chart,side:boundary[0],count}
  })
  assert.equal(result.chart,mode)
  assert.ok(Math.abs(result.a-.21)<1e-10&&Math.abs(result.b-1.22)<1e-10)
  assert.deepEqual([result.x,result.y],[0,1])
  assert.equal(result.side,.5)
  assert.ok(result.count>0)
  assert.equal(await color.inputValue(),'Magnitude')
 }
 await panel.locator('#lens').selectOption('Shape')
 await nav.click()
 await panel.locator('#targets').selectOption('1')
 assert.match(await f.locator('#values').innerText(),/Shape 1.0000/)
 await layers.click()
 await color.selectOption('Relief')
 const selection=await f.locator('#values').innerText()
 await color.selectOption('Grayscale')
 assert.equal(await f.locator('#values').innerText(),selection)
 await layers.click()
 await f.locator('#dismiss').click()
 await layers.click()
 await panel.locator('#lens').selectOption('E₆')
 await layers.click()
 await f.locator('#field').tap({position:{x:195,y:350}})
 await f.locator('#enter').waitFor()
 await nav.click()
 await panel.locator('#targets').selectOption('1')
 assert.match(await f.locator('#values').innerText(),/j 1728[\s\S]*E₆ 0/)
 await f.locator('#enter').click()
 assert.equal(await f.locator('#result').innerText(),'1')
 await nav.click()
 await panel.locator('#real').fill('0.3')
 await panel.locator('#imag').fill('1.2')
 await panel.locator('#deform button').click()
 assert.equal(await f.locator('#result').innerText(),Math.hypot(.3,1.2).toPrecision(6))
 await layers.click()
 await panel.getByText('Draw echoes',{exact:true}).click()
 await panel.locator('#bloom').click()
 await layers.click()
 assert.ok(await f.locator('#cloth path').count()>0)
 await page.locator('#birth-end-expedition').click()
 assert.match(await f.locator('#values').innerText(),/0.3 \+ 1.2i/)
 await layers.click()
 assert.equal(await panel.locator('#lens').inputValue(),'E₆')
 await nav.click()
 await panel.locator('#targets').selectOption('3')
 assert.match(await f.locator('#values').innerText(),/E₄ 0/)
 await nav.click()
 await panel.locator('#navigation-goto summary').click()
 await panel.getByLabel('Go to coordinate').fill('-1.5, 1.6583123951777')
 await panel.getByRole('button',{name:'Go to',exact:true}).click()
 assert.match(await f.locator('#central').innerText(),/-0.5 .*1.658312/)
 await f.locator('#central').click()
 assert.deepEqual(await page.evaluate(()=>[modularViewer.geometry.camera.x,modularViewer.geometry.state.x]),[-.5,-1.5])
 await page.locator('#modular-pin').click()
 await layers.click()
 await panel.locator('#personalModularPins summary').click()
 await panel.getByText('Unpin',{exact:true}).click()
 await nav.click()
 await panel.getByText('Minimap · off').click()
 await page.locator('#lab-minimap canvas').click()
 await page.locator('#birth-end-expedition').click()
 await openFamilies(page)
 await modular.getByRole('button',{name:'Lattice',exact:true}).click()
 await f.locator('#inside').waitFor()
 assert.equal(await f.locator('#result').innerText(),'1')
 await page.locator('#birth-end-expedition').click()
 await f.locator('#field').waitFor()
}))

});
test('Moonshine laboratory resumes independently on mobile',()=>phone(async page=>{
 const before=await page.evaluate(()=>JSON.stringify(FractalLab.cfg))
 await page.locator('#landing-tutorials > summary').click()
 const open=()=>page.locator('#lattice-moonshine-entry').click()
 await open()
 const lab=page.frameLocator('#isolated-tutorial iframe')
 await lab.locator('#forward').click()
 await lab.getByRole('button',{name:'√2',exact:true}).click()
 assert.match(await lab.locator('#lesson').innerText(),/Exact hit/)
 await lab.locator('#chapter').selectOption('5')
 await lab.locator('#reveal').click()
 assert.equal(await lab.locator('#number strong').innerText(),'2')
 await page.locator('#isolated-tutorial button').click()
 await open()
 await lab.locator('#number strong').waitFor()
 assert.equal(await lab.locator('#precision').inputValue(),'13')
 await page.locator('#isolated-tutorial button').click()
 assert.equal(await page.evaluate(()=>JSON.stringify(FractalLab.cfg)),before)
}))
test('Moonshine direct launch supports forward and reverse',()=>phone(async page=>{
 const lab=page.frameLocator('#isolated-tutorial iframe')
 assert.equal(await lab.locator('#chapter').inputValue(),'0')
 await lab.locator('#forward').click()
 await lab.locator('#back').click()
 assert.equal(await lab.locator('#chapter').inputValue(),'0')
},URL+'?lab=moonshine'))
test('Moonshine chapters connect geometry, arithmetic and the correction',()=>phone(async page=>{
 const lab=page.frameLocator('#isolated-tutorial iframe')
 const chapter=lab.locator('#chapter')
 for(let i=0;i<8;i++){
  await chapter.selectOption(String(i))
  assert.ok(await lab.locator('body').evaluate(b=>b.scrollWidth<=innerWidth))
  if(i===2){
   assert.equal(await lab.locator('td strong').count(),2)
   await lab.locator('[data-value="19"]').click()
   assert.equal(await lab.locator('td strong').count(),0)
  }
  if(i===3){
   await lab.locator('[data-value="23"]').click()
   assert.equal(await lab.locator('[data-field="point"]').count(),3)
  }
  if(i===4){
   await lab.locator('#pick button').filter({hasText:/^31$/}).click()
   assert.match(await lab.locator('#why').innerText(),/irrational/)
   await lab.locator('#pick button').filter({hasText:/^163$/}).click()
  }
  if(i===6)assert.ok(+await lab.locator('#residual').innerText()<1e-26)
  if(i===7)assert.match(await lab.locator('#lesson').innerText(),/196884/)
 }
},URL+'?lab=moonshine'))

test.describe('Newton and Moonshine',{concurrency},()=>{
journey('Moonshine opens directly from Games & Labs on mobile',()=>phone(async page=>{
 const card=page.locator('a[href="explore/moonshine/"]');
 await card.click();
 await page.waitForURL('**/explore/moonshine/');
 assert.equal(await page.locator('h1').textContent(),'The modular sky');
 assert.deepEqual(await page.locator('nav button').allTextContents(),['Tapestry','Rivers','Fractals','Breath','Faces']);
 await page.getByRole('button',{name:'Breath',exact:true}).click();
 assert.equal(await page.locator('h1').textContent(),'The Monster breathes');
 await page.goBack();
 await card.waitFor();
},new globalThis.URL('/',URL).href));

journey('Moonshine Newton links a mobile lattice view to its target',()=>phone(async page=>{
 await openFamilies(page);
 const row=page.locator('#familyLanding [data-family=moonshine]');
 await row.locator('[data-space=moonshine]').click();
 await page.getByRole('button',{name:'Open default →'}).click();
 await page.waitForFunction(()=>cfg.fractal==='moonshine'&&settled(),null,{timeout:20000});
 assert.deepEqual(await page.evaluate(()=>[cfg.mode,base.K.includes(3)]),['fmoon',true]);
 await page.evaluate(()=>FamilyUI.openParameter());
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin.re,pin.im,pin.r.state]),['moonparam',744,0,3]);
 await page.evaluate(()=>PinOrbit.setEnabled(true));
 await page.waitForFunction(()=>location.hash.includes('pc=744,0')&&location.hash.includes('po=1'));
 await page.reload({waitUntil:'load'});
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,pin?.re,PinOrbit.enabled]),['moonparam',744,true]);
 await page.evaluate(()=>FamilyUI.openDynamical(pin));
 assert.equal(await page.evaluate(()=>cfg.fractal),'moonshine');
 assert.equal(await page.evaluate(()=>FamilyUI.descriptor('moonshine','dynamical').fields.find(f=>f.label==='Target C').parse('1728').re),1728);
}));

journey('Newton renormalization preset, returns and undo',()=>phone(async page=>{
 await page.waitForFunction(()=>settled());
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 // the default λ makes 0 a pole of N: no free critical point, and the preset is an explicit choice
 assert.equal(await page.locator('#renorm-step').isDisabled(),true);
 await page.locator('#renorm-known > summary').click();await page.locator('#newton-feigenbaum').click();
 const read=()=>page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.fk.newton.lambda.im,view.w,RenormalizationPanel.state().n]);
 assert.deepEqual(await read(),['newton','fspeed',.3247463553697757,.36,0]);
 // base return N², then the actual return map N⁴ in its own plane
 assert.deepEqual(await page.evaluate(()=>[RenormalizationPanel.state().p,cfg.renorm.period]),[2,2]);
 await page.getByLabel('Renormalization scale source').selectOption('measured');
 await page.locator('#renorm-step').click();
 assert.match(await page.locator('[data-readout=measured]').innerText(),/^-2\.386425/);
 assert.deepEqual(await page.evaluate(()=>[cfg.renorm.period,eng.ret.period,view.w]),[4,4,.36]);
 // Space only magnifies Newton's own picture by the same measured scale
 await page.locator('#renorm-mode-space').click();
 assert.ok(Math.abs((await read())[3]-.36/2.386425133)<1e-8);
 assert.equal(await page.evaluate(()=>cfg.renorm),null);
 await page.locator('#renorm-diagnostics > summary').click();
 await page.getByLabel(/Alpha Grid · critical/).check();
 await page.locator('#renorm-undo').click();
 assert.ok(Math.abs((await read())[3]-.36)<1e-10);
 assert.match(await page.locator('#renorm-probe').innerText(),/1\.8669e-1/);
},URL+'#f=newton&m=fspeed&x=0&y=0&w=4'));

journey('Newton magnetic cascade, saved pin and dynamical accumulation shortcut',()=>phone(async page=>{
 const nav=page.getByRole('button',{name:'Navigation',exact:true});
 const jump=page.locator('#open-accumulation');
 const y=.3247463553697757;
 await page.waitForFunction(()=>settled());
 const tap=async(re,im)=>page.evaluate(([re,im])=>{
   pin=null;const [x,y]=toScreen(re,im);placePin(x+5*DPR,y);
   return [pin.re,pin.im];
 },[re,im]);
 assert.deepEqual(await tap(0,y),[0,y]);
 await nav.click();await jump.click();
 assert.deepEqual(await page.evaluate(()=>[view.cy,pin.im]),[y,y]);
 assert.deepEqual(await tap(0,.33332128724197526),[0,.33332128724197526]);
 const save=page.locator('#mandelbrot-pin-toggle');
 await save.click();
 await page.waitForFunction(()=>readHash(location.hash)?.selected?.im===.33332128724197526);
 await page.reload();await page.waitForFunction(()=>settled());
 assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved(pin)),true);
 await nav.click();await jump.click();
 await page.evaluate(()=>FamilyUI.openDynamical(pin));
 await page.waitForFunction(()=>cfg.fractal==='newton'&&settled());
 assert.deepEqual(await page.evaluate(()=>[cfg.fk.newton.lambda.im,JuliaAlbumMarkers.isSaved({re:0,im:.33332128724197526})]),[y,false]);
 assert.deepEqual(await tap(1,0),[1,0]);
 await nav.click();await jump.click();
 assert.deepEqual(await page.evaluate(()=>[view.cx,view.cy,pin.re,pin.im]),[0,0,0,0]);
 assert.deepEqual(await tap(0,0),[0,0]);
 assert.ok(Math.abs((await tap(.07461840939447938,0))[0]-.07461840939447938)<1e-12);
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.equal(await page.locator('#juliaAlbumMarkers').isChecked(),true);
 await page.locator('#juliaAlbumMarkers').uncheck();
 // Family landmarks are independently visible and now magnetic too.
 assert.deepEqual(await tap(0,0),[0,0]);
 for(const kind of ['critical-points','distinguished-start']){
  const input=page.locator('#landmark-controls [data-marker="'+kind+'"]');
  if(await input.count())await input.uncheck();
 }
 assert.notEqual((await tap(0,0))[0],0);
},URL+'#f=newtonparam&x=0&y=0&w=4'));

journey('Moonshine cascade magnets open translated returns on mobile',()=>phone(async page=>{
 const nav=page.getByRole('button',{name:'Navigation',exact:true});
 const circle=page.getByRole('button',{name:'Renormalization',exact:true});
 await page.waitForFunction(()=>settled(),null,{timeout:20000});
 await nav.click();await page.locator('#moon-accumulation-lower').click();
 assert.deepEqual(await page.evaluate(()=>{
  const x=pin.re;pin=null;placePin(...toScreen(x,0));return [pin.re,cfg.fk.moonshine.seed];
 }),[3715.96987763026,'lower']);
 await page.evaluate(()=>FamilyUI.openDynamical(pin));
 await page.waitForFunction(()=>cfg.fractal==='moonshine'&&settled(),null,{timeout:20000});
 await circle.click();
 const time=()=>page.locator('[data-readout=time]').innerText();
 // the lower free critical point follows the lower cascade; its base return P4 is offered with the known accumulation point
 assert.equal(await page.evaluate(()=>RenormalizationPanel.state().center.im),.40404584854966634);
 await page.locator('#renorm-known > summary').click();await page.locator('#moon-feigenbaum-lower').click();
 assert.equal(await time(),'4');
 await page.locator('#renorm-mode-space').click();
 await page.getByLabel('Renormalization scale source').selectOption('measured');
 await page.locator('#renorm-step').click();assert.equal(await time(),'8');
 const cam=await page.evaluate(()=>({...view}));
 assert.ok(cam.w<.012&&Math.abs(cam.cy-.40404584854966634)<1e-13);
 await page.locator('#renorm-undo').click();
 assert.ok(Math.abs(await page.evaluate(()=>view.w)-.012)<1e-12);
 await page.locator('#moon-feigenbaum-upper').click();await page.locator('#renorm-mode-space').click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fk.moonshine.c.re,view.cy,view.cx]),[3062.712955212,.597031126966957,.5]);
 // Space + Time iterates the return itself, centred on the critical point
 await page.locator('#renorm-mode-time').click();await page.locator('#renorm-step').click();assert.equal(await time(),'4');
 assert.deepEqual(await page.evaluate(()=>[cfg.renorm.period,cfg.renorm.q.im,view.cx,view.cy]),[4,.597031126966957,0,0]);
 await page.locator('#renorm-diagnostics > summary').click();
 assert.match(await page.locator('#renorm-probe').innerText(),/81 samples/);
},URL+'#f=moonparam&x=3200&y=0&w=1800'));

});

test('PR smoke: Path Finder discovers a cascade from a selected bulb',()=>phone(async page=>{
 await page.getByRole('button',{name:'Path Finder'}).click();
 const panel=page.locator('#unified-panel');
 await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 await page.evaluate(()=>setMandelbrotPin({re:-.1,im:.72}));
 await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await panel.locator('[data-multiplier]').fill('4');
 await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'3 → 12 → 48'}).waitFor();
 await panel.locator('[data-next]').click();
 assert.equal(await panel.locator('[data-landmark] option:checked').innerText(),'3 → 12 attachment · 1/4');
 await panel.locator('[data-jump]').click();
 assert.match(await panel.locator('[data-copy]').innerText(),/^-0\.02564663/);
 await panel.locator('[data-play]').click();
 await page.waitForFunction(()=>cfg.fractal==='julia'&&cfg.juliaPower===2);
 await panel.locator('[data-play]').click();
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=escape'));

test('PR smoke: library cascade path and Julia preview',()=>phone(async page=>{
 await page.getByRole('button',{name:'Path Finder'}).click();
 const panel=page.locator('#unified-panel');
 await panel.locator('[data-saved] > summary').click();
 await panel.locator('[data-route]').selectOption('quadratic-tripling-upper');
 await panel.locator('[data-build]').click();
 await panel.locator('[data-next]').click();
 assert.match(await panel.locator('[data-copy]').innerText(),/0.649519/);
 await panel.locator('[data-jump]').click();
 const limit=await panel.locator('[data-copy]').innerText();
 assert.match(limit,/0.78366065/);
 assert.ok(await page.locator('#julia-lens').isVisible());
 assert.equal(await panel.locator('[data-next]').isDisabled(),true);
 await panel.locator('[data-fine]').press('ArrowRight');
 assert.equal(await panel.locator('[data-copy]').innerText(),limit);
 await panel.locator('[data-prev]').click();
 assert.equal(await panel.locator('[data-next]').isEnabled(),true);
 await panel.locator('[data-next]').click();
 assert.equal(await panel.locator('[data-copy]').innerText(),limit);
 assert.equal(await panel.locator('[data-next]').isDisabled(),true);
 await panel.locator('[data-alpha]').check();
 await panel.locator('[data-follow]').check();
 await panel.locator("[data-play]").click();
 await page.waitForFunction(()=>cfg.fractal==="julia"&&cfg.seed.im!==0);
 await panel.locator("[data-play]").click();
 await panel.locator("[data-plane]").click();
 assert.equal(await page.evaluate(()=>cfg.fractal),"mandelbrot");
 await panel.getByRole('button',{name:'Close panel'}).click();
 assert.ok(await page.locator('#julia-lens').isHidden());
},URL+'#f=mandelbrot&x=-0.65&y=0&w=3.8&m=escape'));

test('PR smoke: g* and H open from the Atlas in the native viewer',()=>phone(async page=>{
 const open=async(id,index)=>{await page.goto('about:blank');await page.goto(URL+'../mathematical-atlas/#id='+id);await page.locator(index?'[data-open=model]':'[data-open=dyn]').click();await page.waitForFunction(()=>typeof cfg!=='undefined'&&typeof classify==='function'&&typeof eng!=='undefined'&&/universality|fp$/.test(cfg.fractal));};
 await open('ufp:feigenbaumfp',0);
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.feigenbaumfp.mode]),['feigenbaumfp','native']);
 await open('poly:h',1);
 const check=async()=>page.evaluate(()=>{
   const F=FamilyKernels,P=F.workerParams(cfg.fractal,cfg.fk,{maxIt:64});
   return [cfg.fractal,cfg.mode,...[0,1,-1,.5].map(x=>F.kernel.familyEval(P,x,0).f[0])];
 });
 const result=await check();
 assert.deepEqual(result.slice(0,3),['universality','hbasin',0]);
 assert.ok(Math.abs(result[3]-1)<1e-12 && result[4]===result[3]);
 assert.ok(result[5]>.30 && result[5]<.31);
 assert.match(await page.evaluate(()=>classify(1.1,0,eng).text),/1.245809776.*period 1.*30 steps/);
 assert.match(await page.evaluate(()=>classify(1,0,eng).text),/Undecided after 64/);
 await page.getByRole("button",{name:"Layers",exact:true}).click();
 await page.locator("#instrument-category").selectOption("fate");
 await page.locator("#instrument-observable").selectOption("htime");
 assert.equal(await page.evaluate(()=>cfg.mode),"htime");
 await page.goto('about:blank'); // Force a new document so startup reads the link.
 await page.goto(URL+'#f=universality&ku=unstable-h&m=ugeometry&x=0&y=0&w=3.2');
 assert.deepEqual(await check(),['universality','ugeometry',...result.slice(2)]);
}));

test('PR smoke: independent Periodic Cycles overlay and primitive-period filters',()=>phone(async page=>{
 const layers=page.getByRole('button',{name:'Layers',exact:true});
 await layers.click();
 const toggle=page.locator('#periodic-cycles-toggle');assert.equal(await toggle.isChecked(),false);
 const before=await page.evaluate(()=>[cfg.mode,view.cx,view.cy,view.w]);
 await toggle.check();
 await page.waitForFunction(()=>PeriodicCyclesOverlay.result(cfg).status==='ready');
 assert.ok(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).some(q=>q.period===2&&q.kind==='attracting')));
 assert.deepEqual(await page.evaluate(()=>[cfg.mode,view.cx,view.cy,view.w]),before);
 await page.locator('#juliaAlbumMarkers').uncheck();
 assert.equal(await toggle.isChecked(),true);
 await page.getByText('Cycle filters & multipliers',{exact:true}).click();
 await page.locator('#periodic-cycles-period').selectOption('1');
 await page.waitForFunction(()=>PeriodicCyclesOverlay.result(cfg).status==='ready');
 assert.deepEqual(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).map(q=>[q.period,q.kind])),[[1,'repelling'],[1,'repelling']]);
 await page.locator('#periodic-cycles-repelling').uncheck();
 assert.equal(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).length),0);
 await toggle.uncheck();assert.equal(await page.evaluate(()=>PeriodicCyclesOverlay.enabled()),false);
},URL+'#f=julia&jp=2&c=-1,0&x=0&y=0&w=3.4&m=escape'));


test('PR smoke: Adding machine on the Feigenbaum Julia plane',()=>phone(async page=>{
 const before=await page.evaluate(()=>({camera:{...view},mode:cfg.mode}));
 const layers=page.getByRole('button',{name:'Layers',exact:true});
 await layers.click();
 const toggle=page.locator('#adding-clock-toggle');
 assert.equal(await toggle.isChecked(),false);
 await toggle.check();
 const dock=page.locator('#adding-clock-dock');
 await dock.waitFor({state:'visible'});
 const {stableCanvasPoint}=require('./browser-catalog-helper.cjs');
 await stableCanvasPoint(page);
 assert.deepEqual(await page.evaluate(()=>({camera:{...view},mode:cfg.mode})),before);
 assert.equal(await page.locator('#adding-clock-address').innerText(),'000');
 await page.locator('#adding-clock-step').click();
 assert.equal(await page.locator('#adding-clock-address').innerText(),'001');
 assert.equal(await page.evaluate(()=>AddingClockOverlay.state().position),await page.evaluate(()=>cfg.seed.re));
 // A whole period advances the spatial iterate but not the clock address.
 await page.locator('#adding-clock-jump').click();
 assert.equal(await page.locator('#adding-clock-time').innerText(),'9');
 assert.equal(await page.locator('#adding-clock-address').innerText(),'001');
 assert.notEqual(await page.evaluate(()=>AddingClockOverlay.state().position),await page.evaluate(()=>cfg.seed.re));
 await page.locator('#adding-clock-depth').selectOption({label:'16'});
 assert.equal(await page.evaluate(()=>AddingClockOverlay.state().depth),4);
 assert.equal(await page.locator('#adding-clock-address').innerText(),'1001');
 assert.deepEqual(await page.evaluate(()=>({camera:{...view},mode:cfg.mode})),before);
 // Existing camera transformations move the sampled points, not clock time.
 await page.evaluate(()=>FractalLab.apply(FractalLab.clone(cfg),{...view,w:view.w/2}));
 assert.equal(await page.locator('#adding-clock-time').innerText(),'9');
 await page.locator('#adding-clock-play').click();
 await page.waitForFunction(()=>AddingClockOverlay.state().time>9);
 await page.locator('#adding-clock-reset').click();
 assert.equal(await page.locator('#adding-clock-time').innerText(),'0');
 // The current orbit point has a real canvas marker at the projected z=0.
 const orange=await page.evaluate(()=>{draw();const [x,y]=toScreen(0,0);return Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data).slice(0,3);});
 assert.deepEqual(orange,[255,189,89]);
 await page.locator('#adding-clock-close').click();
 await dock.waitFor({state:'hidden'});
 await stableCanvasPoint(page);
 assert.equal(await page.evaluate(()=>AddingClockOverlay.enabled()),false);
 await layers.click();assert.equal(await toggle.isChecked(),false);await toggle.check();
 await page.evaluate(()=>FractalLab.apply({...FractalLab.clone(cfg),seed:{re:-1,im:0}},{...view}));
 await dock.waitFor({state:'hidden'});
 await layers.click();assert.equal(await toggle.count(),0);
},URL+'#f=julia&jp=2&c=-1.4011551890920506,0&x=0&y=0&w=3.4&m=escape&it=80'));

test('PR smoke: exponential landmarks are independent of instrument configuration',()=>phone(async page=>{
 const before=await page.evaluate(()=>({camera:{...view},system:expoSystem(cfg)}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const active=await page.evaluate(()=>[...FamilyUI.selected()]);
 assert.ok(active.includes('asymptotic-values')&&active.includes('distinguished-start'));
 await page.locator('[data-marker="asymptotic-values"]').uncheck();
 await page.locator('#instrument-category').selectOption('none');
 assert.equal(await page.evaluate(()=>cfg.mode),'none');
 assert.deepEqual(await page.evaluate(()=>({camera:{...view},system:expoSystem(cfg)})),before);
 assert.equal(await page.locator('[data-marker="asymptotic-values"]').isChecked(),false);
 assert.equal(await page.locator('[data-marker="distinguished-start"]').isChecked(),true);
 await page.waitForFunction(()=>location.hash.includes('lm='));
},URL+'#f=exponential&ef=centered&el=0,1&m=xbasin&x=0&y=0&w=5&it=40'));
