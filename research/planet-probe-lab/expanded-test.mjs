import assert from 'node:assert/strict';import {universe,compatible,launch,measure} from './expedition.mjs';
const c=universe(),find=(id,arr)=>arr.find(x=>x.id===id),p=id=>find(id,c.planets),g=id=>find(id,c.probes);
assert.equal(measure(p('m11-witt'),g('m12-natural')).orthogonalCopies,11);
assert.equal(measure(p('poly-5-alternating'),g('perm-5-A5')).stabilizer,60);
assert.equal(launch({planet:'poly-5-alternating',probe:'perm-5-A5',seed:20261202,control:true},c).control.result.stabilizer,1);
for(const q of c.planets.filter(x=>x.kind==='galois')){const scores=c.probes.filter(r=>compatible(q,r)).map(r=>[r,measure(q,r).distance]).sort((a,b)=>a[1]-b[1]);assert.ok(scores[0][0].id.endsWith('-'+q.id.slice(7)),q.id)}
for(const q of c.planets.filter(x=>x.kind==='character'))for(const r of c.probes.filter(x=>compatible(q,x)))assert.ok(measure(q,r).matrix.length>0);
assert.deepEqual(measure(p('gamma'),g('char-M24')).counts,{positive:179,negative:472,zero:25});assert.throws(()=>measure(p('gamma'),g('m11-natural')));console.log('Expanded planet–probe regression passed: '+c.planets.length+' planets, '+c.probes.length+' probes');