/* Lookup in the important-parameter records (important-parameters.js). Pure: no DOM, no family mathematics.
   A record belongs to one family and, through `fixed`, to one choice of its other parameters (degree, b, lattice, …); it is
   offered only when the configuration on screen makes exactly that choice. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(require('./important-parameters.js'),()=>require('../../explore/birth-of-structure-lab/family-kernels.js'));
  else root.ImportantParameters=factory(root.IMPORTANT_PARAMETERS,()=>root.FamilyKernels);
})(typeof globalThis!=='undefined'?globalThis:this,(records,kernels)=>{
'use strict';
const TAU=2*Math.PI, byFamily=new Map();
for(const r of records){ if(!byFamily.has(r.family)) byFamily.set(r.family,[]); byFamily.get(r.family).push(r); }
const same=(a,b)=>typeof a==='object'&&a?!!b&&a.re===b.re&&a.im===b.im:typeof a==='string'?a===b:a===Number(b);
/* Which records a configuration can use: family, normalized params, varied coordinate, plane and selected dynamical value. */
function locate(c){
  const FK=kernels(), s=FK?.SPACES[c.fractal];
  if(c.fractal==='multibrot') return {family:'multibrot',params:{d:c.power},coordinate:'c',plane:true};
  if(c.fractal==='julia') return Number.isInteger(c.juliaPower)&&c.juliaPower>2&&!['even','angle','split'].includes(c.degreeLens)?{family:'multibrot',params:{d:c.juliaPower},coordinate:'c',plane:false,value:c.seed}:null;
  if(c.fractal==='expparam') return {family:'exponential',params:{},coordinate:c.expParamCoord==='additive'?'c':'lambda',plane:true,additive:c.expParamCoord==='additive'};
  if(!s||!FK.FAMILIES[s.family].spaces.parameter) return null;
  const params=FK.normalized(s.family,c.fk?.[s.family]);
  const coordinate=s.family==='mcmullen'&&params.slice==='c'?'c':FK.paramKey(s.family);
  return {family:s.family,params,coordinate,plane:s.kind==='parameter',value:s.kind==='parameter'?undefined:params[coordinate]};
}
/* The existing McMullen records are λ coordinates for zⁿ + λ/zᵐ, never c coordinates for the translated slice.
   This guard also covers direct forSystem calls (e.g. the renormalization panel). Even at c = 0 the selected
   c-slice is not a λ journey. No translated-slice records have been verified yet. */
const applies=(r,at)=>!(r.family==='mcmullen'&&(at.params.slice==='c'||at.coordinate==='c'))&&Object.entries(r.fixed||{}).every(([k,v])=>same(v,at.params[k]));
/* One λ is c = log λ + 2πik in the additive exponential plane. Each counterpart is a point of its own with its own id;
   `canonical` names the stored record it comes from, whose digits (`decimal`) describe λ and not c. */
const BRANCHES=[-1,0,1], branchId=(id,k)=>id+'-log'+(k<0?'-minus-'+-k:k?'-plus-'+k:'');
function additive(r){
  const m=Math.hypot(r.value.re,r.value.im), t=Math.atan2(r.value.im,r.value.re);
  return BRANCHES.map(k=>{ const c={...r,id:branchId(r.id,k),canonical:r.id,branch:k,name:r.name+(k?' · '+(k<0?'−':'+')+' 2πi':''),value:{re:Math.log(m),im:t+TAU*k}}; delete c.decimal; return c; });
}
const RANK={accumulation:0,superstable:1,bifurcation:2,misiurewicz:3,landmark:4};
const rank=r=>RANK[r.kind]*1e6+(r.period||r.base||0);
let cached={key:null,list:[]};
/* Records of one family with these other parameters, accumulation points first. */
function forSystem(at){
  if(!at) return [];
  const key=JSON.stringify([at.family,at.coordinate,at.params,at.additive||0]);
  if(cached.key!==key){
    let list=(byFamily.get(at.family)||[]).filter(r=>applies(r,at)); if(at.additive) list=list.flatMap(additive);
    cached={key,list:list.sort((a,b)=>rank(a)-rank(b))};
  }
  return cached.list;
}
const list=c=>forSystem(locate(c));
/* Everything marked in a parameter plane: stored records, then the landmarks that are formulas of the other parameters
   (degree drops, −e_j, Heegner targets, …), which the family registry computes for the parameters on screen. */
function landmarks(c){
  const at=locate(c); if(!at?.plane) return [];
  const out=list(c).map(r=>({re:r.value.re,im:r.value.im,period:r.period,accumulation:r.kind==='accumulation'||undefined,kind:r.kind,label:shortName(r),title:r.name,record:r}));
  const FK=kernels();
  if(FK.SPACES[c.fractal]) for(const m of FK.markers(c,'exceptional',{})) if(!out.some(p=>Math.hypot(p.re-m.x,p.im-m.y)<1e-12)) out.push({re:m.x,im:m.y,kind:'landmark',label:m.label,title:m.label});
  return out;
}
function shortName(r){
  if(r.kind==='superstable') return r.window?'P'+r.period+' window':'P'+r.period;
  if(r.kind==='accumulation') return r.family==='moonshine'?r.name:r.repetition===3?'Tripling accumulation':r.base>2||r.group==='doubling-3'?'Accumulation · P'+r.base+' window':'Accumulation point';
  return r.name;
}
/* The record stored at this coordinate: a dynamical plane, or a point of a parameter plane. No tolerance: a rounded value is another
   parameter. This identifies the record; see precision() for how well the coordinate itself is known. */
function at(c,point){
  const where=locate(c), v=point||where?.value; if(!v) return null;
  return forSystem(where).find(r=>r.value.re===v.re&&r.value.im===v.im)||null;
}
/* Accumulation points to offer by name. Rotated copies of zᵈ + c, conj(z)ⁿ + c and McMullen maps are the same system up to conjugation. */
const isCopy=r=>/^rotation/.test(r.counterpart||'');
const accumulations=c=>list(c).filter(r=>r.kind==='accumulation'&&!isCopy(r));
const byId=id=>records.find(r=>r.id===id)||(byFamily.get('exponential')||[]).flatMap(additive).find(r=>r.id===id)||null;
const canonical=r=>r?.canonical?byId(r.canonical):r;
/* What the stored coordinate is worth. Equality with it identifies the record; it does not make the parameter mathematically exact.
   An estimate is never better than half a unit in the last place of the stored double. */
function precision(r){
  const size=Math.max(Math.abs(r.value.re),Math.abs(r.value.im)), rounding=size?2**(Math.floor(Math.log2(size))-53):0;
  if(r.kind==='accumulation'){ const u=Math.max(r.uncertainty||0,rounding); return {kind:'estimate',uncertainty:u,text:'numerical estimate, ±'+u.toExponential(0)}; }
  if(r.status==='exact') return {kind:'exact',uncertainty:rounding,text:'exact by formula, stored as a double'};
  return {kind:'solved',uncertainty:rounding,text:'numerical solution, stored as a double'};
}
/* A window that shows an accumulation point together with the last few centres of its cascade. */
function windowOf(r){
  if(r.span) return r.span;
  const near=records.filter(q=>q.family===r.family&&q.kind==='superstable'&&q.group===r.group&&(q.counterpart||'')===(r.counterpart||'')&&JSON.stringify(q.fixed)===JSON.stringify(r.fixed))
    .map(q=>Math.hypot(q.value.re-r.value.re,q.value.im-r.value.im)).filter(d=>d>0).sort((a,b)=>b-a);
  return near.length>2?2.5*near[2]:.1;
}
return {records,byFamily,canonical,precision,locate,byId,list,forSystem,landmarks,at,accumulations,isCopy,windowOf,shortName,applies};
});
