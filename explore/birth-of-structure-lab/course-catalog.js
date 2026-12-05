/* Course catalog uses the same native Preview dock for Corn, and TutorialShell for
 * the Julia-to-logistic course. Corn variants share the fitted physical checkpoint,
 * not their incompatible editable reconstruction recipes. */
(()=>{
'use strict';
const F=window.FractalLab,root=document.getElementById('courseChoices');
const corn=[
 {title:'Corn Valley Reconstruction',variant:false},
 {title:'Potential Calibration',variant:true},
 {title:'Function Reconstruction',variant:'outer'}
];
let session=null,launching=false,revision=0;
const bar=document.createElement('div');bar.id='corn-course-status';bar.hidden=true;
bar.style.cssText='width:100%;display:none;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap;white-space:normal;font:12px system-ui';
bar.innerHTML='<output aria-live="polite"></output><button type="button" class="pill small" data-corn="prev">Previous expedition</button><button type="button" class="pill small" data-corn="next">Next expedition →</button>';
const preview=document.getElementById('birth-step-preview');
const previous=bar.querySelector('[data-corn=prev]'),next=bar.querySelector('[data-corn=next]');
function stop(){session=null;revision++;render();}
function render(){
 const status=window.birthExpeditionStatus?.(),valid=!!session&&status?.mode==='corn-valley-reconstruction'&&status.manualStep;
 if(session&&!launching&&!valid){session=null;revision++;}
 bar.hidden=!valid;bar.style.display=valid?'flex':'none';
 if(!valid){bar.remove();return;}
 if(bar.parentNode!==preview)preview.append(bar);
 const text='Corn Valley course · '+(session.part+1)+' / 3 · '+corn[session.part].title;
 if(bar.firstElementChild.textContent!==text)bar.firstElementChild.textContent=text;
 previous.hidden=!session.continuous||session.part===0;previous.disabled=launching||status.stepPending;
 next.hidden=!session.continuous||session.part===2;next.disabled=launching||status.stepPending||!status.limitReached||status.actionStage!=='gamma';
}
function tick(){render();setTimeout(tick,200);}tick();
async function launchCorn(part,continuous,transition=false){
 if(launching)return false;
 if(!transition&&(window.birthExpeditionActive?.()||window.birthRecordingActive?.())){F.toast('Stop the active expedition first');return false;}
 if(!corn[part])return false;
 launching=true;const token=++revision;
 try{
  if(transition){window.birthEndExpedition();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}
  if(token!==revision)return false;
  TutorialShell.stopActive();
  session={part,continuous};
  const ok=await window.birthCornPrepare('corn-valley-reconstruction','original',corn[part].variant);
  if(token!==revision)return false;
  if(!ok||!window.birthLaunchCheckpoint(false,true,part>0))throw Error('Could not open Corn checkpoint');
  return true;
 }catch(e){session=null;F.toast(e.message,5000);return false;}finally{launching=false;render();}
}
previous.onclick=()=>{if(session&&!previous.disabled)launchCorn(session.part-1,true,true);};
next.onclick=()=>{if(session&&!next.disabled)launchCorn(session.part+1,true,true);};
function card(title,subtitle,parts,launch){
 const d=document.createElement('details');d.className='opt';d.style.cssText='display:block;text-align:left';
 const label=document.createElement('summary');label.style.cssText='cursor:pointer;font-weight:650';label.textContent=title;d.append(label);
 const caption=document.createElement('small');caption.textContent=subtitle;d.append(caption);
 const play=document.createElement('button');play.type='button';play.className='pill';play.textContent='Play course';play.style.margin='8px 0';play.onclick=()=>launch(0,true);d.append(play);
 for(const [i,title] of parts.entries()){const b=document.createElement('button');b.type='button';b.className='opt';b.style.cssText='display:block;width:100%;margin:4px 0';b.textContent=(i+1)+' · '+title+' · Play independently';b.onclick=()=>launch(i,false);d.append(b);}
 root.append(d);return d;
}
const first=card('01 · Deriving the Logistic Map from the Basilica','2 expeditions · shared golden-ratio checkpoint',CourseItinerary.logistic.parts.map(p=>p.title),(i,all)=>{stop();BasilicaLogisticTutorial.start(i,all);});
first.open=true;
card('02 · Corn Valley','3 expeditions · successive studies of the same fitted physical valley; traces are variant-specific',corn.map(p=>p.title),launchCorn);
window.CourseCatalog={launchCorn,stop,status:()=>session?{...session}:null};
})();
