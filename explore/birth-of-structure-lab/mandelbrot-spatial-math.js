/* Parameter-plane similarities, including finite measured return-scale sequences. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MandelbrotSpatialMath=api;})(globalThis,()=>{
 'use strict';
 const delta=4.66920160910299;
 const accumulation=Object.freeze({re:-1.4011551890920506,im:0});
 const wrap=a=>{a=(a+Math.PI)%(2*Math.PI);if(a<0)a+=2*Math.PI;return a-Math.PI;};
 function frame(center,width,action,step){
  if(!Number.isFinite(center?.re)||!Number.isFinite(center?.im)||!Number.isFinite(width)||width<=0||!Number.isSafeInteger(step)||step<0)throw Error('Invalid scale experiment');
  if(typeof action==='number')action={kind:'similarity',re:action,im:0};
  let w=width,a=0;
  if(action?.kind==='similarity'){
   const factor=Math.hypot(action.re,action.im);
   if(!Number.isFinite(factor)||factor<=1)throw Error('Invalid similarity');
   w=width/factor**step;
   a=wrap(-step*Math.atan2(action.im,action.re));
  }else if(action?.kind==='measured'){
   if(step>action.distances.length)throw Error('Measured sequence exhausted');
   if(step)w=action.span*action.distances[step-1];
  }else throw Error('Unknown scaling action');
  if(!Number.isFinite(w)||w<=0)throw Error('Scaling exceeds numerical resolution');
  return {cx:center.re,cy:center.im,w,a};
 }
 function nextFrame(center,width,action,step){
  if(action.kind==='measured'&&step>=action.distances.length)return null;
  return frame(center,width,action,step+1);
 }
 return {delta,accumulation,frame,nextFrame};
});
