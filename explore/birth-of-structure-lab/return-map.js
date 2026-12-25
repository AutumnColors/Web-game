/* Exact finite return-map evaluator for z -> zᵈ + c (integer d ≥ 2, default 2) in normalized coordinates.
   This is a global affine conjugacy of f^k, not a certified polynomial-like restriction.
   f^k is evaluated by repeated iteration; the composed polynomial (degree dᵏ) is never expanded. */
(function(root){
'use strict';
const MAX_PERIOD=4096;
const mul=(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re});
/* zᵏ for k ≥ 1 by repeated squaring, in the same operation order as sampleReturnMap (engine.js). */
function power(z,k){
  let w={re:1,im:0},b=z;
  for(;;){ if(k&1) w=mul(w,b); k>>=1; if(!k) return w; b={re:b.re*b.re-b.im*b.im,im:2*b.re*b.im}; }
}
function create(c,k,s,degree=2){
  if(!Number.isInteger(k)||k<1||k>MAX_PERIOD||![c.re,c.im,s.re,s.im].every(Number.isFinite)) throw new RangeError('Invalid return map');
  if(!Number.isInteger(degree)||degree<2||degree>1000) throw new RangeError('Invalid degree');
  const modulus=Math.hypot(s.re,s.im);
  if(!modulus||!Number.isFinite(1/modulus)) throw new RangeError('Invalid scale');
  const unit={re:s.re/modulus,im:-s.im/modulus};
  const f=degree===2?z=>({re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im})
    :z=>{const p=mul(power(z,degree-1),z);return {re:p.re+c.re,im:p.im+c.im};};
  // f′(z)·l, with z the point before the step
  const tangent=degree===2?(l,z)=>({re:2*(l.re*z.re-l.im*z.im),im:2*(l.re*z.im+l.im*z.re)})
    :(l,z)=>{const p=mul(power(z,degree-1),l);return {re:degree*p.re,im:degree*p.im};};
  function step(u){
    let z=mul(s,u);
    for(let j=0;j<k;j++) z=f(z);
    return mul(unit,{re:z.re/modulus,im:z.im/modulus});
  }
  // Point inspection with the renderer's rule: the f-orbit of z = s·u, escape when |z| > max(2, |c|) (certified for d ≥ 2),
  // read every k steps; a numerically closed cycle of the return map reports its period and |multiplier| (a finite-orbit result).
  const bound2=Math.max(4,c.re*c.re+c.im*c.im);
  function inspect(u,{limit=200000,pmax=1024}={}){
    let z=mul(s,u), n=0;
    const ret=()=>{ for(let j=0;j<k;j++){ z=f(z); if(!(z.re*z.re+z.im*z.im<=bound2)){ n++; return true; } } n++; return false; };   // an escape during return n counts as n, as in the renderer
    if(!(z.re*z.re+z.im*z.im<=bound2)) return {kind:'escape',n:0};
    while(n<limit){
      for(let i=0;i<1000;i++) if(ret()) return {kind:'escape',n};
      const a={...z};
      for(let p=1;p<=pmax;p++){
        if(ret()) return {kind:'escape',n};
        if(Math.abs(z.re-a.re)+Math.abs(z.im-a.im)<1e-10){
          let l={re:1,im:0},w={...z};
          for(let q=0;q<p*k;q++){ l=tangent(l,w); w=f(w); }
          const lam=Math.hypot(l.re,l.im); if(lam<1) return {kind:'inside',period:p,lam,n};
          break;
        }
      }
    }
    return {kind:'open',n};
  }
  return {step,inspect,degree,period:k,scale:{...s},parameter:{...c},status:'finite return-map normalization (global affine conjugacy of f^k); not a certified polynomial-like renormalization'};
}
const api={create,MAX_PERIOD};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else root.ReturnMap=api;
})(typeof globalThis!=='undefined'?globalThis:this);
