'use strict';
/* Pin orbit (pin-orbit.js): which orbit each plane draws, and that it is the plane's own dynamics. */
const test=require('node:test'), assert=require('node:assert/strict');
const PO=require('./pin-orbit.js'), FK=require('./family-kernels.js'), X=require('./exponential-math.js');
const deps={FamilyKernels:FK,ExponentialMath:X};
const close=(a,b,eps=1e-12)=>assert.ok(Math.abs(a-b)<=eps*(1+Math.abs(b)),a+' vs '+b);

test('Julia: the orbit of z₀ under z^p + c, ending at the first point beyond the escape radius',()=>{
  const t=PO.trace({fractal:'julia',juliaPower:2,seed:{re:-1,im:0},R2:4},0.5,0,50,deps);
  assert.equal(t.role,'point'); assert.deepEqual(t.points.slice(0,8),[0.5,0,-0.75,0,-0.4375,0,-0.80859375,0]);
  assert.equal(t.points.length,102,'basilica: bounded, all 50 steps');
  const e=PO.trace({fractal:'julia',juliaPower:2,seed:{re:0.5,im:0},R2:4},1,1,50,deps);
  assert.equal(e.stop,'escape'); const n=e.points.length/2; assert.ok(Math.hypot(e.points[2*n-2],e.points[2*n-1])>2);
  assert.ok(Math.hypot(e.points[2*n-4],e.points[2*n-3])<=Math.max(2,Math.hypot(0.5,0)+2),'stops right after leaving');
  const cube=PO.trace({fractal:'julia',juliaPower:3,seed:{re:0.1,im:0.2},R2:4},0.3,-0.2,3,deps);
  const [x,y]=[0.3,-0.2], z3=[x*x*x-3*x*y*y+0.1,3*x*x*y-y*y*y+0.2]; close(cube.points[2],z3[0]); close(cube.points[3],z3[1]);
  const half=PO.trace({fractal:'julia',juliaPower:0.5,seed:{re:0,im:0},R2:4},4,0,2,deps); close(half.points[2],2);
});

test('Mandelbrot and Multibrot: the critical orbit of 0 for the pinned c',()=>{
  const t=PO.trace({fractal:'mandelbrot',R2:4},-1,0,4,deps);
  assert.equal(t.role,'critical'); assert.deepEqual(t.points,[0,0,-1,0,0,0,-1,0,0,0]);
  const m=PO.trace({fractal:'multibrot',power:3,R2:4},0.2,0.1,2,deps); close(m.points[2],0.2); close(m.points[4],0.2**3-3*0.2*0.01+0.2);
});

test('exponential planes: λeᶻ from z₀, and the singular value in the parameter plane',()=>{
  const sys={family:'classical',lambda:{re:0.3,im:0},n:8,a:{re:1,im:0}};
  const t=PO.trace({fractal:'exponential',expSystem:sys},0.1,0.2,3,deps); assert.equal(t.role,'point');
  close(t.points[2],0.3*Math.exp(0.1)*Math.cos(0.2)); close(t.points[3],0.3*Math.exp(0.1)*Math.sin(0.2));
  const p=PO.trace({fractal:'expparam',expParamCoord:'multiplicative'},0.3,0,2,deps); assert.deepEqual(p.points.slice(0,4),[0,0,0.3,0]); close(p.points[4],0.3*Math.exp(0.3));
  const a=PO.trace({fractal:'expparam',expParamCoord:'additive'},-1,0,1,deps); assert.deepEqual(a.points.slice(0,2),[-1,0]); close(a.points[2],Math.exp(-1)-1);
  assert.equal(PO.trace({fractal:'exponential',expCoord:true,expSystem:sys},0,0,3,deps).supported,false);
});

test('kernel families: dynamical planes follow z₀, parameter planes their distinguished orbit; elliptic parameter plane declines',()=>{
  const fk=FK.defaults(); fk.sine={lambda:{re:1.5,im:0.2}};
  const d=PO.trace({fractal:'sine',fk},0.4,0.1,5,deps), ref=FK.orbit({fractal:'sine',fk},0.4,0.1,5); assert.deepEqual(d.points,ref);
  const p=PO.trace({fractal:'sineparam',fk},0.7,0.1,3,deps); assert.equal(p.role,'critical');
  assert.deepEqual(p.points.slice(0,2),[0.7,0.1],'starts at the critical value λ');
  close(p.points[2],0.7*Math.sin(0.7)*Math.cosh(0.1)-0.1*Math.cos(0.7)*Math.sinh(0.1));
  const m=PO.trace({fractal:'mcmparam',fk},0.1,0,2,deps), c=Math.pow(3*0.1/3,1/6); close(m.points[0],c);
  assert.equal(PO.trace({fractal:'ellparam',fk},0.1,0,3,deps).supported,false);
  const u=PO.trace({fractal:'feigenbaumfp',fk:{...fk,feigenbaumfp:{mode:'native'}}},0,0,3,deps); assert.deepEqual(u.points.slice(0,4),[0,0,1,0]); close(u.points[4],-FK.UFP_MODELS[0].lambda);
});

test('planes without an orbit say why',()=>{
  for(const st of [{fractal:'koch'},{fractal:'julia',juliaPower:2,seed:{re:0,im:0},returnMap:{}},{fractal:'julia',juliaPower:2,seed:{re:0,im:0},polar:true},{fractal:'mandelbrot',bottcher:true}]){
    const t=PO.trace(st,0.1,0.1,5,deps); assert.equal(t.supported,false); assert.ok(t.reason.length>5); assert.deepEqual(t.points,[]); }
});

test('Even lens preserves real orbits and winds twice at degree four',()=>{
  const state={fractal:'julia',even:true,juliaPower:3.189,seed:{re:-1,im:0},R2:4};
  const step=(x,y)=>PO.trace(state,x,y,1,deps).points.slice(2);
  assert.deepEqual(step(-.8,0),step(.8,0));
  close(step(-.8,0)[0],.8**3.189-1);
  state.juliaPower=4;
  assert.deepEqual(step(0,1),[-2,0]);
});

test('Independent angular exponent changes direction while keeping the radial power',()=>{
  const state={fractal:'julia',angle:2.415,juliaPower:2,seed:{re:0,im:0},R2:4};
  const [, ,x,y]=PO.trace(state,0,.5,1,deps).points;
  close(x,.25*Math.cos(2.415*Math.PI/2));
  close(y,.25*Math.sin(2.415*Math.PI/2));
});

/* Exercise the actual viewer's shared cycle/probe code, independent of canvas setup. */
const fs=require('node:fs'),vm=require('node:vm');
const probeSource=fs.readFileSync(require.resolve('./overlays.js'),'utf8');
const probe=vm.runInNewContext(probeSource.slice(probeSource.indexOf('const PIN_LIMIT='),probeSource.indexOf('function setMandelbrotPin('))+
  '\n({classifyPolynomialProbe,juliaAttractingCycle,probeCycleCache})',{
  FeigenbaumDirections:{center:-1.4011551890920506},
  certifiedEscapeR2:(r,k,d,x,y)=>Math.max(r,(k===1?Math.max(2,Math.hypot(x,y)):2)**2)
});
test('Julia probes share the world cycle at every integer degree and retain phases',()=>{
  for(const pw of [2,3,4,5,6]){
    const e={kind:1,pw,kr:pw%2?0:-1,ki:0,R2:4};
    const cycle=probe.juliaAttractingCycle(pw,e.kr,e.ki);
    assert.equal(cycle.period,pw%2?1:2);
    const result=probe.classifyPolynomialProbe(.001,0,e,100);
    assert.equal(result.kind,'inside');assert.equal(result.cycle,cycle);
    assert.ok(result.n>=2*cycle.period&&result.n<=100);
    assert.equal(probe.classifyPolynomialProbe(3,0,e,100).kind,'escape');
    assert.equal(probe.classifyPolynomialProbe(.001,0,e,1).kind,'open');
  }
  const first=probe.juliaAttractingCycle(4,-1,0);
  probe.juliaAttractingCycle(4,0,0);
  assert.equal(probe.juliaAttractingCycle(4,-1,0),first,'reuse on returning to the parameter');
  assert.notEqual(first,probe.juliaAttractingCycle(2,-1,0),'degree is part of the key');
  const a=probe.classifyPolynomialProbe(-1,0,{kind:1,pw:4,kr:-1,ki:0,R2:4},26);
  const b=probe.classifyPolynomialProbe(0,0,{kind:1,pw:4,kr:-1,ki:0,R2:4},26);
  assert.notEqual(a.phase,b.phase);
});
test('quartic screenshot parameter resolves period two, but no-cycle or nonconvergent probes remain undecided',()=>{
  const e={kind:1,pw:4,kr:-1.001818382281,ki:.001623,R2:4};
  const cycle=probe.juliaAttractingCycle(e.pw,e.kr,e.ki);
  assert.equal(cycle.period,2);close(cycle.lam,6.3583079e-6,1e-11);
  const r=probe.classifyPolynomialProbe(0,0,e,26);
  assert.equal(r.kind,'inside');assert.equal(r.cycle,cycle);assert.ok(r.n<=26);
  const open=probe.classifyPolynomialProbe(2,0,{kind:1,pw:2,kr:-2,ki:0,R2:4},26);
  assert.equal(open.kind,'open');assert.equal(open.n,26);
  const limit=probe.classifyPolynomialProbe(0,0,{kind:1,pw:2,kr:-1.4011551890920506,ki:0,R2:4},26);
  assert.equal(limit.kind,'open');assert.equal(limit.n,26);
});

test('slow quadratic period-16 probe retains multiplier and phase; high-period marker still resolves',()=>{
  const e={kind:1,pw:2,kr:-1.309395208302,ki:.06175421505,R2:4};
  const a=probe.classifyPolynomialProbe(-.0675321,-.02055,e),b=probe.classifyPolynomialProbe(-.0669965,-.0212578,e);
  assert.equal(a.period,16);assert.equal(b.period,16);close(a.lam,.8988172263,1e-7);
  assert.notEqual(a.phase,b.phase);assert.equal(a.cycle,b.cycle);
  assert.equal(probe.juliaAttractingCycle(2,-1.40523074783125,0).period,152);
});
