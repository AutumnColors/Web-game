/* Corn Valley is a standard expedition. This add-on only prepares its base camp
 * and provides optional, non-modal observations. The live renderer is the view. */
(()=>{
'use strict';
const F=window.FractalLab;
let preparing=false;
window.birthCornPrepare=async(mode='corn-valley')=>{
 if(preparing||window.birthExpeditionActive?.()||window.birthRecordingActive?.())return false;
 preparing=true;
 try{
  const dictionary=await window.birthLoadUniversality(),cls=dictionary.classes.find(q=>q.criticalOrder===2&&q.returnMultiplier===2),m=cls?.members?.find(q=>q.name==='Quadratic');
  if(!m||!Number.isFinite(m.superstableParameters?.[1]))throw Error('Basilica reference unavailable');
  const source=F.draft||F.cfg,seed={re:m.superstableParameters[1],im:0},camera={cx:0,cy:0,w:2.26,a:Math.PI/4};
  const config={...F.clone(source),fractal:'julia',juliaPower:2,seed,mode:'sens',polar:true,logPolar:true,bottcher:false,logDomain:'fundamental',logAngleSpan:Math.PI/2,logOuter:Math.log(camera.w/2),logSpan:Math.log(1000),depth:0,clean:false,contours:false};
  if(!window.birthSelectExpedition(mode))throw Error('Stop the current expedition first');
  F.apply(config,camera);
  if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('Corn Valley preparation failed');
  document.getElementById('cfg').classList.remove('on');
  if(mode==='corn-valley-perturbation'){const ref=window.birthValidateExpedition(mode,config,null).reference,f=CornValley.perturbationStart(ExpeditionActions,seed,ref,camera),cam={...f.camera,a:camera.a};F.apply(CornValley.radialFit(ExpeditionActions.observerConfig({...config,seed:f.parameter},cam),ref),cam);}
 F.toast(mode==='corn-valley-perturbation'?'Corn Valley ready · open Preview for manual α and δ':'Corn Valley prepared · use the standard Preview or Step-by-step preview');
  return true;
 }catch(e){F.toast(e.message,5000);return false;}finally{preparing=false;}
};
const info=document.createElement('details');
info.id='corn-valley-info';info.hidden=true;
info.style.cssText='position:fixed;z-index:15;right:12px;top:calc(var(--viewer-top,0px) + 66px);width:max-content;max-width:min(220px,70vw);padding:5px 9px;border:1px solid #ffffff35;border-radius:9px;background:#101624e8;color:white;font:12px system-ui';
info.innerHTML='<summary style="cursor:pointer">Valley info</summary><output style="display:block;white-space:pre-wrap;font:11px monospace;margin:6px 0"></output><small>Predicted δ contractions, not exact cycle centers. α scales space at the last δ parameter. Radial fit changes only the log-radius span.</small>';
document.body.append(info);const out=info.querySelector('output');
// Manual trace measures selected complex coordinates, never a fitted or warped picture.
const stem=document.createElement('details');
stem.innerHTML='<summary>Stem geometry</summary><small>Trace the same stem from root to tip. Tap at least 3 points (6–12 recommended). Points are cleared when c or the camera changes. Measurements are manual, not proof.</small><div style="display:flex;gap:4px;flex-wrap:wrap;margin:6px 0"><button class="pill small" type="button">Trace stem</button><button class="pill small" type="button">Clear</button><button class="pill small" type="button">Copy</button></div><output style="display:block;white-space:pre-wrap;font:11px monospace"></output>';
info.append(stem);
const [trace,clear,copy]=stem.querySelectorAll('button'),result=stem.querySelector('output');
let tracing=false,points=[],traceKey='';
const overlay=document.createElement('canvas');
overlay.style.cssText='position:fixed;pointer-events:none;z-index:4;display:none';document.body.append(overlay);
function stateKey(){const c=F.cfg,v=F.view;return JSON.stringify([c.seed.re,c.seed.im,c.polar,c.logPolar,c.bottcher,c.logDomain,c.logOuter,c.logSpan,c.logAngleSpan,v.cx,v.cy,v.w,v.a]);}
function setTrace(on){tracing=on;trace.textContent=on?'Finish trace':'Trace stem';overlay.style.pointerEvents=on?'auto':'none';overlay.style.touchAction=on?'none':'auto';}
function resetTrace(){points=[];traceKey=stateKey();setTrace(false);result.textContent='No stem selected.';overlay.style.display='none';}
function report(){const m=CornValley.stemMetrics(points);const deg=v=>(v*180/Math.PI).toFixed(5)+'°';result.textContent=m?'Points: '+m.count+'\nCartesian RMS / length: '+m.cartesian.rms.toExponential(3)+'\nLog-polar RMS / length: '+m.logPolar.rms.toExponential(3)+'\nRay angle: '+deg(m.rayAngle)+'\nAngular RMS: '+deg(m.angularRms)+'\nAngular max: '+deg(m.angularMax):points.length+' points · need at least 3';}
function drawTrace(visible){if(!visible||(!tracing&&!points.length)){overlay.style.display='none';return;}const rect=F.canvas.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));Object.assign(overlay.style,{display:'block',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});if(overlay.width!==w)overlay.width=w;if(overlay.height!==h)overlay.height=h;const ctx=overlay.getContext('2d'),[W,H]=F.size();ctx.clearRect(0,0,w,h);const xy=points.map(p=>{const q=F.toScreen(...p);return [q[0]*w/W,q[1]*h/H];});ctx.strokeStyle='#50e4e9';ctx.lineWidth=1.5;ctx.setLineDash([4,3]);ctx.beginPath();xy.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.fillStyle='#50e4e9';for(const p of xy){ctx.beginPath();ctx.arc(p[0],p[1],3,0,2*Math.PI);ctx.fill();}}
trace.onclick=()=>{if(tracing){setTrace(false);return;}if(!F.settled()){F.toast('Wait for the current view to settle');return;}if(!F.cfg.polar||!F.cfg.logPolar||F.cfg.bottcher||F.cfg.logDomain==='circular'){F.toast('Use the rectangular log-polar view for stem tracing');return;}if(traceKey!==stateKey())resetTrace();traceKey=stateKey();setTrace(true);};
clear.onclick=resetTrace;
copy.onclick=async()=>{if(!points.length)return;try{await navigator.clipboard.writeText(JSON.stringify({config:{seed:F.cfg.seed,logOuter:F.cfg.logOuter,logSpan:F.cfg.logSpan,logAngleSpan:F.cfg.logAngleSpan},camera:{...F.view},points,metrics:CornValley.stemMetrics(points)},null,2));F.toast('Stem measurements copied');}catch(e){F.toast('Clipboard unavailable');}};
overlay.addEventListener('pointerdown',e=>{if(!tracing||!F.settled()||traceKey!==stateKey())return;e.preventDefault();e.stopPropagation();const rect=overlay.getBoundingClientRect(),[W,H]=F.size();const q=F.toWorld((e.clientX-rect.left)*W/rect.width,(e.clientY-rect.top)*H/rect.height);if(q.every(Number.isFinite)&&points.length<100){points.push(q);report();}});
resetTrace();
let lastKey='',activeBefore=false,lastFrame=null;
function tick(){const status=window.birthExpeditionStatus?.(),active=['corn-valley','corn-valley-perturbation'].includes(status?.mode)&&status.stage!=='idle';if(active&&status.cornFrame)lastFrame=status.cornFrame;if(active&&!activeBefore){info.open=false;}activeBefore=active;
 const cfgOpen=document.getElementById('cfg').classList.contains('on'),visible=active&&!cfgOpen&&!document.body.classList.contains('clean');
 info.hidden=!visible;if(!active)info.open=false;if(traceKey!==stateKey()&&(tracing||points.length))resetTrace();if(!visible||!info.open||!stem.open)setTrace(false);drawTrace(visible&&info.open&&stem.open);
 if(visible&&info.open&&lastFrame){const f=lastFrame,text='δ '+f.deltaStep+(status.mode==='corn-valley'?'/7':'')+' · α '+f.alphaStep+(status.mode==='corn-valley'?'/5':'')+'\nc = '+f.parameter.re.toPrecision(17)+'\nWidth = '+f.camera.w.toPrecision(17)+'\nStage: '+f.stage+(f.radialFit?'\nRadial span: '+f.radialFit.alphaScales.toFixed(2)+' α scales':'');if(text!==lastKey){lastKey=text;out.textContent=text;}}
 requestAnimationFrame(tick);
}tick();
})();
