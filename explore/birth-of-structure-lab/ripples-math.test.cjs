'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./ripples-math.js');
test('exact period-2 data: cycle, multiplier and derivatives',()=>{
 for(const lam of [M.polar(.75,1),M.polar(.3,-2.5),M.polar(.9,M.TAU/7)]){
  const P=M.bulb(lam),f=z=>M.cadd(M.cmul(z,z),P.c);
  assert.ok(M.cabs(M.csub(f(f(P.a)),P.a))<1e-14,'a is 2-periodic');
  assert.ok(M.cabs(M.csub(f(P.a),P.b))<1e-14,'b = f(a)');
  assert.ok(M.cabs(M.csub(M.cscale(M.cmul(P.a,P.b),4),lam))<1e-14,'λ = 4ab');
  const h=1e-6,dc=M.cx(h),P2=M.bulb(M.cadd(lam,M.cscale(dc,4))),num=M.cscale(M.csub(P2.a,P.a),1/h);
  assert.ok(M.cabs(M.csub(num,P.ac))<1e-5,'da/dc');
 }
 assert.throws(()=>M.bulb(M.cx(1)),/below 1/);
});
test('stable recurrence agrees with direct iteration at early steps; direct iteration later cancels',()=>{
 for(const lam of [M.polar(.75,M.TAU/5),M.polar(.9,2),M.polar(.5,-1)]){
  const v=M.validate(lam,40);
  for(const x of v.slice(0,9)){assert.ok(x.relE<1e-12,'E k='+x.k+' '+x.relE);assert.ok(x.relS<1e-12,'S k='+x.k+' '+x.relS);}
 }
 const late=M.validate(M.polar(.5,-1),40);assert.ok(late[40].relE>1e-8,'direct iteration loses relative precision as Eₖ → 0');
});
test('long trajectories stay finite where |λ|ᵏ underflows',()=>{
 const t=M.trajectory(M.polar(.5,1),3000);assert.equal(t.N,3000);
 assert.ok(t.lE[3000]<-2000&&Number.isFinite(t.lE[3000])&&Number.isFinite(t.lS[3000]));
 assert.equal(t.zeroS,-1);
});
test('Test 1 · blind geometer recovers every hidden case and refuses false closure',()=>{
 const suite=M.geometerSuite();assert.equal(suite.length,M.GEOMETER_POOL.length);
 for(const g of suite){assert.ok(g.verdict.pass,g.hidden.id+' '+JSON.stringify(g.verdict));assert.ok(g.verdict.angleErrorDeg<.01);}
 assert.ok(suite.some(g=>g.hidden.kind==='unseen')&&suite.filter(g=>g.hidden.kind==='irrational').every(g=>!g.result.finite));
 // The geometer only sees the response: wrong-length input is rejected, not guessed.
 assert.throws(()=>M.geometer({phase:new Float64Array(10),N:9}),/too short/);
});
test('Test 2 · free power-law exponent approaches 2 from below; Bq(k) settles',()=>{
 const res=M.configs().map(c=>M.perfectionTest(c)),sum=M.perfectionSummary(res);
 assert.equal(res.length,18);
 assert.ok(sum[0].mean<sum[1].mean&&sum[1].mean<sum[2].mean,'later windows approach 2');
 for(const s of sum){assert.ok(s.mean>1.95&&s.mean<2,'mean '+s.mean);assert.equal(s.powerWins,18);}
 for(const r of res)assert.ok(Math.abs(r.BqDrift)<.01,r.cfg.id);
});
test('Test 3 · orbit p≈0, sensitivity p≈1, shared r=|λ| within tolerance',()=>{
 for(const c of M.configs()){const r=M.contractionTest(c);assert.equal(r.orbitStatus,'pass',c.id);assert.equal(r.sensStatus,'pass',c.id);assert.ok(Math.abs(r.orbit.p)<1e-6);}
});
test('Unification · fitted β matches the Koenigs ratio and Bq = q|Im β|',()=>{
 for(const c of M.configs()){
  const r=M.perfectionTest(c),u=M.unify(r.traj);
  assert.ok(M.cabs(M.csub(u.beta,u.betaTheory))<1e-6,c.id);
  assert.ok(Math.abs(r.BqEnd-c.q*Math.abs(u.beta.im))/r.BqEnd<.01,c.id);
  assert.ok(u.maxRelResidual<1e-8);
 }
});
test('Degenerate closure: where Im β = 0 the inverse-square law disappears',()=>{
 const roots=M.degenerateRadii(5,1);assert.equal(roots.length,1);assert.ok(Math.abs(roots[0]-.5269)<1e-3);
 const t=M.trajectory(M.polar(roots[0],M.TAU/5),300),gen=M.trajectory(M.polar(.75,M.TAU/5),300);
 assert.ok(M.closure(t,5,200)<1e-12&&M.closure(gen,5,200)>1e-6);
});
test('fitters never replace measured zeros',()=>{
 const f=M.fitPower([1,2,3,4],[1,0,1/9,1/16]);assert.equal(f.zeros,1);assert.equal(f.used,3);assert.ok(Math.abs(f.p-2)<1e-12);
});
test('bulb field: fixed checkpoints, interior mask, finite values',()=>{
 const F=M.bulbField({size:40,checkpoints:[0,4,64]});assert.deepEqual([...F.frames.keys()],[0,4,64]);
 assert.ok([...F.frames.get(0)].every(v=>v===0));assert.ok(F.inside.reduce((a,b)=>a+b,0)>200);
});
test('CSV history keeps every step in representable form',()=>{
 const t=M.trajectory(M.polar(.5,1),1100),rows=M.historyRows(t,['p0']),text=M.csv(['probe',...M.HISTORY_HEADER],rows);
 assert.equal(text.trim().split('\n').length,1102);assert.ok(!/nan/.test(text));
});
test('radiation geometry uses only measured arrays; free angles are never snapped or closed',()=>{
 for(const g of M.GEOMETRIES){
  const t=M.trajectory(M.polar(.75,M.TAU*g.p/g.q),1100);
  const early=M.radiationWindow(t,{start:0,count:g.q+1});
  const late=M.radiationWindow({N:t.N,lS:t.lS,pS:t.pS},{start:1024,count:g.q+1});
  const dist=a=>Math.hypot(a.at(-1).re-a[0].re,a.at(-1).im-a[0].im);
  assert.ok(dist(late)<dist(early),g.id);
  assert.ok(dist(late)<.001,g.id);
  assert.ok(late.every(p=>Math.abs(Math.hypot(p.re,p.im)-1)<1e-14));
  assert.ok(Math.abs(dist(late)-M.closure(t,g.q,1024))<1e-12);
 }
 const free=M.trajectory(M.polar(.75,137.5*Math.PI/180),1100);
 const f=M.radiationWindow(free,{start:1024,count:6});
 assert.ok(Math.hypot(f[5].re-f[0].re,f[5].im-f[0].im)>.1);
 const raw=M.radiationWindow(free,{source:'E',start:1000,count:10,mode:'raw'});
 assert.equal(raw.length,10);assert.ok(raw.every(p=>Number.isFinite(p.re)&&Number.isFinite(p.im)));
 const aligned=M.radiationWindow(free,{source:'S',start:1000,count:10,mode:'entrance'});
 assert.deepEqual([aligned[0].re,aligned[0].im],[1,0]);
 assert.ok(Math.abs(Math.hypot(aligned[1].re,aligned[1].im)-Math.exp(free.lS[1001]-free.lS[1000]))<1e-14);
});
test('scaled complex division works at extreme amplitudes',()=>{
 for(const s of [1e-200,1e200,1e300]){const v=M.cdiv(M.cx(s,s),M.cx(s,-s));assert.deepEqual(v,M.cx(0,1));}
 assert.throws(()=>M.trajectory(M.cx(0),10),/phase is undefined/);
});
