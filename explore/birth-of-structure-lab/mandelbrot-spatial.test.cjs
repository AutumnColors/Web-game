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
 assert.equal(points.length,10);assert.equal(new Set(points.map(p=>p.id)).size,points.length);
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

test('grouped doubling and rotation roots use the matching quadratic parameters',async()=>{
 const points=await require('../../shared/universality/index.js').getMandelbrotPoints();
 const get=id=>points.find(p=>p.id===id),d=get('doubling'),q=get('doubling-grouped');
 assert.deepEqual(q.center,d.center);assert.equal(q.action.re,d.action.re**2);
 assert.ok(Math.abs(M.frame(q.center,4.2,q.action,1).w-M.frame(d.center,4.2,d.action,2).w)<1e-14);
 const cardioid=t=>{const x=Math.cos(2*Math.PI*t),y=Math.sin(2*Math.PI*t);return {re:x/2-(x*x-y*y)/4,im:y/2-x*y/2};};
 for(const [k,id] of [[1,'golden-rotation'],[2,'silver-rotation'],[3,'bronze-rotation']]){
  const p=get(id),a=p.action,t=(Math.sqrt(k*k+4)-k)/2,c=cardioid(t);
  assert.ok(Math.hypot(c.re-p.center.re,c.im-p.center.im)<1e-14);
  assert.equal(p.rotationNumber,t);
  for(const [i,r] of a.convergents.entries()){
   const z=cardioid(r.p/r.q),dist=Math.hypot(z.re-c.re,z.im-c.im);
   assert.equal(r.q,a.periods[i]);assert.ok(Math.abs(dist-a.distances[i])<1e-13);
   if(i){assert.ok(a.distances[i]<a.distances[i-1]);}
   if(i>=2)assert.equal(r.q,k*a.periods[i-1]+a.periods[i-2]);
   const camera=M.frame(p.center,4.2,a,i+1);
   assert.equal(camera.w,a.span*a.distances[i]);assert.equal(camera.cx,p.center.re);assert.equal(camera.cy,p.center.im);
  }
 }
});
