/* Renormalization of a unicritical polynomial f(z) = zᵈ + c, without DOM.

   One step:  (Rf)(w) = ρ · fᵐ(w / ρ)      (scale by ρ, apply the dynamics m times, scale back)
   n steps:   (Rⁿf)(w) = Aₙ · f^N(w / Aₙ),  N = mⁿ,  Aₙ = ρ₁ρ₂…ρₙ

   The scale factors come from one of three sources:
     class    – the album / dictionary α of a universality class (constant: Aₙ = αⁿ)
     measured – αₖ = Dₖ₋₁ / Dₖ with Dₖ = f^(mᵏ)(0) at this c, so Aₙ = D₀ / Dₙ and Rⁿf(0) = c at every level
     manual   – a typed constant α
   The renormalization centre is the critical point 0.

   Because Rⁿf is f^N conjugated by the linear map w = Aₙ z, its filled Julia set is Aₙ · K(f) and its Green
   potential is G_f(w / Aₙ). What genuinely changes is time: one step of Rⁿf is N steps of f. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RenormalizationMath=api;})(typeof globalThis!=='undefined'?globalThis:self,()=>{
'use strict';
const C=(re,im=0)=>({re,im});
const mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re);
const div=(a,b)=>{const d=b.re*b.re+b.im*b.im;return C((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d);};
const sub=(a,b)=>C(a.re-b.re,a.im-b.im);
const abs=a=>Math.hypot(a.re,a.im);
const arg=a=>Math.atan2(a.im,a.re);
const finite=a=>!!a&&Number.isFinite(a.re)&&Number.isFinite(a.im);
const MAX_RETURN=1<<14;
const ESCAPE=1e150;

function powInt(z,d){let r=C(1),b=z,k=d;while(k>0){if(k&1)r=mul(r,b);b=mul(b,b);k>>=1;}return r;}
/* f^N(z) for f(z) = zᵈ + c. Returns null once |z| passes ESCAPE (the orbit has left every finite scale). */
function iterate(c,d,N,z=C(0)){
  let x=z.re,y=z.im;
  for(let i=0;i<N;i++){
    if(d===2){const t=x*x-y*y+c.re;y=2*x*y+c.im;x=t;}
    else{const p=powInt(C(x,y),d);x=p.re+c.re;y=p.im+c.im;}
    if(!(x*x+y*y<ESCAPE))return null;
  }
  return C(x,y);
}
function returnTime(m,n){
  if(!Number.isInteger(m)||m<2)throw new RangeError('Return multiplier m must be an integer ≥ 2');
  if(!Number.isInteger(n)||n<0)throw new RangeError('Level n must be a non-negative integer');
  const N=m**n;if(N>MAX_RETURN)throw new RangeError('Return time mⁿ = '+N+' exceeds '+MAX_RETURN);
  return N;
}
/* Dₖ = f^(mᵏ)(0), k = 0…n. */
function criticalReturns(c,d,m,n){const out=[];for(let k=0;k<=n;k++)out.push(iterate(c,d,returnTime(m,k)));return out;}
/* Cumulative scale Aₙ for a source. Throws with a readable reason when it is not defined. */
function scale(source,{c,d,m,n,alpha}){
  if(n===0)return C(1);
  if(source==='measured'){
    const D=criticalReturns(c,d,m,n),D0=D[0],Dn=D[n];
    if(!finite(Dn))throw new Error('The critical orbit escapes before return '+returnTime(m,n)+': no measured scale at level '+n+'.');
    if(abs(Dn)<1e-300)throw new Error('f^'+returnTime(m,n)+'(0) = 0: c is a superstable centre, so the measured scale is undefined.');
    return div(D0,Dn);
  }
  if(!finite(alpha)||abs(alpha)<=1)throw new Error('α must be a finite complex number with |α| > 1.');
  return powInt(alpha,n);
}
/* One measured factor αₖ = Dₖ₋₁ / Dₖ (k ≥ 1). */
function measuredAlpha(c,d,m,k){const D=criticalReturns(c,d,m,k);if(!finite(D[k])||!finite(D[k-1])||abs(D[k])<1e-300)return null;return div(D[k-1],D[k]);}
/* (Rⁿf)(w) = Aₙ · f^N(w / Aₙ); null when the orbit escapes. */
function evaluate(c,d,m,n,A,w){const v=iterate(c,d,returnTime(m,n),div(w,A));return v?mul(A,v):null;}
/* Engine camera (z coordinates) after changing the cumulative scale from A to B while the screen keeps its w window:
   w = A z  ⇒  z′ = A z / B. Centre is divided by ρ = B / A, width by |ρ|, and the plane turns by −arg ρ. */
function rescaleCamera(cam,A,B){
  const rho=div(B,A),z=div(C(cam.cx,cam.cy),rho);
  let a=(cam.a||0)-arg(rho);a=Math.atan2(Math.sin(a),Math.cos(a));
  return {cx:z.re,cy:z.im,w:cam.w/abs(rho),a};
}
/* Convergence probes for the panel: critical value and the largest change on the circle |w| = r. */
function probe(c,d,m,n,A,prevA,{r=1,samples=48}={}){
  const value=evaluate(c,d,m,n,A,C(0));
  if(n===0||!prevA)return {value,delta:null,circle:null};
  const before=evaluate(c,d,m,n-1,prevA,C(0));
  let worst=0,escaped=0;
  for(let k=0;k<samples;k++){
    const t=2*Math.PI*k/samples,w=C(r*Math.cos(t),r*Math.sin(t)),a=evaluate(c,d,m,n,A,w),b=evaluate(c,d,m,n-1,prevA,w);
    if(!a||!b){escaped++;continue;}
    worst=Math.max(worst,abs(sub(a,b)));
  }
  return {value,delta:value&&before?abs(sub(value,before)):null,circle:escaped===samples?null:worst,escaped,samples};
}
/* Universality classes (album returnClasses) for degree d, nearest specimen first. */
function classesFor(registry,d,c){
  const list=(registry?.classes||[]).filter(k=>k.criticalDegree===d&&finite(k.alpha?.value));
  const dist=k=>Math.min(...k.specimens.map(s=>finite(s.c?.value)&&c?abs(sub(s.c.value,c)):Infinity),Infinity);
  return list.map(k=>({cls:k,distance:dist(k)})).sort((a,b)=>a.distance-b.distance);
}
function format(z,digits=8){if(!finite(z))return 'undefined';const r=+z.re.toPrecision(digits),i=+Math.abs(z.im).toPrecision(digits);return i===0?String(r):r+(z.im<0?' − ':' + ')+i+'i';}
return {C,mul,div,sub,abs,arg,finite,powInt,iterate,returnTime,criticalReturns,scale,measuredAlpha,evaluate,rescaleCamera,probe,classesFor,format,MAX_RETURN};
});
