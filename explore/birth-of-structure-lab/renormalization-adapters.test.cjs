'use strict';
/* General renormalization: Gₙ(w) = Aₙ [f^N(q + w/Aₙ) − q], N = p·mⁿ, for every registered dynamical family. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('./renormalization-math.js'),FK=require('./family-kernels.js'),A=require('./renormalization-adapters.js'),U=require('../../shared/universality/return-field.js');
const saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../../shared/universality/classes.json'),'utf8')),registry=U.buildRegistry(saved);
const K=FK.kernel,C=R.C;
const config=(fam,params={})=>{const fk=FK.defaults();Object.assign(fk[fam],params);return {fractal:FK.FAMILIES[fam].spaces.dynamical.id,fk,mode:FK.FAMILIES[fam].spaces.dynamical.defaultLayer};};
const poly=(d,re,im=0)=>({fractal:'julia',juliaPower:d,seed:{re,im}});
const near=(a,b,t,msg='')=>assert.ok(a&&b&&R.abs(R.sub(a,b))<=t,msg+' '+(a&&R.format(a,14))+' vs '+(b&&R.format(b,14)));
const known=(c,id)=>{const a=A.adapter(c),x=A.accumulations(a,registry,saved).find(k=>k.id===id);assert.ok(x,id);return x;};
const SINE=known(config('sine'),'sine-doubling').params;

/* Independent evaluations, written from the formulas; none of them uses the kernel. */
const mul=R.mul,div=R.div,add=(a,b)=>C(a.re+b.re,a.im+b.im),pow=(z,n)=>{let r=C(1);for(let i=0;i<n;i++)r=mul(r,z);return r;};
const exp=z=>C(Math.exp(z.re)*Math.cos(z.im),Math.exp(z.re)*Math.sin(z.im)),sin=z=>C(Math.sin(z.re)*Math.cosh(z.im),Math.cos(z.re)*Math.sinh(z.im)),cos=z=>C(Math.cos(z.re)*Math.cosh(z.im),-Math.sin(z.re)*Math.sinh(z.im));
const horner=(coef,u)=>{let r=C(0);for(let k=coef.length-1;k>=0;k--)r=add(mul(r,u),Array.isArray(coef[k])?C(...coef[k]):C(coef[k]));return r;};
const INDEPENDENT={
  sine:[{lambda:C(1.5,.2)},p=>z=>mul(p.lambda,sin(z))],
  tangent:[{lambda:C(.4,.6)},p=>z=>mul(p.lambda,div(sin(z),cos(z)))],
  cubic:[{lambda:C(-1.5,.1)},p=>z=>add(pow(z,3),mul(p.lambda,z))],
  joukowski:[{c:C(-.8,.1),n:1},p=>z=>add(add(pow(z,p.n),div(C(1),pow(z,p.n))),p.c)],
  rational:[{c:C(-.6,.1),b:C(.1,.05)},p=>z=>div(add(mul(z,z),p.c),add(C(1),mul(p.b,mul(z,z))))],
  mcmullen:[{lambda:C(-.01,.004),n:3,m:2},p=>z=>add(pow(z,p.n),div(p.lambda,pow(z,p.m)))],
  newton:[{lambda:C(0,.3247)},p=>z=>{const h=C(z.re+.5,z.im),g=R.sub(mul(h,h),mul(p.lambda,p.lambda)),q=C(z.re-1,z.im),v=mul(q,g),d=add(g,mul(q,C(2*h.re,2*h.im)));return R.sub(z,div(v,d));}],
  anti:[{c:C(-.6,.2),n:3},p=>z=>add(pow(C(z.re,-z.im),p.n),p.c)],
  composition:[{lambda:C(.2,.1)},p=>z=>add(mul(p.lambda,exp(mul(z,z))),mul(R.sub(C(1),p.lambda),exp(C(2*z.re,2*z.im))))],
  ikeda:[{c:C(.4,.1)},p=>z=>add(p.c,mul(C(p.retention),mul(z,exp(C(0,p.theta-p.kappa*(z.re*z.re+z.im*z.im))))))],
  feigenbaum4fp:[{},()=>z=>horner(FK.ufpModel('feigenbaum4fp').series.coefficients,pow(z,4))],
  gskfp:[{},()=>z=>horner(FK.ufpModel('gskfp').series.coefficients,pow(z,2))],
  universality:[{},()=>z=>{const a=FK.UNIVERSAL_MODELS[0].a,u=mul(z,z);return horner(a.filter((_,i)=>i%2===0).map((x,i)=>[x,a[2*i+1]]),u);}]
};

test('every registered family has a declared provider or explicit unavailability, with only supported modes',()=>{
  const list=A.coverage();
  assert.deepEqual(list.map(r=>r.family).sort(),Object.keys(FK.FAMILIES).sort());
  for(const r of list){
    assert.ok(['classical','experimental','spatial','unavailable'].includes(r.status));
    if(r.status==='unavailable'){assert.equal(r.declared,false);assert.equal(r.adapter,null);assert.deepEqual(r.modes,[]);assert.match(r.reason,/No renormalization provider/);continue;}
    assert.equal(r.declared,true);
    assert.deepEqual(r.modes,r.status==='spatial'?['space']:['time','space'],r.family);
    if(r.status!=='classical')assert.ok(r.reason.length>40,r.family+' explains itself');
    if(r.status==='classical')assert.ok(r.centers.some(q=>q.order>=2)||r.family==='newton',r.family+' has a critical point');
  }
  assert.equal(A.adapter({fractal:'mandelbrot'}),null);assert.equal(A.adapter({fractal:'sineparam',fk:FK.defaults()}),null);
  const inversion=config('expinversion');const inv=A.adapter(inversion);assert.deepEqual(inv.modes,['space']);assert.equal(inv.run,null);assert.match(FK.returnBlocked(inversion),/not supported yet/);
  // exponential explicitly declares a spatial-only provider
  const e=A.adapter({fractal:'exponential'});assert.deepEqual(e.modes,['space']);assert.match(e.reason,/asymptotic value/);
});

test('a missing provider is not a numerical fallback; declared experimental tools remain eligible',()=>{
  const c=config('sine'),old=A.RULES.sine;
  assert.equal(A.capability(c).kind,'classical');
  try{
    delete A.RULES.sine;   // model a future family with an evaluator but no renormalizer
    const absent=A.capability(c);
    assert.equal(absent.status,'unavailable');assert.deepEqual(absent.modes,[]);assert.match(absent.reason,/No renormalization provider/);
    assert.equal(A.adapter(c),null);assert.equal(A.resolveCenter(c,'k0'),null);
    const row=A.coverage().find(r=>r.family==='sine');assert.equal(row.declared,false);assert.equal(row.status,'unavailable');assert.equal(row.adapter,null);
  }finally{A.RULES.sine=old;}
  assert.equal(A.capability(c).status,'available');assert.ok(A.adapter(c).run);
  assert.equal(A.capability(config('tangent')).status,'experimental');
  assert.equal(A.capability(config('general')).status,'experimental');
  assert.deepEqual(A.capability(config('henon')).modes,['space']);
  assert.deepEqual(A.capability(config('moonshine',{chart:'disk'})).modes,['space']);
  assert.equal(A.capability(poly(17,-1)).status,'unavailable');
  assert.equal(A.capability(poly(2,-1)).status,'available');
});

test('critical points: positions, orders and degeneracies, checked on f′ and by the argument principle',()=>{
  const cases=[['sine',{}],['cubic',{}],['rational',{}],['joukowski',{n:3}],['mcmullen',{n:3,m:2,lambda:C(.02,.01)}],['elliptic',{}],['newton',{lambda:C(.2,.1)}],['anti',{n:4}],['composition',{}],['zeta',{}],['feignewton',{}],['moonshine',{}],['feigenbaumfp',{}],['feigenbaum6fp',{}],['gskfp',{}]];
  for(const [f,p] of cases){const a=A.adapter(config(f,p)),out=new Float64Array(4);
    for(const q of a.centers.filter(q=>q.free)){
      assert.equal(a.run(1,q.re,q.im,out),0,f+' '+q.id+' is not a pole');assert.ok(Math.hypot(out[2],out[3])<1e-6,f+' f′('+q.id+') = '+Math.hypot(out[2],out[3]));
      if(f!=='anti')assert.equal(A.criticalOrder(a.run,q),q.order,f+' order at '+q.id);
    }}
  const c=(f,p)=>A.adapter(config(f,p)).centers;
  assert.equal(c('sine')[0].re,Math.PI/2,'sine starts at π/2, not 0');
  assert.equal(c('cubic',{lambda:C(0)})[0].order,3);assert.equal(c('cubic').length,2);
  assert.equal(c('joukowski',{n:5}).length,10);assert.equal(c('mcmullen',{n:4,m:3}).length,7);assert.equal(c('elliptic').length,3);
  assert.equal(c('mcmullen',{lambda:C(0)}).length,0);assert.equal(c('sine',{lambda:C(0)}).length,0);assert.equal(c('rational',{c:C(10),b:C(.1)}).length,0,'bc = 1 is constant');
  assert.equal(c('newton',{lambda:C(0,Math.sqrt(3)/2)}).filter(q=>q.free).length,0,'at λ = i√3/2 the point 0 is a pole');assert.equal(c('newton',{lambda:C(.5)}).filter(q=>q.free).length,0,'at λ = 1/2 the point 0 is a root');
  near(c('zeta').find(q=>q.re>-3),C(-2.717262829204574),1e-8);   // first zero of ζ′ on the negative axis
  for(const f of ['tangent','ikeda','henon'])assert.ok(c(f).every(q=>q.regular&&q.order===1));
  // other critical points are reachable: far sine points, and one picked next to a composition point
  assert.equal(A.resolveCenter(config('sine'),'k7').center('k7').re,Math.PI/2+7*Math.PI);
  const a=A.adapter(config('composition')),q=a.centers[1];near(a.nearest(C(q.re+.03,q.im-.02)),q,1e-9);
});

test('levels 0–3 equal direct composition and conjugation, for every family with a return map',()=>{
  for(const [f,[params,make]] of Object.entries(INDEPENDENT)){
    const c=config(f,params),p=c.fk[f],g=make(p),a=A.adapter(c),q=a.center(),alpha=C(-1.7,.4);let compared=0;
    for(const base of [1,3])for(let n=0;n<=3;n++){
      const N=base*2**n,s=R.scale('constant',{c:C(0),d:2,m:2,n,alpha}),ret={period:N,q:C(q.re,q.im),scale:div(C(1),s)};
      for(const w of [C(.11,.07),C(-.23,.05),C(.05,-.31)]){
        let z=add(q,div(w,s));for(let i=0;i<N;i++){z=g(z);}
        const want=mul(s,R.sub(z,q)),got=A.step(a,q,N,s,w);if(!R.finite(want)||R.abs(z)>1e3||got.status)continue;
        const D=R.abs(got.derivative);if(D>1e6)continue;   // expanding orbits amplify rounding by |D|
        near(got.value,want,1e-10*Math.max(1,R.abs(want),D),f+' n='+n+' p='+base);compared++;
        // the renderer's kernel performs the same step: after one return its last point is q + s·G(w)
        const P=FK.workerParams(c.fractal,c.fk,{maxIt:1,ret}),out=K.sampleFamily(w.re,w.im,P,new Float64Array(20));
        if(out[4]===7||out[4]===8)near(C(out[6],out[7]),z,1e-10*Math.max(1,R.abs(z),D),f+' renderer n='+n);
      }
    }
    assert.ok(compared>=12,f+' compared '+compared);
  }
});

test('elliptic, zeta, Moonshine, Feigenbaum Newton and the continued g₂: N steps of the renderer are N native evaluations',()=>{
  for(const f of ['elliptic','zeta','moonshine','feignewton','feigenbaumfp','feigenbaum6fp','feigenbaum12fp']){
    const c=config(f),a=A.adapter(c),q=a.centers.find(x=>x.free),P0=FK.workerParams(c.fractal,c.fk);let n=0;
    for(const N of [1,2,3,4,8])for(const w of [C(.02,.01),C(-.05,.03),C(.08,-.02)]){
      const s=C(.3,-.2);let z=add(q,mul(s,w)),ok=true;for(let i=0;i<N&&ok;i++){const e=K.familyEval(P0,z.re,z.im);if(e.status)ok=false;else z=C(...e.f);}
      if(!ok||R.abs(z)>1e3)continue;
      const P=FK.workerParams(c.fractal,c.fk,{maxIt:1,ret:{period:N,q,scale:s}}),out=K.sampleFamily(w.re,w.im,P,new Float64Array(20));
      if(out[4]===7){near(C(out[6],out[7]),z,1e-9*Math.max(1,R.abs(z)),f+' N='+N);n++;}
      near(A.step(a,q,N,div(C(1),s),w).value,div(R.sub(z,q),s),1e-8*Math.max(1,R.abs(z)/R.abs(s)),f);
    }
    assert.ok(n>=3,f+' '+n);
  }
});

test('native classification survives: escape, poles, roots, excursions and cycles are read once per return',()=>{
  const sample=(c,w,ret,maxIt=400)=>K.sampleFamily(w.re,w.im,FK.workerParams(c.fractal,c.fk,{maxIt,ret}),new Float64Array(20));
  const seen=new Set();
  for(const [f,p,centre] of [['mcmullen',{lambda:C(-.01),n:3,m:3}],['cubic',{lambda:C(-1.5)}],['newton',{lambda:C(.2,.1)}],['sine',{lambda:C(1.5,.2)}],['tangent',{lambda:C(.4,1.2)}],['rational',{}],['anti',{c:C(-1.1)}]]){
    const c=config(f,p),q=A.adapter(c).center(),one={period:1,q:C(q.re,q.im),scale:C(1)};
    for(let i=0;i<120;i++){
      const w=C(3*Math.cos(i*2.4)*Math.sqrt(i/120),3*Math.sin(i*2.4)*Math.sqrt(i/120)),z=add(q,w),native=sample(c,z,null,1200);
      const g1=sample(c,w,one,1200);assert.equal(g1[4],native[4],f+' period 1 is the map itself');assert.equal(g1[0],native[0]);
      for(const N of [2,3,6]){
        const g=sample(c,w,{...one,period:N},1200/N);
        if([1,3,4,5].includes(native[4])){assert.equal(g[4],native[4],f+' N='+N+' state '+native[4]+' → '+g[4]);assert.equal(g[10],native[10],'same destination or route');if(native[0]!==65535)assert.equal(g[0],Math.ceil(native[0]/N));seen.add(native[4]);}
        if(native[4]===2&&g[4]===2){const gcd=(a,b)=>b?gcd(b,a%b):a,k=gcd(native[5],N);assert.equal(g[5],native[5]/k,f+' period of the return map');
          if(f!=='anti')assert.ok(Math.abs(Math.hypot(g[6],g[7])-Math.hypot(native[6],native[7])**(N/k))<1e-6,f+' multiplier');seen.add(2);}
      }
    }
  }
  // orbits that land on a pole end there, in the return that contains it
  for(const [f,p,q,N] of [['tangent',{lambda:C(.4,1.2)},C(Math.PI/2),3],['rational',{},C(...(()=>{const P=FK.workerParams('rational',FK.defaults());return [P.px,P.py];})()),2]]){const c=config(f,p),g=sample(c,C(0),{period:N,q,scale:C(1)});assert.equal(g[4],4,f);assert.equal(g[0],1);}
  assert.deepEqual([...seen].sort(),[1,2,3,5]);
});

test('measured scale and α: self-normalization, complex phase, base period, undefined cases',()=>{
  for(const c of [poly(2,-1.38,.01),poly(5,-.7,.2),config('sine',{lambda:C(2.5,.05)}),config('cubic',{lambda:C(-2.1,.03)}),config('mcmullen',{lambda:C(.05,.02),n:2,m:2})]){
    const a=A.adapter(c),q=a.center();
    for(const [p,m,n] of [[1,2,3],[3,2,1],[1,3,1]]){let s;try{s=A.measuredScale(a,q,p,m,n);}catch(e){continue;}
      const D0=A.displacements(a,q,p,m,0)[0].D;near(A.step(a,q,A.period(p,m,n,1e5),s,C(0)).value,D0,1e-9*Math.max(1,R.abs(s)),'G(0) = D₀');}
  }
  const bad=(c,p,m,n,re)=>{const a=A.adapter(c);assert.throws(()=>A.measuredScale(a,a.center(),p,m,n),re);};
  bad(poly(2,-1),1,2,1,/superstable/);bad(poly(2,1),1,2,6,/overflows/);bad(config('tangent'),1,2,1,/undefined/);
  assert.equal(A.measuredAlpha([{D:C(1),digits:15},{D:C(0),digits:0}],1),null);
  assert.throws(()=>A.period(1,2,20,4096));assert.throws(()=>A.period(0,2,1,4096));
});

test('α comes from order, multiplier, symmetry and this orbit, never from the global degree or a nearby parameter',()=>{
  const best=(c,p,m)=>{const a=A.adapter(c),l=A.match(a,a.center(),p,m,registry);return [A.automatic(l),l];};
  const classes=[[poly(2,-1.4011551890920506),1,2,'quadratic-doubling'],[poly(2,-1.7798180758349913),3,2,'quadratic-doubling'],[poly(4,-1.1683633962002842),1,2,'quartic-doubling'],[poly(6,-1.1097630248579928),1,2,'sextic-doubling'],
    [config('sine',SINE),1,2,'quadratic-doubling'],[config('newton',{lambda:C(0,.324746355369775669)}),2,2,'quadratic-doubling'],[config('anti',{n:2,c:C(-1.4011551890920506)}),1,2,'quadratic-doubling'],[config('anti',{n:4,c:C(-1.1683633962002842)}),1,2,'quartic-doubling']];
  for(const [c,p,m,id] of classes){const [k]=best(c,p,m);assert.equal(k?.id,id,c.fractal);assert.equal(k.evidence,'confirmed',c.fractal+' '+k.error);}
  // complex tripling and its conjugate are told apart by the measured phase
  const t=saved.mandelbrotPoints.find(x=>x.id==='tripling-upper').center;
  assert.equal(best(poly(2,t.re,t.im),1,3)[0].id,'quadratic-tripling-upper');assert.equal(best(poly(2,t.re,-t.im),1,3)[0].id,'quadratic-tripling-lower');
  // grouped doubling uses α², not a new constant
  const [g]=best(poly(2,-1.4011551890920506),1,4);assert.equal(g.group,2);near(g.alpha,R.powInt(registry.get('quadratic-doubling').alpha.value,2),1e-12);assert.equal(g.evidence,'confirmed');
  // starting multiplier and the base return of a window cascade
  for(const [c,m] of [[poly(2,t.re,t.im),3],[poly(2,-1.4011551890920506),2],[poly(2,-.2,.7),2],[config('gskfp'),3]]){const a=A.adapter(c);assert.equal(A.multiplier(a,a.center(),registry),m);}
  for(const [c,p] of [[poly(2,-1.7798180758349913),3],[config('newton',{lambda:C(0,.324746355369775669)}),2],[poly(2,-.5),null]]){const a=A.adapter(c);assert.equal(A.baseReturn(a,a.center(),2,registry),p);}
  // moonshine, both free critical points
  for(const id of ['upper','lower']){const base=config('moonshine'),x=known(base,'moon-feigenbaum-'+id),c=config('moonshine',x.params),a=A.adapter(c),k=A.automatic(A.match(a,a.center(x.center),x.p,2,registry));assert.equal(k?.id,'quadratic-doubling');assert.equal(k.evidence,'confirmed');}
  // no class: wrong order, wrong multiplier, no symmetry, regular points, antiholomorphic complex slice
  for(const [c,p,m] of [[poly(3,-.8),1,2],[poly(5,-1.1),1,2],[poly(2,-1.4),1,3],[poly(2,-.2,.7),1,2],[config('cubic',{lambda:C(0)}),1,2],[config('tangent'),1,2],[config('ikeda'),1,2],[config('anti',{c:C(-.5,.4)}),1,2],[config('composition',{lambda:C(.2,.3)}),1,2]])
    assert.deepEqual(best(c,p,m)[1],[],JSON.stringify([c.fractal,m]));
  for(const f of Object.keys(FK.FAMILIES)){const a=A.adapter(config(f)),q=a?.center();if(!q)continue;for(const k of A.match(a,q,1,2,registry))assert.equal(k.order,q.order,f+' never receives α of another order');}
  // off the cascade a real quadratic keeps the class only as provisional
  assert.equal(best(poly(2,-1.2),1,2)[0].evidence,'provisional');
  assert.equal(best(config('feigenbaum12fp'),1,2)[0].evidence,'stored');
});

/* ---------- research validation: measured normalization only, no α supplied ---------- */
const distance=(c,p,n,model,center)=>{const a=A.adapter(c),q=a.center(center),k=registry.get(model);return A.universalDistance(a,q,A.period(p,k.repetition,n,1e5),k.model,Math.abs(k.alpha.value.im)>0).max;};
test('quadratic and sine converge to the same universal function; quartic and sextic to their own',()=>{
  const report={};
  for(const [name,c,p,own] of [['quadratic',poly(2,-1.4011551890920506),1,'quadratic-doubling'],['sine',config('sine',SINE),1,'quadratic-doubling'],['newton',config('newton',{lambda:C(0,.324746355369775669)}),2,'quadratic-doubling'],['window 3',poly(2,-1.7798180758349913),3,'quadratic-doubling'],['quartic',poly(4,-1.1683633962002842),1,'quartic-doubling'],['sextic',poly(6,-1.1097630248579928),1,'sextic-doubling']]){
    const first=distance(c,p,1,own),last=distance(c,p,6,own);report[name]=[first,last];
    assert.ok(last<1e-3&&last<first/20,name+': '+first+' → '+last);
    for(const other of ['quadratic-doubling','quartic-doubling','sextic-doubling'])if(other!==own)assert.ok(distance(c,p,6,other)>.05,name+' stays away from '+other);
  }
  console.log('distance to the stored universal function, level 1 → 6:',JSON.stringify(report));
});
test('control cases off the accumulation point do not converge',()=>{
  for(const c of [poly(2,-1.35),poly(2,-1.45),config('sine',{lambda:C(2.6)}),poly(4,-1.1)]){
    const a=A.adapter(c),q=a.center(),own=q.order===4?'quartic-doubling':'quadratic-doubling';const last=A.universalDistance(a,q,64,registry.get(own).model,false);
    assert.ok(!last||last.max>.05,c.fractal+' '+last?.max);
  }
});
test('consecutive maps: the change shrinks at the accumulation point and not away from it',()=>{
  const run=(c,p)=>{const a=A.adapter(c),q=a.center();return [2,6].map(n=>A.consecutive(a,q,p,2,n,A.measuredScale(a,q,p,2,n),A.measuredScale(a,q,p,2,n-1)));};
  for(const c of [poly(2,-1.4011551890920506),config('sine',SINE)]){const [x,y]=run(c,1);assert.equal(y.fraction,1);assert.ok(y.max<x.max/20,x.max+' → '+y.max);}
  const [,chaos]=run(poly(2,-1.45),1);assert.ok(chaos.max>1e-2||chaos.fraction<1);
  // before the accumulation point the maps can also settle, but on a constant (the attracting cycle): αₖ → 1, not to a universal α
  const a=A.adapter(poly(2,-1.3)),rows=A.displacements(a,a.center(),1,2,8);near(A.measuredAlpha(rows,8),C(1),1e-6);
});
test('stored universal fixed points reproduce themselves: α g^m(w/α) = g(w)',()=>{
  for(const [f,m,t] of [['feigenbaumfp',2,1e-12],['feigenbaum4fp',2,1e-6],['feigenbaum6fp',2,1e-3],['gskfp',3,1e-5]]){
    const a=A.adapter(config(f)),q=a.center(),k=A.automatic(A.match(a,q,1,m,registry));assert.equal(k.evidence,'stored');
    for(const n of [1,2])for(const w of [C(0),C(.3,.1),C(-.5,.2),C(.6,0)]){const g=A.step(a,q,1,C(1),w).value;near(A.step(a,q,m**n,R.powInt(k.alpha,n),w).value,g,n===2?40*t:t,f+' level '+n);}
  }
});

test('links, orbits and markers live in the plane of the return map',()=>{
  const c=config('sine',SINE),q=A.adapter(c).center(),s=C(-.16,.05);c.renorm={key:FK.returnKey(c),period:4,q:C(q.re,q.im),scale:s};
  assert.ok(FK.returnOf(c));const h=FK.hashParts(c),back=FK.fromHash({...h,m:'waves'},{fractal:'sine',fk:FK.defaults(),mode:'waves'});
  assert.equal(FK.systemKey(back),FK.systemKey(c));assert.notEqual(FK.systemKey(c),FK.systemKey({...c,renorm:null}));
  assert.equal(FK.returnOf({...c,fk:{...c.fk,sine:{lambda:C(2)}}}),null,'another λ drops it');assert.equal(FK.returnOf({...c,fractal:'sineparam'}),null);
  const m=FK.markers(c,'critical-points',{x0:-3,x1:3,y0:-3,y1:3}).find(m=>Math.abs(m.x)+Math.abs(m.y)<1e-9);assert.ok(m,'q is drawn at w = 0');
  const o=FK.orbit(c,.2,.1,3),P=FK.workerParams('sine',c.fk);let z=FK.fromReturn(c.renorm,.2,.1);for(let k=1;k<=3;k++){for(let i=0;i<4;i++)z=K.familyEval(P,...z).f;const w=FK.toReturn(c.renorm,...z);assert.ok(Math.hypot(o[2*k]-w[0],o[2*k+1]-w[1])<1e-9);}
  for(const f of ['henon'])assert.match(FK.returnBlocked(config(f)),/pair/);assert.match(FK.returnBlocked(config('moonshine',{chart:'disk'})),/half-plane/);
  for(const f of Object.values(FK.FAMILIES))if(A.capability(config(f.id)).modes.includes('time'))assert.ok(FK.returnLayer(f.spaces.dynamical.id),f.id+' has a layer for return maps');
  assert.ok(FK.iterations('sine',1,12,FK.defaults(),{period:4096})<=300);assert.ok(FK.iterations('zeta',1,12,FK.defaults(),{period:1024})<=24);
});

test('Quadratic period-four tripling follows the critical orbit through level six',()=>{
  const a=A.adapter(poly(2,-.153148130778,1.03751487124)),q=a.center();
  const rows=A.displacements(a,q,4,3,6);
  assert.deepEqual(rows.map(r=>r.N),[4,12,36,108,324,972,2916]);
  [.06355228,.01974322,.00626450,.00198503,.00062902,.00019933,.00006318].forEach((r,i)=>assert.ok(Math.abs(R.abs(rows[i].D)-r)<1e-8));
  near(A.measuredAlpha(rows,6),C(-2.097087,-2.356927),1e-6);
  assert.throws(()=>A.period(4,3,7,a.maxPeriod));
  assert.equal(A.period(128,100,0,a.maxPeriod),128);
});

test('Fibonacci clock uses additive return times and measured critical scales',()=>{
 const ref=saved.mandelbrotPoints.find(x=>x.id==='fibonacci');
 const a=A.adapter(poly(2,ref.center.re));
 const clock={rule:'fibonacci',p:1,q:2,maxLevel:9};
 const center={re:0,im:0};
 const rows=A.displacements(a,center,1,2,9,clock);
 assert.deepEqual(rows.map(r=>r.N),[1,2,3,5,8,13,21,34,55,89]);
 let z=0;const orbits=[0];for(let i=1;i<=89;i++){z=z*z+ref.center.re;orbits.push(z);}
 for(const row of rows){
  near(row.D,C(orbits[row.N]),1e-13);
  near(A.measuredScale(a,center,1,2,row.k,clock),C(orbits[1]/orbits[row.N]),1e-6*Math.abs(orbits[1]/orbits[row.N]));
 }
 assert.throws(()=>A.period(1,2,10,16384,clock),/precision limit/);
 assert.deepEqual([0,1,2,3].map(n=>A.period(2,2,n,16384,{rule:'fibonacci',p:2,q:4,maxLevel:8})),[2,4,6,10]);
 assert.deepEqual([0,1,2,3].map(n=>A.period(2,3,n,16384)),[2,6,18,54]);
});

test('McMullen c-slice at λ = 0 is zⁿ + c: one critical point 0 of local degree n, with exact returns',()=>{
  for(const n of [2,3,5]){
    const at=C(-.7,.2), c=config('mcmullen',{n,m:2,lambda:C(0),slice:'c',c:at}), a=A.adapter(c);
    assert.deepEqual(a.centers.map(q=>[q.re,q.im,q.order,q.free]),[[0,0,n,true]]); assert.equal(a.status,'classical'); assert.equal(A.criticalOrder(a.run,C(0)),n,'measured from f′');
    const out=new Float64Array(4);
    for(const z0 of [C(0),C(.3,-.4),C(-.2,.5)])for(const N of [1,3,6]){ let z=z0; for(let k=0;k<N;k++)z=add(pow(z,n),at); assert.equal(a.run(N,z0.re,z0.im,out),0); near(C(out[0],out[1]),z,1e-12*Math.max(1,Math.hypot(z.re,z.im)),'n='+n+' N='+N); }
  }
  // any λ ≠ 0, however small, has the pole and its n + m critical points; the λ-plane keeps its own rule at 0
  assert.equal(A.adapter(config('mcmullen',{n:3,m:2,lambda:C(1e-12),slice:'c',c:C(.1)})).centers.length,5);
  assert.equal(A.adapter(config('mcmullen',{n:3,m:2,lambda:C(0)})).centers.length,0);
});
