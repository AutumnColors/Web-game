/* Corn Valley is a standard expedition. This add-on only prepares its base camp
 * and provides optional, non-modal observations. The live renderer is the view. */
(()=>{
'use strict';
const F=window.FractalLab;
let preparing=false;
window.birthCornPrepare=async()=>{
 if(preparing||window.birthExpeditionActive?.()||window.birthRecordingActive?.())return false;
 preparing=true;
 try{
  const dictionary=await window.birthLoadUniversality(),cls=dictionary.classes.find(q=>q.criticalOrder===2&&q.returnMultiplier===2),m=cls?.members?.find(q=>q.name==='Quadratic');
  if(!m||!Number.isFinite(m.superstableParameters?.[1]))throw Error('Basilica reference unavailable');
  const source=F.draft||F.cfg,seed={re:m.superstableParameters[1],im:0},camera={cx:0,cy:0,w:2.26,a:Math.PI/4};
  const config={...F.clone(source),fractal:'julia',juliaPower:2,seed,mode:'sens',polar:true,logPolar:true,bottcher:false,logDomain:'fundamental',logAngleSpan:Math.PI/2,logOuter:Math.log(camera.w/2),logSpan:Math.log(1000),depth:0,clean:false,contours:false};
  if(!window.birthSelectExpedition('corn-valley'))throw Error('Stop the current expedition first');
  F.apply(config,camera);
  if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('Corn Valley preparation failed');
  document.getElementById('cfg').classList.remove('on');
  F.toast('Corn Valley prepared · use the standard Preview or Step-by-step preview');
  return true;
 }catch(e){F.toast(e.message,5000);return false;}finally{preparing=false;}
};
const info=document.createElement('details');
info.id='corn-valley-info';info.hidden=true;
info.style.cssText='position:fixed;z-index:15;right:12px;top:calc(var(--viewer-top,0px) + 66px);width:max-content;max-width:min(220px,70vw);padding:5px 9px;border:1px solid #ffffff35;border-radius:9px;background:#101624e8;color:white;font:12px system-ui';
info.innerHTML='<summary style="cursor:pointer">Valley info</summary><output style="display:block;white-space:pre-wrap;font:11px monospace;margin:6px 0"></output><small>Predicted δ contractions, not exact cycle centers. α scales space at the last δ parameter. Radial fit changes only the log-radius span.</small>';
document.body.append(info);const out=info.querySelector('output');
let lastKey='',activeBefore=false,lastFrame=null;
function tick(){const status=window.birthExpeditionStatus?.(),active=status?.mode==='corn-valley'&&status.stage!=='idle';if(active&&status.cornFrame)lastFrame=status.cornFrame;if(active&&!activeBefore){info.open=false;}activeBefore=active;
 const cfgOpen=document.getElementById('cfg').classList.contains('on'),visible=active&&!cfgOpen&&!document.body.classList.contains('clean');
 info.hidden=!visible;if(!active)info.open=false;
 if(visible&&info.open&&lastFrame){const f=lastFrame,text='δ '+f.deltaStep+'/7 · α '+f.alphaStep+'/5\nc = '+f.parameter.re.toPrecision(14)+'\nWidth = '+f.camera.w.toPrecision(7)+'\nStage: '+f.stage+(f.radialFit?'\nRadial span: '+f.radialFit.alphaScales.toFixed(2)+' α scales':'');if(text!==lastKey){lastKey=text;out.textContent=text;}}
 requestAnimationFrame(tick);
}tick();
})();
