'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
test('combined native contours preserve both components and C/D invariance',()=>{
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const opts={c:-1.4011551893727354,n:0,k:0,camera:{cx:0,cy:0,w:2.5},W:140,H:160,component:'combined',layer:'signed'};
 const sample=(n,k)=>{ctx.onmessage({data:{...opts,n,k}});return Array.from(result.values);};
 const base=sample(0,0);for(const code of [1,2,3])assert.ok(base.includes(code));
 assert.deepEqual(sample(2,2),sample(2,3));assert.deepEqual(sample(2,3),sample(3,0));
});
