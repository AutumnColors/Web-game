'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const X=require('./exponential-math.js');
const {C,abs,sub}=X;
const close=(a,b,tol,msg)=>assert.ok(abs(sub(a,b))<=tol,(msg||'')+' got '+a.re+'+'+a.im+'i, expected '+b.re+'+'+b.im+'i');

test('fourfold benchmarks: P(z)=iz+z² and E(z)=i(e^z−1) by Taylor composition',()=>{
  const P=X.returnDriftSeries(X.normalize({family:'poly',lambda:C(0,1)}),[C(0,0)],4,12);
  const E=X.returnDriftSeries(X.normalize({family:'centered',lambda:C(0,1)}),[C(0,0)],4,12);
  for(let k=1;k<5;k++){ assert.ok(abs(P[k])<1e-13,'P order '+k); assert.ok(abs(E[k])<1e-15,'E order '+k); }
  close(P[5],C(-10,-6),1e-11,'P coefficient');
  close(E[5],C(-1/120,-5/120),1e-15,'E coefficient');
  // independently checked with sympy: next coefficients
  close(P[6],C(-24,6),1e-10,'P z^6'); close(E[6],C(1/40,-3/80),1e-15,'E z^6');
  const ratio=abs(P[5])/abs(E[5]); assert.ok(Math.abs(ratio-274.4504999505)<1e-6,'ratio '+ratio);
});

test('signature: order, winding and scale slope agree for both fourfold systems',()=>{
  for(const [fam,A] of [['poly',C(-10,-6)],['centered',C(-1/120,-5/120)]]){
    const s=X.signature({family:fam,lambda:C(0,1)},C(0,0),{q:4});
    assert.equal(s.measured.leadingOrder,5); close(s.measured.coefficient,A,1e-10*Math.max(1,abs(A)));
    assert.equal(s.measured.winding,5); assert.equal(s.measured.confidence,'high');
    assert.equal(s.measured.petals.count,4);
  }
});

test('stable expm1 and log1p near zero',()=>{
  const z=C(1e-12,-3e-13), e=X.cexpm1(z); close(e,C(1e-12,-3e-13),1e-24);
  const l=X.clog1p(C(1e-14,2e-15)); close(l,C(1e-14,2e-15),1e-27);
});

test('centered and classical maps are 2πi periodic; bridge approaches centered',()=>{
  for(const family of ['classical','centered']){ const s=X.normalize({family,lambda:C(0.3,0.7)}), z=C(0.4,-1.1);
    close(X.evalF(s,z),X.evalF(s,C(z.re,z.im+X.TAU)),1e-14); }
  const z=C(0.3,0.9), lam=C(0,1), c=X.evalF(X.normalize({family:'centered',lambda:lam}),z);
  let prev=Infinity; for(const n of [4,16,64,256,1024]){ const d=abs(sub(X.evalF(X.normalize({family:'bridge',lambda:lam,n}),z),c)); assert.ok(d<prev); prev=d; }
  assert.ok(prev<2e-3);
});

test('conjugacy: centered λ ≅ classical λe^{−λ} by w = z + λ',()=>{
  const lam=C(0.4,0.8), mu=X.mul(lam,X.cexp(C(-lam.re,-lam.im)));
  const A=X.normalize({family:'centered',lambda:lam}), B=X.normalize({family:'classical',lambda:mu});
  for(const z of [C(0.1,0.2),C(-1,3),C(2,-0.5)]) close(X.add(X.evalF(A,z),lam),X.evalF(B,X.add(z,lam)),1e-13);
});

test('catalog entries verify their stated fixed points and multipliers',()=>{
  const cat=X.catalog(), byId=Object.fromEntries(cat.map(e=>[e.id,e]));
  assert.equal(new Set(cat.map(e=>e.id)).size,cat.length);
  for(const e of cat) if(e.anchorPoint) assert.ok(e.fixedPointResidual<1e-14,e.id+' anchor residual');
  close(byId['exp-parabolic-threshold'].multiplier,C(1,0),1e-15); assert.equal(byId['exp-parabolic-threshold'].multiplierType,'parabolic');
  const a=byId['exp-attracting-02'].fixedPoints.find(f=>f.type==='attracting'); assert.ok(a&&Math.abs(a.z.re-0.2591711018190737)<1e-12&&Math.abs(a.z.im)<1e-14);
  for(const q of [2,3,4,5,6]){ const e=byId['exp-resonance-'+q]; assert.equal(e.multiplierType,'parabolic'); assert.equal(e.returnPeriod,q); close(e.singular[0].z,X.C(-e.system.lambda.re,-e.system.lambda.im),0); }
  assert.equal(byId['exp-golden-mean'].multiplierType,'indifferent'); assert.equal(byId['exp-golden-mean'].returnPeriod,null);
  // e^z has no attracting fixed point; its asymptotic orbit escapes
  assert.ok(byId['exp-classical-1'].fixedPoints.every(f=>f.type==='repelling'));
  const o=X.orbit(byId['exp-classical-1'].system,C(0,0),5); assert.ok(o[4].re>3e6);
});

test('resonance multiplicities measured for the centered family',()=>{
  // m = νq + 1 is measured, not assumed
  for(const q of [2,3,5,6]){ const lam=X.lambdaFromRotation(1/q), s=X.signature({family:'centered',lambda:lam},C(0,0),{q});
    assert.ok(s.measured.leadingOrder>1&&(s.measured.leadingOrder-1)%q===0,'q='+q+' m='+s.measured.leadingOrder); }
});

test('rotation parsing: rational offers a period, decimals and golden do not',()=>{
  assert.deepEqual([X.parseRotation('2/8').p,X.parseRotation('2/8').q],[1,4]);
  assert.equal(X.parseRotation('golden').rational,false); assert.equal(X.parseRotation('0.25').rational,false);
});

test('worker kernel: states are explicit and escape is not overclaimed',()=>{
  const P=X.workerParams({family:'classical',lambda:C(0.2,0)},{maxIt:300});
  const atr=X.sampleExponential(0.1,0.1,P); assert.equal(atr[3],3); assert.equal(atr[4],1);
  const esc=X.sampleExponential(701,0,P); assert.equal(esc[3],2);      // numerically left: Re z > 700
  const poly=X.workerParams({family:'poly',lambda:C(0,1)},{maxIt:200}); assert.equal(X.sampleExponential(10,0,poly)[3],1);
  const golden=X.workerParams({family:'centered',lambda:X.lambdaFromRotation(X.PHI-1)},{maxIt:300,anchors:[0,0]});
  const g=X.sampleExponential(0.05,0.02,golden); assert.ok([4,5].includes(g[3]),'Siegel orbit must stay unresolved, got '+g[3]);
  const big=X.sampleExponential(0,2e12,P); assert.equal(big[3],7);
});

test('field kernel: series and direct evaluation agree where both are valid',()=>{
  const sys={family:'centered',lambda:C(0,1)};
  for(const field of ['nonlinear','drift']){
    const s=X.workerParams(sys,{field,q:4,R:0.3,norm:'normalized'}), d=X.workerParams(sys,{field,q:4,R:0.3,norm:'normalized',method:'direct'});
    const a=X.sampleExponential(0.4,-0.3,s), b=X.sampleExponential(0.4,-0.3,d);
    assert.ok(Math.hypot(a[5]-b[5],a[6]-b[6])<1e-6*Math.hypot(b[5],b[6]),field);
  }
  // deep magnification: the stable mode keeps the leading-order shape, the direct mode drowns in cancellation
  const deep=X.workerParams(sys,{field:'drift',q:4,R:1e-4,norm:'coefficient'}), v=X.sampleExponential(1,0,deep);
  assert.ok(Math.abs(v[5]-1)<1e-3&&Math.abs(v[6])<1e-3,'u^5 at u=1 → 1, got '+v[5]+','+v[6]);
});

 test('large positive real excursions can return to an attracting orbit',()=>{
  for(const family of ['classical','centered']){
    const P=X.workerParams({family,lambda:C(0.2,0)},{maxIt:300});
    assert.equal(P.escRe,700);
    for(const re of [60,100,600]){
      const returning=X.sampleExponential(re,Math.PI,P);
      assert.equal(returning[3],3,family+' returning from '+re);
      assert.equal(returning[4],1);
      assert.equal(X.sampleExponential(re,0,P)[3],2);
    }
    assert.equal(X.sampleExponential(701,0,P)[3],2);
    assert.equal(X.sampleExponential(60,Math.PI,{...P,escRe:50})[3],2);
    assert.equal(X.sampleExponential(60,Math.PI,{...P,maxIt:1})[3],6);
  }
});

test('Explore reproduces the original fourfold expedition rotation coherence',()=>{
  const P=X.workerParams({family:'centered',lambda:C(0,1)},{maxIt:100,explore:true});
  function original(x,y){
    let re=0,im=0,count=0;
    for(let k=0;k<100;k++){
      if(x>30||Math.abs(y)>1e12)return NaN;
      const a=-Math.exp(x)*Math.sin(y),b=Math.expm1(x)*Math.cos(y)-2*Math.sin(y/2)**2;
      if(!Number.isFinite(a+b))return NaN;
      const r=Math.hypot(x,y)*Math.hypot(a,b);
      if(r>1e-25){re+=(a*x+b*y)/r;im+=(b*x-a*y)/r;count++;}
      x=a;y=b;
    }
    return count?Math.min(1,Math.hypot(re,im)/count):0;
  }
  let interrupted=0,complete=0;
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    const x=(i+.5)*4/64-2,y=2-(j+.5)*4/64,q=X.sampleExponential(x,y,P),ref=original(x,y);
    if(Number.isNaN(ref)){assert.equal(q[3],7);assert.ok(Number.isNaN(q[5]));interrupted++;}
    else{assert.equal(q[3],5);assert.equal(q[5],ref);complete++;}
  }
  assert.ok(interrupted>0&&complete>0);
});

test('exponential coordinate lift identifies vertical translates and excludes zero',()=>{
  for(const z of [C(0,0),C(.4,2),C(-2,-1)]){
    const u=X.cexp(z), [x,y]=X.exponentialLift(u.re,u.im);
    close(C(x,y),z,1e-14);
    for(const family of ['classical','centered']){
      const sys=X.normalize({family,lambda:C(0,1)});
      close(X.evalF(sys,C(x,y)),X.evalF(sys,C(z.re,z.im+2*Math.PI)),1e-14);
    }
  }
  assert.ok(X.exponentialLift(0,0).every(Number.isNaN));
});
