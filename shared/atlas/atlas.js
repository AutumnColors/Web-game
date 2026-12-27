'use strict';
/* Mathematical Atlas: identities, catalogue queries and relations. No DOM, no engine, no storage: see links.js and store.js.
   An object is a space plus all of its defining coordinates. Names, cameras and layers are never part of an identity,
   and two records are the same object only when every stored coordinate is equal — never because they are close. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(require('./spaces.js'),null); else root.Atlas=factory(root.AtlasSpaces,document.currentScript&&document.currentScript.src); })(typeof globalThis!=='undefined'?globalThis:this,function(Spaces,self){
const isC=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&'re' in v&&'im' in v;
const num=v=>{ const x=+v; if(!Number.isFinite(x))throw Error('Not a finite number'); return x===0?0:x; };
const cNum=z=>[num(z.re),num(z.im)];
/* ---------- identity ---------- */
function trimmed(coeff){ const a=coeff.map(z=>Array.isArray(z)?[num(z[0]),num(z[1])]:cNum(z)); while(a.length>1&&a.at(-1)[0]===0&&a.at(-1)[1]===0)a.pop(); return a; }
// Coordinates that only matter for another choice (a custom τ, a bridge degree) are left out when that choice is not made.
function relevant(space,coords){ const def=Spaces.byId[space]; return def?def.coords.filter(d=>!d.when||coords[d.when[0]]===d.when[1]):[]; }
function normalizeCoords(space,coords){
  const out={};
  for(const d of relevant(space,coords)){
    const v=coords[d.key]; if(v===undefined||v===null)throw Error('Missing '+d.label);
    if(d.type==='complex')out[d.key]={re:num(v.re),im:num(v.im)};
    else if(d.type==='coefficients')out[d.key]=trimmed(v);
    else if(d.type==='select'){ if(!d.options.some(o=>o[0]===v))throw Error('Unknown '+d.label); out[d.key]=v; }
    else { const x=num(v); if((d.type==='int'||d.int)&&!Number.isInteger(x))throw Error(d.label+' must be a whole number'); if(d.min!==undefined&&x<d.min||d.max!==undefined&&x>d.max)throw Error(d.label+' must be from '+d.min+' to '+d.max); if(d.positive&&!(x>0))throw Error(d.label+' must be positive'); out[d.key]=x; }
  }
  return out;
}
const flat=v=>isC(v)?v.re+','+v.im:Array.isArray(v)?v.map(z=>z.join(',')).join(';'):String(v);
function identity(space,coords){ const c=normalizeCoords(space,coords); return space+'|'+Object.keys(c).map(k=>k+'='+flat(c[k])).join('|'); }
/* The parameter plane an object lies in, and where. `active` is the varied coefficient of a general polynomial: its current
   value is not part of the plane, so moving along the plane never changes which plane it is. */
function planeOf(space,coords,active){
  const def=Spaces.byId[space]; if(!def||!def.vary)return null;
  const c=normalizeCoords(space,coords);
  if(space==='general'){ const k=active??c.coeff.length-1, z=coeffAt(c.coeff,k); return {plane:generalPlane(c.coeff,k),re:z[0],im:z[1]}; }
  const at=c[def.vary], rest=Object.keys(c).filter(k=>k!==def.vary);
  return {plane:space+'|'+rest.map(k=>k+'='+flat(c[k])).join('|'),re:at.re,im:at.im};
}
const coeffAt=(a,k)=>a[k]||[0,0];
function generalPlane(coeff,k){ const a=trimmed(coeff.map((z,i)=>i===k?[0,0]:z)); return 'general|a'+k+'|'+flat(a); }
/* ---------- text ---------- */
const minus=t=>String(t).replace(/-/g,'−');
function complexText(z,digits){ const f=x=>minus(digits&&!Number.isInteger(x)?+x.toPrecision(digits):x); if(!z.im||digits&&Math.abs(z.im)<1e-13*Math.abs(z.re))return f(z.re); const im=(Math.abs(z.im)===1?'':f(Math.abs(z.im)))+'i'; return (z.re?f(z.re)+(z.im<0?' − ':' + '):z.im<0?'−':'')+im; }
// Accepts 1, -0.5i, 2+3i, 1/4, −0.8 + 0.156i. Returns {re, im, text:[re, im]} or null; the text keeps every digit that was typed.
function parseComplex(input){
  if(/[\d.i]\s+[\d.i]/i.test(String(input??'')))return null;   // two separate numbers, not one
  const t=String(input??'').replace(/[−–]/g,'-').replace(/\s+/g,'').replace(/\*?[ij]/gi,'i'); if(!t||t.length>400)return null;
  const N='(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?(?:/\\d+)?', term=new RegExp('([+-]?)('+N+')?(i?)','gyi');
  let at=0, re=null, im=null;
  while(at<t.length){ term.lastIndex=at; const m=term.exec(t); if(!m||!m[0]||at>0&&!m[1]||!m[2]&&!m[3])return null; at=term.lastIndex; const x=m[1].replace('+','')+(m[2]||'1'); if(m[3]){ if(im!==null)return null; im=x; } else { if(re!==null)return null; re=x; } }
  const val=x=>{ if(x===null)return 0; const [a,b]=x.split('/'); return b===undefined?+a:+a/+b; };
  const out={re:val(re),im:val(im),text:[re??'0',im??'0']}; return Number.isFinite(out.re)&&Number.isFinite(out.im)?out:null;
}
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹', sup=n=>String(n).split('').map(d=>SUP[d]).join('');
function polynomialText(coeff,max=5){
  const terms=trimmed(coeff).map((z,k)=>({z:{re:z[0],im:z[1]},k})).filter(t=>t.z.re||t.z.im).reverse(); if(!terms.length)return '0';
  const one=({z,k},first)=>{ const p=k?'z'+(k>1?sup(k):''):''; let sign=first?'':' + ', body; if(!z.im||!z.re){ const v=z.im||z.re, neg=v<0; sign=first?(neg?'−':''):neg?' − ':' + '; const a=+Math.abs(v).toPrecision(6); body=(a===1&&(p||z.im)?'':a)+(z.im?'i':''); } else body='('+complexText(z,5)+')'; return sign+body+p; };
  return terms.slice(0,max).map((t,i)=>one(t,!i)).join('')+(terms.length>max?' + … ('+terms.length+' terms)':'');
}
function coordsText(o,digits=10){
  const c=o.coords||{}; if(!Object.keys(c).length)return '';
  if(o.space==='general')return polynomialText(c.coeff);
  return relevant(o.space,c).filter(d=>!(o.space==='exponential'&&d.key==='map')).map(d=>(d.key==='lambda'?(['cubic','composition'].includes(o.space)?'a':'λ'):d.key==='c'&&o.space==='moonshine'?'C':{memory:'a',retention:'ρ',theta:'θ',kappa:'κ',tau:'τ'}[d.key]||d.key)+' = '+(d.type==='complex'?complexText(c[d.key],digits):d.type==='select'?d.options.find(x=>x[0]===c[d.key])[1]:minus(c[d.key]))).join(' · ');
}
/* ---------- catalogue ---------- */
const STATUS={exact:'Exact',solved:'Solved numerically',estimate:'Numerical estimate',approximation:'Finite approximation',unclassified:'Unclassified'};
const CATEGORIES=[['families','Families'],['systems','Systems'],['functions','Functions'],['fractals','Fractals'],['universality','Universality']];
const fold=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[−–]/g,'-').replace(/\s+/g,' ');
function index(data){
  const byId=new Map(), alias=new Map(), byIdentity=new Map();
  for(const r of data.records){
    if(byId.has(r.id))throw Error('Duplicate Atlas id '+r.id); byId.set(r.id,r);
    for(const a of r.aliases||[]){ if(alias.has(a))throw Error('Alias '+a+' is used twice'); alias.set(a,r.id); }
    if(r.coords&&r.kind!=='point')byIdentity.set(identity(r.space,r.coords),r);
  }
  return {byId,alias,byIdentity};
}
function create(data){
  const ix=index(data); let personal=[];
  const all=()=>[...personal,...data.records];
  const get=id=>personal.find(r=>r.id===id)||ix.byId.get(id)||ix.byId.get(ix.alias.get(id))||null;
  const text=r=>r._text||(Object.defineProperty(r,'_text',{value:fold([r.title,...(r.names||[]),r.formula,coordsText(r,17),r.classification,(r.tags||[]).join(' '),r.period?'period '+r.period+' p'+r.period:'',r.degree?'degree '+r.degree:'',r.id,...(r.aliases||[]),Spaces.byId[r.space]?.title,Spaces.byId[r.space]?.formula].filter(Boolean).join(' | ')),enumerable:false})._text);
  /* Landmarks (records marked `minor`) are the many computed points of parameter planes. They are listed only when asked for,
     or when a search finds nothing else, so that named systems are not buried. */
  function search({query='',category,kind,space,period,degree,status,origin,tag,minor=false,page=0,limit=60}={}){
    // "period 3" and "degree 4" inside a search are conditions, not words
    let q=fold(query).trim().replace(/\b(period|degree)\s*(\d+)\b/g,(_,k,v)=>{ if(k==='period')period=v; else degree=v; return ' '; });
    const words=q.split(' ').filter(Boolean), z=words.length?parseComplex(q):null;
    const pool=all().filter(r=>(!category||r.category===category)&&(!kind||r.kind===kind)&&(!space||r.space===space)&&(!period||r.period===+period)&&(!degree||r.degree===+degree)&&(!status||r.status===status)&&(!origin||(r.origin||'builtin')===origin)&&(!tag||(r.tags||[]).includes(tag)));
    const vary=r=>r.coords&&Spaces.byId[r.space]?.vary&&r.space!=='general'?r.coords[Spaces.byId[r.space].vary]:null;
    const exact=r=>!!z&&!!vary(r)&&vary(r).re===z.re&&vary(r).im===z.im;
    let hits=!words.length?pool:pool.filter(r=>exact(r)||words.every(w=>text(r).includes(w)));
    if(z&&hits.some(exact))hits=hits.filter(exact);   // a number that is stored somewhere means that number
    const named=hits.filter(r=>!r.minor), hidden=hits.length-named.length;
    const showMinor=minor||!named.length; if(!showMinor)hits=named;
    if(words.length){ q=q.trim(); const rank=r=>{ const t=fold(r.title); return (t===q?0:t.startsWith(q)?1:t.includes(q)?2:3)+(r.minor?10:0); }; hits=hits.map((r,i)=>[rank(r),i,r]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]); }
    return {total:hits.length,landmarks:showMinor?0:hidden,items:hits.slice(page*limit,(page+1)*limit),page,pages:Math.ceil(hits.length/limit)};
  }
  function related(id){
    const r=get(id); if(!r)return []; const out=[], seen=new Set([r.id]);
    const add=(type,to)=>{ const o=get(to); if(o&&!seen.has(o.id)){ seen.add(o.id); out.push({type,object:o}); } };
    for(const x of r.rel||[])add(x.type,x.to);
    for(const o of all())for(const x of o.rel||[])if(get(x.to)===r)add(INVERSE[x.type]||x.type,o.id);
    return out;
  }
  return {data,get,all,search,related,setPersonal:list=>{personal=list;},find:(space,coords)=>{ try{ const k=identity(space,coords); return personal.find(r=>r.coords&&r.kind!=='point'&&identity(r.space,r.coords)===k)||ix.byIdentity.get(k)||null; }catch(e){ return null; } },builtin:(space,coords)=>{ try{return ix.byIdentity.get(identity(space,coords))||null;}catch(e){return null;} },objectsForSpace:(space,minor=true)=>all().filter(r=>r.space===space&&(minor||!r.minor))};
}
const INVERSE={'accumulation of cascade':'converges to','converges to':'accumulation of cascade','belongs to class':'has member','has member':'belongs to class','constant of class':'has constant','fixed point of class':'has fixed point','truncation of':'has truncation','derived from':'source of','approaches':'limit of','boundary piece of':'is assembled from'};
let pending=null;
const dataURL=name=>new URL('data/'+name,self||'http://localhost/').href;
function ready(){ return pending||=fetch(dataURL('catalog.json'),{cache:'no-cache'}).then(r=>{ if(!r.ok)throw Error('Atlas catalogue: HTTP '+r.status); return r.json(); }).then(create).catch(e=>{ pending=null; throw e; }); }
// The unabridged source record behind a catalogue entry (rays, trees, orbits, series, checks). Loaded on demand.
const sources={};
async function sourceRecord(ref){ const file=ref.file; if(!file)return null; const d=await(sources[file]||=fetch(new URL(file,self).href).then(r=>{ if(!r.ok)throw Error('HTTP '+r.status); return r.json(); }).catch(e=>{ delete sources[file]; throw e; })); const list=ref.path.split('.').reduce((o,k)=>o?.[k],d); return Array.isArray(list)?list.find(x=>x.id===ref.id)||null:null; }
return {Spaces,STATUS,CATEGORIES,identity,normalizeCoords,relevant,planeOf,generalPlane,trimmed,parseComplex,complexText,polynomialText,coordsText,fold,create,ready,sourceRecord,isComplex:isC,base:self};
});
