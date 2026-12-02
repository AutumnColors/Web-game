const test=require('node:test'),assert=require('node:assert/strict'),S=require('./slides.js'),R=require('./reconstruction.js'),D=require('./directions.js');
for(const N of R.periods)test('one exact critical-image slide per green phase: '+N,()=>{
 const m=S.build(R,D,N,3.99,2048);
 assert.equal(m.curves.length,N);assert.equal(new Set(m.seam.map(s=>s.slide)).size,N);
 assert.equal(m.rs[0],m.start);assert.equal(m.rs.at(-1),m.end);
 assert.ok(m.ts.every((v,i)=>i===0||v>m.ts[i-1]));
 for(let j=0;j<N;j++)for(let i=0;i<m.rs.length;i+=31){
  assert.equal(m.curves[j][i],S.critical(m.rs[i],j+1));assert.ok(m.curves[j][i]>=0&&m.curves[j][i]<=1);
 }
 let seed=123;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 for(let i=0;i<100;i++){
  const p=S.launch(m,rng,i%2?'equal':'geometry');
  assert.equal(p.slide,S.phaseToSlide(p.phase,N));
  assert.equal(S.position(m,p,0).x,p.green[0].x);
  assert.ok(Math.abs(S.position(m,p,.46).x-m.seam[p.phase].green)<1e-12);
  assert.ok(Math.abs(S.position(m,p,.5).x-m.seam[p.phase].purple)<1e-10);
  assert.equal(S.position(m,p,1).x,p.exit);
  const q=S.position(m,p,.73);assert.equal(q.x,S.critical(m.rAt(q.t),p.slide));
 }
});
test('exact r=4 critical slides collapse, rather than faking a continuous density',()=>{
 const m=S.build(R,D,8,4,2048);
 assert.equal(m.curves[0].at(-1),1);for(const c of m.curves.slice(1))assert.equal(c.at(-1),0);
});
test('path metrics distinguish journeys with identical endpoints and use a fixed height coordinate',()=>{
 const straight=S.measure([0,.5,1],[.5,.5,.5],2),wiggle=S.measure([0,.5,1],[.5,1,.5],2);
 assert.equal(straight.A,0);assert.equal(straight.L,2);
 assert.equal(wiggle.A,1);assert.ok(wiggle.L>straight.L);assert.ok(wiggle.A>wiggle.coarseA);
 assert.ok(wiggle.L>wiggle.coarseL);
 const stretch=S.measure([0,1,2],[.5,1,.5],1);
 assert.equal(stretch.A,wiggle.A);assert.equal(stretch.L,wiggle.L);
});
test('all slide metrics accumulate monotonically and are independent of animation',()=>{
 const m=S.build(R,D,128,3.99,2048);
 for(let j=1;j<=m.N;j++){
  const q=m.metrics[j-1];assert.ok(q.A>=0&&q.L>=q.A);assert.ok(q.L>=m.rightEnd*m.heightScale-1e-9);
  assert.ok(q.A>=q.coarseA-1e-9&&q.L>=q.coarseL-1e-9);
  assert.deepEqual(S.accumulation(m,j,0),{A:0,L:0});assert.deepEqual(S.accumulation(m,j,m.rightEnd),{A:q.A,L:q.L});
  const mid=S.accumulation(m,j,m.rightEnd/2);assert.ok(mid.A>=0&&mid.A<=q.A&&mid.L>=0&&mid.L<=q.L);
 }
 const p=S.launch(m,()=>.1);assert.equal(p.A,m.metrics[p.slide-1].A);assert.equal(p.L,m.metrics[p.slide-1].L);
});
