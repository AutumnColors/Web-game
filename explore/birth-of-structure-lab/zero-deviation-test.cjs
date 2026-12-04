'use strict';
const assert=require('node:assert/strict');
const A=require('./zero-deviation-math.js');
for(const c of [-1,0,-2,-.75])for(const z of [[0,0],[1e-12,-1e-12],[.6,.4]]){
 const p=A.preimages(c,z,4);assert.equal(p.length,16);
 for(let q of p){for(let j=0;j<4;j++)q=A.step(q,c);assert.ok(A.abs(A.add(q,A.scale(z,-1)))<1e-11);}
 assert.equal(A.abs(A.deviation(c,[0,0],[0,0],2)),0);
}
assert.ok(A.abs(A.deviation(-1,[0,0],[1e-6,0],2))<3e-12);
assert.ok(A.abs(A.deviation(-1,A.repeller(-1),[1e-6,0],2))>1e-5);
assert.ok(A.preimages(0,[0,0],8).every(z=>A.abs(z)===0));
const circle=A.preimages(0,[1e-6,0],12);
assert.ok(circle.every(z=>Math.abs(A.abs(z)-Math.pow(1e-6,1/4096))<1e-12));
console.log('Zero/deviation numerical regression passed');
