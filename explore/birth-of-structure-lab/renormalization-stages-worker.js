'use strict';
importScripts('../../shared/universality/return-field.js','../../shared/field-raster.js');
const U=UniversalityReturnField;
self.onmessage=({data:{system,n,k,camera,W,H,component,layer,angle=0,coordinates="cartesian"}})=>{
 const X=U.complex,C=U.C,degree=system.d,N=system.p*system.m**n,parameter=C(...system.c);
 const s=U.iterateNative(parameter,degree,N),sn=k?U.iterateNative(parameter,degree,N*system.m):s;
 const a=k?X.div(sn,s):C(1),input=k?sn:s,output=k===3?sn:s,iterations=k>=2?N*system.m:N;
 const finite=z=>Number.isFinite(z.re)&&Number.isFinite(z.im)&&X.abs(z)>1e-14;
 if(!finite(input)||!finite(output)){self.postMessage({error:'Return scale below precision limit'});return;}
 const theta=angle*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta);
 const canonical=coordinates==='canonical';
 let base,b,valid=0,deformation=0;
 function evaluate(z){
  const q=U.sampleNative(parameter,degree,iterations,input,z,1e150,true);
  if(!q.z)return null;
  const value=X.div(q.z,output);
  const derivative=q.flag===U.FLAG.CRITICAL?C(0):X.mul(X.div(input,output),C(10**q.v*Math.cos(q.phase),10**q.v*Math.sin(q.phase)));
  return {value,derivative};
 }
 if(canonical){
  // Coefficient of z^D from the critical orbit, not a fitted contour.
  let z=parameter;b=X.div(X.powInt(input,degree),output);
  for(let j=1;j<iterations;j++){b=X.mul(b,X.scale(X.powInt(z,degree-1),degree));z=X.add(X.powInt(z,degree),parameter);}
  base=X.div(z,output);
  if(!finite(b)||!X.isFinite(base)){self.postMessage({error:'Canonical coefficient unavailable'});return;}
 }
 function canonicalSample(w){
  if(X.abs(w)<1e-8)return {value:base,z:C(0)};
  // Continue the inverse branch z~w along a radial path, using guarded Newton.
  let z=C(0),last=C(0);
  for(let j=1;j<=4;j++){
   const v=X.scale(w,j/4),target=X.add(base,X.mul(b,X.powInt(v,degree)));
   z=X.add(last,X.scale(w,1/4));let ok=false;
   for(let it=0;it<9;it++){
    const q=evaluate(z);if(!q||!X.isFinite(q.value))return null;
    const r=X.sub(q.value,target);
    if(X.abs(r)<=1e-9*Math.max(1,X.abs(target))){ok=true;break;}
    const step=X.div(r,q.derivative);
    if(!X.isFinite(step)||X.abs(step)>Math.max(.15,X.abs(w)))return null;
    z=X.sub(z,step);
   }
   if(!ok||X.abs(X.sub(z,last))>Math.max(.2,X.abs(w)*.8))return null;
   last=z;
  }
  const q=evaluate(z);return q?{value:q.value,z}:null;
 }
 const raw=new Float64Array(W*H),imag=component==="combined"?new Float64Array(W*H):null;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const [re,im]=FieldRaster.coordinates(camera,W,H,x,y);
  const w=C(re,im);let z;
  if(canonical){const q=canonicalSample(w);z=q?.value;if(q){valid++;deformation+=X.abs(X.sub(q.z,w));}}
  else {const q=U.sampleNative(parameter,degree,iterations,input,w,1e150,true);z=q.z?X.div(q.z,output):null;}
  if(z&&angle!==0)z=C(z.re*cos+z.im*sin,z.im*cos-z.re*sin);
  raw[y*W+x]=z?z[imag?"re":component]:NaN;
  if(imag)imag[y*W+x]=z?z.im:NaN;
 }
 const values=new Float32Array(raw.length);
 function crosses(field,i){const v=field[i],r=i%W<W-1?field[i+1]:NaN,d=i+W<field.length?field[i+W]:NaN;return Number.isFinite(v)&&(v===0||(Number.isFinite(r)&&Math.sign(v)!==Math.sign(r))||(Number.isFinite(d)&&Math.sign(v)!==Math.sign(d)));}
 for(let i=0;i<raw.length;i++){
  const v=raw[i];
  if(imag){values[i]=!Number.isFinite(v)||!Number.isFinite(imag[i])?NaN:Number(crosses(raw,i))+2*Number(crosses(imag,i));}
  else if(layer==='zero'){const right=i%W<W-1?raw[i+1]:NaN,down=i+W<raw.length?raw[i+W]:NaN;values[i]=!Number.isFinite(v)?NaN:v===0||v*right<0||v*down<0?1:0;}
  else values[i]=Math.asinh(v);
 }
 self.postMessage({a,values,N,iterations,coverage:canonical?valid/raw.length:null,deformation:valid?deformation/valid:null},[values.buffer]);
};
