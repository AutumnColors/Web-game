'use strict';
/* Mathematical Atlas: browse, one page per object, create and keep. All data comes from shared/atlas; this file is only the page.
   Address: #cat=…&space=…&q=…&status=…  for the list, #id=<object> for an object, #new=1&space=…|from=<object> to create one. */
(()=>{
const $=id=>document.getElementById(id), A=Atlas, L=AtlasLinks, Store=AtlasStore;
const el=(tag,props={},...kids)=>{ const e=document.createElement(tag); for(const [k,v] of Object.entries(props)){ if(v===undefined||v===null)continue; if(k==='class')e.className=v; else if(k.startsWith('on')||k in e&&!/^(list|form)$/.test(k))e[k]=v; else e.setAttribute(k,v); } for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c); return e; };
const button=(text,fn,cls)=>el('button',{type:'button',class:cls,onclick:fn},text);
let atlas=null, renormContext=null, minor=false, table=false, shown=0, compare=[], storeError=null, displayedHash=null;
try{ table=localStorage.getItem('atlas-table')==='1'; }catch(e){}
let toastT; function toast(t){ const n=$('toast'); n.textContent=t; n.classList.add('on'); clearTimeout(toastT); toastT=setTimeout(()=>n.classList.remove('on'),2600); }
const copy=async t=>{ try{ await navigator.clipboard.writeText(t); toast('Copied'); }catch(e){ toast('Copying is blocked here. Select the text instead.'); } };
const route=()=>new URLSearchParams(location.hash.slice(1));
const link=q=>'#'+new URLSearchParams(Object.entries(q).filter(([,v])=>v));
const statusOf=o=>o.kind==='family'?null:el('span',{class:'st '+o.status},o.origin==='user'?'Yours':A.STATUS[o.status]);
const familyTitle=o=>['group','arithmetic'].includes(o.kind)?o.classification:o.kind==='family'?A.Spaces.byId[o.space].group:o.space==='general'||o.space==='universal'||o.space==='geometry'?o.classification?.split('\n')[0]:A.Spaces.byId[o.space]?.title;
const valueText=(z,n)=>A.complexText(z,n);
const lineOf=o=>o.invalid?'Saved record needs repair':o.kind==='family'?o.formula:o.kind==='point'?'z = '+valueText(o.z,8):o.kind==='constant'?valueText(o.value,12):o.values?Object.entries(o.values).map(([k,v])=>k+' ≈ '+valueText(v,7)).join(' · '):o.coords&&Object.keys(o.coords).length?(o.space==='general'&&o.formula?o.formula:A.coordsText(o,9)):o.formula||'';

/* ---------- list ---------- */
function state(){ const r=route(); return {category:r.get('cat')||'',space:r.get('space')||'',query:r.get('q')||'',status:r.get('status')||''}; }
function go(change){ const s=state(), q={cat:s.category,space:s.space,q:s.query,status:s.status,...change}; minor=false; history.replaceState(null,'',link(q)); displayedHash=location.hash; renderList(); }
function renderList(){
  const s=state(), mine=s.category==='mine', fav=s.category==='favorites';
  for(const b of $('cats').children)b.setAttribute('aria-pressed',String(b.dataset.cat===s.category));
  if($('q').value!==s.query&&document.activeElement!==$('q'))$('q').value=s.query; $('space').value=s.space; $('status').value=s.status;
  $('space').disabled=['groups','arithmetic-dynamics'].includes(s.category); $('create').hidden=$('space').disabled;
  $('mine').hidden=!mine; if(mine)renderMine();
  // the families lead the unfiltered page; everything else follows
  const f={query:s.query,space:s.space,status:s.status,minor,category:mine||fav?'':s.category,origin:mine?'user':'',limit:1e9};
  const r=atlas.search(f); let items=r.items;
  if(fav)items=items.concat(minor?[]:atlas.search({...f,minor:true}).items.filter(o=>o.minor)).filter(o=>Store.favorite(o.id)).sort((a,b)=>Number(b.kind==='family')-Number(a.kind==='family'));
  shown=0; $('list').replaceChildren(table?el('div',{class:'scroll'},el('table',{class:'list-table'},el('thead',{},el('tr',{},['Object','Where','Family','Period','Status'].map(t=>el('th',{},t)))),el('tbody'))):el('div',{class:'grid'}));
  const n=items.length; $('count').replaceChildren(n?n+(n===1?' object':' objects'):s.query?'Nothing matches “'+s.query+'”.':mine?'Nothing saved yet.':fav?'No favorites yet. Tap ☆ on any family or object.':'Nothing here.');
  if(s.category==='non-renormalizable')$('count').append(el('small',{},'Scale-breaking candidates and comparison families; non-renormalizability is not established.'));
  if(s.category==='groups')$('count').append(el('a',{class:'btn',href:'../simple-groups/'},'Periodic table of finite simple groups'));
  if(r.landmarks&&!fav)$('count').append(button('+ '+r.landmarks.toLocaleString('en')+' computed points',()=>{ minor=true; renderList(); }));
  if(minor)$('count').append(button('Hide computed points',()=>{ minor=false; renderList(); }));
  if(!n&&s.query)$('count').append(button('Clear search',()=>{ $('q').value=''; go({q:''}); }));
  const more=()=>{ const next=items.slice(shown,shown+60); shown+=next.length; const box=$('list').querySelector(table?'tbody':'.grid'); for(const o of next)box.append(table?tableRow(o):card(o)); $('more').hidden=shown>=n; }; $('more').onclick=more; more();
}
const objectURL=o=>o.kind==='group'?L.links(o)[0].url:link({id:o.id});
const parameterMeta=o=>o.kind==='group'&&window.AtlasGroups?.byId[o.group]?.parameter?AtlasGroups.byId[o.group]:null;
function groupParameter(o,meta,anchor){
  const order=el('small',{class:'group-order'}),input=el('input',{type:'number',min:2,max:32,step:1,value:meta.defaultN,'aria-label':meta.name+' parameter n'});
  const update=()=>{const n=AtlasGroups.nOf(meta,input.value);anchor.href=objectURL(o).split('#')[0]+AtlasGroups.hash(meta,n);order.textContent='Order '+AtlasGroups.order(meta,n);};
  input.oninput=update;input.onchange=()=>{input.value=AtlasGroups.nOf(meta,input.value);update();};update();
  return el('div',{class:'group-parameter'},el('label',{},'n',input),order);
}
function card(o){
  const a=el('a',{class:'card',href:objectURL(o),'data-id':o.id},o.invalid?el('div',{class:'pic'}):AtlasPreview.create(o,150),Store.favorite(o.id)?el('span',{class:'star','aria-label':'Favorite'},'★'):null,el('div',{class:'txt'},el('b',{},o.title),el('span',{class:'at'},lineOf(o)),el('span',{class:'fam'},familyTitle(o)),statusOf(o)));
  const meta=parameterMeta(o);if(!meta)return a;
  a.className='group-family-link';return el('div',{class:'card group-family-card'},a,groupParameter(o,meta,a));
}
function tableRow(o){
  const a=el('a',{href:objectURL(o)},o.title),meta=parameterMeta(o);
  return el('tr',{'data-id':o.id,onclick:e=>{if(!e.target.closest('a,.group-parameter'))location.href=a.href;}},el('td',{},a),el('td',{},lineOf(o),meta?groupParameter(o,meta,a):null),el('td',{},familyTitle(o)),el('td',{},o.period?String(o.period):''),el('td',{},statusOf(o)));
}

/* ---------- my objects ---------- */
function download(data){ const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),download:'mathematical-atlas-backup.json'}); document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); }
const attempt=async fn=>{ try{ return await fn(); }catch(e){ toast(e.name==='QuotaExceededError'?'This browser has no space left. Nothing was saved.':e.message); } };
function renderMine(){
  const box=$('mine'), loose=Store.views().filter(v=>!v.object||!atlas.get(v.object));
  if(storeError){ box.replaceChildren(el('p',{},'Saving is not available here: '+storeError)); return; }
  const file=el('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:()=>attempt(async()=>{ const f=file.files[0]; if(!f)return; let d; try{ d=JSON.parse(await f.text()); }catch(e){ throw Error('This file is not an Atlas backup.'); } const r=await Store.importData(d,{dryRun:true}), n=r.objects+r.views+r.favorites, note=box.querySelector('.note'); note.replaceChildren(el('p',{},n?r.objects+' objects, '+r.views+' views and '+r.favorites+' favorites to add.':'Everything in this backup is already here.',r.existing&&n?' '+r.existing+' are already here and stay as they are.':'',r.rejected.length?' '+r.rejected.length+' cannot be read and will be left out: '+r.rejected.slice(0,3).map(x=>x.reason).join('; ')+'.':'')); if(n)note.append(button('Add them',()=>attempt(async()=>{ await Store.importData(d); toast('Added'); }),'primary')); })});
  box.replaceChildren(el('p',{class:'muted',style:'margin:0'},'Saved in this browser only. Export a backup to move to another device.'),el('div',{class:'btns'},button('Export',()=>attempt(async()=>download(await Store.exportData()))),button('Import',()=>file.click()),button('Copy captures from the Julia Album',()=>attempt(async()=>{ const r=await Store.importAlbum(); toast(!r.found?'The Julia Album has no captures in this browser.':r.added+' added, '+r.existing+' already here'+(r.rejected.length?', '+r.rejected.length+' could not be read':'')); })),file),el('div',{class:'note'}),
    loose.length?el('div',{},el('h2',{},'Saved views of whole families'),viewList(loose)):null);
}
function viewList(list){ return el('div',{class:'grid'},list.map(v=>{ const pic=el('div'); if(v.image)Store.image(v.id).then(b=>{ if(b){ const u=URL.createObjectURL(b); pic.append(el('img',{class:'pic',src:u,alt:'',onload:()=>URL.revokeObjectURL(u)})); } }).catch(()=>{}); return el('div',{class:'card'},pic,el('div',{class:'txt'},el('b',{},v.title),el('span',{class:'fam'},new Date(v.created).toLocaleDateString()),el('div',{class:'btns'},el('a',{class:'btn primary',href:L.LAB+'#'+v.hash},'Open'),button('Delete',()=>confirmDelete(v.title,()=>Store.removeView(v.id)))))); })); }
function confirmDelete(name,fn){ const d=el('dialog',{style:'background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:14px;max-width:340px'},el('p',{},'Delete “'+name+'”? This cannot be undone.'),el('div',{class:'btns'},button('Delete',()=>attempt(async()=>{ await fn(); d.close(); toast('Deleted'); }),'primary'),button('Cancel',()=>d.close()))); d.onclose=()=>d.remove(); document.body.append(d); d.showModal(); }

/* ---------- one object ---------- */
const back=()=>button('← Atlas',()=>{ if(history.state?.fromList)history.back(); else location.hash=lastList; });
let lastList='#', scroll=0;
const fact=(k,v,copyText)=>v===undefined||v===null||v===''?null:el('tr',{},el('th',{scope:'row'},k),el('td',{},v,copyText?button('Copy',()=>copy(copyText),'copy'):null));
const pairText=t=>t[0]+(Number(t[1])||t[1].includes('/')||/[1-9]/.test(t[1].split(/e/i)[0])?(t[1].startsWith('-')?'':'+')+t[1]+'i':'');
const digits=(o,k)=>pairText(A.coordinatePair(o,k)).replace(/-/g,'−');
function coordinateRows(o){
  if(!o.coords||!Object.keys(o.coords).length)return [];
  if(o.space==='general'){
    const pairs=o.coords.coeff.map((z,k)=>A.coordinatePair(o,'a'+k));
    return [fact('P(z)',A.polynomialText(o.coords.coeff,40),JSON.stringify(o.text?pairs:o.coords.coeff)),fact('Coefficients',el('details',{},el('summary',{},pairs.length+' terms, from a₀'),el('div',{class:'in'},el('table',{},pairs.map((t,k)=>fact('a'+k,digits(o,'a'+k),pairText(t))))))),fact('Varied coefficient','a'+(o.active??pairs.length-1))];
  }
  return A.relevant(o.space,o.coords).filter(d=>o.coords[d.key]!==undefined).map(d=>{ const v=o.coords[d.key]; return d.type==='complex'?fact(d.label,digits(o,d.key),pairText(A.coordinatePair(o,d.key))):fact(d.label,d.type==='select'?d.options.find(x=>x[0]===v)[1]:String(v)); });
}
const MEANING={exact:'Exact by formula',solved:'A numerical solution of an exact equation',estimate:'A numerical estimate, not proven',approximation:'A finite approximation of an infinite object',unclassified:'No property has been checked'};
function rawView(v){ if(v===null||typeof v!=='object')return String(v); const small=JSON.stringify(v); if(small.length<90)return el('span',{},small.replace(/"/g,'')); return el('details',{},el('summary',{},Array.isArray(v)?v.length+' items':Object.keys(v).length+' fields'),el('div',{class:'in'},el('pre',{},JSON.stringify(v,null,1)))); }
function sourceBlock(o){
  const files=(o.sources||[]).filter(s=>s.file); if(!files.length&&!o.sources?.length)return null;
  const body=el('div',{class:'in'}), d=el('details',{id:'source'},el('summary',{},'Everything recorded about it'),body);
  d.addEventListener('toggle',async()=>{ if(!d.open||body.childNodes.length)return; body.append(el('p',{class:'muted'},'Object ID ',o.id));
    for(const s of o.sources){ if(!s.file||!s.path){ body.append(el('p',{class:'muted'},s.file?'Parameter library · '+s.id:s.origin+' · '+s.id)); if(s.file)try{ const r=(await library()).find(x=>x.id===s.id); body.append(el('div',{class:'scroll'},el('table',{class:'facts'},Object.entries(r).filter(([k])=>k!=='id').map(([k,v])=>fact(k,rawView(v)))))); }catch(e){ body.append('Could not load ('+e.message+').'); } continue; }
      const box=el('div',{},el('p',{class:'muted'},s.file.replace(/^.*\//,'')+' · '+s.id),'Loading…'); body.append(box);
      try{ const r=await A.sourceRecord(s); box.lastChild.replaceWith(el('div',{class:'scroll'},el('table',{class:'facts'},Object.entries(r).filter(([k])=>!['id','image'].includes(k)).map(([k,v])=>fact(k,rawView(v)))))); }catch(e){ box.lastChild.replaceWith('Could not load ('+e.message+').'); } } });
  return d;
}
let lib=null; const library=()=>lib||=new Promise((ok,no)=>{ const s=el('script',{src:'../../shared/parameters/important-parameters.js?v=1'}); s.onload=()=>ok(window.IMPORTANT_PARAMETERS); s.onerror=()=>{ lib=null; no(Error('offline')); }; document.head.append(s); });
function openButtons(o){
  const list=L.links(o,renormContext), configure=o.space==='laurent'&&(o.kind==='family'||(o.kind==='system'&&o.coords));
  return el('div',{class:'opens'},configure?el('a',{class:'btn primary',id:'configure-laurent',href:link(o.kind==='family'?{new:'1',space:'laurent'}:{new:'1',from:o.id})},o.kind==='family'?'Configure family':'Configure a variation',el('small',{},'Edit a, b, n, m and c')):null,list.map((l,i)=>l.reason?el('p',{class:'muted'},l.reason):el('a',{class:'btn'+(i||configure?'':' primary'),href:l.url,'data-open':l.id},l.label,el('small',{},l.where))),
    list.some(l=>l.hash&&!l.reason)&&o.kind!=='family'&&o.kind!=='point'?button(compare.some(x=>x.id===o.id)?'Remove from comparison':'Compare with another',()=>{ toggleCompare(o); renderPage(); }):null);
}
const viewsOf=o=>Store.views().filter(v=>v.object&&atlas.get(v.object)===o);
// McMullen records written before the c-plane was stored: say what is known, never change or relabel them
function historyNote(o){
  const x=o.origin==='user'?A.historyIssue(o,viewsOf(o)):null; if(!x)return null;
  return el('p',{class:'err',id:'history-note'},x.kind==='affected'
    ?'This record was saved as the wrong map. Its saved view “'+x.view.title+'” shows λ = '+A.complexText(x.lambda)+(x.c?', c = '+A.complexText(x.c):' and an added constant c')+'. Open that view and save it again to get the right object. This record is left as it was.'
    :'This record comes from a version that did not store the added constant c. Its number may be λ, or c from the c-plane; the record cannot say which. Its old pin is kept here but shown in neither plane. To place it, pin the point again in the plane you meant.');
}
function renderPage(){
  const r=route(), o=atlas.get(r.get('id')), page=$('page');
  if(!o){ page.replaceChildren(el('div',{class:'top'},back()),el('h1',{},'Not in this Atlas'),el('p',{},'This object may have been saved in another browser, or deleted.')); return; }
  if(o.kind==='group'){location.replace(objectURL(o));return;}
  document.title=o.title+' · Mathematical Atlas';
  if(o.kind==='arithmetic'){
    const panel=page.querySelector('#adding-machine')||AddingMachineView.create(atlas.get('mandelbrot-point:doubling').coords.c.re);
    const star=button(Store.favorite(o.id)?'★ Favorite':'☆ Favorite',()=>attempt(()=>Store.setFavorite(o.id,!Store.favorite(o.id))));
    star.setAttribute('aria-pressed',String(Store.favorite(o.id)));
    page.replaceChildren(el('div',{class:'top'},back(),el('span',{class:'grow'}),star),el('h1',{},o.title),panel);
    return;
  }
  if(o.invalid){page.replaceChildren(back(),el('h1',{},o.title||o.id),el('p',{class:'err'},'This older saved record cannot be replayed safely: '+o.invalid),el('p',{},'Export it from Mine to keep the original data.'),button('Delete',()=>confirmDelete(o.title,async()=>{await Store.remove(o.id);location.hash=link({cat:'mine'});})));return;}
  const mineHere=o.origin==='user', fam=A.Spaces.byId[o.space], related=atlas.related(o.id);
  const star=button(Store.favorite(o.id)?'★ Favorite':'☆ Favorite',()=>attempt(()=>Store.setFavorite(o.id,!Store.favorite(o.id)))); star.setAttribute('aria-pressed',String(Store.favorite(o.id)));
  const at=o.kind!=='point'&&o.coords&&!o.reason?A.planeOf(o.space,o.coords,o.active,o.context):null, pinned=mineHere&&at&&(o.pins||[]).some(p=>p.plane===at.plane);
  const rows=[...coordinateRows(o),o.kind==='point'?fact(o.context?.returnMap?'Normalized point w':o.context?.chart==='disk'?'Disk point':'Point z',valueText(o.z),valueText(o.z)):null,o.kind==='constant'?fact('Value',o.decimal?o.decimal[0].replace('-','−'):valueText(o.value),o.decimal?o.decimal[0]:valueText(o.value)):null,...Object.entries(o.values||{}).map(([k,v])=>fact(k,valueText(v),valueText(v))),
    fact('Coordinate chart',o.context?.chart),fact('Return period',o.context?.returnMap?.period),fact('Return anchor q',o.context?.returnMap?valueText(o.context.returnMap.q):null),fact('Return scale s',o.context?.returnMap?valueText(o.context.returnMap.scale):null),fact('Family',o.kind!=='family'&&fam?el('a',{href:link({id:'space:'+fam.id})},fam.title):null),fact('Cycle length',o.period?String(o.period):null),fact('Hausdorff dimension',o.dimensionExact||(o.dimension!==undefined?String(o.dimension):null)),fact('Property',o.kind==='family'?null:o.classification),(o.more||[]).map(t=>fact('Also',t)),
    fact('Uncertainty',o.uncertainty?'± '+o.uncertainty:null),(o.alternatives||[]).map(a=>fact('Another estimate',valueText(a.value)+' · '+a.source)),fact('Also called',o.names?.filter(n=>n!==o.title).join(' · ')),fact('Certainty',o.kind==='family'?null:MEANING[o.status]),fact('Tags',mineHere?o.tags?.join(', '):null)].flat().filter(Boolean);
  const text=[o.description,o.kind==='family'?fam.about:null].filter(Boolean);
  page.replaceChildren(...[el('div',{class:'top'},back(),el('span',{class:'grow'}),star),
    el('div',{class:'hero'},AtlasPreview.create(o,o.kind==='family'?260:360),el('div',{},el('h1',{},o.title),el('p',{class:'formula'},o.space==='unicritical'&&o.coords&&o.kind!=='family'?A.polynomialText([[o.coords.c.re,o.coords.c.im],...Array.from({length:o.coords.d},(_,k)=>[+(k===o.coords.d-1),0])]):o.formula||A.formulaOf(o)),statusOf(o),openButtons(o))),
    historyNote(o),text.map(t=>el('p',{},t)),A.hasExtraPrecision(o)?el('p',{class:'muted'},'Exact saved digits or fractions are kept for identity and copying. Lab views use numerical approximations; native Julia can use adaptive precision for decimal inputs.'):null,o.notes?el('p',{style:'white-space:pre-wrap'},o.notes):null,
    rows.length?el('div',{class:'scroll'},el('table',{class:'facts'},rows)):null,
    o.kind==='family'?familyBlock(o,fam):null,
    related.length?el('div',{},el('h2',{},'Related'),relatedList(related)):null,
    viewsOf(o).length?el('div',{},el('h2',{},'Your saved views'),viewList(viewsOf(o))):null,
    sourceBlock(o),
    el('div',{class:'btns',style:'margin-top:16px'},o.coords&&fam?.coords.length&&o.kind!=='point'&&Object.keys(o.coords).length?button(mineHere?'Change a copy':'Make a variation',()=>{ location.hash=link({new:'1',from:o.id}); }):null,
      mineHere&&at?button(pinned?'Unpin from the map':'Pin on the map',()=>attempt(async()=>{ if(pinned)await Store.unpin(o.pins.find(p=>p.plane===at.plane)); else await Store.pin(o,at); toast(pinned?'Unpinned. The object stays here.':'Pinned in its parameter plane'); })):null,
      mineHere?(o.pins||[]).filter(p=>!at||p.plane!==at.plane).map(p=>button('Unpin '+(p.plane.includes('additive')?'additive branch':o.kind==='point'?'dynamical point':'saved plane')+' ('+valueText(p)+')',()=>attempt(()=>Store.unpin(p)))):null,
      mineHere?button('Rename or add notes',()=>editDetails(o)):null,mineHere?button('Delete',()=>confirmDelete(o.title,async()=>{ await Store.remove(o.id); location.hash=link({cat:'mine'}); })):null,
      button('Copy link',()=>copy(location.href)))].flat().filter(Boolean));
}
function relatedList(list){ const box=el('div',{class:'rel'}), add=n=>{ for(const {type,object:x} of list.slice(box.childElementCount,box.childElementCount+n))box.append(el('a',{href:link({id:x.id})},AtlasPreview.create(x,104),el('span',{},el('small',{},type),x.title,el('small',{},lineOf(x))))); }; add(12); return el('div',{},box,list.length>12?button('Show all '+list.length,e=>{ add(1e9); e.target.remove(); }):null); }
function familyBlock(o,fam){
  const all=atlas.objectsForSpace(fam.id).filter(x=>x.kind!=='family'), named=all.filter(x=>!x.minor);
  return el('div',{},el('h2',{},'In this family'),fam.group==='Non-renormalizable functions'?el('a',{class:'btn',href:link({cat:'non-renormalizable'})},'Browse Non-renormalizable functions'):null,el('p',{class:'muted'},named.length+' named'+(all.length>named.length?' · '+(all.length-named.length)+' computed points':'')),el('div',{class:'grid'},named.slice(0,12).map(card)),el('div',{class:'btns',style:'margin-top:12px'},all.length?el('a',{class:'btn',href:link({space:fam.id})},'Browse all'):null,fam.coords.length?el('a',{class:'btn',href:link({new:'1',space:fam.id})},'+ Create one'):null));
}
function editDetails(o){
  const t=el('input',{value:o.title,maxLength:200}), n=el('textarea',{rows:5,maxLength:20000}), g=el('input',{value:(o.tags||[]).join(', ')}); n.value=o.notes||'';
  const d=el('dialog',{style:'background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:14px;width:min(520px,92vw)'},el('form',{onsubmit:e=>{ e.preventDefault(); attempt(async()=>{ await Store.save({...o,title:t.value.trim(),notes:n.value,tags:g.value.split(',').map(x=>x.trim()).filter(Boolean)}); d.close(); toast('Saved'); }); }},el('label',{},'Name',t),el('label',{},'Notes',n),el('label',{},'Tags, separated by commas',g),el('div',{class:'btns'},el('button',{type:'submit',class:'primary'},'Save'),button('Cancel',()=>d.close())))); d.onclose=()=>d.remove(); document.body.append(d); d.showModal();
}

/* ---------- create ---------- */
const DEFAULT={unicritical:{d:2,c:{re:-1,im:0}},exponential:{map:'centered',lambda:{re:0,im:1},n:8,a:{re:1,im:0}}};
function renderCreate(){
  const r=route(), from=atlas.get(r.get('from')), page=$('page'); document.title='Create · Mathematical Atlas';
  let space=from?.space||r.get('space')||'unicritical'; if(!A.Spaces.byId[space]?.coords.length)space='unicritical';
  const values={}, form=el('form',{onsubmit:e=>e.preventDefault()}), fields=el('div',{style:'display:grid;gap:14px'}), live=el('div',{class:'live','aria-live':'polite'}), name=el('input',{maxLength:200,placeholder:'Optional'}), notes=el('textarea',{rows:3,maxLength:20000,placeholder:'Optional'}), actions=el('div',{class:'btns'});
  const choose=el('select',{id:'new-space',onchange:()=>{ space=choose.value; start(null); }}); for(const g of A.Spaces.groups){ const o=el('optgroup',{label:g},A.Spaces.SPACES.filter(s=>s.group===g&&s.coords.length).map(s=>el('option',{value:s.id},s.title+' · '+s.formula))); if(o.childElementCount)choose.append(o); }
  const txt=z=>A.complexText(z).replace(/−/g,'-'); let rows=[], active=from?.active;
  function start(source){
    choose.value=space; fields.replaceChildren(); const def=A.Spaces.byId[space];let linked=null;
    if(!source&&space==='laurent'&&r.get('space')==='laurent'){
      const raw=r.get('coords');if(raw&&raw.length<1024)try{linked=A.normalizeCoords(space,JSON.parse(raw));}catch(e){toast('Invalid linked coordinates; showing defaults');}
    }
    const init=source?.coords||linked||(def.kernel?FamilyKernels.normalized(space,{}):DEFAULT[space]);
    for(const k of Object.keys(values))delete values[k];
    if(space==='general'){
      const linked=!source&&readLinked(r.get('coeff')); if(linked&&/^\d{1,2}$/.test(r.get('active')||''))active=+r.get('active');
      rows=linked||(source?.coords||{coeff:init.coeff}).coeff.map((z,k)=>source?pairText(A.coordinatePair(source,'a'+k)):txt({re:z[0],im:z[1]}));
      fields.append(...polynomialBuilder()); return;
    }
    for(const d of def.coords){
      const src=init[d.key], v=d.type==='complex'?(source&&src?pairText(A.coordinatePair(source,d.key)):linked&&src?pairText([String(src.re),String(src.im)]):txt(src||d.default||{re:0,im:1})):String(src??(d.key==='n'?8:0)); values[d.key]=v;
      const input=d.type==='select'?el('select',{},d.options.map(([a,b])=>el('option',{value:a},b))):el('input',{inputMode:d.type==='complex'?'text':'decimal',autocapitalize:'off',autocomplete:'off',spellcheck:false}); input.value=v; input.oninput=()=>{ values[d.key]=input.value; update(); };
      const row=el('label',{'data-key':d.key},d.label+(d.type==='complex'?' (complex)':d.min!==undefined?' ('+d.min+'–'+d.max+')':''),input); row._when=d.when; fields.append(row);
    }
    if(space==='laurent')fields.append(el('p',{class:'muted'},'The dynamical plane fixes all five values. The parameter plane varies c, keeping a, b, n and m fixed, with your c selected. Set b = 0 for the polynomial limit.'));
    update();
  }
  // ---- polynomial builder: the one place where coefficients are edited ----
  function polynomialBuilder(){
    const list=el('div'), known=atlas.all().filter(o=>o.space==='general'&&o.coords&&!o.invalid).sort((a,b)=>(b.origin==='user')-(a.origin==='user')), rowsOf=o=>o.coords.coeff.map((z,k)=>pairText(A.coordinatePair(o,'a'+k)));
    const chooser=(label,first,fn)=>{ const s=el('select',{'aria-label':label,onchange:()=>fn(known.find(o=>o.id===s.value)||null)},el('option',{value:''},first)); for(const [name,part] of [['Yours',known.filter(o=>o.origin==='user')],['In the Atlas',known.filter(o=>o.origin!=='user')]])if(part.length)s.append(el('optgroup',{label:name},part.map(o=>el('option',{value:o.id},o.title)))); return s; };
    const value=k=>{ const z=A.parseComplex(rows[k]??'0'); return z?[z.re,z.im]:[0,0]; }, show=z=>txt({re:z[0],im:z[1]});
    const replace=(next,k)=>{ rows=next; active=k; blendFrom=null; amount.value=mode.value==='blend'?0:0.001; draw(); };
    const start=chooser('Start from','Choose a polynomial…',o=>{ if(o)replace(rowsOf(o),o.active); start.value=''; });
    const paste=el('input',{placeholder:'a₀, a₁, a₂ … e.g. -1, 0, 1, 0.1','aria-label':'Paste coefficients',autocapitalize:'off',onchange:()=>{ const p=readList(paste.value); if(!p){ toast('Use numbers separated by commas, starting with a₀.'); return; } paste.value=''; replace(p); }});
    const vary=el('select',{'aria-label':'Varied coefficient',onchange:()=>{ active=+vary.value; centre(); update(); }}), part=el('select',{'aria-label':'Component',onchange:()=>centre()},el('option',{value:0},'Real part'),el('option',{value:1},'Imaginary part'));
    const slide=el('input',{type:'range',min:-1000,max:1000,value:0,'aria-label':'Sweep coefficient'}), range=el('select',{'aria-label':'Sweep range',onchange:()=>centre()},[['1','± its own size'],['.1','± 10 %'],['.01','± 1 %']].map(([v,t])=>el('option',{value:v},t)));
    let mid=0; const index=()=>active??rows.length-1, centre=()=>{ mid=value(index())[+part.value]; slide.value=0; };
    slide.oninput=()=>{ const k=index(), z=value(k); z[+part.value]=+(mid+(Math.abs(mid)||.5)*range.value*slide.value/1000).toPrecision(12); rows[k]=show(z); const f=list.children[k]?.querySelector('input'); if(f)f.value=rows[k]; update(); }; slide.onchange=centre;
    let other=null, blendFrom=null; const mode=el('select',{'aria-label':'Combination',onchange:()=>{ amount.value=mode.value==='blend'?0.5:0.001; mix(); }},el('option',{value:'add'},'Add ε times B'),el('option',{value:'blend'},'Blend: (1 − t) this + t B')), amount=el('input',{value:'0.001','aria-label':'Amount',inputMode:'text',autocapitalize:'off',oninput:()=>mix()});
    const second=chooser('Second polynomial','Choose B…',o=>{ other=o; mix(); });
    const mix=()=>{ if(!other)return; const t=A.parseComplex(amount.value); if(!t)return; blendFrom||=rows.map((_,k)=>value(k)); const b=other.coords.coeff, keep=mode.value==='blend'?[1-t.re,-t.im]:[1,0], mul=(x,y)=>[x[0]*y[0]-x[1]*y[1],x[0]*y[1]+x[1]*y[0]];
      rows=Array.from({length:Math.max(blendFrom.length,b.length)},(_,k)=>{ const p=mul(keep,blendFrom[k]||[0,0]), q=mul([t.re,t.im],b[k]||[0,0]); return show([p[0]+q[0],p[1]+q[1]]); }); draw(); };
    function draw(){
      if(active!==undefined&&active>32)active=undefined;
      list.replaceChildren(...rows.map((v,k)=>el('div',{class:'coef'},el('span',{},'a'+k),el('input',{value:v,'aria-label':'Coefficient a'+k,autocapitalize:'off',autocomplete:'off',spellcheck:false,oninput:e=>{ rows[k]=e.target.value; blendFrom=null; if(k===index())centre(); update(); }}),k===rows.length-1&&k>0?el('button',{type:'button','aria-label':'Remove a'+k,onclick:()=>{ rows.pop(); if(active>=rows.length)active=undefined; blendFrom=null; draw(); }},'×'):el('span'))));
      vary.replaceChildren(...rows.slice(0,33).map((_,k)=>el('option',{value:k},'a'+k))); vary.value=String(index()); centre(); update();
    }
    const out=[el('label',{},'Start from a known polynomial',start),
      el('div',{},el('p',{class:'muted'},'Coefficients from the constant term up. Complex numbers like 0.5 − 2i work.'),list,el('div',{class:'btns',style:'margin-top:8px'},button('+ Add a power',()=>{ if(rows.length>256)return; rows.push('0'); blendFrom=null; draw(); }))),
      el('label',{},'Or paste them all',paste),
      el('details',{id:'sweep'},el('summary',{},'Sweep one coefficient'),el('div',{class:'in'},el('div',{class:'row'},vary,part,range),slide,el('p',{class:'muted'},'The chosen coefficient is also the one its coefficient plane varies.'))),
      el('details',{id:'combine'},el('summary',{},'Combine with a second polynomial'),el('div',{class:'in'},el('label',{},'B',second),el('div',{class:'row',style:'margin-top:8px'},mode,amount)))];
    queueMicrotask(draw); return out;
  }
  const readLinked=t=>{ if(!t||t.length>20000)return null; try{ const a=JSON.parse(t); return Array.isArray(a)&&a.length>1&&a.length<=257&&a.every(z=>Array.isArray(z)&&z.length===2&&z.every(Number.isFinite))?a.map(z=>txt({re:z[0],im:z[1]})):null; }catch(e){ return null; } };
  const joinText=pairText;
  const readList=t=>{ let p; try{ const j=JSON.parse(t); if(Array.isArray(j))p=j.map(v=>Array.isArray(v)?joinText(v.map(String)):typeof v==='object'?joinText([String(v.re),String(v.im)]):String(v)); }catch(e){} p||=t.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean); return p.length&&p.length<=257&&p.every(x=>A.parseComplex(x))?p:null; };
  function read(){
    const def=A.Spaces.byId[space], text={}, coords={};
    const complex=(v,label,key)=>{ const z=A.parseComplex(v); if(!z)throw Error(label+': write a number such as −0.8 + 0.156i'); if(String(z.re)!==z.text[0]||String(z.im)!==z.text[1])text[key]=z.text; return z; };
    if(space==='general')coords.coeff=rows.map((v,k)=>{ const z=complex(v,'a'+k,'a'+k); return [z.re,z.im]; });
    else for(const d of def.coords){ if(d.when&&values[d.when[0]]!==d.when[1])continue; const v=values[d.key]; if(d.type==='complex'){ const z=complex(v,d.label,d.key); coords[d.key]={re:z.re,im:z.im}; } else if(d.type==='select')coords[d.key]=v; else { if(!/^[-−]?\d*\.?\d+(e[-+]?\d+)?$/i.test(v.trim()))throw Error(d.label+': write a number'); coords[d.key]=+v.trim().replace('−','-'); } }
    const c=A.normalizeCoords(space,coords); if(space==='general'&&c.coeff.length<2)throw Error('Add at least one power of z.'); if(space==='general')for(const k of Object.keys(text))if(+k.slice(1)>=c.coeff.length){
      if(text[k].some(t=>A.parseComplex(t)?.re!==0||/[1-9]/.test(t.split(/[e/]/i)[0])))throw Error('A nonzero leading coefficient is too small for the numerical engine.');delete text[k];
    }
    return {kind:space==='general'?'polynomial':'system',space,coords:c,text,...(space==='general'&&active!==undefined?{active}:{}),...(space==='moonshine'&&from?.space===space?{context:from.context}:{})};
  }
  let draft=null, pic=null, picT;
  function update(){
    const poly=space==='general'; live.classList.toggle('poly',poly); if(poly)form.insertBefore(live,fields); else fields.after(live);
    for(const f of fields.children)if(f._when)f.hidden=values[f._when[0]]!==f._when[1];
    actions.replaceChildren(); draft=null;
    try{ draft=read(); }catch(e){ live.replaceChildren(el('span',{class:'err'},e.message)); return; }
    const twin=atlas.find(draft.space,draft.coords,draft.text), links=L.links(draft), first=links[0];
    live.replaceChildren(el('b',{},space==='general'?'P(z) = '+A.polynomialText(draft.coords.coeff,12):A.coordsText(draft,14)));
    if(first.reason)live.append(el('p',{class:'muted'},first.reason+' You can still save it.')); else { const keep=poly&&pic?.firstChild; pic=el('div',poly?{class:'pic'}:{style:'max-width:220px;margin-top:10px'}); if(keep)pic.append(keep); live.append(pic); clearTimeout(picT); const d=draft,p=pic; picT=setTimeout(()=>{ if(poly){ const c=el('canvas',{width:180,height:180}); c.style.cssText='width:100%;border-radius:10px'; try{ AtlasPreview.paint(c,{...d,id:'draft:'+A.identity(d.space,d.coords,d.text)}); }catch(e){} p.replaceChildren(c); return; } const c=AtlasPreview.create({...d,id:'draft:'+A.identity(d.space,d.coords,d.text)},180); c.style.cssText='width:100%;border-radius:10px'; p.replaceChildren(c); },poly?60:250); }
    if(twin)live.append(el('p',{},'Already in the Atlas: ',el('a',{href:link({id:twin.id})},twin.title)));
    if(space==='laurent'){
      for(const l of links.filter(l=>!l.reason&&['dyn','param'].includes(l.id)))actions.append(el('a',{class:'btn',id:l.id==='dyn'?'explore':undefined,'data-open':l.id,href:l.url},l.id==='dyn'?'Open dynamical plane':'Open parameter plane'));
    }else{
      if(!first.reason)(poly?live:actions).append(el('a',{class:'btn'+(poly?' primary':''),id:'explore',href:first.url},poly?'Open in the viewer →':'Explore without saving'));
      if(poly)for(const l of links.slice(1))actions.append(el('a',{class:'btn','data-open':l.id,href:l.url},l.label));
    }
    actions.append(el('button',{type:'button',id:'save',class:space==='general'?'':'primary',disabled:!!storeError,onclick:()=>attempt(async()=>{ const o=await Store.save({...draft,title:name.value.trim()||(space==='general'?'Polynomial · '+A.polynomialText(draft.coords.coeff,3):A.Spaces.byId[space].title+' · '+A.coordsText(draft,6)),notes:notes.value,from:from?.id}); toast('Saved in this browser'); history.replaceState(history.state,'',link({id:o.id})); show(); })},twin?.origin==='user'?'Save another copy':'Save to Atlas'));
    if(storeError)actions.append(el('p',{class:'err'},'Saving is not available here: '+storeError));
  }
  form.append(el('label',{},'What kind of object',choose),fields,live,el('label',{},'Name',name),el('label',{},'Notes',notes),actions);
  page.replaceChildren(el('div',{class:'top'},back()),el('h1',{style:'margin:6px 0 14px'},from?'Variation of '+from.title:r.has('coeff')?'Edit a polynomial':space==='general'?'Create a polynomial':space==='laurent'?'Configure Laurent family':'Create an object'),form); start(from);
}

/* ---------- comparison ---------- */
function toggleCompare(o){ const i=compare.findIndex(x=>x.id===o.id); if(i>=0)compare.splice(i,1); else { if(compare.length>1)compare.shift(); compare.push(o); } tray(); }
function tray(){
  const t=$('tray'); t.hidden=!compare.length; document.body.classList.toggle('has-tray',!!compare.length); if(!compare.length)return;
  const slot=o=>{ const hs=L.links(o).filter(l=>l.hash&&l.id!=='dict'), rep=(hs.find(l=>l.id==='model')||hs.find(l=>l.id==='dyn')||hs[0]).id; return {ref:o.id,name:o.title,rep,defaultRep:rep,reps:Object.fromEntries(hs.map(l=>[l.id,{label:l.label,hash:l.hash}]))}; };
  t.replaceChildren(el('span',{},compare.map((o,i)=>'AB'[i]+' '+o.title).join('  ·  ')),compare.length>1?el('a',{class:'btn primary',id:'compare-open',href:AlbumSystems.prepareLink(compare.map(slot))},'Open side by side'):el('span',{class:'muted'},'Choose one more'),button('×',()=>{ compare=[]; tray(); if(!$('page').hidden)show(); }));
}

/* ---------- navigation ---------- */
function show(){
  displayedHash=location.hash;
  const r=route(), detail=r.has('id')||r.has('new'), was=!$('page').hidden;
  if(!detail){ lastList=location.hash||'#'; document.title='Mathematical Atlas'; }
  $('browse').hidden=detail; $('page').hidden=!detail;
  if(detail){ if(!was)scroll=scrollLast; r.has('new')?renderCreate():renderPage(); scrollTo(0,0); }
  else { if(!was||!$('list').childElementCount||dirty)renderList(); dirty=false; $('page').replaceChildren(); scrollTo(0,scroll); }
}
let scrollLast=0, dirty=false; addEventListener('scroll',()=>{ if(!$('browse').hidden)scrollLast=scrollY; },{passive:true});
document.addEventListener('click',e=>{ const a=e.target.closest('a[href^="#"]'); if(a&&!$('browse').hidden){ e.preventDefault(); scroll=scrollLast=scrollY; history.pushState({fromList:true},'',a.getAttribute('href')); show(); } });
// A fragment navigation can emit both popstate and hashchange. A second
// render of the same route destroys the in-progress editor and its inputs.
function syncRoute(){if(atlas&&location.hash!==displayedHash)show();}
addEventListener('hashchange',syncRoute); addEventListener('popstate',syncRoute);
let typing; $('q').oninput=()=>{ clearTimeout(typing); typing=setTimeout(()=>go({q:$('q').value.trim()}),120); };
$('space').onchange=()=>go({space:$('space').value}); $('status').onchange=()=>go({status:$('status').value});
$('mode').onclick=()=>{ table=!table; try{ localStorage.setItem('atlas-table',table?'1':'0'); }catch(e){} $('mode').setAttribute('aria-pressed',String(table)); renderList(); };
$('create').onclick=()=>{ const s=state(); scroll=scrollY; history.pushState({fromList:true},'',link({new:'1',space:s.space})); show(); };
async function begin(){
  try{ atlas=await A.ready(); }catch(e){ $('count').replaceChildren('The Atlas could not be loaded ('+e.message+').',button('Try again',()=>{ $('count').textContent='Loading the Atlas…'; begin(); })); return; }
  // Load cascade metadata independently; a failed optional source must not prevent browsing.
  const source=filename=>fetch('../../shared/universality/'+filename).then(r=>{if(!r.ok)throw Error(filename);return r.json();});
  const [classes,landmarks,cascades]=await Promise.allSettled([source('classes.json'),library(),source('cascade-estimates.json')]);
  renormContext={atlas,classes:classes.value,landmarks:landmarks.value,cascades:cascades.value?.paths};
  for(const [id,label] of [['','All'],...A.CATEGORIES,['favorites','★ Favorites'],['mine','Mine']]){ const b=button(label,()=>go({cat:id,space:['families','favorites','groups','non-renormalizable','arithmetic-dynamics'].includes(id)?'':state().space,...(['groups','arithmetic-dynamics'].includes(id)?{status:''}:{})})); b.dataset.cat=id; $('cats').append(b); }
  $('space').append(el('option',{value:''},'All families')); for(const g of A.Spaces.groups)$('space').append(el('optgroup',{label:g},A.Spaces.SPACES.filter(s=>s.group===g).map(s=>el('option',{value:s.id},s.title))));
  $('status').append(el('option',{value:''},'Any'),...Object.entries(A.STATUS).map(([k,v])=>el('option',{value:k},v))); $('mode').setAttribute('aria-pressed',String(table));
  const sync=()=>{ atlas.setPersonal(Store.list()); if(!$('page').hidden){ dirty=true; if(route().has('id'))renderPage(); } else renderList(); };
  try{ await Store.open(); atlas.setPersonal(Store.list()); Store.subscribe(sync); }catch(e){ storeError=e.message; }
  window.AtlasApp={atlas,ready:true}; show();
}
begin();
})();
