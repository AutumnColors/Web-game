'use strict';
/* Same world-coordinate overlay lifecycle as vector arrows. Worker never runs when off. */
(()=>{
const workerURL=new URL('return-contour-worker.js?v=2',document.currentScript.src);
const dictionaryURL=new URL('../../shared/universality/classes.json',document.currentScript.src);
let registry=null,loading=null,worker=null,timer=null,frame=null,requested='',scaleKey='',scales=[],status='Off',loadFailed=false;
const enabled=()=>!!(cfg.returnContourReal||cfg.returnContourImag);
function supported(){
 if(cfg.polar||cfg.bottcher||cfg.expCoord||cfg.relativeBranch||cmp()||['even','angle','split'].includes(cfg.degreeLens))return false;
 if(cfg.fractal==='julia')return Number.isInteger(cfg.juliaPower)&&cfg.juliaPower>=2&&cfg.juliaPower<=16;
 // These native complex maps have a Cartesian finite-iterate kernel. Do not
 // represent two-coordinate Hénon, chart lifts, or budgeted analytic models as polynomials.
 return ['sine','cubic','general','universality','anti','tangent','mcmullen','rational','composition','newton'].includes(cfg.fractal);
}
function stop(){clearTimeout(timer);timer=null;worker?.terminate();worker=null;requested='';frame=null;}
function load(){if(!loading)loading=fetch(dictionaryURL).then(r=>{if(!r.ok)throw Error('Dictionary unavailable');return r.json();}).then(raw=>registry={raw,classes:UniversalityReturnField.buildRegistry(raw).classes}).catch(()=>{loadFailed=true;status='Dictionary unavailable';});return loading;}
function match(){
 const c=cfg.seed,d=cfg.juliaPower,near=z=>Math.hypot(c.re-z.re,c.im-z.im)<1e-8;
 const ev=window.FractalCycle?.getAccumulation?.(cfg);
 if(ev?.period&&ev.stageCount>=4&&ev.complete)return {p:ev.period,m:2,label:'measured branch'};
 if(!registry)return null;
 for(const cls of registry.classes)if(cls.criticalDegree===d)for(const specimen of cls.specimens){
  const z=specimen.c.value;
  for(let k=0;k<d-1;k++){const a=2*Math.PI*k/(d-1),rot={re:z.re*Math.cos(a)-z.im*Math.sin(a),im:z.re*Math.sin(a)+z.im*Math.cos(a)};if(near(rot))return {p:cls.basePeriod,m:cls.repetition,label:cls.name};}
 }
 if(d===2){const point=registry.raw.mandelbrotPoints.find(x=>x.id==='doubling-3');if(point&&near(point.center))return {p:3,m:2,label:point.name};}
 return null;
}
function set(component,on){
 cfg[component==='real'?'returnContourReal':'returnContourImag']=!!on;
 if(!enabled())stop();
 report(enabled()?'Calculating contours…':'Off');needDraw=true;writeHash();
}
function toggle(on){
 // Compatibility with the former combined toggle.
 cfg.returnContourReal=cfg.returnContourImag=!!on;
 if(!on)stop();needDraw=true;writeHash();
}
function activeSpec(){
 const r=cfg.returnMap;
 if(cfg.fractal==='julia'){
  if(r)return {c:r.c,d:r.degree??2,N:r.period,s:[r.scale.re,r.scale.im],q:[0,0],normalized:true,label:'Active normalized return'};
  if(cfg.returnContourAuto){
   if(!registry){if(!loading)load().then(()=>{needDraw=true;});return null;}
   const branch=match();if(!branch)return null;
   const key=JSON.stringify([cfg.seed,cfg.juliaPower,branch.p,branch.m]);
   if(key!==scaleKey){stop();scaleKey=key;scales=ReturnContourMath.scales(cfg.seed,cfg.juliaPower,branch.p,branch.m);}
   const level=ReturnContourMath.select(scales,view.w);if(!level)return null;
   return {c:cfg.seed,d:cfg.juliaPower,N:level.N,s:level.s,normalized:false,label:'Physical return (zoom-selected)'};
  }
  return {c:cfg.seed,d:cfg.juliaPower,N:1,s:[1,0],q:[0,0],normalized:true,label:'Active map'};
 }
 const ret=FamilyKernels.returnOf(cfg),family=FamilyKernels.workerParams(cfg.fractal,cfg.fk,{});
 return {family,N:ret?.period??1,s:ret?[ret.scale.re,ret.scale.im]:[1,0],q:ret?[ret.q.re,ret.q.im]:[0,0],normalized:true,label:ret?'Active normalized return':'Active map'};
}
function report(message){status=message;const n=document.getElementById('returnContoursStatus');if(n&&n.textContent!==message)n.textContent=message;}
function draw(){
 if(!enabled()||cfg.clean||!supported()){if(worker||timer||frame)stop();return;}
 const spec=activeSpec();if(!spec){report(loadFailed?'Dictionary unavailable':registry?'No known automatic return at this parameter':'Loading cascade dictionary…');if(worker||timer||frame)stop();return;}
 const {label,...map}=spec, key=JSON.stringify(map), level={N:map.N}, v={cx:view.cx,cy:view.cy,w:view.w,a:view.a||0},aspect=Hd/Wd,renderKey=JSON.stringify([key,v,aspect]);
 report(label+' · N='+level.N);
 if(renderKey!==requested){
  requested=renderKey;clearTimeout(timer);worker?.terminate();worker=null;
  timer=setTimeout(()=>{
   timer=null;if(!enabled()||requested!==renderKey)return;
   const w=new Worker(workerURL);worker=w;
   w.onmessage=({data})=>{if(worker!==w||requested!==renderKey)return;frame={...data,key,N:level.N,renderKey};w.terminate();worker=null;needDraw=true;};
   w.onerror=()=>{if(worker===w){w.terminate();worker=null;report('Return contour calculation failed');}};
   const W=160,H=Math.max(64,Math.min(240,Math.round(W*aspect)));
   w.postMessage({...map,camera:v,W,H,aspect});
  },100);
 }
 if(frame?.renderKey===renderKey){
  ctx.save();ctx.lineWidth=1.5*DPR;ctx.lineCap='round';
  for(const [lines,color,on] of [[frame.real,'#50dfcc',cfg.returnContourReal],[frame.imag,'#f3aa57',cfg.returnContourImag]]){if(!on)continue;
   ctx.strokeStyle=color;ctx.beginPath();for(let j=0;j<lines.length;j+=4){const a=toScreen(lines[j],lines[j+1]),b=toScreen(lines[j+2],lines[j+3]);ctx.moveTo(...a);ctx.lineTo(...b);}ctx.stroke();
  }ctx.restore();
 }
 // Small legend is part of the overlay, never changes the base layer.
 ctx.save();ctx.scale(DPR,DPR);ctx.font='12px system-ui';ctx.fillStyle='#080e17cc';ctx.fillRect(8,Hd/DPR-34,Math.min(Wd/DPR-16,235),25);ctx.fillStyle='#50dfcc';if(cfg.returnContourReal)ctx.fillText('Re = 0',15,Hd/DPR-17);ctx.fillStyle='#f3aa57';if(cfg.returnContourImag)ctx.fillText('Im = 0',69,Hd/DPR-17);ctx.fillStyle='white';ctx.fillText('N = '+level.N+(frame?.renderKey===renderKey?'':' …'),126,Hd/DPR-17);ctx.restore();
}
function mount(parent){
 if(!supported()&&!enabled())return;
 const group=document.createElement('fieldset');group.style.cssText='display:grid;gap:8px;padding:8px;border:1px solid #536775;border-radius:8px';
 const legend=document.createElement('legend');legend.textContent='Zero contour overlays';group.append(legend);
 for(const [component,name,color] of [['real','Real zero contours','#50dfcc'],['imag','Imaginary zero contours','#f3aa57']]){
  const label=document.createElement('label'),box=document.createElement('input');label.style.color=color;box.type='checkbox';box.id=component==='real'?'returnContoursReal':'returnContoursImag';box.checked=!!cfg[component==='real'?'returnContourReal':'returnContourImag'];box.disabled=!supported()&&!box.checked;box.onchange=()=>set(component,box.checked);
  label.append(box,' '+name);group.append(label);
 }
 if(cfg.fractal==='julia'&&!cfg.returnMap){
  const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.id='returnContoursAuto';box.checked=!!cfg.returnContourAuto;box.onchange=()=>{cfg.returnContourAuto=box.checked;stop();needDraw=true;writeHash();};label.append(box,' Automatic physical return (zoom-selected; not the active map)');group.append(label);
 }
 const note=document.createElement('small');note.id='returnContoursStatus';note.textContent=enabled()?status:'Contours of the active map. Shared camera and return rule.';group.append(note);parent.append(group);
}
window.ReturnContourOverlay={draw,mount,toggle,set,status:()=>({enabled:enabled(),realEnabled:!!cfg.returnContourReal,imagEnabled:!!cfg.returnContourImag,status,ready:!!frame&&frame.renderKey===requested,N:frame?.N??null,real:frame?.real.length??0,imag:frame?.imag.length??0})};
})();
