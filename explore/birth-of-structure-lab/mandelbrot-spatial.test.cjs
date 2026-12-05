const {test}=require('node:test'),assert=require('node:assert/strict'),M=require('./mandelbrot-spatial-math.js');
test('spatial delta magnification holds the exact complex center and is reversible',()=>{
 for(const p of [M.accumulation,{re:-.125,im:.649519052838329}]){
  const w=4.2;
  for(let n=0;n<12;n++){
   const a=M.frame(p,w,M.delta,n),b=M.frame(p,w,M.delta,n+1);
   assert.equal(a.cx,p.re);assert.equal(a.cy,p.im);assert.equal(a.a,0);
   assert.ok(Math.abs(a.w/b.w-M.delta)<1e-13);
   assert.deepEqual(M.frame(p,w,M.delta,n),a);
  }
 }
 assert.throws(()=>M.frame(M.accumulation,4.2,1,1));
 assert.throws(()=>M.frame(M.accumulation,4.2,2,-1));
});
