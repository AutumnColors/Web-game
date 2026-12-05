/* A simple fixed-center magnification experiment in the Mandelbrot parameter plane. */
(()=>{
'use strict';
const F=window.FractalLab,M=window.MandelbrotSpatialMath,ID='mandelbrot-spatial';
const dock=document.createElement('section');dock.id=ID+'-dock';dock.hidden=true;dock.setAttribute('aria-label','Mandelbrot spatial scaling');
dock.innerHTML=`
 <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><strong>Mandelbrot · Spatial Scaling</strong><button data-act="stop" aria-label="Exit expedition" style="min-height:28px;padding:3px 10px">Exit</button></div>
 <output data-read aria-live="polite" style="display:block;font:12px monospace;overflow-wrap:anywhere;margin:4px 0 6px"></output>
 <div class="tutorial-actions"><button data-act="accumulation">Accumulation point</button><button data-act="pick">Pick point</button></div>
 <div class="tutorial-actions" style="margin-top:5px"><button data-act="back">− Wider</button><button data-act="next">Magnify ×δ</button></div>`;
document.body.append(dock);
const q=s=>dock.querySelector(s),btn=k=>q('[data-act='+k+']');
let active=false,picking=false,updating=false,center={...M.accumulation},baseWidth=4.2,level=0;
const factor=M.delta;
const valid=()=>F.cfg.fractal==='mandelbrot'&&!F.cfg.polar&&!F.cfg.bottcher&&F.cfg.mode!=='compare';
const camera=(n=level)=>M.frame(center,baseWidth,factor,n);
const locked=()=>active&&!picking;
// Start wide enough to see the whole familiar Mandelbrot silhouette even
// with its Feigenbaum parameter at the center, not a cropped Julia-like view.
const overviewWidth=()=>Math.max(4.2,2.6*F.canvas.clientWidth/Math.max(1,F.canvas.clientHeight));
function sync(){
 if(!active)return;
 const atLimit=camera(level+1).w<cameraLimit(camera()).width;
 btn('back').disabled=picking||level===0;btn('next').disabled=picking||atLimit;
 btn('pick').textContent=picking?'Cancel pick':'Pick point';
 btn('accumulation').setAttribute('aria-pressed',String(!picking&&center.re===M.accumulation.re&&center.im===M.accumulation.im));
 q('[data-read]').textContent=picking?'Tap a point on the Mandelbrot map.':('c = '+center.re.toPrecision(15)+(center.im===0?'':(center.im<0?' − ':' + ')+Math.abs(center.im).toPrecision(8)+'i')+' · Step '+level+' · ×'+(factor**level).toPrecision(5)+(atLimit?' · Precision limit':''));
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
 if(camera(n).w<cameraLimit(camera(n)).width){sync();return false;}
 level=n;show();return true;
}
function start(){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return false;}
 TutorialShell.activate(ID);window.birthClearInitialCheckpoint?.();
 active=true;picking=false;level=0;center={...M.accumulation};
 document.getElementById('cfg').classList.remove('on');dock.hidden=false;
 baseWidth=overviewWidth();applyCamera(camera(),true);sync();TutorialShell.sync();return true;
}
function stop(){if(!active)return;active=false;picking=false;dock.hidden=true;TutorialShell.deactivate(ID);F.redraw();}
function placeTap(x,y){
 if(!active||!picking||!valid())return false;
 const [real,imag]=F.toWorld(x,y);fix({re:real,im:imag},F.view.w);return true;
}
function browse(){
 picking=true;applyCamera({cx:-.75,cy:0,w:overviewWidth(),a:0});sync();F.redraw();
}
btn('next').onclick=()=>advance(level+1);
btn('back').onclick=()=>advance(level-1);
btn('stop').onclick=stop;
btn('accumulation').onclick=()=>fix(M.accumulation);
btn('pick').onclick=()=>{if(picking){picking=false;show();}else browse();};
function draw(ctx){
 if(!active||!valid()||picking)return;
 const [x,y]=F.toScreen(center.re,center.im),r=7*DPR;
 ctx.save();ctx.strokeStyle='#ffb84c';ctx.lineWidth=2*DPR;ctx.beginPath();ctx.moveTo(x-r*2,y);ctx.lineTo(x-r,y);ctx.moveTo(x+r,y);ctx.lineTo(x+r*2,y);ctx.moveTo(x,y-r*2);ctx.lineTo(x,y-r);ctx.moveTo(x,y+r);ctx.lineTo(x,y+r*2);ctx.stroke();ctx.restore();
}
F.onConfig.push(()=>{if(active&&!updating&&(!valid()||F.cfg.clean||locked()&&Object.keys(camera()).some(k=>F.view[k]!==camera()[k])))stop();});
function fitViewport(){
 if(!active||picking)return;
 while(level>0&&camera().w<cameraLimit(camera()).width)level--;
 if(level===0)baseWidth=overviewWidth();
 if(camera().w!==F.view.w)show();else sync();
}
window.addEventListener('resize',fitViewport);
new ResizeObserver(fitViewport).observe(F.canvas);
window.MandelbrotSpatial={start,stop,locked,placeTap,draw,status:()=>({active,picking,center:{...center},baseWidth,factor,level,camera:camera()})};
TutorialShell.register(ID,dock,stop);
document.getElementById('mandelbrot-spatial-entry').onclick=start;
})();
