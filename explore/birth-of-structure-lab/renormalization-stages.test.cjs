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
 opts.system={c:[-1.87052863216465,0],d:2,m:2,p:1,recurrence:'fibonacci'};assert.deepEqual(sample(2,3),sample(3,0));assert.deepEqual(sample(4,2),sample(4,3));assert.deepEqual(sample(4,3),sample(5,0));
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

test('sine and universal polynomial use actual family composition and the same contour replay',()=>{
 const F=require('../../shared/universality/return-family.js'),U=require('../../shared/universality/return-field.js'),X=U.complex;
 const cascade=F.sineCascade(9),last=cascade.rows.at(-1);
 assert.equal(last.p,512);assert.ok(Math.abs(last.alpha+2.5029)<1e-4);assert.ok(Math.abs(last.delta-4.6692)<1e-4);assert.ok(Math.abs(cascade.star-.8655792688)<1e-9);
 const coefficients=require('../../shared/universality/classes.json').classes.find(x=>x.id==='real-doubling-2').function.coefficients.map(q=>q.value);
 const sine={family:'sine',d:2,m:2,p:1,c:[cascade.star,0],levels:9},universal={family:'universal',d:2,m:2,p:1,c:[0,0],coefficients,levels:5};
 for(const system of [sine,universal]){
  assert.ok(F.valid(system));const f=F.make(system),z=U.C(.37,.24),q=f.step(z,true),h=1e-5;
  const d=X.scale(X.sub(f.step(X.add(z,U.C(h))).v,f.step(X.sub(z,U.C(h))).v),1/(2*h));assert.ok(X.abs(X.sub(q.d,d))<1e-7);
  const dd=X.scale(X.sub(f.step(X.add(z,U.C(h)),true).d,f.step(X.sub(z,U.C(h)),true).d),1/(2*h));assert.ok(X.abs(X.sub(q.dd,dd))<1e-6);
  const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
  vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
  const opts={system,camera:{cx:0,cy:0,w:2.5},W:80,H:80,component:'combined',layer:'signed'};
  function sample(n,k,extra={}){ctx.onmessage({data:{...opts,n,k,...extra}});assert.ok(result.values,result.error);return result;}
  const a=sample(3,0),b=sample(2,3);assert.deepEqual(a.values,b.values);assert.ok(a.values.includes(1)&&a.values.includes(2));
  const core=sample(3,0,{intrinsic:true,W:40,H:40,camera:{cx:0,cy:0,w:4,fit:true}});assert.ok(Math.abs(core.landmarks.radius-.83237)<.03);assert.equal(core.landmarks.roots.length,2);
  const normal=sample(1,0,{coordinates:'canonical',W:24,H:24});assert.ok(normal.coverage>0);
 }
});

test('fundamental sector masks only symmetry copies, with complex rotation-only fallback',()=>{
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const opts={system:{c:[-1.25,0],d:4,m:2,p:1},n:0,k:0,camera:{cx:0,cy:0,w:4},W:80,H:80,component:'combined',layer:'signed',intrinsic:true};
 ctx.onmessage({data:opts});const full=result;
 ctx.onmessage({data:{...opts,fundamental:true}});const sector=result;
 assert.equal(sector.landmarks.sector,Math.PI/4);assert.equal(sector.landmarks.radius,full.landmarks.radius);
 assert.equal(sector.landmarks.roots.length,1);
 let count=0;for(let j=0;j<80;j++)for(let i=0;i<80;i++){
  const x=i+.5-40,y=40-j-.5,k=j*80+i;
  if(y>=0&&y<=x){assert.ok(Object.is(sector.values[k],full.values[k]));if(Number.isFinite(sector.values[k]))count++;}
  else assert.ok(Number.isNaN(sector.values[k]));
 }assert.ok(count>0);
 ctx.onmessage({data:{...opts,system:{...opts.system,c:[-.1,.7],d:2},fundamental:true}});
 assert.equal(result.landmarks.sector,Math.PI);
});

test('editable complex polynomials evaluate exact compositions, derivatives, scales and actual degree',()=>{
 const F=require('../../shared/universality/return-family.js'),U=require('../../shared/universality/return-field.js'),X=U.complex,C=U.C;
 const coefficients=F.parseCoefficients('1:0.5, 2, 0, -1:0.25, 0');
 assert.deepEqual(coefficients,[[1,.5],[2,0],[0,0],[-1,.25]]);
 assert.throws(()=>F.parseCoefficients('1,,2'));assert.throws(()=>F.parseCoefficients('NaN'));assert.throws(()=>F.parseCoefficients('1:'));assert.throws(()=>F.parseCoefficients(Array(34).fill('1').join(',')));
 const system={family:'editable',d:3,m:3,p:1,levels:3,c:[0,0],coefficients,normalization:'fixed',scale:-.4};
 assert.ok(F.valid(system));assert.ok(!F.valid({...system,d:2}));assert.ok(!F.valid({...system,scale:0}));assert.equal(F.localOrder(system),1);assert.deepEqual(F.symmetry(system),{order:1,real:false});
 const f=F.make(system),z=C(.35,-.2),a=C(1,.5),b=C(2),c=C(-1,.25);
 const evalDirect=z=>X.add(a,X.add(X.mul(b,z),X.mul(c,X.powInt(z,3))));
 const q=f.step(z,true);assert.ok(X.abs(X.sub(q.v,evalDirect(z)))<1e-14);
 assert.ok(X.abs(X.sub(q.d,X.add(b,X.scale(X.mul(c,X.powInt(z,2)),3))))<1e-14);
 assert.ok(X.abs(X.sub(q.dd,X.scale(X.mul(c,z),6)))<1e-14);
 assert.ok(X.abs(X.sub(f.iterate(3,z),evalDirect(evalDirect(evalDirect(z)))))<1e-12);
 const scales=F.stageScales(system,0,3,f.iterate);assert.equal(scales.iterations,3);assert.deepEqual(scales.input,C(-.4));assert.deepEqual(scales.output,C(-.4));
 const next=F.stageScales(system,1,0,f.iterate);assert.deepEqual(scales.input,next.input);assert.deepEqual(scales.output,next.output);
});

test('H, g* + εH and custom polynomial share the existing staged worker; H requires explicit scale',()=>{
 const F=require('../../shared/universality/return-family.js'),U=require('../../shared/universality/return-field.js');
 const hk=require('./family-kernels.js').normalized('universality',{model:'unstable-h'}).imported.b;
 const h=F.denseEven(hk),g=F.denseEven(require('../../shared/universality/classes.json').classes.find(x=>x.id==='real-doubling-2').function.coefficients.map(q=>q.value));
 const mix=h.map((c,i)=>[(g[i]?.[0]||0)+.001*c[0],0]);
 const system={family:'editable',d:h.length-1,m:2,p:1,levels:5,c:[0,0],coefficients:h,normalization:'fixed',scale:-.39953528};
 const model=F.make(system);assert.deepEqual(model.iterate(1),U.C(0));assert.ok(Math.abs(model.iterate(1,U.C(1)).re-1)<1e-12);
 assert.equal(model.iterate(32,U.C(.01)),null); // unresolved underflow, not an invented zero contour
 assert.match(F.stageScales({...system,normalization:'return'},0,0,model.iterate).error,/zero.*fixed spatial/);
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const opts={system,camera:{cx:0,cy:0,w:3.2},W:48,H:48,component:'combined',layer:'signed'};
 function sample(n,k,extra={}){ctx.onmessage({data:{...opts,n,k,...extra}});assert.ok(result.values,result.error);return result;}
 const a=sample(0,0);assert.ok(a.values.includes(1)&&a.values.includes(2));
 const b=sample(0,3);assert.notDeepEqual(a.values,b.values);assert.deepEqual(b.values,sample(1,0).values);
 const masked=sample(5,0);assert.ok(masked.masked>0);
 const mixSystem={...system,coefficients:mix,normalization:'return'};assert.deepEqual(sample(0,3,{system:mixSystem}).values,sample(1,0,{system:mixSystem}).values);
 const p={...system,coefficients:[[-1.4,.1],[.1,0],[1,0]],d:2};
 assert.deepEqual(sample(1,3,{system:p}).values,sample(2,0,{system:p}).values);
 ctx.onmessage({data:{...opts,system:{...system,normalization:'return'},n:0,k:0}});assert.match(result.error,/zero.*fixed spatial/);
});

test('Album polynomial dictionary resolves exact finite specimens and uses the shared return engine',async()=>{
 const G=await import('../../shared/universality/polynomial-gallery.mjs');
 const F=require('../../shared/universality/return-family.js'),U=require('../../shared/universality/return-field.js'),K=require('./family-kernels.js');
 const g=F.denseEven(require('../../shared/universality/classes.json').classes.find(x=>x.id==='real-doubling-2').function.coefficients.map(c=>c.value));
 const h=F.denseEven(K.normalized('universality',{model:'unstable-h'}).imported.b);
 const g24=F.denseEven(K.ufpModel('feigenbaumfp').series.coefficients.slice(0,13));
 const data=require('../julia-album/polynomial-gallery.json'),entries=G.resolveEntries(data,{g,h,g24});
 assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 const e=id=>entries.find(x=>x.id===id),coef=(id,n)=>e(id).coefficients[n][0];
 assert.deepEqual(e('h').coefficients,h);assert.deepEqual(e('g-star').coefficients,g);assert.deepEqual(e('g-star-24').coefficients,g24);
 assert.equal(coef('sin-13',3),-1/6);assert.equal(coef('exp-12',4),1/24);assert.equal(coef('cos-12',6),-1/720);
 assert.equal(coef('bessel-j0-12',4),1/64);assert.equal(coef('atan-9',7),-1/7);
 assert.equal(coef('e4-q8',1),.24);assert.equal(coef('e4-q8',2),2160/1e6);
 assert.equal(coef('e6-q8',2),-16632/1e6);
 assert.equal(coef('delta-q8',1),1);assert.ok(Math.abs(coef('delta-q8',2)+.024)<1e-15);
 assert.equal(coef('monster-qj8',2),196884/1e6);assert.equal(coef('monster-qj8',3),21493760/1e9);
 for(const entry of entries){
  const s=G.replaySystem(entry),f=F.make(s);assert.ok(F.valid(s),entry.id);
  assert.ok(U.complex.isFinite(f.step(U.C(.3,.2)).v),entry.id);
  assert.ok(!F.stageScales(s,0,3,f.iterate).error,entry.id);
  // Native Julia plane and staged replay use the same unmodified coefficients.
  const params=K.normalized('general',{coeff:s.coefficients,active:entry.active});
  assert.deepEqual(params.coeff,s.coefficients,entry.id);
  const hash=K.hashFor('general',params,{layer:'escape'});
  assert.ok(hash.includes('kpoly='));
  s.coefficients[0][0]+=1;assert.notDeepEqual(s.coefficients,entry.coefficients);
 }
 assert.throws(()=>G.resolveEntries({...data,entries:[data.entries[0],data.entries[0]]},{g,h,g24}),/duplicate/);
});

test('deformation mesh transports material with the exact staged scaling and exposes complex dust',()=>{
 const ctx=vm.createContext({});ctx.self=ctx;ctx.importScripts=(...files)=>files.forEach(file=>vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx));let result;ctx.postMessage=x=>result=x;
 vm.runInContext(fs.readFileSync(path.join(__dirname,'renormalization-stages-worker.js'),'utf8'),ctx);
 const F=require('../../shared/universality/return-family.js'),U=require('../../shared/universality/return-field.js'),X=U.complex;
 const cfg={family:'editable',d:2,m:2,p:1,c:[0,0],coefficients:[[1,0],[0,0],[-1.5,0]],normalization:'return',levels:3};
 const opts={system:cfg,camera:{cx:0,cy:0,w:1.2},W:320,H:320,mesh:true};
 function sample(n,k,extra={}){ctx.onmessage({data:{...opts,n,k,...extra}});assert.ok(result.mesh,result.error);return result;}
 const a=sample(0,0);assert.equal(a.comparison,false);assert.equal(a.valid,a.total);
 assert.equal(a.lines.length,18);assert.equal(a.lines[4].points[32].value.re,1);
 const b=sample(0,1),c=sample(0,2),d=sample(0,3),next=sample(1,0);
 assert.equal(b.comparison,false);assert.equal(c.comparison,false);assert.equal(d.comparison,true);
 assert.deepEqual(d.lines,next.lines);assert.equal(d.rms,next.rms);assert.ok(d.rms>0);assert.equal(d.alpha.re,-2);
 const f=F.make(cfg),s=F.stageScales(cfg,0,3,f.iterate),q=d.lines[0].points[21];
 const expected=X.div(f.iterate(s.iterations,X.mul(s.input,q.z)),s.output);
 assert.ok(X.abs(X.sub(q.value,expected))<1e-12);
 assert.ok(X.abs(X.sub(q.dust,X.sub(q.value,q.old)))<1e-15);
 const rotated=sample(1,0,{angle:90});assert.ok(Math.abs(rotated.rms-d.rms)<1e-13);
 const native=sample(1,0,{system:{d:2,m:2,p:1,c:[-1.4011551893727354,0],levels:3}});assert.ok(native.pairs>0);assert.ok(native.rms>0);
 const fixed=sample(1,0,{system:{...cfg,normalization:'fixed',scale:-.4,coefficients:[[.1,.2],[.15,0],[1,0]]}});assert.ok(fixed.valid>0);assert.ok(fixed.rms>0);
});
