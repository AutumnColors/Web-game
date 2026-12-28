'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('./chaotic-bands.js'),F=require('./return-field.js'),P=require('../../explore/birth-of-structure-lab/cascade-path.js');
const Z=F.complex,C=Z.C,near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t,x+' ≠ '+y);
test('real intervals are actual cyclic images with separated interiors, not sampled dots',()=>{
 for(const [c,N] of [[-2,1],[-1.5,2],[-1.43,4],[-1.407,8],[-1.402,16],[-1.78,12]]){
  const r=B.real(c);assert.equal(r.status,'intervals');assert.equal(r.period,N);
  assert.ok(r.lyapunov>0&&r.occupancy>=.75);
  for(let i=0;i<N;i++){
   const a=r.bands[i],b=r.bands[(i+1)%N];const [lo,hi]=B.image([a.lo,a.hi],c);near(lo,b.lo,1e-12);near(hi,b.hi,1e-12);
   for(let j=i+1;j<N;j++){const q=r.bands[j];assert.ok(a.hi<q.lo||q.hi<a.lo);}
  }
 }
 for(const c of [-1,-1.3,-1.754877666246693,-1.401155189092,-2.1,.3])assert.equal(B.real(c).status,'unresolved',String(c));
 assert.equal(B.inspect(C(-.122561166876654,.744861766619744)).status,'unresolved');
});
function path(c,p){const r=B.discover({degree:2,center:c,period:p});assert.equal(r.status,'verified',r.reason);return r;}
test('main and basilica chaotic-side landmarks solve primitive repelling landings and share the limit',()=>{
 const r=path(C(0),1),s=path(C(-1),2);
 near(r.points[0].c.re,-2);near(s.points[0].c.re,r.mergers[0].c.re);
 const expected=[-1.5436890126920764,-1.4303576324513076,-1.407405118164702,-1.402492176358564];
 expected.forEach((c,i)=>near(r.mergers[i].c.re,c,1e-11));
 near(r.accumulation.limit.re,s.accumulation.limit.re,1e-7);
 for(const x of [r,s]){
  for(const q of x.mergers){assert.ok(B.verify(q.c,q.N,2*q.N+1));assert.ok(q.landing.logMultiplier>0);}
  for(const q of x.points.filter(q=>q.kind==='band'))assert.equal(B.inspect(q.c).period,q.N);
  near(x.mergers.at(-1).delta.re,4.6692,.01);
  const p=P.fromChaotic(x);assert.equal(p.points.at(-1).kind,'limit');assert.equal(p.stop,p.limit);assert.equal(p.rows[0].N,x.basePeriod);
 }
});
test('non-main real period-three and complex rabbit copies use their own tips, landing periods and delta',()=>{
 const real=path(C(-1.754877666246693),3);
 assert.equal(real.realAxis,true);assert.deepEqual(real.mergers.slice(0,4).map(x=>x.N),[3,6,12,24]);
 for(const q of real.points.filter(q=>q.kind==='band'))assert.equal(B.inspect(q.c).period,q.N);
 const a=path(C(-.122561166876654,.744861766619744),3),b=path(C(-.122561166876654,-.744861766619744),3);
 assert.equal(a.realAxis,false);near(a.accumulation.limit.im,.894944826,1e-7);
 for(let i=0;i<a.mergers.length;i++){
  const x=a.mergers[i],y=b.mergers[i];near(x.c.re,y.c.re,1e-8);near(x.c.im,-y.c.im,1e-8);
  assert.ok(B.verify(x.c,x.N,2*x.N+1));
 }
 const sample=a.points.find(q=>q.kind==='band'),e=B.inspect(sample.c);
 assert.equal(e.status,'postcritical');assert.equal(e.period,3);assert.ok(e.bands.every(q=>q.points.length>0));
 near(a.mergers.at(-1).delta.re,4.6692,.01);
 assert.equal(B.discover({degree:3,center:C(0),period:1}).status,'unresolved');
 assert.equal(B.verify(C(-1),2,5),null,'attracting center is not a repelling merger');
});
