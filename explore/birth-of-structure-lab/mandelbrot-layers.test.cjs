const assert=require('node:assert/strict');
const {mandelProbe,mandelSelections}=require('./mandelbrot-layers.js');
for(const [c,p] of [[0,1],[-1,2],[-1.31,4],[-1.381,8]]){
 const [status,period]=mandelProbe(c,0,2000,'period','escape','none');
 assert.equal(status,2);assert.equal(period,p);
}
assert.equal(mandelProbe(1,0,100,'period','escape','none')[0],1);
assert.equal(mandelProbe(-2,0,100,'period','escape','none')[0],0);
assert.equal(mandelProbe(-1.401155189092,0,2000,'period','escape','none')[0],0);
assert.equal(mandelProbe(-1,0,100,'radius','escape','none')[1],0);
assert.ok(Number.isFinite(mandelProbe(-.9,0,1000,'distance','escape','none')[1]));
assert.ok(Number.isFinite(mandelProbe(1,0,100,'period','distance','ridges')[2]));
assert.ok(Number.isFinite(mandelProbe(-1,0,100,'period','escape','ridges')[3]));
assert.equal(mandelSelections({mandelInterior:'invalid'}).mandelInterior,'black');

// The exact screenshot, including the band which was falsely classified as p=4.
for(let i=0;i<100;i++)for(let j=0;j<100;j++){
 const x=-1.062575+(i-49.5)*.0000664,y=-.021330+(j-49.5)*.0000664;
 const p=mandelProbe(x,y,848,'period','none','none'),r=mandelProbe(x,y,848,'radius','none','none');
 assert.equal(p[0],2);assert.equal(p[1],2);assert.equal(r[0],2);
 assert.ok(Math.abs(r[1]-4*Math.hypot(x+1,y))<1e-14);
}
// Exact period-1 and period-2 membership, even if the orbit is still far
// from its limit at the iteration budget. Boundaries remain unresolved.
for(const t of [.01,.5,.9,.99,.999,.99999])for(const theta of [.2,1.2,2.5,3.1,4.6,5.8]){
 const re=t*Math.cos(theta),im=t*Math.sin(theta);
 for(const [cr,ci,p] of [[re/2-(re*re-im*im)/4,im/2-re*im/2,1],[-1+re/4,im/4,2]]){
  const period=mandelProbe(cr,ci,20,'period','none','none'),radius=mandelProbe(cr,ci,20,'radius','none','none');
  assert.equal(period[0],2);assert.equal(period[1],p);
  assert.equal(radius[0],2);assert.ok(Math.abs(radius[1]-t)<1e-9);
 }
}
for(const c of [.25,-.75,-1.25,-1.75,-2,-1.401155189092])assert.notEqual(mandelProbe(c,0,2000,'period','none','none')[0],2);
// Higher cycles: a short orbit seeds Newton, then the primitive orbit is
// verified. Compare multiplier with independently iterated spatial product.
for(const [cr,ci,p] of [[-1.2505,0,4],[-1.381,0,8],[-.125,.744,3]]){
 let x=0,y=0;
 for(let j=0;j<50000;j++){const u=x*x-y*y+cr;y=2*x*y+ci;x=u;}
 let mr=1,mi=0;
 for(let j=0;j<p;j++){const a=2*(x*mr-y*mi),b=2*(x*mi+y*mr),u=x*x-y*y+cr;y=2*x*y+ci;x=u;mr=a;mi=b;}
 const q=mandelProbe(cr,ci,400,'period','none','none'),r=mandelProbe(cr,ci,400,'radius','none','none');
 assert.equal(q[0],2);assert.equal(q[1],p);assert.equal(r[0],2);
 assert.ok(Math.abs(r[1]-Math.hypot(mr,mi))<1e-8);
}
for(let i=0;i<30;i++)for(let j=0;j<30;j++){
 const x=-1.2505+(i-14.5)*.0005/30,y=(j-14.5)*.0005/30;
 assert.equal(mandelProbe(x,y,400,'period','none','none')[1],4);
}
// The convergence-time field still waits for a close orbit return; common
// measurements retain their full budget, even when the cycle is known exactly.
assert.equal(mandelProbe(-1.249,0,20,'convergence','none','none')[0],0);
const rate=mandelProbe(-1.062575,-.021330,100,'period','none','lyapunov');
let x=0,y=0,sum=0;
for(let j=0;j<100;j++){const t=x*x-y*y-1.062575;y=2*x*y-.021330;x=t;sum+=Math.log(Math.max(2*Math.hypot(x,y),1e-300));}
assert.equal(rate[0],2);assert.equal(rate[1],2);assert.equal(rate[4],100);assert.ok(Math.abs(rate[3]-sum/100)<1e-13);
// The worker receives only the serialized probe function, not module scope.
const workerProbe=require('node:vm').runInNewContext('('+mandelProbe.toString()+')');
assert.equal(workerProbe(-1.2505,0,400,'period','none','none')[1],4);

assert.equal(mandelProbe(-1.7500000001,0,1000,'period','none','none')[1],3);
assert.notEqual(mandelProbe(-1.7499999999,0,1000,'period','none','none')[0],2);
assert.ok(Math.abs(mandelProbe(1e-20,0,20,'radius','none','none')[1]-2e-20)<1e-32);

// Selected-parameter consumers can request cycle coordinates without
// changing the four-channel renderer's existing numerical contract.
for(const [re,im,p] of [[0,0,1],[-1,0,2],[-1.062575,-.02133,2],[-.125,.744,3],[-1.2505,0,4]]){
 const plain=mandelProbe(re,im,1200,'period','none','none');
 const detailed=mandelProbe(re,im,1200,'period','none','none',true);
 assert.deepEqual(detailed.slice(0,5),plain);assert.equal(plain.length,5);
 const cycle=detailed[5];assert.equal(cycle.period,p);assert.equal(cycle.points.length,2*p);
 assert.ok(Math.abs(cycle.radius-mandelProbe(re,im,1200,'radius','none','none')[1])<1e-12);
 for(let i=0;i<p;i++){const x=cycle.points[2*i],y=cycle.points[2*i+1],j=(i+1)%p;
  assert.ok(Math.hypot(x*x-y*y+re-cycle.points[2*j],2*x*y+im-cycle.points[2*j+1])<1e-10);}
}
for(const c of [1,.25,-2,-1.401155189092])assert.equal(mandelProbe(c,0,1200,'period','none','none',true)[5],null);
