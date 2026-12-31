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
 return {TAU,phase,value,cycles,detailSpan,scaleFactor};
});
