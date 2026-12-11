/* Family-specific constructors; the normalized return engine remains shared. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./return-field.js'):root.UniversalityReturnField);if(typeof module==='object'&&module.exports)module.exports=api;else root.UniversalityReturnFamily=api;})(globalThis,U=>{
'use strict';
const X=U.complex,C=U.C;
function sineCenter(lambda,N){let x=0;for(let i=0;i<N;i++)x=lambda*Math.cos(Math.PI*x)-.5;return x;}
function sineCascade(levels){
 const rows=[{p:1,c:.5,res:0}];let gap=.5;
 for(let n=1;n<=levels;n++){
  const prev=rows.at(-1).c,p=2**n,lo=prev+gap*.015,hi=Math.min(1,prev+gap*1.1);
  let left=lo,fl=sineCenter(lo,p),root=null;
  for(let j=1;j<=1000;j++){
   const right=lo+(hi-lo)*j/1000,fr=sineCenter(right,p);
   if(fl*fr<0){
    let a=left,b=right,fa=fl;
    for(let k=0;k<52;k++){const mid=(a+b)/2,f=sineCenter(mid,p);if(fa*f<=0)b=mid;else{a=mid;fa=f;}}
    const r=(a+b)/2;
    if(Math.abs(sineCenter(r,p))<1e-9&&Math.abs(sineCenter(r,p/2))>1e-9){root=r;break;}
   }left=right;fl=fr;
  }
  if(root===null)break;
  const row={p,c:root,res:Math.abs(sineCenter(root,p)),a:sineCenter(root,p/2)};
  if(n>=2){row.delta=gap/(root-prev);row.alpha=rows.at(-1).a/row.a;}rows.push(row);gap=root-prev;
 }
 const last=rows.at(-1),delta=last.delta;
 return {rows,star:delta>1?last.c+gap/(delta-1):null,levels:rows.length-1};
}
function returnTime(system,n){
 if(system.recurrence!=='fibonacci')return system.p*system.m**n;
 let a=1,b=2;for(let i=0;i<n;i++){const t=a+b;a=b;b=t;}return a;
}
function valid(system){
 if(system.recurrence!==undefined&&system.recurrence!=='fibonacci')return false;
 if(system.recurrence==='fibonacci'&&((system.family||'polynomial')!=='polynomial'||system.d!==2||system.p!==1||system.c[1]!==0))return false;
 const f=system.family||'polynomial';
 if(f==='polynomial')return true;
 if(system.d!==2||system.m!==2||system.p!==1)return false;
 if(f==='sine')return system.c[1]===0&&system.c[0]>.5&&system.c[0]<=1;
 return f==='universal'&&Array.isArray(system.coefficients)&&system.coefficients.length>=2&&system.coefficients.length<=16&&system.coefficients.every(Number.isFinite)&&system.coefficients[0]===1&&system.coefficients[1]!==0;
}
function make(system){
 const family=system.family||'polynomial',lambda=system.c[0],b=system.coefficients;
 if(family==='polynomial')return null;
 function step(z,derivatives=false){
  if(family==='sine'){
   const x=Math.PI*z.re,y=Math.PI*z.im,v=C(lambda*Math.cos(x)*Math.cosh(y)-.5,-lambda*Math.sin(x)*Math.sinh(y));
   if(!derivatives)return {v};
   return {v,d:C(-lambda*Math.PI*Math.sin(x)*Math.cosh(y),-lambda*Math.PI*Math.cos(x)*Math.sinh(y)),dd:X.scale(X.add(v,C(.5)),-(Math.PI**2))};
  }
  const w=X.mul(z,z);let v=C(b.at(-1)),d=C(0),dd=C(0);
  for(let k=b.length-2;k>=0;k--){if(derivatives){dd=X.add(X.mul(dd,w),X.scale(d,2));d=X.add(X.mul(d,w),v);}v=X.add(X.mul(v,w),C(b[k]));}
  return derivatives?{v,d:X.scale(X.mul(z,d),2),dd:X.add(X.scale(d,2),X.scale(X.mul(w,dd),4))}:{v};
 }
 function iterate(N,z=C(0)){
  for(let j=0;j<N;j++){z=step(z).v;if(!X.isFinite(z)||X.abs(z)>1e100)return null;}return z;
 }
 function jet(N,z,input=C(1)){
  let d=input,dd=C(0);
  for(let j=0;j<N;j++){const q=step(z,true);dd=X.add(X.mul(q.d,dd),X.mul(q.dd,X.mul(d,d)));d=X.mul(q.d,d);z=q.v;if(!X.isFinite(z)||X.abs(z)>1e70||!X.isFinite(d)||!X.isFinite(dd))return null;}
  return {v:z,d,dd};
 }
 return {step,iterate,jet};
}
return {valid,make,sineCenter,sineCascade,returnTime};
});
