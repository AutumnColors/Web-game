'use strict';
/* The Universal Lab as an instrument of the Atlas: launcher, pins, pickers and saved pictures. */
const {test}=require('node:test'), assert=require('node:assert/strict'), {chromium}=require('playwright'), {openFamilies}=require('../birth-of-structure-lab/browser-catalog-helper.cjs');
const ORIGIN=(process.env.ATLAS_ORIGIN||'http://127.0.0.1:8765')+'/explore/', LAB=ORIGIN+'birth-of-structure-lab/', ATLAS=ORIGIN+'mathematical-atlas/';
async function phone(fn){ const browser=await chromium.launch({headless:true}); try{ const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}), page=await ctx.newPage(), errors=[]; page.on('pageerror',e=>errors.push(e.message)); await fn(page,ctx); assert.deepEqual(errors,[]); }finally{ await browser.close(); } }
const lab=async(page,hash)=>{ await page.goto('about:blank'); await page.goto(LAB+hash,{waitUntil:'load'}); await page.waitForFunction(()=>typeof cfg!=='undefined'&&typeof base!=='undefined'&&!!base&&AtlasStore.ready()); };
const atlas=async(page,hash)=>{ await page.goto('about:blank'); await page.goto(ATLAS+hash,{waitUntil:'load'}); await page.waitForFunction(()=>window.AtlasApp?.ready); };
const saved=page=>page.waitForFunction(()=>AtlasStore.list().some(o=>o.pins?.length));

test('the launcher is short: explore, Atlas, families; notes and duplicates are gone; nothing overflows',()=>phone(async page=>{
  await page.goto(LAB,{waitUntil:'load'});
  assert.deepEqual(await page.locator('#familyLanding > :visible').evaluateAll(e=>e.map(x=>x.id)),['landingExplore','multibrot-start','atlas-entry','all-families']);
  const top=await page.evaluate(()=>['landing-expeditions','familyLanding','landing-courses','landing-tutorials'].map(i=>document.getElementById(i).getBoundingClientRect().top)); assert.deepEqual(top,[...top].sort((a,b)=>a-b)); assert.ok(top[0]<200,'expeditions begin on the first phone screen');
  assert.equal(await page.locator('#landing-expeditions').evaluate(e=>e.open),true);
  assert.equal(await page.locator('#landing-research-notes,#landing-renormalization,#landing-album-links').count(),0);
  await openFamilies(page);
  const actual=await page.locator('#familyLanding [data-family]').evaluateAll(e=>e.map(x=>x.dataset.family));
  // Cross-check the independent Atlas registry, including Modular Worlds; no
  // duplicate magic count to update whenever a new native family is registered.
  const expected=await page.evaluate(()=>AtlasSpaces.SPACES.filter(s=>s.lab).map(s=>s.lab));
  assert.deepEqual([...actual].sort(),[...expected].sort(),'launcher has exactly one row for every Atlas family with a Lab instrument');
  assert.ok(await page.evaluate(()=>document.querySelector('#cfg').scrollWidth<=innerWidth));
  // a saved view can be reopened from here
  await page.locator('#landingExplore').click(); await page.waitForFunction(()=>!!base); await page.evaluate(()=>{ FractalLab.apply({...FractalLab.clone(cfg),fractal:'mandelbrot',mode:'escape'},{cx:-.5,cy:.25,w:.5,a:0}); LabRecall.save(); });
  await page.goto(LAB,{waitUntil:'load'}); await page.locator('#landingResume').click(); assert.deepEqual(await page.evaluate(()=>[cfg.fractal,view.cx,view.cy,view.w]),['mandelbrot',-.5,.25,.5]);
}));

test('a point pinned on the map is an Atlas object, and unpinning keeps it',()=>phone(async page=>{
  await lab(page,'#f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0&pc=-0.65,0.42'); const control=page.locator('#mandelbrot-pin-toggle'); await control.click(); assert.equal(await control.innerText(),'Unpin point'); await saved(page);
  await atlas(page,'#cat=mine'); assert.equal(await page.locator('.card').count(),1); assert.match(await page.locator('.card').innerText(),/c = −0\.65 \+ 0\.42i/);
  await page.locator('.card').first().click(); await page.getByRole('button',{name:'Unpin from the map'}).click(); await page.waitForFunction(()=>!AtlasStore.list()[0].pins); assert.equal(await page.evaluate(()=>AtlasStore.list().length),1);
  await page.getByRole('button',{name:'Pin on the map'}).click(); await saved(page);
  await lab(page,'#f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0'); await page.waitForFunction(()=>JuliaAlbumMarkers.isSaved({re:-.65,im:.42}));
  assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).filter(p=>p.personal).length),1);
  // it belongs to degree 2 only
  await lab(page,'#f=multibrot&n=3&m=escape&x=0&y=0&w=3.4&r=0'); assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved({re:-.65,im:.42})),false);
}));

test('pins stay in their own plane: fixed parameters, coefficient planes, additive λ and dynamical planes',()=>phone(async page=>{
  const pin=async(hash,p)=>{ await lab(page,hash); await page.evaluate(q=>JuliaAlbumMarkers.toggle(q),p); await page.waitForFunction(n=>AtlasStore.list().length>=n,p.n); };
  const has=async(hash,p)=>{ await lab(page,hash); return page.evaluate(q=>JuliaAlbumMarkers.isSaved(q),p); };
  await pin('#f=mcmparam&m=fescape&kp=0.1,0&kn=3&km=3&x=0&y=0&w=1.2&r=0',{re:.05,im:.02,n:1}); assert.equal(await has('#f=mcmparam&kp=0.3,0.1&kn=3&km=3&x=0&y=0&w=1.2&r=0',{re:.05,im:.02}),true); assert.equal(await has('#f=mcmparam&kp=0.1,0&kn=2&km=3&x=0&y=0&w=1.2&r=0',{re:.05,im:.02}),false);
  const poly=(k,a)=>'#f=generalparam&kp='+a+',0&kpoly=['+k+',[[-1,0],[0,0],[1,0],['+(k===3?a:.1)+',0]]]&x=0&y=0&w=1&r=0';
  await pin(poly(3,.1),{re:.3,im:0,n:2}); assert.equal(await has(poly(3,.7),{re:.3,im:0}),true,'the varied coefficient is not part of the plane'); assert.equal(await has(poly(1,.1),{re:.3,im:0}),false);
  await pin('#f=expparam&ec=add&x=0&y=0&w=8&r=0',{re:.5,im:1,n:3}); assert.equal(await has('#f=expparam&ec=mul&x=0&y=0&w=8&r=0',{re:.5,im:1}),false); assert.ok(await page.evaluate(()=>AtlasStore.list().some(o=>o.space==='exponential'&&Math.abs(Math.hypot(o.coords.lambda.re,o.coords.lambda.im)-Math.exp(.5))<1e-14)));
  await pin('#f=newton&kp=0,0.8660254037844386&x=0&y=0&w=4&r=0',{re:.2,im:.1,n:4}); assert.equal(await has('#f=newton&kp=0,0.5&x=0&y=0&w=4&r=0',{re:.2,im:.1}),false); assert.equal(await page.evaluate(()=>AtlasStore.list().find(o=>o.kind==='point').z.re),.2);
  const normalized='#f=newton&kp=0,0.8660254037844386&rk=4&rq=0,0&rs=-0.25,0&x=0&y=0&w=4&r=0';
  await pin(normalized,{re:.2,im:.1,n:5});
  const id=await page.evaluate(()=>AtlasStore.list().find(o=>o.context?.returnMap).id);
  await atlas(page,'#id='+encodeURIComponent(id));await page.locator('[data-open=dyn]').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&FamilyKernels.returnOf(cfg)?.period===4);
  assert.deepEqual(await page.evaluate(()=>[pin.re,pin.im,cfg.renorm.scale.re]),[.2,.1,-.25]);
}));

test('Save to Atlas keeps the picture, the exact view and the object, without copying built-in ones',()=>phone(async page=>{
  await lab(page,'#f=julia&jp=2&c=-1,0&m=escape&x=0.1&y=0.2&w=1.5&r=0&it=200'); await page.waitForFunction(()=>FractalLab.layers().length>0&&FractalLab.settled(),null,{timeout:60000});
  await page.getByRole('button',{name:'Picture',exact:true}).click(); await page.waitForSelector('#cap.on',{timeout:60000}); assert.equal(await page.locator('#capAlbum').isVisible(),false); await page.locator('#capAtlasSave').click(); await page.locator('#capAtlasOpen').click();
  await page.waitForFunction(()=>document.querySelector('#page h1')?.textContent==='Basilica'); await page.locator('.card img.pic').waitFor(); assert.equal(await page.evaluate(()=>AtlasStore.list().length),0);
  await page.locator('.card').getByRole('link',{name:'Open'}).click(); await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='julia'); assert.deepEqual(await page.evaluate(()=>[cfg.seed.re,view.cx,view.cy,view.w]),[-1,.1,.2,1.5]);
}));

test('an object saved in the Atlas is offered in the family picker',()=>phone(async page=>{
  await atlas(page,'#new=1&space=sine'); await page.getByLabel('Parameter λ (complex)').fill('1.1+0.3i'); await page.getByLabel('Name',{exact:true}).fill('My sine'); await page.locator('#save').click(); await page.waitForFunction(()=>AtlasStore.list().length===1);
  await page.goto(LAB,{waitUntil:'load'}); await page.waitForFunction(()=>AtlasStore.ready()); await openFamilies(page); await page.locator('#familyLanding [data-space=sine]').click(); await page.getByLabel('Named Julia set').selectOption({label:'★ My sine'}); await page.getByRole('button',{name:'Open selected →'}).click();
  assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.fk.sine.lambda.re,cfg.fk.sine.lambda.im]),['sine',1.1,.3]);
}));

test('the Lab works when the Atlas data or browser storage is missing',()=>phone(async page=>{
  await page.route('**/shared/atlas/{sources,data}/**',r=>r.abort()); await page.addInitScript(()=>{ Object.defineProperty(window,'indexedDB',{value:undefined}); });
  await page.goto(LAB,{waitUntil:'load'}); await openFamilies(page); await page.locator('#familyLanding [data-space=julia]').click(); await page.getByRole('button',{name:'Open default →'}).click(); assert.equal(await page.evaluate(()=>cfg.fractal),'julia');
  await page.goto('about:blank'); await page.goto(LAB+'#f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0&pc=-0.65,0.42',{waitUntil:'load'}); await page.waitForFunction(()=>typeof base!=='undefined'&&!!base); await page.locator('#mandelbrot-pin-toggle').click(); await page.waitForFunction(()=>/Could not save pin/.test(document.body.innerText)); assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved({re:-.65,im:.42})),false);
}));

test('Multibrot degrees start from the launcher and from the Atlas family',()=>phone(async page=>{
  for(const d of [3,8]){ await page.goto('about:blank'); await page.goto(LAB,{waitUntil:'load'}); await page.locator('#multibrot-start [data-degree="'+d+'"]').click(); assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.power]),['multibrot',d]); }
  await atlas(page,'#id=space:unicritical'); await page.locator('[data-open=param5]').click(); await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='multibrot'); assert.equal(await page.evaluate(()=>cfg.power),5);
}));

test('the Lab defines no coefficients: the picker and Fractal controls lead to the Atlas',()=>phone(async page=>{
  await page.goto(LAB,{waitUntil:'load'}); await openFamilies(page); await page.locator('#familyLanding [data-space=general]').click(); assert.equal(await page.locator('#systemPicker form').count(),0);
  await page.locator('#createInAtlas').click(); await page.waitForFunction(()=>document.querySelector('#page h1')?.textContent==='Edit a polynomial'); assert.equal(await page.getByLabel('Coefficient a3').inputValue(),'-0.1');
}));

test('McMullen c-plane: pin, save, reopen and compare planes keep the same map; old ambiguous pins are explained',()=>phone(async page=>{
  const L='&kn=3&km=2&x=0&y=0&w=4&r=0', cPlane='#f=mcmparam&kp=0.1,0&kmc=0,0'+L, lPlane='#f=mcmparam&kp=0.1,0'+L, at={re:-1,im:0};
  const has=async hash=>{ await lab(page,hash); return page.evaluate(q=>JuliaAlbumMarkers.isSaved(q),at); };
  await lab(page,cPlane); await page.evaluate(q=>JuliaAlbumMarkers.toggle(q),at); await saved(page);
  const o=await page.evaluate(()=>AtlasStore.list()[0]); assert.deepEqual(o.coords,{n:3,m:2,lambda:{re:.1,im:0},c:{re:-1,im:0}}); assert.match(o.title,/\+ c · .*c = −1/);
  assert.equal(await has(cPlane),true); assert.equal(await has(lPlane),false); assert.equal(await has(cPlane.replace('kp=0.1','kp=0.2')),false);
  await atlas(page,'#id='+o.id); assert.match(await page.locator('.facts').first().innerText(),/Added constant c/); assert.equal(await page.locator('#history-note').count(),0);
  const [dyn,param]=await Promise.all(['dyn','param'].map(id=>page.locator('[data-open="'+id+'"]').getAttribute('href')));
  for(const href of [dyn,param]){ await lab(page,href.slice(href.indexOf('#'))); assert.deepEqual(await page.evaluate(()=>{ const p=pin&&cfg.fractal==='mcmparam'?{re:pin.re,im:pin.im}:undefined; return AtlasLinks.fromConfig(cfg,p).coords; }),o.coords); }
  assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved({re:-1,im:0})),true);
  // the same picture-panel path that saves from the dynamical plane
  await lab(page,dyn.slice(dyn.indexOf('#'))); assert.deepEqual(await page.evaluate(()=>AtlasLinks.fromConfig(clone(cfg),null).coords),o.coords);
  // a record from the faulty version, written directly as it was then
  await page.evaluate(()=>new Promise((ok,no)=>{ const r=indexedDB.open('mathematical-atlas-v1'); r.onsuccess=()=>{ const tx=r.result.transaction('objects','readwrite'), t='2026-12-30T11:00:00.000Z'; tx.objectStore('objects').put({schemaVersion:1,id:'user:old',kind:'system',category:'systems',space:'mcmullen',title:'Old pin',coords:{n:3,m:2,lambda:{re:-1,im:0}},origin:'user',status:'unclassified',created:t,updated:t,pins:[{plane:'mcmullen|n=3|m=2',re:-1,im:0}]}); tx.oncomplete=()=>{ r.result.close(); ok(); }; tx.onerror=no; }; r.onerror=no; }));
  assert.equal(await has(lPlane),false,'an ambiguous pin is not shown as λ');
  await atlas(page,'#id=user:old'); assert.match(await page.locator('#history-note').innerText(),/cannot say which/); assert.equal(await page.getByRole('button',{name:/^Unpin saved plane/}).count(),1);
  assert.deepEqual(await page.evaluate(()=>AtlasStore.get('user:old').coords),{n:3,m:2,lambda:{re:-1,im:0}});
}));

test('McMullen important points and magnets follow the selected parameter slice',()=>phone(async page=>{
  await lab(page,'#f=mcmparam&kp=0.1,0&kn=3&km=3&x=0&y=0&w=1.2&r=0');
  const result=await page.evaluate(()=>{
    const lambda=clone(cfg),translated=clone(cfg);
    Object.assign(translated.fk.mcmullen,{slice:'c',c:{re:0,im:0}});
    const points=c=>JuliaAlbumMarkers.overviewItems(c).filter(p=>!p.personal);
    const initial=points(lambda),target=initial.find(p=>p.accumulation);
    const empty=points(translated);
    const snapped=target&&JuliaAlbumMarkers.snapWorld(target.re+1e-8,target.im,translated,1e8);
    translated.fk.mcmullen.lambda={re:.2,im:.1};
    const changed=points(translated);
    const restored=points(lambda);
    return {initial:initial.map(p=>[p.re,p.im]),target:!!target,empty,changed,snapped,restored:restored.map(p=>[p.re,p.im])};
  });
  assert.ok(result.target&&result.initial.length>0);
  assert.deepEqual(result.empty,[]);assert.deepEqual(result.changed,[]);
  assert.equal(result.snapped,null,'no magnetic target in the c slice');
  assert.deepEqual(result.restored,result.initial);
}));

test('Laurent family configuration opens either plane, saves exact coefficients and keeps presets',()=>phone(async page=>{
  await atlas(page,'#id=space:laurent');
  const defaultLinks=await page.locator('.opens [data-open]').evaluateAll(a=>a.map(x=>x.getAttribute('href')));
  assert.ok(defaultLinks.some(h=>h.includes('f=laurentparam'))&&defaultLinks.some(h=>h.includes('f=laurent&')));
  const presets=await page.locator('.grid [data-id]').evaluateAll(a=>a.map(x=>x.dataset.id));
  assert.ok(presets.length>=4);
  await page.getByRole('link',{name:/Configure family/}).click();
  await page.getByRole('heading',{name:'Configure Laurent family'}).waitFor();
  const field=k=>page.locator('[data-key="'+k+'"] input');
  await field('n').fill('3');
  // Both events may be delivered for one fragment navigation. Preserve the draft.
  await page.evaluate(()=>{window.dispatchEvent(new PopStateEvent('popstate',{state:history.state}));window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL:location.href,newURL:location.href}));});
  assert.equal(await field('n').inputValue(),'3','duplicate navigation events must not reset an edited Laurent coefficient');
  await field('m').fill('2');
  await field('a').fill('0.8+0.2i'); await field('b').fill('0.04-0.01i'); await field('c').fill('-0.6+0.15i');
  const coords={a:{re:.8,im:.2},b:{re:.04,im:-.01},n:3,m:2,c:{re:-.6,im:.15}};
  const readLinks=()=>Promise.all(['dyn','param'].map(id=>page.locator('[data-open="'+id+'"]').getAttribute('href')));
  const [dyn,param]=await readLinks();
  const expected=await page.evaluate(coords=>AtlasLinks.links({kind:'system',space:'laurent',coords}).slice(0,2).map(l=>l.url),coords);
  assert.deepEqual([dyn,param],expected);
  assert.equal(await page.evaluate(()=>AtlasStore.list().length),0,'opening does not require saving');
  await field('n').fill('0'); assert.equal(await page.locator('#explore,#save,[data-open=param]').count(),0);
  await field('n').fill('3');
  await page.getByLabel('Name',{exact:true}).fill('Custom Laurent');
  await page.getByRole('button',{name:'Save to Atlas'}).click();
  await page.getByRole('heading',{name:'Custom Laurent'}).waitFor();
  const saved=await page.evaluate(()=>AtlasStore.list().find(o=>o.title==='Custom Laurent'));
  assert.deepEqual(saved.coords,coords);
  assert.deepEqual(await readLinks(),[dyn,param]);
  await atlas(page,'#id='+saved.id);
  await page.getByRole('link',{name:/Configure a variation/}).click();
  await page.getByRole('heading',{name:'Variation of Custom Laurent'}).waitFor();
  assert.equal(await field('n').inputValue(),'3');
  assert.deepEqual(await readLinks(),[dyn,param]);
  for(const [href,space] of [[dyn,'laurent'],[param,'laurentparam']]){
    await lab(page,href.slice(href.indexOf('#')));
    assert.equal(await page.evaluate(()=>cfg.fractal),space);
    assert.deepEqual(await page.evaluate(()=>AtlasLinks.fromConfig(cfg,cfg.fractal==='laurentparam'?{re:pin.re,im:pin.im}:null).coords),coords);
  }
  await atlas(page,'#id=space:laurent');
  assert.deepEqual(await page.locator('.opens [data-open]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),defaultLinks);
  for(const id of presets)assert.equal(await page.locator('.grid [data-id="'+id+'"]').count(),1);
}));

test('Atlas configuration opens the viewer directly and one viewer Back restores the Atlas route',()=>phone(async page=>{
  await atlas(page,'#id=space:laurent');
  await page.locator('#configure-laurent').click();
  await page.getByRole('heading',{name:'Configure Laurent family'}).waitFor();
  const origin=page.url();
  await page.locator('#explore').click();
  await page.waitForFunction(()=>typeof cfg!=='undefined'&&cfg.fractal==='laurent'&&!document.getElementById('cfg').classList.contains('on'));
  const back=page.locator('#birth-end-expedition');
  assert.equal(await back.getAttribute('aria-label'),'Back to Atlas');
  await back.click();
  await page.waitForURL(origin);
  await page.getByRole('heading',{name:'Configure Laurent family'}).waitFor();
}));
