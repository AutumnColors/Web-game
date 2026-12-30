/* A single declarative research direction in a complex coefficient. No DOM,
   storage or family math. The caller owns config validation, camera and jobs. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.ResearchSlider=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const finite=Number.isFinite, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const copy=z=>({re:z.re,im:z.im});
 function descriptor(raw){
  const {version=1,id,key,kind,min,max,step,initial,zero=false,phase=0}=raw||{};
  if(version!==1||typeof id!=='string'||!id||typeof key!=='string'||!key||
     !['log-magnitude','phase'].includes(kind)||![min,max,step,initial,phase].every(finite)||
     !(min<max&&step>0&&step<=max-min&&initial>=min&&initial<=max)||
     (kind==='log-magnitude'&&(min< -300||max>300))||
     (kind==='phase'&&(zero||min< -Math.PI||max>Math.PI))||typeof zero!=='boolean')
   throw Error('Invalid research slider descriptor');
  return Object.freeze({version:1,id,key,kind,min,max,step,initial,zero,phase});
 }
 function coefficient(spec,params){
  const z=params?.[spec.key];
  if(!z||!finite(z.re)||!finite(z.im)||!finite(Math.hypot(z.re,z.im)))throw Error('Research slider requires a finite complex coefficient');
  return z;
 }
 // No rounding of the remembered coefficient: zero -> restore returns the exact
 // previous values, including phase. A fresh zero uses the declared starting phase.
 function observe(spec,params,previous){
  const z=coefficient(spec,params), magnitude=Math.hypot(z.re,z.im), zero=magnitude===0;
  if(zero&&spec.kind==='phase')throw Error('A phase slider requires a nonzero coefficient');
  const remembered=previous?.id===spec.id?previous.lastNonzero:null;
  const lastNonzero=zero?(remembered?copy(remembered):polar(10**spec.initial,spec.phase)):copy(z);
  const phase=Math.atan2(lastNonzero.im,lastNonzero.re), r=Math.hypot(lastNonzero.re,lastNonzero.im);
  const raw=spec.kind==='phase'?phase:Math.log10(r);
  return {id:spec.id,zero,position:clamp(raw,spec.min,spec.max),outside:raw<spec.min||raw>spec.max,lastNonzero};
 }
 function polar(r,t){return {re:r*Math.cos(t),im:r*Math.sin(t)};}
 function setPosition(spec,params,position,previous){
  if(!finite(position)||position<spec.min||position>spec.max)throw Error('Research slider position is outside its range');
  const state=observe(spec,params,previous), z=state.lastNonzero;
  if(state.zero)throw Error('Restore the nonzero coefficient before moving the slider');
  const value=spec.kind==='phase'?polar(Math.hypot(z.re,z.im),position):polar(10**position,Math.atan2(z.im,z.re));
  return {...params,[spec.key]:value};
 }
 function setZero(spec,params,zero,previous){
  if(!spec.zero)throw Error('This research direction has no exact-zero switch');
  const state=observe(spec,params,previous);
  return {...params,[spec.key]:zero?{re:0,im:0}:copy(state.lastNonzero)};
 }
 return {descriptor,observe,setPosition,setZero};
});
