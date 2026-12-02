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