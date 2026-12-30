'use strict';
// Registry validation. The records were solved in 50-digit Python; here every one is checked again with the Lab's own double-precision kernels.
const {test}=require('node:test'),assert=require('node:assert/strict');
const L=require('./library.js'),lab='../../explore/birth-of-structure-lab/';
const FK=require(lab+'family-kernels.js'),A=require(lab+'renormalization-adapters.js'),N=require(lab+'newton-renormalization.js');
const saved=require('../universality/classes.json'),registry=require('../universality/return-field.js').buildRegistry(saved);
const dynamical=r=>{
  if(r.family==='multibrot') return {fractal:'julia',juliaPower:r.fixed.d,seed:r.value,degreeLens:null};
  const fk=FK.defaults(); fk[r.family]=FK.normalized(r.family,{...fk[r.family],...r.fixed,...r.set,[FK.paramKey(r.family)]:{...r.value}});
  return {fractal:FK.FAMILIES[r.family].spaces.dynamical.id,fk};
};
const parameter=(family,own={})=>family==='multibrot'?{fractal:'multibrot',power:own.d}:{fractal:FK.FAMILIES[family].spaces.parameter.id,fk:{...FK.defaults(),[family]:FK.normalized(family,own)}};
const out=new Float64Array(4),of=kind=>L.records.filter(r=>r.kind===kind);
function run(a,n,q){ return a.run(n,q.re,q.im,out)?NaN:Math.hypot(out[0]-q.re,out[1]-q.im); }

test('every record is complete, unique and inside its schema',()=>{
  const ids=new Set(),places=new Set();
  for(const r of L.records){
    assert.ok(r.id&&!ids.has(r.id),'id '+r.id); ids.add(r.id);
    const place=JSON.stringify([r.family,r.fixed,r.value,r.kind,r.set]); assert.ok(!places.has(place),'duplicate '+r.id); places.add(place);
    assert.ok(r.family==='multibrot'||r.family==='exponential'||FK.FAMILIES[r.family]?.spaces.parameter,r.id);
    assert.ok(Number.isFinite(r.value.re)&&Number.isFinite(r.value.im),r.id);
    if(r.decimal) assert.deepEqual([Number(r.decimal[0]),Number(r.decimal[1])].map(x=>x||0),[r.value.re||0,r.value.im||0],r.id+': the double is the rounded decimal');
    assert.ok(['accumulation','superstable','bifurcation','misiurewicz','landmark'].includes(r.kind),r.id);
    assert.ok(['verified numerical estimate','verified','exact'].includes(r.status),r.id);
    assert.ok(r.name&&r.source,r.id);
    if(r.kind==='superstable') assert.ok(r.period>=1&&(r.center||r.family==='newton'||r.status==='exact'),r.id);
    if(r.kind==='accumulation'){ assert.ok(r.base>=1&&r.repetition>=2&&r.center&&r.criticalOrder>=2&&r.uncertainty>0,r.id); if(r.universality) assert.ok(registry.classes.some(k=>k.id===r.universality&&k.criticalDegree===r.criticalOrder&&k.repetition===r.repetition),r.id+' names a class of the dictionary'); }
  }
});

test('superstable records: the critical orbit closes after the stated period and not earlier',()=>{
  for(const r of of('superstable')){
    if(!r.center) continue;
    const a=A.adapter(dynamical(r)),q=a.centers.find(c=>c.id===r.center); assert.ok(q,r.id+' centre');
    let near=Infinity; for(let d=1;d<r.period;d++) if(r.period%d===0) near=Math.min(near,run(a,d,q));
    const closed=run(a,r.period,q); assert.ok(closed<1e-9&&closed<1e-2*near,r.id+' '+closed+' '+near);
  }
});

test('bifurcation records: a cycle with exactly the stated multiplier',()=>{
  let checked=0;
  for(const r of of('bifurcation')){
    if(!r.point||r.family==='exponential') continue;
    const a=A.adapter(dynamical(r)); assert.ok(run(a,r.period,r.point)<1e-9,r.id);
    assert.ok(Math.hypot(out[2]-r.multiplier[0],out[3]-r.multiplier[1])<1e-7,r.id+' '+out[2]); checked++;
  }
  assert.ok(checked>100);
});

test('accumulation records: this orbit confirms the class, centre, base period and repetition by itself',()=>{
  for(const r of of('accumulation')){
    const a=A.adapter(dynamical(r)),q=a.center(r.center); assert.equal(q?.id,r.center,r.id); assert.equal(q.order,r.criticalOrder,r.id);
    if(r.universality){ const k=A.automatic(A.match(a,q,r.base,r.repetition,registry)); assert.equal(k?.id,r.universality,r.id); assert.equal(k.evidence,'confirmed',r.id); }
    else{ const rows=A.displacements(a,q,r.base,r.repetition,6),x=[4,5].map(k=>A.measuredAlpha(rows,k)); assert.ok(Math.hypot(x[0].re-x[1].re,x[0].im-x[1].im)<.01*Math.abs(x[1].re),r.id+': measured α settles'); }
    // the panel recognises exactly this parameter and not a rounded one
    assert.equal(A.recognised(a,registry,saved)?.id,r.id);
    const near={...r,value:{re:r.value.re*(1+1e-12),im:r.value.im*(1+1e-12)}}; assert.equal(A.recognised(A.adapter(dynamical(near)),registry,saved),null);
  }
});

test('ordinary parameters are never listed as accumulation points; ratios are those of the class',()=>{
  const expected={'quadratic-doubling':4.6692,'quartic-doubling':7.2847,'sextic-doubling':9.2963};
  for(const r of of('accumulation')) if(expected[r.universality]&&r.ratio) assert.ok(Math.abs(r.ratio/expected[r.universality]-1)<2e-4,r.id+' '+r.ratio);
  for(const r of of('superstable')) assert.equal(A.recognised(A.adapter(dynamical(r)),registry,saved),null,r.id);
});

test('sine: the real cascade, its limit and its counterparts',()=>{
  const c=parameter('sine'),list=L.landmarks(c),limit=L.byId('sine-doubling');
  assert.equal(limit.value.re,2.7192974720202567); assert.equal(limit.center,'k0');
  const legacy=saved.classes.find(k=>k.id==='real-doubling-2').members.find(k=>k.name==='Sine');
  assert.ok(Math.abs(Math.PI*legacy.accumulation-limit.value.re)<1e-14,'agrees with the universality dictionary to its double-precision search');
  const centers=[...new Set(list.filter(p=>p.record?.group==='doubling'&&p.kind==='superstable'&&p.re>0).map(p=>p.re))].sort((a,b)=>a-b);
  assert.equal(centers[0],Math.PI/2); assert.ok(centers.length>=7);
  const d=centers.slice(1).map((x,i)=>x-centers[i]),ratio=d[d.length-2]/d[d.length-1]; assert.ok(Math.abs(ratio-4.669201609)<1e-3,'δ '+ratio);
  // f₋λ = −f_λ: a period-doubling limit has a mirror image, where the odd base period 1 becomes 2; tripling limits do not
  assert.equal(L.byId('sine-doubling-mirror').base,2);
  assert.ok(!list.some(p=>p.accumulation&&p.record.repetition===3&&p.re<0));
});

test('records follow the family parameters on screen, and never leak into another family',()=>{
  assert.notDeepEqual(L.accumulations(parameter('mcmullen',{n:3,m:3})),L.accumulations(parameter('mcmullen',{n:3,m:2})));
  assert.equal(L.accumulations(parameter('rational',{b:{re:.1,im:0}})).length,4);
  assert.equal(L.accumulations(parameter('rational',{b:{re:.2,im:0}})).length,0);
  for(const [family,own] of [['sine'],['cubic'],['anti',{n:2}],['multibrot',{d:4}],['elliptic'],['newton'],['moonshine'],['tangent'],['henon'],['ikeda'],['composition']]) for(const p of L.landmarks(parameter(family,own))) if(p.record) assert.equal(p.record.family,family);
  const mul={fractal:'expparam',expParamCoord:'multiplicative'},add={...mul,expParamCoord:'additive'};
  assert.ok(L.landmarks(mul).some(p=>Math.abs(p.re+Math.E)<1e-14&&p.im===0));
  assert.ok(L.landmarks(add).some(p=>Math.abs(p.re-1)<1e-14&&Math.abs(p.im-Math.PI)<1e-14),'λ = −e is c = 1 + πi');
  assert.equal(L.landmarks({fractal:'mandelbrot'}).length,0,'Mandelbrot keeps its own dictionary');
});

test('McMullen lambda landmarks and accumulation presets never leak into translated c slices',()=>{
  const own={n:3,m:3,lambda:{re:.1,im:0}},lambda=parameter('mcmullen',own);
  const known=L.list(lambda),limit=known.find(r=>r.kind==='accumulation');
  assert.ok(known.length>0&&limit);
  assert.equal(L.at(lambda,limit.value).id,limit.id);
  for(const fixed of [own.lambda,limit.value,{re:0,im:0}]){
    for(const c of [{re:0,im:0},limit.value,{re:-1,im:.2}]){
      const translated=parameter('mcmullen',{...own,lambda:fixed,c,slice:'c'});
      assert.deepEqual(L.list(translated),[]);
      assert.equal(L.locate(translated).coordinate,'c');
      assert.deepEqual(L.landmarks(translated),[]);
      assert.equal(L.at(translated,limit.value),null);
      const dyn={...translated,fractal:'mcmullen'};
      assert.deepEqual(L.locate(dyn).value,c);
      assert.deepEqual(L.accumulations(dyn),[]);
      const a=A.adapter(dyn);
      assert.deepEqual(A.accumulations(a,registry,saved),[]);
      assert.equal(A.recognised(a,registry,saved),null);
    }
  }
  assert.equal(L.locate(lambda).coordinate,'lambda');
  assert.deepEqual(L.list(lambda),known,'return to the lambda slice restores its records');
  assert.equal(A.recognised(A.adapter(dynamical(limit)),registry,saved)?.id,limit.id);
});

test('one source: Newton and Moonshine returns, dictionary and panel use these records',()=>{
  assert.deepEqual({...N.preset},L.byId('newton-feigenbaum').value);
  for(const q of N.cascades){ assert.equal(q.target.re,L.byId('moon-feigenbaum-'+q.seed).value.re); assert.equal(q.centers.length,q.seed==='upper'?11:10); }
  for(const [id,d] of [['quartic-doubling',4],['sextic-doubling',6]]){ const c=registry.classes.find(k=>k.id===id).specimens[0].c.value; assert.ok(Math.abs(c.re-L.byId('multibrot-d'+d+'-doubling').value.re)<2e-15,id); }
  const a=A.adapter(dynamical(L.byId('sine-doubling'))); assert.deepEqual(A.accumulations(a,registry,saved).map(k=>k.id),L.accumulations(parameter('sine')).map(r=>r.id));
});

test('additive exponential plane: every logarithmic counterpart is its own point with one canonical record',()=>{
  const plane={fractal:'expparam',expParamCoord:'additive'},list=L.list(plane),base=L.records.filter(r=>r.family==='exponential');
  assert.equal(list.length,3*base.length);assert.equal(new Set(list.map(r=>r.id)).size,list.length);
  assert.equal(new Set(list.map(r=>r.value.re+','+r.value.im)).size,list.length);
  for(const r of list){
    const from=L.canonical(r);assert.equal(from.id,r.canonical);assert.ok(base.includes(from));assert.ok(!L.records.some(x=>x.id===r.id));
    const e=Math.exp(r.value.re);assert.ok(Math.hypot(e*Math.cos(r.value.im)-from.value.re,e*Math.sin(r.value.im)-from.value.im)<1e-14*Math.max(1,e),r.id);
    assert.equal(L.at(plane,r.value).id,r.id);assert.deepEqual(L.byId(r.id).value,r.value);assert.equal(r.decimal,undefined);
    const other=list.filter(x=>x.canonical===r.canonical&&x!==r);assert.deepEqual(other.map(x=>Math.round(Math.abs(x.value.im-r.value.im)/(2*Math.PI))).every(n=>n>=1),true);
  }
  assert.deepEqual(L.list(plane).map(r=>r.id),list.map(r=>r.id),'stable');
  // the multiplicative plane keeps the stored records themselves
  assert.ok(L.list({...plane,expParamCoord:'multiplicative'}).every(r=>base.includes(r)&&!r.canonical));
});

test('precision: a match identifies the record; only formulas are called exact',()=>{
  for(const r of L.records){
    const p=L.precision(r);assert.ok(p.uncertainty>=0&&Number.isFinite(p.uncertainty),r.id);
    if(r.kind==='accumulation'){ assert.equal(p.kind,'estimate');assert.ok(p.uncertainty>=r.uncertainty&&p.uncertainty>=Math.max(Math.abs(r.value.re),Math.abs(r.value.im))*2**-54);assert.match(p.text,/estimate, ±/);assert.doesNotMatch(p.text,/exact/); }
    else assert.equal(p.kind,r.status==='exact'?'exact':'solved',r.id);
  }
  assert.equal(L.precision(L.byId('moon-feigenbaum-lower')).uncertainty,1e-9);
});
