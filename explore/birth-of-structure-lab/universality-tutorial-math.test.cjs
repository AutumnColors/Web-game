'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),A=require('./universality-tutorial-math.js');
const dict=JSON.parse(fs.readFileSync(path.join(__dirname,'../../shared/universality/classes.json'),'utf8')),d=A.fromDictionary(dict);
test('native quadratic and logistic affine conjugacy',()=>{
 const r=d.logistic.parameter,c=r*(2-r)/4;
 for(const x of [0,.1,.25,.5,.7,.9,1]){const z=r*(.5-x);assert.ok(Math.abs(r*(.5-A.defs.logistic.fn(x,r))-A.defs.quadratic.fn(z,c))<1e-14);}
});
test('independently refined primitive cycles and class-specific delta',()=>{
 for(const id of A.keys){const q=d[id];assert.ok(q.rows.every(r=>r.valid));assert.ok(Math.abs(q.rows.at(-1).delta-q.delta)<1e-3);assert.ok(Math.abs(q.rows.at(-1).estimate-q.parameter)<1e-10);}
});
test('signed spatial ratios, normalized returns and independent sine agreement',()=>{
 const returns=Object.fromEntries(A.keys.map(id=>[id,A.returnMap(id,d[id].parameter,7)]));
 for(const id of A.keys){const q=returns[id];assert.ok(q.valid);assert.ok(Math.abs(q.values[120]-1)<1e-12);assert.ok(Math.abs(q.ratio-d[id].alpha)<1e-3);}
 assert.ok(A.rms(returns.quadratic.values,returns.logistic.values)<1e-7);
 assert.ok(A.rms(returns.quadratic.values,returns.sine.values)<1e-6);
 assert.ok(A.rms(returns.quadratic.values,returns.quartic.values)>.05);
 const wrong=A.returnMap('quadratic',d.quadratic.parameter,7,{space:'reference',alpha:-3});
 assert.ok(A.rms(wrong.values,returns.quadratic.values)>.1);
 const single=A.returnMap('quadratic',d.quadratic.parameter,7,{time:'single'});assert.ok(A.rms(single.values,returns.quadratic.values)>1);
});
test('normalized renormalization identity and approximate fixed point',()=>{
 const c=d.quadratic.parameter,r=A.returnMap('quadratic',c,5),s=A.returnMap('quadratic',c,6),g=x=>A.iterate('quadratic',c,32,r.s*x)/r.s;
 assert.ok(A.rms(A.grid.map(x=>A.renorm(g,x)),s.values)<1e-9);
 const f=A.polynomial(d.quadratic.coefficients);assert.ok(A.rms(A.grid.map(x=>A.renorm(f,x)),A.grid.map(f))<1e-6);
});
test('finite discretized eigenmode and linear perturbation check',()=>{
 const q=A.leadingMode(d.quadratic.coefficients);
 assert.ok(Math.abs(q.lambda-d.quadratic.delta)<.01);assert.ok(q.defect<1e-7);
 const p=A.perturbation(d.quadratic.coefficients,q.values,1e-5);assert.ok(p.error<1e-3);
});
