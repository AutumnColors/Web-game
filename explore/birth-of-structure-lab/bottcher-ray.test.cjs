const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('./bottcher-ray-math.js');
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('real warmup: advance in Basilica then undo pure squaring',()=>{
 const tr=A.orbit([2,0],-1);
 assert.deepEqual(tr.slice(0,5).map(p=>p.z[0]),[2,3,8,63,3968]);
 const w=A.recover([2,0],-1);
 assert.ok(Math.abs(w.r-1.67846)<.00003);
 assert.equal(w.t,0);
});
test('four independently recovered coordinates, at several distances, obey conjugacy',()=>{
 for(const s of A.systems)for(const t of s.angles)for(const g of [1,.4,.06,.001,1e-6]){
  const z=A.inverse(g,t,s.c),w=A.recover(z,s.c);
  assert.ok(Math.abs(w.r-Math.exp(g))<1e-9);
  assert.ok(Math.abs(A.signed(w.t-t))<1e-9);
  assert.ok(dist(A.f(z,s.c),A.inverse(2*g,2*t,s.c))<1e-8);
  const tr=A.orbit(z,s.c),N=tr.length-1;
  for(let k=1;k<=N;k++)assert.ok(Math.abs(A.undo(tr,N,k).r**2/A.undo(tr,N,k-1).r-1)<1e-12);
 }
});
test('characteristic pairs converge together and iterate with correct periods',()=>{
 for(const s of A.systems){
  const p=s.name==='Basilica'?2:3;
  for(let i=0;i<p;i++){
   const a=s.angles.map(t=>A.wrap(t*2**i));
   const gap=g=>dist(...a.map(t=>A.inverse(g,t,s.c)));
   assert.ok(gap(1e-6)<gap(.001)*.15);
   assert.ok(gap(1e-6)<.03);
  }
  for(const t of s.angles)assert.ok(Math.abs(A.signed(t*2**p-t))<1e-12);
 }
 assert.ok(dist(A.inverse(1e-6,1/7,A.systems[1].c),A.inverse(1e-6,2/7,A.systems[1].c))>.5);
});
