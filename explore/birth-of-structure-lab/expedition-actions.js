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
// A complex finite-cascade estimate is not a universal fixed-point class.
function measuredReference(cfg,ev){
 if(!ev||ev.degree!==cfg.juliaPower||!finitePair(ev.origin)||!finitePair(ev.point)||ev.stageCount<4||!Number.isFinite(ev.change))return null;
 const seed=[cfg.seed.re,cfg.seed.im],atAccumulation=near(seed,ev.point,1e-12),knownStart=near(seed,ev.origin,1e-12);
 if(!atAccumulation&&!knownStart)return null;
 const history=ev.scalingHistory||[],last=history.slice(-2);
 if(last.length!==2||!last.every(q=>finitePair(q.alpha)&&finitePair(q.delta)&&Math.hypot(...q.alpha)>1&&Math.hypot(...q.delta)>1))return null;
 const [a,b]=last;
 // Require two consecutive expanding ratios with bounded relative drift; still only a finite estimate.
 if(distance(a.alpha,b.alpha)>.2*Math.hypot(...b.alpha)||distance(a.delta,b.delta)>.2*Math.hypot(...b.delta)||ev.change>1e-4*Math.max(1,Math.hypot(...ev.point)))return null;
 return {id:'complex-cascade-'+cfg.juliaPower,alpha:b.alpha.slice(),delta:b.delta.slice(),source:'measured complex finite cascade',branch:'measured-complex',experimentalReference:true,accumulation:ev.point[0],accumulationIm:ev.point[1],atAccumulation,knownStart,evidence:ev};
}
function alphaReference(dictionary,cfg,evidence=null){
 const entry=dictionary?.classes?.find(q=>q.criticalOrder===cfg.juliaPower&&q.returnMultiplier===2);
 if(!entry||!Number.isFinite(entry.alpha)||Math.abs(entry.alpha)<=1||!Number.isFinite(entry.delta)||entry.delta<=1)return measuredReference(cfg,evidence);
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
// Corn Valley presets are different parameter branches, not different renderers.
function cornReference(dictionary,scenario='original'){
 const degree=scenario==='sextic'?6:scenario==='quartic'?4:2,period=scenario==='period-3'?3:2;
 if(!['original','quartic','sextic','period-3'].includes(scenario))return null;
 const cls=dictionary?.classes?.find(q=>q.criticalOrder===degree&&q.returnMultiplier===2);
 const m=period===3?cls?.cornValleyBranches?.find(q=>q.id==='period-3'):cls?.members?.find(q=>q.name===({2:'Quadratic',4:'Quartic',6:'Sextic'}[degree]));
 const start=m?.superstableParameters?.[period===3?0:1];
 if(!Number.isFinite(start)||!Number.isFinite(m?.accumulation)||!Number.isFinite(cls?.alpha)||Math.abs(cls.alpha)<=1||!Number.isFinite(cls.delta)||cls.delta<=1)return null;
 return {id:cls.id,scenario,degree,period,start,alphaCount:({2:5,4:9,6:11}[degree]),alpha:cls.alpha,delta:cls.delta,accumulation:cls.cornPrecision?.[scenario]?.accumulation??m.accumulation,accumulationIm:0,source:'shared/universality',estimated:true,precision:cls.cornPrecision?.[scenario]??null};
}
function validate(mode,cfg,{dictionary,initialization,evidence}={}){
 if(mode==='birth')return ready('Free exploration.');
 if(['corn-valley','corn-valley-perturbation','corn-valley-reconstruction'].includes(mode)){
  if(cfg.fractal!=='julia'||!finiteSeed(cfg.seed))return fail('Choose a Corn Valley starting cycle');
  const scenarios=['corn-valley-perturbation','corn-valley-reconstruction'].includes(mode)?['original']:['original','quartic','sextic','period-3'];
  const ref=scenarios.map(q=>cornReference(dictionary,q)).find(q=>q&&cfg.juliaPower===q.degree&&near([cfg.seed.re,cfg.seed.im],[q.start,0],1e-12));
  if(!ref)return fail('Corn Valley requires its preset starting cycle and universality reference');
  if(mode==='corn-valley-reconstruction')return {...ready('Seven predicted δ contractions, five α steps, radial fit, then a logistic reference and eight Green-potential reconstruction stages in manual Preview.'),reference:{...ref,deltaCount:7}};
  return {...ready(mode==='corn-valley-perturbation'?'Start at the fitted Corn Valley endpoint; apply α, δ or radial fit independently.':'Twelve predicted δ contractions, then '+ref.alphaCount+' signed α steps at fixed parameter.'),reference:ref};
 }
 if(!['accumulation','delta','lifetime','complete','coherence','renormalization-error'].includes(mode))return fail('Unknown expedition.');
 if(cfg.fractal!=='julia'||!finiteSeed(cfg.seed)||!Number.isFinite(cfg.juliaPower)||cfg.juliaPower<=1)return fail('Choose a Julia parameter with finite c and power greater than 1.');
 // External Böttcher coordinates do not use the physical camera width.
 if(cfg.bottcher&&mode!=='delta')return fail('This expedition scales physical space around the critical point. Böttcher coordinates use external potential instead; select Cartesian or log-polar coordinates.');
 if(cfg.polar&&cfg.logPolar&&cfg.logDomain==='fundamental'&&!['coherence','delta','accumulation'].includes(mode))return fail('Signed physical scaling needs the full angular domain. Select full 360° log-polar or Cartesian coordinates.');
 if(mode==='renormalization-error')return ready('Any valid Julia parameter. Convergence is measured, not assumed.');
 if(mode==='coherence')return experimental('Fixed selected parameter; no cycle required. Coherence is measured, not assumed.');
 if(!Number.isInteger(cfg.juliaPower))return fail('This action requires an integer polynomial degree.');
 if(!dictionary)return fail('Universality dictionary unavailable or still loading.');
 const ref=alphaReference(dictionary,cfg,evidence);
 if(!ref)return fail('Degree '+cfg.juliaPower+': no real scaling reference or sufficiently stable complex cascade estimate. Calculate accumulation and select a matching result.');
 if(mode==='accumulation'&&!alphaObserverSupported(cfg,ref.alpha))return fail('This alpha phase is not represented by the selected coordinates. Use full log-polar or Cartesian.');
 if(ref.branch==='measured-complex'){
  if(mode==='accumulation'&&ref.atAccumulation)return {...experimental('Measured complex α at the selected accumulation estimate; finite-cascade scaling, not a verified universal class.'),reference:ref};
  if(mode==='delta'&&ref.knownStart&&!ref.atAccumulation)return {...experimental('Measured complex δ; predicted rotating contractions toward the selected endpoint, not exact cycle centers.'),reference:ref};
  return fail('Measured complex scaling requires the matching accumulation endpoint for Alpha or originating cycle for Delta. Complete Journey still needs verified dictionary checkpoints.');
 }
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
// Experimental magnitude changes only radial scale, not the reference phase.
function alphaScaledCamera(camera,alpha,factors){
 if(!Array.isArray(factors)||factors.some(f=>!Number.isFinite(f)||f<=1))throw Error('Alpha magnitude must be finite and greater than 1');
 const shown=alphaCamera(camera,alpha,factors.length);
 shown.w=factors.reduce((w,f)=>w/f,camera.w);
 return shown;
}
// Physical scaling and the observer projection are independent. A folded domain can represent a phase only when it is a rotational symmetry of the displayed field.
function alphaObserverSupported(cfg,alpha){
 if(cfg.bottcher)return false;
 if(!(cfg.polar&&cfg.logPolar&&cfg.logDomain==='fundamental'))return true;
 if(!['escape','binary','potential','sens','ridges','waves','flat'].includes(cfg.mode)||!Number.isInteger(cfg.juliaPower))return false;
 const p=Array.isArray(alpha)?alpha:[alpha,0],turn=Math.atan2(p[1],p[0])*cfg.juliaPower/(2*Math.PI);
 return Math.abs(turn-Math.round(turn))<1e-10;
}
function alphaObserverConfig(base,live){const next={...base};for(const k of ['polar','logPolar','bottcher','logDomain','logAngleSpan','logSpan'])if(k in live)next[k]=live[k];return next;}
function observerConfig(cfg,camera){return cfg.polar&&cfg.logPolar&&!cfg.bottcher?{...cfg,logOuter:Math.log(camera.w/2)}:cfg;}
function deltaPredict(c,target,delta){
 if(!Number.isFinite(delta)||delta<=1||!Number.isFinite(c)||!Number.isFinite(target))throw Error('Invalid real delta action.');
 return target+(c-target)/delta;
}
function deltaFrame(seed,ref,step){
 const d=Array.isArray(ref.delta)?ref.delta:[ref.delta,0],mag=Math.hypot(...d);
 if(!finiteSeed(seed)||!Number.isInteger(step)||step<0||step>DELTA_STEPS||!Number.isFinite(ref.accumulation)||!finitePair(d)||!(mag>1)||(!Array.isArray(ref.delta)&&ref.delta<=1))throw Error('Invalid delta checkpoint.');
 if(step===0)return {...seed};const target=[ref.accumulation,ref.accumulationIm??0],scale=mag**-step,angle=-step*Math.atan2(d[1],d[0]),x=seed.re-target[0],y=seed.im-target[1];
 return {re:target[0]+scale*(x*Math.cos(angle)-y*Math.sin(angle)),im:target[1]+scale*(x*Math.sin(angle)+y*Math.cos(angle))};
}
function journeyFrame(cascade,camera,index,complete=false){
 const last=cascade.points.length-1;
 if(index<=last){const q=cascade.points[index];return {stage:'delta',point:q,parameter:q.c,camera:alphaCamera(camera,cascade.alpha,q.s),alphaStep:q.s};}
 if(!complete||index>last+ALPHA_STEPS||!cascade.points[last].estimated)throw Error('No verified accumulation endpoint for alpha continuation.');
 const q=cascade.points[last],n=index-last;
 return {stage:'alpha',point:null,parameter:q.c,camera:alphaCamera(alphaCamera(camera,cascade.alpha,q.s),cascade.alpha,n),alphaStep:n};
}
// A physical logarithmic ruler, anchored at r=1 and shifted by a fraction of one interval.
function alphaGridLines(outer,span,magnitude,phase=0,minFraction=0,logAnchor=0){
 if(![outer,span,magnitude,phase,minFraction,logAnchor].every(Number.isFinite)||span<=0||magnitude<=1||minFraction<0)return [];
 const spacing=Math.log(magnitude),anchor=logAnchor+phase*spacing,lo=(anchor-outer)/spacing,hi=(anchor-outer+span)/spacing;
 if(!Number.isFinite(lo)||!Number.isFinite(hi)||Math.abs(lo)>Number.MAX_SAFE_INTEGER||Math.abs(hi)>Number.MAX_SAFE_INTEGER)return [];
 const stride=Math.max(1,Math.ceil(minFraction*span/spacing),Math.ceil((hi-lo)/512));
 const first=Math.ceil((lo-1e-10)/stride)*stride,last=Math.floor((hi+1e-10)/stride)*stride,result=[];
 for(let n=first;n<=last;n+=stride){const logRadius=anchor-n*spacing,t=(outer-logRadius)/span;if(t>=-1e-9&&t<=1+1e-9)result.push({n,logRadius,t:Math.max(0,Math.min(1,t)),stride});}
 return result;
}
// Fixed numerical protocol: inspect critical returns at p*2^n, never image pixels.
function alphaOrbitAnchor(cfg,referenceMagnitude,baseReturn=1){
 const d=cfg?.juliaPower,c=cfg?.seed,valid=Number.isInteger(d)&&d>=2&&d<=128&&finiteSeed(c)&&Number.isSafeInteger(baseReturn)&&baseReturn>=1&&baseReturn<=64;
 if(!valid)return {returns:[],anchor:null,reason:'Unsupported polynomial or base return'};
 const hasReference=Number.isFinite(referenceMagnitude)&&referenceMagnitude>1,step=hasReference?Math.log(referenceMagnitude):null;
 let re=0,im=0,k=0,best=null,stable=false,reason='Iteration cap',returns=[];
 for(let n=0;n<=16&&baseReturn*2**n<=65536;n++){
  const target=baseReturn*2**n;
  for(;k<target;k++){
   if(im===0&&c.im===0){re=re**d+c.re;}
   else if(d===2){const x=re*re-im*im+c.re;im=2*re*im+c.im;re=x;}
   else{let xr=1,xi=0,br=re,bi=im,p=d;while(p){if(p%2){const x=xr*br-xi*bi;xi=xr*bi+xi*br;xr=x;}p=Math.floor(p/2);if(p){const x=br*br-bi*bi;bi=2*br*bi;br=x;}}re=xr+c.re;im=xi+c.im;}
   if(!Number.isFinite(re)||!Number.isFinite(im)||Math.hypot(re,im)>Math.max(2,Math.hypot(c.re,c.im)+1)){reason='Critical orbit escaped';break;}
  }
  if(k<target)break;
  const radius=Math.hypot(re,im);
  if(!Number.isFinite(radius)||radius<=32*Number.EPSILON*Math.max(1,Math.hypot(c.re,c.im))){reason='Zero or numerical radius floor';break;}
  const logRadius=Math.log(radius),logAnchor=hasReference?logRadius+n*step:null;
  const prev=returns.at(-1);
  if(stable&&Math.abs(logAnchor-prev.logAnchor)>.002){reason='Return scaling drift exceeds 0.2%';break;}
  returns.push({n,iterations:target,radius,logRadius,logAnchor});
  if(hasReference&&returns.length>=3){
   const win=returns.slice(-3),values=win.map(q=>q.logAnchor),spread=Math.max(...values)-Math.min(...values);
   if(spread<=.002){stable=true;if(!best||spread<best.spread)best={logAnchor:values.reduce((x,y)=>x+y,0)/3,spread,from:win[0].n,to:n};}
  }
 }
 return {returns,anchor:best?Math.exp(best.logAnchor):null,logAnchor:best?.logAnchor??null,window:best?[best.from,best.to]:null,spread:best?.spread??null,reason:best?reason:reason+'; no stable 3-return window',baseReturn};
}
function alphaOrbitGridLines(outer,span,returns){
 if(!Number.isFinite(outer)||!Number.isFinite(span)||span<=0)return [];
 return returns.map(q=>({...q,t:(outer-q.logRadius)/span})).filter(q=>q.t>=0&&q.t<=1);
}
return {alphaOrbitAnchor,alphaOrbitGridLines,alphaGridLines,cornReference,ALPHA_STEPS,DELTA_STEPS,deltaFrame,alphaReference,validate,alphaCamera,alphaScaledCamera,alphaObserverSupported,alphaObserverConfig,observerConfig,deltaPredict,journeyFrame};
});
