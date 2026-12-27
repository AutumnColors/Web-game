'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
globalThis.ExponentialMath=require('../birth-of-structure-lab/exponential-math.js');
const S=require('./systems.js');
const comb=require('./combinatorial.json').records, acc=require('./records.json').records, p8=require('./period8.json');
const all=S.systems({combinatorial:comb,accumulation:acc,period8:p8.records,dictionary:require('../../shared/universality/classes.json'),exponential:ExponentialMath.catalog()});
const byRef=Object.fromEntries(all.map(s=>[s.ref,s]));

test('period 8: 120 exact centers, 16 real, conjugates paired, tuning counts from theory',()=>{
  assert.equal(p8.records.length,120); assert.equal(p8.records.filter(r=>r.real).length,16);
  for(const r of p8.records){ assert.ok(r.residual<1e-12); assert.ok(r.minimumEarlier>0.02); if(!r.real) assert.ok(p8.records.some(q=>q.id===r.conjugate)); }
  assert.equal(p8.records.filter(r=>r.tuning[2]).length,6); assert.equal(p8.records.filter(r=>r.tuning[4]).length,6);
  const cascade=p8.records.find(r=>Math.abs(r.c.re+1.3815474844320617)<1e-12); assert.ok(cascade.tuning[2]&&cascade.tuning[4]);
  // independent recomputation of exact period
  for(const r of p8.records){ let z={re:0,im:0}; for(let k=1;k<=8;k++){ z={re:z.re*z.re-z.im*z.im+r.c.re,im:2*z.re*z.im+r.c.im}; if(k<8) assert.ok(Math.hypot(z.re,z.im)>0.02); } assert.ok(Math.hypot(z.re,z.im)<1e-12); }
});

test('Renormalized selects the documented accumulation parameter, not a return map',()=>{
  for(const [ref,c] of [['comb:p1-0',-1.4011551890920506],['comb:p2-1-2',-1.4011551890920506],['comb:p4-6-9',-1.4011551890920506],['comb:p3-3-4',-1.7798180758349913],['comb:p6-28-35',-1.7798180758349913]]){
    const r=byRef[ref].reps.renormalized,q=new URLSearchParams(r.hash);
    assert.equal(q.get('c'),c+',0'); assert.equal(q.get('rk'),null); assert.equal(q.get('rs'),null);
    assert.ok(r.renormalization.alpha<0&&r.renormalization.delta>4);
  }
  assert.ok(byRef['comb:p3-1-2'].reps.renormalized.unavailable);
  assert.ok(byRef['acc:d4-p2'].reps.renormalized.unavailable);
  assert.ok(byRef['special:golden-siegel'].reps.renormalized.unavailable);
});

test('special points verify their exact definitions',()=>{
  for(const e of S.SPECIAL) assert.ok(S.verifySpecial(e).verified,e.id);
  const g=S.verifySpecial(S.SPECIAL.find(e=>e.id==='golden-siegel')); assert.match(g.detail,/rotation 0\.6180339887/);
});

test('imaginary-unit pair is in the dictionary and comparable',()=>{
  const P=byRef['exp:poly-imaginary-unit'], E=byRef['exp:exp-resonance-4'];
  assert.equal(P.record.comparesWith,'exp-resonance-4'); assert.equal(E.record.comparesWith,'poly-imaginary-unit');
  // normalized nonlinear response (F(ru) − iru)/r²: u² for P, (i/2)u² + O(r) for E
  const X=ExponentialMath, LP=X.localData(P.record.system,X.C(0,0),{q:4}), LE=X.localData(E.record.system,X.C(0,0),{q:4});
  assert.equal(LP.nonlinearOrder.m,2); assert.ok(Math.abs(LP.nonlinearOrder.A.re-1)<1e-15&&Math.abs(LP.nonlinearOrder.A.im)<1e-15);
  assert.equal(LE.nonlinearOrder.m,2); assert.ok(Math.abs(LE.nonlinearOrder.A.re)<1e-15&&Math.abs(LE.nonlinearOrder.A.im-0.5)<1e-15);
});

test('prepared link: systems once, screens by reference, same entry twice with two representations',()=>{
  const A={...byRef['comb:p3-3-4'],rep:'original'}, B={...byRef['comb:p3-3-4'],rep:'renormalized'};
  const st=S.prepareState([A,B]);
  assert.equal(st.layout,'1x2');
  // same dictionary entry; B changes only the parameter to the accumulation point
  const a=new URLSearchParams(st.systems.A.system), b=new URLSearchParams(st.systems.B.system);
  assert.notEqual(a.get('c'),b.get('c')); assert.equal(b.get('c'),'-1.7798180758349913,0'); assert.equal(a.get('rk'),null); assert.equal(b.get('rk'),null); assert.equal(b.get('rs'),null);
  assert.equal(st.screens[0].view,st.screens[1].view);
  for(const s of st.screens){ const q=new URLSearchParams(s.view); for(const k of S.SYSTEM_KEYS) assert.equal(q.get(k),null,'view must not repeat '+k); }
  const one=S.prepareState([{...byRef['comb:p2-1-2'],rep:'original'},null]); assert.equal(one.layout,'1x1'); assert.equal(one.screens.length,1);
  const mixed=S.prepareState([{...byRef['exp:poly-imaginary-unit'],rep:'drift'},{...byRef['exp:exp-resonance-4'],rep:'drift'}]);
  assert.match(mixed.systems.A.system,/ef=poly/); assert.match(mixed.systems.B.system,/ef=centered/);
  const link=S.prepareLink([A,B]); assert.ok(link.startsWith('../birth-of-structure-lab/screens.html#s='));
  assert.deepEqual(JSON.parse(decodeURIComponent(link.split('#s=')[1])),st);
});

test('Fibonacci pair uses consecutive returns and one shared critical-return scale',()=>{
  const R=require('../birth-of-structure-lab/return-map.js');
  const c=S.goldenSiegel();
  for(const [i,[p,q]] of S.FIBONACCI_PAIRS.entries()){
    const state=S.prepareState(S.fibonacciPair(i));
    assert.equal(state.layout,'1x2');
    const a=new URLSearchParams(state.systems.A.system),b=new URLSearchParams(state.systems.B.system);
    assert.equal(+a.get('rk'),p); assert.equal(+b.get('rk'),q);
    assert.equal(a.get('rs'),b.get('rs')); assert.equal(a.get('c'),b.get('c'));
    const [re,im]=a.get('rs').split(',').map(Number),scale={re,im};
    const one=R.create(c,p,scale).step({re:0,im:0});
    assert.ok(Math.hypot(one.re-1,one.im)<1e-12);
    assert.equal(state.screens[0].view,state.screens[1].view);
  }
  assert.throws(()=>S.fibonacciPair(3),RangeError);
});

test('rational radiation album preset retains slice, exact time and scaled view',()=>{
  globalThis.FamilyKernels=require('../birth-of-structure-lab/family-kernels.js');
  const presets=require('./family-presets.json').entries.filter(e=>e.id.startsWith('rational-p32-'));
  const systems=S.systems({special:false,bridgeDegrees:[],familyPresets:presets});
  const e=systems.find(s=>s.ref==='fk:rational-p32-b0-3'),q=new URLSearchParams(e.reps.global.hash);
  assert.equal(q.get('krb'),'0.3,0');assert.equal(q.get('it'),'32');assert.equal(q.get('m'),'fratsph');
  assert.equal(+q.get('w'),0.11942236439721544);
  assert.equal(new URLSearchParams(S.splitHash(e.reps.global.hash).system).get('krb'),'0.3,0');
});

test('every defining key of a kernel family belongs to the system, and screens.html shares the list',()=>{
  const F=require('../birth-of-structure-lab/family-kernels.js'), keys=new Set(S.SYSTEM_KEYS);
  const variants=[['general',{coeff:[[-1,0],[0,0],[1,0],[0.1,0]],active:3}],['elliptic',{lattice:'custom',tau:{re:.2,im:1.3},scale:1.5,angle:.3}],['universality',{model:'unstable-h'}]];
  for(const [id,p] of [...Object.keys(F.SPACES).map(id=>[id]),...variants]){
    const {system,view}=S.splitHash(F.hashFor(id,p)), q=new URLSearchParams(view);
    const parts=F.hashParts({fractal:id,fk:{[F.SPACES[id].family]:p}});
    for(const k of Object.keys(parts)){ assert.ok(keys.has(k),id+' '+k); assert.equal(q.get(k),null,id+': view repeats '+k); }
    assert.ok(system.includes('f='+id));
  }
  // two polynomials that differ in a coefficient that is not being varied are two systems
  const sys=a0=>S.splitHash(F.hashFor('general',{coeff:[[a0,0],[0,0],[1,0],[0.1,0]],active:3})).system;
  assert.notEqual(sys(-1),sys(0));
  const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../birth-of-structure-lab/screens.html'),'utf8');
  assert.match(html,/AlbumSystems\.splitHash\(h\)/); assert.doesNotMatch(html,/SYSTEM_KEYS=\[/);
});

test('en is a degree for the exponential bridge and a ray count in every other link',()=>{
  for(const f of ['exponential&ef=centered&el=0,1','expparam']) assert.equal(new URLSearchParams(S.splitHash('f='+f+'&en=64').system).get('en'),null);
  assert.equal(S.splitHash('f=julia&jp=2&c=-1,0&en=64').system,'f=julia&jp=2&c=-1%2C0');
  assert.equal(new URLSearchParams(S.splitHash('f=exponential&ef=bridge&el=0,1&en=64').system).get('en'),'64');
});
