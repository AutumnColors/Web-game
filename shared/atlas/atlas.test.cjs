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

test('exact input identity, copy literals and adaptive Julia links',()=>{
  const coords={d:2,c:C(-1.4011551890920506)}, t1={c:['-1.40115518909205060052','0']},t2={c:['-1.40115518909205060053','0']};
  const x={id:'user:precise',kind:'system',space:'unicritical',coords,text:t1};
  assert.notEqual(A.identity(x.space,coords,t1),A.identity(x.space,coords,t2));
  assert.notEqual(A.identity(x.space,coords,t1),A.identity(x.space,coords));
  assert.deepEqual(A.coordinatePair(x,'c'),t1.c);
  const q=hash(Links.links(x)[0].hash);assert.equal(q.get('c'),t1.c.join(','));assert.equal(q.get('fo'),'1');
  assert.equal(A.identity('unicritical',{d:2,c:C(.25)},{c:['1/4','0']}),A.identity('unicritical',{d:2,c:C(.25)}));
  assert.throws(()=>Store.cleanObject({...x,text:{c:['0','0']}}));
  assert.throws(()=>Store.cleanObject({...x,coords:{d:2,c:C(null)}}));
  assert.throws(()=>A.normalizeCoords('general',{coeff:[]}));
  const a=A.create(data);a.setPersonal([x]);assert.equal(a.find(x.space,coords,t1),x);assert.notEqual(a.find(x.space,coords,t2),x);
});
test('a zero leading coefficient does not change the selected coefficient plane',()=>{
  const o={kind:'polynomial',space:'general',coords:{coeff:[[-1,0],[0,0],[1,0]]},active:3};
  const l=Links.links(o).find(l=>l.id==='param'),q=hash(l.hash);
  assert.deepEqual(JSON.parse(q.get('kpoly')),[3,[[-1,0],[0,0],[1,0],[0,0]]]);
  const cfg=F.fromHash(Object.fromEntries(q),{fractal:q.get('f'),fk:F.defaults()});
  assert.equal(cfg.fk.general.active,3);
  const back=Links.fromConfig(cfg,C(0));assert.equal(back.active,3);assert.deepEqual(back.coords,o.coords);
  assert.equal(Links.planeKey(cfg),A.planeOf(o.space,o.coords,o.active).plane);
});
test('exponential polynomial comparison retains a and saved additive branch',()=>{
  const x=Links.fromConfig({fractal:'exponential',expFamily:'poly',expLambda:C(.5,1),expA:C(-.2,.3),expN:8});
  assert.deepEqual(x.coords.a,C(-.2,.3));assert.equal(hash(Links.links(x)[0].hash).get('eA'),'-.2,0.3'.replace('-.','-0.'));
  assert.notEqual(A.identity(x.space,x.coords),A.identity(x.space,{...x.coords,a:C(1)}));
  const p={re:.25,im:7},o={...Links.fromConfig({fractal:'expparam',expParamCoord:'additive'},p),pins:[{...p,plane:'exponential|map=classical|additive'}]};
  const q=hash(Links.links(o).find(l=>l.id.startsWith('param-additive')).hash);assert.equal(q.get('ec'),'add');assert.equal(q.get('pc'),'0.25,7');
});
test('selected points replay in their exact coordinate chart and return plane',()=>{
  const rt={period:4,q:C(.1,.2),scale:C(-.25,.03)};
  for(const [space,coords,context] of [
    ['moonshine',{c:C(1728)},{chart:'disk',seed:'lower',start:C(.2,1)}],
    ['moonshine',{c:C(0)},{chart:'half',returnMap:rt}],
    ['newton',{lambda:C(0,.8)},{returnMap:rt}]
  ]){
    const o=Store.cleanObject({id:'user:point',kind:'point',space,coords,context,z:C(.3,.4)});
    const q=hash(Links.links(o)[0].hash),cfg=F.fromHash(Object.fromEntries(q),{fractal:q.get('f'),fk:F.defaults()});
    const back=Links.fromConfig(cfg); assert.deepEqual(back.context,o.context);
    assert.equal(q.get('pc'),'0.3,0.4');assert.equal(A.pointIdentity({...back,z:o.z}),A.pointIdentity(o));
    assert.notEqual(A.pointIdentity({...o,context:space==='moonshine'?{chart:context.chart==='disk'?'half':'disk'}:{}}),A.pointIdentity(o));
  }
  assert.throws(()=>Store.cleanObject({id:'user:bad',kind:'point',space:'sine',coords:{lambda:C(1)},z:C(0)}));
  const legacy=Store.cleanObject({id:'user:old',kind:'point',space:'moonshine',coords:{c:C(0)},z:C(.3,.4),pins:[{plane:'z|moonshine|c=0,0|chart=disk',re:.3,im:.4}]});
  assert.equal(legacy.context.chart,'disk');
});
test('picker is generated from all legacy choices and resolves canonical Atlas objects',async()=>{
  const a=A.create(data,require('./data/picker.json')),rows=await a.picker();
  const legacy=S.systems({combinatorial:src('combinatorial').records,accumulation:src('accumulations').records,period8:src('period8').records,dictionary:require('../universality/classes.json'),exponential:global.ExponentialMath.catalog(),familyPresets:src('family-presets').entries,library:require('../parameters/library.js')});
  assert.equal(rows.length,legacy.length);
  for(const [i,r] of rows.entries()){assert.ok(a.get(r.objectId));assert.deepEqual(r.reps,JSON.parse(JSON.stringify(legacy[i].reps)));assert.equal(r.ref,legacy[i].ref);}
  assert.equal(a.get(rows.find(r=>r.ref==='comb:p2-1-2').objectId),a.get('dict:basilica'));
  assert.equal(Links.familyLinks(A.Spaces.byId.modular)[0].url,'../birth-of-structure-lab/?lab=modular');
  for(const id of ['poly:h','poly:g-star']){const l=Links.links(a.get(id));assert.equal(new Set(l.map(x=>x.id)).size,l.length);assert.ok(l.some(x=>x.id==='model'));}
});

test('every Lab space has a finite iteration budget',()=>{   // a missing one made the workers of the coefficient plane run forever
  for(const id of Object.keys(F.SPACES)){ const fk=F.defaults(), w=F.homeView(id,fk).w; for(const z of [w,w/1e6])assert.ok(F.iterations(id,z,w,fk)>=1&&F.iterations(id,z,w,fk)<=4000,id); }
});

test('Atlas cascade actions replay the original return rule, not a generic doubling',()=>{
  const classes=require('../universality/classes.json'), landmarks=require('../parameters/important-parameters.js'), cascades=require('../universality/cascade-estimates.json').paths;
  const RF=require('../universality/return-family.js'), ctx={atlas,classes,landmarks,cascades};
  const replay=(id,link='renorm')=>{
    const o=atlas.get(id);assert.ok(o,id);
    const l=Links.links(o,ctx).find(x=>x.id===link);assert.ok(l,id+' '+link);
    const sys=JSON.parse(new URLSearchParams(l.url.split('?')[1]).get('renorm'));
    assert.ok(RF.valid(sys),id);assert.ok(RF.returnTime(sys,sys.levels)<=1024,id);return sys;
  };
  for(const [id,d,m] of [['quadratic-doubling',2,2],['quadratic-tripling-upper',2,3],['quadratic-tripling-lower',2,3],['quartic-doubling',4,2],['sextic-doubling',6,2]]){
    const s=replay('class:'+id);assert.equal(s.d,d);assert.equal(s.m,m);assert.equal(s.p,1);
    const url=Links.links(atlas.get('class:'+id),ctx).find(l=>l.id==='renorm-machine').url;
    assert.equal(new URLSearchParams(url.split('?')[1]).get('m'),String(m));
  }
  const upper=replay('class:quadratic-tripling-upper'),lower=replay('class:quadratic-tripling-lower');assert.equal(upper.c[0],lower.c[0]);assert.equal(upper.c[1],-lower.c[1]);
  assert.equal(replay('mandelbrot-point:doubling').m,2);
  assert.equal(replay('mandelbrot-point:doubling','renorm-grouped').m,4);
  assert.equal(replay('mandelbrot-point:doubling-3').p,3);
  assert.equal(replay('mandelbrot-point:fibonacci','renorm-fibonacci').recurrence,'fibonacci');
  const sine=replay('param:sine-doubling');assert.equal(sine.family,'sine');assert.equal(sine.c[0],atlas.get('param:sine-doubling').coords.lambda.re/Math.PI);
  assert.equal(replay('poly:logistic','renorm-conjugate').c[0],replay('class:quadratic-doubling').c[0]);
  assert.equal(replay('cascade:d2-m4').m,4);
  assert.ok(Links.links(atlas.get('cascade:d3-m3'),ctx).some(l=>l.id==='renorm-unavailable'&&l.reason));
  assert.ok(!Links.links(atlas.get('mandelbrot-point:misiurewicz-tip'),ctx).some(l=>l.id.startsWith('renorm')));
});

test('Atlas launches native overlays with the correct return clock',()=>{
 const ctx={atlas,classes:require('../universality/classes.json'),landmarks:require('../parameters/important-parameters.js'),cascades:require('../universality/cascade-estimates.json').paths};
 const open=(id,l='renorm-overlay')=>{const link=Links.links(atlas.get(id),ctx).find(x=>x.id===l);assert.ok(link,id);return new URLSearchParams(link.url.split('#')[1]);};
 const d=open('class:quadratic-doubling');assert.equal(d.get('rc'),'3');assert.equal(d.get('m'),'waves');assert.equal(d.get('rl'),'t~0~1~2~measured~~');
 assert.equal(open('class:quadratic-tripling-upper').get('rl'),'t~0~1~3~measured~~');
 assert.equal(open('mandelbrot-point:doubling-3').get('rl'),'t~0~3~2~measured~~~f');
 assert.match(open('mandelbrot-point:fibonacci','renorm-fibonacci-overlay').get('pathClock'),/^fib,1,2,9$/);
 const sine=open('param:sine-doubling');assert.equal(sine.get('f'),'sine');assert.equal(sine.get('rc'),'3');
});

test('Joukowsky degree is a defining coordinate but legacy quadratic plane and identity remain unchanged',()=>{
  const c=C(-1);
  assert.equal(A.identity('joukowski',{c}),'joukowski|c=-1,0');
  assert.equal(A.planeOf('joukowski',{c}).plane,'joukowski|');
  for(let n=2;n<=5;n++){
    const o=atlas.get('fk:joukowski-degree-'+2*n);
    assert.deepEqual(o.coords,{n,c});
    assert.notEqual(A.identity('joukowski',o.coords),A.identity('joukowski',{c}));
    assert.equal(A.planeOf('joukowski',o.coords).plane,'joukowski|n='+n);
  }
});

test('Mandelbrot and Joukowsky family pages have parallel degree launchers and valid parameter hashes',()=>{
  const polynomial=Links.familyLinks(A.Spaces.byId.unicritical), rational=Links.familyLinks(A.Spaces.byId.joukowski);
  assert.deepEqual(polynomial.map(l=>l.id),['param','param3','param4','param5','param6','param7','param8','dyn']);
  assert.deepEqual(rational.map(l=>l.id),['param','param4','param6','param8','param10','dyn']);
  assert.equal(polynomial.at(-1).label,'Julia set');
  assert.equal(rational.at(-1).label,'Julia set');
  for(const [i,l] of rational.slice(0,-1).entries()){
    const n=i+1,q=hash(l.hash);
    assert.equal(l.label,'Joukowsky · degree '+2*n);
    assert.equal(q.get('f'),'joukowskiparam');
    assert.equal(q.get('m'),'fjoukportrait');
    const config=F.fromHash(Object.fromEntries(q),{fractal:q.get('f'),mode:q.get('m'),fk:F.defaults()});
    assert.equal(config.fk.joukowski.n,n);
    assert.equal(l.url,Links.LAB+'#'+l.hash);
  }
  assert.equal(hash(rational.at(-1).hash).get('f'),'joukowski');
});
