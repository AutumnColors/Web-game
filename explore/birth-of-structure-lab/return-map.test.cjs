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

test('Legacy return map links preserve the system keys without being an Album representation',()=>{
  for(const [,rec] of CASES){
    const k=S.renormalizationPeriod(rec), R=S.renormalize(rec.c,k);
    const h=S.splitHash('f=julia&jp=2&c='+rec.c.re+','+rec.c.im+'&rk='+k+'&rs='+R.scale.re+','+R.scale.im+'&m=escape');
    const q=new URLSearchParams(h.system);
    assert.equal(+q.get('rk'),k); assert.equal(q.get('rs'),R.scale.re+','+R.scale.im);
    assert.equal(new URLSearchParams(h.view).get('rk'),null);
  }
});

/* ---------- general degree ---------- */
const direct=(c,d,z,n)=>{ for(let j=0;j<n;j++){ let w={re:1,im:0}; for(let i=0;i<d;i++) w=mul(w,z); z={re:w.re+c.re,im:w.im+c.im}; } return z; };   // plain repeated multiplication, independent of both evaluators
const div=(a,b)=>{const m=b.re*b.re+b.im*b.im;return {re:(a.re*b.re+a.im*b.im)/m,im:(a.im*b.re-a.re*b.im)/m};};
const dist=(a,b)=>Math.hypot(a.re-b.re,a.im-b.im);
const DEGREES=[2,3,4,5,6], PERIODS=[1,2,3,4,8,9];
const PARAMS=[{re:-1.1,im:0},{re:0.2,im:0},{re:-0.3,im:0.45}], SCALES=[{re:0.4,im:0},{re:-0.35,im:0},{re:0.2,im:-0.3}];

test('degrees 2–6: one step is f^k(s u)/s for real and complex c, positive, negative and complex s',()=>{
  let n=0;
  for(const d of DEGREES) for(const k of PERIODS) for(const c of PARAMS) for(const s of SCALES){
    const map=RM.create(c,k,s,d); assert.equal(map.degree,d);
    for(const u of [{re:0,im:0},{re:0.7,im:-0.4},{re:-1.3,im:0.9},{re:1.6,im:0}]){
      const z=direct(c,d,mul(s,u),k); if(!(Math.hypot(z.re,z.im)<10)) continue;   // finite, resolved orbits
      const want=div(z,s), got=map.step(u); n++;
      assert.ok(dist(got,want)<=1e-10*Math.max(1,Math.hypot(want.re,want.im)),[d,k,JSON.stringify(c),JSON.stringify(s),JSON.stringify(u)].join(' '));
    }
  }
  assert.ok(n>500,'compared '+n);
});

test('degrees 2–6: worker kernel and point inspection give the same outcome and escape step',()=>{
  for(const d of DEGREES) for(const k of PERIODS) for(const c of PARAMS) for(const s of SCALES){
    const map=RM.create(c,k,s,d), P={c,period:k,scale:s,degree:d}; let esc=0,inside=0;
    for(const u0 of grid.filter((_,i)=>i%5===0)){
      const u=div(mul(u0,{re:0.9,im:0}),s), w=kernel(u.re,u.im,500,P), q=map.inspect(u,{limit:500});
      if(w.esc){ esc++; assert.equal(q.kind,'escape'); assert.equal(q.n,w.n,[d,k,JSON.stringify(u)].join(' ')); }
      else{ inside++; if(q.kind==='escape') assert.ok(q.n>500,[d,k,JSON.stringify(u)].join(' ')); }   // inspection checks its limit every 1000 returns
    }
    assert.ok(esc>0,'escaping points d='+d+' k='+k);
    if(c.re===0.2) assert.ok(inside>0,'bounded points d='+d+' k='+k);
  }
});

test('one return counts k iterations: the escape return is ⌈T/k⌉ of the original escape time T',()=>{
  const c={re:-0.3,im:0.45};
  for(const d of DEGREES) for(const u of grid.filter((_,i)=>i%11===0)){
    const one=kernel(u.re,u.im,20000,{c,period:1,scale:{re:1,im:0},degree:d}); if(!one.esc) continue;
    for(const k of PERIODS) assert.equal(kernel(u.re,u.im,20000,{c,period:k,scale:{re:1,im:0},degree:d}).n,Math.ceil(one.n/k),'d='+d+' k='+k);
  }
});

test('the kernel derivative is (f^k)′ taken before each update',()=>{
  for(const d of DEGREES) for(const k of PERIODS) for(const c of PARAMS){
    const s={re:0.2,im:-0.3},u={re:0.5,im:0.35}; let z=mul(s,u),D={re:1,im:0},ok=true;
    for(let j=0;j<k;j++){ let p={re:d,im:0}; for(let i=1;i<d;i++) p=mul(p,z); D=mul(p,D); z=direct(c,d,z,1); if(Math.hypot(z.re,z.im)>2) ok=false; }
    if(!ok) continue;
    const q=kernel(u.re,u.im,1,{c,period:k,scale:s,degree:d}), size=Math.hypot(D.re,D.im);
    assert.ok(Math.abs(Math.expm1(q.S)-size)<=1e-9*Math.max(1e-3,size),'|D| d='+d+' k='+k);
    if(size>1e-6) assert.ok(Math.abs(Math.sin(q.angle-Math.atan2(D.im,D.re)))<1e-8,'arg D d='+d+' k='+k);
  }
});

test('the cycle multiplier of the return map is the k-fold product along the attracting cycle',()=>{
  for(const d of DEGREES){
    const c={re:0.2,im:0.1}; let z={re:0,im:0}; for(let i=0;i<5000;i++) z=direct(c,d,z,1);   // attracting fixed point
    const lam=d*Math.hypot(z.re,z.im)**(d-1);
    for(const k of PERIODS){ const q=RM.create(c,k,{re:-0.5,im:0.2},d).inspect({re:0,im:0}); assert.equal(q.kind,'inside'); assert.equal(q.period,1); assert.ok(Math.abs(q.lam-lam**k)<1e-9,'d='+d+' k='+k); }
  }
});

test('degree defaults to 2 in the evaluator and the kernel; invalid degrees are refused',()=>{
  const c={re:-1.1,im:0.05},s={re:-0.4,im:0.1};
  for(const u of grid){ assert.deepEqual(RM.create(c,3,s).step(u),RM.create(c,3,s,2).step(u)); assert.equal(JSON.stringify(kernel(u.re,u.im,100,{c,period:3,scale:s})),JSON.stringify(kernel(u.re,u.im,100,{c,period:3,scale:s,degree:2}))); }
  for(const d of [1,0,-2,2.5,NaN,'4']) assert.throws(()=>RM.create(c,2,s,d));
});

// Exercise the actual worker transfer, not a duplicate of the new rendering path.
test('return Green potential is independent of return time and uses complex native scale',()=>{
 const worker=src.match(/const WORKER_SRC=`([\s\S]*?)`;/)[1];
 let result;const ctx=vm.createContext({postMessage:m=>result=m});
 vm.runInContext(src.slice(src.indexOf('function sampleReturnMap('),src.indexOf('function engineOf('))+'\n'+worker,ctx);
 const run=(returnMap,needReturnGreen,z)=>{ctx.onmessage({data:{W:1,rows:1,y0row:0,or:z.re,oi:z.im,exr:0,exi:0,eyr:0,eyi:0,maxIt:32,kind:1,pw:returnMap.degree,kr:returnMap.c.re,ki:returnMap.c.im,R2:4,stopMode:'outward',needReturnGreen,returnMap}});return result;};
 for(const d of [2,4,6,16])for(const period of [1,2,9])for(const scale of [{re:-.5,im:0},{re:.3,im:.4}]){
  const map={c:{re:0,im:0},period,scale,degree:d},z={re:3.4,im:-.7},r=Math.hypot(mul(scale,z).re,mul(scale,z).im);
  const q=run(map,true,z);assert.ok(Math.abs(q.G[0]-Math.log(Math.log(r)))<1e-10);
  assert.ok(Number.isNaN(run(map,true,{re:.2,im:.1}).G[0]));
  assert.equal(run(map,false,z).G,null);
 }
});
