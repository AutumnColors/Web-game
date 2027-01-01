'use strict';
/* Builds data/catalog.json and data/report.json from the canonical sources. Run: node shared/atlas/tools/build-catalog.cjs
   --check fails when a generated file is not up to date. Nothing here computes mathematics: coordinates are copied exactly. */
const fs=require('node:fs'), path=require('node:path'), ROOT=path.join(__dirname,'../../..'), at=(...p)=>path.join(ROOT,...p);
const json=p=>JSON.parse(fs.readFileSync(at(p),'utf8'));
const L='explore/birth-of-structure-lab/', SRC='shared/atlas/sources/', U='shared/universality/';
globalThis.ExponentialMath=require(at(L+'exponential-math.js')); const F=globalThis.FamilyKernels=require(at(L+'family-kernels.js'));
const Atlas=require('../atlas.js'), Links=require('../links.js'), S=require(at('explore/julia-album/systems.js')), PARAMS=require(at('shared/parameters/important-parameters.js'));
const RF=require(at(U+'return-family.js'));
const src={comb:json(SRC+'combinatorial.json'),p8:json(SRC+'period8.json'),acc:json(SRC+'accumulations.json'),presets:json(SRC+'family-presets.json'),poly:json(SRC+'polynomial-gallery.json'),fractals:json(SRC+'fractals.json'),classes:json(U+'classes.json'),fixed:json(U+'fixed-points.json'),cascades:json(U+'cascade-estimates.json')};

const records=[], byKey=new Map(), alias=new Map(), merged=[], C=(re,im=0)=>({re,im});
/* Adds one source record. The same stored coordinates in the same space are one object with several sources; the first name is the
   title, later names and evidence are kept beside it. */
function add(r,legacy,source){
  const key=r.coords&&r.kind!=='point'?Atlas.identity(r.space,r.coords):null; if(r.coords)r.coords=Atlas.normalizeCoords(r.space,r.coords);
  let o=key&&byKey.get(key);
  if(o){
    merged.push([legacy,o.id]);
    if(r.title!==o.title)(o.names||=[]).includes(r.title)||o.names.push(r.title);
    for(const k of ['period','degree','classification','formula','decimal','uncertainty','view','layer','iterations','image','span','description','lab','active'])if(o[k]===undefined&&r[k]!==undefined)o[k]=r[k];
    if(o.status==='unclassified'&&r.status)o.status=r.status;
    if(o.classification!==r.classification&&r.classification)(o.more||=[]).push(r.classification);
    for(const t of r.tags||[])if(!(o.tags||=[]).includes(t))o.tags.push(t);
    if(r.rel)(o.rel||=[]).push(...r.rel); if(!r.minor)delete o.minor;
  } else { o=r; if(records.some(x=>x.id===r.id))throw Error('Duplicate id '+r.id); records.push(o); if(key)byKey.set(key,o); }
  if(alias.has(legacy))throw Error('Legacy id used twice: '+legacy); alias.set(legacy,o.id); (o.aliases||=[]).push(legacy); (o.sources||=[]).push(source);
  return o;
}
const from=(file,p,id)=>({file,path:p,id});
/* ---------- families ---------- */
for(const s of Atlas.Spaces.SPACES)records.push({id:'space:'+s.id,kind:'family',category:'families',space:s.id,title:s.title,formula:s.formula,classification:s.about,tags:[s.group],aliases:s.lab?['family:'+s.lab]:[]});
/* ---------- quadratic and unicritical systems ---------- */
const uni=(id,title,d,c,extra)=>({id:'system:unicritical:'+id,kind:'system',category:'systems',space:'unicritical',title,coords:{d,c:C(c.re,c.im)},degree:d,...extra});
for(const r of src.comb.records)add(uni(r.id,r.title,r.degree,r.c,{period:r.period,status:r.residual===0&&Number.isInteger(r.c.re)&&Number.isInteger(r.c.im)?'exact':'solved',classification:'Superattracting cycle of period '+r.period+(r.ancestryRoute?' · '+r.ancestryRoute:''),image:r.image||undefined,view:r.view,iterations:r.iterations,tags:['centre']}),'comb:'+r.id,from('sources/combinatorial.json','records',r.id));
for(const e of S.SPECIAL)add(uni(e.id,e.title,2,e.c,{status:'exact',classification:e.kind+' · '+e.check,formula:'c = '+e.expr,iterations:e.kind==='Siegel'?4000:1200,tags:[e.kind.toLowerCase()]}),'special:'+e.id,{origin:'explore/julia-album/systems.js SPECIAL',id:e.id});
for(const r of src.acc.records)add(uni('accumulation-'+r.id,r.title+' accumulation · degree '+r.degree,r.degree,r.c,{status:'estimate',classification:'Accumulation of '+r.title.toLowerCase()+' · '+r.status,image:r.image,view:r.view,iterations:r.iterations,tags:['accumulation'],span:.12}),'acc:'+r.id,from('sources/accumulations.json','records',r.id));
for(const p of src.classes.mandelbrotPoints)add(uni('point-'+p.id,p.name,2,p.center,{status:p.id==='misiurewicz-tip'?'exact':'estimate',classification:p.status,description:p.note,uncertainty:p.centerUncertainty,tags:[p.kind],span:.12}),'mandelbrot-point:'+p.id,from('../universality/classes.json','mandelbrotPoints',p.id));
for(const r of src.p8.records)add(uni(r.id,r.title,2,r.c,{period:8,status:'solved',minor:true,classification:'Superattracting cycle of period 8 · '+r.ancestryRoute,view:r.view,iterations:r.iterations,tags:['centre']}),'p8:'+r.id,from('sources/period8.json','records',r.id));
/* ---------- presets of the kernel families ---------- */
const STATUS=s=>!s?'unclassified':/^exact|theorem/.test(s)?'exact':s==='numerical'||/certified/.test(s)?'solved':'unclassified';
for(const e of src.presets.entries){
  const p=F.normalized(e.family,e.params), general=e.family==='general', o={id:(general?'polynomial:':'system:'+e.family+':')+e.id,kind:general?'polynomial':'system',category:general?'functions':'systems',space:e.family,title:e.name,coords:general?{coeff:p.coeff}:p,period:e.period??undefined,status:STATUS(e.classification?.status),classification:e.classification?e.classification.label+' ('+e.classification.status+')':undefined,layer:e.layer,view:e.view,iterations:e.iterations,tags:e.tags};
  if(general){o.active=p.active;o.degree=Atlas.trimmed(p.coeff).length-1;}
  add(o,'fk:'+e.id,from('sources/family-presets.json','entries',e.id));
}
/* ---------- exponential catalogue ---------- */
for(const e of ExponentialMath.catalog())add({id:'system:exponential:'+e.id,kind:'system',category:'systems',space:'exponential',title:e.name,coords:{map:e.system.family,lambda:e.system.lambda,n:e.system.n,a:e.system.a},status:'exact',classification:e.classification.label+' ('+e.classification.status+')',description:e.description,layer:e.layer,view:e.camera,tags:e.rotation?['rotation']:undefined},'exp:'+e.id,{origin:L+'exponential-math.js catalog()',id:e.id});
for(const n of [2,4,8,16,64,512])add({id:'system:exponential:bridge-'+n,kind:'system',category:'systems',space:'exponential',title:'Bridge n = '+n,coords:{map:'bridge',lambda:C(0,1),n},degree:n,status:'exact',classification:'Polynomial of degree '+n+' with fixed point 0 and multiplier i',rel:[{type:'approaches',to:'exp:exp-resonance-4'}],tags:['bridge']},'bridge:'+n,{origin:'explore/julia-album/systems.js bridgeDegrees',id:'bridge-'+n});
/* ---------- parameter landmarks ---------- */
for(const r of PARAMS){
  const uniD=r.family==='multibrot', exp=r.family==='exponential', space=uniD?'unicritical':r.family, def=Atlas.Spaces.byId[space], value=C(r.value.re,r.value.im);
  const coords=uniD?{d:r.fixed.d,c:value}:exp?{map:'classical',lambda:value}:{...F.normalized(r.family,{}),...r.fixed,...r.set,[def.vary]:value};
  const ctx=Object.entries(r.fixed||{}).map(([k,v])=>k+' = '+(Atlas.isComplex(v)?Atlas.complexText(v,6):v)).join(', ');
  add({id:'landmark:'+r.id,kind:'system',category:'systems',space,title:r.name+(ctx?' · '+ctx:''),coords,period:r.period,degree:uniD?r.fixed.d:undefined,minor:!(['logarithm','logsquared','logsine','logchirp','competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision'].includes(r.family)||r.kind==='accumulation'&&!/^rotation/.test(r.counterpart||'')),
    status:r.status==='exact'?'exact':r.status==='verified'?'solved':'estimate',classification:{accumulation:'Accumulation of period '+(r.repetition===3?'tripling':'doubling')+', base period '+r.base,superstable:'Superattracting cycle of period '+r.period,bifurcation:'Bifurcation',misiurewicz:'Misiurewicz parameter',landmark:'Landmark'}[r.kind],
    decimal:r.decimal,uncertainty:r.uncertainty,span:r.kind==='accumulation'?r.span:undefined,tags:[r.kind]},'param:'+r.id,from('../parameters/important-parameters.js','',r.id));
}
/* ---------- functions ---------- */
const g=RF.denseEven(src.classes.classes.find(c=>c.id==='real-doubling-2').function.coefficients.map(c=>c.value)), h=RF.denseEven(F.normalized('universality',{model:'unstable-h'}).imported.b), g24=RF.denseEven(F.ufpModel('feigenbaumfp').series.coefficients.slice(0,13));
const named={'g-star':g,h,'g-star-24':g24}, model={'g-star':{space:'universality',params:{model:'quadratic-doubling'},label:'Iterate g* in the Lab'},h:{space:'universality',params:{model:'unstable-h'},layer:'hbasin',iterations:64,view:{cx:0,cy:0,w:4.6},label:'Iterate H in the Lab'}};
for(const e of src.poly.entries){
  const coeff=Atlas.trimmed((e.source?named[e.source]:e.coefficients).map(v=>Array.isArray(v)?v:[v,0])), approx=!!e.source||/Taylor|Modular/.test(e.group);
  const o=add({id:'polynomial:'+e.id,kind:'polynomial',category:'functions',space:'general',title:e.title,formula:e.formula,coords:{coeff},active:e.active??0,degree:coeff.length-1,status:approx?'approximation':e.id==='logistic'?'estimate':'exact',classification:e.group,description:e.description,view:{cx:0,cy:0,w:e.width},tags:[e.group]},'poly:'+e.id,from('sources/polynomial-gallery.json','entries',e.id));
  if(model[e.id])o.lab=model[e.id];
  o.replay={normalization:e.normalization,width:e.width};
}
for(const m of F.UFP_MODELS){
  const f=src.fixed.models.find(x=>x.id===m.id);
  add({id:'function:'+m.id,kind:'function',category:'functions',space:'universal',title:(m.repetition===3?'Tripling fixed point · degree ':'Doubling fixed point · degree ')+m.criticalDegree,formula:m.repetition===3?'g(z) = α g(g(g(z/α)))':'g(z) = α g(g(z/α))',degree:m.criticalDegree,status:'approximation',classification:m.evaluation==='continuation'?'Series with analytic continuation':'Finite series, evaluated as a polynomial',description:f.normalization,lab:{space:m.family,params:{mode:'native'},label:'Iterate g in the Lab'},tags:['universality'],rel:[{type:'fixed point of class',to:'class:'+({2:m.repetition===3?'quadratic-tripling-upper':'quadratic-doubling',4:'quartic-doubling',6:'sextic-doubling'}[m.criticalDegree]||'')}].filter(x=>!x.to.endsWith(':'))},'ufp:'+m.family,from('../universality/fixed-points.json','models',m.id));
}
for(const m of F.UNIVERSAL_MODELS){
  if(m.id==='quadratic-doubling'){ alias.set('model:'+m.id,'polynomial:g-star'); records.find(r=>r.id==='polynomial:g-star').aliases.push('model:'+m.id); continue; }
  add({id:'function:model-'+m.id,kind:'function',category:'functions',space:'universal',title:m.name+' · short model',degree:m.id.startsWith('quartic')?4:m.id.startsWith('sextic')?6:2,status:'approximation',classification:'Short polynomial fitted to a finite return',lab:{space:'universality',params:{model:m.id},iterations:m.n,label:'Iterate it in the Lab'},tags:['universality'],rel:[{type:'fixed point of class',to:'class:'+m.id}]},'model:'+m.id,{origin:L+'family-kernels.js UNIVERSAL_MODELS',id:m.id});
}
/* ---------- fractals ---------- */
const LABGEO={koch:null,snow:{space:'koch',w:1.65},carpet:{space:'carpet',w:1.3},gasket:{space:'gasket',w:1.3},dust:{space:'dust',w:1.3}};
// The same set as a stored system: matched by definition, not by comparing rounded coordinates.
const SAME={basilica:'comb:p2-1-2',circle:'comb:p1-0',interval:'special:chebyshev',rabbit:'comb:p3-1-2'}, SETLAB={mandel:'f=mandelbrot&m=escape&x=-0.6&y=0&w=3.4&r=0',cubic:'f=multibrot&n=3&m=escape&x=0&y=0&w=3.4&r=0',tricorn:F.hashFor('antiparam',{n:2}),newton:F.hashFor('newton',{})};
for(const e of src.fractals.entries){
  const dict={id:'dict',label:'Construction and dimension',url:'../fractal-dictionary/?object='+e.id,where:'Fractal Dictionary'}, source=from('sources/fractals.json','entries',e.id);
  if(SAME[e.id]){ const o=records.find(r=>r.id===alias.get(SAME[e.id])); o.aliases.push('dict:'+e.id); alias.set('dict:'+e.id,o.id); o.sources.push(source); (o.extraLinks||=[]).push(dict); (o.names||=[]).push(e.name); if(e.dimension!=null)o.dimension=e.dimension; (o.tags||=[]).push('fractal dictionary'); merged.push(['dict:'+e.id,o.id]); continue; }
  add({id:'fractal:'+e.id,kind:'fractal',category:'fractals',space:'geometry',title:e.name,formula:e.formula.split('\n')[0],status:'exact',classification:e.family,description:e.geometry,dimension:e.dimension??undefined,dimensionExact:e.dimensionExact,preview:'fractal',tags:[e.family],
    lab:LABGEO[e.id]?{...LABGEO[e.id],label:'Zoom into it in the Lab'}:undefined,extraLinks:[...(SETLAB[e.id]?[{id:'lab',label:'Explore in the Lab',hash:SETLAB[e.id],url:Links.LAB+'#'+SETLAB[e.id],where:'Universal Lab'}]:[]),dict],rel:e.id==='snow'?[{type:'is assembled from',to:'dict:koch'}]:undefined},'dict:'+e.id,source);
}
add({id:'fractal:binary-tree',kind:'fractal',category:'fractals',space:'geometry',title:'Binary ghost tree',formula:'Two branches at ±32°, scale 0.65',status:'exact',classification:'Self-similar',lab:{space:'tree',w:2.7,label:'Zoom into it in the Lab'},tags:['Self-similar']},'lab:tree',{origin:L+'geometry.js GEOMETRIC',id:'tree'});
/* ---------- universality: classes, constants, cascades ---------- */
const mp=id=>src.classes.mandelbrotPoints.find(p=>p.id===id), legacy=id=>src.classes.classes.find(c=>c.id===id), fp={2:'feigenbaum-doubling-2',4:'feigenbaum-doubling-4',6:'feigenbaum-doubling-6',12:'feigenbaum-doubling-12'};
const conj=z=>z.im===undefined?z:C(z.re,-z.im);
for(const k of src.classes.returnClasses){
  const base=k.derivedFrom?src.classes.returnClasses.find(x=>x.id===k.derivedFrom.class):k, flip=k.derivedFrom?conj:z=>z;
  const alpha=flip(base.alpha.legacyClass?C(legacy(base.alpha.legacyClass).alpha):C(base.alpha.re,base.alpha.im)), delta=flip(base.delta.mandelbrotPoint?C(mp(base.delta.mandelbrotPoint).action.re,mp(base.delta.mandelbrotPoint).action.im):C(legacy(base.delta.legacyClass).delta));
  const point={'quadratic-doubling':'mandelbrot-point:doubling','quadratic-tripling-upper':'mandelbrot-point:tripling-upper','quadratic-tripling-lower':'mandelbrot-point:tripling-lower','quartic-doubling':'acc:d4-p2','sextic-doubling':'acc:d6-p2'}[k.id];
  add({id:'class:'+k.id,kind:'class',category:'universality',space:'universal',title:k.name,degree:base.criticalDegree,status:'estimate',classification:'Critical degree '+base.criticalDegree+' · period ×'+base.repetition,description:base.notes||base.reason,values:{α:alpha,δ:delta},tags:['class'],rel:[{type:'has member',to:point},...(k.legacyClass?[{type:'has member',to:{'real-doubling-2':'poly:logistic'}[k.legacyClass]}].filter(x=>x.to):[])]},'class:'+k.id+':source',from('../universality/classes.json','returnClasses',k.id));
  const fix=base.repetition===2?src.fixed.models.find(m=>m.id===fp[base.criticalDegree]):null;
  add({id:'constant:alpha:'+k.id,kind:'constant',category:'universality',space:'universal',title:'α · '+k.name,value:fix?C(+fix.alpha):alpha,decimal:fix?[String(fix.alphaText||fix.alpha),'0']:undefined,degree:base.criticalDegree,status:'estimate',classification:'Spatial scaling constant',description:base.alpha.provenance,alternatives:fix?[{value:alpha,source:'Finite cascade estimate stored with the class'}]:undefined,tags:['constant'],rel:[{type:'constant of class',to:'class:'+k.id}]},'alpha:'+k.id,{origin:fix?U+'fixed-points.json':U+'classes.json',id:fix?fix.id:k.id});
  add({id:'constant:delta:'+k.id,kind:'constant',category:'universality',space:'universal',title:'δ · '+k.name,value:delta,degree:base.criticalDegree,status:'estimate',classification:'Parameter scaling constant',description:base.delta.provenance,alternatives:base.delta.mandelbrotPoint&&k.legacyClass?[{value:C(legacy(k.legacyClass).delta),source:'Finite cascade estimate stored with the class'}]:undefined,tags:['constant'],rel:[{type:'constant of class',to:'class:'+k.id}]},'delta:'+k.id,{origin:U+'classes.json',id:k.id});
}
{ const m=src.fixed.models.find(x=>x.id===fp[12]); add({id:'constant:alpha:degree-12-doubling',kind:'constant',category:'universality',space:'universal',title:'α · Period doubling, critical degree 12',value:C(+m.alpha),degree:12,status:'estimate',classification:'Spatial scaling constant',tags:['constant'],rel:[{type:'constant of class',to:'ufp:feigenbaum12fp'}]},'alpha:degree-12-doubling',{origin:U+'fixed-points.json',id:m.id}); }
src.cascades.paths.forEach((p,i)=>{
  const id='d'+p.d+'-m'+p.m+(src.cascades.paths.filter(q=>q.d===p.d&&q.m===p.m).length>1?'-'+src.cascades.paths.filter((q,j)=>j<i&&q.d===p.d&&q.m===p.m).length:'');
  const lim=add(uni('cascade-limit-'+id,'Limit of period ×'+p.m+' · degree '+p.d,p.d,p.limit,{status:'estimate',classification:'Accumulation of period ×'+p.m+' · experimental estimate',tags:['accumulation'],span:.12}),'cascade-limit:'+id,{origin:U+'cascade-estimates.json',id:String(i)});
  add({id:'cascade:'+id,kind:'cascade',category:'universality',space:'unicritical',title:'Cascade · period ×'+p.m+' · degree '+p.d,degree:p.d,status:'estimate',classification:p.centers.length+' computed centres · '+src.cascades.method.split('.')[0],values:{α:p.alpha,δ:p.delta},centers:p.centers,limit:p.limit,tags:['cascade'],rel:[{type:'converges to',to:lim.id}]},'cascade-path:'+id,{origin:U+'cascade-estimates.json',id:String(i)});
});
/* ---------- relations stated by the sources ---------- */
const rec=id=>records.find(r=>r.id===(alias.get(id)||id)), rel=(a,type,b)=>{ const o=rec(a); if(!o||!rec(b))throw Error('Relation '+a+' → '+b); (o.rel||=[]).push({type,to:rec(b).id}); };
for(const r of src.p8.records)if(r.conjugate&&r.id<r.conjugate)rel('p8:'+r.id,'conjugate of','p8:'+r.conjugate);
for(const r of src.comb.records)if(r.reflectionId&&r.reflectionId!==r.id)rel('comb:'+r.id,'conjugate of','comb:'+r.reflectionId);
for(const [a,b] of [['basilica','comb:p2-1-2'],['quadratic','comb:p1-0'],['feigenbaum-quadratic','mandelbrot-point:doubling']])rel('poly:'+a,'same map as',b);
rel('poly:logistic','conjugate to','mandelbrot-point:doubling'); rel('dict:logistic','conjugate to','mandelbrot-point:doubling'); rel('poly:g-star-24','truncation of','ufp:feigenbaumfp'); rel('poly:g-star','fixed point of class','class:quadratic-doubling'); rel('poly:h','belongs to class','class:quadratic-doubling'); rel('exp:poly-imaginary-unit','compared with','exp:exp-resonance-4');
for(const r of src.comb.records){ const e=S.polyRepresentations(r,2,src.classes).renormalized; if(e?.renormalization){ const p=src.classes.mandelbrotPoints.find(x=>x.center.re===e.renormalization.c.re&&x.center.im===e.renormalization.c.im); rel('comb:'+r.id,'converges to','mandelbrot-point:'+p.id); } }
// Two independent estimates of one limit, one rounding step apart: both kept, one listed.
for(const d of [4,6]){ rel('param:multibrot-d'+d+'-doubling','other estimate of','acc:d'+d+'-p2'); rec('param:multibrot-d'+d+'-doubling').minor=true; }
for(const r of PARAMS)if(r.kind==='accumulation'&&r.universality&&rec('class:'+r.universality)&&!rec('param:'+r.id).minor)rel('param:'+r.id,'belongs to class','class:'+r.universality);
/* ---------- finite groups (different object type, no dynamical plane) ---------- */
for(const g of require('../sources/groups.js').records)records.push({id:'group:'+g.id,kind:'group',category:'groups',title:g.sym+' · '+g.name,formula:g.parameter?(g.id==='cn'?'Order n':'Order 2n'):'Order '+g.order,status:'exact',classification:g.feature,group:g.id,tags:[g.name,g.sym,g.id],description:g.note});
/* ---------- arithmetic dynamics (no fractal plane) ---------- */
for(const r of json(SRC+'arithmetic-dynamics.json').records)records.push(r);
/* ---------- tidy, check, report ---------- */
for(const r of records){
  if(r.rel){ r.rel=r.rel.map(x=>({type:x.type,to:alias.get(x.to)||x.to})).filter((x,i,a)=>x.to!==r.id&&a.findIndex(y=>y.to===x.to&&y.type===x.type)===i); for(const x of r.rel)if(!records.some(o=>o.id===x.to))throw Error(r.id+' → missing '+x.to); if(!r.rel.length)delete r.rel; }
  if(r.minor===false)delete r.minor; if(!r.tags?.filter(Boolean).length)delete r.tags;
}
const near=[]; { const u=records.filter(r=>r.space==='unicritical'&&r.coords); for(let i=0;i<u.length;i++)for(let j=i+1;j<u.length;j++)if(u[i].coords.d===u[j].coords.d){ const d=Math.hypot(u[i].coords.c.re-u[j].coords.c.re,u[i].coords.c.im-u[j].coords.c.im); if(d<1e-7)near.push([u[i].id,u[j].id,d]); } }
const bad=legacy('real-doubling-2').members.find(m=>m.name==='Quadratic').accumulation;
const expected={'comb:':src.comb.records.length,'p8:':src.p8.records.length,'acc:':src.acc.records.length,'fk:':src.presets.entries.length,'poly:':src.poly.entries.length,'param:':PARAMS.length,'dict:':src.fractals.entries.length,'mandelbrot-point:':src.classes.mandelbrotPoints.length,'ufp:':src.fixed.models.length,'exp:':ExponentialMath.catalog().length,'cascade-path:':src.cascades.paths.length,'special:':S.SPECIAL.length};
const counts=Object.fromEntries(Object.entries(expected).map(([k,n])=>[k,{source:n,resolved:[...alias.keys()].filter(a=>a.startsWith(k)).length}]));
for(const [k,v] of Object.entries(counts))if(v.source!==v.resolved)throw Error(k+' '+v.resolved+' of '+v.source+' records resolved');
const categories={}; for(const r of records){ const c=categories[r.category]||={total:0,landmarks:0}; c.total++; if(r.minor)c.landmarks++; }
const report={schemaVersion:1,note:'Generated. Every record of every source, and the object it became.',records:records.length,categories,counts,merged:merged.map(([a,b])=>({legacy:a,object:b})),conflicts:[{objects:['system:unicritical:accumulation-d2-p2'],kept:-1.4011551890920506,rejected:bad,where:U+'classes.json classes[0].members[0].accumulation',reason:'A finite cascade estimate that differs in the 14th decimal, about 100 times the stated uncertainty of the reference value (45-digit computation in the same file). Not imported.'}],nearButDifferent:near.map(([a,b,d])=>({a,b,distance:d})),unresolved:[]};
const catalog='{"schemaVersion":1,"records":[\n'+records.map(r=>JSON.stringify(r)).join(',\n')+'\n]}\n';
// Generated compatibility views preserve every named-system choice and alternate representation.
const picker=S.systems({combinatorial:src.comb.records,accumulation:src.acc.records,period8:src.p8.records,dictionary:src.classes,exponential:ExponentialMath.catalog(),familyPresets:src.presets.entries,library:require(at('shared/parameters/library.js'))}).map(s=>{
  const objectId=alias.get(s.ref)||alias.get(s.ref.replace(/^fk:accumulation-/,'param:'));
  if(!objectId)throw Error('Picker has no Atlas object: '+s.ref);
  const {ref,name,family,degree,period,classification,reps,defaultRep,image}=s;
  return {ref,objectId,name,family,degree,period,classification,reps,defaultRep,image,...(s.record?.params?{record:{params:s.record.params}}:{})};
});
/* The Julia Album keeps its old file addresses: exact copies, never edited. */
const out={'shared/atlas/data/catalog.json':catalog,'shared/atlas/data/picker.json':'{"schemaVersion":1,"rows":[\n'+picker.map(r=>JSON.stringify(r)).join(',\n')+'\n]}\n','shared/atlas/data/report.json':JSON.stringify(report,null,1)+'\n'};
for(const [a,b] of [['combinatorial','combinatorial'],['period8','period8'],['accumulations','records'],['family-presets','family-presets'],['polynomial-gallery','polynomial-gallery']])out['explore/julia-album/'+b+'.json']=fs.readFileSync(at(SRC+a+'.json'),'utf8');
let stale=[]; for(const [p,t] of Object.entries(out)){ const old=fs.existsSync(at(p))?fs.readFileSync(at(p),'utf8'):null; if(old!==t){ stale.push(p); if(!process.argv.includes('--check')){ fs.mkdirSync(path.dirname(at(p)),{recursive:true}); fs.writeFileSync(at(p),t); } } }
if(process.argv.includes('--check')&&stale.length){ console.error('Out of date: '+stale.join(', ')+'\nRun node shared/atlas/tools/build-catalog.cjs'); process.exit(1); }
if(require.main===module)console.log(records.length+' objects · '+JSON.stringify(categories)+' · merged '+merged.length+' · near '+near.length+' · '+(catalog.length/1024|0)+' KB'+(stale.length?' · wrote '+stale.length:''));
