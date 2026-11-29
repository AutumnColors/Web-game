/* Shared expedition requirements and mathematical actions. No DOM dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExpeditionActions=api;})(globalThis,()=>{
'use strict';
const ALPHA_STEPS=12, DELTA_STEPS=12;
const finiteSeed=seed=>!!seed&&Number.isFinite(seed.re)&&Number.isFinite(seed.im);
const fail=message=>({status:'unavailable',message});
const experimental=message=>({status:'experimental',message});
const ready=message=>({status:'ready',message});
function alphaReference(dictionary,cfg){
 const entry=dictionary?.classes?.find(q=>q.criticalOrder===cfg.juliaPower&&q.returnMultiplier===2);
 if(!entry||!Number.isFinite(entry.alpha)||Math.abs(entry.alpha)<=1||!Number.isFinite(entry.delta)||entry.delta<=1)return null;
 const member=entry.members?.find(m=>Number.isFinite(m.accumulation));
 return {id:entry.id,alpha:entry.alpha,delta:entry.delta,accumulation:member?.accumulation??null,source:'renormalization-atlas/dictionary.json'};
}
function sameCycle(init,cfg){return !!init&&init.degree===cfg.juliaPower&&finiteSeed(init.seed)&&Math.hypot(init.seed.re-cfg.seed.re,init.seed.im-cfg.seed.im)<=1e-12;}
function validate(mode,cfg,{dictionary,initialization}={}){
 if(mode==='birth')return ready('Free exploration.');
 if(!['accumulation','delta','lifetime','complete','coherence','renormalization-error'].includes(mode))return fail('Unknown expedition.');
 if(cfg.fractal!=='julia'||!finiteSeed(cfg.seed)||!Number.isFinite(cfg.juliaPower)||cfg.juliaPower<=1)return fail('Choose a Julia parameter with finite c and power greater than 1.');
 // External Böttcher coordinates do not use the physical camera width.
 if(cfg.bottcher&&mode!=='delta')return fail('This expedition scales physical space around the critical point. Böttcher coordinates use external potential instead; select Cartesian or log-polar coordinates.');
 if(cfg.polar&&cfg.logPolar&&cfg.logDomain==='fundamental'&&!['coherence','delta'].includes(mode))return fail('Signed physical scaling needs the full angular domain. Select full 360° log-polar or Cartesian coordinates.');
 if(mode==='renormalization-error')return ready('Any valid Julia parameter. Convergence is measured, not assumed.');
 if(mode==='coherence')return experimental('Fixed selected parameter; no cycle required. Coherence is measured, not assumed.');
 if(!Number.isInteger(cfg.juliaPower))return fail('This action requires an integer polynomial degree.');
 if(!dictionary)return fail('Universality dictionary unavailable or still loading.');
 const ref=alphaReference(dictionary,cfg);
 if(!ref)return fail('No verified scaling constants in the shared dictionary for degree '+cfg.juliaPower+'.');
 if(mode==='delta'){
  if(!Number.isFinite(ref.accumulation))return fail('No accumulation target for this polynomial in the dictionary.');
  return experimental('Parameter-only delta prediction toward the dictionary accumulation estimate; no cycle verification. Camera stays fixed.');
 }
 if(mode==='accumulation'){
  const near=ref.accumulation!==null&&Math.hypot(cfg.seed.re-ref.accumulation,cfg.seed.im)<=1e-8;
  return near?ready('Alpha scaling near the dictionary accumulation estimate.'):experimental('Applying the real-class alpha as a reference at the selected c; invariance is not assumed.');
 }
 if(!sameCycle(initialization,cfg))return fail('Select or generate a verified starting cycle matching the selected c and degree.');
 return ready('Verified starting cycle; checking dictionary continuation.');
}
function alphaCamera(camera,alpha,step){
 const pair=Array.isArray(alpha)?alpha:[alpha,0],mag=Math.hypot(...pair);
 if(!(mag>1)||!Number.isFinite(mag)||!Number.isInteger(step)||step<0)throw Error('Invalid alpha scaling action.');
 return {...camera,cx:0,cy:0,w:camera.w/mag**step,a:(camera.a||0)-step*Math.atan2(pair[1],pair[0])};
}
function observerConfig(cfg,camera){return cfg.polar&&cfg.logPolar&&!cfg.bottcher?{...cfg,logOuter:Math.log(camera.w/2)}:cfg;}
function deltaPredict(c,target,delta){
 if(!Number.isFinite(delta)||delta<=1||!Number.isFinite(c)||!Number.isFinite(target))throw Error('Invalid real delta action.');
 return target+(c-target)/delta;
}
function deltaFrame(seed,ref,step){
 if(!finiteSeed(seed)||!Number.isInteger(step)||step<0||step>DELTA_STEPS||!Number.isFinite(ref.accumulation)||!Number.isFinite(ref.delta)||ref.delta<=1)throw Error('Invalid delta checkpoint.');
 const scale=ref.delta**step;
 return {re:step===0?seed.re:ref.accumulation+(seed.re-ref.accumulation)/scale,im:seed.im/scale};
}
function journeyFrame(cascade,camera,index,complete=false){
 const last=cascade.points.length-1;
 if(index<=last){const q=cascade.points[index];return {stage:'delta',point:q,parameter:q.c,camera:alphaCamera(camera,cascade.alpha,q.s),alphaStep:q.s};}
 if(!complete||index>last+ALPHA_STEPS||!cascade.points[last].estimated)throw Error('No verified accumulation endpoint for alpha continuation.');
 const q=cascade.points[last],n=index-last;
 return {stage:'alpha',point:null,parameter:q.c,camera:alphaCamera(alphaCamera(camera,cascade.alpha,q.s),cascade.alpha,n),alphaStep:n};
}
return {ALPHA_STEPS,DELTA_STEPS,deltaFrame,alphaReference,validate,alphaCamera,observerConfig,deltaPredict,journeyFrame};
});
