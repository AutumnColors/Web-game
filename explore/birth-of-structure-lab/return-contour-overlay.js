'use strict';
/* Same world-coordinate overlay lifecycle as vector arrows. Worker never runs when off. */
(()=>{
const workerURL=new URL('return-contour-worker.js?v=1',document.currentScript.src);
const dictionaryURL=new URL('../../shared/universality/classes.json',document.currentScript.src);
let enabled=false,registry=null,loading=null,worker=null,timer=null,frame=null,requested='',scaleKey='',scales=[],status='Off';
function supported(){return cfg.fractal==='julia'&&Number.isInteger(cfg.juliaPower)&&cfg.juliaPower>=2&&cfg.juliaPower<=8&&!cfg.returnMap&&!cfg.polar&&!cfg.bottcher&&!cmp();}
function stop(){clearTimeout(timer);timer=null;worker?.terminate();worker=null;requested='';frame=null;}
function load(){if(!loading)loading=fetch(dictionaryURL).then(r=>{if(!r.ok)throw Error('Dictionary unavailable');return r.json();}).then(raw=>registry={raw,classes:UniversalityReturnField.buildRegistry(raw).classes}).catch(()=>{status='Dictionary unavailable';loading=null;});return loading;}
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
function toggle(on){
 enabled=on;stop();scaleKey='';report(on?'Finding return scale…':'Off');if(on)load().then(()=>{needDraw=true;});needDraw=true;
}
function report(message){status=message;const n=document.getElementById('returnContoursStatus');if(n&&n.textContent!==message)n.textContent=message;}
function draw(){
 if(!enabled||cfg.clean||!supported()){if(worker||timer||frame)stop();return;}
 const branch=match();if(!branch){report(registry?'No known cascade at this parameter':'Loading cascade dictionary…');if(worker||timer||frame)stop();return;}
 const key=JSON.stringify([cfg.seed,cfg.juliaPower,branch.p,branch.m]);
 if(key!==scaleKey){stop();scaleKey=key;scales=ReturnContourMath.scales(cfg.seed,cfg.juliaPower,branch.p,branch.m);}
 const level=ReturnContourMath.select(scales,view.w);if(!level){report('Return scale unavailable');return;}
 const c={...cfg.seed},d=cfg.juliaPower,v={cx:view.cx,cy:view.cy,w:view.w,a:view.a||0},aspect=Hd/Wd,renderKey=JSON.stringify([key,level.N,v,aspect]);
 report('Return contours · N='+level.N+' · n='+level.n+' · p='+branch.p+' · m='+branch.m+(level===scales[scales.length-1]&&view.w<level.r?' · scale limit':''));
 if(renderKey!==requested){
  requested=renderKey;clearTimeout(timer);worker?.terminate();worker=null;
  timer=setTimeout(()=>{
   timer=null;if(!enabled||requested!==renderKey)return;
   const w=new Worker(workerURL);worker=w;
   w.onmessage=({data})=>{if(worker!==w||requested!==renderKey)return;frame={...data,key,N:level.N,renderKey};w.terminate();worker=null;needDraw=true;};
   w.onerror=()=>{if(worker===w){w.terminate();worker=null;report('Return contour calculation failed');}};
   const W=160,H=Math.max(64,Math.min(240,Math.round(W*aspect)));
   w.postMessage({c,d,N:level.N,s:level.s,camera:v,W,H,aspect});
  },100);
 }
 if(frame?.key===key&&frame.N===level.N){
  ctx.save();ctx.lineWidth=1.5*DPR;ctx.lineCap='round';
  for(const [lines,color] of [[frame.real,'#50dfcc'],[frame.imag,'#f3aa57']]){
   ctx.strokeStyle=color;ctx.beginPath();for(let j=0;j<lines.length;j+=4){const a=toScreen(lines[j],lines[j+1]),b=toScreen(lines[j+2],lines[j+3]);ctx.moveTo(...a);ctx.lineTo(...b);}ctx.stroke();
  }ctx.restore();
 }
 // Small legend is part of the overlay, never changes the base layer.
 ctx.save();ctx.scale(DPR,DPR);ctx.font='12px system-ui';ctx.fillStyle='#080e17cc';ctx.fillRect(8,Hd/DPR-34,Math.min(Wd/DPR-16,235),25);ctx.fillStyle='#50dfcc';ctx.fillText('Re = 0',15,Hd/DPR-17);ctx.fillStyle='#f3aa57';ctx.fillText('Im = 0',69,Hd/DPR-17);ctx.fillStyle='white';ctx.fillText('N = '+level.N+(frame?.renderKey===renderKey?'':' …'),126,Hd/DPR-17);ctx.restore();
}
function mount(parent){
 if(cfg.fractal!=='julia')return;
 const label=document.createElement('label');label.style.cssText='display:block;padding:9px';
 const box=document.createElement('input');box.type='checkbox';box.id='returnContours';box.checked=enabled;box.disabled=!supported();box.onchange=()=>toggle(box.checked);
 label.append(box,' Return contours (automatic scale)');parent.append(label);
 const note=document.createElement('small');note.id='returnContoursStatus';note.textContent=enabled?status:'Blue-green: real zero · orange: imaginary zero';parent.append(note);
}
window.ReturnContourOverlay={draw,mount,toggle,status:()=>({enabled,status,ready:!!frame&&frame.renderKey===requested,N:frame?.N??null,real:frame?.real.length??0,imag:frame?.imag.length??0})};
})();
