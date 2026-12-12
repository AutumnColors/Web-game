/* Julia Album · Universality collection: browse the shared class registry (shared/universality/classes.json → returnClasses)
   and open the Universal Lab's Universality view with class, specimen, return level and coordinate mode.
   The album only browses: no fields are computed here; the convention check is a few scalar iterations. */
(()=>{
'use strict';
const U=window.UniversalityReturnField,$=id=>document.getElementById(id);
if(!U||!$('uniTab'))return;
const X=U.complex,LAB='../birth-of-structure-lab/';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const ready=fetch('../../shared/universality/classes.json?v=uv-1').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(U.buildRegistry);
const f=(a,d=9)=>X.format(a,d),deg=a=>(X.arg(a)*180/Math.PI).toFixed(2)+'°';

function viewerLink(cls,sp,{src='native',tf='aligned',n=cls.levels.default}={}){
  const q=new URLSearchParams({uv:cls.id,usp:sp.id,un:String(n),usrc:src,utf:tf}),c=sp.c.value;
  return LAB+'?'+q+'#f=julia&jp='+cls.criticalDegree+'&c='+c.re+','+c.im+'&m=escape&x=0&y=0&w=3.5';
}
function polynomialLink(cls){return LAB+'#'+window.FamilyKernels.hashFor('universality',{model:cls.id},{iterations:window.UniversalPolynomial.defaults(cls).n});}
function portrait(cls){
  const a=el('a');a.href=polynomialLink(cls);a.dataset.polynomial=cls.id;
  const c=el('canvas');c.width=220;c.height=220;c.style.cssText='width:100%;display:block;border-radius:8px';c.setAttribute('aria-label','Computed universal polynomial geometry');
  a.append(c,el('b','Open universal geometry ↗'));window.UniversalPolynomial.render(c,cls);return a;
}
function badge(cls){const b=el('span',cls.readiness==='supported'?'supported':'browse only','uni-badge '+cls.readiness);b.title=cls.reason||'Native and fixed-point fields available in the viewer';return b;}
function card(cls){
  const box=el('article',undefined,'comb-card uni-card');box.dataset.classId=cls.id;
  const head=el('div',undefined,'uni-head');head.append(el('b',cls.name),badge(cls));box.append(head);
  if(window.FamilyKernels.UNIVERSAL_MODELS.some(m=>m.id===cls.id))box.append(portrait(cls));
  const dl=el('dl'),row=(k,v,warn)=>{const dd=el('dd',v);if(warn)dd.className='uni-warn';dl.append(el('dt',k),dd);};
  row('d · m · p','d = '+cls.criticalDegree+' (critical degree) · m = '+cls.repetition+' (repetition) · p = '+cls.basePeriod+' (base period)');
  row('Return time','N = p·mⁿ · levels 0–'+cls.levels.max);
  row('Reference α',f(cls.alpha.value)+' · |α| '+X.abs(cls.alpha.value).toPrecision(7)+' · arg '+deg(cls.alpha.value));
  row('Reference δ',f(cls.delta.value)+' (display only)');
  if(cls.derivedFrom)row('Derived',cls.derivedFrom.note);
  if(cls.readiness==='supported'){
    const sp=cls.specimens[0],check=U.conventionCheck(cls,sp.c.value);
    row('Convention check',check.detail,check.status!=='consistent');
  } else row('Return comparison unavailable',cls.reason,true);
  const more=el('details');more.append(el('summary','Provenance'));const pdl=el('dl');
  for(const [k,v] of [['α',cls.alpha.provenance+' ['+cls.alpha.source+']'],['δ',cls.delta.provenance+' ['+cls.delta.source+']'],['Model',cls.model.provenance+' · truncations '+cls.model.truncations.join(', ')+' · guard |w| ≤ '+cls.model.guardRadius+(cls.model.certified?'':' · not certified')],['Notes',cls.notes||'—']])pdl.append(el('dt',k),el('dd',v));
  more.append(pdl);
  box.append(dl,more);
  for(const sp of cls.specimens){
    const s=el('div',undefined,'uni-spec');s.append(el('span',sp.name+' · c = '+f(sp.c.value,13),'comb-note'));
    const actions=el('div',undefined,'actions');
    const valid=U.validateSpecimen(cls,sp);
    if(cls.readiness==='supported'&&valid.ok){
      const a=el('a','Renormalization ↗');a.href=viewerLink(cls,sp);a.dataset.universality=cls.id;
      const m=el('a','Fixed-point returns ↗');m.href=viewerLink(cls,sp,{src:'fixed'});
      const j=el('a','Accumulation Julia ↗');j.href=viewerLink(cls,sp).replace(/\?[^#]+/,'');actions.append(a,m,j);
    } else {
      const b=el('button','Viewer unavailable');b.type='button';b.disabled=true;b.title=valid.ok?cls.reason:valid.reason;actions.append(b,el('span',valid.ok?cls.reason:valid.reason,'comb-note'));
    }
    s.append(actions);box.append(s);
  }
  return box;
}

// Rotation roots on the main cardioid, distinct from the real Fibonacci closest-return specimen.
function fibonacciRotations(){
  const box=el('details',undefined,'comb-card');box.id='fibonacci-rotation-collection';
  box.append(el('summary','Fibonacci rotation roots · 13–987 + golden limit'),
    el('p','Exact neutral fixed-point multipliers and a nearby outward radial disturbance. The same zoom width is used within each pair. Zoom widths are chosen for comparison, not measured stick scaling.','comb-note'));
  function specimen(p,q){
    const theta=2*Math.PI*(q?p/q:(Math.sqrt(5)-1)/2);
    const mw=q ? .12*(13/q)**2:.12*(13/987)**2,jw=13/(q||987);
    const section=el('div',undefined,'uni-spec');section.dataset.fibonacciOrder=q?String(q):'limit';
    section.append(el('b',q?p+'/'+q+' · order '+q:'Golden limit · irrational rotation'));
    // Radial multiplier increment, scaled by the parameter camera width and capped.
    const eps=Math.min(.001,mw*.1);
    for(const [label,r] of [['Exact',1],['Disturbed',1+eps]]){
      const x=r*Math.cos(theta)/2,y=r*Math.sin(theta)/2,c=[x-x*x+y*y,y-2*x*y].join(',');
      const row=el('div',undefined,'actions');row.append(el('span',label+' · |λ| = '+r.toPrecision(9),'comb-note'));
      const m=el('a','Mandelbrot ↗'),j=el('a','Julia ↗');
      m.dataset.variant=j.dataset.variant=label.toLowerCase();
      m.href=LAB+'#f=mandelbrot&x='+c.split(',')[0]+'&y='+c.split(',')[1]+'&w='+mw+'&pc='+c+'&it=40000';
      j.href=LAB+'#f=julia&jp=2&c='+c+'&x='+x+'&y='+y+'&w='+jw+'&m=ridges&it=40000&R=2';
      row.append(m,j);section.append(row);
    }
    return section;
  }
  let p=8,q=13;for(let i=0;i<10;i++){box.append(specimen(p,q));[p,q]=[q,p+q];}
  box.append(specimen(null,null));return box;
}

let rendered=false;
async function render(){
  if(rendered)return;rendered=true;
  const grid=$('uniGrid'),status=$('uniStatus');
  try{const reg=await ready;grid.replaceChildren(...reg.classes.map(card));const experiment=el('article',undefined,'comb-card uni-card');experiment.dataset.experimentId='fibonacci';experiment.append(el('b','Fibonacci · closest returns'),el('p','Quadratic finite specimen · paired returns 1, 2, 3, 5, 8, 13, 21, 34, 55, 89'));const link=el('a','Explore Fibonacci in Universality Machine ↗');link.href='../universality-machine/?family=fibonacci';experiment.append(link);grid.append(experiment,fibonacciRotations());status.textContent=reg.classes.length+' classes · '+reg.classes.filter(c=>c.readiness==='supported').length+' supported in the viewer';}
  catch(e){status.textContent='Registry could not load: '+e.message;rendered=false;}
}
/* ---------- tabs ---------- */
const tab=$('uniTab'),section=$('uniCollection');
function show(on,{url=true}={}){
  tab.setAttribute('aria-pressed',String(on));section.hidden=!on;
  if(on){for(const id of ['accCollection','combCollection','specCollection'])$(id).hidden=true;for(const id of ['accTab','combTab','specTab'])$(id).setAttribute('aria-pressed','false');render();}
  if(url){const u=new URL(location.href);if(on)u.searchParams.set('view','universality');else u.searchParams.delete('view');history.replaceState(history.state,'',u);}
}
tab.addEventListener('click',()=>show(true));
for(const id of ['accTab','combTab','specTab'])$(id).addEventListener('click',()=>{if(!section.hidden)show(false);});
document.querySelector('.family-tabs')?.addEventListener('click',e=>{if(e.target.closest('button')&&!section.hidden)show(false);});
if(new URLSearchParams(location.search).get('view')==='universality'&&!new URLSearchParams(location.search).get('family'))show(true,{url:false});

/* ---------- action on renormalization records (same registry) ---------- */
function action(recordId){
  const box=el('span',undefined,'uni-action');
  ready.then(reg=>{
    const hit=reg.forAlbumRecord(recordId);if(!hit)return;
    const {cls,specimen}=hit,valid=U.validateSpecimen(cls,specimen);
    if(cls.readiness==='supported'&&valid.ok){const a=el('a','Universality ↗');a.href=polynomialLink(cls);a.dataset.polynomial=cls.id;box.append(a);}
    else box.append(el('span','Universality: '+(valid.ok?cls.reason:valid.reason),'comb-note'));
  }).catch(()=>{});
  return box;
}
window.AlbumUniversality={ready,action,viewerLink,show};
})();
