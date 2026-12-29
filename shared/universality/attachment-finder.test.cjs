'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('./attachment-finder.js'),R=require('./return-field.js'),P=require('../../explore/birth-of-structure-lab/cascade-path.js');
const X=R.complex,{C}=X,saved=require('./classes.json'),estimates=require('./cascade-estimates.json').paths;
const album=require('../../explore/julia-album/combinatorial.json').records;
const unit=t=>C(Math.cos(2*Math.PI*t),Math.sin(2*Math.PI*t));
const close=(a,b,tol,note='')=>assert.ok(X.abs(X.sub(a,b))<=tol,note+' '+X.format(a,15)+' vs '+X.format(b,15));
const gcd=(a,b)=>b?gcd(b,a%b):a;

/* Independent evaluation, written without the engine: iterate, multiply 2·…, count returns. */
function orbit(c,d,n){const z=[C(0)];for(let i=0;i<n;i++)z.push(X.add(X.powInt(z[i],d),c));return z;}
function exactPeriod(c,d,N){
  const z=orbit(c,d,N),last=X.abs(z[N]),earlier=Math.min(...z.slice(1,N).map(X.abs),Infinity);
  return last<1e-7&&last<earlier*1e-5;
}
// all period-P centers by Newton from a grid, deflated by comparison only
function centers(d,P0){
  const list=[];for(let i=0;i<=44;i++)for(let j=0;j<=44;j++){const s=A.solveCenter(C(-2+3.4*i/44,-1.4+2.8*j/44),d,P0,.5);if(s&&!list.some(c=>X.abs(X.sub(c,s.c))<1e-7))list.push(s.c);}
  return list;
}
const rotate=(c,d,i)=>X.mul(c,unit(i/(d-1)));

test('Main cardioid: every attachment equals λ/2 − λ²/4',()=>{
  for(const m of [2,3,4,5,6,7,12]){
    const r=A.findAttachments({degree:2,center:C(0),period:1,multiplier:m});
    assert.equal(r.status,'done');assert.equal(r.results.length,Array.from({length:m-1},(_,i)=>i+1).filter(k=>gcd(k,m)===1).length);
    for(const q of r.results){
      const l=unit(q.rotation.k/m);
      close(q.attachment,X.sub(X.scale(l,.5),X.scale(X.mul(l,l),.25)),1e-13);
      assert.equal(q.status,'verified',q.id);assert.ok(exactPeriod(q.childCenter,2,m));
    }
  }
});
test('Degree d main component: every lift solves d·z^(d−1) = λ, c = z − z^d',()=>{
  for(const [d,m] of [[3,2],[3,3],[4,2],[4,3],[5,3],[6,5],[8,4],[12,2]]){
    const r=A.findAttachments({degree:d,center:C(0),period:1,multiplier:m});assert.equal(r.status,'done');
    const expected=[];
    for(let k=1;k<m;k++)if(gcd(k,m)===1)for(let j=0;j<d-1;j++){const z=X.scale(unit((k/m+j)/(d-1)),d**(-1/(d-1)));expected.push({k,j,c:X.sub(z,X.powInt(z,d))});}
    assert.equal(r.results.length,expected.length);
    for(const e of expected){const q=r.results.find(q=>q.rotation.k===e.k&&q.lift===e.j);close(q.attachment,e.c,1e-13,d+' '+q.id);assert.equal(q.status,'verified');assert.ok(exactPeriod(q.childCenter,d,m));}
  }
});
test('Requested table: cascades from every component of the stated period',()=>{
  for(const [d,p,m] of [[2,1,2],[2,1,3],[2,3,2],[2,5,2],[2,3,4],[3,1,3],[3,2,2],[4,1,2],[4,3,3],[5,1,3],[6,2,2],[6,1,5]]){
    const list=centers(d,p);
    // number of period-p components of zᵈ + c, by Möbius inversion of d^(p−1)
    const count={1:1,2:d-1,3:d*d-1,5:d**4-1}[p];assert.equal(list.length,count,d+' '+p);
    for(const c of list){
      const r=A.discoverCascade({degree:d,center:c,period:p,multiplier:m,maxGenerations:3},{maxGenerations:3});
      assert.equal(r.steps.length,3,[d,p,m,X.format(c,8),r.stop.reason].join(' '));
      r.steps.forEach((s,i)=>{
        const N=p*m**i;assert.equal(s.parentPeriod,N);assert.equal(s.childPeriod,N*m);
        assert.ok(exactPeriod(s.childCenter,d,N*m));
        // the parent's multiplier at the attachment, on an orbit converged independently from just inside
        assert.ok(s.residuals.multiplier<1e-8&&s.evidence.rootGap<1e-5);
        assert.deepEqual([s.rotation.k,s.lift],i>1?[r.steps[i-1].rotation.k,r.steps[i-1].lift]:[s.rotation.k,s.lift]);
      });
    }
  }
});
test('Saved cascades are reproduced generation by generation',()=>{
  const list=[...estimates.map(p=>({d:p.d,m:p.m,limit:p.limit,delta:p.delta,centers:p.centers})),
    ...R.buildRegistry(saved).classes.filter(k=>k.id!=='quadratic-tripling-lower').map(k=>({d:k.criticalDegree,m:k.repetition,limit:k.specimens[0].c.value,delta:k.delta.value,centers:R.cascadeCenters(k,k.specimens[0].c.value,{levels:k.levels.max}).rows.map(r=>r.c)}))];
  for(const p of list){
    const r=A.discoverCascade({degree:p.d,center:C(0),period:1,multiplier:p.m});
    p.centers.slice(0,r.centers.length).forEach((c,n)=>close(r.centers[n],c,5e-13,p.d+'×'+p.m+' level '+n));
    assert.equal(r.accumulation.status,'estimated');close(r.accumulation.limit,p.limit,1e-10);
    assert.ok(X.abs(X.sub(r.accumulation.delta,p.delta))<1e-3*X.abs(p.delta));
  }
});
test('The recorded lifts are those of the saved routes, and every saved route keeps its lift',()=>{
  const read={};
  for(const p of estimates.filter(p=>p.d>2)){
    const lifts=p.centers.slice(2,5).map((c,i)=>A.incoming(A.resolveParentComponent({degree:p.d,center:c,period:p.m**(i+2)})));
    for(const q of lifts){assert.equal(q.k,1);assert.equal(q.m,p.m);assert.equal(q.j,lifts[0].j);}
    read[p.d+':'+p.m]=lifts[0].j;
  }
  assert.deepEqual(read,{...A.SAVED_LIFTS});
  for(const k of R.buildRegistry(saved).classes.filter(k=>k.criticalDegree>2))assert.equal(A.firstBranch(k.criticalDegree,2,1).j,(k.criticalDegree-2)/2);
});
test('Mirror and rotated starts give mirror and rotated paths; results are deterministic',()=>{
  const run=(d,p,m,c)=>{A.clearCache();return A.discoverCascade({degree:d,center:c,period:p,multiplier:m},{maxGenerations:3}).centers;};
  for(const [d,p,m,c] of [[2,3,3,C(-.12256116687665,.74486176661974)],[2,4,3,C(-.15652016683376,1.0322471089228)],[4,3,3,centers(4,3).find(c=>c.re>.7&&c.im>.8)],[5,3,2,centers(5,3).find(c=>c.im>.8&&c.re>.5)]]){
    const s=A.solveCenter(c,d,p,1e-3).c,path=run(d,p,m,s);
    assert.deepEqual(run(d,p,m,s),path);
    run(d,p,m,X.conj(s)).forEach((q,i)=>close(q,X.conj(path[i]),1e-12,'mirror'));
    for(let i=1;i<d-1;i++)run(d,p,m,rotate(s,d,i)).forEach((q,n)=>close(q,rotate(path[n],d,i),1e-12,'rotated'));
  }
});
test('A discovered child is a valid start and continues the same path',()=>{
  for(const [d,m] of [[2,2],[2,3],[3,3],[5,2]]){
    const whole=A.discoverCascade({degree:d,center:C(0),period:1,multiplier:m},{maxGenerations:4});
    const rest=A.discoverCascade({degree:d,parameter:whole.centers[2],multiplier:m},{maxGenerations:2});
    assert.equal(rest.basePeriod,m*m);rest.centers.forEach((c,i)=>close(c,whole.centers[i+2],1e-12));
  }
});
test('A parameter anywhere in a bulb finds its exact period and center',()=>{
  const rabbit=C(-.12256116687665,.74486176661974);
  for(const [c,d,p,center] of [[C(-.1,.72),2,3,rabbit],[C(-1.12,.06),2,2,C(-1)],[C(.1,.2),2,1,C(0)],[C(-1.76,0),2,3,C(-1.7548776662466927)],[C(.05,.98),3,2,C(0,1)]]){
    const k=A.resolveParentComponent({degree:d,parameter:c});assert.equal(k.period,p);close(k.center,center,1e-12);
  }
  // a wrong period hint does not decide anything
  assert.equal(A.resolveParentComponent({degree:2,parameter:C(-.1,.72),period:6}).period,3);
});
test('Composite multipliers use primitive roots only',()=>{
  for(const [m,phi] of [[4,2],[6,2],[8,4],[9,6],[12,4]]){
    const r=A.findAttachments({degree:2,parameter:C(-1.7548776662466927),multiplier:m});
    assert.equal(r.results.length,phi);
    for(const q of r.results){assert.equal(q.status,'verified',m+' '+q.id+' '+q.reason);assert.ok(exactPeriod(q.childCenter,2,3*m));}
  }
});
test('Exact period: a lower-period root of f^N(0) = 0 is refused',()=>{
  assert.equal(A.solveCenter(C(-1,1e-9),2,4,.1),null);assert.equal(A.solveCenter(C(1e-9),2,6,.1),null);
  assert.ok(A.solveCenter(C(-1.31),2,4,.1));
});
test('Root and co-roots of primitive components are told apart by external rays',()=>{
  for(const [d,p] of [[3,3],[4,3],[5,3]])for(const c of centers(d,p)){
    const k=A.resolveParentComponent({degree:d,center:c,period:p}),root=A.resolveRoot(k);
    assert.ok(root.kind==='satellite'||root.kind==='primitive',X.format(c,8));
    // the d words are consecutive numerators over d^p − 1
    const n=A.componentWords(k).map(w=>w.reduce((a,x)=>a*d+x,0));n.forEach((x,i)=>assert.equal(x,n[0]+i));
  }
});
test('External angles agree with the Julia Album dictionary of quadratic centers',()=>{
  for(const r of album.filter(r=>r.period>1)){
    const k=A.resolveParentComponent({degree:2,center:r.c,period:r.period});
    const n=A.componentWords(k).map(w=>w.reduce((a,x)=>2*a+x,0));
    assert.deepEqual(n,r.characteristicRays.numerators.map(x=>x*(2**r.period-1)/r.characteristicRays.denominator).sort((a,b)=>a-b),r.id);
  }
});
test('Combinatorial angles agree with rays traced numerically beside the attachment',()=>{
  for(const [d,p,m] of [[2,1,2],[2,1,3],[2,3,2],[3,1,2],[3,1,3],[3,2,2],[4,1,2],[4,1,3],[5,1,2]])for(const c of centers(d,p)){
    const k=A.resolveParentComponent({degree:d,center:c,period:p});
    for(const q of A.enumerateAttachmentCandidates(k,m)){
      const traced=A.traceAttachmentAngles(k,q,A.solveAttachment(k,q)),exact=A.resolveExternalAddress(k,q);
      assert.equal(exact.status,'verified');assert.deepEqual(exact.angles,traced,[d,p,q.id].join(' '));
    }
  }
});
test('Unsupported, unresolved and exhausted cases say so',()=>{
  const f=(input,o)=>A.discoverCascade(input,o);
  assert.equal(f({degree:2,center:C(0),period:1,multiplier:1}).status,'unsupported');
  assert.equal(f({degree:2,center:C(0),period:1,multiplier:2.5}).status,'unsupported');
  assert.equal(f({degree:2.5,center:C(0),period:1,multiplier:2}).status,'unsupported');
  assert.equal(f({degree:2,parameter:C(1,1),multiplier:2}).status,'unresolved');
  assert.equal(f({degree:2,parameter:C(-2),multiplier:2}).status,'unresolved');
  const big=f({degree:2,center:C(0),period:1,multiplier:1000});assert.equal(big.steps.length,1);assert.equal(big.stop.status,'budget');assert.equal(big.steps[0].childPeriod,1000);
  // a period-4000 bulb of the main cardioid is about 5e−11 wide: refused, not approximated
  assert.equal(f({degree:2,center:C(0),period:1,multiplier:4000}).stop.status,'precision');
  // binary64 runs out: a partial, verified path and no invented point
  const deep=f({degree:4,center:C(0),period:1,multiplier:2},{maxGenerations:30});
  assert.equal(deep.stop.status,'precision');assert.ok(deep.steps.length>=8);assert.ok(deep.steps.every(s=>s.status==='verified'));assert.equal(deep.precision,'binary64');
  // without rays the root of a primitive cubic component is unknown: ambiguous, not a guess
  const k=A.resolveParentComponent({degree:3,center:centers(3,3).find(c=>c.im>1.2),period:3});k.root={kind:'unresolved',index:null,reason:'test'};
  assert.equal(A.findNextAttachment(k,2).status,'ambiguous');
});
test('Cancellation, progress and time budget keep the verified part',()=>{
  A.clearCache();let calls=0;const seen=[];
  const r=A.discoverCascade({degree:2,center:C(0),period:1,multiplier:2},{cancelled:()=>++calls>120,onProgress:p=>seen.push(p.stage)});
  assert.equal(r.status,'cancelled');assert.ok(r.steps.length>0&&r.steps.length<12);assert.equal(seen.filter(s=>s==='generation').length,r.steps.length);
  const t=A.discoverCascade({degree:2,center:C(0),period:1,multiplier:2},{deadline:Date.now()-1});assert.equal(t.stop?.status||t.status,'budget');
});
test('An accumulation estimate needs settled ratios',()=>{
  const few=A.discoverCascade({degree:2,center:C(0),period:1,multiplier:2},{maxGenerations:2});
  assert.equal(few.accumulation.status,'unresolved');const path=P.fromDiscovery(few);
  assert.equal(path.limit,null);assert.equal(path.points.at(-1).kind,'center');assert.equal(path.stop,path.points.length-1);
  // Feigenbaum's δ from a period-5 window that no library entry describes
  const r=A.discoverCascade({degree:2,parameter:C(-.504340175446244,.562765761452982),multiplier:2});
  close(r.accumulation.delta,C(4.66920160910299),2e-5);close(r.accumulation.alpha,C(-2.50290787509589),2e-5);
});
test('Paths: saved routes are the fast path, discovered ones follow their internal rays',()=>{
  const options=P.choices(saved,2,estimates),k=(c,p)=>({degree:2,center:c,period:p});
  assert.equal(P.savedRoute(options,k(C(0),1),2).cls.id,'quadratic-doubling');
  assert.equal(P.savedRoute(options,k(C(0),1),3).cls.id,'quadratic-tripling-upper');
  assert.equal(P.savedRoute(options,k(C(-1),2),2).start,1);
  assert.equal(P.savedRoute(options,k(C(-.12256116687665366,-.7448617666197442),3),3).cls.id,'quadratic-tripling-lower');
  assert.equal(P.savedRoute(options,k(C(-1.7548776662466927),3),2),null);assert.equal(P.savedRoute(options,k(C(0),1),7),null);
  const r=A.discoverCascade({degree:2,parameter:C(-1.7548776662466927),multiplier:2}),path=P.fromDiscovery(r,options);
  assert.deepEqual([path.constants.classId,path.constants.evidence,path.constants.alpha.source,path.constants.delta.source],['quadratic-doubling','measured','library','library']);assert.equal(path.points[path.limit].kind,'limit');assert.equal(path.stop,path.limit);assert.equal(path.limit,path.points.length-1);
  for(let i=1;i<path.points.length;i++)assert.ok(path.points[i].length>path.points[i-1].length);
  for(let i=0;i<path.limit;i++){const mid=P.sample(path,i+.5);assert.ok(Math.abs(P.position(path,'length',mid.length)-i-.5)<1e-6);}
  // a halfway point of the first segment really has multiplier modulus < 1 (it is inside the parent)
  const rabbit=P.fromDiscovery(A.discoverCascade({degree:2,center:C(0),period:1,multiplier:7},{maxGenerations:1})),half=P.sample(rabbit,.5).c;
  assert.ok(A.attractingCycle(half,2).period===1);
});

/* Scaling constants: α and δ have separate evidence. */
const window3=()=>A.discoverCascade({degree:2,parameter:C(-1.7548776662466927),multiplier:2});   // doubling in the period-3 window: on no saved route
const doubling=()=>P.choices(saved,2,estimates).find(k=>k.id==='quadratic-doubling');
test('δ agreement without a measured α does not assign the library α',()=>{
  const r=window3(),options=P.choices(saved,2,estimates),k=doubling();
  assert.ok(X.abs(X.sub(r.accumulation.delta,k.delta.value))<1e-4,'δ does agree');
  const p=P.fromDiscovery({...r,accumulation:{...r.accumulation,alpha:null}},options);
  assert.equal(p.constants.classId,null);assert.equal(p.constants.alpha.source,'unavailable');assert.equal(p.constants.alpha.value,null);assert.equal(p.cls.alpha.value,null);assert.ok(p.constants.alpha.reason);
  // δ and the accumulation estimate stay, as measured
  assert.equal(p.constants.delta.source,'measured');assert.deepEqual(p.cls.delta.value,r.accumulation.delta);
  assert.equal(p.points[p.limit].kind,'limit');assert.deepEqual(p.points[p.limit].c,r.accumulation.limit);
});
test('A conflicting measured α keeps the library out, even on a saved route',()=>{
  const wrong=C(-1.7,.4);
  for(const r of [window3(),A.discoverCascade({degree:2,center:C(0),period:1,multiplier:2})]){
    const p=P.fromDiscovery({...r,accumulation:{...r.accumulation,alpha:wrong}},P.choices(saved,2,estimates));
    assert.equal(p.constants.classId,null);assert.deepEqual(p.constants.alpha,{value:wrong,source:'measured'});
    assert.equal(p.constants.delta.source,'measured');assert.notEqual(p.limit,null);
  }
  // agreement in α alone is not enough either
  const r=window3(),p=P.fromDiscovery({...r,accumulation:{...r.accumulation,delta:C(6)}},P.choices(saved,2,estimates));
  assert.equal(p.constants.classId,null);assert.equal(p.constants.alpha.source,'measured');
});
test('Established routes give library α and δ, without needing a measured α',()=>{
  const options=P.choices(saved,2,estimates),k=doubling();
  const built=P.build(k);assert.deepEqual([built.constants.alpha,built.constants.delta],[{value:k.alpha.value,source:'library'},{value:k.delta.value,source:'library'}]);
  const r=A.discoverCascade({degree:2,center:C(0),period:1,multiplier:2});
  for(const accumulation of [r.accumulation,{...r.accumulation,alpha:null},{status:'unresolved',reason:'test'}]){
    const p=P.fromDiscovery({...r,accumulation},options);
    assert.deepEqual([p.constants.classId,p.constants.evidence,p.constants.alpha.source,p.constants.delta.source],['quadratic-doubling','route','library','library']);
    assert.deepEqual(p.cls.alpha.value,k.alpha.value);assert.equal(p.limit===null,accumulation.status!=='estimated','the class does not create an accumulation estimate');
  }
  // the last saved center of an experimental route has no saved successor: identity then rests on the kept branch
  const e=estimates.find(p=>p.d===3&&p.m===3),last=A.discoverCascade({degree:3,center:e.centers[5],period:3**5,multiplier:3});
  assert.equal(P.routeIdentity(P.choices(saved,3,estimates),last).cls.id,'estimated-3-3');
  // same degree and multiplier, other branch: no identity
  const other=A.discoverCascade({degree:2,parameter:C(-.12,-.74),multiplier:4});
  assert.equal(P.routeIdentity(options,other),null);assert.equal(P.routeIdentity(options,window3()),null);
});
test('Measured α needs two successive ratios that agree; a path without a class is labelled measured or unavailable',()=>{
  const r=A.discoverCascade({degree:2,center:C(0),period:1,multiplier:7}),p=P.fromDiscovery(r,P.choices(saved,2,estimates));
  assert.ok(r.accumulation.alphaDrift<=.02);assert.deepEqual([p.constants.classId,p.constants.alpha.source,p.constants.delta.source],[null,'measured','measured']);
  // a real path whose δ has settled while its α has not: α is withheld, δ and the limit are kept
  const early=A.discoverCascade({degree:7,center:C(0),period:1,multiplier:3},{maxGenerations:3}),q=P.fromDiscovery(early);
  assert.equal(early.accumulation.status,'estimated');assert.equal(early.accumulation.alpha,null);
  assert.deepEqual([q.constants.alpha.source,q.constants.delta.source,q.points[q.limit].kind],['unavailable','measured','limit']);
  // centers that converge geometrically to a point with no renormalization: ratios of critical returns never agree
  for(const c of [C(.1,.1),C(-.5,.5),C(-.7,.2)])assert.equal(A.estimateAccumulation([0,1,2,3,4].map(i=>C(c.re+.01/5**i,c.im)),2,1,3).alpha,null);
  const few=P.fromDiscovery(A.discoverCascade({degree:2,center:C(0),period:1,multiplier:60}));
  assert.deepEqual([few.constants.alpha.source,few.constants.delta.source,few.limit],['unavailable','unavailable',null]);
});

test('Fibonacci finds primitive centers and matches the independently saved real route',()=>{
 const ref=saved.mandelbrotPoints.find(x=>x.id==='fibonacci');
 const input=(p,c)=>({period:p,center:C(c)});
 const r=A.discoverFibonacci({degree:2,a:input(1,0),b:input(2,-1)});
 assert.deepEqual(r.periods,[1,2,3,5,8,13,21,34,55,89]);
 assert.ok(r.accumulation&&Math.abs(r.accumulation.limit.re-ref.center.re)<r.accumulation.uncertainty);
 for(let i=0;i<r.centers.length;i++){
  assert.ok(exactPeriod(r.centers[i],2,r.periods[i]),'primitive period '+r.periods[i]);
  if(i>=2)close(r.centers[i],C(Number(ref.action.parameters[i-2])),1e-14);
 }
 const path=P.fromFibonacci(r,ref);
 assert.equal(path.fibonacci.limitSource,'library');
 assert.equal(path.fibonacci.maxLevel,9);
 assert.equal(path.limit,path.points.length-1);
 assert.equal(path.stop,path.limit);
 assert.deepEqual(path.points.at(-1).c,ref.center);
 assert.equal(path.constants.alpha.value,null);
 assert.deepEqual(A.fibonacciLevels(ref.center.re,1,2),r.periods);
 const later=A.discoverFibonacci({degree:2,a:input(3,Number(ref.action.parameters[0])),b:input(5,Number(ref.action.parameters[1]))});
 assert.deepEqual(later.periods,r.periods.slice(2));
 assert.equal(P.fromFibonacci(later,ref).fibonacci.limitSource,'library');
});

test('Fibonacci genuinely searches from two non-main centers and rejects incompatible pairs',()=>{
 const seed=(period,re,im=0)=>({period,center:C(re,im)});
 const a=seed(2,-1),b=seed(4,-1.310702641336833);
 const r=A.discoverFibonacci({degree:2,a,b});
 assert.deepEqual(r.periods,[2,4,6,10,16,26,42,68,110,178]);
 for(let i=0;i<r.periods.length;i++){
  const c=r.centers[i],N=r.periods[i],z=orbit(c,2,N);
  // At the largest return, direct residuals are amplified by the parameter
  // derivative. Check both parameter precision and separation from every earlier return.
  let slope=0;for(let k=0;k<N;k++)slope=2*z[k].re*slope+1;
  assert.ok(X.abs(z[N])<=8*Number.EPSILON*Math.max(1,Math.abs(c.re))*Math.abs(slope),'center precision '+N);
  assert.ok(X.abs(z[N])<1e-3*Math.min(...z.slice(1,N).map(X.abs)),'primitive period '+N);
 }
 const path=P.fromFibonacci(r,saved.mandelbrotPoints.find(x=>x.id==='fibonacci'));
 assert.equal(path.fibonacci.limitSource,'estimated');
 assert.ok(Math.abs(path.points.at(-1).c.re+1.50428716580803)<1e-12);
 assert.equal(path.fibonacci.maxLevel,8);
 for(const [aa,bb,d] of [[seed(1,0),seed(3,-1.754877666246693),2],[b,a,2],[a,seed(4,-1.31,.01),2],[a,b,3]]){
  const bad=A.discoverFibonacci({degree:d,a:aa,b:bb});
  assert.equal(bad.centers.length,0);assert.equal(bad.accumulation,null);
 }
});

test('One Fibonacci seed plus an interval resolves the second center instead of inventing it',()=>{
 const seed=(period,re,im=0)=>({period,center:C(re,im)});
 const ref=saved.mandelbrotPoints.find(x=>x.id==='fibonacci');
 for(const [start,gap,periods,source] of [
   [seed(1,0),1,[1,2,3,5,8,13],'library'],
   [seed(2,-1),2,[2,4,6,10,16,26],'estimated'],
   [seed(3,Number(ref.action.parameters[0])),2,[3,5,8,13,21,34],'library'],
   [seed(3,Number(ref.action.parameters[0])),3,[3,6,9,15,24,39],'estimated'],
 ]){
   const progress=[],r=A.discoverFibonacci({degree:2,start,gap},{onProgress:p=>progress.push(p)});
   assert.deepEqual(r.periods.slice(0,6),periods);
   assert.deepEqual(progress[0],{stage:'seeds',periods:periods.slice(0,2)});
   assert.equal(P.fromFibonacci(r,ref).fibonacci.limitSource,source);
   const explicit=A.discoverFibonacci({degree:2,a:start,b:{period:periods[1],center:r.centers[1]}});
   assert.deepEqual(r.centers,explicit.centers);
 }
 for(const [start,gap] of [[seed(1,0),2],[seed(1,0),0],[seed(1,0),512],[seed(3,-.122561166876654,-.744861766619744),3]]){
   const r=A.discoverFibonacci({degree:2,start,gap});
   assert.equal(r.centers.length,0);assert.equal(r.accumulation,null);
 }
});

test('Attachment client retries a stale worker once, then reports a version mismatch',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'../../explore/birth-of-structure-lab/attachment-client.js'),'utf8');
 for(const recover of [true,false]){
   const workers=[];
   class Worker{
    constructor(url){this.url=String(url);workers.push(this);}
    terminate(){this.terminated=true;}
    postMessage(message){
     const protocol=recover&&workers.length===2?4:3;
     queueMicrotask(()=>this.onmessage({data:{id:message.id,protocol,result:protocol?{status:'verified'}:{status:'unresolved',reason:'Calculation failed: OPS[op] is not a function'}}}));
    }
   }
   const context={window:{},Worker,URL,document:{currentScript:{src:'https://example.com/explore/birth-of-structure-lab/attachment-client.js'}}};
   vm.runInNewContext(source,context);
   const result=await context.window.AttachmentClient.run('fibonacci',{degree:2});
   assert.equal(workers.length,2);assert.ok(workers[0].terminated);
   assert.match(workers[1].url,/fresh=/);
   if(recover)assert.equal(result.status,'verified');
   else{assert.equal(result.status,'unresolved');assert.match(result.reason,/Reload the page/);}
 }
});

test('The worker rejects a mixed-version engine and propagates the fresh URL to its import',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const source=fs.readFileSync(path.join(__dirname,'attachment-worker.js'),'utf8');
 for(const protocol of [undefined,3,4]){
  const replies=[],imports=[],self={location:{href:'https://example.com/shared/universality/attachment-worker.js?v=fibonacci-start-2&fresh=42'},postMessage:x=>replies.push(x)};
  const engine={workerProtocol:protocol,discoverFibonacci:()=>({status:'verified'})};
  vm.runInNewContext(source,{self,URL,AttachmentFinder:engine,importScripts:(...args)=>imports.push(...args)});
  self.onmessage({data:{id:1,op:'fibonacci',input:{},options:{}}});
  assert.match(imports[1],/fresh=42/);
  assert.equal(replies[0].protocol,protocol===4?4:0);
  assert.equal(replies[0].result.status,protocol===4?'verified':'unresolved');
 }
});

test('Golden rotation stays on one component and generates exact tuned ray pairs',()=>{
 const A=require('./attachment-finder.js');
 const S=require('../../explore/birth-of-structure-lab/siegel-pair.js');
 for(const [p,re,im] of [[1,0,0],[2,-1,0],[3,-.122561166876654,.744861766619744],[3,-1.754877666246693,0]]){
  const r=A.discoverGolden({degree:2,period:p,center:{re,im}});
  assert.equal(r.status,'verified');assert.equal(r.period,p);
  assert.ok(r.limit.residual<1e-10&&r.limit.multiplierResidual<1e-8);
  const clock={rule:'golden',degree:2,p,z:r.limit.z,...r.limit.c,level:0,member:'raw'};
  assert.ok(S.validate(clock));assert.equal(S.validate({...clock,re:clock.re+.001}),false);
  const pairs=S.levels(clock);
  assert.deepEqual(pairs.slice(0,3).map(q=>[q.a,q.b]),[[p,2*p],[2*p,3*p],[3*p,5*p]]);
  for(const row of r.rows){
   assert.ok(row.residual<1e-10&&row.multiplierResidual<1e-8);
   assert.equal(row.external.status,'verified');
   const [a,b]=row.external.angles.map(x=>x.split('/').map(BigInt)),D=2n**BigInt(row.period)-1n;
   const u=a[0]*(D/a[1]),v=b[0]*(D/b[1]),shift=2n**BigInt(p),orbit=[u];
   for(let j=1;j<row.denominator;j++)orbit.push(orbit.at(-1)*shift%D);
   assert.equal(new Set(orbit).size,row.denominator);assert.ok(orbit.includes(v));assert.equal(orbit.at(-1)*shift%D,u);
   const sorted=orbit.slice().sort((x,y)=>x<y?-1:1);
   assert.equal((sorted.indexOf(orbit[1])-sorted.indexOf(u)+orbit.length)%orbit.length,row.numerator);
  }
  if(p===1){assert.deepEqual(r.rows.slice(0,4).map(x=>x.external.angles),[['1/3','2/3'],['5/7','6/7'],['21/31','22/31'],['181/255','182/255']]);
   assert.ok(Math.hypot(r.limit.c.re+.3905408702184,r.limit.c.im+.5867879073469687)<1e-13);}
  const row=pairs[2],ReturnMap=require('../../explore/birth-of-structure-lab/return-map.js');
  const a=S.map(clock,row,'A'),b=S.map(clock,row,'B');assert.deepEqual(a.scale,b.scale);
  const run=m=>ReturnMap.create(m.c,m.period,m.scale,2);
  const z={re:.01,im:.02},actual=run(a).step(run(b).step(z)),composed=ReturnMap.create(a.c,a.period+b.period,a.scale,2).step(z);
  assert.ok(Math.hypot(actual.re-composed.re,actual.im-composed.im)<1e-9);
 }
});


test('Satellite sequence solves siblings, normalized landmarks and equally sampled multiplier contours',()=>{
 const r=A.discoverSatellites({degree:2,period:1,center:C(0),denominators:[2,3,4,5,89]});
 assert.deepEqual(r.rows.map(q=>q.status),Array(5).fill('verified'));
 for(const q of r.rows){
  const m=q.n,l=unit(1/m),T=A.satelliteTransform(q.root,q.center);
  close(q.root,X.sub(X.scale(l,.5),X.scale(X.mul(l,l),.25)),1e-12);
  assert.equal(q.period,m);assert.ok(exactPeriod(q.center,2,m));
  close(T.toNormalized(q.root),C(0),1e-12);close(T.toNormalized(q.center),C(1),1e-12);
  close(T.toParameter(q.normalized),q.accumulation,1e-12);
  assert.ok(q.normalizedUncertainty>0);assert.ok(exactPeriod(q.centers[1],2,m*2));
  assert.equal(q.contour.points.length,48);assert.equal(q.contour.radius,.995);assert.ok(q.contour.area>2.8&&q.contour.area<3.5);
  assert.ok(q.steps.every((s,i)=>s.childPeriod===m*2**(i+1)));
 }
 close(r.rows[0].normalized,C(2.604620756),1e-7);
 close(r.rows[4].normalized,C(2.655997445,-.321515310),1e-5);
 assert.equal(r.rows[1].difference.from,2);
 assert.ok(r.rows[1].difference.max>0);
 const mirror=A.discoverSatellites({degree:2,period:1,center:C(0),denominators:[3],side:-1}).rows[0];
 close(mirror.normalized,X.conj(r.rows[1].normalized),1e-7);
 const nested=A.discoverSatellites({degree:2,period:2,center:C(-1),denominators:[2,3]});
 assert.deepEqual(nested.rows.map(q=>q.period),[4,6]);
 assert.ok(nested.rows.every(q=>q.status==='verified'&&q.accumulation));
 assert.equal(A.discoverSatellites({degree:3,period:1,center:C(0),denominators:[2]}).status,'unsupported');
 assert.equal(A.discoverSatellites({degree:2,period:1,center:C(0),denominators:[2,2]}).status,'unsupported');
});

test('Multiplier continuation independently discovers both principal doubling cascades',()=>{
 const M=require('./attachment-multiplier.js');
 for(const [family,c,u,limit,firstRoot] of [['quadratic',0,0,-1.40115518909205,-.75],['joukowski',-1,1,-1.62752770227008,-Math.sqrt(2)],['joukowski',1,-1,1.62752770227008,Math.sqrt(2)]]){
  const result=M.discover({family,center:C(c),period:1,critical:C(u)});
  assert.deepEqual(result.periods,Array.from({length:11},(_,i)=>2**i),result.stop.reason);
  assert.equal(result.accumulation.status,'estimated');
  assert.ok(Math.abs(result.accumulation.limit.re-limit)<1e-10);
  assert.ok(Math.abs(result.accumulation.delta.re-4.669201609)<1e-4);
  assert.ok(Math.abs(result.accumulation.alpha.re+2.502907875)<.002);
  assert.ok(Math.abs(result.steps[0].attachment.re-firstRoot)<1e-11);
  for(const [i,step] of result.steps.entries()){
   const f=M.families[family],p=result.periods[i],j=M.jet(f,step.rootCycle,step.attachment,p);
   assert.ok(X.abs(X.sub(j.w,step.rootCycle))<1e-9);
   assert.ok(X.abs(X.sub(j.A,C(-1)))<1e-6);
   const child=M.jet(f,C(u),result.centers[i+1],2*p),parent=M.jet(f,C(u),result.centers[i+1],p);
   assert.ok(X.abs(X.sub(child.w,C(u)))<1e-7);
   assert.ok(X.abs(child.A)<1e-12);
   assert.ok(X.abs(X.sub(parent.w,C(u)))>1e-8,'primitive doubled period');
  }
  const path=P.fromMultiplier(result);
  assert.equal(path.points.at(-1).kind,'limit');
  assert.equal(path.points[1].label,'1 → 2 attachment · λ=−1');
  assert.deepEqual(P.sample(path,path.limit).c,result.accumulation.limit);
 }
});

test('Multiplier continuation resolves selected bulbs and never substitutes a missing critical orbit',()=>{
 const M=require('./attachment-multiplier.js');
 const k=M.resolve({family:'joukowski',parameter:C(-1.51,.015)});
 assert.equal(k.status,'verified');assert.equal(k.period,2);assert.deepEqual(k.critical,C(1));
 assert.ok(X.abs(X.sub(k.center,C(-1.5)))<1e-10);
 const path=M.discover(k,{maxGenerations:4});
 assert.deepEqual(path.periods,[2,4,8,16,32]);
 assert.equal(M.resolve({family:'joukowski',parameter:C(-1.51,.015),critical:C(-1)}).status,'unresolved');
 const q=M.resolve({family:'quadratic',parameter:C(-.1,.72)});
 assert.equal(q.period,3);
 assert.deepEqual(M.discover(q,{maxGenerations:3}).periods,[3,6,12,24]);
 const short=M.discover({family:'joukowski',center:C(-1),period:1,critical:C(1)},{maxGenerations:1});
 assert.equal(short.accumulation.status,'unresolved');
 assert.equal(P.fromMultiplier(short).limit,null);
});
