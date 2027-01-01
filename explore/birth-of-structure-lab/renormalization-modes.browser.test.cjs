'use strict';
/* Renormalization circle, polynomial Julia sets: the degree chooses the law, the mode chooses what is rescaled. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const saved=require('../../shared/universality/classes.json');
const URL=(process.env.LAB_ORIGIN||'http://127.0.0.1:8765')+'/explore/birth-of-structure-lab/';
let browser;test.after(async()=>{await browser?.close();});
async function phone(hash,fn,viewport={width:390,height:844}){
  browser??=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  try{await page.goto(URL+hash,{waitUntil:'load'});await settle(page);await fn(page);assert.deepEqual(errors,[]);}finally{await context.close();}
}
const settle=page=>page.waitForFunction(()=>settled(),null,{timeout:90000});
const open=async page=>{await page.getByRole('button',{name:'Renormalization',exact:true}).click();await page.waitForFunction(()=>RenormalizationPanel.state().source);return page.locator('#renormalization-panel');};
const read=page=>page.evaluate(()=>{const s=RenormalizationPanel.state();return {n:s.n,m:s.m,mode:s.mode,source:s.source,A:s.A,time:s.timeScale,period:cfg.returnMap?.period??null,degree:cfg.returnMap?.degree??null,pw:eng.pw,d:cfg.juliaPower,c:[cfg.seed.re,cfg.seed.im],layer:cfg.mode,cam:{...view}};});
const same=(a,b,t=1e-9)=>{for(const k of ['cx','cy','w'])assert.ok(Math.abs(a[k]-b[k])<=t*b.w,k+': '+a[k]+' vs '+b[k]);assert.ok(Math.abs(Math.sin((a.a-b.a)/2))<1e-9,'rotation');};
const member=d=>saved.classes.find(k=>k.criticalOrder===d).members[0].accumulation;
const VIEW='&x=0.11&y=-0.07&w=2.2&r=15&m=escape&it=60';

// degrees without a dictionary class start from the measured scale; here they take a typed α
for(const [d,source,c] of [[2,'class:quadratic-doubling',member(2)],[4,'class:quartic-doubling',member(4)],[6,'class:sextic-doubling',member(6)],[3,'measured',-0.7],[16,'measured',-1.05]]){
  test('degree '+d+': identical controls and semantics in both modes',()=>phone('#f=julia&jp='+d+'&c='+c+',0'+VIEW,async page=>{
    const panel=await open(page),start=await read(page);
    assert.equal(start.source,source);assert.equal(start.mode,'time');assert.equal(start.n,0);assert.equal(start.d,d);
    assert.equal(await panel.locator('#renorm-mode-time').getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('#renorm-mode-help').textContent(),'Compose the function and rescale its geometry.');
    if(source==='measured'){await panel.getByLabel('Renormalization scale source').selectOption('manual');await panel.getByLabel('Typed alpha').fill('-1.6');await panel.getByLabel('Typed alpha').press('Enter');}
    for(const [n,N] of [[1,2],[2,4],[3,8]]){
      await panel.locator('#renorm-step').click();const s=await read(page);
      assert.deepEqual([s.n,s.period,s.degree,s.pw,s.time],[n,N,d,d,1]);same(s.cam,start.cam);
    }
    const cells=()=>panel.locator('#renorm-readout dd').allTextContents();const diagnostics=panel.locator('#renorm-diagnostics > summary');
    let v=await cells();assert.deepEqual([v[0],v[2],v[3]],['3','8','8']);
    await settle(page);
    // the picture is the standalone evaluator's, pixel by pixel
    const bad=await page.evaluate(()=>{const L=base,g=gridFor(L,L.W,L.H,L.sx),r=cfg.returnMap,R=ReturnMap.create(r.c,r.period,r.scale,r.degree),bad=[];let esc=0;
      for(let y=3;y<L.H;y+=41)for(let x=3;x<L.W;x+=31){const q=R.inspect({re:g.or+x*g.exr+y*g.eyr,im:g.oi+x*g.exi+y*g.eyi},{limit:L.maxIt}),t=L.T[y*L.W+x];if(q.kind==='escape'){esc++;if(q.n<=L.maxIt&&t!==q.n)bad.push([x,y,t,q.n]);}else if(t!==65535)bad.push([x,y,t,q.kind]);}
      return {esc,bad:bad.slice(0,4)};});
    assert.ok(bad.esc>50);assert.deepEqual(bad.bad,[]);
    // Space only: f itself, its own clock, the same window
    const composed=await read(page);await panel.locator('#renorm-mode-space').click();const space=await read(page);
    assert.deepEqual([space.n,space.mode,space.period,space.time,space.source,space.m,space.d],[3,'space',null,1,composed.source,composed.m,d]);assert.deepEqual(space.c,start.c);
    assert.ok(Math.abs(space.cam.w*Math.hypot(space.A.re,space.A.im)-start.cam.w)<1e-9);
    v=await cells();assert.deepEqual([v[0],v[2],v[3]],['3','8','1']);
    assert.equal(await panel.locator('#renorm-mode-help').textContent(),'Magnify the geometry without changing the dynamical clock.');
    // the escape-time adjustment is an explicit, off-by-default colouring
    assert.equal(await panel.locator('#renorm-count').isChecked(),false);
    await diagnostics.click();await panel.locator('#renorm-count').check();assert.equal((await read(page)).time,8);await panel.locator('#renorm-count').uncheck();
    await panel.locator('#renorm-step').click();assert.equal((await read(page)).n,4);
    await panel.locator('#renorm-undo').click();same((await read(page)).cam,space.cam);
    await panel.locator('#renorm-mode-time').click();const back=await read(page);assert.equal(back.period,8);same(back.cam,start.cam);
    await panel.locator('#renorm-undo').click();assert.equal((await read(page)).period,4);
    await panel.locator('#renorm-mode-space').click();await panel.locator('#renorm-reset').click();
    const reset=await read(page);assert.deepEqual([reset.n,reset.period,reset.mode],[0,null,'space']);same(reset.cam,start.cam);
    await panel.locator('#renorm-mode-time').click();await panel.locator('#renorm-step').click();await panel.locator('#renorm-reset').click();
    const zero=await read(page);assert.deepEqual([zero.n,zero.period],[0,null]);same(zero.cam,start.cam);
    // diagnostics draw in both modes
    await page.waitForTimeout(600);const inked=id=>page.locator(id).evaluate(c=>new Set(new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)).size);
    assert.ok(await inked('#renorm-portrait')>3);assert.ok(await inked('#renorm-small-julia')>3);
  }));
}

test('complex tripling: complex α, m = 3 and camera rotation survive both modes',()=>{
  const c=saved.mandelbrotPoints.find(p=>p.id==='tripling-upper').center;
  return phone('#f=julia&jp=2&c='+c.re+','+c.im+VIEW,async page=>{
    const panel=await open(page),start=await read(page);assert.equal(start.source,'class:quadratic-tripling-upper');
    await panel.locator('#renorm-step').click();await panel.locator('#renorm-step').click();assert.equal((await read(page)).period,9);
    await panel.locator('#renorm-mode-space').click();const s=await read(page);assert.ok(Math.abs(Math.sin(s.cam.a-start.cam.a))>.1,'the plane turns');
    await panel.locator('#renorm-mode-time').click();same((await read(page)).cam,start.cam);
  });
});

test('another degree or parameter drops the return map, a layer of f comes back, and links restore',()=>phone('#f=julia&jp=4&c='+member(4)+',0'+VIEW,async page=>{
  // This is a fallback/lifecycle test, not the compatibility contract.
  // The independent return-map suite explicitly verifies supported/refused
  // layers. Select a presently native-only layer so enabling another correct
  // measurement cannot break unrelated camera/link assertions.
  const fallback=await page.evaluate(()=>['distance','coherence','dld','flat'].find(m=>allowedFor(cfg,m)&&!RETURN_MAP_LAYERS.includes(m)));
  assert.ok(fallback,'expected a native-only layer for testing fallback');
  await page.evaluate(m=>setMode(m),fallback);await settle(page);
  const panel=await open(page);
  assert.equal((await read(page)).layer,fallback);
  await panel.locator('#renorm-step').click();assert.equal((await read(page)).layer,'escape');
  await panel.locator('#renorm-mode-space').click();assert.equal((await read(page)).layer,fallback);
  await panel.locator('#renorm-mode-time').click();await panel.locator('#renorm-step').click();
  // link: rk, rs and the degree from jp; the panel finds its level again
  await page.waitForFunction(()=>/rk=4&rs=/.test(location.hash)&&/jp=4/.test(location.hash));const before=await read(page);
  await page.reload({waitUntil:'load'});await settle(page);await open(page);
  let s=await read(page);assert.deepEqual([s.n,s.period,s.degree,s.source],[2,4,4,'class:quartic-doubling']);same(s.cam,before.cam);
  // capture metadata round trip
  const meta=await page.evaluate(()=>{const m=JSON.parse(JSON.stringify(snapshot())),g=fromMeta(m);return {map:m.config.returnMap,power:m.config.power,rule:m.config.rule,back:g.c.returnMap,same:JSON.stringify(g.c.returnMap)===JSON.stringify(cfg.returnMap)};});
  assert.equal(meta.map.degree,4);assert.equal(meta.power,4);assert.match(meta.rule,/z\^4 \+ c/);assert.ok(meta.same,JSON.stringify(meta));
  await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(cfg),juliaPower:6},{...view});});
  assert.equal((await read(page)).period,null);await page.waitForFunction(()=>RenormalizationPanel.state().n===0);
  await page.evaluate(()=>RenormalizationPanel.step(1));assert.equal((await read(page)).degree,6);
  await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(cfg),seed:{re:-1,im:.1}},{...view});});
  assert.equal((await read(page)).period,null);await page.waitForFunction(()=>RenormalizationPanel.state().n===0&&labEscapeTimeScale===1);
}));

test('Green potential remains selected in both renormalization modes',()=>phone('#f=julia&jp=4&c='+member(4)+',0'+VIEW.replace('escape','potential'),async page=>{
  const panel=await open(page);
  await panel.locator('#renorm-step').click();
  assert.deepEqual([(await read(page)).layer,(await read(page)).period],['potential',2]);
  await panel.locator('#renorm-mode-space').click();
  assert.deepEqual([(await read(page)).layer,(await read(page)).period],['potential',null]);
  await panel.locator('#renorm-mode-time').click();
  assert.deepEqual([(await read(page)).layer,(await read(page)).period],['potential',2]);
}));

test('links: degree 12 and old quadratic links restore; a return map never lands on another degree',()=>phone('#f=julia&jp=12&c=-1.05,0&rk=8&rs=0.5,0&x=0&y=0&w=3',async page=>{
  let s=await read(page);assert.deepEqual([s.d,s.degree,s.period],[12,12,8]);
  const parse=h=>page.evaluate(h=>readHash(h)?.c,h);
  assert.deepEqual((await parse('#f=julia&jp=2&c=-1,0&rk=2&rs=-0.5,0')).returnMap,{c:{re:-1,im:0},degree:2,period:2,scale:{re:-.5,im:0}});
  assert.equal((await parse('#f=julia&jp=2.5&c=-1,0&rk=2&rs=-0.5,0')).returnMap??null,null);
  assert.equal((await parse('#f=julia&jp=23&c=-1,0&rk=2&rs=-0.5,0')).returnMap??null,null);
  assert.equal((await parse('#f=julia&jp=4&c=-1,0&rk=5000&rs=-0.5,0')).returnMap??null,null);
  assert.equal((await parse('#f=mandelbrot&rk=2&rs=-0.5,0')).returnMap??null,null);
}));

for(const viewport of [{width:320,height:568},{width:844,height:390}])test('mode control fits '+viewport.width+'×'+viewport.height,()=>phone('#f=julia&jp=4&c='+member(4)+',0'+VIEW,async page=>{
  const panel=await open(page);
  for(const id of ['#renorm-mode-time','#renorm-mode-space','#renorm-step']){const b=panel.locator(id);await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();assert.ok(r.x>=0&&r.x+r.width<=viewport.width&&r.height>=40,id+JSON.stringify(r));}
  assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
},viewport));

test('Fibonacci: first-return layer renders the inherited native clock, survives links and changes level',()=>{
 const c=-1.8705286321646448;let d=0;for(let n=0;n<34;n++)d=d*d+c;
 const s=d/c;
 return phone('#f=julia&jp=2&c='+c+',0&pathClock=fib,1,2,9&rk=34&rs='+s+',0&x=0&y=0&w=11&m=firstReturn&it=60',async page=>{
   await page.waitForFunction(()=>RenormalizationPanel.state().n===7);
   const check=await page.evaluate(()=>{
     const L=base,S=L.firstReturn,g=gridFor(L,L.W,L.H,L.sx),bad=[];
     const rgb=L.imgs[0].getContext('2d').getImageData(0,0,L.W,L.H).data;
     for(let y=3;y<L.H;y+=31)for(let x=3;x<L.W;x+=23){
       const i=y*L.W+x,a=g.or+x*g.exr+y*g.eyr,b=g.oi+x*g.exi+y*g.eyi;
       const expected=FibonacciReturn.sample(a,b,S),color=FibonacciReturn.colors[FibonacciReturn.kind(expected,S)];
       const actual='#'+[rgb[4*i],rgb[4*i+1],rgb[4*i+2]].map(v=>v.toString(16).padStart(2,'0')).join('');
       if(L.F[i]!==expected||L.T[i]!==65535||actual!==color)bad.push([x,y,expected,L.F[i],actual,color]);
     }
     return {mode:cfg.mode,pair:[S.p,S.q],both:L.F.includes(S.p)&&L.F.includes(S.q),bad:bad.slice(0,5),pin:classify(0,0,eng)};
   });
   assert.deepEqual([check.mode,check.pair,check.both],['firstReturn',[21,34],true]);assert.deepEqual(check.bad,[]);
   assert.equal(check.pin.n,34);assert.match(check.pin.text,/34 native steps/);
   const legend=page.locator('#layerLegend');
   assert.equal(await legend.isVisible(),true);
   if(!(await legend.evaluate(el=>el.open)))await legend.locator('summary').click();
   assert.equal(await legend.locator('[data-legend-body]').isVisible(),true);
   assert.match(await legend.locator('[data-legend-body]').innerText(),/21 steps.*34 steps/s);
   const panel=await open(page);
   assert.equal(await panel.locator('#renorm-first-return-open').textContent(),'Fit first-return disk');
   const pair=()=>page.evaluate(()=>[cfg.mode,eng.firstReturn?.p??null,eng.firstReturn?.q??null]);
   await panel.locator('#renorm-step').click();assert.deepEqual(await pair(),['firstReturn',34,55]);
   await panel.locator('#renorm-undo').click();assert.deepEqual(await pair(),['firstReturn',21,34]);
   await panel.locator('#renorm-first-return-open').click();await settle(page);
   await page.evaluate(()=>setMode('sens'));await settle(page);
   assert.equal(await page.evaluate(()=>base.firstReturn),null);
   await page.evaluate(()=>setMode('firstReturn'));await settle(page);
   assert.deepEqual(await pair(),['firstReturn',21,34]);
   await page.waitForFunction(()=>new URLSearchParams(location.hash.slice(1)).get('m')==='firstReturn');
   await page.reload({waitUntil:'load'});await settle(page);assert.deepEqual(await pair(),['firstReturn',21,34]);
   await open(page);await panel.locator('#renorm-reset').click();
   assert.deepEqual(await pair(),['escape',null,null]);
   assert.equal(await panel.locator('#renorm-first-return-open').isVisible(),false);
 });
});

test('Domain + Time retains sampled returns for nearby non-real parameters and restores the original view',()=>{
 const c=saved.mandelbrotPoints.find(p=>p.id==='fibonacci').center;
 return phone('#f=julia&jp=2&c='+c.re+',1e-12&m=escape&x=0&y=0&w=3&it=40',async page=>{
  const panel=await open(page),start=await read(page);
  await panel.locator('#renorm-mode-domain').click();
  assert.equal((await read(page)).mode,'domain');
  assert.equal(await page.evaluate(()=>RenormalizationPanel.state().method),'sampled');
  assert.equal(await panel.locator('#renorm-domain-method').count(),0);
  await panel.locator('#renorm-domain-next').click();
  await page.waitForFunction(()=>RenormalizationPanel.state().returnTime===13);
  assert.match(await panel.locator('#renorm-domain-readout').innerText(),/Return 13 native steps/);
  assert.equal(await page.evaluate(()=>cfg.returnMap.period),13);
  await panel.locator('#renorm-domain-next').click();
  await page.waitForFunction(()=>RenormalizationPanel.state().returnTime===21);
  assert.equal(await page.evaluate(()=>cfg.returnMap.period),21);
  await panel.locator('#renorm-domain-silhouette').check();
  await panel.locator('#renorm-domain-prev').click();
  assert.equal(await page.evaluate(()=>cfg.returnMap.period),13);
  await panel.locator('#renorm-domain-reset').click();
  assert.equal(await page.evaluate(()=>cfg.returnMap),null);
  await panel.locator('#renorm-mode-time').click();
  const after=await read(page);assert.equal(after.mode,'time');assert.equal(after.period,null);same(after.cam,start.cam);
 });
});

test('Domain + Time automatically starts the boundary, with three independent visibility controls',()=>{
 const c=saved.mandelbrotPoints.find(p=>p.id==='fibonacci').center;
 return phone('#f=julia&jp=2&c='+c.re+',0&m=escape&x=0&y=0&w=3&it=40',async page=>{
  const panel=await open(page),start=await read(page);
  await panel.locator('#renorm-mode-domain').click();
  await page.waitForFunction(()=>RenormalizationPanel.state().method==='boundary'&&RenormalizationPanel.state().ready);
  assert.match(await panel.locator('#renorm-domain-status').innerText(),/Refined parameter/);
  assert.equal(await panel.locator('#renorm-domain-method').count(),0);
  assert.equal(await panel.locator('#renorm-domain-radius').count(),0);
  const silhouette=panel.locator('#renorm-domain-silhouette'),outline=panel.locator('#renorm-domain-outline'),dynamics=panel.locator('#renorm-domain-dynamics');
  for(const checkbox of [silhouette,outline,dynamics])assert.equal(await checkbox.isChecked(),true);
  for(const n of [2,3]){
    await panel.locator('#renorm-domain-next').click();
    await page.waitForFunction(n=>RenormalizationPanel.state().returnTime===n,n);
    const map=await page.evaluate(()=>({period:cfg.returnMap.period,scale:cfg.returnMap.scale.re,domain:RenormalizationPanel.state().scale}));
    assert.equal(map.period,n);assert.equal(map.scale,map.domain);
  }
  // Verify actual canvas drawing, not only checkbox state. With both overlays
  // off and dynamics on, the domain painter must not paint anything.
  const paints=()=>page.evaluate(()=>{
    const calls={fill:0,stroke:0,fillRect:0,drawImage:0},original={};
    for(const name of Object.keys(calls)){original[name]=ctx[name];ctx[name]=function(...args){calls[name]++;return original[name].apply(this,args);};}
    try{RenormalizationPanel.draw();return calls;}finally{for(const name of Object.keys(calls))ctx[name]=original[name];}
  });
  assert.deepEqual(await paints(),{fill:1,stroke:1,fillRect:0,drawImage:0});
  await silhouette.uncheck();
  assert.deepEqual(await paints(),{fill:0,stroke:1,fillRect:0,drawImage:0});
  await outline.uncheck();
  assert.deepEqual(await paints(),{fill:0,stroke:0,fillRect:0,drawImage:0});
  await dynamics.uncheck();
  assert.deepEqual(await paints(),{fill:0,stroke:0,fillRect:1,drawImage:0});
  await silhouette.check();
  assert.deepEqual(await paints(),{fill:1,stroke:0,fillRect:1,drawImage:0});
  await dynamics.check();
  await silhouette.uncheck();
  await panel.locator('#renorm-domain-prev').click();
  assert.equal(await page.evaluate(()=>RenormalizationPanel.state().returnTime),2);
  assert.equal(await silhouette.isChecked(),false);
  assert.equal(await outline.isChecked(),false);
  assert.equal(await dynamics.isChecked(),true);
  await panel.locator('#renorm-domain-reset').click();
  assert.equal(await page.evaluate(()=>cfg.returnMap),null);
  await panel.locator('#renorm-mode-time').click();same((await read(page)).cam,start.cam);
 });
});
