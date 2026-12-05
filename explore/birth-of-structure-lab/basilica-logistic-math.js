/* Pure quadratic-family bridge. Bifurcation samples are computed in u, then transformed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BasilicaLogisticMath=api;})(globalThis,()=>{
'use strict';
const phi=(1+Math.sqrt(5))/2;
function fixed(c){if(!Number.isFinite(c)||c>0.25)throw RangeError('Real fixed points require c ≤ 1/4');const d=Math.sqrt(1-4*c);return [(1+d)/2,(1-d)/2];}
function parameter(c,branch=1){if(branch!==1&&branch!==-1)throw RangeError('Choose a fixed-point branch');return 2*fixed(c)[branch===1?0:1];}
const quadraticParameter=r=>r*(2-r)/4;
const toReal=(x,r)=>r*(.5-x);
function toLogistic(u,r){if(!r)throw RangeError('r=0 is a singular coordinate limit');return .5-u/r;}
const step=(u,c)=>u*u+c;
const complexStep=([u,v],c)=>[u*u-v*v+c,2*u*v];
function orbit(r,burn=800,count=120,x0=.5){
 if(!Number.isFinite(r)||r<0||r>4)throw RangeError('r outside [0,4]');
 // r=0 is the limiting constant map, not an invertible conjugacy.
 if(r===0)return Array(count).fill(0);
 const c=quadraticParameter(r);let u=toReal(x0,r);for(let i=0;i<burn;i++)u=step(u,c);
 return Array.from({length:count},()=>{u=step(u,c);return toLogistic(u,r);});
}
return {phi,fixed,parameter,quadraticParameter,toReal,toLogistic,step,complexStep,orbit};
});
