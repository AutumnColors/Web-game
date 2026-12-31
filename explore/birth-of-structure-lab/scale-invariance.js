/* Scalar microscope: logarithmic radius s=-log(x), x>0. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ScaleInvariance=api;
})(globalThis,()=>{
 'use strict';
 const TAU=2*Math.PI;
 const phase=(kind,s)=>kind==='invariant'?-s:s*s;
 const value=(kind,s)=>Math.sin(phase(kind,s));
 const cycles=(kind,depth,span)=>Math.abs(phase(kind,depth+span)-phase(kind,depth))/TAU;
 // Solve (depth+span)^2-depth^2=3*2π for a resolved three-cycle window.
 const detailSpan=depth=>Math.min(TAU,3*TAU/(Math.sqrt(depth*depth+3*TAU)+depth));
 const scaleFactor=depth=>Math.exp(depth);
 // Same normalized point before and after one exact similarity step. Divide by 2 only for the color ramp.
 const mismatch=(kind,s)=>kind==='invariant'?0:value(kind,s+TAU)-value(kind,s);
 const rgb=v=>{
  if(!Number.isFinite(v))return [7,15,23];
  const base=[21,38,50],end=v<0?[239,151,96]:[114,232,206],t=Math.min(1,Math.abs(v));
  return base.map((c,i)=>Math.round(c+(end[i]-c)*t));
 };
 return {TAU,phase,value,cycles,detailSpan,scaleFactor,mismatch,rgb};
});
