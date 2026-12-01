'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const V=require('./universal-viewer.js');
const dictionary=require('../../shared/universality/classes.json');
const ref=V.logisticReference(dictionary);
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t, a+' != '+b);
test('dictionary is the source of the logistic branch and signed constants',()=>{
 const c=dictionary.classes.find(q=>q.criticalOrder===2&&q.returnMultiplier===2),m=c.members.find(q=>q.name==='Logistic');
 assert.equal(ref.r,m.accumulation);assert.equal(ref.x,m.criticalPoint);assert.equal(ref.alpha,m.alpha);assert.equal(ref.delta,m.delta);
 assert.throws(()=>V.logisticReference({classes:[]}));
});
test('exact affine conjugacy for real logistic dynamics',()=>{
 for(const r of [2,3.23606797749979,ref.r,4])for(const x of [0,.1,.5,.9,1]){
  const z=r*(.5-x);near(r*(.5-V.logistic(r,x)),z*z+r*(2-r)/4);
 }
});
test('independent signed alpha and delta camera actions, commuting and reversible through history',()=>{
 const s=V.initial(ref), a=V.transform(s,'alpha',ref), d=V.transform(s,'delta',ref);
 near(a.xSpan,s.xSpan/Math.abs(ref.alpha));assert.equal(a.orientation,-s.orientation);assert.equal(a.rSpan,s.rSpan);
 near(d.rSpan,s.rSpan/ref.delta);assert.equal(d.xSpan,s.xSpan);assert.equal(d.orientation,s.orientation);
 assert.deepEqual(V.transform(a,'delta',ref),V.transform(d,'alpha',ref));
 assert.deepEqual(V.transform(s,'both',ref),V.transform(a,'delta',ref));
 const h=V.history(s,ref);h.step('alpha');h.step('delta');assert.deepEqual(h.back(),a);assert.deepEqual(h.reset(),s);
});
test('anchored cameras do not change the underlying parameter or critical point',()=>{
 const s=V.initial(ref),t=V.transform(s,'both',ref);assert.equal(s.r,ref.r);assert.equal(t.r,s.r);assert.equal(t.x,s.x);
 assert.throws(()=>V.transform(s,'fit',ref));assert.throws(()=>V.transform({...s,rSpan:Number.EPSILON},'delta',ref));
});
test('native return normalization maps critical point to one and converges',()=>{
 const a=V.returnMap(ref.r,ref.x,6,.3), b=V.returnMap(ref.r,ref.x,7,.3);
 near(V.returnMap(ref.r,ref.x,6,0).value,1);assert.ok(Math.abs(a.value-b.value)<.002);
 assert.ok(a.scale*b.scale<0);near(a.scale/b.scale,ref.alpha,.01);
});
test('registry rejects unsupported system / viewer pairs and preserves legacy selection',()=>{
 assert.equal(V.viewerFor('julia','complex').id,'complex');assert.equal(V.viewerFor('koch','geometric').id,'geometric');
 assert.equal(V.viewerFor('logistic','bifurcation').id,'bifurcation');assert.throws(()=>V.viewerFor('logistic','geometric'));
});
