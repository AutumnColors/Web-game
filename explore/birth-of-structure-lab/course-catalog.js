/* Course navigation composes the existing geometry tutorials without modifying their standalone controls. */
(()=>{
'use strict';
const F=window.FractalLab,root=document.getElementById('courseChoices');
const parts=[
 {title:'Hidden Geometry of the Basilica',api:()=>window.BasilicaTutorial,count:10},
 {title:'The Birth of Infinite Geometry',api:()=>window.InfiniteTutorial,count:8},
 {title:'The Geometry of Universality',api:()=>window.UniversalityTutorial,count:8}
];
let session=null,launching=false;
const bar=document.createElement('div');bar.id='geometry-course-status';
bar.style.cssText='display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;font:12px system-ui;padding:4px';
bar.innerHTML='<span aria-live="polite"></span><button type="button" class="pill small" data-course="prev">Previous expedition</button><button type="button" class="pill small" data-course="next">Next expedition →</button>';
const previous=bar.querySelector('[data-course=prev]'),next=bar.querySelector('[data-course=next]');
function stop(){session=null;bar.remove();}
function render(){
 if(!session||launching)return;
 const p=parts[session.part],api=p.api();
 if(!api.active()){stop();return;}
 const dock=api.dock,select=dock.querySelector('.tutorial-jump'),step=Number(select.value);
 if(bar.parentNode!==dock){const actions=dock.querySelector('.tutorial-actions');dock.insertBefore(bar,actions||dock.firstChild);TutorialShell.sync();}
 bar.firstElementChild.textContent='Course · '+(session.part+1)+' / 3 · '+p.title;
 previous.hidden=session.part===0||step!==0;
 next.hidden=session.part===2||step!==p.count-1;
 previous.style.display=previous.hidden?'none':'';
 next.style.display=next.hidden?'none':'';
}
function tick(){render();setTimeout(tick,150);}tick();
async function launchGeometry(part,continuous,back=false){
 if(launching||!parts[part])return false;
 if(window.birthExpeditionActive?.()||window.birthRecordingActive?.()){F.toast('Stop the active expedition first');return false;}
 launching=true;stop();
 try{
  const api=parts[part].api();await api.start();
  if(!api.active())return false;
  if(back){const select=api.dock.querySelector('.tutorial-jump');select.value=String(parts[part].count-1);select.dispatchEvent(new Event('change',{bubbles:true}));}
  if(continuous)session={part,continuous};
  return true;
 }finally{launching=false;render();}
}
previous.onclick=()=>{if(session&&!previous.hidden)launchGeometry(session.part-1,true,true);};
next.onclick=()=>{if(session&&!next.hidden)launchGeometry(session.part+1,true);};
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
card('02 · Corn Valley','3 expeditions · Basilica geometry, infinite geometry and universality',parts.map(p=>p.title),launchGeometry);
window.CourseCatalog={launchGeometry,stop,status:()=>session?{...session}:null};
})();
