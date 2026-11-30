const test=require('node:test'),assert=require('node:assert/strict');
const M=require('./corn-valley.js'),A=require('./expedition-actions.js');
test('coupled frame uses shared signed alpha and delta actions; alpha control fixes parameter',()=>{
 const seed={re:-1,im:0},ref={alpha:-2.5,delta:4.67,accumulation:-1.4,accumulationIm:0},camera={cx:0,cy:0,w:1,a:0};
 const a=M.frame(A,seed,ref,camera,2,'coupled'),b=M.frame(A,seed,ref,camera,2,'alpha');
 assert.deepEqual(a.camera,A.alphaCamera(camera,ref.alpha,2));assert.deepEqual(a.parameter,A.deltaFrame(seed,ref,2));assert.deepEqual(b.parameter,{re:-1.4,im:0});assert.deepEqual(a.camera,b.camera);
 assert.ok(Math.abs(M.fold(.9-Math.PI,Math.PI/2)-.9)<1e-12);
});
function field(dx=0,du=0){const W=360,H=360,angleSpan=Math.PI/2,outer=0,span=2,T=new Uint16Array(W*H),S=new Float64Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const a=(x+.5)/W*angleSpan-dx,u=outer-(y+.5)/H*span-du,i=y*W+x;
 S[i]=Math.exp(-((a-.7)**2/.005+(u+.8)**2/.011))*10+3*Math.sin(15*a+12*u)+a*a+u*u;
 if(a>.67&&a<.72&&u>-.85&&u<-.79)T[i]=65535;
 }return {W,H,T,S,angleSpan,outer,span};}
test('profile records masked and exterior samples, and matcher detects synthetic displacement',()=>{
 const a=field(),b=field(.05,-.08),obs=M.observe(a,.7,-.8),m=M.find(b,obs.patch,.7,-.8);
 assert.equal(obs.profile.length,41);assert.ok(obs.patch.some(p=>p?.inside));assert.ok(obs.patch.some(p=>p?.s!==null&&p?.s!==undefined));
 assert.ok(m);assert.ok(Math.abs(m.theta-.75)<.04);assert.ok(Math.abs(m.u+.88)<.06);assert.ok(m.score>.8);
});
test('flat or missing field is not a reliable match',()=>{
 const a=field();a.S.fill(0);assert.equal(M.find(a,M.patch(a,.7,-.8),.7,-.8),null);
 assert.equal(M.point(a,-.2,-.8),null);
});

test('twelve delta then five alpha: fixed width in delta, fixed parameter in alpha, deterministic reverse',()=>{
 const seed={re:-1,im:0},reference={alpha:-2.5029079,delta:4.6692016,accumulation:-1.401155189,accumulationIm:0},camera={cx:0,cy:0,w:2.26,a:Math.PI/4};
 const frames=Array.from({length:M.TOTAL+1},(_,i)=>M.sequenceFrame(A,seed,reference,camera,i));
 assert.equal(M.TOTAL,18);for(let i=0;i<=M.DELTA_COUNT;i++)assert.equal(frames[i].camera.w,camera.w);
 for(let i=M.DELTA_COUNT+1;i<M.TOTAL;i++){assert.deepEqual(frames[i].parameter,frames[M.DELTA_COUNT].parameter);assert.equal(frames[i].alphaStep,i-M.DELTA_COUNT);}
 assert.equal(frames[M.DELTA_COUNT].deltaStep,M.DELTA_COUNT);assert.equal(frames[M.TOTAL-1].camera.w,camera.w/Math.abs(reference.alpha)**5);
 assert.deepEqual(M.sequenceFrame(A,seed,reference,camera,M.TOTAL-2),frames[M.TOTAL-2]);
});
test('final radial fit preserves the mathematical endpoint and outer radius; reverse restores original span',()=>{
 const seed={re:-1,im:0},ref={alpha:-2.5029079,delta:4.6692016,accumulation:-1.401155189},camera={cx:0,cy:0,w:2.26,a:Math.PI/4};
 const a=M.sequenceFrame(A,seed,ref,camera,M.TOTAL-1),b=M.sequenceFrame(A,seed,ref,camera,M.TOTAL);
 assert.equal(b.stage,'radial-fit');assert.equal(b.alphaStep,5);assert.deepEqual(b.parameter,a.parameter);assert.deepEqual(b.camera,a.camera);
 const cfg={polar:true,logPolar:true,bottcher:false,logSpan:Math.log(1000),logOuter:Math.log(a.camera.w/2),logAngleSpan:Math.PI/2,mode:'sens',palette:'classic',seed:a.parameter};
 const fit=M.radialFit(cfg,ref);assert.equal(fit.logSpan,3*Math.log(Math.abs(ref.alpha)));assert.deepEqual({...fit,logSpan:cfg.logSpan},cfg);assert.equal(cfg.logSpan,Math.log(1000));
 assert.deepEqual(M.radialFit(fit,ref),fit);assert.deepEqual(M.radialFit({...cfg,logSpan:1},ref),{...cfg,logSpan:1});assert.deepEqual(M.radialFit({...cfg,logPolar:false},ref),{...cfg,logPolar:false});
 assert.deepEqual(M.sequenceFrame(A,seed,ref,camera,M.TOTAL-1),a);
});

test('perturbation starts at the same endpoint and actions are independent',()=>{
 const seed={re:-1,im:0},ref={alpha:-2.5029079,delta:4.6692016,accumulation:-1.401155189},camera={cx:0,cy:0,w:2.26,a:Math.PI/4};
 const base=M.perturbationStart(A,seed,ref,camera),end=M.sequenceFrame(A,seed,ref,camera,M.TOTAL);assert.deepEqual(base.parameter,end.parameter);assert.deepEqual(base.camera,end.camera);assert.equal(base.fitted,true);
 const a=M.perturbationFrame(A,base,ref,'alpha'),d=M.perturbationFrame(A,a,ref,'delta'),f=M.perturbationFrame(A,d,ref,'radial-fit');assert.deepEqual(a.parameter,base.parameter);assert.equal(a.alphaStep,6);assert.deepEqual(d.camera,a.camera);assert.equal(d.deltaStep,M.DELTA_COUNT+1);assert.notEqual(d.parameter.re,a.parameter.re);assert.deepEqual(f.camera,d.camera);assert.deepEqual(f.parameter,d.parameter);assert.deepEqual(M.perturbationFrame(A,M.perturbationFrame(A,base,ref,'delta'),ref,'alpha').parameter,d.parameter);assert.equal(base.deltaStep,M.DELTA_COUNT);assert.throws(()=>M.perturbationFrame(A,{...base,parameter:{re:ref.accumulation,im:0}},ref,'delta'),/precision/);
});


test('manual stem chart rotation is orthonormal and reversible, including vertical lines',()=>{
 for(const [p,q] of [[{x:3,y:7},{x:9,y:1}],[{x:3,y:7},{x:3,y:0}],[{x:1,y:1},{x:8,y:1}]]){
  const a=M.axisFrame(p,q),end=M.axisTo(a,q.x,q.y);
  assert.ok(Math.abs(end.x)<1e-12);assert.ok(Math.abs(end.y-a.L)<1e-12);
  const z={x:15,y:25},t=M.axisTo(a,z.x,z.y),v=M.axisFrom(a,t.x,t.y);
  assert.ok(Math.hypot(v.x-z.x,v.y-z.y)<1e-12);
  assert.ok(Math.abs(Math.hypot(t.x,t.y)-Math.hypot(z.x-p.x,z.y-p.y))<1e-12);
  const b=M.axisBounds(a,30,40);
  for(const [x,y] of [[0,0],[30,0],[0,40],[30,40]]){const c=M.axisTo(a,x,y);assert.ok(c.x>=b.minX&&c.x<=b.maxX&&c.y>=b.minY&&c.y<=b.maxY);}
 }
 assert.throws(()=>M.axisFrame({x:1,y:1},{x:1,y:1}),/distinct/);
 for(const y of [-10,-1,0,1,10])assert.ok(Math.abs(M.axisUnlog(M.axisLog(y,2),2)-y)<1e-12);
});
test('reflection compares raw values only on shared coverage and separates mask mismatch',()=>{
 const W=40,H=40,T=new Uint16Array(W*H),S=new Float64Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;S[i]=Math.abs(x+.5-20)+y;T[i]=Math.abs(x+.5-20)<4?65535:0;}
 const g={W,H,T,S,width:W,height:H},a=M.axisFrame({x:20,y:40},{x:20,y:0}),b=M.axisBounds(a,W,H);
 const perfect=M.axisCompare(g,a,b,40);assert.equal(perfect.coverage,1);assert.equal(perfect.maskError,0);assert.equal(perfect.fieldError,0);assert.ok(perfect.exteriorPairs>0);
 const shifted=M.axisFrame({x:16,y:40},{x:16,y:0}),m=M.axisCompare(g,shifted,M.axisBounds(shifted,W,H),40);
 assert.ok(m.coverage<1&&m.maskError>0&&m.fieldError>0);
 assert.equal(M.axisSample(g,-1,10),null);
 T.fill(65535);assert.equal(M.axisCompare(g,a,b,40).fieldError,null);
});


test('fixed central grid defines the inverse of the exact rotated and translated chart',()=>{
 const w=380,h=800;
 for(const t of [0,.7,-1.2,Math.PI])for(const [dx,dy] of [[0,0],[15,-90],[-83,30]]){
  const a=M.axisFromAlignment(w,h,t,dx,dy),c=Math.cos(t),s=Math.sin(t);
  for(const [x,y] of [[0,0],[w,h],[37,81]]){
   const q=M.axisTo(a,x,y),u=x-w/2,v=y-h/2;
   assert.ok(Math.abs(q.x-(c*u-s*v+dx))<1e-10);
   assert.ok(Math.abs(q.y-(-s*u-c*v-dy))<1e-10);
  }
 }
});

 test('degree-specific alpha depths stay within the conservative log-radius precision budget',()=>{
 const dict=require('../../shared/universality/classes.json');
 for(const [scenario,n] of [['original',5],['quartic',9],['sextic',11],['period-3',5]]){
 const ref=A.cornReference(dict,scenario),camera={cx:0,cy:0,w:2.26,a:Math.PI/(2*ref.degree)},plan=M.precisionPlan(ref,camera),seed={re:ref.start,im:0};
 assert.equal(M.alphaCount(ref),n);assert.equal(plan.alphaCount,n);assert.ok(plan.maxAlpha>=n);assert.ok(plan.span>=3*Math.log(Math.abs(ref.alpha)));
 const end=M.sequenceFrame(A,seed,ref,camera,M.totalSteps(ref)),before=M.sequenceFrame(A,seed,ref,camera,M.totalSteps(ref)-1);
 assert.equal(end.alphaStep,n);assert.equal(end.deltaStep,12);assert.equal(end.stage,'radial-fit');assert.deepEqual(end.camera,before.camera);assert.deepEqual(end.parameter,before.parameter);
 assert.ok(Math.abs(end.camera.w-camera.w/Math.abs(ref.alpha)**n)<1e-12);
 assert.ok(Math.abs(end.camera.a-(camera.a-n*Math.PI))<1e-12);
 const inner=Math.exp(Math.log(end.camera.w/2)-plan.span);assert.ok(inner**ref.degree>=64*Number.EPSILON*Math.max(Math.abs(ref.start),Math.abs(ref.accumulation)));
 assert.throws(()=>M.sequenceFrame(A,seed,ref,camera,M.totalSteps(ref)+1),/checkpoint/);
 }
 });
