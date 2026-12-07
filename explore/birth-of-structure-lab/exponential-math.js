'use strict';
/* Exponential dynamics for the Universal Lab.
   Families (λ complex, n ≥ 1 integer, a complex):
     classical  F(z) = λ e^z                 asymptotic value 0, F(z + 2πi) = F(z)
     centered   F(z) = λ (e^z − 1)           asymptotic value −λ, fixed point 0 with multiplier λ
     bridge     F(z) = λ [(1 + z/n)^n − 1]   polynomial of degree n; critical point −n, critical value −λ; → centered as n → ∞
     poly       P(z) = λ z + a z²            comparison polynomial (a = 1 by default)
   Conjugacy used as a cross-check: centered λ is conjugate to classical μ = λ e^{−λ} by w = z + λ.

   Everything here is plain arithmetic on doubles. Numerical states are reported, never promoted to theorems:
   a bounded finite orbit is not proven Fatou membership, and a large intermediate value is not proven escape.
   `sampleExponential` is self-contained (no outside references) so the lab can copy it into its worker. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api; else root.ExponentialMath=api;
})(typeof self!=='undefined'?self:this,function(){

const TAU=2*Math.PI, PHI=(1+Math.sqrt(5))/2;
const FAMILIES={
  classical:{code:0,name:'Classical exponential',rule:'λ e^z',periodic:true,transcendental:true},
  centered:{code:1,name:'Centered exponential',rule:'λ (e^z − 1)',periodic:true,transcendental:true},
  bridge:{code:2,name:'Polynomial-to-exponential bridge',rule:'λ [(1 + z/n)^n − 1]',periodic:false,transcendental:false},
  poly:{code:3,name:'Polynomial comparison',rule:'λ z + a z²',periodic:false,transcendental:false}
};

/* ---------- complex numbers ---------- */
const C=(re,im=0)=>({re,im});
const add=(a,b)=>C(a.re+b.re,a.im+b.im), sub=(a,b)=>C(a.re-b.re,a.im-b.im);
const mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re);
const scale=(a,s)=>C(a.re*s,a.im*s);
const abs=a=>Math.hypot(a.re,a.im), arg=a=>Math.atan2(a.im,a.re);
function div(a,b){ const d=b.re*b.re+b.im*b.im; return C((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d); }
const wrapAngle=t=>Math.atan2(Math.sin(t),Math.cos(t));
// e^{x+iy}; y is reduced modulo 2π first (exact periodicity, and better accuracy for large |y|)
function cexp(z){ const y=z.im-TAU*Math.round(z.im/TAU), m=Math.exp(z.re); return C(m*Math.cos(y),m*Math.sin(y)); }
// e^z − 1 without cancellation near 0: Re = expm1(x) cos y − 2 sin²(y/2)
function cexpm1(z){ const y=z.im-TAU*Math.round(z.im/TAU), s=Math.sin(y/2); return C(Math.expm1(z.re)*Math.cos(y)-2*s*s,Math.exp(z.re)*Math.sin(y)); }
// principal log(1 + w) without cancellation near 0
function clog1p(w){ const x=w.re, y=w.im; return C(0.5*Math.log1p(2*x+x*x+y*y),Math.atan2(y,1+x)); }
function clog(z){ return C(Math.log(abs(z)),arg(z)); }

/* ---------- the maps ---------- */
function normalize(sys){
  const fam=FAMILIES[sys.family]?sys.family:'centered';
  const lambda=sys.lambda?C(+sys.lambda.re,+sys.lambda.im):C(0,1);
  const n=Math.max(1,Math.round(+sys.n||8)), a=sys.a?C(+sys.a.re,+sys.a.im):C(1,0);
  return {family:fam,lambda,n,a};
}
function evalF(sys,z){
  const {family,lambda,n,a}=sys;
  if(family==='classical') return mul(lambda,cexp(z));
  if(family==='centered') return mul(lambda,cexpm1(z));
  if(family==='bridge') return mul(lambda,cexpm1(scale(clog1p(scale(z,1/n)),n)));   // (1+z/n)^n − 1 = expm1(n log1p(z/n)), exact for integer n
  return add(mul(lambda,z),mul(a,mul(z,z)));
}
function derivF(sys,z){
  const {family,lambda,n,a}=sys;
  if(family==='classical'||family==='centered') return mul(lambda,cexp(z));
  if(family==='bridge') return n===1?lambda:mul(lambda,cexp(scale(clog1p(scale(z,1/n)),n-1)));
  return add(lambda,scale(mul(a,z),2));
}
// the asymptotic value (transcendental families) or the critical value(s) (polynomials)
function singularValues(sys){
  const {family,lambda,n,a}=sys;
  if(family==='classical') return [{z:C(0,0),kind:'asymptotic value',exact:'0'}];
  if(family==='centered') return [{z:scale(lambda,-1),kind:'asymptotic value',exact:'−λ'}];
  if(family==='bridge') return n>=2?[{z:scale(lambda,-1),kind:'critical value (critical point z = −n)',exact:'−λ',criticalPoint:C(-n,0)}]:[];
  const cp=div(scale(lambda,-1),scale(a,2));            // P'(z) = 0
  return [{z:evalF(sys,cp),kind:'critical value',exact:'−λ²/(4a)',criticalPoint:cp}];
}
// a radius beyond which every orbit of the polynomial families provably escapes (|F(z)| ≥ 2|z|)
function certifiedEscapeRadius(sys){
  const {family,lambda,n,a}=sys, L=abs(lambda);
  if(family==='poly') return (2+L)/abs(a);
  if(family==='bridge'){
    if(n===1) return Infinity;                          // linear map: no escape radius
    // |1 + z/n| ≥ R/n − 1, so |F| ≥ L((R/n − 1)^n − 1); find R with that ≥ 2R
    const ok=R=>R>2*n&&L*(Math.pow(R/n-1,n)-1)>=2*R;
    let hi=2*n+1; while(!ok(hi)&&hi<1e12) hi*=2; if(!ok(hi)) return Infinity;
    let lo=2*n; for(let k=0;k<80;k++){ const m=(lo+hi)/2; if(ok(m)) hi=m; else lo=m; }
    return hi;
  }
  return Infinity;                                       // transcendental: no finite escape radius exists
}

/* ---------- power series (arrays of {re,im}, index = order) ---------- */
// Taylor coefficients of F(z0 + w) up to order K
function taylorAt(sys,z0,K=32){
  const {family,lambda,n,a}=sys, out=[];
  if(family==='classical'||family==='centered'){
    const e=mul(lambda,cexp(z0)); let f=1;
    for(let k=0;k<=K;k++){ if(k>0) f/=k; out.push(scale(e,f)); }
    if(family==='centered') out[0]=evalF(sys,z0);
    return out;
  }
  if(family==='bridge'){
    const b=add(C(1,0),scale(z0,1/n)); out.push(evalF(sys,z0));
    // c_k = λ·binom(n,k)·b^{n−k}/n^k, built as ratios: c_k = c_{k−1}·(n−k+1)/(k·n·b)
    let c=mul(lambda,cexp(scale(clog1p(scale(z0,1/n)),n)));   // λ b^n
    for(let k=1;k<=K;k++){ if(k>n){ out.push(C(0,0)); continue; } c=scale(div(c,b),(n-k+1)/(k*n)); out.push(c); }
    return out;
  }
  out.push(evalF(sys,z0),add(lambda,scale(mul(a,z0),2)),a); while(out.length<=K) out.push(C(0,0)); return out;
}
function seriesMul(p,q,K){ const r=Array.from({length:K+1},()=>C(0,0)); for(let i=0;i<=K;i++){ if(!p[i]||(p[i].re===0&&p[i].im===0)) continue; for(let j=0;i+j<=K;j++) if(q[j]) r[i+j]=add(r[i+j],mul(p[i],q[j])); } return r; }
// a(b(w)) truncated at order K, b(0) = 0 (Horner)
function seriesCompose(a,b,K){
  if(abs(b[0]||C(0,0))>0) throw new Error('inner series must vanish at 0');
  let r=Array.from({length:K+1},(_,k)=>k===0?(a[K]||C(0,0)):C(0,0));
  for(let k=K-1;k>=0;k--){ r=seriesMul(r,b,K); r[0]=add(r[0],a[k]||C(0,0)); }
  return r;
}
// the return map of a cycle z_0 → z_1 → … → z_{p−1} → z_0, as a series in w: z_0 + w ↦ z_0 + G(w)
function cycleSeries(sys,cycle,K){
  let G=null;
  for(let j=0;j<cycle.length;j++){
    const t=taylorAt(sys,cycle[j],K), next=cycle[(j+1)%cycle.length];
    t[0]=sub(t[0],next);                                 // g_j(w) = F(z_j + w) − z_{j+1}; vanishes at 0 on an exact cycle
    if(abs(t[0])>1e-9*Math.max(1,abs(next))) throw new Error('anchor is not a cycle (residual '+abs(t[0]).toExponential(2)+')');
    t[0]=C(0,0);
    G=G?seriesCompose(t,G,K):t;
  }
  return G;
}
// D_q(w) = G^{∘q}(w) − w as a series
function returnDriftSeries(sys,cycle,q,K=24){
  const G=cycleSeries(sys,cycle,K); let H=G;
  for(let k=1;k<q;k++) H=seriesCompose(G,H,K);
  const D=H.map(c=>({...c})); D[1]=sub(D[1],C(1,0)); return D;
}
// first nonzero order ≥ from, with a separation test against the (numerically zero) lower orders
function leadingOrder(series,from=1,tol=1e-10){
  let scaleRef=0; for(let k=from;k<series.length;k++) scaleRef=Math.max(scaleRef,abs(series[k])*Math.pow(.5,k));
  for(let k=from;k<series.length;k++){
    const v=abs(series[k]);
    if(v>tol*Math.max(1e-300,scaleRef)){
      let below=0; for(let j=from;j<k;j++) below=Math.max(below,abs(series[j]));
      return {m:k,A:series[k],separation:below>0?v/below:Infinity};
    }
  }
  return null;
}
const evalSeries=(s,w,from=0)=>{ let r=C(0,0); for(let k=s.length-1;k>=from;k--) r=add(mul(r,w),s[k]); for(let k=0;k<from;k++) r=mul(r,w); return r; };
// a radius where the omitted tail is small against the leading term: the last kept orders stand in for the first
// omitted ones (|s_k| r^k ≤ ε |A| r^m for the top three orders). Terms below K are summed exactly, so they do not limit r.
function seriesRadius(series,m,eps=1e-9){
  const K=series.length-1, A=abs(series[m]); let r=Infinity;
  for(let k=Math.max(m+1,K-2);k<=K;k++){ const c=abs(series[k]); if(c>0) r=Math.min(r,Math.pow(eps*A/c,1/(k-m))); }
  return r;                                             // Infinity: the series is exact (a polynomial within the kept orders)
}

/* ---------- direct evaluation, cycles and fixed points ---------- */
function iterate(sys,z,q){ for(let k=0;k<q;k++) z=evalF(sys,z); return z; }
function orbit(sys,z0,N=64){
  const pts=[z0]; let z=z0;
  for(let k=0;k<N;k++){ z=evalF(sys,z); if(!Number.isFinite(z.re)||!Number.isFinite(z.im)) break; pts.push(z); if(z.re>700) break; }
  return pts;
}
// Newton on F^p(z) − z
function refineCycle(sys,z,p=1,steps=60){
  for(let k=0;k<steps;k++){
    let w=z, d=C(1,0);
    for(let j=0;j<p;j++){ d=mul(d,derivF(sys,w)); w=evalF(sys,w); }
    const g=sub(w,z), dg=sub(d,C(1,0));
    if(!(abs(dg)>0)) return null;
    const s=div(g,dg); z=sub(z,s);
    if(!Number.isFinite(z.re)||!Number.isFinite(z.im)) return null;
    if(abs(s)<1e-15*Math.max(1,abs(z))) break;
  }
  const back=iterate(sys,z,p); return abs(sub(back,z))<1e-9*Math.max(1,abs(z))?z:null;
}
function cycleOf(sys,z,p){ const pts=[z]; for(let j=1;j<p;j++) pts.push(evalF(sys,pts[j-1])); return pts; }
function multiplier(sys,cycle){ let d=C(1,0); for(const z of cycle) d=mul(d,derivF(sys,z)); return d; }
// complex Lambert W, branch k (Halley); classical fixed points are z = −W_k(−λ)
function lambertWFrom(x,w){
  for(let i=0;i<100;i++){
    const ew=cexp(w), f=sub(mul(w,ew),x), wp1=add(w,C(1,0));
    const den=sub(mul(ew,wp1),div(mul(add(w,C(2,0)),f),scale(wp1,2)));
    const s=div(f,den); w=sub(w,s); if(!Number.isFinite(w.re)||!Number.isFinite(w.im)) return null; if(abs(s)<1e-16*Math.max(1,abs(w))) break;
  }
  const r=sub(mul(w,cexp(w)),x); return abs(r)<=1e-12*Math.max(1,abs(x))?w:null;
}
// principal branch W₀: |Im w| < π and Re w > −Im w · cot(Im w) (real w ≥ −1)
function isPrincipalW(w){ const y=w.im; if(Math.abs(y)>=Math.PI) return false; if(Math.abs(y)<1e-14) return w.re>=-1-1e-9; return w.re>-y/Math.tan(y)-1e-9; }
// complex Lambert W, branch k (Halley from several starting guesses; for k = 0 only a root in the principal region is accepted)
function lambertW(x,k=0){
  const bp=add(scale(x,Math.E),C(1,0));                                   // e x + 1: distance to the branch point −1/e
  if(k===0&&abs(bp)<1e-15) return C(-1,0);
  const guesses=[];
  if(k===0){
    { const r=Math.sqrt(2*abs(bp)), t=arg(bp)/2, q=C(r*Math.cos(t),r*Math.sin(t)); guesses.push(add(C(-1,0),sub(q,scale(mul(q,q),1/3)))); }   // branch-point series
    { const L=clog(add(C(1,0),x)), q=clog(add(C(1,0),L)); guesses.push(mul(L,sub(C(1,0),div(q,add(C(2,0),L))))); }                       // Winitzki
    guesses.push(sub(x,mul(x,x)));
  }
  { const L1=add(clog(x),C(0,TAU*k)); guesses.push(sub(L1,clog(L1))); }   // asymptotic
  for(const g of guesses){ if(!Number.isFinite(g.re)||!Number.isFinite(g.im)) continue; const w=lambertWFrom(x,g); if(w&&(k!==0||isPrincipalW(w))) return w; }
  return C(NaN,NaN);
}
function classifyMultiplier(mu){
  const r=abs(mu), dev=r-1;
  if(dev<-1e-10) return {type:r<1e-12?'superattracting':'attracting',modulus:r};
  if(dev>1e-10) return {type:'repelling',modulus:r};
  const theta=((arg(mu)/TAU)%1+1)%1, rat=rationalApprox(theta,64,1e-11);
  if(rat) return {type:'parabolic',modulus:r,rotation:rat,note:'numerical: |μ| = 1 within 1e−10 and rotation number '+rat.p+'/'+rat.q+' within 1e−11'};
  return {type:'indifferent',modulus:r,rotation:{value:theta},note:'no rational rotation number with denominator ≤ 64 matches; irrationality is not decided numerically'};
}
function rationalApprox(x,maxQ=64,tol=1e-11){
  for(let q=1;q<=maxQ;q++){ const p=Math.round(x*q); if(Math.abs(p/q-x)<tol){ const g=gcd(p,q); return {p:p/g,q:q/g}; } }
  return null;
}
function gcd(a,b){ a=Math.abs(a); b=Math.abs(b); while(b){ [a,b]=[b,a%b]; } return a||1; }
function fixedPoints(sys,count=5){
  const found=[], push=z=>{ if(z&&!found.some(f=>abs(sub(f,z))<1e-8*Math.max(1,abs(z)))) found.push(z); };
  if(sys.family==='classical'){ for(const k of [0,-1,1,-2,2]) push(refineCycle(sys,scale(lambertW(scale(sys.lambda,-1),k),-1),1)); }
  else{ push(C(0,0)); if(sys.family==='poly') push(div(sub(C(1,0),sys.lambda),sys.a));
    for(let k=-3;k<=3;k++) for(const x of [-2,1,3]) push(refineCycle(sys,C(x,TAU*k+0.5),1)); }
  return found.slice(0,count).map(z=>{ const mu=derivF(sys,z); return {z,multiplier:mu,...classifyMultiplier(mu)}; })
    .sort((a,b)=>abs(a.z)-abs(b.z));
}

/* ---------- resonance ---------- */
// "1/4", "2/7", "golden", "0.3819…" → rotation number θ and λ = e^{2πiθ}
function parseRotation(text){
  const s=String(text).trim().toLowerCase().replace(/\s+/g,'');
  if(['golden','golden-mean','1/phi','1/φ','phi-1','φ-1'].includes(s)){
    const theta=PHI-1; return {theta,exact:'1/φ = (√5 − 1)/2',rational:false,label:'Golden-mean rotation'};
  }
  const m=s.match(/^(-?\d+)\/(\d+)$/);
  if(m){ const p=+m[1], q=+m[2]; if(q<1) return null; const g=gcd(p,q); return {theta:((p/q)%1+1)%1,p:p/g,q:q/g,exact:(p/g)+'/'+(q/g),rational:true,label:'Rotation '+(p/g)+'/'+(q/g)}; }
  const x=Number(s); if(!Number.isFinite(x)) return null;
  return {theta:((x%1)+1)%1,exact:null,rational:false,label:'Rotation '+x,note:'A decimal is not treated as an exact rational: no return period is offered.'};
}
const lambdaFromRotation=theta=>C(Math.cos(TAU*theta),Math.sin(TAU*theta));

/* ---------- local fields ---------- */
// Taylor data for the local fields at a fixed point (or a cycle start) z*
function localData(sysIn,anchor,{q=1,K=28,period=1}={}){
  const sys=normalize(sysIn), cycle=cycleOf(sys,anchor,period), mu=multiplier(sys,cycle);
  const nonlinear=cycleSeries(sys,cycle,K).map(c=>({...c})); nonlinear[1]=C(0,0);       // G(w) − μ w
  const nlLead=leadingOrder(nonlinear,2);
  const drift=returnDriftSeries(sys,cycle,q,Math.max(K,q+8)), dLead=leadingOrder(drift,1);
  return {sys,anchor,cycle,period,q,multiplier:mu,nonlinear,nonlinearOrder:nlLead,drift,driftOrder:dLead,
    nonlinearRadius:nlLead?seriesRadius(nonlinear,nlLead.m):0,driftRadius:dLead?seriesRadius(drift,dLead.m):0};
}
// The return drift measured directly (no series): slope of log|D(r)| between radii and the winding number of D on |w| = r.
function measureDrift(sysIn,anchor,{q=1,period=1,radii=[0.2,0.1,0.05,0.025,0.0125],samples=720}={}){
  const sys=normalize(sysIn), rows=[];
  const D=w=>{ const z0=add(anchor,w); return sub(iterate(sys,z0,q*period),z0); };
  for(const r of radii){
    let wind=0, prev=null, logSum=0, ok=0;
    for(let j=0;j<=samples;j++){
      const t=TAU*j/samples, d=D(C(r*Math.cos(t),r*Math.sin(t))), a=arg(d), m=abs(d);
      if(j<samples&&m>0&&Number.isFinite(m)){ logSum+=Math.log(m); ok++; }
      if(prev!==null) wind+=wrapAngle(a-prev); prev=a;
    }
    rows.push({r,meanLog:ok?logSum/ok:NaN,winding:Math.round(wind/TAU),windingRaw:wind/TAU});
  }
  for(let i=1;i<rows.length;i++) rows[i].slope=(rows[i].meanLog-rows[i-1].meanLog)/Math.log(rows[i].r/rows[i-1].r);
  return rows;
}
// one compact signature with measured and exact parts kept apart
function signature(sysIn,anchor,{q=1,period=1,K=28}={}){
  const L=localData(sysIn,anchor,{q,K,period}), rows=measureDrift(sysIn,anchor,{q,period});
  const d=L.driftOrder, slopes=rows.map(r=>r.slope).filter(Number.isFinite);
  const lastSlope=slopes[slopes.length-1], winding=rows[rows.length-1].winding;
  const agree=d&&Math.abs(lastSlope-d.m)<0.05&&winding===d.m;
  const confidence=!d?'none':d.separation>1e6&&agree?'high':d.separation>1e3?'medium':'low';
  const rot=classifyMultiplier(L.multiplier);
  return {
    exact:{family:L.sys.family,lambda:L.sys.lambda,degree:L.sys.family==='bridge'?L.sys.n:L.sys.family==='poly'?2:null,period},
    measured:{multiplier:L.multiplier,multiplierType:rot.type,rotation:rot.rotation||null,returnPeriod:q,
      leadingNonlinearOrder:L.nonlinearOrder?L.nonlinearOrder.m:null,
      leadingOrder:d?d.m:null,coefficient:d?d.A:null,coefficientModulus:d?abs(d.A):null,coefficientPhase:d?arg(d.A):null,
      winding,scaleRows:rows,separation:d?d.separation:null,confidence,
      petals:d&&rot.rotation&&rot.rotation.q&&(d.m-1)%rot.rotation.q===0&&q%rot.rotation.q===0?{nu:(d.m-1)/rot.rotation.q,count:d.m-1,
        note:'Leau–Fatou: a parabolic point of F^q with multiplicity m has m − 1 attracting petals. Counted from the series order, not from the picture.'}:null},
    series:L
  };
}

/* ---------- named sets ---------- */
const CATALOG_SOURCE=[
  {id:'exp-classical-1',name:'Classical exponential',nameKind:'established',family:'classical',expr:'1',lambda:[1,0],
   layer:'xchannel',camera:{cx:0,cy:0,w:12},
   description:'e^z. The orbit of the asymptotic value 0 runs 0 → 1 → e → e^e → … to infinity, and the Julia set is the whole plane (Misiurewicz, 1981). Every picture of it is a picture of escape speed, not of a boundary.',
   classification:{label:'Julia set = ℂ',status:'theorem',source:'Misiurewicz 1981'}},
  {id:'exp-parabolic-threshold',name:'Parabolic threshold',nameKind:'descriptive',family:'classical',expr:'1/e',lambda:[1/Math.E,0],
   layer:'xclass',camera:{cx:0,cy:0,w:12},anchor:[1,0],
   description:'λ = 1/e: the fixed point z = 1 has multiplier exactly 1. Along the real axis it separates attracting dynamics (0 < λ < 1/e) from the explosion to a Julia set equal to ℂ (λ > 1/e). Conjugate by w = z − 1 to the centered parabolic map e^z − 1.',
   classification:{label:'parabolic fixed point z = 1, multiplier 1',status:'exact'},sameSystemAs:'exp-centered-parabolic'},
  {id:'exp-attracting-02',name:'Attracting exponential',nameKind:'descriptive',family:'classical',expr:'0.2',lambda:[0.2,0],
   layer:'xclass',camera:{cx:0,cy:0,w:12},
   description:'0 < λ < 1/e: an attracting real fixed point captures the asymptotic value, and the Julia set is a Cantor bouquet of hairs (Devaney–Krych 1984).',
   classification:{label:'attracting fixed point; Julia set a Cantor bouquet',status:'theorem',source:'Devaney & Krych 1984'}},
  {id:'exp-centered-parabolic',name:'Centered parabolic',nameKind:'descriptive',family:'centered',expr:'1',lambda:[1,0],rotation:'0/1',
   layer:'xclass',camera:{cx:0,cy:0,w:10},anchor:[0,0],
   description:'e^z − 1: fixed point 0 with multiplier 1. The same dynamical system as the parabolic threshold (1/e)·e^w, moved by w = z + 1.',
   classification:{label:'parabolic fixed point 0, multiplier 1',status:'exact'},sameSystemAs:'exp-parabolic-threshold'},
  ...[[2,'Twofold resonance','−1'],[3,'Threefold resonance','exp(2πi/3)'],[4,'Fourfold resonance','i'],[5,'Fivefold resonance','exp(2πi/5)'],[6,'Sixfold resonance','exp(2πi/6)']]
    .map(([q,name,expr])=>({id:'exp-resonance-'+q,name,aliases:q===4?['Imaginary-unit exponential']:[],comparesWith:q===4?'poly-imaginary-unit':null,nameKind:'descriptive',family:'centered',expr,rotation:'1/'+q,
      lambda:q===2?[-1,0]:q===4?[0,1]:[Math.cos(TAU/q),Math.sin(TAU/q)],layer:'xdrift',camera:{cx:0,cy:0,w:2.6},anchor:[0,0],q,
      description:'λ = e^{2πi/'+q+'}: the fixed point 0 is parabolic with multiplier λ. Return period '+q+'. The multiplicity of 0 as a fixed point of F^'+q+' is measured by Taylor composition, not assumed.',
      classification:{label:'parabolic fixed point 0, multiplier e^{2πi/'+q+'}',status:'exact'}})),
  {id:'poly-imaginary-unit',name:'Imaginary-unit polynomial',nameKind:'descriptive',family:'poly',expr:'i',rotation:'1/4',lambda:[0,1],
   layer:'xdrift',camera:{cx:0,cy:0,w:2.6},anchor:[0,0],q:4,comparesWith:'exp-resonance-4',
   description:'P(w) = iw + w²: fixed point 0 with multiplier i, the polynomial half of the imaginary-unit experiment. Its normalized nonlinear response (P(ru) − iru)/r² equals u² exactly; P⁴(w) − w = (−10 − 6i)w⁵ + O(w⁶).',
   classification:{label:'parabolic fixed point 0, multiplier i',status:'exact'}},
  {id:'exp-golden-mean',name:'Golden-mean rotation',nameKind:'descriptive',family:'centered',expr:'exp(2πi/φ)',rotation:'golden',
   lambda:[Math.cos(TAU/PHI),Math.sin(TAU/PHI)],layer:'xclass',camera:{cx:0,cy:0,w:6},anchor:[0,0],
   description:'λ = e^{2πi/φ}: the rotation number 1/φ is Diophantine, so the fixed point 0 is linearizable and sits in a Siegel disk (Siegel 1942). Orbits inside the disk never settle; the viewer marks them unresolved or near the anchor, never as converged.',
   classification:{label:'Siegel disk around 0',status:'theorem',source:'Siegel 1942 (Diophantine rotation number)'}}
];
function catalog(){
  return CATALOG_SOURCE.map(e=>{
    const sys=normalize({family:e.family,lambda:{re:e.lambda[0],im:e.lambda[1]}});
    const anchor=e.anchor?C(e.anchor[0],e.anchor[1]):null;
    const mu=anchor?derivF(sys,anchor):null, residual=anchor?abs(sub(evalF(sys,anchor),anchor)):null;
    const rot=e.rotation?parseRotation(e.rotation):null;
    return {...e,system:sys,anchorPoint:anchor,fixedPointResidual:residual,multiplier:mu,multiplierType:mu?classifyMultiplier(mu).type:null,
      rotationNumber:rot,returnPeriod:rot&&rot.rational?rot.q:null,singular:singularValues(sys),fixedPoints:fixedPoints(sys,4)};
  });
}


/* ---------- the exponential parameter plane ---------- */
/* One parameter pixel. Multiplicative (coord 0): λ = pixel, z ↦ λe^z from z₀ = 0 (the asymptotic value).
   Additive (coord 1): c = pixel, w ↦ e^w + c from w₀ = c; conjugate to λ = e^c by w = z + c.
   A short return |F^p(z) − z| only nominates a period. Acceptance needs: Newton refinement of the p-cycle,
   the primitive period of the refined cycle, multiplier |μ| < 1 (μ = Π of the cycle points in the multiplicative
   coordinate, Π e^{w} in the additive one), and convergence: the orbit within 1e−6 of that cycle, or within 1e−3
   with four successive returns contracting monotonically at a rate no worse than (1 + |μ|)/2. A transient that
   only nearly repeats (an orbit spiralling at a near-rational rotation) is therefore never reported as a period.
   Returns [T, S, A, K, period, μre, μim]: K 3 attracting (numerically verified), 2 numerical overflow (Re z > escRe = 700: conservative numerical cutoff),
   5 bounded at the limit, 6 unresolved, 7 precision lost. S = ln(1 + |dz/dλ|) (or dw/dc), A its argument. */
function sampleExponentialParameter(pr,pq,P){
  const TAU=6.283185307179586, add=P.coord===1, maxIt=P.maxIt, escRe=P.escRe, pmax=P.pmax||64;
  let lr=pr, li=pq;                                  // multiplicative λ
  let x, y, dr, di, dlog=0;                          // orbit point and parameter derivative (scaled by e^dlog)
  if(add){ x=pr; y=pq; dr=1; di=0; } else { x=0; y=0; dr=0; di=0; }
  const ilr=add?0:lr/(lr*lr+li*li), ili=add?0:-li/(lr*lr+li*li);   // 1/λ
  let fx=0, fy=0, ex=0, ey=0;
  function F(a,b){ // one step; leaves e^a·e^{ib} in ex,ey
    const yy=b-TAU*Math.round(b/TAU), m=Math.exp(a); ex=m*Math.cos(yy); ey=m*Math.sin(yy);
    if(add){ fx=ex+pr; fy=ey+pq; } else { fx=lr*ex-li*ey; fy=lr*ey+li*ex; }
  }
  // F^p − id and its derivative at (a,b); derivative of one step = e^w (additive) or λe^z = next point (multiplicative)
  let gx=0, gy=0, gdx=0, gdy=0;
  function Fp(a,b,p){ let qx=a,qy=b,ddx=1,ddy=0; for(let j=0;j<p;j++){ F(qx,qy); const sx=add?ex:fx, sy=add?ey:fy, t=ddx*sx-ddy*sy; ddy=ddx*sy+ddy*sx; ddx=t; qx=fx; qy=fy; if(!(Math.abs(qx)<1e300&&Math.abs(qy)<1e300)) return false; } gx=qx-a; gy=qy-b; gdx=ddx-1; gdy=ddy; return true; }
  // the last pmax orbit points, so a candidate period costs no extra evaluations
  const buf=P._buf&&P._buf.length===2*pmax?P._buf:(P._buf=new Float64Array(2*pmax));
  function tryCycle(n){
    // candidate: the smallest p ≤ pmax with a short return to the current point
    let p=0; const tol=1e-6*(1+Math.hypot(x,y));
    for(let j=1;j<=pmax&&j<=n;j++){ const h=((n-j)%pmax)*2; if(Math.hypot(buf[h]-x,buf[h+1]-y)<tol){ p=j; break; } }
    if(!p) return null;
    let a=x, b=y;                                     // Newton on F^p(z) − z
    for(let it=0;it<40;it++){ if(!Fp(a,b,p)) return null; const d=gdx*gdx+gdy*gdy; if(!(d>0)) return null;
      const sx=(gx*gdx+gy*gdy)/d, sy=(gy*gdx-gx*gdy)/d; a-=sx; b-=sy; if(Math.hypot(sx,sy)<=1e-14*(1+Math.hypot(a,b))) break; }
    if(!Fp(a,b,p)||Math.hypot(gx,gy)>1e-9*(1+Math.hypot(a,b))) return null;
    // primitive period of the refined cycle
    let q=p; for(let d=1;d<p;d++) if(p%d===0&&Fp(a,b,d)&&Math.hypot(gx,gy)<=1e-9*(1+Math.hypot(a,b))){ q=d; break; }
    // multiplier over one primitive cycle and distance from the orbit to the cycle
    let mr=1, mi=0, ax=a, ay=b, dist=Math.hypot(x-a,y-b);
    for(let j=0;j<q;j++){ F(ax,ay); const sx=add?ex:fx, sy=add?ey:fy, t=mr*sx-mi*sy; mi=mr*sy+mi*sx; mr=t; ax=fx; ay=fy; dist=Math.min(dist,Math.hypot(x-ax,y-ay)); }
    const mod=Math.hypot(mr,mi);
    if(!(mod<1-1e-9)) return null;                    // not attracting: keep iterating
    const scaleA=1+Math.hypot(a,b);
    if(dist<=1e-6*scaleA) return [q,mr,mi];           // converged onto the cycle
    if(dist>1e-3*scaleA) return null;                 // not yet close
    // close but slow (|μ| near 1): accept only if four successive returns contract monotonically, no faster than linear theory allows
    let px=x, py=y, prev=dist;
    for(let r=0;r<4;r++){ for(let j=0;j<q;j++){ F(px,py); px=fx; py=fy; }
      let d=Infinity, cx=a, cy=b; for(let j=0;j<q;j++){ d=Math.min(d,Math.hypot(px-cx,py-cy)); F(cx,cy); cx=fx; cy=fy; }
      if(!(d<prev)||d>prev*(0.5+0.5*mod)+1e-12*scaleA) return null; prev=d; }
    return [q,mr,mi];
  }
  const sNow=()=>dlog?dlog+Math.log(Math.hypot(dr,di)):Math.log1p(Math.hypot(dr,di));
  let sAt50=NaN, aAt50=NaN;   // the sensitivity when the orbit first passes Re z > 50 (legacy sensitivity reference), shown for overflowing parameters
  const out=(T,K,per,mr,mi)=>[T,K===2&&sAt50===sAt50?sAt50:sNow(),K===2&&aAt50===aAt50?aAt50:Math.atan2(di,dr),K,per,mr,mi];
  buf[0]=x; buf[1]=y;
  for(let n=1;n<=maxIt;n++){
    if(Math.abs(y)>1e12&&x>-40) return out(65535,7,0,0,0);   // the phase of e^z is lost (and e^z is not negligible)
    F(x,y);
    // parameter derivative before moving on: multiplicative D' = F(z)(1/λ + D); additive D' = e^w D + 1
    if(add){ const t=ex*dr-ey*di+(dlog?0:1); di=ex*di+ey*dr; dr=t; }
    else { const ar=ilr*Math.exp(-dlog)+dr, ai=ili*Math.exp(-dlog)+di; dr=fx*ar-fy*ai; di=fx*ai+fy*ar; }
    const m=Math.hypot(dr,di); if(m>1e150){ dr/=m; di/=m; dlog+=Math.log(m); }
    x=fx; y=fy;
    if(!(Number.isFinite(x)&&Number.isFinite(y))) return out(65535,7,0,0,0);
    if(x>50&&sAt50!==sAt50){ sAt50=sNow(); aAt50=Math.atan2(di,dr); }
    if(x>escRe) return out(n,2,0,0,0);              // approaching floating-point overflow: numerical cutoff, not proven escape
    if(n===16||n===32||(n&63)===0||n===maxIt){ const c=tryCycle(n); if(c) return out(65535,3,c[0],c[1],c[2]); }
    const h=(n%pmax)*2; buf[h]=x; buf[h+1]=y;
  }
  return out(65535,Math.hypot(x,y)<1e3?5:6,0,0,0);
}
// the exact boundary of the period-1 component: fixed point with multiplier e^{iθ}
function period1Boundary(theta,coord=0,k=0){
  const e=C(Math.cos(theta),Math.sin(theta));                       // the fixed point z* = μ = e^{iθ}
  const c=C(-e.re,theta-e.im+TAU*k);                                // c = log λ = iθ − e^{iθ}
  return coord===1?c:cexp(c);                                       // λ = e^{iθ − e^{iθ}}
}
// exact membership of the period-1 hyperbolic component: an attracting fixed point z = −W₀(−λ) with |z| < 1
function inPeriod1(lambda){ const z=scale(lambertW(scale(lambda,-1),0),-1); return {inside:abs(z)<1,fixedPoint:z,modulus:abs(z)}; }
// escRe 700: an orbit is followed to a conservative floating-point cutoff. A point with Re z > 50 is not lost: the next point is
// huge, and when its real part is very negative the orbit returns to the asymptotic value (strongly attracting tongues).
function parameterParams(opt={}){ return {coord:opt.coord==='additive'||opt.coord===1?1:0,maxIt:opt.maxIt||512,escRe:opt.escRe||700,pmax:opt.pmax||64}; }

/* ---------- the worker kernel ---------- */
/* One pixel. P: {fam (0 classical, 1 centered, 2 bridge, 3 poly), lr, li, n, ar, ai, maxIt, escRe, certR2, anchors (flat re,im list),
   field (0 orbit, 1 nonlinear, 2 drift), plus the field parameters}. Returns [T, S, A, K, period, Xr, Xi]:
   T escape step (65535 when no escape was detected), S = ln(1 + |dz_n/dz_0|) and A its argument,
   K state: 1 escaped (certified bound), 2 left the computable range (Re z > escRe: numerical, not proven),
            3 numerically periodic with |multiplier| < 1, 4 near an anchor at the limit, 5 bounded at the limit,
            6 unresolved (large but not escaped), 7 precision lost (|Im z| too large, or not finite).
   X: the field value (fields) or the last orbit point (orbits). */
function sampleExponential(pr,pq,P){
  const TAU=6.283185307179586;
  const fam=P.fam, lr=P.lr, li=P.li, n=P.n, ar=P.ar, ai=P.ai;
  let out0=0,out1=0;
  // F(x+iy) into out0, out1; returns ln|F'(z)| and stores arg F'(z) in dA
  let dA=0;
  function step(x,y){
    if(fam===3){ const qr=x*x-y*y, qi=2*x*y; out0=lr*x-li*y+ar*qr-ai*qi; out1=lr*y+li*x+ar*qi+ai*qr;
      const dr=lr+2*(ar*x-ai*y), di=li+2*(ar*y+ai*x); dA=Math.atan2(di,dr); return 0.5*Math.log(dr*dr+di*di); }
    let ex,ey,dl,da;
    if(fam===2){
      const wx=x/n, wy=y/n, l1=0.5*Math.log1p(2*wx+wx*wx+wy*wy), a1=Math.atan2(wy,1+wx);
      ex=n*l1; ey=n*a1; dl=(n-1)*l1; da=(n-1)*a1;
    } else { ex=x; ey=y; dl=x; da=y; }
    const yy=ey-TAU*Math.round(ey/TAU), s=Math.sin(yy/2);
    let er,ei;
    if(fam===0){ const m=Math.exp(ex); er=m*Math.cos(yy); ei=m*Math.sin(yy); }
    else { er=Math.expm1(ex)*Math.cos(yy)-2*s*s; ei=Math.exp(ex)*Math.sin(yy); }
    out0=lr*er-li*ei; out1=lr*ei+li*er;
    dA=Math.atan2(li,lr)+da; return 0.5*Math.log(lr*lr+li*li)+dl;
  }
  if(P.explore){
    // Original π expedition observation: stop at its explicit finite cutoff, not a claim of escape.
    let x=pr,y=pq,re=0,im=0,count=0;
    for(let k=0;k<P.maxIt;k++){
      if((fam<=2?(x>30||Math.abs(y)>1e12):(x*x+y*y>16)))return [k,0,0,7,0,NaN,0];
      let a,b;
      if(fam===1&&lr===0&&li===1){a=-Math.exp(x)*Math.sin(y);b=Math.expm1(x)*Math.cos(y)-2*Math.sin(y/2)**2;}
      else {step(x,y);a=out0;b=out1;}
      if(!Number.isFinite(a+b))return [k,0,0,7,0,NaN,0];
      const r=Math.hypot(x,y)*Math.hypot(a,b);
      if(r>1e-25){re+=(a*x+b*y)/r;im+=(b*x-a*y)/r;count++;}
      x=a;y=b;
    }
    const c=count?Math.min(1,Math.hypot(re,im)/count):0;
    return [65535,0,0,5,0,c,0];
  }
  if(P.field){
    const ur=pr, ui=pq, R=P.R, wr=R*ur, wi=R*ui, az=P.zr, bz=P.zi;
    let vr=NaN, vi=NaN;
    if(P.useSeries&&Math.hypot(wr,wi)<=P.seriesR){
      // Σ s_k u^k with s_k = c_k R^{k−e} (already scaled), Horner from the top
      const s=P.series, K=s.length/2-1; vr=0; vi=0;
      for(let k=K;k>=0;k--){ const t=vr*ur-vi*ui+s[2*k]; vi=vr*ui+vi*ur+s[2*k+1]; vr=t; }
    } else {
      let x=az+wr, y=bz+wi;
      if(P.field===1){ for(let j=0;j<P.period;j++){ step(x,y); x=out0; y=out1; }
        const nr=x-az-(P.mr*wr-P.mi*wi), ni=y-bz-(P.mr*wi+P.mi*wr); vr=nr*P.inv; vi=ni*P.inv; }
      else { for(let j=0;j<P.q*P.period;j++){ step(x,y); x=out0; y=out1; if(!(Math.abs(x)<1e300&&Math.abs(y)<1e300)) break; }
        vr=(x-az-wr)*P.inv; vi=(y-bz-wi)*P.inv; }
      if(P.floor>0&&Math.hypot(vr,vi)*P.invAbs<P.floor){ vr=0; vi=0; }
    }
    if(P.coef){ const d=P.cr*P.cr+P.ci*P.ci, t=(vr*P.cr+vi*P.ci)/d; vi=(vi*P.cr-vr*P.ci)/d; vr=t; }
    return [0,NaN,NaN,0,0,vr,vi];
  }
  let x=pr, y=pq, logD=0, argD=0, n0=0, qx=x, qy=y, lim=8, cnt=0;
  const maxIt=P.maxIt, escRe=P.escRe, cert=P.certR2, anchors=P.anchors, half=maxIt>>1; let dHalf=Infinity;
  const finish=(T,K,per)=>[T,logD>30?logD:Math.log1p(Math.exp(logD)),Math.atan2(Math.sin(argD),Math.cos(argD)),K,per,x,y];
  if(cert<Infinity&&x*x+y*y>cert) return finish(0,1,0);
  if(fam<=1&&x>escRe) return finish(0,2,0);
  for(n0=1;n0<=maxIt;n0++){
    // beyond |Im z| ≈ 1e12 the phase of e^z is lost; that matters only when e^z is not negligible (Re z > −40)
    if(Math.abs(y)>1e12&&x>-40) return finish(65535,7,0);
    if(anchors&&n0===half){ dHalf=Infinity; for(let j=0;j<anchors.length;j+=2) dHalf=Math.min(dHalf,Math.hypot(x-anchors[j],y-anchors[j+1])); }
    logD+=step(x,y); argD+=dA; x=out0; y=out1;
    if(!(Number.isFinite(x)&&Number.isFinite(y))) return finish(65535,7,0);
    if(cert<Infinity&&x*x+y*y>cert) return finish(n0,1,0);
    if(fam<=1&&x>escRe) return finish(n0,2,0);
    const eps=1e-11*Math.max(1,Math.abs(x)+Math.abs(y));
    if(Math.abs(x-qx)+Math.abs(y-qy)<=eps){
      // the cycle closed numerically: its period and multiplier decide whether it attracts
      let px=x, py=y, per=0, ml=0;
      do{ ml+=step(px,py); px=out0; py=out1; per++; }while(per<4096&&Math.abs(px-x)+Math.abs(py-y)>eps*8);
      if(per<4096&&ml<-1e-9) return finish(65535,3,per);
      break;
    }
    if(++cnt===lim){ cnt=0; lim<<=1; qx=x; qy=y; }
  }
  // near an anchor: within 0.25, or (slow parabolic approach) within 1 and closer than at half the budget
  if(anchors) for(let j=0;j<anchors.length;j+=2){ const d=Math.hypot(x-anchors[j],y-anchors[j+1]); if(d<0.25||(d<1&&d<0.95*dHalf)) return finish(65535,4,0); }
  return finish(65535,Math.hypot(x,y)<1e3?5:6,0);
}

/* Worker parameters for a system and a field. Main-thread work (series, scaling) happens here, once per frame. */
function workerParams(sysIn,opt={}){
  const sys=normalize(sysIn), f=FAMILIES[sys.family];
  const cert=certifiedEscapeRadius(sys);
  const P={fam:f.code,lr:sys.lambda.re,li:sys.lambda.im,n:sys.n,ar:sys.a.re,ai:sys.a.im,maxIt:opt.maxIt||400,escRe:opt.escRe||700,
    certR2:Number.isFinite(cert)?cert*cert:Infinity,anchors:opt.anchors||null,explore:!!opt.explore,field:0};
  if(!opt.field) return P;
  const anchor=opt.anchor||C(0,0), period=opt.period||1, q=opt.q||1, R=opt.R||0.1, L=localData(sys,anchor,{q,period,K:opt.K||28});
  const isN=opt.field==='nonlinear', series=isN?L.nonlinear:L.drift, lead=isN?L.nonlinearOrder:L.driftOrder;
  let e=opt.exponent==='auto'||opt.exponent==null?(lead?lead.m:isN?2:1):+opt.exponent;
  if(opt.norm==='raw') e=0;
  const scaled=new Float64Array(2*series.length);
  // orders below the measured leading order are zero up to rounding (checked by the separation test); multiplied by
  // R^{k−e} they would grow without bound at deep magnification, so they are set to exactly zero
  const first=lead?lead.m:0;
  series.forEach((c,k)=>{ if(k<first) return; const s=Math.pow(R,k-e); scaled[2*k]=c.re*s; scaled[2*k+1]=c.im*s; });
  const A=lead?lead.A:C(1,0);
  Object.assign(P,{field:isN?1:2,zr:anchor.re,zi:anchor.im,R,period,q,mr:L.multiplier.re,mi:L.multiplier.im,
    inv:Math.pow(R,-e),invAbs:1,exponent:e,series:scaled,useSeries:opt.method!=='direct',
    seriesR:Math.min(isN?L.nonlinearRadius:L.driftRadius,isN?4:Infinity),floor:opt.method==='direct'?(opt.floor||0):0,
    coef:opt.norm==='coefficient'&&!!lead,cr:A.re*(opt.norm==='coefficient'?1:1),ci:A.im});
  return P;
}

function exponentialLift(x,y){const r=Math.hypot(x,y);return r>0&&Number.isFinite(r)?[Math.log(r),Math.atan2(y,x)]:[NaN,NaN];}
return {exponentialLift,TAU,PHI,FAMILIES,C,add,sub,mul,div,abs,arg,cexp,cexpm1,clog1p,normalize,evalF,derivF,singularValues,certifiedEscapeRadius,
  taylorAt,seriesCompose,cycleSeries,returnDriftSeries,leadingOrder,evalSeries,seriesRadius,iterate,orbit,refineCycle,cycleOf,multiplier,
  lambertW,classifyMultiplier,rationalApprox,fixedPoints,parseRotation,lambdaFromRotation,localData,measureDrift,signature,catalog,
  sampleExponential,workerParams,sampleExponentialParameter,period1Boundary,inPeriod1,parameterParams};
});
