/* Ordered Farey neighbors. T adds the second vector to the first; S swaps them. */
(function(root){
'use strict';
const MAX_Q=1000000;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const initial=()=>[[1,2],[0,1]];
const seed=m=>{if(![1,2,3].includes(m))throw Error('unknown metallic mode');return [[1,m],[0,1]];};
const det=([a,b])=>a[0]*b[1]-b[0]*a[1];
const fraction=a=>a[0]/a[1];
const text=a=>a.join('/');
function apply(pair,op){
 if(op==='S')return [pair[1],pair[0]];
 if(op!=='T')throw Error('unknown operation');
 const a=add(...pair);
 return a[1]>MAX_Q?null:[a,pair[1]];
}
function generation(pair,m){
 let result=apply(pair,'S');
 for(let i=0;i<m;i++){result=apply(result,'T');if(!result)return null;}
 return result;
}
function point(theta){
 const t=2*Math.PI*theta;
 return [Math.cos(t)/2-Math.cos(2*t)/4,Math.sin(t)/2-Math.sin(2*t)/4];
}
const rootOf=a=>point(fraction(a));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const limit=m=>2/(m+Math.sqrt(m*m+4));
const gap=([a,b])=>Math.abs(det([a,b]))/(a[1]*b[1]);
const api={MAX_Q,add,initial,seed,det,fraction,text,apply,generation,point,rootOf,distance,limit,gap};
if(typeof module==='object')module.exports=api;else root.FareyArithmetic=api;
})(typeof globalThis==='undefined'?this:globalThis);
