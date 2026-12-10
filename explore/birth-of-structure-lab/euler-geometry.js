/* Native Universal Lab expedition: shared return sampler, family kernel, raster and tutorial lifecycle. */
(()=>{
'use strict';
const ID='euler-three-perspectives',F=window.FractalLab,M=window.EulerGeometryMath,Shell=window.TutorialShell;
const url=new URL('euler-geometry-calibration.json',document.currentScript.src),workerURL=new URL('euler-geometry-worker.js',document.currentScript.src);
let data=null,active=false,worker=null,job=0,center=null,probe=null,frames={},frameKey='',loading=null,playing=false,timer=0;
const style=document.createElement('style');style.textContent=`
#euler-geometry-stage{position:fixed;inset:var(--viewer-top,0px) 0 0;z-index:2202;background:#080e17;color:#e6edf6;display:grid;grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:5px;padding:5px;overflow:hidden}
#euler-geometry-stage[hidden]{display:none!important}
#euler-geometry-stage figure{margin:0;min-height:0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
#euler-geometry-stage canvas{display:block;max-width:100%;max-height:calc(100% - 16px);object-fit:contain;aspect-ratio:1;cursor:crosshair;touch-action:manipulation}
#euler-geometry-stage figcaption{font:11px system-ui;text-align:center;color:#c1cbd9}
#euler-geometry-stage .pair{display:grid;grid-template-columns:1fr 1fr;min-height:0;gap:5px}
#euler-geometry-dock .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#euler-geometry-dock .row label{flex:1;min-width:0}#euler-geometry-dock select{min-width:0;max-width:100%;flex:1}
#euler-geometry-dock output{display:block;font:11px ui-monospace,monospace;overflow-wrap:anywhere;margin:3px 0;color:#bcd9d9}
`;document.head.append(style);
const stage=document.createElement('section');stage.id='euler-geometry-stage';stage.hidden=true;stage.innerHTML='<figure><canvas id="egOverview" aria-label="Global observation field"></canvas><figcaption>Global field · tap to choose center</figcaption></figure><div class="pair"><figure><canvas id="egCart" aria-label="Cartesian microscope"></canvas><figcaption>Cartesian · local geometry</figcaption></figure><figure><canvas id="egLog" aria-label="Euler microscope"></canvas><figcaption>Euler · log radius / angle</figcaption></figure></div>';document.body.append(stage);
const dock=document.createElement('section');dock.id='euler-geometry-dock';dock.hidden=true;dock.setAttribute('aria-label','Euler Geometry · Three Perspectives');dock.innerHTML=`
<div class="row"><strong style="flex:1">Euler Geometry · Three Perspectives</strong><button id="egExit" type="button">Exit</button></div>
<div class="row"><label>System <select id="egFamily" aria-label="System"></select></label><label>Level <select id="egLevel" aria-label="Level">${[3,4,5,6,7,8].map(n=>'<option'+(n===8?' selected':'')+'>'+n+'</option>').join('')}</select></label></div>
<label>Center <select id="egLandmark" aria-label="Computed landmark"></select></label>
<label>Radius <input id="egRadius" aria-label="Local radius" type="range" min="-4" max="-.2" value="-.65" step=".05"><span id="egRadiusLabel"></span></label>
<label>Evolution <input id="egTime" aria-label="Evolution iteration" type="range" min="0" max="256" value="256" step="1"><span id="egTimeLabel"></span></label><div class="row"><button id="egPrev" type="button">− Step</button><button id="egPlay" type="button">Play</button><button id="egNext" type="button">+ Step</button><button id="egReturn" type="button">Full return</button></div><div class="row"><label>Layer <select id="egLayer" aria-label="Shared observation layer">${Object.entries(M.layers).map(([id,l])=>'<option value="'+id+'">'+l.label+'</option>').join('')}</select></label><button id="egReset" type="button">Restore landmark</button></div>
<div class="row"><button id="egEulerStart" type="button">Euler start · t=0</button><label>Anchor <select id="egAnchor" aria-label="Euler anchor"><option value="">Choose</option>${M.anchors.map((a,i)=>'<option value="'+i+'">'+a.input+' → '+a.label+'</option>').join('')}</select></label></div><output id="egEquation">eⁱπ = −1 · H₀(w) = exp(w)</output><output id="egAnchors"></output><output id="egRead" aria-live="polite"></output><output id="egProbe"></output><details><summary>Selected orbit evolution</summary><canvas id="egTrace" width="320" height="100" style="width:100%;max-height:100px"></canvas><output id="egOrbit"></output></details><output id="egStatus"></output>
<details><summary>Measurement convention</summary><p>Hₜ(w)=fᵗ(d exp(w))/d, 0 ≤ t ≤ 2ⁿ, with measured halfway-orbit scale d and calibrated superstable parameter. All three panels display the selected observable of Hₜ in different coordinate charts. Relative sensitivity divides by H′(w*); undefined values are masked, not replaced. Magnitudes are natural logarithms; phase is in radians. Contours are display levels, not the Lab prominence ridge detector. Black marks the numerical guard |z|&gt;10. Very small residuals can be precision-limited.</p></details>`;
document.body.append(dock);Shell.register(ID,dock,stop);
const $=id=>document.getElementById(id),canvases={overview:$('egOverview'),cart:$('egCart'),log:$('egLog')};
function current(){const family=data.families[+$('egFamily').value],row=family.rows[+$('egLevel').value-1],radius=10**+$('egRadius').value,time=+$('egTime').value;return {family,row,radius,time,center,mode:$('egLayer').value};}
function size(){if(active)stage.style.bottom=dock.getBoundingClientRect().height+'px';}
new ResizeObserver(size).observe(dock);
function chooseLandmarks(){pause();const {row}=current();$('egTime').max=2**row.n;$('egTime').value=2**row.n;$('egLandmark').replaceChildren(...row.tips.map((t,i)=>new Option(t.label+' · '+t.x.toFixed(3)+', '+t.y.toFixed(3),i)));$('egLandmark').value=String(Math.max(0,row.tips.findIndex(t=>t.kind==='saddle')));restore();}
function restore(){$('egAnchor').value='';const {row}=current();center={...row.tips[+$('egLandmark').value]};probe=null;refresh();}
function draw(view){const f=frames[view];if(!f)return;const cv=canvases[view],s=current(),ctx=cv.getContext('2d');cv.width=cv.height=f.N;
 window.FieldRaster.paint(cv,f.values,{style:M.layers[s.mode].style,gain:.2});
 function marker(p,color){if(!p)return;const q=M.project(view,p,s.center,s.radius);if(!Number.isFinite(q.a+q.b)||q.a<0||q.a>1||q.b<0||q.b>1)return;ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(q.a*f.N,q.b*f.N,4,0,Math.PI*2);ctx.stroke();}
 if(view==='overview'){const q=M.project(view,s.center,s.center,s.radius);ctx.strokeStyle='#ffb15d';ctx.beginPath();ctx.ellipse(q.a*f.N,q.b*f.N,s.radius*f.N/3.5,s.radius*f.N/(2*Math.PI),0,0,Math.PI*2);ctx.stroke();marker(s.center,'#5ce2c7');
 for(const a of [...M.anchors,{...M.anchors[2],y:-Math.PI}]){
  const p=M.project(view,a,s.center,s.radius),x=p.a*f.N,y=Math.max(8,Math.min(f.N-8,p.b*f.N));
  ctx.fillStyle='#101820';ctx.fillRect(x-3,y-3,6,6);ctx.strokeStyle='#fff';ctx.strokeRect(x-3,y-3,6,6);
  ctx.font='11px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#101820';ctx.strokeText(a.input,x+6,y+4);ctx.fillStyle='#fff';ctx.fillText(a.input,x+6,y+4);
 }
 }
 marker(probe,'white');
}
function updateAnchors(s){const fmt=z=>z?window.UniversalityReturnField.complex.format({re:Math.abs(z.re)<1e-12?0:z.re,im:Math.abs(z.im)<1e-12?0:z.im},5):'outside guard';$('egEquation').textContent=s.time===0?'eⁱπ = −1 · H₀(w) = exp(w)':'eⁱπ = −1 at t=0 · Hₜ(w) = fᵗ(s exp(w))/s';$('egAnchors').textContent='t='+s.time+' · '+M.anchorValues(s.family,s.row,s.time).map(a=>a.input+' → '+fmt(a.value)).join('  |  ');}
function pause(){playing=false;clearTimeout(timer);$('egPlay').textContent='Play';}
function setTime(t){const n=2**current().row.n;$('egTime').value=Math.max(0,Math.min(n,t));refresh();}
function updateProbe(){const s=current(),p=probe||s.center;if(!p)return;const q=M.sample(s.family,s.row,p.x,p.y,s.time,s.mode.startsWith('logDerivative')),base=M.sample(s.family,s.row,s.center.x,s.center.y,s.time),value=M.observable(q,base,s.row,s.mode);
 $('egProbe').textContent=(probe?'Selected':'Center')+' w = '+p.x.toPrecision(7)+', '+p.y.toPrecision(7)+'i · '+M.layers[s.mode].label+' = '+(Number.isFinite(value)?value.toPrecision(7):'undefined / outside guard');
 $('egOrbit').textContent=q?'z_'+s.time+' = '+q.z.re.toPrecision(7)+' + '+q.z.im.toPrecision(7)+'i · log |H′| = '+q.log.toPrecision(7):'Numerical guard crossed';
 const cv=$('egTrace'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;ctx.fillStyle='#08121a';ctx.fillRect(0,0,W,H);
 const a=M.trace(s.family,s.row,p,s.time).filter(q=>Number.isFinite(q.log));if(!a.length)return;const lo=Math.min(...a.map(q=>q.log)),hi=Math.max(...a.map(q=>q.log));ctx.strokeStyle='#5ce2c7';ctx.beginPath();a.forEach((q,i)=>{const x=5+(W-10)*q.t/Math.max(1,2**s.row.n),y=H-5-(H-10)*(q.log-lo)/Math.max(1e-9,hi-lo);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.stroke();
}
$('egTime').oninput=()=>{pause();refresh()};$('egPrev').onclick=()=>{pause();setTime(current().time-1)};$('egNext').onclick=()=>{pause();setTime(current().time+1)};$('egReturn').onclick=()=>{pause();setTime(2**current().row.n)};$('egPlay').onclick=()=>{if(playing){pause();return;}playing=true;$('egPlay').textContent='Pause';setTime(current().time>=2**current().row.n?0:current().time+1);};
function refresh(){if(!active||!center)return;const s=current(),key=s.family.id+'/'+s.row.n+'/'+s.time+'/'+s.mode+'/'+s.center.x+'/'+s.center.y,overview=frameKey===key?frames.overview:null;frameKey=key;frames=overview?{overview}:{};worker?.terminate();worker=new Worker(workerURL);const j=++job;
 $('egRadiusLabel').textContent=s.radius.toPrecision(3);$('egTimeLabel').textContent=s.time+' / '+2**s.row.n;const m=M.measure(s.family,s.row,s.center,s.radius,s.time);
 $('egRead').textContent='w* = '+s.center.x.toFixed(6)+', '+s.center.y.toFixed(6)+'i · '+s.center.label+(m?' · winding '+m.winding.toFixed(3)+' · order '+m.order.toFixed(3):' · outside guard');
 updateAnchors(s);updateProbe();$('egStatus').textContent='Computing native return fields…';if(overview)draw('overview');
 worker.onmessage=({data:d})=>{if(!active||d.job!==job)return;frames[d.view]=d;canvases[d.view].dataset.layer=s.mode;draw(d.view);if(d.view==='log'){$('egStatus').textContent='Three views ready · '+M.layers[s.mode].label;if(playing)timer=setTimeout(()=>{if(!playing)return;const s=current();if(s.time>=2**s.row.n){pause();return;}setTime(s.time+1);},100);}};
 worker.onerror=e=>{$('egStatus').textContent='Renderer error: '+e.message;};
 worker.postMessage({...s,job:j,views:overview?['cart','log']:['overview','cart','log']});size();
}
for(const [view,cv] of Object.entries(canvases))cv.addEventListener('click',e=>{if(!active)return;const rect=cv.getBoundingClientRect(),s=current(),p=M.point(view,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height,s.center,s.radius);if(view==='overview'){const q=M.sample(s.family,s.row,p.x,p.y,s.time);if(!q){$('egStatus').textContent='Point outside numerical guard';return;}$('egAnchor').value='';center={...p,kind:'custom',label:'Free point'};probe=null;refresh();}else{probe=p;for(const v of Object.keys(canvases))draw(v);updateProbe();}});
$('egEulerStart').onclick=()=>{pause();$('egLayer').value='returnPhase';$('egAnchor').value='2';center={...M.anchors[2],kind:'anchor',label:'Euler identity'};probe=null;setTime(0);};
$('egAnchor').onchange=()=>{if($('egAnchor').value==='')return;pause();const a=M.anchors[+$('egAnchor').value];center={...a,kind:'anchor',label:'Euler anchor '+a.input};probe=null;refresh();};
$('egFamily').onchange=chooseLandmarks;$('egLevel').onchange=chooseLandmarks;$('egLandmark').onchange=restore;$('egReset').onclick=restore;$('egRadius').onchange=refresh;$('egLayer').onchange=refresh;$('egExit').onclick=()=>{stop();document.getElementById('cfg').classList.add('on');};
async function start(){if(active)return;if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the current expedition first');return;}try{loading??=fetch(url).then(r=>{if(!r.ok)throw Error('Calibration unavailable');return r.json()});data=await loading;}catch(e){loading=null;F.toast(e.message);return;}if(active)return;Shell.activate(ID);window.birthClearInitialCheckpoint?.();active=true;stage.hidden=dock.hidden=false;document.getElementById('cfg').classList.remove('on');$('egFamily').replaceChildren(...data.families.map((f,i)=>new Option(f.title,i)));chooseLandmarks();Shell.sync();size();}
function stop(){if(!active)return;pause();active=false;worker?.terminate();worker=null;frames={};frameKey='';stage.hidden=dock.hidden=true;Shell.deactivate(ID);F.redraw();}
window.EulerGeometry={start,stop,status:()=>({active,center,probe,time:active?current().time:null,ready:!!frames.log,views:Object.keys(frames)})};
$('euler-geometry-entry').addEventListener('click',start);
})();
