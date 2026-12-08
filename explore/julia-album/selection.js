/* Album selection: up to two systems, A and B, chosen from the dictionaries and prepared for the Universal Lab.
   The album stays a browsing and preparation page: nothing here renders dynamics except tiny catalogue previews. */
(function(){
'use strict';
const $=id=>document.getElementById(id), S=window.AlbumSystems, KEY='julia-album-selection-v1';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let systems=new Map(), slots=[null,null], target=null, buttons=new Set(), links=new Set();
const ready=(async()=>{
  const list=await S.loadCatalog('./');
  systems=new Map(list.map(s=>[s.ref,s]));
  try{ const saved=JSON.parse(localStorage.getItem(KEY)||'null'); if(Array.isArray(saved)) slots=saved.slice(0,2).map(x=>x&&systems.has(x.ref)?{ref:x.ref,rep:systems.get(x.ref).reps[x.rep]&&!systems.get(x.ref).reps[x.rep].unavailable?x.rep:systems.get(x.ref).defaultRep}:null); }catch(e){}
  while(slots.length<2) slots.push(null);
  tray(); return systems;
})();
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(slots)); }catch(e){} }
function badge(ref){ return slots.map((s,i)=>s&&s.ref===ref?'AB'[i]:'').join(''); }
function select(ref){
  const sys=systems.get(ref); if(!sys) return;
  const at=slots.map((s,i)=>s&&s.ref===ref?i:-1).filter(i=>i>=0);
  let i=target!==null?target:slots.findIndex(s=>!s);
  if(target===null&&at.length&&i<0){ slots[at[at.length-1]]=null; }      // both full and this one selected: tapping again deselects it
  else{
    if(i<0) i=1;                                                          // both full: replace B
    let rep=S.reprDefault(sys);
    const other=slots[1-i]; if(other&&other.ref===ref&&other.rep===rep) rep=Object.keys(sys.reps).find(k=>k!==rep&&!sys.reps[k].unavailable)||rep;   // same entry twice: another representation
    slots[i]={ref,rep};
  }
  target=null; save(); tray();
}
function button(ref){
  const b=el('button','Select','pick'); b.type='button'; b.dataset.ref=ref; b.onclick=e=>{ e.stopPropagation(); select(ref); };
  buttons.add(b); paintButton(b); return b;
}
function paintButton(b){ const t=badge(b.dataset.ref); b.textContent=t?t.split('').join(' + '):'Select'; b.classList.toggle('on',!!t); b.setAttribute('aria-pressed',String(!!t)); b.setAttribute('aria-label',(t?'Selected as '+t+'. Tap to change':'Select')+' '+(systems.get(b.dataset.ref)?.name||'')); }
// Direct catalogue links must use the same representation as the selected slot.
function bindLink(a,ref){
  links.add({a,ref,original:a.getAttribute('href'),label:a.textContent});
  paintLinks(); return a;
}
function paintLinks(){
  for(const entry of links){
    const {a,ref,original,label}=entry;
    const matches=slots.filter(s=>s&&s.ref===ref);
    const slot=matches.length===1?matches[0]:matches.find(s=>s.rep==='renormalized')||matches[0];
    const r=slot&&systems.get(ref)?.reps[slot.rep];
    a.href=r&&!r.unavailable?'../birth-of-structure-lab/#'+r.hash:original;
    a.title=r&&!r.unavailable?'Open '+r.label:label||'Open original';
    if(label) a.textContent=r&&!r.unavailable?'Open '+r.label+' ↗':label;
  }
}
function tray(){
  let t=$('selTray');
  if(!t){ t=el('div',undefined,'tray'); t.id='selTray'; t.setAttribute('role','region'); t.setAttribute('aria-label','Selected systems'); document.body.append(t); document.body.classList.add('has-tray'); }
  t.replaceChildren();
  slots.forEach((s,i)=>{
    const k='AB'[i], box=el('div',undefined,'slot '+k+(target===i?' target':'')), tag=el('button',k,'tag');
    tag.type='button'; tag.title=s?'Next selection replaces '+k:'Next selection goes to '+k; tag.onclick=()=>{ target=target===i?null:i; tray(); };
    box.append(tag);
    if(!s){ box.append(el('span',target===i?'choose a system…':'empty','muted')); t.append(box); return; }
    const sys=systems.get(s.ref), name=el('span',sys.name,'name'); name.title=sys.ref+' · '+sys.classification; box.append(name);
    if(sys.family==='polynomial'||sys.reps.renormalized){
      const r=sys.reps.renormalized, lab=el('label',undefined,'renorm'), cb=el('input'); cb.type='checkbox'; cb.checked=s.rep==='renormalized'; cb.disabled=!r||!!r.unavailable;
      lab.title=r&&r.unavailable?r.unavailable:r?r.renormalization.status:''; cb.onchange=()=>{ s.rep=cb.checked?'renormalized':'original'; save(); tray(); };
      lab.append(cb,' Renormalized'); box.append(lab); if(cb.checked&&!cb.disabled){const e=r.renormalization;box.append(el('span','α '+e.alpha.toFixed(7)+' · δ '+e.delta.toFixed(7),'muted'));} if(cb.disabled)box.append(el('span',r?.unavailable||'No verified accumulation point','muted'));
    } else {
      const sel=el('select'); sel.setAttribute('aria-label','Representation of '+k);
      for(const [v,r] of Object.entries(sys.reps)){ const o=el('option',r.label); o.value=v; o.selected=v===s.rep; o.disabled=!!r.unavailable; sel.append(o); }
      sel.onchange=()=>{ s.rep=sel.value; save(); };
      box.append(sel);
    }
    const x=el('button','×','x'); x.type='button'; x.setAttribute('aria-label','Remove '+k); x.onclick=()=>{ slots[i]=null; target=null; save(); tray(); }; box.append(x);
    t.append(box);
  });
  const go=el('button','Prepare ↗','prepare'); go.type='button'; go.disabled=!slots.some(Boolean);
  go.onclick=()=>{ const sel=slots.map(s=>s?{...systems.get(s.ref),rep:s.rep}:null); window.open(S.prepareLink(sel),'_blank'); };
  t.append(go);
  for(const b of buttons) if(b.isConnected) paintButton(b); else buttons.delete(b);
  for(const entry of links) if(!entry.a.isConnected) links.delete(entry);
  paintLinks();
}

/* ---------- exponential and bridge collections ---------- */
function polyPreview(cp,size=84){
  const c=el('canvas'); c.width=c.height=size; c.className='thumb';
  (window.requestIdleCallback||setTimeout)(()=>{ const g=c.getContext('2d'), img=g.createImageData(size,size), w=3.6;
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){ let a=(x/size-.5)*w,b=(.5-y/size)*w,n=0; while(n<160&&a*a+b*b<16){ const t=a*a-b*b+cp.re; b=2*a*b+cp.im; a=t; n++; }
      const i=4*(y*size+x), v=n===160?0:Math.min(1,Math.log1p(n)/Math.log(40)); img.data[i]=n===160?0:30+225*v; img.data[i+1]=n===160?0:20+110*v*v; img.data[i+2]=n===160?0:70+60*v; img.data[i+3]=255; }
    g.putImageData(img,0,0); });
  return c;
}
function familyPreview(rec,size=84){
  const F=window.FamilyKernels, c=el('canvas'); c.width=c.height=size; c.className='thumb';
  (window.requestIdleCallback||setTimeout)(()=>{ const id=F.FAMILIES[rec.family].spaces.dynamical.id, fk=F.defaults(); fk[rec.family]=F.normalized(rec.family,rec.params);
    const v=rec.view||F.homeView(id,fk), r=F.renderTile(id,fk,{...v,a:0},size,size,rec.layer||F.SPACES[id].defaultLayer,Math.round(F.iterations(id,1,1)/2)), g=c.getContext('2d'), img=g.createImageData(size,size);
    new Uint32Array(img.data.buffer).set(r.colors.o); g.putImageData(img,0,0); });
  return c;
}
function preview(rec,size=84){
  if(rec.family&&window.FamilyKernels?.FAMILIES[rec.family]) return familyPreview(rec,size);
  if(rec.c&&!rec.system) return polyPreview(rec.c,size);
  const X=window.ExponentialMath, c=el('canvas'); c.width=c.height=size; c.className='thumb';
  const work=()=>{
    const g=c.getContext('2d'), img=g.createImageData(size,size), P=X.workerParams(rec.system,{maxIt:120,anchors:rec.anchorPoint?[rec.anchorPoint.re,rec.anchorPoint.im]:null});
    const w=rec.system.family==='poly'||rec.system.family==='bridge'?4:12, cx=rec.system.family==='classical'?1:0;
    const col=[[0,0,0],[255,214,120],[240,150,60],[70,140,255],[60,210,200],[120,120,128],[150,90,170],[150,30,95]];
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){ const q=X.sampleExponential(cx+(x/size-.5)*w,(.5-y/size)*w,P), k=col[q[3]]||col[6], f=q[3]<=2&&q[3]>0?Math.max(.35,1-.07*q[0]):1, i=4*(y*size+x);
      img.data[i]=k[0]*f; img.data[i+1]=k[1]*f; img.data[i+2]=k[2]*f; img.data[i+3]=255; }
    g.putImageData(img,0,0);
  };
  (window.requestIdleCallback||setTimeout)(work);
  return c;
}
async function renderFamily(container,family){
  await ready; container.replaceChildren();
  const kernel=!!window.FamilyKernels?.FAMILIES[family];
  const list=[...systems.values()].filter(s=>kernel?s.family===family&&s.ref.startsWith('fk:'):family==='bridge'?s.family==='bridge':family==='special'?s.ref.startsWith('special:')||s.ref.startsWith('p8:'):s.ref.startsWith('exp:'));
  const groups=new Map(); for(const s of list){ if(!groups.has(s.group)) groups.set(s.group,[]); groups.get(s.group).push(s); }
  for(const [g,members] of groups){
    container.append(el('h2',g)); const row=el('div',undefined,'comb-grid');
    for(const s of members){
      const card=el('div',undefined,'comb-card sys-card'), r=s.record;
      const head=el('div',undefined,'sys-head'); head.append(preview(r),el('b',s.name));
      if(s.nameKind) head.append(el('span',s.nameKind==='established'?'established name':'catalog name','kind'));
      card.append(head,el('p',s.classification,'comb-note'));
      if(r.c&&!r.system){ const d=el('details'), dl=el('dl'), f=z=>(+z.re.toPrecision(15))+(z.im<0?' − ':' + ')+Math.abs(+z.im.toPrecision(15))+'i';
        for(const [k,v] of [['c',f(r.c)],['Exact',r.expr||'numerical root'],['Check',r.verification?r.verification.detail:r.residual!=null?'|f⁸(0)| = '+r.residual.toExponential(1)+' · min earlier |fᵏ(0)| = '+r.minimumEarlier.toPrecision(3):'—'],['Renormalization',s.reps.renormalized.unavailable||s.reps.renormalized.renormalization.status],['Accumulation parameter',s.reps.renormalized.renormalization?f(s.reps.renormalized.renormalization.c):'—'],['α / δ',s.reps.renormalized.renormalization? s.reps.renormalized.renormalization.alpha+' / '+s.reps.renormalized.renormalization.delta:'—'],['Tuning',r.renormalization?r.renormalization.status:'—']]) dl.append(el('dt',k),el('dd',String(v)));
        d.append(el('summary','Mathematics'),dl); card.append(d); }
      if(kernel){ const d=el('details'), dl=el('dl'), F=window.FamilyKernels, p=F.normalized(family,r.params), f=z=>(+z.re.toPrecision(15))+(z.im<0?' − ':' + ')+Math.abs(+z.im.toPrecision(15))+'i';
        const rows=[['Family',F.FAMILIES[family].rule],...F.FAMILIES[family].params.map(q=>[q.label,q.type==='complex'?f(p[q.key]):String(p[q.key])]),['Distinguished orbits',F.FAMILIES[family].distinguished],
          ['Classification',r.classification?r.classification.label:'none claimed'],['Status',r.classification?r.classification.status:'—'],['Evidence',r.classification?.evidence||'—'],['Check',r.verification.detail],['Cycle length',r.period??'—'],['Reference',r.reference||'—'],['Tags',(r.tags||[]).join(', ')||'—']];
        for(const [k,v] of rows) dl.append(el('dt',k),el('dd',String(v)));
        d.append(el('summary','Mathematics'),dl); card.append(d);
        const pa=el('a','Parameter plane ↗'); pa.href='../birth-of-structure-lab/#'+s.reps.parameter.hash; pa.style.marginLeft='8px'; card.dataset.paramLink=pa.href; card._paramLink=pa; }
      if(r.description) { const d=el('details'); d.append(el('summary','Mathematics'),el('p',r.description,'comb-note'));
        const dl=el('dl'); const f=z=>z?(+z.re.toPrecision(10))+(z.im<0?' − ':' + ')+Math.abs(+z.im.toPrecision(10))+'i':'—';
        for(const [k,v] of [['Family',ExponentialMath.FAMILIES[r.system.family].rule],['λ (exact)',r.expr||'—'],['λ',f(r.system.lambda)],['Multiplier at anchor',r.multiplier?f(r.multiplier)+' · '+r.multiplierType:'—'],
          ['Rotation number',r.rotationNumber?r.rotationNumber.exact||String(r.rotationNumber.theta):'—'],['Return period',r.returnPeriod||'—'],['Singular value',r.singular&&r.singular[0]?f(r.singular[0].z)+' ('+r.singular[0].kind+')':'—'],
          ['Same system as',r.sameSystemAs||'—'],['Compare with',r.comparesWith||'—']]) dl.append(el('dt',k),el('dd',String(v)));
        d.append(dl); card.append(d); }
      const actions=el('div',undefined,'actions'); actions.append(button(s.ref));
      const a=el('a','Universal Lab ↗'); a.href='../birth-of-structure-lab/#'+(s.reps.global||s.reps.original).hash; actions.append(bindLink(a,s.ref)); if(card._paramLink) actions.append(card._paramLink); card.append(actions);
      row.append(card);
    }
    container.append(row);
  }
}
window.AlbumSelect={ready,button,select,renderFamily,bindLink,get slots(){return slots.slice();}};
})();
