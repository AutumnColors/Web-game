const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./mandelbrot-spatial-math.js');
test('spatial delta magnification holds the exact complex center and is reversible',()=>{
 const p=M.presets[0],w=1.2;
 for(let n=0;n<12;n++){
  const a=M.frame(p,w,M.delta,n),b=M.frame(p,w,M.delta,n+1);
  assert.equal(a.cx,p.re);assert.equal(a.cy,p.im);assert.equal(a.a,0);
  assert.ok(Math.abs(a.w/b.w-M.delta)<1e-13);
  assert.deepEqual(M.frame(p,w,M.delta,n),a);
 }
 assert.throws(()=>M.frame(p,w,1,1));assert.throws(()=>M.frame(p,w,2,-1));
});
test('complex center, independent magnification, and honest finite masks',()=>{
 const p=M.presets.find(p=>p.id==='complex');assert.equal(M.frame(p,1,3,2).cy,p.im);
 const interior=M.mask(M.frame(M.presets[1],.1,2,0)),outside=M.mask({cx:1.25,cy:0,w:.1});
 assert.equal(interior.every(x=>x===0),true);assert.equal(outside.every(x=>x===1),true);
 assert.equal(M.difference(interior,outside),1);assert.equal(M.difference(interior,interior),0);
 const a=M.mask(M.frame(M.presets[0],.1,M.delta,0)),b=M.mask(M.frame(M.presets[0],.1,M.delta,1));
 assert.ok(a.some(x=>x===0)&&a.some(x=>x===1));assert.ok(b.some(x=>x===0)&&b.some(x=>x===1));
 assert.ok(M.difference(a,b)>0&&M.difference(a,b)<1);
});
