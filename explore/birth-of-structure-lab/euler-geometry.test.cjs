'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('./euler-geometry-math.js'),U=require('../../shared/universality/return-field.js'),D=require('./euler-geometry-calibration.json');
test('native complex sensitivity extends the existing sampler without changing magnitude',()=>{
 const x=U.complex,c=x.C(-.2),u=x.C(.2,.3),s=x.C(1);
 const a=U.sampleNative(c,2,1,s,u,10),b=U.sampleNative(c,2,1,s,u,10,true);
 assert.equal(a.v,b.v);assert.equal(a.flag,b.flag);assert.ok(Math.abs(b.phase-Math.atan2(.3,.2))<1e-12);
});
test('three coordinate charts identify the same selected point',()=>{
 const c={x:.57,y:.2},R=.2;
 for(const view of ['overview','cart','log']){const p=M.point(view,.64,.43,c,R),q=M.project(view,p,c,R);assert.ok(Math.abs(q.a-.64)<1e-12);assert.ok(Math.abs(q.b-.43)<1e-12);}
 const p=M.point('cart',.75,.5,c,R),q=M.project('log',p,c,R),r=M.point('log',q.a,q.b,c,R);assert.ok(Math.hypot(p.x-r.x,p.y-r.y)<1e-12);
});
test('calibrated saddle residual winding and radial order for all four native systems',()=>{
 for(const f of D.families){const r=f.rows[7],t=r.tips.find(t=>t.kind==='saddle'),v=M.measure(f,r,t,.008);assert.ok(Math.abs(v.winding-2)<1e-5,f.id);assert.ok(Math.abs(v.order-2)<.01,f.id);const a=M.grid(f,r,t,.2,'cart','relative',12);assert.ok(a.some(Number.isFinite));}
});
test('free point has linear residual, not a forced saddle',()=>{
 const f=D.families[0],r=f.rows[7],m=M.measure(f,r,{x:-.2,y:.6},.008);assert.ok(Math.abs(m.winding-1)<1e-5);assert.ok(Math.abs(m.order-1)<.01);
});
test('time slider is native iteration, including identity and full return',()=>{
 const f=D.families[0],r=f.rows[7],p={x:-.2,y:.6},a=M.sample(f,r,p.x,p.y,0),b=M.sample(f,r,p.x,p.y,1);
 assert.ok(Math.abs(a.log-p.x)<1e-12);assert.ok(Math.abs(a.phase-p.y)<1e-12);
 const x=U.complex,z=x.add(x.mul(a.z,a.z),x.C(r.c));assert.ok(x.abs(x.sub(z,b.z))<1e-12);
 assert.deepEqual(M.sample(f,r,p.x,p.y),M.sample(f,r,p.x,p.y,256));
 const trace=M.trace(f,r,p,12);assert.equal(trace.length,13);assert.deepEqual(trace[12].z,M.sample(f,r,p.x,p.y,12).z);
});
