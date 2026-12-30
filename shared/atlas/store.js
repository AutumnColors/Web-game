'use strict';
/* Personal Atlas objects, saved views, favourites and pins, in this browser only (IndexedDB mathematical-atlas-v1).
   Reads are synchronous from memory after open(); every write is one transaction and updates memory only when it succeeded.
   Built-in records are never written here. Record formats are in README.md. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(root,require('./atlas.js')); else root.AtlasStore=factory(root,root.Atlas); })(typeof globalThis!=='undefined'?globalThis:this,function(root,Atlas){
const NAME='mathematical-atlas-v1', STORES=['objects','views','images','meta'], FORMAT='mathematical-atlas-export', MAX_IMAGE=20*1024*1024;
const featuredIds=Atlas.Spaces.SPACES.filter(s=>s.featured).map(s=>'space:'+s.id);
let db=null, opening=null, channel=null, revision=0; const mem={objects:new Map(),views:new Map(),favorites:new Set(featuredIds)}, listeners=new Set();
const wait=r=>new Promise((ok,no)=>{ r.onsuccess=()=>ok(r.result); r.onerror=()=>no(r.error); });
function open(){
  return opening||=(async()=>{
    if(!root.indexedDB)throw Error('This browser does not allow saving here.');
    const req=root.indexedDB.open(NAME,1);
    req.onupgradeneeded=()=>{ for(const s of STORES)req.result.createObjectStore(s,{keyPath:'id'}); };
    db=await wait(req); db.onversionchange=()=>{ db.close(); db=null; opening=null; };
    await load();
    if(root.BroadcastChannel&&!channel){ channel=new root.BroadcastChannel(NAME); channel.onmessage=()=>load().then(emit,()=>{}); channel.unref?.(); }
    emit(); return api;
  })().catch(e=>{ opening=null; throw e; });
}
async function load(){
  const tx=db.transaction(['objects','views','meta']), [o,v,f]=await Promise.all([wait(tx.objectStore('objects').getAll()),wait(tx.objectStore('views').getAll()),wait(tx.objectStore('meta').get('favorites'))]);
  // V1 records stay on disk unchanged. Fill new defaults/context in memory only;
  // preserve unreadable records for export/removal instead of silently deleting them.
  mem.objects=new Map(o.map(x=>{try{return [x.id,cleanObject(x)];}catch(e){return [x.id,{...x,invalid:e.message}];}})); mem.views=new Map(v.map(x=>[x.id,x])); mem.favorites=new Set([...(f?.list||[]),...featuredIds.filter(id=>!(f?.featuredSeen||[]).includes(id))]);
}
function emit(){ revision++; for(const fn of listeners)try{fn();}catch(e){ console.error(e); } }
async function write(stores,fn){
  await open(); const tx=db.transaction(stores,'readwrite'), done=new Promise((ok,no)=>{ tx.oncomplete=ok; tx.onabort=tx.onerror=()=>no(tx.error||Error('Could not save')); });
  try{ fn(name=>tx.objectStore(name)); }catch(e){ try{tx.abort();}catch(_){} done.catch(()=>{}); throw e; }
  await done; await load(); emit(); channel?.postMessage(revision);
}
/* ---------- validation: everything that enters the store passes here ---------- */
const str=(v,max,what)=>{ if(v===undefined||v===null||v==='')return undefined; if(typeof v!=='string'||v.length>max)throw Error('Invalid '+what); return v; };
const fin=(v,what)=>{ if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid '+what); return v; };
const uid=()=>'user:'+root.crypto.randomUUID(), now=()=>new Date().toISOString();
const cleanPin=p=>({plane:str(p.plane,20000,'pin')||(()=>{throw Error('Invalid pin');})(),re:fin(p.re,'pin'),im:fin(p.im,'pin')});
function cleanObject(o){
  const kind=['system','polynomial','point'].includes(o?.kind)?o.kind:null; if(!kind)throw Error('Unknown kind of object');
  if(!/^user:[\w-]{1,80}$/.test(o.id||''))throw Error('Invalid object id');
  const def=Atlas.Spaces.byId[o.space]; if(!def||!def.coords.length)throw Error('Unknown space');
  const coords=Atlas.normalizeCoords(o.space,o.coords), poly=o.space==='general';
  if(poly&&coords.coeff.length>257)throw Error('Too many coefficients');
  const out={schemaVersion:1,id:o.id,kind:kind==='point'?'point':poly?'polynomial':'system',category:poly&&kind!=='point'?'functions':'systems',space:o.space,title:str(o.title,200,'name')||'Untitled',coords,origin:'user',status:'unclassified',created:str(o.created,40,'date')||now(),updated:str(o.updated,40,'date')||now()};
  if(kind==='point'){
    if(!['newton','moonshine'].includes(o.space))throw Error('Unsupported dynamical-point space');
    out.z={re:fin(o.z?.re,'point'),im:fin(o.z?.im,'point')};out.context=Atlas.pointContext(o);
  }else if(o.space==='moonshine')out.context=Atlas.cleanContext(o.space,o.context);
  if(poly){ out.degree=coords.coeff.length-1; if(o.active!==undefined){ if(!Number.isInteger(o.active)||o.active<0||o.active>256)throw Error('Invalid coefficient index'); out.active=o.active; } }
  else if(coords.d)out.degree=coords.d;
  if(def.offsetSlice&&o.active!==undefined){ if(o.active!==def.offsetSlice)throw Error('Invalid parameter plane'); out.active=o.active; }
  const notes=str(o.notes,20000,'notes'); if(notes)out.notes=notes;
  if(o.tags!==undefined){ if(!Array.isArray(o.tags)||o.tags.length>50)throw Error('Invalid tags'); const t=o.tags.map(x=>str(x,60,'tag')).filter(Boolean); if(t.length)out.tags=t; }
  // digits exactly as typed, e.g. more than a double can hold, or 1/3
  if(o.text!==undefined){ const t=Atlas.cleanText(o.space,coords,o.text); if(Object.keys(t).length)out.text=t; }
  if(o.from)out.from=str(o.from,200,'origin'); if(o.pins!==undefined){ if(!Array.isArray(o.pins)||o.pins.length>20)throw Error('Invalid pins'); const p=o.pins.map(cleanPin).map(q=>({...q,plane:Atlas.currentPlane(q.plane,o.updated)})); if(p.length)out.pins=p; }
  return out;
}
function cleanView(v){
  if(!/^view:[\w-]{1,80}$/.test(v?.id||''))throw Error('Invalid view id');
  const hash=str(v.hash,60000,'view link'); if(!hash||!/^f=[a-z0-9]+(&|$)/i.test(hash)||/[<>"\s]/.test(hash))throw Error('Invalid view link');
  try{for(const item of hash.split('&')){const i=item.indexOf('=');if(i<1)throw Error(); decodeURIComponent(item.slice(i+1));}}catch(e){throw Error('Invalid view link encoding');}
  return {schemaVersion:1,id:v.id,object:str(v.object,200,'object')||null,title:str(v.title,200,'name')||'View',hash,layer:str(v.layer,60,'layer'),image:!!v.image,note:str(v.note,2000,'note'),created:str(v.created,40,'date')||now()};
}
/* ---------- objects ---------- */
const list=()=>[...mem.objects.values()].sort((a,b)=>b.created.localeCompare(a.created));
const get=id=>mem.objects.get(id)||null;
function find(space,coords,z,options={}){
  let k;try{k=z?Atlas.pointIdentity({space,coords,z,...options}):Atlas.identity(space,coords,options.text);}catch(e){return null;}
  return list().find(o=>{try{
    if(o.invalid||o.space!==space||(!!z)!==(o.kind==='point'))return false;
    if(z)return Atlas.pointIdentity(o)===k;
    if(Atlas.recordIdentity(o)!==k)return false;
    if(space==='general'&&options.active!==undefined&&(o.active??o.coords.coeff.length-1)!==options.active)return false;
    if(space==='moonshine'&&options.context&&JSON.stringify(Atlas.cleanContext(space,o.context))!==JSON.stringify(Atlas.cleanContext(space,options.context)))return false;
    return true;
  }catch(e){return false;}})||null;
}
const objectKey=o=>o.kind==='point'?Atlas.pointIdentity(o):Atlas.recordIdentity(o);
async function save(draft){
  await open();   // the draft may update a saved object: its coordinates then stay as they were
  const old=draft.id?get(draft.id):null, o=cleanObject({...draft,id:draft.id||uid(),created:old?old.created:draft.created,updated:now()});
  if(old&&(old.kind!==o.kind||objectKey(old)!==objectKey(o)))throw Error('A saved object keeps its coordinates. Save a new one instead.');
  await write(['objects'],s=>s('objects').put(o)); return o;
}
async function remove(id){ await open(); const views=[...mem.views.values()].filter(v=>v.object===id); await write(['objects','views','images','meta'],s=>{ s('objects').delete(id); for(const v of views){ s('views').delete(v.id); s('images').delete(v.id); } s('meta').put({id:'favorites',list:[...mem.favorites].filter(x=>x!==id),featuredSeen:featuredIds}); }); }
/* ---------- pins ---------- */
let cacheRev=-1, cache=new Map();
function pins(plane){ if(cacheRev!==revision){ cacheRev=revision; cache=new Map(); for(const o of mem.objects.values())for(const p of o.pins||[]){ if(!cache.has(p.plane))cache.set(p.plane,[]); cache.get(p.plane).push({re:p.re,im:p.im,object:o.id,title:o.title}); } } return cache.get(plane)||NONE; }
const NONE=Object.freeze([]);
// Serialize same-tab pin changes so a rapid second tap cannot overwrite the first snapshot.
let pinQueue=Promise.resolve();
function queuedPin(fn){const p=pinQueue.then(fn,fn);pinQueue=p.catch(()=>{});return p;}
function pin(draft,at){return queuedPin(async()=>{ await open(); const old=(draft.id&&get(draft.id))||find(draft.space,draft.coords,draft.kind==='point'?draft.z:null,{text:draft.text,context:draft.context,active:draft.active}), base=old||draft; return save({...base,pins:[...(base.pins||[]).filter(p=>p.plane!==at.plane||p.re!==at.re||p.im!==at.im),at]}); });}
function unpin(at){return queuedPin(async()=>{ await open(); const hits=list().filter(o=>(o.pins||[]).some(p=>p.plane===at.plane&&p.re===at.re&&p.im===at.im)); await write(['objects'],s=>{ for(const o of hits){ const left=o.pins.filter(p=>!(p.plane===at.plane&&p.re===at.re&&p.im===at.im)), {pins:_,...rest}=o; s('objects').put({...rest,...(left.length?{pins:left}:{}),updated:now()}); } }); });}
/* ---------- views and images ---------- */
const views=object=>[...mem.views.values()].filter(v=>object===undefined||v.object===object).sort((a,b)=>b.created.localeCompare(a.created));
async function saveView(v,image){ const o=cleanView({...v,id:v.id||'view:'+root.crypto.randomUUID(),image:!!image}); if(image&&(!(image instanceof root.Blob)||!/^image\/(png|webp|jpeg)$/.test(image.type)||image.size>MAX_IMAGE))throw Error('Invalid picture'); await write(['views','images'],s=>{ s('views').put(o); if(image)s('images').put({id:o.id,blob:image}); }); return o; }
async function removeView(id){ await write(['views','images'],s=>{ s('views').delete(id); s('images').delete(id); }); }
async function image(id){ await open(); return (await wait(db.transaction('images').objectStore('images').get(id)))?.blob||null; }
/* ---------- favourites ---------- */
const favorite=id=>mem.favorites.has(id);
async function setFavorite(id,on){ await open(); const l=new Set(mem.favorites); if(on)l.add(id); else l.delete(id); await write(['meta'],s=>s('meta').put({id:'favorites',list:[...l],featuredSeen:featuredIds})); }
/* ---------- backup ---------- */
const toText=b=>new Promise((ok,no)=>{ const r=new root.FileReader(); r.onload=()=>ok(r.result); r.onerror=()=>no(r.error); r.readAsDataURL(b); });
async function exportData({images=true}={}){
  await open(); const pics={}; if(images)for(const v of mem.views.values())if(v.image){ const b=await image(v.id); if(b)pics[v.id]=await toText(b); }
  return {format:FORMAT,schemaVersion:1,exported:now(),objects:list(),views:views(),favorites:[...mem.favorites],images:pics};
}
/* Checks everything first. With dryRun nothing is written. An object or view that is already here is left as it is. */
async function importData(data,{dryRun=false}={}){
  await open(); if(data?.format!==FORMAT||data.schemaVersion!==1||!Array.isArray(data.objects)||!Array.isArray(data.views))throw Error('This is not an Atlas backup.');
  const report={objects:0,views:0,images:0,favorites:0,existing:0,rejected:[]}, objects=[], vs=[], pics=[], objectIds=new Set(mem.objects.keys()), viewIds=new Set(mem.views.keys());
  for(const o of data.objects)try{ const c=cleanObject(o); if(objectIds.has(c.id))report.existing++; else {objectIds.add(c.id);objects.push(c);} }catch(e){ report.rejected.push({id:String(o?.id).slice(0,90),reason:e.message}); }
  for(const v of data.views)try{ const c=cleanView(v); if(viewIds.has(c.id)){ report.existing++; continue; } const p=data.images?.[c.id]; if(c.image&&typeof p==='string'){ const m=/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(p); if(!m||m[2].length>MAX_IMAGE*4/3+4)throw Error('Invalid picture'); pics.push({id:c.id,blob:new root.Blob([Uint8Array.from(root.atob(m[2]),x=>x.charCodeAt(0))],{type:m[1]})}); } else c.image=false; viewIds.add(c.id);vs.push(c); }catch(e){ report.rejected.push({id:String(v?.id).slice(0,90),reason:e.message}); }
  const fav=(Array.isArray(data.favorites)?data.favorites:[]).filter(x=>typeof x==='string'&&x.length<200&&!mem.favorites.has(x));
  Object.assign(report,{objects:objects.length,views:vs.length,images:pics.length,favorites:fav.length});
  if(!dryRun&&objects.length+vs.length+fav.length)await write(STORES,s=>{ for(const o of objects)s('objects').put(o); for(const v of vs)s('views').put(v); for(const p of pics)s('images').put(p); s('meta').put({id:'favorites',list:[...mem.favorites,...fav],featuredSeen:featuredIds}); });
  return report;
}
/* Pictures saved earlier in the Julia Album, copied (never moved) as objects with a view. Running it twice adds nothing. */
async function albumCaptures(){ if(root.indexedDB.databases&&!(await root.indexedDB.databases()).some(d=>d.name==='julia-album-v1'))return []; const r=root.indexedDB.open('julia-album-v1'); r.onupgradeneeded=()=>r.transaction.abort(); try{ const d=await wait(r); const l=d.objectStoreNames.contains('captures')?await wait(d.transaction('captures').objectStore('captures').getAll()):[]; d.close(); return l; }catch(e){ return []; } }
async function importAlbum({dryRun=false}={}){
  await open(); const report={found:0,added:0,existing:0,rejected:[]};
  for(const c of await albumCaptures()){
    report.found++; const vid='view:album-'+String(c.id).replace(/[^\w-]/g,''); if(mem.views.has(vid)){ report.existing++; continue; }
    try{ const coords={d:c.degree,c:c.c}, hash=String(c.labHash||'').replace(/^#/,'')||'f=julia&jp='+c.degree+'&c='+c.c.re+','+c.c.im;
      const draft=cleanObject({id:'user:album-'+String(c.id).replace(/[^\w-]/g,''),kind:'system',space:'unicritical',coords,title:c.title&&c.title!=='Lab capture'?c.title:'Julia capture · c = '+Atlas.complexText(c.c,6),notes:[c.status,c.note,'Chosen cycle length '+c.period].filter(Boolean).join('\n'),created:c.created}); cleanView({id:vid,hash});
      if(!dryRun){ const o=find('unicritical',coords)||await save(draft); await saveView({id:vid,object:o.id,title:'Album capture',hash,created:c.created,note:c.note},c.image instanceof root.Blob?c.image:null); } report.added++;
    }catch(e){ report.rejected.push({id:String(c.id),reason:e.message}); }
  }
  return report;
}
const subscribe=fn=>{ listeners.add(fn); return ()=>listeners.delete(fn); };
const api={open,list,get,find,save,remove,pins,pin,unpin,views,saveView,removeView,image,favorite,favorites:()=>[...mem.favorites],setFavorite,exportData,importData,importAlbum,subscribe,revision:()=>revision,ready:()=>!!db,cleanObject,cleanView};
return api;
});
