'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),A=require('./basilica-rays.js');
const s=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),start=s.lastIndexOf('function bottcherPotential('),end=s.indexOf('// Numerical parameter-plane',start);
const {bottcherInverse,bottcherPotential}=new Function(s.slice(start,end)+';return {bottcherInverse,bottcherPotential}')();
test('all external attachment pairs through generation four',()=>{
 for(let d=0;d<=4;d++){
 const rays=A.angles(d).map(t=>A.external(t,bottcherInverse));
 assert.ok(rays.every(r=>r.points.length===101));
 assert.equal(A.match(rays,d).length,2**d);
 for(const r of rays)for(let i=0;i<r.points.length;i+=20){
 assert.ok(Math.abs(bottcherPotential(...r.points[i],-1,0,2)-r.potentials[i])<Math.max(2e-12,2e-5*r.potentials[i]));
 }
 }
});
test('internal inverse first-return relation and shared real landing',()=>{
 for(let k=0;k<96;k++){const t=k/96,r=.99999,a=A.internal(t,150,r),b=A.internal((2*t)%1,150,r*r);
 assert.ok(A.dist(A.f(A.f(a.points.at(-1))),b.points.at(-1))<1e-11);
 const other=A.other(a);assert.ok(A.dist(A.f(other.points.at(-1)),a.points.at(-1))<1e-11);}
 const a=A.internal(0),b=A.other(a);
 assert.ok(A.dist(a.points.at(-1),[A.alpha,0])<.001);assert.ok(A.dist(b.points.at(-1),[A.alpha,0])<.001);
 const p=A.pullback(b.points),q=A.pullback(b.points,-1);
 assert.ok(A.dist(p.at(-1),q.at(-1))>1);
});
