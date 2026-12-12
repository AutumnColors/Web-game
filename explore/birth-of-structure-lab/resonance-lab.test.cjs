'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const R=require('./resonance-lab.js');
const near=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e,[a,b,e].join(' '));
function iterate(z,c){return {re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im};}
test('resonance probe reproduces the Golden × i matched-return parameters',()=>{
 for(const [p,q,cr,ci] of [[5,8,-.35428565839611836,-.6052219396842915],[7,11,-.29224516369033965,-.6265736135769495],[2,11,.3721921722539949,.26597231720715736],[17,31,-.6827162376882436,-.2927104067326149]]){
  const s=R.probe(p,q);near(s.c.re,cr);near(s.c.im,ci);
  const y=iterate(s.fixed,s.c);near(y.re,s.fixed.re);near(y.im,s.fixed.im);
  near(s.magnitude**q,R.RETURN_MAG);near((q*s.theta-2*Math.PI*p)*180/Math.PI,R.RETURN_PHASE_DEG);
  let z={re:0,im:0},tail=[];
  for(let t=0;t<100000;t++){z=iterate(z,s.c);if(t>=100000-2*q)tail.push(z);}
  const end=tail.at(-1),dist=k=>Math.hypot(end.re-tail.at(-1-k).re,end.im-tail.at(-1-k).im);
  assert.ok(dist(q)<1e-10);for(let k=1;k<q;k++)assert.ok(dist(k)>1e-9);
 }
});
test('conjugation reverses both rotation and angular detuning',()=>{
 const a=R.probe(6,11),b=R.probe(5,11,true);
 for(const key of ['c','fixed']){near(a[key].re,b[key].re);near(a[key].im,-b[key].im);}
 near(a.returnPhase,-b.returnPhase);
});
test('nonprimitive fractions are retained but explicitly reduced; invalid inputs rejected',()=>{
 const s=R.probe(3,9);assert.deepEqual([s.p,s.q,s.primitiveP,s.primitiveQ],[3,9,1,3]);
 for(const args of [[0,8],[8,8],[9,8],[5,1],[1.5,8],[1,Infinity],[1,R.MAX_Q+1]])assert.equal(R.probe(...args),null);
});
test('deep links use the native viewer, exact coordinates, ridge settings and a Mandelbrot pin',()=>{
 const s=R.probe(7,11);
 for(const plane of ['julia','mandelbrot']){
  const q=new URLSearchParams(R.hash(s,plane).slice(1));assert.equal(q.get('f'),plane);
  assert.equal(q.get(plane==='julia'?'c':'pc'),s.c.re+','+s.c.im);
  assert.deepEqual([+q.get('x'),+q.get('y')],plane==='julia'?[s.fixed.re,s.fixed.im]:[s.c.re,s.c.im]);
  assert.equal(q.get('it'),plane==='julia'?'40000':'1400');assert.equal(q.get('m'),plane==='julia'?'ridges':'escape');
 }
});

test('exact rotation is the parabolic attachment, not the detuned probe',()=>{
 for(const [p,q] of [[1,5],[5,8],[7,11],[17,31]]){
  const a=R.probe(p,q,false,'exact'),b=R.probe(p,q);
  assert.equal(a.mode,'exact');assert.equal(a.magnitude,1);assert.equal(a.returnMagnitude,1);assert.equal(a.returnPhase,0);
  near(a.theta,2*Math.PI*p/q);
  near(Math.hypot(a.fixed.re,a.fixed.im),.5);
  const y=iterate(a.fixed,a.c);near(y.re,a.fixed.re);near(y.im,a.fixed.im);
  assert.ok(Math.hypot(a.c.re-b.c.re,a.c.im-b.c.im)>1e-6);
  const conjugate=R.probe(q-p,q,true,'exact');near(a.c.re,conjugate.c.re);near(a.c.im,-conjugate.c.im);
  const h=new URLSearchParams(R.hash(a,'julia').slice(1));assert.equal(h.get('c'),a.c.re+','+a.c.im);assert.equal(h.get('m'),'ridges');assert.equal(h.get('it'),'40000');
 }
 assert.deepEqual(R.probe(3,9,false,'exact').c,R.probe(1,3,false,'exact').c);
 assert.equal(R.probe(1,5,false,'unknown'),null);
});
