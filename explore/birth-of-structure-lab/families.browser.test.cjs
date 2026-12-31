const {expeditionTest,openFamilies}=require('./browser-catalog-helper.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
/* The five kernel families in the complete workflow: landing card → configuration step (album named sets,
   mathematical presets, custom) → viewer layers incl. sensitivity and regions → probe a parameter → preview →
   full dynamical viewer → parameter plane → album and back, deep links and reload. Mobile viewport. */
const BASE='http://127.0.0.1:8765/explore/';
const settle=page=>page.waitForFunction(()=>typeof settled==='function'&&settled(),null,{timeout:120000});
const FAMILIES=[
  {id:'feignewton',param:'feignewtonparam',dyn:'feignewton',preset:'Ordinary Newton',custom:['Relaxation λ','0.8'],probe:{re:1,im:0},probeState:3},
  {id:'rational',param:'rationalparam',dyn:'rational',preset:'Basilica · b = 0',custom:['Family parameter b','0.1+0.02i'],probe:{re:0,im:0},probeState:2,planePreset:true},
  {id:'joukowski',param:'joukowskiparam',dyn:'joukowski',preset:'+1 superattracting fixed point',custom:['Parameter c','0.3+0.4i'],probe:{re:-1,im:0},probeState:2,planePreset:true},
  {id:'anti',param:'antiparam',dyn:'anti',preset:'Tricorn · Basilica orbit',custom:['Parameter c','-0.4'],probe:{re:-1,im:0},probeState:2,planePreset:true},
  {id:'cubic',param:'cubicparam',dyn:'cubic',preset:'Symmetric critical period two',custom:['Parameter a','0.5'],probe:{re:-1.5,im:0},probeState:2},
  {id:'sine',param:'sineparam',dyn:'sine',preset:'Critical point π/2 fixed',custom:['Parameter λ','0.5'],probe:{re:0.5,im:0},probeState:2},
  {id:'mcmullen',param:'mcmparam',dyn:'mcmullen',preset:'Cantor circles · λ = −0.01',custom:['Parameter λ','-0.02+0.01i'],probe:{re:0.125,im:0},probeState:2,planePreset:true},
  {id:'tangent',param:'tanparam',dyn:'tangent',preset:'Julia set = real line · λ = 2',custom:['Parameter λ','0.5'],probe:{re:0.5,im:0},probeState:2},
  {id:'newton',param:'newtonparam',dyn:'newton',preset:'z³ − 1 · λ = i√3/2',custom:['Parameter λ (roots 1, −½ ± λ)','0.3+0.4i'],probe:{re:0.3,im:0.4},probeState:3},
  {id:'moonshine',param:'moonparam',dyn:'moonshine',preset:'Moonshine · C = 744',custom:['Target C','750'],probe:{re:744,im:0},probeState:3,planePreset:true},
  {id:'elliptic',param:'ellparam',dyn:'elliptic',preset:'Square · critical fixed point',custom:['Parameter c','0.2'],probe:{re:-0.7187964545050944,im:0},probeState:2,planePreset:true}
];

for(const F of FAMILIES) test(F.id+' family: landing, configuration, layers, sensitivity, probe, preview, full viewer, album and links',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const url=BASE+'birth-of-structure-lab/';
    // landing card: family name, compact formula, computed parameter and dynamical previews
    await page.goto(url,{waitUntil:'load'});
    const row=page.locator('#familyLanding [data-family="'+F.id+'"]');
    await openFamilies(page);await row.scrollIntoViewIfNeeded();
    await page.waitForFunction(id=>[...document.querySelectorAll('#familyLanding [data-family="'+id+'"] canvas')].every(c=>c.dataset.ready==='true'),F.id,{timeout:20000});
    assert.equal(await row.locator('[data-space]').count(),2);
    assert.ok((await row.locator('.family-heading').textContent()).length>3);
    const painted=await page.evaluate(id=>[...document.querySelectorAll('#familyLanding [data-family="'+id+'"] canvas')].map(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let lit=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>30)lit++;return lit;}),F.id);
    assert.ok(painted.every(n=>n>200),'computed thumbnails are drawn: '+painted);
    // dynamical space: configuration step with album named sets first, then custom
    await row.locator('[data-space="'+F.dyn+'"]').click();
    await page.waitForSelector('#systemPicker');
    await page.waitForFunction(()=>!!document.querySelector('#systemPicker select[aria-label="Named Julia set"]'),null,{timeout:20000});
    const order=await page.evaluate(()=>{const t=document.getElementById('systemPicker').innerText;return [t.indexOf('Named sets'),t.indexOf('Custom parameters')];});
    assert.ok(order[0]>=0&&order[0]<order[1],'named presets appear before custom');
    const names=await page.locator('#systemPicker select[aria-label="Named Julia set"] option').allTextContents();
    assert.ok(names.includes(F.preset),F.preset+' in '+names.join(' | '));
    await page.selectOption('#systemPicker select[aria-label="Named Julia set"]',{label:F.preset});
    await page.getByRole('button',{name:'Open selected →'}).click();
    await settle(page);
    const preset=await page.evaluate(()=>({f:cfg.fractal,cfgOn:document.getElementById('cfg').classList.contains('on'),states:[...new Set(base.K)]}));
    assert.equal(preset.f,F.dyn); assert.equal(preset.cfgOn,false); assert.ok(preset.states.length>=1);
    // every offered layer paints without recomputing the world; sensitivity and regions are available
    const layers=await page.evaluate(()=>[...document.getElementById('qMode').children].filter(b=>!b.hidden).map(b=>b._v));
    for(const m of ['waves','ridges','ridgephase','ridgemagnitude','fradius','fsph']) assert.ok(layers.includes(m),F.dyn+' offers '+m);
    assert.ok(!layers.includes('xexplore')&&!layers.includes('mandelLayers'),'unsupported layers are omitted');
    let previous=await page.evaluate(()=>cfg.mode);
    for(const m of layers){ const job=await page.evaluate(()=>cur.id); await page.evaluate(v=>setMode(v),m); await settle(page);
      const ok=await page.evaluate(v=>cfg.mode===v&&!!base.imgs[0]&&base.imgs[0].width===base.W,m); assert.ok(ok,'layer '+m+' paints');
      // a layer switch repaints the same numbers; the Lab re-renders on entering or leaving its full-field sensitivity
      // or its Green potential (setMode, unchanged behaviour) and the McMullen orbit comparison computes a second orbit
      if(await page.evaluate(([m,prev])=>OrbitHistory.isMode(m)!==OrbitHistory.isMode(prev),[m,previous]))assert.notEqual(await page.evaluate(()=>cur.id),job,'entering or leaving orbit history computes a different numeric field');
      else if(![m,previous].some(v=>['waves','potential','fdisagree','fjoukeucl','fjouksph'].includes(v))) assert.equal(await page.evaluate(()=>cur.id),job,'layer '+m+' reuses the computed orbits'); previous=m; }
    // custom configuration through Layers → Computation (former fractal controls); the old picture is not kept
    await page.evaluate(()=>setMode(SPACE_REGISTRY[cfg.fractal].defaultLayer)); await settle(page);
    const before=await page.evaluate(()=>FamilyKernels.systemKey(cfg));
    await page.getByRole('button',{name:'Layers',exact:true}).click(); await page.locator('#layer-computation > summary').click();
    await page.locator('#unified-panel').getByLabel(F.custom[0],{exact:true}).fill(F.custom[1]);
    await page.locator('#unified-panel').getByRole('button',{name:'Apply changes'}).click();
    await settle(page);
    const after=await page.evaluate(()=>({key:FamilyKernels.systemKey(cfg),job:base.job===cur.id}));
    assert.notEqual(after.key,before); assert.ok(after.job,'fresh numbers after a parameter change');
    // deep link round trip and reload
    await page.waitForFunction(()=>{ const h=readHash(location.hash); return !!h&&FamilyKernels.systemKey(h.c)===FamilyKernels.systemKey(cfg); });
    const key=after.key; await page.reload({waitUntil:'load'}); await settle(page);
    assert.equal(await page.evaluate(()=>FamilyKernels.systemKey(cfg)),key,'reload keeps the system');
    // parameter plane: open from the dynamical viewer (navigation), probe a parameter, preview, open the full viewer
    await page.evaluate(()=>FamilyUI.openParameter()); await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fractal),F.param);
    assert.ok(await page.evaluate(()=>!!pin),'the dynamical parameter is pinned in the plane');
    const [px,py]=await page.evaluate(p=>toScreen(p.re,p.im),F.probe);
    await page.evaluate(([x,y])=>{ pin=null; placePin(x,y); },[px,py]);
    const probe=await page.evaluate(()=>({kind:pin.r.kind,state:pin.r.state,text:pin.r.text}));
    assert.equal(probe.kind,'family'); assert.equal(probe.state,F.probeState,probe.text);
    await page.evaluate(()=>JuliaLens.show(pin));
    await page.waitForFunction(()=>!document.getElementById('julia-lens').hidden&&!!document.querySelector('#julia-lens [data-family-open]'),null,{timeout:20000});
    const lit=await page.evaluate(()=>{const c=document.querySelector('#julia-lens canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>20)n++;return n;});
    assert.ok(lit>500,'preview drawn: '+lit);
    await page.locator('#julia-lens [data-family-open]').click(); await settle(page);
    const full=await page.evaluate(()=>({f:cfg.fractal,p:FamilyKernels.normalized(SPACE_REGISTRY[cfg.fractal].family,cfg.fk[SPACE_REGISTRY[cfg.fractal].family])[FamilyKernels.paramKey(SPACE_REGISTRY[cfg.fractal].family)],lens:document.getElementById('julia-lens').hidden}));
    assert.equal(full.f,F.dyn); assert.ok(Math.hypot(full.p.re-F.probe.re,full.p.im-F.probe.im)<1e-9*(1+Math.hypot(F.probe.re,F.probe.im))+1e-12,'the full viewer shows the probed parameter'); assert.equal(full.lens,true);
    // Intrinsic landmarks default on; opt-in geometry remains independent.
    const defaults=await page.evaluate(()=>[...FamilyUI.selected()]);
    await page.getByRole('button',{name:'Layers'}).click();
    const marker=page.locator('#unified-panel input[data-marker]').first(),kind=await marker.getAttribute('data-marker'),was=await marker.isChecked();
    assert.equal(was,defaults.includes(kind));await marker.setChecked(!was);
    assert.equal(await page.evaluate(k=>FamilyUI.selected().has(k),kind),!was);
    await marker.setChecked(was);assert.equal(await page.evaluate(k=>FamilyUI.selected().has(k),kind),was);
    await page.getByRole('button',{name:'Close panel'}).click();
    // parameter plane from the landing: mathematical presets of the family where it has family-level settings
    await page.goto(url,{waitUntil:'load'});
    await openFamilies(page);await page.locator('#familyLanding [data-space="'+F.param+'"]').click();
    if(F.planePreset){ await page.waitForFunction(()=>!!document.querySelector('#systemPicker select[aria-label="Family preset"]'),null,{timeout:20000});
      const opts=await page.locator('#systemPicker select[aria-label="Family preset"] option').count(); assert.ok(opts>=2,'derived presets');
      await page.getByRole('button',{name:'Open preset →'}).click(); }
    await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fractal),F.param);
    assert.equal(await page.evaluate(id=>cfg.mode===FamilyKernels.SPACES[id].defaultLayer,F.param),true);
    // album: the family tab lists the entries, opens the Lab and the Lab links back to this tab
    await page.goto(BASE+'julia-album/?family='+F.id,{waitUntil:'load'});
    await page.waitForFunction(id=>document.querySelectorAll('#grid-'+id+' .sys-card').length>=4,F.id,{timeout:20000});
    assert.equal(await page.locator('#fam-'+F.id).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#polyTabs').isVisible(),false);
    const href=await page.locator('#grid-'+F.id+' .sys-card a').first().getAttribute('href');
    await page.goto(new URL(href,BASE+'julia-album/').href,{waitUntil:'load'}); await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fractal),F.dyn);
    assert.equal(await page.evaluate(()=>DYNAMICAL_FAMILIES.find(f=>f.id===SPACE_REGISTRY[cfg.fractal].family).album),'../mathematical-atlas/#space='+F.id);
    assert.deepEqual(errors,[]);
  }finally{ await browser.close(); }
});

test('existing families are unchanged by the kernel registry',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const [hash,f,mode] of [['#f=julia&c=-1,0&m=escape','julia','escape'],['#f=mandelbrot&m=sens','mandelbrot','sens'],['#f=expparam','expparam','xperiodic'],['#f=exponential&m=xclass&ef=centered&el=0,1','exponential','xclass']]){
      await page.goto('about:blank'); await page.goto(BASE+'birth-of-structure-lab/'+hash,{waitUntil:'load'}); await settle(page);
      const s=await page.evaluate(()=>({f:cfg.fractal,mode:cfg.mode,fam:!!eng.fam,Y:!!base.Y,hash:location.hash}));
      assert.equal(s.f,f); assert.equal(s.mode,mode); assert.equal(s.fam,false); assert.equal(s.Y,false); assert.ok(!/[&#]k[pnmLtsa]=/.test(s.hash),'no family keys in existing links');
      assert.equal(await page.evaluate(()=>[...document.getElementById('qMode').children].filter(b=>!b.hidden).some(b=>FamilyKernels.MODE_IDS.has(b._v))),false,'kernel layers are not offered to '+f);
    }
    assert.deepEqual(errors,[]);
  }finally{ await browser.close(); }
});


test('Composition relative coordinates restore on mobile and classify the same native point',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.goto(BASE+'birth-of-structure-lab/#f=composition&m=fperiod&kp=1.546642434541723,0&kb=-1&x=-1&y=0&w=5&r=0');
    await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='composition'&&cfg.relativeBranch===-1);
    const check=await page.evaluate(()=>({coord:coordOf(cfg),period:classify(-.75,0,eng).period,hash:currentLinkHash(),positive:FamilyKernels.relativeLift(-.75,0,1)}));
    assert.equal(check.coord,'relative-minus');assert.equal(check.period,1);assert.match(check.hash,/kb=-1/);assert.deepEqual(check.positive,[1.5,0]);
  }finally{await browser.close();}
});

expeditionTest(["composition-survival-entry"],'Survival prepares and advances through the shared expedition engine',async()=>{const browser=await chromium.launch({headless:true});try{const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(BASE+'birth-of-structure-lab/?scenario=survival',{waitUntil:'load'});const cp=await page.evaluate(()=>window.birthGetInitialCheckpoint());assert.deepEqual(errors,[]);assert.equal(cp.scenario.id,'survival');assert.equal(cp.cfg.fractal,'composition');assert.equal(cp.cfg.mode,'fdominance');assert.equal(cp.cfg.iter,1);assert.equal(await page.evaluate(()=>window.birthLaunchCheckpoint(false,true)),true);await page.waitForFunction(()=>window.birthExpeditionStatus().step===0);await page.waitForFunction(()=>FractalLab.settled());await page.locator('#birth-step-preview .step-next').click();await page.waitForFunction(()=>cfg.iter===2&&window.birthExpeditionStatus().step===1);await page.waitForFunction(()=>FractalLab.settled());await page.locator('#birth-step-preview [aria-label="Previous step"]').click();await page.waitForFunction(()=>cfg.iter===1&&window.birthExpeditionStatus().step===0);assert.deepEqual(errors,[]);}finally{await browser.close();}});

test('rational radiation preset opens at its fixed native time and scaled camera',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+'birth-of-structure-lab/',{waitUntil:'load'});
    await openFamilies(page);await page.locator('#familyLanding [data-space=rational]').click();
    await page.getByLabel('Named Julia set').selectOption({label:'Period 32 · b = 0.3 · scaled radiation'});
    await page.getByRole('button',{name:'Open selected →'}).click();
    await settle(page);
    const r=await page.evaluate(()=>({f:cfg.fractal,mode:cfg.mode,iter:cfg.iter,b:cfg.fk.rational.b.re,w:view.w,maxIt:base.maxIt}));
    assert.deepEqual([r.f,r.mode,r.iter,r.b,r.maxIt],['rational','fratsph',32,.3,32]);
    assert.ok(Math.abs(r.w-.11942236439721544)<1e-10);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('General Polynomial: the viewer shows it, the Atlas edits it, and both planes finish',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.goto(BASE+'birth-of-structure-lab/#f=general&m=escape&kp=-0.09,0&kpoly=[3,[[0,0],[0,0],[1,0],[-0.09,0]]]&x=5&y=0&w=15');
  await settle(page);
  await page.click('#poly-panel summary');
  assert.match(await page.locator('#poly-rule').textContent(),/−0\.09z³ \+ z²/);
  assert.equal(await page.locator('#poly-panel input,#poly-panel textarea').count(),0,'coefficients are not edited here');
  // the list is filled by the panel's toggle event, which follows the click
  await page.waitForFunction(()=>document.querySelectorAll('#poly-jump option').length>3);
  await page.click('#poly-switch');
  await page.waitForFunction(()=>cfg.fractal==='generalparam'&&cfg.mode==='fcriticalset');
  await settle(page);
  await page.click('#poly-switch');await page.waitForFunction(()=>cfg.fractal==='general');
  await page.click('#poly-edit');await page.waitForFunction(()=>document.querySelector('[aria-label="Coefficient a3"]')?.value==='-0.09');
  await page.getByLabel('Coefficient a3').fill('0.2i');await page.locator('#explore').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fk?.general?.coeff[3]?.[1]===.2);
 }finally{await browser.close()}
});

test('Joukowsky pole response: exact time, metric switch, slider and link on mobile',async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'birth-of-structure-lab/#f=joukowski&m=fjoukeucl&kp=0,0&x=0&y=0&w=5&r=0',{waitUntil:'load'});
  await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.iter,base.maxIt,view.cx,view.cy,view.w]),['fjoukeucl',16,16,0,0,5]);
  await page.getByRole('button',{name:'Layers',exact:true}).click();
  await page.locator('#instrument-metric').selectOption('Spherical');await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.iter,base.maxIt,view.cx,view.cy,view.w]),['fjouksph',16,16,0,0,5]);
  // choosing a measurement keeps the Layers panel open
  const slider=page.getByRole('slider',{name:'Pole response iterations'});
  await slider.scrollIntoViewIfNeeded();assert.ok(await slider.isVisible());
  await slider.fill('5');
  await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.iter,base.maxIt,document.getElementById('joukResponseTime').textContent]),[32,32,'32']);
  await page.waitForFunction(()=>location.hash.includes('it=32')&&location.hash.includes('m=fjouksph'));
  await page.reload({waitUntil:'load'});await settle(page);
  assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.iter,base.maxIt]),['fjouksph',32,32]);
  await page.evaluate(()=>setMode('fjoukbasin'));await settle(page);
  assert.equal(await page.evaluate(()=>document.getElementById('joukResponseOptions').hidden),true);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('Joukowsky exponent selection and parameter-to-Julia navigation on mobile',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+'birth-of-structure-lab/#f=joukowskiparam&kn=2&kp=-1,0&m=fjoukportrait&x=0&y=0&w=5',{waitUntil:'load'});await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fk.joukowski.n),2);
    await page.getByRole('button',{name:'Layers',exact:true}).click();await page.locator('#layer-computation > summary').click();
    await page.locator('#unified-panel').getByLabel('Exponent n (degree 2n)',{exact:true}).fill('4');
    await page.locator('#unified-panel').getByRole('button',{name:'Apply changes'}).click();await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fk.joukowski.n),4);
    assert.equal(await page.locator('#unified-panel').isVisible(),false,'Apply closes the computation panel');
    await page.evaluate(()=>{const [x,y]=toScreen(-1,0);pin=null;placePin(x,y);JuliaLens.show(pin);});
    await page.locator('#julia-lens [data-family-open]').click();await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.joukowski.n]),['joukowski',4]);
    // the link is written shortly after the view settles; reload only once it names the new plane
    await page.waitForFunction(()=>/[#&]f=joukowski&/.test(location.hash)&&/[#&]kn=4(&|$)/.test(location.hash));
    await page.reload({waitUntil:'load'});await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.joukowski.n]),['joukowski',4]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('PR smoke: Laurent: native planes, Atlas editor and one explicit research direction with camera preservation',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await page.goto(BASE+'birth-of-structure-lab/#f=laurent&kla=1,0&klb=0.03,0&kn=2&km=1&kp=-0.75,0&m=fbasin&x=.2&y=.1&w=3&r=0&it=40',{waitUntil:'load'});
    await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fractal),'laurent');
    const original=await page.evaluate(()=>({camera:{...view},params:cfg.fk.laurent}));
    await page.getByRole('button',{name:'Navigation',exact:true}).click();
    await page.locator('#laurent-research summary').click();
    await page.getByLabel('Research direction',{exact:true}).selectOption('laurent-b-strength');
    await page.getByLabel('Exactly zero (remove pole)').check();
    assert.deepEqual(await page.evaluate(()=>cfg.fk.laurent.b),{re:0,im:0});
    assert.deepEqual(await page.evaluate(()=>({...view})),original.camera);
    await page.waitForFunction(()=>location.hash.includes('rsv='));
    await page.reload({waitUntil:'load'});await settle(page);
    await page.getByRole('button',{name:'Navigation',exact:true}).click();
    await page.getByLabel('Exactly zero (remove pole)').uncheck();
    assert.deepEqual(await page.evaluate(()=>cfg.fk.laurent.b),original.params.b);
    await page.getByLabel('Research direction',{exact:true}).selectOption('laurent-a-phase');
    assert.equal(await page.locator('#laurent-research input[type=range]').count(),1);
    assert.equal(await page.getByLabel('Exactly zero (remove pole)').count(),0);
    await page.getByLabel('Coefficient phase').evaluate(e=>{e.value='.5';e.dispatchEvent(new Event('change',{bubbles:true}));});
    assert.ok(Math.abs(await page.evaluate(()=>Math.atan2(cfg.fk.laurent.a.im,cfg.fk.laurent.a.re))-.5)<.006);
    const href=await page.locator('#laurent-research').getByRole('link',{name:/^Edit coefficients in Atlas/}).getAttribute('href');
    assert.match(href,/space=laurent/);
    await page.getByRole('button',{name:'Parameter plane at this c'}).click();await settle(page);
    assert.equal(await page.evaluate(()=>cfg.fractal),'laurentparam');
    await page.goto(BASE+'mathematical-atlas/'+href.split('#')[1].replace(/^/,'#'));await page.getByLabel('Coefficient a (complex)').waitFor();
  }finally{await browser.close();}
});

test('Logarithmic families: native parameter and dynamical planes, shared layers and landmarks',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const id of ['logsine','logchirp','logarithm','logsquared']){
      await page.goto(BASE+'birth-of-structure-lab/#f='+id+'&kp=0,0&m=waves&x=0&y=0&w=4&r=0&it=24',{waitUntil:'load'});
      await settle(page);
      assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.fk[cfg.fractal].c]),[id,'waves',{re:0,im:0}]);
      if(['logarithm','logsquared'].includes(id)){
        await page.getByRole('button',{name:'Layers',exact:true}).click();
        const preimage=page.getByLabel('First preimage of branch cut',{exact:true});
        assert.equal(await preimage.isChecked(),false);
        await preimage.check();
        assert.ok(await page.evaluate(()=>FamilyUI.selected().has('branch-cut-preimage')));
        await preimage.uncheck();
        await page.getByRole('button',{name:'Close panel'}).click();
      }
      await page.getByRole('button',{name:'Navigation',exact:true}).click();
      await page.getByRole('button',{name:'Parameter plane at this c'}).click();
      await settle(page);
      assert.equal(await page.evaluate(()=>cfg.fractal),id+'param');
      assert.ok(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).some(p=>p.re===0&&p.im===0)));
      await page.goto(BASE+'mathematical-atlas/#id=space:'+id,{waitUntil:'load'});
      await page.waitForFunction(()=>window.AtlasApp?.ready);
      assert.match(await page.locator('[data-open=param]').getAttribute('href'),new RegExp('f='+id+'param'));
      assert.match(await page.locator('[data-open=dyn]').getAttribute('href'),new RegExp('f='+id));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('Scale-study collection: mobile Atlas, native planes, parameter magnets and shared layers',async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const ids=['competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision'];
    await page.goto(BASE+'mathematical-atlas/#cat=non-renormalizable');
    await page.waitForFunction(()=>window.AtlasApp?.ready);
    assert.equal(await page.locator('#cats [data-cat=non-renormalizable]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.locator('#list [data-id]').evaluateAll(es=>es.map(e=>e.dataset.id)),['logarithm','logsquared','logsine','logchirp',...ids,'expinversion'].map(id=>'space:'+id));
    for(const id of ids){
      await page.goto(BASE+'mathematical-atlas/#id=space:'+id);
      await page.waitForFunction(()=>window.AtlasApp?.ready);
      assert.match(await page.locator('[data-open=param]').getAttribute('href'),new RegExp('f='+id+'param'));
      assert.match(await page.locator('[data-open=dyn]').getAttribute('href'),new RegExp('f='+id+'(?:&|$)'));
      await page.goto(BASE+'birth-of-structure-lab/#f='+id+'&kp=0,0&m=waves&x=0&y=0&w=4&r=0&it=24');
      await settle(page);
      assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode]),[id,'waves']);
      await page.getByRole('button',{name:'Navigation',exact:true}).click();
      await page.getByRole('button',{name:'Parameter plane at this c'}).click();
      await settle(page);
      assert.equal(await page.evaluate(()=>cfg.fractal),id+'param');
      assert.ok(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).length>=4));
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
