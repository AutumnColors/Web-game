/* Uniform spatial magnification in the quadratic parameter plane. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MandelbrotSpatialMath=api;})(globalThis,()=>{
 'use strict';
 const delta=4.66920160910299;
 const accumulation=Object.freeze({re:-1.4011551890920506,im:0});
 function frame(center,width,factor,step){
  if(!Number.isFinite(center?.re)||!Number.isFinite(center?.im)||!Number.isFinite(width)||width<=0||!Number.isFinite(factor)||factor<=1||!Number.isSafeInteger(step)||step<0)throw Error('Invalid scale experiment');
  const w=width/factor**step;
  if(!Number.isFinite(w)||w<=0)throw Error('Scaling exceeds numerical resolution');
  return {cx:center.re,cy:center.im,w,a:0};
 }
 return {delta,accumulation,frame};
});
