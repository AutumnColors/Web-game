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
  await page.waitForFunction(()=>AtlasStore.list().some(o=>o.pins?.length));   // saving takes a moment
  await page.reload({waitUntil:'load'});await page.waitForFunction(v=>pin?.re===v&&pin.im===0,V);
  await page.waitForFunction(()=>JuliaAlbumMarkers.isSaved(pin));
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

/* What is actually on screen: the active return map of the engine, the kernel state of finished pixels, the camera and the link. */
const screen=page=>page.evaluate(()=>{const r=FamilyKernels.returnOf(cfg)||cfg.returnMap;const L=base,K=[];for(let i=1;i<40;i++)K.push(L.K?.[Math.floor(i*L.K.length/40)]);
  return {f:cfg.fractal,mode:cfg.mode,iter:cfg.iter,cam:{...view},map:r?{N:r.period,re:r.scale.re+0,im:r.scale.im+0}:null,engine:eng.ret?.period??null,rk:new URLSearchParams(location.hash.slice(1)).get('rk'),fk:cfg.fk,seed:cfg.seed,pixels:K};});
const panel=page=>page.evaluate(()=>{const s=RenormalizationPanel.state();return {n:s.n,p:s.p,m:s.m,center:s.center.id,source:s.source,automatic:s.automatic,known:s.known};});
const ready=async page=>{await page.waitForFunction(()=>settled(),null,{timeout:120000});await page.evaluate(()=>FractalLab.writeHash());await page.waitForTimeout(600);};
function sameScreen(a,b,why){
  for(const k of ['cx','cy','w','a'])assert.ok(Math.abs(a.cam[k]-b.cam[k])<=1e-12*Math.max(1,b.cam.w,Math.abs(b.cam[k])),why+' camera '+k);
  assert.deepEqual({...a,cam:0,pixels:0},{...b,cam:0,pixels:0},why);
  assert.ok(a.pixels.filter((x,i)=>x!==b.pixels[i]).length<=1,why+' pixels');   // one sample may sit on a boundary moved by rounding
}
const linkOf=r=>{const f=FK.FAMILIES[r.family],k=FK.paramKey(r.family),fk={...FK.defaults(),[r.family]:FK.normalized(r.family,{...FK.defaults()[r.family],...r.fixed,...r.set,[k]:{...r.value}})};return '#f='+f.spaces.dynamical.id+'&'+new URLSearchParams(FK.hashParts({fractal:f.spaces.dynamical.id,fk}))+'&it=12&';};

test('level 0 → 1 → Previous → 0 restores f, as Reset does, for base periods above one',async t=>{
  for(const [id,camera] of [['sine-doubling-3','x=1&y=0&w=5'],['sine-doubling-mirror','x=1&y=0&w=5'],['cubic-doubling-3','x=0&y=0&w=5'],['anti-n2-doubling-3','x=0&y=0&w=4'],['rational-b0.1-doubling-3','x=0&y=0&w=4'],['newton-feigenbaum','x=0&y=0&w=.4'],['moon-feigenbaum-lower','x=.5&y=.404&w=.02']]){
    const r=L.byId(id);assert.ok(r.base>1,id);
    await t.test(id,()=>phone(linkOf(r)+camera,async page=>{
      await ready(page);await known(page);await ready(page);
      const first=await screen(page),chosen=await panel(page);
      assert.deepEqual([first.map,first.engine,first.rk],[null,null,null]);assert.deepEqual([chosen.n,chosen.p,chosen.m,chosen.known],[0,r.base,r.repetition,id]);
      const next=page.locator('#renorm-step'),back=page.locator('#renorm-undo'),reset=page.locator('#renorm-reset');
      const level=async n=>{await ready(page);const s=await screen(page),N=r.base*r.repetition**n;assert.deepEqual([s.map.N,s.engine,s.rk],[N,N,String(N)]);assert.deepEqual(await panel(page),{...chosen,n});return s;};
      await next.click();const one=await level(1);
      await back.click();await ready(page);sameScreen(await screen(page),first,'Previous');assert.deepEqual(await panel(page),chosen);assert.equal(await reset.isDisabled(),true);
      await next.click();sameScreen(await level(1),one,'level 1 again');await next.click();await level(2);
      await reset.click();await ready(page);sameScreen(await screen(page),first,'Reset');assert.deepEqual(await panel(page),chosen);
      // direct selection of a level gives the same states
      await page.evaluate(()=>RenormalizationPanel.step(2));await level(2);await page.evaluate(()=>RenormalizationPanel.step(0));await ready(page);sameScreen(await screen(page),first,'direct level 0');
      // a shared link at level 1 knows that its level 0 is f
      await next.click();await level(1);await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().n===1);sameScreen(await level(1),one,'link at level 1');
      await button(page,'Renormalization').click();await page.locator('#renorm-undo').click();await ready(page);sameScreen(await screen(page),first,'Previous after the link');assert.deepEqual(await panel(page),chosen);
      await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().known);await ready(page);sameScreen(await screen(page),first,'link at level 0');assert.deepEqual(await panel(page),chosen);
    }));
  }
});

test('a changed multiplier or scale source survives Previous and the link at level 0',()=>phone(linkOf(L.byId('sine-doubling-3'))+'x=1&y=0&w=5',async page=>{
  await known(page);await ready(page);const first=await screen(page);
  await page.getByLabel('Renormalization scale source').selectOption('measured');await page.locator('#renorm-step').click();await page.locator('#renorm-undo').click();await ready(page);
  const s=await panel(page);assert.deepEqual([s.n,s.p,s.m,s.source],[0,3,2,'measured']);assert.equal((await screen(page)).map,null);
  await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().source==='measured');await ready(page);
  sameScreen(await screen(page),first,'reload');assert.deepEqual(await panel(page),s);
}));

test('an explicitly selected base return keeps its level 0, f^p, through steps and links',()=>phone(linkOf(L.byId('sine-doubling-3'))+'x=1&y=0&w=5',async page=>{
  await known(page);const p=page.getByLabel('Base return time p');await p.fill('3');await p.dispatchEvent('change');await ready(page);
  const zero=await screen(page);assert.deepEqual([zero.map.N,zero.engine],[3,3]);
  await page.locator('#renorm-step').click();await ready(page);assert.equal((await screen(page)).engine,6);
  await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().n===1);
  await button(page,'Renormalization').click();await page.locator('#renorm-undo').click();await ready(page);sameScreen(await screen(page),zero,'Previous');
  await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.RenormalizationPanel?.state().p===3);await ready(page);sameScreen(await screen(page),zero,'link');
  await button(page,'Renormalization').click();await page.locator('#renorm-reset').click();await ready(page);assert.equal((await screen(page)).engine,null);
}));

test('additive exponential plane: each counterpart is snapped to, pinned, linked and opened as itself',()=>phone('#f=expparam&ec=add&x=0&y=0&w=22&it=20',async page=>{
  const plane={fractal:'expparam',expParamCoord:'additive'},of=L.list(plane).filter(r=>r.canonical===L.at({...plane,expParamCoord:'multiplicative'},{re:-Math.E,im:0}).id);assert.equal(of.length,3);
  assert.equal(await page.evaluate(()=>cfg.expParamCoord),'additive');
  for(const r of of){
    await page.evaluate(r=>applyConfig(clone(cfg),{cx:r.value.re,cy:r.value.im,w:4,a:0}),r);
    assert.deepEqual(await tap(page,r.value.re,r.value.im,5,4),[r.value.re,r.value.im],r.id);
    assert.equal(await page.evaluate(()=>ImportantParameters.at(cfg,pin).id),r.id);
  }
  const top=of.find(r=>r.branch===1);await tap(page,top.value.re,top.value.im,5,4);
  await page.locator('#mandelbrot-pin-toggle').click();await page.evaluate(()=>FractalLab.writeHash());
  await page.waitForFunction(v=>location.hash.includes('pc='+v.re+','+v.im),top.value);await page.reload({waitUntil:'load'});await page.waitForFunction(()=>pin);
  assert.deepEqual(await page.evaluate(()=>[ImportantParameters.at(cfg,pin).id,JuliaAlbumMarkers.isSaved(pin),JuliaAlbumMarkers.overviewItems(cfg).filter(p=>p.personal).map(p=>p.record.id)]),[top.id,true,[top.id]]);
  for(const name of ['Layers','Navigation']){await button(page,name).click();assert.deepEqual(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.filter((x,i)=>ids.indexOf(x)!==i);}),[],name);}
  // the dynamical plane gets the canonical λ, not exp of a rounded logarithm
  await page.evaluate(()=>ExponentialUI.openJulia(pin));assert.deepEqual(await page.evaluate(()=>[cfg.expLambda.re,cfg.expLambda.im]),[-Math.E,0]);
}));

test('the interface calls an accumulation point an estimate and identifies it by its stored coordinate',()=>phone(linkOf(L.byId('sine-doubling'))+'x=1&y=0&w=5',async page=>{
  await known(page);const text=await page.locator('#renorm-at-known').innerText();assert.match(text,/equals the stored coordinate; numerical estimate, ±/);assert.doesNotMatch(text,/exact/i);
  await page.evaluate(()=>{const c=clone(cfg);c.fk.sine.lambda.re+=4.5e-16;applyConfig(c,{...view});});
  await page.waitForFunction(()=>!RenormalizationPanel.state().known);await page.waitForFunction(()=>document.querySelector('#renorm-at-known').hidden);
}));
