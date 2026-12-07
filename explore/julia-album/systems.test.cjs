'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
globalThis.ExponentialMath=require('../birth-of-structure-lab/exponential-math.js');
const S=require('./systems.js');
const comb=require('./combinatorial.json').records, acc=require('./records.json').records, p8=require('./period8.json');
const all=S.systems({combinatorial:comb,accumulation:acc,period8:p8.records,exponential:ExponentialMath.catalog()});
const byRef=Object.fromEntries(all.map(s=>[s.ref,s]));

test('period 8: 120 exact centers, 16 real, conjugates paired, tuning counts from theory',()=>{
  assert.equal(p8.records.length,120); assert.equal(p8.records.filter(r=>r.real).length,16);
  for(const r of p8.records){ assert.ok(r.residual<1e-12); assert.ok(r.minimumEarlier>0.02); if(!r.real) assert.ok(p8.records.some(q=>q.id===r.conjugate)); }
  assert.equal(p8.records.filter(r=>r.tuning[2]).length,6); assert.equal(p8.records.filter(r=>r.tuning[4]).length,6);
  const cascade=p8.records.find(r=>Math.abs(r.c.re+1.3815474844320617)<1e-12); assert.ok(cascade.tuning[2]&&cascade.tuning[4]);
  // independent recomputation of exact period
  for(const r of p8.records){ let z={re:0,im:0}; for(let k=1;k<=8;k++){ z={re:z.re*z.re-z.im*z.im+r.c.re,im:2*z.re*z.im+r.c.im}; if(k<8) assert.ok(Math.hypot(z.re,z.im)>0.02); } assert.ok(Math.hypot(z.re,z.im)<1e-12); }
});

test('renormalization is the actual return map normalization',()=>{
  const airplane=byRef['comb:p3-3-4'], R=airplane.reps.renormalized.renormalization;
  assert.equal(R.returnPeriod,3); assert.ok(Math.hypot(R.renormalizedParameter.re,R.renormalizedParameter.im)<1e-12);   // a center renormalized by its own period
  // g(u) = f^k(s u)/s has leading coefficient 1 at u²
  const g=S.returnSeries(airplane.record.c,3,R.scale); assert.ok(Math.abs(g[2].re-1)<1e-12&&Math.abs(g[2].im)<1e-12); assert.ok(Math.hypot(g[1].re,g[1].im)<1e-12);
  const db=byRef['comb:p4-6-9'].reps.renormalized.renormalization; assert.equal(db.returnPeriod,2);
  assert.ok(Math.abs(db.renormalizedParameter.re+1)<0.1,'Double Basilica renormalizes near the Basilica (quadratic truncation)');
  assert.ok(byRef['comb:p1-0'].reps.renormalized.unavailable);
  assert.ok(byRef['acc:d4-p2'].reps.renormalized.unavailable,'non-quadratic families are not normalized with quadratic formulas');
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
  // same dictionary entry; B is its normalized return map g = f^3(su)/s, so B's system part adds rk and rs to A's
  const a=new URLSearchParams(st.systems.A.system), b=new URLSearchParams(st.systems.B.system);
  assert.equal(a.get('c'),b.get('c')); assert.equal(a.get('rk'),null); assert.equal(b.get('rk'),'3'); assert.ok(b.get('rs'));
  assert.notEqual(st.screens[0].view,st.screens[1].view);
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
