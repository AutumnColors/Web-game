'use strict';
/* Important points, axes, magnets and the way from a parameter plane to renormalization, in every family. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const L=require('../../shared/parameters/library.js'),FK=require('./family-kernels.js');
const URL=(process.env.LAB_ORIGIN||'http://127.0.0.1:8765')+'/explore/birth-of-structure-lab/';
let browser;test.after(async()=>{await browser?.close();});
async function phone(hash,fn){
  browser??=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
  try{await page.goto(URL+hash,{waitUntil:'load'});await fn(page);assert.deepEqual(errors,[]);}finally{await context.close();}
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});
// a tap a few CSS pixels away from a world point, as a finger does it
const tap=(page,re,im,dx=5,dy=0)=>page.evaluate(([re,im,dx,dy])=>{pin=null;const [x,y]=toScreen(re,im);placePin(x+dx*DPR,y+dy*DPR);return [pin.re,pin.im];},[re,im,dx,dy]);
const known=async page=>{await button(page,'Renormalization').click();await page.evaluate(()=>RenormalizationPanel.load());await page.waitForFunction(()=>RenormalizationPanel.state().known);return page.evaluate(()=>{const s=RenormalizationPanel.state();return {id:s.known,n:s.n,p:s.p,m:s.m,center:s.center.id,source:s.source,map:cfg.renorm??cfg.returnMap??null};});};

test('every parameter plane has the checkbox, both axes and magnetic axes',async t=>{
  const planes=[...Object.values(FK.FAMILIES).map(f=>f.spaces.parameter?.id).filter(Boolean),'multibrot','expparam'];
  assert.ok(planes.length>=15);
  for(const id of planes) await t.test(id,()=>phone('#f='+id+'&it=20',async page=>{
    await button(page,'Layers').click();const box=page.locator('#juliaAlbumMarkers');assert.equal(await box.isChecked(),true);
    const probe=()=>page.evaluate(()=>{const u=view.w/Wd*DPR,a=.37*view.w;return [JuliaAlbumMarkers.axesEnabled(cfg),JuliaAlbumMarkers.snapAxes(a,3*u,cfg,1/u),JuliaAlbumMarkers.snapAxes(-3*u,a,cfg,1/u),a];});
    const [on,real,imaginary,a]=await probe();assert.equal(on,true);assert.deepEqual([real,imaginary],[{re:a,im:0},{re:0,im:a}]);
    // the axes are drawn where the family's own coordinates vanish
    assert.ok(await page.evaluate(()=>{const lines=[],g=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):k==='moveTo'||k==='lineTo'?(x,y)=>lines.push([x,y]):()=>{},set:()=>true}),p=(x,y)=>{const [a,b]=toScreen(x,y);return [{x:a/DPR,y:b/DPR,x0:0,y0:0,w:Wd/DPR,h:Hd/DPR}];};
      const old={...view};Object.assign(view,{cx:0,cy:0});JuliaAlbumMarkers.draw(g,cfg,p);const [o]=p(0,0);Object.assign(view,old);return lines[0][1]===o.y&&lines[1][1]===o.y&&Math.abs(lines[2][0]-o.x)<1e-6&&Math.abs(lines[3][0]-o.x)<1e-6;}));
    await box.uncheck();assert.deepEqual((await probe()).slice(0,3),[false,null,null]);
    assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).length),0);
  }));
});

test('sine: marked points, magnets, exact links and saved pins',()=>phone('#f=sineparam&x=2.6&y=0&w=1.2&it=30',async page=>{
  const V=L.byId('sine-doubling').value.re;
  assert.deepEqual(await tap(page,V,0,6,4),[V,0]);
  assert.deepEqual(await tap(page,L.byId('sine-doubling-3').value.re,0),[L.byId('sine-doubling-3').value.re,0]);
  const free=await tap(page,2.35,0,0,6);assert.equal(free[1],0);assert.notEqual(free[0],V);
  await tap(page,V,0);
  await page.waitForFunction(v=>location.hash.includes('pc='+v+','),V);
  await page.locator('#mandelbrot-pin-toggle').click();
  await page.reload({waitUntil:'load'});await page.waitForFunction(v=>pin?.re===v&&pin.im===0,V);
  assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.isSaved(pin)),true);
  // coordinates are copied as the stored double, not as the rounded display
  const copied=await page.evaluate(()=>{let text;const old=copyText;copyText=t=>{text=t;};copyPin();copyText=old;return text;});assert.equal(Number(copied.split(' ')[0]),V);
  for(const r of L.records.filter(r=>r.kind==='accumulation')){const w=L.windowOf(r);assert.ok(w>0&&w<=(r.span||1),r.id+' '+w);}
  // navigation goes to the same record and lists the others
  await button(page,'Navigation').click();await page.locator('#all-accumulations > summary').click();
  assert.equal(await page.locator('#all-accumulations button').count(),6);
  await page.locator('#to-sine-tripling').click();
  assert.deepEqual(await page.evaluate(()=>[pin.re,pin.im,view.cx]),[L.byId('sine-tripling').value.re,L.byId('sine-tripling').value.im,L.byId('sine-tripling').value.re]);
}));

test('opening a known accumulation point selects centre, base period, repetition and class without changing the picture',async t=>{
  for(const id of ['sine-doubling','sine-doubling-3','sine-doubling-mirror','sine-tripling','cubic-doubling','cubic-doubling-mirror','multibrot-d4-doubling','multibrot-d8-doubling','anti-n2-doubling-3','rational-b0.1-doubling','mcmullen-n3m2-doubling-rotation-1-2','newton-feigenbaum','moon-feigenbaum-lower']){
    const r=L.byId(id);assert.ok(r,id);
    const fk={...FK.defaults(),...(FK.FAMILIES[r.family]?{[r.family]:FK.normalized(r.family,{...r.fixed})}:{})};
    const space=r.family==='multibrot'?'multibrot':FK.FAMILIES[r.family].spaces.parameter.id;
    const w=L.windowOf(r),hash='#f='+space+(r.family==='multibrot'?'&n='+r.fixed.d:'&'+new URLSearchParams(FK.hashParts({fractal:space,fk})))+'&x='+r.value.re+'&y='+r.value.im+'&w='+w+'&it=12';
    await t.test(id,()=>phone(hash,async page=>{
      assert.deepEqual(await tap(page,r.value.re,r.value.im,4,3),[r.value.re,r.value.im]);
      await button(page,'Navigation').click();
      await (r.family==='multibrot'?button(page,'Open Julia at pinned c'):button(page,'Open dynamical plane of the pin')).click();
      const value=()=>page.evaluate(f=>f==='multibrot'?[cfg.seed.re,cfg.seed.im]:[cfg.fk[f][FamilyKernels.paramKey(f)].re,cfg.fk[f][FamilyKernels.paramKey(f)].im],r.family);
      assert.deepEqual(await value(),[r.value.re,r.value.im]);const camera=await page.evaluate(()=>({...view}));
      const s=await known(page);
      assert.deepEqual([s.id,s.n,s.p,s.m,s.center,s.source,s.map],[id,0,r.base,r.repetition,r.center,r.universality?'class:'+r.universality:'measured',null]);
      assert.deepEqual(await value(),[r.value.re,r.value.im]);assert.deepEqual(await page.evaluate(()=>({...view})),camera);
      assert.equal(await page.locator('#renorm-at-known').isVisible(),true);
      // the choice survives the shared link
      await page.evaluate(()=>FractalLab.writeHash());await page.waitForTimeout(700);assert.doesNotMatch(await page.evaluate(()=>location.hash),/[&#]rl=/);
      await page.locator('#renorm-step').click();
      assert.deepEqual(await page.evaluate(()=>[RenormalizationPanel.state().n,(cfg.renorm||cfg.returnMap).period]),[1,r.base*r.repetition],await page.locator('#renorm-status').innerText());
      await page.locator('#renorm-reset').click();
      const back=await page.evaluate(()=>[RenormalizationPanel.state().n,RenormalizationPanel.state().p,cfg.renorm??cfg.returnMap??null]);assert.deepEqual(back,[0,r.base,null]);
    }));
  }
});

test('markers belong to the family and the parameters on screen',()=>phone('#f=mcmparam&it=12',async page=>{
  const items=(patch)=>page.evaluate(patch=>{const c=clone(cfg);if(patch){c.fractal=patch.f;c.power=patch.power??c.power;if(patch.fam)c.fk[patch.fam]=FamilyKernels.normalized(patch.fam,{...c.fk[patch.fam],...patch.own});applyConfig(c,{...FamilyKernels.SPACES[patch.f]?FamilyKernels.homeView(patch.f,c.fk):{cx:0,cy:0,w:3},a:0});}return JuliaAlbumMarkers.overviewItems(cfg).filter(p=>p.accumulation).map(p=>p.record.id);},patch);
  const list=(family,test)=>L.records.filter(r=>r.kind==='accumulation'&&r.family===family&&test(r.fixed)).map(r=>r.id).sort();
  for(const [n,m] of [[3,3],[4,3],[3,1]])assert.deepEqual((await items({f:'mcmparam',fam:'mcmullen',own:{n,m}})).sort(),list('mcmullen',x=>x.n===n&&x.m===m));
  for(const n of [2,4])assert.deepEqual((await items({f:'antiparam',fam:'anti',own:{n}})).sort(),list('anti',x=>x.n===n));
  assert.equal((await items({f:'rationalparam',fam:'rational',own:{b:{re:.1,im:0}}})).length,4);
  assert.deepEqual(await items({f:'rationalparam',fam:'rational',own:{b:{re:.25,im:0}}}),[]);
  assert.deepEqual((await items({f:'multibrot',power:4})).sort(),list('multibrot',x=>x.d===4));
  assert.deepEqual(await items({f:'multibrot',power:5}),[]);
  assert.deepEqual((await items({f:'sineparam'})).sort(),list('sine',()=>true));
  // a personal pin stays in its own plane
  await page.evaluate(()=>{setMandelbrotPin({re:1.25,im:.5});JuliaAlbumMarkers.toggle(pin);});
  assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).filter(p=>p.personal).length),1);
  await items({f:'cubicparam'});assert.equal(await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).filter(p=>p.personal).length),0);
}));

test('the panel offers the library on request and does not move by itself',()=>phone('#f=sine&kp=2.5,0&x=1&y=0&w=5&it=12',async page=>{
  await button(page,'Renormalization').click();await page.evaluate(()=>RenormalizationPanel.load());
  assert.deepEqual(await page.evaluate(()=>[RenormalizationPanel.state().known,cfg.fk.sine.lambda.re]),[null,2.5]);
  await page.locator('#renorm-known > summary').click();
  assert.equal(await page.locator('#renorm-known button').count(),L.accumulations({fractal:'sineparam',fk:FK.defaults()}).length);
  await page.locator('#sine-doubling').click();
  assert.deepEqual(await page.evaluate(()=>[RenormalizationPanel.state().known,cfg.fk.sine.lambda.re]),['sine-doubling',L.byId('sine-doubling').value.re]);
  // leaving the point drops the selection again
  await page.evaluate(()=>{const c=clone(cfg);c.fk.sine.lambda={re:2.6,im:0};applyConfig(c,{...view});});
  await page.waitForFunction(()=>RenormalizationPanel.state().known===null&&RenormalizationPanel.state().p===1);
}));

test('Mandelbrot keeps its own points, and its Julia sets their behaviour',()=>phone('#f=mandelbrot&x=-0.75&y=0&w=3.2',async page=>{
  await page.evaluate(()=>JuliaAlbumMarkers.load());
  const list=await page.evaluate(()=>JuliaAlbumMarkers.overviewItems(cfg).map(p=>[p.re,p.im,!!p.accumulation,!!p.record]));
  assert.deepEqual(list.filter(p=>p[2]).map(p=>p.slice(0,2)),[[-1.4011551890920506,0]]);assert.ok(list.every(p=>!p[3]));
  const catalog=require('../julia-album/combinatorial.json').records.filter(r=>r.degree===2);for(const r of catalog)assert.ok(list.some(p=>p[0]===r.c.re&&p[1]===r.c.im));
}));
