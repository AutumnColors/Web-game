'use strict';
// Important points, axes and personal pins. Mandelbrot uses the Atlas's quadratic centres; every other parameter plane uses the
// shared library shared/parameters, for the family parameters on screen. Pins are personal Atlas objects (shared/atlas/store.js).
const JuliaAlbumMarkers=(()=>{
 const realCenters=[0,-1,-1.3107026413368328,-1.3815474844320615,-1.3969453597045606,-1.4002530812147828];
 const known=realCenters.map((re,i)=>({re,im:0,period:2**i}));
 known.push({re:FeigenbaumDirections.center,im:0,accumulation:true});
 const IP=ImportantParameters;
 const plane=c=>c.fractal!=='mandelbrot'&&!!IP.locate(c)?.plane;   // every parameter plane except Mandelbrot
 let enabled=true,juliaEnabled=true,points=known,inFlight=null,attempted=false,revision=0;
 const valid=p=>p&&Number.isFinite(p.re)&&Number.isFinite(p.im);
 const equals=(a,b)=>a.re===b.re&&a.im===b.im;
 function supportsAxes(c){return ['mandelbrot','julia','exponential'].includes(c.fractal)||plane(c)||!!FamilyKernels.SPACES[c.fractal];}
 function axesEnabled(c){return (c.fractal==='mandelbrot'?enabled:c.fractal==='julia'?juliaEnabled:supportsAxes(c)&&!hidden.has(c.fractal))&&!c.clean&&!c.polar&&!c.logPolar&&!c.bottcher&&!c.expCoord;}
 const moon=c=>['moonparam','moonshine'].includes(c.fractal);
 // planes with their own landmark list: parameter planes and the Newton and Moonshine dynamical planes
 const newton=c=>moon(c)||c.fractal==='newton'||plane(c);
 const linksPin=c=>c.fractal==='mandelbrot'||!!FamilyKernels.SPACES[c.fractal]?.pinLink||plane(c);
 const planeKey=c=>{const at=IP.locate(c);return c.fractal+':'+JSON.stringify([at.coordinate,at.fixed||Object.fromEntries(Object.entries(at.params).filter(([n])=>n!==at.coordinate))])+(at.additive?':additive':'');};
 const landmarkKey=c=>c.fractal+':'+JSON.stringify([c.fk[c.fractal==='newton'||c.fractal==='newtonparam'?'newton':'moonshine'],moon(c)]);
 const hidden=new Set(), waiting=new Map(), NO_PINS=[];   // waiting: planes whose change is on its way to the store
 const planeOf=c=>AtlasLinks.planeKey(c);
 function pins(c){const k=planeOf(c);return k?waiting.get(k)||AtlasStore.pins(k):NO_PINS;}
 AtlasStore.subscribe(()=>{revision++;needDraw=true;});
 AtlasStore.open().catch(()=>{});   // without browser storage the maps work and only pinning is refused
 let cacheKey,cache;
 function moonLandmarks(c){
  const list=[],m=c.fk.moonshine;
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
  const id=plane(c)?planeKey(c):landmarkKey(c);
  if(cacheKey===id)return cache;
  if(plane(c)){cache=IP.landmarks(c);cacheKey=id;return cache;}
  if(moon(c)){cache=moonLandmarks(c);cacheKey=id;return cache;}
  const list=[],limit=NewtonReturns.preset.im;
  const l=c.fk.newton.lambda,atLimit=l.re===0&&Math.abs(Math.abs(l.im)-limit)<1e-15;
  list.push({re:0,im:0,label:atLimit?'Accumulation point · z = 0':'Critical point 0',accumulation:atLimit});
  if(atLimit){
   // Return times, not periods. The sequence converges to the critical point.
   for(let n=0;n<=9;n++){
    const {D,N}=NewtonReturns.model(l,2,n);
    if(valid(D))list.push({...D,label:'N'+String(N).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[d])+'(0)'});
   }
  }
  for(const kind of ['roots','poles']){
   for(const m of FamilyKernels.markers(c,kind,{}))list.push({re:m.x,im:m.y,label:kind==='poles'?'Pole':m.label});
  }
  cacheKey=id;cache=list;return list;
 }
 function labelOf(c){return c.label||(c.accumulation?'Accumulation point':c.period?'P'+c.period:c.personal?'Pin':'');}
 // Use the same decluttered targets for drawing and picking. At overview
 // scale the limit takes priority over the unresolved cascade.
 // Points computed by the Path Finder and Attachment Finder: magnetic while their panel is open, never stored.
 let computed=null;
 function setComputed(list){if(!list&&!computed)return;computed=list?.length?list.filter(valid):null;revision++;needDraw=true;}
 function itemsFor(c){
  const base=landmarks(c),extra=computed&&(c.fractal==='mandelbrot'||c.fractal==='multibrot')?computed.filter(p=>!base.some(k=>Math.hypot(k.re-p.re,k.im-p.im)<1e-12)):[];
  const saved=c.fractal==='julia'?[]:pins(c),known=extra.length?[...base,...extra]:base;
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
  inFlight=Atlas.ready().then(atlas=>{
   const catalog=atlas.objectsForSpace('unicritical').filter(r=>r.aliases?.some(a=>a.startsWith('comb:'))&&r.coords?.d===2&&valid(r.coords.c)).map(r=>({...r.coords.c,period:r.period}));
   // Use dictionary coordinates when available and retain the deeper real cascade.
   points=[...catalog,...known.filter(p=>p.accumulation||!catalog.some(c=>equals(c,p)))];
   return points;
  }).catch(()=>points).finally(()=>{inFlight=null;revision++;needDraw=true;});
  return inFlight;
 }
 function isSaved(p){return valid(p)&&pins(cfg).some(q=>equals(q,p));}
 function toggle(p){
  if(!valid(p))return false;
  const plane=planeOf(cfg),saved=pins(cfg),old=saved.some(q=>equals(q,p)),at={plane,re:p.re,im:p.im},from=AtlasLinks.fromConfig(cfg,p);
  if(!plane||!old&&from.reason){toast(from.reason||'This plane has no pins.');return old;}
  const point=cfg.fractal==='newton'||cfg.fractal==='moonshine',next=old?saved.filter(q=>!equals(q,p)):[...saved,{re:p.re,im:p.im}];
  const draft={kind:point?'point':from.space==='general'?'polynomial':'system',space:from.space,coords:from.coords,active:from.active,text:from.text,context:from.context,...(point?{z:{re:p.re,im:p.im}}:{}),
   title:(point?'Point z = '+Atlas.complexText(p,8)+' · '+Atlas.Spaces.byId[from.space].title:from.coords?Atlas.formulaOf(from)+' · '+Atlas.coordsText(from,8):'').slice(0,200)};
  waiting.set(plane,next);const done=()=>{if(waiting.get(plane)===next)waiting.delete(plane);revision++;needDraw=true;syncSelected();};
  (old?AtlasStore.unpin(at):AtlasStore.pin(draft,at)).then(done,()=>{done();toast('Could not save pin: browser storage unavailable');});
  revision++;needDraw=true;syncSelected();return !old;
 }
 function mount(root){
  const label=document.createElement('label'),input=document.createElement('input');
  label.style.cssText='display:flex;align-items:center;gap:9px;padding:8px 0';
  input.type='checkbox';input.id='juliaAlbumMarkers';input.checked=cfg.fractal==='julia'?juliaEnabled:newton(cfg)?!hidden.has(cfg.fractal):enabled;
  label.append(input,document.createTextNode(cfg.fractal==='julia'?'◇ Important points · axes + attracting cycle':plane(cfg)?'◇ Important points · accumulation, centers, landmarks · axes':moon(cfg)?'◇ Moonshine landmarks':newton(cfg)?'◇ Newton landmarks':'◇ Known centers + accumulation point · axes'));
  root.append(label);
  if(supportsAxes(cfg)){
   const ticks=document.createElement('label'),check=document.createElement('input');
   ticks.style.cssText='display:flex;align-items:center;gap:9px;padding:5px 0';
   check.type='checkbox';check.id='axisCoordinateTicks';check.checked=cfg.axisTicks!==false;
   ticks.append(check,document.createTextNode('Axis coordinate ticks'));root.append(ticks);
   check.onchange=()=>{cfg.axisTicks=check.checked;needDraw=true;writeHash();};
  }
  if(!['mandelbrot','julia'].includes(cfg.fractal)&&!newton(cfg)){
   label.lastChild.textContent='◇ Coordinate axes';input.checked=!hidden.has(cfg.fractal);
   input.onchange=()=>{if(input.checked)hidden.delete(cfg.fractal);else hidden.add(cfg.fractal);revision++;needDraw=true;};return;
  }
  if(cfg.fractal==='julia'){
   input.onchange=()=>{juliaEnabled=input.checked;revision++;needDraw=true;};
   const hint=document.createElement('small');hint.textContent='Real axis (cyan) · imaginary axis (violet) · attracting cycle (green)';root.append(hint);
   return;
  }
  if(newton(cfg)){
   input.onchange=()=>{if(input.checked)hidden.delete(cfg.fractal);else hidden.add(cfg.fractal);revision++;needDraw=true;};
   if(plane(cfg)){
    const hint=document.createElement('small'),n=k=>IP.landmarks(cfg).filter(p=>p.kind===k).length,count=(k,one,many)=>n(k)?n(k)+' '+(n(k)===1?one:many):'';
    hint.id='important-points-hint';
    hint.textContent='Real axis (cyan) · imaginary axis (violet) · magnetic points: '+([count('accumulation','accumulation point','accumulation points'),count('superstable','periodic center','periodic centers'),count('bifurcation','bifurcation','bifurcations')+(n('bifurcation')?' (hollow)':''),count('misiurewicz','Misiurewicz point','Misiurewicz points'),count('landmark','family landmark','family landmarks')].filter(Boolean).join(', ')||'axes only here')+'.'+(n('accumulation')?'':' No verified accumulation point is recorded for these parameters.');
    root.append(hint);
   }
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
   const d=Math.hypot(p.x-x,p.y-y);if(d<distance){distance=d;best=c.personal&&!c.record?{re:c.re,im:c.im}:c;}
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
  return c.fractal==='mandelbrot'||c.fractal==='julia'||newton(c)?itemsFor(c):[];
 }
 function snapWorld(re,im,c,pixelsPerUnit,radius=10){
  if(!Number.isFinite(re)||!Number.isFinite(im)||!(pixelsPerUnit>0))return null;
  let best=null,distance=radius;
  for(const p of [...overviewItems(c),...(c===cfg?window.FamilyUI?.pointTargets()||[]:[])]){
   const d=Math.hypot(p.re-re,p.im-im)*pixelsPerUnit;
   // Two records of one point: rounding must not let a computed copy beat the exact one, listed first.
   if(best?d<distance-1e-6:d<distance){best=p;distance=d;}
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
 function drawTicks(g,project){
  // One tick every ~70 CSS pixels, with the familiar 1, 2, 5 sequence.
  const unit=view.w/(Wd/DPR/(cmp()?2:1))*70;
  const power=10**Math.floor(Math.log10(unit)),step=([1,2,5,10].find(n=>n*power>=unit)||10)*power;
  if(!Number.isFinite(step)||step<=0)return;
  const span=view.w*2*Math.max(1,Hd/Wd);
  g.save();g.font='11px system-ui';g.textBaseline='middle';g.lineWidth=1;g.textAlign='center';
  for(const [center,other,imag,color] of [[view.cx,view.cy,false,'#67e8f9'],[view.cy,view.cx,true,'#c4b5fd']]){
   if(Math.abs(other)>span)continue;
   const first=Math.ceil((center-span)/step),last=Math.floor((center+span)/step);
   if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last-first>400)continue;
   for(let n=first;n<=last;n++){
    if(n===0)continue;
    const z=n*step,here=project(imag?0:z,imag?z:0),next=project(imag?0:z+step,imag?z+step:0);
    const label=String(+z.toPrecision(8))+(imag?'i':'');
    here.forEach((p,i)=>{const q=next[i];if(!visible(p)||!q)return;const len=Math.hypot(q.x-p.x,q.y-p.y);if(!len)return;
     const dx=-(q.y-p.y)/len,dy=(q.x-p.x)/len;
     g.save();g.beginPath();g.rect(p.x0,p.y0,p.w,p.h);g.clip();
     g.strokeStyle=color;g.beginPath();g.moveTo(p.x-dx*4,p.y-dy*4);g.lineTo(p.x+dx*4,p.y+dy*4);g.stroke();
     g.strokeStyle='#101624';g.lineWidth=3;g.strokeText(label,p.x+dx*13,p.y+dy*13);g.fillStyle=color;g.fillText(label,p.x+dx*13,p.y+dy*13);g.restore();
    });
   }
  }
  g.restore();
 }
 function draw(g,config,project){
  if(axesEnabled(config)){drawAxes(g,project);if(config.axisTicks!==false)drawTicks(g,project);}
  if((config.fractal!=='mandelbrot'&&config.fractal!=='julia'&&!newton(config))||config.bottcher)return;
  if(config.fractal==='julia'&&!axesEnabled(config))return;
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
   g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();if(c.kind==='bifurcation'&&!c.personal){g.save();g.lineWidth=3.5;g.stroke();g.strokeStyle=g.fillStyle;g.lineWidth=1.4;g.stroke();g.restore();}else{g.fill();g.stroke();}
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
  if(plane(cfg)){
   const list=IP.accumulations(cfg);if(!list.length)return;
   const go=r=>{close();const c=clone(cfg);c.polar=c.logPolar=c.bottcher=false;applyConfig(c,{cx:r.value.re,cy:r.value.im,w:IP.windowOf(r),a:0});setMandelbrotPin(r.value,r);};
   const make=(r,text,id)=>{const b=document.createElement('button');b.type='button';b.className='opt';b.id=id;b.textContent=text;b.onclick=()=>go(r);return b;};
   if(list.length>1){
    const all=document.createElement('details'),box=document.createElement('div'),summary=document.createElement('summary');
    all.id='all-accumulations';summary.textContent='All accumulation points here ('+list.length+')';box.style.cssText='display:grid;gap:6px;padding-top:6px';
    box.append(...list.map(r=>make(r,r.name+' · '+RenormalizationMath.format(r.value,8),'to-'+r.id.replace(/[^\w-]/g,'-'))));all.append(summary,box);root.prepend(all);
   }
   root.prepend(make(list[0],'Go to accumulation point','open-accumulation'));
   return;
  }
  const button=document.createElement('button');
  button.type='button';button.className='opt';button.id='open-accumulation';
  button.textContent='Go to accumulation point';
  button.onclick=()=>{
   close();
   const c=clone(cfg),dyn=c.fractal==='newton';
   c.polar=c.logPolar=c.bottcher=false;
   const p=c.fractal==='mandelbrot'?{re:FeigenbaumDirections.center,im:0}:{re:0,im:0};
   if(dyn)c.fk.newton.lambda={...NewtonReturns.preset};
   applyConfig(c,{cx:p.re,cy:p.im,w:dyn ? .36 : .12,a:0});
   setMandelbrotPin(p);
  };
  root.prepend(button);
 }
 return {linksPin,plane,setComputed,mount,draw,snap,isSaved,toggle,load,navigation,labelOf,cycle,juliaLandmarks,juliaEnabled:()=>juliaEnabled,supportsAxes,axesEnabled,overviewItems,snapAxes,snapWorld,revision:()=>revision};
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
