/* Shared return-field mathematics for the Universality view (Julia Album + Universal Lab).
   No DOM. One class registry, read from classes.json (returnClasses), with complex-safe helpers.

   Notation (kept distinct on purpose):
     d  critical degree        f_c(z) = z^d + c, critical point 0
     m  repetition factor      2 = doubling, 3 = tripling
     p  base return period     (only p = 1 is supported here)
     n  cascade level          N = p·mⁿ iterations per return
   Native specimen:  Dₙ = f_c^N(0),  measured αₙ = Dₙ₋₁ / Dₙ (complex division),
                     Gₙ(u) = f_c^N(Dₙu)/Dₙ, Gₙ(0) = 1,  Gₙ'(u) = (f^N)'(Dₙu).
   Fixed-point model: g(0) = 1, g(u) = α·g^m(u/α) (validation identity only),
                     field (g^N)'(S·u) by direct iteration and a chain product of g'.
   Native and model fields are different data sources; nothing here substitutes one for the other. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalityReturnField=api;})(typeof globalThis!=='undefined'?globalThis:self,()=>{
'use strict';

/* ---------- complex helpers ---------- */
const C=(re,im=0)=>({re,im});
const add=(a,b)=>C(a.re+b.re,a.im+b.im);
const sub=(a,b)=>C(a.re-b.re,a.im-b.im);
const mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re);
const scale=(a,k)=>C(a.re*k,a.im*k);
const conj=a=>C(a.re,-a.im);
const abs=a=>Math.hypot(a.re,a.im);
const arg=a=>Math.atan2(a.im,a.re);
const isFiniteC=a=>!!a&&Number.isFinite(a.re)&&Number.isFinite(a.im);
/* Smith's algorithm: no overflow for large or tiny denominators. */
function div(a,b){
  if(b.re===0&&b.im===0) return C(NaN,NaN);
  if(Math.abs(b.re)>=Math.abs(b.im)){const r=b.im/b.re,t=b.re+b.im*r;return C((a.re+a.im*r)/t,(a.im-a.re*r)/t);}
  const r=b.re/b.im,t=b.re*r+b.im;return C((a.re*r+a.im)/t,(a.im*r-a.re)/t);
}
const inv=a=>div(C(1),a);
function powInt(a,k){
  if(!Number.isInteger(k)) throw new RangeError('Integer power required');
  if(k<0) return inv(powInt(a,-k));
  let r=C(1),b=a;while(k){if(k&1)r=mul(r,b);b=mul(b,b);k>>=1;}return r;
}
const fromJSON=v=>typeof v==='number'?C(v,0):C(+v.re,+(v.im||0));
const toJSON=a=>({re:a.re,im:a.im});
function format(a,digits=10){
  if(!isFiniteC(a)) return 'not finite';
  const r=+a.re.toPrecision(digits),i=+Math.abs(a.im).toPrecision(digits);
  return a.im===0?String(r):r+(a.im<0?' − ':' + ')+i+'i';
}
const complex={C,add,sub,mul,div,inv,scale,conj,abs,arg,powInt,isFinite:isFiniteC,fromJSON,toJSON,format};

/* ---------- registry ---------- */
const READINESS=Object.freeze(['supported','browse-only']);
function legacyClass(saved,id){const c=saved.classes.find(x=>x.id===id);if(!c)throw Error('Unknown legacy class '+id);return c;}
function point(saved,id){const p=(saved.mandelbrotPoints||[]).find(x=>x.id===id);if(!p)throw Error('Unknown Mandelbrot point '+id);return p;}
function resolveAlpha(saved,a){
  if(a.legacyClass){const c=legacyClass(saved,a.legacyClass);if(typeof c.alpha!=='number')throw Error('Legacy alpha must stay numeric');return {value:C(c.alpha,0),provenance:a.provenance,source:'classes.json → '+a.legacyClass+'.alpha'};}
  return {value:fromJSON(a),provenance:a.provenance,source:'classes.json → returnClasses'};
}
function resolveDelta(saved,a){
  if(a.mandelbrotPoint){const p=point(saved,a.mandelbrotPoint);return {value:C(p.action.re,p.action.im||0),provenance:a.provenance,source:'classes.json → mandelbrotPoints.'+a.mandelbrotPoint+'.action'};}
  if(a.legacyClass){const c=legacyClass(saved,a.legacyClass);return {value:C(c.delta,0),provenance:a.provenance,source:'classes.json → '+a.legacyClass+'.delta'};}
  return {value:fromJSON(a),provenance:a.provenance,source:'classes.json → returnClasses'};
}
function resolveModel(saved,m,d){
  let coefficients;
  if(m.legacyClass) coefficients=legacyClass(saved,m.legacyClass).function.coefficients.map(q=>({power:q.power,value:C(q.value,0)}));
  else coefficients=m.coefficients.map(q=>({power:q.power,value:C(q.re,q.im||0)}));
  if(!coefficients.length||coefficients[0].power!==0||coefficients[0].value.re!==1||coefficients[0].value.im!==0) throw Error('Model must satisfy g(0)=1');
  coefficients.forEach((q,i)=>{if(q.power!==i*d||!isFiniteC(q.value))throw Error('Model powers must be 0, d, 2d, …');});
  const maxPower=coefficients[coefficients.length-1].power;
  const truncations=(m.truncations||[maxPower]).filter(t=>t<=maxPower&&t%d===0);
  return {coefficients,maxPower,truncations,guardRadius:m.guardRadius||2,certified:!!m.certified,provenance:m.provenance,source:m.legacyClass?'classes.json → '+m.legacyClass+'.function':'classes.json → returnClasses'};
}
function resolveParameter(saved,c){
  if(c.mandelbrotPoint){const p=point(saved,c.mandelbrotPoint);return {value:C(p.center.re,p.center.im),uncertainty:p.centerUncertainty,source:'mandelbrotPoints.'+c.mandelbrotPoint};}
  if(c.legacyClass){const m=legacyClass(saved,c.legacyClass).members.find(x=>x.name===c.member);if(!m)throw Error('Unknown member '+c.member);return {value:C(m.accumulation,0),uncertainty:null,source:c.legacyClass+' · '+c.member};}
  return {value:fromJSON(c),uncertainty:c.uncertainty??null,source:'returnClasses'};
}
function conjugateClass(base,spec){
  return {...base,id:spec.id,name:spec.name,derivedFrom:{class:base.id,transform:'complex-conjugate',note:'Exact conjugation of c, α, δ and every model coefficient; nothing re-fitted.'},
    alpha:{...base.alpha,value:conj(base.alpha.value),source:'conjugate of '+base.id},
    delta:{...base.delta,value:conj(base.delta.value),source:'conjugate of '+base.id},
    model:{...base.model,coefficients:base.model.coefficients.map(q=>({power:q.power,value:conj(q.value)})),source:'conjugate of '+base.id},
    specimens:spec.specimens.map(s=>{const from=base.specimens.find(x=>x.id===s.derivedFrom);if(!from)throw Error('Unknown base specimen '+s.derivedFrom);
      return {...from,id:s.id,name:s.name,albumRecordId:s.albumRecordId||null,mandelbrotPointId:s.mandelbrotPointId||null,c:{...from.c,value:conj(from.c.value),source:'conjugate of '+from.id}};}),
    notes:spec.notes||base.notes,convention:spec.convention||base.convention};
}
function buildRegistry(saved){
  if(saved?.schemaVersion!==1||!Array.isArray(saved.classes)) throw Error('Unsupported universality schema');
  if(!Array.isArray(saved.returnClasses)) throw Error('Missing returnClasses registry');
  const classes=[];
  for(const e of saved.returnClasses){
    if(!/^[a-z0-9-]+$/.test(e.id)||classes.some(c=>c.id===e.id)) throw Error('Missing or duplicate class id '+e.id);
    if(e.derivedFrom){const base=classes.find(c=>c.id===e.derivedFrom.class);if(!base||e.derivedFrom.transform!=='complex-conjugate')throw Error('Unsupported derivation for '+e.id);
      classes.push(Object.freeze({...conjugateClass(base,e),readiness:e.readiness||base.readiness,reason:e.reason||null}));continue;}
    const d=e.criticalDegree,m=e.repetition,p=e.basePeriod;
    if(![d,m,p].every(Number.isInteger)||d<2||m<2||p<1) throw Error('Invalid d, m, p for '+e.id);
    if(!READINESS.includes(e.readiness)) throw Error('Unknown readiness for '+e.id);
    if(e.readiness==='supported'&&p!==1) throw Error('Only base period p = 1 is supported');
    if(e.readiness!=='supported'&&!e.reason) throw Error('Unsupported class needs a reason: '+e.id);
    classes.push(Object.freeze({id:e.id,name:e.name,criticalDegree:d,repetition:m,basePeriod:p,readiness:e.readiness,reason:e.reason||null,
      levels:{min:0,max:e.levels?.max??4,default:e.levels?.default??2},
      alpha:resolveAlpha(saved,e.alpha),delta:resolveDelta(saved,e.delta),model:resolveModel(saved,e.model,d),
      specimens:e.specimens.map(s=>({id:s.id,name:s.name,c:resolveParameter(saved,s.c),parameterRole:'accumulation',albumRecordId:s.albumRecordId||null,mandelbrotPointId:s.mandelbrotPointId||null})),
      legacyClassId:e.legacyClass||null,notes:e.notes||'',convention:e.convention||null,derivedFrom:null}));
  }
  const byId=new Map(classes.map(c=>[c.id,c]));
  return {
    classes,
    get:id=>byId.get(id)||null,
    specimen(classId,specimenId){const c=byId.get(classId);return c?(c.specimens.find(s=>s.id===specimenId)||c.specimens[0]||null):null;},
    forAlbumRecord(recordId){for(const c of classes)for(const s of c.specimens)if(s.albumRecordId===recordId)return {cls:c,specimen:s};return null;}
  };
}

/* A periodic center is not an accumulation parameter: reject any c with f^k(0) ≈ 0 for small k. */
function isPeriodicCenter(c,d,{maxPeriod=64,tol=1e-9}={}){
  let z=C(0);for(let k=1;k<=maxPeriod;k++){z=add(powInt(z,d),c);if(abs(z)<tol)return k;if(!(abs(z)<1e6))return 0;}return 0;
}
function validateSpecimen(cls,sp){
  const k=isPeriodicCenter(sp.c.value,cls.criticalDegree);
  if(k) return {ok:false,reason:'c is a superstable period-'+k+' center, not an accumulation parameter'+(k===3?' (a period-3 center such as the rabbit or airplane is not a period-tripling accumulation class)':'')+'.'};
  return {ok:true};
}

/* ---------- return times and native scales ---------- */
function returnTime(cls,n){
  if(!Number.isInteger(n)||n<0) throw new RangeError('Level must be a non-negative integer');
  const N=cls.basePeriod*cls.repetition**n;
  if(!Number.isSafeInteger(N)) throw new RangeError('Return time too large');
  return N;
}
function iterateNative(c,d,N,z=C(0)){for(let i=0;i<N;i++){z=add(powInt(z,d),c);if(!isFiniteC(z))return C(NaN,NaN);}return z;}
/* Dₙ for n = 0…nMax and measured αₙ = Dₙ₋₁/Dₙ, each computed independently by iteration. */
function nativeScales(cls,c,nMax){
  const d=cls.criticalDegree,rows=[];
  for(let n=0;n<=nMax;n++){
    const N=returnTime(cls,n),D=iterateNative(c,d,N);
    const ok=isFiniteC(D)&&abs(D)>0&&abs(D)<1e3;
    const row={n,N,D,ok,alpha:null};
    if(n>0&&ok&&rows[n-1].ok) row.alpha=div(rows[n-1].D,D);
    rows.push(row);
  }
  return rows;
}
/* Compare the deepest measured αₙ with the reference and with its conjugate. Report; never flip. */
function conventionCheck(cls,c,nMax=cls.levels.max){
  const rows=nativeScales(cls,c,nMax),last=[...rows].reverse().find(r=>r.alpha);
  if(!last) return {status:'unavailable',detail:'No finite measured αₙ.'};
  const ref=cls.alpha.value,dRef=abs(sub(last.alpha,ref))/abs(ref),dConj=abs(sub(last.alpha,conj(ref)))/abs(ref);
  const tol=.02;
  let status='mismatch';
  if(dRef<=tol) status='consistent'; else if(dConj<=tol&&Math.abs(ref.im)>1e-12) status='conjugate-mismatch';
  const detail=status==='consistent'?'Measured α'+last.n+' agrees with the reference α (relative gap '+dRef.toExponential(2)+').':
    status==='conjugate-mismatch'?'Measured α'+last.n+' = '+format(last.alpha,8)+' matches the complex conjugate of the reference α = '+format(ref,8)+' (relative gap '+dConj.toExponential(2)+'), not the reference itself (gap '+dRef.toExponential(2)+'). Reported, not flipped: the reference/model convention must be checked.':
    'Measured α'+last.n+' = '+format(last.alpha,8)+' differs from the reference α = '+format(ref,8)+' (relative gap '+dRef.toExponential(2)+').';
  return {status,level:last.n,measured:last.alpha,reference:ref,relativeGap:dRef,conjugateGap:dConj,detail};
}

/* ---------- coordinate frames ---------- */
/* raw: S = 1 · scale-only: S = |α|^(−n) · aligned: S = α^(−n). Rotation = arg S (not animated). */
function frameScale(mode,alpha,n){
  if(mode==='raw') return C(1);
  if(mode==='scale') return C(abs(alpha)**-n,0);
  if(mode==='aligned') return powInt(alpha,-n);
  throw new RangeError('Unknown frame '+mode);
}
/* Native frame: z = Z·u. Reference normalization Z = D₀·S(α_ref); measured normalization uses Dₙ itself. */
function nativeFrame(mode,norm,{D0,Dn,alphaRef,n}){
  if(norm==='reference') return mul(D0,frameScale(mode,alphaRef,n));
  if(norm!=='measured') throw new RangeError('Unknown normalization '+norm);
  if(mode==='raw') return D0;
  if(mode==='scale') return scale(div(D0,C(abs(D0),0)),abs(Dn));
  return Dn;
}

/* ---------- model polynomial ---------- */
function truncate(model,T){const q=model.coefficients.filter(x=>x.power<=T);if(q[q.length-1].power!==T)throw new RangeError('Truncation '+T+' unavailable');return q;}
/* Packed real arrays [re0,im0,re1,im1,…] for coefficients of w = u^d. */
function packModel(model,T,d){const q=truncate(model,T),a=new Float64Array(2*q.length);q.forEach((x,i)=>{a[2*i]=x.value.re;a[2*i+1]=x.value.im;});return {a,d,T};}
function evalModel(pm,u){
  const {a,d}=pm,K=a.length/2;
  let ud1=C(1);for(let i=0;i<d-1;i++)ud1=mul(ud1,u);
  const w=mul(ud1,u);
  let gr=a[2*K-2],gi=a[2*K-1],hr=0,hi=0;
  for(let k=K-1;k>=1;k--){
    const t=hr*w.re-hi*w.im;hi=hr*w.im+hi*w.re+(d*k)*a[2*k+1];hr=t+(d*k)*a[2*k];
    const s=gr*w.re-gi*w.im;gi=gr*w.im+gi*w.re+a[2*k-1];gr=s+a[2*k-2];
  }
  return {g:C(gr,gi),dg:mul(C(hr,hi),ud1)};
}
const modelValue=(pm,u)=>evalModel(pm,u).g;
function iterateModel(pm,u,k){for(let i=0;i<k;i++)u=modelValue(pm,u);return u;}
/* α implied by seeded coefficients: g(0)=1 = α·g^m(0) ⇒ α = 1/g^(m−1)(1). Not an independent extraction. */
function impliedAlpha(cls,T){const pm=packModel(cls.model,T,cls.criticalDegree);return inv(iterateModel(pm,C(1),cls.repetition-1));}
/* Residual of g(u) − α·g^m(u/α) on the safe disc |u| ≤ radius where every argument stays inside the guard. */
function fixedPointResidual(cls,T,alpha,{radius=1,grid=41}={}){
  const pm=packModel(cls.model,T,cls.criticalDegree),guard=cls.model.guardRadius;
  let sup=0,sum=0,count=0,total=0;
  for(let i=0;i<grid;i++)for(let j=0;j<grid;j++){
    const u=C(-radius+2*radius*i/(grid-1),-radius+2*radius*j/(grid-1));if(abs(u)>radius)continue;total++;
    let w=div(u,alpha),ok=abs(u)<=guard;
    for(let k=0;k<cls.repetition&&ok;k++){if(abs(w)>guard){ok=false;break;}w=modelValue(pm,w);}
    if(!ok||!isFiniteC(w))continue;
    const r=abs(sub(modelValue(pm,u),mul(alpha,w)));sup=Math.max(sup,r);sum+=r*r;count++;
  }
  return {sup,rms:count?Math.sqrt(sum/count):NaN,coverage:total?count/total:0,radius,truncation:T,g0:modelValue(pm,C(0))};
}

/* ---------- per-pixel field samplers (shared by worker and main thread) ---------- */
const FLAG={VALID:0,CRITICAL:1,GUARD:2,NONFINITE:3};
const FLOOR=-12;   // critical-zero convention: log10|0| is shown at this floor and counted separately
const LN10=Math.LN10;
/* log10|(f^N)'(Z·u)| for f = z^d + c. Escaping orbits (|z| > escape) are gray, not extrapolated. */
function sampleNative(c,d,N,Z,u,escape,withPhase=false,withLogDerivative=false){
  let zr=Z.re*u.re-Z.im*u.im,zi=Z.re*u.im+Z.im*u.re,L=0,phase=0,critical=false;const ld=Math.log(d),e2=escape*escape;
  let tangent=withLogDerivative?C(zr,zi):null,logDerivative=C(1);
  for(let i=0;i<N;i++){
    const r2=zr*zr+zi*zi;
    if(r2===0) critical=true;
    if(!(r2<=e2)) return {v:NaN,flag:Number.isFinite(r2)?FLAG.GUARD:FLAG.NONFINITE};
    if(r2!==0){L+=ld+(d-1)*.5*Math.log(r2);if(withPhase)phase+=(d-1)*Math.atan2(zi,zr);}
    if(tangent&&!critical){const z=C(zr,zi);logDerivative=add(logDerivative,scale(div(tangent,z),d-1));tangent=mul(tangent,scale(powInt(z,d-1),d));}
    let pr=zr,pi=zi;for(let k=1;k<d;k++){const t=pr*zr-pi*zi;pi=pr*zi+pi*zr;pr=t;}
    zr=pr+c.re;zi=pi+c.im;
  }
  if(!Number.isFinite(L)||!Number.isFinite(zr)||!Number.isFinite(zi)) return {v:NaN,flag:FLAG.NONFINITE};
  if(zr*zr+zi*zi>e2) return {v:NaN,flag:FLAG.GUARD};
  return critical?{v:FLOOR,flag:FLAG.CRITICAL,...(withPhase?{phase:0,z:C(zr,zi)}:{})}:{v:L/LN10,flag:FLAG.VALID,...(withPhase?{phase,z:C(zr,zi),...(withLogDerivative?{logDerivative}: {})}:{})};
}
/* log10|(g^N)'(S·u)| by direct iteration of the model; arguments outside the guard radius are gray. */
function sampleModel(pm,N,S,u,guard){
  let w=mul(S,u),L=0,critical=false;
  for(let i=0;i<N;i++){
    const r=abs(w);
    if(!(r<=guard)) return {v:NaN,flag:Number.isFinite(r)?FLAG.GUARD:FLAG.NONFINITE};
    const e=evalModel(pm,w),q=abs(e.dg);
    if(q===0) critical=true; else L+=Math.log(q);w=e.g;
    if(!Number.isFinite(L)||!isFiniteC(w)) return {v:NaN,flag:FLAG.NONFINITE};
  }
  if(abs(w)>guard) return {v:NaN,flag:FLAG.GUARD};
  return critical?{v:FLOOR,flag:FLAG.CRITICAL}:{v:L/LN10,flag:FLAG.VALID};
}
const sampleReference=(pm,u,guard)=>sampleModel(pm,1,C(1),u,guard);

/* Common-domain comparison on a shared grid: RMS of (actual − reference) where both are valid. */
function compareFields(a,fa,b,fb){
  let n=0,s=0,va=0,vb=0;
  for(let i=0;i<a.length;i++){const okA=fa[i]===FLAG.VALID,okB=fb[i]===FLAG.VALID;if(okA)va++;if(okB)vb++;if(okA&&okB){const d=a[i]-b[i];s+=d*d;n++;}}
  return {rms:n?Math.sqrt(s/n):NaN,common:n,coverage:a.length?n/a.length:0,actualCoverage:a.length?va/a.length:0,referenceCoverage:b.length?vb/b.length:0};
}

/* ---------- parameter scaling δ from superstable centers ---------- */
/* cₙ solves f_c^(mⁿ)(0) = 0 (p = 1). Newton is seeded at c* + (cₙ₋₁ − c*)/δ_seed; the reference δ is a seed only.
   Each root is validated (residual, exact primitive period, strictly closer to c*); the ratio is computed from roots alone. */
function cascadeCenters(cls,cStar,{levels=6,seedDelta=cls.delta.value,tol=1e-11}={}){
  const d=cls.criticalDegree,m=cls.repetition,rows=[{n:0,N:1,c:C(0),valid:true,note:'c₀ = 0 (period 1 center)'}];
  const F=(c,N)=>{let z=C(0),dz=C(0);for(let i=0;i<N;i++){dz=add(mul(scale(powInt(z,d-1),d),dz),C(1));z=add(powInt(z,d),c);if(!isFiniteC(z))break;}return {z,dz};};
  let failure=null;
  for(let n=1;n<=levels&&!failure;n++){
    const N=m**n,prev=rows[n-1].c,dist=abs(sub(prev,cStar));
    let c=add(cStar,div(sub(prev,cStar),seedDelta)),stalled=false;
    for(let k=0;k<100;k++){
      const {z,dz}=F(c,N);if(!isFiniteC(z)||!isFiniteC(dz)||abs(dz)===0){stalled=true;break;}
      let step=div(z,dz);const cap=.25*dist;if(abs(step)>cap)step=scale(step,cap/abs(step));
      c=sub(c,step);if(abs(step)<=4e-16*Math.max(1,abs(c)))break;
    }
    const residual=abs(F(c,N).z),converged=!stalled&&isFiniteC(c)&&residual<tol;
    let minDivisor=Infinity;for(let k=1;k<N;k++)if(N%k===0)minDivisor=Math.min(minDivisor,abs(F(c,k).z));
    const gap=abs(sub(c,prev)),closer=abs(sub(c,cStar))<dist;
    const row={n,N,c,residual,minDivisor,valid:false};
    if(!converged||!(residual<tol)) failure='Newton did not converge to f^'+N+'(0) = 0 in binary64 (residual '+residual.toExponential(2)+').';
    else if(!(minDivisor>1e3*residual&&minDivisor>1e-8)) failure='Root at level '+n+' has a smaller period (not primitive); branch rejected.';
    else if(!closer) failure='Root at level '+n+' is not closer to the accumulation parameter; branch rejected.';
    else if(gap<1e8*Number.EPSILON*Math.max(1,abs(c))) failure='Precision limit at level '+n+': |cₙ − cₙ₋₁| = '+gap.toExponential(2)+' is too close to binary64 resolution for a reliable ratio.';
    else row.valid=true;
    if(failure){row.failure=failure;rows.push(row);break;}
    rows.push(row);
  }
  return {rows,failure};
}
function measureDelta(cls,cStar,options){
  const {rows,failure}=cascadeCenters(cls,cStar,options);
  for(const {n,c,valid} of rows){
    if(valid&&n>=2){const a=rows[n-2].c,b=rows[n-1].c;rows[n].delta=div(sub(b,a),sub(c,b));}
  }
  const measured=[...rows].reverse().find(r=>r.valid&&r.delta)?.delta||null;
  return {rows,measured,failure,seed:'reference δ used only as a Newton seed',method:'Candidate cascade (not a topological branch certificate): superstable centers f_c^(mⁿ)(0)=0, ratios (cₙ₋₁−cₙ₋₂)/(cₙ−cₙ₋₁)'};
}

return {complex,C,FLAG,FLOOR,READINESS,buildRegistry,conjugateClass,isPeriodicCenter,validateSpecimen,returnTime,iterateNative,nativeScales,conventionCheck,
  frameScale,nativeFrame,truncate,packModel,evalModel,modelValue,iterateModel,impliedAlpha,fixedPointResidual,sampleNative,sampleModel,sampleReference,compareFields,cascadeCenters,measureDelta};
});
