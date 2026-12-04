const assert=require("node:assert/strict");const M=require("./math.js");
const ps=M.primesThrough(199);assert.equal(ps.length,45);
for(const p of ps){const d=M.build(p);assert.equal(d.roots.length,p-1);assert.equal(d.roots.filter(r=>r.family===0).length,d.degree);assert.equal(d.roots.filter(r=>r.family===1).length,d.degree);assert(M.verify(d),"failed p="+p);for(const r of d.roots){const q=d.roots[p-r.k-1];assert(Math.abs(q.x-r.x)<1e-12);assert(Math.abs(q.y+r.y)<1e-12);assert.equal(q.family===r.family,d.preserved);}}
assert(Math.abs(M.build(5).sums[0].x-(Math.sqrt(5)-1)/2)<1e-12);assert.throws(()=>M.build(9));assert.throws(()=>M.build(2));console.log("Validated "+ps.length+" prime generations");
