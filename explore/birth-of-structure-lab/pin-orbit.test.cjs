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
