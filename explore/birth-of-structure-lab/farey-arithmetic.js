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
// Multiplier-coordinate continuation for a selected hyperbolic component.
// A child is accepted only if a primitive superstable center is found and
// its +1 internal ray approaches the requested parent attachment.
const MAX_PARENT=32;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], scale=(a,n)=>[a[0]*n,a[1]*n];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]], abs=a=>Math.hypot(...a);
const div=(a,b)=>{const d=b[0]**2+b[1]**2;return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];};
const unit=t=>[Math.cos(2*Math.PI*t),Math.sin(2*Math.PI*t)];
const main=()=>({period:1,center:[0,0],cusp:[.25,0],path:[]});
function jet(w,c,p){
 let z=w,D=[1,0],V=[0,0],H=[0,0],M=[0,0];
 for(let i=0;i<p;i++){
  H=add(scale(mul(D,D),2),scale(mul(z,H),2));
  M=add(scale(mul(V,D),2),scale(mul(z,M),2));
  D=scale(mul(z,D),2);V=add(scale(mul(z,V),2),[1,0]);z=add(mul(z,z),c);
  if(!(abs(z)<1e6))return null;
 }
 return {z,D,V,H,M};
}
function solve(w,c,p,lambda){
 for(let i=0;i<50;i++){
  const j=jet(w,c,p);if(!j)return null;
  const A=sub(j.z,w),B=sub(j.D,lambda);
  if(abs(A)<2e-12&&abs(B)<2e-10)return {w,c};
  const a=sub(j.D,[1,0]),delta=sub(mul(a,j.M),mul(j.V,j.H));
  if(!(abs(delta)>1e-25))return null;
  w=add(w,div(sub(mul(j.V,B),mul(j.M,A)),delta));
  c=add(c,div(sub(mul(j.H,A),mul(a,B)),delta));
  if(!Number.isFinite(abs(c)))return null;
 }
 return null;
}
function ray(parent,theta,r=1){
 const u=scale(unit(theta),r);
 if(parent.period===1)return sub(scale(u,.5),scale(mul(u,u),.25));
 if(parent.period===2&&distance(parent.center,[-1,0])<1e-9)return add([-1,0],scale(u,.25));
 if(r===1&&(theta===0||theta===1))return parent.cusp;
 let w=[0,0],c=parent.center;
 for(let i=1;i<=40;i++){
  const s=solve(w,c,parent.period,scale(u,i/40));
  if(!s)return null;w=s.w;c=s.c;
 }
 return c;
}
function center(p,start){
 let c=start;
 for(let i=0;i<70;i++){
  const j=jet([0,0],c,p);if(!j)return null;
  if(abs(j.z)<1e-11){
   let z=[0,0];for(let k=1;k<p;k++){z=add(mul(z,z),c);if(abs(z)<1e-8)return null;}
   return c;
  }
  const d=div(j.z,j.V);let next=null;
  for(let t=1;t>=1/1024;t/=2){
   const x=sub(c,scale(d,t)),o=jet([0,0],x,p);
   if(o&&abs(o.z)<abs(j.z)){next=x;break;}
  }
  if(!next)return null;c=next;
 }
 return null;
}
function descend(parent,a){
 const [n,q]=a,p=parent.period*q;
 if(n<=0||n>=q||p>MAX_PARENT)return null;
 const theta=fraction(a),cusp=ray(parent,theta),inward=ray(parent,theta,.98);
 if(!cusp||!inward)return null;
 const outward=sub(cusp,inward),size=abs(outward);
 if(!(size>1e-13))return null;
 const seen=[];
 for(const factor of [25/q**2,50/q**2,100/q**2,12/q**2,200/q**2,6/q**2,400/q**2]){
  for(const bend of [0,.2,-.2,.5,-.5,1,-1]){
   const guess=add(cusp,mul(scale(outward,factor),[Math.cos(bend),Math.sin(bend)]));
   const c=center(p,guess);if(!c||distance(c,cusp)<1e-12||seen.some(s=>distance(s,c)<1e-10))continue;
   seen.push(c);
   const child={period:p,center:c,cusp,path:[...parent.path,text(a)]};
   const end=ray(child,0,.99);
   if(end&&distance(end,cusp)/distance(c,cusp)<.08)return child;
  }
 }
 return null;
}
const api={MAX_PARENT,main,ray,descend,MAX_Q,add,initial,seed,det,fraction,text,apply,generation,point,rootOf,distance,limit,gap};
if(typeof module==='object')module.exports=api;else root.FareyArithmetic=api;
})(typeof globalThis==='undefined'?this:globalThis);
