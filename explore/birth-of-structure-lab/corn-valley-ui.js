/* Corn Valley is a standard expedition. This add-on only prepares its base camp
 * and provides optional, non-modal observations. The live renderer is the view. */
(()=>{
'use strict';
const F=window.FractalLab;
let preparing=false;
window.birthCornPrepare=async(mode='corn-valley',scenario='original',potential=false)=>{
 if(preparing||window.birthExpeditionActive?.()||window.birthRecordingActive?.())return false;
 preparing=true;
 try{
  const dictionary=await window.birthLoadUniversality(),ref=ExpeditionActions.cornReference(dictionary,mode==='corn-valley-perturbation'?'original':scenario);
  if(!ref)throw Error('Corn Valley universality reference unavailable');
  lastReference=ref;
  const source=F.draft||F.cfg,seed={re:ref.start,im:0},camera={cx:0,cy:0,w:2.26,a:Math.PI/(2*ref.degree)};
  const {outer,span}=CornValley.precisionPlan(ref,camera);
  const config={...F.clone(source),fractal:'julia',juliaPower:ref.degree,seed,mode:'sens',polar:true,logPolar:true,bottcher:false,logDomain:'fundamental',logAngleSpan:Math.PI/ref.degree,logOuter:outer,logSpan:span,depth:0,clean:false,contours:false};
  const title=potential==='outer'?'Corn Valley · Function Reconstruction':potential?'Corn Valley · Potential Calibration':mode==='corn-valley-reconstruction'?'Corn Valley Reconstruction':ref.scenario==='sextic'?'Sextic Corn Valley':ref.scenario==='quartic'?'Chaotic Corn Valley (quartic)':ref.scenario==='period-3'?'Cycle Comparison (period 3)':'Corn Valley';
  if(!window.birthSelectExpedition(mode))throw Error('Stop the current expedition first');window.cornOuterMode=mode==='corn-valley-reconstruction'&&potential==='outer';window.cornPotentialMode=mode==='corn-valley-reconstruction'&&!!potential;
  F.apply(config,camera);
  if(!window.birthSaveInitialCheckpoint({interval:1}))throw Error('Corn Valley preparation failed');
  document.getElementById('cfg').classList.remove('on');
  if(mode==='corn-valley-perturbation'){const ref=window.birthValidateExpedition(mode,config,null).reference,f=CornValley.perturbationStart(ExpeditionActions,seed,ref,camera),cam={...f.camera,a:camera.a};F.apply(CornValley.radialFit(ExpeditionActions.observerConfig({...config,seed:f.parameter},cam),ref),cam);}
 info.querySelector('summary').textContent=title+' info';
 F.toast(mode==='corn-valley-perturbation'?'Corn Valley ready · open Preview for manual α and δ':title+' prepared · use the standard Preview or Step-by-step preview');
  return true;
 }catch(e){F.toast(e.message,5000);return false;}finally{preparing=false;}
};
const info=document.createElement('details');
info.id='corn-valley-info';info.hidden=true;
info.style.cssText='position:fixed;z-index:15;right:12px;top:calc(var(--viewer-top,0px) + 66px);width:max-content;max-width:min(220px,70vw);padding:5px 9px;border:1px solid #ffffff35;border-radius:9px;background:#101624e8;color:white;font:12px system-ui';
info.innerHTML='<summary style="cursor:pointer">Valley info</summary><output style="display:block;white-space:pre-wrap;font:11px monospace;margin:6px 0"></output><small>Predicted δ contractions, not exact cycle centers. α scales space at the last δ parameter; negative α rotates by π (equivalent under the even-degree fundamental symmetry). Radial fit changes only the log-radius span.</small>';
document.body.append(info);const out=info.querySelector('output');
let lastKey='',activeBefore=false,lastFrame=null,lastReference=null;
function tick(){const status=window.birthExpeditionStatus?.(),active=['corn-valley','corn-valley-perturbation','corn-valley-reconstruction'].includes(status?.mode)&&status.stage!=='idle';if(active&&status.cornFrame)lastFrame=status.cornFrame;if(active&&!activeBefore){info.open=false;}activeBefore=active;
 const cfgOpen=document.getElementById('cfg').classList.contains('on'),visible=active&&!window.cornOuterMode&&!cfgOpen&&!document.body.classList.contains('clean');
 info.hidden=!visible;if(!active)info.open=false;
 if(visible&&info.open&&lastFrame){const f=lastFrame,text='δ '+f.deltaStep+(status.mode!=='corn-valley-perturbation'?'/'+(f.deltaCount??CornValley.DELTA_COUNT):'')+' · α '+f.alphaStep+(status.mode!=='corn-valley-perturbation'?'/'+(f.alphaCount??CornValley.alphaCount(lastReference)):'')+'\nc = '+f.parameter.re.toPrecision(17)+'\n|c − c∞| = '+(f.parameterGap??(lastReference?Math.hypot(f.parameter.re-lastReference.accumulation,f.parameter.im-(lastReference.accumulationIm??0)):NaN)).toExponential(3)+'\nWidth = '+f.camera.w.toPrecision(7)+'\nStage: '+f.stage+(f.radialFit?'\nRadial span: '+f.radialFit.alphaScales.toFixed(2)+' α scales':'');if(text!==lastKey){lastKey=text;out.textContent=text;}}
 requestAnimationFrame(tick);
}tick();

/* Stem study is a read-only snapshot of a settled rectangular sensitivity
 * chart. It does not modify the camera, expedition checkpoint or polynomial. */
const stemButton=document.createElement('button');
stemButton.type='button';stemButton.className='pill';stemButton.textContent='Stem axis';stemButton.id='corn-stem-open';info.append(stemButton);
const stemDialog=document.createElement('dialog');
stemDialog.id='corn-stem-dialog';
stemDialog.style.cssText='box-sizing:border-box;width:min(96vw,1050px);max-width:96vw;max-height:94dvh;overflow:auto;background:#101624;color:white;border:1px solid #ffffff35;border-radius:12px;padding:10px;margin:auto';
stemDialog.innerHTML='<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b>Intrinsic stem axis</b><button type="button" class="pill" data-action="close" style="margin-left:auto">Close</button></div><p data-stem-note style="font-size:12px;margin:6px 0"></p><div style="display:flex;gap:5px;flex-wrap:wrap"><button type="button" class="pill" data-view="source">Align stem</button><button type="button" class="pill" data-view="aligned">Align</button><button type="button" class="pill" data-view="fold">Fold / difference</button><button type="button" class="pill" data-view="sections">Cross-sections</button><button type="button" class="pill" data-action="reset">Reset</button><label style="font-size:12px"><input type="checkbox" data-log> Log along stem</label></div><div data-align-controls style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:8px 0"><button type="button" class="pill" data-turn="-0.1" aria-label="Rotate left 0.1 degrees">−</button><input type="range" min="-180" max="180" step="0.1" value="0" data-angle aria-label="Rotation" style="flex:1;min-width:100px"><button type="button" class="pill" data-turn="0.1" aria-label="Rotate right 0.1 degrees">+</button><output data-angle-read style="font:12px monospace">0.0°</output><button type="button" class="pill" data-action="confirm">Use axis</button></div><div style="display:flex;justify-content:center;margin:8px 0"><canvas data-stem-map style="display:block;max-width:100%;max-height:57dvh;width:auto;height:auto;touch-action:none;background:#111827;cursor:crosshair"></canvas></div><div data-section hidden><label style="display:block;font-size:12px">Position along stem <input type="range" min="0" max="1000" value="500" style="width:100%" data-section-pos></label><canvas data-profile width="650" height="130" style="width:100%;height:auto;max-height:140px"></canvas><div data-profile-info style="font-size:11px"></div></div><output data-stem-stats style="display:block;font:12px monospace;white-space:pre-wrap;margin:6px 0"></output><small>Geometry uses the captured log-polar chart aspect ratio, not the complex plane. The grid intersection is the origin; the signed log scale uses one quarter of the shorter chart side. Unpaired regions are unavailable, not symmetric. Numerical differences use raw sensitivity and bounded-orbit mask.</small>';
document.body.append(stemDialog);
const sm=stemDialog.querySelector('[data-stem-map]'),sg=sm.getContext('2d'),note=stemDialog.querySelector('[data-stem-note]'),stats=stemDialog.querySelector('[data-stem-stats]'),section=stemDialog.querySelector('[data-section]'),position=stemDialog.querySelector('[data-section-pos]'),profileCanvas=stemDialog.querySelector('[data-profile]'),logBox=stemDialog.querySelector('[data-log]');
let snap=null,axis=null,bounds=null,studyMode='source',metrics=null;
let rotation=0,panX=0,panY=0,previewScale=1;
const angleInput=stemDialog.querySelector('[data-angle]'),angleRead=stemDialog.querySelector('[data-angle-read]'),alignControls=stemDialog.querySelector('[data-align-controls]');
const fingers=new Map();
function resetAlignment(){rotation=0;panX=0;panY=0;fingers.clear();axis=null;metrics=null;bounds=null;}
function setRotation(v){rotation=((v+180)%360+360)%360-180;axis=null;metrics=null;bounds=null;}
function selectedAxis(){return M.axisFromAlignment(snap.width,snap.height,rotation*Math.PI/180,panX,panY);}

const M=CornValley;
const pct=v=>v===null?'unavailable':(100*v).toFixed(2)+'%';
function setMapSize(w,h){
 const scale=Math.min(1,1100/Math.max(w,h));sm.width=Math.max(1,Math.ceil(w*scale));sm.height=Math.max(1,Math.ceil(h*scale));
}
function mark(x,y,color='#f9c75c'){
 sg.fillStyle=color;sg.beginPath();sg.arc(x,y,Math.max(3,sm.width/180),0,2*Math.PI);sg.fill();
}
function outline(x1,y1,x2,y2,color='#f9c75c'){
 sg.strokeStyle=color;sg.lineWidth=1.5;sg.beginPath();sg.moveTo(x1,y1);sg.lineTo(x2,y2);sg.stroke();
}
function transformedY(y){return logBox.checked?M.axisLog(y,axis.L):y;}
function originalY(y){return logBox.checked?M.axisUnlog(y,axis.L):y;}
function showSource(){
 const {width:w,height:h,image}=snap;
 const f=Math.min(1,1100/Math.max(w,h)),sw=Math.max(1,Math.ceil(w*f)),sh=Math.max(1,Math.ceil(h*f));
 if(sm.width!==sw||sm.height!==sh)setMapSize(w,h);
 previewScale=Math.min(sm.width/w,sm.height/h);
 sg.fillStyle='#202733';sg.fillRect(0,0,sm.width,sm.height);
 sg.save();sg.translate(sm.width/2+panX*previewScale,sm.height/2+panY*previewScale);
 sg.rotate(rotation*Math.PI/180);sg.scale(previewScale,previewScale);sg.drawImage(image,-w/2,-h/2,w,h);sg.restore();
 // Grid stays fixed in screen coordinates; only the picture moves.
 const cx=sm.width/2,cy=sm.height/2,step=Math.max(24,Math.min(sm.width,sm.height)/6);
 for(let x=cx%step;x<sm.width;x+=step)outline(x,0,x,sm.height,'#ffffff25');
 for(let y=cy%step;y<sm.height;y+=step)outline(0,y,sm.width,y,'#ffffff25');
 outline(cx,0,cx,sm.height,'#f9c75c');outline(0,cy,sm.width,cy,'#ffffff90');
 angleInput.value=String(rotation);angleRead.textContent=rotation.toFixed(1)+'°';
}
function mapColor(p){
 if(!p||p.x<0||p.y<0||p.x>=snap.width||p.y>=snap.height)return [32,39,51,255];
 const i=(Math.floor(p.y/snap.height*snap.H)*snap.W+Math.floor(p.x/snap.width*snap.W))*4;
 return snap.rgba.subarray(i,i+4);
}
function diffColor(l,r){
 if(!l||!r)return [32,39,51,255];
 if(l.inside!==r.inside)return [255,93,115,255];
 if(l.inside)return [24,48,47,255];
 if(l.s===null||r.s===null)return [32,39,51,255];
 const den=Math.hypot(l.s,r.s),d=den?Math.min(1,Math.abs(l.s-r.s)/den):0;
 return [Math.round(24+231*d),Math.round(170-95*d),Math.round(154-115*d),255];
}
function drawProfile(y,extent){
 const g=profileCanvas.getContext('2d'),w=profileCanvas.width,h=profileCanvas.height,pad=12,n=240;
 const vals=Array.from({length:n},(_,i)=>M.axisPair(snap,axis,(i+.5)/n*extent,y));
 let scale=0,paired=0,mismatch=0;for(const [a,b] of vals){if(a&&b){paired++;if(a.inside!==b.inside)mismatch++;}for(const p of [a,b])if(p?.s!==null&&p?.s!==undefined)scale=Math.max(scale,Math.abs(p.s));}
 g.clearRect(0,0,w,h);g.fillStyle='#172033';g.fillRect(0,0,w,h);
 const px=i=>pad+i/(n-1)*(w-2*pad),py=v=>h/2-(scale?v/scale:0)*(h/2-pad);
 g.strokeStyle='#64748b';g.beginPath();g.moveTo(pad,h/2);g.lineTo(w-pad,h/2);g.stroke();
 for(let k=0;k<2;k++){
  g.strokeStyle=k?'#f59e68':'#60a5fa';g.lineWidth=1.5;g.beginPath();let pen=false;
  vals.forEach((v,i)=>{const s=v[k]?.s;if(s===null||s===undefined){pen=false;return;}if(pen)g.lineTo(px(i),py(s));else g.moveTo(px(i),py(s));pen=true;});g.stroke();
 }
 stemDialog.querySelector('[data-profile-info]').textContent='Blue: left · orange: right · distance from axis increases → · gaps = bounded or unavailable · mask mismatch '+(paired?pct(mismatch/paired):'unavailable')+' · signed stem position '+(y/axis.L).toFixed(3)+' reference lengths';
}
function showAligned(){
 const fold=studyMode==='fold',b=bounds,extent=Math.max(-b.minX,b.maxX);
 const x0=fold?0:b.minX,x1=fold?extent:b.maxX,y0=transformedY(b.minY),y1=transformedY(b.maxY);
 setMapSize(x1-x0,y1-y0);
 const img=sg.createImageData(sm.width,sm.height);
 for(let j=0;j<sm.height;j++){
  const y=originalY(y1-(j+.5)/sm.height*(y1-y0));
  for(let i=0;i<sm.width;i++){
   const x=x0+(i+.5)/sm.width*(x1-x0),c=fold?diffColor(...M.axisPair(snap,axis,x,y)):mapColor(M.axisFrom(axis,x,y));
   img.data.set(c,(j*sm.width+i)*4);
  }
 }
 sg.putImageData(img,0,0);
 const sx=x=>((x-x0)/(x1-x0))*sm.width,sy=y=>(y1-transformedY(y))/(y1-y0)*sm.height;
 outline(sx(0),0,sx(0),sm.height);
 mark(sx(0),sy(0));mark(sx(0),sy(axis.L));
 if(studyMode==='sections'){
  const y=originalY(y0+(y1-y0)*Number(position.value)/1000);
  outline(0,sy(y),sm.width,sy(y),'#fff');
  drawProfile(y,extent);
 }
}
function refreshStem(){
 if(!snap)return;
 for(const b of stemDialog.querySelectorAll('[data-view]')){b.disabled=b.dataset.view!=='source'&&!axis;b.setAttribute('aria-pressed',String(b.dataset.view===studyMode));}
 logBox.disabled=!axis||studyMode==='source';section.hidden=studyMode!=='sections'||!axis;
 alignControls.style.display=studyMode==='source'?'flex':'none';
 if(studyMode==='source'||!axis){showSource();note.textContent='Drag to center the stem; twist with two fingers or use the angle slider. Align it with the gold vertical line, then tap Use axis.';}
 else{showAligned();note.textContent=studyMode==='fold'?'Green = matched · orange/red = sensitivity or mask difference · slate = unavailable.':studyMode==='sections'?'Move the slider to inspect paired raw sensitivity profiles perpendicular to the stem.':'Entire captured chart aligned vertically; no cropping. Slate = outside the original chart.';}
 if(axis){
  const angle=Math.atan2(-axis.uy,axis.ux)*180/Math.PI;
  const dx=axis.ux*snap.angleSpan/snap.width,du=-axis.uy*snap.logSpan/snap.height;
  stats.textContent='Chart angle: '+angle.toFixed(4)+'° · native (θ, ln r) angle: '+(Math.atan2(du,dx)*180/Math.PI).toFixed(4)+'°\nPaired coverage: '+pct(metrics.coverage)+' · mask mismatch: '+pct(metrics.maskError)+'\nRaw sensitivity relative RMS: '+pct(metrics.fieldError)+' · '+metrics.exteriorPairs+' exterior pairs\nGrid: '+snap.W+' × '+snap.H+' · iteration limit: '+snap.maxIt+' · c = '+snap.seed.re.toPrecision(13);
 }else stats.textContent='Align the grid to define an axis. Raw grid: '+snap.W+' × '+snap.H;
}
stemButton.onclick=()=>{
 const status=window.birthExpeditionStatus?.();
 if((status?.stage==='running'&&!status.manualStep)||status?.stepPending||window.birthRecordingActive?.()){F.toast('Pause the expedition before studying a stem');return;}
 if(!F.settled()||!base||base.job!==cur.id||!base.S||!base.imgs[0]){F.toast('The numerical field is not ready yet');return;}
 if(!F.cfg.logPolar||!F.cfg.polar||F.cfg.bottcher||F.cfg.logDomain==='circular'||!['sens','waves'].includes(F.cfg.mode)){F.toast('Choose rectangular log-polar Sensitivity or Hide Set');return;}
 const [width,height]=F.size(),L=base,source=document.createElement('canvas');source.width=L.W;source.height=L.H;
 const c=source.getContext('2d');c.drawImage(L.imgs[0],0,0,L.W,L.H);
 snap={width,height,W:L.W,H:L.H,T:L.T.slice(),S:L.S.slice(),rgba:c.getImageData(0,0,L.W,L.H).data,image:source,angleSpan:L.logAngleSpan,logSpan:L.logSpan,maxIt:L.maxIt,seed:{...F.cfg.seed}};
 resetAlignment();studyMode='source';logBox.checked=false;
 stemDialog.showModal();refreshStem();
};
function pointerPoint(e){
 const r=sm.getBoundingClientRect();return {x:(e.clientX-r.left)*sm.width/r.width,y:(e.clientY-r.top)*sm.height/r.height};
}
function twistAngle(a,b){return Math.atan2(b.y-a.y,b.x-a.x);}
sm.addEventListener('pointerdown',e=>{
 if(studyMode!=='source'||!snap)return;
 e.preventDefault();sm.setPointerCapture(e.pointerId);fingers.set(e.pointerId,pointerPoint(e));
});
sm.addEventListener('pointermove',e=>{
 if(studyMode!=='source'||!fingers.has(e.pointerId))return;
 const old=fingers.get(e.pointerId),p=pointerPoint(e);
 if(fingers.size===1){panX+=(p.x-old.x)/previewScale;panY+=(p.y-old.y)/previewScale;axis=null;metrics=null;bounds=null;}
 else if(fingers.size===2){
  const other=[...fingers.entries()].find(([id])=>id!==e.pointerId)[1];
  let d=twistAngle(other,p)-twistAngle(other,old);d=Math.atan2(Math.sin(d),Math.cos(d));
  setRotation(rotation+d*180/Math.PI);
 }
 fingers.set(e.pointerId,p);refreshStem();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])sm.addEventListener(type,e=>fingers.delete(e.pointerId));
angleInput.oninput=()=>{setRotation(Number(angleInput.value));refreshStem();};
stemDialog.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.action==='close'){stemDialog.close();return;}
 if(b.dataset.action==='reset'){resetAlignment();studyMode='source';logBox.checked=false;refreshStem();return;}
 if(b.dataset.turn){setRotation(rotation+Number(b.dataset.turn));refreshStem();return;}
 if(b.dataset.action==='confirm'){axis=selectedAxis();bounds=M.axisBounds(axis,snap.width,snap.height);metrics=M.axisCompare(snap,axis,bounds);studyMode='aligned';refreshStem();return;}
 if(b.dataset.view){studyMode=b.dataset.view;refreshStem();}
});
logBox.onchange=refreshStem;position.oninput=refreshStem;
stemDialog.addEventListener('close',()=>{snap=null;resetAlignment();});

})();
