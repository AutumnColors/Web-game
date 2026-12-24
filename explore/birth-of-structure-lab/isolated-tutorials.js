/* A separate browsing context keeps all tutorial state out of FractalLab. */
(()=>{
'use strict';
const catalog=document.getElementById('tutorialChoices');
const dialog=document.createElement('dialog');
dialog.id='isolated-tutorial';dialog.setAttribute('aria-label','Standalone laboratory');
dialog.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:0;margin:0;background:#08121a;color:white;overflow:hidden';
dialog.innerHTML='<div style="height:100%;display:flex;flex-direction:column"><header style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #344650"><strong>Laboratory · Universal Lab</strong><button class="pill" type="button">Close laboratory ✕</button></header><iframe title="Independent laboratory widgets" style="border:0;width:100%;flex:1;min-height:0"></iframe></div>';
document.body.append(dialog);
const frame=dialog.querySelector('iframe'),close=dialog.querySelector('button');
close.onclick=()=>dialog.close();
dialog.addEventListener('close',()=>frame.removeAttribute('src'));
catalog.addEventListener('click',e=>{
 const link=e.target.closest('a');if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 e.preventDefault();
 openLab(link.href);
});
function openLab(url){
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.TutorialShell?.activeDock()){window.FractalLab.toast('Finish the active expedition before opening a laboratory');return;}
 frame.src=url;dialog.showModal();
}
let loading=false
window.openModularWorlds=async(view='modular')=>{
 if(loading||window.modularViewer)return
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()||window.TutorialShell?.activeDock()){window.FractalLab.toast('Finish the current expedition first');return}
 loading=true
 try{
  const {start}=await import('./modular-worlds.js?v=deviations1')
  start(view)
 }catch(error){console.error(error);window.FractalLab.toast('Could not load Modular Worlds')}
 finally{loading=false}
}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='close-lab-tutorial'&&dialog.open)dialog.close();});
const lab=new URLSearchParams(location.search).get("lab");
if(lab==="moonshine")openLab(document.getElementById("lattice-moonshine-entry").href);
if(["modular", "lattice", "echoes"].includes(lab))window.openModularWorlds(lab);
})();
