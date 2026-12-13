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
 if(s.directional){restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:"mandelbrot",mode:"escape",iter:1,returnMap:null},camera:{cx:-.875,cy:0,w:3.2,a:0}});window.DirectionalEvolution.activate();}else if(s.frames){const f=s.frames[0];restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'julia',juliaPower:2,mode:'ridges',iter:f.iterations,radius:2,stopMode:'outward',returnMap:null,seed:{re,im}},camera:{cx:f.fixed[0],cy:f.fixed[1],w:f.width,a:0}});}else if(s.family==='composition')restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'composition',mode:'fdominance',iter:1,relativeBranch:0,returnMap:null},camera:{cx:0,cy:0,w:5,a:0}});else restore({schemaVersion:1,config:{...clone(DEFAULTS),fractal:'julia',juliaPower:2,mode:'sens',iter:96,returnMap:null,seed:{re,im}},camera:{cx:0,cy:0,w:3.5,a:0}});
 if(s.paired)window.TwoSidedCascade.activate();
 if(s.regeneration)window.Regeneration.activate();
 if(s.compositionClocks)window.CompositionClocks.activate();
 document.getElementById('cfg').classList.remove('on');
 if(!window.birthSelectExpedition('scenario-two-three'))return false;
 return window.birthSaveInitialCheckpoint({scenarioId:s.id});
}
const key='universal-lab-recall-v1';
function save(){try{localStorage.setItem(key,JSON.stringify(capture()));FractalLab.toast('Viewer state saved.');}catch(e){FractalLab.toast(e.message);}}
function load(){if(window.birthExpeditionActive?.()||window.birthRecordingActive?.())return;try{restore(JSON.parse(localStorage.getItem(key)));window.birthClearInitialCheckpoint?.();FractalLab.toast('Viewer state recalled.');}catch(e){FractalLab.toast(e.message);}}
window.LabRecall={capture,restore,prepare,save,load};
const initial=new URLSearchParams(location.search).get('scenario');
if(E.scenarios.some(s=>s.id===initial))prepare(initial);
})();
