/* Native return-field experiment: finite critical-return renormalization, one camera. */
(()=>{
'use strict';
const ID='renormalization-stages',Shell=window.TutorialShell,F=window.FractalLab,U=window.UniversalityReturnField,Raster=window.FieldRaster;
const RF=window.UniversalityReturnFamily;
const defaults={d:2,m:2,p:2,c:[-1.4011551893727354,0],levels:5};
function parseSystem(){const q=new URLSearchParams(location.search);if(!q.has('renorm'))return defaults;try{const v=JSON.parse(q.get('renorm'));if(!v||typeof v!=='object'||(v.family!=='editable'&&(![2,4,6,8].includes(v.d)||(v.d!==2&&v.m!==2)))||!Number.isInteger(v.m)||v.m<2||v.m>9||!Number.isInteger(v.p)||v.p<1||v.p>1024||!Number.isInteger(v.levels)||v.levels<0||v.levels>9||RF.returnTime(v,v.levels)>1024||!Array.isArray(v.c)||v.c.length!==2||!v.c.every(Number.isFinite))throw Error();if(!RF.valid(v))throw Error();return v;}catch{return null;}}
let system=parseSystem()||defaults;
function galleryWidth(s){return Number.isFinite(s.viewWidth)&&s.viewWidth>=.05&&s.viewWidth<=200?s.viewWidth:2.5;}
let meshCamera={cx:0,cy:0,w:1.2};
let intrinsicCamera={cx:0,cy:0,w:4,fit:true},intrinsicData=null,sectorCamera={cx:0,cy:0,w:4,fit:true};
let active=false,t=0,camera={cx:0,cy:0,w:galleryWidth(system)},job=0,worker=null,ready=false;
const stage=document.createElement('section');stage.id='renormalization-stages-view';stage.hidden=true;
stage.style.cssText='position:fixed;inset:var(--viewer-top,0px) 0 0;z-index:2202;background:#080e17;color:white;display:flex;flex-direction:column;gap:5px;padding:8px;overflow:hidden';
stage.innerHTML='<div style="display:flex;gap:6px;align-items:center"><button id="rsPrev">←</button><strong id="rsLabel" style="flex:1"></strong><button id="rsNext">→</button><button id="rsExit">Exit</button></div><input id="rsTime" aria-label="Renormalization time" type="range" min="0" max="24" value="0"><output id="rsAddress" style="font:12px monospace"></output><output id="rsFormula" style="font:12px monospace"></output><label style="display:flex;gap:8px;align-items:center;font:12px system-ui">Observer <input id="rsAngle" aria-label="Observation angle" type="range" min="-180" max="180" step="1" value="0" style="flex:1;min-width:0"><output id="rsAngleValue">0°</output></label><canvas id="rsCanvas" aria-label="Normalized return field" style="width:100%;min-height:0;flex:1;object-fit:contain;touch-action:none"></canvas>';
document.body.append(stage);
const dock=document.createElement('section');dock.id='rsDock';dock.hidden=true;dock.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap"><label>View <select id="rsView"><option value="native">Coordinate-dependent</option><option value="mesh">Deformation mesh</option><option value="intrinsic">Intrinsic landmarks</option><option value="fundamental">Fundamental domain</option></select></label><label>Coordinates <select id="rsCoordinates"><option value="cartesian">Cartesian</option><option value="canonical">Canonical · local</option></select></label><label>Component <select id="rsComponent"><option value="re">Real</option><option value="im">Imaginary</option><option value="combined">Combined contours</option></select></label><label>Layer <select id="rsLayer"><option value="signed">Signed field</option><option value="zero">Zero contours</option></select></label><button id="rsMinus">− zoom</button><button id="rsPlus">+ zoom</button><button id="rsReset">Reset</button><button id="rsFit" hidden>Fit first shell</button></div><a href="../universality-machine/" style="color:#79d5c3">Choose D, m, p in Universality Machine ↗</a><details id="rsEditor"><summary>Edit starting polynomial</summary><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><label>Preset <select id="rsPreset"><option value="current">Current polynomial</option><option value="universal">g* · fixed-point approximation</option><option value="h">H · unstable eigenfunction</option><option value="mix">g* + εH</option><option value="custom">Custom example</option></select></label><label id="rsEpsilonRow" hidden>ε <input id="rsEpsilon" type="number" step="any" value="0.001" style="width:85px"></label><button id="rsLoadPreset">Load preset</button> <a href="../mathematical-atlas/#cat=functions" target="_blank" rel="noopener" style="color:#79d5c3">Functions in the Atlas ↗</a></div><output id="rsPresetNote" style="display:block;font-size:12px"></output><label for="rsCoefficients">Coefficients a₀, a₁, a₂, … (use re:im for complex coefficients; include zeroes)</label><textarea id="rsCoefficients" rows="3" spellcheck="false" style="width:100%;background:#0d1520;color:white;border:1px solid #506176;border-radius:6px;font:13px monospace"></textarea><div style="display:flex;flex-wrap:wrap;gap:6px"><label>Return multiplier m <input id="rsEditM" type="number" min="2" max="9" value="2" style="width:65px"></label><label>Base return p <input id="rsEditP" type="number" min="1" max="1024" value="1" style="width:70px"></label><label>Levels <input id="rsEditLevels" type="number" min="0" max="9" value="5" style="width:65px"></label><label>Normalization <select id="rsNormalization"><option value="return">Orbit of 0 · measured scale</option><option value="fixed">Fixed spatial scale</option></select></label><label id="rsScaleRow" hidden>Scale a <input id="rsScale" type="number" step="any" value="-0.39953528" style="width:110px"></label></div><p id="rsEditorNote">Edit any coefficient, then apply. No convergence is assumed.</p><button id="rsApply">Apply polynomial &amp; restart</button> <a id="rsReplayLink" hidden>Open this polynomial by link</a><output id="rsEditError" role="status"></output></details><output id="rsLegend" hidden><span style="color:#50dfcc">━ Real zero</span> · <span style="color:#f3aa57">━ Imaginary zero</span> · white: sampled overlap</output><output id="rsIntrinsicLegend" hidden><span style="color:#50dfcc">━ Re = 0 · ◆ zero</span> · <span style="color:#f3aa57">━ Im = 0 · + critical</span> · grid: r₁ units · dashed: shell · ring: cutoff</output><output id="rsInfo"></output><output id="rsProbe"></output>';
document.body.append(dock);Shell.register(ID,dock,stop);
const style=document.createElement('style');style.textContent='#renormalization-stages-view[hidden]{display:none!important}#renormalization-stages-view button{background:#223047;color:white;border:1px solid #506176;border-radius:7px;padding:7px;min-height:36px}#rsDock label[hidden],#renormalization-stages-view label[hidden],#rsDock button[hidden]{display:none!important}#rsTime{width:100%;accent-color:#5ce2c7}#rsPreset{max-width:100%;min-width:0}';document.head.append(style);
const $=id=>document.getElementById(id),cv=$('rsCanvas'),workerURL=new URL('renormalization-stages-worker.js?v=8',document.currentScript.src);
function denseCurrent(){
 if(system.family==='editable')return system.coefficients;
 if(system.family==='universal')return RF.denseEven(system.coefficients);
 if(system.family==='sine')return null;
 const a=Array.from({length:system.d+1},()=>[0,0]);a[0]=system.c.slice();a[system.d]=[1,0];return a;
}
const formatCoefficients=a=>a.map(([r,i])=>i?r+':'+i:String(r)).join(', ');
function normalizationUI(){
 const fixed=$('rsNormalization').value==='fixed';
 $('rsScaleRow').hidden=!fixed;
 $('rsEditorNote').textContent=fixed?'sₙ = aⁿ, s₀ = 1. Default a ≈ 1/α; set a = 1 for pure composition. Prescribed scaling is not evidence of universality.':'sₙ = P^N(0). A zero or divergent return cannot be normalized; switch to fixed scaling in that case.';
}
function syncEditor(){
 const a=denseCurrent();loadedGallery=system.title&&a?{title:system.title,viewWidth:system.viewWidth,coefficients:a}:null;$('rsPreset').value='current';$('rsEpsilonRow').hidden=true;$('rsPresetNote').textContent='';
 $('rsCoefficients').value=a?formatCoefficients(a):'';
 $('rsEditM').value=system.m;$('rsEditP').value=system.p;$('rsEditLevels').value=system.levels;
 $('rsNormalization').value=system.normalization||'return';$('rsScale').value=system.scale??-.39953528;
 $('rsEditError').textContent=a?'':'The sine map is not a finite polynomial. Load a polynomial preset to replace it.';
 normalizationUI();syncReplayLink();
}
function syncReplayLink(){
 $('rsReplayLink').hidden=system.family!=='editable';
 if(system.family==='editable')$('rsReplayLink').href='?'+new URLSearchParams({renorm:JSON.stringify(system)});
}
function hCoefficients(){return RF.denseEven(window.FamilyKernels.normalized('universality',{model:'unstable-h'}).imported.b);}
let presetJob=0,galleryEntries=[],galleryReady,loadedGallery=null;
function prepareGallery(){
 if(!galleryReady)galleryReady=import('../../shared/universality/polynomial-gallery.mjs').then(async G=>{
  galleryEntries=await G.loadGallery();G.addOptions($('rsPreset'),galleryEntries.filter(e=>!['h','g-star'].includes(e.id)));return G;
 }).catch(e=>{galleryReady=null;$('rsPresetNote').textContent='Gallery unavailable: '+e.message;});
 return galleryReady;
}
async function loadPreset(preset){
 const j=++presetJob;$('rsEditError').textContent='';
 try{
  if(preset==='current'){syncEditor();return true;}
  let a,normalization='return';loadedGallery=null;$('rsPresetNote').textContent='';
  if(preset.startsWith('gallery:')){
   const G=await prepareGallery();if(j!==presetJob||!active)return;
   const e=galleryEntries.find(x=>'gallery:'+x.id===preset);if(!G||!e)throw Error('Unknown gallery polynomial.');
   const suggested=G.replaySystem(e);loadedGallery=suggested;a=suggested.coefficients;normalization=suggested.normalization;
   $('rsEditLevels').value=suggested.levels;$('rsScale').value=suggested.scale??G.scale;
   $('rsPresetNote').textContent=e.formula+' · '+e.description;
  }
  else if(preset==='h'){a=hCoefficients();normalization='fixed';}
  else if(preset==='custom'){a=[[-1.4,0],[0,0],[1,0],[.03,0]];}
  else{
   const response=await fetch('../../shared/universality/classes.json');if(!response.ok)throw Error('Cannot load the universal polynomial dictionary.');
   const data=await response.json();if(j!==presetJob||!active)return;
   a=RF.denseEven(data.classes.find(c=>c.id==='real-doubling-2').function.coefficients.map(c=>c.value));
   if(preset==='mix'){
    const h=hCoefficients(),epsilon=Number($('rsEpsilon').value);
    if(!Number.isFinite(epsilon))throw Error('Enter a finite ε.');
    a=Array.from({length:Math.max(a.length,h.length)},(_,i)=>[(a[i]?.[0]||0)+epsilon*(h[i]?.[0]||0),(a[i]?.[1]||0)+epsilon*(h[i]?.[1]||0)]);
   }
  }
  if(j!==presetJob)return;
  $('rsCoefficients').value=formatCoefficients(a);$('rsEditM').value=2;$('rsEditP').value=1;
  $('rsNormalization').value=normalization;normalizationUI();return true;
 }catch(e){if(j===presetJob)$('rsEditError').textContent=e.message;}
}
function syncViewAvailability(){
 const custom=system.family==='editable',fixed=custom&&system.normalization==='fixed';
 let order=RF.localOrder(system);
 if(fixed&&system.coefficients[0].every(v=>v===0)&&order>1)order=order**RF.returnTime(system,Math.floor(t/4)+(t%4>=2?1:0));
 const sym=custom?RF.symmetry(system):null;
 const intrinsicAllowed=!fixed&&(!custom||system.d>0),fundamentalAllowed=intrinsicAllowed&&(!custom||sym.real||sym.order>1);
 $('rsView').querySelector('[value=intrinsic]').disabled=!intrinsicAllowed;
 $('rsView').querySelector('[value=fundamental]').disabled=!fundamentalAllowed;
 if($('rsView').selectedOptions[0].disabled)$('rsView').value='native';
 $('rsCoordinates').querySelector('[value=canonical]').disabled=custom&&order!==1&&order!==2;
 if($('rsCoordinates').selectedOptions[0].disabled)$('rsCoordinates').value='cartesian';
}
function applyPolynomial(){
 try{
  const coefficients=RF.parseCoefficients($('rsCoefficients').value);
  const candidate={family:'editable',coefficients,d:coefficients.length-1,m:Number($('rsEditM').value),p:Number($('rsEditP').value),levels:Number($('rsEditLevels').value),c:[0,0],normalization:$('rsNormalization').value};
  if(loadedGallery&&JSON.stringify(coefficients)===JSON.stringify(loadedGallery.coefficients)){candidate.title=loadedGallery.title;if(Number.isFinite(loadedGallery.viewWidth))candidate.viewWidth=loadedGallery.viewWidth;}
  if(candidate.normalization==='fixed')candidate.scale=Number($('rsScale').value);
  else if(coefficients[0][0]===0&&coefficients[0][1]===0)throw Error('P(0) = 0: measured return normalization would divide by zero. Choose fixed spatial scale.');
  if(!RF.valid(candidate)||!Number.isInteger(candidate.levels)||candidate.levels<0||candidate.levels>9||!Number.isFinite(RF.returnTime(candidate,candidate.levels))||RF.returnTime(candidate,candidate.levels)>1024)throw Error('Use m = 2–9, p ≥ 1, 0–9 levels, final return ≤ 1024, and fixed |a| between .05 and 2.');
  presetJob++;system=candidate;t=0;if(candidate.viewWidth)camera={cx:0,cy:0,w:galleryWidth(candidate)};$('rsEditError').textContent='';$('rsEditor').open=false;
  syncReplayLink();syncViewAvailability();refresh();
 }catch(e){$('rsEditError').textContent=e.message;}
}
$('rsPreset').onchange=()=>{presetJob++;$('rsEpsilonRow').hidden=$('rsPreset').value!=='mix';};
$('rsLoadPreset').onclick=()=>loadPreset($('rsPreset').value);
$('rsNormalization').onchange=normalizationUI;$('rsApply').onclick=applyPolynomial;
function size(){stage.style.bottom=dock.getBoundingClientRect().height+'px';}
new ResizeObserver(()=>{if(active)size()}).observe(dock);
function isFundamental(){return $('rsView').value==='fundamental';}
function isMesh(){return $('rsView').value==='mesh';}
function isIntrinsic(){return ['intrinsic','fundamental'].includes($('rsView').value);}
function currentCamera(){return isMesh()?meshCamera:isFundamental()?sectorCamera:isIntrinsic()?intrinsicCamera:camera;}
function drawLandmarks(d){
 const ctx=cv.getContext('2d'),{radius,roots,critical}=d,cam=currentCamera(),W=cv.width,H=cv.height,scale=W/cam.w;
 const xy=(x,y)=>[W/2+(x-cam.cx)*scale,H/2-(y-cam.cy)*scale];
 const grid=2**Math.ceil(Math.log2(cam.w/8));ctx.font='10px monospace';ctx.lineWidth=.6;ctx.save();if(d.sector){const [ox,oy]=xy(0,0);ctx.beginPath();ctx.moveTo(ox,oy);ctx.arc(ox,oy,scale*d.boundary/radius,-d.sector,0);ctx.closePath();ctx.clip();}ctx.globalAlpha=.45;
 for(let x=Math.ceil((cam.cx-cam.w/2)/grid)*grid;x<=cam.cx+cam.w/2;x+=grid){const [px]=xy(x,0);ctx.strokeStyle=x===0?'#465466':'#202b39';ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,H);ctx.stroke();ctx.fillStyle='#c7d2df';ctx.fillText(+x.toPrecision(3),px+2,H-4);}
 for(let y=Math.ceil((cam.cy-H/2/scale)/grid)*grid;y<=cam.cy+H/2/scale;y+=grid){const [,py]=xy(0,y);ctx.strokeStyle=y===0?'#465466':'#202b39';ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(W,py);ctx.stroke();ctx.fillStyle='#c7d2df';ctx.fillText(+y.toPrecision(3),3,py-2);}
 ctx.globalAlpha=1;const [ox,oy]=xy(0,0);ctx.strokeStyle='#8293a9';ctx.setLineDash([3,3]);ctx.beginPath();ctx.arc(ox,oy,scale,d.sector?-d.sector:0,d.sector?0:2*Math.PI);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#607987';ctx.lineWidth=.8;ctx.beginPath();ctx.arc(ox,oy,scale*d.boundary/radius,d.sector?-d.sector:0,d.sector?0:2*Math.PI);ctx.stroke();
 ctx.restore();if(d.sector){ctx.strokeStyle='#607987';ctx.beginPath();ctx.moveTo(...xy(d.boundary/radius,0));ctx.lineTo(ox,oy);ctx.lineTo(...xy(d.boundary/radius*Math.cos(d.sector),d.boundary/radius*Math.sin(d.sector)));ctx.stroke();}
 for(const [points,color,root] of [[critical,'#f3aa57',false],[roots,'#5ce2c7',true]])for(const z of points){const [x,y]=xy(z.re/radius,z.im/radius);if(x<0||x>W||y<0||y>H)continue;ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.5;ctx.beginPath();if(root){ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.closePath();ctx.fill();}else{ctx.moveTo(x-4,y);ctx.lineTo(x+4,y);ctx.moveTo(x,y-4);ctx.lineTo(x,y+4);ctx.stroke();}}
}
// The input and image use the same labelled grid. At normalized stages the
// previous map is overlaid in gray; dust is a separate complex-valued image.
function drawMesh(d){
 const ctx=cv.getContext('2d'),W=cv.width,H=cv.height,cam=meshCamera;
 const portrait=W<H*1.2,cols=portrait?2:(d.comparison?3:2),rows=portrait&&d.comparison?2:1;
 const pad=8,pw=W/cols,ph=H/rows;
 ctx.fillStyle='#080e17';ctx.fillRect(0,0,W,H);
 ctx.font='12px system-ui';
 const panels=[{title:'Input material',key:'z',cx:cam.cx,cy:cam.cy,width:cam.w*1.12},
  {title:'Output · return '+d.iterations,key:'value',cx:0,cy:0,width:Math.max(3,cam.w*2)}];
 if(d.comparison)panels.push({title:'Dust · G'+d.effective+' − G'+(d.effective-1),key:'dust',cx:0,cy:0,width:Math.max(d.maxError*2.3,1e-14)});
 for(let index=0;index<panels.length;index++){
  const p=panels[index],wide=portrait&&index===2,px=wide?0:(index%cols)*pw,py=Math.floor(index/cols)*ph,bw=wide?W:pw,bh=ph;
  const x0=px+pad,y0=py+26,ww=bw-2*pad,hh=bh-44,extent=Math.min(ww,hh),scale=extent/p.width;
  if(!(extent>0))continue;
  const xy=z=>[x0+ww/2+(z.re-p.cx)*scale,y0+hh/2-(z.im-p.cy)*scale];
  ctx.fillStyle='#d8e5ef';ctx.fillText(p.title,px+pad,py+16,bw-2*pad);
  ctx.fillStyle='#8da2b4';ctx.fillText('span '+p.width.toPrecision(3)+(p.key==='dust'?' · auto magnified':''),px+pad,py+bh-7,bw-2*pad);
  ctx.save();ctx.beginPath();ctx.rect(x0,y0,ww,hh);ctx.clip();
  ctx.strokeStyle='#26394a';ctx.strokeRect(x0,y0,ww,hh);const [ox,oy]=xy(U.C(0));
  ctx.beginPath();ctx.moveTo(x0,oy);ctx.lineTo(x0+ww,oy);ctx.moveTo(ox,y0);ctx.lineTo(ox,y0+hh);ctx.stroke();
  function trace(key,ghost=false){
   for(const line of d.lines){ctx.beginPath();let open=false;
    for(const point of line.points){const z=point[key];if(!z){open=false;continue;}const [x,y]=xy(z);if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1e8||Math.abs(y)>1e8){open=false;continue;}if(open)ctx.lineTo(x,y);else ctx.moveTo(x,y);open=true;}
    ctx.strokeStyle=ghost?'#778491aa':line.axis?'#50dfcc':'#f3aa57';ctx.lineWidth=ghost?.8:1.1;ctx.stroke();
   }
  }
  if(p.key==='value'&&d.comparison)trace('old',true);
  trace(p.key);
  // One persistent central tracer exposes the critical value/displacement.
  const center=d.lines[4]?.points[32]?.[p.key];
  if(center){const [x,y]=xy(center);ctx.fillStyle='#ff82be';ctx.beginPath();ctx.arc(x,y,3,0,2*Math.PI);ctx.fill();}
  ctx.restore();
 }
}
function refresh(){if(!active)return;size();ready=false;syncViewAvailability();const intrinsic=isIntrinsic(),mesh=isMesh();$('rsFit').hidden=!intrinsic;for(const id of ['rsCoordinates','rsComponent','rsLayer'])$(id).parentElement.hidden=intrinsic||mesh;const combined=!intrinsic&&!mesh&&$('rsComponent').value==='combined';intrinsicData=null;$('rsProbe').textContent='';$('rsCoordinates').disabled=$('rsComponent').disabled=intrinsic;$('rsLayer').disabled=intrinsic||combined;$('rsLegend').hidden=!combined;$('rsIntrinsicLegend').hidden=!intrinsic;let n=Math.floor(t/4),k=t%4;const max=4*system.levels,N=window.UniversalityReturnFamily.returnTime(system,n),nextN=window.UniversalityReturnFamily.returnTime(system,n+1),fib=system.recurrence==='fibonacci'; const actualN=k>=2?nextN:N,custom=system.family==='editable',polyDegree=custom?system.d:system.family==='universal'?2*(system.coefficients.length-1):system.family==='sine'?null:system.d;
 const degreeText=polyDegree===null?'':polyDegree===0?' · degree 0':actualN===1?' · degree '+polyDegree:' · degree '+polyDegree+'^'+actualN+(polyDegree**actualN<=1e12?' = '+polyDegree**actualN:'');
 $('rsAddress').textContent=custom?(typeof system.title==='string'?system.title.slice(0,90):'P')+' · m='+system.m+' · p='+system.p+' · return '+actualN+degreeText:(system.family==='sine'?'Sine · ':system.family==='universal'?'Universal polynomial · ':'')+'D='+system.d+(fib?' · Fibonacci':' · m='+system.m+' · p='+system.p)+degreeText+' · return '+actualN;$('rsTime').max=max;
 $('rsLabel').textContent='Level '+n+' · '+['A Map','B Scale','C Compose','D Normalize'][k];
 $('rsFormula').textContent=(fib?['Gₙ(z) · N='+N,'Gₙ(aₙ z)','f^'+nextN+'(Dₙ₊₁ z)/Dₙ','f^'+nextN+'(Dₙ₊₁ z)/Dₙ₊₁ = Gₙ₊₁(z)']:['Gₙ(z)','Gₙ(aₙ z)','Gₙ^'+system.m+'(aₙ z)','Gₙ^'+system.m+'(aₙ z)/aₙ = Gₙ₊₁(z)'])[k];
 if(custom)$('rsFormula').textContent+=' · '+(system.normalization==='fixed'?'fixed a = '+system.scale:'measured return scale');
 $('rsTime').value=t;$('rsPrev').disabled=t===0;$('rsNext').disabled=t===max;
 const coordinates=intrinsic||mesh?'cartesian':$('rsCoordinates').value,angle=+$('rsAngle').value;$('rsAngleValue').textContent=angle+'°';
 let W=coordinates==='canonical'?Math.max(48,Math.min(112,Math.floor(112*Math.sqrt(64/Math.max(64,(k>=2?nextN:N)))))):custom?Math.max(48,Math.min(280,Math.floor(280*Math.sqrt(256/Math.max(256,actualN*Math.max(1,system.d)))))):280,H=Math.max(coordinates==='canonical'?48:140,Math.min(480,Math.round(W*cv.clientHeight/Math.max(1,cv.clientWidth))));if(mesh){W=Math.max(320,Math.round(cv.clientWidth));H=Math.max(240,Math.round(cv.clientHeight));}cv.width=W;cv.height=H;
 worker?.terminate();worker=new Worker(workerURL);const j=++job;
 worker.onmessage=({data:d})=>{if(!active||j!==job)return;if(d.error){cv.getContext('2d').clearRect(0,0,cv.width,cv.height);$('rsInfo').textContent=d.error;ready=true;return;}if(d.mesh){drawMesh(d);$('rsInfo').textContent='Input → output · '+d.valid+'/'+d.total+' resolved samples'+(d.comparison?' · dust RMS '+(d.rms===null?'unresolved':d.rms.toExponential(3))+' · max '+d.maxError.toExponential(3)+' · '+d.pairs+'/'+d.total+' pairs':d.comparisonError?' · '+d.comparisonError:' · dust appears after normalization')+(d.alpha?' · '+(system.normalization==='fixed'?'prescribed α':'measured α')+' = '+U.complex.format(d.alpha,7):'');$('rsProbe').textContent=d.comparison?'Gray = previous normalized image; colors = current image. Dust has independent magnification.':'Pink = center probe. Output clipped to the labeled viewport.';ready=true;return;}Raster.paint(cv,d.values,{style:intrinsic||combined?'contour-pair':$('rsLayer').value==='zero'?'gray':'signed',gain:.4});$('rsInfo').textContent='a = '+(k?U.complex.format(d.a,6):'—')+' · width '+camera.w.toPrecision(3)+(combined?' · zero contours':' · dark: zero or numeric guard');if(custom&&d.masked>0)$('rsInfo').textContent+=' · '+(100*d.masked).toFixed(1)+'% masked (numeric guard or unresolved)';if(d.coverage!==null)$('rsInfo').textContent+=' · local inverse coverage '+(100*d.coverage).toFixed(1)+'% · mean |z−w| '+(d.deformation===null?'—':d.deformation.toPrecision(3))+' · unverified pixels masked';if(intrinsic&&d.landmarks){intrinsicData=d.landmarks;currentCamera().w=d.landmarks.width;if(d.landmarks.sector){currentCamera().cx=d.landmarks.cx;currentCamera().cy=d.landmarks.cy;}drawLandmarks(intrinsicData);const {radius,secondRadius,boundary,checked,roots}=intrinsicData;$('rsInfo').textContent='r₁ = '+radius.toPrecision(6)+' · '+roots.length+(d.landmarks.sector?' sector zeros · '+(d.landmarks.sector*180/Math.PI).toFixed(1)+'° sector':' core zeros')+' · R/r₁ = '+(boundary/radius).toFixed(3)+(secondRadius?' · r₂/r₁ = '+(secondRadius/radius).toFixed(3):' · second shell unavailable')+(checked?(secondRadius?' · winding checks agree':' · polynomial has one shell'):' · provisional cutoff; shell count unresolved');}ready=true;};
 worker.onerror=e=>{ready=true;$('rsInfo').textContent=e.message;};
 worker.postMessage({system,n,k,camera:currentCamera(),W,H,intrinsic,fundamental:isFundamental(),component:$('rsComponent').value,layer:$('rsLayer').value,angle,coordinates,mesh});
}
function setTime(v){t=Math.max(0,Math.min(4*system.levels,v));refresh();}
$('rsPrev').onclick=()=>setTime(t-1);$('rsNext').onclick=()=>setTime(t+1);$('rsTime').oninput=e=>setTime(+e.target.value);
$('rsView').onchange=$('rsComponent').onchange=$('rsLayer').onchange=$('rsCoordinates').onchange=refresh;$('rsAngle').oninput=refresh;
function zoom(f){const cam=currentCamera();if(isIntrinsic())cam.fit=false;cam.w=Math.max(.05,Math.min(200,cam.w*f));refresh();}
$('rsFit').onclick=()=>{Object.assign(currentCamera(),{cx:0,cy:0,w:4,fit:true});refresh();};
$('rsPlus').onclick=()=>zoom(.7);$('rsMinus').onclick=()=>zoom(1/.7);$('rsReset').onclick=()=>{if(isIntrinsic())Object.assign(currentCamera(),{cx:0,cy:0,w:4,fit:true});else if(isMesh())meshCamera={cx:0,cy:0,w:1.2};else camera={cx:0,cy:0,w:galleryWidth(system)};refresh();};
let start=null;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY];};cv.onpointerup=e=>{if(!start)return;let r=cv.getBoundingClientRect();const cam=currentCamera();if(isIntrinsic()&&intrinsicData&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<5){const x=cam.cx+(e.clientX-r.left-r.width/2)*cam.w/r.width,y=cam.cy+(r.height/2-e.clientY+r.top)*cam.w/r.width;let nearest=null,best=14*cam.w/r.width;for(const [points,type] of [[intrinsicData.roots,'Zero'],[intrinsicData.critical,'Critical']])for(const z of points){const dist=Math.hypot(z.re/intrinsicData.radius-x,z.im/intrinsicData.radius-y);if(dist<best){best=dist;nearest={z,type};}}$('rsProbe').textContent=nearest?nearest.type+' · z/r = '+U.complex.format(U.complex.scale(nearest.z,1/intrinsicData.radius),5)+' · z = '+U.complex.format(nearest.z,5):'z/r = '+U.complex.format(U.C(x,y),5);start=null;return;}if(isIntrinsic())cam.fit=false;const dragWidth=isMesh()?Math.min(r.width/2,r.height/2):r.width;cam.cx-=(e.clientX-start[0])*cam.w/dragWidth;cam.cy+=(e.clientY-start[1])*cam.w/dragWidth;start=null;refresh();};cv.onpointercancel=()=>start=null;cv.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.15:1/1.15);};
function startExperiment(){if(active)return;if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return;}Shell.activate(ID);window.birthClearInitialCheckpoint?.();active=true;syncEditor();prepareGallery();stage.hidden=dock.hidden=false;document.getElementById('cfg').classList.remove('on');Shell.sync();refresh();}
function stop(){if(!active)return;active=false;presetJob++;worker?.terminate();worker=null;stage.hidden=dock.hidden=true;Shell.deactivate(ID);F.redraw();}
$('rsExit').onclick=()=>{stop();$('cfg').classList.add('on');};
$('renormalization-stages-entry').onclick=startExperiment;
const query=new URLSearchParams(location.search);
if(query.has('renorm')||query.has('renormEdit')||query.has('renormMesh'))window.addEventListener('load',async()=>{
 if(!parseSystem()){F.toast('Invalid renormalization address');return;}
 $('rsComponent').value='combined';if(query.has('renormMesh'))$('rsView').value='mesh';startExperiment();
 if(query.has('renormEdit')){$('rsEditor').open=true;const preset=query.get('renormEdit');if(['h','universal','mix','custom'].includes(preset)){$('rsPreset').value=preset;if(await loadPreset(preset))applyPolynomial();}}
},{once:true});
window.RenormalizationStages={status:()=>({active,t,ready,system:{...system},component:$('rsComponent').value,angle:+$('rsAngle').value,coordinates:$('rsCoordinates').value,view:$('rsView').value,intrinsicRadius:intrinsicData?.radius??null,intrinsicBoundary:intrinsicData?.boundary??null,intrinsicChecked:intrinsicData?.checked??false,sector:intrinsicData?.sector??null,camera:{...camera}})};
})();
