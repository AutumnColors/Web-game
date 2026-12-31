'use strict';
/* Viewer-side glue for the kernel families (family-kernels.js). Everything here is driven by the registry:
   optional markers, the parameter-plane preview lens, parameter ↔ dynamical navigation, fractal-control
   fields, configuration-screen descriptors and precomputed thumbnails. No family is selected here. */
(()=>{
const FK=window.FamilyKernels;
const space=()=>SPACE_REGISTRY[cfg.fractal]?.kernel?FK.SPACES[cfg.fractal]:null;
const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x;};
const cText=z=>(+z.re.toPrecision(12))+(z.im<0?' − ':' + ')+Math.abs(+z.im.toPrecision(12))+'i';

/* ---------- intrinsic landmarks and opt-in geometric markers ---------- */
let chosenCycle=null;
const enabled=new Map(), preferences=new Map(), markerCache=new Map();
try{for(const [id,kinds] of Object.entries(JSON.parse(localStorage.getItem('lab.landmarks.v1')||'{}')))if(Array.isArray(kinds))preferences.set(id,kinds);}catch{}
const COLORS={'branch-cut-preimage':'#65dfff','branch-points':'#ff5fb4','branch-cut':'#ff5fb4',preimages:'#65dfff',attractors:'#7ff597','fixed-points':'#e4acff','critical-points':'#ffe08a','critical-values':'#65dfff','asymptotic-values':'#9fe6ff',poles:'#ff5fb4',roots:'#7ff597','escape-circle':'#7fb2ff',cell:'#d7e3ff',lattice:'#ff5fb4','half-periods':'#ffe08a',orbit:'#ffffff',symmetry:'#d7e3ff',exceptional:'#ffe08a',essential:'#ff5fb4','distinguished-start':'#ffffff'};
const SHAPES={'branch-points':'diamond','fixed-points':'circle','zeta-fixed':'circle','critical-points':'filled','half-periods':'filled','critical-values':'circle','asymptotic-values':'circle',poles:'diamond',lattice:'diamond',essential:'diamond',roots:'square','distinguished-start':'circle'};
const DEFAULT_KINDS=new Set(['branch-points','branch-cut','critical-points','critical-values','poles','roots','lattice','half-periods','essential','asymptotic-values','distinguished-start']);
const markLabel=k=>k==='distinguished-start'?'Distinguished orbit start':k==='critical-search'?'Search additional critical points':FK.MARKERS[k]||k;
const exponential=()=>cfg.fractal==='exponential';
const julia=()=>cfg.fractal==='julia'&&Number.isInteger(cfg.juliaPower)&&cfg.juliaPower>=2&&cfg.juliaPower<=64&&!cfg.degreeMode;
function kinds(){
 if(julia())return ['critical-points','critical-values','roots','distinguished-start'];
 if(exponential()){
   const f=expoSystem(cfg),nonconstant=!!Math.hypot(f.lambda.re,f.lambda.im)||f.family==='poly'&&!!Math.hypot(f.a.re,f.a.im);
   if(!nonconstant)return [];
   const polynomial=['bridge','poly'].includes(f.family),critical=f.family==='bridge'&&f.n>=2&&Math.hypot(f.lambda.re,f.lambda.im)>0||f.family==='poly'&&Math.hypot(f.a.re,f.a.im)>0;
   return [...(critical?['critical-points','critical-values','distinguished-start']:!polynomial?['asymptotic-values','distinguished-start']:[]),...(f.family==='classical'?[]:['roots'])];
 }
 const s=space(),k=s?.markers?.filter(k=>k!=='orbit')||[];
 if(!s)return k;
 if(s.kind==='dynamical'&&(FK.otherSpace(s.id)||s.family==='elliptic')&&s.markers?.includes('orbit')&&!k.includes('distinguished-start'))k.push('distinguished-start');
 if(s.kind==='dynamical'&&s.family==='elliptic')k.push('critical-values');
 return FK.isUfp(s.family)&&k.includes('critical-points')?[...k,'critical-search']:k;
}
function override(){return cfg.landmarkPrefs?.space===cfg.fractal?cfg.landmarkPrefs.kinds:preferences.get(cfg.fractal);}
function selected(){const opts=kinds(), own=override(), set=new Set(opts.filter(k=>own?own.includes(k):DEFAULT_KINDS.has(k)));enabled.set(cfg.fractal,set);return set;}
function mountMarkers(root){
  const opts=kinds();if(!opts.length)return;
  const box=el('section');box.style.cssText='display:grid;gap:4px;padding-top:4px';
  for(const kind of opts){
    const label=el('label'),input=el('input');label.style.cssText='display:flex;align-items:center;gap:9px;padding:5px 0';
    input.type='checkbox';input.checked=selected().has(kind);input.dataset.marker=kind;input.setAttribute('aria-label',markLabel(kind));
    input.onchange=()=>{const set=selected();input.checked?set.add(kind):set.delete(kind);preferences.set(cfg.fractal,[...set]);cfg.landmarkPrefs={space:cfg.fractal,kinds:[...set]};try{localStorage.setItem('lab.landmarks.v1',JSON.stringify(Object.fromEntries(preferences)));}catch{}needDraw=true;syncLayerLegend();writeHash();};
    label.append(input,document.createTextNode(markLabel(kind)));box.append(label);
  }
  const label=el('label'),input=el('input');input.type='checkbox';input.checked=!!cfg.landmarkLabels;input.onchange=()=>{cfg.landmarkLabels=input.checked;needDraw=true;writeHash();};label.append(input,document.createTextNode(' Show landmark labels'));box.append(label);
  root.append(box);
}
function polynomialMarkers(kind){
 const {re,im}=cfg.seed,d=cfg.juliaPower,out=[];
 if(kind==='critical-points'||kind==='distinguished-start')out.push({x:0,y:0,label:kind==='critical-points'?'Critical point 0':'Critical orbit start 0'});
 if(kind==='critical-values')out.push({x:re,y:im,label:'Critical value c'});
 if(kind==='roots'){const r=Math.hypot(re,im)**(1/d),t=Math.atan2(-im,-re);for(let j=0;j<(r?d:1);j++){const a=(t+2*Math.PI*j)/d;out.push({x:r*Math.cos(a),y:r*Math.sin(a),label:'Native zero'});}}
 const scale=cfg.returnMap?.scale;
 if(scale){const den=scale.re**2+scale.im**2;for(const q of out){const x=q.x,y=q.y;q.x=(x*scale.re+y*scale.im)/den;q.y=(y*scale.re-x*scale.im)/den;}}
 return out;
}
function exponentialMarkers(kind,box){
 const f=expoSystem(cfg),E=ExponentialMath,out=[],add=(z,label)=>{if(z&&[z.re,z.im].every(Number.isFinite))out.push({x:z.re,y:z.im,label});};
 const nonzero=z=>Math.hypot(z.re,z.im)>0;
 const critical=f.family==='bridge'&&f.n>=2&&nonzero(f.lambda)||f.family==='poly'&&nonzero(f.a);
 const values=critical||!['bridge','poly'].includes(f.family)&&nonzero(f.lambda)?E.singularValues(f):[];
 if(kind==='critical-points')values.forEach(v=>add(v.criticalPoint,'Critical point'));
 if(kind==='critical-values'||kind==='asymptotic-values'||kind==='distinguished-start')values.forEach(v=>{
   if(kind==='distinguished-start'||v.kind.startsWith(kind==='critical-values'?'critical':'asymptotic'))add(v.z,kind==='distinguished-start'?'Singular orbit start':v.kind);
 });
 if(kind==='roots'){
   const t=f.family;
   if(t==='centered'&&nonzero(f.lambda)){
     const first=Math.ceil(box.y0/(2*Math.PI)),last=Math.floor(box.y1/(2*Math.PI));if(last-first<400)for(let k=first;k<=last;k++)add({re:0,im:2*Math.PI*k},'Zero');
   }else if(t==='bridge'&&nonzero(f.lambda)){
     if(f.n<=512)for(let k=0;k<f.n;k++){const u=2*Math.PI*k/f.n;add({re:f.n*(Math.cos(u)-1),im:f.n*Math.sin(u)},'Zero');}
     else add({re:0,im:0},'Known zero 0');
   }else if(t==='poly'&&(nonzero(f.lambda)||nonzero(f.a))){
     add({re:0,im:0},'Zero 0');if(nonzero(f.a)&&nonzero(f.lambda))add(E.div({re:-f.lambda.re,im:-f.lambda.im},f.a),'Second zero');
   }
 }
 return out;
}
function distinguishedMarkers(s){
 const p=FK.normalized(s.family,cfg.fk?.[s.family]);
 let raw=[];
 if(s.family==='elliptic'){
   const E=FK.ellipticParams(p);if(E.error)return [];raw=E.e.map((e,i)=>({x:e.re+p.c.re,y:e.im+p.c.im,label:'Critical value e'+(i+1)+' + c'}));
 }else{
   // Reuse the parameter-plane definition, including fixed probes. Never
   // infer a critical point from the existence of a numerical orbit.
   const c=FK.parameterConfig(cfg),q=c&&FK.distinguishedOrbit(c,c.probe.re,c.probe.im,0);
   if(q?.points?.length>=2)raw=[{x:q.points[0],y:q.points[1],label:q.label}];
 }
 const r=FK.returnOf(cfg);
 return raw.map(m=>{let z=[m.x,m.y];if(r)z=FK.toReturn(r,...z);
   else if(s.family==='moonshine'&&p.chart==='disk'){const [x,y]=z,d=x*x+(y+1)**2;z=[(x*x+y*y-1)/d,-2*x/d];}
   else if(s.family==='composition'&&cfg.relativeBranch)z=FK.relativeForward(...z);
   return {...m,x:z[0],y:z[1]};}).filter(m=>Number.isFinite(m.x)&&Number.isFinite(m.y));
}
function pointsFor(kind,box){
 if(julia())return polynomialMarkers(kind);
 if(exponential()){const key=JSON.stringify(['exponential',expoSystem(cfg),kind,kind==='roots'&&cfg.expFamily==='centered'?box:null]);if(markerCache.has(key))return markerCache.get(key);
  const items=exponentialMarkers(kind,box);if(markerCache.size>=48)markerCache.delete(markerCache.keys().next().value);markerCache.set(key,items);return items;}
 const s=space();if(!s)return [];
 // Do not start a numerical critical-point search merely because a universal
 // fixed point was opened. The known critical origin is always exact.
 if(FK.isUfp(s.family)&&kind==='critical-points'){
   const r=FK.returnOf(cfg),q=r?FK.toReturn(r,0,0):[0,0];
   return [{x:q[0],y:q[1],label:'Known critical point 0'}];
 }
 const dynamicBox=['branch-cut-preimage','branch-cut','lattice','half-periods','critical-points','critical-search','poles','fixed-points'].includes(kind)&&(FK.isUfp(s.family)||['logarithm','logsquared','logsine','logchirp','competinglogs','breathingchirp','scalecollision','sine','tangent','elliptic'].includes(s.family));
 const key=JSON.stringify([cfg.fractal,cfg.fk?.[s.family],cfg.renorm,cfg.relativeBranch,kind,dynamicBox?box:null,kind==='preimages'?pin:null]);
 if(markerCache.has(key))return markerCache.get(key);
 const items=kind==='distinguished-start'&&!s.markers?.includes(kind)||kind==='critical-values'&&s.family==='elliptic'?distinguishedMarkers(s):FK.markers(cfg,kind==='critical-search'?'critical-points':kind,kind==='preimages'?{...box,target:pin}:box);
 if(markerCache.size>=48)markerCache.delete(markerCache.keys().next().value);markerCache.set(key,items);return items;
}
function visibleLegend(){if(cfg.clean||cfg.polar||cfg.bottcher||cfg.expCoord)return [];return [...selected()].filter(k=>SHAPES[k]).map(k=>({color:COLORS[k],label:markLabel(k),shape:SHAPES[k]}));}
function worldBox(){
  const pts=[[0,0],[Wd,0],[0,Hd],[Wd,Hd]].map(([x,y])=>toWorld(x,y)).filter(p=>Number.isFinite(p[0]));
  if(!pts.length) return null;
  return {x0:Math.min(...pts.map(p=>p[0])),x1:Math.max(...pts.map(p=>p[0])),y0:Math.min(...pts.map(p=>p[1])),y1:Math.max(...pts.map(p=>p[1]))};
}
// Draw and pick the same enabled landmarks in the same world frame.
function pointTargets(){
 if(cfg.clean||cfg.polar||cfg.logPolar||cfg.bottcher||cfg.expCoord)return [];
 const box=worldBox();if(!box)return [];
 const items=[];
 if(cfg.fractal==='composition'&&chosenCycle?.key===JSON.stringify(cfg.fk.composition.lambda)){
  for(let z of chosenCycle.cycle.points){if(cfg.relativeBranch)z=FK.relativeForward(...z);items.push({re:z[0],im:z[1],label:'Selected periodic cycle'});}
 }
 if(window.PeriodicCyclesOverlay?.enabled()&&window.PeriodicCyclesOverlay.available(cfg)){
  for(const cycle of window.PeriodicCyclesOverlay.groups(cfg))for(const z of cycle.points){
   items.push({...z,label:(cycle.kind==='neutral'?'Near-neutral':cycle.kind)+' P'+cycle.period+' · |λ| '+(+cycle.modulus.toPrecision(5))});
  }
 }
 for(const kind of selected()){
  for(const m of pointsFor(kind,box)){
   if(m.segment||m.circle||!Number.isFinite(m.x)||!Number.isFinite(m.y))continue;
   items.push({re:m.x,im:m.y,label:m.label||markLabel(kind),kind});
  }
 }
 return items;
}
function snap(x,y,project,radius=16){
 let best=null,d=radius;
 const items=pointTargets();
 for(const m of items)for(const p of project(m.re,m.im)){
  if(![p.x,p.y].every(Number.isFinite)||p.x<p.x0||p.y<p.y0||p.x>p.x0+p.w||p.y>p.y0+p.h)continue;
  const dist=Math.hypot(x-p.x,y-p.y);if(dist<d){best=m;d=dist;}
 }
 if(!best)return null;
 const labels=[...new Set(items.filter(m=>m.re===best.re&&m.im===best.im).map(m=>m.label))];
 return {...best,label:labels.join(' · ')};
}
function draw(g,project){
  const s=space(); if(!s&&!julia()&&!exponential()||cfg.polar||cfg.bottcher||cfg.expCoord) return;
  if(cfg.fractal==='composition'&&chosenCycle?.key===JSON.stringify(cfg.fk.composition.lambda)){
    g.save();g.fillStyle='#ffe08a';g.strokeStyle='#000';g.lineWidth=2;
    for(let z of chosenCycle.cycle.points){if(cfg.relativeBranch)z=FK.relativeForward(...z);for(const p of project(...z)){g.beginPath();g.arc(p.x,p.y,5,0,2*Math.PI);g.fill();g.stroke();}}
    g.restore();
  }
  const set=selected(); if(!set.size) return;
  const box=worldBox(); if(!box) return;
  g.save();
  const coincident=new Map();
  for(const kind of set){
    const color=COLORS[kind]||'#fff';
    if(kind==='orbit') continue;   // the pin orbit is drawn by pin-orbit.js
    const items=pointsFor(kind,box);
    g.strokeStyle=color; g.fillStyle=color; g.lineWidth=1.25;
    for(const m of items){
      if(m.segment){ const a=project(m.x,m.y), b=project(m.x2,m.y2); g.setLineDash(['symmetry','zeta-lines','branch-cut-preimage'].includes(kind)?[5,5]:[]); for(let k=0;k<a.length;k++){ g.save(); g.beginPath(); g.rect(a[k].x0,a[k].y0,a[k].w,a[k].h); g.clip(); g.beginPath(); g.moveTo(a[k].x,a[k].y); g.lineTo(b[k].x,b[k].y); g.stroke(); g.restore(); } g.setLineDash([]); continue; }
      if(m.circle){ if(!(m.r>0)) continue; const a=project(m.x,m.y), b=project(m.x+m.r,m.y); for(let k=0;k<a.length;k++){ g.save(); g.beginPath(); g.rect(a[k].x0,a[k].y0,a[k].w,a[k].h); g.clip(); g.setLineDash([4,4]); g.beginPath(); g.arc(a[k].x,a[k].y,Math.hypot(b[k].x-a[k].x,b[k].y-a[k].y),0,2*Math.PI); g.stroke(); g.restore(); } g.setLineDash([]); continue; }
      for(const p of project(m.x,m.y)){
        if(!(p.x>=p.x0&&p.y>=p.y0&&p.x<=p.x0+p.w&&p.y<=p.y0+p.h)) continue;
        const key=Math.round(p.x*4)+':'+Math.round(p.y*4);
        if(!coincident.has(key))coincident.set(key,{p,roles:new Map()});
        coincident.get(key).roles.set(kind,{kind,color,label:m.label||markLabel(kind)});

      }
    }
  }
  // Coincident mathematical roles share one anchor with nested outlines.
  for(const {p,roles} of coincident.values()){
    const list=[...roles.values()].sort((a,b)=>(SHAPES[a.kind]==='filled'?-1:0)-(SHAPES[b.kind]==='filled'?-1:0));
    list.forEach(({kind,color},i)=>{
      const r=3.5+2*i,shape=SHAPES[kind]||'filled';g.beginPath();g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.6;
      if(shape==='diamond'){g.moveTo(p.x,p.y-r);g.lineTo(p.x+r,p.y);g.lineTo(p.x,p.y+r);g.lineTo(p.x-r,p.y);g.closePath();}
      else if(shape==='square')g.rect(p.x-r,p.y-r,2*r,2*r);
      else g.arc(p.x,p.y,r,0,2*Math.PI);
      if(shape==='filled'){g.fill();g.strokeStyle='#101923';}g.stroke();
    });
    if(cfg.landmarkLabels){g.font='10px system-ui';g.fillStyle='#fff';g.strokeStyle='#101923';g.lineWidth=3;const label=list.map(x=>x.label).join(' · ');g.strokeText(label,p.x+9,p.y-7);g.fillText(label,p.x+9,p.y-7);}
  }
  g.restore();
}

/* ---------- parameter-plane preview (the Julia Lens mechanism) and navigation ---------- */
const parameterName=s=>s.family==='mcmullen'&&cfg.fk?.mcmullen?.slice==='c'?'c':FK.paramKey(s.family)==='c'?'c':'λ';
const lensSpace=()=>{ const s=space(); return s&&s.kind==='parameter'?s:null; };
function lensText(p){ const s=lensSpace(), name=parameterName(s); return name+' = '+cText(p)+' · '+(s.family==='mcmullen'&&cfg.fk?.mcmullen?.slice==='c'?'zⁿ + λ/zᵐ + c':FK.FAMILIES[s.family].rule); }
let lensToken=0;
function lensDraw(g,N,p,readout){
  const s=lensSpace(); if(!s) return;
  const token=++lensToken, dyn=FK.dynamicalConfig(cfg,p), M=Math.min(N,128);
  let r;
  try{ r=FK.renderTile(dyn.fractal,dyn.fk,{...dyn.view,a:0},M,M,FK.SPACES[dyn.fractal].defaultLayer,Math.round(FK.iterations(dyn.fractal,1,1)/2)); }
  catch(e){ readout.textContent=e.message; return; }
  if(token!==lensToken) return;
  const c=el('canvas');c.width=M;c.height=M;const img=c.getContext('2d').createImageData(M,M);new Uint32Array(img.data.buffer).set(r.colors.o);c.getContext('2d').putImageData(img,0,0);
  g.imageSmoothingEnabled=false;g.drawImage(c,0,0,N,N);
  const panel=document.getElementById('julia-lens');
  if(panel&&!panel.querySelector('[data-family-open]')){ const b=el('button','Open dynamical plane ↗');b.type='button';b.dataset.familyOpen='1';b.style.cssText='width:100%;margin-top:5px;min-height:34px;background:#294953;color:#fff;border:0;border-radius:8px';b.onclick=()=>{ const q=window.FamilyUI.lensPoint; if(q) openDynamical(q); }; panel.append(b); }
  window.FamilyUI.lensPoint={re:p.re,im:p.im};
  panel?.querySelector('[data-family-open]')?.removeAttribute('hidden');
}
// the full dynamical viewer for a probed parameter; the parameter plane stays one tap away
function openDynamical(p){
  const s=space(); if(!s||s.kind!=='parameter') return;
  const d=FK.dynamicalConfig(cfg,p), next={...clone(cfg),fractal:d.fractal,fk:d.fk,mode:d.mode};
  if(s.id==='moonparam'&&p.im===0){
    const q=NewtonReturns.cascades.find(q=>q.target.re===p.re||q.centers.includes(p.re));
    if(q){
      Object.assign(next.fk.moonshine,{seed:q.seed,chart:'half'});
      next.polar=next.logPolar=false;
      d.view={cx:q.origin.re,cy:q.origin.im,w:q.width};
    }
  }
  window.LabPlaces?.leave(p); window.JuliaLens?.clear(); window.FractalLab.apply(next,{...d.view,a:0});
}
function openParameter(){
  const s=space(); if(!s||s.kind!=='dynamical') return;
  const d=FK.parameterConfig(cfg), next={...clone(cfg),fractal:d.fractal,fk:d.fk,mode:d.mode};
  window.LabPlaces?.leave(); window.FractalLab.apply(next,{...d.view,a:0});
  pin={re:d.probe.re,im:d.probe.im,d:12,stored:!!ImportantParameters.at(cfg,d.probe),r:classify(d.probe.re,d.probe.im,eng)}; needDraw=true;
}
// All models share the same z plane. Keep the camera and any compatible layer.
function mountUniversality(root,close,s){
  const box=el('details'), pick=el('select'), mode=el('select');
  box.id='compare-universality';
  box.append(el('summary','Compare universality'));
  const current=cfg.fk[s.family], imported=current.imported;
  function field(input,name){
    const label=el('label',name);
    input.setAttribute('aria-label',name);
    input.style.cssText='display:block;width:100%;min-width:0;margin:5px 0 10px;padding:9px;background:#18232d;color:white;border-radius:8px';
    label.append(input);box.append(label);
  }
  const coefficients=m=>m.series.coefficients.map(c=>Array.isArray(c)?c:[c,0]);
  const truncation=imported?.kind==='series'&&imported.radius===1.2&&FK.UFP_MODELS.find(m=>
    m.criticalDegree===imported.d&&JSON.stringify(coefficients(m).slice(0,imported.b.length))===JSON.stringify(imported.b));
  const short=FK.UNIVERSAL_MODELS.find(m=>m.id===current.model);
  const matches=(m,t)=>m.criticalDegree===t.d&&(m.repetition===3)===t.id.includes('tripling');
  if(imported&&!truncation)pick.add(new Option('Current imported map','import'));
  for(const m of FK.UFP_MODELS)pick.add(new Option(m.repetition===3?'Tripling · GSK':'Doubling · degree '+m.criticalDegree,m.family));
  pick.value=truncation?truncation.family:imported?'import':short?FK.UFP_MODELS.find(m=>matches(m,short)).family:s.family;
  field(pick,'Universal model');
  const method=el('select');
  field(method,'Evaluation');
  mode.add(new Option('Native','native'));mode.add(new Option('Scaled','scaled'));
  mode.value=current.mode||'native';
  field(mode,'Dynamics');
  const terms=el('input');terms.type='range';terms.min=1;
  field(terms,'Polynomial order');
  const description=el('small');terms.parentElement.append(description);
  const series=()=>method.value==='series'?FK.ufpModel(pick.value):null;
  terms.oninput=()=>{description.textContent='Through z^'+(terms.value*series().criticalDegree)+' · native polynomial · stop beyond |z| = 1.2';};
  const keep=el('input');keep.type='checkbox';keep.checked=true;
  const label=el('label',' Keep current zoom and center');label.prepend(keep);
  const apply=el('button','View geometry →');apply.type='button';apply.className='opt';
  box.append(label,apply);
  function sync(){
    mode.parentElement.hidden=method.value!=='fixed';
    const m=series();terms.parentElement.hidden=!m;
    if(m){terms.max=m.series.coefficients.length-1;terms.value=m===truncation?imported.b.length-1:terms.max;terms.oninput();}
  }
  function methods(){
    const m=FK.ufpModel(pick.value);
    method.replaceChildren();method.parentElement.hidden=!m;
    if(m){
      method.add(new Option(m.evaluation==='continuation'?'Analytic continuation':'Extended polynomial','fixed'));
      for(const t of FK.UNIVERSAL_MODELS.filter(t=>matches(m,t))){
        method.add(new Option(m.repetition===3?'Short · '+(t.id.endsWith('upper')?'upper':'lower'):'Short polynomial',t.id));
      }
      method.add(new Option('Choose polynomial order','series'));
      if(m===truncation)method.value='series';
      else if(!imported&&short&&matches(m,short))method.value=short.id;
    }
    sync();
  }
  pick.onchange=methods;method.onchange=sync;methods();
  apply.onclick=()=>{
    const fixed=method.value==='fixed', id=fixed?pick.value:'universality';
    const next=clone(cfg), target=FK.SPACES[id];
    next.fractal=id;
    next.fk=FK.cloneParams(cfg.fk);
    next.fk[id]=fixed?{mode:mode.value}:pick.value==='import'?current:{model:method.value};
    const m=series();
    if(m){
      const b=coefficients(m).slice(0,Number(terms.value)+1);
      next.fk[id]=FK.normalized(id,{imported:{kind:'series',d:m.criticalDegree,b,radius:1.2}});
    }
    if(!target.layers.includes(next.mode))next.mode=target.defaultLayer;
    const camera=keep.checked?{...view}:{...FK.homeView(id,next.fk),a:0};
    close();window.FractalLab.apply(next,camera);
  };
  root.prepend(box);
}
function laurentAtlasLink(params){
  const a=el('a','Edit coefficients in Atlas →');a.className='opt';
  a.href='../mathematical-atlas/#'+new URLSearchParams({new:'1',space:'laurent',coords:JSON.stringify(params)});
  return a;
}
function mountLaurentDirection(root){
  const box=el('details'), select=el('select'), content=el('div');
  box.id='laurent-research';box.open=!!cfg.researchView;
  box.append(el('summary','Research direction'));select.setAttribute('aria-label','Research direction');
  const none=el('option','None');none.value='';select.append(none);
  for(const v of ResearchSlider.views.filter(v=>v.family==='laurent')){
    const option=el('option',v.spec.key==='b'?'Pole strength |b|':'Rotation arg a');option.value=v.spec.id;select.append(option);
  }
  const button=laurentAtlasLink(cfg.fk.laurent),equivalence=el('a');equivalence.className='opt';
  box.append(select,content,button,equivalence);root.append(box);
  function syncLink(){
    const p=cfg.fk.laurent,dyn=space().kind==='dynamical',q=FK.laurentEquivalent(p);let hash=null,title='';
    if(p.a.re===1&&p.a.im===0&&p.b.re===1&&p.b.im===0&&p.n===p.m&&p.n<=5){
      hash=FK.hashFor(dyn?'joukowski':'joukowskiparam',{n:p.n,c:p.c});title='Same map · Joukowsky';
    }else if(q&&!Math.hypot(q.b.re,q.b.im)){
      hash=new URLSearchParams({f:dyn?'julia':q.n===2?'mandelbrot':'multibrot',...(dyn?{jp:q.n,c:q.c.re+','+q.c.im}:q.n===2?{}:{n:q.n}),m:'escape',x:0,y:0,w:4,r:0}).toString();
      title=(q.same?'Same map':'Affine equivalent')+' · Polynomial';
    }else if(q){
      hash=FK.hashFor(dyn?'mcmullen':'mcmparam',{n:q.n,m:q.m,lambda:q.b,c:q.c,slice:'c'});
      title=(q.same?'Same map':'Affine equivalent')+' · McMullen c-slice';
    }
    equivalence.hidden=!hash;if(hash){equivalence.href='#'+hash;equivalence.textContent=title+' →';equivalence.onclick=e=>{e.preventDefault();location.href=equivalence.href;location.reload();};}
  }
  function apply(params,previous){
    if(space()?.family!=='laurent')return;
    const err=FK.validate('laurent',params);if(err){window.FractalLab.toast(err);return;}
    const next={...clone(cfg),fk:FK.cloneParams(cfg.fk),researchView:previous};next.fk.laurent=params;
    window.FractalLab.apply(next,{...view});
    button.href=laurentAtlasLink(cfg.fk.laurent).href;syncLink();
  }
  function sync(){
    content.replaceChildren();select.value=cfg.researchView?.id||'';syncLink();
    const v=ResearchSlider.registered(cfg);if(!v)return;
    const spec=v.spec,p=cfg.fk.laurent,state=ResearchSlider.observe(spec,p,cfg.researchView);
    const readout=el('small'),input=el('input');input.type='range';input.min=spec.min;input.max=spec.max;input.step=spec.step;input.value=state.position;
    input.setAttribute('aria-label',spec.key==='b'?'Log pole strength':'Coefficient phase');input.disabled=state.zero;
    const value=()=>spec.kind==='phase'?'arg a = '+(Number(input.value)*180/Math.PI).toFixed(1)+'°':'|b| = '+(10**Number(input.value)).toExponential(3);
    readout.textContent=state.zero?'b = 0 · no pole':state.outside?'Current value outside slider range · '+cText(p[spec.key]):value();
    let timer;
    const move=()=>{if(!input.isConnected||cfg.researchView?.id!==spec.id)return;try{apply(ResearchSlider.setPosition(spec,cfg.fk.laurent,+input.value,cfg.researchView),cfg.researchView);}catch(e){window.FractalLab.toast(e.message);}};
    input.oninput=()=>{readout.textContent=value();clearTimeout(timer);timer=setTimeout(move,90);};
    input.onchange=()=>{clearTimeout(timer);move();sync();};
    content.append(readout,input);
    if(spec.zero){
      const label=el('label','Exactly zero (remove pole)'),zero=el('input');zero.type='checkbox';zero.checked=state.zero;
      zero.onchange=()=>{apply(ResearchSlider.setZero(spec,cfg.fk.laurent,zero.checked,cfg.researchView),cfg.researchView);sync();};label.prepend(zero);content.append(label);
    }
  }
  select.onchange=()=>{
    const id=select.value,p=cfg.fk.laurent;
    if(id==='laurent-a-phase'&&!Math.hypot(p.a.re,p.a.im)){window.FractalLab.toast('Rotation is undefined for a = 0');sync();return;}
    apply(p,id?{version:1,id}:null);sync();
  };
  sync();
}
function mountNavigation(root,close){
  const s=space();
  if(s&&(FK.isUfp(s.family)||s.family==='universality'))mountUniversality(root,close,s);
  if(s&&FK.isUfp(s.family)){   // the class in the Universal Visualizer: fixed-point model, raw frame (same coordinates as g)
    const m=FK.ufpModel(s.family);
    if(m.visualizerClass){ const a=el('a','Universal Visualizer · '+m.universality+' fixed-point model →'); a.className='opt'; a.id='ufp-visualizer-link';
      a.href=location.pathname+'?'+new URLSearchParams({uv:m.visualizerClass,usrc:'fixed',utf:'raw',ucam:[view.cx,view.cy,view.w].map(v=>+v.toPrecision(10)).join(',')})+location.hash; root.prepend(a); }
    return;
  }
  if(!s||!FK.otherSpace(s.id)) return;
  const b=el('button',s.kind==='parameter'?(pin?'Open dynamical plane of the pin':'Pin a parameter to open its dynamical plane'):'Parameter plane at this '+parameterName(s));
  b.type='button';b.className='opt';b.disabled=s.kind==='parameter'&&!pin;
  b.onclick=()=>{ close(); s.kind==='parameter'?openDynamical(pin):openParameter(); };
  root.prepend(b);
  if(s.family==='laurent')mountLaurentDirection(root);
  if(s.family==='mcmullen'){const expedition=el('button','Singularity Emergence →');expedition.type='button';expedition.className='opt';expedition.id='singularity-emergence-open';expedition.onclick=()=>{close();window.SingularityEmergence.start();};b.after(expedition);}
  if(s.id==='moonshine'||s.id==='moonparam'){
    const orbit=el('button','Real dynamics · Lattice orbit');
    orbit.type='button';orbit.className='opt';
    orbit.disabled=s.id==='moonparam'&&!pin;
    orbit.onclick=()=>window.MoonOrbit.open(cfg,window.RenormalizationPanel?.nativePoint(pin)??pin);
    b.after(orbit);
  }
  if(cfg.fractal==='composition'){
    const cycle=pin?FK.selectedCycle(cfg,pin.re,pin.im):chosenCycle?.key===JSON.stringify(cfg.fk.composition.lambda)?chosenCycle.cycle:null;
    const label=el('label','Selected Cycle / Period');
    const select=el('select');select.setAttribute('aria-label','Selected Cycle / Period');
    const none=el('option',cycle?'None':'No verified cycle — pin an attracting orbit');none.value='';select.append(none);
    if(cycle){const o=el('option','Period '+cycle.period+' · μ = '+cText({re:cycle.multiplier[0],im:cycle.multiplier[1]}));o.value='cycle';select.append(o);}
    if(chosenCycle?.key===JSON.stringify(cfg.fk.composition.lambda)&&cycle)select.value='cycle';
    select.onchange=()=>{chosenCycle=select.value&&cycle?{key:JSON.stringify(cfg.fk.composition.lambda),cycle}:null;needDraw=true;};
    label.append(select);root.append(label);
    if(cycle)root.append(el('small',cycle.points.map((z,i)=>'z'+i+' = '+cText({re:z[0],im:z[1]})).join(' · ')));
  }
  if(s.family==='elliptic'&&s.kind==='dynamical'){   // framing only: the camera stays free afterwards
    const f=el('button','Frame the fundamental cell');f.type='button';f.className='opt';
    f.onclick=()=>{ close(); const E=FK.ellipticParams(FK.normalized('elliptic',cfg.fk?.elliptic)), w2=E.omega.re*E.tau.re-E.omega.im*E.tau.im, w2i=E.omega.re*E.tau.im+E.omega.im*E.tau.re;
      const cx=(E.omega.re+w2)/2, cy=(E.omega.im+w2i)/2, span=Math.max(Math.abs(E.omega.re)+Math.abs(w2),Math.abs(E.omega.im)+Math.abs(w2i));
      const set=selected();set.add('cell');preferences.set(cfg.fractal,[...set]);cfg.landmarkPrefs={space:cfg.fractal,kinds:[...set]};try{localStorage.setItem('lab.landmarks.v1',JSON.stringify(Object.fromEntries(preferences)));}catch{}
      window.FractalLab.apply({...clone(cfg)},{cx,cy,w:1.25*span*Math.max(1,Wd/Hd),a:0}); };
    b.after(f);
  }
}

/* ---------- fractal controls: the family's own parameters, edited on a copy ---------- */
// j targets (including Heegner values) exceed the usual Julia seed radius.
const parseField=(fam,key,value)=>parseC(value,fam==='moonshine'&&key==='c'?1e18:10);
function mountControls(root,next,msg){
  const s=space(); if(!s) return null;
  const fam=FK.FAMILIES[s.family], p=FK.normalized(s.family,next.fk?.[s.family]), rows=[];
  if(s.family==='laurent'){root.append(laurentAtlasLink(p));return ()=>true;}
  if(s.family==='general'){ const a=el('a','Edit this polynomial in the Atlas →');a.href=AtlasLinks.editURL(p.coeff,p.active);a.className='opt';a.style.cssText='display:block;color:inherit;text-decoration:none';root.append(a);return ()=>true; }
  for(const def of fam.params){
    if(s.kind==='parameter'&&!def.family) continue;   // the plane's coordinate is the parameter itself
    const row=el('label',def.label);row.style.cssText='display:grid;gap:5px;font-size:13px';
    const input=el(def.type==='select'?'select':'input');input.setAttribute('aria-label',def.label);input.style.cssText='width:100%;box-sizing:border-box;background:#18232d;color:#fff;padding:8px;border:1px solid #66738c;border-radius:8px';
    if(def.type==='select'){ for(const [v,t] of def.options){ const o=el('option',t);o.value=v;input.append(o);} input.value=p[def.key]; }
    else if(def.type==='complex'){ input.type='text';input.value=(+p[def.key].re.toPrecision(15))+(p[def.key].im<0?'-':'+')+Math.abs(+p[def.key].im.toPrecision(15))+'i'; }
    else { input.type='number';input.step='any';if(def.min!==undefined)input.min=def.min;if(def.max!==undefined)input.max=def.max;input.value=p[def.key]; }
    row.append(input);root.append(row);rows.push({def,row,input});
  }
  const sync=()=>{ const cur=read(true); for(const r of rows) r.row.hidden=!!r.def.show&&!r.def.show(cur); };
  function read(lenient){
    const q={...p};
    for(const {def,input} of rows){
      if(def.type==='complex'){ const z=parseField(s.family,def.key,input.value); if(z) q[def.key]=z; else if(!lenient) return {error:'Enter a valid complex '+def.label.toLowerCase()}; }
      else if(def.type==='select') q[def.key]=input.value;
      else { const v=Number(input.value); if(Number.isFinite(v)) q[def.key]=def.type==='int'?Math.round(v):v; else if(!lenient) return {error:'Enter a number for '+def.label.toLowerCase()}; }
    }
    return q;
  }
  rows.forEach(r=>r.input.addEventListener('change',sync));sync();
  return ()=>{ const q=read(false); if(q.error){ msg.textContent=q.error; return false; } const err=FK.validate(s.family,q); if(err){ msg.textContent=err; return false; } next.fk=FK.cloneParams(next.fk); if(s.family==='universality'&&q.model!==p.model)next.iter=0; next.fk[s.family]=FK.normalized(s.family,q); return true; };
}

/* ---------- precomputed thumbnails (generated by scripts/generate-family-thumbnails.cjs) ---------- */
const images=new Map();
function thumbnail(id,canvas,lazy){
  const src=SPACE_REGISTRY[id]?.thumbnail; if(!src||!canvas) return;
  const go=()=>{
    let img=images.get(id);
    const paint=()=>{ const g=canvas.getContext('2d'); g.drawImage(img,0,0,canvas.width,canvas.height); canvas.dataset.ready='true'; };
    if(!img){ img=new Image(); img.decoding='async'; img.src=src; images.set(id,img); }
    if(img.complete&&img.naturalWidth) paint(); else img.addEventListener('load',paint,{once:true});
  };
  if(lazy&&'IntersectionObserver' in window){ const io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); go(); } }); io.observe(canvas); } else go();
}

/* ---------- configuration-screen descriptors: named sets come from the Atlas ---------- */
function descriptor(famId,kind){
  const fam=FK.FAMILIES[famId], key=FK.paramKey(famId);
  const fields=fam.params.filter(d=>famId!=='laurent'&&(kind==='dynamical'||d.family)).map(d=>{
    const get=state=>FK.normalized(famId,state.fk?.[famId])[d.key];
    const set=(state,v)=>{ state.fk=FK.cloneParams(state.fk); state.fk[famId]={...FK.normalized(famId,state.fk[famId]),[d.key]:v}; };
    if(d.type==='complex') return {key:'fk.'+famId+'.'+d.key,label:d.label,get,set,format:v=>cText(v).replace(/ /g,'').replace('−','-'),parse:v=>parseField(famId,d.key,v),show:d.show?state=>d.show(FK.normalized(famId,state.fk?.[famId])):undefined};
    if(d.type==='select') return {key:'fk.'+famId+'.'+d.key,label:d.label,get,set,options:()=>d.options,parse:String};
    return {key:'fk.'+famId+'.'+d.key,label:d.label,get,set,format:v=>String(v),parse:v=>{const x=Number(v);return Number.isFinite(x)?(d.type==='int'?Math.round(x):x):null;}};
  });
  const own=fam.params.filter(d=>d.family);
  return {create:famId==='general'?AtlasLinks.editURL(FK.FAMILIES.general.defaults.coeff):famId==='laurent'?laurentAtlasLink(fam.defaults).href:null,catalog:kind==='dynamical'&&famId!=='universality'&&!FK.isUfp(famId)?famId:null,filters:[['period','Cycle length']],fields,
    validate:state=>FK.validate(famId,FK.normalized(famId,state.fk?.[famId])),albumLink:fam.album,
    // parameter plane: the distinct family-level settings that album entries use (e.g. n = m = 3 and n = m = 2)
    planePresets:kind==='parameter'&&own.length?all=>{
      const seen=new Map();
      for(const s of all){ if(s.family!==famId||!s.record?.params) continue; const p=FK.normalized(famId,s.record.params), pick=Object.fromEntries(own.map(d=>[d.key,p[d.key]])), k=JSON.stringify(pick);
        if(!seen.has(k)) seen.set(k,{label:own.map(d=>d.label+' '+(d.type==='complex'?cText(pick[d.key]):d.type==='select'?(d.options.find(o=>o[0]===pick[d.key])||[0,pick[d.key]])[1]:pick[d.key])).join(' · '),apply:st=>{ st.fk=FK.cloneParams(st.fk); st.fk[famId]={...FK.normalized(famId,st.fk[famId]),...pick}; }}); }
      return [...seen.values()];
    }:null};
}

/* ---------- approximation label: models evaluated as finite polynomials say so on the canvas (concise, never blocking) ---------- */
const approx=el('div');approx.id='ufp-approx-label';approx.hidden=true;approx.setAttribute('role','note');
approx.style.cssText='position:fixed;top:calc(var(--viewer-top,60px) + 10px);left:50%;transform:translateX(-50%);max-width:calc(100vw - 150px);z-index:3;pointer-events:none;font:11px system-ui;color:#e8f0ff;background:#0d1320b8;border:1px solid #ffffff30;border-radius:9px;padding:3px 8px;text-align:center';
document.body.append(approx);
{const st=el('style');st.textContent='#ufp-approx-label[hidden],body.clean #ufp-approx-label,body.clean-view #ufp-approx-label,body:has(#cfg.on) #ufp-approx-label{display:none!important}';document.head.append(st);}
function syncApprox(){ const s=space(), m=s&&FK.isUfp(s.family)?FK.ufpModel(s.family):null, text=m?.evaluation==='unrestricted'?m.label+'.':'';
  if(approx.textContent!==text) approx.textContent=text; if(approx.hidden!==!text) approx.hidden=!text; (window.birthSchedulePassiveUI||(f=>setTimeout(f,250)))(syncApprox); }
setTimeout(syncApprox,0);
window.FamilyUI={descriptor,space,draw,snap,pointTargets,mountMarkers,lensSpace,lensText,lensDraw,lensPoint:null,openDynamical,openParameter,mountNavigation,mountControls,thumbnail,enabled,visibleLegend,selected,explicitPreferences:override};
})();

