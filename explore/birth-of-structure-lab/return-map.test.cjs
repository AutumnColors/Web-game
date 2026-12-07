'use strict';
/* The normalized finite return map g(u) = f^k(s u)/s, checked three ways that must agree:
   the standalone evaluator (return-map.js), the renderer's worker kernel (sampleReturnMap in engine.js, run here
   from its own source) and point inspection (ReturnMap.inspect). Basilica, Airplane and a complex period-8 center. */
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const RM=require('./return-map.js'), S=require('../julia-album/systems.js');
const src=fs.readFileSync(path.join(__dirname,'engine.js'),'utf8');
const kernel=vm.runInNewContext(src.slice(src.indexOf('function sampleReturnMap('),src.indexOf('function engineOf('))+'\nsampleReturnMap');
const comb=require('../julia-album/combinatorial.json').records, p8=require('../julia-album/period8.json').records;
const CASES=[['Basilica',comb.find(r=>r.id==='p2-1-2')],['Airplane',comb.find(r=>r.id==='p3-3-4')],['Period 8 · 078 (complex, 4-tuned)',p8.find(r=>r.id==='p8-078')]];
const mul=(a,b)=>({re:a.re*b.re-a.im*b.im,im:a.re*b.im+a.im*b.re});
function fk(c,z,n){ for(let j=0;j<n;j++) z={re:z.re*z.re-z.im*z.im+c.re,im:2*z.re*z.im+c.im}; return z; }
const grid=[]; for(let i=0;i<=24;i++) for(let j=0;j<=24;j++) grid.push({re:-1.8+3.6*i/24,im:-1.8+3.6*j/24});

for(const [name,rec] of CASES){
  const k=S.renormalizationPeriod(rec), R=S.renormalize(rec.c,k), map=RM.create(rec.c,k,R.scale), P={c:rec.c,period:k,scale:R.scale};
  test(name+': the evaluator is the return map f^k(s u)/s',()=>{
    for(const u of grid.filter((_,i)=>i%7===0)){
      let v=u; for(let n=1;n<=3;n++){ v=map.step(v); const z=fk(rec.c,mul(R.scale,u),n*k), w=mul(R.scale,v), m=Math.hypot(z.re,z.im);
        if(!(m<1e6)) break; assert.ok(Math.hypot(w.re-z.re,w.im-z.im)<=1e-9*Math.max(1,m),name+' step '+n); }
    }
    // normalization: g(u) − g(0) = u² + O(u⁴); the quadratic coefficient is exactly 1 by construction of s
    const e=1e-3, g0=map.step({re:0,im:0}), g1=map.step({re:e,im:0});
    assert.ok(Math.abs((g1.re-g0.re)/(e*e)-1)<1e-3&&Math.abs((g1.im-g0.im)/(e*e))<1e-3);
    assert.ok(Math.hypot(g0.re-R.renormalizedParameter.re,g0.im-R.renormalizedParameter.im)<1e-9,'g(0) = c′');
  });
  test(name+': renderer kernel and point inspection agree on every grid point',()=>{
    let esc=0,inside=0;
    for(const u of grid){
      const w=kernel(u.re,u.im,2000,P), q=map.inspect(u,{limit:2000});
      if(w.esc){ esc++; assert.equal(q.kind,'escape',name+' '+JSON.stringify(u)); assert.equal(q.n,w.n,name+' escape step'); }
      else{ inside++; assert.notEqual(q.kind,'escape',name+' '+JSON.stringify(u)); }
    }
    assert.ok(esc>0&&inside>0,'the grid meets both escaping and bounded points');
  });
}

test('status separates finite normalization from certified renormalization',()=>{
  const r=CASES[0][1], R=S.renormalize(r.c,2), map=RM.create(r.c,2,R.scale);
  assert.match(map.status,/not a certified polynomial-like renormalization/);
  assert.match(R.status,/not the straightened parameter and not a renormalization fixed point/);
  assert.throws(()=>RM.create(r.c,0,R.scale)); assert.throws(()=>RM.create(r.c,2,{re:0,im:0}));
});

test('Album link for the renormalized representation carries the return map in the system part',()=>{
  const sys=S.systems({combinatorial:comb,period8:p8,special:false,bridgeDegrees:[]}), air=sys.find(s=>s.ref==='comb:p3-3-4'), p=sys.find(s=>s.ref==='p8:p8-078');
  for(const s of [air,p]){ const h=S.splitHash(s.reps.renormalized.hash), q=new URLSearchParams(h.system);
    assert.equal(+q.get('rk'),s.reps.renormalized.renormalization.returnPeriod); assert.ok(q.get('rs')); assert.equal(new URLSearchParams(h.view).get('rk'),null); }
  assert.equal(new URLSearchParams(S.splitHash(air.reps.original.hash).system).get('rk'),null);
});
