'use strict';
/* Mathematical Atlas: identities, catalogue queries and relations. No DOM, no engine, no storage: see links.js and store.js.
   An object is a space plus all of its defining coordinates. Names, cameras and layers are never part of an identity,
   and two records are the same object only when every stored coordinate is equal — never because they are close. */
(function(root,factory){ if(typeof module==='object'&&module.exports)module.exports=factory(require('./spaces.js'),null); else root.Atlas=factory(root.AtlasSpaces,document.currentScript&&document.currentScript.src); })(typeof globalThis!=='undefined'?globalThis:this,function(Spaces,self){
const isC=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&'re' in v&&'im' in v;
const num=v=>{ if(typeof v!=='number'||!Number.isFinite(v))throw Error('Not a finite number'); return v===0?0:v; };
const cNum=z=>[num(z.re),num(z.im)];
/* ---------- identity ---------- */
function trimmed(coeff){ if(!Array.isArray(coeff)||!coeff.length||coeff.some(z=>Array.isArray(z)?z.length!==2:!isC(z)))throw Error('Invalid coefficients'); const a=coeff.map(z=>Array.isArray(z)?[num(z[0]),num(z[1])]:cNum(z)); while(a.length>1&&a.at(-1)[0]===0&&a.at(-1)[1]===0)a.pop(); return a; }
// Coordinates that only matter for another choice (a custom τ, a bridge degree) are left out when that choice is not made.
function relevant(space,coords){ const def=Spaces.byId[space]; return def?def.coords.filter(d=>!d.when||coords[d.when[0]]===d.when[1]):[]; }
function normalizeCoords(space,coords){
  if(!Spaces.byId[space]||!coords||typeof coords!=='object'||Array.isArray(coords))throw Error('Unknown space or invalid coordinates');
  const out={};
  for(const d of relevant(space,coords)){
    const v=coords[d.key]===undefined?d.default:coords[d.key]; if(v===undefined||v===null)throw Error('Missing '+d.label);
    if(d.type==='complex'){ const z={re:num(v.re),im:num(v.im)}; if(!d.optional||z.re||z.im)out[d.key]=z; }
    else if(d.type==='coefficients')out[d.key]=trimmed(v);
    else if(d.type==='select'){ if(!d.options.some(o=>o[0]===v))throw Error('Unknown '+d.label); out[d.key]=v; }
    else { const x=num(v); if((d.type==='int'||d.int)&&!Number.isInteger(x))throw Error(d.label+' must be a whole number'); if(d.min!==undefined&&x<d.min||d.max!==undefined&&x>d.max)throw Error(d.label+' must be from '+d.min+' to '+d.max); if(d.positive&&!(x>0))throw Error(d.label+' must be positive'); out[d.key]=x; }
  }
  return out;
}
const flat=v=>isC(v)?v.re+','+v.im:Array.isArray(v)?v.map(z=>z.join(',')).join(';'):String(v);
// Exact decimal/rational identity is separate from the binary64 approximation used by most engines.
function rational(t){
  if(typeof t!=='string'||t.length>200)throw Error('Invalid precise coordinate');
  const m=/^([+-]?)(\d+\.?\d*|\.\d+)(?:e([+-]?\d+))?(?:\/(\d+))?$/i.exec(t);
  if(!m)throw Error('Invalid precise coordinate');
  const power=Number(m[3]||0)-(m[2].split('.')[1]||'').length;
  if(!Number.isInteger(power)||Math.abs(power)>800)throw Error('Coordinate exponent out of range');
  let p=BigInt(m[2].replace('.',''))*(m[1]==='-'?-1n:1n),q=BigInt(m[4]||1);
  if(q===0n)throw Error('Zero denominator');
  if(power>=0)p*=10n**BigInt(power);else q*=10n**BigInt(-power);
  let a=p<0n?-p:p,b=q; while(b){const r=a%b;a=b;b=r;} return [p/a,q/a];
}
function numericText(t){ const [a,b]=t.split('/'); return b===undefined?Number(a):Number(a)/Number(b); }
function exactKey(n,t){
  if(t===undefined)return String(n);
  if(numericText(t)!==n)throw Error('Precise coordinate does not match its numerical projection');
  const f=rational(t).join('/'), fallback=rational(String(n)).join('/');
  return f===fallback?String(n):'@'+f;
}
function coordinatePair(o,k){
  const z=o.space==='general'?o.coords.coeff[Number(k.slice(1))]:o.coords[k], pair=Array.isArray(z)?z:[z.re,z.im];
  const literal=o.text?.[k]||(k===Spaces.byId[o.space]?.vary?o.decimal:null);
  if(Array.isArray(literal)&&literal.length===2&&literal.every((x,i)=>typeof x==='string'&&numericText(x)===pair[i]))return literal;
  return pair.map(String);
}
function cleanText(space,coords,text={}){
  if(!text||typeof text!=='object'||Array.isArray(text)||Object.keys(text).length>300)throw Error('Invalid coordinate text');
  const out={};
  for(const [k,v] of Object.entries(text)){
    const z=space==='general'&&/^a\d+$/.test(k)?coords.coeff[Number(k.slice(1))]:coords[k];
    const pair=Array.isArray(z)?z:isC(z)?[z.re,z.im]:null;
    if(!pair||!Array.isArray(v)||v.length!==2)throw Error('Invalid coordinate text');
    v.forEach((x,i)=>exactKey(pair[i],x)); out[k]=[...v];
  }
  return out;
}
function identity(space,coords,text){
  const c=normalizeCoords(space,coords), t=text?cleanText(space,c,text):{};
  const pair=(z,k)=>z.map((n,i)=>exactKey(n,t[k]?.[i])).join(',');
  return space+'|'+Object.keys(c).filter(k=>!(space==='joukowski'&&c.n===1&&k==='n')).map(k=>k+'='+(isC(c[k])?pair([c[k].re,c[k].im],k):Array.isArray(c[k])?c[k].map((z,i)=>pair(z,'a'+i)).join(';'):flat(c[k]))).join('|');
}
function recordIdentity(o){
  const text={...o.text}, vary=Spaces.byId[o.space]?.vary;
  if(o.decimal&&vary&&isC(o.coords[vary]))text[vary]??=coordinatePair(o,vary);
  return identity(o.space,o.coords,text);
}
// A terminating fraction can be sent to the precise Julia engine as a decimal; otherwise
// use the numerical projection and keep the exact fraction in the Atlas, explicitly labelled.
function decimalForLink(t,n){
  const [p,q]=rational(t); let d=q,a=0,b=0; while(d%2n===0n){d/=2n;a++;}while(d%5n===0n){d/=5n;b++;}
  if(d!==1n)return String(n);
  const scale=Math.max(a,b), scaled=p*2n**BigInt(scale-a)*5n**BigInt(scale-b), sign=scaled<0n?'-':'', digits=(scaled<0n?-scaled:scaled).toString().padStart(scale+1,'0');
  const result=sign+(scale?digits.slice(0,-scale)+'.'+digits.slice(-scale):digits);
  return result.length<=240?result:String(n);
}
function hasExtraPrecision(o){
  if(!o.coords||o.invalid||!Spaces.byId[o.space]?.coords.length)return false;
  return recordIdentity(o)!==identity(o.space,o.coords);
}
// Coordinate chart/return map are part of a selected point, not the underlying map.
function cleanContext(space,context={}){
  if(!context||typeof context!=='object'||Array.isArray(context))throw Error('Invalid coordinate context');
  const out={};
  if(space==='moonshine'){
    const chart=context.chart??'half',seed=context.seed??'upper',start=context.start??{re:.25,im:1.1};
    if(!['half','disk'].includes(chart)||!['upper','lower','custom'].includes(seed)||!isC(start)||!(num(start.im)>0))throw Error('Invalid Moonshine coordinates');
    out.chart=chart;out.seed=seed;out.start={re:num(start.re),im:num(start.im)};
  }
  if(context.returnMap){
    if(!['newton','moonshine'].includes(space)||out.chart==='disk')throw Error('Return-map point requires a supported Cartesian plane');
    const {period,q,scale}=context.returnMap;
    if(!Number.isInteger(period)||period<1||period>4096||!isC(q)||!isC(scale)||!Number.isFinite(num(q.re)+num(q.im))||!(Math.hypot(num(scale.re),num(scale.im))>0)||!Number.isFinite(1/Math.hypot(scale.re,scale.im)))throw Error('Invalid return map');
    out.returnMap={period,q:{re:q.re,im:q.im},scale:{re:scale.re,im:scale.im}};
  }
  return out;
}
function pointContext(o){
  if(o.context)return cleanContext(o.space,o.context);
  // V1 pins stored chart and return parameters in the plane key rather than in the object.
  const keys=new Map();
  for(const p of o.pins||[]){
    if(!p.plane.startsWith('z|'))continue;
    const c={}, chart=/\|chart=(half|disk)(?:\||$)/.exec(p.plane), ret=/\|return=(.+)$/.exec(p.plane);
    if(chart)c.chart=chart[1]; if(ret){const [period,q,scale]=JSON.parse(ret[1]);c.returnMap={period,q,scale};}
    const ctx=cleanContext(o.space,c);keys.set(pointContextKey(ctx),ctx);
  }
  if(keys.size>1)throw Error('This older point was saved in several coordinate planes. Reopen its original pins in the Lab.');
  return keys.size?[...keys.values()][0]:cleanContext(o.space);
}
const pointContextKey=c=>JSON.stringify([c.chart??null,c.returnMap??null]);
function pointIdentity(o){return recordIdentity(o)+'|z='+flat(o.z)+'|context='+pointContextKey(pointContext(o));}

/* The parameter plane an object lies in, and where. `active` is the varied coefficient of a general polynomial: its current
   value is not part of the plane, so moving along the plane never changes which plane it is. */
/* The coordinate a parameter plane varies. McMullen maps have two planes: λ (with c = 0) and c (with λ fixed). A map with c ≠ 0 lies
   only in the second; one with c = 0 lies in both, and `active` = 'c' says that the second was meant. */
function varied(space,coords,active){
  const def=Spaces.byId[space], k=def?.offsetSlice;
  return k&&(active===k||isC(coords?.[k])&&(coords[k].re||coords[k].im))?k:def?.vary??null;
}
function planeOf(space,coords,active,context){
  const def=Spaces.byId[space]; if(!def||!def.vary)return null;
  const c=normalizeCoords(space,coords);
  if(space==='general'){ const k=active??c.coeff.length-1, z=coeffAt(c.coeff,k); return {plane:generalPlane(c.coeff,k),re:z[0],im:z[1]}; }
  if(def.offsetSlice){   // two planes: the key names the varied coordinate and every fixed one
    const v=varied(space,c,active), at=c[v]||{re:0,im:0};
    return {plane:space+'|vary='+v+'|'+Object.keys(c).filter(k=>k!==v).map(k=>k+'='+flat(c[k])).join('|'),re:at.re,im:at.im};
  }
  const at=c[def.vary], rest=Object.keys(c).filter(k=>k!==def.vary&&!(space==='joukowski'&&c.n===1&&k==='n'));
  const suffix=space==='moonshine'&&context?.seed&&context.seed!=='upper'?'|seed='+context.seed+(context.seed==='custom'?'|start='+flat(context.start):''):'';
  return {plane:space+'|'+rest.map(k=>k+'='+flat(c[k])).join('|')+suffix,re:at.re,im:at.im};
}
/* ---------- McMullen records from before the c-plane was stored ----------
   Until this was fixed, a map zⁿ + λ/zᵐ + c was saved without c, a point of the c-plane was saved as λ, and both planes shared the pin
   key `mcmullen|n=…|m=…`. The c-plane did not exist before MCMULLEN_C_SLICE, so an older record is certainly a λ-plane record.
   For later ones the stored numbers cannot tell the two cases apart: they keep their old key, which belongs to neither plane. */
const MCMULLEN_C_SLICE=Date.parse('2026-12-30T10:46:12Z'), OLD_PLANE=/^mcmullen\|(n=\d+\|m=\d+)$/;
function currentPlane(plane,updated){ const m=OLD_PLANE.exec(plane); return m&&Date.parse(updated)<MCMULLEN_C_SLICE?'mcmullen|vary=lambda|'+m[1]:plane; }
/* What is known about such a record: null (nothing wrong), {kind:'ambiguous'}, or {kind:'affected', view, lambda, c} when a saved view
   of the object, which kept the complete link, shows another map. c is null when the view does not say which point was chosen. */
function historyIssue(o,views=[]){
  if(o.space!=='mcmullen'||o.origin!=='user'||o.invalid||!o.coords||o.coords.c||o.active==='c')return null;
  const pair=t=>{ const p=String(t??'').split(','), z={re:Number(p[0]),im:Number(p[1])}; return t&&p.length===2&&Number.isFinite(z.re)&&Number.isFinite(z.im)?z:null; };
  for(const v of views){
    const q=new URLSearchParams(v.hash), f=q.get('f'), offset=pair(q.get('kmc')), lambda=pair(q.get('kp')); if(!offset||!lambda||!['mcmullen','mcmparam'].includes(f))continue;
    const c=f==='mcmullen'?offset:pair(q.get('pc')), l=o.coords.lambda;
    if(l.re!==lambda.re||l.im!==lambda.im||c&&(c.re||c.im))return {kind:'affected',view:v,lambda,c};
  }
  return (o.pins||[]).some(p=>OLD_PLANE.test(p.plane))?{kind:'ambiguous'}:null;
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
  const out={re:val(re),im:val(im),text:[re??'0',im??'0']}; try{out.text.forEach(rational);}catch(e){return null;} return Number.isFinite(out.re)&&Number.isFinite(out.im)?out:null;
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
  return relevant(o.space,c).filter(d=>c[d.key]!==undefined&&!(o.space==='exponential'&&d.key==='map')).map(d=>(d.key==='lambda'?(['cubic','composition'].includes(o.space)?'a':'λ'):d.key==='c'&&o.space==='moonshine'?'C':{memory:'a',retention:'ρ',theta:'θ',kappa:'κ',tau:'τ'}[d.key]||d.key)+' = '+(d.type==='complex'?complexText(c[d.key],digits):d.type==='select'?d.options.find(x=>x[0]===c[d.key])[1]:minus(c[d.key]))).join(' · ');
}
// the family formula, with the optional term only when the object has it
function formulaOf(o){ const def=Spaces.byId[o.space]; return def?.offsetSlice&&o.coords?.[def.offsetSlice]?def.fullFormula:def?.formula||''; }
/* ---------- catalogue ---------- */
const STATUS={exact:'Exact',solved:'Solved numerically',estimate:'Numerical estimate',approximation:'Finite approximation',unclassified:'Unclassified'};
const CATEGORIES=[['families','Families'],['non-renormalizable','Non-renormalizable functions'],['systems','Systems'],['functions','Functions'],['fractals','Fractals'],['universality','Universality'],['groups','Groups'],['arithmetic-dynamics','Arithmetic Dynamics']];
const fold=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[−–]/g,'-').replace(/\s+/g,' ');
function index(data){
  const byId=new Map(), alias=new Map(), byIdentity=new Map();
  for(const r of data.records){
    if(byId.has(r.id))throw Error('Duplicate Atlas id '+r.id); byId.set(r.id,r);
    for(const a of r.aliases||[]){ if(alias.has(a))throw Error('Alias '+a+' is used twice'); alias.set(a,r.id); }
    if(r.coords&&r.kind!=='point')byIdentity.set(recordIdentity(r),r);
  }
  return {byId,alias,byIdentity};
}
function create(data,pickerData){
  const ix=index(data); let personal=[];
  const all=()=>[...personal,...data.records];
  const get=id=>personal.find(r=>r.id===id)||ix.byId.get(id)||ix.byId.get(ix.alias.get(id))||null;
  const text=r=>r.invalid?fold(r.title+' '+r.id):r._text||(Object.defineProperty(r,'_text',{value:fold([r.title,...(r.names||[]),r.formula,coordsText(r,17),r.classification,(r.tags||[]).join(' '),r.period?'period '+r.period+' p'+r.period:'',r.degree?'degree '+r.degree:'',r.id,...(r.aliases||[]),Spaces.byId[r.space]?.title,Spaces.byId[r.space]?.formula].filter(Boolean).join(' | ')),enumerable:false})._text);
  /* Landmarks (records marked `minor`) are the many computed points of parameter planes. They are listed only when asked for,
     or when a search finds nothing else, so that named systems are not buried. */
  function search({query='',category,kind,space,period,degree,status,origin,tag,minor=false,page=0,limit=60}={}){
    // "period 3" and "degree 4" inside a search are conditions, not words
    let q=fold(query).trim().replace(/\b(period|degree)\s*(\d+)\b/g,(_,k,v)=>{ if(k==='period')period=v; else degree=v; return ' '; });
    const words=q.split(' ').filter(Boolean), z=words.length?parseComplex(q):null;
    const pool=all().filter(r=>(!category||(category==='non-renormalizable'?r.kind==='family'&&Spaces.byId[r.space]?.group==='Non-renormalizable functions':r.category===category))&&(!kind||r.kind===kind)&&(!space||r.space===space)&&(!period||r.period===+period)&&(!degree||r.degree===+degree)&&(!status||r.status===status)&&(!origin||(r.origin||'builtin')===origin)&&(!tag||(r.tags||[]).includes(tag)));
    const vary=r=>!r.invalid&&r.coords&&Spaces.byId[r.space]?.vary&&r.space!=='general'?r.coords[Spaces.byId[r.space].vary]:null;
    const exact=r=>!!z&&!!vary(r)&&vary(r).re===z.re&&vary(r).im===z.im&&exactKey(z.re,z.text[0])===exactKey(z.re,coordinatePair(r,Spaces.byId[r.space].vary)[0])&&exactKey(z.im,z.text[1])===exactKey(z.im,coordinatePair(r,Spaces.byId[r.space].vary)[1]);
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
  let pickerPending;
  const picker=()=>pickerPending||=(async()=>{
    const rows=pickerData||await fetch(dataURL('picker.json'),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Atlas picker: HTTP '+r.status);return r.json();});
    if(rows.schemaVersion!==1||!Array.isArray(rows.rows)||rows.rows.some(r=>!ix.byId.has(r.objectId)))throw Error('Atlas picker references an unknown object');
    return rows.rows;
  })().catch(e=>{pickerPending=null;throw e;});
  return {data,get,all,search,related,picker,setPersonal:list=>{personal=list;},find:(space,coords,text)=>{ try{ const k=identity(space,coords,text); return personal.find(r=>!r.invalid&&r.coords&&r.kind!=='point'&&recordIdentity(r)===k)||ix.byIdentity.get(k)||null; }catch(e){ return null; } },builtin:(space,coords,text)=>{ try{return ix.byIdentity.get(identity(space,coords,text))||null;}catch(e){return null;} },objectsForSpace:(space,minor=true)=>all().filter(r=>r.space===space&&(minor||!r.minor))};
}
const INVERSE={'accumulation of cascade':'converges to','converges to':'accumulation of cascade','belongs to class':'has member','has member':'belongs to class','constant of class':'has constant','fixed point of class':'has fixed point','truncation of':'has truncation','derived from':'source of','approaches':'limit of','boundary piece of':'is assembled from'};
let pending=null;
const dataURL=name=>new URL('data/'+name,self||'http://localhost/').href;
function ready(){ return pending||=fetch(dataURL('catalog.json'),{cache:'no-cache'}).then(r=>{ if(!r.ok)throw Error('Atlas catalogue: HTTP '+r.status); return r.json(); }).then(create).catch(e=>{ pending=null; throw e; }); }
// The unabridged source record behind a catalogue entry (rays, trees, orbits, series, checks). Loaded on demand.
const sources={};
async function sourceRecord(ref){ const file=ref.file; if(!file)return null; const d=await(sources[file]||=fetch(new URL(file,self).href).then(r=>{ if(!r.ok)throw Error('HTTP '+r.status); return r.json(); }).catch(e=>{ delete sources[file]; throw e; })); const list=ref.path.split('.').reduce((o,k)=>o?.[k],d); return Array.isArray(list)?list.find(x=>x.id===ref.id)||null:null; }
return {Spaces,STATUS,CATEGORIES,identity,recordIdentity,pointIdentity,pointContext,pointContextKey,cleanContext,cleanText,coordinatePair,decimalForLink,hasExtraPrecision,normalizeCoords,relevant,varied,planeOf,currentPlane,historyIssue,formulaOf,generalPlane,trimmed,parseComplex,complexText,polynomialText,coordsText,fold,create,ready,sourceRecord,isComplex:isC,base:self};
});
