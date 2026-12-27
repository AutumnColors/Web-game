'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), {execFileSync}=require('node:child_process');
const A=require('./atlas.js'), Links=require('./links.js'), Store=require('./store.js'), F=globalThis.FamilyKernels, S=require('../../explore/julia-album/systems.js');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'data/catalog.json'),'utf8')), report=require('./data/report.json'), atlas=A.create(data);
const src=n=>require('./sources/'+n+'.json'), hash=h=>new URLSearchParams(h), C=(re,im=0)=>({re,im});

test('generated files are up to date and the Album copies are byte-identical',()=>{ execFileSync(process.execPath,[path.join(__dirname,'tools/build-catalog.cjs'),'--check']); });

test('every source record is one object, with its exact coordinates',()=>{
  for(const [k,v] of Object.entries(report.counts))assert.equal(v.source,v.resolved,k);
  assert.deepEqual(report.unresolved,[]);
  const same=(o,c,why)=>assert.ok(Object.is(o.re+0,c.re+0)&&Object.is(o.im+0,c.im+0),why);
  for(const [p,file] of [['comb:','combinatorial'],['p8:','period8'],['acc:','accumulations']])for(const r of src(file).records){ const o=atlas.get(p+r.id); assert.equal(o.coords.d,r.degree); same(o.coords.c,r.c,p+r.id); }
  for(const r of require('../parameters/important-parameters.js')){ const o=atlas.get('param:'+r.id), vary=A.Spaces.byId[o.space].vary; same(o.coords[vary],r.value,r.id); if(r.decimal&&o.id==='landmark:'+r.id)assert.deepEqual(o.decimal,r.decimal); }
  for(const p of require('../universality/classes.json').mandelbrotPoints)same(atlas.get('mandelbrot-point:'+p.id).coords.c,p.center,p.id);
  for(const e of src('family-presets').entries){ const o=atlas.get('fk:'+e.id); if(e.family==='general')continue; const p=F.normalized(e.family,e.params); for(const k of Object.keys(o.coords))assert.deepEqual(o.coords[k],p[k],e.id+' '+k); }
});

test('spaces and engine families match one to one',()=>{
  const kernel=A.Spaces.SPACES.filter(s=>s.kernel).map(s=>s.id).sort();
  assert.deepEqual(kernel,Object.keys(F.FAMILIES).filter(f=>f!=='universality'&&!F.isUfp(f)).sort());
  for(const s of A.Spaces.SPACES.filter(s=>s.kernel&&s.vary))assert.equal(F.paramKey(s.id),s.vary,s.id);
  for(const f of Object.keys(F.FAMILIES))assert.ok(A.Spaces.fromLab(f),f);
});

test('identity: exact, complete, and independent of names, views and signs of zero',()=>{
  const id=A.identity;
  assert.equal(id('unicritical',{d:2,c:C(-1,-0)}),id('unicritical',{d:2,c:C(-1)}));
  assert.notEqual(id('unicritical',{d:2,c:C(-1)}),id('unicritical',{d:4,c:C(-1)}));
  assert.notEqual(id('unicritical',{d:2,c:C(-1)}),id('unicritical',{d:2,c:C(-1+2**-52)}));
  assert.equal(id('general',{coeff:[[1,0],[0,0],[1,0],[0,0]]}),id('general',{coeff:[[1,0],[0,0],[1,0]]}));
  assert.equal(id('elliptic',{lattice:'square',tau:C(9,9),scale:2,angle:0,c:C(0)}),id('elliptic',{lattice:'square',scale:2,angle:0,c:C(0)}));
  assert.throws(()=>id('unicritical',{d:2.5,c:C(0)})); assert.throws(()=>id('unicritical',{d:2,c:C(NaN)})); assert.throws(()=>id('mcmullen',{n:3,lambda:C(1)}));
  // moving along the coefficient plane does not change the plane
  const plane=v=>A.planeOf('general',{coeff:[[-1,0],[0,0],[1,0],[v,0]]},3); assert.equal(plane(.1).plane,plane(.7).plane); assert.equal(plane(.7).re,.7);
});

test('named systems keep their documented parameters and links',()=>{
  const b=atlas.get('comb:p2-1-2'); assert.equal(b.title,'Basilica'); assert.equal(b.period,2); assert.equal(b.status,'exact'); assert.equal(atlas.get('dict:basilica'),b);
  const l=Object.fromEntries(Links.links(b).map(x=>[x.id,x])); assert.equal(hash(l.dyn.hash).get('c'),'-1,0'); assert.equal(hash(l.param.hash).get('pc'),'-1,0'); assert.equal(hash(l.param.hash).get('f'),'mandelbrot');
  assert.equal(atlas.get('comb:p3-1-2').title,'Rabbit'); assert.equal(atlas.get('comb:p3-3-4').title,'Airplane');
  assert.equal(atlas.get('acc:d2-p2').coords.c.re,-1.4011551890920506); assert.equal(atlas.builtin('unicritical',{d:2,c:C(-1.401155189092073)}),null);
  assert.notEqual(atlas.builtin('unicritical',{d:4,c:C(-1)}),b);
});

test('every link is complete, and reading it back gives the same object',()=>{
  for(const o of atlas.all())for(const l of Links.links(o)){
    assert.ok(!l.reason,o.id+' '+l.reason); assert.doesNotMatch(l.url,/undefined|NaN|null/,o.id);
    if(!l.hash||!o.coords||o.kind==='family'||l.id==='lab')continue;
    const q=hash(l.hash), sp=q.get('f'); if(!F.SPACES[sp]||o.lab&&sp==='universality')continue;
    const cfg={fractal:sp,fk:F.defaults()}; F.fromHash(Object.fromEntries(q),cfg);
    const pin=l.id==='param'?C(...q.get('pc').split(',').map(Number)):null, back=Links.fromConfig(cfg,pin);
    assert.equal(A.identity(back.space,back.coords),A.identity(o.space,o.coords),o.id+' '+l.id);
    if(pin)assert.equal(Links.planeKey(cfg),A.planeOf(o.space,o.coords,back.active).plane,o.id);
  }
});

test('unsupported polynomials are refused with a reason, not changed',()=>{
  const p=coeff=>Links.links({kind:'polynomial',space:'general',coords:{coeff}});
  assert.match(p([[0,0],[1,0]])[0].reason,/degree 2 or more/); assert.match(p(Array.from({length:34},()=>[1,0]))[0].reason,/degree 32/);
  const ok=p([[-1,0],[0,0],[1,0],[.1,0]]); assert.deepEqual(JSON.parse(hash(ok[0].hash).get('kpoly'))[1],[[-1,0],[0,0],[1,0],[.1,0]]);
});

test('search: names, exact numbers, periods, and landmarks only when wanted',()=>{
  assert.equal(atlas.search({query:'basilica'}).items[0].id,'system:unicritical:p2-1-2');
  assert.ok(atlas.search({query:String(src('combinatorial').records.find(r=>r.id==='p3-3-4').c.re)}).items.some(o=>o.title==='Airplane'));
  assert.ok(atlas.search({query:'period 3',space:'unicritical'}).items.every(o=>o.period===3));
  assert.ok(atlas.search({query:'koch'}).items.some(o=>o.id==='fractal:koch'));
  const all=atlas.search({space:'mcmullen'}), more=atlas.search({space:'mcmullen',minor:true}); assert.ok(all.landmarks>300); assert.equal(more.total,all.total+all.landmarks);
  assert.equal(atlas.search({query:'zzzz'}).total,0);
});

test('relations have two ends',()=>{
  const r=atlas.related('comb:p2-1-2'); assert.ok(r.some(x=>x.type==='converges to'&&x.object.coords.c.re===-1.4011551890920506));
  assert.ok(atlas.related('class:quadratic-doubling').some(x=>x.object.id==='constant:alpha:quadratic-doubling'));
});

test('complex numbers are read strictly',()=>{
  const ok={'1/4':[.25,0],'−0.8 + 0.156i':[-.8,.156],'-i':[0,-1],'3i+2':[2,3],'1e-3-2e-4i':[.001,-.0002]};
  for(const [t,[re,im]] of Object.entries(ok)){ const z=A.parseComplex(t); assert.deepEqual([z.re,z.im],[re,im],t); }
  for(const t of ['','a','1 2','--1','1+2','2i+3i','1/0','alert(1)','1,2'])assert.equal(A.parseComplex(t),null,t);
  assert.deepEqual(A.parseComplex('-1.40115518909205060052').text,['-1.40115518909205060052','0']);
});

test('the store accepts only valid personal objects and views',()=>{
  const o={id:'user:a',kind:'system',space:'unicritical',coords:{d:2,c:C(-1)},title:'x',status:'exact',origin:'builtin'};
  const c=Store.cleanObject(o); assert.equal(c.status,'unclassified'); assert.equal(c.origin,'user');
  assert.throws(()=>Store.cleanObject({...o,id:'system:unicritical:p2-1-2'})); assert.throws(()=>Store.cleanObject({...o,coords:{d:2,c:C(Infinity)}})); assert.throws(()=>Store.cleanObject({...o,space:'nope'})); assert.throws(()=>Store.cleanObject({...o,text:{c:['alert(1)','0']}}));
  assert.throws(()=>Store.cleanView({id:'view:a',hash:'javascript:alert(1)'})); assert.throws(()=>Store.cleanView({id:'view:a',hash:'f=julia"><img>'})); assert.equal(Store.cleanView({id:'view:a',hash:'f=julia&c=0,1'}).hash,'f=julia&c=0,1');
});
