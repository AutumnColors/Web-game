/* Native viewer state recall; scenarios execute in the expedition engine. */
(()=>{
'use strict';
const E=ScenarioEngine;
const capture=()=>({schemaVersion:1,config:clone(cfg),camera:{cx:view.cx,cy:view.cy,w:view.w,a:view.a}});
function restore(s){
 if(!s||s.schemaVersion!==1||!s.config||!FRACTALS.some(x=>x.v===s.config.fractal)||!s.camera||!['cx','cy','w','a'].every(k=>Number.isFinite(s.camera[k]))||s.camera.w<=0)throw Error('Invalid recall state');
 applyConfig({...clone(DEFAULTS),...clone(s.config)},{...s.camera});
}
function prepare(id){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return false;
 const s=E.scenarios.find(x=>x.id===id)||E.scenarios[0];
 const [re,im]=E.sample(s,0);
 if(!s.compositionClocks)window.CompositionClocks?.deactivate();
 if(!s.regeneration)window.Regeneration?.deactivate();
 if(!s.directional)window.DirectionalEvolution?.deactivate();
 if(!s.paired)window.TwoSidedCascade?.deactivate();
 if(s.directional){restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:"mandelbrot",mode:"escape",iter:1,returnMap:null},camera:{cx:-.875,cy:0,w:3.2,a:0}});window.DirectionalEvolution.activate();}else if(s.family==='henon'){const f=s.frames[0],c=clone(DEFAULTS);c.fractal='henon';c.mode='fhenonplus';c.henonZ={re:0,im:0};c.henonView='both';c.henonTime=0;c.iter=f.iterations;c.fk.henon={c:{re,im},memory:f.memory,w:{re:0,im:0}};restore({schemaVersion:1,config:c,camera:{cx:f.fixed[0],cy:f.fixed[1],w:f.width,a:0}});}else if(s.family==='joukowski'){const f=s.frames[0],c=clone(DEFAULTS);c.fractal='joukowski';c.mode=s.baseLayer;c.iter=f.iterations;c.depth=0;c.polar=c.logPolar=c.bottcher=false;c.fk.joukowski={n:1,c:{re,im}};restore({schemaVersion:1,config:c,camera:{cx:f.fixed[0],cy:f.fixed[1],w:f.width,a:f.cameraAngle}});}else if(s.frames){const f=s.frames[0];restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'julia',juliaPower:2,...(s.signatureView?{signature:f,mode:'escape'}:{mode:s.baseLayer||'ridges'}),iter:f.iterations,radius:2,stopMode:'outward',returnMap:null,seed:{re,im}},camera:{cx:f.fixed[0],cy:f.fixed[1],w:f.width,a:f.cameraAngle??(s.id==="real-signature"?Math.PI:0)}});}else if(s.family==='composition')restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'composition',mode:'fdominance',iter:1,relativeBranch:0,returnMap:null},camera:{cx:0,cy:0,w:5,a:0}});else restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'julia',juliaPower:2,mode:'sens',iter:96,returnMap:null,seed:{re,im}},camera:{cx:0,cy:0,w:3.5,a:0}});
 if(s.paired)window.TwoSidedCascade.activate();
 if(s.regeneration)window.Regeneration.activate();
 if(s.compositionClocks)window.CompositionClocks.activate();
 document.getElementById('cfg').classList.remove('on');
 if(!window.birthSelectExpedition('scenario-two-three'))return false;
 const prepared=window.birthSaveInitialCheckpoint({scenarioId:s.id});if(prepared)window.birthCaptureEntryView?.();return prepared;
}
const key='universal-lab-recall-v1';
function save(){try{localStorage.setItem(key,JSON.stringify(capture()));FractalLab.toast('Viewer state saved.');}catch(e){FractalLab.toast(e.message);}}
function load(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return;try{restore(JSON.parse(localStorage.getItem(key)));window.birthClearInitialCheckpoint?.();FractalLab.toast('Viewer state recalled.');}catch(e){FractalLab.toast(e.message);}}
window.LabRecall={capture,restore,prepare,save,load};
// Optional measurement panel in the native viewer, kept collapsed until opened.
const mem=document.createElement('details');mem.id='henon-memory-diagnostics';mem.hidden=true;
mem.style.cssText='position:fixed;top:calc(var(--viewer-top,0px) + 8px);right:8px;z-index:1100;max-width:min(74vw,300px);padding:8px;background:#101624ed;border:1px solid #73869c;border-radius:8px;color:#eef5fb;font:12px system-ui';
const summary=document.createElement('summary');summary.textContent='Memory measurements';summary.style.cursor='pointer';
const readout=document.createElement('div');readout.style.cssText='margin-top:7px;line-height:1.5';mem.append(summary,readout);document.body.append(mem);
let last='';
function syncMemory(){
 const c=window.FractalLab?.cfg,show=c?.fractal==='henon'&&!c.clean&&!document.getElementById('cfg').classList.contains('on')&&!window.birthFullCleanView?.();
 mem.hidden=!show;if(!show||!mem.open)return;
 const p=FamilyKernels.normalized('henon',c.fk.henon),steps=Math.max(1,Math.min(96,c.iter||48)),key=JSON.stringify([p,steps]);
 if(key===last)return;last=key;
 const m=FamilyKernels.kernel.henonSliceMetrics([p.c.re,p.c.im],p.memory,[p.w.re,p.w.im],steps);
 const fmt=v=>Number.isFinite(v)?v.toPrecision(4):'—',pct=v=>Number.isFinite(v)?(100*v).toFixed(1)+'%':'—';
 readout.replaceChildren();
 for(const txt of ['a = '+p.memory+' · volume factor '+fmt(p.memory*p.memory),'Mean |ΔG+|: '+fmt(m.meanAbsoluteDelta),'Future escape detected: '+pct(m.futureEscapeFraction)+' (baseline '+pct(m.baselineEscapeFraction)+')','Changed escape detection: '+pct(m.changedEscapeFraction),'One-step separation for Δw=0.2: '+fmt(m.pairSeparation),m.samples+' present-slice fixed-window probes · '+steps+' steps · zero is unresolved']){
  const row=document.createElement('div');row.textContent=txt;readout.append(row);
 }
}
mem.addEventListener('toggle',syncMemory);setInterval(syncMemory,300);

const initial=new URLSearchParams(location.search).get('scenario');
if(E.scenarios.some(s=>s.id===initial))prepare(initial);
})();
