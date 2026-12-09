/* Native viewer adapter. No renderer or independent simulation. */
(()=>{
'use strict';
const E=ScenarioEngine;
const capture=()=>({schemaVersion:1,config:clone(cfg),camera:{cx:view.cx,cy:view.cy,w:view.w,a:view.a}});
function restore(s){
 if(!s||s.schemaVersion!==1||!s.config||!FRACTALS.some(x=>x.v===s.config.fractal)||!s.camera||!['cx','cy','w','a'].every(k=>Number.isFinite(s.camera[k]))||s.camera.w<=0)throw Error('Invalid recall state');
 applyConfig({...clone(DEFAULTS),...clone(s.config)},clone(s.camera));
}
window.LabRecall={capture,restore};
const initial=new URLSearchParams(location.search).get('scenario');
let scenario=E.scenarios.find(s=>s.id===initial)||E.scenarios[0], anchor=null, time=0, timer=null;
const dock=document.createElement('section');dock.id='native-recall-dock';dock.hidden=true;
dock.style.cssText='position:fixed;z-index:90;bottom:calc(12px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(94%,520px);padding:10px;background:#142332f5;border:1px solid #547783;border-radius:12px;color:#edf6ff;font:13px system-ui;box-sizing:border-box';
dock.innerHTML='<div style="display:flex;gap:8px;align-items:center"><strong style="flex:1">Expedition playback</strong><button data-close aria-label="Close recall">×</button></div><select data-route aria-label="Scenario route" style="max-width:100%"></select><div data-coordinate></div><input data-time type="range" min="0" max="1000" step="1" value="0" aria-label="Scenario timeline" style="width:100%"><div style="display:flex;gap:7px;flex-wrap:wrap"><button data-play>Play</button><button data-reset>Restart</button><button data-save>Save state</button><button data-load>Recall state</button><a href="../julia-album/" style="color:#9edbd2">Album</a></div><div data-note aria-live="polite"></div>';
document.body.append(dock);const get=k=>dock.querySelector('[data-'+k+']');
for(const s of E.scenarios){const o=document.createElement('option');o.value=s.id;o.textContent=s.title;get('route').append(o)}get('route').value=scenario.id;
function stop(){if(timer!==null)clearInterval(timer);timer=null;get('play').textContent='Play'}
function seek(t){time=Math.max(0,Math.min(1,t));const [re,im]=E.sample(scenario,time);
 // A fixed scenario baseline makes seeking deterministic. Native layer and camera can be changed while paused.
 const state=clone(anchor);if(scenario.family==='composition'){state.config.iter=re+1;}else state.config.seed={re,im};restore(state);get('time').value=Math.round(time*1000);get('coordinate').textContent=scenario.family==='composition'?'Dynamical time n = '+re:(time*100).toFixed(1)+'% · c = '+re.toFixed(8)+(im<0?' − ':' + ')+Math.abs(im).toFixed(8)+'i';
}
function startScenario(){stop();anchor={schemaVersion:1,config:{...clone(DEFAULTS),fractal:'julia',juliaPower:2,mode:'sens',iter:96,returnMap:null},camera:{cx:0,cy:0,w:3.5,a:0}};if(scenario.family==='composition'){anchor.config={...clone(DEFAULTS),fractal:'composition',mode:'fdominance',iter:1,relativeBranch:0,returnMap:null};anchor.camera={cx:0,cy:0,w:5,a:0};}document.getElementById('cfg').classList.remove('on');seek(0);}
function open(){dock.hidden=false;if(!anchor)get('note').textContent='Save or recall the current viewer, or press Play to start the journey.'}
get('route').onchange=()=>{scenario=E.scenarios.find(s=>s.id===get('route').value);startScenario()};
get('time').oninput=()=>{const target=Number(get('time').value)/1000;stop();if(!anchor)startScenario();seek(target)};
get('reset').onclick=startScenario;
get('play').onclick=()=>{if(timer!==null){stop();return}if(!anchor)startScenario();if(time>=1)seek(0);get('play').textContent='Pause';timer=setInterval(()=>{seek(time+(scenario.family==='composition'?2:.5)/E.duration(scenario));if(time>=1)stop()},500)};
get('close').onclick=()=>{stop();dock.hidden=true};
get('save').onclick=()=>{try{localStorage.setItem('universal-lab-recall-v1',JSON.stringify(capture()));get('note').textContent='State saved on this device.'}catch(e){get('note').textContent=e.message}};
get('load').onclick=()=>{stop();try{restore(JSON.parse(localStorage.getItem('universal-lab-recall-v1')));anchor=null;time=0;get('time').value=0;get('coordinate').textContent='Recalled viewer state';get('note').textContent='Saved state recalled.'}catch(e){get('note').textContent=e.message}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});window.addEventListener('pagehide',stop);
window.LabRecall.open=open;if(initial&&E.scenarios.some(s=>s.id===initial)){open();startScenario();}
})();
