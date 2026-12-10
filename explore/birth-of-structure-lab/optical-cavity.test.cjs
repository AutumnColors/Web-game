'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),K=require('./optical-cavity.js');
test('Ikeda Jacobian matches finite differences and area contraction',()=>{
 const x=.7,y=-.4,A=1,t=.4,r=.9,k=1,h=1e-6;
 const J=K.jacobian(x,y,t,r,k);
 const xp=K.step(x+h,y,A,t,r,k),xm=K.step(x-h,y,A,t,r,k),yp=K.step(x,y+h,A,t,r,k),ym=K.step(x,y-h,A,t,r,k);
 const fd=[(xp[0]-xm[0])/(2*h),(yp[0]-ym[0])/(2*h),(xp[1]-xm[1])/(2*h),(yp[1]-ym[1])/(2*h)];
 J.forEach((v,i)=>assert.ok(Math.abs(v-fd[i])<1e-7));assert.ok(Math.abs(J[0]*J[3]-J[1]*J[2]-r*r)<1e-12);
});
test('linear cavity has equal singular rates and bounded orbit',()=>{
 const r=.9,s=K.sample(1,2,1,.4,r,0,100);assert.ok(Math.abs(s.expansion-Math.log(r))<1e-12);assert.ok(Math.abs(s.anisotropy)<1e-12);assert.ok(Math.hypot(s.x,s.y)<10);
});
