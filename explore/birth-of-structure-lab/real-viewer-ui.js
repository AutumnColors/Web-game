/* First native viewer adapter; deliberately leaves the legacy complex renderer and config untouched. */
(()=>{
'use strict';
const V=window.UniversalViewer,open=document.getElementById('openRealViewer');
if(!V||!open)return;
const dialog=document.createElement('dialog');
dialog.id='realViewer';
dialog.style.cssText='position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#101624;color:#eef2fb;box-sizing:border-box';
dialog.innerHTML='<div style="height:100%;display:flex;flex-direction:column;gap:8px;padding:12px;box-sizing:border-box"><header style="display:flex;align-items:center;gap:10px"><button type="button" data-action="close">Back</button><strong style="flex:1">Logistic map · native viewer</strong><button type="button" data-action="clean">Clean</button></header><label>Viewing engine <select id="realViewMode"><option value="bifurcation">Bifurcation diagram</option><option value="return-map">Normalized return map</option></select></label><div id="realNavigation" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><label>Zoom <select id="realAxis"><option value="both">Both axes</option><option value="r">Horizontal r</option><option value="x">Vertical x</option></select></label><label>Anchor <select id="realAnchor"><option value="critical">Critical (r∞, ½)</option><option value="center">View center</option><option value="picked">Tapped point</option></select></label><button type="button" data-action="zoom-in" aria-label="Zoom in">+</button><button type="button" data-action="zoom-out" aria-label="Zoom out">−</button></div><div style="flex:1;min-height:0;position:relative"><canvas id="realCanvas" aria-label="Native real dynamics plot" style="width:100%;height:100%;display:block;touch-action:none"></canvas></div><div id="realReadout" role="status" style="font:12px monospace;white-space:pre-wrap"></div><div id="realControls" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding-bottom:env(safe-area-inset-bottom,0px)"><button type="button" data-action="back" aria-label="Previous step">←</button><button type="button" data-action="alpha">α</button><button type="button" data-action="delta">δ</button><button type="button" data-action="both">α + δ</button><button type="button" data-action="play">Play</button><button type="button" data-action="reset">Reset</button></div></div>';
const style=document.createElement('style');
style.textContent=`
#realViewer { color-scheme:dark; }
#realViewer button, #realViewer select {
 appearance:none; -webkit-appearance:none; box-sizing:border-box; min-height:44px;
 border:1px solid #52617a; border-radius:9px; background:#253149; color:#f1f5ff;
 font:600 15px/1.2 system-ui,sans-serif; padding:9px 12px; opacity:1;
 text-shadow:none; cursor:pointer; -webkit-text-fill-color:#f1f5ff;
}
#realViewer button:disabled { background:#182235; color:#a5b2c7; -webkit-text-fill-color:#a5b2c7; opacity:1; cursor:default; }
#realViewer button:not(:disabled):active { background:#364964; }
#realViewer button:focus-visible, #realViewer select:focus-visible { outline:2px solid #35d0bd; outline-offset:2px; }
#realViewer select { appearance:auto; -webkit-appearance:auto; max-width:100%; }
#realViewer select option { background:#253149; color:#f1f5ff; }
#realViewer header strong { font-size:15px; line-height:1.2; }
#realViewer header button { flex-shrink:0; }
#realControls button { flex:1 1 auto; min-width:44px; }
#realNavigation label { font-size:12px; }
#realNavigation select { font-size:13px; padding:5px; }
#realNavigation button { min-width:44px; }
#realCanvas { cursor:grab; touch-action:none; }
#realCanvas:active { cursor:grabbing; }
`;
document.head.append(style);
document.body.append(dialog);
const get=id=>dialog.querySelector('#'+id),canvas=get('realCanvas'),mode=get('realViewMode'),read=get('realReadout'),controls=get('realControls'),ctx=canvas.getContext('2d');
const button=a=>dialog.querySelector('[data-action="'+a+'"]');
let ref=null,h=null,timer=null,clean=false,raf=0,opening=false,level=0,levels=[0];
const axis=get("realAxis"),anchorMode=get("realAnchor"),nav=get("realNavigation");
let picked=null,live=null,gesture=null;
const pointers=new Map();
const returnHome={r:1.2,x:0,rSpan:2.4,xSpan:1.5,orientation:1,deltaSteps:0,alphaSteps:0};
let returnCamera={...returnHome},returnUndo=[];
const current=()=>live||(mode.value==="return-map"?returnCamera:h.current());
function commitCamera(s){if(mode.value==="return-map"){if(Object.keys(s).some(k=>s[k]!==returnCamera[k])){returnUndo.push(returnCamera);returnCamera={...s};}}else h.commit(s);}
function anchor(s){return anchorMode.value==="center"?V.worldAt(s,.5,.5):anchorMode.value==="picked"&&picked?picked:{r:ref.r,x:ref.x};}
const canStep=(s,a)=>{try{V.freeTransform(s,a,ref,anchor(s));return true;}catch(e){return false;}};
function plotRect(){const b=canvas.getBoundingClientRect();return {left:b.left+64,top:b.top+14,w:b.width-76,h:b.height-44};}
function unit(p){const b=plotRect();return {u:(p.x-b.left)/b.w,v:(p.y-b.top)/b.h};}
function zoomAt(s,k,u=.5,v=.5){return V.zoom(s,axis.value==="x"?1:k,axis.value==="r"?1:k,u,v);}
function updateGesture(){if(!gesture||!pointers.size)return;const ps=[...pointers.values()];const a=ps[0],b=ps[1],mid=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a,uv=unit(mid);let next=gesture.camera;try{if(b&&gesture.distance>0){const distance=Math.hypot(a.x-b.x,a.y-b.y);next=zoomAt(next,distance/gesture.distance,gesture.uv.u,gesture.uv.v);}live=V.pan(next,uv.u-gesture.uv.u,uv.v-gesture.uv.v);schedule();}catch(e){read.textContent=e.message;}}
function startGesture(){const ps=[...pointers.values()],a=ps[0],b=ps[1];if(!a)return;const mid=b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a;gesture={camera:current(),uv:unit(mid),distance:b?Math.hypot(a.x-b.x,a.y-b.y):0};}
canvas.addEventListener("pointerdown",e=>{if(!h||e.button>0)return;stop();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});startGesture();});
canvas.addEventListener("pointermove",e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});updateGesture();});
function endPointer(e){if(!pointers.has(e.pointerId))return;const wasTap=pointers.size===1&&gesture&&!live&&e.type==="pointerup";pointers.delete(e.pointerId);if(pointers.size){startGesture();return;}if(live){commitCamera(live);live=null;}else if(wasTap&&mode.value==="bifurcation"){const uv=unit({x:e.clientX,y:e.clientY});if(uv.u>=0&&uv.u<=1&&uv.v>=0&&uv.v<=1){picked=V.worldAt(current(),uv.u,uv.v);anchorMode.value="picked";}}gesture=null;schedule();}
canvas.addEventListener("pointerup",endPointer);canvas.addEventListener("pointercancel",endPointer);canvas.addEventListener("lostpointercapture",endPointer);
canvas.addEventListener("wheel",e=>{if(!h)return;e.preventDefault();stop();const uv=unit({x:e.clientX,y:e.clientY});try{commitCamera(zoomAt(current(),Math.exp(-Math.max(-400,Math.min(400,e.deltaY))*.002),uv.u,uv.v));schedule();}catch(err){read.textContent=err.message;}},{passive:false});
anchorMode.addEventListener("change",schedule);
function stop(){if(timer!==null){clearInterval(timer);timer=null;}button('play').textContent='Play';}
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(dialog.open&&h)try{draw();}catch(e){stop();read.textContent=e.message;}});}
function draw(){
 const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(b.width<80||b.height<80)return;
 canvas.width=Math.round(b.width*d);canvas.height=Math.round(b.height*d);ctx.setTransform(d,0,0,d,0,0);
 const w=b.width,ht=b.height,L=64,R=12,T=14,B=30,W=w-L-R,H=ht-T-B,s=current();
 const isReturn=mode.value==='return-map';
 ctx.fillStyle='#101624';ctx.fillRect(0,0,w,ht);ctx.strokeStyle='#65718a';ctx.strokeRect(L,T,W,H);
 ctx.font='11px monospace';ctx.fillStyle='#b9c5db';
 if(isReturn){
  const k=level,lo=s.r-s.rSpan,hi=s.r,yl=s.x-s.xSpan,yh=s.x+s.xSpan;
  const X=u=>L+(u-lo)/(hi-lo)*W,Y=v=>T+(yh-v)/(yh-yl)*H;
  ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();
  ctx.strokeStyle='#65718a';ctx.beginPath();ctx.moveTo(X(lo),Y(0));ctx.lineTo(X(hi),Y(0));ctx.moveTo(X(0),Y(yl));ctx.lineTo(X(0),Y(yh));ctx.stroke();
  ctx.strokeStyle='#35d0bd';ctx.beginPath();let scale;
  for(let i=0;i<=360;i++){const u=lo+(hi-lo)*i/360,p=V.returnMap(ref.r,ref.x,k,u);scale=p.scale;const x=X(u),y=Y(p.value);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.restore();
  ctx.fillText('u',L+W/2,ht-8);ctx.fillText('g(u)',4,12);
  read.textContent='Return 2^'+k+' = '+2**k+' · signed scale '+scale.toExponential(6)+'\nNative normalized return at fixed r∞ (finite numerical estimate).';
 }else{
  const depth=Math.max(0,Math.log((ref.r-3)/s.rSpan)/Math.log(ref.delta)), requested=Math.ceil(1024*2**Math.max(0,depth));
  const burn=Math.min(live?2048:32768,requested),count=Math.min(live?128:4096,Math.max(128,Math.ceil(128*2**depth))),columns=Math.min(live?160:720,Math.max(80,Math.round(W)));
  const data=V.sample(s,ref,{columns,burn,count});ctx.fillStyle='#35d0bd';ctx.globalAlpha=.65;
  for(let i=0;i<data.points.length;i+=2)ctx.fillRect(L+data.points[i]*W,T+data.points[i+1]*H,1,1);
  ctx.globalAlpha=1;ctx.strokeStyle='#65718a';ctx.setLineDash([3,4]);ctx.beginPath();const cy=T+H*(.5-(ref.x-s.x)*s.orientation/(2*s.xSpan)),rx=L+W*(1+(ref.r-s.r)/s.rSpan);if(cy>=T&&cy<=T+H){ctx.moveTo(L,cy);ctx.lineTo(L+W,cy);}if(rx>=L&&rx<=L+W){ctx.moveTo(rx,T);ctx.lineTo(rx,T+H);}ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#b9c5db';const digits=Math.max(3,Math.min(13,Math.ceil(-Math.log10(s.xSpan))+2));ctx.fillText((s.x+s.orientation*s.xSpan).toFixed(digits),0,T+9);ctx.fillText(s.x.toFixed(digits),0,T+H/2);ctx.fillText((s.x-s.orientation*s.xSpan).toFixed(digits),0,T+H);
  const rd=Math.max(7,Math.min(15,Math.ceil(-Math.log10(s.rSpan))+3));ctx.fillText((s.r-s.rSpan).toPrecision(rd),L,ht-8);ctx.textAlign='right';ctx.fillText(s.r===ref.r?'r∞':s.r.toPrecision(rd),L+W,ht-8);ctx.textAlign='left';
  const ap=anchor(s),ax=L+W*(1+(ap.r-s.r)/s.rSpan),ay=T+H*(.5-(ap.x-s.x)*s.orientation/(2*s.xSpan));if(ax>=L&&ax<=L+W&&ay>=T&&ay<=T+H){ctx.strokeStyle='#f0a33c';ctx.beginPath();ctx.arc(ax,ay,5,0,2*Math.PI);ctx.stroke();}
  read.textContent='δ '+s.deltaSteps+' · α '+s.alphaSteps+' · orientation '+s.orientation+'\nΔr '+s.rSpan.toExponential(4)+' · Δx '+s.xSpan.toExponential(4)+'\nFinite orbit samples: '+columns+' columns; burn '+burn+'; '+count+' iterates/column.'+(requested>burn?' · transient budget capped; not converged.':' · approximate.')+'\nAnchor '+ap.r.toPrecision(10)+', '+ap.x.toPrecision(8);
 }
 button('alpha').disabled=isReturn||!canStep(s,'alpha');
 button('delta').disabled=isReturn||!canStep(s,'delta');
 button('both').textContent=isReturn?'Double return':'α + δ';
 button('both').disabled=isReturn?level>=12:!canStep(s,'both');
 button('back').disabled=isReturn?levels.length<=1&&!returnUndo.length:h.index()===0;
 anchorMode.disabled=isReturn;
}
function advance(action){
 if(!h)return false;
 try{
  const isReturn=mode.value==='return-map',s=h.current();
  if(action==='zoom-in'||action==='zoom-out'){commitCamera(zoomAt(current(),action==='zoom-in'?1.5:1/1.5));schedule();return true;}
  if(isReturn){if(action==='back'){if(returnUndo.length)returnCamera=returnUndo.pop();else if(levels.length>1)levels.pop();level=levels[levels.length-1];}else if(action==='reset'){levels=[0];level=0;returnCamera={...returnHome};returnUndo=[];}else if(action==='both'&&level<12){levels.push(++level);}else return false;}
  else if(action==='back')h.back();else if(action==='reset'){h.reset();picked=null;anchorMode.value='critical';}else h.step(action,anchor(s));
  schedule();return true;
 }catch(e){read.textContent=e.message;return false;}
}
open.addEventListener('click',async()=>{if(opening||dialog.open)return;opening=true;open.disabled=true;try{if(!ref)ref=V.logisticReference(await Universality.load());if(!h)h=V.freeHistory(V.initial(ref),ref);dialog.showModal();schedule();}catch(e){open.textContent='Native viewer unavailable: '+e.message;}finally{opening=false;open.disabled=false;}});
dialog.addEventListener('click',e=>{const a=e.target.closest('button')?.dataset.action;if(!a)return;
 if(a==='close'){dialog.close();return;}if(a==='clean'){clean=!clean;controls.hidden=clean;controls.style.display=clean?'none':'flex';read.hidden=clean;mode.parentElement.hidden=clean;nav.hidden=clean;nav.style.display=clean?'none':'flex';button('clean').textContent=clean?'Controls':'Clean';schedule();return;}
 if(a==='play'){if(timer!==null){stop();return;}if(!advance('both'))return;button('play').textContent='Pause';timer=setInterval(()=>{if(!advance('both'))stop();},1000);return;}
 stop();advance(a);
});
mode.addEventListener('change',()=>{stop();V.viewerFor('logistic',mode.value);schedule();});
dialog.addEventListener('close',()=>{stop();cancelAnimationFrame(raf);pointers.clear();gesture=null;live=null;});
window.RealDynamicsViewer={camera:()=>h?{...current()}:null};
new ResizeObserver(schedule).observe(canvas);
})();
