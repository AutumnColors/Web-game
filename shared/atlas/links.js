'use strict';
/* Atlas object ⇄ Universal Lab link. The only place that knows how a stored object becomes an instrument link and how the
   Lab's configuration is read back as an object. Links are complete Lab hashes: they work without the Atlas. */
(function(root,factory){ if(typeof module==='object'&&module.exports){ const L='../../explore/birth-of-structure-lab/'; root.ExponentialMath=root.ExponentialMath||require(L+'exponential-math.js'); root.FamilyKernels=root.FamilyKernels||require(L+'family-kernels.js'); module.exports=factory(root,require('./atlas.js')); } else root.AtlasLinks=factory(root,root.Atlas); })(typeof globalThis!=='undefined'?globalThis:this,function(root,Atlas){
const F=()=>root.FamilyKernels, fmt=v=>String(+(+v).toPrecision(17)), C=z=>({re:z.re,im:z.im});
const LAB='../birth-of-structure-lab/', ATLAS='../mathematical-atlas/', MULTI=d=>d>=3&&d<=8;
/* ---------- object → engine parameters ---------- */
function params(o){
  const c=o.coords;
  if(o.space==='general'){ const k=o.active??c.coeff.length-1, coeff=c.coeff.map(z=>[...z]); while(coeff.length<=k)coeff.push([0,0]); return {coeff,active:k,lambda:{re:coeff[k][0],im:coeff[k][1]}}; }
  const p=Object.fromEntries(Object.entries(c).map(([k,v])=>[k,Atlas.isComplex(v)?C(v):v]));
  const offset=Atlas.Spaces.byId[o.space]?.offsetSlice;   // the engine knows the added constant only in its c-slice
  if(offset&&Atlas.varied(o.space,c,o.active)===offset){ p.slice=offset; p[offset]||={re:0,im:0}; }
  if(o.space==='moonshine'){const ctx=o.kind==='point'?Atlas.pointContext(o):Atlas.cleanContext(o.space,o.context);Object.assign(p,{chart:ctx.chart,seed:ctx.seed,start:ctx.start});}
  return p;
}
const juliaHash=(c,d,v={},q={})=>'f=julia&jp='+d+'&c='+(q.text?q.text.map((t,i)=>Atlas.decimalForLink(t,i?c.im:c.re)).join(','):fmt(c.re)+','+fmt(c.im))+(q.precise?'&fo=1':'')+'&m='+(q.layer||'escape')+'&x='+fmt(v.cx||0)+'&y='+fmt(v.cy||0)+'&w='+fmt(v.w||3.6)+'&r='+fmt((v.a||0)*180/Math.PI)+'&it='+(q.iterations||800)+'&R=4';
const span=o=>o.span||(o.period?Math.max(.02,Math.min(1.6,3.2/o.period**1.4)):o.kind==='system'&&o.degree?.5:.4);
function exponential(c){ return 'f=exponential&ef='+c.map+'&el='+fmt(c.lambda.re)+','+fmt(c.lambda.im)+(c.map==='bridge'?'&en='+c.n:c.map==='poly'?'&eA='+fmt(c.a?.re??1)+','+fmt(c.a?.im??0):''); }
/* Coefficients are edited only in the Atlas: this opens its polynomial builder with a given polynomial. */
function editURL(coeff,active){ return ATLAS+'#'+new URLSearchParams({new:'1',space:'general',coeff:JSON.stringify(coeff),...(active===undefined?{}:{active:String(active)})}); }
/* The four-stage renormalization replay of a polynomial. The return rule and scale can be changed there; the polynomial cannot. */
function replayURL(o){
  const a=o.coords.coeff, fixed=o.replay?.normalization?o.replay.normalization==='fixed':a[0][0]===0&&a[0][1]===0;
  const m=o.replay?.m??2,p=o.replay?.p??1,levels=o.replay?.levels??5;
  return LAB+'?'+new URLSearchParams({renorm:JSON.stringify({family:'editable',...(o.title?{title:o.title}:{}),...(o.replay?.width?{viewWidth:o.replay.width}:{}),coefficients:a,d:a.length-1,m,p,levels,c:[0,0],normalization:fixed?'fixed':'return',...(fixed?{scale:o.replay?.scale??-.39953528}:{})})});
}
/* Class/cascade replay uses saved source metadata, not the polynomial's degree as a guess at its return rule.
   The Atlas provides the catalogue and canonical source files; other callers may keep using links(o) unchanged. */
const MACHINE='../universality-machine/';
const address=system=>LAB+'?'+new URLSearchParams({renorm:JSON.stringify(system)});
const machineURL=(system,rotation)=>MACHINE+'?'+new URLSearchParams(system.recurrence==='fibonacci'?{family:'fibonacci'}:system.family==='sine'?{family:'sine'}:{d:system.d,m:system.m,p:system.p,levels:system.levels,k:rotation??1,seedRe:system.c[0],seedIm:system.c[1]});
function renormalizationLinks(o,ctx){
  if(!ctx?.atlas||o.invalid)return [];
  const {atlas,classes={},landmarks=[],cascades=[]}=ctx, defs=classes.returnClasses||[], points=classes.mandelbrotPoints||[];
  const aliases=o.aliases||[], has=id=>aliases.includes(id);
  const supported=(d,m)=>d===2&&m>=2&&m<=9||[4,6,8].includes(d)&&m===2;
  const make=(d,m,p,c,levels=5,extra={})=>{
    if(!supported(d,m)||!Number.isInteger(p)||p<1||p>1024||!c||![c.re,c.im].every(Number.isFinite))return null;
    levels=Math.min(9,Math.max(0,levels),Math.floor(Math.log(1024/p)/Math.log(m)));
    return {d,m,p,c:[c.re,c.im],levels,...extra};
  };
  const definition=id=>defs.find(x=>x.id===id);
  function classSystem(id){
    const def=definition(id); if(!def)return null;
    const base=def.derivedFrom?definition(def.derivedFrom.class):def, specimen=def.specimens?.[0];
    if(!base||!specimen)return null;
    const native=(specimen.mandelbrotPointId&&atlas.get('mandelbrot-point:'+specimen.mandelbrotPointId))||(specimen.albumRecordId&&atlas.get('acc:'+specimen.albumRecordId));
    return make(base.criticalDegree,base.repetition,base.basePeriod,native?.coords?.c,Math.min(5,base.levels?.max??5));
  }
  // Native comparison starts in f's Cartesian plane. Renormalization panel owns
  // the actual normalized return map; rc selects both independent contours.
  const overlayURL=system=>{
    if(system.family==='sine'){
      const lambda={re:Math.PI*system.c[0],im:0};
      return LAB+'#'+F().hashFor('sine',{lambda},{layer:'waves',view:{cx:Math.PI/2,cy:0,w:3.6},iterations:120})+'&rc=3&rl=t~0~1~2~measured~~';
    }
    if(system.family)return null;
    const c={re:system.c[0],im:system.c[1]},h=juliaHash(c,system.d,{w:3.6},{layer:'waves',iterations:120});
    const rule=system.recurrence==='fibonacci'?'&pathClock=fib,1,2,'+system.levels:'&rl=t~0~'+system.p+'~'+system.m+'~measured~~'+(system.p>1?'~f':'');
    return LAB+'#'+h+'&rc=3'+rule;
  };
  const result=[], add=(system,label='Renormalize in four stages',id='renorm',constructor=true)=>{
    if(!system)return;
    result.push({id,label,url:address(system),where:'Universal Lab'});
    const native=overlayURL(system);if(native)result.push({id:id+'-overlay',label:'Dynamics + live zero contours',url:native,where:'Universal Lab'});
    if(constructor)result.push({id:id+'-machine',label:'Construct / reconstruct cascade',url:machineURL(system,system.m===3&&system.c[1]<0?2:1),where:'Universality Machine'});
  };
  if(o.kind==='class'){
    add(classSystem(o.id.slice(6)));
    return result;
  }
  if(o.kind==='function'&&o.space==='universal'){
    // A native analytic continuation is not the same as its truncated polynomial.
    const cls=o.rel?.find(r=>r.type==='fixed point of class');
    if(cls)add(classSystem(cls.to.slice(6)),'Replay class specimen','renorm-class');
    return result;
  }
  if(o.kind==='cascade'){
    const i=o.sources?.find(s=>s.origin?.endsWith('cascade-estimates.json'))?.id, path=cascades[Number(i)];
    if(path){const sys=make(path.d,path.m,1,path.limit,path.centers.length-1);if(sys)add(sys,undefined,undefined,false);else result.push({id:'renorm-unavailable',label:'Renormalize',reason:'Four-stage replay does not yet support this degree and return multiplier.'});}
    return result;
  }
  // Source landmarks carry the base period and multiplier even for rotated variants.
  const marks=landmarks.filter(r=>r.kind==='accumulation'&&has('param:'+r.id));
  if(o.space==='sine'&&marks.length){
    const r=marks.find(x=>x.base===1&&x.repetition===2&&x.value.im===0&&x.value.re>Math.PI/2&&x.value.re<=Math.PI);
    if(r){
      // z_native = π(z_centered + 1/2), so λ_normalized = λ_native/π.
      add(make(2,2,1,{re:r.value.re/Math.PI,im:0},5,{family:'sine'}));
    }else result.push({id:'renorm-unavailable',label:'Renormalize',reason:'Four-stage replay does not yet support this sine return rule.'});
    return result;
  }
  if(o.space==='unicritical'&&o.coords?.c){
    const {d,c}=o.coords;
    // A merged record can have both ordinary doubling and grouped-doubling aliases.
    for(const pt of points.filter(x=>x.kind==='cascade'&&has('mandelbrot-point:'+x.id))){
      if(pt.id==='fibonacci'){
        add(make(d,2,1,c,9,{recurrence:'fibonacci'}),'Replay Fibonacci returns','renorm-fibonacci');continue;
      }
      const sequence=pt.sequence?.match(/\d+/g)?.map(Number)||[], p=sequence[0], m=sequence[1]/p;
      if(!Number.isInteger(m)||!sequence.slice(1).every((n,i)=>n===p*m**(i+1)))continue;
      const grouped=pt.id==='doubling-grouped';
      add(make(d,m,p,c,m===3?4:5),grouped?'Replay grouped doubling':undefined,grouped?'renorm-grouped':undefined,!grouped);
    }
    if(!result.length){
      const mark=marks.find(r=>r.family==='multibrot');
      if(mark)add(make(d,mark.repetition,mark.base,c,5),undefined,undefined,false);
      else {
        const def=defs.find(x=>x.specimens?.some(s=>has('acc:'+s.albumRecordId)||has('mandelbrot-point:'+s.mandelbrotPointId)));
        if(def){const sys=classSystem(def.id);if(sys)add({...sys,c:[c.re,c.im]});}
        else {
          const alias=aliases.find(id=>id.startsWith('cascade-limit:'));
          const path=alias&&cascades.find((q,i)=>{const stem='d'+q.d+'-m'+q.m;return alias==='cascade-limit:'+stem+(cascades.filter(v=>v.d===q.d&&v.m===q.m).length>1?'-'+cascades.filter((v,j)=>j<i&&v.d===q.d&&v.m===q.m).length:'');});
          if(path){const sys=make(d,path.m,1,c,path.centers.length-1);if(sys)add(sys,undefined,undefined,false);else result.push({id:'renorm-unavailable',label:'Renormalize',reason:'Four-stage replay does not yet support this degree and return multiplier.'});}
        }
      }
    }
    return result;
  }
  if(o.space==='general'&&o.coords?.coeff){
    // Logistic is affine-conjugate to the quadratic specimen, not centered at zero in its original coordinates.
    if(has('poly:logistic'))add(classSystem('quadratic-doubling'),'Replay critical-centered quadratic conjugate','renorm-conjugate');
    else if(o.id){const native=atlas.related(o.id).find(r=>r.type==='same map as'&&r.object.space==='unicritical')?.object;
      if(native)result.push(...renormalizationLinks(native,ctx).map(l=>({...l,id:l.id+'-native',label:l.id==='renorm'?'Replay saved cascade':l.label})));
      if(!result.some(l=>l.id.includes('-overlay'))){const h=F().hashFor('general',params(o),{layer:'waves',view:o.view,iterations:120});result.push({id:'renorm-overlay',label:'Dynamics + live zero contours',url:LAB+'#'+h+'&rc=3',where:'Universal Lab'});}}
    return result;
  }
  if(marks.length)result.push({id:'renorm-unavailable',label:'Renormalize',reason:'Four-stage replay is not implemented for this family yet.'});
  return result;
}

/* Why an object cannot be opened in the Lab, or null. */
function refusal(o){
  if(o.invalid)return 'This saved record cannot be opened: '+o.invalid;
  if(o.kind==='point'){
    if(!['newton','moonshine'].includes(o.space))return 'This dynamical point has no compatible Lab plane.';
    try{Atlas.pointContext(o);}catch(e){return e.message;}
  }
  if(o.space==='unicritical'&&Math.hypot(o.coords.c.re,o.coords.c.im)>10)return 'The native Julia viewer accepts |c| ≤ 10. The coordinate is preserved here.';
  if(o.space==='exponential'&&o.coords.map==='poly'&&!Math.hypot(o.coords.a?.re??1,o.coords.a?.im??0))return 'The Lab requires a nonzero quadratic coefficient.';
  if(o.space==='general'){ const n=o.coords.coeff.length-1; if(o.active!==undefined&&(!Number.isInteger(o.active)||o.active<0||o.active>32))return 'The Lab supports coefficient indices 0 through 32.'; if(n<2)return 'The Lab iterates polynomials of degree 2 or more.'; if(n>32)return 'The Lab iterates polynomials up to degree 32.'; return null; }
  if(Atlas.Spaces.byId[o.space]?.kernel&&o.coords&&Object.keys(o.coords).length){ const p=F().normalized(o.space,params(o)); return F().validate(o.space,p)||null; }
  return null;
}
/* ---------- object → links ---------- */
function links(o,context){
  const out=[], add=(id,label,hash,extra={})=>out.push({id,label,hash,url:LAB+'#'+hash,where:'Universal Lab',...extra});
  if(o.kind==='arithmetic')return [{id:'arithmetic',label:'Open adding machine',url:ATLAS+'#'+new URLSearchParams({id:o.id}),where:'Mathematical Atlas'}];
  if(o.kind==='group'){add('group','Open group','group='+encodeURIComponent(o.group));return out;}
  if(o.kind==='family'){ const def=Atlas.Spaces.byId[o.space]; return familyLinks(def); }
  const why=o.coords?refusal(o):null; if(why)return [{id:'none',label:'Open',reason:why}];
  const c=o.coords, view=o.view||{};
  if(o.kind==='point'){
    const ctx=Atlas.pointContext(o), p=params(o), r=ctx.returnMap;
    // z here is the coordinate as selected in the chart/normalized return plane.
    const suffix=r?'&rk='+r.period+'&rq='+fmt(r.q.re)+','+fmt(r.q.im)+'&rs='+fmt(r.scale.re)+','+fmt(r.scale.im):'';
    add('dyn',r?'Open in its normalized return plane':'Open in its plane',F().hashFor(o.space,p,{view:{cx:o.z.re,cy:o.z.im,w:F().homeView(o.space,{[o.space]:p}).w/4}})+suffix+'&pc='+fmt(o.z.re)+','+fmt(o.z.im)); return out;
  }
  if(o.space==='unicritical'&&c){
    add('dyn','Julia set',juliaHash(c.c,c.d,o.view,{layer:o.layer,iterations:o.iterations,text:Atlas.coordinatePair(o,'c'),precise:Atlas.hasExtraPrecision(o)}));
    const w=span(o), at='&m=escape&x='+fmt(c.c.re)+'&y='+fmt(c.c.im)+'&w='+fmt(w)+'&r=0&pc='+fmt(c.c.re)+','+fmt(c.c.im);
    if(c.d===2)add('param','Mandelbrot set',"f=mandelbrot"+at); else if(MULTI(c.d))add('param','Multibrot set · degree '+c.d,'f=multibrot&n='+c.d+at);
  } else if(o.space==='exponential'&&c){
    add('dyn','Julia set',exponential(c)+'&m='+(o.layer||'xclass')+'&x='+fmt(view.cx||0)+'&y='+fmt(view.cy||0)+'&w='+fmt(view.w||(c.map==='poly'?4:12))+'&r=0');
    if(c.map==='classical'){
      add('param','Parameter plane','f=expparam&m=xperiodic&x='+fmt(c.lambda.re)+'&y='+fmt(c.lambda.im)+'&w='+fmt(o.span||2)+'&r=0&pc='+fmt(c.lambda.re)+','+fmt(c.lambda.im));
      for(const [i,p] of (o.pins||[]).entries())if(p.plane==='exponential|map=classical|additive')add('param-additive-'+i,'Additive parameter plane · saved branch','f=expparam&ec=add&m=xperiodic&x='+fmt(p.re)+'&y='+fmt(p.im)+'&w='+fmt(o.span||2)+'&r=0&pc='+fmt(p.re)+','+fmt(p.im));
    }
  } else if(Atlas.Spaces.byId[o.space]?.kernel&&c&&Object.keys(c).length){
    const fam=F().FAMILIES[o.space], p=params(o), n=F().normalized(o.space,p), slice=F().parameterSlice(o.space,n), vary=slice?.id, z=slice?.value, par=fam.spaces.parameter, offset=Atlas.Spaces.byId[o.space].offsetSlice;
    add('dyn',o.space==='general'?'Julia set of this polynomial':'Dynamical plane',F().hashFor(fam.spaces.dynamical.id,p,{layer:o.layer,view:o.view,iterations:o.iterations}));
    const plane=(id,label,p,n,z)=>{ const home=F().homeView(par.id,{[o.space]:n}); add(id,label,F().hashFor(par.id,p,{view:{cx:z.re,cy:z.im,w:o.span||home.w/4}})+'&pc='+fmt(z.re)+','+fmt(z.im)); };
    if(par)plane('param',o.space==='general'?'Coefficient plane · a'+n.active:offset&&vary===offset?'Parameter plane · c, λ fixed':'Parameter plane',p,n,z);
    // a map with c = 0 lies in both planes; the second one is offered when it is pinned there
    if(par&&offset&&vary!==offset){ const at=Atlas.planeOf(o.space,c,offset); if((o.pins||[]).some(q=>q.plane===at.plane)){ const q={...p,slice:offset,[offset]:{re:at.re,im:at.im}}; plane('param-'+offset,'Parameter plane · c, λ fixed',q,F().normalized(o.space,q),at); } }
  }
  if(o.space==='general'&&c&&(!context||!o.aliases?.includes('poly:logistic')))out.push({id:'renorm',label:'Renormalize in four stages',url:replayURL(o),where:'Universal Lab'});
  out.push(...renormalizationLinks(o,context));
  if(o.lab)add(out.some(l=>l.id==='dyn')?'model':'dyn',o.lab.label||'Open in the Lab',labHash(o.lab));
  if(o.extraLinks)for(const l of o.extraLinks)out.push({...l});
  return out;
}
function labHash(l){ return F().SPACES[l.space]?F().hashFor(l.space,l.params||{},{layer:l.layer,view:l.view,iterations:l.iterations}):'f='+l.space+(l.query||'')+'&m=construction&x=0&y=0&w='+fmt(l.w||3)+'&r=0'; }
const multibrotHash=d=>'f=multibrot&n='+d+'&m=escape&x=0&y=0&w=3.4&r=0';
function familyLinks(def){
  const out=[], add=(id,label,hash)=>out.push({id,label,hash,url:LAB+'#'+hash,where:'Universal Lab'});
  if(def.id==='unicritical'){ add('param','Mandelbrot set','f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0'); for(let d=3;d<=8;d++)add('param'+d,'Multibrot · degree '+d,multibrotHash(d)); add('dyn','Julia set',juliaHash({re:-1,im:0},2)); }
  else if(def.id==='joukowski'){
    const f=F().FAMILIES.joukowski, exponent=def.coords.find(q=>q.key==='n');
    for(let n=exponent.min;n<=exponent.max;n++){
      const d=2*n;
      add(n===1?'param':'param'+d,'Joukowsky · degree '+d,F().hashFor(f.spaces.parameter.id,{...f.defaults,n}));
    }
    add('dyn','Julia set',F().hashFor(f.spaces.dynamical.id,f.defaults));
  }
  else if(def.id==='exponential'){ add('param','Parameter plane','f=expparam&m=xperiodic&x=0&y=0&w=8&r=0'); add('dyn','Julia set','f=exponential&ef=centered&el=0,1&m=xclass&x=0&y=0&w=12&r=0'); }
  else if(def.id==='modular'){ out.push({id:'param',label:'Modular Worlds',url:LAB+'?lab=modular',where:'Universal Lab'}); }
  else if(def.scalar){ const url=LAB+'scale-invariance.html?projection=cartesian&from='+encodeURIComponent(def.id); out.push({id:'field',label:'Open scalar field',url:url+'&field='+def.scalar,where:'Universal Lab'}, {id:'compare',label:'Compare scale invariance',url:url+'&field=both',where:'Universal Lab'}); }
  else if(def.id==='geometry'){ out.push({id:'dict',label:'Fractal Dictionary',url:'../fractal-dictionary/',where:'Fractal Dictionary'}); }
  else { const f=F().FAMILIES[def.lab]; if(f.spaces.parameter)add('param','Parameter plane',F().hashFor(f.spaces.parameter.id,f.defaults)); add('dyn','Dynamical plane',F().hashFor(f.spaces.dynamical.id,f.defaults)); }
  return out;
}
/* ---------- Lab configuration → object ---------- */
/* `pin` is the selected point. In a parameter plane it chooses the object; in a dynamical plane the configuration already is one. */
function fromConfig(cfg,pin){
  const f=cfg.fractal, need='Tap a point first: this plane shows a whole family.';
  const make=(space,coords,extra={})=>{ try{ return {space,coords:Atlas.normalizeCoords(space,coords),...extra}; }catch(e){ return {space,reason:e.message}; } };
  if(f==='mandelbrot'||f==='multibrot')return pin?make('unicritical',{d:f==='mandelbrot'?2:cfg.power,c:C(pin)}):{space:'unicritical',reason:need};
  if(f==='julia'){ if(!Number.isInteger(cfg.juliaPower)||cfg.juliaPower<2||cfg.degreeMode||['even','angle','split'].includes(cfg.degreeLens))return {space:'unicritical',reason:'Only whole-number degrees are stored as objects.'}; const text={c:[cfg.seed.reText??String(cfg.seed.re),cfg.seed.imText??String(cfg.seed.im)]}; return make('unicritical',{d:cfg.juliaPower,c:C(cfg.seed)},{text}); }
  if(f==='expparam'){ if(!pin)return {space:'exponential',reason:need}; const r=cfg.expParamCoord==='additive'?Math.exp(pin.re):0; return make('exponential',{map:'classical',lambda:cfg.expParamCoord==='additive'?{re:r*Math.cos(pin.im),im:r*Math.sin(pin.im)}:C(pin)}); }
  if(f==='exponential')return make('exponential',{map:cfg.expFamily,lambda:C(cfg.expLambda),n:cfg.expN,a:cfg.expA});
  const s=F().SPACES[f];
  if(s){
    const def=Atlas.Spaces.fromLab(s.family); if(!def||!def.kernel||!def.coords.length)return {space:def?def.id:null,lab:{space:f,params:F().normalized(s.family,cfg.fk?.[s.family])}};
    let p=F().normalized(s.family,cfg.fk?.[s.family]);
    const slice=F().parameterSlice(s.family,p);
    if(s.kind==='parameter'){ if(!pin)return {space:def.id,reason:need}; try{p=F().withParameter(s.family,p,pin);}catch(e){return {space:def.id,reason:e.message};} }
    if(def.id==='general')return make('general',{coeff:p.coeff},{active:slice.active});
    const r=F().returnOf(cfg), context=Atlas.cleanContext(def.id,{...(def.id==='moonshine'?{chart:p.chart,seed:p.seed,start:p.start}:{}),...((f==='newton'||f==='moonshine')&&r?{returnMap:{period:r.period,q:r.q,scale:r.scale}}:{})});
    return make(def.id,p,{context,...(slice?.active!==undefined?{active:slice.active}:{})});
  }
  return {space:'geometry',lab:{space:f}};
}
/* The plane on screen, as a key for pins: parameter planes by family and fixed coordinates, the pinnable dynamical planes
   (Newton and Moonshine) by system, chart and return map. Null when the plane takes no pins. */
function planeKey(cfg){
  const f=cfg.fractal;
  if(f==='mandelbrot')return 'unicritical|d=2'; if(f==='multibrot')return 'unicritical|d='+cfg.power;
  if(f==='expparam')return 'exponential|map=classical'+(cfg.expParamCoord==='additive'?'|additive':'');
  const s=F().SPACES[f]; if(!s)return null; const p=F().normalized(s.family,cfg.fk?.[s.family]);
  if(s.kind==='parameter'){ const slice=F().parameterSlice(s.family,p); const at=Atlas.planeOf(Atlas.Spaces.fromLab(s.family).id,p,slice.active,p); return at&&at.plane; }
  if(f!=='newton'&&f!=='moonshine')return null;
  const r=F().returnOf(cfg); return 'z|'+Atlas.identity(f,p)+(f==='moonshine'?'|chart='+p.chart:'')+(r?'|return='+JSON.stringify([cfg.renorm.period,cfg.renorm.q,cfg.renorm.scale]):'');
}
return {params,editURL,replayURL,renormalizationLinks,multibrotHash,links,familyLinks,labHash,refusal,fromConfig,planeKey,juliaHash,LAB};
});
