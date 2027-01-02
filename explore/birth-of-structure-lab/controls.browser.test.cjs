const {expeditionTest,openFamilies}=require('./browser-catalog-helper.cjs');
const {openExpedition}=require('./browser-catalog-helper.cjs');
async function expandLanding(page,section){const d=page.locator('#landing-'+section);if(!await d.evaluate(e=>e.open))await d.locator(':scope > summary').click();}
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
async function selectExpedition(page,choice){await openExpedition(page,'[data-expedition='+choice+']');}
test('mobile toolbar shell and panel lifecycle',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.waitForSelector('#tools.unified-tools',{state:'attached'});
 const buttons=page.locator('#tools.unified-tools > button');
 assert.equal(await buttons.count(),7);
 assert.equal(await page.evaluate(()=>window.birthCameraOrientation()),'portrait');
 assert.deepEqual(await buttons.evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label'))),['Picture','Expedition','Layers','Navigation','Path Finder','Renormalization','Tools']);
 const legacyChoices=await page.locator('#entryChoices [data-expedition]').evaluateAll(bs=>bs.map(b=>b.dataset.expedition));
 for(const id of ["corn-valley-function","corn-valley-potential","corn-valley-reconstruction","corn-valley","corn-valley-perturbation","corn-valley-quartic","corn-valley-sextic","corn-valley-period-3","complete","lifetime","accumulation","delta","coherence","renormalization-error","birth"])assert.ok(legacyChoices.includes(id),'Missing expedition '+id);
 assert.deepEqual(await page.evaluate(()=>({fractal:draft.fractal,degree:draft.juliaPower,seed:draft.seed})),{fractal:'julia',degree:2,seed:{re:-1.4011551890920506,im:0}});
 assert.equal(await page.locator('[data-expedition=birth]').getAttribute('aria-pressed'),'true');
 const catalog=await page.locator('#entryChoices > .opt').evaluateAll(es=>es.map(e=>({id:e.dataset.expedition||e.id,index:Number(e.dataset.displayIndex),preferred:Number(e.dataset.preferredIndex),added:Date.parse(e.dataset.addedAt)||0,visible:getComputedStyle(e).display!=='none',label:e.querySelector('b')?.textContent})));
 const ranked=catalog.filter(e=>e.id!=='birth');
 assert.equal(new Set(catalog.map(e=>e.id)).size,catalog.length);
 assert.deepEqual(ranked.map(e=>e.index),ranked.map((_,i)=>i+1));
 assert.deepEqual(ranked.filter(e=>e.visible).map(e=>e.id),ranked.slice(0,3).map(e=>e.id));
 assert.ok(ranked.every(e=>e.label.startsWith(String(e.index).padStart(2,'0')+' · ')));
 assert.ok(catalog.some(e=>e.id==='birth'&&e.visible));
 assert.equal(await page.locator('#tutorialChoices #line-circle-entry').count(),1);
 assert.equal(await page.locator('#tutorialChoices #zero-deviation-entry').count(),1);
 const expected=ranked.slice().sort((a,b)=>(b.added-a.added)||(a.preferred||0)-(b.preferred||0)||(a.id<b.id?-1:a.id>b.id?1:0));
 assert.deepEqual(ranked.map(e=>e.id),expected.map(e=>e.id));
 await expandLanding(page,'expeditions');await page.locator('#expedition-more').click();
 assert.equal(await page.locator('#entryChoices > .opt:visible').count(),catalog.length);
 await expandLanding(page,'expeditions');await page.locator('#expedition-more').click();
 assert.equal(await page.locator('#entryChoices > .opt:visible').count(),Math.min(3,ranked.length)+1);
 await selectExpedition(page,'corn-valley-function');assert.equal(await page.evaluate(()=>window.cornPotentialRequested),'outer');await selectExpedition(page,'birth');
 await page.locator('#advancedSetup > summary').click();
 await page.locator('#seedCycle').click();
 await page.locator('#cyP').waitFor();
 assert.equal(await page.locator('#cyD').inputValue(),'2');
 assert.equal(await page.locator('#cyP').inputValue(),'2');
 assert.equal(await page.locator('#seedNumbers,#seedNumbersPanel,#seedReal,#seedImag,#seedQuick').count(),0);
 await page.locator('#cyD').fill('16');await page.locator('#cyP').fill('6');
 assert.match(await page.locator('#cyS').textContent(),/Inputs changed/);
 assert.equal(await page.locator('#cyAccResults').locator('button').count(),0);
 await page.locator('#useCfg').click();assert.equal(await page.locator('#cfg').evaluate(e=>e.classList.contains('on')),true);
 assert.match(await page.locator('#entryNote').textContent(),/Degree or period changed/);
 await page.locator('#cyP').fill('1');await page.locator('#cyFind').click();
 await page.waitForFunction(()=>document.getElementById('cyS').textContent.includes('Verified: degree 16, cycle length 1'));
 assert.equal(await page.evaluate(()=>draft.juliaPower),16);
 assert.equal(await page.evaluate(()=>window.FractalCycle.setupProblem()),null);
 await page.locator('#cyP').fill('6');assert.match(await page.evaluate(()=>window.FractalCycle.setupProblem()),/Degree or period changed/);
 await page.evaluate(()=>{draft.juliaPower=2;window.FractalLab.chooseSeed(-1.4011551890920506,0);window.FractalLab.syncCfg();window.FractalCycle.resetSetup();});
 await page.locator('#seedKnown').click();
 assert.ok(Math.abs(await page.evaluate(()=>circularLogBounds(400,800).inner/circularLogBounds(400,800).outer)-.025)<1e-12);
 await selectExpedition(page,'birth');
 assert.equal(await page.getByRole('button',{name:'Choose / generate starting cycle'}).isVisible(),false);
 await selectExpedition(page,'complete');
 assert.equal(await page.getByRole('button',{name:'Choose / generate starting cycle'}).isVisible(),true);
 await page.evaluate(()=>{document.querySelector('#cfg')?.classList.remove('on');document.body.classList.remove('clean');});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.equal(await page.locator('#unified-panel').isVisible(),true);
 const tools=page.getByRole('button',{name:'Tools',exact:true});
 await tools.click();
 assert.equal(await page.locator('#unified-panel').isVisible(),true);
 assert.equal(await page.locator('#unified-panel strong').textContent(),'Tools');
 await tools.click();
 assert.equal(await page.locator('#unified-panel').isVisible(),false);
 const bounds=await buttons.evaluateAll(bs=>bs.map(b=>{const r=b.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};}));
 for(const b of bounds.filter(b=>b.bottom>b.top))assert.ok(b.top>=0&&b.bottom<=844&&b.left>=0&&b.right<=390);
 {const shown=bounds.filter(b=>b.bottom>b.top);for(let i=1;i<shown.length;i++)assert.ok(shown[i].top>=shown[i-1].bottom);}
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0}},{...F.view});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({zoom:6.264548,interval:12}))throw Error('checkpoint save failed');});
 const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());
 await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view,w:F.view.w*.7});});
 assert.deepEqual(await page.evaluate(()=>window.birthGetInitialCheckpoint()),cp);
 await buttons.nth(1).click();
 assert.deepEqual(await page.locator('#unified-panel .unified-actions button').allTextContents(),['Step-by-step preview','Preview expedition','Record expedition']);
 assert.match(await page.locator('#unified-panel .unified-actions small').textContent(),/Current expedition: Alpha Lab/);
 assert.deepEqual(await page.evaluate(()=>window.birthGetInitialCheckpoint()),cp);
 await page.getByRole('button',{name:'Preview expedition',exact:true}).click();
 await page.waitForFunction(()=>{const s=window.birthExpeditionStatus?.();return s?.stage==='running'&&s.step>2;},{},{timeout:60000});
 const current=()=>page.evaluate(()=>({seed:window.FractalLab.cfg.seed,w:window.FractalLab.view.w}));
 let v=await current();assert.deepEqual(v.seed,cp.mathematics.c);assert.ok(v.w<cp.viewer.camera.w);
 const pause=async()=>{await page.evaluate(()=>{const c=window.FractalLab.canvas;for(let i=0;i<2;i++)c.dispatchEvent(new PointerEvent('pointerdown',{isPrimary:true,bubbles:true,cancelable:true}));});await page.getByRole('button',{name:'Continue',exact:true}).waitFor({state:'visible'});};
 await pause();let step=await page.evaluate(()=>window.birthExpeditionStatus().step);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().step),step);
 await page.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(n=>window.birthExpeditionStatus().step>n,step);
 await pause();await page.getByRole('button',{name:'Restart expedition',exact:true}).click();
 await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='running');
 assert.deepEqual((await current()).seed,cp.mathematics.c);
 assert.deepEqual(await page.evaluate(()=>window.birthGetInitialCheckpoint()),cp);
 await pause();await page.getByRole('button',{name:'Stop expedition',exact:true}).click();
 await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle');
 assert.deepEqual(await page.evaluate(()=>window.birthGetInitialCheckpoint()),cp);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('desktop camera orientation, live layer, capture and return',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.waitForSelector('#tools.unified-tools',{state:'attached'});
 assert.equal(await page.evaluate(()=>window.birthCameraOrientation()),'landscape');
 await selectExpedition(page,'birth');
 await page.locator('#useCfg').click();
 await page.waitForFunction(()=>!document.querySelector('#cfg').classList.contains('on'));
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'escape'},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({zoom:6.264548,interval:12}))throw Error('checkpoint save failed');});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 await page.locator('#instrument-category').selectOption('sensitivity');if(await page.locator('#instrument-mask').count()&&await page.locator('#instrument-mask').inputValue()!=='Escape mask'){await page.locator('#instrument-panel details').filter({hasText:'Advanced measurement settings'}).locator('summary').click();await page.locator('#instrument-mask').selectOption('Escape mask');}const formula=page.locator('#instrument-panel details').filter({hasText:'Formula / measurement'});await formula.locator('summary').click();assert.equal(await formula.evaluate(e=>e.open),true);await page.getByRole('button',{name:'Close panel'}).click();
 await page.getByRole('button',{name:'Expedition',exact:true}).click();
 await page.getByRole('button',{name:'Preview expedition',exact:true}).click();
 try { await page.waitForFunction(()=>{const s=window.birthExpeditionStatus();return s.stage==='running'&&s.step>2;},{},{timeout:60000}); } catch (error) { console.error('Expedition timeout diagnostics:', JSON.stringify(await page.evaluate(()=>({status:window.birthExpeditionStatus(),settled:window.FractalLab.settled(),config:window.FractalLab.cfg,camera:window.FractalLab.view,preview:window.birthPreviewQuality,checkpoint:window.birthGetInitialCheckpoint()}))), 'page errors:', errors); throw error; }
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.mode),'sens');
 const bounds=await page.locator('#c').boundingBox();
 assert.ok(bounds.width>bounds.height&&Math.abs(bounds.width/bounds.height-(1+Math.sqrt(5))/2)<.03);
 assert.ok(bounds.y>=0&&bounds.x>=0&&bounds.x+bounds.width<=1281&&bounds.y+bounds.height<=801);
 const controls=page.locator('#desktop-expedition-actions');
 await controls.getByRole('button',{name:'Pause',exact:true}).click();
 await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='paused');
 const picture=page.getByRole('button',{name:'Picture',exact:true});
 await picture.click();
 await page.waitForFunction(()=>document.querySelector('#cap').classList.contains('on')&&document.querySelector('#capImg').naturalWidth>0,{},{timeout:20000});
 assert.ok(await page.locator('#capImg').isVisible());
 assert.equal(await page.locator('#cap').evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),true);
 const png=page.waitForEvent('download');await page.locator('#capSave').click();assert.match((await png).suggestedFilename(),/\.png$/);if(await page.locator('#cap').isVisible())await page.locator('#capClose').click();
 await controls.getByRole('button',{name:'Continue',exact:true}).click();
 await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='running');
 await page.getByRole('button',{name:'Return to starting checkpoint'}).click();
 assert.equal(await page.evaluate(()=>window.birthExpeditionActive()),false);
 assert.equal(await page.evaluate(()=>window.birthHasInitialCheckpoint()),true);
 assert.equal(await page.locator('#cfg').evaluate(e=>e.classList.contains('on')),false);
 await page.getByRole('button',{name:'Back to expedition menu'}).click();
 await page.waitForFunction(()=>document.querySelector('#cfg').classList.contains('on'));
 assert.equal(await page.evaluate(()=>window.birthHasInitialCheckpoint()),false);
 assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().stage),'idle');
 await selectExpedition(page,'birth');
 await page.locator('#useCfg').click();
 await page.waitForFunction(()=>!document.querySelector('#cfg').classList.contains('on'));
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'escape',iter:128},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({zoom:6.264548,interval:12}))throw Error('checkpoint save failed');});
 await page.getByRole('button',{name:'Expedition',exact:true}).click();
 await page.getByRole('button',{name:'Record expedition',exact:true}).click();
 await page.waitForFunction(()=>window.birthRecordingActive()&&/Recording · [1-9]/.test(document.querySelector('#birth-record-dock').textContent),{},{timeout:60000});
 await controls.getByRole('button',{name:'Stop',exact:true}).click();
 await page.waitForFunction(()=>!window.birthRecordingActive()&&window.birthExpeditionStatus().stage==='idle');
 const json=page.waitForEvent('download');await page.getByRole('link',{name:'Download JSON',exact:true}).click();
 const downloaded=await json;const record=JSON.parse(require('node:fs').readFileSync(await downloaded.path(),'utf8'));
 assert.ok(record.samples.length>0);
 const dimensions=await page.evaluate(async src=>{const im=new Image();im.src=src;await im.decode();return [im.naturalWidth,im.naturalHeight];},record.samples[0].image);
 assert.ok(dimensions[0]>dimensions[1]);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

expeditionTest(["coherence"],'coherence zoom settles and stays deterministic without escape events',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:17,seed:{re:0,im:0},mode:'coherence',iter:0,stopMode:'outward'},{cx:0,cy:0,w:.6,a:0});});
 await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});
 await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view,w:F.view.w*.9});});
 await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});
 const snapshot=()=>page.evaluate(()=>({job:cur.id,iterations:cur.maxIt,budget:itFor(view.w),boost,dirty,queued:queue.filter(q=>q.tag==='main').length,complete:cur.passes.every(p=>p.left<=0),pixels:base.imgs[0].toDataURL()}));
 const first=await snapshot();assert.equal(first.iterations,first.budget);assert.ok(first.iterations<1000);assert.equal(first.dirty,false);assert.equal(first.queued,0);assert.equal(first.complete,true);assert.ok(first.pixels.length>1000);
 await page.waitForTimeout(2500);assert.deepEqual(await snapshot(),first);
 await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view});});
 await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});
 const second=await snapshot();assert.equal(second.iterations,first.iterations);assert.equal(second.pixels,first.pixels);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('computation controls (Layers) change geometry and preserve the camera across reload',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 const open=async()=>{await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('#layer-computation > summary').click();};
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'tree',mode:'construction',geometryDepth:5},{cx:0,cy:0,w:2.1,a:.1});});
 const camera=()=>page.evaluate(()=>({...window.FractalLab.view}));
 const before=await camera();
 await open();
 await page.getByRole('slider',{name:'Branch angle (°)',exact:true}).evaluate(el=>{el.value='50';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.getByRole('button',{name:'Apply changes',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.treeAngle),50);
 assert.deepEqual(await camera(),before);
 await page.waitForFunction(()=>location.hash.includes('treeAngle=50'));
 await page.reload({waitUntil:'load'});
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.treeAngle),50);
 await open();
 await page.getByRole('button',{name:'Reset computation',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.treeAngle),32);
 for(const [family,label] of [['koch','Bump height'],['carpet','Subdivision grid (n × n)'],['gasket','Triangle scale'],['dust','Corner scale']]){
  await page.evaluate(family=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:family,geometryDepth:3,mode:'construction'},{cx:0,cy:0,w:1.4,a:0});},family);
  await open();assert.ok(await page.getByRole('slider',{name:label,exact:true}).isVisible());
  await page.getByRole('button',{name:'Close panel',exact:true}).click();
 }
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:17,seed:{re:0,im:0},mode:'escape',iter:100},{cx:0,cy:0,w:2,a:0});});
 await open();assert.equal(await page.getByRole('combobox',{name:'Exponent',exact:true}).inputValue(),'17');
 assert.ok(await page.getByRole('textbox',{name:'Julia parameter c',exact:true}).isVisible());
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('shared scalar fields on geometric and orbit families',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'dust',geometryDepth:3,mode:'construction'},{cx:0,cy:0,w:1.5,a:0});});const open=()=>page.getByRole('button',{name:'Layers',exact:true}).click();await open();await page.locator('#instrument-category').selectOption('exterior');if(await page.locator('#instrument-observable').count())await page.locator('#instrument-observable').selectOption('distance');await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});assert.ok(await page.evaluate(()=>base.g['scalar:distance'].some(v=>v>0)&&base.g['scalar:distance'].some(v=>v===0)));await page.getByRole('combobox',{name:'Scalar source'}).selectOption('construction');await page.locator('#legacy-layer-controls summary').click();await page.locator('#instrument-legacy').selectOption('sdiv');await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});assert.ok(await page.evaluate(()=>base.g['scalar:construction']?.length>0));await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:0,im:0},scalarSource:'auto',mode:'distance',iter:60},{cx:0,cy:0,w:3,a:0});});await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});assert.ok(await page.evaluate(()=>base.g['scalar:distance'].some(v=>v>0)&&base.g['scalar:distance'].some(v=>v===0)));assert.deepEqual(errors,[]);}finally{await browser.close();}});

test('automatic recursive detail and hard camera limits',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'dust',geometryDepth:0,mode:'distance',scalarSource:'auto'},{cx:0,cy:0,w:1.3,a:0});});const depth=await page.evaluate(()=>itFor(view.w));await page.evaluate(()=>zoomAt(Wd/2,Hd/2,100));assert.ok(await page.evaluate(d=>itFor(view.w)>d,depth));await page.evaluate(()=>zoomAt(Wd/2,Hd/2,1e30));assert.ok(await page.locator('#zoomLimitMarker').isVisible());assert.match(await page.locator('#zoomLimitMarker').textContent(),/Construction limit/);const before=await page.evaluate(()=>({...view}));await page.evaluate(()=>zoomAt(Wd/2,Hd/2,10));assert.deepEqual(await page.evaluate(()=>({...view})),before);assert.equal(await page.evaluate(()=>back),null);await page.evaluate(()=>zoomAt(Wd/2,Hd/2,.5));assert.equal(await page.locator('#zoomLimitMarker').isVisible(),false);await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:0,im:0},mode:'escape',iter:32},{cx:.9,cy:0,w:1e-20,a:0});});assert.match(await page.locator('#zoomLimitMarker').textContent(),/Numerical precision/);assert.equal(await page.evaluate(()=>back),null);assert.deepEqual(errors,[]);}finally{await browser.close();}});

expeditionTest(["renormalization-error"],'renormalization error mobile mini view, limits and recording',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await selectExpedition(page,'renormalization-error');
  assert.equal(await page.getByRole('button',{name:'Choose / generate starting cycle'}).isVisible(),false);
  assert.ok(await page.locator('#expReturn').isVisible());
  const prepare=async(c,n)=>page.evaluate(({c,n})=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:c,im:0},mode:'escape',iter:64,depth:0},{cx:0,cy:0,w:3.6,a:0});if(!window.birthSelectExpedition('renormalization-error')||!window.birthSaveInitialCheckpoint({baseReturn:n,interval:1}))throw Error('checkpoint save failed');},{c,n});
  const mini=page.locator('#birthPlayer.renormalization-mini'),canvas=mini.locator('canvas');
  await prepare(-1.4011551890920506,1);
  assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
  await mini.waitFor({state:'visible'});
  await page.waitForFunction(()=>window.birthExpeditionStatus().step>=1,{},{timeout:60000});
  const box=await mini.boundingBox();assert.ok(box.x>=0&&box.x+box.width<=390&&box.y>=0&&box.y+box.height<=844);
  await mini.getByRole('button',{name:/collapse/}).click();assert.equal(await canvas.isVisible(),false);
  const before=await page.evaluate(()=>window.birthExpeditionStatus().step);
  await page.waitForFunction(n=>window.birthExpeditionStatus().step>n,before,{timeout:60000});
  await mini.getByRole('button',{name:/open/}).click();assert.ok(await canvas.isVisible());
  assert.deepEqual(await page.evaluate(()=>window.FractalLab.cfg.seed),{re:-1.4011551890920506,im:0});
  await page.evaluate(()=>window.birthStopExpedition());
  await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle');
  assert.equal(await mini.count(),0);
  await prepare(-1,2);
  assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
  await page.waitForFunction(()=>window.birthExpeditionStatus().limitReached&&window.birthExpeditionStatus().stage==='paused',{},{timeout:60000});
  assert.match(await mini.locator('output').first().textContent(),/zero-scale/);
  // The stop action must be synchronous and independent of the toolbar's refresh cadence.
  await page.evaluate(()=>{document.querySelector('#birth-record-toolbar button:nth-of-type(3)').disabled=true;window.birthStopExpedition();if(window.birthExpeditionStatus().stage!=='idle')throw Error('stop must complete before the next UI refresh');});
  await prepare(-1.39,1);
  assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(true)));
  await page.waitForFunction(()=>window.birthRecordingActive()&&/Recording · [1-9]/.test(document.querySelector('#birth-record-dock').textContent),{},{timeout:60000});
  await page.evaluate(()=>window.birthStopExpedition());
  await page.waitForFunction(()=>!window.birthRecordingActive()&&window.birthExpeditionStatus().stage==='idle');
  const download=page.waitForEvent('download');await page.getByRole('link',{name:'Download JSON',exact:true}).click();
  const result=JSON.parse(require('node:fs').readFileSync(await (await download).path(),'utf8'));
  assert.ok(result.samples.length>0);assert.equal(result.evolution.mode,'renormalization-error');assert.equal(result.samples[0].evolution.returnTime,1);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});


test('Böttcher selection and exterior rendering on mobile',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:6,seed:{re:-.3,im:.2},mode:'sgrad',iter:128,polar:false,logPolar:false,bottcher:false},{cx:0,cy:0,w:3,a:0});});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 await page.locator('#coordPickerQuick').selectOption('bottcher');
 await page.waitForFunction(()=>window.FractalLab.settled()&&base?.bottcher,{},{timeout:60000});
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.mode),'sens');
 const initial=await page.evaluate(()=>({min:cfg.bottcherGMin,max:cfg.bottcherGMax,valid:Array.from(base.F).filter(Number.isFinite).length,total:base.F.length}));
 assert.ok(initial.valid>initial.total*.99);
 await page.evaluate(()=>{zoomAt(Wd/2,Hd/2,2);});
 await page.waitForFunction(()=>window.FractalLab.settled()&&base?.bottcher,{},{timeout:60000});
 const zoomed=await page.evaluate(()=>({min:cfg.bottcherGMin,max:cfg.bottcherGMax}));
 assert.ok(Math.log(zoomed.max/zoomed.min)<Math.log(initial.max/initial.min));
 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),seed:{re:2,im:0}},{...F.view});shiftBottcher(-100);});
 await page.waitForFunction(()=>window.FractalLab.settled()&&base?.bottcher,{},{timeout:60000});
 assert.ok(await page.evaluate(()=>cfg.bottcherGMin>bottcherCriticalPotential()));
 assert.match(await page.locator('#zoomLimitMarker').textContent(),/Critical equipotential/);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

expeditionTest(["renormalization-error"],'manual preview advances exactly one action and discards exploratory camera changes',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'escape',iter:64,depth:0},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('renormalization-error');if(!window.birthSaveInitialCheckpoint({baseReturn:2,interval:1}))throw Error('checkpoint save failed');});
  assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));
  const ready=async n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
  const bar=page.locator('#birth-step-preview');
  await ready(0);await bar.waitFor({state:'visible'});
  const coefficientView=page.getByRole('combobox',{name:'Renormalization view'});
  assert.equal(await coefficientView.inputValue(),'coefficients');
  assert.match(await page.locator('#birthPlayer.renormalization-mini canvas').getAttribute('aria-label'),/Normalized Taylor coefficients: power 0, N 1/);
  await coefficientView.selectOption('curves');await coefficientView.selectOption('coefficients');
  await page.waitForTimeout(800);assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().step),0);
  const camera=()=>page.evaluate(()=>({...window.FractalLab.view}));
  const original=await camera();
  await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view,cx:.03,w:F.view.w*.6});});
  assert.notEqual((await camera()).w,original.w);
  await bar.getByRole('button',{name:'Reset view'}).click();
  assert.equal((await camera()).w,original.w);
  await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view,cx:.04,w:F.view.w*.5});});
  await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(1);
  const after=await camera();assert.equal(after.cx,0);
  assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().renormalization.returnTime),4);
  await page.waitForTimeout(800);assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().step),1);
  await bar.getByRole('button',{name:'Stop',exact:true}).click();
  await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle');
  await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({zoom:6.264548,interval:12}))throw Error('checkpoint save failed');});
  assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));await ready(0);
  const start=await camera();
  await page.evaluate(()=>{const F=window.FractalLab;F.apply(F.clone(F.cfg),{...F.view,cx:.15,w:F.view.w*.4});});
  await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(1);
  const alpha=await page.evaluate(async()=>{const d=await window.Universality.load();return d.classes.find(q=>q.criticalOrder===2&&q.returnMultiplier===2).alpha;});
  const zoomed=await camera();assert.equal(zoomed.cx,start.cx);assert.ok(Math.abs(zoomed.w-start.w/Math.abs(alpha))<1e-8);assert.ok(Math.abs(Math.cos(zoomed.a-start.a)-Math.sign(alpha))<1e-8);
  assert.equal(await page.evaluate(()=>window.FractalLab.cfg.seed.re),-1.4011551890920506);
  await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(2);
  const second=await camera();assert.ok(Math.abs(second.w-start.w/Math.abs(alpha)**2)<1e-8);assert.ok(Math.abs(Math.cos(second.a-start.a)-1)<1e-8);
  const magnitude=bar.getByRole('spinbutton',{name:'Alpha magnitude'});await magnitude.fill('2');await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(3);const third=await camera();assert.ok(Math.abs(third.w-second.w/2)<1e-8);assert.equal(await page.evaluate(()=>window.FractalLab.cfg.seed.re),-1.4011551890920506);
  await bar.getByRole('button',{name:'Previous step'}).click();await ready(2);assert.ok(Math.abs((await camera()).w-second.w)<1e-8);
  await magnitude.fill('3');await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(3);assert.ok(Math.abs((await camera()).w-second.w/3)<1e-8);
  await bar.getByRole('button',{name:'Restart α'}).click();await ready(0);assert.ok(Math.abs((await camera()).w-start.w)<1e-8);await bar.getByRole('button',{name:'Known α'}).click();assert.equal(Number(await magnitude.inputValue()),Math.abs(alpha));
  await bar.getByRole('button',{name:'Stop',exact:true}).click();
  await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});


test('circular log view preserves the scalar grid and closes the full angular domain',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:'escape',iter:64,polar:true,logPolar:true,bottcher:false,logDomain:'full',logAngleSpan:TAU,logOuter:Math.log(2),logSpan:Math.log(100)},{cx:0,cy:0,w:4,a:Math.PI});});
 await page.waitForFunction(()=>window.FractalLab.settled()&&base?.logPolar,{},{timeout:60000});
 const before=await page.evaluate(()=>({job:base.job,outer:cfg.logOuter,span:cfg.logSpan,a:view.a}));
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:/Circular view · 360°/}).click();
 await page.waitForFunction(()=>circularLog()&&!needDraw&&circleMap?.length===Wd*Hd);
 assert.deepEqual(await page.evaluate(()=>({job:base.job,outer:cfg.logOuter,span:cfg.logSpan,a:view.a})),before);
 const check=await page.evaluate(()=>{
   let maxError=0;
   for(const u of [0,.0001,.25,.5,.75,.9999])for(const t of [.1,.5,.9]){
     const p=circularLogXY(u,t,Wd,Hd),z=toWorld(...p),q=toScreen(...z);
     maxError=Math.max(maxError,Math.hypot(p[0]-q[0],p[1]-q[1]));
   }
   const p=circularLogXY(.27,.53,Wd,Hd).map(Math.floor),i=p[1]*Wd+p[0],j=circleMap[i];
   const output=new Uint32Array(ctx.getImageData(0,0,Wd,Hd).data.buffer);
   const input=new Uint32Array(frameFallbackCtx.getImageData(0,0,Wd,Hd).data.buffer);
   draw(false);
   const clean=new Uint32Array(ctx.getImageData(0,0,Wd,Hd).data.buffer);
   needDraw=true;
   return {maxError,centerExcluded:toWorld(Wd/2,Hd/2).every(Number.isNaN),hole:circleMap[Math.floor(Hd/2)*Wd+Math.floor(Wd/2)]===-1,sample:j>=0&&clean[i]===input[j]};
 });
 assert.ok(check.maxError<1e-8);assert.ok(check.centerExcluded&&check.hole&&check.sample);
 await page.evaluate(()=>{zoomAt(...circularLogXY(.25,.5,Wd,Hd),2);});
 await page.waitForFunction(()=>window.FractalLab.settled(),{},{timeout:60000});
 assert.equal(await page.evaluate(()=>cfg.logAngleSpan),2*Math.PI);
 assert.ok(await page.evaluate(s=>cfg.logSpan<s,before.span));
 await page.waitForFunction(()=>location.hash.includes('ld=circular'));
 await page.reload({waitUntil:'load'});
 await page.waitForFunction(()=>window.FractalLab.settled()&&circularLog(),{},{timeout:60000});
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:/Fundamental domain · 90°/}).click();
 await page.waitForFunction(()=>window.FractalLab.settled()&&cfg.logDomain==='fundamental',{},{timeout:60000});
 assert.equal(await page.evaluate(()=>cfg.logAngleSpan),Math.PI/2);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});


expeditionTest(["lifetime"],'mobile dictionary expedition preview keeps canvas visible and renders the first two checkpoints',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const launch of ['Preview expedition','Step-by-step preview']){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
   await page.evaluate(async()=>{await window.FractalLab.loadCycle();});
   await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:0,im:0},mode:'escape',iter:64,polar:false,logPolar:false,bottcher:false},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('lifetime');if(!window.birthSaveInitialCheckpoint({duration:15,interval:1}))throw Error('checkpoint save failed');});
   await page.getByRole('button',{name:'Expedition',exact:true}).click();
   await page.getByRole('button',{name:launch,exact:true}).click();
   const ready=async n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
   const visible=async()=>{const q=await page.evaluate(()=>{const c=window.FractalLab.canvas,r=c.getBoundingClientRect(),sample=document.createElement('canvas');sample.width=32;sample.height=32;const x=sample.getContext('2d');x.drawImage(c,0,0,32,32);const a=x.getImageData(0,0,32,32).data;const colors=new Set();for(let i=0;i<a.length;i+=4)colors.add(a[i]+','+a[i+1]+','+a[i+2]);const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:innerWidth,h:innerHeight,colors:colors.size,hit:hit?.id};});assert.ok(q.left>=-1&&q.right<=q.w+1&&q.top>=-1&&q.bottom<=q.h+1,JSON.stringify(q));assert.ok(q.colors>1,JSON.stringify(q));assert.equal(q.hit,'c');};
   await ready(0);await visible();
   // Tall layer menu must be entirely scrollable above the visible step controls.
   await page.getByRole('button',{name:'Layers',exact:true}).click();
   const menu=page.locator('#unified-panel'), last=menu.locator('.unified-actions button:visible').last();
   await menu.waitFor({state:'visible'});
   await page.waitForFunction(()=>{const a=document.querySelector('#unified-panel').getBoundingClientRect(),b=document.querySelector('#birth-step-preview').getBoundingClientRect();return a.bottom<=b.top-4;});
   await last.scrollIntoViewIfNeeded();
   const bounds=await last.evaluate(el=>{const r=el.getBoundingClientRect(),panel=document.querySelector('#unified-panel').getBoundingClientRect(),bar=document.querySelector('#birth-step-preview').getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {top:r.top,bottom:r.bottom,panelTop:panel.top,panelBottom:panel.bottom,barTop:bar.top,clickable:hit===el||el.contains(hit)};});
   assert.ok(bounds.top>=bounds.panelTop&&bounds.bottom<=bounds.panelBottom&&bounds.panelBottom<=bounds.barTop-4&&bounds.clickable,JSON.stringify(bounds));
   assert.equal(await menu.locator('#legacy-layer-controls').evaluate(e=>e.open),false);   // legacy controls remain collapsed
   const computation=menu.locator('#layer-computation');
   assert.equal(await computation.evaluate(e=>e.open),false);
   await computation.locator('summary').click();
   const computationLast=computation.locator('button:visible').last();
   await computationLast.scrollIntoViewIfNeeded();
   assert.ok(await computationLast.evaluate(el=>{const r=el.getBoundingClientRect(),p=document.querySelector('#unified-panel').getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>=p.top&&r.bottom<=p.bottom&&(hit===el||el.contains(hit));}));

   await page.getByRole('button',{name:'Layers',exact:true}).click();
   await page.locator('#birth-step-preview').getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(1);await visible();
   assert.equal(await page.evaluate(()=>window.FractalLab.cfg.seed.re),-1);
   assert.deepEqual(errors,[]);await page.close();
  }
 }finally{await browser.close();}
});

expeditionTest(["coherence"],'expedition readiness permits arbitrary c without cycle and keeps observer restrictions explicit',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.waitForFunction(()=>{const F=window.FractalLab,c={...F.draft,fractal:'julia',juliaPower:2,seed:{re:-1,im:0},polar:false,logPolar:false,bottcher:false};return window.birthAssessExpedition('accumulation',c,null).status==='experimental';});
 const result=await page.evaluate(()=>{const F=window.FractalLab,c={...F.draft,fractal:'julia',juliaPower:2,seed:{re:-1,im:0},polar:false,logPolar:false,bottcher:false};return {alpha:window.birthAssessExpedition('accumulation',c,null),coherence:window.birthAssessExpedition('coherence',c,null),bottcher:window.birthAssessExpedition('accumulation',{...c,bottcher:true},null)};});
 assert.equal(result.alpha.status,'experimental');assert.equal(result.coherence.status,'experimental');assert.equal(result.bottcher.status,'unavailable');
 await selectExpedition(page,'coherence');
 assert.equal(await page.getByRole('button',{name:'Choose / generate starting cycle'}).isVisible(),false);
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:'escape',iter:64,polar:false,logPolar:false,bottcher:false},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('off-accumulation checkpoint rejected');});
 assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));
 await page.waitForFunction(()=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===0;},{},{timeout:60000});
 await page.locator('#birth-step-preview').getByRole('button',{name:/^(Next step →|Apply α)$/}).click();
 await page.waitForFunction(()=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===1;},{},{timeout:60000});
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.seed.re),-1);
 }finally{await browser.close();}
});

expeditionTest(["delta"],'Delta Lab advances parameter only and preserves canonical camera across steps',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.waitForFunction(()=>window.birthAssessExpedition('delta',{...window.FractalLab.draft,fractal:'julia',juliaPower:2,seed:{re:-1,im:0}},null).status==='ready');
 await selectExpedition(page,'delta');
 assert.equal(await page.getByRole('button',{name:'Choose / generate starting cycle'}).isVisible(),false);
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1,im:.1},mode:'escape',iter:64,polar:false,logPolar:false,bottcher:false},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('delta');if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('delta preparation failed');});
 assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
 await ready(0);
 const initial=await page.evaluate(()=>({camera:{...window.FractalLab.view},seed:window.FractalLab.cfg.seed}));
 const ref=await page.evaluate(async()=>{const d=await window.Universality.load();return ExpeditionActions.alphaReference(d,window.FractalLab.cfg);});
 await page.locator('#birth-step-preview').getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(1);
 const next=await page.evaluate(()=>({camera:{...window.FractalLab.view},seed:window.FractalLab.cfg.seed}));
 for(const key of ['cx','cy','w','a'])assert.equal(next.camera[key],initial.camera[key]);
 assert.ok(Math.abs(next.seed.re-(ref.accumulation+(initial.seed.re-ref.accumulation)/ref.delta))<1e-12);
 assert.ok(Math.abs(next.seed.im-initial.seed.im/ref.delta)<1e-12);
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);
 assert.deepEqual(await page.evaluate(()=>({camera:{...window.FractalLab.view},seed:window.FractalLab.cfg.seed})),initial);
 await page.locator('#birth-step-preview').getByRole('button',{name:/^(Next step →|Apply α)$/}).click();await ready(1);
 assert.deepEqual(await page.evaluate(()=>({camera:{...window.FractalLab.view},seed:window.FractalLab.cfg.seed})),next);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

 expeditionTest(["corn-valley"],'Corn Valley uses the real preview: twelve delta, five alpha, radial fit, and reversible checkpoints',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{draft.iter=64;});
 await selectExpedition(page,'corn-valley');await page.locator('#useCfg').click();
 await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});
 assert.equal(await page.locator('#corn-valley-expedition').count(),0);
 assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
 const snapshot=()=>page.evaluate(()=>({camera:{...window.FractalLab.view},seed:window.FractalLab.cfg.seed,span:window.FractalLab.cfg.logSpan,outer:window.FractalLab.cfg.logOuter,angle:window.FractalLab.cfg.logAngleSpan,mode:window.FractalLab.cfg.mode,palette:window.FractalLab.cfg.palette}));
 const bar=page.locator('#birth-step-preview'),next=bar.getByRole('button',{name:/^(Next step →|Apply α)$/}),back=bar.getByRole('button',{name:'Previous step'});
 await ready(0);const base=await snapshot();assert.deepEqual(base.seed,{re:-1,im:0});
 const info=page.locator('#corn-valley-info');assert.equal(await info.evaluate(e=>e.open),false);
 await info.locator('summary').click();assert.equal(await info.evaluate(e=>e.open),true);await info.locator('summary').click();
 for(let i=1;i<=12;i++){await next.click();await ready(i);}
 const delta=await snapshot();assert.equal(delta.camera.w,base.camera.w);assert.notEqual(delta.seed.re,-1);
 for(let i=13;i<=17;i++){await next.click();await ready(i);}
 const final=await snapshot(),ref=await page.evaluate(async()=>await Universality.getScaling(2,2));assert.deepEqual(final.seed,delta.seed);assert.ok(Math.abs(final.camera.w/base.camera.w-Math.abs(ref.alpha)**-5)<1e-10);
 await next.click();await ready(18);const fitted=await snapshot();assert.ok(Math.abs(fitted.span-3*Math.log(Math.abs(ref.alpha)))<1e-10);assert.deepEqual({...fitted,span:final.span},final);assert.equal(await next.isDisabled(),true);
 await back.click();await ready(17);assert.deepEqual(await snapshot(),final);await back.click();await ready(16);assert.ok((await snapshot()).camera.w>final.camera.w);
 await next.click();await ready(17);assert.deepEqual(await snapshot(),final);await next.click();await ready(18);assert.deepEqual(await snapshot(),fitted);
 assert.ok(await page.locator('#c').evaluate(e=>e.getBoundingClientRect().width>=window.innerWidth*.9));
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

expeditionTest(["corn-valley-perturbation"],'Corn Valley Perturbation starts fitted and accepts independent preview actions',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(()=>{draft.iter=64;});await selectExpedition(page,'corn-valley-perturbation');await page.locator('#useCfg').click();await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});const snap=()=>page.evaluate(()=>({frame:window.birthExpeditionStatus().cornFrame,seed:window.FractalLab.cfg.seed,w:window.FractalLab.view.w,span:window.FractalLab.cfg.logSpan}));const bar=page.locator('#birth-step-preview');await ready(0);const base=await snap();assert.equal(base.frame.deltaStep,12);assert.equal(base.frame.alphaStep,5);assert.ok(base.frame.fitted);assert.equal(await bar.getByRole('button',{name:/^(Next step →|Apply α)$/}).isVisible(),false);
 await bar.locator('[data-corn-action=delta]').click();await ready(1);const d=await snap();assert.notEqual(d.seed.re,base.seed.re);assert.equal(d.w,base.w);await bar.locator('[data-corn-action=alpha]').click();await ready(2);const a=await snap();assert.deepEqual(a.seed,d.seed);assert.ok(a.w<d.w);await bar.locator('[data-corn-action=radial-fit]').click();await ready(3);const f=await snap();assert.equal(f.w,a.w);assert.deepEqual(f.seed,a.seed);await bar.getByRole('button',{name:'Previous step'}).click();await ready(2);assert.deepEqual(await snap(),a);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});


expeditionTest(["corn-valley-perturbation"],'Corn Leaf stem study is manual, reversible and leaves the expedition checkpoint unchanged',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{draft.iter=64;});
 await selectExpedition(page,'corn-valley-perturbation');await page.locator('#useCfg').click();
 await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});
 assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
 await page.waitForFunction(()=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===0&&window.FractalLab.settled();},null,{timeout:60000});
 const checkpoint=()=>page.evaluate(()=>({config:window.FractalLab.clone(window.FractalLab.cfg),camera:{...window.FractalLab.view},step:window.birthExpeditionStatus().step}));
 const before=await checkpoint();
 await page.locator('#corn-valley-info summary').click();await page.locator('#corn-stem-open').click();
 const dialog=page.locator('#corn-stem-dialog'),canvas=dialog.locator('[data-stem-map]');await dialog.waitFor({state:'visible'});
 assert.equal(await dialog.locator('[data-view=aligned]').isDisabled(),true);
 const r=await canvas.boundingBox();assert.ok(r&&r.width>20&&r.height>20);
 await dialog.locator('[data-angle]').evaluate(el=>{el.value='35';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await dialog.locator('[data-angle-read]').textContent(),'35.0°');
 await dialog.locator('[data-turn="0.1"]').click();
 assert.equal(await dialog.locator('[data-angle-read]').textContent(),'35.1°');
 await page.mouse.move(r.x+r.width*.5,r.y+r.height*.5);await page.mouse.down();await page.mouse.move(r.x+r.width*.6,r.y+r.height*.55);await page.mouse.up();
 assert.equal(await dialog.locator('[data-view=aligned]').isDisabled(),true);
 await dialog.locator('[data-action=confirm]').click();
 assert.equal(await dialog.locator('[data-view=aligned]').isDisabled(),false);
 assert.equal(await dialog.locator('[data-align-controls]').isVisible(),false);
 assert.match(await dialog.locator('[data-stem-stats]').textContent(),/Paired coverage/);
 await dialog.locator('[data-view=fold]').click();
 await dialog.locator('[data-log]').check();
 await dialog.locator('[data-view=sections]').click();
 assert.equal(await dialog.locator('[data-section]').isVisible(),true);
 await dialog.locator('[data-action=reset]').click();
 assert.equal(await dialog.locator('[data-view=aligned]').isDisabled(),true);
 await dialog.locator('[data-action=close]').click();
 assert.deepEqual(await checkpoint(),before);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

 expeditionTest(["corn-valley-quartic","corn-valley-sextic","corn-valley-period-3"],'Corn Valley comparison choices reuse the live preview and their own scaling',async()=>{
 const browser=await chromium.launch({headless:true});try{
 for(const [choice,degree,scenario] of [['corn-valley-quartic',4,'quartic'],['corn-valley-sextic',6,'sextic'],['corn-valley-period-3',2,'period-3']]){
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{draft.iter=64;});await selectExpedition(page,choice);assert.equal(await page.locator('[data-expedition='+choice+']').getAttribute('aria-pressed'),'true');
 await page.locator('#useCfg').click();await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});
 const ref=await page.evaluate(async scenario=>ExpeditionActions.cornReference(await window.birthLoadUniversality(),scenario),scenario);
 assert.ok(await page.evaluate(()=>window.birthPrepareStepPreview()));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
 const snapshot=()=>page.evaluate(()=>({degree:FractalLab.cfg.juliaPower,seed:FractalLab.cfg.seed,w:FractalLab.view.w,span:FractalLab.cfg.logSpan,angle:FractalLab.cfg.logAngleSpan}));
 const next=page.locator('#birth-step-preview').getByRole('button',{name:/^(Next step →|Apply α)$/});await ready(0);const start=await snapshot();assert.equal(start.degree,degree);assert.equal(start.seed.re,ref.start);assert.ok(Math.abs(start.angle-Math.PI/degree)<1e-12);
 for(let i=1;i<=12+ref.alphaCount+1;i++){await next.click();try{await ready(i);}catch(e){const status=await page.evaluate(()=>window.birthExpeditionStatus());throw Error(choice+' failed at step '+i+'; status '+JSON.stringify(status)+'; page errors '+JSON.stringify(errors),{cause:e});}}
 const end=await snapshot();assert.equal(end.degree,degree);assert.ok(Math.abs(end.seed.re-(ref.accumulation+(ref.start-ref.accumulation)/ref.delta**12))<1e-12);assert.ok(Math.abs(end.w/start.w-Math.abs(ref.alpha)**-ref.alphaCount)<1e-10);assert.ok(Math.abs(end.span-3*Math.log(Math.abs(ref.alpha)))<1e-10);assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();}
 });

 expeditionTest(["accumulation"],'Alpha fitted action docks the preview and clean view restores it',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(async()=>{await window.birthLoadUniversality();document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'escape',iter:64,polar:true,logPolar:true,bottcher:false,logDomain:'full',logAngleSpan:2*Math.PI,logOuter:Math.log(1.8),logSpan:Math.log(100)},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('checkpoint');if(!window.birthPrepareStepPreview())throw Error('preview');});
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});const bar=page.locator('#birth-step-preview');await ready(0);assert.equal(await page.evaluate(()=>CornReconstruction.version),3);const snap=()=>page.evaluate(()=>({span:cfg.logSpan,w:view.w,seed:cfg.seed}));const initial=await snap();await bar.getByRole('button',{name:'Apply α + fit',exact:true}).click();await ready(1);const fit=await snap();assert.ok(fit.span<initial.span);assert.deepEqual(fit.seed,initial.seed);await bar.getByRole('button',{name:'Previous step'}).click();await ready(0);assert.deepEqual(await snap(),initial);
 await page.waitForFunction(()=>document.querySelector('#c').getBoundingClientRect().bottom<=document.querySelector('#birth-step-preview').getBoundingClientRect().top+1);await page.getByRole('button',{name:'Navigation',exact:true}).click();await page.getByRole('button',{name:'Clean view · double tap to exit'}).click();await page.waitForFunction(()=>window.birthFullCleanView()&&document.querySelector('#c').getBoundingClientRect().height>=innerHeight-1);assert.equal(await bar.isVisible(),false);await page.touchscreen.tap(190,300);await page.touchscreen.tap(190,300);await page.waitForFunction(()=>!window.birthFullCleanView());assert.equal(await bar.isVisible(),true);await ready(0);assert.deepEqual(await snap(),initial);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
 });

 expeditionTest(["accumulation"],'Alpha preview retains live log-polar coordinates and exposes fit after Cartesian launch',async()=>{
 const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(async()=>{await window.birthLoadUniversality();document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'escape',iter:64,polar:false,logPolar:false,bottcher:false},{cx:0,cy:0,w:3.6,a:0});window.birthSelectExpedition('accumulation');if(!window.birthSaveInitialCheckpoint({interval:1})||!window.birthPrepareStepPreview())throw Error('preview');});
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});await ready(0);const bar=page.locator('#birth-step-preview'),fit=bar.getByRole('button',{name:'Apply α + fit',exact:true}),raw=bar.getByRole('button',{name:'Apply α',exact:true});assert.ok(await fit.isDisabled());
 // Use the actual settings panel, rather than bypassing the UI with a synthetic change.
 await page.getByRole('button',{name:'Layers',exact:true}).click();   // the coordinate selector lives in Layers
 const pop=page.locator('#unified-panel'),picker=page.locator('#coordPickerQuick');
 await pop.waitFor({state:'visible'});
 await page.waitForFunction(()=>{const p=document.querySelector('#unified-panel').getBoundingClientRect(),b=document.querySelector('#birth-step-preview').getBoundingClientRect();return p.bottom<=b.top-1&&p.top>=0;});
 assert.ok(await pop.evaluate(e=>e.scrollHeight>e.clientHeight));
 await picker.scrollIntoViewIfNeeded();
 assert.ok(await pop.evaluate(e=>e.scrollTop>0));
 const reachable=await picker.evaluate(e=>{const r=e.getBoundingClientRect(),p=document.querySelector('#unified-panel').getBoundingClientRect(),b=document.querySelector('#birth-step-preview').getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.top>=p.top-1&&r.bottom<=Math.min(p.bottom,b.top)+1&&(hit===e||e.contains(hit));});
 assert.ok(reachable,'coordinate selector must be fully visible and hittable above the preview dock');
 assert.ok(await page.evaluate(()=>{const w=document.querySelector('#viewer-workspace'),p=document.querySelector('#unified-panel'),b=document.querySelector('#birth-step-preview');return p.parentElement===w&&w.getBoundingClientRect().bottom<=b.getBoundingClientRect().top+1;}));
 await page.setViewportSize({width:360,height:640});await page.waitForFunction(()=>{const p=document.querySelector('#unified-panel').getBoundingClientRect(),b=document.querySelector('#birth-step-preview').getBoundingClientRect(),w=document.querySelector('#viewer-workspace').getBoundingClientRect();return p.top>=w.top&&p.bottom<=b.top-1;});await picker.scrollIntoViewIfNeeded();assert.ok(await picker.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===e||e.contains(hit);}));
 await picker.selectOption('logpolar');
 await page.getByRole('button',{name:'Navigation',exact:true}).click();const navPicker=page.getByRole('combobox',{name:'Navigation coordinate system'});assert.equal(await navPicker.inputValue(),'logpolar');await navPicker.selectOption('cartesian');await page.getByRole('button',{name:'Navigation',exact:true}).click();await navPicker.selectOption('logpolar');
 await page.evaluate(()=>setLogDomain('fundamental'));await page.waitForFunction(()=>cfg.logPolar&&cfg.logDomain==='fundamental');const snap=()=>page.evaluate(()=>({polar:cfg.polar,log:cfg.logPolar,domain:cfg.logDomain,span:cfg.logSpan,w:view.w,seed:cfg.seed}));const initial=await snap();await raw.click();await ready(1);const first=await snap();assert.equal(first.domain,'fundamental');assert.ok(first.log);assert.equal(first.span,initial.span);assert.deepEqual(first.seed,initial.seed);await fit.click();await ready(2);const second=await snap();assert.ok(second.log);assert.equal(second.domain,'fundamental');assert.ok(second.span<=first.span);assert.ok((await bar.innerText()).includes('· Fit'));await bar.getByRole('button',{name:'Previous step'}).click();await ready(1);assert.deepEqual(await snap(),first);assert.deepEqual(errors,[]);
 }finally{await browser.close();}});

test('Alpha Grid follows physical radius, survives clean view and does not move the camera',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(async()=>{await window.birthLoadUniversality();document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'sens',iter:64,polar:true,logPolar:true,bottcher:false,logDomain:'fundamental',logAngleSpan:Math.PI/2,logOuter:Math.log(1.8),logSpan:Math.log(100)},{cx:0,cy:0,w:3.6,a:Math.PI/4});});const snap=()=>page.evaluate(()=>({c:cfg.seed,w:view.w,a:view.a,outer:cfg.logOuter,span:cfg.logSpan}));const initial=await snap();await page.getByRole('button',{name:'Renormalization',exact:true}).click();await page.locator('#renorm-alpha-grid > summary').click();const on=page.getByRole('checkbox',{name:'Alpha Grid',exact:true});await on.check();const mag=page.getByRole('spinbutton',{name:'Grid alpha magnitude'});await mag.fill('3');await mag.press('Tab');assert.equal(await page.evaluate(()=>window.birthAlphaGridState().magnitude),3);await page.getByRole('button',{name:'Use dictionary α'}).click();assert.ok(Math.abs((await page.evaluate(()=>window.birthAlphaGridState().magnitude))-2.5029)<.001);assert.deepEqual(await snap(),initial);const gridMode=page.getByRole('combobox',{name:'Alpha grid mode'});await gridMode.selectOption('orbit');assert.ok((await page.evaluate(()=>window.birthAlphaGridState().orbit.returns.length))>5);await gridMode.selectOption('normalized');const anchor=await page.evaluate(()=>window.birthAlphaGridState().orbit.anchor);assert.ok(anchor>1.399&&anchor<1.400);await mag.fill('3');await mag.press('Tab');assert.equal(await page.evaluate(()=>window.birthAlphaGridState().orbit.anchor),anchor);assert.deepEqual(await snap(),initial);await page.getByRole('button',{name:'Navigation',exact:true}).click();await page.getByRole('button',{name:'Clean view · double tap to exit'}).click();assert.ok(await page.evaluate(()=>window.birthAlphaGridState().enabled));await page.touchscreen.tap(190,300);await page.touchscreen.tap(190,300);await page.waitForFunction(()=>!window.birthFullCleanView());assert.deepEqual(await snap(),initial);await page.evaluate(()=>shiftLog(Math.log(window.birthAlphaGridState().magnitude)));assert.ok(await page.evaluate(()=>window.birthAlphaGridState().enabled));assert.deepEqual(errors,[]);}finally{await browser.close();}});

for(const mobile of [true,false])expeditionTest(["corn-valley-reconstruction"],'Corn Valley Reconstruction · '+(mobile?'phone':'desktop')+' · reversible Preview and unobstructed controls',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(()=>{draft.iter=64;});
 await selectExpedition(page,'corn-valley-reconstruction');await page.locator('#useCfg').click();
 await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});
 assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
 const bar=page.locator('#birth-step-preview'),next=bar.getByRole('button',{name:'Next step →'}),back=bar.getByRole('button',{name:'Previous step'});
 await ready(0);const snap=()=>page.evaluate(()=>({c:window.FractalLab.cfg.seed,w:window.FractalLab.view.w,mode:window.FractalLab.cfg.mode,polar:window.FractalLab.cfg.polar,logPolar:window.FractalLab.cfg.logPolar,palette:window.FractalLab.cfg.palette}));
 for(let i=1;i<=13;i++){await next.click();await ready(i)}
 const fitted=await snap();assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().actionStage),'radial-fit');
 const observer=page.locator('#corn-reconstruction-view');assert.equal(await observer.isVisible(),false);
 for(let i=14;i<=22;i++){
  await next.click();await ready(i);await observer.waitFor({state:'visible'});
  await page.waitForFunction(i=>{const d=document.querySelector('#corn-reconstruction-view').dataset;return d.resolved==='true'&&d.renderedStage===CornReconstruction.stages[i-14]&&d.renderedRevision===d.pendingRevision;},i,{timeout:60000});
  assert.deepEqual(await snap(),fitted);
  const stage=await page.evaluate(()=>window.birthExpeditionStatus().actionStage);
  assert.equal(stage,await page.evaluate(i=>CornReconstruction.stages[i-14],i));
  const field=await observer.evaluate(e=>({w:+e.dataset.sourceWidth,h:+e.dataset.sourceHeight}));assert.ok(field.w>0&&field.h>0);assert.ok(await observer.evaluate(e=>+e.dataset.alphaMagnitude>2));assert.ok(await observer.evaluate(e=>Number.isFinite(+e.dataset.axisConfidence)&&+e.dataset.ridgeNodes>=0));
  if(i===14){const axis=page.getByRole('slider',{name:'Valley axis offset'});await axis.fill('3');await axis.fill('0');const b=await observer.boundingBox();await page.mouse.click(b.x+b.width*.62,b.y+b.height*.45);await page.waitForFunction(()=>{const d=document.querySelector('#corn-reconstruction-view').dataset;return +d.pins>0&&d.manualTrace==='true'});const field=page.locator('#corn-trace-field');await field.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.traceField==='potential');assert.ok(+await observer.getAttribute('data-pins')>0);await field.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.traceField==='sensitivity');await page.locator('[data-recon-clear]').click();
 const dual=page.locator('#corn-dual-mode'),pick=page.locator('#corn-dual-axis');await dual.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.dualMode==='true');
 const traceTap=async(x,y)=>{const p=await observer.evaluate(el=>{const q=JSON.parse(el.dataset.plotBounds);return {left:q.left+5,top:q.top+40,w:q.right-q.left-10,h:q.bottom-q.top-75}});await page.mouse.click(p.left+p.w*x,p.top+p.h*y);};
 await traceTap(.25,.2);await traceTap(.27,.75);await pick.click();await traceTap(.75,.22);await traceTap(.73,.8);
 await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.dualPins==='2,2');
 await page.locator('#corn-magnet').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.magnet==='potential');
 await page.locator('#corn-magnet').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.magnet==='off');
 await page.locator('#corn-crack-split').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.splitCrack==='true');
 assert.equal(await observer.getAttribute('data-dual-pins'),'2,2');
 await page.locator('#corn-crack-split').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.splitCrack==='false');
 await field.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.traceField==='potential');assert.equal(await observer.getAttribute('data-dual-pins'),'2,2');
 await field.click();
 await page.locator('#corn-cut-through').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.cutMode==='true');
 await traceTap(.46,.82);await traceTap(.49,.48);await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.cutPoints==='2');
 const joint=await observer.getAttribute('data-cut-joint');assert.equal(await observer.getAttribute('data-trace-field'),'sensitivity');
 const bounds=await observer.evaluate(el=>{const q=JSON.parse(el.dataset.plotBounds);return {left:q.left+5,top:q.top+40,w:q.right-q.left-10,h:q.bottom-q.top-75}});const jp=JSON.parse(joint);
 await page.mouse.move(bounds.left+jp.x*bounds.w,bounds.top+jp.y*bounds.h);await page.mouse.down();await page.mouse.move(bounds.left+.53*bounds.w,bounds.top+.22*bounds.h,{steps:10});await page.mouse.up();
 await page.waitForFunction(()=>+document.querySelector('#corn-reconstruction-view').dataset.sensitivityTail>2);
 assert.equal(await observer.getAttribute('data-cut-joint'),joint);
 await field.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.traceField==='potential');assert.equal(await observer.getAttribute('data-cut-joint'),joint);
 await field.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.traceField==='sensitivity');assert.equal(await observer.getAttribute('data-cut-joint'),joint);

 await page.locator('#corn-cut-settings').click();await page.locator('#corn-cut-dialog [data-cut=launchOffset]').fill('0.2');await page.locator('#corn-cut-dialog [data-close]').click();assert.equal(await observer.getAttribute('data-cut-joint'),joint);
 await next.click();await ready(15);await page.locator('#corn-inspect-result').click();const inspect=page.locator('#corn-result-inspector');await inspect.waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.zoom==='1');
 await inspect.locator('[data-act=plus]').click();await page.waitForFunction(()=>+document.querySelector('#corn-result-inspector').dataset.zoom>1);
 await inspect.locator('[data-act=detail]').click();await inspect.locator('[data-act=layers]').click();await inspect.locator('[data-field]').selectOption('potential');
 await inspect.locator('[data-act=mark]').click();const cv=await inspect.locator('canvas').boundingBox();await page.mouse.click(cv.x+cv.width*.25,cv.y+cv.height*.5);await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.mark==='1');await page.mouse.click(cv.x+cv.width*.75,cv.y+cv.height*.5);await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.pair==='2');await inspect.locator('[data-act=align]').click();await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.aligned==='true');
 await inspect.locator('[data-act=close]').click();await page.locator('#corn-inspect-result').click();await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.aligned==='true');await inspect.locator('[data-act=reset]').click();await page.waitForFunction(()=>document.querySelector('#corn-result-inspector').dataset.pair==='0');await inspect.locator('[data-act=close]').click();
 await back.click();await ready(14);
 await page.locator('#corn-cut-through').click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.cutMode==='false');
 await dual.click();await page.waitForFunction(()=>document.querySelector('#corn-reconstruction-view').dataset.dualMode==='false');
 }
  if(i===16){const v=page.locator('[data-recon-view]');for(const [name,mode] of [['Full field','field'],['Stems only','stems'],['Field + stems','both']]){await v.click();assert.equal(await v.textContent(),name);await page.waitForFunction(mode=>{const d=document.querySelector('#corn-reconstruction-view').dataset;return d.renderedView===mode&&d.renderedRevision===d.pendingRevision;},mode);}}
  if(i===20){const tr=page.locator('[data-recon-transform]');for(const [name,mode] of [['No transform','none'],['Reflect only','reflect'],['Conjugate only','conjugate'],['Reflect + conjugate','both']]){await tr.click();assert.equal(await tr.textContent(),name);await page.waitForFunction(mode=>{const d=document.querySelector('#corn-reconstruction-view').dataset;return d.renderedTransform===mode&&d.renderedRevision===d.pendingRevision;},mode);}const layout=page.locator('[data-recon-layout]');for(const [name,mode] of [['Overlay','overlay'],['Joined','joined']]){await layout.click();assert.equal(await layout.textContent(),name);await page.waitForFunction(mode=>{const d=document.querySelector('#corn-reconstruction-view').dataset;return d.renderedLayout===mode&&d.renderedRevision===d.pendingRevision;},mode);}}
  if([14,16,19,20,21,22].includes(i)){require('node:fs').mkdirSync('test-artifacts/corn-reconstruction',{recursive:true});await page.screenshot({path:'test-artifacts/corn-reconstruction/'+(mobile?'phone':'desktop')+'-stage-'+i+'.png'});}
 }
 assert.equal(await page.evaluate(()=>window.birthExpeditionStatus().actionStage),'gamma');
 assert.equal(await next.isDisabled(),true);
 for(const viewport of mobile?[{width:320,height:568},{width:390,height:844},{width:844,height:390}]:[{width:1024,height:768},{width:1280,height:800}]){
  await page.setViewportSize(viewport);
  await page.waitForFunction(()=>{const dock=document.querySelector('#birth-step-preview'),c=document.querySelector('#corn-reconstruction-view'),r=c.getBoundingClientRect(),d=dock.getBoundingClientRect();return c.dataset.resolved==='true'&&Math.abs(r.bottom-d.top)<2&&Math.abs(d.bottom-innerHeight)<2;},null,{timeout:60000});
  const layout=await page.evaluate(()=>{const dock=document.querySelector('#birth-step-preview'),r=dock.getBoundingClientRect(),out=dock.querySelector('output'),p=JSON.parse(document.querySelector('#corn-reconstruction-view').dataset.plotBounds),toolbar=document.querySelector('#tools').getBoundingClientRect(),buttons=[...dock.querySelectorAll('button')].filter(e=>getComputedStyle(e).display!=='none'&&!e.hidden).map(e=>{const b=e.getBoundingClientRect();return {x:b.left,y:b.top,right:b.right,bottom:b.bottom,w:b.width,h:b.height,hit:e.disabled||e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}});return {width:innerWidth,height:innerHeight,dock:{top:r.top,bottom:r.bottom,height:r.height},output:{bottom:out.getBoundingClientRect().bottom,text:out.textContent},p,toolbar:{right:toolbar.right},buttons}});
  assert.match(layout.output.text,/22 \/ 22.*Gamma check/);
  assert.equal(layout.buttons.length,4);
  assert.ok(layout.dock.height<110,JSON.stringify(layout));
  for(const b of layout.buttons){assert.ok(b.x>=0&&b.right<=layout.width&&b.bottom<=layout.height&&b.y>=layout.output.bottom-1&&b.h>=43&&b.hit,JSON.stringify(layout));}
  for(let i=1;i<layout.buttons.length;i++)assert.ok(layout.buttons[i].x>=layout.buttons[i-1].right-1,JSON.stringify(layout));
  assert.ok(layout.p.left>=layout.toolbar.right&&layout.p.right<=layout.width&&layout.p.bottom<=layout.dock.top&&layout.p.bottom-layout.p.top>=95,JSON.stringify(layout));
  require('node:fs').mkdirSync('test-artifacts/corn-reconstruction',{recursive:true});await page.screenshot({path:'test-artifacts/corn-reconstruction/'+(mobile?'phone':'desktop')+'-'+viewport.width+'x'+viewport.height+'.png'});
 }
 await page.setViewportSize(mobile?{width:390,height:844}:{width:1280,height:800});
 await page.evaluate(()=>window.birthSetFullCleanView(true));await page.waitForFunction(()=>getComputedStyle(document.querySelector('#corn-reconstruction-view')).zIndex==='2301');assert.equal(await bar.isVisible(),false);await page.evaluate(()=>window.birthSetFullCleanView(false));await bar.waitFor({state:'visible'});
 for(let i=21;i>=13;i--){await back.click();await ready(i)}
 await observer.waitFor({state:'hidden'});assert.deepEqual(await snap(),fitted);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});

expeditionTest(["corn-valley-function"],'Corn function reconstruction keeps main-map anchors across view changes',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await selectExpedition(page,'corn-valley-function');await page.locator('#useCfg').click();
 await page.waitForFunction(()=>window.birthHasInitialCheckpoint()&&!document.querySelector('#cfg').classList.contains('on'),null,{timeout:60000});
 assert.ok(await page.evaluate(()=>window.birthLaunchCheckpoint(false)));
 const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
 const next=page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'});await ready(0);
 for(let i=1;i<=13;i++){await next.click();await ready(i);}
 await page.locator('#corn-physical-controls').waitFor({state:'visible'});
 assert.equal(await page.locator('#corn-valley-info').isVisible(),false);
 const before=await page.evaluate(()=>CornPhysicalAnchors.anchors());assert.ok(before.T&&before.L&&before.R&&before.U);
 const controls=page.locator('#corn-physical-controls'), dock=page.locator('#birth-step-preview');
 const cb=await controls.boundingBox(),db=await dock.boundingBox(),map=await page.evaluate(()=>{const r=FractalLab.canvas.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
 assert.ok(cb.y>=map.y+map.h*.5,'anchor controls must occupy the bottom of the map');assert.ok(cb.y+cb.height<=db.y+1,'controls must stay above step navigation');
 const beforePan=await page.evaluate(()=>({outer:FractalLab.cfg.logOuter,iterations:CornPhysicalAnchors.lockedIterations()}));
 assert.ok(beforePan.iterations>0);
 await controls.getByRole('button',{name:'L',exact:true}).click();
 const x=map.x+map.w*.58,y=map.y+map.h*.35;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+55,{steps:8});await page.mouse.up();
 await page.waitForFunction(v=>Math.abs(FractalLab.cfg.logOuter-v)>1e-5,beforePan.outer);
 assert.deepEqual(await page.evaluate(()=>CornPhysicalAnchors.anchors()),before,'an armed anchor must not move during a drag');
 await controls.getByRole('button',{name:'L',exact:true}).click();
 await page.mouse.move(x,y);await page.mouse.wheel(0,120);
 await page.waitForFunction(()=>FractalLab.settled(),null,{timeout:60000});
 assert.deepEqual(await page.evaluate(()=>CornPhysicalAnchors.anchors()),before);
 assert.equal(await page.evaluate(()=>base.maxIt),beforePan.iterations,'navigation must not change the escape cutoff');
 const projectionError=await page.evaluate(()=>Math.max(...Object.values(CornPhysicalAnchors.anchors()).map(z=>{const p=toScreen(...z),q=toWorld(...p);return Math.hypot(q[0]-z[0],q[1]-z[1]);})));
 assert.ok(projectionError<1e-12,'projected anchors must round-trip into their stored complex coordinates');

 await page.evaluate(()=>{const F=window.FractalLab;F.apply({...F.clone(F.cfg),polar:false,logPolar:false,bottcher:false},{...F.view});});
 await page.waitForFunction(()=>window.FractalLab.settled(),null,{timeout:60000});
 assert.deepEqual(await page.evaluate(()=>CornPhysicalAnchors.anchors()),before);
 await next.click();await ready(14);assert.deepEqual(await page.evaluate(()=>CornPhysicalAnchors.anchors()),before);
 assert.equal(await page.evaluate(()=>window.FractalLab.cfg.polar),false);
 const live=await page.evaluate(()=>({camera:{...window.FractalLab.view},polar:window.FractalLab.cfg.polar,logPolar:window.FractalLab.cfg.logPolar}));
 await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(13);
 assert.deepEqual(await page.evaluate(()=>({camera:{...window.FractalLab.view},polar:window.FractalLab.cfg.polar,logPolar:window.FractalLab.cfg.logPolar})),live);
 assert.deepEqual(await page.evaluate(()=>CornPhysicalAnchors.anchors()),before);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('log-polar Julia scalar derivatives and valley overlays preserve the camera',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:0,im:0},mode:'sens',scalarSource:'sensitivity',iter:64,polar:true,logPolar:true,bottcher:false,logDomain:'fundamental',logOuter:Math.log(1.8),logSpan:.4,logAngleSpan:Math.PI/2},{cx:0,cy:0,w:3.6,a:Math.PI/4});});
 await page.waitForFunction(()=>FractalLab.settled(),null,{timeout:60000});
 const before=await page.evaluate(()=>({camera:{...view},span:cfg.logSpan,angular:cfg.logAngleSpan,outer:cfg.logOuter}));
 for(const m of ['sgrad','shess','sdiv','scurl','sens']){
 await page.evaluate(m=>setMode(m),m);await page.waitForFunction(()=>FractalLab.settled(),null,{timeout:60000});
 assert.equal(await page.evaluate(()=>cfg.mode),m);assert.equal(await page.evaluate(()=>cfg.logPolar),true);
 assert.deepEqual(await page.evaluate(()=>({camera:{...view},span:cfg.logSpan,angular:cfg.logAngleSpan,outer:cfg.logOuter})),before);
 if(m!=='sens')assert.ok(await page.evaluate(m=>stabilityDifferentials(base,m).some(Number.isFinite),m));
 }
 await page.evaluate(()=>{vectorOverlay.source='valley';vectorOverlay.enabled=true;draw();});
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('actual Corn Valley log-polar derivative pixels and direction glyphs are visible',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});await page.evaluate(()=>{document.querySelector('#cfg').classList.remove('on');const F=FractalLab;F.apply({...F.clone(F.cfg),fractal:'julia',juliaPower:2,seed:{re:-1.40114689794,im:0},mode:'sens',scalarSource:'sensitivity',iter:724,polar:true,logPolar:true,bottcher:false,clean:false,logDomain:'fundamental',logOuter:Math.log(.02),logSpan:3,logAngleSpan:Math.PI/2},{cx:0,cy:0,w:.04,a:Math.PI/4});});await page.waitForFunction(()=>FractalLab.settled(),null,{timeout:60000});for(const m of ['sgrad','shess']){await page.evaluate(m=>setMode(m),m);await page.waitForFunction(()=>FractalLab.settled(),null,{timeout:60000});const pixels=await page.evaluate(m=>{const img=base.imgs[0],p=img.getContext('2d').getImageData(0,0,img.width,img.height).data;let lit=0;for(let i=0;i<p.length;i+=4)if(Math.max(p[i],p[i+1],p[i+2])>20)lit++;return {lit,total:img.width*img.height,valid:base.g['derivativeDisplay:'+m]?.valid};},m);assert.ok(pixels.valid>0&&pixels.lit>pixels.total*.05,JSON.stringify(pixels));}await page.evaluate(()=>{setMode('sens');vectorOverlay.enabled=true;vectorOverlay.source='valley';draw();});assert.ok(await page.evaluate(()=>vectorOverlay.lastLogCount>0));}finally{await browser.close();}});

test('Explore selects the actual Mandelbrot parameter plane and clears Julia render state',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
  await openFamilies(page);await page.locator('#familyLanding [data-space=mandelbrot]').click();
  assert.deepEqual(await page.evaluate(()=>({fractal:cfg.fractal,kind:eng.kind,cx:view.cx,polar:cfg.polar})),{fractal:'mandelbrot',kind:0,cx:-.75,polar:false});
  await page.waitForFunction(()=>FractalLab.settled()&&base?.kind===0&&base.pw===2);
  const samples=await page.evaluate(()=>[0,-1,.6].map(re=>{const [x,y]=FractalLab.toScreen(re,0);return base.T[Math.floor(y)*base.W+Math.floor(x)]===NO;}));
  assert.deepEqual(samples,[true,true,false]);
  const layers=page.getByRole('button',{name:'Layers',exact:true});
  await layers.click();
  const toggle=page.locator('#juliaAlbumMarkers');
  assert.equal(await toggle.isChecked(),true);
  const before=await page.evaluate(()=>({mode:cfg.mode,camera:{...view}}));
  const records=await page.evaluate(()=>JuliaAlbumMarkers.load());
  assert.ok(records.length>=53);
  assert.equal(await page.locator('#julia-lens').isVisible(),false);
  const diamond=()=>{draw(true);const [x,y]=toScreen(0,0);return Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data).slice(0,3).join(',');};
  await page.waitForFunction(diamond=>{draw(true);const [x,y]=toScreen(0,0);return Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data).slice(0,3).join(',')===diamond;},'255,229,163');
  assert.deepEqual(await page.evaluate(()=>({mode:cfg.mode,camera:{...view}})),before);
  const snapped=await page.evaluate(()=>{const [x,y]=toScreen(-1,0);pin=null;placePin(x+8*DPR,y);return [pin.re,pin.im];});
  assert.deepEqual(snapped,[-1,0]);
  const accumulation=await page.evaluate(()=>{const c=FeigenbaumDirections.center,[x,y]=toScreen(c,0);const q=JuliaAlbumMarkers.snap(x/DPR,y/DPR,cfg,(re,im)=>spots(re,im));return q?.re;});
  assert.equal(accumulation,-1.4011551890920506);
  await toggle.uncheck();
  const unsnapped=await page.evaluate(()=>{const [x,y]=toScreen(-1,0);pin=null;placePin(x+8*DPR,y);return pin.re;});
  assert.notEqual(unsnapped,-1);
  await page.evaluate(()=>{pin=null;});
  assert.notEqual(await page.evaluate(diamond),'255,229,163');
  await toggle.check();
  assert.equal(await page.evaluate(diamond),'255,229,163');
  assert.notEqual(await page.evaluate(()=>{draw(false);const [x,y]=toScreen(0,0);return Array.from(ctx.getImageData(Math.round(x),Math.round(y),1,1).data).slice(0,3).join(',');}),'255,229,163');
  await layers.click();
  await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(cfg),fractal:'julia',seed:{re:0,im:0},mode:'escape'},{cx:0,cy:0,w:3.5,a:0});});
  await layers.click();
  // the same switch now belongs to the Julia set: its own axes and cycle, not the Mandelbrot centres
  assert.match(await page.locator('#independent-overlays label').filter({has:toggle}).textContent(),/axes \+ attracting cycle/);
  assert.notEqual(await page.evaluate(diamond),'255,229,163');

  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('clean family launcher opens existing spaces without altering viewer layers',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
  for(const [id,mode] of [['mandelbrot','escape'],['multibrot','escape'],['julia','escape'],['expparam','xperiodic'],['exponential','xexplore'],['carpet','construction'],['zeta','ridges'],['feigenbaumfp','ufpoutcome'],['feigenbaum4fp','ufpoutcome'],['feigenbaum6fp','ufpoutcome'],['feigenbaum12fp','ufpoutcome'],['gskfp','ufpoutcome']]){
   await page.goto(url,{waitUntil:'load'});
   // The launcher must expose one entry per family in the intended order.
   const rows=await page.locator('#familyLanding [data-family]').evaluateAll(es=>es.map(e=>e.dataset.family));
   assert.deepEqual(rows.slice(0,3),['polynomial','universality','modular']);
   const expected=await page.evaluate(()=>AtlasSpaces.SPACES.filter(s=>s.lab).map(s=>s.lab).sort());
   assert.deepEqual([...rows].sort(),expected);
   assert.deepEqual(await page.locator('#cfg .landing-section[open]').evaluateAll(es=>es.map(e=>e.id)),['landing-expeditions']);
   assert.equal(await page.locator('#coordPicker').isVisible(),false);
   assert.equal(await page.locator('#gMode').isVisible(),false);
   assert.equal(await page.locator('#gPal').isVisible(),false);
   assert.equal(await page.locator('#advancedSetup').isVisible(),false);   // the launcher hides Advanced setup; the Atlas link sits in the landing
   assert.equal(await page.locator('#atlas-entry').getAttribute('href'),'../mathematical-atlas/');
   assert.deepEqual(await page.locator('#familyLanding > :visible').evaluateAll(es=>es.map(e=>e.id)),['landingExplore','multibrot-start','atlas-entry','all-families']);
   assert.equal(await page.locator('#gFractal').isVisible(),false);
   const fixed=mode==='ufpoutcome';
   await openFamilies(page);await page.locator('#familyLanding [data-space="'+(fixed?'universality':id)+'"]').click();
   if(fixed)await page.locator('#systemPicker [data-fixed="'+id+'"]').click();
   if(['julia','multibrot','exponential'].includes(id))await page.getByRole('button',{name:'Open default →'}).click();
   assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,document.querySelector('#cfg').classList.contains('on')]),[id,mode,false]);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('family picker: album named sets, custom systems and computed previews',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
  await page.goto(url);await openFamilies(page);
  await page.waitForFunction(()=>document.querySelectorAll('#familyLanding [data-space]:not([data-space=universality]) canvas[data-ready=true]').length===10);
  await openFamilies(page);await page.locator('#familyLanding [data-space=julia]').click();
  await page.getByLabel('Search named sets').fill('Basilica');
  await page.getByLabel('Cycle length filter').selectOption('2');
  await page.getByLabel('Named Julia set').selectOption('comb:p2-1-2');
  await page.getByRole('button',{name:'Open selected →'}).click();
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.seed.re,cfg.juliaPower]),['julia',-1,2]);
  await page.goto(url);await openFamilies(page);await page.locator('#familyLanding [data-space=exponential]').click();
  await page.locator('#systemPicker summary').click();await page.getByLabel('Parameter λ',{exact:true}).fill('0.5 + 0.25i');
  await page.getByRole('button',{name:'Open custom →'}).click();
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.expLambda.re,cfg.expLambda.im]),['exponential',.5,.25]);
  await page.goto(url);await openFamilies(page);await page.locator('#familyLanding [data-space=expparam]').click();
  assert.equal(await page.evaluate(()=>cfg.expBoundary),false);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});


test('Relative exponent is restricted to the Composition dynamical plane',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/#f=compositionparam&m=fperiod&kp=.5,0');
    await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='compositionparam');
    assert.equal(await page.evaluate(()=>setCoord({...cfg},'relative-minus')),false);
  }finally{await browser.close();}
});

expeditionTest(["scenario-two-three"],'scenario deep link prepares native expedition without separate player',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/?scenario=boundary',{waitUntil:'load'});
  assert.deepEqual(errors,[],'deep-link initialization must not throw');
  const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());
  assert.equal(cp?.mode,'scenario-two-three');assert.equal(cp.scenario.id,'boundary');
  assert.equal(await page.locator('#native-recall-dock').count(),0);
  assert.ok(await page.locator('[data-expedition="scenario-two-three"][data-added-at][data-display-index]').count());
  assert.equal(await page.evaluate(()=>window.birthPrepareStepPreview()),true);
  const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:60000});
  await ready(0);const initial=await page.evaluate(()=>({...FractalLab.cfg.seed}));
  await page.locator('#birth-step-preview').getByRole('button',{name:'Next step →'}).click();await ready(1);
  assert.notDeepEqual(await page.evaluate(()=>({...FractalLab.cfg.seed})),initial);
  await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);
  assert.deepEqual(await page.evaluate(()=>({...FractalLab.cfg.seed})),initial);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('universal geometry opens directly in native Lab from album',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/julia-album/?view=universality');
  await page.locator('[data-polynomial="quadratic-tripling-upper"]').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='universality');
  assert.deepEqual(await page.evaluate(()=>[cfg.fk.universality.model,cfg.mode,cfg.iter]),['quadratic-tripling-upper','ugeometry',81]);
  await page.reload();await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='universality');
  assert.equal(await page.evaluate(()=>cfg.fk.universality.model),'quadratic-tripling-upper');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('return contour overlay follows native camera without replacing Julia layer',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 await openExpedition(page,'[data-expedition=birth]');await page.locator('#useCfg').click();
 await page.evaluate(()=>FractalLab.apply({...FractalLab.clone(cfg),fractal:'julia',juliaPower:2,seed:{re:-1.4011551890920506,im:0},mode:'waves',iter:40,polar:false,bottcher:false,clean:false},{cx:0,cy:0,w:.008,a:0}));
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.equal(await page.locator('#returnContoursReal').isChecked(),false);await page.locator('#returnContoursAuto').check();await page.locator('#returnContoursReal').check();await page.locator('#returnContoursImag').check();
 await page.waitForFunction(()=>{const s=ReturnContourOverlay.status();return s.ready&&s.real>0&&s.imag>0;});const n=await page.evaluate(()=>ReturnContourOverlay.status().N);
 await page.evaluate(()=>FractalLab.apply(FractalLab.clone(cfg),{cx:0,cy:0,w:.0032,a:Math.PI/4}));
 await page.waitForFunction(n=>{const s=ReturnContourOverlay.status();return s.ready&&s.N>n&&s.real>0&&s.imag>0;},n);
 assert.equal(await page.evaluate(()=>cfg.mode),'waves');assert.ok(Math.abs(await page.evaluate(()=>view.a)-Math.PI/4)<1e-12);
 await page.locator('#returnContoursAuto').uncheck();
 await page.evaluate(()=>{const c=FractalLab.clone(cfg);c.returnMap={c:{...c.seed},degree:2,period:4,scale:{re:.16,im:0}};FractalLab.apply(c,{cx:0,cy:0,w:3,a:0});});
 await page.waitForFunction(()=>{const s=ReturnContourOverlay.status();return s.ready&&s.N===4&&s.realEnabled&&s.imagEnabled;});
 await page.evaluate(()=>setMode('none'));
 assert.equal(await page.evaluate(()=>cfg.mode),'none');
 await page.evaluate(()=>{const c=FractalLab.clone(cfg);c.returnMap={...c.returnMap,period:8,scale:{re:-.064,im:0}};FractalLab.apply(c,{...view});});
 await page.waitForFunction(()=>{const s=ReturnContourOverlay.status();return s.ready&&s.N===8&&s.realEnabled&&s.imagEnabled;});
 // Selection persists across return levels and a base change; the other switch is independent.
 await page.locator('#returnContoursReal').uncheck();assert.equal(await page.evaluate(()=>ReturnContourOverlay.status().imagEnabled),true);
 await page.locator('#returnContoursImag').uncheck();assert.equal(await page.evaluate(()=>ReturnContourOverlay.status().enabled),false);
 await page.waitForFunction(()=>location.hash.includes('rc=0')&&location.hash.includes('m=none'));
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('native time dock preserves budget and settles exact frames on mobile',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/#f=mandelbrot&m=escape&it=32&x=-0.5&y=0&w=3.4',{waitUntil:'load'});
  await page.waitForFunction(()=>settled()&&window.labTime.supported());
  const before=await page.evaluate(()=>({cfg:JSON.stringify(cfg),hash:currentLinkHash(),pixels:Array.from(base.T)}));
  await page.getByRole('button',{name:'Tools',exact:true}).click();
  await page.getByRole('button',{name:'Time',exact:true}).click();
  const dock=page.locator('#lab-time-controls');
  await dock.waitFor({state:'visible'});
  await dock.getByRole('button',{name:'Zero',exact:true}).click();
  await page.waitForFunction(()=>window.labTime.state()?.rendered===0&&!window.labTime.state()?.pending);
  assert.equal(await page.evaluate(()=>base.T.every(x=>x===65535)),true);
  await dock.getByRole('button',{name:'Next time'}).click();
  await page.waitForFunction(()=>window.labTime.state()?.rendered===1&&!window.labTime.state()?.pending);
  await dock.getByRole('button',{name:'Final',exact:true}).click();
  await page.waitForFunction(()=>window.labTime.state()?.rendered===32&&!window.labTime.state()?.pending);
  assert.deepEqual(await page.evaluate(()=>Array.from(base.T)),before.pixels);
  await dock.getByRole('button',{name:'Exit time'}).click();
  await page.waitForFunction(()=>settled()&&!window.labTime.state());
  assert.deepEqual(await page.evaluate(()=>({cfg:JSON.stringify(cfg),hash:currentLinkHash(),pixels:Array.from(base.T)})),before);
  assert.equal(await dock.isVisible(),false);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('native time dock Auto and large-seed Julia preserve intermediate frames and latest request',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
 for(const hash of ['#f=mandelbrot&m=escape&it=0&x=-0.743643887037151&y=0.13182590420533&w=0.0001','#f=julia&jp=2&c=-2.3,0.4&m=escape&it=400&x=0&y=0&w=6']){
  const page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/'+hash,{waitUntil:'load'});
   await page.waitForFunction(()=>settled()&&window.labTime.supported()&&location.hash===currentLinkHash());
   const initial=await page.evaluate(()=>{window.timeTestReference={T:base.T.slice(),F:base.F.slice()};return {N:cur.maxIt,cfg:JSON.stringify(cfg),view:JSON.stringify(view),hash:location.hash,lastMin,boost}});
   await page.getByRole('button',{name:'Tools',exact:true}).click();
   await page.getByRole('button',{name:'Time',exact:true}).click();
   const dock=page.locator('#lab-time-controls');await dock.waitFor({state:'visible'});
   assert.equal(await dock.evaluate(e=>[...e.querySelectorAll('button,input')].every(x=>x.getBoundingClientRect().height>=44)),true);
   assert.equal(await dock.locator('output').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
   for(const t of [0,1,2,7,Math.floor(initial.N/2),initial.N-1,initial.N]){
    await page.evaluate(t=>window.labTime.request(t),t);
    await page.waitForFunction(t=>window.labTime.state()?.rendered===t&&!window.labTime.state()?.pending,t);
    assert.equal(await page.evaluate(t=>{const r=window.timeTestReference;return base.T.every((v,i)=>v===(r.T[i]<=t?r.T[i]:65535)&&base.F[i]===(r.T[i]<=t?r.F[i]:0));},t),true,'raw T/F equivalence at '+t);
    assert.equal(await page.evaluate(()=>location.hash),initial.hash);
   }
   await page.evaluate(()=>{for(let j=0;j<40;j++)window.labTime.request((j*29)%window.labTime.state().budget);window.labTime.request(13);});
   await page.waitForFunction(()=>window.labTime.state()?.rendered===13&&!window.labTime.state()?.pending);
   assert.equal(await page.evaluate(()=>{const r=window.timeTestReference;return base.T.every((v,i)=>v===(r.T[i]<=13?r.T[i]:65535)&&base.F[i]===(r.T[i]<=13?r.F[i]:0));}),true);
   await dock.getByRole('button',{name:'Exit time'}).click();
   await page.waitForFunction(()=>settled()&&!window.labTime.state());
   assert.deepEqual(await page.evaluate(()=>({N:cur.maxIt,cfg:JSON.stringify(cfg),view:JSON.stringify(view),hash:location.hash,lastMin,boost})),initial);
   assert.equal(await page.evaluate(()=>base.T.every((v,i)=>v===window.timeTestReference.T[i]&&base.F[i]===window.timeTestReference.F[i])),true);
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 }finally{await browser.close();}
});

test('native time dock exponential planes preserve final worker buffers',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
 for(const hash of ['#f=exponential&ef=centered&el=0,1&m=xexplore&it=16&x=0&y=0&w=4','#f=exponential&ef=classical&el=1,0&m=xclass&it=16&x=1&y=0&w=12','#f=expparam&m=xperiodic&it=16&x=0&y=0&w=8']){
  const page=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/'+hash,{waitUntil:'load'});
   await page.waitForFunction(()=>settled()&&window.labTime.supported());
   const before=await page.evaluate(()=>({N:cur.maxIt,cfg:JSON.stringify(cfg),T:Array.from(base.T),K:Array.from(base.K),Pd:Array.from(base.Pd)}));
   await page.getByRole('button',{name:'Tools',exact:true}).click();
   await page.getByRole('button',{name:'Time',exact:true}).click();
   for(const t of [0,1,before.N]){
    await page.evaluate(t=>window.labTime.request(t),t);
    await page.waitForFunction(t=>window.labTime.state()?.rendered===t&&!window.labTime.state()?.pending,t);
    assert.equal(await page.evaluate(()=>!!base.K&&!!base.Pd&&!!base.X),true);
   }
   assert.deepEqual(await page.evaluate(()=>({N:cur.maxIt,cfg:JSON.stringify(cfg),T:Array.from(base.T),K:Array.from(base.K),Pd:Array.from(base.Pd)})),before);
   await page.locator('#lab-time-controls').getByRole('button',{name:'Exit time'}).click();
   await page.waitForFunction(()=>settled()&&!window.labTime.state());
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 }finally{await browser.close();}
});

expeditionTest(["fibonacci-flowers-entry"],'Fibonacci flower deep link prepares and reverses native checkpoints',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/?scenario=fibonacci-flowers',{waitUntil:'load'});const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());assert.deepEqual(errors,[]);assert.equal(cp.scenario.id,'fibonacci-flowers');assert.equal(cp.cfg.mode,'ridges');assert.equal(cp.scenario.frames[0].q,2);assert.equal(await page.evaluate(()=>window.birthPrepareStepPreview()),true);const ready=n=>page.waitForFunction(n=>{const s=window.birthExpeditionStatus();return s.manualStep&&!s.stepPending&&s.step===n;},n,{timeout:25000});await ready(0);await page.locator('#birth-step-preview .step-next').click();await ready(1);assert.deepEqual(await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]),cp.scenario.frames[1].at);await page.locator('#birth-step-preview').getByRole('button',{name:'Previous step'}).click();await ready(0);assert.deepEqual(await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]),cp.scenario.frames[0].at);assert.deepEqual(errors,[]);}finally{await browser.close();}});

// Exercise the real scheduler and completion UI using the last two checkpoints, at a small test-only iteration budget.
expeditionTest(["fibonacci-flowers-entry"],'Fibonacci terminal preview releases the player and preserves the tenth frame',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/?scenario=fibonacci-flowers',{waitUntil:'load'});assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>window.birthGetInitialCheckpoint().scenario.id),'fibonacci-flowers');const final=await page.evaluate(()=>{const s=ScenarioEngine.scenarios.find(s=>s.id==='fibonacci-flowers');if(s.frames.length!==10||s.frames.at(-1).q!==144)throw Error('Expected ten rational checkpoints');s.frames=s.frames.slice(-2).map(f=>({...f,iterations:96}));if(!LabRecall.prepare(s.id))throw Error('Failed to prepare terminal checkpoints');return s.frames.at(-1).at;});assert.equal(await page.evaluate(()=>window.birthLaunchCheckpoint(false)),true);await page.waitForFunction(()=>window.birthExpeditionStatus().stage==='idle',{},{timeout:25000});assert.deepEqual(await page.evaluate(()=>[cfg.seed.re,cfg.seed.im]),final);assert.equal(await page.evaluate(()=>!!window.birthPreviewQuality),false);assert.equal(await page.evaluate(()=>document.body.classList.contains('clean-view')),false);assert.deepEqual(errors,[]);}finally{await browser.close();}});

test('minimap, parameter minimap and Julia preview extend beyond the classical pair',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 const go=async(patch,cam)=>{await page.evaluate(([p,cam])=>{document.querySelector('#cfg').classList.remove('on');const F=window.FractalLab;F.apply({...F.clone(F.cfg),...p},cam);},[patch,cam]);await page.waitForFunction(()=>settled(),null,{timeout:30000});};
 // Layers hosts colour, coordinates and computation; no legacy section, no vector arrows
 await go({fractal:'julia',juliaPower:2,seed:{re:-1,im:0},mode:'escape'},{cx:0,cy:0,w:3.6,a:0});
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 const layers=page.locator('#unified-panel');
 for(const id of ['#layerColour','#layerCoordinates','#layer-computation'])assert.equal(await layers.locator(id).count(),1,id);
 assert.equal(await layers.locator('#legacy-layer-controls').evaluate(e=>e.open),false);assert.equal(await page.locator('#qVector,#vectorOptions').count(),0);
 await page.getByRole('button',{name:'Layers',exact:true}).click();
 assert.equal(await page.evaluate(()=>document.getElementById('layerColour').parentElement.id),'pop','colour controls return home when Layers closes');
 // plane minimap: tap recentres without changing the zoom
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 assert.equal(await page.locator('#legacy-navigation').count(),0);
 await page.getByRole('button',{name:'Minimap · off',exact:true}).click();
 const mm=page.locator('#lab-minimap canvas');await mm.waitFor({state:'visible'});
 const w0=await page.evaluate(()=>view.w);const b=await mm.boundingBox();
 await page.mouse.click(b.x+b.width*.7,b.y+b.height*.5);await page.waitForFunction(()=>settled()&&view.cx>0.1,null,{timeout:30000});
 assert.equal(await page.evaluate(()=>view.w),w0);
 // parameter minimap in a cubic Julia set: Multibrot d = 3, tap changes c and keeps the camera
 await go({fractal:'julia',juliaPower:3,seed:{re:0,im:0},mode:'escape'},{cx:0,cy:0,w:3,a:0});
 await page.locator('#lab-minimap [data-tab=parameter]').click();
 assert.match(await page.locator('#lab-minimap .mm-note').textContent(),/Multibrot d = 3/);
 const cam=await page.evaluate(()=>({...view}));const b2=await mm.boundingBox();
 await page.mouse.click(b2.x+b2.width*.5,b2.y+b2.height*.25);await page.waitForFunction(()=>settled()&&cfg.seed.im>0.3,null,{timeout:30000});
 assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.juliaPower,{...view}]),['julia',3,cam]);
 // kernel dynamical plane: the parameter minimap edits λ of the sine family
 await go({fractal:'sine'},{cx:0,cy:0,w:6,a:0});
 await page.waitForFunction(()=>cfg.fractal==='sine'&&LabMinimap.state().parameter,null,{timeout:30000});
 const before=await page.evaluate(()=>JSON.stringify(cfg.fk.sine));
 await page.locator('#lab-minimap [data-tab=parameter]').click();const b3=await mm.boundingBox();
 await page.mouse.click(b3.x+b3.width*.62,b3.y+b3.height*.4);await page.waitForFunction(b=>settled()&&JSON.stringify(cfg.fk.sine)!==b,before,{timeout:30000});
 assert.equal(await page.evaluate(()=>cfg.fractal),'sine');
 // Multibrot: Julia preview of the pin and navigation to the degree-d Julia set and back
 await go({fractal:'multibrot',power:4,mode:'escape'},{cx:0,cy:0,w:3,a:0});
 await page.evaluate(()=>{pin={re:-.2,im:.7,d:8,r:classify(-.2,.7,eng)};JuliaLens.show(pin);});
 await page.locator('#julia-lens').waitFor({state:'visible'});
 assert.match(await page.locator('#julia-lens').innerText(),/z → z⁴ \+ c/);
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:'Open Julia at pinned c',exact:true}).click();await page.waitForFunction(()=>settled()&&cfg.fractal==='julia',null,{timeout:30000});
 assert.deepEqual(await page.evaluate(()=>[cfg.juliaPower,cfg.seed]),[4,{re:-.2,im:.7}]);
 await page.getByRole('button',{name:'Navigation',exact:true}).click();
 await page.getByRole('button',{name:'Open Multibrot (d = 4) at this c',exact:true}).click();await page.waitForFunction(()=>settled()&&cfg.fractal==='multibrot',null,{timeout:30000});
 assert.deepEqual(await page.evaluate(()=>[cfg.power,pin&&pin.re,pin&&pin.im]),[4,-.2,.7]);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('Julia picker keeps rotation resonance collapsed; landing hides Advanced setup',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/',{waitUntil:'load'});
 assert.equal(await page.locator('#advancedSetup').isVisible(),false);
 await openFamilies(page);await page.locator('#familyLanding [data-space="julia"]').click();
 const picker=page.locator('#systemPicker .resonance-picker');await picker.waitFor({state:'attached'});
 assert.equal(await picker.evaluate(e=>e.open),false);
 assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('principal stability layers and independent overlays stay organized on mobile',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
  await page.goto(url+'#f=julia&jp=2&c=0,0&m=frate&it=64&x=0&y=0&w=4');
  await page.waitForFunction(()=>settled()&&base.Rate&&base.rng.frate,{},{timeout:15000});
  assert.deepEqual(await page.evaluate(()=>base.rng.frate),[-Math.LN2,Math.LN2]);
  const layers=page.getByRole('button',{name:'Layers',exact:true});
  await layers.click();
  assert.equal(await page.locator('#principal-layers [data-layer=frate]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#independent-overlays #overlay-orbits').count(),1);
  assert.equal(await page.locator('#independent-overlays #overlay-geometry #returnContoursReal').count(),1);
  assert.equal(await page.locator('#mandel-composition-controls').count(),0);
  const camera=await page.evaluate(()=>[view.cx,view.cy,view.w]);
  await page.locator('#principal-layers [data-layer=escape]').click();
  await page.waitForFunction(()=>settled()&&cfg.mode==='escape');
  await page.locator('#principal-layers [data-layer=frate]').click();
  await page.waitForFunction(()=>settled()&&cfg.mode==='frate'&&base.Rate);
  assert.deepEqual(await page.evaluate(()=>[view.cx,view.cy,view.w]),camera);
  await page.goto(url+'#f=mandelbrot&m=mandelMultiplier&it=100&x=-.65&y=0&w=3.1');
  await page.reload();
  await page.waitForFunction(()=>settled()&&cfg.mode==='mandelMultiplier'&&base.M);
  await layers.click();
  assert.equal(await page.locator('#principal-layers [data-layer=mandelMultiplier]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#independent-overlays #mandel-composition-controls').count(),0);
  assert.equal(await page.locator('#mandel-composition-controls').evaluate(e=>e.open),false);
  await page.locator('#principal-layers [data-layer=mandelPeriod]').click();
  await page.waitForFunction(()=>settled()&&cfg.mode==='mandelPeriod'&&base.M);
  assert.equal(await page.evaluate(()=>base.mandel.mandelInterior),'period');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('Show Julia draws the critical orbit, updates the cycle readout, and supports hiding the path',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/explore/birth-of-structure-lab/#f=mandelbrot&x=-.65&y=0&w=3.8&it=80&m=escape');
  await page.waitForFunction(()=>settled());
  await page.evaluate(()=>setMandelbrotPin({re:-1,im:0}));
  await page.waitForFunction(()=>JuliaLens.buttonBox);
  const b=await page.evaluate(()=>{const b=JuliaLens.buttonBox,r=cv.getBoundingClientRect();return {x:r.left+b.x+b.w/2,y:r.top+b.y+b.h/2};});
  await page.mouse.click(b.x,b.y);
  const lens=page.locator('#julia-lens'),toggle=lens.locator('#julia-lens-critical-orbit'),fate=lens.locator('#julia-lens-orbit-fate');
  await fate.filter({hasText:'Attracting period 2 · |μ| 0'}).waitFor();
  assert.ok(await lens.isVisible());assert.ok(await toggle.isChecked());
  const gold=()=>page.evaluate(()=>{const c=document.querySelector('#julia-lens canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>230&&d[i+1]>190&&d[i+2]<180)n++;return n;});
  assert.ok(await gold()>50,'yellow critical trajectory is visible on the lens');
  await toggle.uncheck();await page.waitForFunction(()=>{const c=document.querySelector('#julia-lens canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d[3]===255&&!Array.from({length:d.length/4},(_,i)=>i*4).some(i=>d[i]>230&&d[i+1]>190&&d[i+2]<180);});
  await toggle.check();
  await page.evaluate(()=>setMandelbrotPin({re:-.125,im:.744}));
  await fate.filter({hasText:'Attracting period 3'}).waitFor();
  await page.evaluate(()=>setMandelbrotPin({re:1,im:0}));
  await fate.filter({hasText:'Critical orbit escapes'}).waitFor();
  await page.evaluate(()=>setMandelbrotPin({re:.25,im:0}));
  await fate.filter({hasText:'unresolved'}).waitFor();
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
