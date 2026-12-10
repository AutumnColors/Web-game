'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('combined native contours preserve both components and C/D invariance',()=>{
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const opts={system:{c:[-1.4011551893727354,0],d:2,m:2,p:1},n:0,k:0,camera:{cx:0,cy:0,w:2.5},W:140,H:160,component:'combined',layer:'signed'};
 const sample=(n,k)=>{ctx.onmessage({data:{...opts,n,k}});return Array.from(result.values);};
 const base=sample(0,0);
 opts.angle=90;const rotated=sample(0,0);assert.deepEqual(rotated,base.map(v=>v===1?2:v===2?1:v));delete opts.angle;
 opts.coordinates='canonical';sample(0,0);assert.ok(result.coverage>.99);assert.ok(result.deformation<1e-8);sample(2,0);assert.ok(result.coverage>.3);assert.ok(result.deformation>0);delete opts.coordinates;for(const code of [1,2,3])assert.ok(base.includes(code));
 assert.deepEqual(sample(2,2),sample(2,3));assert.deepEqual(sample(2,3),sample(3,0));
 opts.system={c:[-.12,.74],d:2,m:3,p:3};assert.deepEqual(sample(0,3),sample(1,0));
 opts.system={c:[-1.25,0],d:4,m:2,p:2};assert.deepEqual(sample(0,3),sample(1,0));
});
test('intrinsic landmarks use measured root scale and preserve C/D geometry',()=>{
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const opts={system:{c:[-1.4011551893727354,0],d:2,m:2,p:1},n:0,k:0,camera:{cx:0,cy:0,w:4},W:40,H:40,component:'combined',layer:'signed',intrinsic:true};
 function sample(extra){ctx.onmessage({data:{...opts,...extra}});assert.ok(result.landmarks,result.error);return result;}
 const a=sample({});assert.ok(Math.abs(a.landmarks.radius-1/Math.sqrt(1.4011551893727354))<1e-10);assert.equal(a.landmarks.roots.length,2);assert.equal(a.landmarks.critical.length,1);
 const b=sample({n:3,k:2}),c=sample({n:3,k:3});assert.deepEqual(b.landmarks,c.landmarks);assert.ok(b.landmarks.roots.length>=2);
 const q=sample({system:{c:[-.0236411685377,.7836606508052],d:2,m:3,p:1},n:2});assert.ok(q.landmarks.radius>0);assert.equal(q.landmarks.roots.length,2);
 const frame=sample({n:4,k:2,camera:{cx:0,cy:0,w:4,fit:true}}),regression=frame.landmarks;assert.ok(Number.isNaN(frame.values[0]));assert.ok(frame.values.includes(1)&&frame.values.includes(2));const rotated=sample({n:4,k:2,angle:45,camera:{cx:0,cy:0,w:4,fit:true}});assert.deepEqual(rotated.landmarks,regression);assert.notDeepEqual(rotated.values,frame.values);
 assert.ok(regression.radius>.7&&regression.radius<1);assert.equal(regression.roots.length,2);
 assert.ok(regression.boundary>regression.radius);assert.ok(regression.boundary<regression.secondRadius);
 assert.ok(regression.width<10);
 assert.equal(regression.checked,true);assert.ok(Math.abs(regression.boundary-Math.sqrt(regression.radius*regression.secondRadius))<1e-10);
 const d=sample({n:4,k:3,camera:{cx:0,cy:0,w:4,fit:true}}).landmarks;assert.deepEqual(regression,d);
 const next=sample({n:5,k:0,camera:{cx:0,cy:0,w:4,fit:true}}).landmarks;assert.deepEqual(d,next);
 for(const [n,k] of [[3,0],[4,3]]){
  const f=sample({system:{...opts.system,p:2},n,k,camera:{cx:0,cy:0,w:4,fit:true}});
  assert.ok(f.values.includes(1)&&f.values.includes(2));assert.ok(f.values.includes(0)&&Number.isNaN(f.values[0]));assert.equal(f.landmarks.roots.length,2);
 }
 const a4=sample({n:4,k:0}).landmarks,b4=sample({n:4,k:1}).landmarks;
 assert.ok(Math.abs(b4.radius/a4.radius-1/Math.hypot(result.a.re,result.a.im))<1e-5);
 ctx.onmessage({data:{...opts,system:{c:[-.12,.74],d:2,m:3,p:1},n:2}});assert.match(result.error,/Core zero not resolved/);
});
