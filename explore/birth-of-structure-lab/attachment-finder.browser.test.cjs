'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const URL='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
let browser;
test.before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});});
test.after(async()=>{await browser?.close();});
async function phone(hash,fn){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 try{
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(URL+hash,{waitUntil:'load'});await fn(page,page.locator('#unified-panel'));assert.deepEqual(errors,[]);
 }finally{await context.close();}
}
const M='#f=mandelbrot&x=-0.65&y=0&w=3.8&m=escape',N=d=>'#f=multibrot&n='+d+'&x=0&y=0&w=3.2&m=escape';
const openPath=page=>page.getByRole('button',{name:'Path Finder',exact:true}).click();
async function openFinder(page){await page.getByRole('button',{name:'Tools',exact:true}).click();await page.getByRole('button',{name:'Attachment Finder',exact:true}).click();}
const select=(page,re,im)=>page.evaluate(([re,im])=>setMandelbrotPin({re,im}),[re,im]);

test('Finder lists, draws and navigates to verified attachments',()=>phone(M,async(page,panel)=>{
 await openFinder(page);
 await panel.locator('[data-multiplier]').fill('5');await panel.locator('[data-find]').click();
 await panel.locator('[data-status]').filter({hasText:'4 of 4 verified'}).waitFor();
 assert.deepEqual(await panel.locator('[data-results] > details').evaluateAll(es=>es.map(e=>e.dataset.attachment)),['1/5','2/5','3/5','4/5']);
 assert.ok((await panel.boundingBox()).height<=.45*844,'the map stays visible');
 // drawn rays are the computed continuation, not chords
 assert.ok(await page.evaluate(()=>AttachmentViewer.state().results.every(r=>r.ray.length>6)));
 // attachment and center are magnetic
 const snapped=await page.evaluate(()=>{const r=AttachmentViewer.state().results[0],p=JuliaAlbumMarkers.snapWorld(r.childCenter.re+1e-4,r.childCenter.im,cfg,1000);return Math.hypot(p.re-r.childCenter.re,p.im-r.childCenter.im);});
 assert.ok(snapped<1e-9);
 const first=panel.locator('[data-attachment="1/5"]');await first.locator(':scope > summary').click();
 assert.match(await first.innerText(),/1\/31 and 2\/31/);
 await first.getByRole('button',{name:'Draw rays'}).click();
 assert.deepEqual(await page.evaluate(()=>ParameterRays.results().map(r=>r.label)),['1/31','2/31']);
 // Parabolic landing is slow: at potential 1e−18 even the known ray 1/3 is still 0.12 away from −3/4. These are within 0.04.
 assert.ok(await page.evaluate(()=>{const a=AttachmentViewer.state().results[0].attachment;return ParameterRays.results().every(r=>Math.hypot(r.end.re-a.re,r.end.im-a.im)<.04);}));
 // where the Lab's own tracer resolves a landing, it is this attachment: period 3 × 5, angle 4682/32767
 assert.ok(await page.evaluate(()=>{const f=AttachmentFinder.findNextAttachment(AttachmentFinder.resolveParentComponent({degree:2,parameter:{re:-.1,im:.72}}),5,null,{address:true}),r=ParameterRays.send(f.external.angles[0]);return r.label==='4682/32767'&&Math.hypot(r.landing.re-f.attachment.re,r.landing.im-f.attachment.im)<1e-9;}));
 await first.locator('[data-go]').click();
 const at=await page.evaluate(()=>({pin,w:view.w}));assert.ok(Math.hypot(at.pin.re-.3795135880,at.pin.im-.3349323056)<1e-8);assert.ok(at.w<.4);
 await first.locator('[data-julia]').click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.juliaPower,cfg.seed.re]),['julia',2,at.pin.re]);
}));
test('Finder closes cleanly and leaves no markers',()=>phone(N(4),async(page,panel)=>{
 await openFinder(page);await panel.locator('[data-multiplier]').fill('5');await panel.locator('[data-find]').click();
 await panel.locator('[data-status]').filter({hasText:'12 of 12 verified'}).waitFor();
 const count=()=>page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).length),before=await count();
 await panel.getByRole('button',{name:'Close panel'}).click();assert.ok(await count()<before);assert.equal(await page.evaluate(()=>AttachmentViewer.state()),null);
}));
test('Paths: degree comes from the viewer; a non-real and a degree-7 start work',async()=>{
 await phone(N(3),async(page,panel)=>{
  await openPath(page);await select(page,.05,.98);
  await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
  assert.equal(await panel.locator('select:visible').count(),0,'no degree selector');
  await panel.locator('[data-multiplier]').fill('5');await panel.locator('[data-find]').click();
  await panel.locator('[data-summary]').filter({hasText:'2 → 10 → 50'}).waitFor();
 });
 await phone(N(7),async(page,panel)=>{
  await openPath(page);await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
  await panel.locator('[data-multiplier]').fill('2');await panel.locator('[data-find]').click();
  await panel.locator('[data-summary]').filter({hasText:'1 → 2 → 4'}).waitFor();
 });
});
test('The saved route is used when the start matches it',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-1,0);
 await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await panel.locator('[data-saved] option').first().waitFor({state:'attached'});
 await panel.locator('[data-find]').click();
 assert.match(await panel.locator('[data-summary]').innerText(),/^Saved cascade/);
 await panel.locator('[data-jump]').click();assert.match(await panel.locator('[data-copy]').innerText(),/^-1\.40115518/);
}));
test('A path without an estimate never shows one, and playback ends at its last center',()=>phone(M,async(page,panel)=>{
 await openPath(page);await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 await panel.locator('[data-multiplier]').fill('60');await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'No accumulation estimate'}).waitFor();
 assert.equal(await panel.locator('[data-jump]').isDisabled(),true);
 assert.deepEqual(await panel.locator('[data-landmark] option').allInnerTexts(),['Period 1 center','1 → 60 attachment · 1/60','Period 60 center','60 → 3600 attachment · 1/60','Period 3600 center','Between landmarks']);
 await panel.locator('[data-landmark]').selectOption('3');await panel.locator('[data-play]').click();
 await page.waitForFunction(()=>document.querySelector('[data-play]').textContent==='Play'&&document.querySelector('[data-global]').value==='4');
 // reverse, then back to the map
 await panel.locator('[data-reverse]').click();await panel.locator('[data-play]').click();
 await page.waitForFunction(()=>+document.querySelector('[data-global]').value<3.7);
 await panel.locator('[data-play]').click();await panel.locator('[data-plane]').click();assert.equal(await page.evaluate(()=>cfg.fractal),'mandelbrot');
}));
/* Hold worker replies back so that their order is under the test's control. The page keeps the real client underneath. */
const holdReplies=page=>page.evaluate(()=>{
 window.held=[];const run=AttachmentClient.run;window.realRun=run;
 AttachmentClient.run=(op,input,rest)=>new Promise(resolve=>{held.push({op,input,rest,resolve,release:async()=>resolve(await run(op,input,rest))});});
});
const info=panel=>panel.locator('[data-start-info]').innerText();
test('Rapid selection changes: only the current selection can start a search',()=>phone(M,async(page,panel)=>{
 await openPath(page);await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 const find=panel.locator('[data-find]');assert.equal(await find.isEnabled(),true);
 // same task: the pin moves and Find path is pressed before any synchronization
 await holdReplies(page);
 const first=await page.evaluate(()=>{setMandelbrotPin({re:-.1,im:.72});const b=document.querySelector('[data-find]');b.click();return {ops:held.map(h=>h.op),disabled:b.disabled,status:document.querySelector('[data-status]').textContent};});
 assert.deepEqual(first,{ops:['component'],disabled:true,status:'The selection changed. Reading it first.'});
 // a second selection while the first is still being read
 await select(page,-1,.05);await page.waitForFunction(()=>held.length===2);
 assert.equal(await find.isDisabled(),true);
 // replies arrive in the wrong order: the newer one counts, the older one is ignored
 await page.evaluate(()=>held[1].release());await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await page.evaluate(()=>held[0].release());await page.waitForTimeout(250);
 assert.match(await info(panel),/period 2 /);assert.equal(await find.isEnabled(),true);
 await panel.locator('[data-multiplier]').fill('5');await find.click();await page.waitForFunction(()=>held.length===3);
 assert.deepEqual(await page.evaluate(()=>[held[2].op,held[2].input.period,Math.round(held[2].input.center.re)]),['cascade',2,-1]);
}));
test('A delayed reply for a selection that has moved is not accepted, and a point outside keeps Find path off',()=>phone(M,async(page,panel)=>{
 await holdReplies(page);await openPath(page);await page.waitForFunction(()=>held.length===1);
 assert.equal(await panel.locator('[data-find]').isDisabled(),true);
 // the reply lands in the same task as the new selection, before the panel has noticed it
 await page.evaluate(async()=>{const k=await realRun('component',held[0].input);setMandelbrotPin({re:1,im:1});held[0].resolve(k);await 0;await 0;window.after=[document.querySelector('[data-find]').disabled,document.querySelector('[data-start-info]').textContent];});
 const after=await page.evaluate(()=>after);assert.equal(after[0],true);assert.doesNotMatch(after[1],/period 1 /);
 await page.waitForFunction(()=>held.length===2);await page.evaluate(()=>held[1].release());
 await panel.locator('[data-start-info]').filter({hasText:'outside the set'}).waitFor();assert.equal(await panel.locator('[data-find]').isDisabled(),true);
}));
test('A running search keeps its start when the selection moves; cancelling returns to the new selection',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-.1,.72);await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await holdReplies(page);await panel.locator('[data-multiplier]').fill('5');await panel.locator('[data-find]').click();
 await select(page,-1,.05);await page.waitForTimeout(300);
 assert.deepEqual(await page.evaluate(()=>held.map(h=>h.op)),['cascade'],'the search is not replaced');assert.match(await info(panel),/period 3 /);
 await page.evaluate(()=>held[0].release());await panel.locator('[data-summary]').filter({hasText:'3 → 15 → 75'}).waitFor();
 // again, and cancel: the form reads the selection made meanwhile
 await panel.locator('[data-back]').click();await page.waitForFunction(()=>held.length===2);await page.evaluate(()=>held[1].release());
 await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await panel.locator('[data-multiplier]').fill('5');await panel.locator('[data-find]').click();await select(page,-.1,.72);
 await page.evaluate(()=>held[2].resolve({status:'cancelled'}));
 await page.waitForFunction(()=>held.length===4&&held[3].op==='component');assert.equal(await panel.locator('[data-find]').isDisabled(),true);
 await page.evaluate(()=>held[3].release());await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 assert.equal(await panel.locator('[data-find]').isEnabled(),true);assert.equal(await panel.locator('[data-status]').innerText(),'Cancelled.');
}));
test('A family change discards replies in both panels',async()=>{
 const change=page=>page.evaluate(()=>applyConfig({...clone(cfg),fractal:'multibrot',power:3},{cx:0,cy:0,w:3.2,a:0}));
 await phone(M,async(page,panel)=>{
  await openPath(page);await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
  await holdReplies(page);await panel.locator('[data-multiplier]').fill('7');await panel.locator('[data-find]').click();
  await page.waitForFunction(()=>held.length===1);   // ×7 has no saved route, so this is a real search
  // the quadratic result arrives in the same task as the change to z³ + c
  await page.evaluate(async()=>{const r=await realRun('cascade',held[0].input);applyConfig({...clone(cfg),fractal:'multibrot',power:3},{cx:0,cy:0,w:3.2,a:0});held[0].resolve(r);});
  await panel.waitFor({state:'hidden'});
  await page.evaluate(()=>{AttachmentClient.run=realRun;});await openPath(page);
  await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();assert.equal(await panel.locator('[data-summary]').count(),0);
 });
 await phone(M,async(page,panel)=>{
  await openFinder(page);await holdReplies(page);await panel.locator('[data-find]').click();await page.waitForFunction(()=>held.length===1);
  await change(page);await page.evaluate(()=>held[0].release());await panel.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>AttachmentViewer.state()),null);
 });
});
test('Attachment Finder: a running search keeps its start and says which selection its results belong to',()=>phone(M,async(page,panel)=>{
 await openFinder(page);await select(page,-.1,.72);await holdReplies(page);
 await panel.locator('[data-multiplier]').fill('2');await panel.locator('[data-find]').click();await select(page,-1,.05);
 await panel.locator('[data-start-info]').filter({hasText:'Searching from c = -0.10000000 + 0.72000000i. Selected c = -1.0000000'}).waitFor();
 await page.evaluate(()=>held[0].release());await panel.locator('[data-status]').filter({hasText:'Period 3 × 2'}).waitFor();
 assert.match(await info(panel),/^Results are for c = -0\.10000000 \+ 0\.72000000i\./);
 // the next search reads the selection at the moment it starts
 await panel.locator('[data-find]').click();assert.equal(await page.evaluate(()=>held[1].input.parameter.re),-1);
 await page.evaluate(()=>held[1].resolve({status:'cancelled'}));await panel.locator('[data-status]').filter({hasText:'Cancelled.'}).waitFor();
 assert.match(await info(panel),/^Selected c = -1/);assert.equal(await panel.locator('[data-multiplier]').isEnabled(),true);
}));
test('α zoom follows the evidence for α, not for δ',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-1.7548776662466927,0);await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 // same path twice: as computed, and with its measured α withheld
 await panel.locator('[data-find]').click();await panel.locator('[data-summary]').filter({hasText:'Scaling: α and δ from the library.'}).waitFor();
 assert.equal(await panel.locator('[data-alpha]').isEnabled(),true);
 await panel.locator('[data-back]').click();await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await holdReplies(page);await panel.locator('[data-find]').click();
 await page.evaluate(async()=>{const r=await realRun('cascade',held[0].input);r.accumulation.alpha=null;held[0].resolve(r);});
 await panel.locator('[data-summary]').filter({hasText:'α unavailable (its measured ratios did not settle), δ measured; α zoom is off.'}).waitFor();
 assert.equal(await panel.locator('[data-alpha]').isDisabled(),true);assert.equal(await panel.locator('[data-jump]').isEnabled(),true);
}));
test('Invalid input, outside points, cancellation and stale replies',()=>phone(M,async(page,panel)=>{
 await openPath(page);await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 for(const bad of ['1','2.5','']){await panel.locator('[data-multiplier]').fill(bad);await panel.locator('[data-find]').click();assert.match(await panel.locator('[data-status]').innerText(),/whole number/);}
 await select(page,1,1);await panel.locator('[data-start-info]').filter({hasText:'outside the set'}).waitFor();
 // a replaced request resolves as cancelled and its reply is never delivered
 const [first,second]=await page.evaluate(async()=>{
  const seen=[],a=AttachmentClient.run('cascade',{degree:2,center:{re:0,im:0},period:1,multiplier:2},{onProgress:p=>seen.push(p)});
  const b=AttachmentClient.run('component',{degree:2,parameter:{re:-1,im:.05}});
  const x=await a,n=seen.length,y=await b;await new Promise(r=>setTimeout(r,300));
  return [{status:x.status,late:seen.length-n},{status:y.status,period:y.period}];
 });
 assert.deepEqual(first,{status:'cancelled',late:0});assert.deepEqual(second,{status:'verified',period:2});
 const cancelled=await page.evaluate(async()=>{const a=AttachmentClient.run('attachments',{degree:2,center:{re:0,im:0},period:1,multiplier:97});AttachmentClient.cancel();return (await a).status;});
 assert.equal(cancelled,'cancelled');
 // closing the panel during a search leaves the viewer usable
 await select(page,-.1,.72);await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await panel.locator('[data-multiplier]').fill('2');await panel.locator('[data-find]').click();
 await page.evaluate(()=>closeViewerPanel());await page.waitForTimeout(500);assert.equal(await panel.isVisible(),false);
}));

test('Path Finder passes the selected tripling clock into Julia and shared links',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-.15652016683375508,1.0322471089228318);
 await panel.locator('[data-start-info]').filter({hasText:'period 4 '}).waitFor();
 await panel.locator('[data-multiplier]').fill('3');await panel.locator('[data-find]').click();
 await panel.locator('[data-plane]').click();await panel.locator('[data-fold]').click();await panel.locator('[data-jump]').click();
 assert.equal(await panel.locator('[data-next]').isDisabled(),true);
 assert.ok(await panel.locator('[data-global]').evaluate(el=>el.value===el.max));
 assert.match(await panel.locator('[data-landmark] option:checked').innerText(),/^Accumulation/);
 await page.waitForFunction(()=>RenormalizationPanel.state().p===4);
 const clock=()=>page.evaluate(()=>{const s=RenormalizationPanel.state();return [s.p,s.m,s.n,cfg.returnMap?.period??1];});
 assert.deepEqual(await clock(),[4,3,0,1]);
 await page.evaluate(()=>window.closeViewerPanel());
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.locator('#renorm-base').click();assert.deepEqual(await clock(),[4,3,0,4]);
 await page.locator('#renorm-step').click();assert.deepEqual(await clock(),[4,3,1,12]);
 await page.waitForFunction(()=>location.hash.includes('pathClock=')&&location.hash.includes('rk=12'));
 await page.reload();await page.waitForFunction(()=>RenormalizationPanel.state().n===1);
 assert.deepEqual(await clock(),[4,3,1,12]);
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.locator('#renorm-reset').click();assert.deepEqual(await clock(),[4,3,0,1]);
 assert.match(await page.locator('#renorm-sequence').innerText(),/Path Finder.*4 → 12 → 36/);
 assert.deepEqual(await page.evaluate(()=>{
   const result=RenormalizationPanel.step(6);
   const values=[result,cfg.returnMap?.period,eng.returnMap?.period];
   RenormalizationPanel.step(0);
   return values;
 }),['',2916,2916]);
}));

test('Fibonacci from one selected bulb and its interval hands the measured additive clock to Renormalization',()=>phone(M,async(page,panel)=>{
 await openPath(page);
 await panel.locator('[data-rule]').selectOption('fibonacci');
 await select(page,-1,0);await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 assert.equal(await panel.locator('[data-fib-gap]').inputValue(),'2');
 assert.match(await panel.locator('[data-fib-preview]').innerText(),/2 → 4 → 6 → 10/);
 assert.equal(await panel.locator('[data-fib-a]').isVisible(),false);
 await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'2 → 4 → 6 → 10'}).waitFor();
 await panel.locator('[data-renormalize]').click();
 await page.waitForFunction(()=>cfg.fractal==='julia'&&RenormalizationPanel.state().clock?.rule==='fibonacci');
 const clock=()=>page.evaluate(()=>{const s=RenormalizationPanel.state();return [s.p,s.clock.q,s.n,cfg.returnMap?.period??1];});
 assert.deepEqual(await clock(),[2,4,0,1]);
 assert.ok(Math.abs(await page.evaluate(()=>cfg.seed.re)+1.50428716580803)<1e-12);
 assert.match(await page.locator('#renorm-sequence').innerText(),/Fibonacci.*2 → 4 → 6/);
 await page.locator('#renorm-base').click();assert.deepEqual(await clock(),[2,4,0,2]);
 await page.locator('#renorm-step').click();assert.deepEqual(await clock(),[2,4,1,4]);
 await page.locator('#renorm-step').click();assert.deepEqual(await clock(),[2,4,2,6]);
 await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('pathClock')?.startsWith('fib,2,4,')&&location.hash.includes('rk=6'));
 await page.reload();await page.waitForFunction(()=>RenormalizationPanel.state().n===2);
 assert.deepEqual(await clock(),[2,4,2,6]);
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await page.locator('#renorm-step').click();assert.deepEqual(await clock(),[2,4,3,10]);
 await page.locator('#renorm-undo').click();assert.deepEqual(await clock(),[2,4,2,6]);
}));


test('Fibonacci displays a custom interval, real-axis support and explicit advanced seeds',()=>phone(M,async(page,panel)=>{
 await openPath(page);await panel.locator('[data-rule]').selectOption('fibonacci');
 await select(page,-.122561166876654,-.744861766619744);await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 assert.match(await panel.locator('[data-fib-preview]').innerText(),/non-real bulb/);
 assert.equal(await panel.locator('[data-find]').isDisabled(),true);
 await panel.locator('[data-fib-default]').click();await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 assert.equal(await panel.locator('[data-fib-gap]').inputValue(),'1');
 assert.match(await panel.locator('[data-fib-preview]').innerText(),/1 → 2 → 3 → 5/);
 await panel.locator('[data-fib-advanced] > summary').click();
 await panel.locator('[data-fib-a]').click();await panel.locator('[data-fib-b]').click();
 assert.equal(await panel.locator('[data-find]').isDisabled(),true);
 assert.match(await panel.locator('[data-fib-pair]').innerText(),/B must have a larger period/);
 await select(page,-1,0);await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await panel.locator('[data-fib-b]').click();assert.equal(await panel.locator('[data-find]').isEnabled(),true);
 await panel.locator('[data-fib-advanced] > summary').click();
 await select(page,-1.754877666246693,0);await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await panel.locator('[data-fib-gap]').fill('2');
 assert.match(await panel.locator('[data-fib-preview]').innerText(),/3 → 5 → 8 → 13/);
 await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'3 → 5 → 8 → 13'}).waitFor();
}));

test('Golden ray path tunes a complex component and restores the paired clock after reload',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-.122561166876654,.744861766619744);
 await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await panel.locator('[data-rule]').selectOption('golden');
 await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'Golden rotation'}).waitFor();
 await panel.locator('[data-landmark]').selectOption('1');
 assert.match(await panel.locator('[data-golden-rays]').innerText(),/10\/63 and 17\/63/);
 await panel.locator('[data-draw-rays]').click();
 assert.deepEqual(await page.evaluate(()=>ParameterRays.results().map(r=>r.label)),['10/63','17/63']);
 await panel.locator('[data-landmark]').selectOption('9');
 await panel.locator('[data-play]').click();
 await page.waitForFunction(()=>document.querySelector('[data-play]').textContent==='Play'&&document.querySelector('[data-global]').value===document.querySelector('[data-global]').max);
 await panel.locator('[data-fold]').click();
 await panel.locator('[data-renormalize]').click();
 await page.locator('[data-pair-info]').filter({hasText:'A = f^3 · B = f^6'}).waitFor();
 await panel.locator('[data-show]').click();
 assert.equal(await page.evaluate(()=>cfg.returnMap.period),3);
 const scale=await page.evaluate(()=>cfg.returnMap.scale);
 await panel.getByRole('combobox',{name:'Active Siegel return'}).selectOption('B');
 assert.deepEqual(await page.evaluate(()=>[cfg.returnMap.period,cfg.returnMap.scale]),[6,scale]);
 await panel.locator('#renorm-step').click();
 assert.equal(await page.evaluate(()=>cfg.returnMap.period),9);
 await page.waitForFunction(()=>location.hash.includes('pathClock=golden')&&location.hash.includes('rk=9'));
 await page.reload();await page.waitForFunction(()=>cfg.pathClock?.rule==='golden'&&cfg.returnMap?.period===9);
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await panel.locator('[data-pair-info]').filter({hasText:'A = f^6 · B = f^9'}).waitFor();
 await panel.locator('#renorm-undo').click();assert.equal(await page.evaluate(()=>cfg.returnMap.period),6);
 await panel.locator('#renorm-reset').click();assert.equal(await page.evaluate(()=>cfg.returnMap),null);
}));

test('Standalone chaotic bands are independent, select and transform with the return map',()=>phone('#f=julia&jp=2&c=-1.43,0&x=0&y=0&w=3.4&m=escape',async(page,panel)=>{
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const toggle=panel.locator('#chaotic-band-toggle'),status=panel.locator('#chaotic-band-status');
 assert.equal(await toggle.isChecked(),true);
 assert.match(await status.innerText(),/^4 chaotic bands/);
 await panel.locator('#juliaAlbumMarkers').uncheck();assert.equal(await toggle.isChecked(),true);
 await toggle.uncheck();assert.equal(await page.evaluate(()=>ChaoticBandOverlay.enabled()),false);
 await toggle.check();await panel.locator('#chaotic-band-select').selectOption('0');
 await panel.locator('#chaotic-band-focus').click();
 const raw=await page.evaluate(()=>ChaoticBandOverlay.groups(cfg)[0].points);
 assert.ok(await page.evaluate(([a,b])=>Math.abs(view.w-2.4*(b.re-a.re))<1e-8&&Math.abs(view.cx-(a.re+b.re)/2)<1e-8,raw));
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await panel.locator('#renorm-step').click();
 assert.equal(await page.evaluate(()=>cfg.returnMap.period),2);
 const normalized=await page.evaluate(()=>({scale:cfg.returnMap.scale,points:ChaoticBandOverlay.groups(cfg)[0].points}));
 for(let i=0;i<2;i++){
  const z=normalized.points[i],s=normalized.scale;
  assert.ok(Math.hypot(z.re*s.re-z.im*s.im-raw[i].re,z.re*s.im+z.im*s.re-raw[i].im)<1e-10);
 }
 await panel.getByRole('button',{name:'Close panel'}).click();
 await page.evaluate(()=>applyConfig({...clone(cfg),seed:{re:-1,im:0},returnMap:null},{cx:0,cy:0,w:3.4,a:0}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.match(await panel.locator('#chaotic-band-status').innerText(),/No separated cycling intervals/);
 assert.equal(await panel.locator('#chaotic-band-select').isHidden(),true);
}));
test('Chaotic Path Finder reaches the selected bulb limit, with native band overlay and clock',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-1,0);
 await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await panel.locator('[data-rule]').selectOption('chaotic');await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'Chaotic side · 2 → 4 → 8'}).waitFor();
 assert.match(await panel.locator('[data-copy]').innerText(),/^-1\.543689/);
 const name=await panel.locator('[data-landmark] option').allInnerTexts();
 assert.ok(name.includes('4 chaotic bands'));
 await panel.locator('[data-landmark]').selectOption({label:'4 chaotic bands'});
 await panel.locator('[data-plane]').click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.pathClock.p,cfg.pathClock.m,ChaoticBandOverlay.result(cfg).period]),['julia',2,2,4]);
 await panel.locator('[data-fold]').click();
 await panel.locator('[data-renormalize]').click();
 await panel.locator('#renorm-step').waitFor();
 assert.equal(await page.evaluate(()=>cfg.pathClock.p),2);
 assert.equal(await page.evaluate(()=>cfg.returnMap?.period),4,'use the band return clock');
}));
test('Complex bulb reverse path labels sampled phases honestly and stops at its own limit',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-.122561166876654,.744861766619744);
 await panel.locator('[data-start-info]').filter({hasText:'period 3 '}).waitFor();
 await panel.locator('[data-rule]').selectOption('chaotic');await panel.locator('[data-find]').click();
 await panel.locator('[data-summary]').filter({hasText:'complex postcritical phases (not interval bands)'}).waitFor();
 const landmarks=panel.locator('[data-landmark]');await landmarks.selectOption({label:'3 phases · repelling landing sample'});
 await panel.locator('[data-plane]').click();
 assert.deepEqual(await page.evaluate(()=>[ChaoticBandOverlay.result(cfg).status,ChaoticBandOverlay.result(cfg).period,cfg.pathClock.p]),['postcritical',3,3]);
 await panel.locator('[data-fold]').click();await landmarks.selectOption(String(await landmarks.locator('option').count()-3));
 await panel.locator('[data-play]').click();
 await page.waitForFunction(()=>document.querySelector('[data-play]').textContent==='Play'&&document.querySelector('[data-global]').value===document.querySelector('[data-global]').max);
 assert.ok(await page.evaluate(()=>Math.abs(cfg.seed.im-.894944826)<1e-7&&ChaoticBandOverlay.result(cfg).status==='unresolved'));
}));


test('Satellite sequence preserves normalized camera and independent generation when changing siblings',()=>phone(M,async(page,panel)=>{
 await openPath(page);
 await panel.locator('[data-start-info]').filter({hasText:'period 1 '}).waitFor();
 await panel.locator('[data-rule]').selectOption('satellites');
 await panel.locator('[data-satellite-sequence]').selectOption('custom');
 await panel.locator('[data-satellite-custom]').fill('2, 3');
 await panel.locator('[data-find]').click();
 await panel.locator('[data-satellite-summary]').filter({hasText:'2 / 2 verified'}).waitFor();
 const camera=()=>page.evaluate(()=>{const s=PathViewer.satelliteState(),w=s.chart.toNormalized({re:view.cx,im:view.cy});return {w,width:view.w/Math.hypot(s.chart.scale.re,s.chart.scale.im),a:view.a,period:s.row.period};});
 const before=await camera();assert.ok(Math.abs(before.w.re-1.35)<1e-8);assert.ok(Math.abs(before.width-3.5)<1e-8);
 await panel.locator('[data-satellite-generation]').evaluate(e=>{e.value='2';e.dispatchEvent(new Event('input'));});
 assert.match(await panel.locator('[data-generation-label]').innerText(),/P8/);
 await panel.locator('[data-satellite-period]').evaluate(e=>{e.value='1';e.dispatchEvent(new Event('input'));});
 const after=await camera();assert.equal(after.period,3);assert.ok(Math.hypot(after.w.re-before.w.re,after.w.im-before.w.im)<1e-8);assert.ok(Math.abs(after.width-before.width)<1e-8);
 assert.match(await panel.locator('[data-generation-label]').innerText(),/P12/);
 await panel.locator('[data-satellite-lock]').click();
 assert.equal(await panel.locator('[data-satellite-metrics]').isVisible(),false);
 assert.equal(await panel.locator('[data-satellite-overlay]').isVisible(),false);
 const beforeCollapse=await camera();
 const expanded=await panel.boundingBox();
 await panel.getByRole('button',{name:'Collapse panel'}).click();
 assert.ok((await panel.boundingBox()).height<expanded.height/2);
 assert.equal(await panel.locator('[data-satellite-period]').isVisible(),false);
 assert.deepEqual(await camera(),beforeCollapse);
 assert.equal(await page.evaluate(()=>PathViewer.satelliteState().locked),true);
 await panel.getByRole('button',{name:'Expand panel'}).click();
 assert.equal(await panel.locator('[data-satellite-period]').isVisible(),true);
 assert.equal(await panel.locator('[data-satellite-lock]').getAttribute('aria-pressed'),'true');
 await panel.locator('[data-satellite-details] > summary').click();
 assert.match(await panel.locator('[data-satellite-metrics]').innerText(),/A = 2\.576/);
 await panel.locator('[data-satellite-details] > summary').click();
 await panel.locator('[data-satellite-view] > summary').click();
 await panel.locator('[data-satellite-overlay]').check();
 await panel.getByRole('button',{name:'Collapse panel'}).click();
 assert.equal(await page.evaluate(()=>PathViewer.satelliteState().overlay),true);
 await panel.getByRole('button',{name:'Expand panel'}).click();
 assert.equal(await panel.locator('[data-satellite-overlay]').isChecked(),true);
 await panel.locator('[data-plane]').click();
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.pathClock.p,cfg.pathClock.m]),['julia',3,2]);
 await panel.locator('[data-plane]').click();assert.equal(await page.evaluate(()=>cfg.fractal),'mandelbrot');
 await panel.locator('[data-satellite-normalized]').uncheck();assert.equal(await page.evaluate(()=>PathViewer.activeSatelliteChart()),null);
 await panel.locator('[data-satellite-normalized]').check();assert.ok(await page.evaluate(()=>!!PathViewer.activeSatelliteChart()));
 await panel.getByRole('button',{name:'Close panel'}).click();assert.equal(await page.evaluate(()=>PathViewer.satelliteState()),null);
}));

test('First Band Entry overlays real gaps independently and follows the native coordinates',()=>phone('#f=julia&jp=2&c=-1.5,0&x=-0.8228756555&y=0&w=0.4&m=escape',async(page,panel)=>{
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const toggle=panel.locator('#band-entry-toggle'),status=panel.locator('#band-entry-status');
 assert.equal(await toggle.isChecked(),false);
 await toggle.check();assert.match(await status.innerText(),/^2 real bands/);
 assert.equal(await panel.locator('#band-entry-settings').evaluate(e=>e.open),false);
 await panel.locator('#band-entry-settings > summary').click();
 assert.equal(await page.evaluate(()=>BandEntryOverlay.observation(cfg).geometry.curves.length),254);
 await panel.locator('#chaotic-band-toggle').uncheck();
 assert.equal(await toggle.isChecked(),true);
 assert.equal(await page.evaluate(()=>cfg.mode),'escape');
 await panel.locator('#band-entry-horizon').selectOption('32');
 const data=await page.evaluate(()=>{const o=BandEntryOverlay.observation(cfg);return {counts:o.sample.counts,scope:[o.sample.lo,o.sample.hi],pin:BandEntryOverlay.lines({re:-.9,im:0},cfg),complex:BandEntryOverlay.lines({re:-.9,im:.01},cfg)};});
 assert.ok(data.counts['1']>0&&data.counts['2']>0&&data.counts['3–4']>0);
 assert.match(data.pin[0],/2 steps/);assert.deepEqual(data.complex,[]);
 assert.match(await page.evaluate(()=>BandEntryOverlay.lines({re:0,im:.2},cfg)[0]),/4 steps.*axis \+1/);
 await panel.locator('#band-entry-depth').selectOption('4');
 assert.equal(await page.evaluate(()=>BandEntryOverlay.observation(cfg).geometry.curves.length),30);
 assert.match(await panel.locator('#band-entry-distribution').innerText(),/512 uniform samples/);
 await panel.locator('#band-entry-focus').click();
 assert.ok(await page.evaluate(()=>Math.abs(view.cx-(-.9375-.62109375)/2)<1e-10));
 await page.getByRole('button',{name:'Renormalization',exact:true}).click();
 await panel.locator('#renorm-step').click();
 assert.equal(await page.evaluate(()=>cfg.returnMap.period),2);
 assert.ok(await page.evaluate(()=>{const Z=UniversalityReturnField.complex,p=Z.div(Z.C(-.9),cfg.returnMap.scale);return BandEntryOverlay.lines(p,cfg)[0].includes('2 steps');}));
 await panel.getByRole('button',{name:'Close panel'}).click();
 await page.evaluate(()=>applyConfig({...clone(cfg),seed:{re:-1,im:0},returnMap:null},{cx:0,cy:0,w:3.4,a:0}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.match(await status.innerText(),/No separated cycling intervals/);
 assert.equal(await panel.locator('#band-entry-focus').isDisabled(),true);
 await panel.getByRole('button',{name:'Close panel'}).click();
 await page.evaluate(()=>applyConfig({...clone(cfg),seed:{re:-.1,im:.65},returnMap:null},{cx:0,cy:0,w:3.4,a:0}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.match(await status.innerText(),/Real parameters only/);
 await panel.getByRole('button',{name:'Close panel'}).click();
 await page.evaluate(()=>applyConfig({...clone(cfg),seed:{re:FeigenbaumDirections.center,im:0},returnMap:null},{cx:0,cy:.35,w:.1,a:0}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.match(await status.innerText(),/Accumulation.*bounded real-axis arrival/);
 const axis=await page.evaluate(()=>{const o=BandEntryOverlay.observation(cfg),p=BandEntryOverlay.curvePaths(cfg,o,spots);return {axis:o.axis,visibleReal:!!o.sample,curves:o.geometry.curves.length,visibleSegments:p[0].buckets['1'].length,pin:BandEntryOverlay.lines({re:0,im:.35},cfg)};});
 assert.equal(axis.axis,true);assert.equal(axis.visibleReal,false);assert.equal(axis.curves,30);
 assert.ok(axis.visibleSegments>0,'axis not in view, but the imaginary antenna is still drawn');
 assert.match(axis.pin[0],/Real-axis arrival: 1 step/);
}));

test('Periodic Cycles follows native Julia Path Finder checkpoints without changing the base layer',()=>phone(M,async(page,panel)=>{
 await openPath(page);await select(page,-1,0);
 await panel.locator('[data-start-info]').filter({hasText:'period 2 '}).waitFor();
 await panel.locator('[data-find]').click();
 await panel.locator('[data-plane]').click();
 const toggle=panel.locator('#path-periodic-cycles-toggle');
 assert.equal(await toggle.isChecked(),false);await toggle.check();
 const ready=()=>page.waitForFunction(()=>PeriodicCyclesOverlay.result(cfg).status==='ready');
 await ready();
 assert.ok(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).some(q=>q.period===2&&q.kind==='attracting')));
 await panel.locator('[data-fold]').click();
 await panel.locator('[data-landmark]').selectOption('2'); // next center P4
 await ready();
 assert.ok(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).some(q=>q.period===4&&q.kind==='attracting')&&PeriodicCyclesOverlay.groups(cfg).some(q=>q.period===2&&q.kind==='repelling')));
 assert.equal(await page.evaluate(()=>cfg.mode),'escape');
 await panel.locator('[data-landmark]').selectOption('0');await ready();
 assert.ok(await page.evaluate(()=>PeriodicCyclesOverlay.groups(cfg).some(q=>q.period===2&&q.kind==='attracting')));
 await panel.locator('[data-plane]').click();assert.equal(await toggle.isVisible(),false);
}));

test('Multiplier doubling is shared by Mandelbrot and Joukowsky, including native Julia playback',async()=>{
 await phone(M,async(page,panel)=>{
  await openPath(page);
  await panel.locator('[data-rule]').selectOption('multiplier');
  await panel.locator('[data-find]').click();
  await panel.locator('[data-summary]').filter({hasText:'Multiplier doubling'}).waitFor();
  await panel.locator('[data-jump]').click();
  assert.match(await panel.locator('[data-copy]').innerText(),/^-1\.401155189/);
 });
 await phone('#f=joukowskiparam&x=-1.3&y=0&w=2&m=fjoukportrait',async(page,panel)=>{
  await openPath(page);
  assert.equal(await panel.locator('[data-rule]').inputValue(),'multiplier');
  await panel.locator('[data-start-info]').filter({hasText:'period 1'}).waitFor();
  await panel.locator('[data-find]').click();
  await panel.locator('[data-summary]').filter({hasText:'1024'}).waitFor();
  await panel.locator('[data-jump]').click();
  assert.match(await panel.locator('[data-copy]').innerText(),/^-1\.627527702/);
  await panel.locator('[data-plane]').click();
  assert.equal(await page.evaluate(()=>cfg.fractal),'joukowski');
  assert.ok(Math.abs(await page.evaluate(()=>cfg.fk.joukowski.c.re)+1.62752770227)<1e-9);
  await panel.locator('[data-plane]').click();
  assert.equal(await page.evaluate(()=>cfg.fractal),'joukowskiparam');
  await panel.locator('[data-back]').click();
  await panel.locator('[data-critical]').selectOption('-1');
  await panel.locator('[data-start-info]').filter({hasText:'critical -1.0'}).waitFor();
  await panel.locator('[data-find]').click();
  await panel.locator('[data-summary]').filter({hasText:'1024'}).waitFor();
  await panel.locator('[data-jump]').click();
  assert.match(await panel.locator('[data-copy]').innerText(),/^1\.627527702/);
 });
});
