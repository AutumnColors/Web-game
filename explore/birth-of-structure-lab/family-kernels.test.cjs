'use strict';
/* Mathematical regression for the kernel families (family-kernels.js): evaluation, analytic derivatives against
   finite differences, propagated orbit derivatives (spatial and parameter, with moving seeds), symmetries, poles,
   degenerate parameters, numerical stability, the Weierstrass function, classifications and the worker path. */
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const FK=require('./family-kernels.js'), K=FK.kernel, C=FK.C;
const close=(a,b,tol,msg)=>assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<=tol*Math.max(1,Math.hypot(b[0],b[1])),msg+': '+JSON.stringify(a)+' vs '+JSON.stringify(b));
const cm=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const FAMS=['joukowski','sine','mcmullen','tangent','newton','feignewton','elliptic'];
const PARAM={joukowski:C(.3,.4),feignewton:C(.8,.1),sine:C(0.9,0.4),mcmullen:C(0.05,0.03),tangent:C(0.6,0.5),newton:C(0.35,0.45),elliptic:C(-0.3,0.2)};
function fkWith(fam,value,extra={}){ const fk=FK.defaults(); fk[fam]={...fk[fam],...extra,[FK.paramKey(fam)]:value}; return fk; }
const dynP=(fam,value,extra,opt)=>FK.workerParams(FK.FAMILIES[fam].spaces.dynamical.id,fkWith(fam,value,extra),opt);
const parP=(fam,value,extra,opt)=>{ const P=FK.workerParams(FK.FAMILIES[fam].spaces.parameter.id,fkWith(fam,value,extra),opt); K.familySetParam(P,value.re,value.im); return P; };

test('function values at known points',()=>{
  close(K.familyEval(dynP('sine',C(2,0)),Math.PI/2,0).f,[2,0],1e-15,'2 sin(π/2)');
  close(K.familyEval(dynP('sine',C(0,1)),0,1).f,[-Math.sinh(1),0],1e-15,'i·sin(i)');
  close(K.familyEval(dynP('tangent',C(1,0)),Math.PI/4,0).f,[1,0],1e-15,'tan(π/4)');
  close(K.familyEval(dynP('tangent',C(1,0)),0,1).f,[0,Math.tanh(1)],1e-15,'tan(i) = i tanh 1');
  close(K.familyEval(dynP('mcmullen',C(0.25,0),{n:3,m:3}),1,0).f,[1.25,0],1e-15,'1 + λ');
  close(K.familyEval(dynP('mcmullen',C(0,1),{n:2,m:1}),0,1).f,[0,0],1e-15,'i² + i/i = 0');
  // Newton for z³ − 1 (λ = i√3/2): N(z) = (2z³ + 1)/(3z²)
  const z=[0.7,0.4], z2=cm(z,z), z3=cm(z2,z), num=[2*z3[0]+1,2*z3[1]], den=[3*z2[0],3*z2[1]], d=den[0]**2+den[1]**2;
  close(K.familyEval(dynP('newton',C(0,Math.sqrt(3)/2)),z[0],z[1]).f,[(num[0]*den[0]+num[1]*den[1])/d,(num[1]*den[0]-num[0]*den[1])/d],1e-14,'Newton z³ − 1');
});

test('analytic spatial and parameter derivatives match finite differences',()=>{
  for(const fam of FAMS) for(const z of [C(0.37,0.21),C(-1.1,0.6),C(0.05,-0.8)]){
    const lam=PARAM[fam], P=dynP(fam,lam), h=1e-6, e=K.familyEval(P,z.re,z.im);
    const a=K.familyEval(P,z.re+h,z.im), b=K.familyEval(P,z.re-h,z.im);
    close(e.d,[(a.f[0]-b.f[0])/(2*h),(a.f[1]-b.f[1])/(2*h)],1e-7,fam+' f′');
    const Pa=dynP(fam,C(lam.re+h,lam.im)), Pb=dynP(fam,C(lam.re-h,lam.im)), fa=K.familyEval(Pa,z.re,z.im), fb=K.familyEval(Pb,z.re,z.im);
    close(e.g,[(fa.f[0]-fb.f[0])/(2*h),(fa.f[1]-fb.f[1])/(2*h)],1e-7,fam+' ∂f/∂θ');
  }
});

test('seed derivatives of the distinguished orbits',()=>{
  const h=1e-7;
  for(const fam of ['joukowski','sine','tangent','mcmullen']){
    const lam=PARAM[fam], P=parP(fam,lam), Pa=parP(fam,C(lam.re+h,lam.im)), Pb=parP(fam,C(lam.re-h,lam.im));
    close([P.sdx,P.sdy],[(Pa.sx-Pb.sx)/(2*h),(Pa.sy-Pb.sy)/(2*h)],1e-7,fam+' seed derivative');
  }
  assert.deepEqual([parP('sine',C(0.3,0.2)).sdx,parP('sine',C(0.3,0.2)).sdy],[1,0]);
  assert.deepEqual([parP('tangent',C(0.3,0.2)).sdx,parP('tangent',C(0.3,0.2)).sdy],[0,1]);
  // McMullen: the moving critical point satisfies f′(c) = 0 and z^(n+m) = mλ/n
  for(const [n,m] of [[3,3],[2,2],[4,2],[2,5]]){ const lam=C(0.07,-0.03), P=parP('mcmullen',lam,{n,m}); const e=K.familyEval(P,P.sx,P.sy); assert.ok(Math.hypot(...e.d)<1e-12,'critical point n='+n+' m='+m); }
  // Newton: fixed seed 0 (P₀ = 0); elliptic: e_j + c moves with c (P₀ = 1, checked through the orbit derivative below)
  const N=parP('newton',C(0.2,0.1)); assert.deepEqual([N.sx,N.sy,N.sdx,N.sdy],[0,0,0,0]);
});

test('propagated orbit derivatives match finite differences (spatial D and parameter P with moving seeds)',()=>{
  const n=3, h=1e-8;
  for(const fam of FAMS){
    const lam=PARAM[fam], seed=(P,fam)=>fam==='elliptic'?[P.e[0]+P.cr,P.e[1]+P.ci,1,0]:[P.sx,P.sy,P.sdx,P.sdy];
    const run=l=>{ const P=parP(fam,l,{},{maxIt:n}); const s=seed(P,fam); return K.familyRunOrbit(P,s[0],s[1],s[2],s[3],true,n); };
    const r=run(lam), a=run(C(lam.re+h,lam.im)), b=run(C(lam.re-h,lam.im));
    assert.equal(r.n,n,fam+' runs the full fixed number of steps');
    close([Math.exp(r.L)*Math.cos(r.arg),Math.exp(r.L)*Math.sin(r.arg)],[(a.z[0]-b.z[0])/(2*h),(a.z[1]-b.z[1])/(2*h)],2e-5,fam+' ∂zₙ/∂θ');
    const P=dynP(fam,lam,{},{maxIt:n}), z=C(0.31,0.17), s=K.familyRunOrbit(P,z.re,z.im,1,0,false,n), sa=K.familyRunOrbit(P,z.re+h,z.im,1,0,false,n), sb=K.familyRunOrbit(P,z.re-h,z.im,1,0,false,n);
    close([Math.exp(s.L)*Math.cos(s.arg),Math.exp(s.L)*Math.sin(s.arg)],[(sa.z[0]-sb.z[0])/(2*h),(sa.z[1]-sb.z[1])/(2*h)],2e-5,fam+' ∂zₙ/∂z₀');
  }
  // the McMullen trap-disk step is taken in logarithms; its derivative must still be the derivative of the orbit
  const P=dynP('mcmullen',C(-0.01,0)); K.familySetParam(P,-0.01,0); const z=C(P.rho*0.5,P.rho*0.3), r=K.familyRunOrbit(P,z.re,z.im,1,0,false,10);
  assert.equal(r.state,1); assert.equal(r.route,2); assert.equal(r.T,1);
  const fa=K.familyEval(P,z.re+1e-9,z.im), fb=K.familyEval(P,z.re-1e-9,z.im);
  close([Math.exp(r.L)*Math.cos(r.arg),Math.exp(r.L)*Math.sin(r.arg)],[(fa.f[0]-fb.f[0])/2e-9,(fa.f[1]-fb.f[1])/2e-9],1e-6,'trap-disk derivative');
});

test('sensitivity outputs keep the documented meaning',()=>{
  const out=new Float64Array(20);
  for(const fam of FAMS){
    const P=dynP(fam,PARAM[fam],{},{maxIt:60}), z=C(0.21,0.13);
    K.sampleFamily(z.re,z.im,P,out); const r=K.familyRunOrbit(dynP(fam,PARAM[fam],{},{maxIt:60}),z.re,z.im,1,0,false,60);
    const S=r.L>30?r.L:Math.log1p(Math.exp(r.L));
    assert.ok(Math.abs(out[2]-S)<=1e-12*Math.max(1,S),fam+': S = ln(1 + |Dₙ|) at the stopping step');
    if(r.n>0) assert.ok(Math.abs(out[12]-r.L/r.n)<1e-12*Math.max(1,Math.abs(r.L)),fam+': FTLE = ln|D|/n');
  }
  // spherical sensitivity: σ = |D|(1+|z₀|²)/(1+|zₙ|²), compared with chordal distances for a small displacement
  const chord=(a,b)=>2*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.sqrt((1+a[0]**2+a[1]**2)*(1+b[0]**2+b[1]**2));
  for(const fam of ['sine','tangent','newton','mcmullen']){
    const P=dynP(fam,PARAM[fam],{},{maxIt:4}), z=C(0.4,0.3), h=1e-9;
    const r=K.familyRunOrbit(P,z.re,z.im,1,0,false,4), q=K.familyRunOrbit(P,z.re+h,z.im,1,0,false,4);
    if(r.state===1) continue;
    const sigma=Math.exp(r.L)*(1+z.re**2+z.im**2)/(1+r.z[0]**2+r.z[1]**2), ratio=chord(q.z,r.z)/chord([z.re+h,z.im],[z.re,z.im]);
    assert.ok(Math.abs(sigma-ratio)<1e-5*sigma,fam+' spherical derivative');
    K.sampleFamily(z.re,z.im,dynP(fam,PARAM[fam],{},{maxIt:4}),out); assert.ok(Math.abs(out[8]-Math.log1p(sigma))<1e-9,fam+' stored spherical S');
  }
});

test('symmetries: odd maps, McMullen rotations, Newton λ ↦ −λ, elliptic periodicity and parity',()=>{
  for(const fam of ['sine','tangent']){ const P=dynP(fam,C(0.8,0.3)), a=K.familyEval(P,0.4,0.2), b=K.familyEval(P,-0.4,-0.2); close(b.f,[-a.f[0],-a.f[1]],1e-14,fam+' odd'); close(b.d,a.d,1e-14,fam+' even derivative'); }
  // the distinguished orbits ±λ (sine) and ±iλ (tangent) are negatives of each other
  for(const [fam,s] of [['sine',C(0.8,0.3)],['tangent',C(-0.3,0.8)]]){ const P=dynP(fam,C(0.8,0.3),{},{maxIt:5}), a=K.familyRunOrbit(P,s.re,s.im,1,0,false,5), b=K.familyRunOrbit(P,-s.re,-s.im,1,0,false,5); close(b.z,[-a.z[0],-a.z[1]],1e-12,fam+' symmetric orbit'); }
  for(const [n,m] of [[3,3],[2,2],[4,3]]){ const P=dynP('mcmullen',C(0.04,0.02),{n,m}), w=[Math.cos(2*Math.PI/(n+m)),Math.sin(2*Math.PI/(n+m))], z=[0.6,0.3], wz=cm(w,z);
    let wn=[1,0]; for(let k=0;k<n;k++) wn=cm(wn,w);
    close(K.familyEval(P,wz[0],wz[1]).f,cm(wn,K.familyEval(P,z[0],z[1]).f),1e-13,'f(ωz) = ωⁿ f(z)'); }
  { const a=dynP('newton',C(0.3,0.4)), b=dynP('newton',C(-0.3,-0.4)); close(K.familyEval(a,0.2,0.7).f,K.familyEval(b,0.2,0.7).f,1e-14,'Newton: λ and −λ give one polynomial'); }
  for(const lattice of ['square','triangular']){
    const E=FK.ellipticParams({lattice,scale:2,angle:15}), w1=E.omega, w2=FK.C(cm([w1.re,w1.im],[E.tau.re,E.tau.im])[0],cm([w1.re,w1.im],[E.tau.re,E.tau.im])[1]), z=C(0.37,-0.29);
    const p=(x,y)=>FK.weierstrass({lattice,scale:2,angle:15},C(x,y));
    const a=p(z.re,z.im), b=p(z.re+w1.re,z.im+w1.im), c=p(z.re+w2.re,z.im+w2.im), d=p(-z.re,-z.im);
    close([b.p.re,b.p.im],[a.p.re,a.p.im],1e-12,lattice+' period ω₁'); close([c.p.re,c.p.im],[a.p.re,a.p.im],1e-12,lattice+' period ω₂');
    close([d.p.re,d.p.im],[a.p.re,a.p.im],1e-12,lattice+' ℘ even'); close([d.dp.re,d.dp.im],[-a.dp.re,-a.dp.im],1e-11,lattice+' ℘′ odd');
  }
  // c ↦ c + ω conjugates f_c by z ↦ z + ω: same classification
  const out1=new Float64Array(20), out2=new Float64Array(20), P=FK.workerParams('ellparam',FK.defaults(),{maxIt:200});
  K.sampleFamily(-0.72,0.01,P,out1); K.sampleFamily(-0.72+2,0.01,P,out2); assert.equal(out1[4],out2[4]); assert.equal(out1[5],out2[5]);
});

test('Weierstrass ℘: differential equation, half-periods, Laurent expansion, known invariants, direct lattice sum',()=>{
  const ϖ=2.622057554292119810464839589891119413682754951431623162816821703;   // lemniscate constant
  for(const L of [{lattice:'square',scale:1,angle:0},{lattice:'triangular',scale:1.3,angle:0},{lattice:'custom',tau:C(0.31,0.83),scale:0.9,angle:40},{lattice:'custom',tau:C(-2.4,0.37),scale:1,angle:0}]){
    const E=FK.ellipticParams(L), e=E.e, mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re), add=(...v)=>C(v.reduce((s,x)=>s+x.re,0),v.reduce((s,x)=>s+x.im,0));
    assert.ok(Math.hypot(add(...e).re,add(...e).im)<1e-12*Math.max(...e.map(x=>Math.hypot(x.re,x.im))),'e₁ + e₂ + e₃ = 0');
    const g2=C(-4*add(mul(e[0],e[1]),mul(e[0],e[2]),mul(e[1],e[2])).re,-4*add(mul(e[0],e[1]),mul(e[0],e[2]),mul(e[1],e[2])).im), g3=C(4*mul(mul(e[0],e[1]),e[2]).re,4*mul(mul(e[0],e[1]),e[2]).im);
    for(const z of [C(0.11,0.07),C(0.4,-0.33),C(-0.2,0.25)]){
      const q=FK.weierstrass(L,z), P=q.p, lhs=mul(q.dp,q.dp), P3=mul(mul(P,P),P), rhs=add(C(4*P3.re,4*P3.im),C(-mul(g2,P).re,-mul(g2,P).im),C(-g3.re,-g3.im));
      assert.ok(Math.hypot(lhs.re-rhs.re,lhs.im-rhs.im)<1e-11*Math.hypot(lhs.re,lhs.im),'℘′² = 4℘³ − g₂℘ − g₃');
    }
    for(const h of E.halves){ const q=FK.weierstrass(L,h); assert.ok(Math.hypot(q.dp.re,q.dp.im)<1e-9*Math.max(1,Math.hypot(q.p.re,q.p.im)),'℘′ vanishes at half-periods'); }
    // Laurent: ℘(z) − 1/z² = g₂z²/20 + O(z⁴)
    for(const r of [1e-2,1e-3]){ const z=C(0.6*r,0.8*r), q=FK.weierstrass(L,z), iz2=C((z.re*z.re-z.im*z.im)/r**4,-2*z.re*z.im/r**4), diff=C(q.p.re-iz2.re,q.p.im-iz2.im), lead=mul(g2,mul(z,z));
      assert.ok(Math.hypot(diff.re-lead.re/20,diff.im-lead.im/20)<(1+Math.hypot(g2.re,g2.im)**2+Math.hypot(g3.re,g3.im))*r**4+1e-15/r**3,'Laurent expansion at r = '+r); }
  }
  // lemniscatic square lattice Z + iZ: g₂ = 4ϖ⁴, g₃ = 0, e₁ = ϖ²
  const S=FK.ellipticParams({lattice:'square',scale:1,angle:0});
  assert.ok(Math.abs(S.e[0].re-ϖ*ϖ)<1e-12*ϖ*ϖ&&Math.abs(S.e[2].re)<1e-12,'square lattice e₁ = ϖ², e₃ = 0');
  // equianharmonic lattice: g₂ = 0 ⇔ e_j are e₁ times the cube roots of unity
  const T=FK.ellipticParams({lattice:'triangular',scale:1,angle:0}); assert.ok(Math.abs(T.e[1].re+T.e[0].re/2)<1e-12*T.e[0].re&&Math.abs(Math.hypot(T.e[1].re,T.e[1].im)-T.e[0].re)<1e-12*T.e[0].re,'triangular e_j');
  // independent direct lattice sum with symmetric truncation (error O(1/N²) after pairing ±w)
  const L={lattice:'custom',tau:C(0.3,1.1),scale:1,angle:0}, z=C(0.23,0.17), E=FK.ellipticParams(L), w1=E.omega, w2=C(cm([w1.re,w1.im],[E.tau.re,E.tau.im])[0],cm([w1.re,w1.im],[E.tau.re,E.tau.im])[1]);
  let sr=0, si=0; const N=400, inv2=(x,y)=>{ const d=(x*x+y*y)**2; return [(x*x-y*y)/d,-2*x*y/d]; };
  { const a=inv2(z.re,z.im); sr+=a[0]; si+=a[1]; }
  for(let a=-N;a<=N;a++) for(let b=-N;b<=N;b++){ if(!a&&!b) continue; const wx=a*w1.re+b*w2.re, wy=a*w1.im+b*w2.im, p=inv2(z.re-wx,z.im-wy), q=inv2(wx,wy); sr+=p[0]-q[0]; si+=p[1]-q[1]; }
  const q=FK.weierstrass(L,z); assert.ok(Math.hypot(q.p.re-sr,q.p.im-si)<2e-4*Math.hypot(sr,si),'direct lattice sum');
});

test('poles, degenerate parameters and invalid lattices',()=>{
  assert.equal(K.familyEval(dynP('tangent',C(1,0)),Math.PI/2,0).status,1,'tan pole');
  assert.equal(K.familyEval(dynP('tangent',C(1,0)),Math.PI/2+1e-3,0).status,0);
  assert.ok(Math.abs(K.familyEval(dynP('tangent',C(1,0)),Math.PI/2+1e-3,0).pole-1e-3)<1e-12,'tan pole distance');
  // stable tan for large imaginary parts: tan(x + iy) → i
  const t=K.familyEval(dynP('tangent',C(1,0)),0.3,400); assert.ok(Math.abs(t.f[1]-1)<1e-15&&Math.abs(t.f[0])<1e-300&&Number.isFinite(t.d[0]),'tan at Im z = 400');
  assert.equal(K.familyEval(dynP('mcmullen',C(0.1,0)),0,0).status,1,'z = 0 is a pole for λ ≠ 0');
  { const r=K.familyRunOrbit(dynP('mcmullen',C(0,0),{n:3,m:3}),0,0,1,0,false,20); assert.equal(r.state,2,'λ = 0: zⁿ, z = 0 is a fixed point, not a pole'); }
  const out=new Float64Array(20);
  K.sampleFamily(0,0,FK.workerParams('mcmparam',FK.defaults()),out); assert.equal(out[4],9,'McMullen parameter λ = 0 is degenerate');
  K.sampleFamily(0,0,dynP('mcmullen',C(0,0)),out); assert.equal(out[4],2,'λ = 0 dynamical plane: z = 0 is a superattracting fixed point, not a pole'); assert.equal(out[5],1);
  for(const fam of ['sine','tangent']){ K.sampleFamily(0,0,FK.workerParams(FK.FAMILIES[fam].spaces.parameter.id,FK.defaults()),out); assert.equal(out[4],9,fam+' λ = 0 is a constant map');
    K.sampleFamily(0.3,0.1,dynP(fam,C(0,0)),out); assert.equal(out[4],9,fam+' dynamical λ = 0'); }
  // Newton: repeated roots are handled by Σ 1/(z − r_j) without cancellation; multiplier (k − 1)/k at a k-fold root
  for(const [lam,root] of [[C(0,0),C(-0.5)],[C(1.5,0),C(1)],[C(-1.5,0),C(1)]]){ const e=K.familyEval(dynP('newton',lam),root.re,root.im); close(e.f,[root.re,root.im],1e-15,'root fixed'); close(e.d,[0.5,0],1e-15,'double-root multiplier');
    const near=K.familyEval(dynP('newton',lam),root.re+1e-6,root.im); close(near.d,[0.5,0],1e-5,'multiplier near the double root'); }
  { const P=dynP('newton',C(0,Math.sqrt(3)/2)); assert.equal(K.familyEval(P,0,0).status,1,'z³ − 1: 0 is a pole of N'); }
  { const P=dynP('newton',C(0.3,0)); for(let k=0;k<P.npole;k++) assert.equal(K.familyEval(P,P.px[k],P.py[k]).status,1,'zeros of p′ are poles'); }
  // elliptic: lattice points are poles; invalid lattices rejected
  const E=FK.ellipticParams({lattice:'square',scale:2,angle:0}); assert.equal(FK.weierstrass({lattice:'square',scale:2,angle:0},C(2,2)).status,1);
  for(const bad of [{lattice:'custom',tau:C(1,0),scale:1},{lattice:'custom',tau:C(0.2,-1),scale:1},{lattice:'custom',tau:C(NaN,1),scale:1},{lattice:'square',scale:0},{lattice:'square',scale:1e9},{lattice:'custom',tau:C(1e4,1),scale:1}])
    assert.ok(FK.latticeOf(bad).error,'rejects '+JSON.stringify(bad));
  assert.ok(E.lattice.tau.im>=Math.sqrt(3)/2-1e-12,'reduced τ in the fundamental domain');
});

test('numerical states are kept apart; transcendental excursions are never escape',()=>{
  const out=new Float64Array(20);
  K.sampleFamily(0,30,dynP('sine',C(1,0)),out); assert.equal(out[4],5,'sine: |Im z| beyond the cutoff is a large excursion, not escape'); assert.notEqual(out[4],1);
  K.sampleFamily(0.3,0,FK.workerParams('sineparam',FK.defaults()),out); assert.equal(out[4],2);
  for(const fam of ['sine','tangent','newton','elliptic']){ const P=FK.workerParams(FK.FAMILIES[fam].spaces.dynamical.id,FK.defaults(),{maxIt:200}); for(let i=0;i<200;i++){ K.sampleFamily(Math.sin(i)*3,Math.cos(i*1.7)*3,P,out); assert.notEqual(out[4],1,fam+' never reports certified escape'); } }
  // McMullen certified radius and trap disk: the defining inequalities hold
  for(const lam of [C(1),C(-0.01),C(1e-6,2e-6),C(30,-10)]) for(const [n,m] of [[3,3],[2,2],[5,1]]){
    const P=parP('mcmullen',lam,{n,m}), a=Math.hypot(lam.re,lam.im);
    assert.ok(P.R**(n-1)-a*P.R**-(m+1)>=1.25-1e-12,'escape radius'); if(P.rho>0) assert.ok(a*P.rho**-m-P.rho**n>=P.R*(1-1e-12),'trap disk');
  }
  // Newton: root convergence and a non-root attracting cycle are different states
  K.sampleFamily(0.9,0.1,dynP('newton',C(0,Math.sqrt(3)/2)),out); assert.equal(out[4],3); assert.equal(out[10],1);
  K.sampleFamily(0,0,FK.workerParams('newtonparam',FK.defaults()),out);
  const lam=require('../julia-album/family-presets.json').entries.find(e=>e.id==='newton-non-root-2-cycle').params.lambda;
  K.sampleFamily(lam.re,lam.im,FK.workerParams('newtonparam',FK.defaults()),out); assert.equal(out[4],2,'non-root cycle'); assert.equal(out[5],2);
  // elliptic parameter plane: three orbits, aggregate = maximum, agreement reported separately
  K.sampleFamily(-0.7187964545050944,0,FK.workerParams('ellparam',FK.defaults(),{maxIt:300}),out);
  assert.equal(out[4],2); assert.equal(out[2],Math.max(out[14],out[15],out[16])); assert.ok(out[10]&1,'orbit of e₁ + c attracted'); assert.ok(out[13]>=0&&out[13]<=5);
});

test('album presets: every stated property recomputes',()=>{
  const P=require('../julia-album/family-presets.json');
  const ids=new Set(); const per={};
  for(const e of P.entries){
    assert.ok(!ids.has(e.id),'unique id '+e.id); ids.add(e.id); per[e.family]=(per[e.family]||0)+1;
    assert.ok(FK.FAMILIES[e.family],e.id); assert.equal(FK.validate(e.family,e.params),null,e.id);
    if(e.layer) assert.ok(FK.FAMILIES[e.family].spaces.dynamical.layers.includes(e.layer),e.id+' layer');
    const v=FK.verifyPreset(e);
    if(e.family==='composition' && e.classification?.status==='comparison' && !e.check){
      // These are parameter comparisons, not claims about orbit classification.
      const expected={'composition-0':0,'composition-0-5':0.5,'composition-1':1};
      assert.ok(Object.hasOwn(expected,e.id),e.id+' explicit comparison parameter');
      assert.deepEqual(e.params.lambda,C(expected[e.id]),e.id+' mixing parameter');
      assert.equal(v.verified,null,e.id+' no dynamical claim');
      const a=expected[e.id], P=dynP('composition',C(a));
      for(const x of [-0.4,0,0.3]){
        const q=K.familyEval(P,x,0), u=Math.exp(x*x), w=Math.exp(2*x);
        close(q.f,[a*u+(1-a)*w,0],1e-13,e.id+' function');
        close(q.d,[2*a*x*u+2*(1-a)*w,0],1e-13,e.id+' spatial derivative');
        close(q.g,[u-w,0],1e-13,e.id+' parameter derivative');
      }
    } else if(e.classification) assert.equal(v.verified,true,e.id+': '+v.detail); else assert.equal(v.verified,null);
    if(e.classification) assert.ok(['exact','exact up to rounding','exact (roots); picture numerical','numerical','theorem + certified condition','certified condition, one hypothesis unchecked','comparison'].includes(e.classification.status),e.id+' status');
  }
  // universality, zeta and the universal fixed points are parameter-free explorers without album presets
  for(const f of Object.keys(FK.FAMILIES).filter(f=>!['universality','zeta'].includes(f)&&!FK.isUfp(f))) assert.ok(per[f]>=(f==='composition'?3:4),'a modest collection for '+f);
  assert.ok(P.entries.some(e=>e.family==='mcmullen'&&e.params.n===3&&e.params.m===3),'McMullen n = m = 3'); assert.ok(P.entries.some(e=>e.family==='mcmullen'&&e.params.n===2&&e.params.m===2),'n = m = 2 comparison');
});

test('registry: spaces, layers, links and configuration keys',()=>{
  const ENGINE_LAYERS=new Set(['escape','binary','potential','sens','waves','ridges','ridgephase','ridgemagnitude']);
  for(const f of Object.values(FK.FAMILIES)) for(const kind of Object.keys(f.spaces)){
    const s=f.spaces[kind]; assert.ok(s.layers.includes(s.defaultLayer));
    for(const m of s.layers) assert.ok(FK.MODE_IDS.has(m)||ENGINE_LAYERS.has(m),s.id+' '+m);
    if(f.id==='henon')assert.deepEqual(s.layers,['fhenonplus','fhenonminus','fhenonboth','fhenonproduct','fhenondust']);else assert.ok(s.layers.includes('waves')&&s.layers.includes('ridges')&&(f.id==='ikeda'||s.layers.includes('ridgephase'))&&s.layers.includes('ridgemagnitude')&&s.layers.includes('fradius')&&s.layers.includes('fsph'),s.id+': sensitivity, regions and spherical sensitivity available');
    const c={fractal:s.id,fk:FK.defaults(),mode:s.defaultLayer}; c.fk[f.id]=FK.normalized(f.id,f.defaults);
    const q=Object.fromEntries(FK.hashFor(s.id,f.defaults).split('&').map(p=>p.split('=')));
    const back=FK.fromHash(q,{fractal:s.id,fk:FK.defaults(),mode:q.m}); assert.equal(FK.systemKey(back),FK.systemKey(c),s.id+' link round trip');
  }
  const defaults={sine:'fcycle',mcmullen:'escape',tangent:'waves',newton:'froot',elliptic:'waves'};
  assert.equal(FK.FAMILIES.sine.spaces.parameter.defaultLayer,'fcycle'); assert.equal(FK.FAMILIES.sine.spaces.dynamical.defaultLayer,'waves');
  assert.equal(FK.FAMILIES.mcmullen.spaces.parameter.defaultLayer,'fcycle'); assert.equal(FK.FAMILIES.mcmullen.spaces.dynamical.defaultLayer,'escape');
  assert.equal(FK.FAMILIES.tangent.spaces.parameter.defaultLayer,'fcycle'); assert.equal(FK.FAMILIES.tangent.spaces.dynamical.defaultLayer,'waves');
  assert.equal(FK.FAMILIES.newton.spaces.parameter.defaultLayer,'froot'); assert.equal(FK.FAMILIES.newton.spaces.dynamical.defaultLayer,'froot');
  assert.equal(FK.FAMILIES.elliptic.spaces.parameter.defaultLayer,'fcycle'); assert.equal(FK.FAMILIES.elliptic.spaces.dynamical.defaultLayer,defaults.elliptic);
  // a bad lattice in a link falls back to a valid configuration instead of failing
  const c=FK.fromHash({kL:'custom',kt:'1,0',kp:'0,0',m:'waves'},{fractal:'elliptic',fk:FK.defaults(),mode:'waves'}); assert.equal(FK.validate('elliptic',c.fk.elliptic),null);
  // the parameter ↔ dynamical mapping keeps the family and its other parameters
  const fk=FK.defaults(); fk.mcmullen={lambda:C(0.1),n:4,m:2};
  const d=FK.dynamicalConfig({fractal:'mcmparam',fk},C(0.02,0.03)); assert.equal(d.fractal,'mcmullen'); assert.deepEqual([d.fk.mcmullen.n,d.fk.mcmullen.m],[4,2]); assert.deepEqual(d.fk.mcmullen.lambda,C(0.02,0.03));
  const p=FK.parameterConfig({fractal:'mcmullen',fk:d.fk}); assert.equal(p.fractal,'mcmparam'); assert.deepEqual(p.probe,C(0.02,0.03));
});

test('colours: every listed layer paints, linear-response radius is −3 − log₁₀|D|',()=>{
  for(const s of Object.values(FK.SPACES)){
    const fk=FK.defaults(), v=FK.homeView(s.id,fk), r=FK.renderTile(s.id,fk,{...v,a:0},12,9,s.defaultLayer,40);
    for(const m of s.layers){ if(['ridges','ridgephase','ridgemagnitude'].includes(m)) continue; const c=FK.colorize({...r.L},m,{}); assert.ok(c&&c.o.length===108,s.id+' '+m); }   // ridges: the Lab's own S-based layer
  }
  const L={W:1,H:1,T:new Uint16Array([65535]),F:new Float32Array(1),S:new Float64Array([Math.log1p(1e4)]),K:new Uint8Array([7]),Pd:new Uint16Array(1),X:new Float64Array(2),Y:new Float32Array(6),nch:6};
  assert.ok(Math.abs(FK.colorize(L,'fradius',{}).rng[0]-(-7))<1e-9,'r = 10⁻³/10⁴');
});

test('worker integration: the Lab worker runs the kernel and returns states, periods and channels',()=>{
  const src=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'), worker=src.match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];
  for(const id of Object.keys(FK.SPACES)){
    let result; const ctx={postMessage:m=>result=m}; vm.createContext(ctx);
    vm.runInContext('('+FK.kernelSource+')(this);\n'+worker,ctx);
    const P=FK.workerParams(id,FK.defaults()), v=FK.homeView(id,FK.defaults()), W=16, s=v.w/W;
    ctx.onmessage({data:{W,y0row:0,rows:12,or:v.cx-s*W/2,oi:v.cy+s*6,exr:s,exi:0,eyr:0,eyi:-s,maxIt:60,kind:FK.SPACES[id].kind==='parameter'?0:1,pw:2,kr:0,ki:0,R2:4,stopMode:'outward',needD:true,needDLD:false,fam:P}});
    assert.equal(result.T.length,192); assert.equal(result.K.length,192); assert.equal(result.Y.length,192*P.nch);
    assert.ok(result.K.every(k=>k>=1&&k<FK.STATES.length),id+' every pixel has a state');
    const ref=new Float64Array(20); K.sampleFamily(v.cx-s*W/2,v.cy+s*6,{...FK.workerParams(id,FK.defaults()),maxIt:60},ref);
    assert.equal(result.K[0],ref[4],id+' worker = main-thread kernel'); assert.equal(result.S[0],ref[2]);
  }
});

test('review: expansion threshold and exact pole are classified consistently',()=>{
  const P=dynP('sine',C(3,0),{},{maxIt:100});
  const r=K.familyRunOrbit(P,.1,0,1,0,false,100);
  assert.equal(r.state,10); assert.ok(r.n<100&&r.L>40&&r.L<42);
  const previous=K.familyRunOrbit({...P,dcut:0},.1,0,1,0,false,r.n-1);
  assert.ok(previous.L<=40);
  const out=new Float64Array(20);
  K.sampleFamily(0,0,dynP('mcmullen',C(.1)),out);
  assert.equal(out[4],1); assert.equal(out[0],1); assert.ok(Number.isNaN(out[2])); assert.ok(Number.isFinite(out[1]));
  for(const sp of Object.values(FK.SPACES).filter(s=>s.family!=='henon')){
    assert.ok(sp.layers.includes('fregions')); assert.ok(sp.layers.includes('fcalibrated'));
  }
  const L={W:2,H:1,S:Float32Array.of(10,20),K:Uint8Array.of(7,7)};
  const a=FK.colorize(L,'fcalibrated'); assert.deepEqual(a.rng,[0,40]); assert.notEqual(a.o[0],a.o[1]);
  assert.deepEqual(FK.colorize(L,'fregions').rng,[-20,3]);
});

test('antiholomorphic Jacobian columns and singular values match real finite differences',()=>{
  const fk=FK.defaults(), n=5, x=.22,y=.17,h=1e-6,c=C(-.4,.13);
  fk.anti={c,n:2};
  function iterate(z,c,n,degree=2){
    for(let k=0;k<n;k++){ let r=1,i=0; for(let j=0;j<degree;j++){const t=r*z.re+i*z.im;i=i*z.re-r*z.im;r=t;} z=C(r+c.re,i+c.im); } return z;
  }
  for(const parameter of [false,true]){
    const id=parameter?'antiparam':'anti', P=FK.workerParams(id,fk,{maxIt:n}), q=new Float64Array(20);
    const z=parameter?C(0):C(x,y), input=parameter?c:z;
    K.sampleFamily(input.re,input.im,P,q);
    const f=(a,b)=>iterate(parameter?z:C(a,b),parameter?C(a,b):c,n);
    const col=(dx,dy)=>{const a=f(input.re+h*dx,input.im+h*dy),b=f(input.re-h*dx,input.im-h*dy);return [(a.re-b.re)/(2*h),(a.im-b.im)/(2*h)];};
    const A=col(1,0),B=col(0,1),a=A[0]**2+A[1]**2,b=B[0]**2+B[1]**2,t=A[0]*B[0]+A[1]*B[1];
    const top=Math.sqrt((a+b+Math.hypot(a-b,2*t))/2), bottom=Math.abs(A[0]*B[1]-A[1]*B[0])/top;
    for(const [actual,expected] of [[q[2],top],[q[14],Math.sqrt(a)],[q[15],Math.sqrt(b)],[q[16],bottom]]) assert.ok(Math.abs(Math.expm1(actual)-expected)<1e-7);
    assert.ok(Number.isNaN(q[3]),'no fictional complex phase');
  }
  // At the real period-two center the two directions differ by an exact sign.
  const q=new Float64Array(20); K.sampleFamily(-1,0,FK.workerParams('antiparam',fk,{maxIt:2}),q);
  assert.ok(Math.abs(Math.expm1(q[14])-1)<1e-12);
  assert.ok(Math.abs(Math.expm1(q[15])-3)<1e-12);
});

test('symmetric cubic: oddness, critical value derivative, exact quotient and escape',()=>{
  const fk=FK.defaults(); fk.cubic={lambda:C(-1.2,.35)};
  const P=FK.workerParams('cubic',fk), z=C(.28,.31);
  const a=K.familyEval(P,z.re,z.im), b=K.familyEval(P,-z.re,-z.im);
  assert.ok(Math.hypot(a.f[0]+b.f[0],a.f[1]+b.f[1])<1e-14);
  assert.ok(Math.hypot(...K.familyEval(P,P.cx,P.cy).d)<1e-14);
  const w=C(z.re*z.re-z.im*z.im,2*z.re*z.im), v=C(w.re+P.lr,w.im+P.li);
  const vr=v.re*v.re-v.im*v.im,vi=2*v.re*v.im;
  assert.ok(Math.hypot(a.f[0]**2-a.f[1]**2-(w.re*vr-w.im*vi),2*a.f[0]*a.f[1]-(w.re*vi+w.im*vr))<1e-14);
  const h=1e-6, A={...P},B={...P};K.familySetParam(A,P.lr+h,P.li);K.familySetParam(B,P.lr-h,P.li);
  assert.ok(Math.hypot((A.sx-B.sx)/(2*h)-P.sdx,(A.sy-B.sy)/(2*h)-P.sdy)<1e-8);
  const q=new Float64Array(20);K.sampleFamily(10,0,P,q);assert.equal(q[4],1);
});


test('Composition relative exponent: both sheets, cut, native sensitivity and cycle',()=>{
  const fk=fkWith('composition',C(1.546642434541723,0));
  for(const w of [[-1,0],[-3,0],[-3,1e-8],[-3,-1e-8],[.7,.4]])for(const branch of [-1,1]){
    const z=FK.relativeLift(...w,branch);close(FK.relativeForward(...z),w,1e-12,'round trip');
    const p=FK.workerParams('composition',fk,{maxIt:20,relativeBranch:branch}), native=FK.workerParams('composition',fk,{maxIt:20});
    const a=K.sampleFamily(...w,p,new Float64Array(20)),b=K.sampleFamily(...z,native,new Float64Array(20));
    assert.deepEqual(a,b);
  }
  assert.ok(FK.relativeLift(-3,0,1)[1]>0);
  const c={fractal:'composition',fk,mode:'fperiod',relativeBranch:-1}, cycle=FK.selectedCycle(c,-.75,0);
  assert.equal(cycle.period,1);close(cycle.points[0],[.5,0],1e-10,'fixed point');
  close(cycle.multiplier,[-.9859281964793789,0],1e-10,'independent multiplier');
  assert.equal(FK.workerParams('compositionparam',fk,{relativeBranch:1}).relativeBranch,0);
  const h=FK.hashParts(c), restored=FK.fromHash(h,{fractal:'composition',fk,mode:'waves'});
  assert.equal(restored.relativeBranch,-1);
});

test('universal models match shared registry values and spatial derivatives',()=>{
 const U=require('../../shared/universality/return-field.js');
 const reg=U.buildRegistry(require('../../shared/universality/classes.json'));
 for(const m of FK.UNIVERSAL_MODELS){
  const cls=reg.classes.find(c=>c.id===m.id), pm=U.packModel(cls.model,(m.a.length/2-1)*m.d,m.d);
  assert.deepEqual(Array.from(pm.a,x=>x||0),m.a);
  const fk=FK.defaults();fk.universality={model:m.id};
  const P=FK.workerParams('universality',fk,{maxIt:m.n});
  for(const z of [C(0),C(.2,.1),C(-.4,.5)]){
   const r=K.familyEval(P,z.re,z.im), e=U.evalModel(pm,z);
   assert.ok(Math.hypot(r.f[0]-e.g.re,r.f[1]-e.g.im)<1e-12);
   assert.ok(Math.hypot(r.d[0]-e.dg.re,r.d[1]-e.dg.im)<1e-12);
  }
  const q=K.sampleFamily(3,0,P,new Float64Array(20));assert.ok(Number.isNaN(q[2]));assert.notEqual(q[4],1);
  const hash=Object.fromEntries(FK.hashFor('universality',fk.universality).split('&').map(x=>x.split('=')));
  assert.equal(FK.fromHash(hash,{fractal:'universality',fk:FK.defaults()}).fk.universality.model,m.id);
 }
 assert.equal(FK.otherSpace('universality'),null);
});

test('Composition relative dominance uses exact orbit time and complex weights',()=>{const fk=fkWith('composition',C(.5)), p=FK.workerParams('composition',fk,{maxIt:1,dominance:true}), q=new Float64Array(20); K.sampleFamily(0,0,p,q); assert.equal(q[13],0); K.sampleFamily(2,0,p,q);assert.equal(q[13],0); p.maxIt=2;K.sampleFamily(0,0,p,q);assert.equal(q[13],-1);assert.ok(FK.SPACES.composition.layers.includes('fdominance'));});

test('Rational slices: map, derivatives, poles, degeneration and links',()=>{
  const c=C(-0.7,0.13), b=C(0.15,0.08), z=C(0.32,-0.21), h=1e-6;
  const p=dynP('rational',c,{b}), q=K.familyEval(p,z.re,z.im);
  const a=K.familyEval(p,z.re+h,z.im), d=K.familyEval(p,z.re-h,z.im);
  close(q.d,[(a.f[0]-d.f[0])/(2*h),(a.f[1]-d.f[1])/(2*h)],1e-8,'spatial derivative');
  const A=K.familyEval(dynP('rational',C(c.re+h,c.im),{b}),z.re,z.im), B=K.familyEval(dynP('rational',C(c.re-h,c.im),{b}),z.re,z.im);
  close(q.g,[(A.f[0]-B.f[0])/(2*h),(A.f[1]-B.f[1])/(2*h)],1e-8,'c derivative');
  close(K.familyEval(p,-z.re,-z.im).f,q.f,1e-14,'even symmetry');
  const p0=dynP('rational',c,{b:C(0)});
  close(K.familyEval(p0,z.re,z.im).f,[z.re*z.re-z.im*z.im+c.re,2*z.re*z.im+c.im],1e-14,'polynomial slice');
  assert.equal(K.familyEval(dynP('rational',C(0),{b:C(1)}),0,1).status,1);
  const out=new Float64Array(20);
  K.sampleFamily(2,0,FK.workerParams('rationalparam',fkWith('rational',C(0),{b:C(.5)})),out);assert.equal(out[4],9);
  const fk=fkWith('rational',c,{b}), cfg={fractal:'rational',fk,mode:'fsph'};
  const restored=FK.fromHash({...FK.hashParts(cfg),m:'fsph'},{fractal:'rational',fk:FK.defaults(),mode:'fsph'});
  assert.deepEqual(restored.fk.rational,fk.rational);
  const par=FK.parameterConfig(cfg), dyn=FK.dynamicalConfig({fractal:par.fractal,fk:par.fk},C(.2,.3));
  assert.deepEqual(dyn.fk.rational,{c:C(.2,.3),b});
  assert.equal(K.familyRunOrbit(dynP('rational',C(0),{b:C(.5)}),100,0,1,0,false,5).state===1,false);
});

test('imported normalized returns and series share exact fixed-time fields',()=>{
 for(const imported of [{kind:'return',d:2,c:[1,0],a:[1,0],p:1},{kind:'series',d:2,b:[[1,0],[1,0]],radius:4}]){
  const c={fractal:'universality',fk:FK.defaults()};
  FK.fromHash({kui:JSON.stringify(imported)},c);
  assert.deepEqual(c.fk.universality.imported,imported);
  assert.deepEqual(JSON.parse(FK.hashParts(c).kui),imported);
  const P=FK.workerParams('universality',c.fk,{maxIt:2});
  const r=K.sampleFamily(.5,0,P,new Float64Array(20));
  assert.ok(Math.abs(r[6]-2.5625)<1e-12);
  assert.ok(Math.abs(r[13]-Math.log(2.5))<1e-12);
 }
});

test('period-32 scaled rational radiation reproduces the original homogeneous field',()=>{
  const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../julia-album/family-presets.json'),'utf8'));
  const entries=catalog.entries.filter(e=>e.id.startsWith('rational-p32-'));
  assert.equal(entries.length,3);
  // Independent reference: original rational_lab.html real-coefficient recurrence.
  function reference(x,y,c,b,n){
    let s=Math.hypot(x,y,1),pr=x/s,pi=y/s,qr=1/s,qi=0,log=0;
    for(let j=0;j<n;j++){
      const ar=pr*pr-pi*pi,ai=2*pr*pi,dr=qr*qr-qi*qi,di=2*qr*qi;
      const ur=ar+c*dr,ui=ai+c*di,vr=b*ar+dr,vi=b*ai+di;
      s=Math.hypot(ur,ui,vr,vi);
      log+=Math.log(Math.max(1e-300,2*Math.abs(1-b*c)*Math.hypot(pr,pi)*Math.hypot(qr,qi)/(s*s)));
      pr=ur/s;pi=ui/s;qr=vr/s;qi=vi/s;
    }
    return log;
  }
  let fields=[];
  for(const e of entries){
    const {b,c}=e.params, ret=n=>{let z=0;for(let k=0;k<n;k++)z=(z*z+c.re)/(1+b.re*z*z);return z;};
    assert.ok(Math.abs(ret(32))<1e-10);assert.ok(Math.abs(ret(16))>1e-3);
    assert.ok(Math.abs(e.view.w-4*Math.abs(ret(16)))<1e-12);
    const fk=FK.defaults();fk.rational=e.params;
    const R=FK.renderTile('rational',fk,e.view,64,64,e.layer,e.iterations), values=[];
    for(let j=0;j<64;j++)for(let i=0;i<64;i++){
      const x=(i+.5-32)*e.view.w/64,y=(32-j-.5)*e.view.w/64,expected=reference(x,y,c.re,b.re,32),actual=R.L.Y[(j*64+i)*R.L.nch+5];
      assert.ok(Math.abs(actual-expected)<1e-5*Math.max(1,Math.abs(expected)));
      values.push(actual);
    }
    const hash=new URLSearchParams(FK.hashFor('rational',e.params,{layer:e.layer,view:e.view,iterations:e.iterations}));
    assert.equal(hash.get('it'),'32');assert.equal(hash.get('m'),'fratsph');
    fields.push(values);
  }
  const diff=a=>a.reduce((sum,v,i)=>sum+Math.abs(v-fields[0][i]),0)/a.length;
  assert.ok(diff(fields[2])>diff(fields[1]),'b=.3 has stronger residual field than b=.1');
});

test('Ikeda native real Jacobian: spatial and parameter finite differences',()=>{
 const F=FK.defaults(), h=1e-6,n=4,x=.7,y=-.4;
 for(const id of ['ikeda','ikedaparam']){
  const P=FK.workerParams(id,F,{maxIt:n}),out=new Float64Array(20);
  K.sampleFamily(x,y,P,out);
  const run=(u,v)=>{const p=FK.workerParams(id,F,{maxIt:n});if(id==='ikedaparam')K.familySetParam(p,u,v);return K.familyOrbit(p,...(id==='ikedaparam'?[0,0]:[u,v]),n).slice(-2);};
  const [xp,xm,yp,ym]=[run(x+h,y),run(x-h,y),run(x,y+h),run(x,y-h)];
  const a=(xp[0]-xm[0])/(2*h),b=(yp[0]-ym[0])/(2*h),c=(xp[1]-xm[1])/(2*h),d=(yp[1]-ym[1])/(2*h);
  const aa=a*a+c*c,bb=b*b+d*d,ab=a*b+c*d,hi=Math.sqrt((aa+bb+Math.hypot(aa-bb,2*ab))/2);
  assert.ok(Math.abs(out[2]-Math.log1p(hi))<1e-6,id);
  assert.equal(out[4],7);assert.ok(Number.isNaN(out[3]));
 }
});

test('native zeta: analytic continuation, derivative, pole and dynamical-only links',()=>{
 const p=FK.workerParams('zeta',FK.defaults());
 for(const [x,y,f,d] of [
  [0,0,[-.5,0],[-.9189385332046727,0]],
  [2,0,[Math.PI**2/6,0],[-.9375482543158438,0]],
  [-1,0,[-1/12,0],[-.1654211437004509,0]],
  [.5,14,[.0222411426099936,-.10325812326645],[.748233696120086,.204436533784997]],
  [2,3,[.798021985146276,-.113744308052939],[.140129590117486,.0215146782791967]]
 ]){const e=K.familyEval(p,x,y);assert.equal(e.status,0);close(e.f,f,1e-10,'zeta');close(e.d,d,1e-10,'zeta derivative');}
 for(const t of [14.1347251417347,21.0220396387716,25.0108575801457]){
  const a=K.familyEval(p,.5,t),b=K.familyEval(p,.5,-t);
  close(a.f,[0,0],1e-10,'known zero');close(a.d,[b.d[0],-b.d[1]],1e-10,'conjugation');
 }
 assert.equal(K.familyEval(p,1,0).status,1);
 assert.equal(K.familyRunOrbit(p,1,0,1,0,false,10).state,4);
 assert.equal(K.familyRunOrbit(p,-9,0,1,0,false,10).state,5);
 const attract=K.familyRunOrbit(p,0,0,1,0,false,100);
 assert.equal(attract.state,2);assert.equal(attract.period,1);
 close(attract.z,[-.2959050055752,0],1e-9,'fixed point');
 assert.deepEqual(FK.normalized('zeta',{lambda:C(5)}),{});
 assert.equal(FK.otherSpace('zeta'),null);
 assert.equal(new URLSearchParams(FK.hashFor('zeta',{})).has('kp'),false);
 const tile=FK.renderTile('zeta',FK.defaults(),{cx:.5,cy:14,w:8},32,32,'ridges',4);
 assert.ok(tile.colors.o.some(c=>c===0xffffffff),'computed ridges');
});


test('Hénon full-state memory, Green potentials, slices, and album comparison parameters',()=>{
 const c=[-1,0],s=[.25,.2,.1,-.3],h=1e-6;
 for(const a of [0,.001,.01,.1,.5,1]){
  const p={c:C(-1),memory:a,w:C(.1,-.3)},fk=FK.defaults();fk.henon=p;
  const P=FK.workerParams('henon',fk,{maxIt:48}),q=K.familyEval(P,s[0],s[1]);
  close(q.state,K.henonStep(s,c,a),1e-13,'full state');
  const dz=K.henonStep([s[0]+h,s[1],s[2],s[3]],c,a).map((v,i)=>(v-q.state[i])/h);
  close(dz,[2*s[0]+h,2*s[1],1,0],1e-8,'full state derivative');
  const dw=K.henonStep([s[0],s[1],s[2]+h,s[3]],c,a).map((v,i)=>(v-q.state[i])/h);
  close(dw,[-a,0,0,0],1e-8,'previous state derivative');
  const da=K.henonStep(s,c,a+h).map((v,i)=>(v-q.state[i])/h);
  close(da,[-s[2],-s[3],0,0],1e-8,'memory parameter derivative');
  const data=K.sampleFamily(s[0],s[1],P,new Float64Array(20));
  assert.equal(data[8],K.henonGreen(s,c,a,false,48));
  if(a===0){assert.ok(Number.isNaN(data[9]));assert.equal(data[13],0);}
  else close(K.henonStep(q.state,c,a,true),s,1e-10,'inverse');
  const orbit=FK.orbit({fractal:'henon',fk},s[0],s[1],2);
  close(orbit.slice(2,4),q.state.slice(0,2),1e-12,'projected orbit');
  const next=K.henonStep(q.state,c,a);close(orbit.slice(4,6),next.slice(0,2),1e-12,'memory is carried forward');
  const hash=Object.fromEntries(FK.hashFor('henon',p).split('&').map(x=>x.split('=')));
  assert.deepEqual(FK.fromHash(hash,{fractal:'henon',fk:FK.defaults(),mode:hash.m}).fk.henon,p);
 }
 const presets=require('../julia-album/family-presets.json').entries.filter(e=>e.family==='henon');
 assert.deepEqual(presets.map(e=>e.params.memory),[0,.001,.01,.1,.5,1]);assert.ok(presets.every(e=>!e.classification&&FK.verifyPreset(e).verified===null));
 const a=.5, z=[2.5,.1,1.8,.2],next=K.henonStep(z,c,a);
 const gp=K.henonGreen(z,c,a),gm=K.henonGreen(z,c,a,true);
 assert.ok(gp>0&&gm>0);assert.ok(Math.abs(K.henonGreen(next,c,a)-2*gp)<1e-8);assert.ok(Math.abs(K.henonGreen(next,c,a,true)-gm/2)<1e-8);
});

test('Hénon fixed-window comparison measures memory disturbance against itself at a=0',()=>{
 const z=K.henonSliceMetrics([-1,0],0);assert.equal(z.samples,441);assert.equal(z.meanAbsoluteDelta,0);assert.equal(z.changedEscapeFraction,0);assert.equal(z.pairSeparation,0);
 const a=K.henonSliceMetrics([-1,0],.1);assert.equal(a.samples,441);assert.ok(a.meanAbsoluteDelta>0&&a.changedEscapeFraction>0);assert.ok(Math.abs(a.pairSeparation-.02)<1e-15);
});

test('Hénon complementary memory slice evaluates the identical full state',()=>{
 const fk=FK.defaults(),s=[.27,-.13,.11,.31];
 for(const a of [0,.001,.5,-.5,1]){
  fk.henon={c:C(-1),memory:a,w:C(s[2],s[3])};
  const present=FK.workerParams('henon',fk,{maxIt:48}),memory=FK.workerParams('henon',fk,{maxIt:48,henonFixedZ:s.slice(0,2)});
  const p=new Float64Array(20),m=new Float64Array(20);
  K.sampleFamily(s[0],s[1],present,p);K.sampleFamily(s[2],s[3],memory,m);
  assert.deepEqual(Array.from(m),Array.from(p));
  if(a===0){K.sampleFamily(-1.2,.8,memory,m);assert.equal(m[8],p[8]);assert.ok(Number.isNaN(m[9]));}
  else {K.sampleFamily(2,.8,memory,m);assert.notEqual(m[9],p[9]);}
 }
});

test('Hénon memory worker returns all five native measurement channels',()=>{
 const src=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),worker=src.match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];
 const f=FK.defaults(),s=[.23,.41,.81,-.32];f.henon={c:C(-1),memory:.5,w:C(s[2],s[3])};
 let result;const ctx={postMessage:m=>result=m};vm.createContext(ctx);vm.runInContext('('+FK.kernelSource+')(this);\n'+worker,ctx);
 const P=FK.workerParams('henon',f,{henonFixedZ:s.slice(0,2),maxIt:48});
 ctx.onmessage({data:{W:1,y0row:0,rows:1,or:s[2],oi:s[3],exr:0,exi:0,eyr:0,eyi:0,maxIt:48,kind:1,pw:2,kr:0,ki:0,R2:4,stopMode:'outward',needD:true,needDLD:false,fam:P}});
 const expected=new Float64Array(20);K.sampleFamily(s[0],s[1],FK.workerParams('henon',f,{maxIt:48}),expected);
 for(const [i,ch] of [[0,8],[1,9],[2,10],[5,13]])assert.equal(result.Y[i],Math.fround(expected[ch]));
 for(const mode of FK.SPACES.henon.layers)assert.equal(FK.colorize({...result,W:1,H:1,nch:P.nch},mode).o.length,1);
});

test('Moonshine Newton: reduced q series, both derivatives, critical probes and elliptic points',()=>{
  const P=dynP('moonshine',C(744)), at=(x,y)=>K.familyEval(P,x,y);
  // Independent 35-digit values from 1728 * mpmath.kleinj at τ = .31 + .42i.
  const q=at(.31,.42), h=1e-6;
  close(q.f,[.3514527235766572,.43271409132055493],1e-13,'Newton step');
  close(q.g,[-.000002278419506063425,.000001448523266267451],1e-16,'parameter derivative');
  const a=at(.31+h,.42),b=at(.31-h,.42);
  close(q.d,a.f.map((x,i)=>(x-b.f[i])/(2*h)),1e-8,'chain through modular reduction');
  close(at(1.31,.42).f,[1+q.f[0],q.f[1]],1e-12,'translation');
  for(const seed of ['upper','lower']){
    const p=dynP('moonshine',C(744),{seed});
    const start=K.familyEval(p,p.sx,p.sy);
    close(start.d,[0,0],1e-12,'free critical point');
    assert.ok(Math.hypot(...start.g)>1e-6);
    const r=K.familyRunOrbit(p,p.sx,p.sy,0,0,true,1);
    assert.ok(Math.abs(r.L-Math.log(Math.hypot(...start.g)))<1e-11);
  }
  for(const [x,y,c,m] of [[0,1,1728,.5],[.5,Math.sqrt(.75),0,2/3]]){
    assert.equal(at(x,y).status,1);
    const p=dynP('moonshine',C(c));
    close(K.familyEval(p,x,y).d,[m,0],1e-14,'multiple root');
    assert.equal(K.sampleFamily(x,y,p,new Float64Array(20))[4],3);
  }
  assert.equal(FK.classifyPoint({fractal:'moonparam'},8000,0).state,5);
  assert.ok(FK.validate('moonshine',{seed:'custom',start:C(1,0)}));
});

test('Moonshine disk changes the display only, including links, pins and markers',()=>{
  const fk=fkWith('moonshine',C(744),{chart:'disk',seed:'custom',start:C(.31,.42)});
  const c={fractal:'moonshine',fk,mode:'fmoon'};
  const q=FK.hashParts(c),back=FK.fromHash(q,{fractal:c.fractal,mode:c.mode});
  assert.equal(FK.systemKey(back),FK.systemKey(c));
  assert.equal(FK.parameterConfig(c).fractal,'moonparam');
  assert.equal(FK.classifyPoint(c,1,0).state,12);
  const disk=FK.orbit(c,.1,.2,3),[x,y]=K.moonLift(.1,.2);
  const plane=FK.orbit({fractal:'moonshine'},x,y,3);
  for(let i=0;i<disk.length;i+=2)close(K.moonLift(disk[i],disk[i+1]),plane.slice(i,i+2),1e-11,'same orbit');
  assert.ok(disk.length>=4);
  const square=FK.markers(c,'exceptional',{})[0];
  close([square.x,square.y],[0,0],1e-15,'square lattice at disk centre');
  assert.equal(FK.classifyPoint(c,.1,.2).state,FK.classifyPoint({fractal:'moonshine'},x,y).state);
});

test('Feigenbaum Newton solves the continued quadratic fixed point and respects its symmetries',()=>{
  const P=dynP('feignewton',C(1)), step=(x,y)=>K.familyEval(P,x,y);
  assert.equal(step(0,0).status,1);
  assert.equal(step(1e5,0).status,3);
  const [u,v]=step(.6,.3).f;
  close(step(-.6,-.3).f,[-u,-v],1e-13,'odd');
  close(step(.6,-.3).f,[u,-v],1e-13,'conjugation');
  for(const [x,root] of [[1,.8323672372],[-1,-.8323672372],[3,2.922938075]]){
    const q=K.familyRunOrbit(P,x,0,1,0,false,64);
    assert.equal(q.state,3);
    close(q.z,[root,0],1e-9,'zero');
    close(FK.ufpEvaluate('feigenbaumfp',...q.z).value,[0,0],1e-9,'residual');
  }
  assert.equal(FK.classifyPoint({fractal:'feignewtonparam'},0,0).state,9);
  assert.notEqual(FK.classifyPoint({fractal:'feignewtonparam'},1e-12,0).state,3);
});

test('H polynomial basins, escape, fixed-time derivatives and first arrival agree with probes',()=>{
 const c=FK.fromHash({ku:'unstable-h'},{fractal:'universality',fk:FK.defaults()});
 assert.equal(c.mode,'hbasin');
 const P=FK.workerParams(c.fractal,c.fk,{maxIt:64});
 const p=1.2458097762426086;
 const fp=K.familyEval(P,p,0);
 assert.ok(Math.abs(fp.f[0]-p)<1e-14 && Math.abs(fp.d[0]-.5357712607894427)<1e-13);
 const a=P.coefficients.filter((_,i)=>!(i%2));
 assert.ok(Math.abs(a.at(-1))*5**12-a.slice(0,-1).reduce((s,b,i)=>s+Math.abs(b)*5**(2*i),0)>10);
 const tile=(cx,m)=>FK.renderTile(c.fractal,c.fk,{cx,cy:0,w:1,a:0},1,1,m,64);
 const colors=new Set();
 for(const [x,state,dest,n] of [[0,2,1,0],[1.1,2,2,30],[-1.1,2,2,30],[1,7,0,64],[3,1,0,1]]){
   const {L,colors:q}=tile(x,'hbasin'),r=FK.classifyPoint(c,x,0,64);
   assert.equal(L.K[0],state);assert.equal(r.state,state);assert.equal(r.n,n);
   assert.equal(L.Y[2],dest);colors.add(q.o[0]);
   if(x===1)assert.ok(L.S[0]>18);
 }
 assert.equal(colors.size,4);
 assert.notEqual(tile(p,'htime').colors.o[0],tile(1.1,'htime').colors.o[0]);
 assert.equal(FK.classifyPoint(c,1.1,0,29).state,7);
 assert.equal(FK.classifyPoint(c,1.1,0,30).state,2);
 assert.equal(FK.classifyPoint(c,3,0,1).state,1);
});

test('general polynomial: complex coefficient, derivatives, entry links and critical portrait',()=>{
 const fk=FK.defaults(),P=FK.workerParams('general',fk);
 const e=K.familyEval(P,2,1);
 close(e.f,[2.8,2.9],1e-13,'z² − 0.1z³');
 close(e.g,[2,11],1e-13,'parameter derivative');
 close(e.d,[3.1,.8],1e-13,'spatial derivative');
 const cfg={fractal:'generalparam',mode:'fcriticalset',fk};
 assert.equal(FK.classifyPoint(cfg,-.1,0,150).state,7);
 assert.equal(FK.classifyPoint(cfg,0,0,150).state,2);
 const p=FK.dynamicalConfig(cfg,C(0,.2));
 close(K.familyEval(FK.workerParams('general',p.fk),2,1).f,[.8,4.4],1e-12,'complex slice');
 assert.equal(FK.markers({...cfg,fractal:'general'},'roots').length,2);
 const hash=FK.hashParts(p),copy=FK.fromHash(hash,{fractal:'general',fk:FK.defaults()});
 assert.deepEqual(copy.fk.general.coeff[3],[0,.2]);
 for(const row of require('../julia-album/family-presets.json').entries.filter(e=>e.family==='general')){
   const w=FK.workerParams('general',{general:row.params});
   const expected=row.params.coeff.reduce((sum,[r],i)=>sum+r*.7**i,0);
   close(K.familyEval(w,.7,0).f,[expected,0],1e-12,row.name);
 }
});

test('general cubic satellite chain, fixed points and critical cycles',()=>{
 const c={fractal:'general',fk:FK.defaults(),mode:'escape'};
 const pre=FK.markers(c,'preimages',{target:{re:10,im:0}});
 assert.equal(pre.length,3);
 assert.ok(pre.some(q=>Math.abs(q.x-8.66951317596)<1e-8));
 assert.equal(FK.markers(c,'fixed-points').length,3);
 assert.ok(FK.markers(c,'attractors').some(q=>q.x===0&&q.y===0));
});

test('Joukowsky: reciprocal symmetry, critical portrait, parabolic infinity and pole',()=>{
  const c=C(.3,.4), P=dynP('joukowski',c);
  const z=[.6,.8], r=z[0]**2+z[1]**2;
  close(K.familyEval(P,...z).f,K.familyEval(P,z[0]/r,-z[1]/r).f,1e-14,'reciprocal pair');
  for(const sign of [-1,1]){
    const q=K.familyEval(P,sign,0);
    close(q.d,[0,0],1e-15,'critical point');
    close(q.f,[c.re+2*sign,c.im],1e-15,'critical value');
  }
  assert.equal(K.familyEval(P,0,0).status,1);
  for(const [c,code] of [[-1,9],[0,5],[1,6]]){
    const p=parP('joukowski',C(c),{},{maxIt:400});
    assert.equal(K.sampleFamily(c,0,p,new Float64Array(20))[13],code);
  }
  assert.equal(K.sampleFamily(.001,.001,parP('joukowski',C(.001,.001),{},{maxIt:1}),new Float64Array(20))[13],0,'budget does not resolve critical fates');
  assert.equal(K.familyRunOrbit(dynP('joukowski',C(1)),3,0,1,0,false,10).state,1);
  assert.notEqual(K.familyRunOrbit(dynP('joukowski',C(1)),-1000000,0,1,0,false,3).state,1,'large magnitude alone is not escape');
  assert.equal(K.familyRunOrbit(dynP('joukowski',C(0)),0,1,1,0,false,10).state,4,'i maps to the pole');
  const fk=fkWith('joukowski',C(-1)), cfg={fractal:'joukowski',fk,mode:'fjoukbasin'};
  assert.deepEqual(FK.markers(cfg,'critical-points').map(q=>q.x),[1,-1]);
  assert.equal(FK.markers(cfg,'poles')[0].x,0);
  assert.equal(FK.markers(cfg,'fixed-points')[0].x,1);
});

test('Joukowsky fixed-time pole response agrees with independent affine derivatives and sphere metric',()=>{
  function read(c,x,y,n,mode){
    const P=dynP('joukowski',c,{}, {maxIt:n,...FK.computeFlags('joukowski',mode)});
    return K.sampleFamily(x,y,P,new Float64Array(20))[13];
  }
  // Direct complex arithmetic, independent of the homogeneous recurrence.
  function reference(c,x,y,n){
    const initial=Math.hypot(x,y,1);let log=0;
    for(let j=0;j<n;j++){
      const r=x*x+y*y, a=x/r,b=-y/r;
      log+=Math.log(Math.hypot(1-a*a+b*b,-2*a*b));
      x+=a+c.re;y+=b+c.im;
    }
    return [log,log+2*Math.log(initial/Math.hypot(x,y,1))];
  }
  for(const c of [C(0),C(1),C(1.627527702270077),C(.3,.4)])
    for(const n of FK.JOUK_RESPONSE_STEPS){
      const ref=reference(c,.37,.42,n);
      assert.ok(Math.abs(read(c,.37,.42,n,'fjoukeucl')-ref[0])<1e-9);
      assert.ok(Math.abs(read(c,.37,.42,n,'fjouksph')-ref[1])<1e-9);
    }
  for(const n of [1,2,16,128]){
    assert.equal(read(C(0),0,0,n,'fjoukeucl'),Infinity);
    assert.equal(read(C(0),0,0,n,'fjouksph'),0);
    assert.equal(read(C(0),1,0,n,'fjoukeucl'),-Infinity);
    assert.equal(read(C(0),1,0,n,'fjouksph'),-Infinity);
  }
  assert.ok(Math.abs(read(C(0),0,1,2,'fjouksph')-Math.log(4))<1e-12);
  assert.equal(read(C(0),0,1,2,'fjoukeucl'),Infinity);
  const fk=fkWith('joukowski',C(0)),view={cx:0,cy:0,w:5};
  for(const mode of ['fjoukeucl','fjouksph']){
    const tile=FK.renderTile('joukowski',fk,view,8,8,mode,16);
    assert.ok(Math.abs(tile.L.Y[5]-read(C(0),-2.1875,2.1875,16,mode))<1e-5);
    assert.deepEqual(FK.colorize(tile.L,mode).rng,[-16,16]);
    const q=new URLSearchParams(FK.hashFor('joukowski',fk.joukowski,{layer:mode}));
    assert.equal(q.get('m'),mode);assert.equal(q.get('it'),'16');
    assert.ok(FK.FAMILIES.joukowski.spaces.dynamical.layers.includes(mode));
    assert.ok(!FK.FAMILIES.joukowski.spaces.parameter.layers.includes(mode));
    assert.ok(!FK.RETURN_LAYERS.has(mode));
  }
  assert.notEqual(FK.systemKey({fractal:'joukowski',fk,mode:'fjoukeucl'}),FK.systemKey({fractal:'joukowski',fk,mode:'fjouksph'}));
});

test('Generalized Joukowsky exponents 2–5: finite critical classes, escape, response and links',()=>{
  const c=C(-1), z=C(.83,.42), h=1e-6;
  const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
  const pow=(a,n)=>Array.from({length:n}).reduce(v=>mul(v,a),[1,0]);
  for(let n=2;n<=5;n++){
    const P=dynP('joukowski',c,{n});
    const q=K.familyEval(P,z.re,z.im),u=pow([z.re,z.im],n),m=u[0]**2+u[1]**2;
    close(q.f,[u[0]+u[0]/m+c.re,u[1]-u[1]/m+c.im],1e-12,'independent map');
    const a=K.familyEval(P,z.re+h,z.im).f,b=K.familyEval(P,z.re-h,z.im).f;
    close(q.d,a.map((v,j)=>(v-b[j])/(2*h)),1e-7,'spatial derivative');
    const fk=fkWith('joukowski',c,{n}),cfg={fractal:'joukowski',fk,mode:'fjoukbasin'};
    const roots=FK.markers(cfg,'critical-points');
    assert.equal(roots.length,2*n);
    roots.forEach(({x,y},j)=>{const v=K.familyEval(P,x,y);close(v.d,[0,0],1e-12,'critical derivative');close(v.f,[c.re+2*(j%2?-1:1),0],1e-12,'critical value');});
    assert.equal(K.sampleFamily(-1,0,parP('joukowski',c,{n},{maxIt:400}),new Float64Array(20))[13],9,'critical value c+2 fixed, c−2 escapes');
    assert.equal(K.familyRunOrbit(P,-5,0,1,0,false,10).state,1);
    assert.equal(K.familyEval(P,0,0).status,1);
    const response=dynP('joukowski',c,{n},{maxIt:1,...FK.computeFlags('joukowski','fjouksph')});
    const out=K.sampleFamily(z.re,z.im,response,new Float64Array(20));
    assert.ok(Math.abs(out[13]-(Math.log(Math.hypot(...q.d))+Math.log1p(z.re*z.re+z.im*z.im)-Math.log1p(q.f[0]**2+q.f[1]**2)))<1e-10);
    assert.equal(K.sampleFamily(0,0,response,new Float64Array(20))[13],-Infinity,'pole is critical on the sphere for n>1');
    const hash=Object.fromEntries(new URLSearchParams(FK.hashFor('joukowski',fk.joukowski,{})));
    const round=FK.fromHash(hash,{fractal:'joukowski',fk:FK.defaults(),mode:'fjoukbasin'});
    assert.equal(round.fk.joukowski.n,n);assert.match(FK.ruleText('joukowski',fk),new RegExp('degree '+2*n));
    const legacy=FK.fromHash({kp:'-1,0'},{fractal:'joukowski',fk,mode:'fjoukbasin'});assert.equal(legacy.fk.joukowski.n,1);
  }
});

test('translated McMullen c-slice: fixed λ, derivatives, certified bounds and exact polynomial at zero',()=>{
  const lam=C(.035),c=C(.21,-.13),n=3,m=2;
  const fk=fkWith('mcmullen',lam,{n,m,c,slice:'c'});
  const p=FK.workerParams('mcmullen',fk);
  const e=K.familyEval(p,1,0);
  close(e.f,[1+lam.re+c.re,c.im],1e-14,'translated evaluation');
  close(e.d,[n-m*lam.re,0],1e-14,'spatial derivative');
  close(e.g,[1,0],1e-14,'c derivative');
  assert.equal(K.familyEval(p,0,0).status,1);
  assert.ok(p.R**n-lam.re/p.R**m-Math.hypot(c.re,c.im)>=1.25*p.R-1e-12);
  assert.ok(lam.re/p.rho**m-p.rho**n-Math.hypot(c.re,c.im)>=p.R-1e-12);
  const z=[p.rho*.6,p.rho*.2],actual=K.familyEval(p,...z);
  const orbit=K.familyRunOrbit(p,...z,1,0,false,2);
  assert.equal(orbit.state,1);
  close(orbit.z,actual.f,1e-12,'translated trap step');
  const par=FK.workerParams('mcmparam',fk,{maxIt:50});
  const a=K.sampleFamily(c.re,c.im,par,new Float64Array(20));
  assert.deepEqual([par.lr,par.li],[lam.re,lam.im]);
  assert.deepEqual([par.cr,par.ci],[c.re,c.im]);
  assert.equal(par.sdx,0);assert.equal(par.sdy,0);
  assert.ok(Number.isFinite(a[2]));
  const other=C(-.12,.33);
  K.sampleFamily(other.re,other.im,par,new Float64Array(20));
  assert.deepEqual([par.lr,par.li],[lam.re,lam.im]);
  assert.deepEqual([par.cr,par.ci],[other.re,other.im]);
  const zero=fkWith('mcmullen',C(0),{n,m,c,slice:'c'});
  const zp=FK.workerParams('mcmullen',zero);
  const origin=K.familyEval(zp,0,0);
  assert.equal(origin.status,0);close(origin.f,[c.re,c.im],1e-15,'λ=0 is zⁿ+c');
  assert.deepEqual(origin.g,[1,0]);
  const zpar=FK.workerParams('mcmparam',zero);
  const out=K.sampleFamily(0,0,zpar,new Float64Array(20));
  assert.equal(out[4],2);assert.equal(out[5],1);
  assert.equal(FK.markers({fractal:'mcmullen',fk:zero},'poles',{}).length,0);
});

test('McMullen translated slice preserves λ and c in hashes and plane navigation; legacy λ-plane stays compatible',()=>{
 const fk=fkWith('mcmullen',C(.035),{n:3,m:2,slice:'c',c:C(.21,-.13)});
 const current={fractal:'mcmullen',fk,mode:'escape'};
 const parts=FK.hashParts(current);
 const restored=FK.fromHash({...parts,m:'escape'},{fractal:'mcmullen',fk:FK.defaults(),mode:'escape'});
 assert.deepEqual(restored.fk.mcmullen,fk.mcmullen);
 const p=FK.parameterConfig(current);
 assert.deepEqual(p.probe,fk.mcmullen.c);
 const d=FK.dynamicalConfig({...p,mode:'escape'},C(.12,.4));
 assert.deepEqual(d.fk.mcmullen.lambda,fk.mcmullen.lambda);
 assert.deepEqual(d.fk.mcmullen.c,C(.12,.4));
 const legacy=FK.fromHash({kp:'0.125,0',kn:'3',km:'2'},{fractal:'mcmparam',fk:FK.defaults(),mode:'escape'});
 assert.equal(legacy.fk.mcmullen.slice,undefined);
 assert.equal(FK.hashParts(legacy).kmc,undefined);
 assert.deepEqual(FK.dynamicalConfig(legacy,C(.2,.1)).fk.mcmullen.lambda,C(.2,.1));
});

test('Exponential Inversion: direct map, analytic derivative, phase and singularity semantics',()=>{
  const fk=fkWith('expinversion',C(-.4,.2),{lambda:C(.7,.3),m:2});
  const p=FK.workerParams('expinversion',fk,{maxIt:100});
  const v=K.familyEval(p,1,0);
  close(v.f,[.7*Math.E-.4,.3*Math.E+.2],1e-14,'translated map');
  close(v.d,[-1.4*Math.E,-.6*Math.E],1e-14,'inverse-square derivative');
  close(v.g,[1,0],1e-14,'c derivative');
  const z=K.familyEval(p,.8,.3), h=1e-6, a=K.familyEval(p,.8+h,.3), b=K.familyEval(p,.8-h,.3);
  close(z.d,a.f.map((v,i)=>(v-b.f[i])/(2*h)),1e-8,'complex spatial derivative');
  assert.equal(K.familyRunOrbit(p,0,0,1,0,false,100).state,13);
  assert.equal(K.familyEval(p,1e-4,0).status,3,'overflow is unresolved, not escape');
  const constant=dynP('expinversion',C(.5),{lambda:C(0),m:1});
  close(K.familyEval(constant,0,0).f,[.5,0],1e-15,'constant map extends through zero');
  const par=parP('expinversion',C(-.4,.2),{lambda:C(.7,.3),m:2});
  assert.deepEqual([par.sx,par.sy,par.sdx,par.sdy],[-.4,.2,1,0]);
  const cfg={fractal:'expinversion',fk,mode:'fessentialphase'};
  const hash=Object.fromEntries(new URLSearchParams(FK.hashFor('expinversion',fk.expinversion)));
  assert.deepEqual(FK.fromHash(hash,{...cfg,fk:FK.defaults()}).fk.expinversion,fk.expinversion);
  const direct=FK.workerParams('expinversion',fk,{...FK.computeFlags('expinversion','fessentialphase')});
  const out=K.sampleFamily(1,0,direct,new Float64Array(20));
  assert.ok(Math.abs(out[13]-Math.atan2(.3,.7))<1e-12);
  assert.ok(Math.abs(out[12]-(1+Math.log(Math.hypot(.7,.3))))<1e-12);
  const tile=FK.renderTile('expinversion',fk,{cx:0,cy:0,w:3},16,16,'fessentialphase',20);
  assert.ok(new Set(tile.colors.o).size>50);
});

test('parameter slice descriptor follows the typed registry and replaces only the selected coordinate',()=>{
  // Freeze the legacy primary keys independently; kp links must not change.
  const cFamilies=new Set(['logarithm','logsquared','competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision','logsine','logchirp','laurent','moonshine','elliptic','anti','rational','joukowski','expinversion','ikeda','henon']);
  for(const f of Object.values(FK.FAMILIES)){
    const p=FK.defaults()[f.id], key=cFamilies.has(f.id)?'c':'lambda';
    assert.equal(FK.paramKey(f.id),key,f.id);
    if(!f.spaces.parameter){assert.equal(FK.parameterSlice(f.id,p),null);continue;}
    assert.deepEqual(f.params.filter(d=>d.type==='complex'&&!d.family).map(d=>d.key),[key],f.id);
    const selected=FK.parameterSlice(f.id,p), point=C(.291,-.137);
    assert.equal(selected.key,key);
    assert.deepEqual(selected.value,p[key]);
    const changed=FK.withParameter(f.id,p,point), next=FK.parameterSlice(f.id,changed);
    assert.deepEqual(next.fixed,selected.fixed,f.id+' fixed configuration');
    assert.deepEqual(next.value,point);
    assert.notDeepEqual(changed,p);
    const dyn=FK.dynamicalConfig({fractal:f.spaces.parameter.id,fk:{...FK.defaults(),[f.id]:p}},point);
    assert.deepEqual(dyn.fk[f.id],changed);
    assert.deepEqual(FK.parameterConfig(dyn).probe,point);
  }
  assert.throws(()=>FK.withParameter('sine',{},C(NaN,0)),/finite complex/);
  const p={n:3,m:2,slice:'c',lambda:C(.1,.2),c:C(0)};
  const s=FK.parameterSlice('mcmullen',p), changed=FK.withParameter('mcmullen',p,C(-1,.4));
  assert.equal(s.id,'c');assert.equal(s.active,'c');assert.equal(s.key,'c');assert.deepEqual(s.fixed.lambda,p.lambda);
  assert.deepEqual(changed.lambda,p.lambda);assert.deepEqual(changed.c,C(-1,.4));assert.deepEqual(p.c,C(0));
  assert.notDeepEqual(FK.parameterSlice('mcmullen',{...p,lambda:C(.2)}).fixed,s.fixed);
  const coeff=[[1,0],[.3,.1],[1,0],[.5,0]], poly={coeff,active:1,lambda:C(.3,.1)};
  const cs=FK.parameterSlice('general',poly), next=FK.withParameter('general',poly,C(.2,.4));
  assert.equal(cs.id,'a1');assert.equal(cs.active,1);assert.equal(cs.key,'lambda');
  assert.deepEqual(cs.fixed.coeff,[[1,0],[0,0],[1,0],[.5,0]]);
  assert.deepEqual(next.coeff,[[1,0],[.2,.4],[1,0],[.5,0]]);assert.deepEqual(coeff[1],[.3,.1]);
  assert.deepEqual(FK.parameterSlice('general',next).fixed,cs.fixed);
  assert.notEqual(FK.parameterSlice('general',{coeff,active:2}).id,cs.id);
});

test('Laurent primitive: exact pole, removable limit, analytic derivatives and parameter seed',()=>{
  const a=C(.8,.2), b=C(.1,-.3), c=C(-.4,.1);
  const P=K.laurentParams(a,b,c,3,2), z=[.7,.4], h=1e-6;
  const q=K.familyEval(P,...z);
  assert.equal(q.status,0);
  const plus=K.familyEval(P,z[0]+h,z[1]).f, minus=K.familyEval(P,z[0]-h,z[1]).f;
  close(q.d,plus.map((v,i)=>(v-minus[i])/(2*h)),1e-8,'spatial derivative');
  close(q.g,[1,0],1e-15,'parameter derivative');
  close(K.familyEval(P,P.sx,P.sy).d,[0,0],1e-12,'critical seed');
  assert.equal(K.familyEval(P,0,0).status,1);
  assert.equal(K.familyRunOrbit(P,0,0,1,0,false,100).state,4);
  const Q=K.laurentParams(a,C(0),c,3,2);
  assert.equal(Q.sx,0);assert.equal(Q.sy,0);
  const zero=K.familyEval(Q,0,0);
  assert.equal(zero.status,0);close(zero.f,[c.re,c.im],1e-15,'exact polynomial limit');close(zero.d,[0,0],1e-15,'polynomial critical point');
  const E=K.laurentParams(C(0),C(0),c,3,2);
  close(K.familyEval(E,0,0).f,[c.re,c.im],1e-15,'constant map');
  assert.throws(()=>K.laurentParams(a,b,c,0,2));
  const R=K.laurentParams(C(1),C(1),C(0),1,1);
  close(K.familyEval(R,2,0).f,[2.5,0],1e-15,'Joukowsky');
});

test('Laurent primitive: escape bound is conditional, spiral reaches a numerical period six',()=>{
  const P=K.laurentParams(C(.25,.2),C(.4),C(-1),3,2);
  assert.ok(Number.isFinite(P.R));
  for(let j=0;j<32;j++){
    const t=j*Math.PI/16,r=P.R*1.01,q=K.familyEval(P,r*Math.cos(t),r*Math.sin(t));
    assert.equal(q.status,0);assert.ok(Math.hypot(...q.f)>r);
  }
  assert.equal(K.familyRunOrbit(P,P.R*1.01,0,1,0,false,20).state,1);
  const spiral=K.laurentParams(C(.87*Math.cos(Math.PI/6),.87*Math.sin(Math.PI/6)),C(1),C(0),1,1);
  assert.equal(spiral.R,Infinity);
  const orbit=K.familyRunOrbit(spiral,spiral.sx,spiral.sy,1,0,false,10000);
  assert.equal(orbit.state,2);assert.equal(orbit.period,6);assert.ok(Math.hypot(...orbit.mu)<1);
  const far=K.familyRunOrbit(spiral,1e10,0,1,0,false,100);
  assert.notEqual(far.state,1,'large input is not certified escape for a contracting infinity chart');
  const worker={};vm.runInNewContext('('+FK.kernelSource+')(api)',{api:worker});
  const W=worker.laurentParams(C(1),C(1),C(0),1,1);
  close(worker.familyEval(W,2,0).f,[2.5,0],1e-15,'worker primitive');
});

test('Laurent native space: exact coefficients, c-plane, landmarks and named map identities',()=>{
  const f=FK.FAMILIES.laurent, p={a:C(.8,.2),b:C(.12,-.2),n:3,m:3,c:C(-.75,.03)},fk=FK.defaults();fk.laurent=p;
  const c={fractal:'laurent',fk,mode:'fbasin'};
  assert.equal(FK.validate('laurent',p),null);
  for(const id of ['laurent','laurentparam']){
    const q=Object.fromEntries(new URLSearchParams(FK.hashFor(id,p)));
    const back=FK.fromHash(q,{fractal:id,mode:q.m,fk:FK.defaults()});
    assert.deepEqual(back.fk.laurent,p);assert.ok(FK.iterations(id,4,4,fk)>0);
  }
  const slice=FK.parameterSlice('laurent',p);assert.equal(slice.key,'c');assert.deepEqual(slice.fixed,{a:p.a,b:p.b,n:3,m:3});
  const dyn=FK.dynamicalConfig({fractal:'laurentparam',fk},C(.13,-.25));assert.deepEqual(dyn.fk.laurent,{...p,c:C(.13,-.25)});
  assert.equal(FK.markers(c,'critical-points').length,6);assert.equal(FK.markers(c,'critical-values').length,2);
  assert.deepEqual(FK.markers(c,'poles').map(x=>[x.x,x.y]),[[0,0]]);
  const poly={...c,fk:{...fk,laurent:{...p,b:C(0)}}};
  assert.equal(FK.markers(poly,'poles').length,0);assert.equal(FK.markers(poly,'critical-points').length,1);
  assert.equal(FK.markers({...c,fractal:'laurentparam'},'poles').length,0);
  const presets=require('../julia-album/family-presets.json').entries.filter(e=>e.family==='laurent');
  assert.equal(presets.length,4);
  for(const e of presets){
    const P=FK.workerParams('laurent',{laurent:e.params});
    const z=K.familyEval(P,1,0).f, {a,b,c}=e.params;
    close(z,[a.re+b.re+c.re,a.im+b.im+c.im],1e-14,e.id);
    assert.equal(FK.verifyPreset(e).verified,null,'no unverified classification');
  }
  const q=presets.find(e=>e.id==='laurent-spiral').params;
  assert.ok(Math.abs(Math.hypot(q.a.re,q.a.im)-.87)<1e-15);
  assert.ok(Math.abs(Math.atan2(q.a.im,q.a.re)-Math.PI/6)<1e-15);
});

test('Laurent monic comparison is an affine conjugacy, without merging saved identities',()=>{
 const p={a:C(.9,.2),b:C(.1,-.04),c:C(-.75,.22),n:3,m:2},q=FK.laurentEquivalent(p);
 assert.ok(q&&!q.same);const s=[q.scale.re,q.scale.im],z=[.63,.21],w=cm(s,z);
 const F=K.laurentParams(p.a,p.b,p.c,p.n,p.m),G=K.laurentParams(C(1),q.b,q.c,p.n,p.m);
 close(K.familyEval(G,...w).f,cm(s,K.familyEval(F,...z).f),1e-13,'affine conjugacy');
 assert.equal(FK.laurentEquivalent({...p,n:1}),null);
 assert.equal(FK.laurentEquivalent({...p,a:C(0)}),null);
});

test('principal logarithmic maps: independently computed values, derivatives, moving seed, excluded domain and worker parity',()=>{
  const worker={}; vm.runInNewContext('('+FK.kernelSource+')(api)',{api:worker});
  for(const family of ['logsine','logchirp']){
    const c=C(.25,-.4),fk=fkWith(family,c),P=FK.workerParams(family,fk);
    const chirp=family==='logchirp',a=.4,b=.7,x=Math.exp(a)*Math.cos(b),y=Math.exp(a)*Math.sin(b);
    const u=chirp?a*a-b*b:a,v=chirp?2*a*b:b;
    const val=K.familyEval(P,x,y),h=1e-6;
    close(val.f,[Math.sin(u)*Math.cosh(v)+c.re,Math.cos(u)*Math.sinh(v)+c.im],1e-14,'complex map');
    const right=K.familyEval(P,x+h,y),left=K.familyEval(P,x-h,y);
    close(val.d,right.f.map((r,i)=>(r-left.f[i])/(2*h)),1e-8,'spatial derivative');
    close(val.g,[1,0],1e-15,'parameter derivative');
    assert.equal(K.familyEval(P,0,0).status,5);
    assert.equal(K.familyEval(P,-1,0).status,5);
    assert.equal(K.familyEval(P,-1,1e-6).status,0);
    assert.equal(K.familyRunOrbit(P,0,0,1,0,false,100).state,12);
    assert.equal(K.familyRunOrbit(dynP(family,C(0)),1,0,1,0,false,100).state,12);
    const par=parP(family,c);
    assert.deepEqual([par.sx,par.sy,par.sdx,par.sdy],[1.25,-.4,1,0]);
    for(const id of [family,family+'param']){
      const params=FK.workerParams(id,fk,{maxIt:32});
      const out=K.sampleFamily(.7,.2,params,new Float64Array(20)),other=worker.sampleFamily(.7,.2,params,new Float64Array(20));
      assert.deepEqual([...out],[...other]);
      const tile=FK.renderTile(id,fk,{cx:0,cy:0,w:4},24,24,'waves',32);
      assert.ok(new Set(tile.colors.o).size>20,'real rendered geometry '+id);
      const hash=Object.fromEntries(new URLSearchParams(FK.hashFor(id,fk[family])));
      assert.deepEqual(FK.fromHash(hash,{fractal:id,fk:FK.defaults()}).fk[family],fk[family]);
    }
    const cfg={fractal:family,fk,mode:'ridges'},box={x0:-2,y0:-2,x1:6,y1:2};
    assert.ok(FK.markers(cfg,'critical-points',box).some(q=>Math.abs(q.x-(chirp?1:Math.exp(Math.PI/2)))<1e-12));
    assert.deepEqual(FK.markers(cfg,'branch-points',box).map(q=>[q.x,q.y]),[[0,0]]);
    assert.equal(FK.markers(cfg,'poles',box).length,0);
    assert.equal(FK.markers(cfg,'critical-values',box).length,chirp?3:2);
    assert.ok(FK.returnBlocked(cfg));
  }
});
test('logarithmic Atlas parameter identities and superattracting fixed points',()=>{
  const records=require('../../shared/parameters/important-parameters.js').filter(r=>['logsine','logchirp'].includes(r.family));
  assert.equal(records.length,11);
  for(const r of records){
    const P=dynP(r.family,r.value);
    if(r.kind==='superstable'){
      const v=K.familyEval(P,r.point.re,r.point.im);
      close(v.f,[r.point.re,r.point.im],1e-12,r.id);
      close(v.d,[0,0],1e-11,r.id+' multiplier');
    }else if(r.id.endsWith('-zero'))close(K.familyEval(P,1,0).f,[0,0],1e-15,r.id);
    else if(r.id.endsWith('-minus-one'))assert.equal(P.lr+1,0,r.id);
    else assert.equal(P.lr-1,0,r.id);
  }
});

test('logarithm controls: map, analytic derivative, seed, branch fate, worker parity and native layers',()=>{
  const worker={};vm.runInNewContext('('+FK.kernelSource+')(api)',{api:worker});
  for(const f of ['logarithm','logsquared']){
    const sq=f==='logsquared',c=C(.25,-.4),fk=fkWith(f,c),P=FK.workerParams(f,fk);
    const a=.4,b=.7,x=Math.exp(a)*Math.cos(b),y=Math.exp(a)*Math.sin(b),h=1e-6;
    const v=K.familyEval(P,x,y);
    close(v.f,[c.re+(sq?a*a-b*b:a),c.im+(sq?2*a*b:b)],1e-14,'complex formula');
    const right=K.familyEval(P,x+h,y),left=K.familyEval(P,x-h,y);
    close(v.d,right.f.map((r,i)=>(r-left.f[i])/(2*h)),1e-8,'complex derivative');
    close(v.g,[1,0],1e-15,'c derivative');
    close(K.familyEval(P,1,0).d,[sq?0:1,0],1e-15,'criticality at 1');
    close(K.familyEval(P,1,0).f,[c.re,c.im],1e-15,'probe image');
    assert.equal(K.familyEval(P,0,0).status,5);
    assert.equal(K.familyEval(P,-1,0).status,5);
    assert.equal(K.familyEval(P,-1,1e-8).status,0);
    assert.equal(K.familyRunOrbit(dynP(f,C(0)),1,0,1,0,false,100).state,12);
    assert.equal(K.familyRunOrbit(P,1e-12,0,1,0,false,32).state===1,false,'no false certified escape');
    const par=parP(f,c);
    assert.deepEqual([par.sx,par.sy,par.sdx,par.sdy],[c.re,c.im,1,0]);
    for(const id of [f,f+'param']){
      const params=FK.workerParams(id,fk,{maxIt:32});
      const out=K.sampleFamily(.7,.2,params,new Float64Array(20)),other=worker.sampleFamily(.7,.2,params,new Float64Array(20));
      assert.deepEqual([...out],[...other]);
      const tile=FK.renderTile(id,fk,{cx:0,cy:0,w:4},24,24,FK.SPACES[id].defaultLayer,32);
      assert.ok(new Set(tile.colors.o).size>20,'real rendered geometry '+id);
      const hash=Object.fromEntries(new URLSearchParams(FK.hashFor(id,fk[f])));
      assert.deepEqual(FK.fromHash(hash,{fractal:id,fk:FK.defaults()}).fk[f],fk[f]);
    }
    const cfg={fractal:f,fk,mode:'waves'},box={x0:-2,y0:-2,x1:6,y1:2};
    assert.deepEqual(FK.markers(cfg,'critical-points',box).map(q=>[q.x,q.y]),sq?[[1,0]]:[]);
    assert.deepEqual(FK.markers(cfg,'critical-values',box).map(q=>[q.x,q.y]),sq?[[c.re,c.im]]:[]);
    assert.equal(FK.markers(cfg,'poles',box).length,0);
    assert.deepEqual(FK.markers(cfg,'branch-points',box).map(q=>[q.x,q.y]),[[0,0]]);
    assert.ok(FK.returnBlocked(cfg));
  }
});
test('first branch-cut preimage: exact ray for pure Log and sampled squared-Log curve',()=>{
  const box={x0:-4,x1:4,y0:-4,y1:4};
  function segments(f,c){return FK.markers({fractal:f,fk:fkWith(f,c)},'branch-cut-preimage',box)}
  let ray=segments('logarithm',C(.4,-.3));assert.equal(ray.length,1);
  close([ray[0].x2,ray[0].y2],[Math.exp(-.4)*Math.cos(.3),Math.exp(-.4)*Math.sin(.3)],1e-14,'ray endpoint');
  assert.equal(segments('logarithm',C(0,4)).length,0,'branch argument cannot reach -4');
  for(const c of [C(0),C(-1),C(.3,.4),C(-.3,-.4)]){
    const P=dynP('logsquared',c),ss=segments('logsquared',c);
    assert.ok(ss.length>0,'sampled preimage '+JSON.stringify(c));
    for(const m of ss)for(const z of [[m.x,m.y],[m.x2,m.y2]]){
      const v=K.familyEval(P,...z);
      // The input slit is excluded, but the displayed arc may meet it
      // as a limiting endpoint. All evaluated curve vertices map to the cut.
      if(v.status===5)continue;
      assert.equal(v.status,0);
      assert.ok(Math.abs(v.f[1])<1e-10&&v.f[0]<=1e-10,JSON.stringify({z,c,f:v.f}));
    }
  }
});
test('pure and squared logarithm exact Atlas landmarks and preset checks',()=>{
  const records=require('../../shared/parameters/important-parameters.js').filter(r=>['logarithm','logsquared'].includes(r.family));
  assert.equal(records.length,11);
  for(const r of records){
    const P=dynP(r.family,r.value);
    if(r.point){const z=K.familyEval(P,r.point.re,r.point.im);close(z.f,[r.point.re,r.point.im],1e-12,r.id);close(z.d,r.multiplier,1e-12,r.id+' multiplier');}
    else close(K.familyEval(P,1,0).f,[0,0],1e-15,r.id);
  }
  for(const e of require('../../shared/atlas/sources/family-presets.json').entries.filter(e=>['logarithm','logsquared'].includes(e.family)&&e.check))assert.ok(FK.verifyPreset(e).verified,e.id);
});

test('scale-study maps: independent complex values, derivatives, probe, singularities, and worker parity',()=>{
  const samples={
    competinglogs:[[-.6276339060862044,1.2952629127386264],[3.3400959854989596,-1.2569782301862706]],
    breathingchirp:[[-.2274724792283713,-.236775159729621],[.16222101545213685,1.5006068022946581]],
    inversechirp:[[1.052554257680416,-.3104807269057871],[-1.2069891852574701,.30064476732608075]],
    exponentialchirp:[[1.9069279162214074,1.9345949852333248],[-8.796504139389148,-8.64881233997115]],
    scalecollision:[[-.0913351842902837,.6336099263714585],[1.2955937777070143,-1.695383366062159]]
  }; // independent 40-digit mpmath values at z=.7+.4i
  const worker={};vm.runInNewContext('('+FK.kernelSource+')(api)',{api:worker});
  const records=require('../../shared/parameters/important-parameters.js');
  for(const [family,[expected,derivative]] of Object.entries(samples)){
    const c=C(.25,-.4),fk=fkWith(family,c),P=FK.workerParams(family,fk),v=K.familyEval(P,.7,.4);
    assert.equal(v.status,0);
    close(v.f,[expected[0]+c.re,expected[1]+c.im],1e-13,family);
    close(v.d,derivative,1e-12,family+' derivative');close(v.g,[1,0],1e-15);
    const slit=!['inversechirp','exponentialchirp'].includes(family);
    assert.equal(K.familyEval(P,0,0).status,slit?5:4);
    assert.equal(K.familyEval(P,-1,0).status,slit?5:0);
    assert.equal(K.familyRunOrbit(P,0,0,1,0,false,100).state,slit?12:13);
    const par=parP(family,c);assert.deepEqual([par.sx,par.sy,par.sdx,par.sdy],[1,0,0,0]);
    for(const id of [family,family+'param']){
      const params=FK.workerParams(id,fk,{maxIt:32});
      assert.deepEqual([...K.sampleFamily(.7,.2,params,new Float64Array(20))],[...worker.sampleFamily(.7,.2,params,new Float64Array(20))]);
      const tile=FK.renderTile(id,fk,{cx:0,cy:0,w:4},24,24,'waves',32);
      assert.ok(new Set(tile.colors.o).size>20,id+' rendered geometry');
      const hash=Object.fromEntries(new URLSearchParams(FK.hashFor(id,fk[family])));
      assert.deepEqual(FK.fromHash(hash,{fractal:id,fk:FK.defaults()}).fk[family],fk[family]);
    }
    const r=records.filter(r=>r.family===family);assert.equal(r.length,4);
    for(const landmark of r){
      const p=dynP(family,landmark.value);
      if(landmark.point){
        const val=K.familyEval(p,landmark.point.re,0);
        close(val.f,[landmark.point.re,0],1e-12,landmark.id);
        close(val.d,landmark.multiplier,1e-10,landmark.id);
      }else close(K.familyEval(p,1,0).f,[0,0],1e-14,landmark.id);
    }
    const cfg={fractal:family,fk,mode:'waves'},box={x0:-5,x1:5,y0:-5,y1:5};
    assert.ok(FK.markers(cfg,slit?'branch-points':'essential',box).some(p=>p.x===0&&p.y===0));
    const critical=FK.markers(cfg,'critical-points',box);
    assert.ok(critical.length>=2);
    for(const q of critical)close(K.familyEval(P,q.x,q.y).d,[0,0],1e-10,family+' marked critical point');
    assert.ok(FK.returnBlocked(cfg));
  }
});

test('calibrated rate keeps the same hue across views, with neutral distinct from unavailable',()=>{
 const colors=[-Infinity,-Math.LN2,0,Math.LN2,5,NaN,Infinity].map(FK.fixedRateColor);
 assert.equal(colors[0],colors[1]);assert.equal(colors[3],colors[4]);
 assert.equal(colors[5],colors[6]);assert.equal(new Set(colors).size,4);
 const Y=new Float32Array(14);Y[4]=-.3;Y[11]=.5;
 const L={W:2,H:1,Y,nch:7};
 const r=FK.colorize(L,'frate');
 assert.deepEqual(r.rng,[-Math.LN2,Math.LN2]);assert.equal(r.o[0],FK.fixedRateColor(Y[4]));
 Y[11]=100;assert.equal(FK.colorize(L,'frate').o[0],r.o[0]);
});

test('native polynomial worker measures signed spatial rates on Julia and postcritical parameter orbits',()=>{
 const worker=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8').match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];
 let r;const ctx=vm.createContext({postMessage:m=>r=m});vm.runInContext(worker,ctx);
 const sample=(kind,or,needRate=true)=>{ctx.onmessage({data:{W:1,y0row:0,rows:1,or,oi:0,exr:0,exi:0,eyr:0,eyi:0,maxIt:32,kind,pw:2,kr:0,ki:0,R2:4,stopMode:'outward',needRate,needD:false,needDLD:false,fullOrbit:true}});return r;};
 assert.ok(Math.abs(sample(1,1).Rate[0]-Math.LN2)<1e-6);
 assert.ok(sample(1,.5).Rate[0]<0);
 assert.ok(Number.isNaN(sample(1,2.5).Rate[0]));
 assert.ok(Math.abs(sample(0,-2).Rate[0]-Math.log(4))<1e-6);
 assert.equal(sample(0,-1).Rate[0],-Infinity);
 assert.equal(sample(0,0).Rate[0],-Infinity);
 assert.equal(sample(0,.1).T[0],sample(0,.1,false).T[0]);
 assert.equal(sample(1,1,false).Rate,null);
});
