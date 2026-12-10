/* Native return-field experiment: finite critical-return renormalization, one camera. */
(()=>{
'use strict';
const ID='renormalization-stages',Shell=window.TutorialShell,F=window.FractalLab,U=window.UniversalityReturnField,Raster=window.FieldRaster;
const defaults={d:2,m:2,p:2,c:[-1.4011551893727354,0],levels:5};
function parseSystem(){const q=new URLSearchParams(location.search);if(!q.has('renorm'))return defaults;try{const v=JSON.parse(q.get('renorm'));if(![2,4,6,8].includes(v.d)||!Number.isInteger(v.m)||v.m<2||v.m>9||(v.d!==2&&v.m!==2)||!Number.isInteger(v.p)||v.p<1||v.p>1024||!Number.isInteger(v.levels)||v.levels<0||v.levels>9||v.p*v.m**v.levels>1024||!Array.isArray(v.c)||v.c.length!==2||!v.c.every(Number.isFinite))throw Error();return v;}catch{return null;}}
let system=parseSystem()||defaults;
let active=false,t=0,camera={cx:0,cy:0,w:2.5},job=0,worker=null,ready=false;
const stage=document.createElement('section');stage.id='renormalization-stages-view';stage.hidden=true;
stage.style.cssText='position:fixed;inset:var(--viewer-top,0px) 0 0;z-index:2202;background:#080e17;color:white;display:flex;flex-direction:column;gap:5px;padding:8px;overflow:hidden';
stage.innerHTML='<div style="display:flex;gap:6px;align-items:center"><button id="rsPrev">←</button><strong id="rsLabel" style="flex:1"></strong><button id="rsNext">→</button><button id="rsExit">Exit</button></div><input id="rsTime" aria-label="Renormalization time" type="range" min="0" max="24" value="0"><output id="rsAddress" style="font:12px monospace"></output><output id="rsFormula" style="font:12px monospace"></output><label style="display:flex;gap:8px;align-items:center;font:12px system-ui">Observer <input id="rsAngle" aria-label="Observation angle" type="range" min="-180" max="180" step="1" value="0" style="flex:1;min-width:0"><output id="rsAngleValue">0°</output></label><canvas id="rsCanvas" aria-label="Normalized return field" style="width:100%;min-height:0;flex:1;object-fit:contain;touch-action:none"></canvas>';
document.body.append(stage);
const dock=document.createElement('section');dock.id='rsDock';dock.hidden=true;dock.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap"><label>Coordinates <select id="rsCoordinates"><option value="cartesian">Cartesian</option><option value="canonical">Canonical · local</option></select></label><label>Component <select id="rsComponent"><option value="re">Real</option><option value="im">Imaginary</option><option value="combined">Combined contours</option></select></label><label>Layer <select id="rsLayer"><option value="signed">Signed field</option><option value="zero">Zero contours</option></select></label><button id="rsMinus">− zoom</button><button id="rsPlus">+ zoom</button><button id="rsReset">Reset</button></div><a href="../universality-machine/" style="color:#79d5c3">Choose D, m, p in Universality Machine ↗</a><output id="rsLegend" hidden><span style="color:#50dfcc">━ Real zero</span> · <span style="color:#f3aa57">━ Imaginary zero</span> · white: sampled overlap</output><output id="rsInfo"></output>';
document.body.append(dock);Shell.register(ID,dock,stop);
const style=document.createElement('style');style.textContent='#renormalization-stages-view[hidden]{display:none!important}#renormalization-stages-view button{background:#223047;color:white;border:1px solid #506176;border-radius:7px;padding:7px;min-height:36px}#rsTime{width:100%;accent-color:#5ce2c7}';document.head.append(style);
const $=id=>document.getElementById(id),cv=$('rsCanvas'),workerURL=new URL('renormalization-stages-worker.js',document.currentScript.src);
function size(){stage.style.bottom=dock.getBoundingClientRect().height+'px';}
new ResizeObserver(()=>{if(active)size()}).observe(dock);
function refresh(){if(!active)return;size();ready=false;const combined=$('rsComponent').value==='combined';$('rsLayer').disabled=combined;$('rsLegend').hidden=!combined;let n=Math.floor(t/4),k=t%4;const max=4*system.levels; $('rsAddress').textContent='D='+system.d+' · m='+system.m+' · p='+system.p+' · return '+(system.p*system.m**n*(k>=2?system.m:1));$('rsTime').max=max;
 $('rsLabel').textContent='Level '+n+' · '+['A Map','B Scale','C Compose','D Normalize'][k];
 $('rsFormula').textContent=['Gₙ(z)','Gₙ(aₙ z)','Gₙ^'+system.m+'(aₙ z)','Gₙ^'+system.m+'(aₙ z)/aₙ = Gₙ₊₁(z)'][k];
 $('rsTime').value=t;$('rsPrev').disabled=t===0;$('rsNext').disabled=t===max;
 const coordinates=$('rsCoordinates').value,angle=+$('rsAngle').value;$('rsAngleValue').textContent=angle+'°';
 let W=coordinates==='canonical'?Math.max(48,Math.min(112,Math.floor(112*Math.sqrt(64/Math.max(64,system.p*system.m**n*(k>=2?system.m:1)))))):280,H=Math.max(coordinates==='canonical'?48:140,Math.min(480,Math.round(W*cv.clientHeight/Math.max(1,cv.clientWidth))));cv.width=W;cv.height=H;
 worker?.terminate();worker=new Worker(workerURL);const j=++job;
 worker.onmessage=({data:d})=>{if(!active||j!==job)return;if(d.error){$('rsInfo').textContent=d.error;ready=true;return;}Raster.paint(cv,d.values,{style:combined?'contour-pair':$('rsLayer').value==='zero'?'gray':'signed',gain:.4});$('rsInfo').textContent='a = '+(k?U.complex.format(d.a,6):'—')+' · width '+camera.w.toPrecision(3)+(combined?' · zero contours':' · dark: zero or numeric guard');if(d.coverage!==null)$('rsInfo').textContent+=' · local inverse coverage '+(100*d.coverage).toFixed(1)+'% · mean |z−w| '+(d.deformation===null?'—':d.deformation.toPrecision(3))+' · unverified pixels masked';ready=true;};
 worker.onerror=e=>{$('rsInfo').textContent=e.message;};
 worker.postMessage({system,n,k,camera,W,H,component:$('rsComponent').value,layer:$('rsLayer').value,angle,coordinates});
}
function setTime(v){t=Math.max(0,Math.min(4*system.levels,v));refresh();}
$('rsPrev').onclick=()=>setTime(t-1);$('rsNext').onclick=()=>setTime(t+1);$('rsTime').oninput=e=>setTime(+e.target.value);
$('rsComponent').onchange=$('rsLayer').onchange=$('rsCoordinates').onchange=refresh;$('rsAngle').oninput=refresh;
function zoom(f){camera.w=Math.max(.05,Math.min(200,camera.w*f));refresh();}
$('rsPlus').onclick=()=>zoom(.7);$('rsMinus').onclick=()=>zoom(1/.7);$('rsReset').onclick=()=>{camera={cx:0,cy:0,w:2.5};refresh();};
let start=null;cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY];};cv.onpointerup=e=>{if(!start)return;let r=cv.getBoundingClientRect();camera.cx-=(e.clientX-start[0])*camera.w/r.width;camera.cy+=(e.clientY-start[1])*camera.w/r.width;start=null;refresh();};cv.onpointercancel=()=>start=null;cv.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.15:1/1.15);};
function startExperiment(){if(active)return;if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return;}Shell.activate(ID);window.birthClearInitialCheckpoint?.();active=true;stage.hidden=dock.hidden=false;document.getElementById('cfg').classList.remove('on');Shell.sync();refresh();}
function stop(){if(!active)return;active=false;worker?.terminate();worker=null;stage.hidden=dock.hidden=true;Shell.deactivate(ID);F.redraw();}
$('rsExit').onclick=()=>{stop();$('cfg').classList.add('on');};
$('renormalization-stages-entry').onclick=startExperiment;
if(new URLSearchParams(location.search).has('renorm'))window.addEventListener('load',()=>{if(parseSystem()){$('rsComponent').value='combined';startExperiment();}else F.toast('Invalid renormalization address');},{once:true});
window.RenormalizationStages={status:()=>({active,t,ready,system:{...system},component:$('rsComponent').value,angle:+$('rsAngle').value,coordinates:$('rsCoordinates').value,camera:{...camera}})};
})();
