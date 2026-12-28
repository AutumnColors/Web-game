/* Coordinates of the two-direction Feigenbaum gallery, 2026-12-28.
 * Paired numerical representatives, not a conjugacy: c_minus = c* - .45/delta^n,
 * c_plus solves f^(2^n)(0)=0 with primitive period 2^n, and s=|f_c*^(2^n)(0)|.
 * Preserve the gallery's computed doubles (high-precision critical-return roots and scales).
 */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.FeigenbaumGallery=factory();
})(globalThis,()=>{
'use strict';
const limit=-1.4011551890920506,delta=4.66920160910299;
// [chaotic parameter, superstable parameter, common spatial unit]
const rows=[
 [-1.8511551890920506,0,1.4011551890920506],
 [-1.4975314087700975,-1,0.5620806748275294],
 [-1.4217960240241199,-1.3107026413368328,0.22345164662187153],
 [-1.4055758238514982,-1.3815474844320614,0.089259372107386],
 [-1.4021019536847015,-1.3969453597045607,0.035658739605254654],
 [-1.4013579570750834,-1.4002530812147829,0.014246814198988038],
 [-1.401198615784665,-1.400961962944841,0.005692092316816358]
];
// Native Julia's portrait max width at c=0 is 2.2 × 2.08 = 4.576.
// Use a single window factor for both sides and every level, below that limit
// at level zero, so the viewer never silently clamps just one of a pair.
const cameraSpan=3.2;
function frames(){
 const pairs=rows.flatMap(([chaotic,periodic,scale],level)=>{
  const period=2**level;
  const common={generation:level,period,scale,width:cameraSpan*scale,iterations:Math.max(350,110*period),cameraAngle:level%2?Math.PI:0};
  return [
   {...common,side:'chaotic',at:[chaotic,0],fixed:[0,0],label:period+' chaotic band'+(period===1?'':'s')},
   {...common,side:'periodic',at:[periodic,0],fixed:[0,0],label:period+' attracting point'+(period===1?'':'s')}
  ];
 });
 const last=pairs.at(-1);
 return [...pairs,{...last,fixed:[0,0],side:'limit',at:[limit,0],period:null,label:'Feigenbaum accumulation'}];
}
return {limit,delta,frames};
});
