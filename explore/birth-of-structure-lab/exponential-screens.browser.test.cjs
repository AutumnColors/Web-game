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

test('normalized Airplane supports polar and log-polar coordinates across reload',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(BASE+'birth-of-structure-lab/#f=julia&m=escape&c=-1.754877666246693,0&jp=2&rk=3&rs=-0.10753992725048665,0&x=0&y=0&w=3.6&r=0&it=100',{waitUntil:'load'});
    await settle(page);
    for(const coord of ['polar','logpolar','cartesian']){
      await page.evaluate(v=>{const p=document.getElementById('coordPickerQuick');if(p.querySelector('option[value="'+v+'"]').disabled)throw Error('disabled '+v);p.value=v;p.dispatchEvent(new Event('change'));},coord);
      await settle(page);
      assert.deepEqual(await page.evaluate(()=>[coordOf(cfg),eng.returnMap.period]),[coord,3]);
      await page.waitForFunction(v=>new URLSearchParams(location.hash.slice(1)).get('polar')===(v==='cartesian'?'0':'1')&&new URLSearchParams(location.hash.slice(1)).get('lp')===(v==='logpolar'?'1':'0'),coord);
      await page.reload({waitUntil:'load'});await settle(page);
      assert.deepEqual(await page.evaluate(()=>[coordOf(cfg),eng.returnMap.period]),[coord,3]);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
