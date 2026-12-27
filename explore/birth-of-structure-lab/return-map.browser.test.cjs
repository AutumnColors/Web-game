const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const S=require('../julia-album/systems.js');
const comb=require('../julia-album/combinatorial.json').records, p8=require('../julia-album/period8.json').records;
const BASE='http://127.0.0.1:8765/explore/';
const settle=page=>page.waitForFunction(()=>typeof settled==='function'&&settled(),null,{timeout:90000});
const sys=S.systems({combinatorial:comb,period8:p8,special:false,bridgeDegrees:[],dictionary:require('../../shared/universality/classes.json')});
// Test the retained backend using explicit legacy links, not the Album checkbox.
const rep=ref=>{
  const s=sys.find(s=>s.ref===ref), k=S.renormalizationPeriod(s.record), R=S.renormalize(s.record.c,k);
  return {hash:s.reps.original.hash+'&rk='+k+'&rs='+R.scale.re+','+R.scale.im,renormalization:R};
};
const ALLOWED=['none','escape','binary','potential','sens','waves','ridges','ridgephase','ridgemagnitude','phase'];

for(const [name,ref] of [['Basilica','comb:p2-1-2'],['Airplane','comb:p3-3-4'],['complex period-8 center','p8:p8-078']]){
  test(name+' renormalized: renderer, point inspection, layers and link agree',async()=>{
    const browser=await chromium.launch({headless:true});
    try{
      const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      const r=rep(ref); await page.goto(BASE+'birth-of-structure-lab/#'+r.hash,{waitUntil:'load'}); await settle(page);
      const info=await page.evaluate(()=>({name:eng.name,period:cfg.returnMap&&cfg.returnMap.period,mode:cfg.mode,polar:cfg.polar,bt:cfg.bottcher}));
      assert.equal(info.name,'Normalized finite return map'); assert.equal(info.period,r.renormalization.returnPeriod); assert.equal(info.mode,'escape');
      // the final layer against the standalone evaluator, pixel by pixel on a sparse grid
      const cmp=await page.evaluate(()=>{const L=base,g=gridFor(L,L.W,L.H,L.sx),R=ReturnMap.create(cfg.returnMap.c,cfg.returnMap.period,cfg.returnMap.scale);let n=0,bad=[],esc=0;
        for(let y=3;y<L.H;y+=37)for(let x=3;x<L.W;x+=29){const i=y*L.W+x,u={re:g.or+x*g.exr+y*g.eyr,im:g.oi+x*g.exi+y*g.eyi},q=R.inspect(u,{limit:L.maxIt});n++;
          const t=L.T[i]; if(q.kind==='escape'){esc++; if(t!==q.n)bad.push([x,y,t,q.n]);} else if(t!==65535&&!(q.kind==='escape'))bad.push([x,y,t,q.kind]);}
        return {n,esc,bad:bad.slice(0,5),W:L.W,maxIt:L.maxIt};});
      assert.ok(cmp.n>200&&cmp.esc>0,'sampled '+cmp.n); assert.deepEqual(cmp.bad,[]);
      // only compatible layers are offered and accepted
      const offered=await page.evaluate(()=>[...document.getElementById('qMode').children].filter(b=>!b.hidden).map(b=>b._v));
      assert.deepEqual(offered.slice().sort(),ALLOWED.slice().sort());
      for(const m of ['flat','coherence','normphase','stablephase','dld','distance','scalar','sgrad','compare','firstReturn']){ await page.evaluate(m=>setMode(m),m); assert.equal(await page.evaluate(()=>cfg.mode),'escape','refused '+m); }
      assert.equal(await page.evaluate(()=>setCoord(cfg,'polar')),false); assert.equal(await page.evaluate(()=>setCoord(cfg,'bottcher')),false);
      assert.equal(await page.evaluate(()=>supportsBottcher(cfg)),false);
      // point inspection reports returns at a tapped point
      await page.evaluate(()=>{const [x,y]=toScreen(0,0);placePin(x,y);});
      assert.match(await page.evaluate(()=>orbitText(pin.r)),/return/);
      // None is a supported base, not a replacement return map. Exercise the
      // independent contours against the actual finite-return backend in CI.
      if(name==='Basilica'){
        await page.evaluate(()=>{setMode('none');ReturnContourOverlay.set('real',true);ReturnContourOverlay.set('imag',true);});
        await page.waitForFunction(period=>{const s=ReturnContourOverlay.status();return s.ready&&s.N===period&&s.realEnabled&&s.imagEnabled;},r.renormalization.returnPeriod,{timeout:20000});
        assert.equal(await page.evaluate(()=>cfg.mode),'none');
        await page.evaluate(()=>ReturnContourOverlay.set('real',false));
        assert.deepEqual(await page.evaluate(()=>[cfg.returnContourReal,cfg.returnContourImag]),[false,true]);
        await page.waitForFunction(()=>{const p=new URLSearchParams(location.hash.slice(1));return p.get('m')==='none'&&p.get('rc')==='2'&&p.has('rk');});
        await page.reload({waitUntil:'load'});await settle(page);
        await page.waitForFunction(period=>{const s=ReturnContourOverlay.status();return s.ready&&s.N===period&&!s.realEnabled&&s.imagEnabled;},r.renormalization.returnPeriod,{timeout:20000});
        assert.equal(await page.evaluate(()=>cfg.mode),'none');
        await page.evaluate(()=>ReturnContourOverlay.set('imag',false));
      }
      // persistence: an allowed layer and the return map survive reload
      await page.evaluate(()=>setMode('sens')); await settle(page);
      await page.waitForFunction(()=>/m=sens/.test(location.hash)&&/rk=/.test(location.hash));
      await page.reload({waitUntil:'load'}); await settle(page);
      assert.deepEqual(await page.evaluate(()=>[cfg.mode,cfg.returnMap&&cfg.returnMap.period,eng.name]),['sens',r.renormalization.returnPeriod,'Normalized finite return map']);
      // a different seed is a different system: the return map is dropped, the ordinary Julia engine returns
      await page.evaluate(()=>{const F=FractalLab;F.apply({...F.clone(F.cfg),seed:{re:-0.12,im:0.75}});}); await settle(page);
      assert.deepEqual(await page.evaluate(()=>[cfg.returnMap,eng.name]),[null,'Julia set']);
      await page.waitForFunction(()=>/c=-0\.12,0\.75/.test(location.hash)&&!/rk=/.test(location.hash),null,{timeout:10000});   // the link is written 250 ms after a change
      assert.deepEqual(errors,[]);
    }finally{await browser.close();}
  });
}

test('Green potential of normalized return is measured in native coordinates, not return counts',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const hash='#f=julia&jp=4&c=0,0&rk=2&rs=0.4,0.3&x=0&y=0&w=8&m=escape&it=30';
  await page.goto(BASE+'birth-of-structure-lab/'+hash,{waitUntil:'load'});await settle(page);
  assert.equal(await page.evaluate(()=>base.G),null);
  await page.evaluate(()=>setMode('potential'));await settle(page);
  const check=()=>page.evaluate(()=>{
   const L=base,g=gridFor(L,L.W,L.H,L.sx),s=cfg.returnMap.scale;
   let outside=0,inside=0,maxError=0,masks=0;
   for(let y=3;y<L.H;y+=29)for(let x=3;x<L.W;x+=23){
    const u=g.or+x*g.exr+y*g.eyr,v=g.oi+x*g.exi+y*g.eyi,r=Math.hypot(s.re*u-s.im*v,s.im*u+s.re*v),i=y*L.W+x;
    if(r>1.02){outside++;const want=Math.log(Math.log(r));if(!Number.isFinite(L.G[i]))masks++;else maxError=Math.max(maxError,Math.abs(greenLogAt(L,i)-want));}
    else if(r<.98){inside++;if(!Number.isNaN(L.G[i]))masks++;}
   }
   return {outside,inside,maxError,masks,mode:cfg.mode,period:cfg.returnMap.period};
  });
  for(const period of [2,4]){
   if(period===4){await page.evaluate(()=>FractalLab.apply({...FractalLab.clone(cfg),returnMap:{...cfg.returnMap,period:4}},{...view}));await settle(page);}
   const q=await check();assert.equal(q.period,period);assert.equal(q.mode,'potential');assert.ok(q.outside>20&&q.inside>20,JSON.stringify(q));assert.equal(q.masks,0);assert.ok(q.maxError<1e-9,JSON.stringify(q));
  }
  await page.waitForFunction(()=>/m=potential/.test(location.hash)&&/rk=4/.test(location.hash));await page.reload({waitUntil:'load'});await settle(page);
  assert.equal((await check()).period,4);assert.equal((await check()).masks,0);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('screens switch between original and renormalized Airplane and restore both',async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const page=await ctx.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const a=sys.find(s=>s.ref==='comb:p3-3-4');
    await page.goto(BASE+'birth-of-structure-lab/'+S.prepareLink([{...a,rep:'original'},{...a,rep:'renormalized'}],'screens.html').replace(/^screens\.html/,'screens.html'),{waitUntil:'load'});
    const ready=n=>page.waitForFunction(n=>document.querySelectorAll('iframe').length===n&&[...document.querySelectorAll('iframe')].every(f=>f.contentWindow.FractalLab&&f.contentWindow.settled()),n,{timeout:90000});
    const kinds=()=>page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>[f.contentWindow.FractalLab.cfg.seed.re,f.contentWindow.FractalLab.cfg.returnMap??null]));
    const original=[a.record.c.re,null], endpoint=[a.reps.renormalized.renormalization.c.re,null];
    await ready(2); assert.deepEqual(await kinds(),[original,endpoint]);
    await page.locator('.screen .tag').first().click(); await ready(2);
    assert.deepEqual(await kinds(),[endpoint,endpoint]);
    await page.locator('.screen .tag').first().click(); await ready(2);
    assert.deepEqual(await kinds(),[original,endpoint]);
    await page.waitForTimeout(1500); await page.reload({waitUntil:'load'}); await ready(2);
    assert.deepEqual(await kinds(),[original,endpoint]);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
});
