/* Versioned, data-only contract. No experiment code, DOM or engine imports. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ExperimentFormat=factory();})(globalThis,()=>{
'use strict';
const id=/^[a-z0-9]+(?:-[a-z0-9]+)*$/, cap=/^(layer|overlay|tool):[A-Za-z][A-Za-z0-9]*$/;
const fail=(where,msg)=>{throw new Error(where+': '+msg);};
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string'&&x.trim().length>0;
const keys=(x,allowed,where)=>{if(!obj(x))fail(where,'expected an object');for(const k of Object.keys(x))if(!allowed.includes(k))fail(where,'unknown field '+k);};
const nativePath=/^\/explore\/[a-z0-9-]+\/(?:[a-zA-Z0-9_-]+\.html)?$/;
const labPath='/explore/birth-of-structure-lab/';
function viewerURL(v){
 if(v.engine==='lab'||v.engine==='group')return labPath+'?embed=1&experiment=1#'+v.hash.replace(/^#/,'');
 if(v.engine==='native'){
  const u=new URL(v.url,'https://experiment.invalid');
  if(!v.url.startsWith('/explore/')||u.origin!=='https://experiment.invalid'||!nativePath.test(u.pathname)||u.pathname===labPath||u.pathname===labPath+'index.html')throw Error('Native viewer must be an existing /explore/ app or HTML page (use lab/group for Universal Lab).');
  return u.pathname+u.search+u.hash;
 }
 throw Error('Unknown engine '+v.engine);
}
function validateViewer(v,where){
 keys(v,['id','title','engine','hash','url','requires'],where);
 if(typeof v.id!=='string'||!id.test(v.id)||!str(v.title))fail(where,'viewer needs an id and title');
 if(!['lab','group','native'].includes(v.engine))fail(where,'unknown engine; specify missing capability instead');
 if(v.engine==='native'){
  if(!str(v.url)||v.hash!==undefined)fail(where,'native engines take a full local url, not a hash');
 }else{
  if(!str(v.hash)||v.url!==undefined||v.hash.length>8192||/%(?![0-9a-f]{2})/i.test(v.hash))fail(where,'expected a native viewer hash');
  const p=new URLSearchParams(v.hash.replace(/^#/,'').replace(/\+/g,'%2B'));
  if(!p.get(v.engine==='lab'?'f':'group')||p.has(v.engine==='lab'?'group':'f'))fail(where,'hash must identify the selected engine');
 }
 if(v.requires!==undefined&&(!Array.isArray(v.requires)||v.requires.some(c=>typeof c!=='string'||!cap.test(c))))fail(where,'requires must contain layer:, overlay: or tool: capability IDs');
 viewerURL(v);
}
function validateCatalog(raw){
 keys(raw,['version','experiments'],'catalog');
 if(raw.version!==1||!Array.isArray(raw.experiments))fail('catalog','expected version 1 and experiments array');
 const seen=new Set();
 for(const e of raw.experiments){
  const w='experiment '+(e?.id||'?');keys(e,['id','title','question','steps'],w);
  if(typeof e.id!=='string'||!id.test(e.id)||seen.has(e.id)||!str(e.title)||!str(e.question))fail(w,'unique slug, title and question required');
  seen.add(e.id);
  if(!Array.isArray(e.steps)||!e.steps.length||e.steps.length>30)fail(w,'expected 1–30 steps');
  for(const [i,s] of e.steps.entries()){
   const at=w+' step '+(i+1);keys(s,['title','instruction','observe','views','missing','control'],at);
   if(!str(s.title)||!str(s.instruction)||s.observe!==undefined&&!str(s.observe))fail(at,'title and instruction required');
   if(s.missing!==undefined&&!str(s.missing))fail(at,'missing must explain the missing capability');
   const views=s.views??[];
   if(!Array.isArray(views)||views.length>2||!views.length&&!s.missing)fail(at,'use 1–2 native views or explain missing capability');
   const ids=new Set();
   for(const v of views){validateViewer(v,at);if(ids.has(v.id))fail(at,'duplicate viewer id');ids.add(v.id);}
   if(s.control!==undefined){
    const c=s.control;keys(c,['label','min','max','step','initial','scale','zero','targets'],at+' control');
    if(!str(c.label)||![c.min,c.max,c.step,c.initial].every(Number.isFinite)||!(c.min<c.max&&c.step>0&&c.step<=c.max-c.min&&c.initial>=c.min&&c.initial<=c.max)||!['linear','log10'].includes(c.scale)||c.scale==='log10'&&(c.min< -300||c.max>300)||c.zero!==undefined&&typeof c.zero!=='boolean')fail(at,'invalid numeric slider');
    if(!Array.isArray(c.targets)||!c.targets.length||new Set(c.targets.map(t=>t?.view)).size!==c.targets.length)fail(at,'slider needs unique target views');
    for(const t of c.targets){
     keys(t,['view','key','format'],at+' target');
     if(!views.some(v=>v.id===t.view&&v.engine==='lab')||!['c','kp','klb','kla','kel','kmc','krb','jp','n','kn','km','it','R'].includes(t.key)||!['number','complex-real'].includes(t.format))fail(at,'slider target must be a supported Lab hash parameter');
     if(['c','kp','klb','kla','kel','kmc','krb'].includes(t.key)!==(t.format==='complex-real'))fail(at,'incorrect parameter format');
    }
   }
  }
 }
 return raw;
}
function controlValue(c,v,zero=false){return zero?0:c.scale==='log10'?10**v:v;}
function parameterHash(hash,target,value){
 const p=new URLSearchParams(hash.replace(/^#/,'').replace(/\+/g,'%2B'));
 const old=p.get(target.key);if(old===null)throw Error('Parameter '+target.key+' is not exposed by the current viewer.');
 p.set(target.key,target.format==='complex-real'?value+','+old.split(',')[1]:String(value));
 return '#'+p.toString();
}
return {validateCatalog,viewerURL,controlValue,parameterHash,labPath};
});
