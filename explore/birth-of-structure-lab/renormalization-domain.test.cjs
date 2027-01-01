'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('./renormalization-domain.js');
const c={re:-1.8705286321646448,im:0};
test('first return is measured, not preselected, including the other Fibonacci return',()=>{
 const d=D.disk(.05);
 assert.equal(D.firstReturn(c,d,0,0),13);
 let z=0;for(let i=0;i<13;i++)z=z*z+c.re;
 assert.equal(D.firstReturn(c,d,z,0),8);
 assert.equal(D.firstReturn(c,d,.1,0),0);
});
test('recursive critical component discovers Fibonacci times without a clock',()=>{
 let d=D.disk(.05);
 for(const time of [13,21,34,55,89,144]){
  const parent=d;d=D.next(c,d);assert.equal(d.period,time);assert.ok(d.radius<parent.radius);assert.ok(D.inside(d,0,0));
  assert.ok(d.count>0);const m=(d.size-1)/2;
  for(let j=0;j<d.size;j+=8)for(let i=0;i<d.size;i+=8)if(d.mask[j*d.size+i]){
   const x=(i-m)*d.radius/m,y=(m-j)*d.radius/m;
   assert.equal(D.firstReturn(c,parent,x,y,time),time);
  }
 }
});
test('disconnected same-clock pixels are excluded',()=>{
 const a=new Uint8Array(25);a[12]=a[13]=a[0]=1;
 const d=D.component(a,5);assert.equal(d.count,2);assert.equal(d.mask[0],0);
});
test('non-return and invalid domains refuse a step',()=>{
 assert.throws(()=>D.next({re:3,im:0},D.disk(.1)),/No critical first return/);
 assert.throws(()=>D.disk(0),/radius/);
 assert.throws(()=>D.next(c,D.disk(.05),{size:32}),/odd grid/);
});
