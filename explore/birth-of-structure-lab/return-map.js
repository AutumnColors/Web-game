/* Exact finite return-map evaluator for z -> z²+c in normalized coordinates.
   This is a global affine conjugacy of f^k, not a certified polynomial-like restriction. */
(function(root){
'use strict';
const mul=(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re});
function create(c,k,s){
  if(!Number.isInteger(k)||k<1||k>4096||![c.re,c.im,s.re,s.im].every(Number.isFinite)) throw new RangeError('Invalid return map');
  const modulus=Math.hypot(s.re,s.im);
  if(!modulus||!Number.isFinite(1/modulus)) throw new RangeError('Invalid scale');
  const unit={re:s.re/modulus,im:-s.im/modulus};
  function step(u){
    let z=mul(s,u);
    for(let j=0;j<k;j++) z={re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im};
    return mul(unit,{re:z.re/modulus,im:z.im/modulus});
  }
  // Point inspection with the renderer's rule: the f-orbit of z = s·u, escape when |z| > max(2, |c|) (certified),
  // read every k steps; a numerically closed cycle of the return map reports its period and |multiplier| (a finite-orbit result).
  const bound2=Math.max(4,c.re*c.re+c.im*c.im);
  function inspect(u,{limit=200000,pmax=1024}={}){
    let z=mul(s,u), n=0;
    const ret=()=>{ for(let j=0;j<k;j++){ z={re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im}; if(!(z.re*z.re+z.im*z.im<=bound2)){ n++; return true; } } n++; return false; };   // an escape during return n counts as n, as in the renderer
    if(!(z.re*z.re+z.im*z.im<=bound2)) return {kind:'escape',n:0};
    while(n<limit){
      for(let i=0;i<1000;i++) if(ret()) return {kind:'escape',n};
      const a={...z};
      for(let p=1;p<=pmax;p++){
        if(ret()) return {kind:'escape',n};
        if(Math.abs(z.re-a.re)+Math.abs(z.im-a.im)<1e-10){
          let lr=1,li=0,w={...z};
          for(let q=0;q<p*k;q++){ const t=2*(lr*w.re-li*w.im); li=2*(lr*w.im+li*w.re); lr=t; w={re:w.re*w.re-w.im*w.im+c.re,im:2*w.re*w.im+c.im}; }
          const lam=Math.hypot(lr,li); if(lam<1) return {kind:'inside',period:p,lam,n};
          break;
        }
      }
    }
    return {kind:'open',n};
  }
  return {step,inspect,period:k,scale:{...s},parameter:{...c},status:'finite return-map normalization (global affine conjugacy of f^k); not a certified polynomial-like renormalization'};
}
const api={create};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else root.ReturnMap=api;
})(typeof globalThis!=='undefined'?globalThis:this);
