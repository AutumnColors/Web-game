'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),A=require('./infinite-geometry.js');
const source=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),start=source.lastIndexOf('function bottcherPotential('),end=source.indexOf('// Numerical parameter-plane',start);
const {bottcherInverse}=new Function(source.slice(start,end)+';return {bottcherInverse}')();
test('primitive critical cycles and complementary Thue–Morse angles',()=>{
 assert.deepEqual(A.pair(1).numerators,[1,2]);assert.deepEqual(A.pair(2).numerators,[6,9]);assert.deepEqual(A.pair(3).numerators,[105,150]);
 for(let n=1;n<=5;n++){
 const c=A.centers[n],p=2**n,o=A.orbit(c,p),q=A.pair(n);
 assert.ok(Math.abs(o[p])<1e-12);assert.ok(o.slice(1,-1).every(x=>Math.abs(x)>1e-7));
 assert.equal(q.numerators[0]+q.numerators[1],q.den);
 assert.ok(Math.abs((q.angles[0]*2**p)%1-q.angles[0])<1e-6);
 if(n>1)assert.equal(q.words[0],A.pair(n-1).words.join(''));
 }
});
test('internal rays at all five centers satisfy first-return conjugacy',()=>{
 for(let n=1;n<=5;n++)for(const t of [0,.125,.25,.375,.5,.75]){
 const c=A.centers[n],p=2**n,r=A.internal(c,p,t,.995),s=A.internal(c,p,(2*t)%1,.995**2);
 assert.equal(r.complete,true);assert.equal(s.complete,true);
 let z=r.points.at(-1);for(let j=0;j<p;j++)z=A.f(z,c);
 assert.ok(A.abs(A.sub(z,s.points.at(-1)))<1e-9);
 const cycle=A.internalCycle(c,p,t);assert.equal(cycle.rays.length,p);
 }
});
test('finite external observations retain unresolved landings',()=>{
 for(let n=1;n<=5;n++){
 const c=A.centers[n],q=A.pair(n),r=q.angles.map(t=>A.ray(c,t,bottcherInverse,1e-14)),a=A.attachment(c,n,r);
 assert.ok(r.every(x=>x.points.length===121));assert.ok(a.root&&a.root.residual<1e-10);assert.ok(Math.abs(a.root.multiplier)>1);
 if(n<=4)assert.equal(a.matched,true);else assert.equal(a.matched,false);
 }
});
test('normalized returns at accumulation use signed displacement and converge numerically',()=>{
 const r=Array.from({length:8},(_,n)=>A.returnData(A.accumulation,n));
 for(let n=0;n<r.length;n++){assert.equal(r[n].points[120][1],1);assert.ok(r[n].ratio<0);if(n>0)assert.ok(r[n].s*r[n-1].s<0);}
 assert.ok(A.mismatch(r[7],r[6])<1e-6);assert.ok(A.mismatch(r[7],r[6])<A.mismatch(r[1],r[0]));
 assert.ok(Math.abs(r[7].ratio+0.39953528)<1e-6);
});

test('cusp journey preserves every center and verified flip, with live multipliers between them',()=>{
 assert.equal(A.route.length,14);
 assert.equal(A.route[0].c,.25);assert.equal(A.route.at(-1).c,A.accumulation);
 assert.equal(A.route.at(-1).multiplier,null);
 for(let i=0;i<A.route.length-1;i++){
  const a=A.route[i],b=A.route[i+1];
  assert.ok(a.c>b.c);
  const r=A.periodic(a.c,a.p,a.witness);
  assert.ok(r&&r.residual<1e-11);
  assert.ok(Math.abs(r.multiplier-a.multiplier)<1e-9);
  if(a.kind==='center')assert.equal(a.c,A.centers[Math.log2(a.p)]);
  if(a.kind==='flip'){
   assert.equal(a.child,2*a.p);
   assert.ok(Math.abs(r.multiplier*r.multiplier-1)<1e-9);
  }
  if(b.kind!=='limit'){
   for(const t of [.1,.5,.9]){
    const s=A.routeSample(i,t);
    assert.equal(s.p,b.p);
    assert.ok(s.multiplier!==null&&Math.abs(s.multiplier)<1);
    assert.ok(Math.abs(A.iterate(s.c,s.p,s.witness)-s.witness)<1e-10);
    if(s.p>1)assert.ok(Math.abs(A.iterate(s.c,s.p/2,s.witness)-s.witness)>1e-8);
    assert.ok(b.kind==='center'?s.multiplier>0:s.multiplier<0);
   }
  }
 }
});
