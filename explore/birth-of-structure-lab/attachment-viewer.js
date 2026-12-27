/* Attachment Finder panel: every satellite attachment of the selected component for one period multiplier.
   Mathematics: shared/universality/attachment-finder.js in a worker. This file only draws and navigates. */
window.AttachmentViewer=(()=>{
'use strict';
let state=null;
const colors={selected:'#ffd166',ray:'#94d9e5',child:'#b8e8c9',root:'#ffb464',center:'#66ebbf'};
function stop(){
 if(!state)return;
 AttachmentClient.cancel();JuliaAlbumMarkers.setComputed(null);state=null;needDraw=true;
}
const found=()=>state?.result?.results?.filter(r=>r.attachment)||[];
function draw(g,spots){
 if(!state?.result||cfg.fractal==='julia')return;
 const project=c=>spots(c.re,c.im)[0];
 g.save();g.lineJoin='round';g.shadowColor='#000';g.shadowBlur=2;
 function line(points,color,width){g.strokeStyle=color;g.lineWidth=width;g.beginPath();points.forEach((c,i)=>{const p=project(c);if(i)g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);});g.stroke();}
 const list=found().slice().sort((a,b)=>Number(a.selected)-Number(b.selected));
 for(const r of list){
  line(r.ray,r.selected?colors.selected:colors.ray,r.selected?2.6:1.3);
  if(r.childRay)line(r.childRay,r.selected?colors.selected:colors.child,r.selected?2.2:1.1);
 }
 for(const r of list){
  const a=project(r.attachment);g.lineWidth=2;
  g.beginPath();g.arc(a.x,a.y,r.selected?5:3.5,0,2*Math.PI);g.strokeStyle=colors.root;g.stroke();
  if(r.childCenter){const p=project(r.childCenter);g.beginPath();g.arc(p.x,p.y,r.selected?4.5:3,0,2*Math.PI);g.fillStyle=colors.center;g.fill();}
 }
 const p=project(state.result.parent.center);g.beginPath();g.arc(p.x,p.y,4,0,2*Math.PI);g.fillStyle='#fff';g.fill();
 g.restore();
}
function markers(){
 return found().flatMap(r=>[{...r.attachment,kind:'bifurcation',label:r.rotation.k+'/'+r.rotation.m},...(r.childCenter?[{...r.childCenter,kind:'superstable',label:'P'+r.childPeriod}]:[])]);
}
const node=(tag,text,attributes={})=>{const e=document.createElement(tag);if(text)e.textContent=text;for(const [k,v] of Object.entries(attributes))e.setAttribute(k,v);return e;};
const button=(text,fn)=>{const b=node('button',text,{type:'button'});b.onclick=fn;return b;};
const canvasTop=()=>document.getElementById('c').getBoundingClientRect().top;
function goTo(r){
 cancelSpatialCameraMotion();
 const w=Math.max(1e-12,9*r.childRadius),panel=document.getElementById('unified-panel').getBoundingClientRect(),top=canvasTop();
 // keep the bulb in the part of the map above the panel
 const hidden=Math.max(0,(innerHeight-panel.top)/2),up=panel.top>top+120?hidden*w/innerWidth:0;
 applyConfig(clone(cfg),{...view,cx:r.childCenter.re,cy:r.childCenter.im-up,w,a:0});
 setMandelbrotPin(r.childCenter);
}
function row(r,d){
 const box=node('details','',{'data-attachment':r.id}),angles=r.external?.angles;
 const lift=d>2?' · lift '+(r.lift+1):'';
 box.append(node('summary',(r.selected?'★ ':'')+r.rotation.k+'/'+r.rotation.m+lift+' → period '+r.childPeriod+(r.status==='verified'?'':' · '+r.status)));
 const table=()=>{const t=node('table');return {t,cell(k,v){const tr=node('tr');tr.append(node('th',k),node('td',v));t.append(tr);}};};
 const c=x=>PathViewer.coordinate(x,10),main=table();
 if(r.reason)main.cell('Stopped',r.reason);
 if(r.attachment)main.cell('Attachment',c(r.attachment));
 if(r.childCenter)main.cell('Center',c(r.childCenter));
 main.cell('External rays',angles?angles.join(' and '):r.external?.reason||'Not available');
 box.append(main.t);
 if(r.childCenter){
  const actions=node('div','',{class:'path-row'});
  const go=button('Go to center',()=>goTo(r)),julia=button('Julia set',()=>{const p={...r.childCenter};window.LabPlaces?.leave(p);window.closeViewerPanel();applyConfig({...clone(cfg),fractal:'julia',mode:'escape',juliaPower:d,seed:p});});
  go.dataset.go='';julia.dataset.julia='';actions.append(go,julia);
  // the Lab's parameter-ray tracer exists for z² + c only and takes denominators up to 10⁶
  if(d===2&&angles?.every(a=>Number(a.split('/')[1])<=1e6))actions.append(button('Draw rays',()=>{try{const shown=ParameterRays.results().length;if(shown+2>12)throw Error('Clear some rays in Navigation first (maximum 12).');angles.forEach(a=>ParameterRays.send(a));needDraw=true;FractalLab.toast('Rays '+angles.join(' and '));}catch(e){FractalLab.toast(e.message);}}));
  box.append(actions);
 }
 const proof=table(),more=node('details');more.append(node('summary','▸ Evidence'));
 if(r.selected&&r.selection)proof.cell('Path choice',r.selection.reason);
 if(r.residuals)proof.cell('Residuals','cycle '+r.residuals.cycle.toExponential(1)+', multiplier '+r.residuals.multiplier.toExponential(1)+(r.residuals.center===undefined?'':', center '+r.residuals.center.toExponential(1)));
 if(r.evidence)proof.cell('Check',r.evidence.text);
 if(r.external?.evidence)proof.cell('Ray source',r.external.evidence);
 more.append(proof.t);if(proof.t.rows.length)box.append(more);
 return box;
}
function mount(root,d,back){
 stop();const s=state={d,result:null};
 root.innerHTML=`
  <div class="path-row"><button data-path-back>‹ Path Finder</button></div>
  <small data-start-info role="status"></small>
  <label>Period multiplication<input data-multiplier type="number" inputmode="numeric" min="2" max="4096" step="1"></label>
  <div class="path-row"><button data-find>Find attachments</button><button data-cancel hidden>Cancel</button></div>
  <small data-status role="status"></small>
  <div class="attachment-list" data-results></div>`;
 const q=id=>root.querySelector('[data-'+id+']'),input=q('multiplier'),status=t=>{q('status').textContent=t;};
 input.value=PathViewer.multiplier;
 // What is selected now, and what a running search or the listed results belong to when that is something else.
 const name=()=>pin?'c = '+PathViewer.coordinate(pin):'main component';
 const describe=()=>{
  const now=PathViewer.startInput(d).key,other=s.start&&s.start.key!==now?(s.searching?'Searching from ':'Results are for ')+s.start.name+'. ':'';
  const text=other+(pin?'Selected '+name():'Main component. Tap a bulb to choose another.');
  if(q('start-info').textContent!==text)q('start-info').textContent=text;
 };
 describe();s.sync=describe;
 q('path-back').onclick=back;
 q('cancel').onclick=()=>AttachmentClient.cancel();
 q('find').onclick=async()=>{
  const m=PathViewer.parseMultiplier(input.value);
  if(!m){status('Enter a whole number from 2 to 4096.');return;}
  if(PathViewer.degree()!==d){window.closeViewerPanel();return;}
  PathViewer.multiplier=m;
  const {key,input:start}=PathViewer.startInput(d);              // read once, now: the search keeps this start
  s.start={key,name:name()};s.searching=true;input.disabled=true;describe();
  s.result=null;q('results').replaceChildren();JuliaAlbumMarkers.setComputed(null);needDraw=true;
  q('find').hidden=true;q('cancel').hidden=false;status('Calculating…');
  const result=await AttachmentClient.run('attachments',{...start,multiplier:m},{onProgress:p=>{if(state===s&&p.stage==='candidate')status(p.done+' of '+p.total);}});
  if(state!==s)return;
  if(PathViewer.degree()!==d){window.closeViewerPanel();return;}   // the family changed: discard
  s.searching=false;input.disabled=false;q('find').hidden=false;q('cancel').hidden=true;
  if(result.status!=='done')s.start=null;
  describe();
  if(result.status!=='done'){status(result.status==='cancelled'?'Cancelled.':result.reason);return;}
  s.result=result;
  const good=result.results.filter(r=>r.status==='verified').length;
  status('Period '+result.parent.period+' × '+m+': '+good+' of '+result.total+' verified, binary64.'+(result.selection.status==='selected'?' ★ is the Path Finder’s choice.':' No automatic choice: '+result.selection.reason)+(result.note?' '+result.note:''));
  q('results').append(...result.results.map(r=>row(r,d)));
  JuliaAlbumMarkers.setComputed(markers());needDraw=true;
 };
}
return {mount,stop,draw,sync:()=>state?.sync?.(),state:()=>state?.result||null};
})();
