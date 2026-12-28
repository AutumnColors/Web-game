'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const B=require('./chaotic-bands.js'),F=require('./return-field.js'),P=require('../../explore/birth-of-structure-lab/cascade-path.js');
const Z=F.complex,C=Z.C,near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t,x+' ≠ '+y);
test('real intervals are actual cyclic images with separated interiors, not sampled dots',()=>{
 for(const [c,N] of [[-2,1],[-1.5,2],[-1.43,4],[-1.407,8],[-1.402,16],[-1.78,12]]){
  const r=B.real(c);assert.equal(r.status,'intervals');assert.equal(r.period,N);
  assert.ok(r.lyapunov>0&&r.occupancy>=.75);
  for(let i=0;i<N;i++){
   const a=r.bands[i],b=r.bands[(i+1)%N];const [lo,hi]=B.image([a.lo,a.hi],c);near(lo,b.lo,1e-12);near(hi,b.hi,1e-12);
   for(let j=i+1;j<N;j++){const q=r.bands[j];assert.ok(a.hi<q.lo||q.hi<a.lo);}
  }
 }
 for(const c of [-1,-1.3,-1.754877666246693,-1.401155189092,-2.1,.3])assert.equal(B.real(c).status,'unresolved',String(c));
 assert.equal(B.inspect(C(-.122561166876654,.744861766619744)).status,'unresolved');
});
function path(c,p){const r=B.discover({degree:2,center:c,period:p});assert.equal(r.status,'verified',r.reason);return r;}
test('main and basilica chaotic-side landmarks solve primitive repelling landings and share the limit',()=>{
 const r=path(C(0),1),s=path(C(-1),2);
 near(r.points[0].c.re,-2);near(s.points[0].c.re,r.mergers[0].c.re);
 const expected=[-1.5436890126920764,-1.4303576324513076,-1.407405118164702,-1.402492176358564];
 expected.forEach((c,i)=>near(r.mergers[i].c.re,c,1e-11));
 near(r.accumulation.limit.re,s.accumulation.limit.re,1e-7);
 for(const x of [r,s]){
  for(const q of x.mergers){assert.ok(B.verify(q.c,q.N,2*q.N+1));assert.ok(q.landing.logMultiplier>0);}
  for(const q of x.points.filter(q=>q.kind==='band'))assert.equal(B.inspect(q.c).period,q.N);
  near(x.mergers.at(-1).delta.re,4.6692,.01);
  const p=P.fromChaotic(x);assert.equal(p.points.at(-1).kind,'limit');assert.equal(p.stop,p.limit);assert.equal(p.rows[0].N,x.basePeriod);
 }
});
test('non-main real period-three and complex rabbit copies use their own tips, landing periods and delta',()=>{
 const real=path(C(-1.754877666246693),3);
 assert.equal(real.realAxis,true);assert.deepEqual(real.mergers.slice(0,4).map(x=>x.N),[3,6,12,24]);
 for(const q of real.points.filter(q=>q.kind==='band'))assert.equal(B.inspect(q.c).period,q.N);
 const a=path(C(-.122561166876654,.744861766619744),3),b=path(C(-.122561166876654,-.744861766619744),3);
 assert.equal(a.realAxis,false);near(a.accumulation.limit.im,.894944826,1e-7);
 for(let i=0;i<a.mergers.length;i++){
  const x=a.mergers[i],y=b.mergers[i];near(x.c.re,y.c.re,1e-8);near(x.c.im,-y.c.im,1e-8);
  assert.ok(B.verify(x.c,x.N,2*x.N+1));
 }
 const sample=a.points.find(q=>q.kind==='band'),e=B.inspect(sample.c);
 assert.equal(e.status,'postcritical');assert.equal(e.period,3);assert.ok(e.bands.every(q=>q.points.length>0));
 near(a.mergers.at(-1).delta.re,4.6692,.01);
 assert.equal(B.discover({degree:3,center:C(0),period:1}).status,'unresolved');
 assert.equal(B.verify(C(-1),2,5),null,'attracting center is not a repelling merger');
});

test('first entry into the real band union distinguishes finite gap entry, escape and unresolved',()=>{
 const c=-1.5,r=B.real(c),entry=B.entryClassifier(c,r,32);
 for(const b of r.bands)for(const x of [b.lo,(b.lo+b.hi)/2,b.hi])assert.deepEqual(entry.classify(x),{kind:'entered',n:0,phase:b.phase});
 assert.equal(entry.classify(-.7).n,1);
 assert.equal(entry.classify(-.9).n,2);
 assert.deepEqual(entry.classify((1-Math.sqrt(7))/2),{kind:'unresolved',n:32});
 assert.deepEqual(entry.classify(3),{kind:'escaped',n:0});
 assert.deepEqual(B.entryClassifier(c,r,1).classify(-.9),{kind:'unresolved',n:1});
 assert.equal(B.entryClassifier(c,B.real(-1),128),null);
 const data=entry.sample(-.9375,-.62109375,512);
 assert.equal(data.counts['0'],0);
 assert.equal(data.counts['1']+data.counts['2']>0,true);
 assert.ok(data.counts['3–4']>0);
 assert.equal(Object.values(data.counts).reduce((a,b)=>a+b),512);
 assert.equal(data.values.length,512);
 for(const [x,N] of [[-2,1],[-1.43,4],[-1.407,8],[-1.402,16],[-1.78,12]]){
  const r=B.real(x),entry=B.entryClassifier(x,r,128);assert.equal(r.period,N);
  for(const b of r.bands)assert.equal(entry.classify((b.lo+b.hi)/2).n,0);
  const data=entry.sample(-2,2,512);assert.ok(data.counts['0']>0);
  assert.equal(Object.values(data.counts).reduce((a,b)=>a+b),512);
  if(x===-2)assert.equal(data.counts['0'],512);
 }
});

test('entry strip clips the physical real line under camera rotation and return-map scaling',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const r=B.real(-1.5),v={cx:-.8,cy:0,w:.4,a:0};
 const context={ChaoticBands:B,UniversalityReturnField:F,ChaoticBandOverlay:{available:c=>!c.polar,result:()=>r},view:v,window:{},needDraw:false};
 const project=(x,y)=>{const dx=x-v.cx,dy=y-v.cy,c=Math.cos(v.a),s=Math.sin(v.a);return [{x:200+(dx*c+dy*s)*400/v.w,y:100+(dx*s-dy*c)*400/v.w,x0:0,y0:0,w:400,h:200}];};
 context.spots=project;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../explore/birth-of-structure-lab/band-entry-overlay.js'),'utf8'),context);
 const overlay=context.window.BandEntryOverlay,c={seed:C(-1.5)};
 assert.equal(overlay.observation(c).reason,'Off');
 overlay.toggle(true);
 const s=overlay.observation(c);near(s.span.lo,-1);near(s.span.hi,-.6);assert.equal(s.sample.count,512);
 v.a=Math.PI/2;
 const rot=overlay.observation(c);near(rot.span.lo,-.9);near(rot.span.hi,-.7);near(rot.span.start.x,rot.span.end.x);
 v.a=0;v.cy=2;assert.match(overlay.observation(c).reason,/outside the view/);
 v.cx=0;v.cy=.8;v.w=.4;
 const norm={...c,returnMap:{scale:C(0,1)}},ns=overlay.observation(norm);
 near(ns.span.lo,-.9);near(ns.span.hi,-.7);
 assert.match(overlay.lines(C(0,.9),norm)[0],/2 steps/);
 assert.equal(overlay.lines(C(.01,.9),norm).length,0);
 assert.match(overlay.observation({...c,seed:C(-1.5,.01)}).reason,/Real parameters only/);
 assert.match(overlay.observation({...c,polar:true}).reason,/Cartesian/);
});

test('bounded inverse antennae carry first axis landing plus the inherited real band clock',()=>{
 const c=-1.5,axis=B.boundedRealTarget(c),entry=B.entryClassifier(c,B.real(c),32),real=B.entryClassifier(c,axis,32);
 const direct=B.complexEntry(c,entry,C(0,.2));
 assert.deepEqual(direct,{kind:'entered',n:4,phase:1,axisSteps:1});
 assert.deepEqual(B.landingEntry(c,entry,.2,1),direct);
 assert.equal(B.complexEntry(c,entry,C(0,.6)).kind,'outside');
 assert.equal(B.landingEntry(c,B.entryClassifier(c,B.real(c),3),.2,1).kind,'unresolved');
 const g=B.landingGeometry(c,{depth:5,segments:32});
 near(g.radius,Math.sqrt(axis.beta+c),1e-12);
 assert.equal(g.curves.length,62);
 for(const curve of g.curves){
  for(let j=1;j<32;j+=5){
   const y=g.radius*j/32,z=curve.points[j],exact=B.landingPoint(c,y,curve.word);
   near(Z.abs(Z.sub(z,exact)),0,1e-12);
   let w=z;
   for(let n=0;n<curve.depth;n++){
    assert.ok(Math.abs(w.im)>1e-8,'no earlier real arrival on an interior inverse branch');
    assert.ok(Z.abs(w)<=axis.beta+1e-10,'bounded inverse branch');
    w=Z.add(Z.mul(w,w),C(c));
   }
   near(w.im,0,1e-10);near(w.re,c-y*y,1e-10);
   const r=entry.classify(c-y*y),total=B.landingEntry(c,entry,y,curve.depth);
   if(r.kind==='entered'&&r.n+curve.depth<=32)assert.equal(total.n,r.n+curve.depth);
   else assert.equal(total.kind,'unresolved');
   assert.equal(B.landingEntry(c,real,y,curve.depth).n,curve.depth);
  }
 }
 assert.equal(B.landingGeometry(-2,{depth:10}).curves.length,0);
 assert.equal(B.landingGeometry(-2.01),null);
 assert.equal(B.landingGeometry(-1.5,{depth:11}),null);
 const limit=-1.4011551890920506,t=B.boundedRealTarget(limit),e=B.entryClassifier(limit,t,128);
 assert.equal(B.real(limit).status,'unresolved');assert.equal(B.complexEntry(limit,e,C(0,.3)).n,1);
 assert.equal(B.landingEntry(limit,e,.3,5).n,5);
});

test('off-axis entry overlay renders inverse curves even with the real axis offscreen',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const limit=-1.4011551890920506,v={cx:0,cy:.35,w:.1,a:0};
 const context={ChaoticBands:B,UniversalityReturnField:F,ChaoticBandOverlay:{available:()=>true,result:()=>({status:'unresolved',reason:'Accumulation'})},view:v,window:{},needDraw:false};
 const project=(x,y)=>{const dx=x-v.cx,dy=y-v.cy,c=Math.cos(v.a),s=Math.sin(v.a);return [{x:200+(dx*c+dy*s)*400/v.w,y:100+(dx*s-dy*c)*400/v.w,x0:0,y0:0,w:400,h:200}];};
 context.spots=project;
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../explore/birth-of-structure-lab/band-entry-overlay.js'),'utf8'),context);
 const overlay=context.window.BandEntryOverlay,c={seed:C(limit)};
 overlay.toggle(true);const o=overlay.observation(c);assert.equal(o.axis,true);assert.equal(o.sample,undefined);
 assert.equal(o.geometry.curves.length,254);
 const p=overlay.curvePaths(c,o,project)[0];assert.ok(p.buckets['1'].length>0);
 for(let i=0;i<p.buckets['1'].length;i+=4){near(p.buckets['1'][i],200,1e-8);near(p.buckets['1'][i+2],200,1e-8);}
 assert.match(overlay.lines(C(0,.35),c)[0],/Real-axis arrival: 1 step/);
 // The same physical antenna is horizontal in the normalized coordinates.
 v.cx=.35;v.cy=0;const norm={...c,returnMap:{scale:C(0,1)}};
 const normO=overlay.observation(norm),normP=overlay.curvePaths(norm,normO,project)[0];
 assert.ok(normP.buckets['1'].length>0);
 for(let i=1;i<normP.buckets['1'].length;i+=4){near(normP.buckets['1'][i],100,1e-8);near(normP.buckets['1'][i+2],100,1e-8);}
 assert.match(overlay.lines(C(.35,0),norm)[0],/Real-axis arrival: 1 step/);
 // Escaping portions of the real line are never colored.
 v.cx=3;v.cy=0;assert.equal(overlay.observation(c).sample,undefined);
 assert.deepEqual(Array.from(overlay.lines(C(3),c)),[]);
});
