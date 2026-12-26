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
// Dense complex coefficients, ascending powers. Trailing zeroes are removed
// before constructing the replay address, so d is the actual polynomial degree.
const nonzero=c=>c[0]!==0||c[1]!==0;
const pair=c=>Array.isArray(c)&&c.length===2&&c.every(Number.isFinite);
function parseCoefficients(text){
 const entries=text.split(',').map(t=>t.trim());
 if(entries.length>33||entries.some(t=>!t))throw Error('Enter 1–33 comma-separated coefficients (degree ≤ 32).');
 const coefficients=entries.map(t=>{
  const parts=t.split(':').map(x=>x.trim());
  if(parts.length>2||parts.some(x=>!x||!Number.isFinite(Number(x))))throw Error('Use real numbers or re:im complex pairs.');
  return [Number(parts[0]),Number(parts[1]||0)];
 });
 while(coefficients.length>1&&!nonzero(coefficients.at(-1)))coefficients.pop();
 return coefficients;
}
function denseEven(b){const a=[];b.forEach((v,i)=>{if(i)a.push([0,0]);a.push(Array.isArray(v)?[...v]:[v,0]);});return a;}
function localOrder(system){if(system.family!=='editable')return system.d;return system.coefficients.findIndex((c,i)=>i>0&&nonzero(c));}
function symmetry(system){
 const a=system.coefficients;let order=0;
 const gcd=(x,y)=>y?gcd(y,x%y):x;
 a.forEach((c,i)=>{if(i&&nonzero(c))order=gcd(order,i);});
 return {order:Math.max(1,order),real:a.every(c=>c[1]===0)};
}
function valid(system){
 if(system.recurrence!==undefined&&system.recurrence!=='fibonacci')return false;
 if(system.recurrence==='fibonacci'&&((system.family||'polynomial')!=='polynomial'||system.d!==2||system.p!==1||system.c[1]!==0))return false;
 const f=system.family||'polynomial';
 if(f==='polynomial')return true;
 if(f==='editable'){
  const a=system.coefficients;
  return !system.recurrence&&Array.isArray(a)&&a.length>=1&&a.length<=33&&a.every(pair)&&
   system.d===a.length-1&&(a.length===1||nonzero(a.at(-1)))&&
   (system.normalization==='return'||(system.normalization==='fixed'&&Number.isFinite(system.scale)&&Math.abs(system.scale)>=.05&&Math.abs(system.scale)<=2))&&
   Number.isInteger(system.m)&&system.m>=2&&system.m<=9&&Number.isInteger(system.p)&&system.p>=1;
 }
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
  if(family==='editable'){
   // Horner with complex coefficients; derivatives are evaluated only for
   // landmarks and inverse coordinates, never for ordinary raster sampling.
   let vr=b.at(-1)[0],vi=b.at(-1)[1],dr=0,di=0,ddr=0,ddi=0;
   const {re:x,im:y}=z;
   for(let k=b.length-2;k>=0;k--){
    if(derivatives){
     [ddr,ddi]=[ddr*x-ddi*y+2*dr,ddr*y+ddi*x+2*di];
     [dr,di]=[dr*x-di*y+vr,dr*y+di*x+vi];
    }
    [vr,vi]=[vr*x-vi*y+b[k][0],vr*y+vi*x+b[k][1]];
   }
   return derivatives?{v:C(vr,vi),d:C(dr,di),dd:C(ddr,ddi)}:{v:C(vr,vi)};
  }
  const w=X.mul(z,z);let v=C(b.at(-1)),d=C(0),dd=C(0);
  for(let k=b.length-2;k>=0;k--){if(derivatives){dd=X.add(X.mul(dd,w),X.scale(d,2));d=X.add(X.mul(d,w),v);}v=X.add(X.mul(v,w),C(b[k]));}
  return derivatives?{v,d:X.scale(X.mul(z,d),2),dd:X.add(X.scale(d,2),X.scale(X.mul(w,dd),4))}:{v};
 }
 function iterate(N,z=C(0)){
  const zeroAtOrigin=family==='editable'&&b.length>1&&!nonzero(b[0]);
  for(let j=0;j<N;j++){
   const previous=z;z=step(z).v;
   if(!X.isFinite(z)||X.abs(z)>1e100)return null;
   // In a zero-fixed polynomial (notably H), repeated squaring can
   // underflow to exactly zero; do not paint the resulting zero plate as a contour.
   if(zeroAtOrigin&&z.re===0&&z.im===0&&(previous.re!==0||previous.im!==0)&&X.abs(previous)<1e-100)return null;
  }return z;
 }
 function jet(N,z,input=C(1)){
  let d=input,dd=C(0);
  for(let j=0;j<N;j++){const q=step(z,true);dd=X.add(X.mul(q.d,dd),X.mul(q.dd,X.mul(d,d)));d=X.mul(q.d,d);z=q.v;if(!X.isFinite(z)||X.abs(z)>1e70||!X.isFinite(d)||!X.isFinite(dd))return null;}
  return {v:z,d,dd};
 }
 return {step,iterate,jet};
}
// With fixed normalization s0=1 and s_n=a^n, so A is the actual
// user-supplied map (or its chosen base return); H(0)=0 poses no singularity.
function stageScales(system,n,k,iterate){
 const N=returnTime(system,n),nextN=returnTime(system,n+1);
 const fixed=system.family==='editable'&&system.normalization==='fixed';
 const s=fixed?C(system.scale**n):iterate(N),sn=k?(fixed?C(system.scale**(n+1)):iterate(nextN)):s;
 if(!s||!sn)return {error:'Return unavailable: the orbit of 0 exceeded the numeric guard. Try fixed spatial scaling.'};
 const finite=z=>X.isFinite(z)&&X.abs(z)>1e-14;
 if(!finite(s)||!finite(sn))return {error:'Return scale is zero or below precision limit. Choose fixed spatial scaling.'};
 return {a:k?X.div(sn,s):C(1),input:k?sn:s,output:k===3?sn:s,iterations:k>=2?nextN:N};
}
return {valid,make,sineCenter,sineCascade,returnTime,parseCoefficients,denseEven,localOrder,symmetry,stageScales};
});
