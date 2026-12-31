'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const F=require('./format.js'),catalog=require('./catalog.json');
test('all experiments are data-only, addressable, and use existing viewer routes',()=>{
 assert.equal(F.validateCatalog(catalog),catalog);
 const root=path.resolve(__dirname,'../../..');
 for(const e of catalog.experiments)for(const s of e.steps)for(const v of s.views||[]){
  const pathname=new URL(F.viewerURL(v),'https://example.invalid').pathname;
  assert.ok(fs.existsSync(path.join(root,pathname,pathname.endsWith('/')?'index.html':'')),pathname);
 }
});
test('unsupported capabilities are explicit, never replaced by arbitrary code',()=>{
 const missing={version:1,experiments:[{id:'missing',title:'Missing',question:'What?',steps:[{title:'Step',instruction:'Inspect',missing:'No renderer for the requested observable.'}]}]};
 assert.equal(F.validateCatalog(missing),missing);
 const malformed=structuredClone(missing);delete malformed.experiments[0].steps[0].missing;
 assert.throws(()=>F.validateCatalog(malformed),/missing capability/);
 const code=structuredClone(catalog);code.experiments[0].steps[0].script='alert(1)';
 assert.throws(()=>F.validateCatalog(code),/unknown field/);
 assert.throws(()=>F.viewerURL({engine:'native',url:'https://example.com/explore/a/'}),/local|existing/);
 assert.throws(()=>F.viewerURL({engine:'native',url:'/explore/a/../../index.html'}),/existing/);
 assert.throws(()=>F.viewerURL({engine:'native',url:'/explore/birth-of-structure-lab/'}),/use lab\/group/);
});
test('slider updates only its target coordinate and supports exact zero',()=>{
 const c=catalog.experiments[0].steps[0].control,t=c.targets[0];
 assert.equal(F.controlValue(c,-3),.001);
 assert.equal(F.controlValue(c,-3,true),0);
 const p=new URLSearchParams(F.parameterHash('#f=mcmullen&kp=.1,.2&x=1&w=2',t,0).slice(1));
 assert.equal(p.get('kp'),'0,.2');assert.equal(p.get('x'),'1');assert.equal(p.get('w'),'2');
 assert.throws(()=>F.parameterHash('#f=julia',t,1),/not exposed/);
});
