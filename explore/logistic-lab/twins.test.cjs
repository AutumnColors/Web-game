const test=require('node:test'),assert=require('node:assert/strict'),R=require('./reconstruction.js'),D=require('./directions.js'),S=require('./slides.js'),T=require('./twins.js');
for(const N of R.periods)test('two families, exact knots and an exact seam join: '+N,()=>{
 const m=T.build(R,D,S,N,3.99,1024);
 assert.equal(m.curves.length,N+1);
 // Knot K_k: every slide from 2^(k+1)+1 lands on 2^k points; only K0 holds both families.
 for(const k of m.knots){
  assert.equal(k.land,2**(k.k+1)+1);assert.equal(k.points.length,2**k.k);
  assert.equal(k.points.reduce((a,p)=>a+p.slides.length,0),N-k.land+1);
  assert.equal(k.mixed,k.k===0);
  const i=m.ts.indexOf(k.t);assert.ok(i>0);
  for(const p of k.points)for(const s of p.slides)assert.ok(Math.abs(m.curves[s-1][i]-p.x)<1e-12);
 }
 // Below K0 the families sit in separate bands; one step of f swaps them.
 assert.ok(T.gap(m.curves,N,0,0).gap>0&&T.gap(m.curves,N,0,0).evenLeft);
 assert.ok(T.gap(m.curves,N,0,1).gap>0&&!T.gap(m.curves,N,0,1).evenLeft);
 // Joined pipes end on their slides, births stay exact and the root does not move.
 const last=m.joined.at(-1);last.paths.forEach((p,j)=>assert.ok(Math.abs(p.at(-1).x-m.seam[j].purple)<1e-12));
 m.joined.forEach((st,s)=>{if(s)st.paths.forEach((p,j)=>assert.ok(Math.abs(p[0].x-m.joined[s-1].paths[j%(st.n/2)].at(-1).x)<1e-12))});
 assert.equal(m.joined[0].paths[0][0].x,m.stages[0].paths[0][0].x);
});
test('largest seam gap shrinks by Feigenbaum alpha per doubling',()=>{
 const a=T.alphaCheck(R,D);for(const q of a.slice(2))assert.ok(Math.abs(q.ratio-2.5029)<.01,q.N+' '+q.ratio);
});
test('pipe route follows the phase through every doubling',()=>{assert.deepEqual(T.ancestry(13,32),[1,1,5,13,13]);assert.deepEqual(T.ancestry(32,32),[0,0,0,0,0])});
