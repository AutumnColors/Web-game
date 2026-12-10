'use strict';
importScripts('../../shared/universality/return-field.js','../../shared/field-raster.js');
const U=UniversalityReturnField;
self.onmessage=({data:{c,n,k,camera,W,H,component,layer}})=>{
 const C=U.complex.C,N=2**n;
 let s=0;for(let j=0;j<N;j++)s=s*s+c;let sn=s;for(let j=0;j<N;j++)sn=sn*sn+c;
 const a=sn/s,input=k?sn:s,output=k===3?sn:s,iterations=k>=2?2*N:N;
 const raw=new Float64Array(W*H),imag=component==="combined"?new Float64Array(W*H):null;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const [re,im]=FieldRaster.coordinates(camera,W,H,x,y);
  const q=U.sampleNative(C(c),2,iterations,C(input),C(re,im),1e150,true);
  raw[y*W+x]=q.z?q.z[imag?"re":component]/output:NaN;
  if(imag)imag[y*W+x]=q.z?q.z.im/output:NaN;
 }
 const values=new Float32Array(raw.length);
 function crosses(field,i){const v=field[i],r=i%W<W-1?field[i+1]:NaN,d=i+W<field.length?field[i+W]:NaN;return Number.isFinite(v)&&(v===0||(Number.isFinite(r)&&Math.sign(v)!==Math.sign(r))||(Number.isFinite(d)&&Math.sign(v)!==Math.sign(d)));}
 for(let i=0;i<raw.length;i++){
  const v=raw[i];
  if(imag){values[i]=!Number.isFinite(v)||!Number.isFinite(imag[i])?NaN:Number(crosses(raw,i))+2*Number(crosses(imag,i));}
  else if(layer==='zero'){const right=i%W<W-1?raw[i+1]:NaN,down=i+W<raw.length?raw[i+W]:NaN;values[i]=!Number.isFinite(v)?NaN:v===0||v*right<0||v*down<0?1:0;}
  else values[i]=Math.asinh(v);
 }
 self.postMessage({a,values},[values.buffer]);
};
