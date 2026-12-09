'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{allocate}=require('./expedition-index.js');
test('competing first-position requests survive in deterministic order',()=>{
 const entries=[{id:'zero-deviation-entry',preferred:1},{id:'line-circle-entry',preferred:1},{id:'corn',preferred:2},{id:'later'}];
 const result=[{id:'later',index:1},{id:'line-circle-entry',index:2},{id:'zero-deviation-entry',index:3},{id:'corn',index:4}];
 assert.deepEqual(allocate(entries),result);assert.deepEqual(allocate(entries.slice().reverse()),result);
});
test('single request, missing preferences and gaps are compacted',()=>{
 assert.deepEqual(allocate([]),[]);
 assert.deepEqual(allocate([{id:'single',preferred:1}]),[{id:'single',index:1}]);
 assert.deepEqual(allocate([{id:'z',preferred:20},{id:'b',preferred:1},{id:'a',preferred:0}]),[{id:'a',index:1},{id:'b',index:2},{id:'z',index:3}]);
});
test('no duplicates or missing IDs',()=>{
 assert.throws(()=>allocate([{id:'a'},{id:'a'}]),/duplicate/);assert.throws(()=>allocate([{id:''}]),/Missing/);
});
test('many concurrent requests never lose or duplicate entries',()=>{
 const entries=Array.from({length:100},(_,i)=>({id:'exp-'+String(i).padStart(3,'0'),preferred:i%3+1}));
 const result=allocate(entries);assert.equal(new Set(result.map(e=>e.id)).size,100);assert.deepEqual(result.map(e=>e.index),Array.from({length:100},(_,i)=>i+1));assert.deepEqual(allocate(entries.slice().reverse()),result);
});

test('Mandelbrot has the first slot and preserves the order of other preferred entries',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'index.html'),'utf8');
 const entries=[...html.matchAll(/<(?:a|button)\b[^>]*data-preferred-index="(\d+)"[^>]*>/g)].map(m=>({id:m[0].match(/\b(?:data-expedition|id)="([^"]+)"/)[1],preferred:Number(m[1])}));
 const result=allocate(entries);
 assert.deepEqual(result.slice(0,4).map(e=>e.id),['mandelbrot-spatial-entry','ripples-geometry-entry','corn-valley-function','corn-valley-potential']);
});

test('newest dates lead with deterministic same-date ties',()=>assert.deepEqual(allocate([{id:'old',preferred:1},{id:'b',added:'2026-12-09'},{id:'a',added:'2026-12-09'},{id:'older',added:'2026-12-08'}]).map(x=>x.id),['a','b','older','old']));
