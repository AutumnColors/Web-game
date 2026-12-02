const test=require('node:test'),assert=require('node:assert/strict'),M=require('./corn-reconstruction.js');
const c=-1.401146898,w=2.26/2.502907875**5;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
test('binary inverse sheets and conjugate rays retain the exact addresses',()=>{
 const a=M.reference,b=M.opposite(a);assert.equal(a.slice(1),b.slice(1));assert.equal(M.opposite(b),a);
 const z=M.ray(c,a,60),q=M.ray(c,b,60),v=M.ray(c,M.conjugate(a),60);
 assert.ok(distance(q,[-z[0],-z[1]])<1e-12);
 assert.ok(distance(v,[z[0],-z[1]])<1e-12);
 assert.ok(distance(M.map(z,c),M.ray(c,a.slice(1),59,4))<1e-12);
});
test('finite Corn Valley experiment matches independently sampled output at seam',()=>{
 const d=M.build(c,w);
 assert.equal(d.rows.length,68);assert.ok(d.k>53);
 assert.ok(Math.hypot(...d.anchor)<w/2);assert.ok(d.relativeError<1e-7);
 assert.equal(new Set(d.rows.map(r=>r.a)).size,68);
 assert.equal(new Set(d.rows.map(r=>r.b)).size,34);
 for(const r of d.rows){assert.equal(r.a.slice(1),r.b);assert.ok(r.error<1e-12);assert.equal(r.source.length,d.N+1)}
});
test('seam changes with physical scale rather than a hardcoded angle or depth',()=>{
 const a=M.build(c,w),b=M.build(c,w*2);assert.notEqual(a.k,b.k);
 assert.ok(Math.abs(a.angle-b.angle)>1e-5);
});
test('unsupported parameter and unresolved anchor fail instead of fabricating a ray',()=>{
 assert.throws(()=>M.build(1,w));assert.throws(()=>M.build(-1,w));
});
