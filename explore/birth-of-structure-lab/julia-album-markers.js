'use strict';
// Quadratic and Newton landmarks and personal (browser-local JSON) landmarks.
const JuliaAlbumMarkers=(()=>{
 const key='universal-lab-mandelbrot-pins-v1';
 const realCenters=[0,-1,-1.3107026413368328,-1.3815474844320615,-1.3969453597045606,-1.4002530812147828];
 const known=realCenters.map((re,i)=>({re,im:0,period:2**i}));
 known.push({re:FeigenbaumDirections.center,im:0,accumulation:true});
 let enabled=true,juliaEnabled=true,points=known,inFlight=null,attempted=false,revision=0;
 const valid=p=>p&&Number.isFinite(p.re)&&Number.isFinite(p.im);
 const equals=(a,b)=>a.re===b.re&&a.im===b.im;
 function axesEnabled(c){return (c.fractal==='mandelbrot'?enabled:c.fractal==='julia'?juliaEnabled:false)&&!c.clean&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord;}
 const moon=c=>['moonparam','moonshine'].includes(c.fractal);
 const newton=c=>moon(c)||c.fractal==='newtonparam'||c.fractal==='newton';
 const baseKey=c=>moon(c)?'universal-lab-moon-v1:'+ (c.fractal==='moonparam'?'targets':JSON.stringify([c.fk.moonshine.c,c.fk.moonshine.chart])):c.fractal==='newtonparam'?'universal-lab-newton-parameters-v1':
   c.fractal==='newton'?'universal-lab-newton-z-v1:'+JSON.stringify([c.fk.newton.lambda.re,c.fk.newton.lambda.im]):key;
 const storageKey=c=>baseKey(c)+(FamilyKernels.returnOf(c)?':'+JSON.stringify([c.renorm.period,c.renorm.q,c.renorm.scale]):'');   // pins saved in a return-map plane belong to that plane
 const stores=new Map(),hidden=new Set();
 function pins(c){
  const id=storageKey(c);
  if(!stores.has(id)){
   let data=[];
   try{const raw=JSON.parse(localStorage.getItem(id)||'[]');if(Array.isArray(raw))data=raw.filter(valid).map(({re,im})=>({re,im}));}catch(_){}
   stores.set(id,data);
  }
  return stores.get(id);
 }
 // Superstable N_lambda^(2^k)(0)=0 along the two equivalent imaginary rays.
 const centers=[.33332128724197526,.326950828889023,.32523537846498547,.32485182070549353,
   .3247689777751537,.3247512019587583,.3247473934334878,.32474657769454255,
   .32474640298508503,.3247463655675238,.32474635755382135,.3247463558375314,
   .3247463554699546,.32474635539123093,.32474635537437073,.3247463553707598];
 let cacheKey,cache;
 function moonLandmarks(c){
  const list=[],m=c.fk.moonshine;
  if(c.fractal==='moonparam'){
   // Both limits take precedence over unresolved groups of centers.
   for(const q of NewtonReturns.cascades)list.push({...q.target,accumulation:true,label:q.title+' accumulation'});
   for(const q of NewtonReturns.cascades)q.centers.forEach((re,i)=>list.push({re,im:0,period:q.base*2**i}));
  }else{
   const anchors=FamilyKernels.markers(c,'critical-points',{});
   NewtonReturns.cascades.forEach((q,i)=>{
    const a=anchors[i],at=m.c.im===0&&Math.abs(m.c.re-q.target.re)<1e-8;
    list.push({re:a.x,im:a.y,accumulation:at,label:q.title+(at?' accumulation':' critical point')});
    if(at&&m.chart==='half'){
     for(let n=0;n<=7;n++){
      const {D,N}=NewtonReturns.model(m.c,q.base,n,q);
      if(valid(D))list.push({re:a.x+D.re,im:a.y+D.im,label:'Return '+N});
     }
    }
   });
  }
  for(const m of FamilyKernels.markers(c,'exceptional',{}))list.push({re:m.x,im:m.y,label:m.label});
  return list;
 }
 function cycle(c){return !['even','angle','split'].includes(c.degreeLens)&&c.fractal==='julia'&&!c.returnMap?juliaAttractingCycle(c.juliaPower,c.seed.re,c.seed.im):null;}
 function juliaLandmarks(c){
  if(c.fractal!=='julia'||c.returnMap||!juliaEnabled)return [];
  if(isJuliaAccumulation(c.juliaPower,c.seed.re,c.seed.im))return [{re:0,im:0,accumulation:true,label:'Accumulation point · z = 0'}];
  const a=cycle(c);
  return a?a.points.map(([re,im],i)=>({re,im,cycle:true,period:a.period,label:'Cycle '+(i+1)+'/'+a.period})):[];
 }
 // Under a family return map the landmarks are drawn where they sit in the w-plane, z = q + s·w.
 function landmarks(c){
  const r=FamilyKernels.returnOf(c); if(!r)return nativeLandmarks(c);
  return nativeLandmarks({...c,renorm:null}).map(p=>{const [re,im]=FamilyKernels.toReturn(r,p.re,p.im);return {...p,re,im};});
 }
 function nativeLandmarks(c){
  if(c.fractal==='julia')return juliaLandmarks(c);
  if(!newton(c))return enabled?points:[];
  if(hidden.has(c.fractal))return [];
  const id=storageKey(c);
  if(cacheKey===id)return cache;
  if(moon(c)){cache=moonLandmarks(c);cacheKey=id;return cache;}
  const parameter=c.fractal==='newtonparam',list=[];
  const limit=NewtonReturns.preset.im;
  if(parameter){
   for(const sign of [1,-1]){
    list.push({re:0,im:sign*limit,accumulation:true});
    centers.forEach((y,i)=>list.push({re:0,im:sign*y,period:2**(i+1)}));
   }
   list.push({re:.5,im:0,period:1},{re:-.5,im:0,period:1});
  }else{
   const l=c.fk.newton.lambda,atLimit=l.re===0&&Math.abs(Math.abs(l.im)-limit)<1e-15;
   list.push({re:0,im:0,label:atLimit?'Accumulation point · z = 0':'Critical point 0',accumulation:atLimit});
   if(atLimit){
    // Return times, not periods. The sequence converges to the critical point.
    for(let n=0;n<=9;n++){
     const {D,N}=NewtonReturns.model(l,2,n);
     if(valid(D))list.push({...D,label:'N'+String(N).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])+'(0)'});
    }
   }
  }
  for(const kind of parameter?['exceptional']:['roots','poles']){
   for(const m of FamilyKernels.markers(c,kind,{}))list.push({re:m.x,im:m.y,label:kind==='poles'?'Pole':m.label});
  }
  cacheKey=id;cache=list;return list;
 }
 function labelOf(c){return c.label||(c.accumulation?'Accumulation point':c.period?'P'+c.period:c.personal?'Pin':'');}
 // Use the same decluttered targets for drawing and picking. At overview
 // scale the limit takes priority over the unresolved cascade.
 function itemsFor(c){
  const saved=c.fractal==='julia'?[]:pins(c),known=landmarks(c);
  return [...known,...saved.filter(p=>!known.some(k=>equals(k,p)))].map(q=>saved.some(p=>equals(p,q))?{...q,personal:true}:q);
 }
 function targets(c,project){
  const items=[];
  for(const item of itemsFor(c)){
   const q=item;
   for(const p of project(q.re,q.im)){
    if(!visible(p))continue;
    if(newton(c)&&!item.personal&&items.some(t=>t.p.x0===p.x0&&t.p.y0===p.y0&&
       Math.hypot(t.p.x-p.x,t.p.y-p.y)<11))continue;
    items.push({c:item,p});
   }
  }
  return items;
 }
 function load(){
  if(attempted)return inFlight||Promise.resolve(points);
  attempted=true;
  inFlight=fetch('../julia-album/combinatorial.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{
   if(!Array.isArray(data.records))throw Error('Invalid center dictionary');
   const catalog=data.records.filter(r=>r.degree===2&&valid(r.c)).map(r=>({...r.c,period:r.period}));
   // Use dictionary coordinates when available and retain the deeper real cascade.
   points=[...catalog,...known.filter(p=>p.accumulation||!catalog.some(c=>equals(c,p)))];
   return points;
  }).catch(()=>points).finally(()=>{inFlight=null;revision++;needDraw=true;});
  return inFlight;
 }
 function isSaved(p){return valid(p)&&pins(cfg).some(q=>equals(q,p));}
 function toggle(p){
  if(!valid(p))return false;
  const saved=pins(cfg),old=isSaved(p),next=old?saved.filter(q=>!equals(q,p)):[...saved,{re:p.re,im:p.im}];
  try{localStorage.setItem(storageKey(cfg),JSON.stringify(next));}catch(_){toast('Could not save pin: browser storage unavailable');return old;}
  stores.set(storageKey(cfg),next);revision++;needDraw=true;syncSelected();return !old;
 }
 function mount(root){
  const label=document.createElement('label'),input=document.createElement('input');
  label.style.cssText='display:flex;align-items:center;gap:9px;padding:8px 0';
  input.type='checkbox';input.id='juliaAlbumMarkers';input.checked=cfg.fractal==='julia'?juliaEnabled:newton(cfg)?!hidden.has(cfg.fractal):enabled;
  label.append(input,document.createTextNode(cfg.fractal==='julia'?'◇ Important points · axes + attracting cycle':moon(cfg)?'◇ Moonshine landmarks':newton(cfg)?'◇ Newton landmarks':'◇ Known centers + accumulation point · axes'));
  root.append(label);
  if(cfg.fractal==='julia'){
   input.onchange=()=>{juliaEnabled=input.checked;revision++;needDraw=true;};
   const hint=document.createElement('small');hint.textContent='Real axis (cyan) · imaginary axis (violet) · attracting cycle (green)';root.append(hint);
   return;
  }
  if(newton(cfg)){
   input.onchange=()=>{if(input.checked)hidden.delete(cfg.fractal);else hidden.add(cfg.fractal);needDraw=true;};
   mountViewerPins(root,'personalNewtonPins',()=>pins(cfg),toggle,p=>{applyConfig({...clone(cfg),polar:false,logPolar:false},{...view,cx:p.re,cy:p.im});setMandelbrotPin(p);});
   return;
  }
  input.onchange=()=>{enabled=input.checked;revision++;needDraw=true;if(enabled)load();};
  const hint=document.createElement('small');hint.textContent='Real axis (cyan) · imaginary axis (violet) · magnetic centers';root.append(hint);
  mountViewerPins(root,'personalMandelbrotPins',()=>pins(cfg),toggle,p=>{applyConfig({...clone(cfg),polar:false,logPolar:false,bottcher:false},{...view,cx:p.re,cy:p.im});setMandelbrotPin(p);});
  if(enabled)load();
 }
 function snap(x,y,config,project,radius=16){
  if((config.fractal!=='mandelbrot'&&config.fractal!=='julia'&&!newton(config))||config.bottcher||config.clean||config.fractal==='julia'&&(config.polar||config.logPolar))return null;
  let best=null,distance=radius;
  for(const {c,p} of targets(config,project)){
   if(x<p.x0||y<p.y0||x>p.x0+p.w||y>p.y0+p.h)continue;
   const d=Math.hypot(p.x-x,p.y-y);if(d<distance){distance=d;best=c.personal?{re:c.re,im:c.im}:c;}
  }
  return best;
 }
 // Cartesian magnets use world distances converted into CSS pixels, so rotation and DPR do not change the threshold.
 function snapAxes(re,im,c,pixelsPerUnit,radius=10){
  if(!axesEnabled(c)||!Number.isFinite(re)||!Number.isFinite(im)||!(pixelsPerUnit>0))return null;
  const x=Math.abs(re)*pixelsPerUnit<=radius?0:re,y=Math.abs(im)*pixelsPerUnit<=radius?0:im;
  return x===re&&y===im?null:{re:x,im:y};
 }
 function overviewItems(c){
  if(!axesEnabled(c))return [];
  if(c.fractal==='mandelbrot'&&!attempted)load();
  return itemsFor(c);
 }
 function snapWorld(re,im,c,pixelsPerUnit,radius=10){
  if(!axesEnabled(c)||!Number.isFinite(re)||!Number.isFinite(im)||!(pixelsPerUnit>0))return null;
  let best=null,distance=radius;
  for(const p of overviewItems(c)){
   const d=Math.hypot(p.re-re,p.im-im)*pixelsPerUnit;
   if(d<distance){best=p;distance=d;}
  }
  return best?{re:best.re,im:best.im}:snapAxes(re,im,c,pixelsPerUnit,radius);
 }
 function visible(p){return Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=p.x0&&p.y>=p.y0&&p.x<=p.x0+p.w&&p.y<=p.y0+p.h;}
 const control=viewerPinButton('mandelbrot-pin-toggle');
 control.onclick=()=>{if(pin&&(cfg.fractal==='mandelbrot'||newton(cfg)))toggle(pin);};
 document.body.append(control);
 function syncSelected(){
  control.hidden=(cfg.fractal!=='mandelbrot'&&!newton(cfg))||!pin||cfg.clean||document.getElementById('cfg').classList.contains('on')||document.body.classList.contains('clean-view');
  if(!control.hidden){const t=isSaved(pin)?'Unpin point':'Pin point';if(control.textContent!==t)control.textContent=t;}
 }
 function drawAxes(g,project){
  // Project actual world axes through the same camera as all other markers; never draw a screen-space cross.
  const span=view.w*2*Math.max(1,Hd/Wd);
  for(const [a,b,color] of [
    ...(Math.abs(view.cy)<=span?[[[view.cx-span,0],[view.cx+span,0],'#67e8f9']]:[]),
    ...(Math.abs(view.cx)<=span?[[[0,view.cy-span],[0,view.cy+span],'#c4b5fd']]:[])
  ]){
   const ends=project(...b);
   project(...a).forEach((p,i)=>{const q=ends[i];if(!q||![p.x,p.y,q.x,q.y].every(Number.isFinite))return;
    g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);
    g.strokeStyle='#101624';g.lineWidth=2.2;g.stroke();g.strokeStyle=color;g.globalAlpha=.72;g.lineWidth=.85;g.stroke();g.restore();
   });
  }
 }
 function draw(g,config,project){
  if((config.fractal!=='mandelbrot'&&config.fractal!=='julia'&&!newton(config))||config.bottcher)return;
  if(config.fractal==='julia'&&!axesEnabled(config))return;
  if(axesEnabled(config))drawAxes(g,project);
  if(config.fractal==='mandelbrot'&&enabled&&!attempted)load();
  g.save();g.strokeStyle='#251b14';g.lineWidth=1.25;
  const occupied=[];
  const list=targets(config,project);
  // Reserve space for the named limit before drawing neighboring period labels.
  list.sort((a,b)=>Number(!!b.c.accumulation)-Number(!!a.c.accumulation));
  for(const {c,p} of list){
   const {x,y}=p,r=c.personal?5:c.accumulation?6:4;
   g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
   g.fillStyle=c.personal?'#66e0ff':c.accumulation?'#ff9f43':c.cycle?'#4ade80':'#ffe5a3';
   g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();g.stroke();
   const label=labelOf(c);
   // Avoid a cloud of overlapping labels at overview scale. Feigenbaum gets priority.
   if(label&&(c.personal||c.accumulation||!occupied.some(q=>Math.hypot(x-q.x,y-q.y)<35))){
    g.font='bold 11px system-ui';g.strokeStyle='#101624';g.lineWidth=3;
    const w=g.measureText(label).width;
    const left=Math.max(p.x0+3,Math.min(x+8,p.x0+p.w-w-3)),bottom=y-20<p.y0||(c.label==='Lower accumulation'&&y+18<p.y0+p.h)?y+18:y-8;
    if(!occupied.some(q=>Math.abs(bottom-q.bottom)<15&&left<q.right&&left+w>q.left)){
      g.strokeText(label,left,bottom);g.fillText(label,left,bottom);occupied.push({x,y,left,right:left+w,bottom});
    }
   }
   g.restore();
  }
  g.restore();
 }
 // The point selection control is independent of canvas repaint and disappears on landing/clean view.
 function sync(){syncSelected();setTimeout(sync,150);}
 document.addEventListener('DOMContentLoaded',sync);
 function navigation(root,close){
  if(!newton(cfg)&&cfg.fractal!=='mandelbrot')return;
  if(moon(cfg)){
   const box=document.createElement('div');
   box.style.cssText='display:grid;gap:6px';
   for(const q of NewtonReturns.cascades){
    const b=document.createElement('button');
    b.type='button';b.className='opt';b.id='moon-accumulation-'+q.seed;
    b.textContent=q.title+' accumulation · P'+q.base+' · C ≈ '+q.target.re;
    b.onclick=()=>{
     close();
     const c=clone(cfg),dyn=c.fractal==='moonshine',p=dyn?q.origin:q.target;
     c.polar=c.logPolar=c.bottcher=false;
     Object.assign(c.fk.moonshine,{seed:q.seed,chart:'half',c:{...q.target}});
     applyConfig(c,{cx:p.re,cy:p.im,w:dyn?q.width:q.span,a:0});
     setMandelbrotPin(p);
    };
    box.append(b);
   }
   root.prepend(box);
   return;
  }
  const button=document.createElement('button');
  button.type='button';button.className='opt';button.id='open-accumulation';
  button.textContent='Go to accumulation point';
  button.onclick=()=>{
   close();
   const c=clone(cfg),dyn=c.fractal==='newton';
   c.polar=c.logPolar=c.bottcher=false;
   const p=c.fractal==='mandelbrot'?{re:FeigenbaumDirections.center,im:0}:dyn?{re:0,im:0}:NewtonReturns.preset;
   if(dyn)c.fk.newton.lambda={...NewtonReturns.preset};
   applyConfig(c,{cx:p.re,cy:p.im,w:dyn ? .36 : c.fractal==='mandelbrot' ? .12 : .04,a:0});
   setMandelbrotPin(p);
  };
  root.prepend(button);
 }
 return {mount,draw,snap,isSaved,toggle,load,navigation,labelOf,cycle,juliaLandmarks,juliaEnabled:()=>juliaEnabled,axesEnabled,overviewItems,snapAxes,snapWorld,revision:()=>revision};
})();

function mountViewerPins(root,id,get,toggle,jump){
  const list=document.createElement('details');list.id=id;
  function render(){
   const saved=get();list.replaceChildren();const summary=document.createElement('summary');summary.textContent='My pins ('+saved.length+')';list.append(summary);
   if(!saved.length){const note=document.createElement('small');note.textContent='Select a point on the map, then Pin point.';list.append(note);}
   for(const p of saved){
    const row=document.createElement('div');row.style.cssText='display:flex;gap:5px;margin:5px 0';
    const go=document.createElement('button');go.type='button';go.className='opt';go.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere';go.textContent=p.re.toPrecision(16)+' '+(p.im<0?'−':'+')+' '+Math.abs(p.im).toPrecision(16)+'i';
    go.onclick=()=>jump(p);
    const remove=document.createElement('button');remove.type='button';remove.textContent='Unpin';remove.onclick=()=>{toggle(p);render();};row.append(go,remove);list.append(row);
   }
  }
  render();root.append(list);
}
function viewerPinButton(id){
 const control=document.createElement('button');control.id=id;control.type='button';control.className='glass';control.hidden=true;
 control.style.cssText='position:fixed;right:calc(12px + env(safe-area-inset-right));bottom:calc(80px + env(safe-area-inset-bottom) + var(--step-preview-reserve,0px));z-index:12;padding:8px 12px;border-radius:15px;font-size:13px';
 return control;
}
