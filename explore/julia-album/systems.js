/* Systems: the album's dictionaries seen as mathematical objects, and their representations in the Universal Lab.
   A system is identified by a reference into an existing dictionary, never by copied coordinates:
     comb:<id>  combinatorial.json (quadratic centers)     acc:<id>  records.json (accumulation estimates)
     exp:<id>   ExponentialMath catalog (exponential, imaginary-unit pair)      bridge:<n>  λ[(1 + z/n)^n − 1] with λ = i
   A representation is how the Lab shows it. Polynomial: original | renormalized. Exponential: global | nonlinear | drift.
   Album Renormalized selects the saved accumulation parameter. Legacy finite
   return-map helpers remain available in code for historical experiments. */
(function(root){
'use strict';
const C=(re,im=0)=>({re,im}), add=(a,b)=>C(a.re+b.re,a.im+b.im), mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re);
const abs=a=>Math.hypot(a.re,a.im), arg=a=>Math.atan2(a.im,a.re);
const div=(a,b)=>{const d=b.re*b.re+b.im*b.im;return C((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d);};
// What defines the system in a lab link; everything else is the view. This is the only list: screens.html reads it from here.
// Every key written by FamilyKernels.hashParts belongs to it (systems.test.cjs checks this).
const SYSTEM_KEYS=['kla','klb','kel','f','c','jp','n','ef','el','en','eA','gd','rk','rs','rq','rl','kp','kn','km','kL','kt','ks','ka','krb',
  'kpoly','kchart','kseed','kstart','kb','ku','kui','kir','kit','kik','kha','khw','kfm'];

/* ---------- renormalization of z → z² + c ---------- */
// the polynomial f^k(s u)/s up to order 8, as coefficients in u (k ≤ 12)
function returnSeries(c,k,s,K=8){
  let p=[C(0),s];                                   // z = s u
  for(let j=0;j<k;j++){
    const q=Array.from({length:K+1},()=>C(0));
    for(let a=0;a<p.length;a++) for(let b=0;b<p.length&&a+b<=K;b++) q[a+b]=add(q[a+b],mul(p[a],p[b]));
    q[0]=add(q[0],c); p=q;
  }
  return p.map(x=>div(x,s));
}
function renormalize(c,k){
  if(!(k>=1)) return null;
  let z=C(0), a=C(1);
  for(let j=1;j<=k;j++){ z=add(mul(z,z),c); if(j<k) a=mul(a,C(2*z.re,2*z.im)); }   // z = f^j(0); a = Π_{j<k} 2 f^j(0)
  if(!(abs(a)>1e-300)||!Number.isFinite(abs(a))) return null;
  const s=div(C(1),a), cp=mul(a,z), g=returnSeries(c,k,s);
  // size of the terms beyond u² + c′ where the little Julia set lives (|u| ≤ 2)
  const quality=Math.max(abs(g[4])*16,abs(g[6])*64,abs(g[8])*256);
  return {returnPeriod:k,anchor:C(0),scale:s,scaleModulus:abs(s),rotation:arg(s),renormalizedParameter:cp,
    returnMap:'f^'+k+'(s u)/s = u² + c′ + O(u⁴)',higherOrder:quality,
    status:'finite return-map normalization; c′ is the quadratic truncation (terms beyond u² + c′ reach '+quality.toPrecision(2)+' on |u| ≤ 2), not the straightened parameter and not a renormalization fixed point'};
}
// renormalization periods offered by a record: intermediate periods of its tuning route, else its own period
function renormalizationPeriod(rec){
  if(rec.renormalization&&rec.renormalization.period) return rec.renormalization.period;
  const route=String(rec.ancestryRoute||'').split('→').map(s=>parseInt(s,10)).filter(Number.isFinite);
  const inner=route.filter(p=>p>1&&p<rec.period);
  if(inner.length) return inner[inner.length-1];
  return rec.period>1?rec.period:null;
}

/* ---------- links ---------- */
const fmt=v=>String(+(+v).toPrecision(17));
function polyHash(c,d,view,mode,it){
  return 'f=julia&jp='+d+'&c='+fmt(c.re)+','+fmt(c.im)+'&m='+(mode||'escape')+'&x='+fmt(view.cx)+'&y='+fmt(view.cy)+'&w='+fmt(view.w)+'&r='+fmt((view.a||0)*180/Math.PI)+'&it='+(it||800)+'&R=4';
}
// Match only documented cascade members, not arbitrary nearby parameters.
function accumulationFor(rec,d,dictionary){
  if(!dictionary||d!==2||!rec.c||rec.c.im!==0)return null;
  const cls=dictionary.classes?.find(x=>x.criticalOrder===2&&x.returnMultiplier===2);
  const member=cls?.members?.find(x=>x.name==='Quadratic');
  const branch=cls?.cornValleyBranches?.find(x=>x.startingPeriod===3);
  const matches=(parameters,periods)=>parameters?.some((c,i)=>(periods?periods[i]:2**i)===rec.period&&Math.abs(c-rec.c.re)<1e-12);
  const id=matches(member?.superstableParameters,member?.periods)?'doubling':matches(branch?.superstableParameters,branch?.periods)?'doubling-3':null;
  const point=dictionary.mandelbrotPoints?.find(x=>x.id===id);
  return point?{c:point.center,alpha:cls.alpha,delta:point.action.re,status:'Period-doubling accumulation · dictionary estimate',reference:point.source}:null;
}
function polyRepresentations(rec,degree,dictionary,alreadyAccumulated=false){
  const view=rec.view||{cx:0,cy:0,w:3.5,a:0}, d=degree||rec.degree||2;
  const reps={original:{label:alreadyAccumulated?'Accumulation point':'Original',hash:polyHash(rec.c,d,view,'escape',rec.iterations)}};
  const endpoint=accumulationFor(rec,d,dictionary);
  if(endpoint){
    reps.renormalized={label:'Accumulation · α = '+endpoint.alpha.toFixed(7)+' · δ = '+endpoint.delta.toFixed(7),
      hash:polyHash(endpoint.c,d,view,'escape',rec.iterations),renormalization:endpoint};
  } else reps.renormalized={unavailable:alreadyAccumulated?'Already an accumulation point.':'No verified accumulation parameter saved for this system.'};
  return reps;
}
// A shared critical-return unit s=f^p(0) gives P(0)=1, without independently
// rescaling Q. These are finite global return maps, not certified Siegel restrictions.
const FIBONACCI_PAIRS=[[2,3],[3,5],[5,8]];
function fibonacciPair(level=0){
  const pair=FIBONACCI_PAIRS[level];
  if(!pair) throw new RangeError('Unsupported Fibonacci level');
  const [p,q]=pair,c=goldenSiegel();
  let scale=C(0);
  for(let j=0;j<p;j++) scale=add(mul(scale,scale),c);
  return pair.map((k,i)=>{
    const name=i?'Q':'P', hash=polyHash(c,2,{cx:0,cy:0,w:3.6,a:0},'escape',800)+'&rk='+k+'&rs='+fmt(scale.re)+','+fmt(scale.im);
    return {ref:'special:golden-siegel',name:name+' · Fibonacci',rep:'return',defaultRep:'return',
      reps:{return:{label:'Return '+k,hash}}};
  });
}
function expoHash(e,rep){
  const X=root.ExponentialMath, sys=e.system, anchor=e.anchorPoint||C(0), q=e.returnPeriod||e.q||1;
  const base='f=exponential&ef='+sys.family+'&el='+fmt(sys.lambda.re)+','+fmt(sys.lambda.im)+(sys.family==='bridge'?'&en='+sys.n:sys.family==='poly'?'&eA='+fmt(sys.a?.re??1)+','+fmt(sys.a?.im??0):'')+'&ea='+fmt(anchor.re)+','+fmt(anchor.im)+'&eq='+q;
  if(rep==='global'){ const cam=e.camera&&e.camera.w<10?{cx:0,cy:0,w:sys.family==='poly'?4:12}:(e.camera||{cx:0,cy:0,w:12}); return base+'&m='+(e.layer==='xdrift'||e.layer==='xnonlin'?'xclass':e.layer)+'&x='+cam.cx+'&y='+cam.cy+'&w='+cam.w+'&r=0'; }
  return base+'&m='+(rep==='nonlinear'?'xnonlin':'xdrift')+'&eR=0.25&eN=normalized&eM=series&eE=auto&x=0&y=0&w=2.6&r=0';
}
function expoRepresentations(e){
  const reps={global:{label:'Global dynamics',hash:expoHash(e,'global')}};
  if(e.anchorPoint){ reps.nonlinear={label:'Normalized nonlinear response',hash:expoHash(e,'nonlinear')}; reps.drift={label:'Return drift · q = '+(e.returnPeriod||e.q||1),hash:expoHash(e,'drift')}; }
  return reps;
}

/* ---------- named special points: exact formulas, each checked by computation ---------- */
const GOLD=(Math.sqrt(5)-1)/2;
function goldenSiegel(){ const t=2*Math.PI*GOLD, l=C(Math.cos(t),Math.sin(t)), l2=mul(l,l); return C(l.re/2-l2.re/4,l.im/2-l2.im/4); }   // c = λ/2 − λ²/4: fixed point λ/2 with multiplier λ
const SPECIAL=[
  {id:'cauliflower',title:'Cauliflower (parabolic, c = 1/4)',expr:'1/4',c:C(0.25),kind:'parabolic',check:'fixed point 1/2 with multiplier 1'},
  {id:'parabolic-basilica-root',title:'Period-doubling root (c = −3/4)',expr:'−3/4',c:C(-0.75),kind:'parabolic',check:'fixed point −1/2 with multiplier −1'},
  {id:'golden-siegel',title:'Fibonacci point · Golden-mean Siegel disk',expr:'λ/2 − λ²/4, λ = e^{2πi(√5−1)/2}',c:goldenSiegel(),kind:'Siegel',check:'fixed point λ/2 with multiplier λ; Siegel disk by Siegel 1942 (Diophantine); Fibonacci closest-return denominators 1, 2, 3, 5, 8, 13, 21, …'},
  {id:'dendrite-i',title:'Dendrite (Misiurewicz, c = i)',expr:'i',c:C(0,1),kind:'Misiurewicz',check:'critical orbit 0 → i → −1 + i → −i → −1 + i: preperiod 2, period 2'},
  {id:'chebyshev',title:'Chebyshev (Misiurewicz, c = −2)',expr:'−2',c:C(-2),kind:'Misiurewicz',check:'critical orbit 0 → −2 → 2 → 2: preperiod 2, period 1'},
  {id:'basilica-copy-tip',title:'Tip of the Basilica copy (Misiurewicz)',expr:'real root of c³ + 2c² + 2c + 2 = 0',c:C(-1.5436890126920764),kind:'Misiurewicz',check:'f³(0) = f⁴(0): critical value lands on a fixed point after 3 steps'}
];
function verifySpecial(e){
  const c=e.c, f=z=>add(mul(z,z),c), orbit=[C(0)]; for(let j=0;j<8;j++) orbit.push(f(orbit[j]));
  if(e.kind==='Misiurewicz'){ // smallest preperiod l and period n with f^{l+n}(0) = f^l(0)
    for(let l=1;l<=4;l++) for(let n=1;n<=3;n++) if(abs(add(orbit[l+n],C(-orbit[l].re,-orbit[l].im)))<1e-12) return {verified:true,detail:'preperiod '+l+', period '+n+' (|f^{l+n}(0) − f^l(0)| < 1e−12)'};
    return {verified:false,detail:'no small preperiod found'};
  }
  // parabolic / Siegel: the fixed point (1 − √(1 − 4c))/2 and its multiplier
  const d=C(1-4*c.re,-4*c.im), r=Math.sqrt(abs(d)), t=arg(d)/2, sq=C(r*Math.cos(t),r*Math.sin(t)), z=C((1-sq.re)/2,-sq.im/2), mu=C(2*z.re,2*z.im);
  return {verified:Math.abs(abs(mu)-1)<1e-12,detail:'fixed point '+z.re.toPrecision(12)+(z.im<0?' − ':' + ')+Math.abs(z.im).toPrecision(12)+'i, |multiplier| = '+abs(mu).toPrecision(15)+', rotation '+((arg(mu)/(2*Math.PI)+1)%1).toPrecision(12)};
}

/* ---------- the catalog of systems from the dictionaries ---------- */
function systems({combinatorial=[],accumulation=[],exponential=[],period8=[],special=true,dictionary=null,bridgeDegrees=[2,4,8,16,64,512],familyPresets=[],library=null}={}){
  const out=[];
  if(special) for(const e of SPECIAL){ const v=verifySpecial(e), rec={...e,period:null,view:{cx:0,cy:0,w:3.6,a:0},iterations:e.kind==='Siegel'?4000:1200};
    out.push({ref:'special:'+e.id,name:e.title,family:'polynomial',degree:2,group:'Special points · '+e.kind,image:null,record:{...rec,verification:v},
      classification:e.kind+' · '+e.check+(v.verified?' [verified]':' [check failed]'),reps:{original:{label:'Original',hash:polyHash(e.c,2,rec.view,'escape',rec.iterations)},renormalized:{unavailable:'No further cascade accumulation parameter is saved for this special point.'}},defaultRep:'original'}); }
  for(const r of period8) out.push({ref:'p8:'+r.id,name:r.title,family:'polynomial',degree:2,period:8,group:'Quadratic · period 8 · '+r.ancestryRoute,image:null,record:r,
    classification:r.ancestryRoute+(r.real?' · real':'')+(r.conjugate?' · conjugate '+r.conjugate:''),reps:polyRepresentations(r,2,dictionary),defaultRep:'original'});
  for(const r of combinatorial) out.push({ref:'comb:'+r.id,name:r.title,family:'polynomial',degree:2,period:r.period,group:'Quadratic · period '+r.period,image:r.image,record:r,
    classification:r.ancestryRoute==='Primitive '+r.period?'primitive':'tuned · '+r.ancestryRoute,reps:polyRepresentations(r,2,dictionary),defaultRep:'original'});
  for(const r of accumulation) out.push({ref:'acc:'+r.id,name:r.title+' · d = '+r.degree,family:'polynomial',degree:r.degree,period:r.period,group:'Accumulation · degree '+r.degree,image:r.image,record:r,
    classification:r.status,reps:polyRepresentations(r,r.degree,dictionary,true),defaultRep:'original'});
  for(const e of exponential) out.push({ref:'exp:'+e.id,name:e.name,nameKind:e.nameKind,family:e.family==='poly'?'polynomial':'exponential',degree:e.family==='poly'?2:null,
    group:e.family==='poly'?'Comparison polynomials':e.family==='classical'?'Classical λe^z':e.rotation&&e.returnPeriod?'Centered · rational rotation':'Centered · '+(e.rotation?'irrational rotation':'other'),
    image:null,record:e,classification:e.classification.label+' ['+e.classification.status+']',reps:expoRepresentations(e),defaultRep:e.anchorPoint?'global':'global'});
  const X=root.ExponentialMath;
  if(X) for(const n of bridgeDegrees){
    const e={id:'bridge-'+n,name:'Bridge n = '+n,family:'bridge',system:X.normalize({family:'bridge',lambda:C(0,1),n}),anchorPoint:C(0),returnPeriod:4,layer:'xclass',camera:{cx:0,cy:0,w:12}};
    out.push({ref:'bridge:'+n,name:'i[(1 + z/'+n+')^'+n+' − 1]',family:'bridge',degree:n,group:'Polynomial-to-exponential bridge · λ = i',image:null,record:e,
      classification:'polynomial of degree '+n+'; fixed point 0 with multiplier i',reps:expoRepresentations(e),defaultRep:'global'});
  }
  // Kernel families (sine, McMullen, tangent, Newton, elliptic): family-presets.json is the single source of named configurations.
  // Known accumulation points come from the shared library shared/parameters (rotated copies of one system are listed once).
  const FKS=root.FamilyKernels, known=FKS&&library?library.records.filter(r=>r.kind==='accumulation'&&FKS.FAMILIES[r.family]&&!library.isCopy(r)).map(r=>({
    id:'accumulation-'+r.id,family:r.family,name:r.name+(r.counterpart&&!r.name.includes(r.counterpart)?' · '+r.counterpart:'')+(r.fixed?.n?' · n = '+r.fixed.n+(r.fixed.m?', m = '+r.fixed.m:''):''),tags:['accumulation'],period:null,
    params:{...FKS.normalized(r.family,{}),...r.fixed,...r.set,[FKS.paramKey(r.family)]:{...r.value}},
    classification:{label:'Accumulation of '+(r.repetition===3?'period tripling':'period doubling')+', base period '+r.base+'; '+r.status,status:'numerical'},library:r.id})):[];
  if(FKS) for(const e of [...familyPresets,...known]){
    const fam=FKS.FAMILIES[e.family]; if(!fam) continue;
    const dyn=fam.spaces.dynamical.id, par=fam.spaces.parameter.id, k=FKS.paramKey(e.family), p=FKS.normalized(e.family,e.params);
    const v=FKS.verifyPreset(e), home=FKS.homeView(par,{[e.family]:p});
    const status=e.classification?e.classification.status:null;
    out.push({ref:'fk:'+e.id,name:e.name,family:e.family,degree:null,period:e.period??null,tags:e.tags||[],group:fam.title+' · '+(status==='exact'||status==='exact up to rounding'?'exact':status==='numerical'?'numerical':status?status:'unclassified'),
      image:null,record:{...e,verification:v},
      classification:e.classification?e.classification.label+' ['+e.classification.status+']'+(v.verified===true?' [verified]':v.verified===false?' [check failed]':''):'no classification',
      reps:{global:{label:'Dynamical plane',hash:FKS.hashFor(dyn,p,{layer:e.layer,view:e.view||undefined,iterations:e.iterations})},
        parameter:{label:'Parameter plane at this '+(k==='c'?'c':'λ'),hash:FKS.hashFor(par,p,{view:{cx:p[k].re,cy:p[k].im,w:home.w/4}})}},defaultRep:'global'});
  }
  return out;
}
// Shared catalog loader for the album and the Universal Lab system picker.
const SOURCES=typeof document!=='undefined'&&document.currentScript?new URL('../../shared/atlas/sources/',document.currentScript.src).href:'../../shared/atlas/sources/';   // the Atlas owns the records
async function loadCatalog(base=SOURCES){
  const get=async u=>{try{const r=await fetch(base+u);return r.ok?await r.json():null;}catch(e){return null;}};
  const [comb,acc,p8,dictionary,fam]=await Promise.all([get('combinatorial.json'),get('accumulations.json'),get('period8.json'),get('../../universality/classes.json'),get('family-presets.json')]);
  return systems({combinatorial:comb?.records||[],accumulation:acc?.records||[],period8:p8?.records||[],dictionary,exponential:root.ExponentialMath?.catalog()||[],familyPresets:fam?.entries||[],library:root.ImportantParameters||null});
}
const reprDefault=s=>s.reps.renormalized&&!s.reps.renormalized.unavailable?'renormalized':s.defaultRep;

/* ---------- the prepared multi-screen link ---------- */
// `en` is the degree of the exponential bridge map; in every other link it is the number of drawn external rays, a view setting.
const isSystemKey=(k,q)=>SYSTEM_KEYS.includes(k)&&(k!=='en'||q.get('ef')==='bridge');
function splitHash(h){ const q=new URLSearchParams(String(h).replace(/^#/,'')), sys=new URLSearchParams(), view=new URLSearchParams();
  for(const [k,v] of q) (isSystemKey(k,q)?sys:view).set(k,v); return {system:sys.toString(),view:view.toString()}; }
function prepareState(selection){
  const sys={}, screens=[];
  selection.forEach((s,i)=>{ if(!s) return; const slot='AB'[i], rep=s.reps[s.rep]&&!s.reps[s.rep].unavailable?s.rep:s.defaultRep, h=splitHash(s.reps[rep].hash);
    sys[slot]={ref:s.ref,name:s.name,rep,label:s.reps[rep].label,system:h.system,view:h.view}; screens.push({sys:slot,view:h.view}); });
  return {v:1,layout:screens.length>1?'1x2':'1x1',systems:sys,screens};
}
const prepareLink=(selection,base='../birth-of-structure-lab/screens.html')=>base+'#s='+encodeURIComponent(JSON.stringify(prepareState(selection)));

const api={C,SPECIAL,verifySpecial,goldenSiegel,renormalize,returnSeries,renormalizationPeriod,polyRepresentations,expoRepresentations,FIBONACCI_PAIRS,fibonacciPair,systems,loadCatalog,reprDefault,splitHash,prepareState,prepareLink,SYSTEM_KEYS};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.AlbumSystems=api;
})(typeof globalThis!=='undefined'?globalThis:this);
