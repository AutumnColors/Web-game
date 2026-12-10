'use strict';
importScripts('../../shared/universality/return-field.js','../../shared/field-raster.js');
const U=UniversalityReturnField;
self.onmessage=({data:{system,n,k,camera,W,H,component,layer}})=>{
 const X=U.complex,C=U.C,degree=system.d,N=system.p*system.m**n,parameter=C(...system.c);
 const s=U.iterateNative(parameter,degree,N),sn=k?U.iterateNative(parameter,degree,N*system.m):s;
 const a=k?X.div(sn,s):C(1),input=k?sn:s,output=k===3?sn:s,iterations=k>=2?N*system.m:N;
 const finite=z=>Number.isFinite(z.re)&&Number.isFinite(z.im)&&X.abs(z)>1e-14;
 if(!finite(input)||!finite(output)){self.postMessage({error:'Return scale below precision limit'});return;}
 const raw=new Float64Array(W*H),imag=component==="combined"?new Float64Array(W*H):null;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const [re,im]=FieldRaster.coordinates(camera,W,H,x,y);
  const q=U.sampleNative(parameter,degree,iterations,input,C(re,im),1e150,true);
  const z=q.z?X.div(q.z,output):null;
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
 self.postMessage({a,values,N,iterations},[values.buffer]);
};
