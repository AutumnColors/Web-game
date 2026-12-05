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

test('dictionary actions preserve center, rotate with conjugate signs, and use measured Fibonacci distances',async()=>{
 const U=require('../../shared/universality/index.js'),points=await U.getMandelbrotPoints();
 assert.equal(points.length,6);assert.equal(new Set(points.map(p=>p.id)).size,6);
 const get=id=>points.find(p=>p.id===id),up=get('tripling-upper'),down=get('tripling-lower');
 for(const p of points){
  assert.ok(p.source.startsWith('https://'));assert.ok(p.centerUncertainty>=0);
  const start=M.frame(p.center,4.2,p.action,0),next=M.nextFrame(p.center,4.2,p.action,0);
  assert.equal(next.cx,start.cx);assert.equal(next.cy,start.cy);assert.ok(next.w<start.w);
 }
 for(let n=1;n<10;n++){
  const a=M.frame(up.center,4.2,up.action,n),b=M.frame(down.center,4.2,down.action,n);
  assert.equal(a.w,b.w);assert.ok(Math.abs(a.a+b.a)<1e-12);
  assert.ok(Math.abs(Math.cos(a.a)-Math.cos(n*Math.atan2(up.action.im,up.action.re)))<1e-12);
 }
 const f=get('fibonacci'),a=f.action;
 for(let n=1;n<=a.distances.length;n++){
  const v=M.frame(f.center,4.2,a,n);
  assert.equal(v.w,6*a.distances[n-1]);
  // Independently verify the stored roots for the representable early return periods.
  if(n<=5){let z=0,c=Number(a.parameters[n-1]);for(let j=0;j<a.periods[n-1];j++)z=z*z+c;assert.ok(Math.abs(z)<1e-6);}
 }
 assert.equal(M.nextFrame(f.center,4.2,a,a.distances.length),null);
 assert.notEqual(a.distances[0]/a.distances[1],a.distances[1]/a.distances[2]);
 assert.equal(get('doubling-3').action.re,get('doubling').action.re);
});
