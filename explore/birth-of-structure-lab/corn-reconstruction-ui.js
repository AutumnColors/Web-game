/* Reconstruction observer: preserves the live renderer's sampled field, then
 * changes coordinates on that field. No invented branch paths or forced seam. */
(()=>{
'use strict';
const M=window.CornReconstruction,F=window.FractalLab,viewer=document.getElementById('c');
if(M?.version!==3){F.toast('Reconstruction update: reload the page to synchronize scripts');return;}
const calibration=window.CornPotentialCalibration;let calData=null,calSource=null,calMode='off',calOverride=false;
const canvas=document.createElement('canvas');canvas.id='corn-reconstruction-view';
canvas.style.cssText='position:fixed;z-index:3;pointer-events:none;display:none';document.body.append(canvas);
const controls=document.createElement('div');controls.id='corn-reconstruction-controls';
controls.style.cssText='position:fixed;z-index:10;display:none;gap:4px;align-items:center;justify-content:center;flex-wrap:wrap;color:white;font:11px system-ui;box-sizing:border-box';
controls.innerHTML='<button class="pill small" type="button" data-recon-view>Field + stems</button><button class="pill small" type="button" data-recon-side>Both sides</button><button class="pill small" type="button" data-recon-transform>Reflect + conjugate</button><button class="pill small" type="button" data-recon-links>Return matches</button><button class="pill small" type="button" data-recon-layout>Joined</button><button class="pill small" type="button" data-recon-clear>Clear anchors</button><label data-recon-axis style="display:flex;align-items:center;gap:4px">Axis <input aria-label="Valley axis offset" type="range" min="-35" max="35" step="1" value="0" style="width:86px"></label><label data-recon-filter style="display:flex;align-items:center;gap:4px">Filter <input aria-label="Stem filter strength" type="range" min="55" max="92" step="1" value="74" style="width:86px"></label>';
const calBtn=document.createElement('button');calBtn.className='pill small';calBtn.type='button';calBtn.textContent='Calibration: off';calBtn.hidden=true;controls.append(calBtn);calBtn.onclick=()=>{const modes=['off','both','circles','rays'];calMode=modes[(modes.indexOf(calMode)+1)%4];calOverride=true;dirty();};
const D=window.CornDualAxis,inspectorBtn=document.createElement('button');inspectorBtn.type='button';inspectorBtn.className='pill small';inspectorBtn.id='corn-inspect-result';inspectorBtn.textContent='Result viewer';inspectorBtn.hidden=true;controls.append(inspectorBtn);
let inspectorShown=false,inspectorState={};
function inspectResult(){if(!data||!dual||!window.CornResultInspector||document.getElementById('corn-result-inspector'))return false;
 const d=data,width=d.angleSpan*(cutMode?cutSettings.width:.20),frames=[D.frame(d,effectiveTrace(d,0),width),D.frame(d,effectiveTrace(d,splitCrack?0:1),width)];if(frames.some(f=>!f)){F.toast('Complete the trace at Find axis first.');return false;}
 const ps=frames.map((f,i)=>D.placement(f,i,{scale:placements[i].scale,shift:placements[i].shift*width,gap:joinGap*Math.max(...frames.map(f=>f.length))}));
 const signature=JSON.stringify([d.c,d.a,d.logOuter,d.logSpan,d.angleSpan,frames.map(f=>f.p),ps,splitCrack,dualParity]);if(inspectorState.signature!==signature)inspectorState={signature};
 const green=calibration?potentialImage(d):null;
 window.CornResultInspector.open({D,M,data:d,frames,placements:ps,split:splitCrack,parity:dualParity,potential:green,field:traceField,state:inspectorState,anchors:cutMode?cutPoints:dualPins.flat(),calibration:()=>calibration?.build(d,M.chartToZ,M.zToChart,typeof bottcherInverse==='function'?bottcherInverse:null)});inspectorShown=true;return true;}
inspectorBtn.onclick=inspectResult;
const dualBtn=document.createElement('button'),axisPick=document.createElement('button'),parityBtn=document.createElement('button'),ratioBtn=document.createElement('button');
let dual=false,dualSide=0,dualPins=[[],[]],dualHistory=[],dualParity=false,dualRatio=1,splitCrack=false,magnet='sensitivity',magnetCache=[null,null],placements=[{scale:1,shift:0},{scale:1,shift:0}],joinGap=0;
let cutMode=false,cutPoints=[],sensitivityTail=[],cutDrag=null,cutHistory=[],cutSettings={launchOffset:0,maxTurn:3,ascent:1,curvature:.7,width:.20},cutCache=null;
const cutBtn=document.createElement('button'),cutConfig=document.createElement('button');
for(const el of [cutBtn,cutConfig]){el.type='button';el.className='pill small';el.hidden=true;controls.append(el);}
cutBtn.id='corn-cut-through';cutConfig.id='corn-cut-settings';cutBtn.textContent='Cut-through';cutConfig.textContent='Fine steering';
cutBtn.onclick=()=>{cutMode=!cutMode;if(cutMode){dual=true;splitCrack=true;dualSide=0;traceField=cutPoints.length===2?'sensitivity':'potential';}else splitCrack=false;dirty()};
const cutDialog=document.createElement('dialog');cutDialog.id='corn-cut-dialog';cutDialog.style.cssText='box-sizing:border-box;width:min(92vw,500px);max-height:88dvh;overflow:auto;background:#101624;color:#e9f3f5;border:1px solid #637987;border-radius:12px;padding:14px;margin:auto;font:13px system-ui';
const cutDefs=[['launchOffset','Continuation angle correction (degrees)',-5,5,.1],['maxTurn','Maximum local turn (degrees)',.5,10,.1],['ascent','Sensitivity ascent strength',0,4,.1],['curvature','Curvature penalty',0,4,.1],['width','Half-width of cut (chart fraction)',.05,.45,.01]];
cutDialog.innerHTML='<div style="display:flex;justify-content:space-between"><b>Cut-through steering</b><button type="button" class="pill" data-close>Close</button></div><p>Set two Green points. The second is the fixed start of sensitivity. Drag the blue trace to correct it; steering changes only the automatic continuation.</p>'+cutDefs.map(([k,n,a,b,step])=>'<label style="display:block;margin:12px 0">'+n+' <output data-value="'+k+'"></output><input type="range" min="'+a+'" max="'+b+'" step="'+step+'" data-cut="'+k+'" style="width:100%"></label>').join('')+'<button type="button" class="pill" data-reset>Reset steering</button>';
document.body.append(cutDialog);
function syncCut(){for(const el of cutDialog.querySelectorAll('[data-cut]')){el.value=cutSettings[el.dataset.cut];cutDialog.querySelector('[data-value="'+el.dataset.cut+'"]').textContent=Number(el.value).toFixed(2);}}
for(const el of cutDialog.querySelectorAll('[data-cut]'))el.oninput=()=>{cutSettings={...cutSettings,[el.dataset.cut]:Number(el.value)};syncCut();dirty()};
cutDialog.querySelector('[data-close]').onclick=()=>cutDialog.close();cutDialog.querySelector('[data-reset]').onclick=()=>{cutSettings={launchOffset:0,maxTurn:3,ascent:1,curvature:.7,width:.20};syncCut();dirty()};
cutConfig.onclick=()=>{syncCut();cutDialog.showModal()};
const magnetBtn=document.createElement('button'),splitBtn=document.createElement('button'),alignBtn=document.createElement('button');
for(const el of [magnetBtn,splitBtn,alignBtn]){el.type='button';el.className='pill small';el.hidden=true;controls.append(el);}
magnetBtn.id='corn-magnet';splitBtn.id='corn-crack-split';alignBtn.id='corn-dual-align';
magnetBtn.onclick=()=>{magnet=magnet==='sensitivity'?'potential':magnet==='potential'?'off':'sensitivity';magnetCache=[null,null];dirty()};
splitBtn.onclick=()=>{cutMode=false;splitCrack=!splitCrack;if(splitCrack)dualSide=0;dirty()};
const alignDialog=document.createElement('dialog');alignDialog.style.cssText='box-sizing:border-box;width:min(92vw,520px);max-height:90dvh;overflow:auto;background:#101624;color:#e9f3f5;border:1px solid #637987;border-radius:12px;padding:14px;margin:auto;font:13px system-ui';alignDialog.id='corn-align-dialog';
alignDialog.innerHTML='<div style="display:flex;justify-content:space-between"><b>Horizontal assembly</b><button type="button" class="pill" data-close>Close</button></div><p>Independent geometry; field values stay unchanged.</p>'+['Left','Right'].map((n,i)=>'<fieldset style="margin:8px 0"><legend>'+n+'</legend><label>Length scale <output data-val="scale'+i+'"></output><input type="range" min="-1.5" max="1.5" step=".01" value="0" data-adjust="scale'+i+'" style="width:100%"></label><label>Sideways shift <output data-val="shift'+i+'"></output><input type="range" min="-1" max="1" step=".01" value="0" data-adjust="shift'+i+'" style="width:100%"></label></fieldset>').join('')+'<label>Horizontal gap <output data-val="gap"></output><input type="range" min="0" max="1" step=".01" value="0" data-adjust="gap" style="width:100%"></label><button type="button" class="pill" data-reset>Reset geometry</button><button type="button" class="pill" data-apply>Apply & close</button>';
document.body.append(alignDialog);
function syncAlign(){for(const el of alignDialog.querySelectorAll('[data-adjust]')){const k=el.dataset.adjust,v=k==='gap'?joinGap:k.startsWith('scale')?Math.log(placements[+k.at(-1)].scale):placements[+k.at(-1)].shift;el.value=String(v);alignDialog.querySelector('[data-val="'+k+'"]').textContent=k.startsWith('scale')?Math.exp(v).toFixed(3):v.toFixed(2);}}
for(const el of alignDialog.querySelectorAll('[data-adjust]'))el.oninput=()=>{const k=el.dataset.adjust,v=Number(el.value);if(k==='gap')joinGap=v;else placements[+k.at(-1)][k.startsWith('scale')?'scale':'shift']=k.startsWith('scale')?Math.exp(v):v;alignDialog.querySelector('[data-val="'+k+'"]').textContent=k.startsWith('scale')?Math.exp(v).toFixed(3):v.toFixed(2);dirty()};
alignDialog.querySelector('[data-close]').onclick=alignDialog.querySelector('[data-apply]').onclick=()=>alignDialog.close();alignDialog.querySelector('[data-reset]').onclick=()=>{placements=[{scale:1,shift:0},{scale:1,shift:0}];joinGap=0;syncAlign();dirty()};
alignBtn.onclick=()=>{syncAlign();alignDialog.showModal()};
for(const el of [dualBtn,axisPick,parityBtn,ratioBtn]){el.type='button';el.className='pill small';el.hidden=true;controls.append(el);}
dualBtn.id='corn-dual-mode';axisPick.id='corn-dual-axis';parityBtn.id='corn-dual-parity';ratioBtn.id='corn-dual-ratio';
dualBtn.onclick=()=>{cutMode=false;dual=!dual;dirty()};axisPick.onclick=()=>{if(!splitCrack)dualSide=1-dualSide;dirty()};parityBtn.onclick=()=>{dualParity=!dualParity;dirty()};ratioBtn.onclick=()=>{dualRatio=dualRatio===1?Math.abs(source?.alphaMagnitude||2.502907875):dualRatio>1?1/dualRatio:1;dirty()};
const fieldBtn=document.createElement('button'),wideBtn=document.createElement('button'),undoBtn=document.createElement('button');
for(const b of [fieldBtn,wideBtn,undoBtn]){b.type='button';b.className='pill small';b.hidden=true;controls.append(b);}
fieldBtn.id='corn-trace-field';wideBtn.id='corn-trace-wide';undoBtn.id='corn-trace-undo';
let traceField='sensitivity',wide=false,nativeSource=null,wideSource=null,potentialCache=new WeakMap(),pinHistory=[];
fieldBtn.onclick=()=>{traceField=traceField==='sensitivity'?'potential':'sensitivity';dirty()};
wideBtn.onclick=()=>{if(!nativeSource)return;const next=!wide;try{
 const target=next?(wideSource??=sampleContext(nativeSource)):nativeSource;
 // Preserve physical anchor points when changing the observation window.
 const transformed=pins.map(p=>M.zToChart(target,M.chartToZ(source,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));
 const nextCut=cutPoints.map(p=>M.zToChart(target,M.chartToZ(source,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));
 const nextTail=sensitivityTail.map(p=>M.zToChart(target,M.chartToZ(source,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));
 if(nextCut.length!==cutPoints.length||nextTail.length!==sensitivityTail.length){F.toast('Cut launch lies outside this window. Clear it before narrowing.');return;}
 const nextDual=dualPins.map(ps=>ps.map(p=>M.zToChart(target,M.chartToZ(source,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y})));
 if(nextDual.some((ps,i)=>ps.length!==dualPins[i].length)){F.toast('A dual trace lies outside this window. Clear it before narrowing.');return;}
 if(transformed.length!==pins.length){F.toast('Some anchors lie outside this window. Clear anchors before narrowing.');return;}
 wide=next;source=target;pins=transformed;dualPins=nextDual;cutPoints=nextCut;sensitivityTail=nextTail;cutHistory=[];dualHistory=[];pinHistory=[];calSource=null;rebuild();
 }catch(e){F.toast(e.message,5000)}};
undoBtn.onclick=()=>{if(cutMode){if(cutHistory.length){const h=cutHistory.pop();cutPoints=h.green;sensitivityTail=h.tail;traceField=h.field;dirty()}return;}if(dual){if(dualHistory.length){const h=dualHistory.pop();dualPins=h.pins;dualSide=splitCrack?0:h.side;dirty()}return;}if(pinHistory.length){pins=pinHistory.pop();rebuild()}};
document.body.append(controls);
const viewBtn=controls.querySelector('[data-recon-view]'),sideBtn=controls.querySelector('[data-recon-side]'),trBtn=controls.querySelector('[data-recon-transform]'),linksBtn=controls.querySelector('[data-recon-links]'),layoutBtn=controls.querySelector('[data-recon-layout]'),clearBtn=controls.querySelector('[data-recon-clear]'),axisLabel=controls.querySelector('[data-recon-axis]'),filterLabel=controls.querySelector('[data-recon-filter]'),axisInput=axisLabel.querySelector('input'),filterInput=filterLabel.querySelector('input');
for(const b of controls.querySelectorAll('button'))b.style.cssText='font-size:11px;padding:5px 8px;min-height:33px;white-space:nowrap';
const ctx=canvas.getContext('2d');let source=null,data=null,matches=null,delta=null,gamma=null,key='',paintKey='',error='',revision=0,layoutWidth=1,activeStage='',view='both',side='both',transformOverride=null,showLinks=true,offset=0,strength=.74,pins=[],comparisonOverlay=false,rawRect=null;
const color=['#45e2ae','#c0a5ff'],labels=M.labels;
const modes=['both','field','stems'],sides=['both','left','right'],transforms=['none','reflect','conjugate','both'];
function syncControls(stage=activeStage){viewBtn.textContent={both:'Field + stems',field:'Full field',stems:'Stems only'}[view];sideBtn.textContent={both:'Both sides',left:'Left only',right:'Right only'}[side];linksBtn.textContent=showLinks?'Return matches':'Links off';layoutBtn.textContent=comparisonOverlay?'Overlay':'Joined';clearBtn.disabled=pins.length===0;
  const o=options(stage);trBtn.textContent=o.reflect?(o.conjugate?'Reflect + conjugate':'Reflect only'):(o.conjugate?'Conjugate only':'No transform');}
function dirty(){revision++;paintKey='';syncControls();canvas.dataset.pendingRevision=String(revision)}
viewBtn.onclick=()=>{view=modes[(modes.indexOf(view)+1)%modes.length];dirty()};
sideBtn.onclick=()=>{side=sides[(sides.indexOf(side)+1)%sides.length];dirty()};
trBtn.onclick=()=>{const v=transformOverride??(activeStage==='reflect'?'reflect':activeStage==='conjugate'||['normalize','connect','residual','gamma'].includes(activeStage)?'both':'none');transformOverride=transforms[(transforms.indexOf(v)+1)%transforms.length];dirty()};
linksBtn.onclick=()=>{showLinks=!showLinks;dirty()};
layoutBtn.onclick=()=>{comparisonOverlay=!comparisonOverlay;dirty()};
clearBtn.onclick=()=>{if(cutMode){saveCut();cutPoints=[];sensitivityTail=[];traceField='potential';dirty();return;}if(dual){if(splitCrack)dualSide=0;dualHistory.push({pins:dualPins.map(p=>p.slice()),side:dualSide});dualPins[dualSide]=[];dirty();return;}pinHistory.push(pins.slice());pins=[];rebuild()};
canvas.addEventListener('pointerdown',e=>{if(activeStage!=='anchor'||!rawRect||!data||document.body.classList.contains('clean-view'))return;const b=canvas.getBoundingClientRect(),p=rawRect,x=(e.clientX-b.left-p.x)/p.w,y=(e.clientY-b.top-p.y)/p.h;if(x<0||x>1||y<0||y>1)return;e.preventDefault();if(cutMode){
 if(traceField==='potential'||cutPoints.length<2){
  if(cutPoints.length&&y>=cutPoints[0].y){F.toast('Choose the second Green point UPWARD from the midpoint.');return;}
  saveCut();cutPoints=cutPoints.length?[cutPoints[0],{x,y}]:[{x,y}];sensitivityTail=[];
  if(cutPoints.length===2){traceField='sensitivity';F.toast('Green joint fixed. Drag upward along sensitivity.');}else traceField='potential';
  dirty();return;
 }
 const joint=cutPoints[1],nearJoint=Math.hypot((x-joint.x)*p.w,(y-joint.y)*p.h)<=18;
 if(!nearJoint&&y>=joint.y){F.toast('Sensitivity starts at the fixed Green joint. Trace above it.');return;}
 saveCut();cutDrag={id:e.pointerId,last:nearJoint?joint:null};canvas.setPointerCapture?.(e.pointerId);if(!nearJoint)editTail(x,y);return;
 }if(dual){if(splitCrack)dualSide=0;dualHistory.push({pins:dualPins.map(p=>p.slice()),side:dualSide});dualPins[dualSide]=dualPins[dualSide].filter(q=>Math.abs(q.y-y)>Math.max(.0015,2/p.h));dualPins[dualSide].push({x,y});dirty();return;}pinHistory.push(pins.slice());pins=pins.filter(q=>Math.abs(q.y-y)>Math.max(.0015,2/p.h));pins.push({x,y});pins.sort((a,b)=>a.y-b.y);rebuild()});
function saveCut(){cutHistory.push({green:cutPoints.slice(),tail:sensitivityTail.slice(),field:traceField});}
function editTail(x,y){
 if(!cutDrag||cutPoints.length!==2||x<0||x>1||y<0||y>=cutPoints[1].y-1e-7)return;
 const last=cutDrag.last,spacing=Math.max(.002,2/(rawRect?.h||400));if(last&&Math.hypot(x-last.x,y-last.y)<spacing)return;
 const low=last?Math.min(last.y,y):y-spacing,high=last?Math.max(last.y,y):y+spacing;
 sensitivityTail=sensitivityTail.filter(p=>p.y<low-spacing||p.y>high+spacing);
 if(last&&Math.abs(y-last.y)>spacing){const n=Math.ceil(Math.abs(y-last.y)/spacing);for(let i=1;i<n;i++){const t=i/n;sensitivityTail.push({x:last.x+t*(x-last.x),y:last.y+t*(y-last.y)});}}
 sensitivityTail.push({x,y});cutDrag.last={x,y};dirty();
}
canvas.addEventListener('pointermove',e=>{if(!cutDrag||e.pointerId!==cutDrag.id||!rawRect)return;const b=canvas.getBoundingClientRect(),p=rawRect;editTail((e.clientX-b.left-p.x)/p.w,(e.clientY-b.top-p.y)/p.h);});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(cutDrag?.id===e.pointerId)cutDrag=null;});
axisInput.oninput=()=>{offset=Number(axisInput.value)/100;rebuild()};
filterInput.oninput=()=>{strength=Number(filterInput.value)/100;rebuild()};
function capture(alphaMagnitude){
 if(!F.settled()||typeof base==='undefined'||!base||base.job!==cur.id||!base.T||!base.imgs?.[0])throw Error('Waiting for the settled native Julia field');
 const L=base,cfg=F.cfg;
 if(!L.logPolar||!L.ring||L.bottcher||cfg.logDomain==='circular'||cfg.juliaPower!==2||cfg.seed.im!==0||Math.hypot(L.cx,L.cy)>1e-12)throw Error('Use rectangular log-polar coordinates around zero');
 const copy=document.createElement('canvas');copy.width=L.W;copy.height=L.H;const g=copy.getContext('2d');g.drawImage(L.imgs[0],0,0,L.W,L.H);
 return {W:L.W,H:L.H,T:L.T.slice(),F:L.F?.slice(),S:L.S?.slice(),rgba:g.getImageData(0,0,L.W,L.H).data,image:copy,a:L.a,angleSpan:L.logAngleSpan,logOuter:L.logOuter,logSpan:L.logSpan,alphaMagnitude,c:cfg.seed.re,maxIt:L.maxIt,mode:cfg.mode,sourceName:L.S?'Orbit sensitivity':'Smooth escape index',contours:!!cfg.contours};
}
// A wider independently evaluated context: no extrapolated pixels, same c and inner radius.
function sampleContext(native,lr=false){
 const extra=2*Math.log(native.alphaMagnitude>1?native.alphaMagnitude:2.502907875),W=lr?540:360,H=lr?810:480;
 const outer=lr?Math.max(native.logOuter,Math.log(4)):native.logOuter+extra,inner=lr?Math.min(native.logOuter-native.logSpan,Math.log(1.42e-5)):native.logOuter-native.logSpan;
 const d={...native,W,H,angleSpan:lr?native.angleSpan:Math.min(2*Math.PI,native.angleSpan*2),logOuter:outer,logSpan:outer-inner,lrContext:lr,T:new Uint16Array(W*H),S:new Float64Array(W*H),rgba:new Uint8ClampedArray(W*H*4),sourceName:'Resampled orbit sensitivity',wideContext:true};
 const radius=Math.max(2,Number(F.cfg.radius)||2),r2=radius*radius,limit=Math.min(2048,native.maxIt);d.maxIt=limit;
 let max=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const k=j*W+i,[x0,y0]=M.chartToZ(d,(i+.5)/W,(j+.5)/H);let x=x0,y=y0,n=0,ld=0;
  while(n<limit&&x*x+y*y<=r2){ld+=Math.log(2*Math.hypot(x,y));const a=x*x-y*y+d.c;y=2*x*y;x=a;n++}
  d.T[k]=n===limit?65535:n;d.S[k]=n===limit?0:ld>40?ld:Math.log1p(Math.exp(ld));max=Math.max(max,d.S[k]);
 }
 for(let k=0;k<W*H;k++){const v=d.T[k]===65535?0:Math.sqrt(Math.min(1,d.S[k]/Math.max(1,max)));d.rgba.set([Math.round(145*v),Math.round(240*v),Math.round(175*v),255],4*k)}
 const img=document.createElement('canvas');img.width=W;img.height=H;const g=img.getContext('2d');g.putImageData(new ImageData(d.rgba,W,H),0,0);d.image=img;return d;
}
// Green potential in the same physical chart; log2(G) avoids underflow near the set.
function potentialImage(d){
 const key=source;let found=potentialCache.get(key);if(found)return found;
 const W=Math.min(260,d.W),H=Math.min(360,d.H),img=document.createElement('canvas');img.width=W;img.height=H;
 const g=img.getContext('2d'),im=g.createImageData(W,H),values=new Float64Array(W*H);let lo=Infinity,hi=-Infinity;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const z=M.chartToZ(d,(i+.5)/W,(j+.5)/H),v=calibration.log2G(...z,d.c,Math.max(1024,d.maxIt));values[j*W+i]=v;if(Number.isFinite(v)){lo=Math.min(lo,v);hi=Math.max(hi,v)}}
 for(let k=0;k<values.length;k++){const v=values[k];if(!Number.isFinite(v)){im.data.set([20,25,31,255],k*4);continue}const t=(v-lo)/Math.max(1,hi-lo),band=.5+.5*Math.cos(2*Math.PI*v),a=.16+.64*Math.sqrt(t)+.2*band;im.data.set([Math.round(55*a),Math.round(245*a),Math.round(140*a),255],4*k)}
 g.putImageData(im,0,0);found={image:img,W,H,values,coverage:values.reduce((n,v)=>n+Number.isFinite(v),0)/values.length};potentialCache.set(key,found);return found;
}
function rebuild(){
 if(!source)return;error='';try{data=M.build(source,{offset,strength,pins});matches=null;delta=null;gamma=null}catch(e){error=e.message;data=null}dirty();
}
function reset(){document.getElementById('corn-result-inspector')?.close();inspectorShown=false;inspectorState={};cutMode=false;cutPoints=[];sensitivityTail=[];cutDrag=null;cutHistory=[];cutCache=null;cutSettings={launchOffset:0,maxTurn:3,ascent:1,curvature:.7,width:.20};splitCrack=false;magnet='sensitivity';magnetCache=[null,null];placements=[{scale:1,shift:0},{scale:1,shift:0}];joinGap=0;dual=false;dualSide=0;dualPins=[[],[]];dualHistory=[];dualParity=false;dualRatio=1;nativeSource=wideSource=null;wide=false;traceField='sensitivity';potentialCache=new WeakMap();pinHistory=[];calData=calSource=null;calMode='off';calOverride=false;source=data=matches=delta=gamma=null;key=paintKey=error='';offset=0;strength=.74;pins=[];comparisonOverlay=false;rawRect=null;view='both';side='both';transformOverride=null;showLinks=true;axisInput.value='0';filterInput.value='74';}
function label(t,x,y,size=12,align='center',ink='#dcebe8',maxWidth){
 ctx.font=size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=ink;ctx.fillText(t,x,y,Math.max(1,maxWidth??(align==='center'?2*Math.min(x,layoutWidth-x):align==='right'?x-3:layoutWidth-x-3)));
}
function line(a,b,ink,width=1,opacity=1,dash=[]){ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore()}
function path(points,ink,width=1,opacity=1,dash=[]){if(points.length<2)return;ctx.save();ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.globalAlpha=opacity;ctx.setLineDash(dash);ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.restore()}
function dot(p,ink,r=2){ctx.fillStyle=ink;ctx.beginPath();ctx.arc(p[0],p[1],r,0,2*Math.PI);ctx.fill()}
function box(x,y,w,h){ctx.strokeStyle='#9ab8b34d';ctx.strokeRect(x,y,w,h)}
function options(stage,overlay=false){
 const def=stage==='reflect'?'reflect':['conjugate','normalize','connect','residual','gamma'].includes(stage)?'both':'none',tr=transformOverride??def;
 return {reflect:tr==='reflect'||tr==='both',conjugate:tr==='conjugate'||tr==='both',normalize:['normalize','connect','residual','gamma'].includes(stage),overlay};
}
function allow(s){return side==='both'||(side==='left'?s===0:s===1)}
function stNode(d,n){return M.toST(d,n.x,n.y)}
function nodeSide(p){return p.t<0?0:1}
function drawRidges(d,project,bothColors=true){
 if(view==='field')return;const {nodes,edges}=d.ridge,points=new Map();
 for(const n of nodes){const st=stNode(d,n),s=nodeSide(st);if(allow(s))points.set(n.i,{p:project(st,s),s})}
 ctx.save();ctx.lineWidth=1.1;ctx.globalAlpha=view==='stems'?.9:.85;
 for(let s=0;s<2;s++){ctx.strokeStyle=bothColors?color[s]:'#f3e6a2';ctx.beginPath();for(const [i,j] of edges){const a=points.get(i),b=points.get(j);if(!a||!b||a.s!==s||b.s!==s)continue;ctx.moveTo(...a.p);ctx.lineTo(...b.p)}ctx.stroke()}
 ctx.restore();
}
// Inverse-map the original field at display resolution. Missing source points
// are transparent, never synthesized from the other family.
function raster(d,rect,sample,overlay=false,residual=false){
 const [x,y,w,h]=rect,W=Math.max(1,Math.min(1100,Math.round(w*1.5))),H=Math.max(1,Math.min(1200,Math.round(h*1.5)));
 const tmp=document.createElement('canvas');tmp.width=W;tmp.height=H;const g=tmp.getContext('2d'),im=g.createImageData(W,H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const vals=sample((i+.5)/W,(j+.5)/H),p=4*(j*W+i);let a=-1,b=-1;
  for(const v of vals){if(!residual&&!allow(v.side))continue;const k=M.at(d,...v.xy);if(k<0)continue;if(v.side===0)a=k;else b=k}
  if(residual){if(a<0||b<0)continue;const u=M.scalar(d,a),v=M.scalar(d,b),m=(d.T[a]===65535)!==(d.T[b]===65535),e=m?1:Math.abs(u-v)/Math.max(Math.hypot(u,v),1e-12);im.data.set([Math.round(30+220*e),Math.round(165-110*e),Math.round(135-65*e),255],p);continue}
  if(a<0&&b<0)continue;
  if(overlay){
   const brightness=k=>k<0?0:(.2126*d.rgba[k*4]+.7152*d.rgba[k*4+1]+.0722*d.rgba[k*4+2])/255;
   const A=brightness(a),B=brightness(b);im.data.set([Math.round(40*A+175*B),Math.round(215*A+75*B),Math.round(160*A+225*B),255],p);
  }else{
   const k=a>=0?a:b;im.data.set(d.rgba.subarray(4*k,4*k+4),p);
  }
 }
 g.putImageData(im,0,0);ctx.save();ctx.globalAlpha=(view==='both'&&!residual)?(overlay?.68:.82):1;ctx.imageSmoothingEnabled=true;ctx.drawImage(tmp,x,y,w,h);ctx.restore();
}
function drawCalibration(d,project,rect){
 if(!calibration||calMode==='off')return;
 if(calSource!==source){calData=calibration.build(d,M.chartToZ,M.zToChart,typeof bottcherInverse==='function'?bottcherInverse:null);calSource=source;}
 if(!calData)return;const [x,y,w,h]=rect;
 ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
 const convert=p=>{const st=M.toST(d,...p),s=nodeSide(st);return allow(s)?{p:project(p,st,s),s}:null;};
 const draw=(a,b,ink)=>{const p=convert(a),q=convert(b);if(p&&q&&p.s===q.s)line(p.p,q.p,ink,1,.85);};
 if(calMode!=='rays')for(const contour of calData.contours)for(const [a,b] of contour.segments)draw(a,b,'#72f087');
 if(calMode!=='circles')for(const ray of calData.rays)for(const part of ray.paths)for(let i=1;i<part.length;i++)draw(part[i-1],part[i],'#ffcf76');
 ctx.restore();
 label('G = 2^k · '+calData.contours.length+' levels · '+calData.rays.length+'/'+calData.attempted+' rays visible',x+w/2,y+13,10,'center','#e4f3d8');
}
function cutResult(d){if(cutPoints.length!==2)return null;if(cutCache?.source===source&&cutCache.points===cutPoints&&cutCache.tail===sensitivityTail&&cutCache.settings===cutSettings)return cutCache.result;
 const result=D.joinedCut(d,cutPoints,sensitivityTail,cutSettings);cutCache={source,points:cutPoints,tail:sensitivityTail,settings:cutSettings,result};return result;}
function effectiveTrace(d,i){if(cutMode)return cutResult(d)?.points??[];
 const ps=dualPins[i],cached=magnetCache[i];
 if(cached&&cached.source===source&&cached.pins===ps&&cached.mode===magnet)return cached.trace;
 const pts=magnet==='off'?D.trace(ps):D.magnetic(d,ps,magnet,magnet==='potential'&&calibration?potentialImage(d):null);
 magnetCache[i]={source,pins:ps,mode:magnet,trace:pts};return pts;
}
function original(d,w,h){
 const x=5,y=40,W=w-10,H=h-75;
 const green=traceField==='potential'&&calibration?potentialImage(d):null;
 ctx.drawImage(green?.image??d.image,x,y,W,H);box(x,y,W,H);drawCalibration(d,p=>[x+p[0]*W,y+p[1]*H],[x,y,W,H]);
 if(cutMode){
  const result=cutResult(d),project=p=>[x+p.x*W,y+p.y*H];
  if(cutPoints.length===2)path(cutPoints.map(project),'#72f09a',2.5);
  if(result){path(result.points.slice(1).map(project),'#60a5fa',2.2);const ref=(y)=>({y,x:cutPoints[1].x+(y-cutPoints[1].y)*(cutPoints[1].x-cutPoints[0].x)/(cutPoints[1].y-cutPoints[0].y)});path([cutPoints[1],ref(result.points.at(-1).y)].map(project),'#72f09a',1,.65,[3,4]);const last=result.points.at(-1);dot(project(last),'#60a5fa',3);
   
   label('Angular distortion RMS '+(result.rms===null?'—':(result.rms*180/Math.PI).toFixed(3)+'°')+' · '+(result.manual?'manual':'automatic'),w/2,h-30,10);
   label(traceField==='potential'?'Green launch · second point is shared':'Drag blue sensitivity above fixed green joint',w/2,h-15,10);
  }else label(cutPoints.length===0?'Tap midpoint between the two big dummies':cutPoints.length===1?'Tap UPWARD at the end of the straightest dummy':'Launch too horizontal · adjust second point',w/2,h-15,11);
  for(const p of cutPoints)dot(project(p),'#72f09a',4);if(cutPoints.length===2){ctx.strokeStyle='#60a5fa';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...project(cutPoints[1]),6,0,2*Math.PI);ctx.stroke();}return;
 }
 if(dual){
  for(let i=0;i<(splitCrack?1:2);i++){const pp=effectiveTrace(d,i),c=i?'#c084fc':'#60a5fa';path(pp.map(p=>[x+p.x*W,y+p.y*H]),c,2.1);for(const p of D.trace(dualPins[i]))dot([x+p.x*W,y+p.y*H],c,4);if(pp.length){const p=pp.at(-1);dot([x+p.x*W,y+p.y*H],'#fbbf24',3)}}
  if(splitCrack&&dualPins[0].length>1){const pp=effectiveTrace(d,0),off=.20;for(const sign of [-1,1])path(pp.map(p=>[x+Math.max(0,Math.min(1,p.x+sign*off))*W,y+p.y*H]),sign<0?'#60a5fa':'#c084fc',1,.6,[4,4]);}
  label(splitCrack?'Central crack · '+dualPins[0].length+' anchors · '+(magnet==='off'?'free':'magnetic'):'Trace '+(dualSide?'RIGHT':'LEFT')+' · '+dualPins[0].length+' / '+dualPins[1].length+' anchors',w/2,h-15,11);
  if(green)label('Green potential · '+Math.round(100*green.coverage)+'% resolved exterior',w/2,h-31,10);return;
 }
 const pts=Array.from(d.axis,(a,j)=>[x+a*W,y+(j+.5)/d.axis.length*H]);
 if(d.manual){
  const p=d.trace.map(p=>[x+p.x*W,y+p.y*H]);path(p,'#f8d56c',2.5);
  line([p[0][0],y],p[0],'#f8d56c',1,.45,[3,5]);line(p.at(-1),[p.at(-1)[0],y+H],'#f8d56c',1,.45,[3,5]);
 }else{path(pts,'#f8d56c',2,1,[5,3]);for(let j=0;j<pts.length;j+=32)dot(pts[j],'#f8d56c',2.2);}
 for(const p of pins)dot([x+p.x*W,y+p.y*H],'#ffb44d',4);
 if(d.alphaGuided&&!d.manual&&!green){const xx=x+d.alphaColumn*W;line([xx,y],[xx,y+H],'#5ee8d7',1,.65,[3,5]);label('α recurrence · '+((d.a+d.angleSpan*(d.alphaColumn-.5))*180/Math.PI).toFixed(1)+'° candidate',w/2,h-31,10);}
 if(green)label('Green potential · '+Math.round(100*green.coverage)+'% resolved exterior',w/2,h-30,10);
 label(d.manual?'Manual trace · '+pins.length+' anchors · dashed = extension':'Tap to trace freely · automatic candidate only',w/2,h-15,11);
}
function unfolded(d,stage,w,h){
 const rect=[5,40,w-10,h-75],[x,y,W,H]=rect,T=d.angleSpan*Math.max(...Array.from(d.axis,a=>Math.max(a,1-a))),S=d.logSpan,gap=stage==='families'?.045:0;
 const project=p=>[x+W*(.5+(p.t/T)*(1-gap*2)/2+Math.sign(p.t)*gap),y+H*p.s/S];
 if(view!=='stems')raster(d,rect,(u,v)=>{const t=(u-.5-Math.sign(u-.5)*gap)/(1-gap*2)*2*T;if(gap&&Math.abs(u-.5)<gap)return [];return [{side:t<0?0:1,xy:M.fromST(d,v*S,t)}]});
 if(stage==='families')drawRidges(d,project);drawCalibration(d,(p,st)=>project(st),rect);
 line([x+W/2,y],[x+W/2,y+H],'#f8d56c',1,.9,[4,4]);box(x,y,W,H);
 label(stage==='families'?'Left family   |   Right family':'Straightened valley · original scalar field',w/2,h-18,11);
}
function joinedView(d,stage,w,h){
 const overlay=stage==='residual'||(stage==='connect'&&comparisonOverlay),o=options(stage,overlay),rect=[8,49,w-16,h-91],[x,y,W,H]=rect;
 const n=d.normalization,sp=d.logSpan,scale=o.normalize&&n.valid?n.ratio:{s:1,t:1};
 const extS=Math.max(sp,sp*scale.s),extT=d.angleSpan*Math.max(1,scale.t),isReflect=o.reflect&&!overlay;
 const s0=isReflect?-extS:-extS,s1=isReflect?extS:Math.max(.06*extS,sp-n.seam),t0=overlay||o.conjugate?0:-extT,t1=extT;
 const p2=(p,s)=>{const q=M.joined(d,p,s,o);return [x+W*(q.s-s0)/(s1-s0),y+H*(t1-q.t)/(t1-t0)]};
 if(view!=='stems'||stage==='residual')raster(d,rect,(u,v)=>{
  const p={s:s0+(s1-s0)*u,t:t1-(t1-t0)*v},vals=[];
  for(let s=0;s<2;s++){const q=M.inverseJoined(d,p,s,o);if(nodeSide(q)!==s)continue;vals.push({side:s,xy:M.fromST(d,q.s,q.t)})}return vals;
 },!isReflect&&o.conjugate,stage==='residual');
 if(stage!=='residual'){drawRidges(d,p2);drawCalibration(d,(p,st,s)=>p2(st,s),rect);}
 const seamX=x+W*(0-s0)/(s1-s0);if(seamX>=x&&seamX<=x+W)line([seamX,y],[seamX,y+H],'#e9d78f',1,.8,[4,4]);
 const axisY=y+H*t1/(t1-t0);if(axisY>=y&&axisY<=y+H)line([x,axisY],[x+W,axisY],'#c8d7cd',1,.45,[4,4]);
 if(stage==='connect'&&showLinks){
  matches??=M.correspondence(d);for(const h of matches.hits.slice(0,48)){const a=stNode(d,h.from),b=stNode(d,h.to),l=nodeSide(a),r=nodeSide(b);if(!allow(l)||!allow(r))continue;const p=p2(a,l),q=p2(b,r);line(p,q,'#f3da84',.85,.34,[3,3]);dot(p,color[l],1.7);dot(q,color[r],1.7)}
 }
 box(x,y,W,H);
 label(isReflect?'Right family ← seam → Left family':'Common inward cascade coordinate',w/2,40,11);
 if(stage==='connect'){matches??=M.correspondence(d);label(matches.hits.length+' return candidates · '+matches.checked+' nodes checked',w/2,h-24,11);label('Dashed links: image within 2.1 ridge-grid pixels',w/2,h-10,10)}
 else if(stage==='residual'){delta??=M.residual(d);label('RMS '+(delta.rms===null?'unresolved':(100*delta.rms).toFixed(1)+'%')+' · coverage '+Math.round(delta.coverage*100)+'%',w/2,h-24,11);label('Green = close · red = different · dark = unavailable',w/2,h-10,10)}
 else if(stage==='normalize')label(n.valid?'Measured scales: along '+n.ratio.s.toFixed(3)+' · across '+n.ratio.t.toFixed(3):'Insufficient structure for normalization',w/2,h-16,11);
 else label(stage==='conjugate'?'Conjugation uses the conjugate stem frame':'Cascade reflection reverses the depth coordinate',w/2,h-16,11);
}
function gammaView(d,w,h){
 gamma??=M.gamma(d.c);delta??=M.residual(d);
 label('Successive normalized return-map residuals',w/2,42,12);
 const rowH=Math.min(48,(h-126)/Math.max(1,gamma.length));
 for(let i=0;i<gamma.length;i++){const g=gamma[i],yy=68+i*rowH;label('Return '+g.n+' → '+2*g.n,9,yy,11,'left');label(g.ratio===null?'unresolved':g.ratio.toFixed(5),w-9,yy,12,'right');label('Shape residual '+(g.shapeError===null?'—':(100*g.shapeError).toFixed(1)+'%')+' · coverage '+Math.round(100*g.coverage)+'%',9,yy+15,10,'left','#97afad')}
 label('Exploratory ratios; no gamma fitted to the stems.',w/2,h-36,11);
 label('Not an eigenvalue identification or geometric proof.',w/2,h-20,10,'center','#a6b8b6');
}
function dualView(d,stage,w,h){
 const green=calibration?potentialImage(d):null,field=traceField==='potential'?'potential':'sensitivity',cols=['#60a5fa','#c084fc'];
 const width=d.angleSpan*(cutMode?cutSettings.width:.20),frames=[D.frame(d,effectiveTrace(d,0),width),D.frame(d,effectiveTrace(d,splitCrack?0:1),width)];if(frames.some(f=>!f)){label(cutMode?'Define a valid upward launch at Find axis':splitCrack?'Mark at least two points on the central crack':'Mark at least two points on EACH axis',w/2,58,11);label('Back → Find axis · trace the valley',w/2,75,11);return;}
 const [a,b]=frames,top=60,H=Math.max(20,h-154),bottom=top+H;
 const ps=frames.map((f,i)=>D.placement(f,i,{scale:placements[i].scale,shift:placements[i].shift*width,gap:joinGap*Math.max(a.length,b.length)}));
 const minX=-ps[0].length-ps[0].gap/2,maxX=ps[1].length+ps[1].gap/2,extent=maxX-minX;
 const minY=Math.min(...ps.map(p=>p.shift+(splitCrack?0:-width))),maxY=Math.max(...ps.map(p=>p.shift+width));
 const fit=cutMode?D.chartFit(minX,maxX,minY,maxY,w-28,H):null;
 const sx=x=>fit?14+fit.left+(x-minX)*fit.scale:14+(x-minX)/extent*(w-28),sy=y=>fit?top+fit.top+(maxY-y)*fit.scale:top+(maxY-y)/(maxY-minY)*H,seam=sx(0);
 const rasterTop=fit?top+fit.top:top,rasterH=fit?fit.height:H;
 // The same longitudinal and transverse units are used on both sides.
 // Independent raster strips end at a seam, without overlapping any pixels.
 const pal=field==='potential'?green?.image:d.image,pg=pal?.getContext('2d'),pixels=pg?.getImageData(0,0,pal.width,pal.height).data;
 function color(q){if(!q||!pixels)return null;const [x,y]=q,k=4*(Math.min(pal.height-1,Math.floor(y*pal.height))*pal.width+Math.min(pal.width-1,Math.floor(x*pal.width)));return pixels.subarray(k,k+4)}
 for(let side=0;side<2;side++){
  const f=frames[side],p=ps[side],lo=side?p.gap/2:-p.gap/2-p.length,hi=side?p.gap/2+p.length:-p.gap/2,x=sx(lo),W=Math.max(1,sx(hi)-x),tmp=document.createElement('canvas');tmp.width=Math.max(1,Math.round(W));tmp.height=Math.max(1,Math.round(rasterH));const g=tmp.getContext('2d'),im=g.createImageData(tmp.width,tmp.height);
  for(let j=0;j<tmp.height;j++)for(let i=0;i<tmp.width;i++){const u=lo+(i+.5)/tmp.width*(hi-lo),v=maxY-(j+.5)/tmp.height*(maxY-minY),t=v-p.shift;if(splitCrack&&t<0)continue;const q=D.displayToSource(f,p,u,v,splitCrack?(side===0?!dualParity:dualParity):(side===1&&dualParity),splitCrack?1:0),c=color(q);if(c)im.data.set(c,4*(j*tmp.width+i))}
  g.putImageData(im,0,0);ctx.drawImage(tmp,x,rasterTop,W,rasterH);box(x,sy(p.shift+width),W,sy(p.shift+(splitCrack?0:-width))-sy(p.shift+width));const yy=sy(p.shift),outer=side?x+W:x,inner=side?x:x+W;line([outer,yy],[inner,yy],cols[side],2);const dir=side?-1:1;line([inner-dir*7,yy-5],[inner,yy],cols[side],2);line([inner-dir*7,yy+5],[inner,yy],cols[side],2);
  label(side?'Right ← inward':'Left → inward',x+W/2,rasterTop-8,10,'center',cols[side],W);
 }
 line([seam,top],[seam,bottom],'#fbbf24',1,.8,[3,4]);if(joinGap===0&&placements[0].shift===placements[1].shift)dot([seam,sy(ps[0].shift)],'#fbbf24',3);
 const A=D.endpoint(d,a,M.chartToZ,green),B=D.endpoint(d,b,M.chartToZ,green),gap=Math.hypot(A.z[0]-B.z[0],A.z[1]-B.z[1]),fmt=v=>v==null?'—':v.toPrecision(4);
 const testRatio=dualRatio*ps[0].scale/ps[1].scale,probeOpts={split:splitCrack,shift:ps[0].shift-ps[1].shift};
 const eS=D.compare(d,a,b,'sensitivity',green,dualParity,48,testRatio,probeOpts),eG=D.compare(d,a,b,'potential',green,dualParity,48,testRatio,probeOpts);
 label((splitCrack?'Shared cut endpoint (by construction)':'Source endpoint gap '+fmt(gap))+' · ratio '+testRatio.toFixed(3),w/2,bottom+15,10);
 label('S endpoints '+fmt(A.sensitivity)+' / '+fmt(B.sensitivity)+' · log₂G '+fmt(A.potential)+' / '+fmt(B.potential),w/2,bottom+30,10);
 label('S RMS '+fmt(eS?.rms)+' · paired '+Math.round(100*(eS?.coverage??0))+'%',w/2,bottom+45,10);
 label('log₂G RMS '+fmt(eG?.rms)+' · paired '+Math.round(100*(eG?.coverage??0))+'%',w/2,bottom+59,10);
 if(stage==='residual'){const e=field==='potential'?eG:eS;if(e){const t=document.createElement('canvas');t.width=t.height=e.N;const g=t.getContext('2d'),im=g.createImageData(e.N,e.N);let max=0;for(const v of e.values)if(Number.isFinite(v))max=Math.max(max,Math.abs(v));for(let i=0;i<e.values.length;i++){const v=e.values[i];if(!Number.isFinite(v))continue;const k=max?Math.sqrt(Math.abs(v)/max):0;im.data.set([Math.round(40+215*k),Math.round(180-120*k),Math.round(135-80*k),255],i*4)}g.putImageData(im,0,0);const size=Math.min(w*.24,48);ctx.drawImage(t,2,bottom+63,size,Math.min(size,h-bottom-64));}}
 label(cutMode?'Open Result viewer to inspect and test connections':'Paired RMS at chosen scale/shift · no forced match',w/2,h-8,10,'center','#fbbf24');
}
function render(stage,w,h){
 layoutWidth=w;label(dual?(stage==='anchor'?(cutMode?'Cut-through axis':'Trace two independent axes'):stage==='residual'?'Dual field comparison':stage==='gamma'?'Gamma · original return map':'Independent inward cascades'):labels[stage],w/2,17,14,'center','#f1f4ed');
 if(!data||error){label(error||'Field not ready',w/2,49,11);label('Original Julia view retained',w/2,65,10);return}
 const d=data;
 label((traceField==='potential'&&(dual||stage==='anchor')?'Green potential':d.sourceName)+' · '+d.W+' × '+d.H+' · '+d.maxIt+' it',w/2,32,10,'center','#a8bfba');
 ctx.save();ctx.beginPath();ctx.rect(0,35,w,Math.max(1,h-35));ctx.clip();
 if(stage==='anchor')original(d,w,h);else if(dual&&stage!=='gamma')dualView(d,stage,w,h);else if(stage==='unwrap'||stage==='families')unfolded(d,stage,w,h);else if(stage==='gamma')gammaView(d,w,h);else joinedView(d,stage,w,h);
 ctx.restore();
 if(!dual&&!d.resolved&&!d.manual&&stage!=='gamma')label('Weak axis contrast — guide at Find axis',w/2,48,10,'center','#f8d56c');
}
function tick(){
 const status=window.birthExpeditionStatus?.(),stage=status?.actionStage,active=status?.mode==='corn-valley-reconstruction',on=active&&M.stages.includes(stage)&&!status.stepPending&&!document.getElementById('cfg')?.classList.contains('on');
 if(window.cornOuterMode&&active&&window.CornPhysicalAnchors){
 const P=window.CornPhysicalAnchors,clean=document.body.classList.contains('clean-view'),b=viewer.getBoundingClientRect(),toolbar=document.getElementById('tools')?.getBoundingClientRect(),left=clean?8:Math.max(8,(toolbar?.right||b.left)-b.left+8),rect={x:b.left+left,y:b.top+8,w:Math.max(120,b.width-left-8),h:Math.max(120,b.height-16)};
 document.body.classList.remove('corn-reconstruction-observer');canvas.style.display=controls.style.display='none';
 const ready=!status.stepPending&&!document.getElementById('cfg')?.classList.contains('on');
 if(ready&&['radial-fit',...M.stages].includes(stage)){
 if(F.settled())P.capture(status);
 if(P.fit()&&(['radial-fit','anchor','unwrap'].includes(stage)||!P.model())){window.CornOuterViewer?.hide();P.show(status,rect,clean);}
 else if(P.model()&&M.stages.includes(stage)){P.hide();window.CornOuterViewer?.show(typeof base!=='undefined'?base:null,stage,rect,clean);}
 }else{P.hide();window.CornOuterViewer?.hide();}
 requestAnimationFrame(tick);return;
 }
 if(!active){window.CornPhysicalAnchors?.reset();if(source||key)reset();activeStage='';window.CornOuterViewer?.clear();}
 document.body.classList.toggle('corn-reconstruction-observer',!!on);
 canvas.style.display=on?'block':'none';if(!on)controls.style.display='none';
 if(!on){window.CornOuterViewer?.hide();paintKey='';requestAnimationFrame(tick);return}
 if(activeStage!==stage){activeStage=stage;transformOverride=null;if(window.cornPotentialMode&&!calOverride)calMode=stage==='anchor'?'off':'both';dirty()}
 canvas.style.pointerEvents=stage==='anchor'&&!document.body.classList.contains('clean-view')?'auto':'none';canvas.style.touchAction=stage==='anchor'?'none':'auto';
 const f=status.cornFrame,b=viewer.getBoundingClientRect(),w=Math.max(1,Math.round(b.width)),h=Math.max(1,Math.round(b.height)),dpr=Math.min(2,window.devicePixelRatio||1),cfg=F.cfg;
 const nextKey=[f.parameter.re,f.camera.w,window.cornPotentialMode?base?.a:0,window.cornPotentialMode?base?.logOuter:0,window.cornPotentialMode?base?.logSpan:0,cfg.mode,cfg.palette,cfg.logDomain,cfg.polar,cfg.logPolar,cfg.bottcher,cfg.iter,cfg.radius,cfg.contours,cfg.contourLevels,cfg.contourOpacity,cfg.contourColor].join(':');
 if(nextKey!==key){try{const next=capture(f.alphaMagnitude),old=source;
 const geometryChanged=!nativeSource||[next.c,next.a,next.angleSpan,next.logOuter,next.logSpan,next.maxIt].some((v,i)=>v!==[nativeSource.c,nativeSource.a,nativeSource.angleSpan,nativeSource.logOuter,nativeSource.logSpan,nativeSource.maxIt][i]);
 if(!nativeSource&&window.cornPotentialMode&&!window.cornOuterMode){wide=true;traceField='potential';dual=!!D;cutMode=!!D;splitCrack=!!D;}
 nativeSource=next;if(geometryChanged)wideSource=null;
 source=wide?(wideSource??=sampleContext(next)):next;
 if(old&&geometryChanged){sensitivityTail=sensitivityTail.map(p=>M.zToChart(source,M.chartToZ(old,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));cutPoints=cutPoints.map(p=>M.zToChart(source,M.chartToZ(old,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));cutHistory=[];dualPins=dualPins.map(ps=>ps.map(p=>M.zToChart(source,M.chartToZ(old,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y})));dualHistory=[];pins=pins.map(p=>M.zToChart(source,M.chartToZ(old,p.x,p.y))).filter(p=>p&&p.every(v=>v>=0&&v<=1)).map(([x,y])=>({x,y}));pinHistory=[];}
 key=nextKey;if(!window.cornOuterMode)rebuild()}catch(e){error=e.message;data=null;paintKey='';if(!F.settled()||e.message.startsWith('Waiting for')){requestAnimationFrame(tick);return}key=nextKey}}
 const clean=document.body.classList.contains('clean-view');canvas.style.zIndex=clean?'2301':'3';
 const toolbar=document.getElementById('tools'),tr=toolbar?.getBoundingClientRect(),end=document.getElementById('birth-end-expedition'),er=end?.getBoundingClientRect(),desktop=document.getElementById('desktop-expedition-actions'),dr=desktop?.getBoundingClientRect();
 const visible=el=>el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>0;
 const left=clean?8:Math.max(8,visible(toolbar)?Math.ceil(tr.right-b.left)+8:0,visible(end)?Math.ceil(er.right-b.left)+8:0);
 let top=clean?8:Math.max(8,visible(desktop)?Math.ceil(dr.bottom-b.top)+8:0);
 const pw=Math.max(1,w-left-8);
 if(window.cornOuterMode&&window.CornOuterViewer&&nativeSource){canvas.style.display='none';controls.style.display='none';nativeSource.radius=cfg.radius||2;window.CornOuterViewer.show(nativeSource,stage,{x:b.left+left,y:b.top+top,w:pw,h:Math.max(1,h-top-8)},clean);requestAnimationFrame(tick);return;}
 window.CornOuterViewer?.hide();
 if(clean)controls.style.display='none';
 if(!clean){
  viewBtn.hidden=!['families','reflect','conjugate','normalize','connect'].includes(stage);sideBtn.hidden=!['families','reflect','conjugate','normalize','connect'].includes(stage);trBtn.hidden=!['reflect','conjugate','normalize','connect'].includes(stage);linksBtn.hidden=stage!=='connect';layoutBtn.hidden=stage!=='connect';clearBtn.hidden=stage!=='anchor';axisLabel.hidden=stage!=='anchor';filterLabel.hidden=stage!=='families';
  syncControls(stage);
 inspectorBtn.hidden=!dual||!window.CornResultInspector||stage==='anchor';cutBtn.hidden=!D||stage!=='anchor';cutBtn.textContent=cutMode?'Cut-through: on':'Cut-through';cutConfig.hidden=!cutMode||stage==='gamma';dualBtn.hidden=cutMode||!D||stage!=='anchor';dualBtn.textContent=dual?'Dual axes':'Single axis';magnetBtn.hidden=cutMode||!dual||stage!=='anchor';magnetBtn.textContent=magnet==='off'?'Magnet off':magnet==='potential'?'Magnet G':'Magnet S';splitBtn.hidden=cutMode||!dual||stage!=='anchor';splitBtn.textContent=splitCrack?'Split crack':'Two traces';alignBtn.hidden=!dual||stage==='anchor'||stage==='gamma';alignBtn.textContent='Align sides';axisPick.hidden=!dual||splitCrack||stage!=='anchor';axisPick.textContent=dualSide?'Trace right':'Trace left';parityBtn.hidden=!dual||stage==='anchor'||stage==='gamma';parityBtn.textContent=dualParity?'Parity reversed':'Parity direct';ratioBtn.hidden=!dual||stage==='anchor'||stage==='gamma';ratioBtn.textContent='Ratio '+dualRatio.toFixed(3);fieldBtn.hidden=stage!=='anchor'&&(!dual||stage==='gamma');wideBtn.hidden=undoBtn.hidden=stage!=='anchor';fieldBtn.textContent=traceField==='potential'?'Green potential':'Sensitivity';wideBtn.textContent=wide?'Fitted view':'Wider context';undoBtn.textContent='Undo dot';undoBtn.disabled=cutMode?!cutHistory.length:dual?!dualHistory.length:!pinHistory.length;axisLabel.hidden=dual||stage!=='anchor'||pins.length>0;if(dual){clearBtn.disabled=cutMode?!cutPoints.length:!dualPins[dualSide].length;viewBtn.hidden=sideBtn.hidden=trBtn.hidden=linksBtn.hidden=layoutBtn.hidden=filterLabel.hidden=true;}
 calBtn.hidden=(!window.cornPotentialMode&&stage!=='anchor')||['gamma','residual'].includes(stage);calBtn.textContent='Calibration: '+calMode;
  for(const el of controls.children)el.style.display=el.hidden?'none':el.tagName==='LABEL'?'flex':'';
  if([...controls.children].some(el=>!el.hidden)){
   controls.style.display='flex';controls.style.left=b.left+left+'px';controls.style.top=b.top+top+'px';controls.style.width=pw+'px';top+=Math.ceil(controls.getBoundingClientRect().height)+5;
  }else controls.style.display='none';
 }
 const ph=Math.max(1,h-top-8),p=[key,stage,w,h,dpr,left,top,revision].join(':');
 canvas.style.left=b.left+'px';canvas.style.top=b.top+'px';canvas.style.width=w+'px';canvas.style.height=h+'px';
 canvas.dataset.plotBounds=JSON.stringify({left:b.left+left,top:b.top+top,right:b.left+left+pw,bottom:b.top+top+ph});
 rawRect=stage==='anchor'?{x:left+5,y:top+40,w:pw-10,h:ph-75}:null;canvas.dataset.cutMode=String(cutMode);canvas.dataset.cutPoints=String(cutPoints.length);canvas.dataset.cutJoint=JSON.stringify(cutPoints[1]??null);canvas.dataset.sensitivityTail=String(sensitivityTail.length);canvas.dataset.cutDistortion=String(cutMode&&data?cutResult(data)?.rms??'':'');canvas.dataset.splitCrack=String(splitCrack);canvas.dataset.magnet=magnet;canvas.dataset.dualMode=String(dual);canvas.dataset.dualPins=dualPins.map(p=>p.length).join(',');canvas.dataset.pins=String(dual?dualPins[0].length+dualPins[1].length:pins.length);canvas.dataset.traceField=traceField;canvas.dataset.manualTrace=String(!!data?.manual);canvas.dataset.wideContext=String(wide);
 canvas.dataset.stage=stage;canvas.dataset.resolved=String(!!data&&!error);canvas.dataset.axisResolved=String(!!data?.resolved);canvas.dataset.sourceWidth=String(source?.W??0);canvas.dataset.sourceHeight=String(source?.H??0);canvas.dataset.ridgeNodes=String(data?.ridge.nodes.length??0);canvas.dataset.axisConfidence=String(data?.confidence??0);canvas.dataset.alphaGuided=String(!!data?.alphaGuided);canvas.dataset.alphaMagnitude=String(source?.alphaMagnitude??0);
 if(p!==paintKey){paintKey=p;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);if(data&&!error){ctx.fillStyle='#071319';ctx.fillRect(0,0,w,h)}else{ctx.fillStyle='#071319e8';ctx.fillRect(left,top,pw,Math.min(ph,78));}ctx.save();ctx.translate(left,top);ctx.beginPath();ctx.rect(0,0,pw,ph);ctx.clip();if(ph>=120&&pw>=120)render(stage,pw,ph);else{layoutWidth=pw;label('Rotate for more room',pw/2,ph/2,11)}ctx.restore();canvas.dataset.renderedRevision=String(revision);canvas.dataset.renderedStage=stage;canvas.dataset.renderedView=view;canvas.dataset.renderedSide=side;canvas.dataset.renderedLayout=comparisonOverlay?'overlay':'joined';const o=options(stage);canvas.dataset.renderedTransform=o.reflect?(o.conjugate?'both':'reflect'):(o.conjugate?'conjugate':'none');}
 if(stage==='connect'&&dual&&!inspectorShown&&!clean&&data&&!error&&window.CornResultInspector){inspectorShown=true;inspectResult();}
 requestAnimationFrame(tick);
}requestAnimationFrame(tick);
let lrNative=null,lrSnapshot=null;
window.birthCornLRSource=()=>{if(!source||!data||error||!nativeSource)return null;if(lrNative!==nativeSource){lrSnapshot=sampleContext(nativeSource,true);lrNative=nativeSource;}return lrSnapshot;};
})();