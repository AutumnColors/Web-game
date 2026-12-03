const test=require('node:test'),assert=require('node:assert/strict'),C=require('./corn-compass.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
test('rotation/reflection reversal gives 2 sin theta',()=>{let a=C.probe([1,0],1,Math.PI/6,true),b=C.probe([1,0],1,Math.PI/6,true,true);close(C.norm(C.sub(a,b)),1)});
test('identity and real quadratic conjugation commute',()=>{const a=C.calculate(-1.401155,1,0,false),b=C.calculate(-1.401155,1,.6,true);assert.ok(a.every(x=>x.valid));assert.ok(a.every(x=>x.metrics.every(m=>m.rms===0)));assert.ok(b.every(x=>x.metrics[2].rms===0));assert.ok(b.some(x=>x.metrics[3].rms>0))});
test('complex multiplier recovers phase and magnitude',()=>{const v=C.fit(Array.from({length:8},()=>[1,0]),Array.from({length:8},()=>[0,.5]));close(v.rho,.5);close(v.theta,90);close(v.error,0);assert.equal(C.fit([[0,0]],[[1,0]]),null)});
test('exact superattracting return is unavailable, never zero-filled',()=>{assert.equal(C.normalized(-1,4),null);assert.ok(C.calculate(-1,1,.6,true).every(x=>!x.valid))});
