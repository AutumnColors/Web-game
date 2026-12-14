'use strict';
/* Separate state spaces: complex Hénon, canonical torus maps, and unitary amplitudes. */
(function(root){
 const mod=(x,m=1)=>((x%m)+m)%m, TAU=2*Math.PI;
 const K=typeof module!=='undefined'&&module.exports?require('./family-kernels.js').kernel:root.FamilyKernels.kernel;
 const henon=K.henonStep,green=K.henonGreen;
 function standard(s,k,back=false){
  let [q,p]=s;
  if(back){q=mod(q-p,TAU);p=mod(p-k*Math.sin(q),TAU);}
  else {p=mod(p+k*Math.sin(q),TAU);q=mod(q+p,TAU);}
  return [q,p];
 }
 function baker([q,p],back=false){
  if(back){const b=Math.floor(2*p);return [(q+b)/2,2*p-b];}
  const b=Math.floor(2*q);return [2*q-b,(p+b)/2];
 }
 // Half-integer Fourier convention (Saraceno), normalized in both directions.
 function fourier(v,inverse=false){
  const n=v.length/2,out=new Float64Array(v.length),sign=inverse?1:-1;
  for(let j=0;j<n;j++)for(let k=0;k<n;k++){
   const a=sign*TAU*(j+.5)*(k+.5)/n,co=Math.cos(a)/Math.sqrt(n),si=Math.sin(a)/Math.sqrt(n);
   out[2*j]+=co*v[2*k]-si*v[2*k+1];out[2*j+1]+=si*v[2*k]+co*v[2*k+1];
  }
  return out;
 }
 function quantumBaker(v,back=false){
  if(v.length%4!==0)throw RangeError('even Hilbert dimension required');
  const input=back?fourier(v):v,half=v.length/2,parts=new Float64Array(v.length);
  parts.set(fourier(input.slice(0,half),back),0);parts.set(fourier(input.slice(half),back),half);
  return back?parts:fourier(parts,true);
 }
 // At each lattice site use a two-component complex coin, then a conditional shift.
 // Ring boundary; UI never reaches seam from central seed within allowed horizon.
 function walk(v,theta,back=false){
  const n=v.length/4,out=new Float64Array(v.length),co=Math.cos(theta),si=Math.sin(theta);
  for(let j=0;j<n;j++){
   const l=mod(j-1,n),r=mod(j+1,n);
   for(let d=0;d<2;d++){
    if(back){const a=v[4*r+d],b=v[4*l+2+d];out[4*j+d]=co*a+si*b;out[4*j+2+d]=-si*a+co*b;}
    else{const a=v[4*j+d],b=v[4*j+2+d];out[4*r+d]=co*a-si*b;out[4*l+2+d]=si*a+co*b;}
   }
  }
  return out;
 }
 function norm(v){let n=0;for(const x of v)n+=x*x;return n;}
 function probabilities(v,stride=2){return Array.from({length:v.length/stride},(_,i)=>norm(v.subarray(i*stride,(i+1)*stride)));}
 const api={henon,green,standard,baker,fourier,quantumBaker,walk,norm,probabilities,TAU};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PhysicsDynamics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
