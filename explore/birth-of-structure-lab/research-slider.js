/* A single declarative research direction in a complex coefficient. No DOM,
   storage or family math. The caller owns config validation, camera and jobs. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.ResearchSlider=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const finite=Number.isFinite, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const copy=z=>({re:z.re,im:z.im});
 const validNonzero=z=>!!z&&finite(z.re)&&finite(z.im)&&finite(Math.hypot(z.re,z.im))&&Math.hypot(z.re,z.im)>0;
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
  const remembered=previous?.id===spec.id&&validNonzero(previous.lastNonzero)?previous.lastNonzero:null;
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
 // Trusted research-view registry. Only a registered direction can be restored
 // from a link; arbitrary coefficients, bounds or executable predicates cannot.
 // Legacy McMullen c-slice links select the existing expedition by default.
 const views=Object.freeze([Object.freeze({
   family:'mcmullen',spaces:Object.freeze(['mcmullen','mcmparam']),slice:'c',
   spec:descriptor({id:'singularity-emergence',key:'lambda',kind:'log-magnitude',min:-4,max:0,step:.01,initial:-1.46,zero:true,phase:0})
 }),Object.freeze({
   family:'laurent',spaces:Object.freeze(['laurent','laurentparam']),explicit:true,
   spec:descriptor({id:'laurent-b-strength',key:'b',kind:'log-magnitude',min:-6,max:1,step:.02,initial:-1.5,zero:true})
 }),Object.freeze({
   family:'laurent',spaces:Object.freeze(['laurent','laurentparam']),explicit:true,
   spec:descriptor({id:'laurent-a-phase',key:'a',kind:'phase',min:-Math.PI,max:Math.PI,step:.005,initial:0})
 })]);
 function registered(c,preferred=c?.researchView){
  return views.find(v=>v.spaces.includes(c?.fractal)&&c.fk?.[v.family]?.slice===v.slice&&
    (v.explicit?preferred?.id===v.spec.id:true))||null;
 }
 function viewFor(c,previous=c?.researchView){
  const v=registered(c,previous);if(!v)return null;
  const remembered=previous?.version===1&&previous.id===v.spec.id&&validNonzero(previous.lastNonzero)?previous:null;
  try{
   const s=observe(v.spec,c.fk[v.family],remembered);
   return {version:1,id:v.spec.id,lastNonzero:copy(s.lastNonzero)};
  }catch(e){return null;}
 }
 // The current value comes from the ordinary mathematical hash (kp/kmc, etc).
 // Only the view id and exact remembered nonzero coefficient are additional.
 function hashFor(c){
  const v=viewFor(c);return v?[v.version,v.id,v.lastNonzero.re,v.lastNonzero.im].join(','):null;
 }
 function fromHash(c,raw){
  const requested=typeof raw==='string'&&raw.length<=160?raw.split(','):[];
  const v=registered(c,requested[0]==='1'?{id:requested[1]}:null);if(!v)return null;
  let previous=v.explicit?{id:v.spec.id,version:1}:null;
  if(typeof raw==='string'&&raw.length<=160){
   const [version,id,re,im,...rest]=raw.split(','),number=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
   if(version==='1'&&id===v.spec.id&&!rest.length&&number.test(re||'')&&number.test(im||'')){
    const z={re:Number(re),im:Number(im)};
    if(validNonzero(z))previous={version:1,id,lastNonzero:z};
   }
  }
  if(v.explicit&&!validNonzero(previous?.lastNonzero))return null;
  return viewFor(c,previous);
 }
 return {descriptor,observe,setPosition,setZero,views,registered,viewFor,hashFor,fromHash};
});
