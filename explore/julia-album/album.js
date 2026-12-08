'use strict';
const A = JuliaAlbum, $ = id => document.getElementById(id);
let seeds = [], captures = [], examples = [], urls = [];
function el(tag, text, cls) {
  const x = document.createElement(tag);
  if (text !== undefined) x.textContent = text;
  if (cls) x.className = cls;
  return x;
}
function link(text, href) { const a = el('a', text); a.href = href; return a; }
function image(r) {
  const img = el('img'); img.alt = r.title + ' Julia set'; img.loading = 'lazy';
  if (r.image instanceof Blob) { img.src = URL.createObjectURL(r.image); urls.push(img.src); }
  else img.src = r.image;
  return img;
}
const entries = (d,p) => [...captures.slice().sort((a,b)=>String(b.created).localeCompare(String(a.created))),...seeds].filter(r=>r.degree===d&&r.period===p);
const example = (d,p) => examples.find(r=>r.degree===d&&r.period===p);
function blankLink(d,p) { return '../birth-of-structure-lab/?albumPeriod='+p+'#f=julia&jp='+d+'&c=0,0&m=escape'; }
function format(v) { return typeof v === 'object' && v ? v.re + (v.im<0?' − ':' + ')+Math.abs(v.im)+'i' : String(v); }
function openCell(d,p) {
  $('detailTitle').textContent = 'Degree '+d+' · Cycle '+p;
  const body=$('detailBody'); body.replaceChildren();
  const list=entries(d,p), specimen=example(d,p);
  if (!list.length && !specimen) {
    body.append(el('p','No accumulation point saved yet.'),link('Explore degree '+d+' in Universal Lab ↗',blankLink(d,p)),el('p','Starts at c = 0 for exploration, not an accumulation estimate.'));
  }
  for(const r of list) {
    const article=el('article'), fields=el('dl');
    for(const [key,val] of [['Parameter c',format(r.c)],['Status',r.status],['Spatial α',r.alpha],['Parameter δ',typeof r.delta==='object'?format(r.delta):r.delta],['Iterations',r.iterations],['Saved',r.created]]) {
      if(val!==undefined&&val!==null) fields.append(el('dt',key),el('dd',String(val)));
    }
    article.append(el('h3',r.title),image(r),fields);
    if(r.note) article.append(el('p',r.note));
    const actions=el('div',undefined,'actions'); const direct=link('Open in Universal Lab ↗',A.labLink(r)); actions.append(!(r.image instanceof Blob)&&window.AlbumSelect?AlbumSelect.bindLink(direct,'acc:'+r.id):direct);
    if(!(r.image instanceof Blob)&&window.AlbumSelect) actions.prepend(AlbumSelect.button('acc:'+r.id));
    if(!(r.image instanceof Blob)&&window.AlbumUniversality) actions.append(AlbumUniversality.action(r.id));
    if(r.reference&&(/^(https?:\/\/)/i.test(r.reference)||r.reference==='../../shared/universality/classes.json')) actions.append(link('Reference ↗',r.reference));
    if(r.image instanceof Blob) {const a=link('Download image',URL.createObjectURL(r.image));urls.push(a.href);a.download=r.id+'.png';actions.append(a);}
    article.append(actions);body.append(article);
  }
  if(!list.length&&specimen){
    const article=el('article');
    article.append(el('h3',specimen.title+' · center example'),image(specimen),el('p','Exact period '+p+' center; no accumulation estimate saved for this cell.'),el('p','c = '+format(specimen.c)));
    const actions=el('div',undefined,'actions');actions.append(AlbumSelect.bindLink(link('Open in Universal Lab ↗',A.labLink(specimen)),'comb:'+specimen.id));if(window.AlbumSelect)actions.append(AlbumSelect.button('comb:'+specimen.id));article.append(actions);body.append(article);
  }
  $('detail').showModal();
}
function render() {
  $('detail').close(); $('detailBody').replaceChildren();
  urls.forEach(URL.revokeObjectURL);urls=[];
  const grid=$('grid');grid.replaceChildren(el('span'));
  for(const d of A.degrees) grid.append(el('span','d = '+d,'axis'));
  let filled=0;
  for(const p of A.periods) {
    grid.append(el('span','p='+p,'axis'));
    for(const d of A.degrees) {
      const list=entries(d,p), fallback=!list.length&&example(d,p), r=list[0]||fallback, cell=el('div',undefined,'cell'), cover=el('button',undefined,'cover'), bar=el('div',undefined,'cellbar');
      cover.type='button';cover.setAttribute('aria-label','Degree '+d+', cycle '+p+(fallback?', center example':r?', '+list.length+' records':', empty'));cover.onclick=()=>openCell(d,p);
      if(r){filled++;cover.append(image(r));}else cover.append(el('span','+','empty'));
      bar.append(el('span',fallback?'Center example':r?(list.length>1?list.length+' records':(r.title==='Period doubling'?'Doubling':r.title.startsWith('Period tripling')?'Tripling':r.title==='Lab capture'?'Capture':r.title)):'Unlocated'));
      const a=link('',r?A.labLink(r):blankLink(d,p));a.innerHTML='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';a.setAttribute('aria-label',(r?'Open':'Explore')+' degree '+d+', cycle '+p+' in Universal Lab');bar.append(r&&!(r.image instanceof Blob)&&window.AlbumSelect?AlbumSelect.bindLink(a,(fallback?'comb:':'acc:')+r.id):a);if(r&&!(r.image instanceof Blob)&&window.AlbumSelect)bar.append(AlbumSelect.button((fallback?'comb:':'acc:')+r.id));cell.append(cover,bar);grid.append(cell);
    }
  }
  $('status').textContent=filled+' of 18 cells populated · '+captures.length+' personal captures';
  $('export').disabled=!captures.length;
}
async function refresh() {
  try { captures=await A.list();render(); } catch(e) {render();$('status').textContent+=' · Local storage unavailable';}
}
$('close').onclick=()=>$('detail').close();
$('export').onclick=async()=>{
  try {
    const records=await Promise.all(captures.map(async r=>({...r,image:await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(r.image);})})));
    const url=URL.createObjectURL(new Blob([JSON.stringify({schemaVersion:1,records})],{type:'application/json'})), a=link('Download',url);a.download='julia-album-captures.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){$('status').textContent='Export failed: '+e.message;}
};
$('importButton').onclick=()=>$('import').click();
$('import').onchange=async()=>{
  const file=$('import').files[0];$('import').value='';if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(data.schemaVersion!==1||!Array.isArray(data.records))throw Error('Unsupported album file');
    const records=await Promise.all(data.records.map(async r=>{
      if(!A.validRecord(r)||typeof r.image!=='string'||!/^data:image\/png;base64,/.test(r.image))throw Error('Invalid capture');
      return {...r,image:await (await fetch(r.image)).blob()};
    }));
    for(const r of records)await A.save(r);
    await refresh();
  }catch(e){$('status').textContent='Import failed: '+e.message;}
};
(async()=>{
  try{const response=await fetch('combinatorial.json');if(response.ok)examples=(await response.json()).records.filter(A.validRecord);}catch(e){examples=[];}
  try{const response=await fetch('records.json');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();seeds=data.records.filter(A.validRecord);}
  catch(e){seeds=[];await refresh();$('status').textContent+=' · Dictionary could not load';return;}
  await refresh();
})();
addEventListener('pageshow',e=>{if(e.persisted)refresh();});
