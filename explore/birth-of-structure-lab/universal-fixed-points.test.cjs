'use strict';
/* Universal Fixed Points · quadratic Feigenbaum fixed point (period doubling, critical degree 2).
   The evaluator continues g(z) = α g(g(z/α)), g(0) = 1, beyond its local Taylor disk with Buff's Lemma 5 form
   g = αⁿ g∘fⁿ, f(z) = g(λz). These tests check the function, its continuation, both dynamical modes, the domain
   states (evaluated / unresolved / numerical failure; never "outside" for this model) and the registry integration. */
const test=require('node:test'), assert=require('node:assert/strict'), path=require('node:path');
const FK=require('./family-kernels.js'), K=FK.kernel;
const FIXED=require('../../shared/universality/fixed-points.json');
const FAM='feigenbaumfp', M=FK.ufpModel(FAM), L=M.lambda;
const P=(mode='native',maxIt=4000,over={})=>{ const q=FK.workerParams(FAM,{[FAM]:{mode}},{maxIt}); q.uwork=Math.max(64,4*maxIt); q.udepth=48; return Object.assign(q,over); };
const ev=(x,y,p=P())=>K.ufpEvaluate(p,x,y);
const abs=z=>Math.hypot(z[0],z[1]), sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const rel=(a,b)=>abs(sub(a,b))/Math.max(1,abs(b));

test('model data: coefficients are the snapshot of shared/universality/fixed-points.json; α and λ agree with the literature',()=>{
  const m=FIXED.models.find(m=>m.id===M.id);
  assert.deepEqual(M.series.coefficients,m.series.coefficients.map(Number));
  assert.equal(M.alpha,Number(m.alpha)); assert.equal(M.lambda,Number(m.lambda));
  // Feigenbaum's α (Briggs 1991 and later): 2.502907875095892822283902873218…
  assert.ok(Math.abs(M.alpha+2.502907875095892822283902873218)<1e-15);
  assert.ok(Math.abs(M.lambda-1/2.502907875095892822283902873218)<1e-16);
  // Feigenbaum's published coefficients of g (J. Stat. Phys. 21, 1979), 7 digits
  const ref=[1,-1.5276330,0.1048152,0.0267057,-0.0035274,0.0000816];
  ref.forEach((v,k)=>assert.ok(Math.abs(M.series.coefficients[k]-v)<6e-8,'coefficient of z^'+(2*k)));
  assert.equal(M.series.localRadius,2); assert.ok(M.series.radiusEstimate>M.series.localRadius*1.4);
  assert.ok(M.references.some(r=>r.url==='https://arxiv.org/abs/math/9711216'));
  for(const key of ['id','title','universality','criticalDegree','repetition','normalization','alpha','lambda','series','construction','modes','budgets','precision','references']) assert.ok(M[key]!==undefined,key);
});

test('normalization at zero, even symmetry and derivative accuracy',()=>{
  const g0=ev(0,0); assert.ok(g0.ok); assert.deepEqual(g0.value,[1,0]); assert.equal(abs(g0.derivative),0);
  assert.ok(Math.abs(ev(1,0).value[0]+L)<1e-15,'g(1) = −λ');
  for(const z of [[0.3,0.2],[1.7,-0.4],[2.6,0.9],[4.2,-1.1],[0.4,3.5],[-6,0.3]]){
    const a=ev(...z), b=ev(-z[0],-z[1]); assert.ok(a.ok&&b.ok,String(z));
    assert.ok(rel(a.value,b.value)<1e-13,'even '+z); assert.ok(rel(a.derivative,[-b.derivative[0],-b.derivative[1]])<1e-12,'odd derivative '+z);
    const c=ev(z[0],-z[1]); assert.ok(rel(c.value,[a.value[0],-a.value[1]])<1e-13,'real on the real axis: g(z̄) = conj g(z) '+z);
    const h=1e-6*Math.max(1,abs(z)), p=ev(z[0]+h,z[1]), m=ev(z[0]-h,z[1]), q=ev(z[0],z[1]+h), r=ev(z[0],z[1]-h);
    const dx=[(p.value[0]-m.value[0])/(2*h),(p.value[1]-m.value[1])/(2*h)], dy=[(q.value[0]-r.value[0])/(2*h),(q.value[1]-r.value[1])/(2*h)];
    assert.ok(rel(dx,a.derivative)<1e-7,'g′ by real difference '+z);
    assert.ok(rel([dy[1],-dy[0]],a.derivative)<1e-7,'Cauchy–Riemann (holomorphic continuation) '+z);
  }
});

test('functional equation residual g(g(λz)) + λ g(z): series only inside the disk, continued values outside',()=>{
  // inside: the identity involves only the local Taylor representation (independent of the continuation code)
  for(let k=0;k<48;k++){ const t=2*Math.PI*k/48, z=[1.9*Math.cos(t),1.9*Math.sin(t)], g=ev(...z), w=ev(L*z[0],L*z[1]), gg=ev(...w.value);
    assert.equal(g.generation,0); assert.ok(abs(w.value)<=2,'inner value in the disk');
    assert.ok(abs([gg.value[0]+L*g.value[0],gg.value[1]+L*g.value[1]])/Math.max(1,abs(g.value))<1e-14); }
  for(const z of [[2.5,1],[4,0.2],[0.3,3.2],[6,0],[3.3,-2.2]]){
    const g=ev(...z), w=ev(L*z[0],L*z[1]), gg=ev(...w.value); assert.ok(g.ok&&g.generation>=1);
    assert.ok(abs([gg.value[0]+L*g.value[0],gg.value[1]+L*g.value[1]])/Math.max(1,abs(g.value))<1e-12,String(z));
  }
});

test('Buff, Proposition 1 and Lemma 1: x₀ = g(λx₀) is the first positive zero, x₀/λ critical with g = −1/λ, multiplier −λ',()=>{
  const fx=FK.ufpFixedPoints(FAM), x0=fx.find(f=>f.scaled), xs=fx.find(f=>!f.scaled);
  assert.ok(Math.abs(x0.x-0.8323672369053164)<1e-14&&x0.y===0);
  assert.ok(Math.abs(ev(x0.x,0).value[0])<1e-14,'g(x₀) = 0');
  assert.ok(Math.abs(x0.mu[0]+L)<1e-13&&Math.abs(x0.mu[1])<1e-15,'multiplier of g(λz) at x₀ is −λ');
  const c=ev(x0.x/L,0); assert.ok(c.ok&&c.generation>=1); assert.ok(Math.abs(c.value[0]+1/L)<1e-13,'g(x₀/λ) = −1/λ'); assert.ok(abs(c.derivative)<1e-12,'x₀/λ is critical');
  assert.ok(Math.abs(xs.x-0.5493052461512348)<1e-14&&Math.abs(xs.mu[0]+1.6011913280736425)<1e-12,'repelling fixed point of g');
  const cps=FK.ufpCriticalPoints(FAM,{x0:-3,x1:3,y0:-0.5,y1:0.5});
  assert.ok(cps.some(q=>Math.abs(q.x-x0.x/L)<1e-9&&Math.abs(q.y)<1e-9)&&cps.some(q=>q.x===0&&q.y===0));
  for(const q of cps) assert.ok(abs(ev(q.x,q.y).derivative)<1e-7,'located critical point '+q.x+','+q.y);
});

test('analytic continuation consistency: different local radii give the same continued values within the error estimates',()=>{
  const radii=[1.2,1.6,2], pts=[]; for(let i=0;i<9;i++) for(let j=0;j<9;j++) pts.push([-5+10*i/8+0.013,-4+8*j/8+0.007]);
  let compared=0;
  for(const z of pts){
    const vals=radii.map(r=>ev(...z,P('native',4000,{uR2:r*r})));
    assert.ok(vals.every(v=>v.ok===vals[0].ok),'membership does not depend on the local radius '+z);
    if(!vals[0].ok) continue; compared++;
    for(const v of vals.slice(1)){ const tol=Math.max(1e-12,20*(v.error+vals[0].error)/Math.max(1,abs(v.value)));
      assert.ok(rel(v.value,vals[0].value)<tol,'value '+z); }
  }
  assert.ok(compared>40,'compared '+compared);
});

test('dynamics: native real orbit of 0 stays bounded (Feigenbaum attractor); scaled orbits converge to x₀ with |μ| = λ',()=>{
  const c=m=>({fractal:FAM,fk:{[FAM]:{mode:m}},mode:'ufpoutcome'});
  const nat=FK.classifyPoint(c('native'),0,0,400); assert.equal(nat.state,7,nat.text);
  const pts=K.familyOrbit(P('native',400),0,0,8); assert.deepEqual(pts.slice(0,6).map(v=>+v.toFixed(12)),[0,0,1,0,+(-L).toFixed(12),0]);
  for(let k=1;k<pts.length;k+=2) assert.equal(pts[k],0,'real orbit');
  for(const z of [[0,0],[1.2,0.9],[-3,1],[2.5,-2]]){
    const q=FK.classifyPoint(c('scaled'),...z); assert.equal(q.state,2,q.text); assert.equal(q.period,1);
    const out=new Float64Array(20); K.sampleFamily(...z,P('scaled',200),out); assert.ok(Math.abs(Math.hypot(out[6],out[7])-L)<1e-9,'|μ| = λ');
    assert.ok(Number.isFinite(out[10]),'Koenigs approach time');
  }
  // orbit sensitivity: D_{n+1} = g′(z_n) D_n (native) and λ g′(λ z_n) D_n (scaled)
  for(const mode of ['native','scaled']){
    const p=P(mode,200), z0=[0.31,0.27], n=3, r=K.familyRunOrbit(p,...z0,1,0,false,n);
    let z=z0, D=[1,0]; const s=mode==='scaled'?L:1;
    for(let k=0;k<n;k++){ const q=ev(s*z[0],s*z[1]); D=[s*(q.derivative[0]*D[0]-q.derivative[1]*D[1]),s*(q.derivative[0]*D[1]+q.derivative[1]*D[0])]; z=q.value; }
    assert.ok(Math.abs(r.L-Math.log(abs(D)))<1e-9,mode+' sensitivity'); assert.ok(rel(r.z,z)<1e-12,mode+' orbit');
  }
});

test('domain states: evaluated, unresolved and numerical failure are distinct; nothing is classified outside Ŵ',()=>{
  const out=new Float64Array(20), counts={};
  for(let i=0;i<40;i++) for(let j=0;j<30;j++){ K.sampleFamily(-5+10*(i+.5)/40,-3.75+7.5*(j+.5)/30,P('native',96),out); const d=(out[13]|0)&7; counts[d]=(counts[d]||0)+1;
    if(d===1){ assert.ok(Number.isFinite(out[14])&&out[18]>=0&&out[19]<-6); } else assert.ok(Number.isNaN(out[14])); }
  assert.ok(counts[1]>900&&counts[3]>0,'evaluated and unresolved points at the home view '+JSON.stringify(counts));
  assert.equal(counts[2],undefined,'Ŵ is dense (Buff): no point is reported outside');
  // a robustly unresolved point: larger budgets and other local radii do not resolve it; reason = budget, never "outside"
  for(const [over,why] of [[{},2],[{udepth:200,uwork:1e6},2],[{uR2:1.44},2]]){ const q=ev(2.34,2.94,P('native',4000,over)); assert.equal(q.ok,false); assert.equal(q.reason,why); }
  // the same point in the viewer: state 3 (unresolved) with the reason encoded, and the orbit stops as "evaluation unresolved"
  K.sampleFamily(2.34,2.94,P('native',96),out); assert.equal((out[13]|0)&7,3); assert.equal(out[4],11);
  // exhausted work budget → unresolved (reason 1); non-finite arithmetic → numerical failure (state 4); range → unresolved
  const tiny=ev(6,0,P('native',4000,{uwork:1})); assert.equal(tiny.ok,false); assert.equal(tiny.reason,1);
  const nan=ev(NaN,0); assert.equal(nan.reason,3); K.sampleFamily(NaN,0,P('native',96),out); assert.equal((out[13]|0)&7,4); assert.equal(out[4],6);
  const far=ev(2e4,1); assert.equal(far.reason,4);
  const q=FK.classifyPoint({fractal:FAM,fk:{[FAM]:{mode:'native'}}},2.34,2.94); assert.match(q.text,/unresolved/); assert.doesNotMatch(q.text,/established outside/);
  assert.equal(FK.STATES[11].includes('not a singularity'),true);
});

test('zero contours: Im g = 0 on both axes (g real and even), and on Buff’s skeleton curves found by bisection',()=>{
  for(const x of [0.4,1.3,2.7,5.1]) assert.equal(ev(x,0).value[1],0,'real axis');
  for(const y of [0.4,1.3,2.7]) assert.ok(Math.abs(ev(0,y).value[1])<1e-15*Math.max(1,abs(ev(0,y).value)),'imaginary axis');
  // follow Im g = 0 off the axes: sign change of Im g along a horizontal segment → bisection → Im g ≈ 0 there
  let found=0;
  const im=(x,y)=>{ const q=ev(x,y); return q.ok?q.value[1]:NaN; };   // values only where the continuation succeeded
  for(const y of [1,1.5,2.2]){ let a=0.05, fa=im(a,y);
    for(let k=1;k<=40;k++){ const b=0.05+k*0.1, fb=im(b,y); if(!Number.isFinite(fb)||!Number.isFinite(fa)) break;
      if(Math.sign(fa)!==Math.sign(fb)){ let lo=a,hi=b,ok=true; for(let it=0;it<60&&ok;it++){ const m=(lo+hi)/2, v=im(m,y); ok=Number.isFinite(v); if(Math.sign(v)===Math.sign(fa)) lo=m; else hi=m; }
        const q=ev((lo+hi)/2,y); if(ok&&q.ok){ assert.ok(Math.abs(q.value[1])<1e-9*Math.max(1,abs(q.value)),'Im g = 0 on the contour '+lo+','+y); found++; } }
      a=b; fa=fb; } }
  assert.ok(found>=3);
  // the colour layer marks sign changes of Im g between neighbours
  const r=FK.renderTile(FAM,{[FAM]:{mode:'native'}},{cx:0,cy:0,w:4,a:0},40,30,'ufpzeros',48);
  const cyan=FK.colorize(r.L,'ufpzeros').o.filter(v=>v===((0xFF000000|(255<<16)|(230<<8)|80)>>>0)).length; assert.ok(cyan>20);
});

test('registry and links: family category, modes, layers, deep-link round trip and default view',()=>{
  const f=FK.FAMILIES[FAM], s=FK.SPACES[FAM];
  assert.equal(f.category,'universal-fixed-point'); assert.equal(Object.keys(f.spaces).join(),'dynamical'); assert.equal(FK.otherSpace(FAM),null);
  assert.equal(s.defaultLayer,'ufpoutcome'); assert.ok(s.pinLink);
  for(const m of ['ufpoutcome','ufpdomain','ufpgen','ufpzeros','ufpfmag','ufpfphase','ufpdmag','ufperror','waves','fstate']) assert.ok(s.layers.includes(m),m);
  for(const m of ['escape','potential','binary','externalRays']) assert.ok(!s.layers.includes(m),'no polynomial-specific layer '+m);
  for(const mode of ['native','scaled']){
    const h=Object.fromEntries(FK.hashFor(FAM,{mode},{layer:'ufpdomain'}).split('&').map(p=>p.split('=')));
    assert.equal(h.kfm,mode); assert.equal(h.m,'ufpdomain');
    const back=FK.fromHash(h,{fractal:FAM,fk:FK.defaults(),mode:'ufpdomain'}); assert.equal(back.fk[FAM].mode,mode); assert.equal(back.mode,'ufpdomain');
  }
  assert.equal(FK.normalized(FAM,{mode:'bogus'}).mode,'native'); assert.equal(FK.validate(FAM,{mode:'scaled'}),null);
  const a={fractal:FAM,fk:{[FAM]:{mode:'native'}},mode:'ufpoutcome'}, b={...a,fk:{[FAM]:{mode:'scaled'}}};
  assert.notEqual(FK.systemKey(a),FK.systemKey(b),'switching the mode recomputes'); assert.equal(FK.systemKey(a),FK.systemKey({...a,mode:'ufpdomain'}),'a layer switch is a repaint');
  assert.match(FK.ruleText(FAM,b.fk),/g\(λzₙ\)/); assert.deepEqual(FK.homeView(FAM,a.fk),{cx:0,cy:0,w:8});
  assert.equal(FK.workerParams(FAM,a.fk).nch,12); assert.equal(FK.nchOf(FAM),12);
  const mk=FK.markers(b,'fixed-points',{x0:-2,x1:2,y0:-2,y1:2}); assert.equal(mk.length,1); assert.ok(Math.abs(mk[0].x-0.8323672369053164)<1e-12);
  assert.equal(FK.markers(a,'local-disk',{x0:-2,x1:2,y0:-2,y1:2})[0].r,2);
});

test('every universal fixed-point layer paints in both modes',()=>{
  for(const mode of ['native','scaled']){
    const r=FK.renderTile(FAM,{[FAM]:{mode}},{cx:1,cy:1,w:9,a:0},24,18,'ufpoutcome',48);
    for(const layer of FK.SPACES[FAM].layers.filter(m=>m.startsWith('ufp')||FK.MODE_IDS.has(m))){ const c=FK.colorize(r.L,layer); assert.ok(c&&c.o.length===24*18,layer); }
  }
});


test('orbit reliability: individually acceptable evaluations may accumulate unacceptable uncertainty',()=>{
  const z=[0.549305,0], pp=()=>P('native',100,{utail:2e-7});
  let point=z;
  // Each step itself remains within tolerance; the propagated error exceeds it at step 3.
  for(let i=0;i<4;i++){const q=ev(...point,pp());assert.ok(q.ok);point=q.value;}
  const q=K.familyRunOrbit(pp(),...z,1,0,false,100);
  assert.equal(q.state,11);assert.equal(q.T,3);assert.equal(q.n,2);
  assert.equal(K.familyOrbit(pp(),...z,100).length,6,'overlay stops at the last reliable point');
  const out=K.sampleFamily(...z,pp(),new Float64Array(20));
  assert.equal(out[13],1,'raw function evaluation is still supported');
  assert.equal(out[4],11,'unreliable orbit is not classified as bounded or attracting');
  assert.equal(out[0],3);
});

test('cycle classification requires closure resolved at the available orbit precision',()=>{
  const x=0.8323672369053164;
  const accurate=K.familyRunOrbit(P('scaled',100),x,0,1,0,false,100);
  assert.equal(accurate.state,2);assert.equal(accurate.period,1);
  const noisy=K.familyRunOrbit(P('scaled',100,{utail:2e-7}),x,0,1,0,false,100);
  assert.equal(noisy.state,7);assert.equal(noisy.n,100);assert.equal(noisy.period,0);
});

test('raw measurements stay mode independent, while active critical markers follow the scaled map',()=>{
  const a=new Float64Array(20),b=new Float64Array(20);
  K.sampleFamily(1.2,.9,P('native',100),a); K.sampleFamily(1.2,.9,P('scaled',100),b);
  assert.deepEqual([...a.slice(13)],[...b.slice(13)]);
  for(const id of ['ufpdomain','ufpgen','ufpzeros','ufpfmag','ufpfphase','ufpdmag','ufperror'])
    assert.match(FK.MODES.find(m=>m.v===id).s,/raw g\(z\) in both dynamical modes/);
  const c=mode=>({fractal:FAM,fk:{[FAM]:{mode}}});
  assert.match(FK.classifyPoint(c('scaled'),1.2,.9).text,/Raw g\(z\) domain\/measurement/);
  const box={x0:-8,x1:8,y0:-.1,y1:.1};
  const critical=0.8323672369053164/L;
  for(const [mode,x] of [['native',critical],['scaled',critical/L]]){
    const mk=FK.markers(c(mode),'critical-points',box);
    assert.ok(mk.some(q=>Math.hypot(q.x-x,q.y)<1e-8),mode);
  }
});
