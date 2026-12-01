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

test('free camera preserves cursor coordinates under anchored zoom and translates in both axes',()=>{
 const s=V.initial(ref),p=V.worldAt(s,.35,.7),t=V.zoom(s,2,3,.35,.7);
 near(V.worldAt(t,.35,.7).r,p.r);near(V.worldAt(t,.35,.7).x,p.x);
 near(t.rSpan,s.rSpan/2);near(t.xSpan,s.xSpan/3);
 const q=V.pan(t,.2,-.1);near(V.worldAt(q,.55,.6).r,p.r);near(V.worldAt(q,.55,.6).x,p.x);
 const flip=V.freeTransform(s,'alpha',ref);near(V.worldAt(V.zoom(flip,2,2,.35,.7),.35,.7).x,V.worldAt(flip,.35,.7).x);
});
test('universal scaling acts on arbitrary view about explicit anchors without recentering',()=>{
 const s=V.pan(V.zoom(V.initial(ref),2,2,.5,.5),.12,.2),anchor={r:3.55,x:.52};
 const t=V.freeTransform(s,'both',ref,anchor);
 near(t.r,anchor.r+(s.r-anchor.r)/ref.delta);near(t.x,anchor.x+(s.x-anchor.x)/ref.alpha);
 near(t.rSpan,s.rSpan/ref.delta);near(t.xSpan,s.xSpan/Math.abs(ref.alpha));assert.equal(t.orientation,-s.orientation);
 assert.deepEqual(t,V.freeTransform(V.freeTransform(s,'alpha',ref,anchor),'delta',ref,anchor));
 assert.deepEqual(V.freeTransform(V.initial(ref),'both',ref),V.transform(V.initial(ref),'both',ref));
});
test('free history restores manual navigation and mathematical actions exactly',()=>{
 const s=V.initial(ref),h=V.freeHistory(s,ref),p=V.pan(s,.1,.15);h.commit(p);h.step('both');assert.deepEqual(h.back(),p);assert.deepEqual(h.back(),s);
 assert.throws(()=>h.commit({...s,rSpan:0}));assert.deepEqual(h.current(),s);
});
test('bifurcation samples always use critical orbit, never camera center or out-of-domain parameters',()=>{
 const s=V.initial(ref),m=V.pan(s,0,.25),a=V.sample(s,ref,{columns:3,burn:64,count:32}),b=V.sample(m,ref,{columns:3,burn:64,count:32});
 for(let i=0;i<b.points.length;i+=2){const p=b.points[i],y=b.points[i+1]-.25;if(y>=0&&y<=1)assert.ok(a.points.some((v,j)=>j%2===0&&v===p&&Math.abs(a.points[j+1]-y)<1e-12));}
 assert.ok(V.sample({...s,r:5,rSpan:.1},ref,{columns:3,burn:10,count:10}).points.length===0);
});

test('free exploration can start from full domain and return to the accumulation window',()=>{
 const home=V.overview(ref),a=V.worldAt(home,0,0),b=V.worldAt(home,1,1);
 near(a.r,0);near(b.r,4);near(a.x,1);near(b.x,0);
 const s=V.initial(ref);assert.deepEqual(V.freeTransform(s,'both',ref),V.transform(s,'both',ref));
});
test('viewer session retains each observation, captures a checkpoint and undoes mixed operations chronologically',()=>{
 const v=V.session(ref),initial=v.capture();
 const s=V.pan(v.camera(),.1,.2);v.move(s);v.apply('both');
 const scaled=v.capture();v.select('return-map');v.doubleReturn();v.move(V.zoom(v.camera(),2,2));
 const zoomed=v.capture();assert.equal(zoomed.views['return-map'].level,1);
 v.back();assert.equal(v.capture().views['return-map'].level,1);
 v.back();assert.equal(v.capture().views['return-map'].level,0);
 v.select('bifurcation');assert.deepEqual(v.camera(),scaled.views.bifurcation.camera);
 v.restore(initial);assert.deepEqual(v.capture(),initial);
 const external=v.capture();external.views.bifurcation.camera.r=99;assert.deepEqual(v.capture(),initial);
 const bad=v.capture();bad.views.bifurcation.camera.rSpan=0;assert.throws(()=>v.restore(bad));assert.deepEqual(v.capture(),initial);
});
test('off-domain return curve points are masked rather than passed into unbounded logistic iteration',()=>{
 const p=V.returnMap(ref.r,ref.x,0,100);assert.equal(p.value,null);assert.equal(p.status,'outside-domain');
 const q=V.returnMap(ref.r,ref.x,0,.25);assert.ok(Number.isFinite(q.value));assert.equal(q.status,'finite');
});
