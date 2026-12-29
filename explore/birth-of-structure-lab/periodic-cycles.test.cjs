'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('./periodic-cycles-math.js');
const A=require('../../shared/universality/attachment-finder.js');
const c=re=>({re,im:0});
const rows=(re,requested)=>M.search({c:c(re),d:2,requested});
const cycles=(re,p)=>rows(re,[p])[0].cycles;
const real=q=>q.points.every(z=>Math.abs(z.im)<1e-8);
test('quadratic formulas recover both fixed points and the primitive pair',()=>{
 const fixed=cycles(-.5,1);
 assert.deepEqual(fixed.map(q=>q.kind).sort(),['attracting','repelling']);
 assert.ok(Math.abs(fixed.find(q=>q.kind==='attracting').multiplier.re-(1-Math.sqrt(3)))<1e-12);
 const [pair]=cycles(-1,2);assert.equal(pair.kind,'attracting');
 assert.equal(pair.period,2);assert.deepEqual(pair.points.map(q=>q.re),[-1,0]);assert.equal(pair.modulus,0);
 assert.equal(cycles(-1,1).filter(q=>q.kind==='repelling').length,2);
});
test('at the bifurcations do not call coalescing points a new primitive cycle',()=>{
 assert.equal(cycles(.25,1).length,1);assert.equal(cycles(.25,1)[0].kind,'neutral');
 assert.equal(cycles(-.75,1).filter(q=>q.kind==='neutral').length,1);
 assert.equal(cycles(-.75,2).length,0);
 assert.equal(cycles(-1.25,2)[0].kind,'neutral');
 assert.ok(cycles(-1.25,4).every(q=>q.kind==='repelling'&&!real(q)));
 assert.equal(M.verify(c(-.5),c(-.75),2,2),null);
});
test('old real cascade cycles remain repelling at the later superstable centers',()=>{
 for(const [parameter,p] of [[-1.3107026413368328,4],[-1.3815474844320615,8],[-1.3969453597045606,16],[-1.4002530812147828,32]]){
  const periods=[];for(let n=1;n<=p;n*=2)periods.push(n);
  for(const row of rows(parameter,periods)){
   const cycle=row.cycles.find(q=>real(q)&&q.kind===(row.period===p?'attracting':'repelling'));
   assert.ok(cycle,'P'+row.period+' at '+parameter);
   assert.equal(cycle.points.length,row.period);
   for(const z of cycle.points){
    const j=A.jet(z,c(parameter),2,row.period);
    assert.ok(Math.hypot(j.w.re-z.re,j.w.im-z.im)<2e-8);
    assert.ok(Math.abs(Math.hypot(j.A.re,j.A.im)-cycle.modulus)<1e-7);
   }
  }
 }
});
test('complex cycles are grouped by orbit rather than counted once per phase',()=>{
 const result=M.search({c:{re:-.1225611668766536,im:.7448617666197442},d:2,requested:[1,2,3]});
 const p3=result.find(r=>r.period===3).cycles;
 assert.ok(p3.some(q=>q.kind==='attracting'));
 assert.ok(p3.every(q=>q.points.length===3));
 for(const q of p3)assert.ok(p3.filter(b=>b.points.some(z=>Math.hypot(z.re-q.points[0].re,z.im-q.points[0].im)<1e-8)).length===1);
});
test('auto selection includes bound path generations and actual attracting divisors, respects cap',()=>{
 assert.deepEqual(M.periods({p:3,m:2},24),[1,2,3,4,6,8,12,24,48]);
 assert.deepEqual(M.periods({p:3,m:2},24,7),[7]);
 assert.ok(M.periods({p:1,m:2},null).every(p=>p<=M.MAX_PERIOD));
 assert.ok(M.periods({p:3,m:3,rule:'golden'},null).every(p=>p!==3));
});
