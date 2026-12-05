/* Uniform spatial magnification in the quadratic parameter plane. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MandelbrotSpatialMath=api;})(globalThis,()=>{
 'use strict';
 const delta=4.66920160910299;
 const presets=Object.freeze([
  {id:'feigenbaum',label:'Feigenbaum accumulation',re:-1.4011551890920506,im:0,note:'Test δ-scale recurrence near the principal period-doubling accumulation (approximate coordinate).'},
  {id:'basilica',label:'Basilica center · period 2',re:-1,im:0,note:'An interior control: sufficiently deep views remain inside the set.'},
  {id:'doubling',label:'Period-2 attachment',re:-.75,im:0,note:'Compare the first period doubling with the limit of the cascade.'},
  {id:'tip',label:'Real tip · c = −2',re:-2,im:0,note:'A boundary endpoint, not a period-doubling accumulation.'},
  {id:'cusp',label:'Main cardioid cusp',re:.25,im:0,note:'A parabolic boundary point: compare its geometry with the accumulation.'},
  {id:'complex',label:'Complex period-3 attachment',re:-.125,im:3*Math.sqrt(3)/8,note:'A non-real boundary point where a period-3 bulb attaches to the main cardioid.'}
 ].map(Object.freeze));
 function frame(center,width,factor,step){
  if(!Number.isFinite(center?.re)||!Number.isFinite(center?.im)||!Number.isFinite(width)||width<=0||!Number.isFinite(factor)||factor<=1||!Number.isSafeInteger(step)||step<0)throw Error('Invalid scale experiment');
  const w=width/factor**step;
  if(!Number.isFinite(w)||w<=0)throw Error('Scaling exceeds numerical resolution');
  return {cx:center.re,cy:center.im,w,a:0};
 }
 // Finite escape-time classification, not an exact membership oracle.
 function mask(camera,side=72,iterations=2048){
  const result=new Uint8Array(side*side);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const re=camera.cx+((i+.5)/side-.5)*camera.w,im=camera.cy+(.5-(j+.5)/side)*camera.w;
   const p=(re-.25)**2+im*im;
   if(p*(p+re-.25)<=.25*im*im||(re+1)**2+im*im<=.0625)continue;
   let x=0,y=0;
   for(let k=0;k<iterations;k++){
    const nx=x*x-y*y+re;y=2*x*y+im;x=nx;
    if(x*x+y*y>4){result[j*side+i]=1;break;}
   }
  }
  return result;
 }
 function difference(a,b){
  if(!a.length||a.length!==b.length)throw Error('Compare matching masks');
  let changed=0;for(let i=0;i<a.length;i++)changed+=a[i]!==b[i]?1:0;
  return changed/a.length;
 }
 return {delta,presets,frame,mask,difference};
});
