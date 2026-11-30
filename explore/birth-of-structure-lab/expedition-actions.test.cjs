const test=require('node:test'), assert=require('node:assert/strict');
const A=require('./expedition-actions.js'),dict=require('../../shared/universality/classes.json');
const cfg=(re=-1,im=0,d=2)=>({fractal:'julia',seed:{re,im},juliaPower:d});
test('alpha reference is experimental away from accumulation, ready near known target',()=>{
 const ref=A.alphaReference(dict,cfg());
 assert.equal(A.validate('accumulation',cfg(ref.accumulation),{dictionary:dict}).status,'ready');
 for(const c of [cfg(0),cfg(-1),cfg(-1,.3)])assert.equal(A.validate('accumulation',c,{dictionary:dict}).status,'experimental');
 assert.equal(A.validate('accumulation',cfg(0,0,8),{dictionary:dict}).status,'unavailable');
});
test('coherence and renormalization require no cycle or dictionary',()=>{
 assert.equal(A.validate('coherence',cfg(-1,.3,8)).status,'experimental');
 assert.equal(A.validate('renormalization-error',cfg(0)).status,'ready');
 assert.equal(A.validate('renormalization-error',cfg(0,0,1)).status,'unavailable');
});
test('physical space actions explicitly reject external Böttcher observer',()=>{
 for(const mode of ['accumulation','coherence','renormalization-error','lifetime','complete']){
 const result=A.validate(mode,{...cfg(),bottcher:true},{dictionary:dict});
 assert.equal(result.status,'unavailable');assert.match(result.message,/Böttcher/);}
 assert.equal(A.validate('birth',{...cfg(),bottcher:true}).status,'ready');
});
test('cycle validation rejects stale seed or degree',()=>{
 const init={degree:2,seed:{re:-1,im:0},period:2};
 assert.equal(A.validate('lifetime',cfg(),{dictionary:dict,initialization:init}).status,'ready');
 assert.equal(A.validate('complete',cfg(0),{dictionary:dict,initialization:init}).status,'unavailable');
});
test('complete journey shares exactly the birth frames and then signed alpha scaling',()=>{
 const ref=A.alphaReference(dict,cfg());
 const cascade={alpha:ref.alpha,points:[{c:[-1,0],s:0,period:2},{c:[-1.31,0],s:1,period:4},{c:[ref.accumulation,0],s:1,estimated:true}]};
 const camera={cx:.1,cy:.2,w:3.6,a:.7};
 for(let i=0;i<cascade.points.length;i++)assert.deepEqual(A.journeyFrame(cascade,camera,i,true),A.journeyFrame(cascade,camera,i,false));
 const end=A.journeyFrame(cascade,camera,2,true);
 for(let n=1;n<=12;n++){const frame=A.journeyFrame(cascade,camera,2+n,true);assert.equal(frame.stage,'alpha');assert.deepEqual(frame.parameter,end.parameter);assert.deepEqual(frame.camera,A.alphaCamera(end.camera,ref.alpha,n));}
 assert.throws(()=>A.journeyFrame(cascade,camera,15,true));
 assert.throws(()=>A.journeyFrame({...cascade,points:cascade.points.slice(0,2)},camera,2,true));
 assert.ok(Math.abs(A.deltaPredict(-1,-1.4,4)-(-1.3))<1e-12);
});

test('log-polar observer receives physical radius and full angular domain for signed scaling',()=>{
 const c={...cfg(),polar:true,logPolar:true,logDomain:'full',logOuter:0,logSpan:3};
 const cam=A.alphaCamera({w:2,a:0},-2.5,1),next=A.observerConfig(c,cam);
 assert.ok(Math.abs(next.logOuter+Math.log(2.5))<1e-12);
 assert.equal(next.logSpan,3);assert.equal(c.logOuter,0);
 assert.equal(A.validate('accumulation',c,{dictionary:dict}).status,'experimental');
 assert.equal(A.validate('accumulation',{...c,logDomain:'fundamental'},{dictionary:dict}).status,'unavailable');
});

test('delta contracts both components toward the dictionary target without requiring a cycle',()=>{
 const c=cfg(-1,.3),ref=A.alphaReference(dict,c);
 assert.equal(A.validate('delta',c,{dictionary:dict}).status,'experimental');
 assert.equal(A.validate('delta',{...c,bottcher:true},{dictionary:dict}).status,'experimental');
 assert.equal(A.validate('delta',cfg(-1,0,8),{dictionary:dict}).status,'unavailable');
 assert.deepEqual(A.deltaFrame(c.seed,ref,0),c.seed);
 for(let i=1;i<=A.DELTA_STEPS;i++){
 const prev=A.deltaFrame(c.seed,ref,i-1),next=A.deltaFrame(c.seed,ref,i);
 assert.ok(Math.abs(next.re-A.deltaPredict(prev.re,ref.accumulation,ref.delta))<1e-14);
 assert.ok(Math.abs(next.im-prev.im/ref.delta)<1e-14);
 }
 assert.throws(()=>A.deltaFrame(c.seed,ref,13));
});

test('quartic real and rotated dictionary branches use their own target',()=>{
 const q=dict.classes.find(c=>c.criticalOrder===4),m=q.members.find(m=>m.name==='Quartic');
 for(let k=0;k<3;k++){const angle=2*Math.PI*k/3,rot=x=>[x*Math.cos(angle),x*Math.sin(angle)];
  const end=rot(m.accumulation);
  assert.equal(A.validate('accumulation',cfg(...end,4),{dictionary:dict}).status,'ready');
  for(const p of [2,4,8]){const start=rot(m.superstableParameters[Math.log2(p)]),c=cfg(...start,4);
   const result=A.validate('delta',c,{dictionary:dict});
   assert.equal(result.status,'ready');
   assert.ok(Math.hypot(result.reference.accumulation-end[0],result.reference.accumulationIm-end[1])<1e-12);
   const next=A.deltaFrame(c.seed,result.reference,1);
   assert.ok(Math.hypot(next.re-(end[0]+(start[0]-end[0])/q.delta),next.im-(end[1]+(start[1]-end[1])/q.delta))<1e-12);
  }
  assert.equal(A.validate('delta',cfg(...end,4),{dictionary:dict}).status,'unavailable');
 }
});
test('selected nonprincipal branches retain their own endpoint and require evidence',()=>{
 const q=dict.classes.find(c=>c.criticalOrder===4);
 for(const p of [3,6]){
  const origin=[-.8,.2],point=[-.82,.24],start=cfg(...origin,4),end=cfg(...point,4);
  const init={degree:4,period:p,seed:start.seed};
  const evidence={degree:4,period:p,origin,point,stageCount:6,change:1e-9,scalingHistory:[{alpha:[q.alpha,0],delta:[q.delta,0]},{alpha:[q.alpha,0],delta:[q.delta,0]}]};
  assert.equal(A.validate('delta',start,{dictionary:dict,initialization:init}).status,'unavailable');
  const r=A.validate('delta',start,{dictionary:dict,initialization:init,evidence});
  assert.equal(r.status,'numerical');assert.equal(r.reference.accumulation,point[0]);assert.equal(r.reference.accumulationIm,point[1]);
  assert.equal(A.validate('accumulation',end,{dictionary:dict,evidence}).status,'numerical');
  assert.equal(A.validate('delta',end,{dictionary:dict,evidence}).status,'unavailable');
  assert.equal(A.validate('accumulation',end,{dictionary:dict,evidence:{...evidence,change:1e-2}}).status,'experimental');
  assert.equal(A.validate('delta',start,{dictionary:dict,evidence:{...evidence,scalingHistory:[]}}).status,'experimental');
  assert.equal(A.validate('accumulation',cfg(-.3,.2,4),{dictionary:dict,evidence}).status,'experimental');
 }
});

test('shared higher-order reference supports selected complex branch without promoting provisional data',async()=>{
 const U=require('../../shared/universality/index.js'),data=await U.load(),q=await U.getClass(8,2);assert.ok(q.experimental);
 const origin=[-.95,.15],point=[-.96,.16],evidence={degree:8,period:3,origin,point,stageCount:6,change:1e-9,scalingHistory:Array.from({length:2},()=>({alpha:[q.alpha,0],delta:[q.delta,0]}))};
 const alpha=A.validate('accumulation',cfg(...point,8),{dictionary:data,evidence});assert.equal(alpha.status,'experimental');assert.equal(alpha.reference.alpha,q.alpha);assert.equal(alpha.reference.accumulation,point[0]);
 const delta=A.validate('delta',cfg(...origin,8),{dictionary:data,evidence});assert.equal(delta.status,'experimental');assert.equal(delta.reference.delta,q.delta);assert.equal(delta.reference.accumulationIm,point[1]);
 assert.equal(A.validate('accumulation',cfg(q.members[0].accumulation,0,8),{dictionary:data}).status,'experimental');
 assert.equal(A.validate('complete',cfg(...origin,8),{dictionary:data,evidence}).status,'unavailable');
});

test('odd-degree measured complex branch drives alpha and delta only with matching stable evidence',()=>{
 const origin=[.4,.3],point=[.43,.33],evidence={degree:5,period:6,origin,point,stageCount:5,change:1e-7,scalingHistory:[{alpha:[-2,.2],delta:[4,.5]},{alpha:[-2.05,.21],delta:[4.1,.52]}]};
 const a=A.validate('accumulation',cfg(...point,5),{dictionary:dict,evidence});assert.equal(a.status,'experimental');assert.deepEqual(a.reference.alpha,[-2.05,.21]);
 const d=A.validate('delta',cfg(...origin,5),{dictionary:dict,evidence});assert.equal(d.status,'experimental');assert.deepEqual(d.reference.delta,[4.1,.52]);
 const v=A.deltaFrame({re:origin[0],im:origin[1]},d.reference,1),dx=origin[0]-point[0],dy=origin[1]-point[1],den=4.1**2+.52**2;assert.ok(Math.abs(v.re-point[0]-(dx*4.1+dy*.52)/den)<1e-14);assert.ok(Math.abs(v.im-point[1]-(dy*4.1-dx*.52)/den)<1e-14);
 const cam=A.alphaCamera({w:2,a:0},a.reference.alpha,1);assert.ok(Math.abs(cam.w-2/Math.hypot(...a.reference.alpha))<1e-14);assert.ok(Math.abs(cam.a+Math.atan2(.21,-2.05))<1e-14);
 for(const ev of [null,{...evidence,degree:3},{...evidence,scalingHistory:[]},{...evidence,change:.1}])assert.equal(A.validate('accumulation',cfg(...point,5),{dictionary:dict,evidence:ev}).status,'unavailable');
 assert.equal(A.validate('delta',cfg(...point,5),{dictionary:dict,evidence}).status,'unavailable');assert.equal(A.validate('complete',cfg(...origin,5),{dictionary:dict,evidence}).status,'unavailable');
});

 test('Corn Valley presets distinguish critical order from starting cycle',()=>{
 const original=A.cornReference(dict),quartic=A.cornReference(dict,'quartic'),p3=A.cornReference(dict,'period-3'),sextic=A.cornReference(dict,'sextic');
 assert.equal(original.degree,2);assert.equal(quartic.degree,4);assert.equal(quartic.period,2);assert.equal(quartic.start,-1);
 assert.notEqual(quartic.alpha,original.alpha);assert.notEqual(quartic.delta,original.delta);
 assert.equal(p3.period,3);assert.equal(p3.alpha,original.alpha);assert.equal(p3.delta,original.delta);assert.notEqual(p3.accumulation,original.accumulation);
 assert.equal(sextic.degree,6);assert.equal(sextic.alphaCount,11);assert.notEqual(sextic.alpha,quartic.alpha);
 for(const r of [original,quartic,p3,sextic]){
  let z=0;for(let i=0;i<r.period;i++){z=z**r.degree+r.start;if(i<r.period-1)assert.ok(Math.abs(z)>1e-8);}assert.ok(Math.abs(z)<1e-12);
  assert.deepEqual(A.validate('corn-valley',cfg(r.start,0,r.degree),{dictionary:dict}).reference,r);
  assert.equal(A.validate('corn-valley',cfg(r.start,.01,r.degree),{dictionary:dict}).status,'unavailable');
  const last=A.deltaFrame({re:r.start,im:0},r,12);assert.ok(Math.abs(last.re-r.accumulation)<Math.abs(r.start-r.accumulation));assert.ok(Math.abs(last.re-r.accumulation)>32*Number.EPSILON*Math.abs(r.accumulation));if(r.degree!==6)assert.ok(r.precision.lastPeriod>=4096);
 }
 assert.equal(A.validate('corn-valley-perturbation',cfg(-1,0,4),{dictionary:dict}).status,'unavailable');
 });

 test('variable alpha magnitudes preserve reference phase and replay exact prefixes',()=>{
 const cam={cx:1,cy:2,w:12,a:.2},ref=-2.502907875;
 const first=A.alphaScaledCamera(cam,ref,[2]),second=A.alphaScaledCamera(cam,ref,[2,3]);
 assert.equal(first.w,6);assert.equal(second.w,2);assert.equal(first.cx,0);assert.equal(first.cy,0);
 assert.ok(Math.abs(first.a-(cam.a-Math.PI))<1e-12);assert.ok(Math.abs(second.a-(cam.a-2*Math.PI))<1e-12);
 assert.deepEqual(A.alphaScaledCamera(cam,ref,[2]),first);assert.equal(A.alphaScaledCamera(cam,ref,[]).w,12);
 for(const x of [1,0,NaN,Infinity,-2])assert.throws(()=>A.alphaScaledCamera(cam,ref,[x]));
 assert.ok(Math.abs(A.alphaScaledCamera(cam,ref,[Math.abs(ref),Math.abs(ref)]).w-A.alphaCamera(cam,ref,2).w)<1e-12);
 });

 test('fixed radial fit does not change the outer radius or depend on the experimental magnitude',()=>{const C=require('./corn-valley.js'),ref={alpha:-2.502907875},cam=A.alphaScaledCamera({w:3.6,a:0},ref.alpha,[2,3]),cfg=A.observerConfig({polar:true,logPolar:true,logSpan:Math.log(1000),seed:{re:-1.4,im:0}},cam),fit=C.radialFit(cfg,ref);assert.equal(fit.logOuter,cfg.logOuter);assert.deepEqual(fit.seed,cfg.seed);assert.ok(Math.abs(fit.logSpan-3*Math.log(Math.abs(ref.alpha)))<1e-12);});

 test('alpha observer projection retains coordinate preferences without changing parameter',()=>{const base={seed:{re:-1.4,im:0},juliaPower:2,polar:false,logPolar:false},live={seed:{re:4,im:2},polar:true,logPolar:true,logDomain:'fundamental',logAngleSpan:Math.PI/2,logSpan:4,mode:'sens'};const c=A.alphaObserverConfig(base,live);assert.deepEqual(c.seed,base.seed);assert.equal(c.logDomain,'fundamental');assert.equal(c.logSpan,4);assert.equal(A.alphaObserverSupported({...c,mode:'sens'},-2.5),true);assert.equal(A.alphaObserverSupported({...c,mode:'sens'},[2,1]),false);assert.equal(A.alphaObserverSupported({...c,bottcher:true},-2.5),false);});

test('alpha grid uses fixed physical radii, not screen spacing',()=>{const m=2.5029079987208,s=Math.log(m),outer=2,span=8,phase=.35,lines=A.alphaGridLines(outer,span,m,phase);assert.ok(lines.length>5);for(let j=1;j<lines.length;j++){assert.ok(Math.abs(lines[j-1].logRadius-lines[j].logRadius-s)<1e-12);assert.ok(Math.abs(Math.exp(lines[j-1].logRadius-lines[j].logRadius)-m)<1e-12);}const zoom=A.alphaGridLines(outer-s,span,m,phase),fit=A.alphaGridLines(outer-s,span/2,m,phase);for(const q of fit){const z=zoom.find(x=>x.n===q.n);assert.ok(z);assert.equal(q.logRadius,z.logRadius);assert.ok(Math.abs(q.t-2*z.t)<1e-12);}assert.deepEqual(A.alphaGridLines(outer,span,1,phase),[]);const dense=A.alphaGridLines(outer,span,1.00000001,phase,.01);assert.ok(dense.length<=102);});

test('critical orbit anchor is numerical, independent of the rendered geometry',()=>{const c=cfg(-1.401155189092073),m=Math.abs(A.alphaReference(dict,c).alpha),q=A.alphaOrbitAnchor(c,m);assert.ok(q.anchor>1.3993&&q.anchor<1.3995,JSON.stringify(q));assert.ok(q.window[1]>=6);assert.ok(Math.abs(q.returns[3].radius-.08925937)<1e-7);const pert=A.alphaOrbitAnchor(cfg(-1.401155185356),m);assert.ok(pert.anchor>1.398&&pert.anchor<1.401);assert.match(pert.reason,/drift/);assert.ok(pert.returns.length<q.returns.length);assert.equal(A.alphaOrbitAnchor(cfg(-1),m).anchor,null);const p=A.alphaOrbitAnchor(cfg(-1.7798180758349895),m,3);assert.ok(Math.abs(p.anchor-.1460143)<1e-5);assert.equal(p.returns[3].iterations,24);const lines=A.alphaGridLines(1,8,m,0,0,q.logAnchor);for(const l of lines)assert.ok(Math.abs(l.logRadius-(q.logAnchor-l.n*Math.log(m)))<1e-12);assert.ok(A.alphaOrbitGridLines(1,8,q.returns).length>3);});
