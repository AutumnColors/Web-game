'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('./renormalization-boundary.js'),ref=require('../../shared/universality/fibonacci-precision.json');
test('ray seed selects the critical side, rejecting unsupported seeds',()=>{
  const c=B.point(ref.decimal,'0'),d=B.radialSeed(c);
  assert.equal(B.inside(d.poly,[0n,0n]),true);
  assert.equal(B.inside(d.poly,c),false);
  assert.throws(()=>B.radialSeed(B.point('-0.5','0')),/real quadratic/);
  assert.throws(()=>B.radialSeed(B.point('-1.8','0.01')),/real quadratic/);
});
test('boundary lifts discover Fibonacci first returns beyond the double precision mask limit',()=>{
  const c=B.point(ref.decimal,'0');let d=B.radialSeed(c);
  const orbit=B.orbit(c,300);
  for(const period of [2,3,5,8,13,21,34,55,89,144,233]){
    assert.equal(B.first(d.poly,orbit),period);
    const prev=B.display(d);
    d=B.next(c,d);
    const v=B.display(d);
    assert.equal(d.period,period);
    assert.ok(B.inside(d.poly,[0n,0n]));
    assert.ok(v.radius<prev.radius);
    assert.ok(v.vertices.every(p=>p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1)));
    assert.ok(v.boundarySamples<=1536);
    assert.ok(d.worst<=2e-5);
  }
  assert.ok(B.display(d).radius<2e-9);
});
test('no return within the budget fails instead of creating a level',()=>{
  const c=B.point(ref.decimal,'0'),d=B.radialSeed(c);
  assert.throws(()=>B.next(c,d,{maxTime:1}),/No critical return/);
});
