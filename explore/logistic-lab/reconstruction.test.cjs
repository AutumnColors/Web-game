const test=require('node:test'),assert=require('node:assert/strict'),M=require('./reconstruction.js');
for(const N of M.periods)test('period '+N+' · orbit, ancestry, terminal join',()=>{
 const d=M.build(N);assert.equal(d.stages.length,Math.log2(N));assert.equal(d.pairs.length,N/2);
 assert.ok(Math.abs(M.f(d.pairs.at(-1).b,d.star)-d.A[0])<1e-10);
 for(const {n,rows} of d.stages){assert.equal(rows[0].v.length,n);for(const q of rows)for(let i=0;i<n;i++)assert.ok(Math.abs(M.f(q.v[i],q.r)-q.v[(i+1)%n])<1e-10);}
 for(let k=1;k<d.stages.length;k++){const p=d.stages[k-1].rows.at(-1),q=d.stages[k].rows[0];assert.equal(p.r,q.r);for(let j=0;j<q.v.length;j++)assert.equal(q.v[j],p.v[j%p.v.length]);}
 for(const p of d.pairs){assert.equal(M.normalize(p.a,d.star,d.star,'fixed'),p.b);assert.ok(Math.abs(M.f(p.b,d.star)-p.next)<1e-10)}
 for(const log of [true,false]){assert.equal(M.position(3,d.star,log),0);assert.equal(M.position(d.star,d.star,log),1)}
 for(const side of [0,1])for(const rule of ['upper','lower','alternate']){const p=M.probe(d,rule,side);assert.equal(p.entry%2,side);assert.equal(p.exit,(p.entry+1)%N);for(let k=1;k<p.route.length;k++)assert.equal(p.route[k]%(2**k),p.route[k-1]);}
 assert.ok(new Set(d.A.concat(d.B).map(x=>x.toFixed(10))).size===N);
});
test('fixed normalization and local mirror are distinct away from the seam',()=>{
 const d=M.build(128),r=d.stages[0].rows[10].r,x=d.stages[0].rows[10].v[0];
 assert.ok(Math.abs(M.normalize(x,r,d.star,'fixed')-M.normalize(x,r,d.star,'dynamic'))>.001);
});
