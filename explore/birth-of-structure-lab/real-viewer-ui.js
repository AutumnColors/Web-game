/* First native viewer adapter; deliberately leaves the legacy complex renderer and config untouched. */
(()=>{
'use strict';
const V=window.UniversalViewer,open=document.getElementById('openRealViewer');
if(!V||!open)return;
const dialog=document.createElement('dialog');
dialog.id='realViewer';
dialog.style.cssText='position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#101624;color:#eef2fb;box-sizing:border-box';
dialog.innerHTML='<div style="height:100%;display:flex;flex-direction:column;gap:8px;padding:12px;box-sizing:border-box"><header style="display:flex;align-items:center;gap:10px"><button type="button" data-action="close">Back</button><strong style="flex:1">Logistic map · native viewer</strong><button type="button" data-action="clean">Clean</button></header><label>Viewing engine <select id="realViewMode"><option value="bifurcation">Bifurcation diagram</option><option value="return-map">Normalized return map</option></select></label><div style="flex:1;min-height:0;position:relative"><canvas id="realCanvas" aria-label="Native real dynamics plot" style="width:100%;height:100%;display:block"></canvas></div><div id="realReadout" role="status" style="font:12px monospace;white-space:pre-wrap"></div><div id="realControls" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding-bottom:env(safe-area-inset-bottom,0px)"><button type="button" data-action="back" aria-label="Previous step">←</button><button type="button" data-action="alpha">α</button><button type="button" data-action="delta">δ</button><button type="button" data-action="both">α + δ</button><button type="button" data-action="play">Play</button><button type="button" data-action="reset">Reset</button></div></div>';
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
`;
document.head.append(style);
document.body.append(dialog);
const get=id=>dialog.querySelector('#'+id),canvas=get('realCanvas'),mode=get('realViewMode'),read=get('realReadout'),controls=get('realControls'),ctx=canvas.getContext('2d');
const button=a=>dialog.querySelector('[data-action="'+a+'"]');
let ref=null,h=null,timer=null,clean=false,raf=0,opening=false,level=0,levels=[0];
const MAX_DEMO_DEPTH=8;
function stop(){if(timer!==null){clearInterval(timer);timer=null;}button('play').textContent='Play';}
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(dialog.open&&h)try{draw();}catch(e){stop();read.textContent=e.message;}});}
function draw(){
 const b=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(b.width<80||b.height<80)return;
 canvas.width=Math.round(b.width*d);canvas.height=Math.round(b.height*d);ctx.setTransform(d,0,0,d,0,0);
 const w=b.width,ht=b.height,L=44,R=12,T=14,B=30,W=w-L-R,H=ht-T-B,s=h.current();
 const isReturn=mode.value==='return-map';
 ctx.fillStyle='#101624';ctx.fillRect(0,0,w,ht);ctx.strokeStyle='#65718a';ctx.strokeRect(L,T,W,H);
 ctx.font='11px monospace';ctx.fillStyle='#b9c5db';
 if(isReturn){
  const k=level,lo=-1.2,hi=1.2,yl=-1.5,yh=1.5;
  const X=u=>L+(u-lo)/(hi-lo)*W,Y=v=>T+(yh-v)/(yh-yl)*H;
  ctx.save();ctx.beginPath();ctx.rect(L,T,W,H);ctx.clip();
  ctx.strokeStyle='#65718a';ctx.beginPath();ctx.moveTo(X(lo),Y(0));ctx.lineTo(X(hi),Y(0));ctx.moveTo(X(0),Y(yl));ctx.lineTo(X(0),Y(yh));ctx.stroke();
  ctx.strokeStyle='#35d0bd';ctx.beginPath();let scale;
  for(let i=0;i<=360;i++){const u=lo+(hi-lo)*i/360,p=V.returnMap(ref.r,ref.x,k,u);scale=p.scale;const x=X(u),y=Y(p.value);i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();ctx.restore();
  ctx.fillText('u',L+W/2,ht-8);ctx.fillText('g(u)',4,12);
  read.textContent='Return 2^'+k+' = '+2**k+' · signed scale '+scale.toExponential(6)+'\nNative normalized return at fixed r∞ (finite numerical estimate).';
 }else{
  const burn=Math.min(16384,1024*2**s.deltaSteps),count=Math.min(1024,128*2**s.deltaSteps),columns=Math.min(720,Math.max(100,Math.round(W)));
  const data=V.sample(s,ref,{columns,burn,count});ctx.fillStyle='#35d0bd';ctx.globalAlpha=.65;
  for(let i=0;i<data.points.length;i+=2)ctx.fillRect(L+data.points[i]*W,T+data.points[i+1]*H,1,1);
  ctx.globalAlpha=1;ctx.strokeStyle='#65718a';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(L,T+H/2);ctx.lineTo(L+W,T+H/2);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#b9c5db';ctx.fillText((s.x+s.orientation*s.xSpan).toFixed(4),0,T+9);ctx.fillText(s.x.toFixed(1),0,T+H/2);ctx.fillText((s.x-s.orientation*s.xSpan).toFixed(4),0,T+H);
  ctx.fillText((s.r-s.rSpan).toPrecision(9),L,ht-8);ctx.textAlign='right';ctx.fillText('r∞',L+W,ht-8);ctx.textAlign='left';
  read.textContent='δ '+s.deltaSteps+' · α '+s.alphaSteps+' · orientation '+s.orientation+'\nΔr '+s.rSpan.toExponential(4)+' · Δx '+s.xSpan.toExponential(4)+'\nFinite orbit samples: '+columns+' columns; burn '+burn+'; '+count+' iterates/column.';
 }
 button('alpha').disabled=isReturn||s.alphaSteps>=MAX_DEMO_DEPTH;
 button('delta').disabled=isReturn||s.deltaSteps>=MAX_DEMO_DEPTH;
 button('both').textContent=isReturn?'Double return':'α + δ';
 button('both').disabled=isReturn?level>=MAX_DEMO_DEPTH:button('alpha').disabled||button('delta').disabled;
 button('back').disabled=isReturn?levels.length<=1:h.index()===0;
}
function advance(action){
 if(!h)return false;
 try{
  const isReturn=mode.value==='return-map',s=h.current();
  if(isReturn){if(action==='back'){if(levels.length>1)levels.pop();level=levels[levels.length-1];}else if(action==='reset'){levels=[0];level=0;}else if(action==='both'&&level<MAX_DEMO_DEPTH){levels.push(++level);}else return false;}
  else if(action==='back')h.back();else if(action==='reset')h.reset();else{if((action!=='delta'&&s.alphaSteps>=MAX_DEMO_DEPTH)||(action!=='alpha'&&s.deltaSteps>=MAX_DEMO_DEPTH))return false;h.step(action);}
  schedule();return true;
 }catch(e){read.textContent=e.message;return false;}
}
open.addEventListener('click',async()=>{if(opening||dialog.open)return;opening=true;open.disabled=true;try{if(!ref)ref=V.logisticReference(await Universality.load());if(!h)h=V.history(V.initial(ref),ref);dialog.showModal();schedule();}catch(e){open.textContent='Native viewer unavailable: '+e.message;}finally{opening=false;open.disabled=false;}});
dialog.addEventListener('click',e=>{const a=e.target.closest('button')?.dataset.action;if(!a)return;
 if(a==='close'){dialog.close();return;}if(a==='clean'){clean=!clean;controls.hidden=clean;controls.style.display=clean?'none':'flex';read.hidden=clean;mode.parentElement.hidden=clean;button('clean').textContent=clean?'Controls':'Clean';schedule();return;}
 if(a==='play'){if(timer!==null){stop();return;}if(!advance('both'))return;button('play').textContent='Pause';timer=setInterval(()=>{if(!advance('both'))stop();},1000);return;}
 stop();advance(a);
});
mode.addEventListener('change',()=>{stop();V.viewerFor('logistic',mode.value);schedule();});
dialog.addEventListener('close',()=>{stop();cancelAnimationFrame(raf);});
new ResizeObserver(schedule).observe(canvas);
})();
