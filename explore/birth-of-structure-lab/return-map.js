/* Exact finite return-map evaluator for z -> z²+c in normalized coordinates.
   This is a global affine conjugacy of f^k, not a certified polynomial-like restriction. */
(function(root){
'use strict';
const mul=(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re});
function create(c,k,s){
  if(!Number.isInteger(k)||k<1||k>12||![c.re,c.im,s.re,s.im].every(Number.isFinite)) throw new RangeError('Invalid return map');
  const modulus=Math.hypot(s.re,s.im);
  if(!modulus||!Number.isFinite(1/modulus)) throw new RangeError('Invalid scale');
  const unit={re:s.re/modulus,im:-s.im/modulus};
  function step(u){
    let z=mul(s,u);
    for(let j=0;j<k;j++) z={re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im};
    return mul(unit,{re:z.re/modulus,im:z.im/modulus});
  }
  return {step,period:k,scale:{...s},parameter:{...c}};
}
const api={create};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else root.ReturnMap=api;
})(typeof globalThis!=='undefined'?globalThis:this);
