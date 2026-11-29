/* Shared expedition requirements and mathematical actions. No DOM dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ExpeditionActions=api;})(globalThis,()=>{
'use strict';
const ALPHA_STEPS=12, DELTA_STEPS=12;
const finiteSeed=seed=>!!seed&&Number.isFinite(seed.re)&&Number.isFinite(seed.im);
const fail=message=>({status:'unavailable',message});
const experimental=message=>({status:'experimental',message});
const ready=message=>({status:'ready',message});
// The degree identifies the reference class, not a unique parameter branch.
const finitePair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(a,b,t=1e-8)=>distance(a,b)<=t;
function alphaReference(dictionary,cfg,evidence=null){
 const entry=dictionary?.classes?.find(q=>q.criticalOrder===cfg.juliaPower&&q.returnMultiplier===2);
 if(!entry||!Number.isFinite(entry.alpha)||Math.abs(entry.alpha)<=1||!Number.isFinite(entry.delta)||entry.delta<=1)return null;
 const names={2:'Quadratic',4:'Quartic',6:'Sextic'};
 const member=entry.members?.find(m=>m.name===names[cfg.juliaPower]&&Number.isFinite(m.accumulation))??entry.members?.find(m=>Number.isFinite(m.accumulation));
 const seed=[cfg.seed.re,cfg.seed.im],rotations=[];
 if(member)for(let k=0;k<cfg.juliaPower-1;k++){
  const t=2*Math.PI*k/(cfg.juliaPower-1),u=Math.cos(t),v=Math.sin(t),rot=x=>[x*u,x*v];
  const point=rot(member.accumulation),centers=(member.superstableParameters||[]).map(rot);
  rotations.push({point,centers,k,endpoint:near(seed,point),center:centers.some(q=>near(seed,q,1e-10))});
 }
 const base={id:entry.id,alpha:entry.alpha,delta:entry.delta,source:'shared/universality',experimentalReference:!!entry.experimental};
 const exact=rotations.find(q=>q.endpoint)||rotations.find(q=>q.center);
 const ev=evidence?.degree===cfg.juliaPower&&finitePair(evidence.point)&&finitePair(evidence.origin)&&
  (near(seed,evidence.point,1e-12)||near(seed,evidence.origin,1e-12))?evidence:null;
 // Explicit branch choice takes precedence over an unrelated principal branch.
 const evMatch=ev&&rotations.find(q=>near(ev.point,q.point,1e-8));
 const fromDictionary=ev?evMatch:exact;
 if(fromDictionary){
  const q=fromDictionary;
  return {...base,accumulation:q.point[0],accumulationIm:q.point[1],branch:entry.experimental?'experimental':'dictionary',rotation:q.k,
   atAccumulation:near(seed,q.point)||!!(evMatch&&near(seed,ev.point,1e-12)),knownStart:q.center||!!evMatch};
 }
 if(ev){
  const history=ev.scalingHistory||[],last=history.slice(-2);
  const consistent=last.length===2&&last.every(q=>finitePair(q.alpha)&&finitePair(q.delta)&&
   distance(q.alpha,[entry.alpha,0])<=.05*Math.abs(entry.alpha)&&distance(q.delta,[entry.delta,0])<=.05*entry.delta);
  const validated=!entry.experimental&&ev.stageCount>=5&&Number.isFinite(ev.change)&&ev.change<=1e-7*Math.max(1,Math.hypot(...ev.point))&&consistent;
  return {...base,accumulation:ev.point[0],accumulationIm:ev.point[1],branch:validated?'numerical':'experimental',
   atAccumulation:near(seed,ev.point,1e-12),knownStart:near(seed,ev.origin,1e-12),evidence:ev,
   source:validated?'calculated cascade + dictionary scaling':'calculated cascade + unverified reference scaling'};
 }
 const q=rotations.slice().sort((a,b)=>distance(seed,a.point)-distance(seed,b.point))[0];
 return {...base,accumulation:q?.point[0]??null,accumulationIm:q?.point[1]??0,branch:'reference',atAccumulation:false,knownStart:false};
}
function sameCycle(init,cfg){return !!init&&init.degree===cfg.juliaPower&&finiteSeed(init.seed)&&Math.hypot(init.seed.re-cfg.seed.re,init.seed.im-cfg.seed.im)<=1e-12;}
function validate(mode,cfg,{dictionary,initialization,evidence}={}){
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
 const ref=alphaReference(dictionary,cfg,evidence);
 if(!ref)return fail('No supported real period-doubling scaling reference for degree '+cfg.juliaPower+'.');
 if(mode==='delta'){
  if(!Number.isFinite(ref.accumulation))return fail('No accumulation target for this polynomial.');
  if(ref.atAccumulation)return fail('Already at accumulation. Choose the starting cycle (Use for Delta) rather than the endpoint (Use for Alpha).');
  if(ref.branch==='reference'&&sameCycle(initialization,cfg))return fail('This cycle is not on a recognized dictionary branch. Calculate its accumulation and choose Use for Delta.');
  if(ref.branch==='dictionary')return {...ready('Dictionary branch · predicted delta contractions, not exact cycle centers.'),reference:ref};
  if(ref.branch==='numerical')return {status:'numerical',message:'Numerically supported branch · predicted delta contractions, not exact cycle centers.',reference:ref};
  return {...experimental(ref.experimentalReference?'Provisional higher-order delta; prediction is not a verified cascade.':ref.branch==='experimental'?'Calculated branch target; reference delta is not validated for this cascade.':'No selected cascade; experimental prediction toward the nearest dictionary target.'),reference:ref};
 }
 if(mode==='accumulation'){
  if(ref.atAccumulation&&ref.branch==='dictionary')return {...ready('Alpha scaling at the dictionary accumulation estimate (including rotational conjugates).'),reference:ref};
  if(ref.atAccumulation&&ref.branch==='numerical')return {status:'numerical',message:'Calculated accumulation; finite cascade scaling agrees with the dictionary class.',reference:ref};
  return {...experimental(ref.experimentalReference?'Provisional higher-order alpha; accumulation and scaling agreement are not verified.':'Reference alpha at selected c; accumulation or class agreement is not validated.'),reference:ref};
 }
 if(ref.experimentalReference)return fail('This journey requires saved cycle checkpoints; use Alpha or Delta for provisional scaling.');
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
 return {re:step===0?seed.re:ref.accumulation+(seed.re-ref.accumulation)/scale,im:step===0?seed.im:(ref.accumulationIm??0)+(seed.im-(ref.accumulationIm??0))/scale};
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
