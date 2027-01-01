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

const mcm=(plane,p)=>({fractal:plane,mode:F.SPACES[plane].defaultLayer,fk:{...F.defaults(),mcmullen:p}});
const reopen=l=>{ const q=hash(l.hash), cfg=F.fromHash(Object.fromEntries(q),{fractal:q.get('f'),mode:q.get('m'),fk:F.defaults()}); return {cfg,pin:q.has('pc')?C(...q.get('pc').split(',').map(Number)):null}; };
// written independently of the kernel: zⁿ + λ/zᵐ + c
const direct=({n,m,lambda,c=C(0)},z)=>{ const mul=(a,b)=>C(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re), pow=k=>{ let r=C(1); while(k--)r=mul(r,z); return r; }; const a=pow(n), b=pow(m), s=b.re*b.re+b.im*b.im, q=lambda.re||lambda.im?mul(lambda,C(b.re/s,-b.im/s)):C(0); return C(a.re+q.re+c.re,a.im+q.im+c.im); };
const stored=(x,extra={})=>Store.cleanObject({id:'user:m',kind:'system',title:'m',space:x.space,coords:x.coords,active:x.active,context:x.context,...extra});

test('McMullen c-plane: the chosen point is saved as c, and the map comes back from storage and links',()=>{
  // the reported case: c = −1 at λ = 0.1 used to be stored as λ = −1 without c
  for(const lambda of [C(.1),C(-.03,.02),C(0)])for(const c of [C(-1),C(.3,-.5)]){
    const map={n:3,m:2,lambda,c}, slice={n:3,m:2,lambda,slice:'c',c:C(.7,.1)};
    const probe=Links.fromConfig(mcm('mcmparam',slice),c), dynamical=Links.fromConfig(mcm('mcmullen',{...slice,c}));
    assert.deepEqual(probe.coords,map); assert.deepEqual(dynamical.coords,map); assert.equal(A.identity('mcmullen',probe.coords),A.identity('mcmullen',map));
    const o=stored(probe); assert.deepEqual(o.coords,map); assert.deepEqual(Store.cleanObject(JSON.parse(JSON.stringify(o))),o);
    const l=Object.fromEntries(Links.links(o).map(x=>[x.id,x]));
    const dyn=reopen(l.dyn), par=reopen(l.param); assert.equal(par.cfg.fractal,'mcmparam'); assert.deepEqual(par.pin,c);
    for(const back of [Links.fromConfig(dyn.cfg),Links.fromConfig(par.cfg,par.pin)])assert.deepEqual(back.coords,map);
    assert.equal(Links.planeKey(par.cfg),A.planeOf(o.space,o.coords,o.active).plane);
    const out=new Float64Array(4), z=C(.8,.35), P=F.workerParams('mcmullen',dyn.cfg.fk); assert.ok(P);
    const orbit=F.orbit(dyn.cfg,z.re,z.im,1), w=direct(map,z); assert.ok(Math.hypot(orbit[2]-w.re,orbit[3]-w.im)<1e-14,'the reopened engine iterates the saved map');
  }
  assert.match(A.formulaOf({space:'mcmullen',coords:{n:3,m:2,lambda:C(.1),c:C(-1)}}),/\+ c$/);
});
test('McMullen λ-plane records, identities and links are unchanged',()=>{
  const map={n:3,m:2,lambda:C(.1)}; assert.equal(A.identity('mcmullen',map),'mcmullen|n=3|m=2|lambda=0.1,0'); assert.equal(A.identity('mcmullen',{...map,c:C(0,-0)}),A.identity('mcmullen',map));
  assert.notEqual(A.identity('mcmullen',{...map,c:C(2**-1074)}),A.identity('mcmullen',map));
  const probe=Links.fromConfig(mcm('mcmparam',{n:3,m:2,lambda:C(.4)}),C(.1)); assert.deepEqual(probe.coords,map); assert.equal(probe.active,undefined);
  const links=Links.links(stored(probe)); assert.deepEqual(links.map(l=>l.id),['dyn','param']); for(const l of links)assert.equal(hash(l.hash).get('kmc'),null);
  assert.equal(A.coordsText({space:'mcmullen',coords:map}),'n = 3 · m = 2 · λ = 0.1');
  for(const o of atlas.objectsForSpace('mcmullen'))if(o.coords)assert.ok(!('c' in o.coords)&&!o.active,o.id);
});
test('McMullen planes never share a pin key: varied coordinate, fixed coefficient and powers all count',()=>{
  const key=p=>Links.planeKey(mcm('mcmparam',p)), l=(n,m,v)=>key({n,m,lambda:v}), c=(n,m,v,at=C(0))=>key({n,m,lambda:v,slice:'c',c:at});
  const keys=[l(3,2,C(.1)),l(3,3,C(.1)),l(2,2,C(.1)),c(3,2,C(.1)),c(3,2,C(.2)),c(3,2,C(0)),c(3,2,C(.1,1e-17)),c(3,3,C(.1))]; assert.equal(new Set(keys).size,keys.length);
  assert.equal(l(3,2,C(.1)),l(3,2,C(-5))); assert.equal(c(3,2,C(.1)),c(3,2,C(.1),C(-1,.5)),'moving the probe stays in its plane');
});
test('a McMullen map with c = 0 can be reached from both planes and is one object',()=>{
  const probe=Links.fromConfig(mcm('mcmparam',{n:3,m:2,lambda:C(.1),slice:'c',c:C(-1)}),C(0)); assert.ok(!('c' in probe.coords)); assert.equal(probe.active,'c');
  const o=stored(probe); assert.equal(o.active,'c'); const par=reopen(Links.links(o).find(l=>l.id==='param')); assert.equal(par.cfg.fk.mcmullen.slice,'c'); assert.deepEqual(par.pin,C(0));
  const at=A.planeOf('mcmullen',o.coords,'c'), old=stored({space:'mcmullen',coords:o.coords},{pins:[{plane:at.plane,re:0,im:0}]});   // saved from the λ-plane, then pinned in the c-plane
  assert.equal(A.recordIdentity(old),A.recordIdentity(o)); const both=Links.links(old); assert.deepEqual(both.map(l=>l.id),['dyn','param','param-c']);
  assert.equal(Links.planeKey(reopen(both[1]).cfg),'mcmullen|vary=lambda|n=3|m=2'); assert.equal(Links.planeKey(reopen(both[2]).cfg),at.plane);
  assert.throws(()=>stored(probe,{active:'lambda'}));
});
test('old McMullen pins: certain ones keep working, ambiguous ones are kept and never relabelled',()=>{
  const make=updated=>Store.cleanObject({id:'user:old',kind:'system',title:'old',space:'mcmullen',coords:{n:3,m:2,lambda:C(-1)},created:updated,updated,pins:[{plane:'mcmullen|n=3|m=2',re:-1,im:0}]});
  const before=make('2026-12-29T09:00:00.000Z'), after=make('2026-12-30T11:00:00.000Z');
  assert.equal(before.pins[0].plane,'mcmullen|vary=lambda|n=3|m=2'); assert.equal(A.historyIssue(before),null);
  assert.equal(after.pins[0].plane,'mcmullen|n=3|m=2'); assert.deepEqual(after.coords,{n:3,m:2,lambda:C(-1)}); assert.deepEqual(A.historyIssue(after),{kind:'ambiguous'});
  // a record without a readable date is not assumed to be old
  assert.equal(A.currentPlane('mcmullen|n=3|m=2',undefined),'mcmullen|n=3|m=2'); assert.equal(A.currentPlane('joukowski|n=2','2020-01-01'),'joukowski|n=2');
  // a saved view kept the complete link: that is evidence
  const view=h=>[{title:'v',hash:h}];
  let x=A.historyIssue(after,view('f=mcmparam&kp=0.1,0&kn=3&km=2&kmc=0,0&pc=-1,0')); assert.equal(x.kind,'affected'); assert.deepEqual([x.lambda,x.c],[C(.1),C(-1)]);
  x=A.historyIssue({...after,pins:undefined},view('f=mcmullen&kp=-1,0&kn=3&km=2&kmc=0.5,0')); assert.deepEqual([x.kind,x.c],['affected',C(.5)]);
  assert.equal(A.historyIssue({...after,pins:undefined},view('f=mcmullen&kp=-1,0&kn=3&km=2')),null);
  assert.equal(A.historyIssue({...after,pins:undefined},view('f=mcmullen&kp=-1,0&kn=3&km=2&kmc=0,0')),null,'c = 0 loses nothing');
});

test('Atlas and the shared engine slice describe the same probes without changing legacy pin identities',()=>{
  for(const f of Object.values(F.FAMILIES)){
    const space=A.Spaces.fromLab(f.id);if(!space?.kernel||!f.spaces.parameter)continue;
    const cfg={fractal:f.spaces.parameter.id,fk:F.defaults()};
    const point=C(.2,-.3), slice=F.parameterSlice(f.id,cfg.fk[f.id]), object=Links.fromConfig(cfg,point);
    assert.equal(object.reason,undefined,f.id);
    const at=A.planeOf(space.id,object.coords,object.active);
    assert.deepEqual([at.re,at.im],[point.re,point.im],f.id);
    assert.equal(Links.planeKey(cfg),at.plane,f.id);
    const changed=F.dynamicalConfig(cfg,point);
    assert.deepEqual(Links.fromConfig(changed,null).coords,object.coords,f.id);
    assert.deepEqual(F.parameterSlice(f.id,changed.fk[f.id]).fixed,slice.fixed,f.id);
  }
  const cfg={fractal:'mcmparam',fk:F.defaults()};Object.assign(cfg.fk.mcmullen,{slice:'c',c:C(0),lambda:C(.1,.2)});
  const before=Links.planeKey(cfg), o=Links.fromConfig(cfg,C(-1));
  assert.equal(before,'mcmullen|vary=c|n=3|m=3|lambda=0.1,0.2');
  assert.equal(A.planeOf(o.space,o.coords,o.active).plane,before);
  assert.deepEqual(o.coords,{n:3,m:3,lambda:C(.1,.2),c:C(-1)});
  assert.match(Links.fromConfig(cfg,C(NaN,0)).reason,/finite complex/);
});

test('native coordinate schema is projected once from the registry, with explicit legacy storage exceptions',()=>{
  for(const s of A.Spaces.SPACES.filter(s=>s.kernel)){
    const f=F.FAMILIES[s.id], projected=A.Spaces.nativeSchema(s.id);
    assert.deepEqual(projected,{vary:s.vary,coords:s.coords},s.id);
    assert.equal(new Set(s.coords.map(d=>d.key)).size,s.coords.length,s.id);
    for(const d of s.coords){assert.equal(typeof d.label,'string');assert.ok(['complex','int','number','select','coefficients'].includes(d.type));assert.equal(typeof d.show,'undefined');}
    // Stored native fields are either the corresponding typed field or an explicit Atlas representation.
    if(!f.atlasCoordinates)assert.deepEqual(s.coords.map(d=>d.key),[...f.params.filter(d=>d.atlas!==false).map(d=>d.key),...(f.atlasExtra||[]).map(d=>d.key)],s.id);
    if(s.vary)assert.equal(s.vary,F.paramKey(s.id));
  }
  const coords=id=>A.Spaces.byId[id].coords;
  assert.deepEqual(coords('general'),[{key:'coeff',label:'Coefficients',type:'coefficients'}]);
  assert.deepEqual(coords('moonshine').map(d=>d.key),['c'],'chart and critical seed are context, not map identity');
  assert.deepEqual(coords('mcmullen').find(d=>d.key==='c'),{key:'c',label:'Added constant c',type:'complex',optional:true,default:C(0)});
  assert.deepEqual(A.normalizeCoords('mcmullen',{n:3,m:2,lambda:C(.1),c:C(0)}),{n:3,m:2,lambda:C(.1)});
  assert.equal(A.normalizeCoords('joukowski',{c:C(-1)}).n,1);
  const square={lattice:'square',scale:2,angle:0,c:C(0)};
  assert.deepEqual(A.normalizeCoords('elliptic',{...square,tau:C(0,2)}),square);
  assert.throws(()=>A.normalizeCoords('elliptic',{...square,scale:0}),/positive/);
  const ikeda={retention:0,theta:0,kappa:1,c:C(1)};
  assert.deepEqual(A.normalizeCoords('ikeda',ikeda),ikeda);
  assert.match(Links.refusal({space:'ikeda',coords:ikeda}),/retention/);
});

test('research view memory round-trips through Atlas saved hashes without becoming a model coordinate',()=>{
 const R=require('../../explore/birth-of-structure-lab/research-slider.js'), cfg={fractal:'mcmullen',fk:F.defaults()};
 Object.assign(cfg.fk.mcmullen,{slice:'c',lambda:C(0),c:C(-1)});
 cfg.researchView={version:1,id:'singularity-emergence',lastNonzero:C(.003,.004)};
 const o=Links.fromConfig(cfg,null), original=F.systemKey(cfg);
 const h=F.hashFor('mcmullen',cfg.fk.mcmullen)+'&rsv='+R.hashFor(cfg);
 const saved=Store.cleanView({id:'view:research',object:'user:map',hash:h,title:'At exact zero'});
 const q=Object.fromEntries(new URLSearchParams(saved.hash)), restored={fractal:q.f,fk:F.defaults()};
 F.fromHash(q,restored);restored.researchView=R.fromHash(restored,q.rsv);
 assert.deepEqual(restored.researchView,cfg.researchView);
 assert.equal(F.systemKey(restored),original);
 assert.deepEqual(Links.fromConfig(restored,null),o);
 assert.deepEqual(o.coords,{n:3,m:3,lambda:C(0),c:C(-1)});
 const other={...restored,researchView:{...restored.researchView,lastNonzero:C(.6,.1)}};
 assert.equal(A.identity(o.space,o.coords),A.identity(o.space,Links.fromConfig(other,null).coords));
 assert.equal(F.systemKey(other),original);
 assert.notEqual(R.hashFor(other),R.hashFor(restored),'different saved view, same map');
});

test('Atlas group catalogue and finite group operations',()=>{
  const R=require('./sources/groups.js'), G=require('./group-math.js');
  assert.deepEqual(atlas.search({category:'groups',limit:100}).items.map(o=>o.group),R.records.map(g=>g.id));
  for(const r of R.records){
    const object=atlas.get('group:'+r.id);
    assert.equal(Links.links(object)[0].hash,'group='+r.id);
    if(!r.interactive){
      const t=require('../../explore/simple-groups/chartables/'+r.table+'.json');
      assert.equal(t.order,r.order);
      const values=G.imported(t);
      assert.equal(values.reduce((a,v)=>a+v.entries.length,0),t.chars.reduce((a,v)=>a+v.length,0));
      assert.equal(G.importedOrders(t).reduce((a,v)=>a+v[1],0n),BigInt(r.order));
      continue;
    }
    const n=R.nOf(r,5), m=G.build(r.id,n);
    assert.equal(m.gs.length,+R.order(r,n));assert.equal(m.closure(m.generators).length,m.gs.length);
    for(const a of m.gs){assert.equal(m.mul(a,m.e),a);assert.equal(m.mul(m.e,a),a);for(const b of m.gs)assert.ok(m.gs.includes(m.mul(a,b)));}
    assert.ok(G.characters(r.id,n).length);
    if(r.id!=='q8'){const seed=m.dimension===3?[.43,.17,0]:[.43,.17];const a=G.action(m,seed);assert.equal(a.points.length*a.stabilizer,m.gs.length);}
    if(r.id==='a5'){const census={};for(const a of m.gs)census[m.order(a)]=(census[m.order(a)]||0)+1;assert.deepEqual(census,{1:1,2:15,3:20,5:24});}
  }
  const d=G.build('dn',3);assert.equal(G.action(d,[1,0]).points.length,3);assert.equal(G.action(d,[.7,.2]).points.length,6);
  assert.equal(G.characters('cn',4).length,4);assert.equal(G.characters('a5').length,8);
});

test('group viewer loads only on group routes with both mathematical dependencies available',()=>{
  const vm=require('node:vm');
  const source=fs.readFileSync(path.join(__dirname,'../../explore/birth-of-structure-lab/group-viewer.js'),'utf8');
  const groupData=require('./sources/groups.js'), groupMath=require('./group-math.js');
  const starts=(hash,globals={})=>{
    const context={URLSearchParams,location:{hash},...globals};context.window=context;
    vm.runInNewContext(source,context);
    return context.GroupViewer.active();
  };
  assert.equal(starts(''),false);
  assert.equal(starts('#f=julia'),false);
  assert.equal(starts('#group:a5'),false);
  assert.equal(starts('#group=a5'),false);
  assert.equal(starts('#group=a5',{AtlasGroups:groupData}),false);
  assert.equal(starts('#group=a5',{GroupMath:groupMath}),false);
  assert.equal(starts('#group=unknown',{AtlasGroups:groupData,GroupMath:groupMath}),false);
  assert.equal(starts('#group=a5',{AtlasGroups:groupData,GroupMath:groupMath}),true);
});

test('scalar field families are Atlas objects, not orbital systems',()=>{
  for(const [id,kind] of [['log-wave','invariant'],['log-chirp','changing']]){
    const o=atlas.get('space:'+id); assert.equal(o.kind,'family'); assert.equal(A.Spaces.byId[id].group,'Scalar fields'); assert.equal(A.Spaces.byId[id].lab,null);
    const l=Links.links(o); assert.deepEqual(l.map(q=>q.id),['field','compare']); assert.match(l[0].url,new RegExp('field='+kind+'$')); assert.match(l[1].url,/field=both$/);
  }
});

test('logarithmic iteration families have two native planes and visible exact parameter landmarks',()=>{
  for(const id of ['logsine','logchirp','logarithm','logsquared']){
    const o=atlas.get('space:'+id),links=Links.links(o);
    assert.equal(A.Spaces.byId[id].kernel,true);
    assert.equal(A.Spaces.byId[id].vary,'c');
    assert.match(links.find(q=>q.id==='param').url,new RegExp('f='+id+'param'));
    assert.match(links.find(q=>q.id==='dyn').url,new RegExp('f='+id+'(?:&|$)'));
    const records=require('../parameters/important-parameters.js').filter(r=>r.family===id);
    for(const r of records){
      const point=atlas.get('param:'+r.id);
      assert.deepEqual(point.coords.c,r.value);
      assert.equal(point.status,'exact');
      assert.notEqual(point.minor,true);
    }
  }
});

test('Non-renormalizable functions collection links existing families and five native scale studies',()=>{
  const ids=['logarithm','logsquared','logsine','logchirp','competinglogs','breathingchirp','inversechirp','exponentialchirp','scalecollision','expinversion'];
  assert.deepEqual(atlas.search({category:'non-renormalizable'}).items.map(r=>r.space),ids);
  assert.ok(ids.every(id=>atlas.search({category:'families',limit:100}).items.some(r=>r.space===id)));
  for(const id of ids.slice(4,9)){
    const o=atlas.get('space:'+id),links=Links.links(o);
    assert.match(links.find(q=>q.id==='param').url,new RegExp('f='+id+'param'));
    assert.match(links.find(q=>q.id==='dyn').url,new RegExp('f='+id+'(?:&|$)'));
    const records=require('../parameters/important-parameters.js').filter(r=>r.family===id);
    assert.equal(records.length,4);
    for(const r of records){
      const point=atlas.get('param:'+r.id);assert.deepEqual(point.coords.c,r.value);
      assert.notEqual(point.minor,true);
      assert.equal(point.status,r.status==='exact'?'exact':'solved');
    }
  }
});

test('adding machine is a standalone Atlas object with compatible clock projections',()=>{
  const M=require('./adding-machine.js'), o=atlas.get('arithmetic:adding-machine');
  assert.deepEqual(atlas.search({category:'arithmetic-dynamics'}).items,[o]);
  assert.equal(atlas.search({query:'odometer'}).items[0],o);
  assert.equal(Links.links(o)[0].url,'../mathematical-atlas/#id=arithmetic%3Aadding-machine');
  assert.equal(o.space,undefined);
  for(const base of [2,3,4,5]){
    for(let depth=1;depth<=5;depth++){
      const p=BigInt(base)**BigInt(depth);
      assert.deepEqual(M.digits(p-1n,base,depth),Array(depth).fill(base-1));
      assert.deepEqual(M.digits(p,base,depth),Array(depth).fill(0));
      assert.equal(M.residue(p+7n,base,depth),M.residue(7n,base,depth));
      assert.equal(M.residue(p+7n,base,depth),M.residue(p+7n,base,depth+1)%Number(p));
      assert.equal(M.addressIndex(p-1n,base,depth),Number(p)-1);
    }
    assert.equal(M.digits(-1n,base,5).join(''),String(base-1).repeat(5));
  }
  assert.deepEqual(M.digits(9007199254740993n,2,4),[1,0,0,0]);
  assert.equal(M.addressIndex(1n,2,3),4);
  assert.equal(M.addressIndex(2n,2,3),2);
  assert.ok(M.cantor(1n,2,4)>M.cantor(2n,2,4));
  const c=atlas.get('mandelbrot-point:doubling').coords.c.re, points=M.quadraticOrbit(c,1024);
  assert.equal(points[0],0);assert.equal(points[1],c);assert.equal(points[2],c*c+c);
});
