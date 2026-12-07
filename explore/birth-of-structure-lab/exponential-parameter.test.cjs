'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const X=require('./exponential-math.js'), {C,abs}=X;
const run=(l,opt={})=>X.sampleExponentialParameter(l.re,l.im,X.parameterParams(opt));
const grid=(cx,cy,w,n)=>{const g=[];for(let i=0;i<n;i++)for(let j=0;j<n;j++)g.push(C(cx+w*((i+.5)/n-.5),cy+w*((j+.5)/n-.5)));return g;};

test('the analytical period-1 boundary: real points −e and 1/e, multiplier of modulus 1',()=>{
  const a=X.period1Boundary(0), b=X.period1Boundary(Math.PI);
  assert.ok(Math.abs(a.re-1/Math.E)<1e-15&&Math.abs(a.im)<1e-15); assert.ok(Math.abs(b.re+Math.E)<1e-14&&Math.abs(b.im)<1e-14);
  for(let t=0;t<6.28;t+=0.37){ const l=X.period1Boundary(t), m=X.inPeriod1(l); assert.ok(Math.abs(m.modulus-1)<1e-9,'θ='+t); }
  // additive boundary c(θ) = iθ − e^{iθ} maps onto it under λ = e^c
  for(let t=0.1;t<6.28;t+=0.5){ const c=X.period1Boundary(t,1), l=X.period1Boundary(t,0), e=X.cexp(c); assert.ok(abs(X.sub(e,l))<1e-12); }
});

test('period 1 agrees with the exact component (Lambert W) on a grid',()=>{
  let inside=0,checked=0;
  for(const l of grid(-1,0,7,41)){ if(abs(l)<1e-9) continue;
    const q=run(l,{maxIt:3000}), m=X.inPeriod1(l);
    if(q[3]===3&&q[4]===1) assert.ok(m.inside,'period 1 outside the analytical region at '+l.re+','+l.im);
    if(m.inside&&m.modulus<0.95){ assert.deepEqual([q[3],q[4]],[3,1],'interior point not period 1 at '+l.re+','+l.im+' |μ|='+m.modulus); inside++; }
    if(m.inside) assert.ok(!(q[3]===3&&q[4]!==1),'higher period inside the period-1 component at '+l.re+','+l.im);
    checked++;
  }
  assert.ok(inside>100&&checked>1500);
});

test('no false higher periods near rational rotations inside the period-1 component',()=>{
  // λ = μ e^{−μ} with μ = r e^{2πi p/q}: inside, the orbit spirals with an almost-q-periodic transient
  for(const q of [2,3,4,5,6,7,8,11,13]) for(const r of [0.9,0.97,0.99,0.995]){
    const mu=C(r*Math.cos(2*Math.PI/q),r*Math.sin(2*Math.PI/q)), l=X.mul(mu,X.cexp(C(-mu.re,-mu.im)));
    const v=run(l,{maxIt:400}); assert.ok(v[3]!==3||v[4]===1,'q='+q+' r='+r+' classified period '+v[4]);
    if(v[3]===3) assert.ok(Math.abs(Math.hypot(v[5],v[6])-r)<1e-6,'multiplier of the fixed point recovered');
  }
});

test('primitive periods: period doubling below −e, and every reported cycle verified independently',()=>{
  const two=run(C(-3,0),{maxIt:3000}); assert.deepEqual([two[3],two[4]],[3,2]);
  const counts={};
  for(const l of grid(-1,0,12,61)){ const q=run(l,{maxIt:1500}); if(q[3]!==3) continue; counts[q[4]]=(counts[q[4]]||0)+1;
    // independent check: Newton for a cycle of exactly this period near the orbit, multiplier = product of cycle points
    const sys=X.normalize({family:'classical',lambda:l}); let z=C(0,0); for(let k=0;k<3000;k++) z=X.evalF(sys,z);
    const cyc=X.cycleOf(sys,X.refineCycle(sys,z,q[4]),q[4]), mu=X.multiplier(sys,cyc);
    let prod=C(1,0); for(const p of cyc) prod=X.mul(prod,p);
    assert.ok(abs(X.sub(mu,prod))<1e-8*Math.max(1,abs(mu)),'μ = Π cycle points'); assert.ok(abs(mu)<1);
    assert.ok(abs(X.sub(mu,C(q[5],q[6])))<1e-6,'same multiplier');
    for(let d=1;d<q[4];d++) if(q[4]%d===0) assert.ok(abs(X.sub(X.iterate(sys,cyc[0],d),cyc[0]))>1e-6,'primitive');
  }
  assert.ok(counts[1]>0&&counts[2]>0&&Object.keys(counts).some(p=>+p>=3),'periods found: '+JSON.stringify(counts));
});

test('classifications are stable when iterations increase',()=>{
  let changed=[],gained=0;
  for(const l of grid(-1.5,0.5,6,37)){ const a=run(l,{maxIt:300}), b=run(l,{maxIt:4800});
    if(a[3]===3){ if(b[3]!==3||b[4]!==a[4]) changed.push([l,a[4],b[3],b[4]]); } else if(b[3]===3) gained++; }
  assert.deepEqual(changed,[],'an accepted period never changes'); assert.ok(gained>=0);
});

test('additive and multiplicative representations agree (λ = e^c)',()=>{
  let n=0;
  for(const c of grid(0,0,8,33)){ const m=run(X.cexp(c),{maxIt:2000}), a=X.sampleExponentialParameter(c.re,c.im,X.parameterParams({coord:'additive',maxIt:2000}));
    if(m[3]===3&&a[3]===3){ assert.equal(a[4],m[4]); assert.ok(Math.hypot(a[5]-m[5],a[6]-m[6])<1e-6); n++; }
    else if(m[3]===3||a[3]===3){ const which=m[3]===3?m:a; assert.ok(Math.hypot(which[5],which[6])>0.95,'disagreement only near a boundary at '+c.re+','+c.im); }
  }
  assert.ok(n>150);
  // the plane is 2πi-periodic in c
  const p=X.sampleExponentialParameter(-0.4,0.3,X.parameterParams({coord:1})), q=X.sampleExponentialParameter(-0.4,0.3+2*Math.PI,X.parameterParams({coord:1}));
  assert.deepEqual([p[3],p[4]],[q[3],q[4]]);
});

test('overflow and precision loss are states, not proven escape',()=>{
  assert.equal(run(C(1,0))[3],2); assert.equal(run(C(0.5,0))[3],2);
  const s=run(C(-2.7,0),{maxIt:400}); assert.ok([3,5].includes(s[3]),'λ = −2.7 is inside but converges slowly (|μ| ≈ 0.994)');
});
