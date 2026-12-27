// The Mathematical Atlas owns the curated registry (shared/atlas/sources). Replay systems own their dense complex coefficients; editing never mutates
// another preset.
const registryURL=new URL('../atlas/sources/polynomial-gallery.json',import.meta.url);
const classesURL=new URL('classes.json',import.meta.url);
let pending;
export const scale=-.39953528;
const pair=v=>Array.isArray(v)?[...v]:[v,0];
export function resolveEntries(data,{g,h,g24}){
 if(data?.schemaVersion!==1||!Array.isArray(data.entries))throw Error('Invalid polynomial gallery');
 const ids=new Set();
 return data.entries.map(e=>{
  if(!/^[a-z0-9-]+$/.test(e.id)||ids.has(e.id))throw Error('Invalid or duplicate polynomial ID');
  ids.add(e.id);
  const raw=e.source==='g-star'?g:e.source==='h'?h:e.source==='g-star-24'?g24:e.coefficients;
  const coefficients=raw?.map(pair);
  if(!coefficients||coefficients.length<3||coefficients.length>33||coefficients.some(c=>c.length!==2||!c.every(Number.isFinite))||coefficients.at(-1).every(v=>v===0))throw Error('Invalid coefficients: '+e.id);
  if(!['return','fixed'].includes(e.normalization)||!Number.isFinite(e.width)||e.width<=0)throw Error('Invalid viewing defaults: '+e.id);
  const active=e.active??0;
  if(!Number.isInteger(active)||active<0||active>=coefficients.length)throw Error('Invalid active coefficient: '+e.id);
  return {...e,coefficients,degree:coefficients.length-1,active};
 });
}
async function json(url){const r=await fetch(url);if(!r.ok)throw Error('Could not load '+url.pathname.split('/').pop());return r.json();}
export function loadGallery(){
 if(!pending)pending=Promise.all([json(registryURL),json(classesURL)]).then(([data,classes])=>{
  const RF=globalThis.UniversalityReturnFamily;
  const g=RF.denseEven(classes.classes.find(c=>c.id==='real-doubling-2').function.coefficients.map(c=>c.value));
  const h=RF.denseEven(globalThis.FamilyKernels.normalized('universality',{model:'unstable-h'}).imported.b);
  const g24=RF.denseEven(globalThis.FamilyKernels.ufpModel('feigenbaumfp').series.coefficients.slice(0,13));
  return resolveEntries(data,{g,h,g24});
 }).catch(e=>{pending=null;throw e;});
 return pending;
}
export function replaySystem(entry){
 return {family:'editable',title:entry.title,viewWidth:entry.width,coefficients:entry.coefficients.map(pair),d:entry.degree,m:2,p:1,levels:5,c:[0,0],normalization:entry.normalization,...(entry.normalization==='fixed'?{scale}:{})};
}
export function addOptions(select,entries,prefix='gallery:'){
 const groups=new Map();
 for(const e of entries){
  let group=groups.get(e.group);
  if(!group){group=document.createElement('optgroup');group.label=e.group;groups.set(e.group,group);select.append(group);}
  group.append(new Option(e.title,prefix+e.id));
 }
}
