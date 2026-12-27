const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const BASE='http://127.0.0.1:8765/explore/';
const settle=page=>page.waitForFunction(()=>typeof settled==='function'&&settled(),null,{timeout:60000});

test('exponential family renders explicit numerical states and local fields on mobile',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+'birth-of-structure-lab/#f=exponential&m=xclass&ef=centered&el=0,1&ea=0,0&eq=4&x=0&y=0&w=12&r=0',{waitUntil:'load'});
    await settle(page);
    const states=await page.evaluate(()=>{const s={};for(const k of base.K)s[k]=(s[k]||0)+1;return s;});
    assert.ok(states[2]>0,'numerically escaping pixels'); assert.ok((states[4]||0)+(states[5]||0)>0,'bounded or near-anchor pixels remain unresolved, not proven Fatou');
    assert.equal(states[1]||0,0,'no certified escape is claimed for a transcendental map');
    // local view: drift field, measured signature
    await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(F.cfg),mode:'xdrift'});});
    await settle(page);
    const sig=await page.evaluate(()=>document.getElementById('expSig').textContent);
    assert.match(sig,/order m = 5/); assert.match(sig,/confidence high/);
    await page.waitForFunction(()=>/m=xdrift/.test(location.hash));
    // reload keeps the configuration
    await page.reload({waitUntil:'load'}); await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.mode,cfg.expFamily,cfg.expQ,cfg.expLambda.im]),['exponential','xdrift','centered',4,1]);
    // Exercise the same quick-layer switch as the mobile toolbar, not just applyConfig.
    await page.evaluate(()=>setMode('xexplore')); await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.mode,!!eng.field,eng.explore,base.maxIt]),['xexplore',false,true,100]);
    assert.ok(await page.evaluate(()=>base.K.some(k=>k===5)&&base.K.some(k=>k===7)));
    assert.equal(await page.evaluate(()=>classify(.1,.1,eng).kind),'explore');
    await page.evaluate(()=>setMode('xnonlin'));await settle(page);
    assert.equal(await page.evaluate(()=>classify(.1,.1,eng).kind),'field');
    await page.evaluate(()=>setMode('xdrift'));await settle(page);
    assert.equal(await page.evaluate(()=>expoParams(eng).field),2);
    await page.evaluate(()=>setMode('xclass'));await settle(page);
    assert.equal(await page.evaluate(()=>classify(.1,.1,eng).kind),'expo');
    assert.ok(await page.evaluate(()=>base.K.some(k=>k!==0)));
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('album prepares A and B; screens keep systems across arrangements and reload',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    const album=await ctx.newPage();album.on('pageerror',e=>errors.push(e.message));
    await album.goto(BASE+'julia-album/?family=exp',{waitUntil:'load'});
    await album.evaluate(async()=>{await AlbumSelect.ready;localStorage.clear();});
    await album.reload({waitUntil:'load'}); await album.evaluate(async()=>{await AlbumSelect.ready;});
    await album.evaluate(()=>{AlbumSelect.select('exp:poly-imaginary-unit');AlbumSelect.select('exp:exp-resonance-4');});
    assert.deepEqual(await album.evaluate(()=>AlbumSelect.slots.map(s=>s.ref)),['exp:poly-imaginary-unit','exp:exp-resonance-4']);
    const [tab]=await Promise.all([ctx.waitForEvent('page'),album.locator('.tray .prepare').click()]);
    await tab.waitForLoadState('load');
    await tab.waitForFunction(()=>[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab&&f.contentWindow.settled()),null,{timeout:90000});
    const sys=()=>tab.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>{const c=f.contentWindow.FractalLab.cfg;return c.fractal+':'+c.expFamily+':'+c.mode;}));
    assert.deepEqual(await sys(),['exponential:poly:xclass','exponential:centered:xclass']);
    await tab.locator('[data-layout="2x2"]').click();
    await tab.waitForFunction(()=>document.querySelectorAll('iframe').length===4&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab),null,{timeout:60000});
    const four=await sys(); assert.deepEqual(four.map(s=>s.split(':')[1]),['poly','centered','poly','centered']); assert.ok(four.slice(2).every(s=>s.endsWith(':xdrift')));
    await tab.locator('[data-layout="1x1"]').click(); await tab.locator('[data-layout="1x2"]').click();
    await tab.waitForFunction(()=>document.querySelectorAll('iframe').length===2&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab),null,{timeout:60000});
    assert.deepEqual((await sys()).map(s=>s.split(':')[1]),['poly','centered']);
    const url=tab.url(); const again=await ctx.newPage(); await again.goto(url,{waitUntil:'load'});
    await again.waitForFunction(()=>document.querySelectorAll('iframe').length===2&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab),null,{timeout:60000});
    assert.deepEqual(await again.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.FractalLab.cfg.expFamily)),['poly','centered']);
    // the album tab keeps its selection
    assert.equal(await album.evaluate(()=>AlbumSelect.slots.filter(Boolean).length),2);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('screens record a parameter or coefficient changed inside a kernel-family screen as another system, not as a camera change',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+'julia-album/',{waitUntil:'load'});
    const hashes=['f=sine&m=escape&kp=1.5,0.2&x=0&y=0&w=8&r=0','f=general&m=escape&kp=0.1,0&kpoly=[3,[[-1,0],[0,0],[1,0],[0.1,0]]]&x=0&y=0&w=4&r=0'];
    const link=await page.evaluate(hs=>{const [A,B]=hs.map((hash,i)=>({ref:'test:'+i,name:'S'+i,rep:'original',defaultRep:'original',reps:{original:{label:'Original',hash}}}));return AlbumSystems.prepareLink([A,B]);},hashes);
    await page.goto(new URL(link,BASE+'julia-album/').href,{waitUntil:'load'});
    const ready=()=>page.waitForFunction(()=>{const f=[...document.querySelectorAll('iframe')];return f.length===2&&f.every(x=>x.contentWindow.FractalLab&&x.contentWindow.settled?.());},null,{timeout:90000});
    await ready();
    const saved=()=>page.evaluate(()=>{const s=JSON.parse(decodeURIComponent(location.hash.slice(3)));return s.screens.map(x=>({view:x.view,override:x.override||null}));});
    // unchanged screens: the view never carries a defining key, and nothing is marked as another system
    await page.waitForFunction(()=>/sf%3D/.test(location.hash),null,{timeout:20000});
    for(const s of await saved()){assert.equal(s.override,null);assert.doesNotMatch(s.view,/(^|&)(kp|kpoly)=/);}
    // λ in the sine screen; the constant term, which is not the varied one, in the polynomial screen
    await page.evaluate(()=>{const [a,b]=[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.FractalLab);
      let c=a.clone(a.cfg);c.fk.sine.lambda={re:1.25,im:0};a.apply(c);
      c=b.clone(b.cfg);c.fk.general.coeff[0]=[-0.5,0];b.apply(c);});
    await page.waitForFunction(()=>JSON.parse(decodeURIComponent(location.hash.slice(3))).screens.every(s=>s.override),null,{timeout:20000});
    const [a,b]=(await saved()).map(s=>new URLSearchParams(s.override));
    assert.equal(a.get('kp'),'1.25,0');assert.deepEqual(JSON.parse(b.get('kpoly'))[1][0],[-0.5,0]);
    // the changed systems survive a reload
    await page.reload({waitUntil:'load'});await ready();
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.FractalLab.cfg.fk).map((k,i)=>i?k.general.coeff[0][0]:k.sine.lambda.re)),[1.25,-0.5]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
