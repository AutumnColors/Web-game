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
  const a=o.coords.coeff, fixed=o.replay?o.replay.normalization==='fixed':a[0][0]===0&&a[0][1]===0;
  return LAB+'?'+new URLSearchParams({renorm:JSON.stringify({family:'editable',...(o.title?{title:o.title}:{}),...(o.replay?.width?{viewWidth:o.replay.width}:{}),coefficients:a,d:a.length-1,m:2,p:1,levels:5,c:[0,0],normalization:fixed?'fixed':'return',...(fixed?{scale:-.39953528}:{})})});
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
function links(o){
  const out=[], add=(id,label,hash,extra={})=>out.push({id,label,hash,url:LAB+'#'+hash,where:'Universal Lab',...extra});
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
    const fam=F().FAMILIES[o.space], p=params(o), n=F().normalized(o.space,p), z=n[F().paramKey(o.space)], par=fam.spaces.parameter;
    add('dyn',o.space==='general'?'Julia set of this polynomial':'Dynamical plane',F().hashFor(fam.spaces.dynamical.id,p,{layer:o.layer,view:o.view,iterations:o.iterations}));
    if(par){ const home=F().homeView(par.id,{[o.space]:n}); add('param',o.space==='general'?'Coefficient plane · a'+n.active:'Parameter plane',F().hashFor(par.id,p,{view:{cx:z.re,cy:z.im,w:o.span||home.w/4}})+'&pc='+fmt(z.re)+','+fmt(z.im)); }
  }
  if(o.space==='general'&&c)out.push({id:'renorm',label:'Renormalize in four stages',url:replayURL(o),where:'Universal Lab'});
  if(o.lab)add(out.some(l=>l.id==='dyn')?'model':'dyn',o.lab.label||'Open in the Lab',labHash(o.lab));
  if(o.extraLinks)for(const l of o.extraLinks)out.push({...l});
  return out;
}
function labHash(l){ return F().SPACES[l.space]?F().hashFor(l.space,l.params||{},{layer:l.layer,view:l.view,iterations:l.iterations}):'f='+l.space+(l.query||'')+'&m=construction&x=0&y=0&w='+fmt(l.w||3)+'&r=0'; }
const multibrotHash=d=>'f=multibrot&n='+d+'&m=escape&x=0&y=0&w=3.4&r=0';
function familyLinks(def){
  const out=[], add=(id,label,hash)=>out.push({id,label,hash,url:LAB+'#'+hash,where:'Universal Lab'});
  if(def.id==='unicritical'){ add('param','Mandelbrot set','f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0'); for(let d=3;d<=8;d++)add('param'+d,'Multibrot · degree '+d,multibrotHash(d)); add('dyn','Julia set',juliaHash({re:-1,im:0},2)); }
  else if(def.id==='exponential'){ add('param','Parameter plane','f=expparam&m=xperiodic&x=0&y=0&w=8&r=0'); add('dyn','Julia set','f=exponential&ef=centered&el=0,1&m=xclass&x=0&y=0&w=12&r=0'); }
  else if(def.id==='modular'){ out.push({id:'param',label:'Modular Worlds',url:LAB+'?lab=modular',where:'Universal Lab'}); }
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
    const p=F().normalized(s.family,cfg.fk?.[s.family]), k=F().paramKey(s.family);
    if(s.kind==='parameter'){ if(!pin)return {space:def.id,reason:need}; p[k]=C(pin); }
    if(def.id==='general'){ const coeff=p.coeff.map(z=>[...z]); if(s.kind==='parameter')coeff[p.active]=[pin.re,pin.im]; return make('general',{coeff},{active:p.active}); }
    const r=F().returnOf(cfg), context=Atlas.cleanContext(def.id,{...(def.id==='moonshine'?{chart:p.chart,seed:p.seed,start:p.start}:{}),...((f==='newton'||f==='moonshine')&&r?{returnMap:{period:r.period,q:r.q,scale:r.scale}}:{})});
    return make(def.id,p,{context});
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
  if(s.kind==='parameter'){ if(s.family==='general')return Atlas.generalPlane(p.coeff,p.active); const at=Atlas.planeOf(Atlas.Spaces.fromLab(s.family).id,p,undefined,p); return at&&at.plane; }
  if(f!=='newton'&&f!=='moonshine')return null;
  const r=F().returnOf(cfg); return 'z|'+Atlas.identity(f,p)+(f==='moonshine'?'|chart='+p.chart:'')+(r?'|return='+JSON.stringify([cfg.renorm.period,cfg.renorm.q,cfg.renorm.scale]):'');
}
return {params,editURL,replayURL,multibrotHash,links,familyLinks,labHash,refusal,fromConfig,planeKey,juliaHash,LAB};
});
