const test=require('node:test'),assert=require('node:assert/strict');
const {forward,trace,at}=require('./corn-leaf-assembly.js');
const p=trace([[.4,.2],[.25,.5],[.3,.8]]),P=[.5,.85],tip=[.48,.7],q=[.2,.5];
const near=(a,b)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<1e-12));
test('matching and two reflections keep distances around P',()=>{near(forward(p.at(-1),p,P,1,tip,1),P);const a=forward(q,p,P,1,tip,1),b=forward(q,p,P,2,tip,1),c=forward(q,p,P,3,tip,1);near(b,[a[0],2*P[1]-a[1]]);near(c,[2*P[0]-a[0],2*P[1]-a[1]]);});
test('collapse aligns only stems, leaves transverse offsets intact',()=>{for(const t of p)assert.equal(forward(t,p,P,4,tip,1)[0],P[0]);const a=forward(q,p,P,4,tip,1);near(a,[P[0]+at(p,q[1])-q[0],P[1]+p.at(-1)[1]-q[1]]);});
test('joining at P fixes seed, retains unequal longitudinal lengths',()=>{near(forward(q,p,P,5,tip,0),q);near(forward(p.at(-1),p,P,5,tip,1),tip);const r=[[.6,.1],[.7,.9]];assert.notEqual(forward(p[0],p,P,5,tip,1)[1],forward(r[0],r,P,5,tip,2)[1]);});
test('seam dilation fixes axis and neutral setting reproduces join',()=>{near(forward(q,p,P,6,tip,1,0),forward(q,p,P,5,tip,1));for(const t of p)assert.equal(forward(t,p,P,6,tip,1,1)[0],tip[0]);});
