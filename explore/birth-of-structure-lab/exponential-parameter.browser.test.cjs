const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const LAB='http://127.0.0.1:8765/explore/birth-of-structure-lab/';
const settle=page=>page.waitForFunction(()=>typeof settled==='function'&&settled(),null,{timeout:120000});

test('exponential parameter plane: period 1 matches the exact boundary, coordinates agree, pin opens its Julia set and returns',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(LAB+'#f=expparam',{waitUntil:'load'}); await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.mode,eng.name,cfg.expBoundary]),['xperiodic','Exponential parameter plane',false]);
    // every rendered period-1 pixel lies in the analytical component; deep interior pixels are period 1
    const r=await page.evaluate(()=>{const L=base,g=gridFor(L,L.W,L.H,L.sx),X=ExponentialMath;let p1=0,bad=[],inner=0,miss=[],other=0;
      for(let y=2;y<L.H;y+=9)for(let x=2;x<L.W;x+=9){const i=y*L.W+x,l=X.C(g.or+x*g.exr+y*g.eyr,g.oi+x*g.exi+y*g.eyi),m=X.inPeriod1(l);
        if(L.K[i]===3&&L.Pd[i]===1){p1++;if(!m.inside)bad.push([l.re,l.im]);}
        if(L.K[i]===3&&L.Pd[i]>1&&m.inside)other++;
        if(m.inside&&m.modulus<0.9){inner++;if(!(L.K[i]===3&&L.Pd[i]===1))miss.push([l.re,l.im,L.K[i],L.Pd[i]]);}}
      return {p1,bad:bad.slice(0,3),inner,miss:miss.slice(0,3),other};});
    assert.ok(r.p1>100&&r.inner>100,JSON.stringify(r)); assert.deepEqual(r.bad,[]); assert.deepEqual(r.miss,[]); assert.equal(r.other,0,'no higher period inside the period-1 component');
    // the optional overlay draws the exact boundary through −e and 1/e
    await page.evaluate(()=>document.getElementById('epB').click());
    assert.equal(await page.evaluate(()=>cfg.expBoundary),true);
    const px=await page.evaluate(()=>{draw(true);return [Math.PI/2,Math.PI*1.3].map(t=>{const z=ExponentialMath.period1Boundary(t),[x,y]=toScreen(z.re,z.im);let best=0;for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){const d=ctx.getImageData(Math.round(x)+dx,Math.round(y)+dy,1,1).data;best=Math.max(best,Math.min(d[0],d[1],d[2]));}return best;});});
    assert.ok(px.some(v=>v>200),'white boundary drawn: '+px);
    // pin a parameter: period 1, |μ| = the fixed point
    await page.evaluate(()=>ExponentialUI.placeAt(0.2,0));
    assert.match(await page.evaluate(()=>orbitText(pin.r)),/attracting period 1 · \|μ\| 0\.259/);
    // additive coordinate keeps the selected parameter (c = log λ) and the classification
    await page.evaluate(()=>ExponentialUI.setCoordinate('additive')); await settle(page);
    const add=await page.evaluate(()=>({coord:eng.expparam.coord,re:pin.re,im:pin.im,text:orbitText(pin.r),hash:location.hash}));
    assert.equal(add.coord,1); assert.ok(Math.abs(add.re-Math.log(0.2))<1e-12&&Math.abs(add.im)<1e-12); assert.match(add.text,/attracting period 1/);
    const agree=await page.evaluate(()=>{const L=base,g=gridFor(L,L.W,L.H,L.sx),X=ExponentialMath;let n=0,bad=0;
      for(let y=5;y<L.H;y+=23)for(let x=5;x<L.W;x+=23){const i=y*L.W+x;if(L.K[i]!==3)continue;const c=X.C(g.or+x*g.exr+y*g.eyr,g.oi+x*g.exi+y*g.eyi),l=X.cexp(c),q=X.sampleExponentialParameter(l.re,l.im,X.parameterParams({maxIt:L.maxIt}));
        if(q[3]===3){n++;if(q[4]!==L.Pd[i])bad++;}}return {n,bad};});
    assert.ok(agree.n>200); assert.equal(agree.bad,0);
    await page.waitForFunction(()=>/ec=add/.test(location.hash));
    await page.reload({waitUntil:'load'}); await settle(page);
    assert.deepEqual(await page.evaluate(()=>[cfg.fractal,cfg.expParamCoord,cfg.mode]),['expparam','additive','xperiodic']);
    // Julia set of the pinned parameter, preview, and the way back with the same parameter selected
    await page.evaluate(()=>ExponentialUI.placeAt(Math.log(0.2),0));
    await page.evaluate(()=>draw(true));
    const button=await page.evaluate(()=>{const b=JuliaLens.buttonBox,r=cv.getBoundingClientRect();return {x:r.left+b.x+b.w/2,y:r.top+b.y+b.h/2};});
    await page.touchscreen.tap(button.x,button.y);
    await page.waitForFunction(()=>!document.getElementById('julia-lens').hidden);
    assert.match(await page.locator('#julia-lens').innerText(),/λ = 0\.200000000000/);
    await page.evaluate(()=>{JuliaLens.toggle(); ExponentialUI.placeAt(Math.log(0.3),0);});
    assert.match(await page.locator('#julia-lens').innerText(),/λ = 0\.300000000000/);
    await page.evaluate(()=>{JuliaLens.toggle(); ExponentialUI.placeAt(Math.log(0.2),0);});
    await page.evaluate(()=>ExponentialUI.openJulia(pin)); await settle(page);
    const j=await page.evaluate(()=>({f:cfg.fractal,fam:cfg.expFamily,l:cfg.expLambda,a:cfg.expAnchor}));
    assert.equal(j.f,'exponential'); assert.equal(j.fam,'classical'); assert.ok(Math.abs(j.l.re-0.2)<1e-12&&Math.abs(j.l.im)<1e-12); assert.ok(Math.abs(j.a.re-0.2591711018190737)<1e-12);
    await page.evaluate(()=>document.getElementById('expBack').click()); await settle(page);
    const back=await page.evaluate(()=>({f:cfg.fractal,c:cfg.expParamCoord,re:pin&&pin.re}));
    assert.equal(back.f,'expparam'); assert.equal(back.c,'additive'); assert.ok(Math.abs(back.re-Math.log(0.2))<1e-12);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});

test('parameter plane opens the Julia set in a second screen without reloading the plane',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const page=await ctx.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const st={v:1,layout:'1x1',systems:{A:{ref:'expparam',name:'Exponential parameter plane',rep:'plane',label:'λ · e^z',system:'f=expparam',view:'m=xperiodic&x=-1&y=0&w=9&r=0&ec=mul&eb=1'}},screens:[{sys:'A',view:'m=xperiodic&x=-1&y=0&w=9&r=0&ec=mul&eb=1'}]};
    await page.goto(LAB+'screens.html#s='+encodeURIComponent(JSON.stringify(st)),{waitUntil:'load'});
    await page.waitForFunction(()=>{const f=document.querySelector('iframe');return f&&f.contentWindow.FractalLab&&f.contentWindow.settled();},null,{timeout:120000});
    await page.evaluate(()=>{const w=document.querySelector('iframe').contentWindow;w.ExponentialUI.placeAt(-3,0);w.__marker=1;w.ExponentialUI.openJuliaScreen(w.eval('pin'));});
    await page.waitForFunction(()=>document.querySelectorAll('iframe').length===2&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab&&f.contentWindow.settled()),null,{timeout:120000});
    const s=await page.evaluate(()=>{const [a,b]=[...document.querySelectorAll('iframe')].map(f=>f.contentWindow);return {layout:document.getElementById('grid').dataset.layout,kept:a.__marker===1,pin:a.eval('pin&&pin.re'),plane:a.FractalLab.cfg.fractal,julia:b.FractalLab.cfg.fractal,fam:b.FractalLab.cfg.expFamily,l:b.FractalLab.cfg.expLambda.re};});
    assert.deepEqual(s,{layout:'1x2',kept:true,pin:-3,plane:'expparam',julia:'exponential',fam:'classical',l:-3});
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
