/* A simple fixed-center magnification experiment in the Mandelbrot parameter plane. */
(()=>{
'use strict';
const F=window.FractalLab,M=window.MandelbrotSpatialMath,ID='mandelbrot-spatial';
const dock=document.createElement('section');dock.id=ID+'-dock';dock.hidden=true;dock.setAttribute('aria-label','Mandelbrot spatial scaling');
dock.innerHTML=`
 <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>Mandelbrot · Spatial Scaling</strong><button data-act="stop" aria-label="Exit expedition" style="min-height:28px;padding:3px 10px">Exit</button></div>
 <output data-read aria-live="polite" style="display:block;font:12px monospace;overflow-wrap:anywhere;margin:4px 0 6px"></output>
 <div class="tutorial-actions"><select data-act="point" aria-label="Dictionary point" style="flex:1;min-width:0;max-width:100%;padding:8px;background:#202630;color:inherit;border:1px solid #46505e;border-radius:8px"></select><button data-act="pick">Pick point</button></div>
 <div class="tutorial-actions" style="margin-top:5px"><button data-act="back">− Wider</button><button data-act="next">Magnify</button></div>`;
document.body.append(dock);
const q=s=>dock.querySelector(s),btn=k=>q('[data-act='+k+']');
let active=false,picking=false,updating=false,center={...M.accumulation},baseWidth=4.2,level=0;
const fallback={id:'doubling',name:'Period doubling',center:M.accumulation,action:{kind:'similarity',re:M.delta,im:0},centerUncertainty:2e-16,status:'Reference'};
let entries=[fallback],entry=fallback,custom=false,session=0;
const select=btn('point');
function options(){
 select.replaceChildren(...entries.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.name;return o;}));
 if(custom){const o=document.createElement('option');o.value='custom';o.textContent='Custom point · '+entry.name;select.append(o);}
 select.value=custom?'custom':entry.id;
}
options();
const valid=()=>F.cfg.fractal==='mandelbrot'&&!F.cfg.polar&&!F.cfg.bottcher&&F.cfg.mode!=='compare';
const camera=(n=level)=>M.frame(center,baseWidth,entry.action,n);
const locked=()=>active&&!picking;
// Start wide enough to see the whole familiar Mandelbrot silhouette even
// with its Feigenbaum parameter at the center, not a cropped Julia-like view.
const overviewWidth=()=>Math.max(4.2,2.6*F.canvas.clientWidth/Math.max(1,F.canvas.clientHeight));
function limit(c){return Math.max(cameraLimit(c).width,custom?0:100*entry.centerUncertainty);}
function next(){return M.nextFrame(center,baseWidth,entry.action,level);}
function sync(){
 if(!active)return;
 const upcoming=next(),atLimit=!upcoming||upcoming.w<limit(upcoming),current=camera(),factor=upcoming?current.w/upcoming.w:0;
 btn('back').disabled=picking||level===0;btn('next').disabled=picking||atLimit;
 btn('pick').textContent=picking?'Cancel pick':'Pick point';
 const rotation=entry.action.kind==='similarity'?Math.atan2(entry.action.im,entry.action.re)*180/Math.PI:0,cardioid=entry.action.basis==='cardioid-convergents';
 btn('next').textContent=entry.action.kind==='measured'&&level===0?'Focus · '+(cardioid?'q':'period ')+entry.action.periods[0]:'Magnify'+(upcoming?' ×'+factor.toPrecision(4):'')+(rotation?' ↻':'');
 const detail=entry.action.kind==='measured'?(level?' · '+(cardioid?'q':'P')+entry.action.periods[level-1]:'')+' · '+(cardioid?'rotation root zoom / experimental':'measured / experimental'):rotation?' · '+rotation.toFixed(2)+'° per step':'';
 q('[data-read]').textContent=picking?'Tap a point on the Mandelbrot map.':('c = '+center.re.toPrecision(15)+(center.im===0?'':(center.im<0?' − ':' + ')+Math.abs(center.im).toPrecision(13)+'i')+' · Step '+level+detail+(custom?' · comparison only':'')+(atLimit?(upcoming?' · Precision limit':' · End of measured sequence'):''));
}
function applyCamera(c,configure=false){
 updating=true;
 try{
  cancelSpatialCameraMotion();
  F.apply(configure?{...F.clone(F.cfg),fractal:'mandelbrot',mode:'escape',palette:'classic',polar:false,logPolar:false,bottcher:false,stopMode:'outward',radius:2,iter:0,depth:0,clean:false}:F.clone(F.cfg),c);
  if(configure){ // Never let an in-flight Julia render reappear during the switch.
   cur=null;base=null;under=null;hasFallback=false;vectorOverlay.enabled=false;F.draw();
  }
 }finally{updating=false;}
}
function show(){applyCamera(camera());sync();}
function fix(point,width=overviewWidth()){
 if(!Number.isFinite(point.re)||!Number.isFinite(point.im)||point.re<eng.cxm-eng.bx||point.re>eng.cxm+eng.bx||Math.abs(point.im-eng.hy)>eng.by){F.toast('Tap a point within the Mandelbrot map');return false;}
 center={re:point.re,im:point.im};baseWidth=Math.max(width,cameraLimit({cx:center.re,cy:center.im,w:width}).width);level=0;picking=false;show();return true;
}
function advance(n){
 if(!active||picking||!valid()||n<0)return false;
 if(n>level&&(!next()||next().w<limit(next()))){sync();return false;}
 level=n;show();return true;
}
function start(requestedId){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return false;}
 TutorialShell.activate(ID);window.birthClearInitialCheckpoint?.();
 active=true;picking=false;level=0;entry=entries[0];custom=false;center={...entry.center};options();
 const ticket=++session;
 window.Universality.getMandelbrotPoints().then(points=>{
  if(ticket!==session||!active)return;
  entries=points;
  const requested=typeof requestedId==='string'&&points.find(p=>p.id===requestedId);
  if(requested&&!custom&&!picking&&level===0){entry=requested;options();fix(entry.center);}
  else {entry=points.find(p=>p.id===entry.id)||entry;options();sync();}
 }).catch(()=>{if(ticket===session&&active)F.toast('Dictionary unavailable; using the period-doubling reference');});
 document.getElementById('cfg').classList.remove('on');dock.hidden=false;
 baseWidth=overviewWidth();applyCamera(camera(),true);sync();TutorialShell.sync();return true;
}
function stop(){if(!active)return;active=false;session++;picking=false;dock.hidden=true;TutorialShell.deactivate(ID);F.redraw();}
function placeTap(x,y){
 if(!active||!picking||!valid())return false;
 const [real,imag]=F.toWorld(x,y);if(fix({re:real,im:imag},F.view.w)){custom=true;options();sync();}return true;
}
function browse(){
 picking=true;applyCamera({cx:-.75,cy:0,w:overviewWidth(),a:0});sync();F.redraw();
}
btn('next').onclick=()=>advance(level+1);
btn('back').onclick=()=>advance(level-1);
btn('stop').onclick=stop;
select.onchange=()=>{const chosen=entries.find(p=>p.id===select.value);if(!chosen)return;entry=chosen;custom=false;options();fix(entry.center);};
btn('pick').onclick=()=>{if(picking){picking=false;show();}else browse();};
function draw(ctx){
 if(!active||!valid()||picking)return;
 const [x,y]=F.toScreen(center.re,center.im),r=7*DPR;
 ctx.save();ctx.strokeStyle='#ffb84c';ctx.lineWidth=2*DPR;ctx.beginPath();ctx.moveTo(x-r*2,y);ctx.lineTo(x-r,y);ctx.moveTo(x+r,y);ctx.lineTo(x+r*2,y);ctx.moveTo(x,y-r*2);ctx.lineTo(x,y-r);ctx.moveTo(x,y+r);ctx.lineTo(x,y+r*2);ctx.stroke();ctx.restore();
}
F.onConfig.push(()=>{if(active&&!updating&&(!valid()||F.cfg.clean||locked()&&Object.keys(camera()).some(k=>k==='a'?Math.abs(F.view.a-camera().a)>1e-12:F.view[k]!==camera()[k])))stop();});
function fitViewport(){
 if(!active||picking)return;
 while(level>0&&camera().w<limit(camera()))level--;
 if(level===0)baseWidth=overviewWidth();
 if(camera().w!==F.view.w)show();else sync();
}
window.addEventListener('resize',fitViewport);
new ResizeObserver(fitViewport).observe(F.canvas);
window.MandelbrotSpatial={start,stop,locked,placeTap,draw,status:()=>({active,picking,center:{...center},baseWidth,factor:entry.action.kind==='similarity'?Math.hypot(entry.action.re,entry.action.im):next()?camera().w/next().w:null,level,entryId:entry.id,custom,action:entry.action,camera:camera()})};
TutorialShell.register(ID,dock,stop);
document.getElementById('mandelbrot-spatial-entry').onclick=()=>start();
const target=new URLSearchParams(location.search).get('mandelbrotPoint');
if(target)requestAnimationFrame(()=>start(target));
})();
