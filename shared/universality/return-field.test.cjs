const test=require('node:test'),assert=require('node:assert/strict');
const R=require('./return-field.js'),saved=require('./classes.json'),Legacy=require('./index.js');
const X=R.complex,C=R.C,reg=R.buildRegistry(saved);
const close=(a,b,tol,msg)=>assert.ok(X.abs(X.sub(a,b))<=tol*Math.max(1,X.abs(b)),(msg||'')+' '+X.format(a,14)+' vs '+X.format(b,14));
const dbl=reg.get('quadratic-doubling'),up=reg.get('quadratic-tripling-upper'),low=reg.get('quadratic-tripling-lower');

test('complex multiplication, division and conjugation',()=>{
  const a=C(3,-2),b=C(-1.5,4);
  close(X.mul(a,b),C(3*-1.5+2*4,3*4+2*1.5),1e-15);
  close(X.mul(X.div(a,b),b),a,1e-15,'(a/b)·b');
  close(X.div(C(1,1),C(1e-200,1e-200)),C(1e200,0),1e-15,'tiny denominator');
  close(X.div(C(1e300,1e300),C(1e300,-1e300)),C(0,1),1e-15,'huge operands');
  assert.ok(Number.isNaN(X.div(a,C(0,0)).re),'division by zero is not finite');
  close(X.conj(X.mul(a,b)),X.mul(X.conj(a),X.conj(b)),1e-15,'conj(ab)');
  close(X.powInt(C(0,1),4),C(1,0),1e-15);close(X.powInt(a,-3),X.inv(X.mul(a,X.mul(a,a))),1e-14);
});

test('N = p·mⁿ keeps d, m, p and n distinct',()=>{
  for(const n of [0,1,2,3,4])assert.equal(R.returnTime(dbl,n),2**n);
  for(const n of [0,1,2,3,4])assert.equal(R.returnTime(up,n),3**n);
  assert.equal(dbl.criticalDegree,2);assert.equal(up.criticalDegree,2);assert.equal(up.repetition,3);assert.equal(up.basePeriod,1);
  assert.throws(()=>R.returnTime(up,-1));assert.throws(()=>R.returnTime(up,1.5));
});

test('raw, scale-only and aligned frames for negative real and complex α',()=>{
  const a=C(-2.5,0);
  close(R.frameScale('raw',a,3),C(1),0);
  close(R.frameScale('scale',a,3),C(2.5**-3,0),1e-15);
  close(R.frameScale('aligned',a,3),C((-2.5)**-3,0),1e-15,'negative real α flips orientation at odd n');
  close(R.frameScale('aligned',a,2),C(2.5**-2,0),1e-15);
  const z=up.alpha.value,S=R.frameScale('aligned',z,3),Sm=R.frameScale('scale',z,3);
  close(S,C(X.abs(z)**-3*Math.cos(-3*X.arg(z)),X.abs(z)**-3*Math.sin(-3*X.arg(z))),1e-13,'α^(−n) in polar form');
  assert.equal(Sm.im,0);assert.ok(Math.abs(Sm.re-X.abs(S))<1e-15,'scale-only keeps |S| and drops the rotation');
  assert.ok(Math.abs(X.arg(S))>.1,'the complex rotation is arg S, not zero');
  const D0=C(.3,.4),Dn=C(-.01,.02);
  close(R.nativeFrame('aligned','measured',{D0,Dn,alphaRef:z,n:3}),Dn,0);
  close(R.nativeFrame('raw','measured',{D0,Dn,alphaRef:z,n:3}),D0,0);
  close(R.nativeFrame('aligned','reference',{D0,Dn,alphaRef:z,n:3}),X.mul(D0,S),1e-15);
  const sc=R.nativeFrame('scale','measured',{D0,Dn,alphaRef:z,n:3});assert.ok(Math.abs(X.abs(sc)-X.abs(Dn))<1e-15&&Math.abs(X.arg(sc)-X.arg(D0))<1e-12);
});

function fdLog10(F,u,h=1e-6){const a=F(X.add(u,C(h,0))),b=F(X.sub(u,C(h,0)));return Math.log10(X.abs(X.scale(X.sub(a,b),1/(2*h))));}
test('chain-product derivatives match finite differences off the critical point',()=>{
  const c=up.specimens[0].c.value,u=C(.37,-.21);
  for(const N of [1,3,9]){
    const Z=C(.8,.1),nat=R.sampleNative(c,2,N,Z,u,1e6);assert.equal(nat.flag,R.FLAG.VALID);
    const fd=fdLog10(w=>R.iterateNative(c,2,N,X.mul(Z,w)),u);
    assert.ok(Math.abs(nat.v-(fd-Math.log10(X.abs(Z))))<1e-5,'native N='+N+': '+nat.v+' vs '+fd);
  }
  const pm=R.packModel(up.model,10,2);
  const e=R.evalModel(pm,u),h=1e-6,num=X.scale(X.sub(R.modelValue(pm,X.add(u,C(h,0))),R.modelValue(pm,X.sub(u,C(h,0)))),1/(2*h));
  close(e.dg,num,1e-8,"g'(u)");
  for(const N of [1,3,9]){
    const S=C(.2,-.1),m=R.sampleModel(pm,N,S,u,2);assert.equal(m.flag,R.FLAG.VALID);
    const fd=fdLog10(w=>R.iterateModel(pm,X.mul(S,w),N),u);
    assert.ok(Math.abs(m.v-(fd-Math.log10(X.abs(S))))<1e-5,'model N='+N);
  }
});

test('the fixed-point field is a direct return, not the identity',()=>{
  for(const cls of [dbl,up]){
    const pm=R.packModel(cls.model,10,2),u=C(.31,.17),ref=R.sampleReference(pm,u,2).v;
    for(const n of [1,2,3]){
      const N=R.returnTime(cls,n),al=R.sampleModel(pm,N,R.frameScale('aligned',cls.alpha.value,n),u,2),raw=R.sampleModel(pm,N,C(1),u,2);
      assert.equal(al.flag,R.FLAG.VALID);
      assert.notEqual(al.v,ref,cls.id+' aligned value must come from iterating g^N, not from the identity');
      assert.ok(Math.abs(al.v-ref)<.01,cls.id+' aligned g^N approximately stabilizes: '+al.v+' vs '+ref);
      if(raw.flag===R.FLAG.VALID)assert.ok(Math.abs(raw.v-ref)>.05,cls.id+' raw view evolves');
    }
  }
});

test('g(0) = 1 and the fixed-point residual on a safe common domain',()=>{
  for(const [cls,limit] of [[dbl,1e-3],[up,2e-3]]){
    for(const T of cls.model.truncations){
      const r=R.fixedPointResidual(cls,T,cls.alpha.value);
      close(r.g0,C(1),0,'g(0)');assert.ok(r.coverage>.9&&r.coverage<=1);assert.ok(Number.isFinite(r.sup)&&r.sup>0);
      if(T===10)assert.ok(r.sup<limit,cls.id+' sup '+r.sup);
    }
    const small=R.fixedPointResidual(cls,10,cls.alpha.value,{radius:3});assert.ok(small.coverage<1,'points leaving the guard are excluded, not extrapolated');
  }
  // the model-implied α is reported, never used to claim an independent extraction
  close(R.impliedAlpha(dbl,10),dbl.alpha.value,1e-5);
});

test('independent native ratios and the reported convention check',()=>{
  const rows=R.nativeScales(dbl,dbl.specimens[0].c.value,8);
  rows.forEach((r,n)=>{assert.equal(r.N,2**n);assert.ok(r.ok);});
  close(rows[1].alpha,X.div(rows[0].D,rows[1].D),0);
  close(rows[8].alpha,dbl.alpha.value,1e-6,'doubling αₙ → α');
  assert.equal(R.conventionCheck(dbl,dbl.specimens[0].c.value).status,'consistent');
  // Reviewed convention: conjugate the supplied alpha AND model to match upper z²+c.
  const ck=R.conventionCheck(up,up.specimens[0].c.value);
  assert.equal(ck.status,'consistent',ck.detail);assert.ok(ck.relativeGap<1e-4);
  assert.ok(up.alpha.value.im<0 && R.impliedAlpha(up,10).im<0 && up.delta.value.im>0);
});

test('lower tripling is the exact conjugate of the upper class',()=>{
  assert.equal(low.derivedFrom.transform,'complex-conjugate');
  close(low.specimens[0].c.value,X.conj(up.specimens[0].c.value),0);
  const pt=saved.mandelbrotPoints.find(p=>p.id==='tripling-lower');close(low.specimens[0].c.value,C(pt.center.re,pt.center.im),0);
  close(low.alpha.value,X.conj(up.alpha.value),0);close(low.delta.value,X.conj(up.delta.value),0);
  low.model.coefficients.forEach((q,i)=>close(q.value,X.conj(up.model.coefficients[i].value),0));
  assert.equal(R.conventionCheck(low,low.specimens[0].c.value).status,'consistent');
});

test('guard, critical and non-finite masks are explicit',()=>{
  const pm=R.packModel(up.model,10,2),c=up.specimens[0].c.value;
  assert.deepEqual(R.sampleModel(pm,3,C(1),C(5,0),2),{v:NaN,flag:R.FLAG.GUARD});
  assert.deepEqual(R.sampleModel(pm,3,C(1),C(0,0),2),{v:R.FLOOR,flag:R.FLAG.CRITICAL});
  assert.equal(R.sampleModel(pm,3,C(1),C(NaN,0),2).flag,R.FLAG.NONFINITE);
  assert.deepEqual(R.sampleNative(c,2,9,C(1),C(0,0),2),{v:R.FLOOR,flag:R.FLAG.CRITICAL});
  assert.equal(R.sampleNative(c,2,9,C(1),C(3,0),2).flag,R.FLAG.GUARD);
  assert.equal(R.sampleNative(c,2,9,C(1),C(Infinity,0),2).flag,R.FLAG.NONFINITE);
  const v=new Float32Array([1,2,NaN,4]),fv=new Uint8Array([0,0,2,0]),w=new Float32Array([1,2,3,NaN]),fw=new Uint8Array([0,0,0,3]);
  const cmp=R.compareFields(v,fv,w,fw);assert.equal(cmp.common,2);assert.equal(cmp.rms,0);assert.equal(cmp.coverage,.5);
});

test('δ is measured from validated superstable centers, with precision failure reported',()=>{
  const d=R.measureDelta(dbl,dbl.specimens[0].c.value,{levels:10});
  assert.equal(d.failure,null);assert.ok(Math.abs(d.measured.re-4.6692)<1e-4&&d.measured.im===0,X.format(d.measured));
  for(const r of d.rows.slice(1)){assert.ok(r.valid&&r.residual<1e-11&&r.minDivisor>1e-8);}
  const t=R.measureDelta(up,up.specimens[0].c.value,{levels:6});
  assert.equal(t.failure,null);close(t.measured,up.delta.value,1e-4,'tripling δ');
  assert.ok(Math.abs(t.rows[1].c.re+.1225611668766536)<1e-12,'c₁ is the period-3 (rabbit) center, a cascade member, not the class');
  // the reference δ is only a seed: a deliberately poor seed reaches the same validated roots
  const s=R.measureDelta(up,up.specimens[0].c.value,{levels:5,seedDelta:X.conj(up.delta.value)});
  for(let n=1;n<=5;n++)close(s.rows[n].c,t.rows[n].c,1e-12);
  const deep=R.measureDelta(dbl,dbl.specimens[0].c.value,{levels:20});
  assert.ok(deep.failure&&/Precision limit|did not converge/.test(deep.failure),deep.failure);
  assert.ok(deep.rows.at(-1).failure&&!deep.rows.at(-1).valid);assert.ok(Number.isFinite(deep.measured.re));
});

test('registry: stable ids, readiness flags, periodic centers rejected',()=>{
  assert.deepEqual(reg.classes.map(c=>c.id),['quadratic-doubling','quadratic-tripling-upper','quadratic-tripling-lower','quartic-doubling','sextic-doubling']);
  for(const c of reg.classes){assert.ok(R.READINESS.includes(c.readiness));if(c.readiness!=='supported')assert.ok(c.reason.length>20);}
  assert.equal(reg.get('quartic-doubling').readiness,'browse-only');assert.equal(reg.get('sextic-doubling').readiness,'browse-only');
  assert.equal(reg.forAlbumRecord('d2-p2').cls.id,'quadratic-doubling');assert.equal(reg.forAlbumRecord('d2-p3-upper').cls.id,'quadratic-tripling-upper');assert.equal(reg.forAlbumRecord('d4-p2').cls.readiness,'browse-only');
  const rabbit={...up.specimens[0],c:{value:C(-.1225611668766536,.7448617666197442)}};
  const v=R.validateSpecimen(up,rabbit);assert.equal(v.ok,false);assert.match(v.reason,/period-3 center/);
  assert.equal(R.validateSpecimen(up,up.specimens[0]).ok,true);
  const bad=JSON.parse(JSON.stringify(saved));bad.returnClasses[3].reason='';assert.throws(()=>R.buildRegistry(bad),/reason/);
  const bad2=JSON.parse(JSON.stringify(saved));bad2.returnClasses[0].basePeriod=2;assert.throws(()=>R.buildRegistry(bad2),/base period/);
  const bad3=JSON.parse(JSON.stringify(saved));bad3.returnClasses[1].model.coefficients[0].re=.9;assert.throws(()=>R.buildRegistry(bad3),/g\(0\)=1/);
});

test('legacy dictionary consumers are unchanged',async()=>{
  for(const c of saved.classes)assert.equal(typeof c.alpha,'number');
  const data=await Legacy.load();assert.ok(data.classes.some(c=>c.id==='real-doubling-2'));
  assert.equal((await Legacy.getScaling(2)).alpha,saved.classes[0].alpha);
  close(dbl.alpha.value,C(saved.classes[0].alpha,0),0);
  dbl.model.coefficients.forEach((q,i)=>assert.equal(q.value.re,saved.classes[0].function.coefficients[i].value));
  assert.equal(saved.schemaVersion,1);assert.equal(saved.returnClassesVersion,1);
});

test('upper native and model aligned fields agree without a reflection',()=>{
  const u=C(.31,.17), n=4, D=R.nativeScales(up,up.specimens[0].c.value,n)[n].D;
  const pm=R.packModel(up.model,10,2), N=R.returnTime(up,n);
  const a=R.sampleNative(up.specimens[0].c.value,2,N,D,u,2), b=R.sampleReference(pm,u,2);
  assert.equal(a.flag,R.FLAG.VALID);assert.equal(b.flag,R.FLAG.VALID);
  assert.ok(Math.abs(a.v-b.v)<.01, a.v+' vs '+b.v);
  const reflected=R.sampleReference(pm,X.conj(u),2);
  assert.ok(Math.abs(a.v-b.v)<Math.abs(a.v-reflected.v));
});

test('Library paths use saved pairs, primitive centers and a separate continuation',()=>{
 const P=require('../../explore/birth-of-structure-lab/cascade-path.js');
 assert.deepEqual(P.choices(saved,3),[]);
 const paths=[2,4,6].flatMap(d=>P.choices(saved,d).map(k=>P.build(k)));
 assert.equal(paths.length,5);
 for(const path of paths){
  const {cls,points,limit}=path;
  assert.equal(points[limit].c,cls.specimens[0].c.value);
  assert.equal(limit,points.length-1);assert.equal(path.stop,limit);
  assert.equal(points.filter(p=>p.kind==='fork').length,cls.levels.max);
  assert.ok(path.rows.every(r=>r.valid&&!r.delta));
  assert.equal(P.build(cls,1).points[0].n,1);
  for(let i=0;i<points.length-1;i++){
   const mid=P.sample(path,i+.5);
   assert.ok(Math.abs(P.position(path,'length',mid.length)-i-.5)<1e-8);
  }
 }
 const [real,upper,lower]=paths;
 close(real.points[1].c,C(-.75),1e-10);
 close(upper.points[1].c,C(-.125,3*Math.sqrt(3)/8),1e-10);
 upper.points.forEach((p,i)=>close(lower.points[i].c,X.conj(p.c),1e-10));
});

test('Experimental routes have primitive centers and resolved attachment points',()=>{
 const P=require('../../explore/birth-of-structure-lab/cascade-path.js');
 const extra=require('./cascade-estimates.json').paths;
 for(const p of extra){
  const cls=P.choices(saved,p.d,extra).find(k=>k.repetition===p.m);
  const path=P.build(cls);
  assert.equal(path.points.filter(q=>q.kind==='fork').length,5);
  for(const {N,c} of path.rows.slice(1)){
   let z=C(0),min=1;
   for(let j=1;j<=N;j++){
    z=X.add(X.powInt(z,p.d),c);
    if(j<N)min=Math.min(min,X.abs(z));
   }
   assert.ok(X.abs(z)<min*1e-6);
  }
 }
});
